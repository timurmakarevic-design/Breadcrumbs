"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createTopicPath, deleteTopic, renameTopic } from "@/app/actions";

/** Mali meni uz temu: podtema, preimenuj, obriši. */
export function TopicActions({ id, name, path }: { id: string; name: string; path: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <details className="relative ml-1">
      <summary className="cursor-pointer list-none px-1 text-xs opacity-40 group-hover:opacity-100">⋯</summary>
      <div className="absolute right-0 z-10 mt-1 flex w-40 flex-col rounded border border-stone-200 bg-white p-1 text-sm text-stone-900 shadow">
        <button disabled={pending} className="rounded px-2 py-1 text-left hover:bg-stone-100" onClick={() => {
          const sub = prompt(`Nova podtema u "${name}":`);
          if (sub) start(async () => { const nid = await createTopicPath(`${path} › ${sub}`); if (nid) router.push(`/?topic=${nid}`); });
        }}>Nova podtema</button>
        <button disabled={pending} className="rounded px-2 py-1 text-left hover:bg-stone-100" onClick={() => {
          const n = prompt("Novo ime teme:", name);
          if (n) start(() => renameTopic(id, n));
        }}>Preimenuj</button>
        <button disabled={pending} className="rounded px-2 py-1 text-left text-red-700 hover:bg-red-50" onClick={() => {
          if (confirm(`Obrisati temu "${name}" i njene podteme? Linkovi ostaju sačuvani.`)) start(async () => { await deleteTopic(id); router.push("/"); });
        }}>Obriši</button>
      </div>
    </details>
  );
}
