import { startSandbox } from "./sandbox.js";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const hud = document.getElementById("hud")!;
startSandbox(canvas, hud);