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
test("an uncertain one is not guessed", () => { assert.equal(fit("order", "Which one is right?", "Yes, I do."), -1); assert.equal(fit("mech", "", "He left on Monday."), -1); assert.equal(fit("rel", "And here's Emma, the friend …… lives next door.", "that"), -1); });
test("a pattern takes the word that asks for it", () => {
  assert.equal(led("+ V-ing", "Bob enjoys …… games on his PC."), "enjoys + V-ing");
  assert.equal(led("+ شخص + V1", "Does Chris have to go home now? Let him …… a while longer."), "let + شخص + V1");
  assert.equal(led("will + V1", "I …… go."), "will + V1");
});
test("a badly written sentence says what slipped", () => {
  const say = (w: string, r: string) => fit("mech", "", r, w);
  assert.equal(say("He arrived on monday, September 3.", "He arrived on Monday, September 3."), 0);
  assert.equal(say("The Girl and her mother left.", "The girl and her mother left."), 5);
  assert.equal(say("You're test will be next week.", "Your test will be next week."), 2);
  assert.equal(say("Paul doesnt have a car.", "Paul doesn't have a car."), 3);
  assert.equal(say("My favorite sport's are golf and tennis.", "My favorite sports are golf and tennis."), 4);
  assert.equal(say("Who is going to win.", "Who is going to win?"), 6);
  assert.equal(say("After school ended we left.", "After school ended, we left."), 1);
});
