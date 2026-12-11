CREATE TABLE runs(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage text NOT NULL, graph_version text NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed')),
  input jsonb NOT NULL DEFAULT '{}', output jsonb, error text,
  requested_by uuid NOT NULL, token_hash text NOT NULL,
  deadline timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz);
CREATE INDEX runs_stage_created ON runs(stage, created_at DESC);
