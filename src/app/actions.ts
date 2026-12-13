"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { hashToken, newToken } from "@/lib/auth";
import { firstUrlIn } from "@/lib/extract/urls";
import { createLink, ensureTopicPath, processLink } from "@/lib/process";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { splitPath } from "@/lib/topics";

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Nisi prijavljen.");
  return { supabase, userId: data.user.id };
}

export async function addLink(formData: FormData) {
  const { userId } = await session();
  const raw = String(formData.get("url") ?? "").trim();
  const url = raw.startsWith("http") ? raw : firstUrlIn(raw);
  if (!url) return;
  const db = createAdminClient();
  const id = await createLink(db, userId, url, null);
  after(() => processLink(db, userId, id));
  revalidatePath("/");
}

export async function reprocessLink(linkId: string) {
  const { supabase, userId } = await session();
  const { data } = await supabase.from("links").select("id").eq("id", linkId).maybeSingle();
  if (!data) return;
  await supabase.from("links").update({ status: "processing" }).eq("id", linkId);
  after(() => processLink(createAdminClient(), userId, linkId));
  revalidatePath("/");
}

export async function deleteLink(linkId: string) {
  const { supabase } = await session();
  await supabase.from("links").delete().eq("id", linkId);
  revalidatePath("/");
}

/** Postavi tačno ove teme za link (izmjena prijedloga). */
export async function setLinkTopics(linkId: string, topicIds: string[]) {
  const { supabase, userId } = await session();
  await supabase.from("link_topics").delete().eq("link_id", linkId);
  if (topicIds.length) {
    await supabase.from("link_topics").insert(topicIds.map((topic_id) => ({ link_id: linkId, topic_id, user_id: userId })));
  }
  await supabase.from("links").update({ suggested_new_topic: null }).eq("id", linkId);
  revalidatePath("/");
}

/**
 * Premjesti linkove u temu. Ako je `fromTopicId` zadan (gledaš tu temu), link izlazi iz nje
 * i ulazi u novu, a ostale teme ostaju. Bez njega link ostaje samo u novoj temi.
 */
export async function moveLinks(linkIds: string[], toTopicId: string, fromTopicId: string | null) {
  const { supabase, userId } = await session();
  if (!linkIds.length) return;
  if (fromTopicId) {
    await supabase.from("link_topics").delete().in("link_id", linkIds).eq("topic_id", fromTopicId);
  } else {
    await supabase.from("link_topics").delete().in("link_id", linkIds);
  }
  await supabase
    .from("link_topics")
    .upsert(linkIds.map((link_id) => ({ link_id, topic_id: toTopicId, user_id: userId })), { ignoreDuplicates: true });
  await supabase.from("links").update({ suggested_new_topic: null }).in("id", linkIds);
  revalidatePath("/");
}

/** Prihvati (ili prepravi) predloženu novu temu: napravi je i stavi link u nju. */
export async function acceptNewTopic(linkId: string, path: string) {
  const { supabase, userId } = await session();
  const parts = splitPath(path);
  if (!parts.length) return;
  const topicId = await ensureTopicPath(supabase, userId, parts);
  if (!topicId) return;
  await supabase.from("link_topics").upsert({ link_id: linkId, topic_id: topicId, user_id: userId }, { ignoreDuplicates: true });
  await supabase.from("links").update({ suggested_new_topic: null }).eq("id", linkId);
  revalidatePath("/");
}

export async function createTopicPath(path: string) {
  const { supabase, userId } = await session();
  const parts = splitPath(path);
  if (!parts.length) return null;
  const id = await ensureTopicPath(supabase, userId, parts);
  revalidatePath("/");
  return id;
}

export async function renameTopic(topicId: string, name: string) {
  const { supabase } = await session();
  if (!name.trim()) return;
  await supabase.from("topics").update({ name: name.trim() }).eq("id", topicId);
  revalidatePath("/");
}

/** Briše temu i podteme; linkovi ostaju (samo izlaze iz tih tema). */
export async function deleteTopic(topicId: string) {
  const { supabase } = await session();
  await supabase.from("topics").delete().eq("id", topicId);
  revalidatePath("/");
}

export async function createApiToken(name: string): Promise<string> {
  const { supabase, userId } = await session();
  const token = newToken();
  const { error } = await supabase
    .from("api_tokens")
    .insert({ user_id: userId, name: name.trim() || "Token", token_hash: hashToken(token) });
  if (error) throw error;
  revalidatePath("/settings");
  return token; // prikazuje se samo jednom
}

export async function deleteApiToken(id: string) {
  const { supabase } = await session();
  await supabase.from("api_tokens").delete().eq("id", id);
  revalidatePath("/settings");
}
