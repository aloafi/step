"use client";
import { useEffect, useRef, useState } from "react";
import { drawCard, type Card } from "@/lib/card";
import { Icon } from "./bits";
import Modal from "./Modal";

/** One small button that turns a result into a picture: sent from a phone, kept on a computer. */
export default function Share(card: Card) {
  const [url, setUrl] = useState(""), [open, setOpen] = useState(false), file = useRef<File | null>(null), [can, setCan] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const make = async () => {
    setOpen(true); if (url) return;
    try { const b = await drawCard(card); file.current = new File([b], `STEP-${card.pct}.png`, { type: "image/png" }); setCan(!!navigator.canShare?.({ files: [file.current] })); setUrl(URL.createObjectURL(b)); } catch { setOpen(false); }
  };
  const send = () => { if (file.current) void navigator.share({ files: [file.current] }).catch(() => {}); };
  return (
    <>
      <button type="button" className="icon-btn" aria-label="صورة النتيجة للمشاركة" onClick={() => void make()}><Icon name="send" /></button>
      {open ? <Modal label="صورة النتيجة" close={() => setOpen(false)} className="share">
        <button type="button" className="icon-btn shut" aria-label="إغلاق" onClick={() => setOpen(false)}><Icon name="close" /></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="shot">{url ? <img src={url} width={1080} height={1350} alt={`${card.title}، ${card.pct}%`} /> : null}</div>
        <div className="row">{can ? <button type="button" className="btn c-green" onClick={send}><Icon name="send" size={20} />شارك</button> : null}{url ? <a className={`btn ${can ? "ghost" : "c-green"}`} href={url} download={`STEP-${card.pct}.png`}>احفظ الصورة</a> : null}</div>
      </Modal> : null}
    </>
  );
}
