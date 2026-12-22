"""Independent check of the finished bank: every question is found again on its own page, underlines are read from rendered pixels, words from OCR."""
import json,re,sys,collections,difflib,os
import numpy as np, pypdfium2 as pdf
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, __file__.rsplit('/', 1)[0]); import parse_bank as P
K=dict(grammar='g',reading='r',listening='l'); DIG=str.maketrans('٠١٢٣٤٥٦٧٨٩','0123456789')
def toks(t): return re.findall(r'[a-z0-9]+|[\u0621-\u064a]+',re.sub(r"[’‘'`]",'',re.sub(r'\[/?u\]','',(t or '').lower())).translate(DIG))
def seq(T,w):
    """best contiguous-ish match of token list w in T -> list of indexes"""
    n=len(w); best=(0,[])
    for i in range(len(T)):
        if T[i][0]!=w[0]: continue
        idx=[];j=i
        for x in w:
            k=j
            while k<len(T) and k<j+6 and T[k][0]!=x: k+=1
            if k<len(T) and k<j+6: idx.append(k); j=k+1
        if len(idx)>best[0]: best=(len(idx),idx)
        if len(idx)==n and idx[-1]-idx[0]<n+1: return idx
    return best[1]
def run(a):
    k,qs=a; G=json.load(open(k+'.json'))['data']; d=pdf.PdfDocument(k+'.pdf'); S=3.0; cache={}; out=[]
    def im(p):
        if p not in cache:
            if len(cache)>3: cache.clear()
            cache[p]=np.asarray(d[p-1].render(scale=S,grayscale=True).to_pil())
        return cache[p]
    def px(p,b):
        x0,y0,x1,y1=b; I=im(p); c=I[int((y1-(y1-y0)*.24)*S):int((y1+2.5)*S),int(x0*S)+1:max(int(x0*S)+3,int(x1*S)-1)]
        return bool(c.size and ((c<150).mean(axis=1)>.93).any())
    L={}
    def lines(p):
        if p not in L:
            r=[]
            if 1<=p<=len(G):
                for ws in G[p-1]['lines']:
                    l=P.Line(ws,p); 
                    if l.y1<P.TOP[k] or l.y0>P.BOT[k] or P.JUNK.search(l.t): continue
                    r.append((l.y0,[(t,w['b'],p) for w in l.ws for t in toks(w['t'])]))
            L[p]=sorted(r,key=lambda x:x[0])
        return L[p]
    ocr={}
    def oc(p):
        f=f'ocr/{k}{p:03d}.txt'; return ''.join(re.sub(r'[^a-z0-9]','',open(f,errors='ignore').read().lower())) if os.path.exists(f) else ''
    for q,ny in qs:
        p=q['source_page']; y=q['bbox']['y0']-4; T=[]
        for yy,t in lines(p):
            if yy>=y and (ny is None or ny[0]!=p or yy<ny[1]-2): T+=t
        if ny is None or ny[0]!=p:
            for yy,t in lines(p+1):
                if ny is None or ny[0]>p+1 or yy<ny[1]-2: T+=t
        st=toks(q['text']); miss=[w for w in st if w not in {t for t,_,_ in T}]
        res=[]; cur=0
        if q['options'] and st:            # options are searched after the stem, one after another
            s0=seq(T,st); cur=(s0[-1]+1) if s0 and len(s0)>.6*len(st) else 0
        for t in ([o['text'] for o in q['options']] or [q['answer_text'] or '']):
            w=toks(t)
            if not w: res.append((0,0)); continue
            ix=None
            if q['options']:
                n=len(w)
                for i in range(cur,len(T)-n+1):
                    if [x[0] for x in T[i:i+n]]==w:
                        # a real option starts its line or follows a label / a gap
                        first=i==0 or T[i-1][2]!=T[i][2] or abs(T[i-1][1][1]-T[i][1][1])>4 or T[i-1][0] in 'abcd' or T[i][1][0]-T[i-1][1][2]>6
                        if first: ix=list(range(i,i+n)); cur=i+n; break
            if ix is None: ix=seq(T,w)
            f=len(ix)/len(w); W=[(T[i][1],T[i][2]) for i in ix]; tw=sum(b[2]-b[0] for b,_ in W) or 1
            res.append((round(f,2),round(sum((b[2]-b[0]) for b,pg in W if px(pg,b))/tw,2)))
        O=oc(p)+oc(p+1); lat=[w for w in toks(q['text']+' '+' '.join(o['text'] for o in q['options'])+' '+(q['answer_text'] or '')) if re.match('[a-z]{4,}$',w)]
        o=sum(w in O for w in lat)/len(lat) if lat else None
        out.append((q['id'],p,q['type'],q['status'],q['answer'],len(miss)/max(1,len(st)),miss[:5],res,o,q.get('note')))
    return out
if __name__=='__main__':
    b=json.load(open(sys.argv[1])); J=[]
    by=collections.defaultdict(list)
    for m in b['models']:
        Q=m['questions']
        for i,q in enumerate(Q): by[K[m['section']]].append((q,(Q[i+1]['source_page'],Q[i+1]['bbox']['y0']) if i+1<len(Q) else None))
    for k,v in by.items():
        for i in range(0,len(v),400): J.append((k,v[i:i+400]))
    R=[]
    with ProcessPoolExecutor(2) as ex:
        for r in ex.map(run,J): R+=r
    json.dump(R,open('fullcheck.json','w'),ensure_ascii=False)
    c=collections.Counter(); bad=[]
    for i,p,ty,s,a,mr,miss,res,o,note in R:
        iss=[]
        if mr>.15: iss.append(('stem',miss))
        if any(f<.8 for f,_ in res): iss.append(('text',res))
        if o is not None and o<.7: iss.append(('ocr',round(o,2)))
        if s=='AUTO_CONFIRMED':
            u=[x for _,x in res]
            if ty=='mcq':
                n='ABCDEFGH'.index(a)
                if not(u[n]>.6 and all(x<.45 for j,x in enumerate(u) if j!=n)): iss.append(('UL',a,u))
            elif u[0]<.6: iss.append(('UL-open',u))
        elif any(x>.5 for _,x in res): iss.append(('review-but-underlined',res))
        c['ok' if not iss else 'flag']+=1
        for x in iss: c[x[0]]+=1
        if iss: bad.append((i,p,ty,iss,'NOTE' if note else ''))
    print(len(R),c); json.dump(bad,open('bad.json','w'),ensure_ascii=False)
    for x in bad: print(*x)
