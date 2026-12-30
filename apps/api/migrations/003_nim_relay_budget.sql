CREATE TABLE IF NOT EXISTS nim_relay_usage (
  day date PRIMARY KEY,
  requests integer NOT NULL CHECK (requests >= 0)
);
