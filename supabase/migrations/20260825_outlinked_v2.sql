-- 1. Aggiungi nuove colonne alla tabella posts
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS tldr jsonb,
  ADD COLUMN IF NOT EXISTS critical_analysis text,
  ADD COLUMN IF NOT EXISTS takeaway text,
  ADD COLUMN IF NOT EXISTS poll_question text,
  ADD COLUMN IF NOT EXISTS poll_options jsonb,
  ADD COLUMN IF NOT EXISTS sponsored_card jsonb;

-- 2. Crea tabella iscritti alla newsletter
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  email text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  source text DEFAULT 'blog_signup'
);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- 3. Crea tabella per tracciamento voti sondaggi
CREATE TABLE IF NOT EXISTS public.post_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  option_id int NOT NULL,
  ip_hash text NOT NULL,
  CONSTRAINT unique_post_ip_vote UNIQUE (post_id, ip_hash)
);

ALTER TABLE public.post_votes ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS post_votes_post_id_idx ON public.post_votes(post_id);

-- 4. Inserisci o aggiorna fonti RSS italiane ed europee
INSERT INTO public.sources (name, rss_url, category, active) VALUES
  ('Il Sole 24 Ore - Finanza', 'https://www.ilsole24ore.com/rss/finanza.xml', 'finance', true),
  ('FinanzaOnline', 'https://www.finanzaonline.com/feed', 'finance', true),
  ('Milano Finanza', 'https://www.milanofinanza.it/rss/mercati', 'finance', true),
  ('InvestireOggi', 'https://www.investireoggi.it/feed/', 'finance', true),
  ('DDay.it', 'https://www.dday.it/rss', 'tech', true),
  ('HDblog Tech', 'https://www.hdblog.it/feed/', 'tech', true),
  ('Hardware Upgrade', 'https://www.hwupgrade.it/rss_news.xml', 'tech', true),
  ('Toms Hardware Italia', 'https://www.tomshw.it/feed', 'tech', true),
  ('The Verge', 'https://www.theverge.com/rss/index.xml', 'tech', true),
  ('Hacker News Top', 'https://hnrss.org/frontpage?points=100', 'tech', true),
  ('StartupItalia', 'https://startupitalia.eu/feed/', 'growth', true),
  ('Ninja Marketing', 'https://www.ninjamarketing.it/feed/', 'growth', true),
  ('Forbes Italia', 'https://forbes.it/feed/', 'growth', true)
ON CONFLICT (rss_url) DO UPDATE SET active = true, category = excluded.category;
