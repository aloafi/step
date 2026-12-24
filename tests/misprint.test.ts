import test from "node:test";
import assert from "node:assert/strict";
import { slips } from "../src/lib/misprint.ts";
test("a misprint is found by its place, not by the word alone", () => {
  const line = "When wind causes the blades to spin, they tum the shaft. The tuning shaft provides power", got = slips(line);
  assert.deepEqual(got.map((s) => [line.slice(s.start, s.start + s.wrong.length), s.right]), [["tum", "turn"], ["tuning", "turning"]]);
  assert.deepEqual(slips("The birds spread their wings and the winds blew."), []);
});
test("the wrong word is taken at its own place when it comes twice", () => {
  const line = "It has a lot in common, but it is available o other organisms", [s] = slips(line);
  assert.equal(line.slice(s.start - 1, s.start + 2), " o "); assert.equal(s.right, "to");
});
