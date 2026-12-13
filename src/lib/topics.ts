export interface Topic {
  id: string;
  parent_id: string | null;
  name: string;
}

export interface TopicNode extends Topic {
  children: TopicNode[];
  path: string; // "Adobe › After Effects › Skripte"
}

export const SEP = " › ";

export function buildTree(topics: Topic[]): TopicNode[] {
  const byId = new Map<string, TopicNode>();
  for (const t of topics) byId.set(t.id, { ...t, children: [], path: t.name });
  const roots: TopicNode[] = [];
  for (const node of byId.values()) {
    const parent = node.parent_id ? byId.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sort = (nodes: TopicNode[], prefix: string) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, "bs"));
    for (const n of nodes) {
      n.path = prefix ? prefix + SEP + n.name : n.name;
      sort(n.children, n.path);
    }
  };
  sort(roots, "");
  return roots;
}

export function flatten(nodes: TopicNode[]): TopicNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)]);
}

/** Id teme i svih njenih podtema (link u podtemi vidi se i u temi iznad). */
export function descendantIds(topics: Topic[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) {
    for (const t of topics) if (t.parent_id === out[i]) out.push(t.id);
  }
  return out;
}

export function splitPath(path: string): string[] {
  return path
    .split(/›|>|\//)
    .map((s) => s.trim())
    .filter(Boolean);
}
