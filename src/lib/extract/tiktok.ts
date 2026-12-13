import { fetchJson } from "./http";
import type { Extracted } from "./types";
import { urlsIn } from "./urls";

export async function extractTiktok(url: string): Promise<Extracted> {
  const oembed = await fetchJson<{ title?: string; author_name?: string; author_unique_id?: string }>(
    `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
  );
  const postText = oembed?.title?.trim() || null;
  return {
    source: "tiktok",
    canonicalUrl: url,
    title: null,
    author: oembed?.author_name ?? oembed?.author_unique_id ?? null,
    postText,
    transcript: null,
    transcriptSource: null,
    candidateLinks: urlsIn(postText),
    missing: [...(postText ? [] : (["post_text"] as const)), "transcript"],
  };
}
