#!/usr/bin/env python3
"""Stage 1 - geometry pass.

Turns a PDF into one JSON record per page: visual text lines, each word with its
bounding box and the fraction of its width covered by an underline.

Usage: extract_lines.py SOURCE.pdf OUT.json
Resumable: finished pages are kept in OUT.json.partial and skipped on re-run.
Needs: poppler-utils (pdftotext), pdfplumber.
"""
import sys, os, json, hashlib, subprocess, html, re, unicodedata
from concurrent.futures import ProcessPoolExecutor
import pdfplumber

# FR-003 thresholds (points)
MAX_H, DY_MIN, DY_MAX, MIN_OVERLAP = 3.0, -2.5, 4.0, 0.70
CHUNK = 20


def poppler_words(pdf, a, b):
    out = subprocess.run(["pdftotext", "-bbox", "-f", str(a), "-l", str(b), pdf, "-"],
                         capture_output=True, text=True, check=True).stdout
    pages = []
    for block in re.split(r"<page ", out)[1:]:
        pages.append([(float(x0), float(y0), float(x1), float(y1), html.unescape(t)) for x0, y0, x1, y1, t in
                      re.findall(r'<word xMin="([-\d.]+)" yMin="([-\d.]+)" xMax="([-\d.]+)" yMax="([-\d.]+)">(.*?)</word>', block)])
    return pages


AR = re.compile("[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]")


def logical_ar(cs):
    """Rebuild one Arabic word in reading order from its glyphs (ligatures stay whole)."""
    cs = sorted(cs, key=lambda c: -(c["x0"] + c["x1"]))
    out, run = [], []
    for c in cs:
        t = unicodedata.normalize("NFKC", c["text"])
        if re.fullmatch(r"[A-Za-z0-9.,:%]+", t) and (run or t not in ".,:"):
            run.append(t); continue
        out += run[::-1]; run = []
        out.append(t)
    return "".join(out + run[::-1]).strip()


def rgb(c):
    if c is None: return None
    if isinstance(c, (int, float)): c = [c]
    c = [v for v in c if isinstance(v, (int, float))]
    if len(c) == 1: c = c * 3
    if len(c) == 4: c = [(1 - v) * (1 - c[3]) for v in c[:3]]
    return [round(float(v), 2) for v in c[:3]] if len(c) >= 3 else None


def do_chunk(args):
    pdf, a, b = args
    words = poppler_words(pdf, a, b)
    recs = []
    with pdfplumber.open(pdf, pages=list(range(a, b + 1))) as doc:
        for off, page in enumerate(doc.pages):
            H = float(page.height)
            segs, fills = [], []
            for r in list(page.rects) + list(page.lines):
                h, w = abs(r["bottom"] - r["top"]), abs(r["x1"] - r["x0"])
                if h <= MAX_H and w >= 1.5:
                    segs.append((r["x0"], r["x1"], (r["top"] + r["bottom"]) / 2))
                elif h > 6 and w > 6 and h < 60 and r.get("fill"):
                    fills.append((r["x0"], r["top"], r["x1"], r["bottom"], rgb(r.get("non_stroking_color"))))
            chars = page.chars
            ws = []
            for x0, y0, x1, y1, t in words[off]:
                cy = (y0 + y1) / 2
                cs = [c for c in chars if x0 - .5 <= (c["x0"] + c["x1"]) / 2 <= x1 + .5 and c["top"] - 1 <= cy <= c["bottom"] + 1 and c["upright"]]
                if not cs: continue            # rotated watermark
                base = max(c["bottom"] for c in cs)
                size = max(c["size"] for c in cs)
                desc = base - 0.21 * size       # approx. baseline
                cov = 0.0
                for sx0, sx1, sy in segs:
                    if desc - 1 <= sy <= base + DY_MAX:
                        cov += max(0, min(x1, sx1) - max(x0, sx0))
                hl = next((f[4] for f in fills if f[0] - 1 <= (x0 + x1) / 2 <= f[2] + 1 and f[1] - 1 <= cy <= f[3] + 1), None)
                if AR.search(t): t = logical_ar(cs)
                ws.append(dict(t=t, b=[round(v, 1) for v in (x0, y0, x1, y1)], u=round(min(1, cov / max(.1, x1 - x0)), 2),
                               s=round(size, 1), bold="Bold" in cs[0]["fontname"], c=rgb(cs[0].get("non_stroking_color")), h=hl))
            # cluster words into visual lines
            ws.sort(key=lambda w: ((w["b"][1] + w["b"][3]) / 2, w["b"][0]))
            lines = []
            for w in ws:
                cy = (w["b"][1] + w["b"][3]) / 2
                if lines and abs(lines[-1]["cy"] - cy) < 0.42 * max(8, w["s"]): lines[-1]["w"].append(w)
                else: lines.append(dict(cy=cy, w=[w]))
            for l in lines: l["w"].sort(key=lambda w: w["b"][0])
            recs.append(dict(page=a + off, h=H, lines=[l["w"] for l in lines],
                             images=[[round(float(i[k]), 1) for k in ("x0", "top", "x1", "bottom")] for i in page.images]))
            page.close()
    return recs


def main(pdf, out):
    sha = hashlib.sha256(open(pdf, "rb").read()).hexdigest()
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
    part, done = out + ".partial", {}
    if os.path.exists(part):
        for line in open(part):
            r = json.loads(line)
            if r.get("sha") == sha: done[r["page"]] = r
    jobs = [(pdf, a, min(n, a + CHUNK - 1)) for a in range(1, n + 1, CHUNK)
            if any(p not in done for p in range(a, min(n, a + CHUNK - 1) + 1))]
    with open(part, "a") as f, ProcessPoolExecutor(2) as ex:
        for recs in ex.map(do_chunk, jobs):
            for r in recs:
                r["sha"] = sha; done[r["page"]] = r; f.write(json.dumps(r, ensure_ascii=False) + "\n")
            f.flush()
    assert sorted(done) == list(range(1, n + 1)), "missing pages"
    json.dump(dict(sha256=sha, pages=n, data=[done[p] for p in range(1, n + 1)]), open(out, "w"), ensure_ascii=False)
    os.remove(part)
    print(out, n, "pages", sha[:12])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
