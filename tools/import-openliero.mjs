/**
 * Imports OpenLiero TC data (BSD-2-Clause) into TypeScript modules.
 * Run: node tools/import-openliero.mjs /path/to/openliero
 */
import fs from "node:fs";
import path from "node:path";

const openlieroRoot = process.argv[2] ?? "/tmp/openliero";
const tcRoot = path.join(openlieroRoot, "data/TC/openliero");
const outDir = path.join(process.cwd(), "packages/sim/src/data");

function parseCfg(text) {
  const obj = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || t.startsWith("[")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      obj[key] = val.slice(1, -1);
    } else if (val === "true") obj[key] = true;
    else if (val === "false") obj[key] = false;
    else if (/^-?\d+$/.test(val)) obj[key] = Number(val);
    else obj[key] = val;
  }
  return obj;
}

function parseTcCfg(text) {
  const types = {};
  const constants = {};
  const textures = [];
  let section = "";
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (t.startsWith("[")) {
      section = t;
      if (t === "[[constants.textures]]") {
        textures.push({ mframe: 0, rframe: 0, sframe: 0, ndrawback: false });
      }
      continue;
    }
    if (section === "[types]") {
      const m = t.match(/^(\w+)\s*=\s*\[(.*)\]/);
      if (m) {
        types[m[1]] = m[2].split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
      }
    } else if (section === "[constants]" && t.startsWith("materials")) {
      const m = t.match(/=\s*\[(.*)\]/);
      if (m) constants.materials = JSON.parse("[" + m[1] + "]");
    } else if (section === "[[constants.textures]]" && t.includes("=")) {
      const eq = t.indexOf("=");
      const k = t.slice(0, eq).trim();
      let v = t.slice(eq + 1).trim();
      if (v === "true") v = true;
      else if (v === "false") v = false;
      else if (/^\d+$/.test(v)) v = Number(v);
      const last = textures[textures.length - 1];
      if (k === "mframe") last.mframe = v;
      if (k === "rframe") last.rframe = v;
      if (k === "sframe") last.sframe = v;
      if (k === "ndrawback") last.ndrawback = v;
    } else if (section === "[constants]" && t.includes("=") && !t.startsWith("materials")) {
      const eq = t.indexOf("=");
      constants[t.slice(0, eq).trim()] = Number(t.slice(eq + 1).trim());
    }
  }
  return { types, constants, textures };
}

function readLargeSpritesTga(filePath) {
  const buf = fs.readFileSync(filePath);
  const idLen = buf[0];
  const imageType = buf[2];
  if (imageType !== 1) throw new Error("Expected palette TGA");
  const w = buf.readUInt16LE(12);
  const h = buf.readUInt16LE(14);
  if (w !== 16) throw new Error(`Expected width 16, got ${w}`);
  const count = h / 16;
  let off = 18 + idLen + 256 * 3;
  const sprites = new Uint8Array(count * 256);
  for (let s = 0; s < count; s++) {
    for (let row = 15; row >= 0; row--) {
      const destRow = s * 256 + row * 16;
      buf.copy(sprites, destRow, off, off + 16);
      off += 16;
    }
  }
  return { sprites, count };
}

function buildWormMasks(sprites, materials) {
  const masks = [];
  const isWormPix = (pal) => (materials[pal] & 32) !== 0;
  for (let frame = 0; frame < 21; frame++) {
    const base = sprites.subarray((16 + frame) * 256, (17 + frame) * 256);
    for (let dir = 0; dir < 2; dir++) {
      const mask = new Uint8Array(256);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          let pix = base[y * 16 + x];
          if (dir === 0) {
            const mx = x === 15 ? 0 : base[y * 16 + (14 - x)];
            pix = mx;
          }
          mask[y * 16 + x] = isWormPix(pix) ? 1 : 0;
        }
      }
      masks.push(Array.from(mask));
    }
  }
  return masks;
}

function loadWeapons(types, tcRoot) {
  const names = types.weapons;
  const weapons = [];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const cfgPath = path.join(tcRoot, "weapons", `${name}.cfg`);
  const raw = parseCfg(fs.readFileSync(cfgPath, "utf8"));
    weapons.push({ id: i, idStr: name, ...raw });
  }
  return weapons;
}

function loadSObjects(types, tcRoot) {
  const names = types.sobjects;
  return names.map((name, id) => {
    const cfgPath = path.join(tcRoot, "sobjects", `${name}.cfg`);
    if (!fs.existsSync(cfgPath)) return { id, idStr: name, detectRange: 0, damage: 0, dirtEffect: -1 };
    return { id, idStr: name, ...parseCfg(fs.readFileSync(cfgPath, "utf8")) };
  });
}

function emitTs(filename, body) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, filename), body);
}

const tcText = fs.readFileSync(path.join(tcRoot, "tc.cfg"), "utf8");
const { types, constants, textures } = parseTcCfg(tcText);
const { sprites, count } = readLargeSpritesTga(path.join(tcRoot, "sprites/large.tga"));
const materials = constants.materials ?? [];
const wormMasks = buildWormMasks(sprites, materials);
const weapons = loadWeapons(types, tcRoot);
const sobjects = loadSObjects(types, tcRoot);

const sobjectIndex = Object.fromEntries(types.sobjects.map((n, i) => [n, i]));
const nobjectIndex = Object.fromEntries(types.nobjects.map((n, i) => [n, i]));

for (const w of weapons) {
  if (typeof w.createOnExp === "string") w.createOnExp = sobjectIndex[w.createOnExp] ?? -1;
  if (typeof w.splinterType === "string") w.splinterType = nobjectIndex[w.splinterType] ?? -1;
  if (typeof w.objTrailType === "string") w.objTrailType = sobjectIndex[w.objTrailType] ?? -1;
  if (typeof w.partTrailObj === "string") w.partTrailObj = nobjectIndex[w.partTrailObj] ?? -1;
  w.wormCollide = w.wormCollide ? 1 : 0;
  w.wormExplode = !!w.wormExplode;
  w.explGround = !!w.explGround;
  w.affectByWorm = !!w.affectByWorm;
  w.loopAnim = !!w.loopAnim;
  w.chainExplosion = !!w.chainExplosion;
  w.collideWithObjects = !!w.collideWithObjects;
  w.affectByExplosions = !!w.affectByExplosions;
  w.loopSound = !!w.loopSound;
  w.playReloadSound = !!w.playReloadSound;
  w.laserSight = !!w.laserSight;
  w.shadow = !!w.shadow;
}

emitTs(
  "generated.ts",
  `/** Auto-generated by tools/import-openliero.mjs — do not edit. */
export const MATERIAL_RAW: readonly number[] = ${JSON.stringify(materials)};
export const LARGE_SPRITE_COUNT = ${count};
export const LARGE_SPRITES = new Uint8Array(${JSON.stringify(Array.from(sprites))});
export const DIRT_TEXTURES = ${JSON.stringify(textures)} as const;
export const STONE_TAB: readonly (readonly number[])[] = [[98, 60, 61, 62], [63, 75, 85, 86], [89, 90, 97, 96]];
export const WEAPON_TYPES = ${JSON.stringify(types.weapons)} as const;
export const WEAPONS = ${JSON.stringify(weapons)} as const;
export const SOBJECT_TYPES = ${JSON.stringify(sobjects)} as const;
export const WORM_HIT_MASKS: readonly number[][] = ${JSON.stringify(wormMasks)};
`,
);

console.log(`Wrote ${outDir}/generated.ts (${weapons.length} weapons, ${count} sprites)`);