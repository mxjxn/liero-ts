import { TICK_RATE, createMatch, tick, type GameState } from "@liero/sim";
import { createRenderer } from "./render.js";
import { ensureKeyboardListeners, p1Input, p2Input } from "./input-local.js";

export function startSandbox(canvas: HTMLCanvasElement, hud: HTMLElement): void {
  ensureKeyboardListeners();
  const { frame } = createRenderer(canvas);

  const state: GameState = createMatch({
    seed: 12345,
    players: [
      { slot: 0, team: 0, color: 0xe74c3c },
      { slot: 1, team: 1, color: 0x3498db },
    ],
  });

  let accum = 0;
  let last = performance.now();
  let lastEvents = 0;

  function loop(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accum += dt;
    const step = 1 / TICK_RATE;
    let ticks = 0;
    while (accum >= step && ticks < 5) {
      const inputs = new Uint8Array([p1Input(), p2Input()]);
      lastEvents = tick(state, inputs).events.length;
      accum -= step;
      ticks++;
    }

    frame(state);

    const w0 = state.worms[0]!;
    const w1 = state.worms[1]!;
    hud.innerHTML = [
      "<strong>Local sandbox</strong> — P1: WASD aim/move, F fire, Q change, E/Space jump · P2: arrows + shifts",
      `tick ${state.tick} · P1 HP ${w0.health} lives ${w0.lives} · P2 HP ${w1.health} lives ${w1.lives} · events ${lastEvents}`,
      '<a href="/">← Online lobby</a>',
    ].join("<br/>");

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}