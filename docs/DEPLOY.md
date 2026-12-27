# Hosting online multiplayer

## What you run locally (recommended for playtests)

Two processes:

```bash
npm install
npm run build   # first time / after sim changes
npm run dev:lobby   # WebSocket lobby on ws://127.0.0.1:8787
npm run dev         # Vite client on http://localhost:5173 (proxies /api/ws → lobby)
```

Open **two browser windows** to `http://localhost:5173`, create a room in one, join with the code in the other, pick weapons, ready, start.

Local sandbox (no network): `http://localhost:5173/sandbox.html`

## Static client on Vercel

The Vite build (`packages/client/dist`) is a static site. Point a Vercel project at this repo with:

- **Build command:** `npm run build`
- **Output directory:** `packages/client/dist`

`vercel.json` in the repo root sets the same defaults.

## WebSocket lobby on Vercel (limits)

`api/ws.ts` attaches a WebSocket server to the Node HTTP server used by Vercel Functions (when upgrade is supported on your plan/runtime).

**These limits matter for a full Vercel-only deploy:**

| Limit | Effect |
|-------|--------|
| **In-memory room state** | Rooms live in one function instance. Players hitting different instances cannot see the same room. There is no shared Redis/KV in this pass. |
| **Function / connection duration** | Hobby (~300s) and Pro (higher) caps end the WebSocket. Long matches or idle lobbies are cut off. |
| **Server tick loop** | The lobby advances simulation ticks on a `setInterval` in that instance. When the connection or instance dies, the match stops. |
| **No horizontal scale** | Creating rooms “works” on paper, but production traffic often spreads across instances → flaky join by code. |

**Practical guidance**

- **Demo / same-day link:** Deploy static client to Vercel; run `npm run start -w @liero/server` on a long-lived Node host and build the client with `VITE_WS_URL=wss://your-lobby.example/ws` (or `ws://…` for local ngrok).
- **Vercel-only:** Viable only for a **single short match** on **one warm instance** if WebSocket upgrade and duration limits on your plan allow it. Do not rely on it for persistent lobbies.

## Security

- Guest names only; no auth.
- Do not commit secrets or edit `.env` files in the repo.

## Tests

```bash
npm test
```

Covers simulation determinism, disconnect elimination, loadout validation, and basic lobby start/tick flow.