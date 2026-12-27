import { startOnlineApp } from "./online/app.js";

const lobbyRoot = document.getElementById("lobby")!;
const canvas = document.getElementById("game") as HTMLCanvasElement;
const hud = document.getElementById("hud")!;

void startOnlineApp(lobbyRoot, canvas, hud);