"use client";
import { useEffect, useState } from "react";
import { setSound, sound, soundOn } from "@/lib/sound";
export default function SoundSwitch() {
  const [on, set] = useState(true);
  useEffect(() => set(soundOn()), []);
  return <button type="button" className="textlink" onClick={() => { setSound(!on); set(!on); if (!on) sound.good(1); }}>{on ? "أوقف الأصوات" : "شغّل الأصوات"}</button>;
}
