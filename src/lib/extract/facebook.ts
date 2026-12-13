import { fetchText, followRedirects, LINK_PREVIEW_UA } from "./http";
import { parsePage } from "./html";
import type { Extracted } from "./types";
import { stripTracking, urlsIn } from "./urls";

/**
 * Kratki share linkovi (facebook.com/share/r/…) vode do login stranice,
 * ali u parametru `next` nose pravu adresu posta. Nju čuvamo za povratak na post.
 */
export function canonicalFromChain(chain: string[]): string | null {
  for (const raw of [...chain].reverse()) {
    try {
      const u = new URL(raw);
      if (u.pathname.startsWith("/login")) {
        const next = u.searchParams.get("next");
        if (next) return stripTracking(next);
        continue;
      }
      if (!u.pathname.startsWith("/share/")) return stripTracking(raw);
    } catch {}
  }
  return null;
}

export function looksLikeVideo(url: string): boolean {
  return /\/(reel|reels|videos|watch)\b|fb\.watch|\/share\/(r|v)\//.test(url);
}

export async function extractFacebook(url: string): Promise<Extracted> {
  const chain = await followRedirects(url);
  const canonicalUrl = canonicalFromChain(chain) ?? url;
  const out: Extracted = {
    source: "facebook",
    canonicalUrl,
    title: null,
    author: null,
    postText: null,
    transcript: null,
    transcriptSource: null,
    candidateLinks: [],
    missing: [],
  };

  // Javni postovi ponekad vrate og: oznake pretraživaču linkova
  try {
    const page = await fetchText(canonicalUrl, { ua: LINK_PREVIEW_UA });
    if (!/\/login/.test(page.url)) {
      const info = parsePage(page.text, canonicalUrl);
      out.title = info.title && !/log in|prijav/i.test(info.title) ? info.title : null;
      out.postText = info.description;
    }
  } catch {}

  out.candidateLinks = urlsIn(out.postText);
  if (!out.postText) out.missing.push("post_text");
  if (looksLikeVideo(url) || looksLikeVideo(canonicalUrl)) out.missing.push("transcript");
  return out;
}
