-- Aggiungi colonne per Double Opt-In e Unsubscribe sicuro
ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS confirmation_token text DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;

CREATE INDEX IF NOT EXISTS newsletter_subscribers_token_idx ON public.newsletter_subscribers(confirmation_token);
