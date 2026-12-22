"use client";
import { keep, useKept } from "@/lib/api";
import { Icon } from "./bits";
/** Saves the question for later; filled while it is saved. */
export function Keep({ id }: { id: string }) {
  const on = useKept(id);
  return <button type="button" className="keep" aria-pressed={on} aria-label={on ? "إزالة من المحفوظة" : "احفظ السؤال"} onClick={() => keep(id, !on)}><Icon name="keep" size={22} /></button>;
}
