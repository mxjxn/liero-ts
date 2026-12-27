# Liero TS

Web-first Liero / LieroX-style real-time worms game: **deterministic simulation**, **local keyboard sandbox**, and a **thin online lobby** (guest names, weapon pick, WebSocket input relay).

## Structure

| Package | Role |
|---------|------|
| `@liero/sim` | 70 Hz fixed-tick simulation (DOM-free, rollback-ready snapshots) |
| `@liero/protocol` | Lobby/match JSON messages and shared constants |
| `@liero/lobby` | In-memory room registry, match tick relay |
| `@liero/server` | Local WebSocket dev server (`ws://localhost:8787`) |
| `@liero/client` | Vite + Canvas 2D client (online lobby + local sandbox) |

## Requirements

- Node.js 20+

## Run locally

```bash
npm install
npm run test
npm run dev:lobby   # terminal 1 — lobby WebSocket
npm run dev         # terminal 2 — http://localhost:5173
```

**Online:** open two browsers, create/join a room, pick 5 weapons, ready, start.

**Local sandbox (offline):** `http://localhost:5173/sandbox.html` — same 2-player keyboard demo as before.

Hosting notes: [docs/DEPLOY.md](docs/DEPLOY.md).

### Controls

**Player 1:** WASD (move / aim), F fire, Q change weapon, E or Space jump. Hold Q and press jump to throw ninja rope; while Q is held, W pulls rope in and S lets it out.

**Player 2:** Arrow keys, Right Shift fire, Left Shift change, Enter jump.

## Build

```bash
npm run build
```

## Import OpenLiero TC data

Weapon stats, dirt textures, worm hit masks, and sprites are generated from an [OpenLiero](https://github.com/openliero/openliero) checkout (BSD-2-Clause):

```bash
git clone --depth 1 https://github.com/openliero/openliero.git /tmp/openliero
npm run import-data -- /tmp/openliero
```

Default path if omitted is `/tmp/openliero`.

## Simulation contract (for future rollback)

- **Tick rate:** 70 Hz
- **Math:** 16.16 fixed point, 128-entry cos/sin table, MT19937 RNG
- **Input:** one byte per player per tick (7 bits used)
- **Map:** 504×350 material index grid
- **Snapshots:** `saveSnapshot` / `loadSnapshot` on full state
- **Checksum:** `computeChecksum` after each tick
- **Disconnect (stub):** 10 s countdown at 70 Hz; worm frozen but hittable until eliminated

## Fidelity vs OpenLiero (honest status)

**Close or ported from OpenLiero sources**

- Physics constants from `data/TC/openliero/tc.cfg`
- Worm collision (reaction points), gravity, friction, bounce thresholds
- Aim acceleration / friction and facing flip
- Ninja rope throw, attach, force model (`ninjarope.cpp`)
- **40 weapons** and **special-object explosions** from imported TC `.cfg` + `large.tga`
- **Random level generator** (`Level::GenerateRandom` / dirt pattern / shadows)
- **Worm hit tests** via palette sprite bitmasks (`large.tga` frames 80–100)
- Dirt destruction/placement via `drawDirtEffect` and stone blits

**Approximate or not yet ported**

- Splinter/chains, object trails, shells, blood/gibs/nobjects, bonuses
- Full `WObject::Process` edge cases (some shot types may differ slightly)
- Laser weapons processed in a simplified multi-step loop
- Teams: slots carry `team`; no team damage rules yet
- Audio, menus, CTF/tag modes, mod hot-loading

## License

Game code in this repo is new. OpenLiero (BSD-2-Clause) is used as a behavioral reference and as the source for generated numeric/gameplay data in `packages/sim/src/data/generated.ts`; no binary assets are shipped in the repo beyond that generated TypeScript. Original Liero assets remain under their own licenses.