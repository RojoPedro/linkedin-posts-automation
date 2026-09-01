-- Aggiungi colonna per memorizzare il carosello Instagram (slide, tema, texture, caption)
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS instagram_carousel jsonb;
