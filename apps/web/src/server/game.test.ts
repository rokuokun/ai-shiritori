import { describe, it, expect } from "vitest";
import { getLastKana, validateWord, getNextStartKana } from "./game";

describe("getLastKana", () => {
  it("returns last kana for normal word", () => {
    expect(getLastKana("りんご")).toBe("ご");
  });

  it("returns ん for word ending in ん", () => {
    expect(getLastKana("りんごん")).toBe("ん");
  });

  it("skips ー and returns previous kana", () => {
    expect(getLastKana("カー")).toBe("カ");
  });

  it("handles word ending with ー as only char", () => {
    // Edge case: just ー, returns ー
    expect(getLastKana("ー")).toBe("ー");
  });
});

describe("validateWord", () => {
  const usedWords = new Set(["りんご", "みかん"]);

  it("accepts valid word", () => {
    const result = validateWord("ごりら", "ご", usedWords);
    expect(result.valid).toBe(true);
  });

  it("rejects word ending in ん", () => {
    const result = validateWord("みかん", "み", usedWords);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("ん");
  });

  it("rejects duplicate word", () => {
    const result = validateWord("りんご", "り", usedWords);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("既に使われています");
  });

  it("rejects word with wrong starting kana", () => {
    const result = validateWord("ばなな", "ご", usedWords);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("ご");
  });

  it("rejects empty word", () => {
    const result = validateWord("", "ご", usedWords);
    expect(result.valid).toBe(false);
  });
});

describe("getNextStartKana", () => {
  it("returns last kana for normal word", () => {
    expect(getNextStartKana("りんご")).toBe("ご");
  });

  it("returns empty for word ending in ん", () => {
    expect(getNextStartKana("みかん")).toBe("");
  });
});
