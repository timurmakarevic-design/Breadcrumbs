import { fetchText } from "./http";
import { parsePage } from "./html";
import type { Extracted } from "./types";

export async function extractWeb(url: string): Promise<Extracted> {
  const out: Extracted = {
    source: "web",
    canonicalUrl: url,
    title: null,
    author: null,
    postText: null,
    transcript: null,
    transcriptSource: null,
    candidateLinks: [],
    missing: [],
  };
  try {
    const page = await fetchText(url);
    const info = parsePage(page.text, page.url);
    out.canonicalUrl = page.url;
    out.title = info.title;
    out.postText = [info.description, info.mainText].filter(Boolean).join("\n\n") || null;
    out.candidateLinks = info.links;
  } catch {}
  if (!out.postText) out.missing.push("post_text");
  return out;
}
