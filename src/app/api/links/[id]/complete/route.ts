import { after, NextResponse } from "next/server";
import { z } from "zod/v4";
import { userFromRequest } from "@/lib/auth";
import { processLink } from "@/lib/process";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

const Body = z.object({
  title: z.string().nullish(),
  author: z.string().nullish(),
  postText: z.string().nullish(),
  transcript: z.string().nullish(),
  transcriptSource: z.enum(["platform", "speech_to_text"]).nullish(),
  candidateLinks: z.array(z.string().url()).max(500).optional(),
});

/** Desktop aplikacija šalje ono što je izvukla (tekst posta, linkove, transkript). */
export async function POST(req: Request, ctx: RouteContext<"/api/links/[id]/complete">) {
  const userId = await userFromRequest(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad body" }, { status: 400 });

  const db = createAdminClient();
  const { data: link } = await db.from("links").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!link) return NextResponse.json({ error: "not found" }, { status: 404 });

  after(() => processLink(db, userId, id, parsed.data));
  return NextResponse.json({ id, status: "processing" }, { status: 202 });
}
