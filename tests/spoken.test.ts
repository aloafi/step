// npm test: the page and the voice must cut and count a text the same way, so the rules are pinned here
import test from "node:test";
import assert from "node:assert/strict";
import { passageLines, places, sayWords, sentences, spoken } from "../src/lib/spoken.ts";

const nums = (t: string) => passageLines(t).map((l) => l.n);

test("numbered paragraphs that run together get their own lines", () => {
  const l = passageLines("1) Statistics is a branch of mathematics. It is old.2) The people who gather statistics are called statisticians.3) A sample must be fair.");
  assert.deepEqual(l.map((x) => x.n), [1, 2, 3]);
  assert.equal(l[1].bits[0], "The people who gather statistics are called statisticians.");
});
test("a number that does not follow the last one stays in the text", () => {
  assert.deepEqual(nums("(1) It began in 1980. 5) of them left. (2) It ended."), [1, 2]);
  assert.deepEqual(nums("The price rose by 1.3 billion. It fell again."), [null]);
});
test("a list inside a sentence is not a paragraph", () => assert.deepEqual(nums("There are three drives: (1) the galvanometer, (2) the magnet, and (3) the tuning fork."), [null]));
test("a second passage starts counting again", () => assert.deepEqual(nums("## Passage A\n1) One.2) Two.\n## Passage B\n1) One again."), [null, 1, 2, null, 1]));
test("nothing of the text is lost", () => {
  const t = "(1) First [u]word[/u] here. (2) Second, with U.S. in it.\nA last line";
  const flat = (s: string) => s.replace(/\W+/g, "");
  assert.equal(flat(passageLines(t).map((l) => (l.n ?? "") + l.bits.join("")).join("")), flat(t));
});
test("abbreviations and underlined pairs stay in one sentence", () => {
  assert.equal(sentences("Avicenna died in 1037 A.D. at the age of 57.").length, 1);
  assert.equal(sentences("It was called [u]the best. Of all[/u] times.").length, 1);
});
test("a gap is said as blank, and every spoken word has a place on the page", () => {
  const t = "I have known Alex …………. ten years, haven't I?";
  assert.match(spoken(t), /Alex blank ten years/);
  assert.equal(places(t).length, sayWords(spoken(t)).length);
  for (const [a, b] of places(t)) assert.ok(a < b && b <= t.length);
});

test("a word the source prints wrongly is said right and still lights in its own place", () => {
  const shown = "When wind causes the blades to spin, they tum the shaft. The tuning shaft provides power.";
  assert.equal(spoken(shown), "When wind causes the blades to spin, they turn the shaft. The turning shaft provides power.");
  const at = places(shown), words = sayWords(spoken(shown)); assert.equal(at.length, words.length);
  assert.equal(shown.slice(...at[words.indexOf("turn")]), "tum"); assert.equal(shown.slice(...at[words.indexOf("turning")]), "tuning");
});
