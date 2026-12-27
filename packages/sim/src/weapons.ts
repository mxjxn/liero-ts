/** Default weapon loadout definitions (mod-ready later). */

export enum WeaponId {
  Gauss = 0,
  Chaingun = 1,
  Bazooka = 2,
  Grenade = 3,
  Dirtball = 4,
}

export enum ShotType {
  Hitscan = 0,
  Projectile = 1,
  Lob = 2,
  Dirt = 3,
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  ammo: number;
  delay: number;
  speed: number;
  gravity: number;
  damage: number;
  explodeRadius: number;
  timeToExplo: number;
  timeToExploV: number;
  parts: number;
  recoil: number;
  shotType: ShotType;
  detectDistance: number;
  affectByWorm: boolean;
  dirtRadius: number;
}

export const DEFAULT_WEAPONS: WeaponDef[] = [
  {
    id: WeaponId.Gauss,
    name: "Gauss Gun",
    ammo: 8,
    delay: 25,
    speed: 0,
    gravity: 0,
    damage: 45,
    explodeRadius: 0,
    timeToExplo: 0,
    timeToExploV: 0,
    parts: 1,
    recoil: 12,
    shotType: ShotType.Hitscan,
    detectDistance: 200,
    affectByWorm: false,
    dirtRadius: 0,
  },
  {
    id: WeaponId.Chaingun,
    name: "Chaingun",
    ammo: 200,
    delay: 2,
    speed: 280,
    gravity: 0,
    damage: 8,
    explodeRadius: 0,
    timeToExplo: 0,
    timeToExploV: 0,
    parts: 1,
    recoil: 3,
    shotType: ShotType.Projectile,
    detectDistance: 8,
    affectByWorm: true,
    dirtRadius: 0,
  },
  {
    id: WeaponId.Bazooka,
    name: "Bazooka",
    ammo: 5,
    delay: 40,
    speed: 180,
    gravity: 80,
    damage: 0,
    explodeRadius: 18,
    timeToExplo: 0,
    timeToExploV: 0,
    parts: 1,
    recoil: 35,
    shotType: ShotType.Projectile,
    detectDistance: 10,
    affectByWorm: true,
    dirtRadius: 0,
  },
  {
    id: WeaponId.Grenade,
    name: "Grenade",
    ammo: 4,
    delay: 50,
    speed: 140,
    gravity: 120,
    damage: 0,
    explodeRadius: 22,
    timeToExplo: 90,
    timeToExploV: 15,
    parts: 1,
    recoil: 20,
    shotType: ShotType.Lob,
    detectDistance: 8,
    affectByWorm: true,
    dirtRadius: 0,
  },
  {
    id: WeaponId.Dirtball,
    name: "Dirtball",
    ammo: 12,
    delay: 20,
    speed: 200,
    gravity: 100,
    damage: 0,
    explodeRadius: 0,
    timeToExplo: 0,
    timeToExploV: 0,
    parts: 1,
    recoil: 8,
    shotType: ShotType.Dirt,
    detectDistance: 6,
    affectByWorm: true,
    dirtRadius: 14,
  },
];

export function weaponBySlot(loadout: readonly WeaponId[], slot: number): WeaponDef {
  const id = loadout[slot] ?? DEFAULT_WEAPONS[slot].id;
  return DEFAULT_WEAPONS[id];
}