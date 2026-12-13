import { Suspense } from "react";
import Link from "next/link";
import { addLink } from "./actions";
import { signOut } from "./login/actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LinkList, type LinkView } from "@/components/LinkList";
import { TopicTree } from "@/components/TopicTree";
import { createClient } from "@/lib/supabase/server";
import { buildTree, descendantIds, flatten, type Topic } from "@/lib/topics";

async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const topicId = typeof sp.topic === "string" ? sp.topic : null;
  const view = typeof sp.view === "string" ? sp.view : null; // partial | unsorted
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const supabase = await createClient();
  const [{ data: topicRows }, { data: ltRows }, { count: partialCount }] = await Promise.all([
    supabase.from("topics").select("id, parent_id, name"),
    supabase.from("link_topics").select("link_id, topic_id"),
    supabase.from("links").select("id", { count: "exact", head: true }).eq("status", "partial"),
  ]);
  const topics = (topicRows ?? []) as Topic[];
  const linkTopics = ltRows ?? [];
  const tree = buildTree(topics);
  const pathById = new Map(flatten(tree).map((t) => [t.id, t.path]));

  // Koliko linkova ima svaka tema (uključujući podteme)
  const counts: Record<string, number> = {};
  for (const t of topics) {
    const ids = new Set(descendantIds(topics, t.id));
    counts[t.id] = new Set(linkTopics.filter((lt) => ids.has(lt.topic_id)).map((lt) => lt.link_id)).size;
  }

  let query = supabase
    .from("links")
    .select("id, url, canonical_url, source, title, author, summary, post_text, transcript, transcript_source, status, missing, suggested_new_topic, error, created_at, found_links(url, label, kind, position)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (topicId) {
    const ids = new Set(descendantIds(topics, topicId));
    const linkIds = [...new Set(linkTopics.filter((lt) => ids.has(lt.topic_id)).map((lt) => lt.link_id))];
    query = query.in("id", linkIds.length ? linkIds : ["00000000-0000-0000-0000-000000000000"]);
  }
  if (view === "partial") query = query.eq("status", "partial");
  if (view === "unsorted") {
    const sorted = [...new Set(linkTopics.map((lt) => lt.link_id))];
    if (sorted.length) query = query.not("id", "in", `(${sorted.join(",")})`);
  }
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, " ")}%`;
    query = query.or(`summary.ilike.${like},title.ilike.${like},post_text.ilike.${like},transcript.ilike.${like},url.ilike.${like}`);
  }
  const { data: linkRows } = await query;

  const links: LinkView[] = (linkRows ?? []).map((l) => ({
    ...l,
    found_links: [...(l.found_links ?? [])].sort((a, b) => a.position - b.position),
    topics: linkTopics
      .filter((lt) => lt.link_id === l.id)
      .map((lt) => ({ id: lt.topic_id, path: pathById.get(lt.topic_id) ?? "?" })),
  }));
  const busy = links.some((l) => l.status === "new" || l.status === "processing");
  const allTopics = flatten(tree).map((t) => ({ id: t.id, path: t.path }));
  const heading = topicId ? pathById.get(topicId) : view === "partial" ? "Nisu do kraja obrađeni" : view === "unsorted" ? "Nerazvrstano" : "Svi linkovi";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:flex-row md:p-8">
      {busy && <AutoRefresh />}
      <aside className="md:w-64 md:shrink-0">
        <div className="mb-4 flex items-center justify-between">
          <Link href="/" className="text-lg font-semibold">Breadcrumbs</Link>
          <div className="flex gap-3 text-xs text-stone-500">
            <Link href="/settings">Postavke</Link>
            <form action={signOut}><button>Odjava</button></form>
          </div>
        </div>
        <TopicTree tree={tree} counts={counts} activeId={topicId} activeView={view} />
      </aside>

      <main className="min-w-0 flex-1">
        {!!partialCount && view !== "partial" && (
          <Link href="/?view=partial" className="mb-4 block rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {partialCount === 1 ? "1 link nije" : `${partialCount} linkova nije`} do kraja obrađeno (nedostaje tekst posta ili transkript). Desktop aplikacija će ih dopuniti.
          </Link>
        )}
        <form action={addLink} className="mb-4 flex gap-2">
          <input name="url" placeholder="Zalijepi link…" className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-3 py-2" />
          <button className="rounded bg-stone-900 px-4 py-2 text-white">Sačuvaj</button>
        </form>
        <form className="mb-4">
          {topicId && <input type="hidden" name="topic" value={topicId} />}
          {view && <input type="hidden" name="view" value={view} />}
          <input name="q" defaultValue={q} placeholder="Pretraži opis, tekst posta i transkripte…"
            className="w-full rounded border border-stone-200 bg-white px-3 py-2 text-sm" />
        </form>
        <h2 className="mb-3 text-sm font-medium text-stone-500">{heading}</h2>
        <LinkList links={links} allTopics={allTopics} currentTopicId={topicId} />
      </main>
    </div>
  );
}

export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-stone-400">Učitavam…</p>}>
      <Home {...props} />
    </Suspense>
  );
}
