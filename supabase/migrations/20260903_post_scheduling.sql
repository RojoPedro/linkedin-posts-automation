-- Aggiunge colonne per la programmazione dei post tramite Upstash QStash
ALTER TABLE posts ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS qstash_message_id TEXT;

-- Indice per recuperare rapidamente i post schedulati
CREATE INDEX IF NOT EXISTS idx_posts_scheduled_for ON posts(scheduled_for) WHERE status = 'scheduled';
