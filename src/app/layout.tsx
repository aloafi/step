import type { Metadata, Viewport } from "next";
import { Baloo_Bhaijaan_2, Readex_Pro } from "next/font/google";
import { SUPABASE_URL } from "@/lib/config";
import "./globals.css";

const display = Baloo_Bhaijaan_2({ subsets: ["arabic", "latin"], weight: ["700", "800"], variable: "--font-display" });
const body = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-body" });

export const metadata: Metadata = { metadataBase: new URL("https://step-master.vercel.app"), appleWebApp: { capable: true, title: "STEP", statusBarStyle: "default" }, openGraph: { siteName: "STEP MASTER", locale: "ar_SA", type: "website" }, title: { default: "STEP MASTER", template: "%s | STEP MASTER" }, description: "تدرّب على نماذج اختبار STEP: القراءة والقواعد والاستماع والمرادفات." };
export const viewport: Viewport = { themeColor: "#f7f7f7", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning data-voice={process.env.ELEVENLABS_API_KEY ? "1" : "0"} className={`${display.variable} ${body.variable}`}><head><script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("step-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}` }} /><link rel="preconnect" href={SUPABASE_URL} crossOrigin="anonymous" /></head><body>{children}</body></html>;
}
