import test from "node:test";
import assert from "node:assert/strict";
import { textWords } from "../src/lib/textwords.ts";
import type { Model } from "../src/lib/types";
const pad = " The people of the city went to the market and then they went home again with their friends and their children after the long day was over.";
const model = (id: string, texts: string[]): Model => ({ id, section: "reading", n: 1, title: id, questions: [], passages: texts.map((t, i) => ({ id: `${id}${i}`, n: i, label: null, en: null, ar: null, origin: "", text: t + pad + pad, audio: null, figs: [] })) });
test("a word counts once a passage, whatever its form, and each text once", () => {
  const a = "Farmers produce a lot of food in this region. They produced more food than ever before.", b = "The factory produces many cars, and the disease spread quickly through the town.";
  const { words, texts } = textWords([model("r1", [a, b]), model("r2", [a]), null]); assert.equal(texts, 2);
  assert.equal(words.find((x) => x.w === "produce")?.n, 2); assert.ok(words[0].n >= words.at(-1)!.n); assert.equal(words.find((x) => x.w === "disease")?.n, 1); assert.ok(!words.some((x) => x.w === "food" && x.n > 1));
});
test("the example is a whole sentence with the word in it", () => {
  const { words } = textWords([model("r1", ["It is called a disease and it is bad. The disease spread quickly through the whole town."])]), w = words.find((x) => x.w === "disease"); assert.equal(w?.ex, "The disease spread quickly through the whole town.");
});
