import { describe, it, expect } from "vitest";
import app from "./index";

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
