-- Cached text embeddings for smart search, keyed by a hash of model + text.
CREATE TABLE IF NOT EXISTS search_embeddings (
  hash text PRIMARY KEY,
  model text NOT NULL,
  embedding real[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
