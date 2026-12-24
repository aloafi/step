"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useDashboard } from "@/lib/api";
import { SECTIONS, SET, type Catalog } from "@/lib/types";
import { bloom } from "@/lib/bloom";
import { trail } from "@/lib/trail";
import { count, Icon, Stairs, Top } from "./bits";
import Account from "./Account";
import Flame from "./Flame";
import Install from "./Install";
import Progress from "./Progress";
import Road from "./Road";
import SoundSwitch from "./SoundSwitch";
import Transfer from "./Transfer";
import Wave from "./Wave";

/** Before the first answer there is nothing to measure: one flame that wants to be lit stands in the place of the numbers. */
function First() {
  return <Link className="first" href="/quick" onClick={bloom}><span aria-hidden="true"><Flame lit={false} /><Flame lit /></span><b>أشعل نارك</b><em className="btn c-green">ابدأ</em></Link>;
}

export default function Home({ catalog }: { catalog: Catalog }) {
  const { data: d } = useDashboard();
  const fresh = !!d && !d.solved && !d.last && !d.words && !d.streak;
  // remembered on the device, so the right one of the two is there from the first frame (the page head reads it)
  useEffect(() => { if (!d) return; try { if (fresh) localStorage.removeItem("step-did"); else localStorage.setItem("step-did", "1"); } catch {} if (fresh) document.documentElement.dataset.new = "1"; else delete document.documentElement.dataset.new; }, [d, fresh]);
  return (
    <div className="page">
      <Top end={<Account />}><Link className="icon-btn" href="/search" aria-label="البحث"><Icon name="find" /></Link></Top>
      <h1 className="sr">STEP MASTER</h1>
      <Road d={d} />
      {d?.last ? (
        <div className="resume">
          <i className="fill" aria-hidden="true" style={{ "--v": d.last.answered / Math.max(1, d.last.total) } as React.CSSProperties} />
          <div className="grow"><strong dir="auto" className={d.last.name ? "name" : ""}>{d.last.name || d.last.title}</strong><span className="sub">{d.last.answered} من {d.last.total}</span></div>
          <Link className="btn c-green" href={`/m/${d.last.model}/play?mode=${d.last.mode}${d.last.passage ? `&p=${d.last.passage}${trail(d.last.passage)?.ear ? "&ear=1" : ""}` : ""}`}>أكمل</Link>
        </div>
      ) : d && !fresh ? (
        <div className="resume">
          <div className="grow"><strong>تدريب سريع</strong><span className="sub">10 أسئلة قواعد</span></div>
          <Link className="btn c-green" href="/quick">ابدأ</Link>
        </div>
      ) : null}
      {!d || fresh ? <First /> : null}
      {fresh ? null : <Progress d={d} catalog={catalog} />}
      <nav className="sections" aria-label="الأقسام">
        {SECTIONS.map((s) => {
          const ms = catalog.models.filter((m) => m.section === s.id);
          const n = s.id === "vocabulary" ? Math.ceil(catalog.vocab / SET) : ms.length;
          const total = ms.reduce((a, m) => a + m.q, 0), done = ms.reduce((a, m) => a + (d?.models[m.id]?.done ?? 0), 0);
          const vocab = s.id === "vocabulary", all = vocab ? catalog.vocab : total, got = vocab ? Math.min(d?.words ?? 0, all) : done;
          return (
            <Link key={s.id} href={`/s/${s.id}`} className={`section-card c-${s.color}`} onClick={bloom}>
              <Wave value={all ? got / all : 0} />
              <b dir="ltr">{s.en}</b><span>{vocab ? `${all} كلمة` : `${n} نموذج`}{got ? <em>{vocab ? `تعرف ${got}` : `حللت ${got}`}</em> : null}</span>
              <Stairs value={all ? got / all : 0} />
            </Link>
          );
        })}
      </nav>
      <nav className={`kit ${!!d?.mistakes === !!d?.saved?.length ? "odd" : ""}`} aria-label="التدريب">
        <Link className="drill wide" href="/daily" onClick={bloom} aria-label={d?.daily ? `تحدي اليوم، ${[...d.daily].filter((x) => x === "1").length} من 10` : "تحدي اليوم"}><span className="mini-10" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={d?.daily ? (d.daily[i] === "1" ? "yes" : "no") : ""} style={{ "--i": i } as React.CSSProperties} />)}</span><b>تحدي اليوم</b></Link>
        <Link className="drill wide" href="/mock" onClick={bloom}><svg className="t-watch" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="32" r="22" /><path d="M30 4v6M47 12l3-3" /><path className="hand" d="M30 32V18" /></svg><b>اختبار محاكي</b></Link>
        <Link className="drill" href="/duel" prefetch={false}><span className="t-duel" aria-hidden="true"><Flame lit /><i className="blue"><Flame lit /></i></span><b>تحدَّ صاحبك</b></Link>
        <Link className="drill" href="/quick" onClick={bloom}><svg className="t-aim" viewBox="0 0 60 60" aria-hidden="true"><circle cx="27" cy="33" r="22" /><circle cx="27" cy="33" r="11" /><path d="M27 33L49 11M42 10v8h8" /></svg><b>تدريب سريع</b></Link>
        <Link className="drill" href="/repeated" onClick={bloom}><i className="t-same" aria-hidden="true"><u /><u /><u /></i><b>الأكثر تكرارًا</b></Link>
        {d?.mistakes ? <Link className="drill" href="/mistakes" onClick={bloom} aria-label={`الأخطاء، ${count(d.mistakes)}`}><span className="t-fix" aria-hidden="true"><Icon name="again" size={30} /><em key={d.mistakes}>{d.mistakes > 99 ? "99+" : d.mistakes}</em></span><b>أخطاؤك</b></Link> : null}
        {d?.saved?.length ? <Link className="drill" href="/saved" onClick={bloom} aria-label={`المحفوظة، ${count(d.saved.length)}`}><span className="t-kept" aria-hidden="true"><Icon name="keep" size={34} /><em key={d.saved.length}>{d.saved.length}</em></span><b>المحفوظة</b></Link> : null}
      </nav>
      <footer className="foot"><Transfer /><Install /><SoundSwitch /><a href="https://t.me/stepacademy" rel="noreferrer" target="_blank">المصدر: أكاديمية ستيب المجانية</a></footer>
    </div>
  );
}
