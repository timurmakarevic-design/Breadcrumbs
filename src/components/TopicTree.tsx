import Link from "next/link";
import type { TopicNode } from "@/lib/topics";
import { TopicActions } from "./TopicActions";

function Node({ node, counts, activeId, depth }: { node: TopicNode; counts: Record<string, number>; activeId: string | null; depth: number }) {
  const active = node.id === activeId;
  return (
    <li>
      <div className={`group flex items-center justify-between rounded px-2 py-1 text-sm ${active ? "bg-stone-900 text-white" : "hover:bg-stone-200"}`}
        style={{ paddingLeft: 8 + depth * 14 }}>
        <Link href={`/?topic=${node.id}`} className="min-w-0 flex-1 truncate">{node.name}</Link>
        <span className={`ml-2 text-xs ${active ? "text-stone-300" : "text-stone-400"}`}>{counts[node.id] ?? 0}</span>
        <TopicActions id={node.id} name={node.name} path={node.path} />
      </div>
      {node.children.length > 0 && (
        <ul>{node.children.map((c) => <Node key={c.id} node={c} counts={counts} activeId={activeId} depth={depth + 1} />)}</ul>
      )}
    </li>
  );
}

export function TopicTree({ tree, counts, activeId, activeView }: { tree: TopicNode[]; counts: Record<string, number>; activeId: string | null; activeView: string | null }) {
  const item = (href: string, label: string, active: boolean) => (
    <Link href={href} className={`block rounded px-2 py-1 text-sm ${active ? "bg-stone-900 text-white" : "hover:bg-stone-200"}`}>{label}</Link>
  );
  return (
    <nav className="flex flex-col gap-1">
      {item("/", "Svi linkovi", !activeId && !activeView)}
      {item("/?view=unsorted", "Nerazvrstano", activeView === "unsorted")}
      {item("/?view=partial", "Nisu do kraja obrađeni", activeView === "partial")}
      <div className="mt-3 mb-1 px-2 text-xs font-medium uppercase tracking-wide text-stone-400">Teme</div>
      {tree.length === 0 && <p className="px-2 text-xs text-stone-400">Teme nastaju kako dodaješ linkove.</p>}
      <ul>{tree.map((n) => <Node key={n.id} node={n} counts={counts} activeId={activeId} depth={0} />)}</ul>
    </nav>
  );
}
