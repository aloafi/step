"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { rpc } from "@/lib/api";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { SECTIONS } from "@/lib/types";
import { Failed, Loading, plain, Top } from "./bits";

type Session = { access_token: string; refresh_token: string; expires_at: number };
type Opt = { option_label: string; option_text: string; underline_detected: number | null; is_correct: boolean };
type Row = {
  id: string; title: string; section: string; question_type: "mcq" | "open"; question_text: string; translation_ar: string[] | null; source_page: number; bbox: { page: number; x0: number; y0: number; x1: number; y1: number } | null;
  verified_answer_label: string | null; verified_answer_text: string | null; unverified_text: string | null; verification_status: string; review_reasons: string[]; confidence_score: number | null; source_explanation: string | null; ai_explanation: string | null; options: Opt[];
};
type Job = { id: number; section: string | null; file_name: string; status: string; total_pages: number | null; processed_pages: number };
type Stats = { status: Record<string, number>; sections: { section: string; models: number; questions: number; review: number }[]; duplicates: number; jobs: Job[] | null; page_key: string; students: number; audio: number };

const STATUS: Record<string, string> = { NEEDS_REVIEW: "تحتاج مراجعة", AUTO_CONFIRMED: "مؤكدة آليًا", ADMIN_VERIFIED: "مؤكدة من مشرف", REJECTED: "مستبعدة" };
const WHY: Record<string, string> = { no_underline: "لا يوجد خط تحت أي خيار", multiple_underlines: "أكثر من خط", partial_underline: "خط جزئي", option_labels: "ترتيب الخيارات غير منتظم", duplicate_options: "خيارات مكررة", empty_option: "خيار فارغ", two_options: "خياران فقط", too_many_options: "أكثر من أربعة خيارات", missing_stem: "نص السؤال ناقص", translation_disagrees: "الترجمة تشير إلى خيار آخر" };

async function auth(path: string, body: object): Promise<Session & { error_description?: string; msg?: string }> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg ?? j.error_description ?? String(r.status));
  if (j.access_token) j.expires_at = Date.now() / 1000 + (j.expires_in ?? 3600);
  return j;
}
const store = { get: (): Session | null => { try { return JSON.parse(localStorage.getItem("step-admin") ?? "null"); } catch { return null; } }, set: (s: Session | null) => { try { if (s) localStorage.setItem("step-admin", JSON.stringify(s)); else localStorage.removeItem("step-admin"); } catch {} } };
let session: Session | null = null;
async function token() {
  session ??= store.get();
  if (!session) throw new Error("signed out");
  if (session.expires_at - Date.now() / 1000 < 60) { session = await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token }); store.set(session); }
  return session.access_token;
}
const call = async <T,>(fn: string, body: object = {}) => rpc<T>(fn, body, await token());

export default function Admin() {
  const [state, setState] = useState<"load" | "out" | "no" | "in">("load");
  const enter = useCallback(() => { call<boolean>("admin_me").then((ok) => setState(ok ? "in" : "no")).catch(() => setState("out")); }, []);
  useEffect(enter, [enter]);
  const leave = () => { session = null; store.set(null); setState("out"); };
  if (state === "load") return <Loading />;
  if (state === "out") return <Login done={enter} />;
  if (state === "no") return <div className="empty"><strong>هذا الحساب ليس مشرفًا</strong><button className="btn" onClick={leave}>الدخول بحساب آخر</button></div>;
  return <Console leave={leave} />;
}

function Login({ done }: { done: () => void }) {
  const [join, setJoin] = useState(false), [email, setEmail] = useState(""), [pass, setPass] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      const s = await auth(join ? "signup" : "token?grant_type=password", { email, password: pass });
      if (s.access_token) { session = s; store.set(s); done(); } else { setMsg("افتح رسالة التأكيد في بريدك ثم سجّل الدخول هنا."); setJoin(false); }
    } catch (x) { const m = (x as Error).message; setMsg(/confirm/i.test(m) ? "أكّد بريدك أولًا من الرسالة المرسلة إليك." : /invalid/i.test(m) ? "البريد أو كلمة المرور غير صحيحة." : m); }
    setBusy(false);
  };
  return (
    <div className="page"><Top back="/" />
      <form className="form" onSubmit={go}>
        <h1>{join ? "إنشاء حساب المشرف" : "دخول المشرف"}</h1>
        <label>البريد<input className="field" type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>كلمة المرور<input className="field" type="password" dir="ltr" minLength={8} autoComplete={join ? "new-password" : "current-password"} required value={pass} onChange={(e) => setPass(e.target.value)} /></label>
        {msg ? <div className="warn" role="alert">{msg}</div> : null}
        <button className="btn" disabled={busy}>{join ? "إنشاء الحساب" : "دخول"}</button>
        <button type="button" className="textlink" onClick={() => { setJoin(!join); setMsg(""); }}>{join ? "لدي حساب" : "أول مرة؟ أنشئ حسابك"}</button>
      </form>
    </div>
  );
}

type Person = { name: string; email: string; created_at: string; last_seen: string; answers: number };
const when = (s: string) => new Date(s).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "short", year: "numeric" });
function Users() {
  const [q, setQ] = useState(""), [from, setFrom] = useState(0), [d, setD] = useState<{ total: number; today: number; found: number; rows: Person[] } | null>(null), [bad, setBad] = useState(false);
  const load = useCallback(() => { setBad(false); call<NonNullable<typeof d>>("admin_users", { p_search: q || null, p_offset: from }).then(setD).catch(() => setBad(true)); }, [q, from]);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  if (bad) return <Failed retry={load} />; if (!d) return <Loading />;
  return (
    <div className="people">
      <div className="stats wrap"><div className="stat"><div><b>{d.total}</b><span>حساب</span></div></div><div className="stat"><div><b>{d.today}</b><span>اليوم</span></div></div></div>
      <input className="field" type="search" aria-label="ابحث عن مستخدم" placeholder="ابحث بالاسم أو البريد" value={q} onChange={(e) => { setQ(e.target.value); setFrom(0); }} />
      <div className="scroll"><table><thead><tr><th>الاسم</th><th>البريد</th><th>الإجابات</th><th>انضم</th><th>آخر دخول</th></tr></thead>
        <tbody>{d.rows.map((p) => <tr key={p.email}><td dir="auto">{p.name}</td><td dir="ltr">{p.email}</td><td>{p.answers}</td><td>{when(p.created_at)}</td><td>{when(p.last_seen)}</td></tr>)}</tbody></table></div>
      {d.found > 30 ? <div className="row"><button className="btn ghost" disabled={!from} onClick={() => setFrom(from - 30)}>السابق</button><button className="btn ghost" disabled={from + 30 >= d.found} onClick={() => setFrom(from + 30)}>التالي</button></div> : null}
    </div>
  );
}

type Day = { d: string; students: number; answers: number };
/** two weeks as columns, today last; the number on top is today's */
function Days({ days, of, name }: { days: Day[]; of: "students" | "answers"; name: string }) {
  const top = Math.max(1, ...days.map((x) => x[of]));
  return <figure className="pulse"><figcaption><b>{days[days.length - 1][of]}</b><span>{name} اليوم</span></figcaption>
    <div dir="ltr" role="img" aria-label={`${name} في آخر أسبوعين: ${days.map((x) => x[of]).join("، ")}`}>{days.map((x, k) => <span key={x.d} title={`${x.d}: ${x[of]}`}><i style={{ height: `${Math.max(3, (x[of] / top) * 100)}%`, "--k": k } as React.CSSProperties} className={x[of] ? "" : "none"} /></span>)}</div>
    <small dir="ltr"><span>{days[0].d}</span><span>{days[days.length - 1].d}</span></small></figure>;
}
/** What is going on: who studied, how much, and which questions beat the students. */
function Pulse() {
  const [d, setD] = useState<{ days: Day[]; new: number; hard: { id: string; title: string; text: string; n: number; ok: number }[] } | null>(null), [bad, setBad] = useState(false);
  const load = useCallback(() => { setBad(false); call<NonNullable<typeof d>>("admin_pulse").then(setD).catch(() => setBad(true)); }, []);
  useEffect(load, [load]);
  if (bad) return <Failed retry={load} />; if (!d) return <Loading />;
  return (
    <>
      <div className="pulses"><Days days={d.days} of="students" name="طالب" /><Days days={d.days} of="answers" name="إجابة" /></div>
      {d.hard.length ? <section className="hardest"><h2>أصعب الأسئلة <small>نسبة من أجابها صح</small></h2>{d.hard.map((h) => <Link key={h.id} href={`/m/${h.id.slice(0, 3)}/play?mode=learning&q=${h.id}`}><b style={{ "--v": h.ok } as React.CSSProperties}>{h.ok}%</b><span dir="auto">{plain(h.text)}</span><small><bdi>{h.title}</bdi>، {h.n} إجابة</small></Link>)}</section> : null}
    </>
  );
}

function Console({ leave }: { leave: () => void }) {
  const [tab, setTab] = useState<"pulse" | "review" | "users" | "reports" | "files" | "audio">("pulse"), [stats, setStats] = useState<Stats | null>(null), [bad, setBad] = useState(false);
  const load = useCallback(() => { setBad(false); call<Stats>("admin_stats").then(setStats).catch(() => setBad(true)); }, []);
  useEffect(load, [load]);
  if (bad) return <Failed retry={load} />;
  if (!stats) return <Loading />;
  return (
    <div className="admin">
      <Top back="/"><button className="textlink" onClick={leave}>خروج</button></Top>
      <div className="stats wrap">
        {Object.entries(STATUS).map(([k, t]) => <div className="stat" key={k}><div><b>{stats.status[k] ?? 0}</b><span>{t}</span></div></div>)}
        <div className="stat"><div><b>{stats.duplicates}</b><span>مكررة</span></div></div><div className="stat"><div><b>{stats.students}</b><span>طلاب</span></div></div>
      </div>
      <div className="seg">{([["pulse", "النشاط"], ["review", "الأسئلة"], ["users", "المستخدمون"], ["reports", "البلاغات"], ["files", "الملفات"], ["audio", "الصوتيات"]] as const).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === "pulse" ? <Pulse /> : tab === "review" ? <Review pageKey={stats.page_key} changed={load} /> : tab === "users" ? <Users /> : tab === "reports" ? <Reports /> : tab === "files" ? <Files jobs={stats.jobs ?? []} changed={load} /> : <Audio />}
    </div>
  );
}

type Told = { id: string; title: string; text: string; answer: string | null; n: number; kinds: string[]; notes: string[] };
const TOLD: Record<string, string> = { answer: "الإجابة غير صحيحة", text: "السؤال ناقص أو غير واضح", voice: "الصوت" };
function Reports() {
  const [rows, setRows] = useState<Told[] | null>(null), [bad, setBad] = useState(false);
  const load = useCallback(() => { setBad(false); call<Told[]>("admin_reports").then(setRows).catch(() => setBad(true)); }, []);
  useEffect(load, [load]);
  if (bad) return <Failed retry={load} />;
  if (!rows) return <Loading />;
  if (!rows.length) return <div className="empty"><strong>لا توجد بلاغات</strong></div>;
  return <table className="table"><thead><tr><th>السؤال</th><th>الإجابة الحالية</th><th>البلاغ</th><th /></tr></thead><tbody>{rows.map((r) => (
    <tr key={r.id}><td dir="ltr">{plain(r.text)}<br /><small>{r.title}, {r.id}</small></td><td dir="auto">{r.answer ?? "—"}</td><td>{r.kinds.map((k) => TOLD[k] ?? k).join("، ")} ({r.n}){r.notes.map((x, i) => <p key={i}>{x}</p>)}</td>
      <td><button className="btn ghost small" onClick={() => void call("admin_report_done", { p_question: r.id }).then(load).catch(() => setBad(true))}>تمت المعالجة</button></td></tr>))}</tbody></table>;
}

function Review({ pageKey, changed }: { pageKey: string; changed: () => void }) {
  const [status, setStatus] = useState("NEEDS_REVIEW"), [section, setSection] = useState(""), [model, setModel] = useState(""), [search, setSearch] = useState(""), [dup, setDup] = useState(false), [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ total: number; rows: Row[] } | null>(null), [cur, setCur] = useState(0), [err, setErr] = useState("");
  const load = useCallback(() => {
    setErr("");
    call<{ total: number; rows: Row[] }>("admin_list", { p_status: status || null, p_section: section || null, p_model: model ? `${section[0]}${model.padStart(2, "0")}` : null, p_search: search || null, p_dup: dup, p_offset: offset })
      .then((d) => { setData(d); setCur((c) => Math.min(c, Math.max(0, d.rows.length - 1))); }).catch(() => setErr("تعذّر تحميل القائمة"));
  }, [status, section, model, search, dup, offset]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setOffset(0); setCur(0); };
  const row = data?.rows[cur];
  return (
    <>
      <div className="filters">
        <select className="field" aria-label="الحالة" value={status} onChange={(e) => reset(setStatus)(e.target.value)}><option value="">كل الحالات</option>{Object.entries(STATUS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <select className="field" aria-label="القسم" value={section} onChange={(e) => { reset(setSection)(e.target.value); setModel(""); }}><option value="">كل الأقسام</option>{SECTIONS.slice(0, 3).map((s) => <option key={s.id} value={s.id}>{s.en}</option>)}</select>
        <input className="field" aria-label="رقم النموذج" inputMode="numeric" placeholder="رقم النموذج" disabled={!section} value={model} onChange={(e) => reset(setModel)(e.target.value.replace(/\D/g, "").slice(0, 2))} />
        <input className="field" type="search" placeholder="بحث" aria-label="بحث" value={search} onChange={(e) => reset(setSearch)(e.target.value)} />
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={dup} onChange={(e) => { reset(setDup)(e.target.checked); if (e.target.checked) setStatus(""); }} />المكررة فقط</label>
        <Export />
      </div>
      {err ? <div className="warn" role="alert">{err}<button className="textlink" onClick={load}>أعد المحاولة</button></div> : null}
      {!data ? <Loading /> : !row ? <div className="empty"><strong>لا توجد أسئلة بهذه التصفية</strong></div> : (
        <div className="review">
          <div>
            <div className="list">{data.rows.map((r, i) => <button key={r.id} aria-current={i === cur} onClick={() => setCur(i)}>{plain(r.question_text).slice(0, 110) || "—"}<small>{r.title}, {r.id}</small></button>)}</div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 10, alignItems: "center" }}><button className="btn ghost small" disabled={!offset} onClick={() => setOffset(offset - 25)}>السابق</button><span dir="ltr">{offset + 1}–{offset + data.rows.length} / {data.total}</span><button className="btn ghost small" disabled={offset + 25 >= data.total} onClick={() => setOffset(offset + 25)}>التالي</button></div>
          </div>
          <Editor key={row.id} row={row} saved={() => { load(); changed(); }} />
          <Source row={row} pageKey={pageKey} />
        </div>
      )}
    </>
  );
}

function Editor({ row, saved }: { row: Row; saved: () => void }) {
  const [text, setText] = useState(row.question_text), [opts, setOpts] = useState(row.options.map((o) => o.option_text)), [ans, setAns] = useState(row.verified_answer_label ?? ""), [open, setOpen] = useState(row.verified_answer_text ?? row.unverified_text ?? "");
  const [src, setSrc] = useState(row.source_explanation ?? ""), [ai, setAi] = useState(row.ai_explanation ?? ""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const mcq = row.question_type === "mcq";
  const save = async (status: string) => {
    if (status === "REJECTED" && !confirm("استبعاد السؤال من الموقع؟ يمكنك إعادته لاحقًا.")) return;
    setBusy(true); setMsg("");
    try {
      await call("admin_save", { p_id: row.id, p: { status, text, answer: mcq ? ans || null : null, answer_text: mcq ? null : open, source_explanation: src, ai_explanation: ai, ...(mcq ? { options: opts.map((t, i) => ({ text: t, underline: row.options[i]?.underline_detected ?? null })) } : {}) } });
      void fetch("/api/refresh", { method: "POST", headers: { Authorization: `Bearer ${await token()}` } }).catch(() => {});
      saved();
    } catch (e) { setMsg((e as Error).message === "choose the answer first" ? "حدد الإجابة أولًا" : "لم يُحفظ التعديل"); }
    setBusy(false);
  };
  return (
    <div className="panel">
      <div><strong>{STATUS[row.verification_status]}</strong>{row.review_reasons.length ? <p>{row.review_reasons.map((r) => WHY[r] ?? r).join("، ")}</p> : null}</div>
      <label>السؤال<textarea className="field" dir="auto" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {mcq ? opts.map((o, i) => {
        const l = String.fromCharCode(65 + i);
        return <div className="optrow" key={i}><input type="radio" name="ans" aria-label={`الإجابة ${l}`} checked={ans === l} onChange={() => setAns(l)} /><b>{l}</b><input className="field" dir="auto" aria-label={`الخيار ${l}`} value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? e.target.value : x)))} /></div>;
      }) : <label>الإجابة<textarea className="field" dir="auto" value={open} onChange={(e) => setOpen(e.target.value)} /></label>}
      <details><summary>الشرح</summary><label>شرح من المصدر<textarea className="field" dir="auto" value={src} onChange={(e) => setSrc(e.target.value)} /></label><label>شرح بالذكاء الاصطناعي<textarea className="field" dir="auto" value={ai} onChange={(e) => setAi(e.target.value)} /></label></details>
      {msg ? <div className="warn" role="alert">{msg}</div> : null}
      <div className="row"><button className="btn small" disabled={busy} onClick={() => void save("ADMIN_VERIFIED")}>اعتماد</button><button className="btn ghost small" disabled={busy} onClick={() => void save("NEEDS_REVIEW")}>تحتاج مراجعة</button><button className="btn small c-red" disabled={busy} onClick={() => void save("REJECTED")}>استبعاد</button></div>
    </div>
  );
}

function Source({ row, pageKey }: { row: Row; pageKey: string }) {
  const [url, setUrl] = useState(""), [bad, setBad] = useState(false);
  const file = `${row.section[0]}${String(row.source_page).padStart(3, "0")}`;
  useEffect(() => {
    let on = true, made = ""; setUrl(""); setBad(false);
    (async () => {
      const raw = new Uint8Array(await (await fetch(`/pages/${file}.bin`)).arrayBuffer());
      const k = await crypto.subtle.importKey("raw", Uint8Array.from(pageKey.match(/../g)!, (h) => parseInt(h, 16)), "AES-GCM", false, ["decrypt"]);
      made = URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, k, raw.slice(12))], { type: "image/webp" }));
      if (on) setUrl(made);
    })().catch(() => on && setBad(true));
    return () => { on = false; if (made) URL.revokeObjectURL(made); };
  }, [file, pageKey]);
  const b = row.bbox;
  return (
    <div>
      <p style={{ marginBottom: 8 }}>الصفحة {row.source_page} من المصدر</p>
      {bad ? <div className="warn">تعذّر عرض الصفحة</div> : !url ? <Loading /> : (
        <div className="sheetimg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`صفحة المصدر ${row.source_page}`} />
          {b ? <i style={{ left: `${(b.x0 / 595.3 - 0.01) * 100}%`, top: `${(b.y0 / 841.9 - 0.004) * 100}%`, width: `${((b.x1 - b.x0) / 595.3 + 0.02) * 100}%`, height: `${((b.y1 - b.y0) / 841.9 + 0.008) * 100}%` }} /> : null}
        </div>
      )}
    </div>
  );
}

function Export() {
  const [busy, setBusy] = useState(false);
  const run = async (kind: "json" | "csv") => {
    setBusy(true);
    try {
      const rows = await call<Record<string, unknown>[]>("admin_export");
      const cell = (v: unknown) => `"${String(Array.isArray(v) ? v.join(" | ") : v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
      const body = kind === "json" ? JSON.stringify(rows, null, 1) : "\ufeff" + [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map(cell).join(","))].join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: kind === "json" ? "application/json" : "text/csv" })); a.download = `step-bank.${kind}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { alert("تعذّر التصدير"); }
    setBusy(false);
  };
  return <div className="row"><button className="btn ghost small" disabled={busy} onClick={() => void run("csv")}>تصدير CSV</button><button className="btn ghost small" disabled={busy} onClick={() => void run("json")}>JSON</button></div>;
}

async function upload(bucket: string, path: string, f: File) {
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await token()}`, "Content-Type": f.type || "application/octet-stream", "x-upsert": "true" }, body: f });
  if (!r.ok) throw new Error(String(r.status));
}
const guess = (n: string) => (/read|قطع|قراء/i.test(n) ? "reading" : /gram|قرام|قواعد/i.test(n) ? "grammar" : /listen|استماع/i.test(n) ? "listening" : /vocab|synonym|مترادف/i.test(n) ? "vocabulary" : "");

function Files({ jobs, changed }: { jobs: Job[]; changed: () => void }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const add = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setMsg("");
    try {
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await f.arrayBuffer())), (b) => b.toString(16).padStart(2, "0")).join(""), ext = f.name.split(".").pop()!.toLowerCase(), path = `${hash}.${ext}`;
      await upload("sources", path, f);
      const r = await call<string>("admin_add_file", { p_name: f.name, p_hash: hash, p_type: ext, p_path: path, p_section: guess(f.name) || null });
      setMsg(r === "duplicate" ? "هذا الملف موجود من قبل." : "حُفظ الملف بانتظار الاستخراج."); changed();
    } catch { setMsg("لم يُرفع الملف. الحد الأقصى 50 ميجابايت."); }
    setBusy(false);
  };
  return (
    <>
      <label className="btn small" style={{ margin: "16px 0" }}>{busy ? "جارٍ الرفع" : "رفع PDF أو DOCX"}<input type="file" className="sr" accept=".pdf,.docx" disabled={busy} onChange={(e) => void add(e.target.files?.[0])} /></label>
      {msg ? <p role="status" style={{ marginBottom: 12 }}>{msg}</p> : null}
      <table className="table"><thead><tr><th>الملف</th><th>القسم</th><th>الصفحات</th><th>الحالة</th></tr></thead>
        <tbody>{jobs.map((j) => <tr key={j.id}><td dir="auto">{j.file_name}</td><td dir="ltr">{j.section}</td><td>{j.total_pages ? `${j.processed_pages} من ${j.total_pages}` : ""}</td><td>{({ DONE: "مكتمل", PENDING: "بانتظار الاستخراج", PROCESSING: "قيد الاستخراج", FAILED: "فشل" } as Record<string, string>)[j.status]}</td></tr>)}</tbody></table>
    </>
  );
}

function Audio() {
  type P = { id: string; model: string; label: string | null; audio: string | null };
  const [rows, setRows] = useState<P[] | null>(null), [busy, setBusy] = useState(""), [msg, setMsg] = useState("");
  const load = useCallback(() => { call<P[]>("admin_passages", { p_section: "listening" }).then(setRows).catch(() => setMsg("تعذّر التحميل")); }, []);
  useEffect(load, [load]);
  const groups = useMemo(() => Object.entries((rows ?? []).reduce<Record<string, P[]>>((a, r) => { (a[r.model] ??= []).push(r); return a; }, {})), [rows]);
  const add = async (p: P, f: File | undefined) => {
    if (!f) return;
    setBusy(p.id); setMsg("");
    try { const path = `${p.id}-${Date.now()}.${f.name.split(".").pop()}`; await upload("audio", path, f); await call("admin_audio", { p_passage: p.id, p_url: `${SUPABASE_URL}/storage/v1/object/public/audio/${path}` }); void fetch("/api/refresh", { method: "POST", headers: { Authorization: `Bearer ${await token()}` } }); load(); }
    catch { setMsg("لم يُرفع الملف الصوتي"); }
    setBusy("");
  };
  if (!rows) return msg ? <div className="warn">{msg}</div> : <Loading />;
  return (
    <>{msg ? <div className="warn" role="alert">{msg}</div> : null}
      {groups.map(([m, ps]) => <details key={m} className="panel" style={{ marginBottom: 10 }}><summary dir="ltr">{m} ({ps.filter((p) => p.audio).length}/{ps.length})</summary>
        {ps.map((p) => <div key={p.id} className="row" style={{ alignItems: "center", justifyContent: "space-between" }}><span dir="auto">{p.label}</span>{p.audio ? <audio controls preload="none" src={p.audio} /> : null}<label className="btn ghost small">{busy === p.id ? "جارٍ الرفع" : p.audio ? "استبدال" : "إضافة صوت"}<input type="file" className="sr" accept="audio/*" disabled={!!busy} onChange={(e) => void add(p, e.target.files?.[0])} /></label></div>)}
      </details>)}</>
  );
}
