-- Initial schema for Mini Morning Brief.
-- Constraints mirror the Python importer checks as defense in depth.

CREATE TABLE IF NOT EXISTS instruments (
  symbol TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sector TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_prices (
  symbol TEXT NOT NULL REFERENCES instruments(symbol) ON DELETE CASCADE,
  trade_date DATE NOT NULL,
  open NUMERIC(12, 2) NOT NULL CHECK (open > 0),
  high NUMERIC(12, 2) NOT NULL CHECK (high > 0),
  low NUMERIC(12, 2) NOT NULL CHECK (low > 0),
  close NUMERIC(12, 2) NOT NULL CHECK (close > 0),
  volume BIGINT NOT NULL CHECK (volume >= 0),
  PRIMARY KEY (symbol, trade_date),
  CHECK (high >= low AND high >= open AND high >= close AND low <= open AND low <= close)
);

CREATE INDEX IF NOT EXISTS idx_daily_prices_trade_date
  ON daily_prices (trade_date DESC);

CREATE TABLE IF NOT EXISTS watchlist (
  symbol TEXT PRIMARY KEY REFERENCES instruments(symbol) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
