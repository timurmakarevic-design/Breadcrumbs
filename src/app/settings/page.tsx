import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { TokenManager } from "@/components/TokenManager";

async function Settings() {
  const supabase = await createClient();
  const { data: tokens } = await supabase.from("api_tokens").select("id, name, created_at, last_used_at").order("created_at");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  return (
    <main className="mx-auto max-w-2xl p-4 md:p-8">
      <Link href="/" className="text-sm text-stone-500">← Nazad</Link>
      <h1 className="mt-2 mb-6 text-xl font-semibold">Postavke</h1>

      <section className="mb-8">
        <h2 className="mb-2 font-medium">Android</h2>
        <p className="text-sm text-stone-600">
          Otvori Breadcrumbs u Chromeu, u meniju (⋮) izaberi <b>Dodaj na početni ekran</b> / <b>Instaliraj aplikaciju</b>.
          Nakon toga je Breadcrumbs u Share listi svake aplikacije.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-2 font-medium">Lični tokeni (iPhone Prečica i desktop aplikacija)</h2>
        <p className="mb-3 text-sm text-stone-600">Token je kao lozinka za jedan uređaj. Ako ga izgubiš, obriši ga i napravi novi.</p>
        <TokenManager tokens={tokens ?? []} />
      </section>

      <section className="mb-8">
        <h2 className="mb-2 font-medium">iPhone: Prečica za Share</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
          <li>Napravi token iznad i kopiraj ga.</li>
          <li>Otvori aplikaciju <b>Prečice</b> (Shortcuts) → <b>+</b>. Nazovi je „Breadcrumbs”.</li>
          <li>Klikni ⓘ (Detalji) → uključi <b>Prikaži u Share listi</b>. Za ulaz izaberi <b>URL-ovi</b> i <b>Tekst</b>.</li>
          <li>Dodaj akciju <b>Dohvati sadržaj URL-a</b> (Get Contents of URL), adresa: <code className="rounded bg-stone-100 px-1">{origin}/api/links</code></li>
          <li>Proširi je: Metoda <b>POST</b>; Zaglavlja: <code className="rounded bg-stone-100 px-1">Authorization</code> = <code className="rounded bg-stone-100 px-1">Bearer TVOJ_TOKEN</code>; Tijelo zahtjeva <b>JSON</b>, polje <code className="rounded bg-stone-100 px-1">text</code> = <b>Ulaz prečice</b> (Shortcut Input).</li>
          <li>Dodaj akciju <b>Prikaži obavještenje</b>: „Sačuvano u Breadcrumbs”.</li>
        </ol>
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-stone-400">Učitavam…</p>}>
      <Settings />
    </Suspense>
  );
}
