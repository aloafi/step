#!/usr/bin/env python3
"""Stage 2 - structure pass.

Reads the per-word geometry written by extract_lines.py and assembles models,
passages, questions and options. The answer key comes from underlines ONLY:
no language knowledge, option position or guess ever selects an answer.

Usage: parse_bank.py DIR OUT.pkl [verbose]     (DIR holds g.json r.json l.json)
"""
import sys, json, re, copy, hashlib, unicodedata
from collections import Counter

AR = re.compile("[\u0600-\u06ff]")
LAT = re.compile("[A-Za-z]")
LABEL = re.compile(r"^\s*[\(\[]?\s?([A-Da-dА])\s*\d?\s*(?:[\)\]\.:]|[-–](?=\s|[A-Za-z0-9(]))\s*|^\s*([A-D])\s+[–-]\s*|^\s*([A-D])\s+(?=[A-Za-z0-9])")
QNUM = re.compile(r"^\s*[\[\(]?(?:Q\s*[I\d]*\s*[\.:]|Q?\d{1,2}\s*[\]\)\.\-–/:])\s*(?=[^\d\s?.])|^\s*[1-9]\d?\s+(?=(?:What|When|Why|How|Where|Who|Which|The)\b)")
STEM_START = re.compile(r"^[\s\-*•\"“(\d.)]*(what|which|where|when|why|who|whom|whose|how|the (?:word|phrase|pronoun|underlined|best|main|writer|author|passage)|in paragraph|according to|choose|find|q\s*\d*:|is|are|does|do|did|all of the following|we can|it can be|from (?:the )?p)\b", re.I)
ORD = {"الأول": 1, "الاول": 1, "الثاني": 2, "الثالث": 3, "الرابع": 4, "الخامس": 5, "السادس": 6, "السابع": 7, "الثامن": 8,
       "التاسع": 9, "العاشر": 10, "الحاديعشر": 11, "الثانيعشر": 12, "الثالثعشر": 13, "الرابععشر": 14, "الخامسعشر": 15,
       "السادسعشر": 16, "السابععشر": 17, "الثامنعشر": 18, "التاسععشر": 19, "العشرون": 20, "لعشرون": 20}
SRC = {"g": ("grammar", "القرامر_النماذج_ال_44.pdf"), "r": ("reading", "القطع_النماذج_ال_49.pdf"),
       "l": ("listening", "الاستماع_النماذج_ال_26.pdf"), "v": ("vocabulary", "مترادفات_ستيب_1448.pdf")}
TOP = {"g": 72, "r": 62, "l": 80}
BOT = {"g": 772, "r": 799, "l": 772}
JUNK = re.compile(r"t\.me/|@\w+|Compiled &|تجميع المشرفين|Free STEP Academy")


def order(ws):
    """visual order -> reading order for mixed Arabic/English lines"""
    if not AR.search("".join(w["t"] for w in ws)): return ws
    out, run = [], []
    for w in ws[::-1]:
        if re.search("[A-Za-z0-9]", w["t"]) and not AR.search(w["t"]): run.append(w); continue
        out += run[::-1]; run = []; out.append(w)
    return out + run[::-1]


def text_of(ws, rtl):
    out, prev = "", None
    for w in ws:
        if prev is not None:
            g = (prev["b"][0] - w["b"][2]) if rtl else (w["b"][0] - prev["b"][2])
            glue = rtl and AR.search(w["t"]) and AR.search(prev["t"]) and abs(g) < 0.17 * w["s"]
            out += "" if glue else " "
        out += w["t"]; prev = w
    return out


def merge(ws):
    """undo word splits caused by PDF run boundaries (gap far smaller than a space)"""
    out = []
    for w in sorted(ws, key=lambda w: w["b"][0]):
        p = out[-1] if out else None
        if p and w["b"][0] - p["b"][2] < 0.155 * w["s"] and w["b"][0] > p["b"][0] and re.search(r"[\w]$", p["t"]) and re.search(r"^[\w]", w["t"]) and bool(AR.search(p["t"])) == bool(AR.search(w["t"])):
            a, b = p["b"][2] - p["b"][0], w["b"][2] - w["b"][0]
            out[-1] = dict(p, t=(w["t"] + p["t"]) if AR.search(p["t"]) else p["t"] + w["t"], u=round((p["u"] * a + w["u"] * b) / max(.1, a + b), 2),
                           b=[p["b"][0], min(p["b"][1], w["b"][1]), w["b"][2], max(p["b"][3], w["b"][3])])
        else: out.append(w)
    return out


def chroma(c): return c is not None and max(c) - min(c) > .2


class Line:
    __slots__ = "ws t ar u segs page x0 x1 y0 y1 gap size bold color hl nl brk fw last_x1 lab last".split()

    def __init__(s, ws, page):
        s.ar = bool(AR.search("".join(w["t"] for w in ws)))
        ws = order(merge(ws)); s.ws = ws; s.page = page; s.nl = 1; s.brk = False
        s.t = unicodedata.normalize("NFC", text_of(ws, s.ar)).strip()
        s.x0 = min(w["b"][0] for w in ws); s.x1 = max(w["b"][2] for w in ws)
        s.y0 = min(w["b"][1] for w in ws); s.y1 = max(w["b"][3] for w in ws)
        s.size = max(w["s"] for w in ws); s.bold = ws[0]["bold"]
        s.color = Counter(tuple(w["c"] or (0, 0, 0)) for w in ws).most_common(1)[0][0]
        s.hl = any(w["h"] and w["h"] != [1, 1, 1] for w in ws); s.gap = 0
        s.fw = ws[0]["b"][2] - ws[0]["b"][0]
        s.calc()

    def calc(s):
        body = [w for w in s.ws if re.search(r"\w", w["t"])] or s.ws
        n = sum(len(w["t"]) for w in body)
        s.u = sum(len(w["t"]) for w in body if w["u"] >= .7) / max(1, n)

    def join(s, o):
        s.ws = s.ws + o.ws; s.t = s.t + " " + o.t; s.x1 = o.x1 if not s.ar else s.x1; s.y1 = o.y1 if o.page == s.page else s.y1
        s.x0 = min(s.x0, o.x0) if not s.ar else o.x0
        s.nl += 1; s.calc()


def label(t):
    m = LABEL.match(t)
    return (next(g for g in m.groups() if g).upper().replace("А", "A"), t[m.end():].strip()) if m else (None, t.strip())


def load(d, key):
    """logical lines of a file: header/footer removed, soft wraps re-joined"""
    doc = json.load(open(f"{d}/{key}.json"))
    raw = []
    for p in doc["data"]:
        first = True
        for ws in p["lines"]:
            l = Line(ws, p["page"])
            if l.y1 < TOP[key] or l.y0 > BOT[key]: continue
            if l.ar and l.size < 16 and "?" in l.t and "؟" not in l.t:
                en = [w for w in ws if not AR.search(w["t"])]
                if len(en) >= 5 and sum(len(LAT.findall(w["t"])) for w in en) > 1.3 * len(AR.findall(l.t)): l = Line(en, p["page"])
            l.brk = first; first = False; raw.append(l)
    R = {"g": 583, "r": 577, "l": 560}[key]; L = {"g": 14, "r": 14, "l": 34}[key]
    out = []
    for l in raw:
        if out:
            p = out[-1]
            l.gap = 99 if l.brk else l.y0 - p.y1
            tight = l.brk or l.gap < 7
            same = p.ar == l.ar and abs(p.size - l.size) < 1.5 and chroma(p.color) == chroma(l.color)
            if not l.ar:
                full = p.x1 + l.fw + l.size * .25 > R
                if tight and same and full and p.x0 < L + 60 and not strong(p.t) and not (p.nl == 1 and p.t[-1:] == '.' and len(p.t) < 130 and l.t[:1].isupper()) and not (label(l.t)[0] and not re.match(r'^A\s+[a-z]', l.t)) and not QNUM.match(l.t) and len(p.t) > 40: p.join(l); continue
            else:
                full = p.x0 - l.fw - l.size * .25 < L
                if tight and same and full and len(p.t) > 40: p.join(l); continue
        out.append(l)
    on = False
    for i, l in enumerate(out):
        lab = None if l.ar else label(l.t)[0]
        if lab and re.match(r"^\s*[A-DА]\s+(?![–-])", l.t):       # bare letter, no punctuation
            if lab == "A": on = any(re.match(r"^\s*B\s+(?![–-])", x.t) for x in out[i + 1:i + 4])
            lab = lab if on else None
        l.lab = lab
    return doc, out


def stemlike(t):
    t2 = t.strip().rstrip("\"”'")
    return bool(re.search(r"\?+\s*$|\.{3,}|…|:\s*$|_{3,}", t2) or STEM_START.match(t2))


def strong(t):
    """line that visibly asks for completion: ends with ? : or carries a blank"""
    return bool(re.search(r"\?+\s*$|\.{3,}|…|:\s*$|_{3,}", t.strip().rstrip("\"”'")))


def cells(l, gap=9):
    """options typed side by side on one line, separated by wide spaces"""
    out = [[l.ws[0]]]
    for a, b in zip(l.ws, l.ws[1:]):
        (out.append([b]) if b["b"][0] - a["b"][2] > gap or b["b"][0] < a["b"][0] - 50 else out[-1].append(b))
    return out


def bbox(ls):
    p = ls[0].page; ls = [l for l in ls if l.page == p]
    return dict(page=p, x0=round(min(l.x0 for l in ls), 1), y0=round(min(l.y0 for l in ls), 1), x1=round(max(l.x1 for l in ls), 1), y1=round(max(l.y1 for l in ls), 1))


def split_inline(l):
    """'Question? <u>answer</u>' on one line -> (question, answer) or None"""
    ws = l.ws; i = len(ws)
    while i > 0 and (ws[i - 1]["u"] >= .7 or not re.search(r"\w", ws[i - 1]["t"])): i -= 1
    while i < len(ws) and not re.search(r"\w", ws[i]["t"]): i += 1
    a, b = ws[:i], ws[i:]
    if not a or not b or sum(w["u"] >= .7 for w in b) == 0: return None
    if sum(len(w["t"]) for w in a if w["u"] >= .7) > .3 * sum(len(w["t"]) for w in a): return None
    q, an = text_of(a, l.ar).strip(), text_of(b, l.ar).strip()
    return (q, an) if len(q) > 5 and an else None


def main(d, out):
    models, residual, notes = [], [], []
    a, b, c = grammar(d); models += a; residual += b; notes += c
    for key in "rl":
        doc, lines = load(d, key)
        sec, fname = SRC[key]
        cur = None; passage = None; heads = []; q = None; last_q = None; ar_buf = None

        def close():
            nonlocal q, last_q
            if q:
                al = q["stem"] + [o["l"] for o in q["opts"]]
                if q["opts"] and not q["lab"] and not q.get("row") and not any(o["u"] > .1 for o in q["opts"]) and \
                        (not stemlike(q["stem"][-1].t) and (sum(len(x.t) for x in al) / len(al) > 45 or len(q["opts"]) == 1) or
                         sum(len(o["t"]) for o in q["opts"]) / len(q["opts"]) > 75 and not strong(q["stem"][-1].t)):
                    for x in al: body(x)
                elif q["opts"] or q.get("ans"):
                    if q["opts"] and not q["lab"] and not q.get("row") and not stemlike(q["stem"][-1].t) and not any(o["u"] > .1 for o in q["opts"]) and not re.fullmatch(r"[\d\s%.,]+", q["stem"][-1].t):
                        for x in al: body(x)
                        q = None; return
                    if q["opts"] and not q["lab"] and not q.get("row") and not stemlike(q["stem"][-1].t) and len(q["stem"][-1].t) < 30 and not any(o["u"] > .6 for o in q["opts"]) and q["stem"][-1].u < .6:
                        x = q["stem"].pop(); q["opts"].insert(0, dict(lab=None, t=x.t, u=x.u, l=x))      # stem missing in source
                    cur["questions"].append(q); last_q = q
                else:                              # text with no options: passage body or orphan
                    for l in q["stem"]: body(l)
            q = None

        def body(l):
            if passage is not None and (sec == "reading" or len(l.t) > 60) and not l.ar: passage["text"].append(l)
            else: residual.append((key, l.page, l.t))

        def new_passage(title_lines):
            nonlocal passage
            passage = dict(titles=[l.t for l in title_lines], text=[], page=title_lines[0].page if title_lines else None, y=title_lines[0].y0 if title_lines else 0)
            cur["passages"].append(passage)

        toc_page = None
        for l in lines:
            if JUNK.search(l.t): notes.append((key, l.page, l.t)); continue
            sq = re.sub(r"\s+", "", l.t)
            # ---- model boundary
            m = None
            if l.ar and l.size >= 17:
                if key == "r":
                    if "نموذج" in sq and "فهرس" not in sq and "مكرر" not in sq and not sq.startswith("مع") and len(sq) < 26:
                        m = sq.split("نموذج", 1)[1]; n = ORD.get(re.sub(r"\d", "", m)) or int(re.sub(r"\D", "", m) or 0)
                        if cur and cur["sec"] == sec and n == cur["n"] or not n: continue
                elif sq.startswith("النموذج"): m = "".join(re.findall(r"\d", sq)); m = {"51": "15", "61": "16", "71": "17", "81": "18", "91": "19"}.get(m, m) if cur and str(cur["n"] + 1) != m else m
            if m is not None:
                if cur: close()
                n = ORD.get(re.sub(r"\d", "", m)) or int(re.sub(r"\D", "", m))
                if cur and cur["sec"] == sec and n != cur["n"] + 1:
                    raise SystemExit(f"model order broke in {key}: {cur['n']} -> {n} p{l.page} {l.t}")
                cur = dict(sec=sec, n=n, src=fname, sha=doc["sha256"], page=l.page, passages=[], questions=[]); models.append(cur)
                passage = None; heads = []; last_q = None; toc_page = l.page if key == "r" else None
                continue
            if cur is None: notes.append((key, l.page, l.t)); continue
            red = tuple(l.color) in ((1.0, 0.0, 0.0), (.93, 0.0, 0.0))
            cx = (l.x0 + l.x1) / 2; centered = abs(cx - 298) < 45 and l.x0 > 60
            rec = re.match(r"^Recording\s*\d+", l.t, re.I)
            head = False
            if key == "r":
                head = (chroma(l.color) and not red and l.size >= 11.5 and centered and l.nl == 1 and not (split_inline(l) and l.ar and "؟" in l.t)) or \
                       (l.bold and centered and l.size >= 13.5 and not l.t.endswith("?") and l.x0 > 90) or bool(re.match(r"^Passage\s+(\d+|[AB]\b)", l.t) and centered)
            elif key == "l":
                head = bool(rec) or (centered and not l.u > .5 and not stemlike(l.t) and l.nl == 1 and l.x0 > 150 and
                                     ((l.size >= 13.5 and l.bold) or (not l.ar and l.t.upper() == l.t and len(l.t) > 5 and LAT.search(l.t) is not None) or (cur["n"] >= 24 and l.x0 > 215)))
            if head and (rec or not (key == "l" and q and q["stem"] and not q["opts"] and cur["n"] < 24)):
                close(); ar_buf = None
                if heads and heads[-1].page == l.page and l.y0 - heads[-1].y1 < 16 and passage and not passage["text"] and not any(x.get("p") is passage for x in cur["questions"]) and len(passage["titles"]) < 4:
                    heads.append(l); passage["titles"].append(l.t)
                else: heads = [l]; new_passage([l])
                continue
            if red and l.ar: notes.append((key, l.page, l.t)); continue

            # ---- Arabic lines: translation of the previous question, or an Arabic-only item
            if key == "r" and not l.ar and not LAT.search(l.t) and l.x0 > 350 and last_q and last_q.get("tr") and not q and len(last_q["tr"]) <= len(last_q["opts"]):
                last_q["tr"].append((l.t, l.u > .6)); continue
            if l.ar:
                inl = split_inline(l) if ("؟" in l.t or key == "r") else None
                # single underlined Arabic line completing an Arabic question
                if ar_buf and l.u > .6 and not inl:
                    ar_buf["ans"] = l.t; ar_buf["ls"].append(l)
                    ar_buf["q"].setdefault("tr", []).append((l.t, True)) if ar_buf["own"] is False else cur["questions"].append(
                        dict(stem=[ar_buf["l"]], opts=[], ans=l.t, qt=ar_buf["l"].t, ls=ar_buf["ls"], p=passage, ar=True))
                    ar_buf = None; continue
                if q and q["stem"] and not q["opts"] and not q.get("ans") and l.u < .3 and sec == "reading" and strong(q["stem"][-1].t):
                    q["trq"] = l.t; continue
                close_en = q is not None
                if q and q["stem"] and not q["opts"] and not q.get("ans") and l.u > .6 and sec == "listening":
                    q["ans"] = l.t; q["ls"].append(l); close(); continue
                if close_en: close()
                tr = last_q.setdefault("tr", []) if last_q and last_q["p"] is passage and not last_q.get("ar") else None
                want = (1 + len(last_q["opts"])) if last_q and last_q["opts"] else 1
                if tr is not None and len(tr) < want and not (inl and tr):
                    tr.append((l.t, l.u > .6)); 
                    if want == 1 and not inl and "؟" in l.t: ar_buf = dict(l=l, ls=[l], q=last_q, own=False)
                    continue
                if inl:
                    cur["questions"].append(dict(stem=[l], opts=[], ans=inl[1], qt=inl[0], ls=[l], p=passage, ar=True)); last_q = cur["questions"][-1]; ar_buf = None; continue
                if "؟" in l.t: ar_buf = dict(l=l, ls=[l], q=None, own=True); continue
                if ar_buf is None or l.gap > 20: ar_buf = None
                residual.append((key, l.page, l.t)); continue

            # ---- English lines
            if ar_buf and l.u > .6 and q is None:             # Arabic question, English answer
                if ar_buf["own"]:
                    cur["questions"].append(dict(stem=[ar_buf["l"]], opts=[], ans=l.t, qt=ar_buf["l"].t, ls=ar_buf["ls"] + [l], p=passage, ar=True)); last_q = cur["questions"][-1]
                    ar_buf = None; continue
            ar_buf = None
            if re.match(r"^\s*[●•▪◆]", l.t): close(); body(l); continue
            lab, rest = l.lab, (label(l.t)[1] if l.lab else l.t); qn = QNUM.match(l.t) and not lab
            num = int(re.sub(r"\D", "", QNUM.match(l.t).group(0)) or 0) if qn else 0
            para = len(l.t) > 230 and l.u < .6 or (re.match(r"^\(?\d+\)\s", l.t) and len(l.t) > 130 and not strong(l.t))
            if q and q["opts"]:
                po = q["opts"][-1]; k = len(q["opts"]); und = any(o["u"] > .6 for o in q["opts"])
                big = (not l.brk) and l.gap > max(7, (q.get("pitch") if q.get("pitch") is not None else 5) * 1.5 + 4)
                if q["lab"]:
                    if lab: new = lab == "A" and po["lab"] != "A"
                    else: new = big or k >= 4 or strong(l.t) or bool(qn) or l.brk or bool(para)
                    if not new and not lab and not big and po["l"].nl == 1 and l.t[:1].islower() and po["l"].x1 > 300:
                        po["l"].join(l); po["t"] = label(po["l"].t)[1]; po["u"] = po["l"].u; continue
                elif lab == "A" and not und:                  # what looked like options was passage text + stem
                    al = q["stem"] + [o["l"] for o in q["opts"]]
                    j = max([i for i, x in enumerate(al) if strong(x.t) or QNUM.match(x.t)], default=len(al) - 1)
                    while j and al[j].gap < 6 and not al[j].brk and al[j - 1].x1 > 400 and not QNUM.match(al[j].t): j -= 1
                    for x in al[:j]: body(x)
                    q = dict(stem=al[j:], opts=[dict(lab="A", t=rest, u=l.u, l=l)], ls=al[j:] + [l], p=passage, lab=True); continue
                else:
                    st = strong(l.t) or qn and num >= 5
                    new = k >= 4 or big and (k >= 3 or und) or bool(para) or bool(st and (big or k >= 2 or und or qn)) or lab == "A" or \
                          (l.brk and und and k >= 3 and bool(STEM_START.match(l.t)) and l.t.endswith("?"))
                if not new:
                    if not l.brk and po["l"].page == l.page: q["pitch"] = max(q.get("pitch") or 0, l.gap)
                    q["opts"].append(dict(lab=lab, t=rest, u=l.u, l=l)); q["ls"].append(l); continue
                close()
            if para:
                close()
                if passage is None: new_passage([])
                passage["text"].append(l); continue
            inl = split_inline(l) if not lab else None
            if inl and q is None or inl and inl[0].rstrip().endswith("?"):
                cs = cells(l); us = [sum(w["u"] >= .7 for w in c) / len(c) for c in cs]
                k = next((i for i, c in enumerate(cs) if any(w["t"].endswith("?") for w in c[:-1])), None)
                if k is not None and len(cs) > k + 1:         # "...? first option    second option"
                    j = next(i for i, w in enumerate(cs[k]) if w["t"].endswith("?"))
                    cs = cs[:k] + [cs[k][:j + 1], cs[k][j + 1:]] + cs[k + 1:]; us = [sum(w["u"] >= .7 for w in c) / len(c) for c in cs]
                first = next((i for i, c in enumerate(cs) if strong(text_of(c, False))), None)
                if first is None and "?" not in l.t and len(cs) >= 4 and len(cs[0]) >= 4 and STEM_START.match(text_of(cs[0], False)): first = 0
                if first is not None and len(cs) - first - 1 >= 2 and sum(u > .9 for u in us[first + 1:]) == 1 and all(u > .9 or u < .1 for u in us[first + 1:]):
                    close(); q = dict(stem=[l], qt=" ".join(text_of(c, False) for c in cs[:first + 1]), lab=False, ls=[l], p=passage,
                                      opts=[dict(lab=None, t=text_of(c, False), u=u, l=l) for c, u in zip(cs[first + 1:], us[first + 1:])]); close(); continue
                if strong(inl[0]) or inl[0].rstrip().endswith((".", " to", " is", " means")):
                    pre = []
                    if q and q["stem"] and not q["opts"] and not strong(q["stem"][-1].t) and l.gap < 9 and not l.brk and len(q["stem"][-1].t) < 130 and STEM_START.match(q["stem"][-1].t): pre = [q["stem"].pop()]
                    if q and not q["stem"]: q = None
                    close(); q = dict(stem=pre + [l], opts=[], ans=inl[1], qt=" ".join([x.t for x in pre] + [inl[0]]), ls=pre + [l], p=passage); close(); continue
            if q is None:
                q = dict(stem=[l], opts=[], ls=[l], p=passage, lab=False); continue
            # q has a stem but no options yet
            prev = q["stem"][-1]
            if lab:
                while len(q["stem"]) > 1 and (len(q["stem"][0].t) > 230 or any(x.gap > 9 or x.brk for x in q["stem"][1:])): body(q["stem"].pop(0))
                q["ls"] = list(q["stem"]) + [l]; q["lab"] = True
                q["opts"].append(dict(lab=lab, t=rest, u=l.u, l=l)); continue
            if (qn and num != 0 or strong(l.t)) and not l.u > .6 or stemlike(l.t) and not stemlike(prev.t) and not l.u > .6:
                if strong(prev.t) and prev.t.rstrip().endswith("?") and not strong(l.t) and not qn: pass
                else:
                    if qn or l.gap > 26 or l.gap > 9 and not strong(prev.t) and not l.brk:
                        for x in q["stem"]: body(x)
                        q = dict(stem=[l], opts=[], ls=[l], p=passage, lab=False); continue
                    q["stem"].append(l); q["ls"].append(l); continue
            # a row of options typed on one line
            cs = cells(l); us = [sum(w["u"] >= .7 for w in c) / len(c) for c in cs]
            if re.search(r"\S\s+/\s+\S", l.t) and l.t.count("/") >= 2 and .05 < l.u < .95:
                cs, us = [[]], []
                for w in l.ws:
                    if w["t"] == "/": cs.append([])
                    else: cs[-1].append(w)
                cs = [c for c in cs if c]; us = [sum(w["u"] >= .7 for w in c) / len(c) for c in cs]
            if len(cs) >= 2 and .05 < l.u < .95 and sum(u > .9 for u in us) == 1 and all(u > .9 or u < .1 for u in us):
                q["opts"] = [dict(lab=None, t=text_of(c, False).strip(), u=u, l=l) for c, u in zip(cs, us)]; q["ls"].append(l); q["row"] = True; close(); continue
            q["opts"].append(dict(lab=None, t=l.t, u=l.u, l=l)); q["ls"].append(l)
            if not l.brk: q["pitch"] = min(20, max(0, l.gap))
        if cur: close()
    return models, residual, notes


# ------------------------------------------------------------------ grammar: block based
SENT = re.compile(r"CAPITALI[SZ]ATION|PUNCTUATION|WORD ORDER|which sentence|best way to join|correct sentence|following sentences", re.I)
MULTI = re.compile(r"underlined|paragraph|passage|INCORREC|following (?:clause|phrase|sentence)|join|text below|below", re.I)


def gram_blocks(d, gloss):
    """header/footer-free raw lines grouped by vertical whitespace"""
    doc = json.load(open(f"{d}/g.json")); blocks = []
    for p in doc["data"]:
        ls = []
        for ws in p["lines"]:
            l = Line(ws, p["page"])
            if l.y1 < TOP["g"] or l.y0 > BOT["g"]: continue
            if l.ar and l.size < 14:                    # compiler's Arabic gloss beside English text
                en = [w for w in ws if not AR.search(w["t"])]
                if sum(len(LAT.findall(w["t"])) for w in en) < 2: gloss.append(("g", l.page, l.t)); continue
                gloss.append(("g", l.page, " ".join(w["t"] for w in l.ws if AR.search(w["t"])))); l = Line(en, p["page"])
            ls.append(l)
        prev = None
        for l in ls:
            l.gap = 99 if prev is None else l.y0 - prev.y1; l.brk = prev is None
            n = QNUM.match(l.t); num = int(re.sub(r"\D", "", n.group(0)) or 0) if n else 0
            head = l.ar and l.size > 17
            new = l.brk or l.gap > 9 or head or l.ar or prev.ar or (num >= 12 and not re.match(r"^\s*\d+[-–]\d", l.t) and l.x0 < 60)
            if new: blocks.append([])
            blocks[-1].append(l); prev = l
    return doc, [b for b in blocks if b]


def wrap(ls, R=559.5):
    """re-join soft wraps; labelled lines always start fresh"""
    out = []
    for l in ls:
        if out:
            p = out[-1]
            if p.last_x1 + l.fw + 2.2 > R and not label(l.t)[0] and not re.match(r"^[\[(]?\d[\])]", l.t): p.join(l); p.last_x1 = l.x1; continue
        c = copy.copy(l); c.ws = list(l.ws); c.last_x1 = l.x1; out.append(c)
    return out


def opt(ls, lab=None):
    a = copy.copy(ls[0]); a.ws = list(ls[0].ws)
    for x in ls[1:]: a.join(x)
    l0, rest = label(a.t)
    return dict(lab=l0 if lab else None, t=rest if lab else a.t, u=a.u, l=a)


def solve(ls):
    """list of raw lines -> list of question dicts, plus leftover lines"""
    w = wrap(ls); labs = [label(l.t)[0] for l in w]
    # dialogue 'A: ... / B: ...' is not an option list
    for i in range(len(w) - 1):
        if re.match(r"^A\s*:", w[i].t) and re.match(r"^B\s*:", w[i + 1].t) and not any(re.match(r"^C\s*:", x.t) for x in w): labs[i] = labs[i + 1] = None
    starts = [i for i, a in enumerate(labs) if a == "A"]
    if starts and any(a and a != "A" for a in labs):
        qs, left, cur = [], [], 0
        for si, s in enumerate(starts):
            stop = starts[si + 1] if si + 1 < len(starts) else len(w)
            opts = []; j = s
            while j < stop:
                if labs[j] or not opts: opts.append([w[j]])
                elif len(opts) < 4 or w[j - 1].last_x1 > 400 and not stemlike(w[j].t): opts[-1].append(w[j])
                else: break
                j += 1
            qs.append(dict(stem=w[cur:s], opts=[opt(o, True) for o in opts], lab=True)); cur = j
        return qs, w[cur:]
    n = len(w)
    if n < 2: return [], w
    # several unlabelled questions glued together
    for i in range(4, n - 2):
        if stemlike(w[i].t) and w[i].u < .3 and re.search(r"\?|\.{3,}|…", w[i].t) and sum(x.u > .6 for x in w[max(0, i - 4):i]) == 1:
            a, la = solve2(w[:i]); b, lb = solve2(w[i:]); 
            if a and b: return a + b, la + lb
    return solve2(w)


def solve2(w):
    n = len(w)
    sent = SENT.search(w[0].t); multi = MULTI.search(w[0].t)
    smin = 2 if multi and not (sent and "underlined" not in w[0].t.lower() and not re.search("join|following (clause|phrase)", w[0].t)) else 1
    r = n - 1
    if sent and r > 4 and r % 4 == 0:
        k = r // 4; g = [opt(w[1 + i * k:1 + i * k + k]) for i in range(4)]
        if sum(x["u"] > .9 for x in g) == 1 and all(x["u"] > .9 or x["u"] < .1 for x in g): return [dict(stem=w[:1], opts=g, lab=False)], []
    dia = max((k + 1 for k in range(n) if re.match(r"^[AB]\s*:\s", w[k].t)), default=0)
    if dia and n > 4 and n - dia < 4: return [], w
    if n - 4 >= smin: return [dict(stem=w[:n - 4], opts=[opt([l]) for l in w[n - 4:]], lab=False)], []
    if n - smin >= 2: return [dict(stem=w[:smin], opts=[opt([l]) for l in w[smin:]], lab=False)], []
    return [], w


def grammar(d):
    notes = []; doc, blocks = gram_blocks(d, notes); sec, fname = SRC["g"]
    models, residual = [], []; cur = None; i = 0

    def full(q): return len(q["opts"]) >= 4

    def nopts(ls): return sum(1 for l in ls if label(l.t)[0])

    NUMD = re.compile(r"^[\-\s]*[\[(]?\s*\d\s*(?:[\])]|[-.])\s*\S")
    ORDOPT = re.compile(r"^(?:\(?\s*[A-Da-d]\s*[\).-]?)?\s*[\[(]?\s*\d\s*[\])]?(?:[\s,.\-–]*[\[(]?\s*\d\s*[\])]?)*[\s.,]*$")

    def newq(b, loose=False):
        if loose: return bool(re.search(r"\?\s*[\"”]?$|\.{3,}|…", b[0].t) or re.match(r"^\W*(choose|in which|which|to which)", b[0].t, re.I)) or b[0].ar
        return bool(re.search(r"\?\s*[\"”]?$|\.{3,}|…", b[0].t) or STEM_START.match(b[0].t) or re.match(r"^(choose|in which|which)", b[0].t, re.I)) or b[0].ar

    def special(i):
        """items whose parts are separated by blank lines: sentence choice, sentence ordering, clause insertion"""
        b = blocks[i]; t = b[0].t
        ordq = re.search(r"\bparagraph|which sentence can we add", t, re.I) and not re.search("CAPITALI|PUNCTU|WORD ORDER", t, re.I)
        if ordq:
            buf, j = [], i
            while j < len(blocks) and len(buf) < 30:
                if j > i and blocks[j][0].ar: break
                buf += [(x, j) for x in blocks[j]]; j += 1
                w = wrap([x for x, _ in buf])
                k = next((k for k in range(2, len(w)) if ORDOPT.match(w[k].t) and sum(bool(ORDOPT.match(x.t)) for x in w[k:k + 4]) == 4), None)
                if k is not None:
                    if len(w) > k + 4: return None
                    o = w[k:k + 4]; lab = label(o[0].t)[0]
                    return [dict(stem=w[:k], opts=[opt([x], bool(lab)) for x in o], lab=bool(lab))], j
            return None
        if SENT.search(t) and not MULTI.search(re.sub("following", "", t)) and not any(label(x.t)[0] for x in b[1:]):
            stem = wrap(b[:1]); groups = [b[1:]] if len(b) > 1 else []; j = i + 1; best = None
            if label(blocks[j][0].t)[0] and len(b) == 1: return None
            while True:
                W = [wrap(g) for g in groups]; flat = [x for g in W for x in g]
                raw = [x for g in groups for x in g]
                cand = None
                if len(flat) == 4: cand = [[x] for x in flat]
                elif len(raw) % 4 == 0 and raw:
                    m = len(raw) // 4; cand = [raw[a * m:a * m + m] for a in range(4)]
                elif len(groups) == 4: cand = groups
                if cand:
                    os_ = [opt(c) for c in cand]; us = [o["u"] for o in os_]
                    if sum(u > .9 for u in us) == 1 and all(u > .9 or u < .1 for u in us): best = (os_, j)
                if best or j >= len(blocks) or newq(blocks[j], True) and not (len(flat) < 4 and SENT.search(t) and "?" not in blocks[j][0].t and "..." not in blocks[j][0].t) or len(groups) >= 6 or QNUM.match(blocks[j][0].t): break
                if blocks[j][0].brk and groups and blocks[j][0].t[:1].islower(): groups[-1] = groups[-1] + blocks[j]
                else: groups.append(blocks[j])
                j += 1
            if best: return [dict(stem=stem, opts=best[0], lab=False)], best[1]
        return None

    pend = []
    def flush():
        for l in pend: residual.append(("g", l.page, l.t))
        pend.clear()
    while i < len(blocks):
        b = blocks[i]; i += 1; l = b[0]; sq = re.sub(r"\s+", "", l.t)
        if l.ar and l.size > 17 and sq.startswith("النموذج"):
            flush(); n = int(re.sub(r"\D", "", sq)); want = cur["n"] + 1 if cur else 1
            if n != want and sorted(str(n)) == sorted(str(want)): n = want
            assert n == want, (l.page, l.t)
            cur = dict(sec=sec, n=n, src=fname, sha=doc["sha256"], page=l.page, passages=[], questions=[]); models.append(cur); continue
        if cur is None or l.ar or JUNK.search(l.t): notes += [("g", x.page, x.t) for x in b]; continue
        sp = special(i - 1) if not pend else None
        if sp:
            for q in sp[0]: q["ls"] = q["stem"] + [o["l"] for o in q["opts"]]; q["p"] = None; cur["questions"].append(q)
            i = sp[1]; continue
        ls = pend + b; pend = []
        qs, left = solve(ls)
        nxt = blocks[i] if i < len(blocks) else None
        nx_ok = nxt and not nxt[0].ar and not JUNK.search(nxt[0].t)
        last = qs[-1] if qs else None
        # an unfinished question continues in the next block (blank line before options, or page turn)
        if nx_ok:
            gap = 99 if nxt[0].brk else nxt[0].gap
            nl = label(nxt[0].t)[0]; nq = QNUM.match(nxt[0].t) and not nl
            grow = False
            if last is None or not last["opts"]: grow = not nq or len(ls) < 2 and not re.search(r"\w{3}", ls[-1].t)
            elif last["lab"] and not full(last): grow = bool(nl) and nl != "A" or (nxt[0].brk and not stemlike(nxt[0].t) and not nq)
            elif not full(last):
                und = any(o["u"] > .6 for o in last["opts"])
                if nxt[0].brk: grow = len(nxt) <= 4 - len(last["opts"]) + 1 and not stemlike(nxt[0].t) and not nq
                elif not und and gap < 45 and not nq: 
                    t2, _ = solve(ls + nxt); grow = bool(t2) and len(t2) == 1 and sum(o["u"] > .6 for o in t2[0]["opts"]) == 1
            elif SENT.search(ls[0].t) and not any(o["u"] > .6 for o in last["opts"]) and gap < 45 and not nq and not stemlike(nxt[0].t):
                t2, _ = solve(ls + nxt); grow = bool(t2) and len(t2) == 1 and sum(o["u"] > .6 for o in t2[0]["opts"]) == 1
            if grow and len(ls) < 26: pend = ls; continue
        for q in qs:
            q["ls"] = q["stem"] + [o["l"] for o in q["opts"]]; q["p"] = None; cur["questions"].append(q)
        residual += [("g", x.page, x.t) for x in left]
    flush()
    return models, residual, notes


# ------------------------------------------------------------------ classification
def classify(q):
    """-> (type, verified_index|None, status, reasons)"""
    if q.get("ans") is not None: return "open", None, "AUTO_CONFIRMED", []
    o = q["opts"]; under = [i for i, x in enumerate(o) if x["u"] >= .6]; faint = [i for i, x in enumerate(o) if .1 < x["u"] < .6]
    why = []
    if len(o) == 1:
        if under: return "open", None, "AUTO_CONFIRMED", []
        return "open", None, "NEEDS_REVIEW", ["no_underline"]
    if not q["stem"]: why.append("missing_stem")
    if not under: why.append("no_underline")
    if len(under) > 1: why.append("multiple_underlines")
    if faint: why.append("partial_underline")
    if len(o) == 2 and not (len(under) == 1 and not faint): why.append("two_options")
    if len(o) > 4: why.append("too_many_options")
    labs = [x["lab"] for x in o]
    if any(labs) and labs != list("ABCD")[:len(o)]: why.append("option_labels")
    ts = [norm(x["t"]) for x in o]
    if len(set(ts)) < len(o) and (len(under) != 1 or ts.count(ts[under[0]]) > 1): why.append("duplicate_options")
    if any(not x["t"].strip() for x in o): why.append("empty_option")
    tr = q.get("tr") or []
    q["xcheck"] = None
    if len(tr) == len(o) + 1 and sum(u for _, u in tr[1:]) == 1 and len(under) == 1:
        q["xcheck"] = [u for _, u in tr[1:]].index(True) == under[0]
        if not q["xcheck"]: why.append("translation_disagrees")
    idx = under[0] if len(under) == 1 and not why else None      # flagged items never carry an answer
    return "mcq", idx, "AUTO_CONFIRMED" if not why else "NEEDS_REVIEW", why


def norm(t): return re.sub(r"\s+", " ", t).strip()   # case and punctuation matter in STEP grammar items


if __name__ == "__main__":
    models, residual, notes = main(sys.argv[1], sys.argv[2])
    tot = Counter(); why = Counter()
    for m in models:
        c = Counter()
        for q in m["questions"]:
            q["cls"] = classify(q); c[q["cls"][0], q["cls"][2]] += 1; tot[m["sec"], q["cls"][0], q["cls"][2]] += 1
            for w in q["cls"][3]: why[m["sec"], w] += 1
            if q.get("xcheck") is not None: tot[m["sec"], "xcheck", q["xcheck"]] += 1
        m["count"] = c
    if len(sys.argv) > 3:
        for m in models: print(m["sec"], m["n"], "p", m["page"], "pass", len(m["passages"]), dict((f"{a[0]}/{b[0]}", n) for (a, b), n in m["count"].items()))
    for k, v in sorted(tot.items(), key=str): print(k, v)
    for k, v in sorted(why.items()): print("  ", k, v)
    print("residual", Counter(r[0] for r in residual), "notes", len(notes))
    import pickle; pickle.dump((models, residual, notes), open(sys.argv[2], "wb"))
