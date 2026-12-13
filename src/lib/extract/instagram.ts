import { fetchText, LINK_PREVIEW_UA } from "./http";
import { parsePage } from "./html";
import type { Extracted } from "./types";
import { urlsIn } from "./urls";

/** "123 likes, 4 comments - autor on December 11, 2026: "opis"" → { author, caption } */
export function parseInstagramDescription(desc: string | null): { author: string | null; caption: string | null } {
  if (!desc) return { author: null, caption: null };
  const m = desc.match(/-\s*([\w.]+)\s+on\s+[^:]+:\s*["“]([\s\S]*)["”]\.?\s*$/);
  if (m) return { author: m[1], caption: m[2].trim() || null };
  return { author: null, caption: desc };
}

export function canonicalInstagram(url: string): string {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/(p|reel|reels|tv)\/([\w-]+)/);
    if (m) return `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/`;
  } catch {}
  return url;
}

export async function extractInstagram(url: string): Promise<Extracted> {
  const canonicalUrl = canonicalInstagram(url);
  const isVideo = /\/(reel|tv)\//.test(canonicalUrl);
  const out: Extracted = {
    source: "instagram",
    canonicalUrl,
    title: null,
    author: null,
    postText: null,
    transcript: null,
    transcriptSource: null,
    candidateLinks: [],
    missing: [],
  };

  try {
    const page = await fetchText(canonicalUrl, { ua: LINK_PREVIEW_UA });
    const info = parsePage(page.text, canonicalUrl);
    const { author, caption } = parseInstagramDescription(info.description);
    out.author = author;
    out.postText = caption;
    out.title = info.title;
    if (info.hasVideo && !isVideo) out.missing.push("transcript");
  } catch {}

  out.candidateLinks = urlsIn(out.postText);
  if (!out.postText) out.missing.push("post_text");
  // Instagram nema gotov transkript; pravi ga desktop (govor u tekst)
  if (isVideo) out.missing.push("transcript");
  return out;
}
