import { useState, useEffect, useRef, useCallback } from "react";

interface Turn {
  id: number;
  game_id: string;
  player: "A" | "B";
  word: string;
  turn_number: number;
  created_at: string;
}

interface Game {
  id: string;
  status: "waiting" | "playing" | "finished";
  current_player: "A" | "B";
  created_at: string;
  turns: Turn[];
}

const PLAYER_A = { name: "さくら", emoji: "🌸", color: "#e91e63" };
const PLAYER_B = { name: "たける", emoji: "🌊", color: "#2196f3" };

function getPlayerInfo(player: "A" | "B") {
  return player === "A" ? PLAYER_A : PLAYER_B;
}

/** Response from POST /api/games/:id/next */
interface NextTurnResponse {
  game: Game;
  turn?: Turn;
  warning?: string;
  error?: string;
}

/** Response from POST /api/games/:id/reset */
interface ResetGameResponse {
  game: Game;
}

export default function App() {
  const [game, setGame] = useState<Game | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnsEndRef = useRef<HTMLDivElement>(null);
  const autoPlayRef = useRef(autoPlay);
  autoPlayRef.current = autoPlay;

  const scrollToBottom = () => {
    turnsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [game?.turns]);

  const createGame = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/games", { method: "POST" });
      if (!res.ok) throw new Error("Failed to create game");
      const data: Game = await res.json();
      setGame(data);
      setAutoPlay(true); // Start auto-play immediately
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const triggerNextTurn = useCallback(async (gameId: string) => {
    try {
      const res = await fetch(`/api/games/${gameId}/next`, {
        method: "POST",
      });
      const data: NextTurnResponse = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to get next turn");
      }

      setGame(data.game);

      // Show non-fatal warnings
      if (data.warning) {
        setError(`⚠️ ${data.warning}`);
        // Clear warning after a few seconds
        setTimeout(() => setError(null), 3000);
      }

      if (data.game.status === "finished") {
        setAutoPlay(false);
      }

      return data.game.status;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setAutoPlay(false);
      return "error";
    }
  }, []);

  // Auto-play loop
  useEffect(() => {
    if (!autoPlay || !game) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const playTurn = async () => {
      if (cancelled || !autoPlayRef.current) return;

      const status = await triggerNextTurn(game.id);

      if (!cancelled && autoPlayRef.current && status === "playing") {
        // Small delay between turns for readability
        timeoutId = setTimeout(playTurn, 1500);
      }
    };

    // Small initial delay
    timeoutId = setTimeout(playTurn, 500);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [autoPlay, game?.id, triggerNextTurn]);

  const resetGame = async () => {
    if (!game) return;
    setError(null);
    try {
      const res = await fetch(`/api/games/${game.id}/reset`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to reset game");
      const data: Game = await res.json();
      setGame(data);
      setAutoPlay(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const isInvalid = (word: string) => word.includes("無効");

  return (
    <div className="app">
      <header className="header">
        <h1>
          <span className="title-icon">🔄</span>
          AI しりとり
        </h1>
        <p className="subtitle">AI 同士が無限にしりとりをする様子を眺めよう</p>
      </header>

      <div className="controls">
        {!game ? (
          <button
            className="btn btn-start"
            onClick={createGame}
            disabled={loading}
          >
            {loading ? "準備中..." : "🎮 ゲームを開始"}
          </button>
        ) : (
          <>
            <button
              className={`btn ${autoPlay ? "btn-pause" : "btn-play"}`}
              onClick={() => setAutoPlay(!autoPlay)}
              disabled={game.status === "finished"}
            >
              {autoPlay
                ? "⏸️ 一時停止"
                : game.status === "finished"
                  ? "🏁 終了"
                  : "▶️ 再開"}
            </button>
            <button
              className="btn btn-next"
              onClick={() => triggerNextTurn(game.id)}
              disabled={autoPlay || game.status === "finished"}
            >
              ⏭️ 次の一手
            </button>
            <button className="btn btn-reset" onClick={resetGame}>
              🔄 リセット
            </button>
          </>
        )}
      </div>

      {error && <div className="error">⚠️ {error}</div>}

      {game && (
        <div className="game-info">
          <span className="status-badge" data-status={game.status}>
            {game.status === "waiting"
              ? "待機中"
              : game.status === "playing"
                ? "プレイ中"
                : "終了"}
          </span>
          <span className="current-player">
            次の手番:{" "}
            {game.status === "finished" ? (
              "—"
            ) : (
              <span
                style={{ color: getPlayerInfo(game.current_player).color }}
              >
                {getPlayerInfo(game.current_player).emoji}{" "}
                {getPlayerInfo(game.current_player).name}
              </span>
            )}
          </span>
          <span className="turn-count">{game.turns.length} ターン</span>
        </div>
      )}

      <div className="turns-container">
        {game?.turns.length === 0 && game.status === "waiting" && (
          <div className="empty-state">
            <p>まもなく開始します...</p>
          </div>
        )}

        {game?.turns.map((turn) => {
          const player = getPlayerInfo(turn.player);
          const invalid = isInvalid(turn.word);
          return (
            <div
              key={turn.id}
              className={`turn-row ${turn.player === "A" ? "left" : "right"}`}
            >
              <div
                className={`turn-bubble ${invalid ? "invalid" : ""}`}
                style={{ borderColor: player.color }}
              >
                <div className="turn-player">
                  <span>{player.emoji}</span>
                  <span style={{ color: player.color }}>{player.name}</span>
                </div>
                <div className={`turn-word ${invalid ? "invalid-word" : ""}`}>
                  {turn.word}
                </div>
                <div className="turn-number">#{turn.turn_number}</div>
              </div>
            </div>
          );
        })}
        <div ref={turnsEndRef} />
      </div>

      {game && (
        <div className="word-list">
          <h3>📝 使用済み単語一覧</h3>
          <div className="word-chips">
            {game.turns
              .filter((t) => !isInvalid(t.word))
              .map((t, i) => (
                <span
                  key={i}
                  className="word-chip"
                  style={{
                    backgroundColor:
                      t.player === "A"
                        ? PLAYER_A.color + "20"
                        : PLAYER_B.color + "20",
                    color: t.player === "A" ? PLAYER_A.color : PLAYER_B.color,
                  }}
                >
                  {t.word}
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
