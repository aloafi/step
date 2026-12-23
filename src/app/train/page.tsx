import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { Train } from "@/components/Play";
export const metadata = { title: "تدريب على مهارة", robots: { index: false } };
export default function Page() { return <Suspense fallback={<Loading />}><Train /></Suspense>; }
