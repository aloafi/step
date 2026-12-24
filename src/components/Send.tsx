"use client";
import { useState } from "react";
import type { Question } from "@/lib/types";
import { Icon, plain } from "./bits";

/** Sends one question to a friend: its words and the address that opens it, never the answer. */
export default function Send({ q }: { q: Question }) {
  const [told, setTold] = useState(false), url = () => `${location.origin}/m/${q.m}/play?mode=learning&q=${q.id}`;
  const go = async () => {
    const text = `${plain(q.text)}\n${q.opts.map((o) => `${o.l}) ${plain(o.t)}`).join("\n")}`.trim();
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: `${text}\n`, url: url() });
      else { await navigator.clipboard.writeText(`${text}\n${url()}`); setTold(true); setTimeout(() => setTold(false), 2000); }
    } catch {}
  };
  return <button type="button" className={`send ${told ? "told" : ""}`} aria-label={told ? "نُسخ السؤال" : "أرسل السؤال لصاحبك"} title="أرسل السؤال" onClick={() => void go()}><Icon key={told ? 1 : 0} name={told ? "check" : "send"} size={20} />{told ? <small role="status">نُسخ</small> : null}</button>;
}
