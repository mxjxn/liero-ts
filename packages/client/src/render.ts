import { ftoi, MAP_HEIGHT, MAP_WIDTH, type GameState } from "@liero/sim";

export function createRenderer(canvas: HTMLCanvasElement, scale = 2) {
  canvas.width = MAP_WIDTH * scale;
  canvas.height = MAP_HEIGHT * scale;
  const ctx = canvas.getContext("2d")!;
  const terrainBuf = ctx.createImageData(MAP_WIDTH, MAP_HEIGHT);
  const terrainPx = terrainBuf.data;
  const off = document.createElement("canvas");
  off.width = MAP_WIDTH;
  off.height = MAP_HEIGHT;
  const offCtx = off.getContext("2d")!;

  function materialColor(index: number): number {
    if (index === 9) return 0x1a2433;
    if (index === 4) return 0x666670;
    if (index === 1) return 0x9a6b3a;
    return 0x333333;
  }

  function drawTerrain(state: GameState): void {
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
    offCtx.putImageData(terrainBuf, 0, 0);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }

  function drawWorms(state: GameState): void {
    for (const w of state.worms) {
      if (!w.visible) continue;
      const x = ftoi(w.pos.x) * scale;
      const y = ftoi(w.pos.y) * scale;
      ctx.fillStyle = `#${w.color.toString(16).padStart(6, "0")}`;
      ctx.fillRect(x - 6, y - 8, (12 * scale) / 2, (16 * scale) / 2);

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

  function drawProjectiles(state: GameState): void {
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

  function frame(state: GameState): void {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawTerrain(state);
    drawProjectiles(state);
    drawWorms(state);
  }

  return { frame, canvas };
}