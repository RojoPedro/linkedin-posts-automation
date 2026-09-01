-- Aggiunge colonna per tracciare l'ID del post pubblicato su Instagram
ALTER TABLE posts ADD COLUMN IF NOT EXISTS instagram_post_id TEXT;
