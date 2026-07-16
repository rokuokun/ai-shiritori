export interface Turn {
  id: number;
  game_id: string;
  player: "A" | "B";
  word: string;
  turn_number: number;
  created_at: string;
}

export interface Game {
  id: string;
  status: "waiting" | "playing" | "finished";
  current_player: "A" | "B";
  created_at: string;
  turns: Turn[];
}

/** Get the last kana of a word for shiritori continuation.
 *  Handles ー (long vowel), small kana, etc. */
export function getLastKana(word: string): string {
  if (!word) return "";
  const last = word[word.length - 1];

  // ん ending → invalid for shiritori (can't continue)
  if (last === "ん") return "ん";

  // ー (long vowel mark) → use the character before it
  if (last === "ー" && word.length >= 2) {
    return word[word.length - 2];
  }

  return last;
}

/** Check if a word is valid for shiritori:
 *  - Must not end with ん
 *  - Must not be already used
 *  - Must start with the expected kana
 *  - Must contain only Japanese characters (hiragana/katakana) */
export function validateWord(
  word: string,
  expectedStart: string,
  usedWords: Set<string>,
): { valid: boolean; reason?: string } {
  const trimmed = word.trim();

  if (!trimmed) {
    return { valid: false, reason: "空の単語です" };
  }

  // Check if word ends with ん
  if (trimmed[trimmed.length - 1] === "ん") {
    return { valid: false, reason: "「ん」で終わる単語は使えません" };
  }

  // Check if word starts with the expected kana
  if (expectedStart && trimmed[0] !== expectedStart) {
    return {
      valid: false,
      reason: `「${expectedStart}」で始まる単語を入力してください`,
    };
  }

  // Check for duplicates
  if (usedWords.has(trimmed)) {
    return { valid: false, reason: "その単語は既に使われています" };
  }

  // Check for only Japanese characters (hiragana, katakana, ー)
  const japaneseOnly = /^[\u3040-\u309f\u30a0-\u30ff\u30fc]+$/.test(trimmed);
  if (!japaneseOnly) {
    return {
      valid: false,
      reason: "ひらがな・カタカナのみ使用できます",
    };
  }

  return { valid: true };
}

/** Get the starting kana for the next player */
export function getNextStartKana(word: string): string {
  const last = getLastKana(word);
  if (last === "ん") return ""; // game over
  return last;
}
