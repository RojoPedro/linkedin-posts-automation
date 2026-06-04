-- ============================================================================
-- outlinked — schema
-- Eseguire su Supabase SQL Editor (una volta sola).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- sources: newsletter / feed RSS configurati
-- ----------------------------------------------------------------------------
create table if not exists public.sources (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  name            text not null,
  rss_url         text not null unique,
  active          boolean not null default true,
  category        text not null default 'tech',  -- propagato a posts.topic
  last_fetched_at timestamptz,
  last_entry_guid text  -- per deduplicare entry RSS gia' ingestiti
);

-- ----------------------------------------------------------------------------
-- posts: pipeline newsletter -> draft -> published
-- ----------------------------------------------------------------------------
do $$ begin
  create type post_status as enum ('pending', 'draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

create table if not exists public.posts (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  source_id         uuid references public.sources(id) on delete set null,
  source_text       text not null,
  source_url        text,        -- link originale alla newsletter / articolo
  source_title      text,
  source_pub_date   timestamptz, -- data di pubblicazione articolo originale (dal feed)
  topic             text not null default 'tech',

  generated_post    text,        -- output LLM
  status            post_status not null default 'pending',
  is_favorite       boolean not null default false,  -- cuore: in cima alla lista
  is_read           boolean not null default false,  -- per badge "non letti" in nav

  -- post-publish
  linkedin_post_id  text unique, -- URN restituito da LinkedIn
  published_at      timestamptz
);

create index if not exists posts_status_idx          on public.posts(status);
create index if not exists posts_created_at_idx      on public.posts(created_at desc);
create index if not exists posts_published_at_idx    on public.posts(published_at desc) where status = 'published';
create index if not exists posts_topic_idx           on public.posts(topic);
create index if not exists posts_source_pub_date_idx on public.posts(source_pub_date desc);

-- trigger updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- linkedin_auth: singola riga con i token OAuth (popolata dal callback OAuth).
-- ----------------------------------------------------------------------------
create table if not exists public.linkedin_auth (
  id            int primary key default 1,
  access_token  text not null,
  refresh_token text,
  person_urn    text not null,
  expires_at    timestamptz not null,
  name          text,
  email         text,
  updated_at    timestamptz not null default now(),
  constraint linkedin_auth_single_row check (id = 1)
);

drop trigger if exists linkedin_auth_set_updated_at on public.linkedin_auth;
create trigger linkedin_auth_set_updated_at
  before update on public.linkedin_auth
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS: tutto chiuso, accesso solo via service_role (server-side).
-- ----------------------------------------------------------------------------
alter table public.sources       enable row level security;
alter table public.posts         enable row level security;
alter table public.linkedin_auth enable row level security;

-- ----------------------------------------------------------------------------
-- Seed: esempi di fonti. Sostituisci con i feed che ti interessano.
-- Categorie suggerite: tech, ai, business, product, design, arte, scienza, ...
-- ----------------------------------------------------------------------------
insert into public.sources (name, rss_url, category) values
  ('Example Tech Newsletter', 'https://example.com/tech/feed', 'tech'),
  ('Example AI Newsletter', 'https://example.com/ai/feed', 'ai')
on conflict (rss_url) do nothing;
