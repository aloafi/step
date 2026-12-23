import test from "node:test";
import assert from "node:assert/strict";
import { look } from "../src/lib/gloss.ts";
test("a form leads to its word", () => {
  assert.equal(look("absorbed")?.base, "absorb"); assert.equal(look("Industries,")?.base, "industry"); assert.equal(look("emitting")?.base, "emit"); assert.equal(look("scientists’")?.base, "scientist"); assert.equal(look("gradually")?.base, "gradually");
});
test("a word that only looks like another is left alone", () => { for (const w of ["summer", "the", "during", "a", "1998"]) assert.equal(look(w), null); assert.equal(look("towers")?.base, "tower"); assert.equal(look("customer")?.base, "customer"); });
