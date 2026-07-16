-- D1 Schema for AI Shiritori
-- Run with: wrangler d1 execute ai-shiritori-db --local --file=./migrations/0001_init.sql

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'waiting',
  current_player TEXT NOT NULL DEFAULT 'A',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS turns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL REFERENCES games(id),
  player TEXT NOT NULL,
  word TEXT NOT NULL,
  turn_number INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_turns_game_id ON turns(game_id);
