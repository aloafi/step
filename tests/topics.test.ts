import test from "node:test";
import assert from "node:assert/strict";
import { topics } from "../src/lib/topics.ts";
import { GRAMMAR } from "../src/lib/skills.ts";
const ids = (q: string) => topics(q).map((x) => x.id);
test("a topic is found by the name students use", () => {
  assert.equal(ids("المبني للمجهول")[0], "pass"); assert.equal(ids("مجهول")[0], "pass"); assert.equal(ids("قاعدة المضارع التام")[0], "perf"); assert.equal(ids("المضارع")[0], "pres");
  assert.equal(ids("passive")[0], "pass"); assert.equal(ids("if")[0], "if"); assert.equal(ids("ضمائر الوصل")[0], "rel"); assert.equal(ids("علامات الترقيم")[0], "mech"); assert.equal(ids("حروف الجر")[0], "prep");
});
test("half a word is enough, two letters are not", () => { assert.equal(ids("مستقب")[0], "fut"); assert.deepEqual(ids("مض"), []); assert.deepEqual(ids("ca"), []); });
test("other searches stay as they were", () => { for (const q of ["قطعة التدخين", "panda", "النمل", "Suez Canal", ""]) assert.deepEqual(ids(q), [], q); });
test("all the rules together", () => { assert.deepEqual(topics("القواعد"), [{ id: "", name: "ملخص القواعد" }]); });
test("every topic can be found", () => { for (const s of GRAMMAR) assert.ok(["المضارع البسيط", "الماضي البسيط", "المضارع التام", "المستقبل", "الشرط", "must", "passive", "المصدر", "الكلام المنقول", "السؤال المذيل", "الضمائر", "whose", "حروف الجر", "much", "المقارنة", "الظروف", "أدوات الربط", "ترتيب الجملة", "الترقيم", "اكتشف الخطأ", "الردود"].some((q) => ids(q).includes(s.id)), s.id); });
