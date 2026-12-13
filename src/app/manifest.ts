import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Breadcrumbs",
    short_name: "Breadcrumbs",
    description: "Kartoteka sačuvanih linkova",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#111827",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Android: aplikacija se pojavi u Share listi i dobije link ovdje
    share_target: {
      action: "/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
