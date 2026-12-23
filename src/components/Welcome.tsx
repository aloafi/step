"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { endings, enter, goodEmail, join, Refused, strength, wake } from "@/lib/account";
import { climb, type Climb } from "@/lib/climb";
import { firstName } from "@/lib/me";
import { sound } from "@/lib/sound";
import Flame from "./Flame";
import { Icon, Stairs } from "./bits";

type Stage = "home" | "join" | "enter" | "done";
const SAY: Record<Refused["why"], string> = { taken: "هذا البريد له حساب", wrong: "البريد أو كلمة المرور غير صحيحة", slow: "محاولات كثيرة، جرّب بعد قليل", weak: "كلمة المرور سهلة، قوّها", bad: "راجع البيانات", out: "سجّل دخولك من جديد", down: "تعذّر الاتصال، جرّب مرة ثانية" };
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch {} };

/** The first thing a visitor sees: a night sky, a stair and a small fire. Every field that is filled in takes the fire one stair up; opening the account sends it to the top, where day breaks and the flag carries the student's name. */
export default function Welcome({ onDone }: { onDone: () => void }) {
  const gate = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), scene = useRef<Climb | null>(null);
  const [stage, setStage] = useState<Stage>("home"), [i, setI] = useState(0), [name, setName] = useState(""), [email, setEmail] = useState(""), [pass, setPass] = useState(""), [site, setSite] = useState(""), [show, setShow] = useState(false);
  const [err, setErr] = useState<Refused["why"] | "">(""), [busy, setBusy] = useState(false), [flat, setFlat] = useState(false), [ready, setReady] = useState(false), [spot, setSpot] = useState<{ x: number; y: number; tall: number } | null>(null), [cheer, setCheer] = useState("");
  const boxes = useRef<(HTMLInputElement | null)[]>([]), at = useRef<Stage>("home"), over = useRef(false), lit = useRef(0); at.current = stage;
  const power = strength(pass), good = [name.trim().length >= 2, goodEmail(email), power >= 0.2];

  const close = useCallback((after = 0) => {
    if (over.current) return; over.current = true; try { localStorage.setItem("step-in", "1"); } catch {}
    setTimeout(() => {
      const g = gate.current, me = document.querySelector(".me-btn")?.getBoundingClientRect(), x = me ? me.left + me.width / 2 : 40, y = me && me.top > -10 ? me.top + me.height / 2 : 34;
      if (!g?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return onDone();
      // the whole world folds into the student's own button on the page behind
      g.animate([{ clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }], { duration: 780, easing: "cubic-bezier(.72, 0, .18, 1)", fill: "forwards" }).finished.then(onDone, onDone);
    }, after);
  }, [onDone]);

  // ---- the scene
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const s = climb(cv.current!, { still, onSpot: (x, y, tall, who) => { if (!who) setSpot({ x, y, tall }); }, onStep: (n) => { if (at.current === "done") { sound.step(Math.floor(lit.current++ / 2) % 11); buzz(5); } else if (n) { sound.step(n * 2); buzz(10); } } });
    scene.current = s; if (!s) setFlat(true); else { s.fire(0.42); requestAnimationFrame(() => setReady(true)); }
    delete document.documentElement.dataset.first; const page = document.querySelector<HTMLElement>(".page"); if (page) page.inert = true; const was = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    return () => { s?.stop(); if (page) page.inert = false; document.documentElement.style.overflow = was; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the fire stands in the middle of whatever the panel and the keyboard leave free
  const place = useCallback(() => {
    const g = gate.current, p = panel.current; if (!g || !p) return; const vv = window.visualViewport, W = innerWidth, H = g.clientHeight || innerHeight, tall = vv ? vv.height : H;
    g.style.setProperty("--tall", `${tall}px`); g.style.setProperty("--top", `${vv?.offsetTop ?? 0}px`);
    const s = scene.current; if (!s || at.current === "done") return; const r = p.getBoundingClientRect(), side = W >= 900;
    if (side) { s.view(at.current === "home" ? "home" : "form", (r.left / 2 / W) * 2 - 1, 0.02); return; }
    const mid = (64 + r.top) / 2; s.view(at.current === "home" ? "home" : "form", 0, Math.min(0.95, 1 - (2 * mid) / H + (at.current === "home" ? 0.27 : 0.14)));
  }, []);
  useEffect(() => { place(); const o = new ResizeObserver(place); if (panel.current) o.observe(panel.current); const vv = window.visualViewport; vv?.addEventListener("resize", place); vv?.addEventListener("scroll", place); addEventListener("resize", place); return () => { o.disconnect(); vv?.removeEventListener("resize", place); vv?.removeEventListener("scroll", place); removeEventListener("resize", place); }; }, [place, stage, ready]);
  // the stronger the password, the bigger the fire
  useEffect(() => { if (stage === "join" && i === 2) scene.current?.fire(0.15 + power * 0.85); else if (stage !== "done") scene.current?.fire(stage === "home" ? 0.42 : 0.3); }, [power, stage, i]);

  const focus = (k: number) => boxes.current[k]?.focus({ preventScroll: true });
  const open = (s: "join" | "enter") => { wake(); setErr(""); flushSync(() => { setStage(s); setI(0); }); scene.current?.go(s === "join" ? 1 : 1); focus(s === "join" ? 0 : 1); };
  const to = (k: number) => { setErr(""); flushSync(() => setI(k)); scene.current?.go(k + 1); focus(k); };
  const back = () => { if (busy) return; setErr(""); if (stage === "join" && i) to(i - 1); else { setStage("home"); setI(0); scene.current?.go(0); (document.activeElement as HTMLElement | null)?.blur(); } };
  const wrong = (why: Refused["why"]) => { setErr(why); scene.current?.shake(); sound.bad(); buzz([18, 50, 18]); };

  const win = (who: string, again: boolean) => {
    setCheer(again ? `هلا من جديد يا ${firstName(who)}` : `هلا فيك يا ${firstName(who)}`); at.current = "done"; setStage("done"); lit.current = 0; (document.activeElement as HTMLElement | null)?.blur();
    const s = scene.current; if (!s) return close(1500); void s.summit(who.length > 14 ? firstName(who) : who).then(() => { sound.done(); buzz([20, 40, 60]); close(1900); });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    if (stage === "join" && i < 2) { if (good[i]) to(i + 1); else wrong("bad"); return; }
    if (stage === "enter" && good[1] && !pass) return focus(2);
    if (stage === "join" && !good[2]) return wrong("weak"); if (stage === "enter" && (!good[1] || !pass)) return wrong("wrong");
    setErr(""); setBusy(true); scene.current?.hold(true);
    try { win(stage === "join" ? await join({ name, email, password: pass, site }) : await enter({ email, password: pass }), stage === "enter"); }
    catch (x) { scene.current?.hold(false); const why = x instanceof Refused ? x.why : "down"; if (why === "taken") to(1); wrong(why); }
    setBusy(false);
  };

  const typing = stage === "join" || stage === "enter", tails = typing && (stage === "enter" || i === 1) && !good[1] ? endings(email) : email && !goodEmail(email) ? [] : (stage === "join" ? i === 1 : typing) ? endings(email).filter((x) => email.split("@")[1] !== x && !email.endsWith(x)).slice(0, 1) : [];
  const key = () => { scene.current?.poke(); if (err) setErr(""); };
  const seen = (k: number) => (stage === "enter" ? k > 0 : i === k);
  const ask = stage === "enter" ? "هلا من جديد" : ["وش اسمك؟", `هلا ${firstName(name.trim())}، وش بريدك؟`, "اختر كلمة مرور"][i];
  return createPortal(
    <div ref={gate} className={`gate ${stage} ${ready ? "ready" : ""} ${flat ? "flat" : ""}`} role="dialog" aria-modal="true" aria-label="STEP MASTER" dir="rtl"
      onPointerMove={(e) => { if (e.pointerType === "mouse") scene.current?.look((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }} onClick={() => { if (stage === "done" && lit.current > 14) close(); }}
      onKeyDown={(e) => { if (e.key === "Escape" && typing) back(); }}>
      <canvas ref={cv} aria-hidden="true" />
      {spot ? <div className="spot-fire" aria-hidden="true" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, "--w": `${Math.round(spot.tall * 0.86)}px` } as React.CSSProperties}><Flame lit /></div> : null}
      {flat ? ["night", "dawn"].map((k) => <div key={k} className={`flat-art ${k}`} aria-hidden="true"><img src={`/figures/gate-${k}.webp`} alt="" /><div><Flame lit /></div></div>) : null}
      <div className="gate-ui">
        <header>{typing ? <button type="button" className="round" onClick={back} aria-label="رجوع"><Icon name="back" /></button> : <span className="brand"><Stairs /><span>STEP MASTER</span></span>}</header>
        <div className="gate-panel" ref={panel}>
          {stage === "home" ? (
            <div className="hero">
              <h1><span style={{ "--n": 0 } as React.CSSProperties}>كل سؤال</span> <span style={{ "--n": 1 } as React.CSSProperties}>يرفعك</span> <span style={{ "--n": 2 } as React.CSSProperties}>درجة</span></h1>
              <button type="button" className="go" onClick={() => open("join")}>أنشئ حسابك</button>
              <button type="button" className="go glass" onClick={() => open("enter")}>عندي حساب</button>
              <button type="button" className="skip" onClick={() => close()}>ادخل بدون حساب</button>
            </div>
          ) : null}
          {typing ? (
            <form className="ask" onSubmit={(e) => void submit(e)} noValidate>
              <h2 key={`${stage}${i}`}>{ask}</h2>
              <div className={`rows ${stage}`}>
                {stage === "join" ? <label className={seen(0) ? "on" : ""} inert={!seen(0)}><span className="sr">الاسم</span><input ref={(el) => { boxes.current[0] = el; }} name="name" autoComplete="given-name" enterKeyHint="next" maxLength={30} value={name} onChange={(e) => { setName(e.target.value); key(); }} dir={name ? "auto" : "rtl"} placeholder="اسمك" /></label> : null}
                <label className={seen(1) ? "on" : ""} inert={!seen(1)}><span className="sr">البريد</span><input ref={(el) => { boxes.current[1] = el; }} name="email" type="email" inputMode="email" autoComplete={stage === "enter" ? "username" : "email"} autoCapitalize="none" spellCheck={false} enterKeyHint="next" maxLength={120} value={email} onChange={(e) => { setEmail(e.target.value); key(); if (stage === "enter") scene.current?.go(goodEmail(e.target.value) ? 2 : 1); }} dir="ltr" placeholder="name@gmail.com" /></label>
                <label className={seen(2) ? "on" : ""} inert={!seen(2)}><span className="sr">كلمة المرور</span><input ref={(el) => { boxes.current[2] = el; }} name="password" type={show ? "text" : "password"} autoComplete={stage === "enter" ? "current-password" : "new-password"} enterKeyHint="go" maxLength={64} value={pass} onChange={(e) => { setPass(e.target.value); key(); }} dir="ltr" placeholder={stage === "enter" ? "كلمة المرور" : "8 خانات أو أكثر"} />
                  <button type="button" className="eye" aria-pressed={show} aria-label={show ? "أخفِ كلمة المرور" : "أظهر كلمة المرور"} onClick={() => setShow(!show)}><Icon name="eye" size={22} /></button></label>
              </div>
              <input className="trap" tabIndex={-1} aria-hidden="true" autoComplete="off" name="site" value={site} onChange={(e) => setSite(e.target.value)} />
              {tails.length ? <div className="tails" dir="ltr">{tails.map((d) => <button type="button" key={d} onClick={() => { setEmail(`${email.split("@")[0].trim()}@${d}`); key(); focus(stage === "enter" ? 2 : 1); if (stage === "enter") scene.current?.go(2); }}>@{d}</button>)}</div> : null}
              {stage === "join" && i === 2 ? <div className="power" role="img" aria-label={power < 0.2 ? "قصيرة أو سهلة" : power < 0.6 ? "مقبولة" : "قوية"}>{[0.2, 0.45, 0.65, 0.85].map((x) => <u key={x} className={power >= x ? "on" : ""} />)}<small>كل ما قويت، كبرت النار</small></div> : null}
              {err ? <p className="oops" role="alert">{SAY[err]}{err === "taken" ? <button type="button" onClick={() => { setPass(""); flushSync(() => { setStage("enter"); setErr(""); }); focus(2); }}>ادخل به</button> : null}</p> : null}
              <button className="go" disabled={stage === "enter" ? !good[1] : !good[i]} aria-busy={busy}>{busy ? <span className="wait-dots" aria-label="لحظة"><u /><u /><u /></span> : stage === "enter" ? "ادخل" : i < 2 ? "التالي" : "أنشئ حسابي"}</button>
              {stage === "join" && i === 2 ? <p className="fine">نحفظ اسمك وبريدك وتقدمك فقط، وتقدر تحذف حسابك متى تبي</p> : null}
            </form>
          ) : null}
        </div>
        {stage === "done" ? <p className="cheer" role="status">{cheer}</p> : null}
      </div>
    </div>, document.body);
}
