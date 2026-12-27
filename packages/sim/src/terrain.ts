import { MAP_HEIGHT, MAP_WIDTH } from "./constants.js";
import { isBackground, matFlags, MatFlag } from "./material.js";

export class Terrain {
  readonly width = MAP_WIDTH;
  readonly height = MAP_HEIGHT;
  readonly cells: Uint8Array;
  dirtyList: number[] = [];

  constructor(cells?: Uint8Array) {
    this.cells =
      cells ?? new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
  }

  index(x: number, y: number): number {
    return y * MAP_WIDTH + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;
  }

  get(x: number, y: number): number {
    if (!this.inBounds(x, y)) return 0;
    return this.cells[this.index(x, y)];
  }

  setPixel(x: number, y: number, material: number): void {
    if (!this.inBounds(x, y)) return;
    const i = this.index(x, y);
    if (this.cells[i] === material) return;
    this.cells[i] = material;
    this.dirtyList.push(i);
  }

  mat(x: number, y: number): number {
    return matFlags(this.get(x, y));
  }

  isBg(x: number, y: number): boolean {
    return isBackground(this.get(x, y));
  }

  dirtRock(x: number, y: number): boolean {
    const f = this.mat(x, y);
    return (f & (MatFlag.Dirt | MatFlag.Dirt2 | MatFlag.Rock)) !== 0;
  }

  cloneCells(): Uint8Array {
    return new Uint8Array(this.cells);
  }

  copyFrom(other: Uint8Array): void {
    this.cells.set(other);
  }
}