CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE graph_versions(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  semver text NOT NULL UNIQUE CHECK (semver ~ '^\d+\.\d+\.\d+$'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','deprecated','archived')),
  graph_json jsonb NOT NULL,
  graph_hash text NOT NULL,
  parent_id uuid REFERENCES graph_versions(id),
  changelog text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz);
CREATE UNIQUE INDEX one_active ON graph_versions ((status)) WHERE status='active';
CREATE TABLE graph_diffs(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_version uuid NOT NULL REFERENCES graph_versions(id),
  to_version uuid NOT NULL REFERENCES graph_versions(id),
  diff_json jsonb NOT NULL, breaking boolean NOT NULL, UNIQUE(from_version,to_version));
CREATE TABLE graph_migrations(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_version uuid NOT NULL REFERENCES graph_versions(id),
  to_version uuid NOT NULL REFERENCES graph_versions(id),
  steps jsonb NOT NULL, applied_at timestamptz, UNIQUE(from_version,to_version));
CREATE TABLE approvals(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES graph_versions(id),
  user_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approve','reject')),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(version_id,user_id));
CREATE TABLE audit_log(
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(),
  actor uuid NOT NULL, action text NOT NULL, version_id uuid, detail jsonb NOT NULL DEFAULT '{}',
  model_calls int NOT NULL DEFAULT 0 CHECK (model_calls = 0));
/* immutability: isi versi non-draft tidak boleh berubah; audit append-only */
CREATE FUNCTION guard_version() RETURNS trigger AS $$ BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD.status<>'draft' THEN RAISE EXCEPTION 'versi % immutable, tidak bisa dihapus',OLD.semver; END IF; RETURN OLD; END IF;
  IF OLD.status<>'draft' AND (NEW.graph_json IS DISTINCT FROM OLD.graph_json OR NEW.graph_hash<>OLD.graph_hash OR NEW.semver<>OLD.semver OR NEW.changelog<>OLD.changelog)
    THEN RAISE EXCEPTION 'versi % immutable',OLD.semver; END IF;
  RETURN NEW; END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_guard BEFORE UPDATE OR DELETE ON graph_versions FOR EACH ROW EXECUTE FUNCTION guard_version();
CREATE FUNCTION no_mutate() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'tabel append-only'; END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_audit BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION no_mutate();
