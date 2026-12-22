"use client";
import { useEffect, useState } from "react";
type Ask = Event & { prompt: () => Promise<void> };
/** Shown only where the browser itself offers to install, and gone once installed. */
export default function Install() {
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setAsk(e as Ask); }, off = () => setAsk(null);
    addEventListener("beforeinstallprompt", on); addEventListener("appinstalled", off);
    return () => { removeEventListener("beforeinstallprompt", on); removeEventListener("appinstalled", off); };
  }, []);
  return ask ? <button type="button" className="textlink" onClick={() => { void ask.prompt(); setAsk(null); }}>أضف الموقع إلى شاشتك الرئيسية</button> : null;
}
