import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "./supabase/admin";
import { createClient } from "./supabase/server";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => "lk_" + randomBytes(24).toString("base64url");

/**
 * Ko šalje zahtjev: prijavljeni korisnik (kolačić) ili lični token
 * (Authorization: Bearer lk_…) iz iPhone Prečice / desktop aplikacije.
 */
export async function userFromRequest(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const db = createAdminClient();
    const { data } = await db
      .from("api_tokens")
      .select("id, user_id")
      .eq("token_hash", hashToken(auth.slice(7).trim()))
      .maybeSingle();
    if (!data) return null;
    await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
    return data.user_id;
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
