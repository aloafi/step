import test from "node:test";
import assert from "node:assert/strict";
import { costs, pace } from "../src/lib/pace.ts";
const q = (id: string, p?: string) => ({ id, text: "one two three four", opts: [{ t: "a" }, { t: "b" }], p });
test("a passage is read once, before its first question", () => {
  const c = costs([q("1", "P"), q("2", "P"), q("3")], [{ id: "P", text: "word ".repeat(300) }]);
  assert.deepEqual(c, [178, 28, 28]);
});
test("the clock starts at the first question and ends after the last", () => {
  const c = [178, 28, 28];
  assert.equal(pace(c, 0), 0); assert.equal(pace(c, 1), 3); assert.equal(pace(c, 2), 3);
  assert.equal(pace(c, 89 / 234), 0.5); assert.equal(pace(c, 206 / 234), 2);
});
