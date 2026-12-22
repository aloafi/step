#!/usr/bin/env python3
"""Stage 1b - ruled tables and figures.
vocab  SOURCE.pdf OUT.json   two-column synonym table -> cells with English / Arabic words apart
figs   SOURCE.pdf OUT.json   bounding boxes of charts, photos and ruled tables on every page
"""
import sys, json, re
from concurrent.futures import ProcessPoolExecutor
import pdfplumber
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from extract_lines import poppler_words, logical_ar, AR


def vocab(pdf, out):
    res = []
    with pdfplumber.open(pdf) as d:
        for i, p in enumerate(d.pages):
            words = poppler_words(pdf, i + 1, i + 1)[0]
            for t in p.find_tables():
                for row in t.rows:
                    for c in row.cells:
                        if not c: continue
                        ws = [w for w in words if c[0] <= (w[0] + w[2]) / 2 <= c[2] and c[1] <= (w[1] + w[3]) / 2 <= c[3]]
                        lines = []
                        for w in sorted(ws, key=lambda w: (w[1] + w[3]) / 2):
                            cy = (w[1] + w[3]) / 2
                            if lines and abs(lines[-1][0] - cy) < 5: lines[-1][1].append(w)
                            else: lines.append([cy, [w]])
                        en, ar = [], []
                        for _, l in lines:
                            l.sort()
                            en.append(" ".join(w[4] for w in l if not AR.search(w[4])))
                            a = [w for w in l if AR.search(w[4])]
                            for w in a[::-1]:
                                cs = [k for k in p.chars if w[0] - .5 <= (k["x0"] + k["x1"]) / 2 <= w[2] + .5 and k["top"] - 1 <= (w[1] + w[3]) / 2 <= k["bottom"] + 1]
                                ar.append(logical_ar(cs))
                        if en or ar: res.append(dict(page=i + 1, bbox=[round(v, 1) for v in c], en="\n".join(x for x in en if x), ar=" ".join(ar)))
    json.dump(res, open(out, "w"), ensure_ascii=False); print(len(res), "cells")


def figs_chunk(a):
    pdf, lo, hi = a; r = []
    with pdfplumber.open(pdf, pages=list(range(lo, hi + 1))) as d:
        for p in d.pages:
            ts = []
            if len(p.rects) + len(p.lines) > 8:
                for t in p.find_tables():
                    x0, y0, x1, y1 = t.bbox
                    if len(t.rows) >= 2 and len(t.cells) >= 4 and x1 - x0 > 120 and y0 > 60: ts.append([round(v, 1) for v in t.bbox])
            im = [[round(float(i[k]), 1) for k in ("x0", "top", "x1", "bottom")] for i in p.images]
            r.append(dict(page=p.page_number, tables=ts, images=im)); p.close()
    return r


def figs(pdf, out, n):
    with ProcessPoolExecutor(2) as ex:
        r = [x for c in ex.map(figs_chunk, [(pdf, a, min(n, a + 19)) for a in range(1, n + 1, 20)]) for x in c]
    json.dump(r, open(out, "w")); print(sum(len(x["tables"]) for x in r), "tables")


if __name__ == "__main__":
    if sys.argv[1] == "vocab": vocab(*sys.argv[2:4])
    else: figs(sys.argv[2], sys.argv[3], int(sys.argv[4]))
