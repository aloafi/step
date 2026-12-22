"use client";
import { useEffect } from "react";
/** Starts the helper that keeps code, recordings and visited pages on the device; it waits until the page is done loading. */
export default function Worker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || location.pathname.startsWith("/admin")) return;
    const go = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") { const t = setTimeout(go, 1500); return () => clearTimeout(t); }
    addEventListener("load", go, { once: true }); return () => removeEventListener("load", go);
  }, []);
  return null;
}
