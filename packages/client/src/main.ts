import {
  TICK_RATE,
  createMatch,
  tick,
  Input,
  ftoi,
  MAP_WIDTH,
  MAP_HEIGHT,
  type GameState,
  type SimEvent,
} from "@liero/sim";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const hud = document.getElementById("hud")!;
const ctx = canvas.getContext("2d")!;
const scale = 2;
canvas.width = MAP_WIDTH * scale;
canvas.height = MAP_HEIGHT * scale;

const terrainBuf = ctx.createImageData(MAP_WIDTH, MAP_HEIGHT);
const terrainPx = terrainBuf.data;

const state: GameState = createMatch({
  seed: 12345,
  players: [
    { slot: 0, team: 0, color: 0xe74c3c },
    { slot: 1, team: 1, color: 0x3498db },
  ],
});

const keys = new Map<string, number>();
window.addEventListener("keydown", (e) => {
  keys.set(e.code, 1);
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => keys.set(e.code, 0));

function p1Input(): number {
  let b = 0;
  if (keys.get("KeyW")) b |= 1 << Input.Up;
  if (keys.get("KeyS")) b |= 1 << Input.Down;
  if (keys.get("KeyA")) b |= 1 << Input.Left;
  if (keys.get("KeyD")) b |= 1 << Input.Right;
  if (keys.get("KeyF")) b |= 1 << Input.Fire;
  if (keys.get("KeyQ")) b |= 1 << Input.Change;
  if (keys.get("KeyE") || keys.get("Space")) b |= 1 << Input.Jump;
  return b & 0x7f;
}

function p2Input(): number {
  let b = 0;
  if (keys.get("ArrowUp")) b |= 1 << Input.Up;
  if (keys.get("ArrowDown")) b |= 1 << Input.Down;
  if (keys.get("ArrowLeft")) b |= 1 << Input.Left;
  if (keys.get("ArrowRight")) b |= 1 << Input.Right;
  if (keys.get("ShiftRight")) b |= 1 << Input.Fire;
  if (keys.get("ShiftLeft")) b |= 1 << Input.Change;
  if (keys.get("Enter")) b |= 1 << Input.Jump;
  return b & 0x7f;
}

function materialColor(index: number): number {
  if (index === 9) return 0x1a2433;
  if (index === 4) return 0x666670;
  if (index === 1) return 0x9a6b3a;
  return 0x333333;
}

function drawTerrain(): void {
  const cells = state.terrain.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = materialColor(cells[i]);
    const o = i * 4;
    terrainPx[o] = (c >> 16) & 255;
    terrainPx[o + 1] = (c >> 8) & 255;
    terrainPx[o + 2] = c & 255;
    terrainPx[o + 3] = 255;
  }
  ctx.imageSmoothingEnabled = false;
  const off = document.createElement("canvas");
  off.width = MAP_WIDTH;
  off.height = MAP_HEIGHT;
  off.getContext("2d")!.putImageData(terrainBuf, 0, 0);
  ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
}

function drawWorms(): void {
  for (const w of state.worms) {
    if (!w.visible) continue;
    const x = ftoi(w.pos.x) * scale;
    const y = ftoi(w.pos.y) * scale;
    ctx.fillStyle = `#${w.color.toString(16).padStart(6, "0")}`;
    ctx.fillRect(x - 6, y - 8, 12 * scale / 2, 16 * scale / 2);

    const ang = ftoi(w.aimingAngle) & 127;
    const len = 14;
    const dx = ((Math.cos((ang / 128) * Math.PI * 2) * len * scale) / 2) | 0;
    const dy = ((Math.sin((ang / 128) * Math.PI * 2) * len * scale) / 2) | 0;
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();

    if (w.ninjarope.out) {
      ctx.strokeStyle = "#8bc34a";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ftoi(w.ninjarope.pos.x) * scale, ftoi(w.ninjarope.pos.y) * scale);
      ctx.stroke();
    }
  }
}

function drawProjectiles(): void {
  ctx.fillStyle = "#ffeb3b";
  for (const o of state.wobjects) {
    if (!o.active) continue;
    ctx.fillRect(ftoi(o.pos.x) * scale - 2, ftoi(o.pos.y) * scale - 2, 4, 4);
  }
  ctx.fillStyle = "rgba(255,100,50,0.5)";
  for (const s of state.sobjects) {
    if (!s.active) continue;
    ctx.beginPath();
    ctx.arc((s.x + 8) * scale, (s.y + 8) * scale, 12 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

let accum = 0;
let last = performance.now();
let lastEvents: SimEvent[] = [];

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  accum += dt;
  const step = 1 / TICK_RATE;
  let ticks = 0;
  while (accum >= step && ticks < 5) {
    const inputs = new Uint8Array([p1Input(), p2Input()]);
    lastEvents = tick(state, inputs).events;
    accum -= step;
    ticks++;
  }

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawTerrain();
  drawProjectiles();
  drawWorms();

  const w0 = state.worms[0];
  const w1 = state.worms[1];
  hud.textContent = [
    "P1: WASD move/aim, F fire, Q change weapon, E/Space jump (hold Q + jump = rope, Q + W/S = rope length)",
    "P2: arrows, RShift fire, LShift change, Enter jump",
    `tick ${state.tick} | P1 HP ${w0.health} lives ${w0.lives} | P2 HP ${w1.health} lives ${w1.lives} | events ${lastEvents.length}`,
  ].join(" · ");

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);