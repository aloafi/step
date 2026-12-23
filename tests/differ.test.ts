import test from "node:test";
import assert from "node:assert/strict";
import { differ } from "../src/lib/differ.ts";
const words = (t: string, m: number[]) => m.flatMap((_, i) => (i % 2 ? [] : [t.slice(m[i], m[i + 1])]));
const both = (a: string, b: string) => { const d = differ(a, b); return d && [words(a, d[0]), words(b, d[1])]; };

test("a moved word is marked where it stands in each", () => assert.deepEqual(both("He always is late for class.", "He is always late for class."), [["always"], ["always"]]));
test("a capital letter or a comma counts", () => {
  assert.deepEqual(both("My friend lives in paris now.", "My friend lives in Paris now."), [["paris"], ["Paris"]]);
  assert.deepEqual(both("When I arrived they left early.", "When I arrived, they left early."), [["arrived"], ["arrived,"]]);
});
test("neighbours join", () => assert.deepEqual(both("She has not been there since May.", "She did not go there since May."), [["has", "been"], ["did", "go"]]));
test("short or unrelated options are left alone", () => { assert.equal(differ("has been", "have been"), null); assert.equal(differ("The cat sat on it", "Why did nobody tell me that"), null); assert.equal(differ("the same words in here", "the same words in here"), null); });
