import { revalidatePath } from "next/cache";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
// Called by the admin console after an edit so students see it at once.
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_me`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: auth, "Content-Type": "application/json" }, body: "{}", cache: "no-store" });
  if (!r.ok || (await r.json()) !== true) return new Response(null, { status: 403 });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
