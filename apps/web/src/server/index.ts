import { Hono } from "hono";
import { v4 as uuidv4 } from "./uuid";
import {
  generateWord,
  generateFirstWord,
  initAI,
  AIPlayerConfig,
} from "./ai";
import { validateWord, getNextStartKana, Game, Turn } from "./game";

type Bindings = {
  DB: D1Database;
  AI_TOKEN: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// ─── Initialize AI module (for local dev outside Wrangler) ───
// In Wrangler dev, .dev.vars values are available as env bindings.
// For standalone testing, read from process.env.
if (typeof process !== "undefined" && process.env?.AI_TOKEN) {
  initAI(process.env.AI_TOKEN);
}

// ─── Player configurations ───

const PLAYER_A: AIPlayerConfig = {
  name: "さくら",
  examples: ["ねこ", "こりす", "すいか", "からす"],
};

const PLAYER_B: AIPlayerConfig = {
  name: "たける",
  examples: ["ごりら", "らっぱ", "ぱんだ", "だるま"],
};

// ─── In-memory game store ───

const gameStore = new Map<string, Game>();

// ─── Routes ───

/** Create a new game */
app.post("/api/games", async (c) => {
  const id = uuidv4();
  const game: Game = {
    id,
    status: "waiting",
    current_player: "A",
    created_at: new Date().toISOString(),
    turns: [],
  };
  gameStore.set(id, game);
  return c.json(game, 201);
});

/** Get game state */
app.get("/api/games/:id", (c) => {
  const id = c.req.param("id");
  const game = gameStore.get(id);
  if (!game) return c.json({ error: "Game not found" }, 404);
  return c.json(game);
});

/** Trigger next AI turn */
app.post("/api/games/:id/next", async (c) => {
  const id = c.req.param("id");
  const game = gameStore.get(id);
  if (!game) return c.json({ error: "Game not found" }, 404);

  try {
    let startKana = "";
    const usedWords = game.turns
      .filter((t) => !t.word.includes("無効"))
      .map((t) => t.word);
    const usedSet = new Set(usedWords);

    let word: string;
    let isFirstTurn = false;

    if (game.turns.length === 0) {
      // First turn: generate the first word
      isFirstTurn = true;
      word = await generateFirstWord();
    } else {
      // Subsequent turn: get last kana from previous word
      const lastTurn = game.turns[game.turns.length - 1];
      startKana = getNextStartKana(lastTurn.word);

      if (startKana === "ん" || !startKana) {
        game.status = "finished";
        gameStore.set(id, game);
        return c.json({
          game,
          error:
            "前の単語が「ん」で終わっているため、しりとりを続けられません",
        });
      }

      // Pick the AI player and generate
      const playerConfig =
        game.current_player === "A" ? PLAYER_A : PLAYER_B;
      word = await generateWord(startKana, usedWords, playerConfig);
    }

    // Build the turn record
    const turn: Turn = {
      id: game.turns.length + 1,
      game_id: id,
      player: game.current_player,
      word: word,
      turn_number: game.turns.length + 1,
      created_at: new Date().toISOString(),
    };

    // Validate (skip for first turn since there's no requirement)
    if (!isFirstTurn) {
      const validation = validateWord(word, startKana, usedSet);
      if (!validation.valid) {
        turn.word = `${word} (無効: ${validation.reason})`;
        game.turns.push(turn);
        game.status = "finished";
        gameStore.set(id, game);
        return c.json({ game, error: validation.reason });
      }
    }

    game.turns.push(turn);
    game.current_player = game.current_player === "A" ? "B" : "A";
    game.status = "playing";
    gameStore.set(id, game);

    return c.json({ game, turn });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message }, 500);
  }
});

/** Reset a game */
app.post("/api/games/:id/reset", (c) => {
  const id = c.req.param("id");
  const game = gameStore.get(id);
  if (!game) return c.json({ error: "Game not found" }, 404);

  game.turns = [];
  game.status = "waiting";
  game.current_player = "A";
  gameStore.set(id, game);
  return c.json(game);
});

/** Health check */
app.get("/api/health", (c) => c.json({ status: "ok" }));

export default app;
