import { BlockId } from './types';
import { BLOCKS } from './items';
import { getTileUV, TileId } from './blockTiles';

export const WORLD_HEIGHT = 196;
export const CHUNK_SIZE = 16;
export const WATER_LEVEL = 155;
export const WORLD_BOUND_LIMIT = 8192;

// Exported legacy constants kept for compatibility if referenced externally
export const WORLD_SIZE_X = WORLD_BOUND_LIMIT * 2;
export const WORLD_SIZE_Z = WORLD_BOUND_LIMIT * 2;

export function chunkKey(cx: number, cz: number): number {
  return (cx + 2048) * 4096 + (cz + 2048);
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(ix: number, iz: number, seed: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iz, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function hash3D(ix: number, iy: number, iz: number, seed: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 198491317) +
    Math.imul(iz, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const v00 = hash2D(ix, iz, seed);
  const v10 = hash2D(ix + 1, iz, seed);
  const v01 = hash2D(ix, iz + 1, seed);
  const v11 = hash2D(ix + 1, iz + 1, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fz;
}

export function valueNoise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const c000 = hash3D(ix, iy, iz, seed);
  const c100 = hash3D(ix + 1, iy, iz, seed);
  const c010 = hash3D(ix, iy + 1, iz, seed);
  const c110 = hash3D(ix + 1, iy + 1, iz, seed);
  const c001 = hash3D(ix, iy, iz + 1, seed);
  const c101 = hash3D(ix + 1, iy, iz + 1, seed);
  const c011 = hash3D(ix, iy + 1, iz + 1, seed);
  const c111 = hash3D(ix + 1, iy + 1, iz + 1, seed);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;

  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

export interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  faceKind: 'top' | 'bottom' | 'side';
  shade: number;
}

export const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    faceKind: 'top',
    shade: 1.0,
  },
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    faceKind: 'bottom',
    shade: 0.62,
  },
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    faceKind: 'side',
    shade: 0.84,
  },
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    faceKind: 'side',
    shade: 0.78,
  },
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    faceKind: 'side',
    shade: 0.9,
  },
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    faceKind: 'side',
    shade: 0.74,
  },
];

export const UNIT_BOX_VERTS: [number, number, number][][] = [
  [
    [-0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, -0.5],
    [-0.5, 0.5, -0.5],
  ],
  [
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0.5, -0.5, 0.5],
    [-0.5, -0.5, 0.5],
  ],
  [
    [0.5, -0.5, 0.5],
    [0.5, -0.5, -0.5],
    [0.5, 0.5, -0.5],
    [0.5, 0.5, 0.5],
  ],
  [
    [-0.5, -0.5, -0.5],
    [-0.5, -0.5, 0.5],
    [-0.5, 0.5, 0.5],
    [-0.5, 0.5, -0.5],
  ],
  [
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ],
  [
    [0.5, -0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, 0.5, -0.5],
    [0.5, 0.5, -0.5],
  ],
];

export function appendColoredBox(
  pos: number[],
  norm: number[],
  col: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  r: number,
  g: number,
  b: number,
  rotY = 0,
  tiltX = 0,
  tiltZ = 0,
  swayArr?: number[],
  swayBottom = 0,
  swayTop = 0,
) {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);

  for (let f = 0; f < 6; f++) {
    const face = FACES[f];
    const verts = UNIT_BOX_VERTS[f];
    const baseIdx = pos.length / 3;
    const shade = face.shade;
    const cr = r * shade;
    const cg = g * shade;
    const cb = b * shade;

    const nx0 = face.dir[0];
    const ny0 = face.dir[1];
    const nz0 = face.dir[2];
    const rnx = nx0 * cosY + nz0 * sinY;
    const rnz = -nx0 * sinY + nz0 * cosY;

    for (let v = 0; v < 4; v++) {
      let vx = verts[v][0] * sx;
      let vy = verts[v][1] * sy;
      let vz = verts[v][2] * sz;

      if (tiltZ !== 0) {
        const tx = vx * cosZ - vy * sinZ;
        const ty = vx * sinZ + vy * cosZ;
        vx = tx;
        vy = ty;
      }
      if (tiltX !== 0) {
        const ty = vy * cosX - vz * sinX;
        const tz = vy * sinX + vz * cosX;
        vy = ty;
        vz = tz;
      }
      if (rotY !== 0) {
        const rx = vx * cosY + vz * sinY;
        const rz = -vx * sinY + vz * cosY;
        vx = rx;
        vz = rz;
      }

      pos.push(cx + vx, cy + vy, cz + vz);
      norm.push(rnx, ny0, rnz);
      col.push(cr, cg, cb);
      if (swayArr) {
        swayArr.push(verts[v][1] > 0 ? swayTop : swayBottom);
      }
    }

    idx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }
}

export function appendBladeQuad(
  pos: number[],
  norm: number[],
  col: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  r: number,
  g: number,
  b: number,
  rotY = 0,
  tiltX = 0,
  tiltZ = 0,
  swayArr?: number[],
  swayBottom = 0,
  swayTop = 0,
) {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  const hw = sx * 0.5;
  const hh = sy * 0.5;
  const rnx = sinY;
  const rnz = cosY;
  const baseIdx = pos.length / 3;

  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  for (let v = 0; v < 4; v++) {
    let vx = corners[v][0];
    let vy = corners[v][1];
    let vz = 0;
    if (tiltZ !== 0) {
      const tx = vx * cosZ - vy * sinZ;
      const ty = vx * sinZ + vy * cosZ;
      vx = tx;
      vy = ty;
    }
    if (tiltX !== 0) {
      const ty = vy * cosX - vz * sinX;
      const tz = vy * sinX + vz * cosX;
      vy = ty;
      vz = tz;
    }
    if (rotY !== 0) {
      const rx = vx * cosY + vz * sinY;
      const rz = -vx * sinY + vz * cosY;
      vx = rx;
      vz = rz;
    }
    pos.push(cx + vx, cy + vy, cz + vz);
    norm.push(rnx, 0.35, rnz);
    col.push(r, g, b);
    if (swayArr) {
      swayArr.push(corners[v][1] > 0 ? swayTop : swayBottom);
    }
  }
  idx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
}

export function appendFlameBox(
  pos: number[],
  norm: number[],
  col: number[],
  tipArr: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  r: number,
  g: number,
  b: number,
  tipBottom: number,
  tipTop: number,
  rotY = 0,
  tiltX = 0,
  tiltZ = 0,
) {
  const startVerts = pos.length / 3;
  appendColoredBox(pos, norm, col, idx, cx, cy, cz, sx, sy, sz, r, g, b, rotY, tiltX, tiltZ);
  const addedVerts = pos.length / 3 - startVerts;
  for (let i = 0; i < addedVerts; i++) {
    const faceIdx = Math.floor(i / 4);
    const vertIdx = i % 4;
    const unitY = UNIT_BOX_VERTS[faceIdx][vertIdx][1];
    tipArr.push(unitY > 0 ? tipTop : tipBottom);
  }
}

export function appendTexturedBox(
  pos: number[],
  norm: number[],
  uv: number[],
  col: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  sideTile: TileId,
  topTile: TileId,
  lightMult: number,
) {
  const sideUV = getTileUV(sideTile);
  const topUV = getTileUV(topTile);
  for (let f = 0; f < 6; f++) {
    const face = FACES[f];
    const verts = UNIT_BOX_VERTS[f];
    const baseIdx = pos.length / 3;
    const shade = face.shade * lightMult;
    const tUV =
      face.faceKind === 'top' || face.faceKind === 'bottom' ? topUV : sideUV;
    for (let v = 0; v < 4; v++) {
      pos.push(
        cx + verts[v][0] * sx,
        cy + verts[v][1] * sy,
        cz + verts[v][2] * sz,
      );
      norm.push(face.dir[0], face.dir[1], face.dir[2]);
      col.push(shade, shade, shade);
    }
    uv.push(tUV.u0, tUV.v0, tUV.u1, tUV.v0, tUV.u1, tUV.v1, tUV.u0, tUV.v1);
    idx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }
}

export const FLOWER_COLORS: [number, number, number][] = [
  [0.98, 0.8, 0.08], // Жёлтый лютик
  [0.96, 0.25, 0.37], // Красный мак
  [0.38, 0.65, 0.98], // Голубой василёк
  [0.97, 0.98, 0.99], // Белая ромашка
];

export const WHEAT_OFFSETS = [-0.28, -0.09, 0.09, 0.28] as const;

export const BLOCK_SOLID_LUT = new Uint8Array(256);
export const BLOCK_OPAQUE_SOLID_LUT = new Uint8Array(256);
export const BLOCK_TRANSPARENT_LUT = new Uint8Array(256);
export const BLOCK_LEAF_LUT = new Uint8Array(256);
export const BLOCK_WATER_LUT = new Uint8Array(256);
export const BLOCK_SUBMERGED_LUT = new Uint8Array(256);
export const BLOCK_SKY_TRANSPARENT_LUT = new Uint8Array(256);
export const BLOCK_SURFACE_IGNORED_LUT = new Uint8Array(256);

for (let id = 0; id < 256; id++) {
  const meta = BLOCKS[id as BlockId];
  if (meta) {
    if (meta.solid) BLOCK_SOLID_LUT[id] = 1;
    if (meta.transparent) BLOCK_TRANSPARENT_LUT[id] = 1;
    if (meta.solid && !meta.transparent) BLOCK_OPAQUE_SOLID_LUT[id] = 1;
  } else {
    BLOCK_TRANSPARENT_LUT[id] = 1;
  }
}
BLOCK_TRANSPARENT_LUT[BlockId.Air] = 1;

for (const leafId of [
  BlockId.Leaves,
  BlockId.InfectedLeaves,
  BlockId.PalmLeaves,
  BlockId.SpruceLeaves,
  BlockId.PineLeaves,
]) {
  BLOCK_LEAF_LUT[leafId] = 1;
}

BLOCK_WATER_LUT[BlockId.Water] = 1;
BLOCK_WATER_LUT[BlockId.FlowingWater] = 1;

for (const subId of [
  BlockId.Water,
  BlockId.FlowingWater,
  BlockId.Seaweed,
  BlockId.ThornySeaweed,
]) {
  BLOCK_SUBMERGED_LUT[subId] = 1;
}

export const BLOCK_WATERLOGGABLE_LUT = new Uint8Array(256);
for (const wlId of [
  BlockId.Boulder,
  BlockId.BedSkull,
  BlockId.CoralPink,
  BlockId.CoralCyan,
  BlockId.CoralYellow,
  BlockId.CoralPurple,
  BlockId.CoralOrange,
  BlockId.OctopusEgg,
  BlockId.Seaweed,
  BlockId.ThornySeaweed,
  BlockId.OilLamp,
]) {
  BLOCK_WATERLOGGABLE_LUT[wlId] = 1;
}

export function isWaterloggableBlock(b: BlockId): boolean {
  return BLOCK_WATERLOGGABLE_LUT[b] === 1;
}

for (const skyId of [
  BlockId.Air,
  BlockId.Leaves,
  BlockId.InfectedLeaves,
  BlockId.PalmLeaves,
  BlockId.SpruceLeaves,
  BlockId.PineLeaves,
  BlockId.SnowLayer,
  BlockId.CoconutCluster,
  BlockId.Glass,
  BlockId.Ice,
  BlockId.FragileIce,
  BlockId.Torch,
  BlockId.OilLamp,
  BlockId.TigerRug,
  BlockId.TallGrass,
  BlockId.LongGrass,
  BlockId.DryGrass,
  BlockId.WildFlower,
  BlockId.EdibleMushroom,
  BlockId.PoisonMushroom,
  BlockId.InfectedMushroom,
  BlockId.BerryBushRipe,
  BlockId.BerryBushEmpty,
  BlockId.BerryBushSapling,
  BlockId.BlackberryBushRipe,
  BlockId.BlackberryBushEmpty,
  BlockId.BlackberryBushSapling,
  BlockId.ThornyBush,
  BlockId.ThornyBushSapling,
  BlockId.AloeBush,
  BlockId.CactusFruit,
  BlockId.Wheat1,
  BlockId.Wheat2,
  BlockId.Wheat3,
  BlockId.Wheat4,
  BlockId.Wheat5,
  BlockId.CrabAltarClaw,
  BlockId.OctopusEgg,
  BlockId.CaveMoss,
  BlockId.Dripstone,
  BlockId.Seaweed,
  BlockId.ThornySeaweed,
  BlockId.BedSkull,
  BlockId.Boulder,
  BlockId.CoralPink,
  BlockId.CoralCyan,
  BlockId.CoralYellow,
  BlockId.CoralPurple,
  BlockId.CoralOrange,
  BlockId.Cactus,
  BlockId.InfectedOrchid,
  BlockId.SporeLily,
  BlockId.FrostBell,
  BlockId.ArcticCotton,
  BlockId.TaigaFireweed,
  BlockId.BorealSnowdrop,
  BlockId.Succulent,
]) {
  BLOCK_SKY_TRANSPARENT_LUT[skyId] = 1;
}

for (const surfSkipId of [
  BlockId.Air,
  BlockId.SnowLayer,
  BlockId.Leaves,
  BlockId.InfectedLeaves,
  BlockId.PalmLeaves,
  BlockId.SpruceLeaves,
  BlockId.PineLeaves,
  BlockId.CoconutCluster,
  BlockId.WoodLog,
  BlockId.InfectedWoodLog,
  BlockId.PalmLog,
  BlockId.WastelandLog,
  BlockId.SpruceLog,
  BlockId.MossySpruceLog,
  BlockId.PineLog,
  BlockId.Torch,
  BlockId.OilLamp,
  BlockId.TigerRug,
  BlockId.TallGrass,
  BlockId.LongGrass,
  BlockId.DryGrass,
  BlockId.WildFlower,
  BlockId.EdibleMushroom,
  BlockId.PoisonMushroom,
  BlockId.InfectedMushroom,
  BlockId.BerryBushRipe,
  BlockId.BerryBushEmpty,
  BlockId.BerryBushSapling,
  BlockId.BlackberryBushRipe,
  BlockId.BlackberryBushEmpty,
  BlockId.BlackberryBushSapling,
  BlockId.ThornyBush,
  BlockId.ThornyBushSapling,
  BlockId.AloeBush,
  BlockId.CactusFruit,
  BlockId.Wheat1,
  BlockId.Wheat2,
  BlockId.Wheat3,
  BlockId.Wheat4,
  BlockId.Wheat5,
  BlockId.CaveMoss,
  BlockId.Seaweed,
  BlockId.ThornySeaweed,
  BlockId.BedSkull,
  BlockId.CoralPink,
  BlockId.CoralCyan,
  BlockId.CoralYellow,
  BlockId.CoralPurple,
  BlockId.CoralOrange,
  BlockId.InfectedOrchid,
  BlockId.SporeLily,
  BlockId.FrostBell,
  BlockId.ArcticCotton,
  BlockId.TaigaFireweed,
  BlockId.BorealSnowdrop,
  BlockId.Succulent,
]) {
  BLOCK_SURFACE_IGNORED_LUT[surfSkipId] = 1;
}

export function isWaterBlock(b: BlockId): boolean {
  return BLOCK_WATER_LUT[b] === 1;
}

export function isSubmergedBlock(b: BlockId): boolean {
  return BLOCK_SUBMERGED_LUT[b] === 1;
}

export function isWaterReplaceableFlora(b: BlockId): boolean {
  return (
    b === BlockId.Air ||
    b === BlockId.SnowLayer ||
    b === BlockId.CactusFruit ||
    b === BlockId.AloeBush ||
    b === BlockId.TallGrass ||
    b === BlockId.LongGrass ||
    b === BlockId.DryGrass ||
    b === BlockId.WildFlower ||
    b === BlockId.InfectedOrchid ||
    b === BlockId.SporeLily ||
    b === BlockId.FrostBell ||
    b === BlockId.ArcticCotton ||
    b === BlockId.TaigaFireweed ||
    b === BlockId.BorealSnowdrop ||
    b === BlockId.EdibleMushroom ||
    b === BlockId.PoisonMushroom ||
    b === BlockId.InfectedMushroom ||
    b === BlockId.Wheat1 ||
    b === BlockId.Wheat2 ||
    b === BlockId.Wheat3 ||
    b === BlockId.Wheat4 ||
    b === BlockId.Wheat5 ||
    b === BlockId.CaveMoss ||
    b === BlockId.Seaweed ||
    b === BlockId.ThornySeaweed ||
    b === BlockId.Succulent
  );
}

export function isSkyTransparentBlock(b: BlockId): boolean {
  return BLOCK_SKY_TRANSPARENT_LUT[b] === 1;
}

export function isTorchSupportBlock(b: BlockId): boolean {
  return (
    Boolean(BLOCKS[b]?.solid) &&
    b !== BlockId.Leaves &&
    b !== BlockId.InfectedLeaves &&
    b !== BlockId.PalmLeaves &&
    b !== BlockId.SpruceLeaves &&
    b !== BlockId.PineLeaves &&
    b !== BlockId.SnowLayer &&
    b !== BlockId.Cactus
  );
}
