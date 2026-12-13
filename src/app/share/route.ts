import { after, NextResponse } from "next/server";
import { firstUrlIn } from "@/lib/extract/urls";
import { createLink, processLink } from "@/lib/process";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** Android Share target: /share?url=…&text=…&title=… → sačuvaj i otvori listu. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const text = [params.get("title"), params.get("text")].filter(Boolean).join("\n") || null;
  const url = params.get("url")?.startsWith("http") ? params.get("url")! : firstUrlIn(text);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", "/share?" + params.toString());
    return NextResponse.redirect(login, 303);
  }
  if (!url) return NextResponse.redirect(new URL("/?error=nourl", req.url), 303);

  const db = createAdminClient();
  const userId = data.user.id;
  const id = await createLink(db, userId, url, text && text.trim() !== url ? text : null);
  after(() => processLink(db, userId, id));
  return NextResponse.redirect(new URL(`/?saved=${id}`, req.url), 303);
}
