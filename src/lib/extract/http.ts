export const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
/** Meta i mnoge stranice vraćaju og: oznake ovom pretraživaču linkova. */
export const LINK_PREVIEW_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

export async function fetchText(
  url: string,
  opts: { ua?: string; timeoutMs?: number; accept?: string } = {},
): Promise<{ ok: boolean; status: number; url: string; text: string }> {
  const res = await fetch(url, {
    headers: {
      "user-agent": opts.ua ?? BROWSER_UA,
      "accept-language": "en-US,en;q=0.9,bs;q=0.8",
      accept: opts.accept ?? "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(opts.timeoutMs ?? 15000),
  });
  // Ne čitaj ogromne odgovore do kraja
  const text = (await res.text()).slice(0, 3_000_000);
  return { ok: res.ok, status: res.status, url: res.url, text };
}

export async function fetchJson<T>(url: string, ua?: string): Promise<T | null> {
  try {
    const r = await fetchText(url, { ua, accept: "application/json" });
    if (!r.ok) return null;
    return JSON.parse(r.text) as T;
  } catch {
    return null;
  }
}

/** Prati preusmjerenja ručno i vrati sve adrese kroz koje je link prošao. */
export async function followRedirects(url: string, ua = BROWSER_UA, max = 8): Promise<string[]> {
  const chain = [url];
  let current = url;
  for (let i = 0; i < max; i++) {
    let res: Response;
    try {
      res = await fetch(current, {
        headers: { "user-agent": ua },
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      break;
    }
    const loc = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !loc) break;
    current = new URL(loc, current).toString();
    chain.push(current);
  }
  return chain;
}
