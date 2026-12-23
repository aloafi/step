import Link from "next/link";
import { Nothing } from "@/components/bits";
export default function NotFound() { return <Nothing icon="find" tone="blue" title="الصفحة غير موجودة"><Link className="btn" href="/">الرئيسية</Link></Nothing>; }
