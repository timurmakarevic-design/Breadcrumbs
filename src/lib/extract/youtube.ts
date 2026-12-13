import { fetchJson, fetchText } from "./http";
import type { Extracted } from "./types";
import { unwrapRedirect, urlsIn, youtubeId } from "./urls";

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string; // "asr" = automatski titlovi
}

/** Izvuci JSON objekat koji počinje iza `marker` (npr. "ytInitialPlayerResponse = "). */
function extractJsonObject(html: string, marker: string): unknown | null {
  const start = html.indexOf(marker);
  if (start < 0) return null;
  const from = html.indexOf("{", start);
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(from, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function fetchTranscript(tracks: CaptionTrack[]): Promise<string | null> {
  if (!tracks.length) return null;
  // Prednost ručno napisanim titlovima, pa automatskim
  const track = tracks.find((t) => t.kind !== "asr") ?? tracks[0];
  const json = await fetchJson<{ events?: { segs?: { utf8: string }[] }[] }>(track.baseUrl + "&fmt=json3");
  if (!json?.events) return null;
  const text = json.events
    .map((e) => (e.segs ?? []).map((s) => s.utf8).join(""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

export async function extractYoutube(url: string): Promise<Extracted> {
  const id = youtubeId(url);
  const canonicalUrl = id ? `https://www.youtube.com/watch?v=${id}` : url;
  const out: Extracted = {
    source: "youtube",
    canonicalUrl,
    title: null,
    author: null,
    postText: null,
    transcript: null,
    transcriptSource: null,
    candidateLinks: [],
    missing: [],
  };

  const oembed = await fetchJson<{ title?: string; author_name?: string }>(
    `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonicalUrl)}`,
  );
  out.title = oembed?.title ?? null;
  out.author = oembed?.author_name ?? null;

  try {
    const page = await fetchText(canonicalUrl);
    const player = extractJsonObject(page.text, "ytInitialPlayerResponse") as {
      videoDetails?: { title?: string; author?: string; shortDescription?: string };
      captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] } };
    } | null;
    if (player?.videoDetails) {
      out.title ??= player.videoDetails.title ?? null;
      out.author ??= player.videoDetails.author ?? null;
      out.postText = player.videoDetails.shortDescription?.trim() || null;
    }
    const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    out.transcript = await fetchTranscript(tracks).catch(() => null);
    if (out.transcript) out.transcriptSource = "platform";
  } catch {
    // YouTube često blokira serverske adrese; desktop će dopuniti
  }

  out.candidateLinks = urlsIn(out.postText).map(unwrapRedirect);
  if (!out.postText) out.missing.push("post_text");
  if (!out.transcript) out.missing.push("transcript");
  return out;
}
