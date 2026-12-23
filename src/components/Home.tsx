"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { SECTIONS, SET, type Catalog } from "@/lib/types";
import { bloom } from "@/lib/bloom";
import { count, Icon, Stairs, Top } from "./bits";
import Account from "./Account";
import Flame from "./Flame";
import Install from "./Install";
import Progress from "./Progress";
import Road from "./Road";
import SoundSwitch from "./SoundSwitch";
import Transfer from "./Transfer";
import Wave from "./Wave";

export default function Home({ catalog }: { catalog: Catalog }) {
  const { data: d } = useDashboard();
  return (
    <div className="page">
      <Top end={<Account />}><Link className="icon-btn" href="/search" aria-label="البحث"><Icon name="find" /></Link></Top>
      <h1 className="sr">STEP MASTER</h1>
      <Road d={d} />
      {d?.last ? (
        <div className="resume">
          <div className="grow"><strong dir="ltr" style={{ textAlign: "right" }}>{d.last.title}</strong><span className="sub">{d.last.answered} من {d.last.total}</span></div>
          <Link className="btn c-green" href={`/m/${d.last.model}/play?mode=${d.last.mode}${d.last.passage ? `&p=${d.last.passage}` : ""}`}>أكمل</Link>
        </div>
      ) : d ? (
        <div className="resume">
          <div className="grow"><strong>تدريب سريع</strong><span className="sub">10 أسئلة قواعد</span></div>
          <Link className="btn c-green" href="/quick">ابدأ</Link>
        </div>
      ) : null}
      <Progress d={d} catalog={catalog} />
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
      <div className="pair-cards">
      <Link className="mock-card daily-card" href="/daily" onClick={bloom}><b>تحدي اليوم</b><span className="mini-10" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={d?.daily ? (d.daily[i] === "1" ? "yes" : "no") : ""} style={{ "--i": i } as React.CSSProperties} />)}</span><span>{d?.daily ? `${[...d.daily].filter((x) => x === "1").length} من 10` : "10 أسئلة"}</span></Link>
      <Link className="mock-card" href="/mock" onClick={bloom}><b>اختبار محاكي</b><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="32" r="22" /><path d="M30 4v6M47 12l3-3" /><path className="hand" d="M30 32V18" /></svg><span>بمؤقّت</span></Link>
      </div>
      <Link className="dare" href="/duel" prefetch={false}><span aria-hidden="true"><Flame lit /><i className="blue"><Flame lit /></i></span><b>تحدَّ صاحبك</b></Link>
      <div className="links">
        {d?.last ? <Link className="linkbar c-green" href="/quick"><span>تدريب سريع</span><span>يركز على نقاط ضعفك</span></Link> : null}
        {d ? <Link className="linkbar c-orange" href="/repeated"><span>الأكثر تكرارًا</span><span>بين النماذج</span></Link> : null}
        {d?.mistakes ? <Link className="linkbar" href="/mistakes"><span>مراجعة الأخطاء</span><span>{count(d.mistakes)}</span></Link> : null}
        {d?.saved?.length ? <Link className="linkbar c-violet" href="/saved"><span>الأسئلة المحفوظة</span><span>{count(d.saved.length)}</span></Link> : null}
      </div>
      <footer className="foot"><Transfer /><Install /><SoundSwitch /><a href="https://t.me/stepacademy" rel="noreferrer" target="_blank">المصدر: أكاديمية ستيب المجانية</a></footer>
    </div>
  );
}
