#!/usr/bin/env python3
"""Stage 3 - turns parsed structures into the normalized bank and an audit report.

Usage: build_bank.py DIR bank.pkl BANK.json AUDIT.json
"""
import sys, json, re, pickle, hashlib, unicodedata
from collections import Counter, defaultdict
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import parse_bank as P
sys.modules["__main__"].Line = P.Line
D, PK, OUT, AUD = sys.argv[1:5]
models, residual, notes = pickle.load(open(PK, "rb"))
FIGS = [(p, b) for p, b in json.load(open(f"{D}/figs.json")) if p not in (69, 89, 172)]


def clean(t):
    t = unicodedata.normalize("NFC", t)
    t = re.sub(r"\(\s*\)\s*(\d+)", r"(\1)", t)
    t = t.replace("تأكدوا من الحل بأنفسكم في الاختبار", " ")
    # letters that the PDF spacing detached from their Arabic word
    t = re.sub(r"(?<=[\u0621-\u064a]) ([اةهيىت])(?=[\s.,،؟)]|$)", r"\1", t)
    t = re.sub(r"(?:(?<=\s)|^)ا ل(?=[\u0621-\u064a])", "ال", t); t = re.sub(r"(?:(?<=\s)|^)ال (?=[\u0621-\u064a]{2})", "ال", t)
    return re.sub(r"\s+", " ", t).strip()


def balance(t):
    t = t.strip(" -–/.")
    while t.count(")") > t.count("(") and ")" in t: i = t.rindex(")"); t = (t[:i] + t[i + 1:]).strip()
    while t.count("(") > t.count(")") and "(" in t: i = t.index("("); t = (t[:i] + t[i + 1:]).strip()
    return re.sub(r"\s+", " ", t)


def rich(lines):
    """text of several lines; underlined words keep [u]..[/u] because some items ask about them"""
    out = []
    for l in lines:
        buf, on = [], False
        full = l.u > .9
        for w in l.ws:
            u = w["u"] >= .7 and re.search(r"\w", w["t"]) is not None and not full and not l.ar
            t = w["t"]
            if u and not on: t = "[u]" + t
            if on and not u: buf[-1] += "[/u]"
            on = u; buf.append(t)
        if on: buf[-1] += "[/u]"
        out.append(clean(" ".join(buf)) if not l.ar else clean(l.t))
    return "\n".join(out)


ORDN = r"^(?:❖|\s)*(?:(?:ال)?(?:أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|سا\s?بعا|ثامنا|تاسعا|عاشرا?|حادي عشر|ثاني عشر|ثالث عشر|رابع عشر|خامس عشر|سادس عشر|سابع عشر|ثامن عشر|تاسع عشر|عشرون))[ًاٌٍ\s]*/+\s*"


def title(ts):
    en, ar = [], []
    for t in ts:
        t = clean(t); t = re.sub("[ًٌٍ]", "", t); t = re.sub(ORDN.replace("[ًاٌٍ", "[ا"), "", t)
        t = re.sub(r"\(?\s*(مكرر[^)]*)\)?|لازم نذاكر كل النماذج|\)\s*$(?<!\()", lambda m: "" if m.group(1) else m.group(0), t)
        m = re.match(r"^Passage\s+\d+$|^Recording\s*\d+$", t, re.I)
        lat = " ".join(re.findall(r"[A-Za-z0-9][A-Za-z0-9 ,.'’&:()\-–?]*", t)) if re.search(r"[A-Za-z]{2}", t) else ""
        arr = clean(re.sub(r"[A-Za-z0-9,.'’&:()\-–?/❖؟]+", " ", t)) if P.AR.search(t) else ""
        if m: en.append(("n", t)); continue
        if lat: en.append(("t", lat.strip(" -–:.(")))
        if arr: ar.append(arr)
    num = next((t for k, t in en if k == "n"), None); e = [t for k, t in en if k == "t" and len(t) > 1]
    e = balance(" — ".join(dict.fromkeys(e)))
    a = balance(re.sub(r"^(?:أول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)\s?ا\s+|[\"”]", "", clean(" ".join(dict.fromkeys(ar)))))
    if "الشكر" in a or len(a) < 3: a = ""
    if e.isupper() and len(e) > 5: e = e.title()
    e = e[:1].upper() + e[1:]
    return num, e[:90], a[:80]


def hid(*a): return hashlib.sha1("|".join(map(str, a)).encode()).hexdigest()[:12]


def paras(ls):
    if not ls: return ""
    out, R = [], max(l.x1 for l in ls)
    for i, l in enumerate(ls):
        p = ls[i - 1] if i else None
        start = re.match(r"^\s*(\(?\d+\s*[)\-]|[•●-])", l.t)
        if p and not start and (l.gap < 6 or l.page != p.page) and p.last > R - 70 and abs(l.size - p.size) < 1: out[-1] += " " + rich([l])
        else: out.append(rich([l]))
        l.last = l.ws[-1]["b"][2]
    return "\n".join(out)


bank = dict(sources={}, models=[], vocabulary=[]); seen = defaultdict(list); stats = Counter(); figs_used = set()
for m in models:
    M = dict(id=f"{m['sec'][0]}{m['n']:02d}", section=m["sec"], number=m["n"], title=f"{m['sec'].title()} {m['n']:02d}", source_file=m["src"], source_page=m["page"], passages=[], questions=[])
    nxt = next((x["page"] for x in models if x["sec"] == m["sec"] and x["n"] == m["n"] + 1), 10 ** 6)
    ps = m["passages"]
    # figure ownership: last passage heading above the figure
    fig = defaultdict(list)
    if m["sec"] == "reading":
        for pg, b in FIGS:
            if not m["page"] <= pg < nxt: continue
            own = None
            for i, p in enumerate(ps):
                y = p.get("y", 0)
                if p["page"] and (p["page"], y) <= (pg, b[1] + 12): own = i
            if own is not None: fig[own].append(dict(page=pg, bbox=b)); figs_used.add((pg, tuple(b)))
    keep, carry = {}, []
    for i, p in enumerate(ps):
        qn = sum(q["p"] is p for q in m["questions"]); num, e, a = title(p["titles"])
        body = [l for l in p["text"]]
        if not qn and not fig[i]:
            joined = " ".join(p["titles"])
            if body and sum(len(l.t) for l in body) > 200:
                carry.append((e or a, paras(body))); continue
            if re.match(r"^Passage\s+\d+", joined) and not body: carry.append((e or a, "")); continue
            if body: residual += [(m["sec"][0], l.page, l.t) for l in body]
            continue
        txt = paras(body)
        if carry:                       # Passage A / intro blocks feed the questions that follow them
            heads = [h for h, _ in carry if h]
            txt = "\n\n".join([f"## {h}\n{t}" if h else t for h, t in carry if t] + ([f"## {e or a}\n{txt}"] if txt else []))
            if heads and re.match(r"^Passage [AB]\b", e or ""): e = heads[0] if not heads[0].startswith("Passage") else " / ".join(heads + [e])
            carry = []
        P_ = dict(id=f"{M['id']}-p{len(M['passages']) + 1:02d}", order=len(M["passages"]) + 1, source_label=num, title_en=e, title_ar=a,
                  title_origin="source" if (e or a) else ("source" if num else "generated"), text=txt, source_page=p["page"], figures=fig[i])
        M["passages"].append(P_); keep[id(p)] = P_["id"]
    if carry and M["passages"]: M["passages"][-1]["text"] += "\n\n" + "\n\n".join(f"## {h}\n{t}" for h, t in carry if t)
    for k, q in enumerate(m["questions"], 1):
        typ, idx, st, why = q["cls"]
        nummatch = None
        if q.get("qt"):
            text = clean(q["qt"]); lines = [text]
        else: text = rich(q["stem"])
        mm = re.match(r"^(?:\[u\])?\s*[\[(]?\s*(?:Q\s*)?(\d{1,2}(?=\s*[\])./:\-–])|Q[I\d]?(?=\s*[:.)]))\s*[\])./:\-–]\s*(?=\S)", text) if not q.get("ar") else None
        if mm and not re.match(r"^\(\d\)", text): nummatch = mm.group(1); text = text[mm.end():]
        text = re.sub(r"^[\s.]+\n(?=\d+\.\s)", "", text); text = re.sub(r"^82\.\s", "", text)
        text = re.sub(r"^\s*[\-*•]\s*(?=[^\s\-*])", "", text); text = re.sub(r"\?{5,}", "", text).strip()
        text = re.sub(r"\s*[()]\s*[1-9]\s*$|\s*([1-9])\s*[()]\s*$|^\s*\)?\s*\(?\s*(?:[1-9])\s*[()]\s*", "", text) if q.get("ar") else text
        opts, ans = [], None
        if typ == "open":
            ans = q["ans"] if q.get("ans") else (q["opts"][0]["t"] if st == "AUTO_CONFIRMED" else None)
            if ans: ans = re.sub(r"^\s*A?\d?\s*[:)]\s*(?=\S)", "", clean(ans)) if not q.get("ar") else clean(ans).strip(" .")
            if ans: ans = ans.replace("☑", "").replace("✓", "").strip()
            if ans: ans = re.sub(r"^[-•*]\s*(?=\w)", "", ans).strip()
            if ans and ans.count('"') == 1: ans = ans.replace('"', "").strip()
            cand = None if ans or not q["opts"] else clean(q["opts"][0]["t"])
        else:
            cand = None
            for j, o in enumerate(q["opts"]): opts.append(dict(label="ABCDEFGH"[j], source_label=o["lab"], text=re.sub(r"^[-•*]\s*(?=[A-Za-z])", "", clean(o["t"])), underline=round(o["u"], 2), correct=(idx == j) if idx is not None else False))
        tr = [clean(t) for t, _ in (q.get("tr") or [])]
        if q.get("trq"): tr = [clean(q["trq"])] + tr
        h = hid(re.sub(r"\W+", " ", re.sub(r"\[/?u\]", "", text).lower()).strip(), *sorted(re.sub(r"\s+", " ", o["text"].lower()) for o in opts), ans or "")
        conf = 1.0 if q.get("xcheck") else (.97 if st == "AUTO_CONFIRMED" else round(max([o["underline"] for o in opts] or [0]) * .6, 2))
        Q = dict(id=f"{M['id']}-q{k:03d}", order=k, number=nummatch, type=typ, text=text, options=opts, answer=("ABCDEFGH"[idx] if idx is not None else None), answer_text=ans,
                 unverified_text=cand, status=st, reasons=why, confidence=conf, passage_id=keep.get(id(q["p"])) if q["p"] else None, lang="ar" if q.get("ar") else "en",
                 translation=tr if tr and len(tr) <= 6 else None, source_page=q["ls"][0].page, bbox=P.bbox([l for l in q["ls"]]), hash=h)
        M["questions"].append(Q); seen[h].append(Q["id"]); stats[m["sec"], typ, st] += 1
    bank["models"].append(M); bank["sources"][m["sec"]] = dict(file=m["src"], sha256=m["sha"])

# ---- lines the layout separates from their question; copied from the source page
JOIN = {"g26-q040": ("D", "many year ahead.")}
for M in bank["models"]:
    for q in M["questions"]:
        if q["id"] in JOIN and q["options"]:
            l, t = JOIN[q["id"]]; o = next(o for o in q["options"] if o["label"] == l)
            if not o["text"].endswith(t): o["text"] += " " + t

# ---- vocabulary
v = json.load(open(f"{D}/v.json")); bank["sources"]["vocabulary"] = dict(file=P.SRC["v"][1], sha256=v["sha256"]); vs = {}
skipped_v = []
for c in json.load(open(f"{D}/vcells.json")):
    en = c["en"]
    rows = en.split("\n") if en and all("=" in r and re.search(r"[A-Za-z].*=.*[A-Za-z]", r) for r in en.split("\n")) else [en.replace("\n", " ")]
    for r in rows:
        r = re.sub(r"^[\s=\-–]*(?:\d+\s*-)?[\s\-–]*", "", clean(r)); r = re.sub(r"[\s=]+$", "", r)
        if not re.search("[A-Za-z]", r): 
            if c["ar"] and re.search("متعدد", c["ar"]) and bank["vocabulary"]: pass
            else: skipped_v.append(c["ar"])
            continue
        p = [x.strip() for x in r.split("=")]
        ok = len(p) == 2 and all(p); w, s = (p if ok else (r, None))
        key = (w.lower(), (s or "").lower())
        it = dict(id=f"v{len(bank['vocabulary']) + 1:03d}", word=w, synonym=s, ar=c["ar"] or None, source_page=c["page"], bbox=c["bbox"], status="AUTO_CONFIRMED" if ok else "NEEDS_REVIEW", duplicate_of=vs.get(key), hash=hid(*key))
        vs.setdefault(key, it["id"]); bank["vocabulary"].append(it)
fg = []
bank["figures"] = [f for M in bank["models"] for p in M["passages"] for f in p["figures"]]
dup = {h: ids for h, ids in seen.items() if len(ids) > 1}
json.dump(bank, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
audit = dict(files=[dict(section=k, **{**x, "pages": n}) for (k, x), n in zip(bank["sources"].items(), [270, 671, 94, 5])],
             models=dict(Counter(m["section"] for m in bank["models"])), questions={"/".join(k): n for k, n in sorted(stats.items())},
             per_model=[dict(model=m["title"], pages=m["source_page"], questions=len(m["questions"]), confirmed=sum(q["status"] == "AUTO_CONFIRMED" for q in m["questions"]), needs_review=sum(q["status"] != "AUTO_CONFIRMED" for q in m["questions"]), passages=len(m["passages"])) for m in bank["models"]],
             needs_review=[dict(id=q["id"], page=q["source_page"], reasons=q["reasons"], text=q["text"][:120]) for m in bank["models"] for q in m["questions"] if q["status"] != "AUTO_CONFIRMED"],
             duplicate_groups=len(dup), duplicate_questions=sum(len(x) - 1 for x in dup.values()),
             vocabulary=dict(items=len(bank["vocabulary"]), unique=sum(not x["duplicate_of"] for x in bank["vocabulary"]), needs_review=[x["word"] for x in bank["vocabulary"] if x["status"] != "AUTO_CONFIRMED"]),
             figures=len(bank["figures"]), figures_unassigned=[p for p, b in FIGS if (p, tuple(b)) not in figs_used],
             unassigned_lines=[dict(file=a, page=b, text=c) for a, b, c in residual], compiler_notes=len(notes))
json.dump(audit, open(AUD, "w"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in audit.items() if k not in ("per_model", "needs_review", "unassigned_lines", "files")}, ensure_ascii=False, indent=1)); print(len(residual))
