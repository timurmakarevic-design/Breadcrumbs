"use client";

import { useState, useTransition } from "react";
import { createApiToken, deleteApiToken } from "@/app/actions";

interface Token {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
}

export function TokenManager({ tokens }: { tokens: Token[] }) {
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("bs-BA") : "nikad");

  return (
    <div className="flex flex-col gap-3 text-sm">
      {tokens.map((t) => (
        <div key={t.id} className="flex items-center justify-between rounded border border-stone-200 bg-white px-3 py-2">
          <span>{t.name} <span className="text-xs text-stone-400">· korišten: {d(t.last_used_at)}</span></span>
          <button disabled={pending} onClick={() => confirm(`Obrisati token "${t.name}"?`) && start(() => deleteApiToken(t.id))}
            className="text-xs text-red-700">Obriši</button>
        </div>
      ))}
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naziv, npr. iPhone supruge"
          className="min-w-0 flex-1 rounded border border-stone-300 px-3 py-2" />
        <button disabled={pending} className="rounded bg-stone-900 px-4 py-2 text-white"
          onClick={() => start(async () => { setFresh(await createApiToken(name)); setName(""); })}>Napravi token</button>
      </div>
      {fresh && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3">
          <p className="mb-1 text-amber-900">Kopiraj token sada. Neće se više prikazati.</p>
          <code className="block break-all rounded bg-white p-2">{fresh}</code>
          <button className="mt-2 text-xs underline" onClick={() => navigator.clipboard.writeText(fresh)}>Kopiraj</button>
        </div>
      )}
    </div>
  );
}
