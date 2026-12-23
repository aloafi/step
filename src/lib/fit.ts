const GAP = /[\s.\u2026_-]*(?:\u2026|\.{3,}|_{3,}|-{4,})[.\u2026_\-\s]*/u;
/** Which rule of a topic a question is about: its place in the topic's list, or -1 when that is not certain. It reads the right answer inside the sentence. */
export function fit(topic: string, question: string, answer: string, wrong = ""): number {
  if (topic === "mech") return wrong ? slip(wrong, answer) : -1;
  if (topic === "order") return /\(\d\)\W+\(\d\)/.test(answer) ? 2 : !wrong || bag(wrong) !== bag(answer) ? -1 : /\b(?:always|never|usually|often|sometimes)\b/i.test(answer) && answer.split(/\s+/).length < 11 ? 1 : 0;
  if (topic === "fix") return !answer || answer === "-" || answer === "had" || /\bdon't \[/.test(question) ? -1 : /ing$/.test(answer) && !/^is /.test(answer) ? 0 : /^(?:is|are|have|was|were|doesn't|don't|gather|there are)\b/i.test(answer) && !/\bif i\b/i.test(question) ? 2 : /\b(?:yesterday|last (?:night|week|month|meeting|lecture))\b|in our \S*last/i.test(question) ? 1 : -1;
  const a = answer.toLowerCase().replace(/\u2019/g, "'").trim().replace(/[.,!?]+$/, ""), t = question.toLowerCase().replace(/\u2019/g, "'"), cut = t.search(GAP), before = cut < 0 ? t : t.slice(0, cut), prev = /([a-z']+)\s*$/.exec(before)?.[1] ?? "", full = t.replace(GAP, ` ${a} `), next = cut < 0 ? "" : t.slice(cut).replace(GAP, "");
  const on = (...r: [RegExp, number][]) => r.find(([x]) => x.test(a))?.[1] ?? -1;
  if (topic === "rep" && !/\basked\b/.test(before) && /\b(?:knows?|idea|understand|remember|tell me|sure)\b[^.]*\b(?:where|what|how|when|why|who|which)\s*$/.test(before)) return 0;
  if (a.split(/\s+/).length > 6) return -1;
  switch (topic) {
    case "pres": return /^(?:am|is|are)$/.test(a) ? (/^\w+ing\b/.test(next) ? 1 : -1) : on([/\b(?:am|is|are|'m|'s|'re)\b.*ing\b/, 1], [/ing\b/, -1], [/^(?:\w+|do(?:es)?n't \w+)$/, 0]);
    case "past": return on([/used to/, 2], [/\b(?:was|were)\b.*ing\b/, 1], [/^(?:was|were|\w+ed|went|saw|did|came|took|got|gave|made|said|told|bought|left|won|met|ate|broke|stood|didn't \w+)\b/, 0]);
    case "perf": return on([/^(?:for|since)$/, 2], [/\bhad\b/, 1], [/\b(?:have|has|haven't|hasn't)\b/, 0]);
    case "fut": return /going to/.test(a) ? 1 : /\b(?:will|won't|shall)\b/.test(a) ? 0 : /^\w+$/.test(a) && !/ing$/.test(a) && /\b(?:when|until|as soon as|after|before)\b[^.,]*$/.test(before) ? 2 : -1;
    case "if": return /\b(?:wish|if only)\b/.test(before) ? 4 : /^(?:\d+\)\s*)?if\b[^.]*,/.test(full) && /^[a-z]+$/.test(a) && !/ed$|^(?:were|was|had)$/.test(a) && !/\b(?:will|would|can|could|might|may|should|must)(?:n't)?\b|'(?:ll|d)\b|won't/.test(full) ? 3 : !/\bif\b|\bunless\b/.test(full) ? -1 : /\b(?:would|could|might)(?:n't| not)? have (?!an?\b|the\b|to\b|more\b)[a-z]/.test(full) ? 2 : /\b(?:would|could|might|wouldn't|couldn't)\b|'d\b/.test(full) ? 1 : /\bwill\b|\bwon't\b|'ll\b/.test(full) ? 0 : -1;
    case "modal": return /\bable to$/.test(a) ? 3 : on([/^had to/, 2]) === 2 ? 2 : /^(?:would|could)$/.test(a) && /\byou\b/.test(t.slice(cut)) ? 1 : on([/^(?:can|must|should|might|may|could|will)\b/, 0]) === 0 || /\b(?:can|must|should|might|may|could|will)$/.test(before.trim()) ? 0 : -1;
    case "pass": return on([/\b(?:has|have|had|will|should|must|can|could)\b.*\b(?:been|be)\b|^(?:been|be)\b/, 2], [/\b(?:was|were)\b/, 1], [/\b(?:is|are|am)\b/, 0]);
    case "verb": return /ing\b/.test(a) ? (/^(?:of|about|before|after|for|in|without|by|from|at|on|to|when|while)$/.test(prev) ? 3 : /^(?:enjoy|finish|keep|mind|avoid|stop|suggest)/.test(prev) ? 0 : -1) : /^to \w/.test(a) ? (/^(?:want|need|seem|hope|decide|plan|planne|promise|refuse|agree|learn|expect|try|trie|remember|forget|forgot|manage|offer|start|begin|began|like|love|prefer|able|easy|hard|important|difficult|economical|necessary|ready|happy)(?:s|d|ed)?$/.test(prev) ? 1 : /\b(?:asks?|asked|tells?|told|wants?|wanted|allow(?:s|ed)?|invited|reminded) (?:me|him|her|you|them|us|(?:the|his|her|their|my) \w+)\s*$/.test(before) ? 5 : /\b(?:went|came|borrowed|stopped)\b[^.]*$/.test(before) ? 6 : -1) : /^[a-z]+$/.test(a) && /\b(?:can|could|should|must|might)(?:n't| not)?(?: (?:you|i|he|she|we|they))?\s*$|\bcan't\s*$/.test(before) ? 4 : /\b(?:make|makes|made|let|help)\b(?: \w+){1,3}\s*$/.test(before) ? 2 : -1;
    case "rep": return /^would \w/.test(a) && /\b(?:said|thought|suggested|promised)\b/.test(before) ? 3 : /\btold\b|\basked (?:me|him|her|the \w+)\s*$/.test(before) && /^(?:not )?to\b/.test(a) ? 2 : /\basked\b|\bwanted to know if\b/.test(before) ? 1 : /\b(?:know|remember|tell me|sure)\b[^.]*\b(?:where|what|how|when|why|who|which)\b/.test(full) ? 0 : -1;
    case "ask": return on([/^(?:so|neither) /, 2], [/^(?:is|are|was|were|do|does|did|has|have|can|could|will|would|should)(?:n't)? (?:it|he|she|they|you|we|i)$/, /,\s*$/.test(before) ? 1 : -1], [/^(?:do|does|did)$/, 0], [/^(?:do|does|did) (?:it|he|she|they|you|this|your|the)\b(?: \w+){1,3}$/, 0], [/^(?:who|whose)$/, 3], [/^which$/, 4], [/^(?:has|have|is|are|does|do|will|did|can)(?:n't)?$/, /,\s*$/.test(before) && /^(?:he|she|it|they|you|we)\b/.test(next) ? 1 : -1]);
    case "pron": return on([/sel(?:f|ves)$/, 2], [/^(?:my|mine|your|yours|his|hers|their|theirs|our|ours|its)$/, 1], [/^(?:i|he|she|they|we|him|them|us|me)$/, 0]);
    case "rel": return on([/^who$/, 0], [/^whom$/, 1], [/^(?:which|whose)$/, 2]);
    case "prep": return a === "at" && /^(?:\d|night|noon|midnight)/.test(next) ? 0 : a === "on" && /^(?:\w+day\b|(?:january|february|march|april|may|june|july|august|september|october|november|december)\s*\d)/.test(next) ? 1 : a === "in" && /^(?:\d+|\w+teen|ten|five|twenty|thirty|a few) (?:minutes|hours|days|weeks)\b/.test(next) ? 3 : (a === "on" && /^(?:depend|concentrate|focus|rel(?:y|ie))s?$/.test(prev)) || (a === "for" && /^appl(?:y|ied)$/.test(prev)) ? 4 : a === "in" && /^(?:\d{3}|the (?:morning|afternoon|evening)|january|february|march|april|may|june|july|august|september|october|november|december)/.test(next) ? 2 : -1;
    case "quant": return on([/^(?:too |so |as |how )?(?:many|few|a few|fewer|several)$/, 0], [/^(?:too |so |as |how )?(?:much|little|a little|less)$/, 1], [/^(?:some|any)$/, 2], [/^(?:a lot|lots|plenty)(?: of)?$/, 3]);
    case "comp": return on([/^too\b|\benough\b/, 3], [/^(?:the )?(?:most \w+|\w+est|best|worst|least \w+)$/, 1], [/^(?:much )?(?:more \w+|less \w+|\w+er)(?: than)?$|^than$/, 0], [/^as\b/, 2]);
    case "form": return on([/^(?:hard|fast|late|early)$/, 2], [/^(?!definitely|really|absolutely|completely|extremely)\w+ly$/, 0]);
    case "link": return on([/^(?:so|because|because of|therefore)$/, 0], [/^(?:although|though|even though)$/, 1], [/^(?:in order to|so as to|to|so that)$/, 2], [/^(?:neither|nor)$/, 3], [/^(?:but|however)\b/, 4], [/^(?:when|while)$/, 5], [/^(?:for example|in addition)$/, 6], [/^(?:as long as|provided that|provided)$/, 7]);
    default: return -1;
  }
}
/** A pattern that begins with a plus is completed with the word of the question that asks for it: "enjoys + V-ing". */
export function led(form: string, question: string): string {
  if (!form.startsWith("+")) return form;
  const cut = question.search(GAP), before = cut < 0 ? "" : question.slice(0, cut), word = /شخص/.test(form) ? /.*\b(make|makes|made|let|help)\b/i.exec(before)?.[1] : /([a-z']+)\s*$/i.exec(before)?.[1];
  return word ? `${word.toLowerCase()} ${form}` : form;
}
/** the words of a sentence whatever their order: two sentences with the same bag differ in the order alone */
const bag = (t: string) => t.toLowerCase().replace(/[^a-z0-9'\s]/g, "").trim().split(/\s+/).sort().join(" ");
/** What the first slip of a badly written sentence is, as the place of its rule in the topic: letters, apostrophes, the end, then commas. */
function slip(wrong: string, right: string): number {
  const cut = (t: string) => t.replace(/[\u2018\u2019`]/g, "'").trim().split(/\s+/), a = cut(wrong), b = cut(right); if (a.length !== b.length) return -1;
  const bare = (w: string) => w.replace(/[^a-z0-9]/gi, ""), off = b.map((r, i) => [a[i], r] as const).filter(([w, r]) => w !== r);
  if (off.some(([w, r]) => /^you're$/i.test(w) && /^your$/i.test(r))) return 2;
  const letters = off.filter(([w, r]) => bare(w).toLowerCase() === bare(r).toLowerCase()); if (letters.length !== off.length || !off.length) return -1;
  for (const [w, r] of letters) {
    if (bare(w) !== bare(r)) return bare(r)[0] === bare(r)[0]?.toUpperCase() ? 0 : 5;
    const inner = (x: string) => x.replace(/[^a-z']/gi, "");
    if (inner(w) !== inner(r)) return /n't|^(?:who|it|he|she|that|what|there)'s|'(?:re|m|ll|ve|d)\b/i.test(r) ? 3 : 4;
  }
  if (/\?["\u201d]?$/.test(right.trim()) && !/\?["\u201d]?$/.test(wrong.trim())) return 6;
  return /^(?:after|when|if|although|because|while|before|since)\b/i.test(right) && letters.some(([w, r]) => r.endsWith(",") && !w.endsWith(",")) ? 1 : -1;
}
