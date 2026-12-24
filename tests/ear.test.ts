import test from "node:test";
import assert from "node:assert/strict";
import { heard, heardPart, lengths, lineOf, long } from "../src/lib/ear.ts";
import type { Model } from "../src/lib/types";
const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");
const model = (id: string, texts: (string | null)[], opts: { ok?: number; open?: number; figs?: boolean } = {}): Model => ({
  id, section: id[0] === "r" ? "reading" : "listening", n: 1, title: id,
  passages: texts.map((text, i) => ({ id: `${id}-p${i}`, n: i, label: null, en: `T${i}`, ar: null, origin: "", text, audio: null, figs: opts.figs ? [{ src: "", w: 1, h: 1, page: 1 }] : [] })),
  questions: texts.flatMap((_, i) => [...Array(opts.ok ?? 2)].map((_, k) => ({ id: `${id}-q${i}${k}`, m: id, p: `${id}-p${i}`, type: "mcq" as const, text: "?", lang: "en", ok: true, opts: [] })).concat([...Array(opts.open ?? 0)].map((_, k) => ({ id: `${id}-o${i}${k}`, m: id, p: `${id}-p${i}`, type: "open" as never, text: "?", lang: "en", ok: true, opts: [] })))),
});
test("only passages that work as a recording", () => {
  assert.deepEqual(heard([model("r01", [words(75), words(20, "short"), words(900, "long"), null])]).map((x) => [x.id, x.s, x.n]), [["r01-p0", 30, 2]]);
  assert.equal(heard([model("r02", [words(75)], { figs: true })]).length, 0);
  assert.equal(heard([model("r03", [words(75)], { open: 3 })]).length, 0);
  assert.equal(heard([model("l01", [words(75)]), null]).length, 0);
});
test("the same text is there once, with the most questions", () => {
  assert.deepEqual(heard([model("r01", [words(75)]), model("r02", [words(75)], { ok: 4 }), model("r03", [words(75)], { ok: 3 })]).map((x) => x.id), ["r02-p0"]);
});
test("shortest first, in three parts that hold everything", () => {
  const l = heard([model("r01", [words(300, "c"), words(75, "a"), words(150, "b")])]); assert.deepEqual(l.map((x) => long(x.s)), ["0:30", "1:00", "2:00"]);
  assert.deepEqual(lengths([1, 2, 3, 4, 5]), [[1, 2], [3, 4], [5]]); assert.deepEqual(lengths([]), [[], [], []]);
});
test("the listening part of a mock is what follows the grammar", () => {
  const q = (id: string, p: string | null = null) => ({ id, p });
  assert.deepEqual([...heardPart([q("r1", "a"), q("g1"), q("g2"), q("r2", "b"), q("r3", "b"), q("r4", "c")])], ["b", "c"]);
  assert.equal(heardPart([q("r1", "a"), q("g1")]).size, 0); assert.equal(heardPart([q("r1", "a")]).size, 0); assert.equal(heardPart([]).size, 0);
});
test("a question about a word comes with its sentence", () => {
  const L = [{ n: 1, bits: ["Plants grow. ", "Many species live here."] }, { n: 3, bits: ["They come from a single species of mustard. ", "It is old."] }], cut = (q: string, p: number[] = []) => { const r = lineOf(q, L, p); return r && [r.text, r.text.slice(r.at, r.at + r.len)]; };
  assert.deepEqual(cut("The word “species” in paragraph (3) is closest in meaning to......", [3]), ["They come from a single species of mustard.", "species"]);
  assert.deepEqual(cut("The word species in the passage is closest in meaning to"), ["Many species live here.", "species"]);
  assert.deepEqual(cut("The pronoun “they” in paragraph (3) refers to", [3]), ["They come from a single species of mustard.", "They"]);
  assert.equal(cut("What is the main idea of the passage?"), null); assert.equal(cut("Why does the writer mention “mustard” seeds?"), null); assert.equal(cut("The word “zebra” is closest in meaning to"), null);
});
