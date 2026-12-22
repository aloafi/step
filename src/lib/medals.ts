export type Counts = Record<string, number>;
/** what earns bronze, silver and gold */
export const MEDALS: { id: string; name: string; art: string; steps: [number, number, number]; unit: string }[] = [
  { id: "solved", name: "حلّال", unit: "سؤالًا", steps: [100, 500, 2000], art: "M5 13l4 4L19 7" },
  { id: "streak", name: "ما ينقطع", unit: "أيام متتالية", steps: [3, 7, 30], art: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z" },
  { id: "models", name: "ختّام", unit: "نماذج كاملة", steps: [1, 10, 50], art: "M6 21V4h12l-3 4 3 4H6" },
  { id: "words", name: "قاموس", unit: "كلمة تعرفها", steps: [50, 150, 280], art: "M5 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5zM19 5h-4a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h4z" },
  { id: "perfect", name: "بلا خطأ", unit: "نتائج كاملة", steps: [1, 5, 20], art: "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" },
  { id: "fixed", name: "عنيد", unit: "أخطاء تجاوزتها", steps: [10, 50, 200], art: "M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4" },
  { id: "daily", name: "متحدٍّ", unit: "تحديات يومية", steps: [3, 10, 30], art: "M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" },
  { id: "mock", name: "جاهز", unit: "اختبارات محاكية", steps: [1, 5, 15], art: "M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v4l3 2M10 2h4" },
  { id: "skills", name: "متمكّن", unit: "مهارات متقنة", steps: [1, 8, 21], art: "M12 3l8 4.5v9L12 21l-8-4.5v-9z" },
];
export const tier = (m: (typeof MEDALS)[number], c: Counts) => m.steps.filter((n) => (c[m.id] ?? 0) >= n).length;
const KEY = "step-medals";
export const seen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
export const see = (c: Counts) => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(MEDALS.map((m) => [m.id, Math.max(tier(m, c), seen()[m.id] ?? 0)])))); } catch {} };
