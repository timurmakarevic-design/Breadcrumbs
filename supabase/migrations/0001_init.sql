-- Breadcrumbs: početna šema
-- Svaki red pripada jednom korisniku (user_id); RLS dozvoljava pristup samo vlasniku.

create extension if not exists pgcrypto;

-- Teme i podteme (stablo)
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  parent_id uuid references public.topics on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);
create unique index topics_unique_name
  on public.topics (user_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

-- Sačuvani linkovi
create table public.links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null,                    -- tačno ono što je podijeljeno
  canonical_url text,                   -- trajna adresa posta (npr. FB story.php)
  source text not null default 'web',   -- youtube | instagram | facebook | tiktok | web
  title text,
  author text,
  summary text,                         -- jedna kratka rečenica
  post_text text,                       -- tekst posta / opis videa
  transcript text,
  transcript_source text,               -- platform | speech_to_text
  status text not null default 'new'
    check (status in ('new', 'processing', 'partial', 'done', 'error')),
  missing text[] not null default '{}', -- šta nedostaje: post_text, transcript ...
  suggested_new_topic text,             -- npr. "Adobe › After Effects › Skripte", čeka potvrdu
  error text,
  shared_text text,                     -- tekst koji je stigao uz Share (ako ga ima)
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index links_user_created on public.links (user_id, created_at desc);
create index links_user_status on public.links (user_id, status);

-- Link može biti u više tema
create table public.link_topics (
  link_id uuid not null references public.links on delete cascade,
  topic_id uuid not null references public.topics on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (link_id, topic_id)
);
create index link_topics_topic on public.link_topics (topic_id);

-- Linkovi pronađeni unutar posta
create table public.found_links (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.links on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null,
  label text,                           -- npr. "Tutorial (YouTube)"
  kind text,                            -- tutorial | download | source | product | other
  position int not null default 0
);
create index found_links_link on public.found_links (link_id);

-- Lični tokeni za iPhone Prečicu i desktop aplikaciju (čuva se samo hash)
create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.topics enable row level security;
alter table public.links enable row level security;
alter table public.link_topics enable row level security;
alter table public.found_links enable row level security;
alter table public.api_tokens enable row level security;

create policy "own topics" on public.topics for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own links" on public.links for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own link_topics" on public.link_topics for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own found_links" on public.found_links for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tokens" on public.api_tokens for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Tema i njen roditelj moraju pripadati istom korisniku
create function public.check_topic_parent() returns trigger language plpgsql as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.topics where id = new.parent_id and user_id = new.user_id
  ) then
    raise exception 'parent topic not found';
  end if;
  if new.parent_id = new.id then
    raise exception 'topic cannot be its own parent';
  end if;
  return new;
end $$;
create trigger topics_parent_check before insert or update on public.topics
  for each row execute function public.check_topic_parent();
