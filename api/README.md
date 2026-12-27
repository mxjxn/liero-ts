# Vercel serverless WebSocket

This PR does **not** ship a production-ready Vercel Function for the lobby. Room state and the 70 Hz tick loop require a **long-lived Node process** (`packages/server`).

For Vercel today, deploy only the static client (`packages/client/dist`). Point the client at a WebSocket URL on a long-lived Node host running `npm run start -w @liero/server`, or use same-origin `/api/ws` with a Vite dev proxy locally.

See [docs/DEPLOY.md](../docs/DEPLOY.md) for limits if you experiment with Vercel WebSocket upgrades on your plan.