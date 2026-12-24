export type SectionId = "reading" | "grammar" | "listening" | "vocabulary";
export type Mode = "learning" | "exam";
export type ModelCard = { id: string; section: SectionId; n: number; title: string; q: number; mcq: number; /** nearly every passage comes with its text */ texts?: boolean };
export type Catalog = { models: ModelCard[]; vocab: number };
export type Figure = { src: string; w: number; h: number; page: number };
export type Passage = { id: string; n: number; label: string | null; en: string | null; ar: string | null; origin: string; text: string | null; /** the source prints this text in another model, named here */ from?: string; /** what a recording is about, told by the source above its questions */ scene?: string; audio: string | null; figs: Figure[] };
export type Question = { id: string; m: string; p: string | null; type: "mcq" | "open"; text: string; lang: string; ok: boolean; n?: number; s?: string | null; again?: boolean; opts: { l: string; t: string }[] };
export type Model = { id: string; section: SectionId; n: number; title: string; passages: Passage[]; questions: Question[] };
export type Reveal = { ok: boolean; a: string | null; at: string | null; tr: string[] | null; /** the translation is not the source's own but written by AI */ trai?: boolean | null; src: string | null; ai: string | null; /** the sentence of the passage that holds the answer */ clue?: string; /** that sentence in Arabic, written by AI */ gist?: string; /** where the telling words of the question stand: start, end, start, end */ signs?: number[]; /** what belongs in the place of the wrong word; "-" when it only has to go */ fix?: string; c?: boolean | null };
export type Saved = { o: string | null; c?: boolean | null };
export type Dashboard = { me?: { name: string; prefs: { goal?: string; exam?: string } } | null;
  solved: number; correct: number; streak: number; today: boolean; ice?: number[]; week?: number[]; daily?: string | null; /** days since the last finished mock exam */ mock?: number | null; path?: { n: number; w: number; f: number }; words?: number; saved?: string[]; completed: number; mistakes: number;
  models: Record<string, { done: number; attempts: number }>; passages: Record<string, number>;
  last: { model: string; title: string; section: SectionId; mode: Mode; passage: string | null; /** of the passage, when the student was inside one */ name?: string | null; answered: number; total: number } | null;
};
/** one person's way through a duel; marks are "1" and "0" in the order of the questions */
export type Run = { name: string; me: boolean; time: number; marks: string };
export type Result = { mode: Mode; model: string | null; mock?: boolean; day?: string | null; duel?: string | null; passage: string | null; total: number; correct: number; wrong: number; blank: number; time: number; items: (Question & Reveal & Saved)[] };
export type Word = { id: string; w: string; s: string; ar: string | null; /** the meaning was written by AI, the source gives none */ ai?: boolean; /** a sentence of the passages that uses it */ ex?: string | null; lvl: number; x: number; seen: boolean; d?: number | null; /** its recording, for a word that is not in the list of synonyms */ clip?: string };

export const SECTIONS: { id: SectionId; en: string; color: string }[] = [
  { id: "reading", en: "Reading", color: "blue" },
  { id: "grammar", en: "Grammar", color: "green" },
  { id: "listening", en: "Listening", color: "orange" },
  { id: "vocabulary", en: "Synonyms", color: "violet" },
];
export const SET = 24;
export const passageTitle = (p: Passage) => p.en || p.ar || p.label || `Passage ${String(p.n).padStart(2, "0")}`;
export const count = (n: number) => (n === 1 ? "سؤال واحد" : n === 2 ? "سؤالان" : n <= 10 ? `${n} أسئلة` : n % 100 > 10 ? `${n} سؤالًا` : `${n} سؤال`);
