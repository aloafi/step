"use client";
import { useEffect, useState } from "react";
import { adopt, secret } from "@/lib/api";
import { useMe } from "@/lib/me";
import Modal from "./Modal";

/** Progress belongs to the browser. A private link carries it to another one; the key stays after the #, which browsers never send to a server. */
export default function Transfer() {
  const me = useMe(); // an account already follows its owner to every device
  const [open, setOpen] = useState<"" | "give" | "take">(""), [key, setKey] = useState(""), [done, setDone] = useState(false);
  useEffect(() => {
    const m = /^#k=([0-9a-f]{64})$/.exec(location.hash); if (!m) return;
    history.replaceState(null, "", location.pathname); if (m[1] !== secret()) { setKey(m[1]); setOpen("take"); }
  }, []);
  const share = async () => {
    const url = `${location.origin}/#k=${secret()}`;
    try { await navigator.clipboard.writeText(url); setDone(true); } catch { try { await navigator.share?.({ url }); } catch {} }
  };
  return (
    <>
      {me ? null : <button type="button" className="textlink" onClick={() => { setDone(false); setOpen("give"); }}>انقل تقدمك إلى جهاز آخر</button>}
      {open ? (
        <Modal key={open} label={open === "give" ? "انقل تقدمك" : "تقدم منقول"} close={() => setOpen("")}>
          {open === "give" ? (
            <>
              <h2>انقل تقدمك</h2>
              <p>افتح رابطك الخاص في الجهاز الآخر، ويصير تقدمك نفسه في الجهازين. احتفظ بالرابط لنفسك، لأن من يفتحه يقدر يستخدم تقدمك ويغيّره.</p>
              <div className="row"><button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setOpen("")}>إغلاق</button><button type="button" className="btn" style={{ flex: 1 }} onClick={() => void share()}>{done ? "نُسخ الرابط" : "انسخ الرابط"}</button></div>
            </>
          ) : (
            <>
              <h2>استخدام التقدم المنقول؟</h2>
              <p>هذا الرابط يحمل تقدمًا من جهاز آخر، وسيحل محل التقدم الموجود في هذا المتصفح. وافق فقط إذا كان الرابط لك.</p>
              <div className="row"><button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setOpen("")}>إلغاء</button><button type="button" className="btn" style={{ flex: 1 }} onClick={() => { adopt(key); location.reload(); }}>استخدمه</button></div>
            </>
          )}
        </Modal>
      ) : null}
    </>
  );
}
