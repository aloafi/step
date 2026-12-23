import test from "node:test";
import assert from "node:assert/strict";
import { fit, led } from "../src/lib/fit.ts";
test("the rule follows the right answer", () => {
  assert.equal(fit("fut", "When I …… writing this paper, I'm going for a coffee.", "finish"), 2);
  assert.equal(fit("fut", "Don't worry, I…………. send my son to help you.", "will"), 0);
  assert.equal(fit("if", "If I ……… you, I would accept the offer.", "were"), 1);
  assert.equal(fit("if", "If he …… harder, he would have passed.", "had worked"), 2);
  assert.equal(fit("verb", "Bob enjoys …… games on his PC.", "playing"), 0);
  assert.equal(fit("verb", "Eric often dreamed of …… a summer in Japan.", "spending"), 3);
  assert.equal(fit("perf", "I have known Alex …… ten years.", "for"), 2);
});
test("an uncertain one is not guessed", () => { assert.equal(fit("order", "Which sentence is right?", "He is always late."), -1); assert.equal(fit("rel", "And here's Emma, the friend …… lives next door.", "that"), -1); });
test("a pattern takes the word that asks for it", () => {
  assert.equal(led("+ V-ing", "Bob enjoys …… games on his PC."), "enjoys + V-ing");
  assert.equal(led("+ شخص + V1", "Does Chris have to go home now? Let him …… a while longer."), "let + شخص + V1");
  assert.equal(led("will + V1", "I …… go."), "will + V1");
});
