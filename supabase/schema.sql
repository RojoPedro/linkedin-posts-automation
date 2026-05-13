-- ============================================================================
-- linkedin-posts-automation — schema iniziale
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
  source_pub_date   timestamptz, -- data di pubblicazione dell'articolo originale (dal feed)
  topic             text not null default 'tech',

  generated_post    text,        -- output LLM
  status            post_status not null default 'pending',

  -- post-publish
  linkedin_post_id  text unique, -- URN restituito da LinkedIn
  published_at      timestamptz,

  -- ultimo snapshot (denormalizzato per query veloci sulla dashboard)
  current_likes     int not null default 0,
  current_comments  int not null default 0,
  last_scraped_at   timestamptz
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
-- post_snapshots: storico like/commenti per post (uno snapshot per post per giorno)
-- Permette di ricostruire il delta in modo robusto e di tracciare quale post
-- contribuisce alla crescita.
-- ----------------------------------------------------------------------------
create table if not exists public.post_snapshots (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.posts(id) on delete cascade,
  snapshot_date date not null,
  likes        int not null,
  comments     int not null,
  impressions  int,         -- se lo scraper riesce a leggerle
  created_at   timestamptz not null default now(),
  unique (post_id, snapshot_date)
);

create index if not exists post_snapshots_date_idx on public.post_snapshots(snapshot_date desc);

-- ----------------------------------------------------------------------------
-- profile_snapshots: storico follower/connessioni del profilo
-- ----------------------------------------------------------------------------
create table if not exists public.profile_snapshots (
  id                 uuid primary key default gen_random_uuid(),
  snapshot_date      date not null unique,
  followers          int,
  connections        int,
  profile_views_7d   int,
  search_appearances int,
  created_at         timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- daily_analytics: aggregato giornaliero per la dashboard
-- ----------------------------------------------------------------------------
create table if not exists public.daily_analytics (
  id                          uuid primary key default gen_random_uuid(),
  date                        date not null unique,
  daily_interactions_delta    int not null default 0,  -- somma delta like+commenti di tutti i post
  daily_new_likes             int not null default 0,
  daily_new_comments          int not null default 0,
  posts_published_today       int not null default 0,
  is_mock                     boolean not null default false,  -- dati seed illustrativi
  created_at                  timestamptz not null default now()
);

create index if not exists daily_analytics_date_idx on public.daily_analytics(date desc);

-- ----------------------------------------------------------------------------
-- linkedin_auth: singola riga con i token OAuth. Aggiornata dal callback OAuth,
-- letta da /api/posts/[id]/publish e dal cron scraper (futuro).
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
-- Quando aggiungeremo Supabase Auth per la dashboard, apriamo le policy
-- per l'utente autenticato (uid singolo).
-- ----------------------------------------------------------------------------
alter table public.sources           enable row level security;
alter table public.posts             enable row level security;
alter table public.post_snapshots    enable row level security;
alter table public.profile_snapshots enable row level security;
alter table public.daily_analytics   enable row level security;
alter table public.linkedin_auth     enable row level security;

-- Nessuna policy = nessun accesso da anon / authenticated. service_role bypassa RLS.

-- ----------------------------------------------------------------------------
-- Seed: newsletter di partenza
-- ----------------------------------------------------------------------------
insert into public.sources (name, rss_url, category) values
  ('The Pragmatic Engineer', 'https://newsletter.pragmaticengineer.com/feed', 'tech'),
  ('Hacker News Front Page', 'https://hnrss.org/frontpage', 'tech'),
  ('Stratechery', 'https://stratechery.com/feed/', 'business'),
  ('One Useful Thing', 'https://www.oneusefulthing.org/feed', 'ai'),
  ('Lenny''s Newsletter', 'https://www.lennysnewsletter.com/feed', 'product')
on conflict (rss_url) do nothing;
