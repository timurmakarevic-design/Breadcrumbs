import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Klijent sa service role ključem: zaobilazi RLS.
 * Koristi se samo na serveru, za obradu linkova u pozadini i za zahtjeve s ličnim tokenom.
 * Svaki upit mora sam filtrirati po user_id.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
