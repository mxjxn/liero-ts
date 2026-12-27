# Liero TS

Web-first Liero / LieroX-style real-time worms game. This repository starts with a **deterministic simulation core** and a **local browser preview** — no lobby, login, or networking yet.

## Structure

| Package | Role |
|---------|------|
| `@liero/sim` | 70 Hz fixed-tick simulation (DOM-free, rollback-ready snapshots) |
| `@liero/client` | Vite + Canvas 2D local sandbox (1–2 players on keyboard) |

## Requirements

- Node.js 20+

## Run locally

```bash
npm install
npm run test
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

### Controls

**Player 1:** WASD (move / aim), F fire, Q change weapon, E or Space jump. Hold Q and press jump to throw ninja rope; while Q is held, W pulls rope in and S lets it out.

**Player 2:** Arrow keys, Right Shift fire, Left Shift change, Enter jump.

## Build

```bash
npm run build
```

## Simulation contract (for future rollback)

- **Tick rate:** 70 Hz
- **Math:** 16.16 fixed point, 128-entry cos/sin table, MT19937 RNG
- **Input:** one byte per player per tick (7 bits_used)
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
- Input bit layout and processing order inspired by `ProcessFrame`

**Approximate or simplified**

- **Weapons:** five starter weapons (Gauss, Chaingun, Bazooka, Grenade, Dirtball) — not full 40-weapon TC
- **Hit detection:** worm AABB vs full sprite bitmask
- **Map:** procedural dirt caves, not Liero random level generator
- **Objects:** reduced pool sizes; no blood/gibs/bonuses/CTF/tag modes yet
- **Teams:** slots carry `team`; no team damage rules yet
- **Mods:** `WeaponDef` table is internal; no TC loader

## License

Game code in this repo is new. OpenLiero (BSD-2-Clause) was used as a behavioral reference only; no assets from original Liero are included.