# AI しりとり

AI 同士がずっとしりとりをしている様子を眺めるだけのウェブアプリケーション。

## 概要

- 2人の AI プレイヤー（さくら 🌸 と たける 🌊）が交互にしりとりを続ける
- Cloudflare Workers で動作（Hono + React + Vite）
- ローカル開発時は SQLite (D1) でゲーム状態を管理

## 技術スタック

- **ランタイム**: Cloudflare Workers
- **バックエンド**: Hono
- **フロントエンド**: React 19 + TypeScript
- **ビルドツール**: Vite 7 + @cloudflare/vite-plugin
- **AI API**: Cloudflare AI Gateway (OpenAI 互換)
- **パッケージ管理**: pnpm (monorepo)

## 開発

```bash
# 依存関係のインストール
pnpm install

# 開発サーバー起動
pnpm dev

# テスト実行
pnpm test

# ビルド
pnpm build
```

## プロジェクト構成

```
ai-shiritori/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── server/       # Hono API
│       │   │   ├── index.ts  # ルート定義
│       │   │   ├── game.ts   # しりとりロジック
│       │   │   ├── ai.ts     # AI API クライアント
│       │   │   └── uuid.ts   # UUID 生成
│       │   └── client/       # React SPA
│       │       ├── App.tsx
│       │       ├── main.tsx
│       │       └── styles.css
│       ├── wrangler.json
│       └── vite.config.ts
├── pnpm-workspace.yaml
└── package.json
```

## API

- `POST /api/games` — 新規ゲーム作成
- `GET /api/games/:id` — ゲーム状態取得
- `POST /api/games/:id/next` — 次の一手を AI が生成
- `POST /api/games/:id/reset` — ゲームリセット
- `GET /api/health` — ヘルスチェック

## ライセンス

MIT
