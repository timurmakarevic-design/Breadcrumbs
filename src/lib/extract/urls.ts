import type { Source } from "./types";

const TRACKING_PARAMS = [
  /^utm_/i, /^fbclid$/i, /^gclid$/i, /^igsh$/i, /^igshid$/i, /^si$/i, /^evlk$/i,
  /^mibextid$/i, /^rdid$/i, /^share_url$/i, /^ref$/i, /^ref_src$/i, /^feature$/i, /^pp$/i,
];

export function detectSource(url: string): Source {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\.|^m\./, "");
  } catch {
    return "web";
  }
  if (host === "youtu.be" || host.endsWith("youtube.com")) return "youtube";
  if (host.endsWith("instagram.com")) return "instagram";
  if (host.endsWith("facebook.com") || host === "fb.watch" || host === "fb.com" || host === "fb.me") return "facebook";
  if (host.endsWith("tiktok.com")) return "tiktok";
  return "web";
}

/** Ukloni parametre za praćenje; ostalo ostavi kako jeste. */
export function stripTracking(url: string): string {
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.some((re) => re.test(key))) u.searchParams.delete(key);
    }
    u.hash = "";
    return u.toString();
  } catch {
    return url;
  }
}

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/^\/(shorts|live|embed)\/([\w-]{6,})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}

/** Izvuci prvi http(s) link iz teksta (Android Share često šalje link unutar teksta). */
export function firstUrlIn(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[).,;!?]+$/, "") : null;
}

export function urlsIn(text: string | null | undefined): string[] {
  if (!text) return [];
  const found = text.match(/https?:\/\/[^\s<>"'\])]+/gi) ?? [];
  return [...new Set(found.map((u) => u.replace(/[).,;!?]+$/, "")))];
}

/** Razmotaj YouTube/Facebook/Instagram redirect linkove do prave adrese. */
export function unwrapRedirect(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host.endsWith("youtube.com") && u.pathname === "/redirect" && u.searchParams.get("q")) {
      return u.searchParams.get("q")!;
    }
    if ((host === "l.facebook.com" || host === "lm.facebook.com" || host === "l.instagram.com") && u.searchParams.get("u")) {
      return u.searchParams.get("u")!;
    }
  } catch {}
  return url;
}
