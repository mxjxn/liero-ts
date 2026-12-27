import { Input } from "@liero/sim";

const keys = new Map<string, number>();

let listening = false;

export function ensureKeyboardListeners(): void {
  if (listening) return;
  listening = true;
  window.addEventListener("keydown", (e) => {
    keys.set(e.code, 1);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => keys.set(e.code, 0));
}

export function p1Input(): number {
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

export function p2Input(): number {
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

export function onlineInput(): number {
  return p1Input();
}