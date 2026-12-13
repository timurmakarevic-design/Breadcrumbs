"use client";

import { useState, useTransition } from "react";
import { acceptNewTopic, deleteLink, reprocessLink, setLinkTopics } from "@/app/actions";
import type { LinkView, TopicOption } from "./LinkList";

const SOURCE_LABEL: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  web: "Web",
};
const KIND_ICON: Record<string, string> = {
  tutorial: "▶",
  download: "⬇",
  tool: "⚙",
  source: "§",
  product: "🛒",
  other: "↗",
};
const MISSING_LABEL: Record<string, string> = { post_text: "tekst posta", transcript: "transkript" };

const date = (iso: string) => new Date(iso).toLocaleDateString("bs-BA", { day: "numeric", month: "numeric", year: "numeric" });

export function LinkCard({ link, allTopics, selected, onToggle }: { link: LinkView; allTopics: TopicOption[]; selected: boolean; onToggle: () => void }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(new Set(link.topics.map((t) => t.id)));
  const [newPath, setNewPath] = useState(link.suggested_new_topic ?? "");
  const busy = link.status === "new" || link.status === "processing";
  const postUrl = link.canonical_url ?? link.url;
  const host = (() => {
    try {
      return new URL(postUrl).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();

  return (
    <article className={`rounded-lg border bg-white p-4 ${selected ? "border-stone-900" : "border-stone-200"}`}>
      <div className="flex items-start gap-3">
        <input type="checkbox" checked={selected} onChange={onToggle} className="mt-1" aria-label="Označi" />
        <div className="min-w-0 flex-1">
          {/* Teme */}
          <div className="mb-1 flex flex-wrap items-center gap-1 text-xs">
            {link.topics.map((t) => (
              <a key={t.id} href={`/?topic=${t.id}`} className="rounded bg-stone-100 px-2 py-0.5 text-stone-700">{t.path}</a>
            ))}
            {!link.topics.length && !link.suggested_new_topic && !busy && <span className="text-stone-400">Nerazvrstano</span>}
            {!busy && (
              <button onClick={() => setEditing((e) => !e)} className="px-1 text-stone-400 hover:text-stone-900">
                {editing ? "zatvori" : "promijeni"}
              </button>
            )}
          </div>
          <div className="mb-2 text-xs text-stone-400">
            {SOURCE_LABEL[link.source] ?? link.source}
            {link.author ? ` · ${link.author}` : ""} · {date(link.created_at)}
          </div>

          {/* Prijedlog nove teme */}
          {link.suggested_new_topic && !link.topics.length && (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded bg-amber-50 p-2 text-sm">
              <span className="text-amber-900">Nova tema:</span>
              <input value={newPath} onChange={(e) => setNewPath(e.target.value)}
                className="min-w-0 flex-1 rounded border border-amber-200 bg-white px-2 py-1" />
              <button disabled={pending || !newPath.trim()} onClick={() => start(() => acceptNewTopic(link.id, newPath))}
                className="rounded bg-amber-600 px-3 py-1 text-white disabled:opacity-40">Potvrdi</button>
            </div>
          )}

          {/* Izmjena tema */}
          {editing && (
            <div className="mb-3 rounded border border-stone-200 p-2 text-sm">
              <div className="max-h-48 overflow-auto">
                {allTopics.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={chosen.has(t.id)} onChange={() => setChosen((s) => {
                      const n = new Set(s);
                      if (n.has(t.id)) n.delete(t.id);
                      else n.add(t.id);
                      return n;
                    })} />
                    {t.path}
                  </label>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={newPath} onChange={(e) => setNewPath(e.target.value)} placeholder="ili nova: Adobe › After Effects › Skripte"
                  className="min-w-0 flex-1 rounded border border-stone-300 px-2 py-1" />
              </div>
              <button disabled={pending} className="mt-2 rounded bg-stone-900 px-3 py-1 text-white" onClick={() => start(async () => {
                await setLinkTopics(link.id, [...chosen]);
                if (newPath.trim() && newPath !== link.suggested_new_topic) await acceptNewTopic(link.id, newPath);
                setEditing(false);
              })}>Sačuvaj teme</button>
            </div>
          )}

          {/* Sažetak */}
          {busy ? (
            <p className="text-sm text-stone-500">Obrađuje se…</p>
          ) : (
            <p className="text-[15px] leading-snug">{link.summary ?? link.title ?? link.url}</p>
          )}
          {link.status === "error" && <p className="mt-1 text-xs text-red-600">Greška pri obradi: {link.error}</p>}

          {/* Linkovi */}
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            <li>
              <a href={postUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">↗ Originalni post</a>
              <span className="ml-2 text-xs text-stone-400">{host}</span>
            </li>
            {link.found_links.map((f) => (
              <li key={f.url} className="truncate">
                <a href={f.url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                  {KIND_ICON[f.kind ?? "other"] ?? "↗"} {f.label ?? f.url}
                </a>
              </li>
            ))}
          </ul>

          {/* Nedostaje */}
          {link.status === "partial" && link.missing.length > 0 && (
            <p className="mt-2 text-xs text-amber-700">
              Čeka desktop: {link.missing.map((m) => MISSING_LABEL[m] ?? m).join(", ")}
            </p>
          )}

          {/* Transkript i tekst posta */}
          {(link.transcript || link.post_text) && (
            <div className="mt-3 flex flex-col gap-1 text-sm">
              {link.post_text && (
                <details>
                  <summary className="cursor-pointer text-stone-500">Tekst posta</summary>
                  <p className="mt-1 whitespace-pre-wrap text-stone-700">{link.post_text}</p>
                </details>
              )}
              {link.transcript && (
                <details>
                  <summary className="cursor-pointer text-stone-500">
                    Transkript{link.transcript_source === "speech_to_text" ? " (iz govora)" : ""}
                  </summary>
                  <p className="mt-1 whitespace-pre-wrap text-stone-700">{link.transcript}</p>
                </details>
              )}
            </div>
          )}

          <div className="mt-3 flex gap-3 text-xs text-stone-400">
            <button disabled={pending || busy} onClick={() => start(() => reprocessLink(link.id))} className="hover:text-stone-900">Obradi ponovo</button>
            <button disabled={pending} onClick={() => confirm("Obrisati ovaj link?") && start(() => deleteLink(link.id))} className="hover:text-red-700">Obriši</button>
          </div>
        </div>
      </div>
    </article>
  );
}
