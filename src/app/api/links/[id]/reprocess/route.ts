import { after, NextResponse } from "next/server";
import { userFromRequest } from "@/lib/auth";
import { processLink } from "@/lib/process";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

export async function POST(req: Request, ctx: RouteContext<"/api/links/[id]/reprocess">) {
  const userId = await userFromRequest(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const db = createAdminClient();
  const { data: link } = await db.from("links").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!link) return NextResponse.json({ error: "not found" }, { status: 404 });
  after(() => processLink(db, userId, id));
  return NextResponse.json({ id, status: "processing" }, { status: 202 });
}
