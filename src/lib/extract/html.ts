import * as cheerio from "cheerio";
import { unwrapRedirect } from "./urls";

export interface PageInfo {
  title: string | null;
  description: string | null;
  ogType: string | null;
  hasVideo: boolean;
  canonical: string | null;
  mainText: string | null;
  links: string[];
}

const decode = (s: string | undefined | null) => (s ? s.trim() || null : null);

export function parsePage(html: string, baseUrl: string): PageInfo {
  const $ = cheerio.load(html);
  const meta = (name: string) =>
    decode($(`meta[property="${name}"]`).attr("content")) ?? decode($(`meta[name="${name}"]`).attr("content"));

  const title = meta("og:title") ?? decode($("title").first().text());
  const description = meta("og:description") ?? meta("description");
  const ogType = meta("og:type");
  const hasVideo = Boolean(meta("og:video") || meta("og:video:url") || ogType?.startsWith("video"));
  const canonical = meta("og:url") ?? decode($('link[rel="canonical"]').attr("href"));

  $("script, style, noscript, nav, footer, header, aside, form, svg, iframe").remove();
  const root = $("article").first().length ? $("article").first() : $("main").first().length ? $("main").first() : $("body");
  const mainText = root.text().replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim().slice(0, 20000) || null;

  const links: string[] = [];
  root.find("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:")) return;
    try {
      const abs = unwrapRedirect(new URL(href, baseUrl).toString());
      if (abs.startsWith("http")) links.push(abs);
    } catch {}
  });

  return { title, description, ogType, hasVideo, canonical, mainText, links: [...new Set(links)].slice(0, 150) };
}
