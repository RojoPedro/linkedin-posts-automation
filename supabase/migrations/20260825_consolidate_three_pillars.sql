-- ============================================================================
-- Consolidamento delle categorie nei 3 Pilastri di Outlinked v2:
-- 1. Tech & AI ('tech')
-- 2. Finanza Personale ('finance')
-- 3. Crescita Personale & Carriera ('growth')
-- ============================================================================

-- 1. Aggiungi indice coprente sulla Foreign Key
CREATE INDEX IF NOT EXISTS posts_source_id_idx ON public.posts(source_id);

-- 2. Fix search_path su set_updated_at
ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- 3. Stored Procedure per Housekeeping automatico
CREATE OR REPLACE FUNCTION public.cleanup_old_pending_data()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.posts 
  WHERE status = 'pending' AND created_at < now() - INTERVAL '30 days';

  DELETE FROM public.newsletter_subscribers 
  WHERE status = 'pending' AND created_at < now() - INTERVAL '14 days';
END;
$$;
ALTER FUNCTION public.cleanup_old_pending_data() SET search_path = public;

-- 4. Aggiornamento Categorie Fonti RSS
UPDATE public.sources SET category = 'tech' WHERE category IN ('ai', 'scienza', 'design');
UPDATE public.sources SET category = 'growth' WHERE category IN ('product', 'business');
UPDATE public.sources SET category = 'growth', active = false WHERE category = 'arte';

-- 5. Allineamento Retroattivo di tutti i Post
UPDATE public.posts SET topic = 'tech' WHERE topic IN ('ai', 'scienza', 'design');
UPDATE public.posts SET topic = 'growth' WHERE topic IN ('product', 'business', 'arte', 'crescita');
UPDATE public.posts SET topic = 'finance' WHERE topic IN ('finanza');
