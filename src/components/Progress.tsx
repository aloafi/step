import { SECTIONS, type Catalog, type Dashboard } from "@/lib/types";
import { count } from "./bits";
import Flame from "./Flame";

const DAYS = [["ح", "الأحد"], ["ن", "الإثنين"], ["ث", "الثلاثاء"], ["ر", "الأربعاء"], ["خ", "الخميس"], ["ج", "الجمعة"], ["س", "السبت"]];
const run = (n: number) => (n <= 1 ? "يوم" : n === 2 ? "يومان متتاليان" : n <= 10 ? "أيام متتالية" : n < 100 ? "يومًا متتاليًا" : "يوم متتالٍ");
const num = (n: number) => n.toLocaleString("en-US");
const GOALS = [10, 25, 50, 100, 250, 500, 1000, 2000, 3000];
const R = 44, ROUND = 2 * Math.PI * R;

/** The student's own week, accuracy and distance covered, in one panel. */
export default function Progress({ d, catalog }: { d: Dashboard | null | undefined; catalog: Catalog }) {
  const week = d?.week ?? [0, 0, 0, 0, 0, 0, 0], most = Math.max(...week, 1);
  const today = new Date(Date.now() + 3 * 3600e3).getUTCDay(); // the streak follows Riyadh days
  const lit = !!d?.today, streak = d?.streak ?? 0, solved = d?.solved ?? 0, right = solved ? (d?.correct ?? 0) / solved : 0;
  // rounded, but never 100% while there is a mistake
  const percent = right < 1 ? Math.min(99, Math.round(right * 100)) : 100, gap = right > 0 && right < 1 ? 4 : 0;
  const total = catalog.models.reduce((a, m) => a + m.q, 0);
  const parts = SECTIONS.map((s) => ({ ...s, done: catalog.models.filter((m) => m.section === s.id).reduce((a, m) => a + (d?.models[m.id]?.done ?? 0), 0) })).filter((s) => s.done);
  const done = parts.reduce((a, s) => a + s.done, 0);
  const goal = GOALS.find((g) => g > done && g < total) ?? total; // a near step, then the next one
  return (
    <section className={`me ${d ? "" : "wait"}`} aria-label="تقدمك" aria-busy={!d}>
      <div>
        <div className="streak">
          <div className="top-line">
            <Flame lit={lit} />
            {streak ? <b className={streak > 99 ? "long" : undefined}>{streak}</b> : null}
          </div>
          {streak ? <strong>{run(streak)}</strong> : null}
          <p>{lit ? "سلسلتك محفوظة اليوم" : streak ? "حل سؤالًا اليوم حتى لا تنقطع" : "حل سؤالًا وابدأ سلسلتك"}</p>
        </div>
        <ol className="week" aria-label="إجاباتك في آخر سبعة أيام">
          {week.map((n, i) => { const day = DAYS[(today + i + 1) % 7], now = i === 6; return (
            <li key={i} className={`${n ? "on" : ""} ${now ? "now" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-label={`${now ? "اليوم" : day[1]}: ${n}`}>
              <span className="slot">{n || null}<i style={n ? { height: `${16 + (n / most) * 62}%` } : undefined} /></span>{now ? "اليوم" : day[0]}
            </li>
          ); })}
        </ol>
      </div>
      <div>
        <div className="ring">
          <svg viewBox="0 0 104 104" fill="none" strokeWidth="13" aria-hidden="true">
            <g transform="rotate(-90 52 52)">
              <circle cx="52" cy="52" r={R} stroke={solved ? "var(--red)" : "var(--line)"} strokeDasharray={gap ? `${Math.max(1, ROUND * (1 - right) - gap)} ${ROUND}` : undefined} strokeDashoffset={gap ? -(ROUND * right + gap / 2) : undefined} />
              {right ? <circle cx="52" cy="52" r={R} stroke="var(--green)" strokeDasharray={`${Math.max(1, ROUND * right - gap)} ${ROUND}`} strokeDashoffset={-gap / 2} /> : null}
            </g>
          </svg>
          <div>{solved ? <b dir="ltr">{percent}%</b> : null}الدقة</div>
        </div>
        <div className="climbed">
          <p className="ends"><b>{done ? count(done) : "ابدأ الآن"}</b><span>{done < total ? `الهدف ${num(goal)}` : "أنهيت كل الأسئلة"}</span></p>
          <div className="meter" aria-hidden="true">{parts.map((s) => <i key={s.id} className={`c-${s.color}`} style={{ width: `${(s.done / goal) * 100}%` }} />)}</div>
          <p><b>{d?.completed ?? 0}</b> من {catalog.models.length} نموذج مكتمل</p>
        </div>
      </div>
    </section>
  );
}
