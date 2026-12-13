import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Breadcrumbs",
  description: "Kartoteka sačuvanih linkova s društvenih mreža i weba",
};

export const viewport: Viewport = { themeColor: "#111827" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bs" className="h-full antialiased">
      <body className="min-h-full bg-stone-50 text-stone-900">{children}</body>
    </html>
  );
}
