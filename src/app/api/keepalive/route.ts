import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
export const dynamic = "force-dynamic";
// Daily ping: free Supabase projects pause after a week without traffic.
export async function GET() {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_catalog`, { headers: { apikey: SUPABASE_KEY }, cache: "no-store" });
  return Response.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
}
