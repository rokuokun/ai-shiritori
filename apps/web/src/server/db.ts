import type { Game, Turn } from "./game";

/** Storage interface — works with D1 or in-memory Map */
export interface GameStore {
  createGame(): Promise<Game>;
  getGame(id: string): Promise<Game | null>;
  addTurn(
    gameId: string,
    player: "A" | "B",
    word: string,
  ): Promise<Turn | null>;
  updateGameStatus(id: string, status: Game["status"]): Promise<void>;
  updateCurrentPlayer(id: string, player: "A" | "B"): Promise<void>;
  resetGame(id: string): Promise<void>;
}

// ─── D1-backed store ───

function createD1Store(db: D1Database): GameStore {
  // Initialize tables on first use
  let initialized = false;

  async function ensureInit() {
    if (initialized) return;
    await db.exec(
      "CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'waiting', current_player TEXT NOT NULL DEFAULT 'A', created_at TEXT NOT NULL DEFAULT (datetime('now')))",
    );
    await db.exec(
      "CREATE TABLE IF NOT EXISTS turns (id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT NOT NULL REFERENCES games(id), player TEXT NOT NULL, word TEXT NOT NULL, turn_number INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
    );
    initialized = true;
  }

  return {
    async createGame() {
      await ensureInit();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await db
        .prepare(
          "INSERT INTO games (id, status, current_player, created_at) VALUES (?, 'waiting', 'A', ?)",
        )
        .bind(id, now)
        .run();
      return { id, status: "waiting", current_player: "A", created_at: now, turns: [] };
    },

    async getGame(id) {
      await ensureInit();
      const gameRow = await db
        .prepare("SELECT * FROM games WHERE id = ?")
        .bind(id)
        .first<{ id: string; status: string; current_player: string; created_at: string }>();
      if (!gameRow) return null;

      const { results: turnRows } = await db
        .prepare(
          "SELECT * FROM turns WHERE game_id = ? ORDER BY turn_number ASC",
        )
        .bind(id)
        .all<Turn>();

      return {
        id: gameRow.id,
        status: gameRow.status as Game["status"],
        current_player: gameRow.current_player as "A" | "B",
        created_at: gameRow.created_at,
        turns: turnRows ?? [],
      };
    },

    async addTurn(gameId, player, word) {
      await ensureInit();
      const game = await db
        .prepare("SELECT * FROM games WHERE id = ?")
        .bind(gameId)
        .first<{ id: string }>();
      if (!game) return null;

      // Get next turn number
      const count = await db
        .prepare("SELECT COUNT(*) as cnt FROM turns WHERE game_id = ?")
        .bind(gameId)
        .first<{ cnt: number }>();
      const turnNumber = (count?.cnt ?? 0) + 1;

      const now = new Date().toISOString();
      const result = await db
        .prepare(
          "INSERT INTO turns (game_id, player, word, turn_number, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(gameId, player, word, turnNumber, now)
        .run();

      return {
        id: result.meta.last_row_id as number,
        game_id: gameId,
        player,
        word,
        turn_number: turnNumber,
        created_at: now,
      };
    },

    async updateGameStatus(id, status) {
      await db
        .prepare("UPDATE games SET status = ? WHERE id = ?")
        .bind(status, id)
        .run();
    },

    async updateCurrentPlayer(id, player) {
      await db
        .prepare("UPDATE games SET current_player = ? WHERE id = ?")
        .bind(player, id)
        .run();
    },

    async resetGame(id) {
      await db.prepare("DELETE FROM turns WHERE game_id = ?").bind(id).run();
      await db
        .prepare("UPDATE games SET status = 'waiting', current_player = 'A' WHERE id = ?")
        .bind(id)
        .run();
    },
  };
}

// ─── In-memory fallback store ───

function createMemoryStore(): GameStore {
  const games = new Map<string, Game>();
  let turnCounter = 0;

  return {
    async createGame() {
      const id = crypto.randomUUID();
      const game: Game = {
        id,
        status: "waiting",
        current_player: "A",
        created_at: new Date().toISOString(),
        turns: [],
      };
      games.set(id, game);
      return game;
    },

    async getGame(id) {
      return games.get(id) ?? null;
    },

    async addTurn(gameId, player, word) {
      const game = games.get(gameId);
      if (!game) return null;

      turnCounter++;
      const turn: Turn = {
        id: turnCounter,
        game_id: gameId,
        player,
        word,
        turn_number: game.turns.length + 1,
        created_at: new Date().toISOString(),
      };
      game.turns.push(turn);

      // Update game status
      if (game.status === "waiting") {
        game.status = "playing";
      }

      return turn;
    },

    async updateGameStatus(id, status) {
      const game = games.get(id);
      if (game) game.status = status;
    },

    async updateCurrentPlayer(id, player) {
      const game = games.get(id);
      if (game) game.current_player = player;
    },

    async resetGame(id) {
      const game = games.get(id);
      if (game) {
        game.turns = [];
        game.status = "waiting";
        game.current_player = "A";
      }
    },
  };
}

// ─── Factory ───

let _store: GameStore | null = null;

export function getStore(db?: D1Database): GameStore {
  if (_store) return _store;
  _store = db ? createD1Store(db) : createMemoryStore();
  return _store;
}

/** For testing: reset the store singleton */
export function resetStore(): void {
  _store = null;
}
