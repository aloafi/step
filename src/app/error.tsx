"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <div className="empty"><strong>تعذّر تحميل الصفحة</strong><button className="btn" onClick={reset}>أعد المحاولة</button></div>; }
