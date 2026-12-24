import test from "node:test";
import assert from "node:assert/strict";
import { around, pattern } from "../src/lib/find.ts";
const lit = (text: string, terms: string[]) => { const p = pattern(terms); return p ? text.split(p).filter((_, i) => i % 2) : []; };
test("the whole word is lit however it is written", () => {
  assert.deepEqual(lit("الزراعة أهم من الزراعه", ["زراعه"]), ["الزراعة", "الزراعه"]);
  assert.deepEqual(lit("Volcanoes and a volcano.", ["volcano"]), ["Volcanoes", "volcano"]);
  assert.deepEqual(lit("إلى مستشفى", ["الي", "مستشفي"]), ["إلى", "مستشفى"]);
});
test("a word with vowel marks is found, a sign is only a sign", () => {
  assert.deepEqual(lit("تُصنَع يدويًا", ["تصنع"]), ["تُصنَع"]);
  assert.deepEqual(lit("a+b (c)", ["+b"]), ["a+b"]);
});
test("nothing to look for lights nothing", () => { assert.equal(pattern([]), null); assert.equal(pattern(["a"]), null); });
test("a long line starts near the word that was found", () => {
  const line = "ذهب أغلب تبغ الثمانينيات إلى السجائر وكانت تصنع باليد حتى سجل آلته. وتوسع التدخين بعدها", cut = around(line, pattern(["تدخين"]));
  assert.ok(cut.startsWith("…") && cut.length < 45 && cut.endsWith("بعدها") && cut.includes("التدخين"), cut);
  assert.equal(around("قطعة قصيرة عن النحل", pattern(["نحل"])), "قطعة قصيرة عن النحل");
  assert.equal(around(line, null), line);
});
