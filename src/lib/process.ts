import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeLink } from "./ai";
import { detectSource, extract, type Extracted } from "./extract";
import { buildTree, flatten, type Topic } from "./topics";

/** Podaci koje desktop aplikacija pošalje kad dopuni link. */
export interface DesktopData {
  title?: string | null;
  author?: string | null;
  postText?: string | null;
  transcript?: string | null;
  transcriptSource?: "platform" | "speech_to_text" | null;
  candidateLinks?: string[];
}

export async function createLink(db: SupabaseClient, userId: string, url: string, sharedText: string | null) {
  const { data, error } = await db
    .from("links")
    .insert({ user_id: userId, url, source: detectSource(url), shared_text: sharedText, status: "new" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/**
 * Obradi link: izvuci sadržaj (ili uzmi ono što je poslao desktop), pozovi AI,
 * sačuvaj opis, linkove i teme. Radi s admin klijentom, pa sve filtrira po user_id.
 */
export async function processLink(db: SupabaseClient, userId: string, linkId: string, desktop?: DesktopData) {
  const { data: link, error } = await db.from("links").select("*").eq("id", linkId).eq("user_id", userId).single();
  if (error || !link) throw error ?? new Error("link not found");

  await db.from("links").update({ status: "processing", error: null }).eq("id", linkId).eq("user_id", userId);

  try {
    let ex: Extracted;
    if (desktop) {
      // Desktop dopunjava: spoji s onim što već imamo
      const { data: oldLinks } = await db.from("found_links").select("url").eq("link_id", linkId).eq("user_id", userId);
      ex = {
        source: link.source,
        canonicalUrl: link.canonical_url ?? link.url,
        title: desktop.title ?? link.title,
        author: desktop.author ?? link.author,
        postText: desktop.postText ?? link.post_text,
        transcript: desktop.transcript ?? link.transcript,
        transcriptSource: desktop.transcript ? (desktop.transcriptSource ?? "speech_to_text") : link.transcript_source,
        candidateLinks: [...new Set([...(desktop.candidateLinks ?? []), ...(oldLinks ?? []).map((l) => l.url)])],
        missing: [],
      };
      const stillMissing: Extracted["missing"] = [];
      for (const m of link.missing as Extracted["missing"]) {
        if (m === "post_text" && !ex.postText) stillMissing.push(m);
        if (m === "transcript" && !ex.transcript) stillMissing.push(m);
      }
      ex.missing = stillMissing;
    } else {
      ex = await extract(link.url);
    }

    const { data: topicRows } = await db.from("topics").select("id, parent_id, name").eq("user_id", userId);
    const topics = (topicRows ?? []) as Topic[];
    const paths = flatten(buildTree(topics)).map((t) => ({ id: t.id, path: t.path }));

    const ai = await analyzeLink({ ...ex, originalUrl: link.url, sharedText: link.shared_text }, paths);

    await db
      .from("links")
      .update({
        canonical_url: ex.canonicalUrl,
        title: ex.title,
        author: ex.author,
        post_text: ex.postText,
        transcript: ex.transcript,
        transcript_source: ex.transcriptSource,
        summary: ai?.summary ?? link.summary,
        missing: ex.missing,
        status: ex.missing.length ? "partial" : "done",
        processed_at: new Date().toISOString(),
      })
      .eq("id", linkId)
      .eq("user_id", userId);

    if (!ai) {
      // Bez AI: sačuvaj sve linkove iz posta (bez duplikata i linkova na sam post)
      const own = new Set([link.url, ex.canonicalUrl]);
      const all = ex.candidateLinks.filter((u) => !own.has(u)).slice(0, 30);
      await db.from("found_links").delete().eq("link_id", linkId).eq("user_id", userId);
      if (all.length) {
        await db.from("found_links").insert(
          all.map((url, i) => ({ link_id: linkId, user_id: userId, url, label: null, kind: "other", position: i })),
        );
      }
    }

    if (ai) {
      await db.from("found_links").delete().eq("link_id", linkId).eq("user_id", userId);
      if (ai.links.length) {
        await db.from("found_links").insert(
          ai.links.map((l, i) => ({ link_id: linkId, user_id: userId, url: l.url, label: l.label, kind: l.kind, position: i })),
        );
      }
      // Teme diramo samo ako link još nije razvrstan (ne gazimo korisnikov izbor)
      const { count } = await db
        .from("link_topics")
        .select("topic_id", { count: "exact", head: true })
        .eq("link_id", linkId)
        .eq("user_id", userId);
      if (!count) {
        if (ai.topic_ids.length) {
          await db
            .from("link_topics")
            .insert(ai.topic_ids.map((topic_id) => ({ link_id: linkId, topic_id, user_id: userId })));
          await db.from("links").update({ suggested_new_topic: null }).eq("id", linkId).eq("user_id", userId);
        } else {
          await db.from("links").update({ suggested_new_topic: ai.new_topic_path }).eq("id", linkId).eq("user_id", userId);
        }
      }
    }
  } catch (e) {
    await db
      .from("links")
      .update({ status: "error", error: e instanceof Error ? e.message : String(e) })
      .eq("id", linkId)
      .eq("user_id", userId);
  }
}

/** Napravi (ili nađi) temu po putanji "A › B › C" i vrati id zadnje. */
export async function ensureTopicPath(db: SupabaseClient, userId: string, parts: string[]): Promise<string | null> {
  let parentId: string | null = null;
  for (const name of parts) {
    let q = db.from("topics").select("id").eq("user_id", userId).ilike("name", name.replace(/[%_\\]/g, "\\$&"));
    q = parentId ? q.eq("parent_id", parentId) : q.is("parent_id", null);
    const { data: found } = await q.maybeSingle();
    if (found) {
      parentId = found.id;
      continue;
    }
    const { data: created, error } = await db
      .from("topics")
      .insert({ user_id: userId, parent_id: parentId, name })
      .select("id")
      .single();
    if (error) throw error;
    parentId = created.id;
  }
  return parentId;
}
