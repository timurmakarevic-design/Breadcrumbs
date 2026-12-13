"use client";

import { useState, useTransition } from "react";
import { moveLinks } from "@/app/actions";
import { LinkCard } from "./LinkCard";

export interface LinkView {
  id: string;
  url: string;
  canonical_url: string | null;
  source: string;
  title: string | null;
  author: string | null;
  summary: string | null;
  post_text: string | null;
  transcript: string | null;
  transcript_source: string | null;
  status: string;
  missing: string[];
  suggested_new_topic: string | null;
  error: string | null;
  created_at: string;
  found_links: { url: string; label: string | null; kind: string | null; position: number }[];
  topics: { id: string; path: string }[];
}

export interface TopicOption {
  id: string;
  path: string;
}

export function LinkList({ links, allTopics, currentTopicId }: { links: LinkView[]; allTopics: TopicOption[]; currentTopicId: string | null }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState("");
  const [pending, start] = useTransition();

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (!links.length) return <p className="text-sm text-stone-500">Nema linkova ovdje.</p>;

  return (
    <div className="flex flex-col gap-3">
      {selected.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded border border-stone-300 bg-white p-2 text-sm shadow">
          <span>Označeno: {selected.size}</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="min-w-0 flex-1 rounded border border-stone-300 px-2 py-1">
            <option value="">Premjesti u temu…</option>
            {allTopics.map((t) => <option key={t.id} value={t.id}>{t.path}</option>)}
          </select>
          <button disabled={!target || pending} className="rounded bg-stone-900 px-3 py-1 text-white disabled:opacity-40"
            onClick={() => start(async () => { await moveLinks([...selected], target, currentTopicId); setSelected(new Set()); setTarget(""); })}>
            Premjesti
          </button>
          <button className="px-2 text-stone-500" onClick={() => setSelected(new Set())}>Poništi</button>
        </div>
      )}
      {links.map((l) => (
        <LinkCard key={l.id} link={l} allTopics={allTopics} selected={selected.has(l.id)} onToggle={() => toggle(l.id)} />
      ))}
    </div>
  );
}
