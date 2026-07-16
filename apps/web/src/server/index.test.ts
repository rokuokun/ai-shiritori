import { describe, it, expect, beforeAll } from "vitest";
import { initAI } from "./ai";
import app from "./index";

// Set AI token for tests (reads from .dev.vars or env)
beforeAll(() => {
  if (typeof process !== "undefined" && process.env?.AI_TOKEN) {
    initAI(process.env.AI_TOKEN);
  }
});

describe("Health check", () => {
  it("returns ok", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

describe("Game API", () => {
  it("creates a new game", async () => {
    const res = await app.request("/api/games", { method: "POST" });
    expect(res.status).toBe(201);
    const game = await res.json();
    expect(game.id).toBeDefined();
    expect(game.status).toBe("waiting");
    expect(game.turns).toEqual([]);
  });

  it("returns 404 for unknown game", async () => {
    const res = await app.request("/api/games/nonexistent");
    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error).toBe("Game not found");
  });
});
