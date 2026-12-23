"use client";
import { Nothing } from "@/components/bits";
export default function ErrorPage({ reset }: { reset: () => void }) { return <Nothing icon="again" tone="orange" title="تعذّر تحميل الصفحة"><button className="btn" onClick={reset}>أعد المحاولة</button></Nothing>; }
