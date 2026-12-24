import type { MetadataRoute } from "next";
/** lets students add the site to the home screen and open it like an app */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "STEP MASTER", short_name: "STEP", description: "تدرّب على نماذج اختبار STEP", lang: "ar", dir: "rtl",
    id: "/", categories: ["education"], start_url: "/", scope: "/", display: "standalone", background_color: "#f7f7f7", theme_color: "#f7f7f7",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    // a long press on the app's icon
    shortcuts: [["quick", "تدريب سريع", "/quick"], ["daily", "تحدي اليوم", "/daily"], ["words", "كلمات اليوم", "/vocab/today?mode=cards"], ["mock", "اختبار محاكي", "/mock"]]
      .map(([icon, name, url]) => ({ name, url, icons: [{ src: `/go-${icon}.png`, sizes: "192x192", type: "image/png" }] })),
  };
}
