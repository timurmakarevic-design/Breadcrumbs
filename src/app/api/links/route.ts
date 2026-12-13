import { after, NextResponse } from "next/server";
import { userFromRequest } from "@/lib/auth";
import { firstUrlIn } from "@/lib/extract/urls";
import { createLink, processLink } from "@/lib/process";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

/** Sačuvaj novi link. Tijelo: { url?, text? } (JSON ili forma). Koriste ga Share, Prečica i desktop. */
export async function POST(req: Request) {
  const userId = await userFromRequest(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: Record<string, unknown> = {};
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) body = await req.json().catch(() => ({}));
  else if (type.includes("form")) body = Object.fromEntries(await req.formData());
  else body = { text: await req.text() };

  const text = typeof body.text === "string" ? body.text : null;
  const url = (typeof body.url === "string" && body.url.startsWith("http") ? body.url : null) ?? firstUrlIn(text);
  if (!url) return NextResponse.json({ error: "no url" }, { status: 400 });

  const db = createAdminClient();
  const id = await createLink(db, userId, url, text && text.trim() !== url ? text : null);
  after(() => processLink(db, userId, id));
  return NextResponse.json({ id, status: "saved" }, { status: 201 });
}

/** Lista linkova za desktop: ?status=partial (zadano) vraća one koji nisu do kraja obrađeni. */
export async function GET(req: Request) {
  const userId = await userFromRequest(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const status = new URL(req.url).searchParams.get("status") ?? "partial";
  const db = createAdminClient();
  const { data, error } = await db
    .from("links")
    .select("id, url, canonical_url, source, title, missing, status, created_at")
    .eq("user_id", userId)
    .eq("status", status)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ links: data });
}
