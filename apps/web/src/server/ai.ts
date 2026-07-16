const API_BASE =
  "https://gateway.ai.cloudflare.com/v1/1329af2ae6bed23f31346a1baabf7cbe/yaken-ai/custom-spark-cccd/v1";
const MODEL = "nvidia/Qwen3.6-35B-A3B-NVFP4";

export interface AIPlayerConfig {
  name: string;
  examples: string[];
}

const PLAYER_A: AIPlayerConfig = {
  name: "さくら",
  examples: ["ねこ", "こりす", "すいか", "からす"],
};

const PLAYER_B: AIPlayerConfig = {
  name: "たける",
  examples: ["ごりら", "らっぱ", "ぱんだ", "だるま"],
};

/** Extract a clean hiragana/katakana word from model output. */
function extractWord(completionText: string, startKana: string): string {
  const text = completionText.split(/[→\n]/)[0] ?? "";
  const cleaned = text.replace(/[\s　、。・「」『』]+/g, "").trim();

  const match = cleaned.match(/[\u3040-\u309f\u30a0-\u30ff\u30fc]+/);
  const raw = match ? match[0] : cleaned;
  if (!raw) return "";

  if (raw.startsWith(startKana)) return raw;
  return startKana + raw;
}

/** Build a shiritori chain prompt */
function buildPrompt(
  startKana: string,
  usedWords: string[],
  playerConfig: AIPlayerConfig,
): string {
  const exampleChain = playerConfig.examples.join("→") + "→";
  const recentWords = usedWords.slice(-5);
  const gameChain = recentWords.length > 0 ? recentWords.join("→") + "→" : "";
  return `${exampleChain}\n${gameChain}${startKana}→`;
}

/** Build a prompt for the very first word */
function buildFirstPrompt(): string {
  return "しりとり:\nりんご→ごりら→らっぱ→ぱんだ→だるま→まくら→らくだ→";
}

/** Call the AI via completions endpoint */
async function complete(
  token: string,
  prompt: string,
  maxTokens = 5,
  temperature = 0.8,
): Promise<string> {
  const response = await fetch(`${API_BASE}/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: MODEL,
      prompt,
      max_tokens: maxTokens,
      temperature,
      stop: ["→", "\n", "。", "<"],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`AI API error: ${response.status} ${text}`);
  }

  const data = (await response.json()) as {
    choices: { text: string }[];
  };

  return data.choices?.[0]?.text ?? "";
}

/** Generate a shiritori word continuing from startKana */
export async function generateWord(
  token: string,
  startKana: string,
  usedWords: string[],
  playerConfig: AIPlayerConfig = PLAYER_A,
  maxRetries = 5,
): Promise<string> {
  const prompt = buildPrompt(startKana, usedWords, playerConfig);

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const raw = await complete(token, prompt, 6, 0.8 + attempt * 0.1);
    const word = extractWord(raw, startKana);
    if (word && word.length >= 2) return word;
  }

  // Last attempt with higher temperature
  const raw = await complete(token, prompt, 8, 1.0);
  return extractWord(raw, startKana);
}

/** Generate the very first word */
export async function generateFirstWord(token: string): Promise<string> {
  const prompt = buildFirstPrompt();
  const raw = await complete(token, prompt, 5, 1.0);
  const text = raw.split(/[→\n]/)[0] ?? "";
  const cleaned = text.replace(/[\s　、。・「」『』]+/g, "").trim();
  const match = cleaned.match(/[\u3040-\u309f\u30a0-\u30ff\u30fc]+/);
  return match ? match[0] : cleaned;
}
