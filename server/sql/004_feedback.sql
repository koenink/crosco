CREATE TABLE post_metrics(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id text NOT NULL, platform text NOT NULL, collected_at timestamptz NOT NULL,
  metrics jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, collected_at));
CREATE INDEX post_metrics_time ON post_metrics(collected_at DESC);
/* embedding tanpa dimensi tetap: provider embedding bisa diganti; konsistensi dijaga lewat embedding_model */
CREATE TABLE memory_store(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement text NOT NULL CHECK (char_length(statement) BETWEEN 1 AND 500),
  evidence text NOT NULL DEFAULT '', confidence real NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  post_ids text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','promoted','rejected')),
  embedding vector, embedding_model text,
  CHECK (embedding IS NULL OR embedding_model IS NOT NULL),
  created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid, decided_at timestamptz);
CREATE INDEX memory_status ON memory_store(status, decided_at DESC);
CREATE TABLE flags(key text PRIMARY KEY, value boolean NOT NULL, updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO flags(key,value) VALUES ('feedback_loop_enabled', false);   /* konservatif: kumpulkan data dulu */
