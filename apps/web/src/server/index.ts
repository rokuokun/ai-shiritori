import { Hono } from "hono";
import { generateWord, generateFirstWord, AIPlayerConfig } from "./ai";
import { validateWord, getNextStartKana, Turn } from "./game";
import { getStore } from "./db";

type Bindings = {
  DB: D1Database;
  AI_TOKEN: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// ─── Player configurations ───

const PLAYER_A: AIPlayerConfig = {
  name: "さくら",
  examples: ["ねこ", "こりす", "すいか", "からす"],
};

const PLAYER_B: AIPlayerConfig = {
  name: "たける",
  examples: ["ごりら", "らっぱ", "ぱんだ", "だるま"],
};

// ─── Routes ───

/** Create a new game */
app.post("/api/games", async (c) => {
  const store = getStore(c.env?.DB);
  const game = await store.createGame();
  return c.json(game, 201);
});

/** Get game state */
app.get("/api/games/:id", async (c) => {
  const id = c.req.param("id");
  const store = getStore(c.env?.DB);
  const game = await store.getGame(id);
  if (!game) return c.json({ error: "Game not found" }, 404);
  return c.json(game);
});

/** Trigger next AI turn */
app.post("/api/games/:id/next", async (c) => {
  const id = c.req.param("id");
  const store = getStore(c.env?.DB);
  const game = await store.getGame(id);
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
      isFirstTurn = true;
      word = await generateFirstWord(c.env.AI_TOKEN);
    } else {
      const lastTurn = game.turns[game.turns.length - 1];
      startKana = getNextStartKana(lastTurn.word);

      if (startKana === "ん" || !startKana) {
        await store.updateGameStatus(id, "finished");
        const updated = await store.getGame(id);
        return c.json({
          game: updated,
          error:
            "前の単語が「ん」で終わっているため、しりとりを続けられません",
        });
      }

      const playerConfig =
        game.current_player === "A" ? PLAYER_A : PLAYER_B;
      word = await generateWord(
        c.env.AI_TOKEN,
        startKana,
        usedWords,
        playerConfig,
      );
    }

    // Validate (skip for first turn)
    if (!isFirstTurn) {
      const validation = validateWord(word, startKana, usedSet);
      if (!validation.valid) {
        // Record invalid turn but don't stop the game
        await store.addTurn(
          id,
          game.current_player,
          `${word} (無効: ${validation.reason})`,
        );
        const nextPlayer = game.current_player === "A" ? "B" : "A";
        await store.updateCurrentPlayer(id, nextPlayer);
        const updated = await store.getGame(id);
        return c.json({ game: updated, warning: validation.reason });
      }
    }

    // Record the valid turn
    const turn = await store.addTurn(id, game.current_player, word);

    // Switch player
    const nextPlayer = game.current_player === "A" ? "B" : "A";
    await store.updateCurrentPlayer(id, nextPlayer);

    // Ensure status is "playing"
    if (game.status === "waiting") {
      await store.updateGameStatus(id, "playing");
    }

    const updated = await store.getGame(id);
    return c.json({ game: updated, turn });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message }, 500);
  }
});

/** Reset a game */
app.post("/api/games/:id/reset", async (c) => {
  const id = c.req.param("id");
  const store = getStore(c.env?.DB);
  const game = await store.getGame(id);
  if (!game) return c.json({ error: "Game not found" }, 404);

  await store.resetGame(id);
  const updated = await store.getGame(id);
  return c.json(updated);
});

/** Health check */
app.get("/api/health", (c) => c.json({ status: "ok" }));

export default app;
