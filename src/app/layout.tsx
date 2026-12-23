import type { Metadata, Viewport } from "next";
import { Baloo_Bhaijaan_2, Readex_Pro } from "next/font/google";
import { SUPABASE_URL } from "@/lib/config";
import Worker from "@/components/Worker";
import "./globals.css";

const display = Baloo_Bhaijaan_2({ subsets: ["arabic", "latin"], weight: ["700", "800"], variable: "--font-display" });
const body = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-body" });

export const metadata: Metadata = { metadataBase: new URL("https://step-master.vercel.app"), appleWebApp: { capable: true, title: "STEP", statusBarStyle: "default" }, openGraph: { siteName: "STEP MASTER", locale: "ar_SA", type: "website" }, title: { default: "STEP MASTER، تدريب على اختبار ستيب STEP", template: "%s | STEP MASTER" }, description: "نماذج اختبار ستيب (STEP) للتدريب: قراءة وقواعد واستماع ومرادفات، مع سبب الإجابة لأسئلة القواعد واختبار محاكٍ بالوقت." };
export const viewport: Viewport = { themeColor: "#f7f7f7", width: "device-width", initialScale: 1 };

// Runs before anything is drawn. The theme first; on a first visit to the home page a night sky, until the opening scene is ready (Welcome). Then: React listens for the end of every animation round, which wakes the processor for each beat of
// the flame and the waves; nothing here uses that event, so the listener is left out and those animations stay on the graphics chip.
const HEAD = `try{if(localStorage.getItem("step-theme")==="dark")document.documentElement.dataset.theme="dark";if(!localStorage.getItem("step-did"))document.documentElement.dataset.new="1";if(location.pathname==="/"&&!localStorage.getItem("step-in")&&!localStorage.getItem("step-me")&&location.hash.indexOf("#k="))document.documentElement.dataset.first="1"}catch(e){}(function(p){var a=p.addEventListener;p.addEventListener=function(t){if(t!=="animationiteration")return a.apply(this,arguments)}})(EventTarget.prototype)`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning data-voice={process.env.ELEVENLABS_API_KEY ? "1" : "0"} className={`${display.variable} ${body.variable}`}><head><script dangerouslySetInnerHTML={{ __html: HEAD }} /><link rel="preconnect" href={SUPABASE_URL} crossOrigin="anonymous" /></head><body>{children}<Worker /></body></html>;
}
