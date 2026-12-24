/** Grammar topics by the names students know them by, for the search. */
const NAMES: Record<string, string> = {
  pres: "المضارع البسيط|المضارع المستمر|الحاضر|present simple|present continuous", past: "الماضي البسيط|الماضي المستمر|past simple|past continuous|used to",
  perf: "المضارع التام|الماضي التام|present perfect|past perfect|since", fut: "المستقبل|future|will|going to", if: "الشرط|الجملة الشرطية|الجمل الشرطية|التمني|conditional|conditionals|if|wish",
  modal: "الأفعال المساعدة|الأفعال الناقصة|modal|modals|can|could|must|should|might|had to", pass: "المبني للمجهول|passive voice", verb: "المصدر|gerund|infinitive|ing", rep: "الكلام المنقول|الكلام غير المباشر|reported speech|indirect speech",
  ask: "الأسئلة|السؤال المذيل|تكوين السؤال|question tag|tag questions|neither do", pron: "الضمائر|ضمائر الملكية|pronouns|possessive|reflexive", rel: "ضمائر الوصل|الأسماء الموصولة|relative clause|relative pronouns|who|whom|which|whose",
  prep: "حروف الجر|prepositions", quant: "الكميات|المعدود وغير المعدود|much|many|few|little|countable|uncountable|quantifiers", comp: "المقارنة|التفضيل|صيغ المقارنة|comparative|superlative|than", form: "الظروف|الصفات|الصفة والظرف|adverbs|adjectives",
  link: "الربط|أدوات الربط|الروابط|conjunctions|although|because|neither nor", order: "ترتيب الجملة|ترتيب الكلمات|ترتيب الفقرة|word order", mech: "الترقيم|علامات الترقيم|الحروف الكبيرة|الحرف الكبير|الفاصلة|capitalization|punctuation|comma|capital letters",
  fix: "اكتشف الخطأ|تصحيح الخطأ|اكتشاف الأخطاء|error correction", talk: "الردود|المحادثات|responses",
};
const NOISE = new Set(["قاعده", "قواعد", "درس", "شرح", "اساله", "تدريب", "في", "عن", "grammar", "rule", "rules", "the"]);
const bare = (t: string) => t.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").split(/[^\p{L}\d]+/u).filter(Boolean).map((w) => w.replace(/^(?:وال|بال|ال|لل)(?=.{2,})/, ""));
const INDEX = Object.entries(NAMES).flatMap(([id, names]) => names.split("|").map((name) => ({ id, name, words: bare(name) })));
/** the topics that fit what was typed, best first; an empty id stands for all the rules together */
export function topics(q: string): { id: string; name: string }[] {
  const all = bare(q), ask = all.filter((w) => !NOISE.has(w)); if (!all.length) return [];
  if (!ask.length) return all.some((w) => /^(قاعده|قواعد|grammar|rules?)$/.test(w)) ? [{ id: "", name: "ملخص القواعد" }] : [];
  // a word counts when it is whole, or when enough of it has been typed
  const fit = (w: string, x: string) => (x === w ? 2 : w.length > 2 && x.startsWith(w) ? 1 : 0), best = new Map<string, { id: string; name: string; score: number }>();
  for (const { id, name, words } of INDEX) {
    const got = ask.map((w) => Math.max(0, ...words.map((x) => fit(w, x)))); if (got.includes(0)) continue;
    const score = got.reduce((a, b) => a + b, 0) / (2 * Math.max(words.length, ask.length)), was = best.get(id); if (!was || was.score < score) best.set(id, { id, name, score });
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 3).map(({ id, name }) => ({ id, name }));
}
