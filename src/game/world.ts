import * as THREE from 'three';
import { BlockId } from './types';
import { BLOCKS } from './items';
import { getBlockTile, getTileUV, TileId } from './textures';

export const WORLD_HEIGHT = 196;
export const CHUNK_SIZE = 16;
export const WATER_LEVEL = 155;
export const WORLD_BOUND_LIMIT = 8192;

// Exported legacy constants kept for compatibility if referenced externally
export const WORLD_SIZE_X = WORLD_BOUND_LIMIT * 2;
export const WORLD_SIZE_Z = WORLD_BOUND_LIMIT * 2;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number, seed: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iz, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hash3D(ix: number, iy: number, iz: number, seed: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 198491317) +
    Math.imul(iz, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number, seed: number): number {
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

function valueNoise3D(x: number, y: number, z: number, seed: number): number {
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

interface FaceDef {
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

const FACES: FaceDef[] = [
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

// Reusable local box corner unit offsets for baked flora/decorations
const UNIT_BOX_VERTS: [number, number, number][][] = [
  // +Y
  [
    [-0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, -0.5],
    [-0.5, 0.5, -0.5],
  ],
  // -Y
  [
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0.5, -0.5, 0.5],
    [-0.5, -0.5, 0.5],
  ],
  // +X
  [
    [0.5, -0.5, 0.5],
    [0.5, -0.5, -0.5],
    [0.5, 0.5, -0.5],
    [0.5, 0.5, 0.5],
  ],
  // -X
  [
    [-0.5, -0.5, -0.5],
    [-0.5, -0.5, 0.5],
    [-0.5, 0.5, 0.5],
    [-0.5, 0.5, -0.5],
  ],
  // +Z
  [
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ],
  // -Z
  [
    [0.5, -0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, 0.5, -0.5],
    [0.5, 0.5, -0.5],
  ],
];

function appendColoredBox(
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

    // Approximate rotated normal (using rotY only for speed, accurate enough for tiny flora)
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

// Single double-sided blade quad (4 verts, 2 tris instead of 24 verts, 12 tris per box)
function appendBladeQuad(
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

function appendFlameBox(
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

function appendTexturedBox(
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

const FLOWER_COLORS: [number, number, number][] = [
  [0.98, 0.8, 0.08], // Жёлтый лютик
  [0.96, 0.25, 0.37], // Красный мак
  [0.38, 0.65, 0.98], // Голубой василёк
  [0.97, 0.98, 0.99], // Белая ромашка
];

const _opPos: number[] = [];
const _opNorm: number[] = [];
const _opUv: number[] = [];
const _opCol: number[] = [];
const _opIdx: number[] = [];

const _lfPos: number[] = [];
const _lfNorm: number[] = [];
const _lfUv: number[] = [];
const _lfCol: number[] = [];
const _lfIdx: number[] = [];

const _trPos: number[] = [];
const _trNorm: number[] = [];
const _trUv: number[] = [];
const _trCol: number[] = [];
const _trIdx: number[] = [];

const _waPos: number[] = [];
const _waNorm: number[] = [];
const _waUv: number[] = [];
const _waCol: number[] = [];
const _waBiome: number[] = [];
const _waIdx: number[] = [];

const _decoPos: number[] = [];
const _decoNorm: number[] = [];
const _decoCol: number[] = [];
const _decoSway: number[] = [];
const _decoIdx: number[] = [];

const _flamePos: number[] = [];
const _flameNorm: number[] = [];
const _flameCol: number[] = [];
const _flameTipArr: number[] = [];
const _flameIdx: number[] = [];

const _violetPos: number[] = [];
const _violetNorm: number[] = [];
const _violetCol: number[] = [];
const _violetIdx: number[] = [];

const _icePos: number[] = [];
const _iceNorm: number[] = [];
const _iceUv: number[] = [];
const _iceCol: number[] = [];
const _iceIdx: number[] = [];

const _vInfLUT = new Float32Array(17 * 17);
const _vWlLUT = new Float32Array(17 * 17);
const _vTaigaLUT = new Float32Array(17 * 17);
const _vOceanLUT = new Float32Array(17 * 17);
const _vWarmOceanLUT = new Float32Array(17 * 17);

const BLOCK_SOLID_LUT = new Uint8Array(256);
const BLOCK_OPAQUE_SOLID_LUT = new Uint8Array(256);
const BLOCK_TRANSPARENT_LUT = new Uint8Array(256);
const BLOCK_LEAF_LUT = new Uint8Array(256);
const BLOCK_WATER_LUT = new Uint8Array(256);
const BLOCK_SUBMERGED_LUT = new Uint8Array(256);
const BLOCK_SKY_TRANSPARENT_LUT = new Uint8Array(256);
const BLOCK_SURFACE_IGNORED_LUT = new Uint8Array(256);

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
  BlockId.BedSkull,
  BlockId.CoralPink,
  BlockId.CoralCyan,
  BlockId.CoralYellow,
  BlockId.CoralPurple,
  BlockId.CoralOrange,
  BlockId.OctopusEgg,
]) {
  BLOCK_SUBMERGED_LUT[subId] = 1;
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
]) {
  BLOCK_SURFACE_IGNORED_LUT[surfSkipId] = 1;
}

export interface ChunkData {
  key: number;
  cx: number;
  cz: number;
  blocks: Uint8Array;
  waterLevels: Uint8Array;
  topSkyBlock: Uint8Array; // highest Y (0..175) blocking sky light at (lx, lz)
  surfaceTop: Uint8Array;
  minY: number;
  maxY: number;
  group: THREE.Group;
  inScene: boolean;
  meshBuilt: boolean;
  meshDirty: boolean;
  modifiedByPlayer: boolean;
}

export function isWaterBlock(b: BlockId): boolean {
  return BLOCK_WATER_LUT[b] === 1;
}

export function isSubmergedBlock(b: BlockId): boolean {
  return BLOCK_SUBMERGED_LUT[b] === 1;
}

function isWaterReplaceableFlora(b: BlockId): boolean {
  return (
    b === BlockId.Air ||
    b === BlockId.TallGrass ||
    b === BlockId.LongGrass ||
    b === BlockId.DryGrass ||
    b === BlockId.WildFlower ||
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
    b === BlockId.ThornySeaweed
  );
}

function isSkyTransparentBlock(b: BlockId): boolean {
  return BLOCK_SKY_TRANSPARENT_LUT[b] === 1;
}

function isTorchSupportBlock(b: BlockId): boolean {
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

export interface SettlementCampCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
}

export function computeInfectedBiomeAt(
  x: number,
  z: number,
  seed: number,
): {
  inBiome: boolean;
  factor: number;
  altarCenter: { ax: number; az: number } | null;
} {
  const CELL = 300;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestFactor = 0;
  let altarCenter: { ax: number; az: number } | null = null;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginCell = rcx === 0 && rcz === 0;
      const exists = isOriginCell || hash2D(rcx, rcz, seed + 901) < 0.52;
      if (!exists) continue;

      const bx = isOriginCell
        ? 135
        : rcx * CELL + 70 + hash2D(rcx, rcz, seed + 902) * (CELL - 140);
      const bz = isOriginCell
        ? 115
        : rcz * CELL + 70 + hash2D(rcx, rcz, seed + 903) * (CELL - 140);
      const rad = isOriginCell ? 72 : 56 + hash2D(rcx, rcz, seed + 904) * 30;

      const edgeJitter =
        (valueNoise2D(x * 0.035, z * 0.035, seed + 906) - 0.5) * 18 +
        (valueNoise2D(x * 0.11, z * 0.11, seed + 907) - 0.5) * 7;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / 26));
        if (factor > bestFactor) bestFactor = factor;
      }

      if (isOriginCell || hash2D(rcx, rcz, seed + 905) < 0.65) {
        const ax = Math.round(bx);
        const az = Math.round(bz);
        if (Math.hypot(x - ax, z - az) <= 4.5) {
          altarCenter = { ax, az };
        }
      }
    }
  }

  return { inBiome: bestFactor > 0.24, factor: bestFactor, altarCenter };
}

export const WASTELAND_CELL_SIZE = 360;

export interface SlumTownCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
}

export function computeWastelandBiomeAt(
  x: number,
  z: number,
  seed: number,
): {
  inBiome: boolean;
  factor: number;
} {
  if (Math.hypot(x - 8, z - 8) < 88) {
    return { inBiome: false, factor: 0 };
  }
  const CELL = WASTELAND_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestFactor = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginWasteland = rcx === -1 && rcz === 0;
      const exists = isOriginWasteland || hash2D(rcx, rcz, seed + 1201) < 0.62;
      if (!exists) continue;

      const bx = isOriginWasteland
        ? -205
        : rcx * CELL + 88 + hash2D(rcx, rcz, seed + 1202) * (CELL - 176);
      const bz = isOriginWasteland
        ? 120
        : rcz * CELL + 88 + hash2D(rcx, rcz, seed + 1203) * (CELL - 176);
      const rad = isOriginWasteland ? 116 : 96 + hash2D(rcx, rcz, seed + 1204) * 42;

      const edgeJitter =
        (valueNoise2D(x * 0.032, z * 0.032, seed + 1206) - 0.5) * 20 +
        (valueNoise2D(x * 0.1, z * 0.1, seed + 1207) - 0.5) * 8;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / 30));
        if (factor > bestFactor) bestFactor = factor;
      }
    }
  }

  return { inBiome: bestFactor > 0.24, factor: bestFactor };
}

export const TAIGA_CELL_SIZE = 520;
export const TUNDRA_CELL_SIZE = 540;
export const DESERT_CELL_SIZE = 460;

export function computeTaigaBiomeAt(
  x: number,
  z: number,
  seed: number,
  margin = 0,
): {
  inBiome: boolean;
  factor: number;
} {
  if (margin === 0 && Math.hypot(x - 8, z - 8) < 92) {
    return { inBiome: false, factor: 0 };
  }
  const CELL = TAIGA_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestFactor = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginTaiga = rcx === 0 && rcz === -1;
      const exists = isOriginTaiga || hash2D(rcx, rcz, seed + 2101) < 0.56;
      if (!exists) continue;

      const bx = isOriginTaiga
        ? 185
        : rcx * CELL + 120 + hash2D(rcx, rcz, seed + 2102) * (CELL - 240);
      const bz = isOriginTaiga
        ? -245
        : rcz * CELL + 120 + hash2D(rcx, rcz, seed + 2103) * (CELL - 240);
      const rad = (isOriginTaiga ? 172 : 142 + hash2D(rcx, rcz, seed + 2104) * 52) + margin;

      const edgeJitter =
        (valueNoise2D(x * 0.028, z * 0.028, seed + 2106) - 0.5) * 24 +
        (valueNoise2D(x * 0.085, z * 0.085, seed + 2107) - 0.5) * 8;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / (34 + margin * 0.25)));
        if (factor > bestFactor) bestFactor = factor;
      }
    }
  }

  return {
    inBiome: margin > 0 ? bestFactor > 0.01 : bestFactor > 0.24,
    factor: bestFactor,
  };
}

export function computeTundraBiomeAt(
  x: number,
  z: number,
  seed: number,
  margin = 0,
): {
  inBiome: boolean;
  factor: number;
} {
  if (margin === 0 && Math.hypot(x - 8, z - 8) < 120) {
    return { inBiome: false, factor: 0 };
  }
  const CELL = TUNDRA_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestFactor = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginTundra = rcx === 0 && rcz === -1;
      const exists = isOriginTundra || hash2D(rcx, rcz, seed + 2201) < 0.52;
      if (!exists) continue;

      const bx = isOriginTundra
        ? 230
        : rcx * CELL + 125 + hash2D(rcx, rcz, seed + 2202) * (CELL - 250);
      const bz = isOriginTundra
        ? -435
        : rcz * CELL + 125 + hash2D(rcx, rcz, seed + 2203) * (CELL - 250);
      const rad = (isOriginTundra ? 148 : 122 + hash2D(rcx, rcz, seed + 2204) * 48) + margin;

      const edgeJitter =
        (valueNoise2D(x * 0.03, z * 0.03, seed + 2206) - 0.5) * 22 +
        (valueNoise2D(x * 0.09, z * 0.09, seed + 2207) - 0.5) * 8;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / (32 + margin * 0.25)));
        if (factor > bestFactor) bestFactor = factor;
      }
    }
  }

  return {
    inBiome: margin > 0 ? bestFactor > 0.01 : bestFactor > 0.24,
    factor: bestFactor,
  };
}

export function computeDesertBiomeAt(
  x: number,
  z: number,
  seed: number,
): {
  inBiome: boolean;
  factor: number;
} {
  const spawnDist = Math.hypot(x - 8, z - 8);
  if (spawnDist < 80) {
    return { inBiome: false, factor: 0 };
  }
  const spawnMask = smoothstep(Math.max(0, Math.min(1, (spawnDist - 80) / 24)));
  // Desert MUST NEVER border Taiga or Tundra (>= 60 block cold-exclusion buffer), faded smoothly
  const coldBufFactor = Math.max(
    computeTaigaBiomeAt(x, z, seed, 60).factor,
    computeTundraBiomeAt(x, z, seed, 60).factor,
  );
  if (coldBufFactor >= 0.14) {
    return { inBiome: false, factor: 0 };
  }
  const coldMask = 1 - smoothstep(Math.max(0, Math.min(1, coldBufFactor / 0.14)));

  const CELL = DESERT_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestFactor = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginDesert = rcx === -1 && rcz === -1;
      const exists = isOriginDesert || hash2D(rcx, rcz, seed + 2301) < 0.58;
      if (!exists) continue;

      const bx = isOriginDesert
        ? -280
        : rcx * CELL + 110 + hash2D(rcx, rcz, seed + 2302) * (CELL - 220);
      const bz = isOriginDesert
        ? -115
        : rcz * CELL + 110 + hash2D(rcx, rcz, seed + 2303) * (CELL - 220);
      const rad = isOriginDesert ? 136 : 112 + hash2D(rcx, rcz, seed + 2304) * 44;

      const edgeJitter =
        (valueNoise2D(x * 0.031, z * 0.031, seed + 2306) - 0.5) * 20 +
        (valueNoise2D(x * 0.095, z * 0.095, seed + 2307) - 0.5) * 8;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / 36));
        if (factor > bestFactor) bestFactor = factor;
      }
    }
  }

  const finalFactor = bestFactor * spawnMask * coldMask;
  return { inBiome: finalFactor > 0.24, factor: finalFactor };
}

export interface TigerCaveCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
  floorY: number;
  dirX: number;
  dirZ: number;
}

const _tigerCaveCache = new Map<string, TigerCaveCandidate | null>();

export function getTigerCaveCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): TigerCaveCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _tigerCaveCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const isOriginTundra = rcx === 0 && rcz === -1;
  const hasTundra = isOriginTundra || hash2D(rcx, rcz, seed + 2201) < 0.52;
  if (!hasTundra || (!isOriginTundra && hash2D(rcx, rcz, seed + 2215) >= 0.78)) {
    if (_tigerCaveCache.size > 2048) _tigerCaveCache.clear();
    _tigerCaveCache.set(cacheKey, null);
    return null;
  }

  const CELL = TUNDRA_CELL_SIZE;
  const bx = isOriginTundra
    ? 230
    : Math.round(rcx * CELL + 125 + hash2D(rcx, rcz, seed + 2202) * (CELL - 250));
  const bz = isOriginTundra
    ? -435
    : Math.round(rcz * CELL + 125 + hash2D(rcx, rcz, seed + 2203) * (CELL - 250));

  let chosen: TigerCaveCandidate | null = null;
  for (const [ox, oz] of [
    [0, 0],
    [18, 12],
    [-18, -12],
    [24, -16],
  ] as const) {
    const cx = bx + ox;
    const cz = bz + oz;
    if (
      Math.abs(cx) > WORLD_BOUND_LIMIT - 32 ||
      Math.abs(cz) > WORLD_BOUND_LIMIT - 32
    ) {
      continue;
    }
    if (
      computeTundraBiomeAt(cx, cz, seed).factor >= 0.45 &&
      computeContinentAt(cx, cz, seed) >= 0.38 &&
      computePondEdgeAt(cx, cz, seed) > 7.5
    ) {
      const ang = hash2D(rcx, rcz, seed + 2218) * Math.PI * 2;
      const floorY = Math.max(155, Math.min(172, computeRawTerrainHeight(cx, cz, seed) + 6));
      chosen = {
        rcx,
        rcz,
        key: `tiger:${cx},${floorY},${cz}`,
        cx,
        cz,
        floorY,
        dirX: Math.cos(ang),
        dirZ: Math.sin(ang),
      };
      break;
    }
  }

  if (_tigerCaveCache.size > 2048) _tigerCaveCache.clear();
  _tigerCaveCache.set(cacheKey, chosen);
  return chosen;
}

const _slumCandCache = new Map<string, SlumTownCandidate | null>();

export function getSlumTownCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): SlumTownCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _slumCandCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const isOriginWasteland = rcx === -1 && rcz === 0;
  const hasWasteland = isOriginWasteland || hash2D(rcx, rcz, seed + 1201) < 0.62;
  const hasSlum = isOriginWasteland || hash2D(rcx, rcz, seed + 1205) < 0.68;
  if (!hasWasteland || !hasSlum) {
    if (_slumCandCache.size > 2048) _slumCandCache.clear();
    _slumCandCache.set(cacheKey, null);
    return null;
  }

  const CELL = WASTELAND_CELL_SIZE;
  const bx = isOriginWasteland
    ? -205
    : Math.round(rcx * CELL + 88 + hash2D(rcx, rcz, seed + 1202) * (CELL - 176));
  const bz = isOriginWasteland
    ? 120
    : Math.round(rcz * CELL + 88 + hash2D(rcx, rcz, seed + 1203) * (CELL - 176));

  const offsets: [number, number][] = [
    [0, 0],
    [16, 0],
    [-16, 0],
    [0, 16],
    [0, -16],
    [22, 22],
    [-22, -22],
  ];
  let chosen: SlumTownCandidate | null = null;
  for (const [ox, oz] of offsets) {
    const cx = bx + ox;
    const cz = bz + oz;
    if (
      cx < -WORLD_BOUND_LIMIT + 44 ||
      cx > WORLD_BOUND_LIMIT - 44 ||
      cz < -WORLD_BOUND_LIMIT + 44 ||
      cz > WORLD_BOUND_LIMIT - 44
    ) {
      continue;
    }
    if (Math.hypot(cx - 8, cz - 8) < 96) continue;
    if (computeWastelandBiomeAt(cx, cz, seed).factor < 0.5) continue;
    let ok = true;
    for (const [px, pz] of [
      [0, 0],
      [26, 0],
      [-26, 0],
      [0, 26],
      [0, -26],
      [34, 34],
      [-34, 34],
      [34, -34],
      [-34, -34],
    ] as const) {
      const tx = cx + px;
      const tz = cz + pz;
      if (
        computeInfectedBiomeAt(tx, tz, seed).inBiome ||
        computeTundraBiomeAt(tx, tz, seed).inBiome ||
        computeTaigaBiomeAt(tx, tz, seed).inBiome ||
        computeDesertBiomeAt(tx, tz, seed).inBiome ||
        computeArchipelagoAt(tx, tz, seed).inArchipelago
      ) {
        ok = false;
        break;
      }
      if (!computeWastelandBiomeAt(tx, tz, seed).inBiome) {
        ok = false;
        break;
      }
      if (computeContinentAt(tx, tz, seed) < 0.38) {
        ok = false;
        break;
      }
    }
    if (ok) {
      chosen = { rcx, rcz, key: `slum:${rcx},${rcz}`, cx, cz };
      break;
    }
  }

  if (_slumCandCache.size > 2048) _slumCandCache.clear();
  _slumCandCache.set(cacheKey, chosen);
  return chosen;
}

export interface ArchipelagoHitInfo {
  contBoost: number;
  inArchipelago: boolean;
  isAltarPad: boolean;
  isAltarCenter: boolean;
  altarCenter: { ax: number; az: number } | null;
}

export function computeArchipelagoAt(
  x: number,
  z: number,
  seed: number,
): ArchipelagoHitInfo {
  const dSpawn = Math.hypot(x - 8, z - 8);
  if (dSpawn < 140) {
    return { contBoost: 0, inArchipelago: false, isAltarPad: false, isAltarCenter: false, altarCenter: null };
  }

  const CELL = 340;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let maxBoost = 0;
  let inArchipelago = false;
  let isAltarPad = false;
  let isAltarCenter = false;
  let altarCenter: { ax: number; az: number } | null = null;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      if (hash2D(rcx, rcz, seed + 9301) >= 0.62) continue;

      const ax = Math.round(rcx * CELL + 68 + hash2D(rcx, rcz, seed + 9302) * (CELL - 136));
      const az = Math.round(rcz * CELL + 68 + hash2D(rcx, rcz, seed + 9303) * (CELL - 136));
      if (Math.hypot(ax - 8, az - 8) < 175) continue;

      const centerCont =
        valueNoise2D(ax * 0.0026, az * 0.0026, seed + 101) * 0.72 +
        valueNoise2D(ax * 0.0085, az * 0.0085, seed + 102) * 0.28;
      if (centerCont >= 0.286) continue;

      const mainRad = 18.5 + hash2D(rcx, rcz, seed + 9304) * 3.5;
      if (Math.abs(x - ax) > mainRad + 28 || Math.abs(z - az) > mainRad + 28) continue;

      const edgeNoise = (valueNoise2D(x * 0.16, z * 0.16, seed + 9305) - 0.5) * 3.2;
      const dMain = Math.hypot(x - ax, z - az);
      const dMainWarped = dMain + edgeNoise;

      if (dMainWarped < mainRad) {
        inArchipelago = true;
        const t = Math.max(0, 1 - dMainWarped / mainRad);
        const boost = 0.304 + smoothstep(t) * 0.108;
        if (boost > maxBoost) maxBoost = boost;
        if (dMain <= 2.4) {
          isAltarPad = true;
          altarCenter = { ax, az };
          if (Math.round(x) === ax && Math.round(z) === az) {
            isAltarCenter = true;
          }
        }
      }

      // 4 surrounding satellite islets around the central archipelago island
      for (let i = 0; i < 4; i++) {
        const ang =
          (i / 4) * Math.PI * 2 +
          (hash2D(rcx * 13 + i, rcz * 17 - i, seed + 9310) - 0.5) * 0.72;
        const dist = mainRad + 11.5 + hash2D(rcx + i * 5, rcz - i * 3, seed + 9311) * 7.5;
        const sx = ax + Math.cos(ang) * dist;
        const sz = az + Math.sin(ang) * dist;
        const subRad = 5.8 + hash2D(rcx - i * 7, rcz + i * 9, seed + 9312) * 2.6;
        const dSub = Math.hypot(x - sx, z - sz) + edgeNoise * 0.75;
        if (dSub < subRad) {
          inArchipelago = true;
          const t = Math.max(0, 1 - dSub / subRad);
          const boost = 0.302 + smoothstep(t) * 0.082;
          if (boost > maxBoost) maxBoost = boost;
        }
      }
    }
  }

  return { contBoost: maxBoost, inArchipelago, isAltarPad, isAltarCenter, altarCenter };
}

function computeOceanIslandBoostAt(x: number, z: number, seed: number): number {
  const dSpawn = Math.hypot(x - 8, z - 8);
  if (dSpawn < 130) return 0;

  const CELL = 136;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let maxTarget = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      if (hash2D(rcx, rcz, seed + 8401) >= 0.16) continue;

      const ix = rcx * CELL + 34 + hash2D(rcx, rcz, seed + 8402) * (CELL - 68);
      const iz = rcz * CELL + 34 + hash2D(rcx, rcz, seed + 8403) * (CELL - 68);
      const rad = 5.4 + hash2D(rcx, rcz, seed + 8404) * 4.8;
      const dxI = x - ix;
      const dzI = z - iz;
      if (Math.abs(dxI) > rad + 3 || Math.abs(dzI) > rad + 3) continue;

      const edgeNoise = (valueNoise2D(x * 0.22, z * 0.22, seed + 8405) - 0.5) * 2.3;
      const d = Math.hypot(dxI, dzI) + edgeNoise;
      if (d >= rad) continue;

      const centerCont =
        valueNoise2D(ix * 0.0026, iz * 0.0026, seed + 101) * 0.72 +
        valueNoise2D(ix * 0.0085, iz * 0.0085, seed + 102) * 0.28;
      if (centerCont >= 0.275) continue;

      const t = Math.max(0, 1 - d / rad);
      const targetCont = 0.295 + smoothstep(t) * 0.082; // coast sand rim -> green island center
      if (targetCont > maxTarget) maxTarget = targetCont;
    }
  }
  return maxTarget;
}

export function computeContinentAt(x: number, z: number, seed: number): number {
  const cWarpX = (valueNoise2D(x * 0.0052, z * 0.0052, seed + 103) - 0.5) * 46;
  const cWarpZ = (valueNoise2D(x * 0.0052, z * 0.0052, seed + 104) - 0.5) * 46;
  const wx = x + cWarpX;
  const wz = z + cWarpZ;
  const contRaw =
    valueNoise2D(wx * 0.0026, wz * 0.0026, seed + 101) * 0.72 +
    valueNoise2D(wx * 0.0085, wz * 0.0085, seed + 102) * 0.28;
  const dSpawn = Math.hypot(x - 8, z - 8);
  const spawnLandBlend = Math.max(0, 1 - Math.max(0, dSpawn - 75) / 55);
  const baseCont = contRaw * (1 - spawnLandBlend) + Math.max(contRaw, 0.58) * spawnLandBlend;
  if (baseCont < 0.305) {
    const archBoost = computeArchipelagoAt(x, z, seed).contBoost;
    const islandCont = computeOceanIslandBoostAt(x, z, seed);
    const best = Math.max(archBoost, islandCont);
    if (best > baseCont) return best;
  }
  return baseCont;
}

export const CAMP_CELL_SIZE = 192;

export function computePondEdgeAt(x: number, z: number, seed: number): number {
  const CELL = 96;
  const warpX = (valueNoise2D(x * 0.045, z * 0.045, seed + 311) - 0.5) * 6.4;
  const warpZ = (valueNoise2D(x * 0.045, z * 0.045, seed + 312) - 0.5) * 6.4;
  const wx = x + warpX;
  const wz = z + warpZ;
  const cellX = Math.floor(wx / CELL);
  const cellZ = Math.floor(wz / CELL);
  let minDist = Infinity;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginCell = rcx === 0 && rcz === 0;
      const exists = isOriginCell || hash2D(rcx, rcz, seed + 301) < 0.52;
      if (!exists) continue;

      const px = isOriginCell
        ? -24
        : rcx * CELL + 24 + hash2D(rcx, rcz, seed + 302) * (CELL - 48);
      const pz = isOriginCell
        ? 22
        : rcz * CELL + 24 + hash2D(rcx, rcz, seed + 303) * (CELL - 48);
      const baseRad = isOriginCell
        ? 11.2
        : 8.5 + hash2D(rcx, rcz, seed + 304) * 4.5;

      const ddx = wx - px;
      const ddz = wz - pz;
      const ang = Math.atan2(ddz, ddx);
      const pPhase = hash2D(rcx, rcz, seed + 307) * Math.PI * 2;
      const stretchAng = hash2D(rcx, rcz, seed + 308) * Math.PI;
      const cs = Math.cos(stretchAng);
      const sn = Math.sin(stretchAng);
      const ex = ddx * cs + ddz * sn;
      const ez = -ddx * sn + ddz * cs;
      const ellipDist = Math.hypot(ex * 0.86, ez * 1.18);
      const radialLobe =
        Math.sin(ang * 2 + pPhase) * 1.45 +
        Math.cos(ang * 3 - pPhase * 1.6) * 1.05 +
        Math.sin(ang * 5 + pPhase * 0.7) * 0.55;
      const d = ellipDist - (baseRad + radialLobe);
      if (d < minDist) minDist = d;
    }
  }

  return minDist < 24.0 ? minDist : 99;
}

export function computeRiverEdgeAt(
  x: number,
  z: number,
  seed: number,
  spawnDist: number,
): number {
  if (spawnDist < 22) return 99;
  const warpX =
    (valueNoise2D(x * 0.011, z * 0.011, seed + 201) - 0.5) * 62 +
    (valueNoise2D(x * 0.031, z * 0.031, seed + 204) - 0.5) * 20;
  const warpZ =
    (valueNoise2D(x * 0.011, z * 0.011, seed + 202) - 0.5) * 62 +
    (valueNoise2D(x * 0.031, z * 0.031, seed + 205) - 0.5) * 20;
  const band = Math.abs(
    valueNoise2D((x + warpX) * 0.0046, (z + warpZ) * 0.0046, seed + 203) - 0.5,
  );
  return (band - 0.018) * 155;
}

export function computeHillOffsetAt(x: number, z: number, seed: number): number {
  const CELL = 80;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let extraHill = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginCell = rcx === 0 && rcz === 0;
      const hasHill = isOriginCell || hash2D(rcx, rcz, seed + 401) < 0.72;
      if (!hasHill) continue;

      const hx = isOriginCell
        ? 34
        : rcx * CELL + 22 + hash2D(rcx, rcz, seed + 402) * (CELL - 44);
      const hz = isOriginCell
        ? -14
        : rcz * CELL + 22 + hash2D(rcx, rcz, seed + 403) * (CELL - 44);
      const hr = isOriginCell ? 20 : 16 + hash2D(rcx, rcz, seed + 404) * 8;
      const hh = isOriginCell ? 14 : 11 + hash2D(rcx, rcz, seed + 405) * 8;

      const d = Math.hypot(x - hx, z - hz);
      if (d < hr) {
        const t = 1 - d / hr;
        extraHill += Math.round(t * t * hh);
      }
    }
  }

  return extraHill;
}

export function computeRawTerrainHeight(x: number, z: number, seed: number): number {
  const n1 = valueNoise2D(x * 0.022, z * 0.022, seed + 1);
  const n2 = valueNoise2D(x * 0.058, z * 0.058, seed + 2);
  const n3 = valueNoise2D(x * 0.009, z * 0.009, seed + 3);
  const ridgeRaw = 1 - Math.abs(valueNoise2D(x * 0.014, z * 0.014, seed + 4) * 2 - 1);
  const rawRolling =
    (n1 - 0.28) * 8.2 +
    (n2 - 0.34) * 3.4 +
    (n3 - 0.32) * 9.5 +
    ridgeRaw * ridgeRaw * 6.8;
  const macroHill = computeHillOffsetAt(x, z, seed);
  const spawnDist = Math.hypot(x - 8, z - 8);
  const spawnFlat = Math.max(0, Math.min(1, (spawnDist - 6) / 10));
  const h = Math.round((rawRolling + macroHill) * spawnFlat);
  return 150 + Math.max(0, Math.min(28, h));
}

const CAMP_PROBE_OFFSETS: [number, number][] = (() => {
  const pts: [number, number][] = [[0, 0]];
  for (const rad of [8, 15, 21]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push([Math.round(Math.cos(a) * rad), Math.round(Math.sin(a) * rad)]);
    }
  }
  return pts;
})();

function isCleanSettlementSite(cx: number, cz: number, seed: number): boolean {
  if (
    cx < -WORLD_BOUND_LIMIT + 24 ||
    cx > WORLD_BOUND_LIMIT - 24 ||
    cz < -WORLD_BOUND_LIMIT + 24 ||
    cz > WORLD_BOUND_LIMIT - 24
  ) {
    return false;
  }
  if (Math.hypot(cx - 8, cz - 8) < 34) return false;

  // Keep camps outside Goblin Slums town footprint
  const sCellX = Math.floor(cx / WASTELAND_CELL_SIZE);
  const sCellZ = Math.floor(cz / WASTELAND_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const slum = getSlumTownCandidate(sCellX + dx, sCellZ + dz, seed);
      if (slum && Math.hypot(cx - slum.cx, cz - slum.cz) < 48) {
        return false;
      }
    }
  }

  let minH = Infinity;
  let maxH = -Infinity;
  for (const [ox, oz] of CAMP_PROBE_OFFSETS) {
    const px = cx + ox;
    const pz = cz + oz;
    if (
      computeInfectedBiomeAt(px, pz, seed).inBiome ||
      computeTundraBiomeAt(px, pz, seed).inBiome ||
      computeDesertBiomeAt(px, pz, seed).inBiome ||
      computeArchipelagoAt(px, pz, seed).inArchipelago
    ) {
      return false;
    }
    if (computeContinentAt(px, pz, seed) < 0.4) return false;
    const pondEdge = computePondEdgeAt(px, pz, seed);
    if (pondEdge < 7.5) return false;
    const spawnDist = Math.hypot(px - 8, pz - 8);
    const riverEdge = computeRiverEdgeAt(px, pz, seed, spawnDist);
    if (riverEdge < 8.0) return false;
    if (Math.hypot(ox, oz) <= 16) {
      const h = computeRawTerrainHeight(px, pz, seed);
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }
  if (maxH - minH > 5) return false;
  return true;
}

const _campCandCache = new Map<string, SettlementCampCandidate | null>();

export function getSettlementCampCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): SettlementCampCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _campCandCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const CELL = CAMP_CELL_SIZE;
  const isOriginCampCell = rcx === 0 && rcz === -1;
  const baseCx = isOriginCampCell
    ? -36 + Math.round((hash2D(rcx, rcz, seed + 1702) - 0.5) * 20)
    : Math.round(rcx * CELL + 58 + hash2D(rcx, rcz, seed + 1702) * (CELL - 116));
  const baseCz = isOriginCampCell
    ? -72 + Math.round((hash2D(rcx, rcz, seed + 1703) - 0.5) * 18)
    : Math.round(rcz * CELL + 58 + hash2D(rcx, rcz, seed + 1703) * (CELL - 116));

  const inWasteland = computeWastelandBiomeAt(baseCx, baseCz, seed).inBiome;
  const exists = isOriginCampCell || hash2D(rcx, rcz, seed + 1701) < (inWasteland ? 0.94 : 0.64);
  if (!exists) {
    if (_campCandCache.size > 4096) _campCandCache.clear();
    _campCandCache.set(cacheKey, null);
    return null;
  }

  const searchOffsets: [number, number][] = [
    [0, 0],
    [12, 0],
    [-12, 0],
    [0, 12],
    [0, -12],
    [11, 11],
    [-11, -11],
  ];

  let chosen: SettlementCampCandidate | null = null;
  for (const [jx, jz] of searchOffsets) {
    const cx = baseCx + jx;
    const cz = baseCz + jz;
    if (isCleanSettlementSite(cx, cz, seed)) {
      chosen = { rcx, rcz, key: `${rcx},${rcz}`, cx, cz };
      break;
    }
  }

  if (_campCandCache.size > 4096) _campCandCache.clear();
  _campCandCache.set(cacheKey, chosen);
  return chosen;
}

export const WASTELAND_EXTRA_CAMP_CELL = 160;
const _wlCampCandCache = new Map<string, SettlementCampCandidate | null>();

export function getWastelandExtraCampCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): SettlementCampCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _wlCampCandCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const CELL = WASTELAND_EXTRA_CAMP_CELL;
  const cx0 = Math.round(rcx * CELL + 46 + hash2D(rcx, rcz, seed + 1852) * (CELL - 92));
  const cz0 = Math.round(rcz * CELL + 46 + hash2D(rcx, rcz, seed + 1853) * (CELL - 92));
  let chosen: SettlementCampCandidate | null = null;
  if (
    hash2D(rcx, rcz, seed + 1851) < 0.78 &&
    computeWastelandBiomeAt(cx0, cz0, seed).inBiome &&
    isCleanSettlementSite(cx0, cz0, seed)
  ) {
    const mcx = Math.floor(cx0 / CAMP_CELL_SIZE);
    const mcz = Math.floor(cz0 / CAMP_CELL_SIZE);
    let overlapsMain = false;
    for (let dx = -1; dx <= 1 && !overlapsMain; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const mc = getSettlementCampCandidate(mcx + dx, mcz + dz, seed);
        if (mc && Math.hypot(cx0 - mc.cx, cz0 - mc.cz) < 92) {
          overlapsMain = true;
          break;
        }
      }
    }
    if (!overlapsMain) {
      chosen = { rcx, rcz, key: `wl:${rcx},${rcz}`, cx: cx0, cz: cz0 };
    }
  }
  if (_wlCampCandCache.size > 4096) _wlCampCandCache.clear();
  _wlCampCandCache.set(cacheKey, chosen);
  return chosen;
}

export function computeWarmOceanFactor(x: number, z: number, seed: number): number {
  const n =
    valueNoise2D(x * 0.0042, z * 0.0042, seed + 3401) * 0.68 +
    valueNoise2D(x * 0.0125, z * 0.0125, seed + 3402) * 0.32;
  return smoothstep(Math.max(0, Math.min(1, (n - 0.45) / 0.14)));
}

function computeOceanFloorYAt(x: number, z: number, seed: number): number {
  const continent = computeContinentAt(x, z, seed);
  if (continent >= 0.305) return 155;
  const seaNorm = Math.max(0, Math.min(1, (0.305 - continent) / 0.12));
  const seaShelf =
    seaNorm < 0.08
      ? 0
      : seaNorm < 0.22
      ? Math.round(((seaNorm - 0.08) / 0.14) * 3)
      : 3 + Math.round(Math.pow((seaNorm - 0.22) / 0.78, 0.85) * 14);
  return 149 - seaShelf + 5;
}

export type SunkenShipVariant = 'intact' | 'no_bow' | 'half_ship';

export interface SunkenShipCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
  floorY: number;
  dir: 0 | 1 | 2 | 3;
  length: number;
  beam: number;
  variant: SunkenShipVariant;
  hasForeMast: boolean;
  chestCount: number;
}

export const SUNKEN_SHIP_CELL = 210;
const _sunkenShipCache = new Map<string, SunkenShipCandidate | null>();

export function getSunkenShipCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): SunkenShipCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _sunkenShipCache.get(cacheKey);
  if (cached !== undefined) return cached;

  if (hash2D(rcx, rcz, seed + 3501) >= 0.56) {
    if (_sunkenShipCache.size > 2048) _sunkenShipCache.clear();
    _sunkenShipCache.set(cacheKey, null);
    return null;
  }

  const CELL = SUNKEN_SHIP_CELL;
  let chosen: SunkenShipCandidate | null = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const ax = Math.round(
      rcx * CELL + 34 + hash2D(rcx + attempt * 13, rcz - attempt * 7, seed + 3502) * (CELL - 68),
    );
    const az = Math.round(
      rcz * CELL + 34 + hash2D(rcx - attempt * 11, rcz + attempt * 17, seed + 3503) * (CELL - 68),
    );
    if (Math.abs(ax) > WORLD_BOUND_LIMIT - 36 || Math.abs(az) > WORLD_BOUND_LIMIT - 36) continue;
    if (Math.hypot(ax - 8, az - 8) < 125) continue;

    const cont = computeContinentAt(ax, az, seed);
    if (cont >= 0.278) continue;
    if (
      computeInfectedBiomeAt(ax, az, seed).inBiome ||
      computeTundraBiomeAt(ax, az, seed).inBiome ||
      computeTaigaBiomeAt(ax, az, seed).inBiome ||
      computeArchipelagoAt(ax, az, seed).inArchipelago
    ) {
      continue;
    }

    const floorY = computeOceanFloorYAt(ax, az, seed);
    if (WATER_LEVEL - floorY < 7) continue;

    const vRoll = hash2D(rcx, rcz, seed + 3504);
    const variant: SunkenShipVariant =
      vRoll < 0.34 ? 'intact' : vRoll < 0.67 ? 'no_bow' : 'half_ship';
    const dir = (Math.floor(hash2D(rcx, rcz, seed + 3505) * 4) % 4) as 0 | 1 | 2 | 3;
    const length = 13 + Math.floor(hash2D(rcx, rcz, seed + 3506) * 4); // 13..16
    const beam = hash2D(rcx, rcz, seed + 3507) < 0.5 ? 5 : 7;
    const hasForeMast = hash2D(rcx, rcz, seed + 3508) < 0.55;
    const chestCount = 1 + Math.floor(hash2D(rcx, rcz, seed + 3509) * 4); // 1..4 chests

    chosen = {
      rcx,
      rcz,
      key: `ship:${ax},${floorY},${az}`,
      cx: ax,
      cz: az,
      floorY,
      dir,
      length,
      beam,
      variant,
      hasForeMast,
      chestCount,
    };
    break;
  }

  if (_sunkenShipCache.size > 2048) _sunkenShipCache.clear();
  _sunkenShipCache.set(cacheKey, chosen);
  return chosen;
}

export function getNearestSunkenShipCandidate(
  x: number,
  z: number,
  seed: number,
): { ship: SunkenShipCandidate; dist: number } | null {
  const CELL = SUNKEN_SHIP_CELL;
  const cx0 = Math.floor(x / CELL);
  const cz0 = Math.floor(z / CELL);
  let best: { ship: SunkenShipCandidate; dist: number } | null = null;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const s = getSunkenShipCandidate(cx0 + dx, cz0 + dz, seed);
      if (!s) continue;
      const d = Math.hypot(x - s.cx, z - s.cz);
      if (!best || d < best.dist) {
        best = { ship: s, dist: d };
      }
    }
  }
  return best;
}

export interface OctopusAltarCandidate {
  rcx: number;
  rcz: number;
  key: string;
  ax: number;
  az: number;
  floorY: number;
  eggY: number;
}

export const OCTOPUS_ALTAR_CELL = 250;
const _octoAltarCache = new Map<string, OctopusAltarCandidate | null>();

export function getOctopusAltarCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): OctopusAltarCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _octoAltarCache.get(cacheKey);
  if (cached !== undefined) return cached;

  if (hash2D(rcx, rcz, seed + 3601) >= 0.64) {
    if (_octoAltarCache.size > 2048) _octoAltarCache.clear();
    _octoAltarCache.set(cacheKey, null);
    return null;
  }

  const CELL = OCTOPUS_ALTAR_CELL;
  let chosen: OctopusAltarCandidate | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const ax = Math.round(
      rcx * CELL + 40 + hash2D(rcx + attempt * 17, rcz - attempt * 5, seed + 3602) * (CELL - 80),
    );
    const az = Math.round(
      rcz * CELL + 40 + hash2D(rcx - attempt * 9, rcz + attempt * 19, seed + 3603) * (CELL - 80),
    );
    if (Math.abs(ax) > WORLD_BOUND_LIMIT - 32 || Math.abs(az) > WORLD_BOUND_LIMIT - 32) continue;
    if (Math.hypot(ax - 8, az - 8) < 135) continue;

    const cont = computeContinentAt(ax, az, seed);
    if (cont >= 0.278) continue;
    if (
      computeInfectedBiomeAt(ax, az, seed).inBiome ||
      computeTundraBiomeAt(ax, az, seed).inBiome ||
      computeTaigaBiomeAt(ax, az, seed).inBiome ||
      computeArchipelagoAt(ax, az, seed).inArchipelago
    ) {
      continue;
    }
    if (computeWarmOceanFactor(ax, az, seed) <= 0.45) continue;

    const nearShip = getNearestSunkenShipCandidate(ax, az, seed);
    if (nearShip && nearShip.dist < 28) continue;

    const floorY = computeOceanFloorYAt(ax, az, seed);
    if (WATER_LEVEL - floorY < 6) continue;

    const eggY = floorY + 2;
    chosen = {
      rcx,
      rcz,
      key: `octo:${ax},${eggY},${az}`,
      ax,
      az,
      floorY,
      eggY,
    };
    break;
  }

  if (_octoAltarCache.size > 2048) _octoAltarCache.clear();
  _octoAltarCache.set(cacheKey, chosen);
  return chosen;
}

export function getOctopusAltarByEggBlock(
  bx: number,
  by: number,
  bz: number,
  seed: number,
): OctopusAltarCandidate | null {
  const cx0 = Math.floor(bx / OCTOPUS_ALTAR_CELL);
  const cz0 = Math.floor(bz / OCTOPUS_ALTAR_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getOctopusAltarCandidate(cx0 + dx, cz0 + dz, seed);
      if (cand && cand.ax === bx && cand.eggY === by && cand.az === bz) {
        return cand;
      }
    }
  }
  return null;
}

export function computeSunkenShipLootSeed(bx: number, by: number, bz: number, seed: number): number {
  return (
    (Math.imul(bx, 73856093) ^
      Math.imul(by, 19349663) ^
      Math.imul(bz, 83492791) ^
      Math.imul(seed, 2654435761)) >>>
    0
  );
}

function chunkKey(cx: number, cz: number): number {
  return (cx + 2048) * 4096 + (cz + 2048);
}

type CaveVariant = 'winding_tunnel' | 'deep_chasm' | 'lush_grotto' | 'branching_mine';

interface CaveSpec {
  variant: CaveVariant;
  ex: number;
  ez: number;
  ey: number;
  dirX: number;
  dirZ: number;
  perpX: number;
  perpZ: number;
  steps: number;
  depth: number;
  freq: number;
  amp: number;
  phase: number;
  chamberStep: number;
  chamberBoost: number;
  branchStep: number;
  branchAngle: number;
  hasPool: boolean;
  mossRichness: number;
}

export class VoxelWorld {
  public readonly seed: number;
  public readonly spawnPoint: THREE.Vector3;
  public readonly caveSites: THREE.Vector3[] = [];
  public readonly altarSites: THREE.Vector3[] = [];
  public readonly archipelagoSites: THREE.Vector3[] = [];
  public readonly octopusAltarSites: THREE.Vector3[] = [];
  public readonly torchCoords = new Map<string, THREE.Vector3>();
  private readonly torchAttachDirs = new Map<string, number>(); // 0:floor, 1:+X wall(x-1), 2:-X wall(x+1), 3:+Z wall(z-1), 4:-Z wall(z+1)

  private readonly chunks = new Map<number, ChunkData>();
  private readonly caveSiteKeys = new Set<string>();
  private readonly altarSiteKeys = new Set<string>();
  private readonly archipelagoSiteKeys = new Set<string>();
  private readonly octopusAltarSiteKeys = new Set<string>();
  private readonly spentAltars = new Set<string>();
  private readonly berryRegrowTimers = new Map<string, number>();
  private readonly pendingMeshQueue: number[] = [];
  private readonly pendingMeshSet = new Set<number>();
  private readonly waterPendingSet = new Set<string>();
  private readonly waterPendingQueue: [number, number, number][] = [];
  private waterQueueHead = 0;
  private waterTickAccum = 0;

  private lastChunkKey = -1;
  private lastChunkRef: ChunkData | null = null;
  private lastStreamPcx = Number.NaN;
  private lastStreamPcz = Number.NaN;
  private lastStreamDist = -1;
  private streamingDirty = true;

  private attachedScene: THREE.Scene | null = null;
  private shadowsEnabled = true;
  private leafShadowsEnabled = true;
  private lastShadowPcx = 0;
  private lastShadowPcz = 0;
  private readonly rawTerrainHeightCache = new Map<string, number>();
  private readonly modifiedBlocksMap = new Map<string, number>();
  public onLocalBlockEdit?: (x: number, y: number, z: number, packed: number) => void;
  private readonly farmBlockCoords = new Map<string, number>();
  private readonly fragileIceTimers = new Map<string, number>();
  private farmHydrationAccum = 0;
  private iceFreezeAccum = 0;
  private suppressModTrack = false;

  private opaqueMat: THREE.MeshLambertMaterial;
  private leafMat: THREE.MeshLambertMaterial;
  private transMat: THREE.MeshLambertMaterial;
  private iceMat: THREE.MeshLambertMaterial;
  private waterMat: THREE.MeshLambertMaterial;
  private decoMat: THREE.MeshLambertMaterial;
  private flameMat: THREE.MeshLambertMaterial;
  private violetGlowMat: THREE.MeshLambertMaterial;

  private readonly shaderTime = { value: 0 };
  private readonly shaderSunDir = { value: new THREE.Vector3(0.4, 0.85, -0.3).normalize() };
  private readonly shaderDayFactor = { value: 1.0 };
  private readonly shaderInfFactor = { value: 0.0 };
  private readonly shaderPlayerPos = { value: new THREE.Vector3() };
  private readonly shaderPlayerVel = { value: new THREE.Vector3() };

  constructor(atlasTexture: THREE.Texture, seed = 4242, initialRadius = 5) {
    this.seed = seed | 0;

    this.opaqueMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
    });
    this.opaqueMat.customProgramCacheKey = () => 'dsworld-opaque-v3';
    this.opaqueMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = this.shaderSunDir;
      shader.uniforms.uDayFactor = this.shaderDayFactor;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uSunDir;\nuniform float uDayFactor;\nvarying vec3 vOpaqueTint;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float macroGrain = sin(position.x * 0.23 + position.z * 0.19) * cos(position.z * 0.27 - position.y * 0.15);
          float warmSun = max(dot(normal, uSunDir), 0.0) * uDayFactor;
          vOpaqueTint = (0.94 + 0.06 * macroGrain) * mix(vec3(0.88, 0.91, 0.98), vec3(1.04, 1.01, 0.95), warmSun);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vOpaqueTint;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb *= vOpaqueTint;`,
        );
    };

    this.leafMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      alphaTest: 0.48,
      transparent: false,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    this.leafMat.customProgramCacheKey = () => 'dsworld-leaf-v3';
    this.leafMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.shaderTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float leafPhase = uTime * 1.55 + position.x * 0.55 + position.z * 0.48 + position.y * 0.35;
          transformed.x += sin(leafPhase) * 0.042;
          transformed.z += cos(leafPhase * 0.85) * 0.036;`,
        );
    };

    this.transMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
      vertexColors: true,
    });

    this.iceMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      transparent: true,
      opacity: 0.82,
      side: THREE.FrontSide,
      vertexColors: true,
    });

    this.waterMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    this.waterMat.customProgramCacheKey = () => 'dsworld-water-v6';
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.shaderTime;
      shader.uniforms.uSunDir = this.shaderSunDir;
      shader.uniforms.uDayFactor = this.shaderDayFactor;
      shader.uniforms.uInfFactor = this.shaderInfFactor;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nattribute vec4 aWaterBiome;\nvarying vec3 vWaterWorldPos;\nvarying vec3 vWaterNormal;\nvarying vec3 vWaterToCam;\nvarying vec4 vWaterBiome;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          if (normal.y > 0.5) {
            float waveH = sin(position.x * 1.05 + position.z * 0.42 + uTime * 1.85) * 0.022 + cos(position.z * 1.18 - position.x * 0.36 - uTime * 1.45) * 0.018;
            transformed.y += waveH;
          }
          vWaterWorldPos = transformed;
          vWaterNormal = normal;
          vWaterToCam = cameraPosition - transformed;
          vWaterBiome = aWaterBiome;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nuniform vec3 uSunDir;\nuniform float uDayFactor;\nuniform float uInfFactor;\nvarying vec3 vWaterWorldPos;\nvarying vec3 vWaterNormal;\nvarying vec3 vWaterToCam;\nvarying vec4 vWaterBiome;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 wp = vWaterWorldPos.xz;
          float r1 = sin(wp.x * 0.9 + wp.y * 0.6 + uTime * 1.5);
          float r2 = cos(wp.x * -0.7 + wp.y * 1.0 - uTime * 1.25);
          vec3 wNorm = normalize(vWaterNormal + vec3(r2 * 0.085, 0.0, r1 * 0.085));
          vec3 wView = normalize(vWaterToCam);
          float ndv = 1.0 - clamp(dot(wNorm, wView), 0.0, 1.0);
          float fresnel = ndv * ndv * ndv;
          vec3 wHalf = normalize(uSunDir + wView);
          float hdotn = max(dot(wNorm, wHalf), 0.0);
          float s2 = hdotn * hdotn;
          float s4 = s2 * s2;
          float s16 = s4 * s4 * s4 * s4;
          float spec = clamp(s16 * s16 * (0.10 + 0.38 * uDayFactor), 0.0, 0.28);
          float shimmer = smoothstep(0.68, 0.98, 0.5 + 0.28 * r1 + 0.22 * r2);
          float localInf = clamp(max(vWaterBiome.x, uInfFactor * 0.18), 0.0, 1.0);
          float localOcean = clamp(vWaterBiome.y, 0.0, 1.0);
          float localDepth = clamp(vWaterBiome.z, 0.0, 1.0);
          float localWarm = clamp(vWaterBiome.w, 0.0, 1.0) * (1.0 - localInf);
          vec3 normalShallow = mix(vec3(0.16, 0.58, 0.64), vec3(0.15, 0.68, 0.82), localOcean);
          vec3 normalDeep = mix(vec3(0.06, 0.34, 0.46), vec3(0.03, 0.20, 0.48), localOcean);
          vec3 biomeShallow = mix(normalShallow, vec3(0.28, 0.90, 0.90), localWarm);
          vec3 biomeDeep = mix(normalDeep, vec3(0.10, 0.62, 0.78), localWarm);
          vec3 shallowTint = mix(biomeShallow, vec3(0.35, 0.14, 0.52), localInf * 0.9);
          vec3 deepTint = mix(biomeDeep, vec3(0.15, 0.05, 0.28), localInf * 0.92);
          vec3 warmRefl = mix(vec3(0.45, 0.72, 0.95), vec3(0.56, 0.88, 0.96), localWarm);
          vec3 skyRefl = mix(vec3(0.05, 0.08, 0.14), mix(mix(vec3(0.48, 0.72, 0.86), warmRefl, localOcean), vec3(0.34, 0.18, 0.48), localInf * 0.65), uDayFactor);
          vec3 waterBase = diffuseColor.rgb * mix(shallowTint, deepTint, 0.28 + localDepth * 0.56) * (1.48 + localWarm * 0.14);
          vec3 shimmerCol = mix(mix(vec3(0.12, 0.24, 0.28), mix(vec3(0.12, 0.26, 0.36), vec3(0.22, 0.44, 0.48), localWarm), localOcean), vec3(0.28, 0.12, 0.38), localInf);
          diffuseColor.rgb = mix(waterBase, skyRefl, fresnel * 0.40) + shimmerCol * shimmer * 0.14 + vec3(0.95, 0.92, 0.86) * spec * 0.42;
          diffuseColor.a = clamp(0.70 - localWarm * 0.06 + localDepth * 0.08 + fresnel * 0.16, 0.62, 0.90);`,
        );
    };

    this.decoMat = new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    this.decoMat.customProgramCacheKey = () => 'dsworld-deco-v2';
    this.decoMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.shaderTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aSway;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wPhase = uTime * 2.15 + position.x * 0.85 + position.z * 0.68;
          float wGust = 0.68 + 0.32 * sin(uTime * 0.7 + position.x * 0.15);
          transformed.x += sin(wPhase) * 0.085 * aSway * wGust;
          transformed.z += cos(wPhase * 0.88) * 0.068 * aSway * wGust;`,
        );
    };

    this.flameMat = new THREE.MeshLambertMaterial({
      color: 0xffca6b,
      emissive: 0xff8c22,
      emissiveIntensity: 4.5,
      vertexColors: true,
    });
    this.flameMat.customProgramCacheKey = () => 'dsworld-flame-v5';
    this.flameMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.shaderTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nattribute float aFlameTip;\nvarying vec3 vFlameWorldPos;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float flameTip = clamp(aFlameTip, 0.0, 1.0);
          float fPhase = uTime * 10.5 + position.x * 5.7 + position.z * 6.3;
          float fFlicker = sin(fPhase) * 0.02 + cos(fPhase * 1.73) * 0.012;
          transformed.x += fFlicker * flameTip;
          transformed.z += cos(fPhase * 0.91) * 0.018 * flameTip;
          transformed.y += sin(uTime * 16.0 + position.x * 4.3 + position.z * 3.9) * 0.028 * flameTip;
          vFlameWorldPos = transformed;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nvarying vec3 vFlameWorldPos;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float fPulse = 0.88 + 0.24 * sin(uTime * 15.0 + vFlameWorldPos.x * 7.0 + vFlameWorldPos.z * 6.0);
          totalEmissiveRadiance *= fPulse;`,
        );
    };

    this.violetGlowMat = new THREE.MeshLambertMaterial({
      color: 0xe879f9,
      emissive: 0x9333ea,
      emissiveIntensity: 1.55,
      vertexColors: true,
    });

    // Generate initial chunks around (0, 0) immediately so spawn & nearby world are ready at frame 0
    for (let cx = -initialRadius; cx <= initialRadius; cx++) {
      for (let cz = -initialRadius; cz <= initialRadius; cz++) {
        this.getOrGenerateChunk(cx, cz);
      }
    }

    // Build meshes immediately for inner core (radius <= 3), defer outer ring cleanly
    const immediateBuildR = Math.min(3, initialRadius);
    for (let cx = -immediateBuildR; cx <= immediateBuildR; cx++) {
      for (let cz = -immediateBuildR; cz <= immediateBuildR; cz++) {
        const ch = this.chunks.get(chunkKey(cx, cz));
        if (ch) {
          this.rebuildChunkData(ch);
        }
      }
    }

    // Pick safe dry spawn point near (8, 8)
    let sx = 8;
    let sz = 8;
    for (let r = 0; r <= 12; r++) {
      const candY = this.getSurfaceY(sx + r, sz);
      if (this.getBlock(sx + r, candY, sz) !== BlockId.Water) {
        sx += r;
        break;
      }
    }
    const spawnY = this.getSurfaceY(sx, sz) + 2;
    this.spawnPoint = new THREE.Vector3(sx + 0.5, spawnY, sz + 0.5);
    this.lastShadowPcx = Math.floor(this.spawnPoint.x / CHUNK_SIZE);
    this.lastShadowPcz = Math.floor(this.spawnPoint.z / CHUNK_SIZE);
  }

  public attachToScene(scene: THREE.Scene) {
    this.attachedScene = scene;
    for (const ch of this.chunks.values()) {
      if (ch.meshBuilt && !ch.inScene) {
        scene.add(ch.group);
        ch.inScene = true;
      }
    }
  }

  public tickShaders(
    elapsed: number,
    sunDir: THREE.Vector3,
    dayFactor: number,
    infFactor: number,
    playerPos?: THREE.Vector3,
    playerVel?: THREE.Vector3,
  ) {
    this.shaderTime.value = elapsed;
    this.shaderSunDir.value.copy(sunDir).normalize();
    this.shaderDayFactor.value = dayFactor;
    this.shaderInfFactor.value = infFactor;
    if (playerPos) this.shaderPlayerPos.value.copy(playerPos);
    if (playerVel) this.shaderPlayerVel.value.copy(playerVel);
  }

  public setUnderwater(_underwater: boolean) {
    // waterMat is preconfigured DoubleSide to avoid runtime shader recompilation spikes
  }

  private isChunkWithinShadowRange(cx: number, cz: number): boolean {
    const dx = cx - this.lastShadowPcx;
    const dz = cz - this.lastShadowPcz;
    return dx * dx + dz * dz <= 2;
  }

  private updateChunkShadows(pcx: number, pcz: number) {
    this.lastShadowPcx = pcx;
    this.lastShadowPcz = pcz;
    for (const ch of this.chunks.values()) {
      if (!ch.meshBuilt) continue;
      const nearCast = this.shadowsEnabled && this.isChunkWithinShadowRange(ch.cx, ch.cz);
      for (const child of ch.group.children) {
        if (child instanceof THREE.Mesh) {
          if (child.material === this.opaqueMat) {
            child.castShadow = nearCast;
            child.receiveShadow = this.shadowsEnabled;
          } else if (child.material === this.leafMat) {
            child.castShadow = nearCast && this.leafShadowsEnabled;
            child.receiveShadow = this.shadowsEnabled;
          }
        }
      }
    }
  }

  public setShadowsEnabled(enabled: boolean) {
    if (this.shadowsEnabled === enabled) return;
    this.shadowsEnabled = enabled;
    this.updateChunkShadows(this.lastShadowPcx, this.lastShadowPcz);
  }

  public setLeafShadowsEnabled(enabled: boolean) {
    if (this.leafShadowsEnabled === enabled) return;
    this.leafShadowsEnabled = enabled;
    this.updateChunkShadows(this.lastShadowPcx, this.lastShadowPcz);
  }

  private localIdx(lx: number, y: number, lz: number): number {
    return lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
  }

  public inBounds(x: number, y: number, z: number): boolean {
    return (
      y >= 0 &&
      y < WORLD_HEIGHT &&
      x >= -WORLD_BOUND_LIMIT &&
      x < WORLD_BOUND_LIMIT &&
      z >= -WORLD_BOUND_LIMIT &&
      z < WORLD_BOUND_LIMIT
    );
  }

  private enqueueChunkRebuild(key: number) {
    if (!this.pendingMeshSet.has(key)) {
      this.pendingMeshSet.add(key);
      this.pendingMeshQueue.push(key);
    }
  }

  // Deterministic Infected Forest biome check across larger 300x300 macro cells
  private getInfectedBiomeAt(x: number, z: number): {
    inBiome: boolean;
    factor: number;
    altarCenter: { ax: number; az: number } | null;
  } {
    return computeInfectedBiomeAt(x, z, this.seed);
  }

  public isInfectedAt(x: number, z: number): boolean {
    return this.getInfectedBiomeAt(x, z).inBiome;
  }

  public getInfectedFactor(x: number, z: number): number {
    return this.getInfectedBiomeAt(x, z).factor;
  }

  public isWastelandAt(x: number, z: number): boolean {
    if (this.isInfectedAt(x, z)) return false;
    return computeWastelandBiomeAt(x, z, this.seed).inBiome;
  }

  public getWastelandFactor(x: number, z: number): number {
    if (this.isInfectedAt(x, z)) return 0;
    return computeWastelandBiomeAt(x, z, this.seed).factor;
  }

  public isTundraAt(x: number, z: number): boolean {
    if (this.isInfectedAt(x, z)) return false;
    return computeTundraBiomeAt(x, z, this.seed).inBiome;
  }

  public getTundraFactor(x: number, z: number): number {
    if (this.isInfectedAt(x, z)) return 0;
    return computeTundraBiomeAt(x, z, this.seed).factor;
  }

  public isTaigaAt(x: number, z: number): boolean {
    if (this.isInfectedAt(x, z) || this.isTundraAt(x, z)) return false;
    return computeTaigaBiomeAt(x, z, this.seed).inBiome;
  }

  public getTaigaFactor(x: number, z: number): number {
    if (this.isInfectedAt(x, z)) return 0;
    return computeTaigaBiomeAt(x, z, this.seed).factor;
  }

  public isDesertAt(x: number, z: number): boolean {
    if (
      this.isInfectedAt(x, z) ||
      this.isTundraAt(x, z) ||
      this.isTaigaAt(x, z) ||
      this.isWastelandAt(x, z)
    ) {
      return false;
    }
    return computeDesertBiomeAt(x, z, this.seed).inBiome;
  }

  public getDesertFactor(x: number, z: number): number {
    if (this.isInfectedAt(x, z) || this.isTundraAt(x, z) || this.isTaigaAt(x, z)) return 0;
    return computeDesertBiomeAt(x, z, this.seed).factor;
  }

  public getTigerCaveInfluenceAt(x: number, z: number): {
    cand: TigerCaveCandidate;
    dist: number;
  } | null {
    const CELL = TUNDRA_CELL_SIZE;
    const cellX = Math.floor(x / CELL);
    const cellZ = Math.floor(z / CELL);
    let best: { cand: TigerCaveCandidate; dist: number } | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cand = getTigerCaveCandidate(cellX + dx, cellZ + dz, this.seed);
        if (!cand) continue;
        const d = Math.hypot(x - cand.cx, z - cand.cz);
        if (d <= 12 && (!best || d < best.dist)) {
          best = { cand, dist: d };
        }
      }
    }
    return best;
  }

  public checkTigerCaveSnowBreak(bx: number, by: number, bz: number): TigerCaveCandidate | null {
    const inf = this.getTigerCaveInfluenceAt(bx, bz);
    if (!inf || inf.dist > 9.5) return null;
    if (Math.abs(by - inf.cand.floorY) > 6) return null;
    if (this.isAltarSpent(inf.cand.key)) return null;
    this.markAltarSpent(inf.cand.key);
    return inf.cand;
  }

  public getAmbientTemperatureAt(
    x: number,
    z: number,
    dayFactor: number,
    isRaining: boolean,
    skyLight: number,
  ): number {
    const baseForest = 10 + dayFactor * 8.5 - (isRaining ? 2.5 : 0);
    const tundraF = this.getTundraFactor(x, z);
    const taigaF = Math.max(0, this.getTaigaFactor(x, z) * (1 - tundraF * 0.9));
    const desertF = this.getDesertFactor(x, z);
    const wlF = this.getWastelandFactor(x, z);

    const tundraTemp = -16 + dayFactor * 7 - (isRaining ? 3 : 0);
    const taigaTemp = -3 + dayFactor * 6 - (isRaining ? 3 : 0);
    const desertTemp = 14 + dayFactor * 22.5 - (isRaining ? 2 : 0);
    const wlTemp = 12 + dayFactor * 9 - (isRaining ? 2 : 0);

    const sumW = tundraF + taigaF + desertF + wlF;
    let temp = baseForest;
    if (sumW > 0.01) {
      const normW = Math.min(1, sumW);
      const weighted =
        (tundraF * tundraTemp + taigaF * taigaTemp + desertF * desertTemp + wlF * wlTemp) / sumW;
      temp = baseForest * (1 - normW) + weighted * normW;
    }
    // Underground / cave moderation
    if (skyLight < 0.42) {
      const caveBlend = (0.42 - skyLight) / 0.42;
      temp = temp * (1 - caveBlend * 0.55) + 12 * (caveBlend * 0.55);
    }
    return Math.round(temp * 10) / 10;
  }

  public getArchipelagoAt(x: number, z: number): ArchipelagoHitInfo {
    return computeArchipelagoAt(x, z, this.seed);
  }

  public isOceanCoastAt(x: number, z: number): boolean {
    const continent = this.getContinentAt(x, z);
    return continent >= 0.305 && continent < 0.355;
  }

  public getWarmOceanFactor(x: number, z: number): number {
    if (
      this.getContinentAt(x, z) >= 0.305 ||
      this.isInfectedAt(x, z) ||
      this.isTundraAt(x, z) ||
      this.isTaigaAt(x, z)
    ) {
      return 0;
    }
    return computeWarmOceanFactor(x, z, this.seed);
  }

  public isWarmOceanAt(x: number, z: number): boolean {
    return this.getWarmOceanFactor(x, z) > 0.42;
  }

  public isAltarSpent(key: string): boolean {
    return this.spentAltars.has(key);
  }

  public setSpentAltars(keys: string[]): void {
    this.spentAltars.clear();
    for (const k of keys) {
      if (k) this.spentAltars.add(k);
    }
    for (const key of this.spentAltars) {
      const raw = key.startsWith('crab:')
        ? key.slice(5)
        : key.startsWith('octo:')
        ? key.slice(5)
        : key.startsWith('tiger:')
        ? key.slice(6)
        : key;
      const parts = raw.split(',');
      if (parts.length !== 3) continue;
      const ax = Number(parts[0]) | 0;
      const ay = Number(parts[1]) | 0;
      const az = Number(parts[2]) | 0;
      const ch = this.getChunkFast(Math.floor(ax / CHUNK_SIZE), Math.floor(az / CHUNK_SIZE));
      if (ch) {
        if (key.startsWith('octo:') && ay > 0 && ay < WORLD_HEIGHT) {
          const lx = ax - ch.cx * CHUNK_SIZE;
          const lz = az - ch.cz * CHUNK_SIZE;
          const idx = this.localIdx(lx, ay, lz);
          if (ch.blocks[idx] === BlockId.OctopusEgg) {
            ch.blocks[idx] = BlockId.Water;
            ch.waterLevels[idx] = 8;
          }
        }
        if (ch.meshBuilt) {
          ch.meshDirty = true;
          this.enqueueChunkRebuild(ch.key);
        }
      }
    }
  }

  public markAltarSpent(key: string): void {
    if (this.spentAltars.has(key)) return;
    this.spentAltars.add(key);
    const raw = key.startsWith('crab:')
      ? key.slice(5)
      : key.startsWith('octo:')
      ? key.slice(5)
      : key.startsWith('tiger:')
      ? key.slice(6)
      : key;
    const parts = raw.split(',');
    if (parts.length === 3) {
      const ax = Number(parts[0]) | 0;
      const ay = Number(parts[1]) | 0;
      const az = Number(parts[2]) | 0;
      const ch = this.getChunkFast(Math.floor(ax / CHUNK_SIZE), Math.floor(az / CHUNK_SIZE));
      if (ch) {
        if (key.startsWith('octo:') && ay > 0 && ay < WORLD_HEIGHT) {
          const lx = ax - ch.cx * CHUNK_SIZE;
          const lz = az - ch.cz * CHUNK_SIZE;
          const idx = this.localIdx(lx, ay, lz);
          if (ch.blocks[idx] === BlockId.OctopusEgg) {
            ch.blocks[idx] = BlockId.Water;
            ch.waterLevels[idx] = 8;
          }
        }
        if (ch.meshBuilt) {
          this.rebuildChunkData(ch);
        }
      }
    }
  }

  // Deterministic regional organic pond check (checks 96x96 cells around domain-warped world coord)
  private getPondInfoAt(x: number, z: number): { dist: number } | null {
    const minDist = computePondEdgeAt(x, z, this.seed);
    return minDist < 24.0 ? { dist: minDist } : null;
  }

  private getCampInfluenceAt(x: number, z: number): {
    cx: number;
    cz: number;
    dist: number;
  } | null {
    const CELL = CAMP_CELL_SIZE;
    const cellX = Math.floor(x / CELL);
    const cellZ = Math.floor(z / CELL);
    let best: { cx: number; cz: number; dist: number } | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cand = getSettlementCampCandidate(cellX + dx, cellZ + dz, this.seed);
        if (!cand) continue;
        const d = Math.hypot(x - cand.cx, z - cand.cz);
        if (d <= 14.5 && (!best || d < best.dist)) {
          best = { cx: cand.cx, cz: cand.cz, dist: d };
        }
      }
    }
    const wlCellX = Math.floor(x / WASTELAND_EXTRA_CAMP_CELL);
    const wlCellZ = Math.floor(z / WASTELAND_EXTRA_CAMP_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cand = getWastelandExtraCampCandidate(wlCellX + dx, wlCellZ + dz, this.seed);
        if (!cand) continue;
        const d = Math.hypot(x - cand.cx, z - cand.cz);
        if (d <= 14.5 && (!best || d < best.dist)) {
          best = { cx: cand.cx, cz: cand.cz, dist: d };
        }
      }
    }
    return best;
  }

  public getSlumInfluenceAt(x: number, z: number): {
    cx: number;
    cz: number;
    dist: number;
  } | null {
    const CELL = WASTELAND_CELL_SIZE;
    const cellX = Math.floor(x / CELL);
    const cellZ = Math.floor(z / CELL);
    let best: { cx: number; cz: number; dist: number } | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cand = getSlumTownCandidate(cellX + dx, cellZ + dz, this.seed);
        if (!cand) continue;
        const d = Math.hypot(x - cand.cx, z - cand.cz);
        if (d <= 32.0 && (!best || d < best.dist)) {
          best = { cx: cand.cx, cz: cand.cz, dist: d };
        }
      }
    }
    return best;
  }

  private buildCaveSpec(
    rcx: number,
    rcz: number,
    hx: number,
    hz: number,
    hr: number,
    isOriginCell: boolean,
  ): CaveSpec {
    const variants: CaveVariant[] = [
      'winding_tunnel',
      'deep_chasm',
      'lush_grotto',
      'branching_mine',
    ];
    const variant: CaveVariant = isOriginCell
      ? 'lush_grotto'
      : variants[Math.floor(hash2D(rcx, rcz, this.seed + 414) * variants.length) % variants.length];

    const angle = isOriginCell
      ? Math.PI * 0.96
      : hash2D(rcx, rcz, this.seed + 406) * Math.PI * 2;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const perpX = -dirZ;
    const perpZ = dirX;
    const ex = Math.round(hx - dirX * hr * 0.76);
    const ez = Math.round(hz - dirZ * hr * 0.76);

    const baseSteps = isOriginCell ? 44 : 32 + Math.floor(hash2D(rcx, rcz, this.seed + 407) * 30);
    const steps =
      variant === 'deep_chasm'
        ? baseSteps + 12
        : variant === 'branching_mine'
        ? baseSteps + 8
        : baseSteps;
    const depth =
      variant === 'deep_chasm'
        ? 26 + hash2D(rcx, rcz, this.seed + 408) * 14
        : variant === 'lush_grotto'
        ? 16 + hash2D(rcx, rcz, this.seed + 408) * 10
        : isOriginCell
        ? 18
        : 12 + hash2D(rcx, rcz, this.seed + 408) * 14;
    const freq = 0.14 + hash2D(rcx, rcz, this.seed + 409) * 0.22;
    const amp =
      variant === 'deep_chasm'
        ? 2.2 + hash2D(rcx, rcz, this.seed + 410) * 3.4
        : 1.8 + hash2D(rcx, rcz, this.seed + 410) * 3.6;
    const phase = hash2D(rcx, rcz, this.seed + 411) * Math.PI * 2;
    const chamberStep = Math.floor(steps * (0.45 + hash2D(rcx, rcz, this.seed + 412) * 0.35));
    const chamberBoost =
      variant === 'lush_grotto'
        ? 2.8 + hash2D(rcx, rcz, this.seed + 413) * 2.2
        : variant === 'deep_chasm'
        ? 2.2 + hash2D(rcx, rcz, this.seed + 413) * 2.0
        : 1.4 + hash2D(rcx, rcz, this.seed + 413) * 2.4;
    const branchStep = Math.floor(steps * (0.3 + hash2D(rcx, rcz, this.seed + 415) * 0.35));
    const branchSign = hash2D(rcx, rcz, this.seed + 416) < 0.5 ? 1 : -1;
    const branchAngle = angle + branchSign * (0.75 + hash2D(rcx, rcz, this.seed + 417) * 0.5);

    return {
      variant,
      ex,
      ez,
      ey: 158,
      dirX: dirX * 0.78,
      dirZ: dirZ * 0.78,
      perpX,
      perpZ,
      steps,
      depth,
      freq,
      amp,
      phase,
      chamberStep,
      chamberBoost,
      branchStep,
      branchAngle,
      hasPool: variant === 'lush_grotto' || hash2D(rcx, rcz, this.seed + 418) < 0.3,
      mossRichness: variant === 'lush_grotto' ? 0.38 : 0.16,
    };
  }

  // Deterministic hill check across 80x80 macro cells
  private getHillOffsetAt(x: number, z: number): number {
    return computeHillOffsetAt(x, z, this.seed);
  }

  private getCavesOverlappingChunk(startX: number, startZ: number): CaveSpec[] {
    const CELL = 80;
    const midX = startX + 8;
    const midZ = startZ + 8;
    const cellX = Math.floor(midX / CELL);
    const cellZ = Math.floor(midZ / CELL);
    const caves: CaveSpec[] = [];

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const rcx = cellX + dx;
        const rcz = cellZ + dz;
        const isOriginCell = rcx === 0 && rcz === 0;
        const hasHill = isOriginCell || hash2D(rcx, rcz, this.seed + 401) < 0.72;
        if (!hasHill) continue;

        const hx = isOriginCell
          ? 34
          : rcx * CELL + 22 + hash2D(rcx, rcz, this.seed + 402) * (CELL - 44);
        const hz = isOriginCell
          ? -14
          : rcz * CELL + 22 + hash2D(rcx, rcz, this.seed + 403) * (CELL - 44);
        const hr = isOriginCell ? 18 : 15 + hash2D(rcx, rcz, this.seed + 404) * 6;

        const spec = this.buildCaveSpec(rcx, rcz, hx, hz, hr, isOriginCell);
        const maxReach = spec.steps * 0.95 + 22;
        if (Math.hypot(midX - spec.ex, midZ - spec.ez) <= maxReach) {
          caves.push(spec);
        }
      }
    }
    return caves;
  }

  // Deterministic tree check for world column (tx, tz)
  private isTreeTrunkAt(tx: number, tz: number): number {
    // 5x5 cell spacing check FIRST (rejects 96% of columns immediately in O(1))
    const CELL = 5;
    const gx = Math.floor(tx / CELL);
    const gz = Math.floor(tz / CELL);
    const ox = gx * CELL + 1 + Math.floor(hash2D(gx, gz, this.seed + 701) * 3);
    const oz = gz * CELL + 1 + Math.floor(hash2D(gx, gz, this.seed + 702) * 3);
    if (tx !== ox || tz !== oz) return 0;

    if (hash2D(gx, gz, this.seed + 703) > 0.46) return 0;
    if (Math.hypot(tx - 8, tz - 8) < 6) return 0;

    // Keep Goblin camp & Slums clearings completely free of trees
    const camp = this.getCampInfluenceAt(tx, tz);
    if (camp && camp.dist <= 13.5) return 0;
    const slum = this.getSlumInfluenceAt(tx, tz);
    if (slum && slum.dist <= 30.0) return 0;

    const pond = this.getPondInfoAt(tx, tz);
    if (pond && pond.dist < 5.5) return 0;

    const inf = this.getInfectedBiomeAt(tx, tz);
    if (inf.altarCenter) return 0;

    const tigerCave = this.getTigerCaveInfluenceAt(tx, tz);
    if (tigerCave && tigerCave.dist <= 9.5) return 0;

    if (this.isTundraAt(tx, tz)) {
      return 9 + Math.floor(hash2D(gx, gz, this.seed + 704) * 5); // 9..13 tall spruces
    }
    if (this.isTaigaAt(tx, tz)) {
      const isPine = hash2D(gx, gz, this.seed + 706) < 0.42;
      if (isPine) {
        return 13 + Math.floor(hash2D(gx, gz, this.seed + 707) * 6); // 13..18 tall pines
      }
      return 9 + Math.floor(hash2D(gx, gz, this.seed + 704) * 5); // 9..13 taller spruces
    }

    return 5 + Math.floor(hash2D(gx, gz, this.seed + 704) * 3);
  }

  // Deterministic coastal palm tree check on dry ocean beaches
  private isPalmTrunkAt(tx: number, tz: number): { height: number; leanX: number; leanZ: number } | null {
    const CELL = 9;
    const gx = Math.floor(tx / CELL);
    const gz = Math.floor(tz / CELL);
    const ox = gx * CELL + 2 + Math.floor(hash2D(gx, gz, this.seed + 771) * 5);
    const oz = gz * CELL + 2 + Math.floor(hash2D(gx, gz, this.seed + 772) * 5);
    if (tx !== ox || tz !== oz) return null;
    if (hash2D(gx, gz, this.seed + 773) > 0.56) return null;

    if (Math.hypot(tx - 8, tz - 8) < 12) return null;
    const camp = this.getCampInfluenceAt(tx, tz);
    if (camp && camp.dist <= 13.5) return null;
    const slum = this.getSlumInfluenceAt(tx, tz);
    if (slum && slum.dist <= 30.0) return null;

    const height = 5 + Math.floor(hash2D(gx, gz, this.seed + 774) * 3); // 5..7
    const ang = hash2D(gx, gz, this.seed + 775) * Math.PI * 2;
    const leanX = Math.round(Math.cos(ang));
    const leanZ = Math.round(Math.sin(ang));
    return { height, leanX, leanZ };
  }

  // Deterministic continent/ocean factor (low frequency, keeps spawn on forested land)
  private getContinentAt(x: number, z: number): number {
    return computeContinentAt(x, z, this.seed);
  }

  // Deterministic small meandering rivers across inland terrain
  private getRiverInfoAt(x: number, z: number, spawnDist: number): { edge: number } {
    return { edge: computeRiverEdgeAt(x, z, this.seed, spawnDist) };
  }

  private getRawTerrainHeight(x: number, z: number): number {
    return computeRawTerrainHeight(x, z, this.seed);
  }

  private getBaseSurfaceTop(x: number, z: number): {
    stoneTop: number;
    turfY: number;
    isPondWater: boolean;
    isPondSand: boolean;
    isOceanWater: boolean;
    isWarmOcean: boolean;
    warmOceanFactor: number;
    isOceanCoast: boolean;
    isGravelBed: boolean;
    isRiverWater: boolean;
    hillOffset: number;
    infected: boolean;
    infectedFactor: number;
    wasteland: boolean;
    wastelandFactor: number;
    taiga: boolean;
    taigaFactor: number;
    tundra: boolean;
    tundraFactor: number;
    desert: boolean;
    desertFactor: number;
    isAltarDais: boolean;
    isAltarCenter: boolean;
    inCampClearing: boolean;
    inSlumClearing: boolean;
    inArchipelago: boolean;
    isCrabAltarPad: boolean;
    isCrabAltarCenter: boolean;
  } {
    const n1 = valueNoise2D(x * 0.022, z * 0.022, this.seed + 1);
    const n2 = valueNoise2D(x * 0.058, z * 0.058, this.seed + 2);
    const n3 = valueNoise2D(x * 0.009, z * 0.009, this.seed + 3);
    const ridgeRaw = 1 - Math.abs(valueNoise2D(x * 0.014, z * 0.014, this.seed + 4) * 2 - 1);
    const rawRolling =
      (n1 - 0.28) * 8.2 +
      (n2 - 0.34) * 3.4 +
      (n3 - 0.32) * 9.5 +
      ridgeRaw * ridgeRaw * 6.8;

    const spawnDist = Math.hypot(x - 8, z - 8);
    const spawnFlat = Math.max(0, Math.min(1, (spawnDist - 6) / 10));

    const campInf = this.getCampInfluenceAt(x, z);
    const slumInf = this.getSlumInfluenceAt(x, z);
    const inCampClearing = campInf !== null && campInf.dist <= 13.5;
    const inSlumClearing = slumInf !== null && slumInf.dist <= 38.0;
    const anySettlementClearing = inCampClearing || inSlumClearing;

    const archInfo = computeArchipelagoAt(x, z, this.seed);
    const inArchipelago = archInfo.inArchipelago;
    const isCrabAltarPad = archInfo.isAltarPad;
    const isCrabAltarCenter = archInfo.isAltarCenter;

    const continent = this.getContinentAt(x, z);
    const oceanCoastStart = 0.355;
    const oceanWaterStart = 0.305;
    const isOceanWater = continent < oceanWaterStart;
    const isOceanCoast = !isOceanWater && continent < oceanCoastStart;
    const oceanLandFlat = smoothstep(Math.max(0, Math.min(1, (continent - oceanWaterStart) / 0.145)));

    const infInfo = this.getInfectedBiomeAt(x, z);
    const tundraInfo = infInfo.inBiome
      ? { inBiome: false, factor: 0 }
      : computeTundraBiomeAt(x, z, this.seed);
    const taigaInfo =
      infInfo.inBiome || tundraInfo.inBiome
        ? { inBiome: false, factor: 0 }
        : computeTaigaBiomeAt(x, z, this.seed);
    const wastelandInfo =
      infInfo.inBiome || tundraInfo.inBiome || taigaInfo.inBiome
        ? { inBiome: false, factor: 0 }
        : computeWastelandBiomeAt(x, z, this.seed);
    const rawDesertInfo = computeDesertBiomeAt(x, z, this.seed);
    const nonDesertBiomeFactor = Math.max(
      infInfo.factor,
      tundraInfo.factor,
      taigaInfo.factor,
      wastelandInfo.factor,
    );
    const desertTerrainFactor =
      rawDesertInfo.factor *
      (1 - smoothstep(Math.max(0, Math.min(1, (nonDesertBiomeFactor - 0.08) / 0.24))));
    const desertInfo =
      infInfo.inBiome || tundraInfo.inBiome || taigaInfo.inBiome || wastelandInfo.inBiome
        ? { inBiome: false, factor: desertTerrainFactor }
        : { inBiome: desertTerrainFactor > 0.24, factor: desertTerrainFactor };

    const isAltarCenter =
      infInfo.altarCenter !== null &&
      x === infInfo.altarCenter.ax &&
      z === infInfo.altarCenter.az;
    const isAltarDais =
      infInfo.altarCenter !== null &&
      Math.abs(x - infInfo.altarCenter.ax) <= 2 &&
      Math.abs(z - infInfo.altarCenter.az) <= 2;

    const noisePond = (valueNoise2D(x * 0.14, z * 0.14, this.seed + 7) - 0.5) * 2.2;
    const pond = isAltarDais || isCrabAltarPad || isOceanWater || anySettlementClearing ? null : this.getPondInfoAt(x, z);
    const desertAridity = smoothstep(Math.max(0, Math.min(1, (desertTerrainFactor - 0.08) / 0.34)));
    const pondEdge = (pond ? pond.dist + noisePond : 99) + desertAridity * 28;

    const macroHill = this.getHillOffsetAt(x, z);
    const river =
      isAltarDais || isCrabAltarPad || isOceanWater || anySettlementClearing
        ? { edge: 99 }
        : this.getRiverInfoAt(x, z, spawnDist);
    const riverSpawnGate = Math.max(0, Math.min(1, (spawnDist - 24) / 10));
    const riverEdge = (riverSpawnGate > 0.5 ? river.edge : 99) + desertAridity * 28;

    const waterEdge = Math.min(pondEdge, riverEdge);
    const isPondWater = isOceanWater || waterEdge < 0;
    const isRiverWater = !isOceanWater && riverEdge < 0 && riverEdge <= pondEdge;
    const isPondSand = !isPondWater && (waterEdge < 3.4 || isOceanCoast);
    const pondFlat =
      waterEdge < 18.0
        ? smoothstep(Math.max(0, Math.min(1, (waterEdge - 0.5) / 17.5)))
        : 1.0;

    const shoreEase = Math.min(pondFlat, oceanLandFlat);
    const desertDune =
      desertTerrainFactor > 0.03
        ? Math.sin(x * 0.085 + z * 0.04) * 1.6 * desertTerrainFactor
        : 0;
    let hillOffset = inArchipelago
      ? Math.max(0, Math.min(3, Math.round(rawRolling * 0.18 * oceanLandFlat)))
      : Math.round((rawRolling + macroHill + desertDune) * spawnFlat * shoreEase);
    hillOffset = Math.max(0, Math.min(28, hillOffset));

    let stoneTop = 150 + hillOffset;

    if (infInfo.altarCenter !== null) {
      const aKey = `a:${infInfo.altarCenter.ax},${infInfo.altarCenter.az}`;
      let altarStoneTop = this.rawTerrainHeightCache.get(aKey);
      if (altarStoneTop === undefined) {
        altarStoneTop = Math.max(
          151,
          Math.min(168, this.getRawTerrainHeight(infInfo.altarCenter.ax, infInfo.altarCenter.az)),
        );
        if (this.rawTerrainHeightCache.size > 512) this.rawTerrainHeightCache.clear();
        this.rawTerrainHeightCache.set(aKey, altarStoneTop);
      }
      if (isAltarDais) {
        stoneTop = altarStoneTop;
      } else {
        const dAltar = Math.hypot(x - infInfo.altarCenter.ax, z - infInfo.altarCenter.az);
        if (dAltar < 6.5) {
          const blend = smoothstep(Math.max(0, Math.min(1, (dAltar - 2.6) / 3.9)));
          stoneTop = Math.round(altarStoneTop * (1 - blend) + stoneTop * blend);
        }
      }
    }

    if (slumInf !== null) {
      const sKey = `s:${slumInf.cx},${slumInf.cz}`;
      let slumStoneTop = this.rawTerrainHeightCache.get(sKey);
      if (slumStoneTop === undefined) {
        slumStoneTop = Math.max(
          151,
          Math.min(164, this.getRawTerrainHeight(slumInf.cx, slumInf.cz)),
        );
        if (this.rawTerrainHeightCache.size > 512) this.rawTerrainHeightCache.clear();
        this.rawTerrainHeightCache.set(sKey, slumStoneTop);
      }
      if (slumInf.dist <= 26.5) {
        stoneTop = slumStoneTop;
      } else {
        const blend = smoothstep(Math.max(0, Math.min(1, (slumInf.dist - 26.5) / 5.5)));
        stoneTop = Math.round(slumStoneTop * (1 - blend) + stoneTop * blend);
      }
    } else if (campInf !== null) {
      const cKey = `c:${campInf.cx},${campInf.cz}`;
      let campStoneTop = this.rawTerrainHeightCache.get(cKey);
      if (campStoneTop === undefined) {
        campStoneTop = Math.max(
          150,
          Math.min(162, this.getRawTerrainHeight(campInf.cx, campInf.cz)),
        );
        if (this.rawTerrainHeightCache.size > 512) this.rawTerrainHeightCache.clear();
        this.rawTerrainHeightCache.set(cKey, campStoneTop);
      }
      if (campInf.dist <= 10.5) {
        stoneTop = campStoneTop;
      } else {
        const blend = smoothstep(Math.max(0, Math.min(1, (campInf.dist - 10.5) / 4.0)));
        stoneTop = Math.round(campStoneTop * (1 - blend) + stoneTop * blend);
      }
    }

    if (isOceanWater) {
      const seaNorm = Math.max(0, Math.min(1, (oceanWaterStart - continent) / 0.12));
      const seaShelf =
        seaNorm < 0.08
          ? 0
          : seaNorm < 0.22
          ? Math.round(((seaNorm - 0.08) / 0.14) * 3)
          : 3 + Math.round(Math.pow((seaNorm - 0.22) / 0.78, 0.85) * 14);
      stoneTop = 149 - seaShelf;
    } else if (isCrabAltarPad) {
      stoneTop = 151;
    } else if (waterEdge < 0) {
      const depth =
        waterEdge > -1.8
          ? 0
          : Math.min(5, 1 + Math.round((-waterEdge - 1.8) * 0.65));
      stoneTop = 149 - depth;
    } else if (
      !anySettlementClearing &&
      (waterEdge < 1.35 || (isOceanCoast && continent < oceanWaterStart + 0.015))
    ) {
      stoneTop = 149;
    } else if (!anySettlementClearing && (isOceanCoast || waterEdge < 6.5)) {
      const coastalCap = isOceanCoast
        ? 149 + Math.min(3, Math.floor(Math.max(0, continent - oceanWaterStart) / 0.018))
        : 149 + Math.min(4, Math.floor(Math.max(0, waterEdge) / 1.45));
      stoneTop = Math.min(stoneTop, coastalCap);
    }

    const gravelNoise = valueNoise2D(x * 0.11, z * 0.11, this.seed + 333);
    const isGravelBed =
      (isPondWater && gravelNoise > 0.56) ||
      (isPondSand && waterEdge < 1.3 && gravelNoise > 0.72);

    const warmRaw =
      isOceanWater && !infInfo.inBiome && !tundraInfo.inBiome && !taigaInfo.inBiome && !inArchipelago
        ? computeWarmOceanFactor(x, z, this.seed)
        : 0;
    const isWarmOcean = isOceanWater && warmRaw > 0.42;

    const turfY = stoneTop + 6;
    return {
      stoneTop,
      turfY,
      isPondWater,
      isPondSand,
      isOceanWater,
      isWarmOcean,
      warmOceanFactor: warmRaw,
      isOceanCoast,
      isGravelBed,
      isRiverWater,
      hillOffset,
      infected: infInfo.inBiome && !isOceanWater,
      infectedFactor: infInfo.factor,
      wasteland: wastelandInfo.inBiome && !infInfo.inBiome && !isOceanWater,
      wastelandFactor: infInfo.inBiome ? 0 : wastelandInfo.factor,
      taiga: taigaInfo.inBiome && !infInfo.inBiome && !tundraInfo.inBiome && !isOceanWater,
      taigaFactor: infInfo.inBiome ? 0 : taigaInfo.factor,
      tundra: tundraInfo.inBiome && !infInfo.inBiome && !isOceanWater,
      tundraFactor: infInfo.inBiome ? 0 : tundraInfo.factor,
      desert:
        desertInfo.inBiome &&
        !infInfo.inBiome &&
        !tundraInfo.inBiome &&
        !taigaInfo.inBiome &&
        !wastelandInfo.inBiome &&
        !isOceanWater,
      desertFactor: infInfo.inBiome || tundraInfo.inBiome || taigaInfo.inBiome ? 0 : desertInfo.factor,
      isAltarDais,
      isAltarCenter,
      inCampClearing,
      inSlumClearing,
      inArchipelago,
      isCrabAltarPad,
      isCrabAltarCenter,
    };
  }

  private getOrGenerateChunk(cx: number, cz: number): ChunkData {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const blocks = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
    const waterLevels = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
    const topSkyBlock = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const surfaceTop = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const rng = mulberry32(
      (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ this.seed) >>> 0,
    );

    const caveWallSpots: [number, number, number][] = [];

    const colHasWater = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const colBaseCache = new Array<ReturnType<VoxelWorld['getBaseSurfaceTop']>>(
      CHUNK_SIZE * CHUNK_SIZE,
    );

    // 1. Columns: Bedrock, Stone, Dirt/Sand/Gravel, Turf/InfectedTurf/Water/Ice/Seaweed/ThornySeaweed/BedSkull/Boulder/Altar
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        const colBase = this.getBaseSurfaceTop(x, z);
        const colIdx = lx + lz * CHUNK_SIZE;
        colBaseCache[colIdx] = colBase;
        const {
          stoneTop,
          turfY,
          isPondWater,
          isPondSand,
          isOceanWater,
          isOceanCoast,
          isGravelBed,
          hillOffset,
          infected,
          infectedFactor,
          wasteland,
          wastelandFactor,
          taiga,
          tundra,
          tundraFactor,
          desert,
          isAltarDais,
          isAltarCenter,
          inCampClearing,
          inSlumClearing,
          inArchipelago,
          isCrabAltarPad,
          isCrabAltarCenter,
        } = colBase;

        const coldBiome = tundra || taiga;
        if (isPondWater) colHasWater[colIdx] = 1;
        blocks[this.localIdx(lx, 0, lz)] = BlockId.Bedrock;

        for (let y = 1; y <= stoneTop; y++) {
          blocks[this.localIdx(lx, y, lz)] = BlockId.Stone;
        }

        const dirtBottom = stoneTop + 1;
        const dirtTop = stoneTop + 5;
        const fillId =
          coldBiome
            ? isPondWater && isGravelBed
              ? BlockId.Gravel
              : BlockId.Dirt
            : isPondSand || isPondWater || desert
            ? BlockId.Sand
            : BlockId.Dirt;
        for (let y = dirtBottom; y <= dirtTop; y++) {
          blocks[this.localIdx(lx, y, lz)] = fillId;
        }

        if (isAltarDais) {
          blocks[this.localIdx(lx, turfY, lz)] = BlockId.Cobblestone;
          if (isAltarCenter) {
            blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.Altar;
            const aKey = `${x},${z}`;
            if (!this.altarSiteKeys.has(aKey) && this.altarSites.length < 48) {
              this.altarSiteKeys.add(aKey);
              this.altarSites.push(new THREE.Vector3(x + 0.5, turfY + 1, z + 0.5));
            }
          }
          surfaceTop[colIdx] = isAltarCenter ? turfY + 1 : turfY;
        } else if (isCrabAltarPad) {
          blocks[this.localIdx(lx, turfY, lz)] = BlockId.Sand;
          if (isCrabAltarCenter) {
            blocks[this.localIdx(lx, turfY, lz)] = BlockId.Cobblestone;
            blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.CrabAltarClaw;
            const cKey = `${x},${z}`;
            if (!this.archipelagoSiteKeys.has(cKey) && this.archipelagoSites.length < 32) {
              this.archipelagoSiteKeys.add(cKey);
              this.archipelagoSites.push(new THREE.Vector3(x + 0.5, turfY + 1, z + 0.5));
            }
          }
          surfaceTop[colIdx] = isCrabAltarCenter ? turfY + 1 : turfY;
        } else if (isPondWater) {
          const bedBlock = isGravelBed || coldBiome ? BlockId.Gravel : BlockId.Sand;
          const waterDepth = WATER_LEVEL - dirtTop;
          let kelpTopY = dirtTop;
          let coralBlock: BlockId = BlockId.Air;
          let coralTopY = dirtTop;
          const spawnSkull =
            infected &&
            waterDepth >= 2 &&
            hash2D(x + 19, z - 13, this.seed + 357) < 0.048;

          if (colBase.isWarmOcean && waterDepth >= 3 && !inCampClearing && !inSlumClearing) {
            const coralPatch = valueNoise2D(x * 0.14, z * 0.14, this.seed + 3411);
            const coralRand = hash2D(x + 5, z - 9, this.seed + 3412);
            if (coralPatch > 0.42 && coralRand < 0.28) {
              const palette = [
                BlockId.CoralPink,
                BlockId.CoralCyan,
                BlockId.CoralYellow,
                BlockId.CoralPurple,
                BlockId.CoralOrange,
              ];
              coralBlock = palette[Math.floor(hash2D(x * 3, z * 7, this.seed + 3413) * palette.length) % palette.length];
              const maxCoralH = waterDepth >= 5 && hash2D(x - 3, z + 11, this.seed + 3414) < 0.34 ? 2 : 1;
              coralTopY = dirtTop + maxCoralH;
            }
          }

          if (waterDepth >= 2 && !spawnSkull && coralBlock === BlockId.Air) {
            const kelpCluster = valueNoise2D(x * 0.095, z * 0.095, this.seed + 344);
            const kelpRand = hash2D(x, z, this.seed + 345);
            if (kelpCluster > 0.43 && kelpRand < (isOceanWater ? 0.36 : infected ? 0.25 : 0.22)) {
              const maxKelpH = Math.min(isOceanWater ? 5 : 2, waterDepth - 1);
              const kelpH = 1 + Math.floor(hash2D(x + 11, z - 7, this.seed + 346) * maxKelpH);
              kelpTopY = dirtTop + kelpH;
            }
          }
          const kelpBlock = infected ? BlockId.ThornySeaweed : BlockId.Seaweed;
          for (let y = dirtTop; y <= WATER_LEVEL; y++) {
            const wIdx = this.localIdx(lx, y, lz);
            if (y === dirtTop) {
              blocks[wIdx] = bedBlock;
            } else if (spawnSkull && y === dirtTop + 1 && y < WATER_LEVEL) {
              blocks[wIdx] = BlockId.BedSkull;
              waterLevels[wIdx] = 8;
            } else if (coralBlock !== BlockId.Air && y <= coralTopY && y < WATER_LEVEL) {
              blocks[wIdx] = coralBlock;
              waterLevels[wIdx] = 8;
            } else if (y <= kelpTopY && y < WATER_LEVEL) {
              blocks[wIdx] = kelpBlock;
              waterLevels[wIdx] = 8;
            } else if (y === WATER_LEVEL && coldBiome) {
              blocks[wIdx] = BlockId.Ice;
            } else {
              blocks[wIdx] = BlockId.Water;
              waterLevels[wIdx] = 8;
            }
          }
          // Shallow coastal ocean boulders submerged in water with upper crest emerging (not in cold biomes)
          if (
            isOceanWater &&
            !coldBiome &&
            waterDepth === 1 &&
            !inCampClearing &&
            !inSlumClearing &&
            hash2D(x, z, this.seed + 371) < 0.022
          ) {
            const bIdx = this.localIdx(lx, WATER_LEVEL, lz);
            blocks[bIdx] = BlockId.Boulder;
            waterLevels[bIdx] = 8;
          }
          surfaceTop[colIdx] = WATER_LEVEL;
        } else if (isPondSand) {
          if (coldBiome) {
            if (tundra) {
              blocks[this.localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.TundraTurf;
              if (!isGravelBed && this.isTreeTrunkAt(x, z) === 0) {
                blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
              }
            } else {
              blocks[this.localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.TaigaTurf;
            }
          } else {
            blocks[this.localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.Sand;
            if (
              isOceanCoast &&
              !inCampClearing &&
              !inSlumClearing &&
              !isGravelBed &&
              hash2D(x, z, this.seed + 371) < 0.018 &&
              !this.isPalmTrunkAt(x, z)
            ) {
              blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.Boulder;
            }
          }
          surfaceTop[colIdx] = turfY;
        } else {
          if (hillOffset >= 18 && !inCampClearing && !inSlumClearing && !desert && hash2D(x, z, this.seed + 22) > 0.48) {
            blocks[this.localIdx(lx, turfY, lz)] = BlockId.Stone;
            blocks[this.localIdx(lx, turfY - 1, lz)] = BlockId.Stone;
            if (tundra) {
              blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
            }
          } else {
            const infF = infectedFactor;
            const useInf =
              infF >= 0.36 ||
              (infF > 0.14 && hash2D(x, z, this.seed + 919) < (infF - 0.14) / 0.22);
            const desertEdgeBlend =
              desert ||
              (!infected &&
                !tundra &&
                !taiga &&
                colBase.desertFactor > 0.16 &&
                hash2D(x, z, this.seed + 2319) < (colBase.desertFactor - 0.16) / 0.16);
            if (useInf) {
              blocks[this.localIdx(lx, turfY, lz)] = BlockId.InfectedTurf;
            } else if (desertEdgeBlend) {
              blocks[this.localIdx(lx, turfY, lz)] = BlockId.Sand;
            } else if (tundra) {
              const driftN = valueNoise2D(x * 0.11, z * 0.11, this.seed + 2231);
              if (
                !inCampClearing &&
                !inSlumClearing &&
                driftN > 0.68 - tundraFactor * 0.14 &&
                this.isTreeTrunkAt(x, z) === 0
              ) {
                blocks[this.localIdx(lx, turfY, lz)] = BlockId.SnowBlock;
              } else {
                blocks[this.localIdx(lx, turfY, lz)] = BlockId.TundraTurf;
                if (!inCampClearing && !inSlumClearing && this.isTreeTrunkAt(x, z) === 0) {
                  blocks[this.localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
                }
              }
            } else if (taiga) {
              blocks[this.localIdx(lx, turfY, lz)] = BlockId.TaigaTurf;
            } else if (wasteland) {
              const mudN =
                valueNoise2D(x * 0.13, z * 0.13, this.seed + 1221) * 0.72 +
                valueNoise2D(x * 0.31, z * 0.31, this.seed + 1222) * 0.28;
              const isMudPuddle =
                !inCampClearing &&
                !inSlumClearing &&
                mudN > 0.63 - wastelandFactor * 0.14 &&
                this.isTreeTrunkAt(x, z) === 0;
              blocks[this.localIdx(lx, turfY, lz)] = isMudPuddle ? BlockId.Mud : BlockId.Turf;
            } else {
              blocks[this.localIdx(lx, turfY, lz)] = BlockId.Turf;
            }
          }
          surfaceTop[colIdx] = turfY;
        }
      }
    }

    // Precompute columns near surface water (within 2 blocks horizontally) so caves never breach river/ocean/pond beds
    const colNearWater = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        let nearW = false;
        for (let dx = -2; dx <= 2 && !nearW; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const nlx = lx + dx;
            const nlz = lz + dz;
            if (nlx >= 0 && nlx < CHUNK_SIZE && nlz >= 0 && nlz < CHUNK_SIZE) {
              if (colHasWater[nlx + nlz * CHUNK_SIZE]) {
                nearW = true;
                break;
              }
            } else if (this.getBaseSurfaceTop(startX + lx + dx, startZ + lz + dz).isPondWater) {
              nearW = true;
              break;
            }
          }
        }
        if (nearW) colNearWater[lx + lz * CHUNK_SIZE] = 1;
      }
    }

    // Shallow & mid-depth 3D cavern pockets (protected under surface water)
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        const colIdx = lx + lz * CHUNK_SIZE;
        if (colNearWater[colIdx]) continue;
        const base = colBaseCache[colIdx];
        if (base.isPondWater || base.isPondSand || base.isAltarDais || base.isCrabAltarPad || base.inArchipelago || base.inCampClearing || base.inSlumClearing) {
          continue;
        }
        for (let y = 132; y <= 152; y++) {
          const cv = valueNoise3D(x * 0.092, y * 0.125, z * 0.092, this.seed + 55);
          if (cv > 0.735) {
            blocks[this.localIdx(lx, y, lz)] = BlockId.Air;
            if (caveWallSpots.length < 64 && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1) {
              caveWallSpots.push([lx, y, lz]);
            }
          }
        }
      }
    }

    let lowestCarvedY = 128;

    // 2. Register & carve randomized hillside caves overlapping this chunk (4 distinct cave variants)
    const nearbyCaves = this.getCavesOverlappingChunk(startX, startZ);
    let dominantMossRichness = 0.16;

    const carveTubeSegment = (
      cxC: number,
      cyC: number,
      czC: number,
      rad: number,
      fillWaterBelowY?: number,
    ) => {
      const rCeil = Math.ceil(rad + 1);
      const minBx = Math.max(startX, Math.floor(cxC - rCeil));
      const maxBx = Math.min(startX + CHUNK_SIZE - 1, Math.ceil(cxC + rCeil));
      const minBz = Math.max(startZ, Math.floor(czC - rCeil));
      const maxBz = Math.min(startZ + CHUNK_SIZE - 1, Math.ceil(czC + rCeil));
      if (minBx > maxBx || minBz > maxBz) return;

      for (let bx = minBx; bx <= maxBx; bx++) {
        const lx = bx - startX;
        for (let bz = minBz; bz <= maxBz; bz++) {
          const lz = bz - startZ;
          const nearW = colNearWater[lx + lz * CHUNK_SIZE] === 1;
          const dx = bx - cxC;
          const dz = bz - czC;
          const dySpan = Math.ceil(rad + 1);
          for (let dy = -dySpan; dy <= dySpan; dy++) {
            const by = Math.round(cyC + dy);
            if (by < 90 || by >= WORLD_HEIGHT) continue;
            if (nearW && by >= 126) continue;
            if (dx * dx + (by - cyC) * (by - cyC) * 1.08 + dz * dz <= rad * rad) {
              const idx = this.localIdx(lx, by, lz);
              const cur = blocks[idx];
              if (
                cur !== BlockId.Bedrock &&
                cur !== BlockId.Water &&
                cur !== BlockId.Ice &&
                cur !== BlockId.Altar
              ) {
                if (fillWaterBelowY !== undefined && by <= fillWaterBelowY) {
                  blocks[idx] = BlockId.Water;
                  waterLevels[idx] = 8;
                } else {
                  blocks[idx] = BlockId.Air;
                }
                if (by < lowestCarvedY) lowestCarvedY = by;
              }
            }
          }
        }
      }
      const slx = Math.floor(cxC) - startX;
      const slz = Math.floor(czC) - startZ;
      const sly = Math.max(106, Math.min(172, Math.floor(cyC)));
      if (slx >= 1 && slx < CHUNK_SIZE - 1 && slz >= 1 && slz < CHUNK_SIZE - 1) {
        caveWallSpots.push([slx, sly, slz]);
      }
    };

    for (const cave of nearbyCaves) {
      dominantMossRichness = Math.max(dominantMossRichness, cave.mossRichness);
      const caveKey = `${cave.ex},${cave.ez}`;
      if (!this.caveSiteKeys.has(caveKey) && this.caveSites.length < 64) {
        this.caveSiteKeys.add(caveKey);
        this.caveSites.push(new THREE.Vector3(cave.ex, cave.ey, cave.ez));
      }

      let branchOriginX = cave.ex;
      let branchOriginY = cave.ey;
      let branchOriginZ = cave.ez;

      for (let step = 0; step < cave.steps; step++) {
        const t = step / Math.max(1, cave.steps - 1);
        const lateral = Math.sin(step * cave.freq + cave.phase) * cave.amp;
        const cxC = cave.ex + step * cave.dirX + lateral * cave.perpX;
        const czC = cave.ez + step * cave.dirZ + lateral * cave.perpZ;
        const cyC = cave.ey - t * cave.depth;

        if (step === cave.branchStep) {
          branchOriginX = cxC;
          branchOriginY = cyC;
          branchOriginZ = czC;
        }

        const chamberDist = Math.abs(step - cave.chamberStep);
        const chamberExtra = chamberDist < 6 ? ((6 - chamberDist) / 6) * cave.chamberBoost : 0;
        const baseRad = cave.variant === 'deep_chasm' ? 3.8 : 3.3;
        const rad =
          (step < 5 ? 3.3 : baseRad + Math.sin(step * 0.35 + cave.phase) * 0.75) + chamberExtra;
        const poolFloorY =
          cave.hasPool && chamberDist < 5 ? Math.floor(cyC - rad * 0.58) : undefined;

        carveTubeSegment(cxC, cyC, czC, rad, poolFloorY);
      }

      // Secondary branching gallery for branching_mine / deep_chasm
      if (cave.variant === 'branching_mine' || cave.variant === 'deep_chasm') {
        const bDirX = Math.cos(cave.branchAngle) * 0.78;
        const bDirZ = Math.sin(cave.branchAngle) * 0.78;
        const bPerpX = -bDirZ;
        const bPerpZ = bDirX;
        const bSteps = Math.floor(cave.steps * 0.55);
        for (let bStep = 0; bStep < bSteps; bStep++) {
          const bt = bStep / Math.max(1, bSteps - 1);
          const lat = Math.sin(bStep * 0.22 + cave.phase) * 1.8;
          const bxC = branchOriginX + bStep * bDirX + lat * bPerpX;
          const bzC = branchOriginZ + bStep * bDirZ + lat * bPerpZ;
          const byC = branchOriginY - bt * (cave.depth * 0.42);
          const bRad = 2.6 + (bStep > bSteps - 5 ? 1.1 : 0);
          carveTubeSegment(bxC, byC, bzC, bRad);
        }
      }
    }

    // Also lower shallow 3D cavern pockets slightly so caves connect naturally (skip under surface water)
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        if (colNearWater[lx + lz * CHUNK_SIZE]) continue;
        for (let y = 92; y <= 131; y++) {
          const cv = valueNoise3D(x * 0.085, y * 0.115, z * 0.085, this.seed + 56);
          if (cv > 0.745 && blocks[this.localIdx(lx, y, lz)] === BlockId.Stone) {
            blocks[this.localIdx(lx, y, lz)] = BlockId.Air;
            if (y < lowestCarvedY) lowestCarvedY = y;
            if (caveWallSpots.length < 110 && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1) {
              caveWallSpots.push([lx, y, lz]);
            }
          }
        }
      }
    }

    // 3. Coal & Iron Ore veins inside chunk stone (including deep & cave-wall veins everywhere!)
    const placeLocalVein = (
      sx: number,
      sy: number,
      sz: number,
      ore: BlockId,
      size: number,
      minDepthFromSurface = 0,
    ) => {
      let vx = sx;
      let vy = sy;
      let vz = sz;
      for (let i = 0; i < size; i++) {
        if (
          vx >= 0 &&
          vx < CHUNK_SIZE &&
          vz >= 0 &&
          vz < CHUNK_SIZE &&
          vy >= 2 &&
          vy < WORLD_HEIGHT - 2
        ) {
          const colSurf = surfaceTop[vx + vz * CHUNK_SIZE];
          if (minDepthFromSurface <= 0 || vy <= colSurf - minDepthFromSurface) {
            const idx = this.localIdx(vx, vy, vz);
            if (blocks[idx] === BlockId.Stone) {
              blocks[idx] = ore;
              if (vy < lowestCarvedY) lowestCarvedY = vy;
            }
          }
        }
        const dir = Math.floor(rng() * 6);
        if (dir === 0) vx++;
        else if (dir === 1) vx--;
        else if (dir === 2) vy++;
        else if (dir === 3) vy--;
        else if (dir === 4) vz++;
        else vz--;
      }
    };

    for (let i = 0; i < 24; i++) {
      const lx = Math.floor(rng() * CHUNK_SIZE);
      const lz = Math.floor(rng() * CHUNK_SIZE);
      const ly = 8 + Math.floor(rng() * 149);
      if (blocks[this.localIdx(lx, ly, lz)] === BlockId.Stone) {
        placeLocalVein(lx, ly, lz, BlockId.CoalOre, 4 + Math.floor(rng() * 10));
      }
    }
    for (let i = 0; i < 16; i++) {
      const lx = Math.floor(rng() * CHUNK_SIZE);
      const lz = Math.floor(rng() * CHUNK_SIZE);
      const ly = 8 + Math.floor(rng() * 148);
      if (blocks[this.localIdx(lx, ly, lz)] === BlockId.Stone) {
        placeLocalVein(lx, ly, lz, BlockId.IronOre, 4 + Math.floor(rng() * 7));
      }
    }
    // Sulfur Ore: strictly >40 blocks below surface (y <= surfY - 41)
    for (let i = 0; i < 16; i++) {
      const lx = Math.floor(rng() * CHUNK_SIZE);
      const lz = Math.floor(rng() * CHUNK_SIZE);
      const maxSulfurY = Math.max(8, surfaceTop[lx + lz * CHUNK_SIZE] - 41);
      if (maxSulfurY > 8) {
        const ly = 6 + Math.floor(rng() * (maxSulfurY - 6));
        if (blocks[this.localIdx(lx, ly, lz)] === BlockId.Stone) {
          placeLocalVein(lx, ly, lz, BlockId.SulfurOre, 4 + Math.floor(rng() * 6), 41);
        }
      }
    }

    // Guarantee Coal, Iron & deep Sulfur ore veins intersecting cave walls in cave chunks
    if (caveWallSpots.length > 0) {
      for (let i = 0; i < 12; i++) {
        const [clx, cly, clz] = caveWallSpots[Math.floor(rng() * caveWallSpots.length)];
        const ox = Math.max(0, Math.min(CHUNK_SIZE - 1, clx + Math.floor((rng() - 0.5) * 7)));
        const oz = Math.max(0, Math.min(CHUNK_SIZE - 1, clz + Math.floor((rng() - 0.5) * 7)));
        const oy = Math.max(92, Math.min(163, cly + Math.floor((rng() - 0.5) * 7)));
        const isIron = i % 2 === 1;
        placeLocalVein(ox, oy, oz, isIron ? BlockId.IronOre : BlockId.CoalOre, 6 + Math.floor(rng() * 6));
      }
      const deepCaveSpots = caveWallSpots.filter(([clx, cly, clz]) => cly <= surfaceTop[clx + clz * CHUNK_SIZE] - 41);
      for (let i = 0; i < Math.min(8, deepCaveSpots.length * 2); i++) {
        const [clx, cly, clz] = deepCaveSpots[Math.floor(rng() * deepCaveSpots.length)];
        const ox = Math.max(0, Math.min(CHUNK_SIZE - 1, clx + Math.floor((rng() - 0.5) * 5)));
        const oz = Math.max(0, Math.min(CHUNK_SIZE - 1, clz + Math.floor((rng() - 0.5) * 5)));
        const maxAllowY = surfaceTop[ox + oz * CHUNK_SIZE] - 41;
        const oy = Math.max(90, Math.min(maxAllowY, cly + Math.floor((rng() - 0.5) * 4)));
        if (oy <= maxAllowY) {
          placeLocalVein(ox, oy, oz, BlockId.SulfurOre, 5 + Math.floor(rng() * 5), 41);
        }
      }

      // 3b. Underground Cave Details: Clustered MossyStone & CaveMoss patches + Dripstone
      const scanMinY = Math.max(104, lowestCarvedY - 1);
      const scanMaxY = 166;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = startX + lx;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const z = startZ + lz;
          const surfY = surfaceTop[lx + lz * CHUNK_SIZE];
          const mossCluster = valueNoise2D(x * 0.145, z * 0.145, this.seed + 613);
          const allowMossyStone = mossCluster > 0.62;
          const allowCaveMoss = mossCluster > 0.64;

          for (let y = scanMinY; y <= Math.min(scanMaxY, surfY - 2); y++) {
            const idx = this.localIdx(lx, y, lz);
            const cur = blocks[idx];
            if (cur === BlockId.Stone && allowMossyStone) {
              const adjAir =
                blocks[this.localIdx(lx, y + 1, lz)] === BlockId.Air ||
                blocks[this.localIdx(lx, y - 1, lz)] === BlockId.Air ||
                (lx > 0 && blocks[this.localIdx(lx - 1, y, lz)] === BlockId.Air) ||
                (lx < CHUNK_SIZE - 1 && blocks[this.localIdx(lx + 1, y, lz)] === BlockId.Air) ||
                (lz > 0 && blocks[this.localIdx(lx, y, lz - 1)] === BlockId.Air) ||
                (lz < CHUNK_SIZE - 1 && blocks[this.localIdx(lx, y, lz + 1)] === BlockId.Air);
              if (adjAir && hash2D(x + y * 3, z - y * 5, this.seed + 601) < dominantMossRichness * 0.72) {
                blocks[idx] = BlockId.MossyStone;
              }
            }
          }

          for (let y = scanMinY + 1; y <= Math.min(scanMaxY, surfY - 3); y++) {
            const idx = this.localIdx(lx, y, lz);
            if (blocks[idx] !== BlockId.Air) continue;
            const above = blocks[this.localIdx(lx, y + 1, lz)];
            const below = blocks[this.localIdx(lx, y - 1, lz)];
            const rDeco = hash2D(x * 7 + y, z * 11 - y, this.seed + 607);

            // Ceiling stalactite (needs Air below so passage stays walkable)
            if (
              (above === BlockId.Stone || above === BlockId.MossyStone) &&
              blocks[this.localIdx(lx, y - 1, lz)] === BlockId.Air &&
              blocks[this.localIdx(lx, y - 2, lz)] === BlockId.Air &&
              rDeco < 0.085
            ) {
              blocks[idx] = BlockId.Dripstone;
              if (
                y - 3 > scanMinY &&
                blocks[this.localIdx(lx, y - 3, lz)] === BlockId.Air &&
                rDeco < 0.025
              ) {
                blocks[this.localIdx(lx, y - 1, lz)] = BlockId.Dripstone;
              }
              continue;
            }

            // Floor stalagmite or clustered CaveMoss
            if (
              (below === BlockId.Stone || below === BlockId.MossyStone) &&
              blocks[this.localIdx(lx, y + 1, lz)] === BlockId.Air
            ) {
              if (rDeco > 0.91 && blocks[this.localIdx(lx, y + 2, lz)] === BlockId.Air) {
                blocks[idx] = BlockId.Dripstone;
              } else if (
                allowCaveMoss &&
                rDeco > 0.72 &&
                rDeco <= 0.72 + dominantMossRichness * (below === BlockId.MossyStone ? 0.58 : 0.18)
              ) {
                blocks[idx] = BlockId.CaveMoss;
              }
            }
          }
        }
      }
    } else {
      // Even outside main cave paths, seed shallow veins near y=132..152
      for (let i = 0; i < 6; i++) {
        const lx = Math.floor(rng() * CHUNK_SIZE);
        const lz = Math.floor(rng() * CHUNK_SIZE);
        const ly = 132 + Math.floor(rng() * 20);
        if (blocks[this.localIdx(lx, ly, lz)] === BlockId.Stone) {
          placeLocalVein(lx, ly, lz, i % 2 === 0 ? BlockId.CoalOre : BlockId.IronOre, 5 + Math.floor(rng() * 5));
        }
      }
    }

    // 3b. Deterministic Tiger Caves in Tundra (stone mound sealed with SnowBlock)
    const tcCellX = Math.floor((startX + 8) / TUNDRA_CELL_SIZE);
    const tcCellZ = Math.floor((startZ + 8) / TUNDRA_CELL_SIZE);
    for (let dxC = -1; dxC <= 1; dxC++) {
      for (let dzC = -1; dzC <= 1; dzC++) {
        const cand = getTigerCaveCandidate(tcCellX + dxC, tcCellZ + dzC, this.seed);
        if (!cand) continue;
        if (
          Math.abs(startX + 8 - cand.cx) > 22 ||
          Math.abs(startZ + 8 - cand.cz) > 22
        ) {
          continue;
        }
        const { cx: tcx, cz: tcz, floorY, dirX, dirZ } = cand;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = startX + lx;
          for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const wz = startZ + lz;
            const dx = wx - tcx;
            const dz = wz - tcz;
            const distXZ = Math.hypot(dx, dz);
            if (distXZ > 7.8) continue;
            const forwardProj = dx * dirX + dz * dirZ;
            const sideProj = Math.abs(-dx * dirZ + dz * dirX);

            // Mound shell & hollow den
            for (let y = floorY - 1; y <= floorY + 5; y++) {
              if (y <= 1 || y >= WORLD_HEIGHT - 1) continue;
              const dy = y - (floorY + 1.3);
              const shellR = Math.hypot(dx, dy * 1.18, dz);
              const idx = this.localIdx(lx, y, lz);

              if (y === floorY) {
                if (distXZ <= 5.8) {
                  blocks[idx] =
                    hash2D(wx, wz, this.seed + 2290) < 0.35 ? BlockId.MossyStone : BlockId.Stone;
                }
                continue;
              }

              // Entrance passage facing (dirX, dirZ) sealed with SnowBlock
              if (forwardProj >= 2.2 && forwardProj <= 6.2 && sideProj <= 1.8 && y >= floorY + 1 && y <= floorY + 3) {
                blocks[idx] = forwardProj >= 3.2 && forwardProj <= 5.4 ? BlockId.SnowBlock : BlockId.Air;
                continue;
              }

              if (shellR <= 4.3 && y > floorY) {
                blocks[idx] = BlockId.Air;
              } else if (shellR <= 6.6 && y > floorY) {
                if (y >= floorY + 4 || hash2D(wx + y, wz - y, this.seed + 2292) < 0.38) {
                  blocks[idx] = BlockId.SnowBlock;
                } else {
                  blocks[idx] =
                    hash2D(wx, wz + y, this.seed + 2293) < 0.3 ? BlockId.MossyStone : BlockId.Stone;
                }
              }
            }
          }
        }
      }
    }

    // 4. Deterministic Cross-Chunk Trees (Normal, Infected Forest, Taiga/Tundra Spruce, Wasteland, Desert)
    const placedTreeTrunks = new Set<string>();
    for (let tx = startX - 3; tx < startX + CHUNK_SIZE + 3; tx++) {
      for (let tz = startZ - 3; tz < startZ + CHUNK_SIZE + 3; tz++) {
        const trunkH = this.isTreeTrunkAt(tx, tz);
        if (trunkH === 0) continue;

        const tlx = tx - startX;
        const tlz = tz - startZ;
        const base =
          tlx >= 0 && tlx < CHUNK_SIZE && tlz >= 0 && tlz < CHUNK_SIZE
            ? colBaseCache[tlx + tlz * CHUNK_SIZE]
            : this.getBaseSurfaceTop(tx, tz);
        if (
          base.isPondWater ||
          base.isPondSand ||
          base.hillOffset >= 18 ||
          base.isAltarDais ||
          base.inCampClearing ||
          base.inSlumClearing
        ) {
          continue;
        }
        if (base.desert && hash2D(tx, tz, this.seed + 2390) >= 0.085) {
          continue;
        }
        const ty = base.turfY;
        if (valueNoise3D(tx * 0.092, (ty - 1) * 0.125, tz * 0.092, this.seed + 55) > 0.735) {
          continue;
        }
        const isPine =
          !base.infected &&
          !base.wasteland &&
          !base.desert &&
          !base.tundra &&
          base.taiga &&
          hash2D(Math.floor(tx / 5), Math.floor(tz / 5), this.seed + 706) < 0.42;
        const isSpruce =
          !base.infected &&
          !base.wasteland &&
          !base.desert &&
          !isPine &&
          (base.taiga || base.tundra);
        const isDryBranchy = base.wasteland || base.desert;
        const primaryLogBlock = base.infected
          ? BlockId.InfectedWoodLog
          : isDryBranchy
          ? BlockId.WastelandLog
          : isPine
          ? BlockId.PineLog
          : isSpruce
          ? BlockId.SpruceLog
          : BlockId.WoodLog;
        const leafBlock = base.infected
          ? BlockId.InfectedLeaves
          : isPine
          ? BlockId.PineLeaves
          : isSpruce
          ? BlockId.SpruceLeaves
          : BlockId.Leaves;
        const effTrunkH = isDryBranchy
          ? 3 + (hash2D(tx, tz, this.seed + 1275) < 0.5 ? 0 : 1)
          : trunkH;

        const pickSpruceLogAtY = (h: number): BlockId => {
          if (!base.taiga) return BlockId.SpruceLog;
          const mossChance = h <= 2 ? 0.56 : 0.28;
          return hash2D(tx + h * 7, tz - h * 5, this.seed + 2145) < mossChance
            ? BlockId.MossySpruceLog
            : BlockId.SpruceLog;
        };

        let trunkValid = true;
        if (
          tx >= startX &&
          tx < startX + CHUNK_SIZE &&
          tz >= startZ &&
          tz < startZ + CHUNK_SIZE
        ) {
          const tlx = tx - startX;
          const tlz = tz - startZ;
          const ground = blocks[this.localIdx(tlx, ty, tlz)];
          if (
            ground === BlockId.Turf ||
            ground === BlockId.InfectedTurf ||
            ground === BlockId.TaigaTurf ||
            ground === BlockId.TundraTurf ||
            ground === BlockId.Sand ||
            ground === BlockId.SnowBlock
          ) {
            if (blocks[this.localIdx(tlx, ty + 1, tlz)] === BlockId.SnowLayer) {
              blocks[this.localIdx(tlx, ty + 1, tlz)] = BlockId.Air;
            }
            for (let h = 1; h <= effTrunkH; h++) {
              blocks[this.localIdx(tlx, ty + h, tlz)] = isSpruce
                ? pickSpruceLogAtY(h)
                : primaryLogBlock;
            }
            placedTreeTrunks.add(`${tx},${tz}`);
          } else {
            trunkValid = false;
          }
        } else {
          const nCx = Math.floor(tx / CHUNK_SIZE);
          const nCz = Math.floor(tz / CHUNK_SIZE);
          const nChunk = this.getChunkFast(nCx, nCz);
          if (nChunk) {
            const nlx = tx - nCx * CHUNK_SIZE;
            const nlz = tz - nCz * CHUNK_SIZE;
            const b1 = nChunk.blocks[this.localIdx(nlx, ty + 1, nlz)];
            const validNeighbor = isSpruce
              ? b1 === BlockId.SpruceLog || b1 === BlockId.MossySpruceLog
              : b1 === primaryLogBlock;
            if (!validNeighbor) {
              trunkValid = false;
            }
          }
        }
        if (!trunkValid) continue;

        if (isDryBranchy) {
          const branchDirs: [number, number][] = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          const setWlInChunk = (wx: number, wy: number, wz: number) => {
            if (
              wx < startX ||
              wx >= startX + CHUNK_SIZE ||
              wz < startZ ||
              wz >= startZ + CHUNK_SIZE ||
              wy <= 0 ||
              wy >= WORLD_HEIGHT - 1
            ) {
              return;
            }
            const bIdx = this.localIdx(wx - startX, wy, wz - startZ);
            if (blocks[bIdx] === BlockId.Air) {
              blocks[bIdx] = BlockId.WastelandLog;
            }
          };
          const bCount = 3 + Math.floor(hash2D(tx, tz, this.seed + 1277) * 2);
          const startDir = Math.floor(hash2D(tx + 3, tz - 5, this.seed + 1278) * 4);
          for (let bi = 0; bi < bCount; bi++) {
            const dirIdx = (startDir + bi) % 4;
            const [bdx, bdz] = branchDirs[dirIdx];
            const baseBy = ty + Math.max(2, effTrunkH - (bi % 2));
            setWlInChunk(tx + bdx, baseBy, tz + bdz);
            if (hash2D(tx + bi * 7, tz - bi * 3, this.seed + 1279) < 0.72) {
              // Orthogonal upward elbow + tip so no branch block ever floats diagonally
              setWlInChunk(tx + bdx, baseBy + 1, tz + bdz);
              setWlInChunk(tx + bdx * 2, baseBy + 1, tz + bdz * 2);
            }
          }
          const [topDx, topDz] = branchDirs[(startDir + 1) % 4];
          setWlInChunk(tx + topDx, ty + effTrunkH, tz + topDz);
          setWlInChunk(tx + topDx, ty + effTrunkH + 1, tz + topDz);
        } else if (isPine) {
          // Tall Taiga Pine with high flat-tiered umbrella pine crown
          const setPineLeaf = (wx: number, wy: number, wz: number) => {
            if (
              wx < startX ||
              wx >= startX + CHUNK_SIZE ||
              wz < startZ ||
              wz >= startZ + CHUNK_SIZE ||
              wy <= 0 ||
              wy >= WORLD_HEIGHT - 1
            ) {
              return;
            }
            const idx = this.localIdx(wx - startX, wy, wz - startZ);
            if (blocks[idx] === BlockId.Air || blocks[idx] === BlockId.SnowLayer) {
              blocks[idx] = BlockId.PineLeaves;
            }
          };
          const topY = ty + effTrunkH;
          for (let ly = topY - 4; ly <= topY + 2; ly++) {
            const rel = ly - topY;
            const rad =
              rel === 2
                ? 1
                : rel === 1
                ? 2
                : rel === 0
                ? 3
                : rel === -1
                ? 1
                : rel === -2
                ? 2
                : rel === -3
                ? 3
                : 1;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx === 0 && dz === 0 && ly <= topY) continue;
                if (dx * dx + dz * dz > rad * rad + (rad >= 3 ? 1 : 0)) continue;
                setPineLeaf(tx + dx, ly, tz + dz);
              }
            }
          }
        } else if (isSpruce) {
          // Conical multi-tier spruce crown (taller & denser in both Taiga and Tundra)
          const setSpruceLeaf = (wx: number, wy: number, wz: number) => {
            if (
              wx < startX ||
              wx >= startX + CHUNK_SIZE ||
              wz < startZ ||
              wz >= startZ + CHUNK_SIZE ||
              wy <= 0 ||
              wy >= WORLD_HEIGHT - 1
            ) {
              return;
            }
            const idx = this.localIdx(wx - startX, wy, wz - startZ);
            if (blocks[idx] === BlockId.Air || blocks[idx] === BlockId.SnowLayer) {
              blocks[idx] = BlockId.SpruceLeaves;
            }
          };
          const startCrownY = ty + 2 + (base.tundra ? 1 : 0);
          const topY = ty + effTrunkH;
          for (let ly = startCrownY; ly <= topY + 2; ly++) {
            const distFromApex = topY + 2 - ly;
            let rad = 0;
            if (distFromApex === 0) rad = 0;
            else if (distFromApex <= 2) rad = 1;
            else if (distFromApex % 2 === 1) rad = distFromApex >= 5 ? 3 : 2;
            else rad = base.taiga && distFromApex >= 4 ? 2 : 1;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx === 0 && dz === 0 && ly <= topY) continue;
                if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad >= 2) continue;
                if (rad === 3 && Math.abs(dx) + Math.abs(dz) > (base.taiga ? 4 : 3)) continue;
                setSpruceLeaf(tx + dx, ly, tz + dz);
              }
            }
          }
        } else {
          // Canopy leaves intersecting this chunk
          const crownBase = ty + trunkH - 1;
          for (let dy = 0; dy <= 3; dy++) {
            const rad = dy === 3 ? 1 : 2;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx === 0 && dz === 0 && dy <= 1) continue;
                if (
                  Math.abs(dx) === rad &&
                  Math.abs(dz) === rad &&
                  (dy === 0 || hash2D(tx + dx, tz + dz + dy, this.seed + 711) < 0.6)
                ) {
                  continue;
                }
                const lxWorld = tx + dx;
                const lzWorld = tz + dz;
                if (
                  lxWorld < startX ||
                  lxWorld >= startX + CHUNK_SIZE ||
                  lzWorld < startZ ||
                  lzWorld >= startZ + CHUNK_SIZE
                ) {
                  continue;
                }
                const ly = crownBase + dy;
                if (ly <= 0 || ly >= WORLD_HEIGHT - 1) continue;
                const llx = lxWorld - startX;
                const llz = lzWorld - startZ;
                const idx = this.localIdx(llx, ly, llz);
                if (blocks[idx] === BlockId.Air) {
                  blocks[idx] = leafBlock;
                }
              }
            }
          }
        }
      }
    }

    // 4a. Deterministic Cross-Chunk Coastal Palm Trees with Coconuts (only warm coasts/archipelago)
    for (let px = startX - 4; px < startX + CHUNK_SIZE + 4; px++) {
      for (let pz = startZ - 4; pz < startZ + CHUNK_SIZE + 4; pz++) {
        const palm = this.isPalmTrunkAt(px, pz);
        if (!palm) continue;
        const plx = px - startX;
        const plz = pz - startZ;
        const base =
          plx >= 0 && plx < CHUNK_SIZE && plz >= 0 && plz < CHUNK_SIZE
            ? colBaseCache[plx + plz * CHUNK_SIZE]
            : this.getBaseSurfaceTop(px, pz);
        if (
          (!base.isOceanCoast && !base.inArchipelago) ||
          base.isPondWater ||
          base.infected ||
          base.wasteland ||
          base.tundra ||
          base.taiga ||
          base.inCampClearing ||
          base.inSlumClearing ||
          base.isCrabAltarPad
        ) {
          continue;
        }
        const ty = base.turfY;
        const { height, leanX, leanZ } = palm;

        // Helper to set a block inside this chunk if in bounds
        const setInChunkIfAir = (wx: number, wy: number, wz: number, id: BlockId) => {
          if (
            wx < startX ||
            wx >= startX + CHUNK_SIZE ||
            wz < startZ ||
            wz >= startZ + CHUNK_SIZE ||
            wy <= 0 ||
            wy >= WORLD_HEIGHT - 1
          ) {
            return;
          }
          const lx = wx - startX;
          const lz = wz - startZ;
          const idx = this.localIdx(lx, wy, lz);
          if (blocks[idx] === BlockId.Air) blocks[idx] = id;
        };

        // Curved trunk steps
        for (let h = 1; h <= height; h++) {
          const shift = h >= Math.floor(height * 0.72) ? 2 : h >= Math.floor(height * 0.4) ? 1 : 0;
          setInChunkIfAir(px + leanX * shift, ty + h, pz + leanZ * shift, BlockId.PalmLog);
        }

        const topX = px + leanX * 2;
        const topZ = pz + leanZ * 2;
        const topY = ty + height;

        // Crown center cap + 4 arched frond ribs
        setInChunkIfAir(topX, topY + 1, topZ, BlockId.PalmLeaves);
        const frondDirs: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [fdx, fdz] of frondDirs) {
          setInChunkIfAir(topX + fdx, topY + 1, topZ + fdz, BlockId.PalmLeaves);
          setInChunkIfAir(topX + fdx * 2, topY + 1, topZ + fdz * 2, BlockId.PalmLeaves);
          setInChunkIfAir(topX + fdx * 2, topY, topZ + fdz * 2, BlockId.PalmLeaves);
          setInChunkIfAir(topX + fdx * 3, topY, topZ + fdz * 3, BlockId.PalmLeaves);
        }
        // Diagonal crown fill
        for (const [ddx, ddz] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const) {
          setInChunkIfAir(topX + ddx, topY + 1, topZ + ddz, BlockId.PalmLeaves);
        }

        // 0..2 Coconuts hanging right under the palm crown
        const cocoCount = Math.floor(hash2D(px, pz, this.seed + 779) * 3); // 0, 1, or 2
        const cocoOffsets: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (let c = 0; c < cocoCount; c++) {
          const pick = (Math.floor(hash2D(px + c * 5, pz - c * 7, this.seed + 781) * 4) + c) % 4;
          const [cdx, cdz] = cocoOffsets[pick];
          setInChunkIfAir(topX + cdx, topY, topZ + cdz, BlockId.CoconutCluster);
        }
      }
    }

    // 4b. Deterministic Cross-Chunk Fallen Trees (lying logs & occasional stumps in the forest)
    const FALLEN_CELL = 18;
    const minFCX = Math.floor((startX - 6) / FALLEN_CELL);
    const maxFCX = Math.floor((startX + CHUNK_SIZE + 6) / FALLEN_CELL);
    const minFCZ = Math.floor((startZ - 6) / FALLEN_CELL);
    const maxFCZ = Math.floor((startZ + CHUNK_SIZE + 6) / FALLEN_CELL);
    for (let fcx = minFCX; fcx <= maxFCX; fcx++) {
      for (let fcz = minFCZ; fcz <= maxFCZ; fcz++) {
        if (hash2D(fcx, fcz, this.seed + 751) >= 0.48) continue;
        const fx = fcx * FALLEN_CELL + 3 + Math.floor(hash2D(fcx, fcz, this.seed + 752) * (FALLEN_CELL - 8));
        const fz = fcz * FALLEN_CELL + 3 + Math.floor(hash2D(fcx, fcz, this.seed + 753) * (FALLEN_CELL - 8));
        if (Math.hypot(fx - 8, fz - 8) < 10) continue;

        const flx = fx - startX;
        const flz = fz - startZ;
        const baseOrigin =
          flx >= 0 && flx < CHUNK_SIZE && flz >= 0 && flz < CHUNK_SIZE
            ? colBaseCache[flx + flz * CHUNK_SIZE]
            : this.getBaseSurfaceTop(fx, fz);
        if (
          baseOrigin.isPondWater ||
          baseOrigin.isPondSand ||
          baseOrigin.isAltarDais ||
          baseOrigin.inCampClearing ||
          baseOrigin.inSlumClearing ||
          baseOrigin.hillOffset >= 16
        ) {
          continue;
        }

        const alongX = hash2D(fcx, fcz, this.seed + 754) < 0.5;
        const dxStep = alongX ? 1 : 0;
        const dzStep = alongX ? 0 : 1;
        const len = 3 + Math.floor(hash2D(fcx, fcz, this.seed + 755) * 3); // 3..5 blocks

        let validSpan = true;
        const spanCols: {
          wx: number;
          wz: number;
          ty: number;
          infected: boolean;
          wasteland: boolean;
          taiga: boolean;
          tundra: boolean;
        }[] = [];
        for (let i = 0; i < len; i++) {
          const wx = fx + dxStep * i;
          const wz = fz + dzStep * i;
          if (this.isTreeTrunkAt(wx, wz) > 0) {
            validSpan = false;
            break;
          }
          const wlx = wx - startX;
          const wlz = wz - startZ;
          const colBase =
            i === 0
              ? baseOrigin
              : wlx >= 0 && wlx < CHUNK_SIZE && wlz >= 0 && wlz < CHUNK_SIZE
              ? colBaseCache[wlx + wlz * CHUNK_SIZE]
              : this.getBaseSurfaceTop(wx, wz);
          if (
            colBase.isPondWater ||
            colBase.isPondSand ||
            colBase.isAltarDais ||
            colBase.desert ||
            Math.abs(colBase.turfY - baseOrigin.turfY) > 1
          ) {
            validSpan = false;
            break;
          }
          spanCols.push({
            wx,
            wz,
            ty: colBase.turfY,
            infected: colBase.infected,
            wasteland: colBase.wasteland,
            taiga: colBase.taiga,
            tundra: colBase.tundra,
          });
        }
        if (!validSpan) continue;

        // Place lying log blocks inside this chunk
        for (const sc of spanCols) {
          if (
            sc.wx >= startX &&
            sc.wx < startX + CHUNK_SIZE &&
            sc.wz >= startZ &&
            sc.wz < startZ + CHUNK_SIZE
          ) {
            const lx = sc.wx - startX;
            const lz = sc.wz - startZ;
            const ground = blocks[this.localIdx(lx, sc.ty, lz)];
            if (
              ground === BlockId.Turf ||
              ground === BlockId.InfectedTurf ||
              ground === BlockId.TaigaTurf ||
              ground === BlockId.TundraTurf
            ) {
              const mossyFall =
                sc.taiga && hash2D(sc.wx, sc.wz, this.seed + 2161) < 0.62;
              const logId = sc.infected
                ? alongX
                  ? BlockId.InfectedWoodLogX
                  : BlockId.InfectedWoodLogZ
                : sc.taiga || sc.tundra
                ? mossyFall
                  ? alongX
                    ? BlockId.MossySpruceLogX
                    : BlockId.MossySpruceLogZ
                  : alongX
                  ? BlockId.SpruceLogX
                  : BlockId.SpruceLogZ
                : alongX
                ? BlockId.WoodLogX
                : BlockId.WoodLogZ;
              const idx = this.localIdx(lx, sc.ty + 1, lz);
              const cur = blocks[idx];
              if (cur === BlockId.Air || cur === BlockId.SnowLayer) {
                blocks[idx] = logId;
              }
              // Optional mushroom beside fallen log (Wasteland: ONLY poisonous; Taiga: both edible & poisonous)
              const mx = sc.wx + (alongX ? 0 : 1);
              const mz = sc.wz + (alongX ? 1 : 0);
              if (
                mx >= startX &&
                mx < startX + CHUNK_SIZE &&
                mz >= startZ &&
                mz < startZ + CHUNK_SIZE &&
                hash2D(mx, mz, this.seed + 759) < 0.28
              ) {
                const mlx = mx - startX;
                const mlz = mz - startZ;
                const mTy = surfaceTop[mlx + mlz * CHUNK_SIZE];
                const mGround = blocks[this.localIdx(mlx, mTy, mlz)];
                if (
                  (mGround === BlockId.Turf ||
                    mGround === BlockId.InfectedTurf ||
                    mGround === BlockId.TaigaTurf) &&
                  blocks[this.localIdx(mlx, mTy + 1, mlz)] === BlockId.Air
                ) {
                  const taigaPoison =
                    sc.taiga && hash2D(mx + 3, mz - 3, this.seed + 762) < 0.42;
                  blocks[this.localIdx(mlx, mTy + 1, mlz)] = sc.infected
                    ? BlockId.InfectedMushroom
                    : sc.wasteland || taigaPoison
                    ? BlockId.PoisonMushroom
                    : BlockId.EdibleMushroom;
                }
              }
            }
          }
        }

        // Optional single-block stump 2 blocks behind the fallen log
        if (hash2D(fcx, fcz, this.seed + 756) < 0.45) {
          const sx = fx - dxStep * 2;
          const sz = fz - dzStep * 2;
          if (
            sx >= startX &&
            sx < startX + CHUNK_SIZE &&
            sz >= startZ &&
            sz < startZ + CHUNK_SIZE &&
            this.isTreeTrunkAt(sx, sz) === 0
          ) {
            const sLx = sx - startX;
            const sLz = sz - startZ;
            const sTy = surfaceTop[sLx + sLz * CHUNK_SIZE];
            const sGround = blocks[this.localIdx(sLx, sTy, sLz)];
            if (
              (sGround === BlockId.Turf ||
                sGround === BlockId.InfectedTurf ||
                sGround === BlockId.TaigaTurf ||
                sGround === BlockId.TundraTurf) &&
              (blocks[this.localIdx(sLx, sTy + 1, sLz)] === BlockId.Air ||
                blocks[this.localIdx(sLx, sTy + 1, sLz)] === BlockId.SnowLayer)
            ) {
              blocks[this.localIdx(sLx, sTy + 1, sLz)] =
                sGround === BlockId.InfectedTurf
                  ? BlockId.InfectedWoodLog
                  : sGround === BlockId.TaigaTurf
                  ? BlockId.MossySpruceLog
                  : sGround === BlockId.TundraTurf
                  ? BlockId.SpruceLog
                  : BlockId.WoodLog;
            }
          }
        }
      }
    }

    // 5. Forest, Taiga, Tundra, Desert & Island Surface Flora
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        const ty = surfaceTop[lx + lz * CHUNK_SIZE];
        const topGround = blocks[this.localIdx(lx, ty, lz)];
        if (
          topGround !== BlockId.Turf &&
          topGround !== BlockId.TaigaTurf &&
          topGround !== BlockId.TundraTurf &&
          topGround !== BlockId.InfectedTurf &&
          topGround !== BlockId.Sand &&
          topGround !== BlockId.Mud
        ) {
          continue;
        }
        const aboveCur = blocks[this.localIdx(lx, ty + 1, lz)];
        if (aboveCur !== BlockId.Air && aboveCur !== BlockId.SnowLayer) continue;

        const r = hash2D(x, z, this.seed + 801);
        const grassPatch = valueNoise2D(x * 0.13, z * 0.13, this.seed + 809);
        const archHit = topGround !== BlockId.InfectedTurf ? computeArchipelagoAt(x, z, this.seed) : null;

        if (topGround === BlockId.Sand) {
          const desertHit = computeDesertBiomeAt(x, z, this.seed);
          if (desertHit.inBiome && !this.getSlumInfluenceAt(x, z) && !this.getCampInfluenceAt(x, z)) {
            if (desertHit.factor < 0.44) {
              const thornCluster = valueNoise2D(x * 0.145, z * 0.145, this.seed + 2391);
              if (thornCluster > 0.62 && hash2D(x, z, this.seed + 2392) < 0.34) {
                blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.ThornyBush;
                continue;
              }
            }
            // Sparse cacti on flat sandy ground so they never hang off cliffs
            const cCell = 10;
            const cgx = Math.floor(x / cCell);
            const cgz = Math.floor(z / cCell);
            const cox = cgx * cCell + 2 + Math.floor(hash2D(cgx, cgz, this.seed + 2371) * 6);
            const coz = cgz * cCell + 2 + Math.floor(hash2D(cgx, cgz, this.seed + 2372) * 6);
            if (x === cox && z === coz && hash2D(cgx, cgz, this.seed + 2373) < 0.36) {
              let flatBase = true;
              for (const [sdx, sdz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const nSurf = this.getBaseSurfaceTop(x + sdx, z + sdz);
                if (nSurf.isPondWater || Math.abs(nSurf.turfY - ty) > 1) {
                  flatBase = false;
                  break;
                }
              }
              if (flatBase) {
                const cHeight = 2 + (hash2D(cgx, cgz, this.seed + 2374) < 0.45 ? 1 : 0);
                for (let ch = 1; ch <= cHeight; ch++) {
                  if (ty + ch < WORLD_HEIGHT - 1) {
                    blocks[this.localIdx(lx, ty + ch, lz)] = BlockId.Cactus;
                  }
                }
                if (
                  ty + cHeight + 1 < WORLD_HEIGHT - 1 &&
                  hash2D(cgx, cgz, this.seed + 2375) < 0.44
                ) {
                  blocks[this.localIdx(lx, ty + cHeight + 1, lz)] = BlockId.CactusFruit;
                }
              }
            }
          } else if (archHit?.inArchipelago && !archHit.isAltarPad && r < 0.036) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
          } else if (!desertHit.inBiome && r < 0.0022 && hash2D(x + 7, z - 3, this.seed + 811) < 0.45) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
          }
          continue;
        }

        const campInfHere = this.getCampInfluenceAt(x, z);
        const slumInfHere = this.getSlumInfluenceAt(x, z);
        const insideCampPad = campInfHere !== null && campInfHere.dist <= 6.8;
        const insideSlumPad = slumInfHere !== null && slumInfHere.dist <= 16.0;

        if (topGround === BlockId.TundraTurf) {
          if (!insideCampPad && aboveCur === BlockId.Air && r < 0.04) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
          }
          continue;
        }

        if (topGround === BlockId.TaigaTurf) {
          if (insideCampPad) {
            if (r < 0.09) blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
            continue;
          }
          const bbCluster = valueNoise2D(x * 0.14, z * 0.14, this.seed + 2191);
          if (
            !campInfHere &&
            bbCluster > 0.6 &&
            hash2D(x, z, this.seed + 2192) < 0.36
          ) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.BlackberryBushRipe;
          } else if (r < 0.0022) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.BerryBushRipe;
          } else if (r < 0.0068) {
            const isPoison = hash2D(x, z, this.seed + 2194) < 0.45;
            blocks[this.localIdx(lx, ty + 1, lz)] = isPoison
              ? BlockId.PoisonMushroom
              : BlockId.EdibleMushroom;
          } else if (r < 0.19 + grassPatch * 0.1) {
            const isLong =
              hash2D(x, z, this.seed + 803) < 0.22 &&
              blocks[this.localIdx(lx, ty + 2, lz)] === BlockId.Air;
            blocks[this.localIdx(lx, ty + 1, lz)] = isLong
              ? BlockId.LongGrass
              : BlockId.TallGrass;
          }
          continue;
        }

        if (topGround === BlockId.InfectedTurf) {
          if (r < 0.005) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.InfectedMushroom;
          } else if (r < 0.017) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.WildFlower;
          } else if (r < 0.18 + grassPatch * 0.09) {
            const isLong =
              hash2D(x, z, this.seed + 803) < 0.26 &&
              blocks[this.localIdx(lx, ty + 2, lz)] === BlockId.Air;
            blocks[this.localIdx(lx, ty + 1, lz)] = isLong
              ? BlockId.LongGrass
              : BlockId.TallGrass;
          }
        } else if (computeWastelandBiomeAt(x, z, this.seed).inBiome) {
          const thornCluster = valueNoise2D(x * 0.145, z * 0.145, this.seed + 1291);
          if (
            !slumInfHere &&
            !campInfHere &&
            thornCluster > 0.61 &&
            hash2D(x, z, this.seed + 1292) < 0.44
          ) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.ThornyBush;
          } else if (topGround === BlockId.Turf && r < 0.0075 && !slumInfHere && !insideCampPad) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.PoisonMushroom;
          } else if (
            topGround === BlockId.Turf &&
            !insideSlumPad &&
            (!insideCampPad ? r < 0.24 + grassPatch * 0.1 : r < 0.11)
          ) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.DryGrass;
          }
        } else if (topGround !== BlockId.Mud) {
          if (insideCampPad) {
            if (r < 0.1) blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
          } else if (archHit?.inArchipelago && !archHit.isAltarPad && r < 0.028) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
          } else if (!archHit?.inArchipelago && r < 0.0024) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.BerryBushRipe;
          } else if (r < 0.0038) {
            const isPoison = hash2D(x, z, this.seed + 802) < 0.35;
            blocks[this.localIdx(lx, ty + 1, lz)] = isPoison
              ? BlockId.PoisonMushroom
              : BlockId.EdibleMushroom;
          } else if (r < 0.018) {
            blocks[this.localIdx(lx, ty + 1, lz)] = BlockId.WildFlower;
          } else if (r < 0.22 + grassPatch * 0.11) {
            const isLong =
              hash2D(x, z, this.seed + 803) < 0.25 &&
              blocks[this.localIdx(lx, ty + 2, lz)] === BlockId.Air;
            blocks[this.localIdx(lx, ty + 1, lz)] = isLong
              ? BlockId.LongGrass
              : BlockId.TallGrass;
          }
        }
      }
    }

    // 5b. Deterministic Cross-Chunk Sunken Ships (ocean floor wrecks with 1-4 chests & seaweed)
    const shipCellX = Math.floor((startX + 8) / SUNKEN_SHIP_CELL);
    const shipCellZ = Math.floor((startZ + 8) / SUNKEN_SHIP_CELL);
    for (let dxC = -1; dxC <= 1; dxC++) {
      for (let dzC = -1; dzC <= 1; dzC++) {
        const ship = getSunkenShipCandidate(shipCellX + dxC, shipCellZ + dzC, this.seed);
        if (!ship) continue;
        if (Math.abs(startX + 8 - ship.cx) > 26 || Math.abs(startZ + 8 - ship.cz) > 26) {
          continue;
        }
        const halfL = Math.floor(ship.length / 2);
        const halfB = Math.floor(ship.beam / 2);
        const setShipBlock = (wx: number, wy: number, wz: number, id: BlockId, wl = 0) => {
          if (
            wx < startX ||
            wx >= startX + CHUNK_SIZE ||
            wz < startZ ||
            wz >= startZ + CHUNK_SIZE ||
            wy <= 1 ||
            wy >= WORLD_HEIGHT - 1
          ) {
            return;
          }
          const lx = wx - startX;
          const lz = wz - startZ;
          const idx = this.localIdx(lx, wy, lz);
          blocks[idx] = id;
          waterLevels[idx] = wl;
        };
        const toWorld = (u: number, v: number): [number, number] => {
          if (ship.dir === 0) return [ship.cx + u, ship.cz + v];
          if (ship.dir === 1) return [ship.cx - u, ship.cz - v];
          if (ship.dir === 2) return [ship.cx - v, ship.cz + u];
          return [ship.cx + v, ship.cz - u];
        };
        const logAlongHull = ship.dir < 2 ? BlockId.WoodLogX : BlockId.WoodLogZ;
        const chestSlots: [number, number, number][] = [
          [-halfL + 2, 2, 0],
          [-halfL + 3, 2, -1],
          [-1, 2, -1],
          [-2, 2, 0],
        ];
        const activeChests = chestSlots.slice(0, ship.chestCount);
        const isChestCell = (u: number, h: number, v: number) =>
          activeChests.some(([cu, ch, cv]) => cu === u && ch === h && cv === v);
        const isChestSupport = (u: number, h: number, v: number) =>
          activeChests.some(([cu, ch, cv]) => cu === u && ch - 1 === h && cv === v);

        for (let u = -halfL; u <= halfL + 2; u++) {
          let effHalfW = halfB;
          if (u === -halfL) effHalfW = Math.max(1, halfB - 1);
          else if (u >= halfL - 2 && u <= halfL) {
            effHalfW = Math.max(0, halfB - (u - (halfL - 3)));
          } else if (u > halfL) {
            effHalfW = 0;
          }
          for (let v = -halfB; v <= halfB; v++) {
            const absV = Math.abs(v);
            if (u <= halfL && absV > effHalfW) continue;
            if (u > halfL && v !== 0) continue;
            const [wx, wz] = toWorld(u, v);

            // Cut/wear checks by variant
            if (ship.variant === 'no_bow' && u > Math.floor(halfL * 0.2)) {
              if (u <= Math.floor(halfL * 0.45) && absV <= 1 && hash2D(wx, wz, this.seed + 3531) < 0.45) {
                setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
              }
              continue;
            }
            if (ship.variant === 'half_ship' && u > 1) {
              if (u <= 3 && v <= 0 && hash2D(wx, wz, this.seed + 3532) < 0.35) {
                setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
              }
              continue;
            }

            const isOuterWall = u <= halfL && (absV === effHalfW || u === -halfL);
            const inCabin = u <= -halfL + 4;

            if (u <= halfL) {
              // Hull floor (h = 0..1)
              setShipBlock(wx, ship.floorY, wz, BlockId.WoodLog, 0);
              const hullDamage =
                ship.variant !== 'intact' && !isChestSupport(u, 1, v) && hash2D(wx, wz, this.seed + 3533) < 0.14;
              if (!hullDamage) {
                setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
              }
              // Sides & stern cabin
              if (isOuterWall) {
                const rotHole = ship.variant !== 'intact' && hash2D(wx + 2, wz - 3, this.seed + 3534) < 0.22;
                if (!rotHole) {
                  setShipBlock(wx, ship.floorY + 2, wz, logAlongHull, 0);
                }
                if (inCabin || (hash2D(wx, wz, this.seed + 3535) < (ship.variant === 'intact' ? 0.92 : 0.6))) {
                  setShipBlock(wx, ship.floorY + 3, wz, BlockId.Planks, 0);
                }
                if (inCabin && (u === -halfL || absV === effHalfW)) {
                  setShipBlock(wx, ship.floorY + 4, wz, logAlongHull, 0);
                }
              } else if (inCabin && u === -halfL + 4 && absV > 0) {
                setShipBlock(wx, ship.floorY + 2, wz, BlockId.Planks, 0);
                setShipBlock(wx, ship.floorY + 3, wz, BlockId.Planks, 0);
                setShipBlock(wx, ship.floorY + 4, wz, BlockId.Planks, 0);
              }
              // Cabin upper deck roof
              if (inCabin && !isOuterWall && ship.floorY + 5 < WATER_LEVEL) {
                setShipBlock(wx, ship.floorY + 5, wz, BlockId.Planks, 0);
              }
              // Chests
              if (isChestCell(u, 2, v)) {
                setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
                setShipBlock(wx, ship.floorY + 2, wz, BlockId.Chest, 0);
              }
            } else {
              // Bowsprit on intact ships
              if (ship.variant === 'intact') {
                setShipBlock(wx, ship.floorY + 3 + (u - halfL), wz, logAlongHull, 0);
              }
            }
          }
        }

        // Main mast (+ optional foremast)
        const mastSpecs: [number, number][] = [[0, ship.variant === 'intact' ? 8 : 5]];
        if (ship.hasForeMast && ship.variant === 'intact') {
          mastSpecs.push([Math.max(2, halfL - 3), 6]);
        }
        for (const [mu, mh] of mastSpecs) {
          for (let h = 2; h <= mh; h++) {
            const [mwx, mwz] = toWorld(mu, 0);
            if (ship.floorY + h < WORLD_HEIGHT - 2) {
              setShipBlock(mwx, ship.floorY + h, mwz, BlockId.WoodLog, 0);
            }
          }
          if (mh >= 6) {
            const yardH = ship.floorY + mh - 2;
            for (let yv = -2; yv <= 2; yv++) {
              if (yv === 0) continue;
              const [ywx, ywz] = toWorld(mu, yv);
              setShipBlock(ywx, yardH, ywz, ship.dir < 2 ? BlockId.WoodLogZ : BlockId.WoodLogX, 0);
            }
          }
        }

        // Seaweed overgrowth around & over the sunken wreck
        for (let u = -halfL - 2; u <= halfL + 3; u++) {
          for (let v = -halfB - 2; v <= halfB + 2; v++) {
            const [wx, wz] = toWorld(u, v);
            if (wx < startX || wx >= startX + CHUNK_SIZE || wz < startZ || wz >= startZ + CHUNK_SIZE) {
              continue;
            }
            const lx = wx - startX;
            const lz = wz - startZ;
            if (hash2D(wx + 31, wz - 17, this.seed + 3541) >= 0.42) continue;
            for (let y = ship.floorY + 1; y <= Math.min(WATER_LEVEL - 1, ship.floorY + 7); y++) {
              const bBelow = blocks[this.localIdx(lx, y - 1, lz)];
              const bHere = blocks[this.localIdx(lx, y, lz)];
              if (
                bHere === BlockId.Water &&
                (bBelow === BlockId.Planks ||
                  bBelow === BlockId.WoodLog ||
                  bBelow === BlockId.WoodLogX ||
                  bBelow === BlockId.WoodLogZ ||
                  bBelow === BlockId.Sand)
              ) {
                const swH = 1 + (hash2D(wx - 7, wz + 13, this.seed + 3542) < 0.45 ? 1 : 0);
                for (let s = 0; s < swH && y + s < WATER_LEVEL; s++) {
                  if (blocks[this.localIdx(lx, y + s, lz)] === BlockId.Water) {
                    setShipBlock(wx, y + s, wz, BlockId.Seaweed, 8);
                  }
                }
                break;
              }
            }
          }
        }
      }
    }

    // 5c. Deterministic Cross-Chunk Octopus Altars (Warm Ocean ONLY: 8 pillars + nest + egg)
    const octoCellX = Math.floor((startX + 8) / OCTOPUS_ALTAR_CELL);
    const octoCellZ = Math.floor((startZ + 8) / OCTOPUS_ALTAR_CELL);
    const PILLAR_OFFSETS: [number, number][] = [
      [5, 0],
      [4, 4],
      [0, 5],
      [-4, 4],
      [-5, 0],
      [-4, -4],
      [0, -5],
      [4, -4],
    ];
    for (let dxC = -1; dxC <= 1; dxC++) {
      for (let dzC = -1; dzC <= 1; dzC++) {
        const octo = getOctopusAltarCandidate(octoCellX + dxC, octoCellZ + dzC, this.seed);
        if (!octo) continue;
        if (Math.abs(startX + 8 - octo.ax) > 20 || Math.abs(startZ + 8 - octo.az) > 20) {
          continue;
        }
        const oSiteKey = `${octo.ax},${octo.az}`;
        if (!this.octopusAltarSiteKeys.has(oSiteKey) && this.octopusAltarSites.length < 32) {
          this.octopusAltarSiteKeys.add(oSiteKey);
          this.octopusAltarSites.push(new THREE.Vector3(octo.ax + 0.5, octo.eggY, octo.az + 0.5));
        }

        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = startX + lx;
          for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const wz = startZ + lz;
            const d = Math.hypot(wx - octo.ax, wz - octo.az);
            if (d > 8.5) continue;
            // Level seabed & clear water above
            for (let y = Math.min(octo.floorY, 140); y < octo.floorY; y++) {
              const idx = this.localIdx(lx, y, lz);
              if (blocks[idx] === BlockId.Water || blocks[idx] === BlockId.Air) {
                blocks[idx] = BlockId.Sand;
                waterLevels[idx] = 0;
              }
            }
            blocks[this.localIdx(lx, octo.floorY, lz)] =
              d <= 2.4 ? BlockId.Cobblestone : BlockId.Sand;
            waterLevels[this.localIdx(lx, octo.floorY, lz)] = 0;
            for (let y = octo.floorY + 1; y < WATER_LEVEL; y++) {
              const idx = this.localIdx(lx, y, lz);
              blocks[idx] = BlockId.Water;
              waterLevels[idx] = 8;
            }
          }
        }

        // Center nest + egg
        if (
          octo.ax >= startX &&
          octo.ax < startX + CHUNK_SIZE &&
          octo.az >= startZ &&
          octo.az < startZ + CHUNK_SIZE
        ) {
          const nlx = octo.ax - startX;
          const nlz = octo.az - startZ;
          const nestIdx = this.localIdx(nlx, octo.floorY + 1, nlz);
          blocks[nestIdx] = BlockId.OctopusNest;
          waterLevels[nestIdx] = 0;
          if (!this.spentAltars.has(octo.key)) {
            const eggIdx = this.localIdx(nlx, octo.eggY, nlz);
            blocks[eggIdx] = BlockId.OctopusEgg;
            waterLevels[eggIdx] = 8;
          }
        }

        // 8 stone pillars around the nest
        for (let pi = 0; pi < PILLAR_OFFSETS.length; pi++) {
          const [ox, oz] = PILLAR_OFFSETS[pi];
          const px = octo.ax + ox;
          const pz = octo.az + oz;
          if (px < startX || px >= startX + CHUNK_SIZE || pz < startZ || pz >= startZ + CHUNK_SIZE) {
            continue;
          }
          const plx = px - startX;
          const plz = pz - startZ;
          const pillarH = 3 + (pi % 2 === 0 ? 1 : 0);
          for (let h = 1; h <= pillarH && octo.floorY + h < WATER_LEVEL; h++) {
            const pIdx = this.localIdx(plx, octo.floorY + h, plz);
            blocks[pIdx] = BlockId.OctopusAltarPillar;
            waterLevels[pIdx] = 0;
          }
        }
      }
    }

    // 6. Compute per-column topSkyBlock for O(1) skylight queries and track chunk maxY
    let chunkMaxY = 160;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        let topY = 0;
        let colMaxFound = false;
        for (let y = WORLD_HEIGHT - 1; y >= 1; y--) {
          const b = blocks[this.localIdx(lx, y, lz)] as BlockId;
          if (!colMaxFound && b !== BlockId.Air) {
            colMaxFound = true;
            if (y + 1 > chunkMaxY) chunkMaxY = y + 1;
          }
          if (!isSkyTransparentBlock(b)) {
            topY = y;
            break;
          }
        }
        topSkyBlock[lx + lz * CHUNK_SIZE] = topY;
      }
    }

    const chunkGroup = new THREE.Group();
    chunkGroup.matrixAutoUpdate = false;
    chunkGroup.updateMatrix();
    const chunk: ChunkData = {
      key,
      cx,
      cz,
      blocks,
      waterLevels,
      topSkyBlock,
      surfaceTop,
      minY: Math.max(4, Math.min(128, lowestCarvedY - 3)),
      maxY: Math.min(WORLD_HEIGHT, chunkMaxY + 1),
      group: chunkGroup,
      inScene: false,
      meshBuilt: false,
      meshDirty: true,
      modifiedByPlayer: false,
    };

    this.chunks.set(key, chunk);
    this.enqueueChunkRebuild(key);

    // Mark already-meshed cardinal neighbor chunks dirty so chunk border faces & water seams stay 100% synced
    for (const [ncx, ncz] of [
      [cx - 1, cz],
      [cx + 1, cz],
      [cx, cz - 1],
      [cx, cz + 1],
    ] as const) {
      const nCh = this.chunks.get(chunkKey(ncx, ncz));
      if (nCh && nCh.meshBuilt) {
        nCh.meshDirty = true;
        this.enqueueChunkRebuild(nCh.key);
      }
    }

    void placedTreeTrunks;
    return chunk;
  }

  private getChunkFast(cx: number, cz: number): ChunkData | undefined {
    const key = chunkKey(cx, cz);
    if (key === this.lastChunkKey && this.lastChunkRef) {
      return this.lastChunkRef;
    }
    const ch = this.chunks.get(key);
    if (ch) {
      this.lastChunkKey = key;
      this.lastChunkRef = ch;
    }
    return ch;
  }

  public getBlock(x: number, y: number, z: number): BlockId {
    if (!this.inBounds(x, y, z)) return BlockId.Air;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunkFast(cx, cz) ?? this.getOrGenerateChunk(cx, cz);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return chunk.blocks[this.localIdx(lx, y, lz)] as BlockId;
  }

  public getBlockLoaded(x: number, y: number, z: number): BlockId {
    return this.getBlockLoadedOnly(x, y, z);
  }

  public isSolidLoaded(x: number, y: number, z: number): boolean {
    const b = this.getBlockLoadedOnly(x, y, z);
    return BLOCK_SOLID_LUT[b] === 1;
  }

  private getBlockLoadedOnly(x: number, y: number, z: number): BlockId {
    if (!this.inBounds(x, y, z)) return BlockId.Air;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunkFast(cx, cz);
    if (!chunk) {
      const surf = this.getBaseSurfaceTop(x, z);
      if (surf.isPondWater && y <= WATER_LEVEL && y > surf.stoneTop + 5) return BlockId.Water;
      return y <= surf.turfY ? BlockId.Stone : BlockId.Air;
    }
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return chunk.blocks[this.localIdx(lx, y, lz)] as BlockId;
  }

  public isWaterColumn(wx: number, wz: number): boolean {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const ch = this.getChunkFast(cx, cz);
    if (!ch) return false;
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    const bAtSurface = ch.blocks[this.localIdx(lx, WATER_LEVEL, lz)] as BlockId;
    if (BLOCK_SUBMERGED_LUT[bAtSurface] === 0) {
      return false;
    }
    // Safe if player placed a solid bridge/foundation above the water surface
    for (let y = WATER_LEVEL + 1; y <= WATER_LEVEL + 3; y++) {
      const b = ch.blocks[this.localIdx(lx, y, lz)] as BlockId;
      if (BLOCK_SOLID_LUT[b] === 1) return false;
    }
    return true;
  }

  public getWaterLevel(x: number, y: number, z: number): number {
    if (!this.inBounds(x, y, z)) return 0;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunkFast(cx, cz) ?? this.getOrGenerateChunk(cx, cz);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    const idx = this.localIdx(lx, y, lz);
    const b = chunk.blocks[idx] as BlockId;
    if (
      b === BlockId.Water ||
      b === BlockId.Seaweed ||
      b === BlockId.ThornySeaweed ||
      b === BlockId.BedSkull ||
      b === BlockId.CoralPink ||
      b === BlockId.CoralCyan ||
      b === BlockId.CoralYellow ||
      b === BlockId.CoralPurple ||
      b === BlockId.CoralOrange ||
      b === BlockId.OctopusEgg
    ) return 8;
    if (b === BlockId.Boulder && chunk.waterLevels[idx] > 0) return chunk.waterLevels[idx];
    if (b === BlockId.FlowingWater) return chunk.waterLevels[idx] || 1;
    return 0;
  }

  public exportModifiedBlocks(): number[] {
    const out: number[] = [];
    for (const [k, packed] of this.modifiedBlocksMap) {
      if (out.length >= 7996) break;
      const parts = k.split(',');
      out.push(Number(parts[0]), Number(parts[1]), Number(parts[2]), packed);
    }
    return out;
  }

  public applyModifiedBlocks(flat: number[]): void {
    if (!Array.isArray(flat) || flat.length < 4) return;
    this.suppressModTrack = true;
    const dirtyChunks = new Set<number>();
    try {
      for (let i = 0; i + 3 < flat.length; i += 4) {
        const x = flat[i] | 0;
        const y = flat[i + 1] | 0;
        const z = flat[i + 2] | 0;
        const packed = flat[i + 3] | 0;
        const blockId = (packed & 0xff) as BlockId;
        const wl = (packed >> 8) & 0x0f;
        this.modifiedBlocksMap.set(`${x},${y},${z}`, packed);
        this.setBlockInternal(x, y, z, blockId, wl, dirtyChunks);
      }
      for (const ck of dirtyChunks) {
        const ch = this.chunks.get(ck);
        if (ch && ch.meshBuilt) {
          this.rebuildChunkData(ch);
        }
      }
    } finally {
      this.suppressModTrack = false;
    }
  }

  private setBlockInternal(
    x: number,
    y: number,
    z: number,
    id: BlockId,
    waterLevel = 0,
    dirtyChunks?: Set<number>,
  ): void {
    if (!this.inBounds(x, y, z)) return;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getOrGenerateChunk(cx, cz);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    const idx = this.localIdx(lx, y, lz);

    const prev = chunk.blocks[idx] as BlockId;
    const effWl = id === BlockId.Water ? 8 : id === BlockId.FlowingWater ? waterLevel : 0;
    chunk.blocks[idx] = id;
    chunk.waterLevels[idx] = effWl;
    chunk.modifiedByPlayer = true;
    const packedEdit = (id & 0xff) | ((effWl & 0x0f) << 8);
    if (!this.suppressModTrack) {
      if (this.modifiedBlocksMap.size < 2000) {
        this.modifiedBlocksMap.set(`${x},${y},${z}`, packedEdit);
      }
      if (prev !== id) {
        this.onLocalBlockEdit?.(x, y, z, packedEdit);
      }
    }

    const colIdx = lx + lz * CHUNK_SIZE;
    if (!isSkyTransparentBlock(id)) {
      if (y > chunk.topSkyBlock[colIdx]) chunk.topSkyBlock[colIdx] = y;
    } else if (y >= chunk.topSkyBlock[colIdx]) {
      let topY = 0;
      for (let cy = y - 1; cy >= 1; cy--) {
        if (!isSkyTransparentBlock(chunk.blocks[this.localIdx(lx, cy, lz)] as BlockId)) {
          topY = cy;
          break;
        }
      }
      chunk.topSkyBlock[colIdx] = topY;
    }

    const bKey = `${x},${y},${z}`;
    if (prev === BlockId.Torch && id !== BlockId.Torch) {
      this.torchCoords.delete(bKey);
      this.torchAttachDirs.delete(bKey);
    } else if (id === BlockId.Torch) {
      const dir = this.torchAttachDirs.get(bKey) ?? 0;
      const offX = dir === 1 ? -0.22 : dir === 2 ? 0.22 : 0;
      const offZ = dir === 3 ? -0.22 : dir === 4 ? 0.22 : 0;
      this.torchCoords.set(
        bKey,
        new THREE.Vector3(x + 0.5 + offX, y + (dir === 0 ? 0.72 : 0.78), z + 0.5 + offZ),
      );
    }

    if (id === BlockId.BerryBushEmpty || id === BlockId.BlackberryBushEmpty) {
      this.berryRegrowTimers.set(bKey, 65 + Math.random() * 25);
    } else if (
      id === BlockId.BerryBushSapling ||
      id === BlockId.ThornyBushSapling ||
      id === BlockId.BlackberryBushSapling
    ) {
      this.berryRegrowTimers.set(bKey, 300);
    } else {
      this.berryRegrowTimers.delete(bKey);
    }

    if (
      id === BlockId.TilledSoilDry ||
      id === BlockId.TilledSoilWet
    ) {
      this.farmBlockCoords.set(bKey, 0);
    } else if (
      id === BlockId.Wheat1 ||
      id === BlockId.Wheat2 ||
      id === BlockId.Wheat3 ||
      id === BlockId.Wheat4
    ) {
      this.farmBlockCoords.set(bKey, 20 + Math.random() * 8);
    } else {
      this.farmBlockCoords.delete(bKey);
    }

    if (y - 2 < chunk.minY) {
      chunk.minY = Math.max(0, y - 2);
    }
    if (id !== BlockId.Air && y + 2 > chunk.maxY) {
      chunk.maxY = Math.min(WORLD_HEIGHT, y + 2);
    }

    if (dirtyChunks) {
      dirtyChunks.add(chunk.key);
      if (lx === 0) dirtyChunks.add(chunkKey(cx - 1, cz));
      if (lx === CHUNK_SIZE - 1) dirtyChunks.add(chunkKey(cx + 1, cz));
      if (lz === 0) dirtyChunks.add(chunkKey(cx, cz - 1));
      if (lz === CHUNK_SIZE - 1) dirtyChunks.add(chunkKey(cx, cz + 1));
    } else {
      this.rebuildChunkData(chunk);
      if (lx === 0) {
        const n = this.chunks.get(chunkKey(cx - 1, cz));
        if (n && n.meshBuilt) this.rebuildChunkData(n);
      }
      if (lx === CHUNK_SIZE - 1) {
        const n = this.chunks.get(chunkKey(cx + 1, cz));
        if (n && n.meshBuilt) this.rebuildChunkData(n);
      }
      if (lz === 0) {
        const n = this.chunks.get(chunkKey(cx, cz - 1));
        if (n && n.meshBuilt) this.rebuildChunkData(n);
      }
      if (lz === CHUNK_SIZE - 1) {
        const n = this.chunks.get(chunkKey(cx, cz + 1));
        if (n && n.meshBuilt) this.rebuildChunkData(n);
      }
    }
  }

  private enqueueWaterCell(x: number, y: number, z: number) {
    if (!this.inBounds(x, y, z)) return;
    if (this.waterPendingQueue.length - this.waterQueueHead >= 4096) return;
    const k = `${x},${y},${z}`;
    if (!this.waterPendingSet.has(k)) {
      this.waterPendingSet.add(k);
      this.waterPendingQueue.push([x, y, z]);
    }
  }

  private enqueueWaterNeighbors(x: number, y: number, z: number) {
    this.enqueueWaterCell(x, y, z);
    this.enqueueWaterCell(x + 1, y, z);
    this.enqueueWaterCell(x - 1, y, z);
    this.enqueueWaterCell(x, y, z + 1);
    this.enqueueWaterCell(x, y, z - 1);
    this.enqueueWaterCell(x, y + 1, z);
    this.enqueueWaterCell(x, y - 1, z);
  }

  public canSupportTorch(x: number, y: number, z: number, attachDir?: number): boolean {
    if (y <= 1 || y >= WORLD_HEIGHT) return false;
    const dir = attachDir ?? this.torchAttachDirs.get(`${x},${y},${z}`) ?? 0;
    let sx = x;
    let sy = y - 1;
    let sz = z;
    if (dir === 1) {
      sx = x - 1;
      sy = y;
    } else if (dir === 2) {
      sx = x + 1;
      sy = y;
    } else if (dir === 3) {
      sz = z - 1;
      sy = y;
    } else if (dir === 4) {
      sz = z + 1;
      sy = y;
    }
    const supporter = this.getBlock(sx, sy, sz);
    return isTorchSupportBlock(supporter);
  }

  public placeTorch(
    x: number,
    y: number,
    z: number,
    faceNormal: [number, number, number],
  ): boolean {
    if (!this.inBounds(x, y, z)) return false;
    if (faceNormal[1] < 0) return false; // Cannot hang upside down on ceilings
    let attachDir = 0;
    if (faceNormal[1] > 0) attachDir = 0;
    else if (faceNormal[0] > 0) attachDir = 1;
    else if (faceNormal[0] < 0) attachDir = 2;
    else if (faceNormal[2] > 0) attachDir = 3;
    else if (faceNormal[2] < 0) attachDir = 4;

    if (!this.canSupportTorch(x, y, z, attachDir)) return false;
    this.torchAttachDirs.set(`${x},${y},${z}`, attachDir);
    this.setBlockInternal(x, y, z, BlockId.Torch, 0);
    this.enqueueWaterNeighbors(x, y, z);
    return true;
  }

  private popUnsupportedAdjacentTorches(
    x: number,
    y: number,
    z: number,
    dirtyChunks?: Set<number>,
  ): number {
    let popped = 0;
    const candidates: [number, number, number, number][] = [
      [x, y + 1, z, 0],
      [x + 1, y, z, 1],
      [x - 1, y, z, 2],
      [x, y, z + 1, 3],
      [x, y, z - 1, 4],
    ];
    for (const [tx, ty, tz, expectedDir] of candidates) {
      if (ty <= 1 || ty >= WORLD_HEIGHT) continue;
      if (this.getBlock(tx, ty, tz) !== BlockId.Torch) continue;
      const actualDir = this.torchAttachDirs.get(`${tx},${ty},${tz}`) ?? 0;
      if (actualDir === expectedDir && !this.canSupportTorch(tx, ty, tz, actualDir)) {
        this.setBlockInternal(tx, ty, tz, BlockId.Air, 0, dirtyChunks);
        popped++;
      }
    }
    return popped;
  }

  public setBlock(x: number, y: number, z: number, id: BlockId): number {
    if (id === BlockId.Torch) {
      this.torchAttachDirs.set(`${x},${y},${z}`, 0);
    }
    this.setBlockInternal(x, y, z, id, id === BlockId.Water ? 8 : 0);
    this.enqueueWaterNeighbors(x, y, z);
    return this.popUnsupportedAdjacentTorches(x, y, z);
  }

  public detectStandingTree(
    bx: number,
    by: number,
    bz: number,
  ): {
    logs: [number, number, number][];
    leaves: [number, number, number][];
    coconuts: [number, number, number][];
    logId: BlockId;
    leafId: BlockId;
  } | null {
    const startId = this.getBlock(bx, by, bz);
    const isSpruce = startId === BlockId.SpruceLog || startId === BlockId.MossySpruceLog;
    const isPine = startId === BlockId.PineLog;
    if (
      startId !== BlockId.WoodLog &&
      startId !== BlockId.InfectedWoodLog &&
      startId !== BlockId.PalmLog &&
      startId !== BlockId.WastelandLog &&
      !isSpruce &&
      !isPine
    ) {
      return null;
    }
    const isPalm = startId === BlockId.PalmLog;
    const isWasteland = startId === BlockId.WastelandLog;
    const leafId = isPalm
      ? BlockId.PalmLeaves
      : isPine
      ? BlockId.PineLeaves
      : isSpruce
      ? BlockId.SpruceLeaves
      : startId === BlockId.WoodLog
      ? BlockId.Leaves
      : BlockId.InfectedLeaves;
    const matchesTrunk = (b: BlockId) =>
      isSpruce
        ? b === BlockId.SpruceLog || b === BlockId.MossySpruceLog
        : b === startId;

    // Collect connected trunk/branch logs at y >= by within horizontal spread
    const logs: [number, number, number][] = [[bx, by, bz]];
    const logSet = new Set<string>([`${bx},${by},${bz}`]);
    let head = 0;
    let maxLogY = by;

    while (head < logs.length && logs.length < 36) {
      const [cx, cy, cz] = logs[head++];
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            const nz = cz + dz;
            if (ny < by || ny >= WORLD_HEIGHT - 1) continue;
            if (Math.abs(nx - bx) > (isPalm ? 4 : 3) || Math.abs(nz - bz) > (isPalm ? 4 : 3)) continue;
            const k = `${nx},${ny},${nz}`;
            if (logSet.has(k)) continue;
            if (matchesTrunk(this.getBlock(nx, ny, nz))) {
              logSet.add(k);
              logs.push([nx, ny, nz]);
              if (ny > maxLogY) maxLogY = ny;
            }
          }
        }
      }
    }

    if (logs.length < 2) return null;
    if (isWasteland) {
      if (logs.length < 3) return null;
      return { logs, leaves: [], coconuts: [], logId: startId, leafId };
    }

    // Require canopy leaves near the top of the trunk so horizontal fallen logs or cabins don't trigger felling
    let topLeafCount = 0;
    const leafSeedQueue: [number, number, number][] = [];
    const leafSet = new Set<string>();
    const coconuts: [number, number, number][] = [];
    const cocoSet = new Set<string>();
    const seedReach = isSpruce || isPine ? 3 : 2;
    for (const [lx, ly, lz] of logs) {
      if (ly < maxLogY - (isSpruce || isPine ? 4 : 2)) continue;
      for (let dx = -seedReach; dx <= seedReach; dx++) {
        for (let dy = -1; dy <= 3; dy++) {
          for (let dz = -seedReach; dz <= seedReach; dz++) {
            const nx = lx + dx;
            const ny = ly + dy;
            const nz = lz + dz;
            if (!this.inBounds(nx, ny, nz)) continue;
            const k = `${nx},${ny},${nz}`;
            const nb = this.getBlock(nx, ny, nz);
            if (isPalm && nb === BlockId.CoconutCluster && !cocoSet.has(k)) {
              cocoSet.add(k);
              coconuts.push([nx, ny, nz]);
            }
            if (leafSet.has(k)) continue;
            if (nb === leafId) {
              leafSet.add(k);
              leafSeedQueue.push([nx, ny, nz]);
              topLeafCount++;
            }
          }
        }
      }
    }

    if (topLeafCount < 3) return null;

    // Gather attached canopy leaves belonging to this tree (not supported by a neighboring standing tree)
    const leaves: [number, number, number][] = [...leafSeedQueue];
    let lHead = 0;
    const maxLeaves = isSpruce || isPine ? 240 : 150;
    const hBound = isPalm ? 6 : isSpruce || isPine ? 4 : 3;
    while (lHead < leaves.length && leaves.length < maxLeaves) {
      const [cx, cy, cz] = leaves[lHead++];
      for (const [dx, dy, dz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ] as const) {
        const nx = cx + dx;
        const ny = cy + dy;
        const nz = cz + dz;
        if (!this.inBounds(nx, ny, nz)) continue;
        if (ny < by || ny > maxLogY + 4) continue;
        if (Math.abs(nx - bx) > hBound || Math.abs(nz - bz) > hBound) continue;
        const k = `${nx},${ny},${nz}`;
        const nb = this.getBlock(nx, ny, nz);
        if (isPalm && nb === BlockId.CoconutCluster && !cocoSet.has(k)) {
          cocoSet.add(k);
          coconuts.push([nx, ny, nz]);
        }
        if (leafSet.has(k)) continue;
        if (nb !== leafId) continue;

        let nearOtherLog = false;
        for (let ox = -2; ox <= 2 && !nearOtherLog; ox++) {
          for (let oy = -2; oy <= 1 && !nearOtherLog; oy++) {
            for (let oz = -2; oz <= 2; oz++) {
              const tx = nx + ox;
              const ty = ny + oy;
              const tz = nz + oz;
              if (logSet.has(`${tx},${ty},${tz}`)) continue;
              const tb = this.getBlock(tx, ty, tz);
              if (
                tb === BlockId.WoodLog ||
                tb === BlockId.InfectedWoodLog ||
                tb === BlockId.PalmLog ||
                tb === BlockId.SpruceLog ||
                tb === BlockId.MossySpruceLog ||
                tb === BlockId.PineLog
              ) {
                nearOtherLog = true;
                break;
              }
            }
          }
        }
        if (!nearOtherLog) {
          leafSet.add(k);
          leaves.push([nx, ny, nz]);
        }
      }
    }

    return { logs, leaves, coconuts, logId: startId, leafId };
  }

  public breakCactusColumn(
    bx: number,
    by: number,
    bz: number,
  ): { cactiBroken: number; fruitBroken: number; poppedTorches: number } {
    if (this.getBlock(bx, by, bz) !== BlockId.Cactus) {
      return { cactiBroken: 0, fruitBroken: 0, poppedTorches: 0 };
    }
    const coords: [number, number, number][] = [];
    let cactiBroken = 0;
    let fruitBroken = 0;
    let y = by;
    while (y < WORLD_HEIGHT - 1 && this.getBlock(bx, y, bz) === BlockId.Cactus) {
      coords.push([bx, y, bz]);
      cactiBroken++;
      y++;
    }
    if (y < WORLD_HEIGHT - 1 && this.getBlock(bx, y, bz) === BlockId.CactusFruit) {
      coords.push([bx, y, bz]);
      fruitBroken++;
    }
    const poppedTorches = this.removeBlocksBatch(coords);
    return { cactiBroken, fruitBroken, poppedTorches };
  }

  public removeBlocksBatch(coords: [number, number, number][]): number {
    if (coords.length === 0) return 0;
    const dirtyChunks = new Set<number>();
    for (const [x, y, z] of coords) {
      this.setBlockInternal(x, y, z, BlockId.Air, 0, dirtyChunks);
    }
    let poppedTorches = 0;
    for (const [x, y, z] of coords) {
      poppedTorches += this.popUnsupportedAdjacentTorches(x, y, z, dirtyChunks);
    }
    for (const cKey of dirtyChunks) {
      const ch = this.chunks.get(cKey);
      if (ch && ch.meshBuilt) {
        this.rebuildChunkData(ch);
      }
    }
    return poppedTorches;
  }

  public setBlocksBatch(
    airCoords: [number, number, number][],
    waterCoords: [number, number, number][],
  ): number {
    if (airCoords.length === 0 && waterCoords.length === 0) return 0;
    const dirtyChunks = new Set<number>();
    for (const [x, y, z] of airCoords) {
      this.setBlockInternal(x, y, z, BlockId.Air, 0, dirtyChunks);
    }
    for (const [x, y, z] of waterCoords) {
      this.setBlockInternal(x, y, z, BlockId.Water, 8, dirtyChunks);
      this.enqueueWaterNeighbors(x, y, z);
    }
    let poppedTorches = 0;
    for (const [x, y, z] of airCoords) {
      poppedTorches += this.popUnsupportedAdjacentTorches(x, y, z, dirtyChunks);
    }
    for (const [x, y, z] of waterCoords) {
      poppedTorches += this.popUnsupportedAdjacentTorches(x, y, z, dirtyChunks);
    }
    for (const cKey of dirtyChunks) {
      const ch = this.chunks.get(cKey);
      if (ch && ch.meshBuilt) {
        this.rebuildChunkData(ch);
      }
    }
    return poppedTorches;
  }

  public placeWaterSource(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    const cur = this.getBlock(x, y, z);
    if (!isWaterReplaceableFlora(cur) && cur !== BlockId.FlowingWater) return false;
    this.setBlockInternal(x, y, z, BlockId.Water, 8);
    this.enqueueWaterNeighbors(x, y, z);
    return true;
  }

  public scoopWaterSource(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    const cur = this.getBlock(x, y, z);
    if (cur !== BlockId.Water) return false;
    this.setBlockInternal(x, y, z, BlockId.Air, 0);
    this.enqueueWaterNeighbors(x, y, z);
    return true;
  }

  public tickWater(dt: number) {
    if (this.waterQueueHead >= this.waterPendingQueue.length) {
      this.waterPendingQueue.length = 0;
      this.waterQueueHead = 0;
      return;
    }
    this.waterTickAccum += dt;
    if (this.waterTickAccum < 0.11) return;
    this.waterTickAccum = 0;

    const pendingCount = this.waterPendingQueue.length - this.waterQueueHead;
    const budget = Math.min(pendingCount, 240);
    const dirtyChunks = new Set<number>();

    const countAdjSources = (wx: number, wy: number, wz: number): number => {
      let c = 0;
      if (this.getBlock(wx + 1, wy, wz) === BlockId.Water) c++;
      if (this.getBlock(wx - 1, wy, wz) === BlockId.Water) c++;
      if (this.getBlock(wx, wy, wz + 1) === BlockId.Water) c++;
      if (this.getBlock(wx, wy, wz - 1) === BlockId.Water) c++;
      return c;
    };

    for (let i = 0; i < budget; i++) {
      const [x, y, z] = this.waterPendingQueue[this.waterQueueHead++];
      this.waterPendingSet.delete(`${x},${y},${z}`);
      if (!this.inBounds(x, y, z)) continue;
      if (!this.getChunkFast(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE))) continue;

      const b = this.getBlock(x, y, z);
      const belowB = y > 1 ? this.getBlock(x, y - 1, z) : BlockId.Bedrock;
      const supportedBelow = belowB === BlockId.Water || Boolean(BLOCKS[belowB]?.solid);

      // Infinite spring reformation in 2x2+ ponds when scooping water out
      if (
        (isWaterReplaceableFlora(b) || b === BlockId.FlowingWater) &&
        supportedBelow &&
        countAdjSources(x, y, z) >= 2
      ) {
        this.setBlockInternal(x, y, z, BlockId.Water, 8, dirtyChunks);
        this.enqueueWaterNeighbors(x, y, z);
        continue;
      }

      if (b === BlockId.Water) {
        if (y > 1) {
          if (
            isWaterReplaceableFlora(belowB) ||
            (belowB === BlockId.FlowingWater && this.getWaterLevel(x, y - 1, z) < 7)
          ) {
            this.setBlockInternal(x, y - 1, z, BlockId.FlowingWater, 7, dirtyChunks);
            this.enqueueWaterNeighbors(x, y - 1, z);
          }
        }
        if (supportedBelow) {
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const nx = x + dx;
            const nz = z + dz;
            if (!this.inBounds(nx, y, nz)) continue;
            const nb = this.getBlock(nx, y, nz);
            if (
              isWaterReplaceableFlora(nb) ||
              (nb === BlockId.FlowingWater && this.getWaterLevel(nx, y, nz) < 7)
            ) {
              this.setBlockInternal(nx, y, nz, BlockId.FlowingWater, 7, dirtyChunks);
              this.enqueueWaterNeighbors(nx, y, nz);
            }
          }
        }
        continue;
      }

      if (b === BlockId.FlowingWater) {
        const curLvl = this.getWaterLevel(x, y, z);
        const above = y + 1 < WORLD_HEIGHT ? this.getBlock(x, y + 1, z) : BlockId.Air;
        let expected = 0;
        if (isWaterBlock(above)) {
          expected = 7;
        } else {
          let maxN = 0;
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const nl = this.getWaterLevel(x + dx, y, z + dz);
            if (nl > maxN) maxN = nl;
          }
          expected = maxN - 1;
        }

        if (expected <= 0) {
          this.setBlockInternal(x, y, z, BlockId.Air, 0, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
          continue;
        }

        // Draining: strictly lower level without re-spreading outward!
        if (expected < curLvl) {
          this.setBlockInternal(x, y, z, BlockId.FlowingWater, expected, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
          continue;
        }

        if (expected > curLvl) {
          this.setBlockInternal(x, y, z, BlockId.FlowingWater, expected, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
        }

        if (
          y > 1 &&
          (isWaterReplaceableFlora(belowB) ||
            (belowB === BlockId.FlowingWater && this.getWaterLevel(x, y - 1, z) < 7))
        ) {
          this.setBlockInternal(x, y - 1, z, BlockId.FlowingWater, 7, dirtyChunks);
          this.enqueueWaterNeighbors(x, y - 1, z);
        } else if (expected > 1 && supportedBelow) {
          const nextLvl = expected - 1;
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const nx = x + dx;
            const nz = z + dz;
            if (!this.inBounds(nx, y, nz)) continue;
            const nb = this.getBlock(nx, y, nz);
            if (
              isWaterReplaceableFlora(nb) ||
              (nb === BlockId.FlowingWater && this.getWaterLevel(nx, y, nz) < nextLvl)
            ) {
              this.setBlockInternal(nx, y, nz, BlockId.FlowingWater, nextLvl, dirtyChunks);
              this.enqueueWaterNeighbors(nx, y, nz);
            }
          }
        }
      }
    }

    if (
      this.waterQueueHead > 512 &&
      this.waterQueueHead * 2 >= this.waterPendingQueue.length
    ) {
      this.waterPendingQueue.splice(0, this.waterQueueHead);
      this.waterQueueHead = 0;
    }

    for (const cKey of dirtyChunks) {
      const ch = this.chunks.get(cKey);
      if (ch && ch.meshBuilt) {
        this.rebuildChunkData(ch);
      }
    }
  }

  public getWaterFlowVector(
    x: number,
    y: number,
    z: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    out.set(0, 0, 0);
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const centerB = this.getBlock(ix, iy, iz);
    if (!isWaterBlock(centerB)) return out;
    const centerLvl = this.getWaterLevel(ix, iy, iz);
    if (centerLvl >= 8) {
      // Source block only pushes if adjacent to lower water/air
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nb = this.getBlock(ix + dx, iy, iz + dz);
        if (nb === BlockId.FlowingWater) {
          out.x += dx;
          out.z += dz;
        }
      }
    } else {
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nl = this.getWaterLevel(ix + dx, iy, iz + dz);
        if (nl > 0 && nl !== centerLvl) {
          const diff = centerLvl - nl;
          out.x += dx * diff;
          out.z += dz * diff;
        }
      }
    }
    if (out.lengthSq() > 0.001) {
      out.normalize();
    }
    return out;
  }

  public harvestBerryBush(x: number, y: number, z: number): number {
    if (this.getBlock(x, y, z) !== BlockId.BerryBushRipe) return 0;
    const yieldCount = 1 + Math.floor(Math.random() * 3);
    this.setBlock(x, y, z, BlockId.BerryBushEmpty);
    return yieldCount;
  }

  public harvestBlackberryBush(x: number, y: number, z: number): number {
    if (this.getBlock(x, y, z) !== BlockId.BlackberryBushRipe) return 0;
    const yieldCount = 1 + Math.floor(Math.random() * 3);
    this.setBlock(x, y, z, BlockId.BlackberryBushEmpty);
    return yieldCount;
  }

  public accumulateTundraSnow(center: THREE.Vector3, isRaining: boolean, dt: number) {
    if (!isRaining || Math.random() > Math.min(0.65, dt * 1.4)) return;
    const cx = Math.floor(center.x + (Math.random() - 0.5) * 28);
    const cz = Math.floor(center.z + (Math.random() - 0.5) * 28);
    if (!this.isTundraAt(cx, cz)) return;
    const sy = Math.round(this.getSurfaceYLoaded(cx, cz));
    const ground = this.getBlockLoadedOnly(cx, sy, cz);
    const above = this.getBlockLoadedOnly(cx, sy + 1, cz);
    if (
      (ground === BlockId.TundraTurf ||
        ground === BlockId.Turf ||
        ground === BlockId.TaigaTurf ||
        ground === BlockId.Stone ||
        ground === BlockId.SnowBlock) &&
      above === BlockId.Air &&
      this.isExposedToSky(cx, sy + 1, cz)
    ) {
      this.setBlock(cx, sy + 1, cz, BlockId.SnowLayer);
    }
  }

  public tickTemperatureIce(playerPos: THREE.Vector3, ambientTempC: number, dt: number) {
    if (ambientTempC >= 0) return;
    this.iceFreezeAccum += dt;
    if (this.iceFreezeAccum < 0.45) return;
    this.iceFreezeAccum = 0;

    const coldHard = ambientTempC < -10;
    const samples = coldHard ? 14 : 9;
    const dirtyChunks = new Set<number>();
    for (let i = 0; i < samples; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 2.2 + Math.random() * 14;
      const wx = Math.floor(playerPos.x + Math.cos(ang) * dist);
      const wz = Math.floor(playerPos.z + Math.sin(ang) * dist);
      if (!this.inBounds(wx, WATER_LEVEL, wz)) continue;
      if (!this.getChunkFast(Math.floor(wx / CHUNK_SIZE), Math.floor(wz / CHUNK_SIZE))) continue;
      if (!this.isExposedToSky(wx, WATER_LEVEL + 1, wz)) continue;
      const above = this.getBlockLoadedOnly(wx, WATER_LEVEL + 1, wz);
      if (above !== BlockId.Air) continue;
      const cur = this.getBlockLoadedOnly(wx, WATER_LEVEL, wz);
      if (coldHard) {
        if (cur === BlockId.Water || cur === BlockId.FragileIce) {
          this.fragileIceTimers.delete(`${wx},${WATER_LEVEL},${wz}`);
          this.setBlockInternal(wx, WATER_LEVEL, wz, BlockId.Ice, 0, dirtyChunks);
        }
      } else if (cur === BlockId.Water) {
        this.setBlockInternal(wx, WATER_LEVEL, wz, BlockId.FragileIce, 0, dirtyChunks);
      }
    }
    for (const ck of dirtyChunks) {
      const ch = this.chunks.get(ck);
      if (ch && ch.meshBuilt) {
        this.rebuildChunkData(ch);
      }
    }
  }

  public touchFragileIce(bx: number, by: number, bz: number, dt: number): boolean {
    if (!this.inBounds(bx, by, bz)) return false;
    if (this.getBlockLoadedOnly(bx, by, bz) !== BlockId.FragileIce) return false;
    const key = `${bx},${by},${bz}`;
    const next = (this.fragileIceTimers.get(key) ?? 0) + dt;
    if (next >= 5.0) {
      this.fragileIceTimers.delete(key);
      this.setBlock(bx, by, bz, BlockId.Water);
      return true;
    }
    this.fragileIceTimers.set(key, next);
    return false;
  }

  public harvestAloeBush(x: number, y: number, z: number): number {
    if (this.getBlock(x, y, z) !== BlockId.AloeBush) return 0;
    const yieldCount = 2 + Math.floor(Math.random() * 2); // 2-3 Алоэ-смола
    this.setBlock(x, y, z, BlockId.Air);
    return yieldCount;
  }

  public isWaterNearForSoil(x: number, y: number, z: number): boolean {
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dy = 0; dy <= 1; dy++) {
          const b = this.getBlockLoadedOnly(x + dx, y + dy, z + dz);
          if (isWaterBlock(b)) return true;
        }
      }
    }
    return false;
  }

  public tillSoil(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z) || y + 1 >= WORLD_HEIGHT) return false;
    const target = this.getBlock(x, y, z);
    if (target !== BlockId.Dirt && target !== BlockId.Turf && target !== BlockId.TaigaTurf) return false;
    const above = this.getBlock(x, y + 1, z);
    if (above !== BlockId.Air && above !== BlockId.SnowLayer) return false;
    if (above === BlockId.SnowLayer) {
      this.setBlock(x, y + 1, z, BlockId.Air);
    }
    const wet = this.isWaterNearForSoil(x, y, z);
    this.setBlock(x, y, z, wet ? BlockId.TilledSoilWet : BlockId.TilledSoilDry);
    return true;
  }

  public plantWheatSeeds(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z) || y + 1 >= WORLD_HEIGHT) return false;
    if (this.getBlock(x, y, z) !== BlockId.TilledSoilWet) return false;
    const above = this.getBlock(x, y + 1, z);
    if (above !== BlockId.Air && above !== BlockId.SnowLayer) return false;
    this.setBlock(x, y + 1, z, BlockId.Wheat1);
    return true;
  }

  public tickFlora(dt: number, isRaining: boolean) {
    if (this.berryRegrowTimers.size > 0) {
      const rate = isRaining ? 1.35 : 1.0;
      const ready: [number, number, number, string][] = [];
      for (const [key, remaining] of this.berryRegrowTimers.entries()) {
        const next = remaining - dt * rate;
        if (next <= 0) {
          const [bx, by, bz] = key.split(',').map(Number);
          ready.push([bx, by, bz, key]);
        } else {
          this.berryRegrowTimers.set(key, next);
        }
      }
      for (const [bx, by, bz, key] of ready) {
        this.berryRegrowTimers.delete(key);
        const cur = this.getBlock(bx, by, bz);
        if (cur === BlockId.BerryBushEmpty || cur === BlockId.BerryBushSapling) {
          this.setBlock(bx, by, bz, BlockId.BerryBushRipe);
        } else if (cur === BlockId.BlackberryBushEmpty || cur === BlockId.BlackberryBushSapling) {
          this.setBlock(bx, by, bz, BlockId.BlackberryBushRipe);
        } else if (cur === BlockId.ThornyBushSapling) {
          this.setBlock(bx, by, bz, BlockId.ThornyBush);
        }
      }
    }

    if (this.farmBlockCoords.size === 0) return;
    this.farmHydrationAccum += dt;
    const checkHydration = this.farmHydrationAccum >= 0.85;
    if (checkHydration) this.farmHydrationAccum = 0;

    const soilUpdates: [number, number, number, BlockId][] = [];
    const cropUpdates: [number, number, number, BlockId][] = [];

    for (const [key, timer] of this.farmBlockCoords.entries()) {
      const [bx, by, bz] = key.split(',').map(Number);
      const cur = this.getBlockLoadedOnly(bx, by, bz);
      if (cur === BlockId.TilledSoilDry || cur === BlockId.TilledSoilWet) {
        if (checkHydration) {
          const wet = this.isWaterNearForSoil(bx, by, bz);
          const want = wet ? BlockId.TilledSoilWet : BlockId.TilledSoilDry;
          if (cur !== want) {
            soilUpdates.push([bx, by, bz, want]);
          }
        }
      } else if (
        cur === BlockId.Wheat1 ||
        cur === BlockId.Wheat2 ||
        cur === BlockId.Wheat3 ||
        cur === BlockId.Wheat4
      ) {
        const soilBelow = by > 1 ? this.getBlockLoadedOnly(bx, by - 1, bz) : BlockId.Air;
        if (soilBelow !== BlockId.TilledSoilWet) continue;
        const next = timer - dt;
        if (next <= 0) {
          const nextStage =
            cur === BlockId.Wheat1
              ? BlockId.Wheat2
              : cur === BlockId.Wheat2
              ? BlockId.Wheat3
              : cur === BlockId.Wheat3
              ? BlockId.Wheat4
              : BlockId.Wheat5;
          cropUpdates.push([bx, by, bz, nextStage]);
        } else {
          this.farmBlockCoords.set(key, next);
        }
      } else {
        this.farmBlockCoords.delete(key);
      }
    }

    if (soilUpdates.length > 0 || cropUpdates.length > 0) {
      const dirtyChunks = new Set<number>();
      for (const [bx, by, bz, nextId] of soilUpdates) {
        this.setBlockInternal(bx, by, bz, nextId, 0, dirtyChunks);
      }
      for (const [bx, by, bz, nextId] of cropUpdates) {
        this.setBlockInternal(bx, by, bz, nextId, 0, dirtyChunks);
      }
      for (const ck of dirtyChunks) {
        const ch = this.chunks.get(ck);
        if (ch && ch.meshBuilt) {
          this.rebuildChunkData(ch);
        }
      }
    }
  }

  public getNearestTorches(
    pos: THREE.Vector3,
    maxCount = 6,
    out: THREE.Vector3[] = [],
  ): THREE.Vector3[] {
    out.length = 0;
    if (this.torchCoords.size === 0 || maxCount <= 0) return out;
    const maxDistSq = 36 * 36;
    const d2s: number[] = [];

    for (const p of this.torchCoords.values()) {
      const d2 = p.distanceToSquared(pos);
      if (d2 >= maxDistSq) continue;
      if (out.length < maxCount) {
        out.push(p);
        d2s.push(d2);
      } else {
        let worstIdx = 0;
        let worstD2 = d2s[0];
        for (let i = 1; i < d2s.length; i++) {
          if (d2s[i] > worstD2) {
            worstD2 = d2s[i];
            worstIdx = i;
          }
        }
        if (d2 < worstD2) {
          out[worstIdx] = p;
          d2s[worstIdx] = d2;
        }
      }
    }
    return out;
  }

  public isSolid(x: number, y: number, z: number): boolean {
    const b = this.getBlock(x, y, z);
    return BLOCK_SOLID_LUT[b] === 1;
  }

  public isBlockIdSolid(b: BlockId): boolean {
    return BLOCK_SOLID_LUT[b] === 1;
  }

  public isExposedToSky(x: number, y: number, z: number): boolean {
    if (y < 0 || y >= WORLD_HEIGHT) return true;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunkFast(cx, cz);
    if (!chunk) return true;
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return y >= chunk.topSkyBlock[lx + lz * CHUNK_SIZE];
  }

  public isShadedAt(x: number, y: number, z: number): boolean {
    if (!this.isExposedToSky(x, y, z)) return true;
    const maxCheckY = Math.min(WORLD_HEIGHT - 1, y + 18);
    for (let cy = y + 1; cy <= maxCheckY; cy++) {
      const b = this.getBlockLoaded(x, cy, z);
      if (
        b === BlockId.Leaves ||
        b === BlockId.InfectedLeaves ||
        b === BlockId.PalmLeaves ||
        b === BlockId.SpruceLeaves ||
        b === BlockId.PineLeaves ||
        b === BlockId.WoodLog ||
        b === BlockId.PalmLog ||
        b === BlockId.InfectedWoodLog ||
        b === BlockId.WastelandLog ||
        b === BlockId.SpruceLog ||
        b === BlockId.MossySpruceLog ||
        b === BlockId.PineLog
      ) {
        return true;
      }
    }
    return false;
  }

  public getSkyLightAt(x: number, y: number, z: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (!this.inBounds(ix, iy, iz)) return 1.0;
    if (this.isExposedToSky(ix, iy, iz)) return 1.0;

    for (let dist = 1; dist <= 3; dist++) {
      if (
        this.isExposedToSky(ix + dist, iy + 1, iz) ||
        this.isExposedToSky(ix - dist, iy + 1, iz) ||
        this.isExposedToSky(ix, iy + 1, iz + dist) ||
        this.isExposedToSky(ix, iy + 1, iz - dist)
      ) {
        return dist === 1 ? 0.68 : dist === 2 ? 0.38 : 0.18;
      }
    }
    return 0.07;
  }

  public findDeepCavePoint(
    center: THREE.Vector3,
    minDist = 10,
    maxDist = 68,
    maxY = 144,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 40; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      const skyTop = chunk.topSkyBlock[lx + lz * CHUNK_SIZE];
      const topLimit = Math.min(maxY, skyTop - 4);
      if (topLimit < 109) continue;

      const offset = Math.floor(Math.random() * (topLimit - 107));
      const range = topLimit - 107 + 1;
      for (let step = 0; step < range; step++) {
        const y = 107 + ((offset + step) % range);
        const floorB = chunk.blocks[this.localIdx(lx, y - 1, lz)] as BlockId;
        if (floorB !== BlockId.Stone && floorB !== BlockId.MossyStone && floorB !== BlockId.Dirt) continue;
        const b0 = chunk.blocks[this.localIdx(lx, y, lz)] as BlockId;
        const b1 = chunk.blocks[this.localIdx(lx, y + 1, lz)] as BlockId;
        if (
          (b0 === BlockId.Air || b0 === BlockId.CaveMoss) &&
          b1 === BlockId.Air
        ) {
          return new THREE.Vector3(x + 0.5, y + 0.04, z + 0.5);
        }
      }
    }
    return null;
  }

  public findCaveAirPoint(
    center: THREE.Vector3,
    minDist = 10,
    maxDist = 66,
    maxY = 148,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 36; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      const skyTop = chunk.topSkyBlock[lx + lz * CHUNK_SIZE];
      const topLimit = Math.min(maxY, skyTop - 3);
      if (topLimit < 110) continue;

      const offset = Math.floor(Math.random() * (topLimit - 108));
      const range = topLimit - 108 + 1;
      for (let step = 0; step < range; step++) {
        const y = 108 + ((offset + step) % range);
        if (
          chunk.blocks[this.localIdx(lx, y, lz)] === BlockId.Air &&
          chunk.blocks[this.localIdx(lx, y + 1, lz)] === BlockId.Air
        ) {
          return new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
        }
      }
    }
    return null;
  }

  public findCaveCeilingRoost(
    center: THREE.Vector3,
    minDist = 10,
    maxDist = 66,
    maxY = 156,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 44; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      const skyTop = chunk.topSkyBlock[lx + lz * CHUNK_SIZE];
      const topLimit = Math.min(maxY, skyTop - 3);
      if (topLimit < 110) continue;

      const offset = Math.floor(Math.random() * (topLimit - 108));
      const range = topLimit - 108 + 1;
      for (let step = 0; step < range; step++) {
        const y = 109 + ((offset + step) % range);
        const ceilB = chunk.blocks[this.localIdx(lx, y + 1, lz)] as BlockId;
        // Never roost on Dripstone
        if (ceilB !== BlockId.Stone && ceilB !== BlockId.MossyStone && ceilB !== BlockId.Dirt) continue;
        if (
          chunk.blocks[this.localIdx(lx, y, lz)] === BlockId.Air &&
          chunk.blocks[this.localIdx(lx, y - 1, lz)] === BlockId.Air
        ) {
          return new THREE.Vector3(x + 0.5, y + 0.35, z + 0.5);
        }
      }
    }
    return null;
  }

  public findBeachPoint(
    center: THREE.Vector3,
    minDist = 8,
    maxDist = 52,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 42; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      const sy = chunk.surfaceTop[lx + lz * CHUNK_SIZE];
      if (sy < WATER_LEVEL || sy > WATER_LEVEL + 4) continue;
      const groundB = chunk.blocks[this.localIdx(lx, sy, lz)] as BlockId;
      if (groundB !== BlockId.Sand) continue;
      if (chunk.blocks[this.localIdx(lx, sy + 1, lz)] === BlockId.Air) {
        return new THREE.Vector3(x + 0.5, sy + 1.04, z + 0.5);
      }
    }
    return null;
  }

  public findWaterSwimPoint(
    center: THREE.Vector3,
    minDist = 5,
    maxDist = 38,
    excludeInfected = true,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 36; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      if (excludeInfected && this.isInfectedAt(x, z)) continue;
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      if (
        chunk.blocks[this.localIdx(lx, WATER_LEVEL, lz)] === BlockId.Water &&
        chunk.blocks[this.localIdx(lx, WATER_LEVEL - 1, lz)] === BlockId.Water
      ) {
        return new THREE.Vector3(x + 0.5, WATER_LEVEL - 0.35, z + 0.5);
      }
    }
    return null;
  }

  public findOceanSwimPoint(
    center: THREE.Vector3,
    minDist = 10,
    maxDist = 64,
    minDepthBelowSurface = 5,
    maxDepthBelowSurface = 14,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 6;
    for (let attempt = 0; attempt < 40; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.x + Math.cos(ang) * dist)));
      const z = Math.floor(Math.max(-clampLim, Math.min(clampLim, center.z + Math.sin(ang) * dist)));
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const chunk = this.getChunkFast(cx, cz);
      if (!chunk) continue;
      const lx = x - cx * CHUNK_SIZE;
      const lz = z - cz * CHUNK_SIZE;
      if (!isWaterBlock(chunk.blocks[this.localIdx(lx, WATER_LEVEL, lz)] as BlockId)) continue;
      let bottomY = WATER_LEVEL;
      for (let y = WATER_LEVEL; y >= 132; y--) {
        const b = chunk.blocks[this.localIdx(lx, y, lz)] as BlockId;
        if (!isSubmergedBlock(b)) {
          bottomY = y + 1;
          break;
        }
      }
      const maxAllowY = WATER_LEVEL - minDepthBelowSurface;
      const minAllowY = Math.max(bottomY + 0.6, WATER_LEVEL - maxDepthBelowSurface);
      if (maxAllowY < minAllowY) continue;
      const spawnY = minAllowY + Math.random() * (maxAllowY - minAllowY);
      return new THREE.Vector3(x + 0.5, spawnY, z + 0.5);
    }
    return null;
  }

  public getBiomeNameAt(x: number, z: number): string {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const surf = this.getBaseSurfaceTop(ix, iz);
    if (surf.inArchipelago && !surf.isOceanWater) return 'Архипелаг';
    if (surf.isWarmOcean) return 'Тёплый океан';
    if (surf.isOceanWater) return 'Океан';
    if (surf.isOceanCoast) return 'Побережье';
    if (surf.infected) return 'Заражённый лес';
    if (surf.tundra) return 'Тундра';
    if (surf.taiga) return 'Тайга';
    if (surf.wasteland) return 'Пустошь';
    if (surf.desert) return 'Пустыня';
    if (surf.isRiverWater) return 'Река';
    if (surf.isPondWater) return 'Озеро';
    if (surf.hillOffset >= 15) return 'Скалистые холмы';
    if (surf.hillOffset >= 7) return 'Холмистый лес';
    return 'Лесная равнина';
  }

  public locateBiome(
    fromX: number,
    fromZ: number,
    query: string,
  ): { x: number; y: number; z: number; biomeId: string; biomeRu: string } | null {
    const norm = query.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const aliasMap: Record<string, { id: string; ru: string }> = {
      infected_forest: { id: 'infected_forest', ru: 'Заражённый лес' },
      infected: { id: 'infected_forest', ru: 'Заражённый лес' },
      wasteland: { id: 'wasteland', ru: 'Пустошь' },
      slums_biome: { id: 'wasteland', ru: 'Пустошь' },
      taiga: { id: 'taiga', ru: 'Тайга' },
      tundra: { id: 'tundra', ru: 'Тундра' },
      desert: { id: 'desert', ru: 'Пустыня' },
      coast: { id: 'coast', ru: 'Побережье' },
      beach: { id: 'coast', ru: 'Побережье' },
      warm_ocean: { id: 'warm_ocean', ru: 'Тёплый океан' },
      warm_sea: { id: 'warm_ocean', ru: 'Тёплый океан' },
      coral_ocean: { id: 'warm_ocean', ru: 'Тёплый океан' },
      теплый_океан: { id: 'warm_ocean', ru: 'Тёплый океан' },
      тёплый_океан: { id: 'warm_ocean', ru: 'Тёплый океан' },
      ocean: { id: 'ocean', ru: 'Океан' },
      sea: { id: 'ocean', ru: 'Океан' },
      archipelago: { id: 'archipelago', ru: 'Архипелаг' },
      islands: { id: 'archipelago', ru: 'Архипелаг' },
      river: { id: 'river', ru: 'Река' },
      pond: { id: 'pond', ru: 'Озеро' },
      lake: { id: 'pond', ru: 'Озеро' },
      rocky_hills: { id: 'rocky_hills', ru: 'Скалистые холмы' },
      hills: { id: 'rocky_hills', ru: 'Скалистые холмы' },
      hilly_forest: { id: 'hilly_forest', ru: 'Холмистый лес' },
      forest_plains: { id: 'forest_plains', ru: 'Лесная равнина' },
      forest: { id: 'forest_plains', ru: 'Лесная равнина' },
      plains: { id: 'forest_plains', ru: 'Лесная равнина' },
    };
    const spec = aliasMap[norm];
    if (!spec) return null;

    const matchesAt = (x: number, z: number): boolean => {
      if (Math.abs(x) > WORLD_BOUND_LIMIT - 16 || Math.abs(z) > WORLD_BOUND_LIMIT - 16) {
        return false;
      }
      const surf = this.getBaseSurfaceTop(x, z);
      switch (spec.id) {
        case 'archipelago':
          return surf.inArchipelago && !surf.isOceanWater;
        case 'warm_ocean':
          return surf.isWarmOcean;
        case 'ocean':
          return surf.isOceanWater;
        case 'coast':
          return surf.isOceanCoast && !surf.isOceanWater;
        case 'infected_forest':
          return surf.infected;
        case 'wasteland':
          return surf.wasteland;
        case 'taiga':
          return surf.taiga;
        case 'tundra':
          return surf.tundra;
        case 'desert':
          return surf.desert;
        case 'river':
          return surf.isRiverWater;
        case 'pond':
          return surf.isPondWater && !surf.isRiverWater && !surf.isOceanWater;
        case 'rocky_hills':
          return (
            !surf.inArchipelago &&
            !surf.isOceanWater &&
            !surf.isOceanCoast &&
            !surf.infected &&
            !surf.wasteland &&
            !surf.taiga &&
            !surf.tundra &&
            !surf.desert &&
            !surf.isRiverWater &&
            !surf.isPondWater &&
            surf.hillOffset >= 15
          );
        case 'hilly_forest':
          return (
            !surf.inArchipelago &&
            !surf.isOceanWater &&
            !surf.isOceanCoast &&
            !surf.infected &&
            !surf.wasteland &&
            !surf.taiga &&
            !surf.tundra &&
            !surf.desert &&
            !surf.isRiverWater &&
            !surf.isPondWater &&
            surf.hillOffset >= 7 &&
            surf.hillOffset < 15
          );
        case 'forest_plains':
        default:
          return (
            !surf.inArchipelago &&
            !surf.isOceanWater &&
            !surf.isOceanCoast &&
            !surf.infected &&
            !surf.wasteland &&
            !surf.taiga &&
            !surf.tundra &&
            !surf.desert &&
            !surf.isRiverWater &&
            !surf.isPondWater &&
            surf.hillOffset < 7
          );
      }
    };

    const fx = Math.round(fromX);
    const fz = Math.round(fromZ);
    if (matchesAt(fx, fz)) {
      const y = Math.max(WATER_LEVEL + 1, Math.round(this.getSurfaceYLoaded(fx, fz)));
      return { x: fx, y, z: fz, biomeId: spec.id, biomeRu: spec.ru };
    }

    let best: { x: number; z: number; dist: number } | null = null;
    for (let r = 8; r <= 2400; r += r < 160 ? 8 : r < 640 ? 16 : 32) {
      const steps = Math.max(16, Math.min(72, Math.round((2 * Math.PI * r) / 16)));
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const tx = Math.round(fx + Math.cos(ang) * r);
        const tz = Math.round(fz + Math.sin(ang) * r);
        if (matchesAt(tx, tz)) {
          const d = Math.hypot(tx - fx, tz - fz);
          if (!best || d < best.dist) {
            best = { x: tx, z: tz, dist: d };
          }
        }
      }
      if (best) break;
    }

    if (!best && spec.id === 'infected_forest') {
      const CELL = 300;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      for (let rad = 0; rad <= 12 && !best; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            const isOrigin = rcx === 0 && rcz === 0;
            if (!isOrigin && hash2D(rcx, rcz, this.seed + 901) >= 0.52) continue;
            const bx = isOrigin
              ? 135
              : Math.round(rcx * CELL + 70 + hash2D(rcx, rcz, this.seed + 902) * (CELL - 140));
            const bz = isOrigin
              ? 115
              : Math.round(rcz * CELL + 70 + hash2D(rcx, rcz, this.seed + 903) * (CELL - 140));
            if (!matchesAt(bx, bz)) continue;
            const d = Math.hypot(bx - fx, bz - fz);
            if (!best || d < best.dist) best = { x: bx, z: bz, dist: d };
          }
        }
      }
    } else if (!best && spec.id === 'wasteland') {
      const CELL = WASTELAND_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      for (let rad = 0; rad <= 12 && !best; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            const isOrigin = rcx === -1 && rcz === 0;
            if (!isOrigin && hash2D(rcx, rcz, this.seed + 1201) >= 0.62) continue;
            const bx = isOrigin
              ? -205
              : Math.round(rcx * CELL + 88 + hash2D(rcx, rcz, this.seed + 1202) * (CELL - 176));
            const bz = isOrigin
              ? 120
              : Math.round(rcz * CELL + 88 + hash2D(rcx, rcz, this.seed + 1203) * (CELL - 176));
            if (!matchesAt(bx, bz)) continue;
            const d = Math.hypot(bx - fx, bz - fz);
            if (!best || d < best.dist) best = { x: bx, z: bz, dist: d };
          }
        }
      }
    } else if (!best && (spec.id === 'taiga' || spec.id === 'tundra' || spec.id === 'desert')) {
      const CELL =
        spec.id === 'taiga' ? TAIGA_CELL_SIZE : spec.id === 'tundra' ? TUNDRA_CELL_SIZE : DESERT_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      for (let rad = 0; rad <= 14 && !best; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            let bx = 0;
            let bz = 0;
            if (spec.id === 'taiga') {
              const isOrigin = rcx === 0 && rcz === -1;
              if (!isOrigin && hash2D(rcx, rcz, this.seed + 2101) >= 0.56) continue;
              bx = isOrigin ? 185 : Math.round(rcx * CELL + 120 + hash2D(rcx, rcz, this.seed + 2102) * (CELL - 240));
              bz = isOrigin ? -245 : Math.round(rcz * CELL + 120 + hash2D(rcx, rcz, this.seed + 2103) * (CELL - 240));
            } else if (spec.id === 'tundra') {
              const isOrigin = rcx === 0 && rcz === -1;
              if (!isOrigin && hash2D(rcx, rcz, this.seed + 2201) >= 0.52) continue;
              bx = isOrigin ? 230 : Math.round(rcx * CELL + 125 + hash2D(rcx, rcz, this.seed + 2202) * (CELL - 250));
              bz = isOrigin ? -435 : Math.round(rcz * CELL + 125 + hash2D(rcx, rcz, this.seed + 2203) * (CELL - 250));
            } else {
              const isOrigin = rcx === -1 && rcz === -1;
              if (!isOrigin && hash2D(rcx, rcz, this.seed + 2301) >= 0.58) continue;
              bx = isOrigin ? -280 : Math.round(rcx * CELL + 110 + hash2D(rcx, rcz, this.seed + 2302) * (CELL - 220));
              bz = isOrigin ? -115 : Math.round(rcz * CELL + 110 + hash2D(rcx, rcz, this.seed + 2303) * (CELL - 220));
            }
            if (!matchesAt(bx, bz)) continue;
            const d = Math.hypot(bx - fx, bz - fz);
            if (!best || d < best.dist) best = { x: bx, z: bz, dist: d };
          }
        }
      }
    } else if (!best && spec.id === 'archipelago') {
      const CELL = 340;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      for (let rad = 0; rad <= 14 && !best; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            if (hash2D(rcx, rcz, this.seed + 9301) >= 0.62) continue;
            const ax = Math.round(rcx * CELL + 68 + hash2D(rcx, rcz, this.seed + 9302) * (CELL - 136));
            const az = Math.round(rcz * CELL + 68 + hash2D(rcx, rcz, this.seed + 9303) * (CELL - 136));
            if (!matchesAt(ax, az)) continue;
            const d = Math.hypot(ax - fx, az - fz);
            if (!best || d < best.dist) best = { x: ax, z: az, dist: d };
          }
        }
      }
    }

    if (!best) return null;
    const y = Math.max(WATER_LEVEL + 1, Math.round(this.getSurfaceYLoaded(best.x, best.z)));
    return { x: best.x, y, z: best.z, biomeId: spec.id, biomeRu: spec.ru };
  }

  public locateStructure(
    fromX: number,
    fromZ: number,
    query: string,
  ): { x: number; y: number; z: number; structureId: string; structureRu: string } | null {
    const norm = query.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const aliasMap: Record<string, { id: string; ru: string }> = {
      goblin_village: { id: 'goblin_village', ru: 'Трущобы гоблинов' },
      goblin_slums: { id: 'goblin_village', ru: 'Трущобы гоблинов' },
      slums: { id: 'goblin_village', ru: 'Трущобы гоблинов' },
      village: { id: 'goblin_village', ru: 'Трущобы гоблинов' },
      goblin_camp: { id: 'goblin_camp', ru: 'Лагерь гоблинов' },
      camp: { id: 'goblin_camp', ru: 'Лагерь гоблинов' },
      infected_altar: { id: 'infected_altar', ru: 'Алтарь Лича' },
      lich_altar: { id: 'infected_altar', ru: 'Алтарь Лича' },
      altar: { id: 'infected_altar', ru: 'Алтарь Лича' },
      crab_altar: { id: 'crab_altar', ru: 'Алтарь Королевского краба' },
      king_crab_altar: { id: 'crab_altar', ru: 'Алтарь Королевского краба' },
      tiger_cave: { id: 'tiger_cave', ru: 'Пещера Тигра' },
      amur_tiger_cave: { id: 'tiger_cave', ru: 'Пещера Тигра' },
      sunken_ship: { id: 'sunken_ship', ru: 'Затонувший корабль' },
      shipwreck: { id: 'sunken_ship', ru: 'Затонувший корабль' },
      корабль: { id: 'sunken_ship', ru: 'Затонувший корабль' },
      затонувший_корабль: { id: 'sunken_ship', ru: 'Затонувший корабль' },
      octopus_altar: { id: 'octopus_altar', ru: 'Осьминожий алтарь' },
      осьминожий_алтарь: { id: 'octopus_altar', ru: 'Осьминожий алтарь' },
    };
    const spec = aliasMap[norm];
    if (!spec) return null;

    const fx = Math.round(fromX);
    const fz = Math.round(fromZ);
    const bestRef: { val: { x: number; z: number; dist: number } | null } = { val: null };
    const consider = (x: number, z: number) => {
      if (Math.abs(x) > WORLD_BOUND_LIMIT - 24 || Math.abs(z) > WORLD_BOUND_LIMIT - 24) return;
      const d = Math.hypot(x - fx, z - fz);
      if (!bestRef.val || d < bestRef.val.dist) {
        bestRef.val = { x: Math.round(x), z: Math.round(z), dist: d };
      }
    };

    if (spec.id === 'sunken_ship') {
      const CELL = SUNKEN_SHIP_CELL;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 18; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const s = getSunkenShipCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (s) {
              consider(s.cx, s.cz);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'octopus_altar') {
      const CELL = OCTOPUS_ALTAR_CELL;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 20; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const oa = getOctopusAltarCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (oa) {
              consider(oa.ax, oa.az);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'tiger_cave') {
      const CELL = TUNDRA_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 14; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const tc = getTigerCaveCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (tc) {
              consider(tc.cx, tc.cz);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'goblin_village') {
      const CELL = WASTELAND_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 14; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const slum = getSlumTownCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (slum) {
              consider(slum.cx, slum.cz);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'goblin_camp') {
      const cx0 = Math.floor(fx / CAMP_CELL_SIZE);
      const cz0 = Math.floor(fz / CAMP_CELL_SIZE);
      let foundShell = -1;
      for (let rad = 0; rad <= 16; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const camp = getSettlementCampCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (camp) {
              consider(camp.cx, camp.cz);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
      const wcx0 = Math.floor(fx / WASTELAND_EXTRA_CAMP_CELL);
      const wcz0 = Math.floor(fz / WASTELAND_EXTRA_CAMP_CELL);
      const maxW = Math.min(20, bestRef.val ? Math.ceil(bestRef.val.dist / WASTELAND_EXTRA_CAMP_CELL) + 1 : 20);
      for (let rad = 0; rad <= maxW; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const wCamp = getWastelandExtraCampCandidate(wcx0 + dx, wcz0 + dz, this.seed);
            if (wCamp) consider(wCamp.cx, wCamp.cz);
          }
        }
      }
    } else if (spec.id === 'infected_altar') {
      const CELL = 300;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 16; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            const isOriginCell = rcx === 0 && rcz === 0;
            if (!isOriginCell && hash2D(rcx, rcz, this.seed + 901) >= 0.52) continue;
            if (!isOriginCell && hash2D(rcx, rcz, this.seed + 905) >= 0.65) continue;
            const bx = isOriginCell
              ? 135
              : Math.round(rcx * CELL + 70 + hash2D(rcx, rcz, this.seed + 902) * (CELL - 140));
            const bz = isOriginCell
              ? 115
              : Math.round(rcz * CELL + 70 + hash2D(rcx, rcz, this.seed + 903) * (CELL - 140));
            consider(bx, bz);
            if (foundShell < 0) foundShell = rad;
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'crab_altar') {
      const CELL = 340;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 18; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rcx = cx0 + dx;
            const rcz = cz0 + dz;
            if (hash2D(rcx, rcz, this.seed + 9301) >= 0.62) continue;
            const ax = Math.round(rcx * CELL + 68 + hash2D(rcx, rcz, this.seed + 9302) * (CELL - 136));
            const az = Math.round(rcz * CELL + 68 + hash2D(rcx, rcz, this.seed + 9303) * (CELL - 136));
            if (Math.hypot(ax - 8, az - 8) < 175) continue;
            const centerCont =
              valueNoise2D(ax * 0.0026, az * 0.0026, this.seed + 101) * 0.72 +
              valueNoise2D(ax * 0.0085, az * 0.0085, this.seed + 102) * 0.28;
            if (centerCont >= 0.286) continue;
            consider(ax, az);
            if (foundShell < 0) foundShell = rad;
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    }

    const best = bestRef.val;
    if (!best) return null;
    const y = Math.max(WATER_LEVEL + 1, Math.round(this.getSurfaceYLoaded(best.x, best.z)));
    return { x: best.x, y, z: best.z, structureId: spec.id, structureRu: spec.ru };
  }

  // Packed RGBA (little-endian uint32: 0xAABBGGRR) for fast map chunk rasterization
  public getColumnMapColor(wx: number, wz: number): number {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const ch = this.getChunkFast(cx, cz);
    const shade = (r: number, g: number, b: number) =>
      (0xff000000 | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)) >>> 0;

    if (ch) {
      const lx = ix - cx * CHUNK_SIZE;
      const lz = iz - cz * CHUNK_SIZE;
      const surfHint = ch.surfaceTop[lx + lz * CHUNK_SIZE];
      const scanTop = Math.min(WORLD_HEIGHT - 2, Math.max(WATER_LEVEL + 2, surfHint + 16));
      const scanBot = Math.max(100, surfHint - 2);
      let topB = BlockId.Turf;
      let topY = WATER_LEVEL;
      for (let y = scanTop; y >= scanBot; y--) {
        const b = ch.blocks[this.localIdx(lx, y, lz)] as BlockId;
      if (
        b === BlockId.Air ||
        b === BlockId.TallGrass ||
        b === BlockId.LongGrass ||
        b === BlockId.DryGrass ||
        b === BlockId.WildFlower ||
        b === BlockId.Torch
      ) {
        continue;
      }
      topB = b;
      topY = y;
      break;
    }

    if (isSubmergedBlock(topB)) {
      const inf = this.isInfectedAt(ix, iz);
      if (inf) return shade(108, 34, 148);
      if (this.isWarmOceanAt(ix, iz)) return shade(72, 198, 224);
      return shade(42, 118, 224);
    }
    if (topB === BlockId.Ice || topB === BlockId.FragileIce) {
      return topB === BlockId.FragileIce ? shade(186, 224, 246) : shade(128, 206, 248);
    }
    if (topB === BlockId.SnowBlock || topB === BlockId.SnowLayer || topB === BlockId.TundraTurf) {
      return shade(234, 242, 248);
    }
    if (topB === BlockId.TaigaTurf) return shade(46, 108, 78);
    if (topB === BlockId.SpruceLeaves || topB === BlockId.PineLeaves) return shade(32, 78, 56);
    if (topB === BlockId.Sand) return shade(228, 206, 142);
    if (topB === BlockId.Cactus || topB === BlockId.CactusFruit) return shade(52, 146, 62);
    if (topB === BlockId.Gravel) return shade(146, 142, 138);
    if (topB === BlockId.Mud) return shade(76, 52, 34);
    if (topB === BlockId.TilledSoilDry) return shade(108, 74, 44);
    if (topB === BlockId.TilledSoilWet) return shade(62, 38, 22);
    if (
      topB === BlockId.Wheat1 ||
      topB === BlockId.Wheat2 ||
      topB === BlockId.Wheat3 ||
      topB === BlockId.Wheat4 ||
      topB === BlockId.Wheat5
    ) {
      return shade(184, 162, 62);
    }
    if (topB === BlockId.AloeBush) return shade(62, 174, 112);
    if (
      topB === BlockId.BlackberryBushRipe ||
      topB === BlockId.BlackberryBushEmpty ||
      topB === BlockId.BlackberryBushSapling
    ) {
      return shade(62, 42, 86);
    }
    if (topB === BlockId.ThornyBush || topB === BlockId.ThornyBushSapling) return shade(116, 98, 66);
    if (topB === BlockId.CrabAltarClaw) return shade(224, 92, 64);
    if (topB === BlockId.InfectedTurf) return shade(58, 26, 84);
    if (topB === BlockId.InfectedLeaves) return shade(88, 32, 138);
    if (topB === BlockId.Leaves || topB === BlockId.PalmLeaves) return shade(52, 118, 44);
    if (topB === BlockId.WastelandLog) return shade(126, 114, 96);
    if (
      topB === BlockId.Planks ||
      topB === BlockId.WoodLog ||
      topB === BlockId.PalmLog ||
      topB === BlockId.SpruceLog ||
      topB === BlockId.MossySpruceLog ||
      topB === BlockId.PineLog
    ) {
      return shade(176, 130, 74);
    }
    if (
      topB === BlockId.Stone ||
      topB === BlockId.Cobblestone ||
      topB === BlockId.Boulder ||
      topB === BlockId.BrickWall
    ) {
      return shade(128, 126, 124);
    }
    if (topB === BlockId.Altar) return shade(196, 84, 248);
    const lift = Math.max(-12, Math.min(26, (topY - 156) * 2));
    if (this.isWastelandAt(ix, iz)) {
      return shade(128 + Math.round(lift * 0.55), 112 + Math.round(lift * 0.45), 84 + Math.round(lift * 0.35));
    }
    return shade(78 + lift, 148 + lift, 58 + Math.round(lift * 0.5));
  }

  const surf = this.getBaseSurfaceTop(ix, iz);
  if (surf.isPondWater) {
    if (surf.tundra || surf.taiga) return shade(128, 206, 248);
    return surf.infected
      ? shade(108, 34, 148)
      : surf.isWarmOcean
      ? shade(72, 198, 224)
      : surf.isOceanWater
      ? shade(30, 96, 204)
      : shade(46, 124, 228);
  }
  if (surf.tundra) return shade(234, 242, 248);
  if (surf.taiga) return shade(46, 108, 78);
  if (surf.isPondSand || surf.desert) return shade(228, 206, 142);
  if (surf.infected) return shade(62, 28, 92);
  if (surf.hillOffset >= 18) return shade(126, 124, 122);
  const lift = Math.max(-10, Math.min(24, surf.hillOffset));
  if (surf.wasteland) {
    return shade(128 + Math.round(lift * 0.55), 112 + Math.round(lift * 0.45), 84 + Math.round(lift * 0.35));
  }
  return shade(78 + lift, 146 + lift, 58 + Math.round(lift * 0.5));
}

public getSurfaceYLoaded(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const cx = Math.floor(ix / CHUNK_SIZE);
  const cz = Math.floor(iz / CHUNK_SIZE);
  const chunk = this.getChunkFast(cx, cz);
  if (!chunk) {
    const surf = this.getBaseSurfaceTop(ix, iz);
    return surf.isPondWater ? WATER_LEVEL : surf.turfY;
  }
  const lx = ix - cx * CHUNK_SIZE;
  const lz = iz - cz * CHUNK_SIZE;
  const startY = Math.min(WORLD_HEIGHT - 2, chunk.maxY);

  for (let y = startY; y >= 1; y--) {
    const b = chunk.blocks[lx + lz * CHUNK_SIZE + y * 256];
    if (BLOCK_SURFACE_IGNORED_LUT[b] === 0) {
      return y;
    }
  }
  return 156;
}

public getSurfaceY(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const cx = Math.floor(ix / CHUNK_SIZE);
  const cz = Math.floor(iz / CHUNK_SIZE);
  const chunk = this.getOrGenerateChunk(cx, cz);
  const lx = ix - cx * CHUNK_SIZE;
  const lz = iz - cz * CHUNK_SIZE;
  const startY = Math.min(WORLD_HEIGHT - 2, chunk.maxY);

  for (let y = startY; y >= 1; y--) {
    const b = chunk.blocks[lx + lz * CHUNK_SIZE + y * 256];
    if (BLOCK_SURFACE_IGNORED_LUT[b] === 0) {
      return y;
    }
  }
  return 156;
}

  // Stream chunks around player position cleanly within strict ms frame budget.
  // Returns true if heavy chunk generation or mesh building ran on this frame.
  public updateStreaming(
    playerPos: THREE.Vector3,
    renderDistance: number,
    maxBuildsPerFrame = 2,
    isMobile = false,
  ): boolean {
    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);
    const movedChunk =
      pcx !== this.lastStreamPcx ||
      pcz !== this.lastStreamPcz ||
      renderDistance !== this.lastStreamDist;

    if (!movedChunk && !this.streamingDirty && this.pendingMeshQueue.length === 0) {
      return false;
    }

    const tStart = performance.now();
    let didHeavyWork = false;
    let generatedOuter = false;
    const genBudgetMs = isMobile ? 1.35 : 2.6;
    const maxGenOuter = isMobile ? 1 : 2;
    const effectiveBuildsLimit = isMobile ? Math.min(1, maxBuildsPerFrame) : maxBuildsPerFrame;
    const totalMeshBudgetMs = isMobile ? 2.4 : 4.2;

    if (movedChunk || this.streamingDirty) {
      this.lastStreamPcx = pcx;
      this.lastStreamPcz = pcz;
      this.lastStreamDist = renderDistance;

      let genBudget = maxGenOuter;
      let hasRemainingUngenerated = false;

      // Collect in-range chunk offsets sorted nearest-first so close terrain always loads first without spikes
      const offsets: { dx: number; dz: number; d2: number }[] = [];
      const maxD2 = renderDistance * renderDistance + 2;
      for (let dx = -renderDistance; dx <= renderDistance; dx++) {
        for (let dz = -renderDistance; dz <= renderDistance; dz++) {
          const d2 = dx * dx + dz * dz;
          if (d2 <= maxD2) offsets.push({ dx, dz, d2 });
        }
      }
      offsets.sort((a, b) => a.d2 - b.d2);

      // 1. Ensure visible chunks exist & are queued (strictly budget terrain generation to avoid mobile spikes)
      for (let i = 0; i < offsets.length; i++) {
        const { dx, dz, d2 } = offsets[i];
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = chunkKey(cx, cz);
        let ch = this.chunks.get(key);
        if (!ch) {
          const isCurrentChunk = d2 === 0;
          if (isCurrentChunk || (genBudget > 0 && performance.now() - tStart < genBudgetMs)) {
            ch = this.getOrGenerateChunk(cx, cz);
            didHeavyWork = true;
            if (!isCurrentChunk) {
              genBudget--;
              generatedOuter = true;
            }
          } else {
            hasRemainingUngenerated = true;
            continue;
          }
        }
        if (ch.meshBuilt && !ch.inScene && this.attachedScene) {
          this.attachedScene.add(ch.group);
          ch.inScene = true;
        } else if (!ch.meshBuilt || ch.meshDirty) {
          this.enqueueChunkRebuild(key);
        }
      }
      this.streamingDirty = hasRemainingUngenerated;

      // 3. Hide/Dispose distant meshes & evict far untouched chunks when moving
      if (movedChunk) {
        this.updateChunkShadows(pcx, pcz);
        const hideDistSq = (renderDistance + 1) * (renderDistance + 1) + 2;
        const evictDistSq = (renderDistance + 5) * (renderDistance + 5);

        for (const [key, ch] of this.chunks.entries()) {
          const dx = ch.cx - pcx;
          const dz = ch.cz - pcz;
          const d2 = dx * dx + dz * dz;

          if (d2 > hideDistSq) {
            if (ch.inScene && this.attachedScene) {
              this.attachedScene.remove(ch.group);
              ch.inScene = false;
            }
            if (ch.meshBuilt) {
              this.disposeChunkGroup(ch);
              ch.meshBuilt = false;
              ch.meshDirty = true;
            }
            if (!ch.modifiedByPlayer && d2 > evictDistSq) {
              this.chunks.delete(key);
              if (key === this.lastChunkKey) {
                this.lastChunkKey = -1;
                this.lastChunkRef = null;
              }
            }
          }
        }
      }
    }

    // 2. Build closest pending chunk meshes within strict per-frame ms budget
    if (this.pendingMeshQueue.length > 0 && effectiveBuildsLimit > 0) {
      if (this.pendingMeshQueue.length > 1) {
        this.pendingMeshQueue.sort((a, b) => {
          const ca = this.chunks.get(a);
          const cb = this.chunks.get(b);
          if (!ca || !cb) return 0;
          const da = (ca.cx - pcx) * (ca.cx - pcx) + (ca.cz - pcz) * (ca.cz - pcz);
          const db = (cb.cx - pcx) * (cb.cx - pcx) + (cb.cz - pcz) * (cb.cz - pcz);
          return da - db;
        });
      }

      let built = 0;
      while (built < effectiveBuildsLimit && this.pendingMeshQueue.length > 0) {
        const peekKey = this.pendingMeshQueue[0];
        const peekCh = this.chunks.get(peekKey);
        const isCurrentChunkMesh =
          peekCh !== undefined && peekCh.cx === pcx && peekCh.cz === pcz;
        const elapsedMs = performance.now() - tStart;
        if (
          !isCurrentChunkMesh &&
          ((isMobile && generatedOuter && elapsedMs >= 1.2) ||
            (generatedOuter && elapsedMs >= 1.8) ||
            (built > 0 && elapsedMs >= totalMeshBudgetMs))
        ) {
          break;
        }
        const key = this.pendingMeshQueue.shift()!;
        this.pendingMeshSet.delete(key);
        const ch = this.chunks.get(key);
        if (!ch) continue;
        if (
          Math.abs(ch.cx - pcx) > renderDistance + 1 ||
          Math.abs(ch.cz - pcz) > renderDistance + 1
        ) {
          continue;
        }
        this.rebuildChunkData(ch);
        built++;
        didHeavyWork = true;
      }
    }

    return didHeavyWork;
  }

  private disposeChunkGroup(ch: ChunkData) {
    while (ch.group.children.length > 0) {
      const child = ch.group.children[0];
      if (child instanceof THREE.Mesh && child.geometry) {
        child.geometry.dispose();
      }
      ch.group.remove(child);
    }
  }

  private getWaterHeightSafe(wx: number, wy: number, wz: number): number {
    if (!this.inBounds(wx, wy, wz)) return 0;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.getChunkFast(cx, cz);
    if (!ch) return 0;
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const b = ch.blocks[idx] as BlockId;
    const wl = ch.waterLevels[idx];
    const submergedHere = isSubmergedBlock(b) || (b === BlockId.Boulder && wl > 0);
    if (!submergedHere) return 0;
    if (wy + 1 < WORLD_HEIGHT) {
      const above = ch.blocks[this.localIdx(lx, wy + 1, lz)] as BlockId;
      const aboveWl = ch.waterLevels[this.localIdx(lx, wy + 1, lz)];
      if (isSubmergedBlock(above) || (above === BlockId.Boulder && aboveWl > 0)) return 1.0;
    }
    if (
      b === BlockId.Water ||
      b === BlockId.Seaweed ||
      b === BlockId.ThornySeaweed ||
      b === BlockId.BedSkull ||
      b === BlockId.CoralPink ||
      b === BlockId.CoralCyan ||
      b === BlockId.CoralYellow ||
      b === BlockId.CoralPurple ||
      b === BlockId.CoralOrange ||
      b === BlockId.OctopusEgg ||
      b === BlockId.Boulder
    ) {
      return 0.86;
    }
    const lvl = Math.max(1, wl || 1);
    return 0.14 + (lvl / 8) * 0.7;
  }

  private getWaterCornerHeight(wx: number, wy: number, wz: number): number {
    let sum = 0;
    let cnt = 0;
    let hasSourceSurface = false;
    for (let dx = -1; dx <= 0; dx++) {
      for (let dz = -1; dz <= 0; dz++) {
        const bx = wx + dx;
        const bz = wz + dz;
        const h = this.getWaterHeightSafe(bx, wy, bz);
        if (h >= 0.999) return 1.0;
        if (h > 0) {
          if (h >= 0.855) hasSourceSurface = true;
          sum += h;
          cnt++;
        }
      }
    }
    // Keep still lake/river/ocean water surfaces perfectly level across chunk borders
    if (hasSourceSurface) return 0.86;
    return cnt > 0 ? sum / cnt : 0.86;
  }

  private isAoOccluder(wx: number, wy: number, wz: number): number {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.getChunkFast(cx, cz);
    if (!ch) return 0;
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    return BLOCK_OPAQUE_SOLID_LUT[ch.blocks[this.localIdx(lx, wy, lz)]];
  }

  private rebuildChunkData(ch: ChunkData) {
    this.disposeChunkGroup(ch);

    _opPos.length = 0;
    _opNorm.length = 0;
    _opUv.length = 0;
    _opCol.length = 0;
    _opIdx.length = 0;
    const opPos = _opPos;
    const opNorm = _opNorm;
    const opUv = _opUv;
    const opCol = _opCol;
    const opIdx = _opIdx;

    _lfPos.length = 0;
    _lfNorm.length = 0;
    _lfUv.length = 0;
    _lfCol.length = 0;
    _lfIdx.length = 0;
    const lfPos = _lfPos;
    const lfNorm = _lfNorm;
    const lfUv = _lfUv;
    const lfCol = _lfCol;
    const lfIdx = _lfIdx;

    _trPos.length = 0;
    _trNorm.length = 0;
    _trUv.length = 0;
    _trCol.length = 0;
    _trIdx.length = 0;
    const trPos = _trPos;
    const trNorm = _trNorm;
    const trUv = _trUv;
    const trCol = _trCol;
    const trIdx = _trIdx;

    _waPos.length = 0;
    _waNorm.length = 0;
    _waUv.length = 0;
    _waCol.length = 0;
    _waBiome.length = 0;
    _waIdx.length = 0;
    const waPos = _waPos;
    const waNorm = _waNorm;
    const waUv = _waUv;
    const waCol = _waCol;
    const waBiome = _waBiome;
    const waIdx = _waIdx;

    _decoPos.length = 0;
    _decoNorm.length = 0;
    _decoCol.length = 0;
    _decoSway.length = 0;
    _decoIdx.length = 0;
    const decoPos = _decoPos;
    const decoNorm = _decoNorm;
    const decoCol = _decoCol;
    const decoSway = _decoSway;
    const decoIdx = _decoIdx;

    _flamePos.length = 0;
    _flameNorm.length = 0;
    _flameCol.length = 0;
    _flameTipArr.length = 0;
    _flameIdx.length = 0;
    const flamePos = _flamePos;
    const flameNorm = _flameNorm;
    const flameCol = _flameCol;
    const flameTipArr = _flameTipArr;
    const flameIdx = _flameIdx;

    _violetPos.length = 0;
    _violetNorm.length = 0;
    _violetCol.length = 0;
    _violetIdx.length = 0;
    const violetPos = _violetPos;
    const violetNorm = _violetNorm;
    const violetCol = _violetCol;
    const violetIdx = _violetIdx;

    const startX = ch.cx * CHUNK_SIZE;
    const startZ = ch.cz * CHUNK_SIZE;
    const minY = ch.minY;
    const maxY = ch.maxY;
    const waterTileUV = getTileUV(getBlockTile(BlockId.Water, 'top'));
    const dripTileUV = getTileUV(getBlockTile(BlockId.Dripstone, 'side'));

    // Pre-fetch 3x3 chunk neighborhood once so neighbor, AO, water, and skylight lookups are O(1) array reads
    const nGrid: (ChunkData | undefined)[] = [
      this.chunks.get(chunkKey(ch.cx - 1, ch.cz - 1)),
      this.chunks.get(chunkKey(ch.cx - 1, ch.cz)),
      this.chunks.get(chunkKey(ch.cx - 1, ch.cz + 1)),
      this.chunks.get(chunkKey(ch.cx, ch.cz - 1)),
      ch,
      this.chunks.get(chunkKey(ch.cx, ch.cz + 1)),
      this.chunks.get(chunkKey(ch.cx + 1, ch.cz - 1)),
      this.chunks.get(chunkKey(ch.cx + 1, ch.cz)),
      this.chunks.get(chunkKey(ch.cx + 1, ch.cz + 1)),
    ];

    const fastGetBlock = (wx: number, wy: number, wz: number): BlockId => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return BlockId.Air;
      const rlx = wx - startX;
      const rlz = wz - startZ;
      if ((rlx & ~15) === 0 && (rlz & ~15) === 0) {
        return ch.blocks[rlx + rlz * CHUNK_SIZE + wy * 256] as BlockId;
      }
      const gx = rlx < 0 ? 0 : rlx >= CHUNK_SIZE ? 2 : 1;
      const gz = rlz < 0 ? 0 : rlz >= CHUNK_SIZE ? 2 : 1;
      const nCh = nGrid[gx * 3 + gz];
      if (!nCh) return this.getBlockLoadedOnly(wx, wy, wz);
      const tlx = rlx - (gx - 1) * CHUNK_SIZE;
      const tlz = rlz - (gz - 1) * CHUNK_SIZE;
      return nCh.blocks[tlx + tlz * CHUNK_SIZE + wy * 256] as BlockId;
    };

    const fastAo = (wx: number, wy: number, wz: number): number => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
      const rlx = wx - startX;
      const rlz = wz - startZ;
      if ((rlx & ~15) === 0 && (rlz & ~15) === 0) {
        return BLOCK_OPAQUE_SOLID_LUT[ch.blocks[rlx + rlz * CHUNK_SIZE + wy * 256]];
      }
      const gx = rlx < 0 ? 0 : rlx >= CHUNK_SIZE ? 2 : 1;
      const gz = rlz < 0 ? 0 : rlz >= CHUNK_SIZE ? 2 : 1;
      const nCh = nGrid[gx * 3 + gz];
      if (!nCh) return 0;
      const tlx = rlx - (gx - 1) * CHUNK_SIZE;
      const tlz = rlz - (gz - 1) * CHUNK_SIZE;
      return BLOCK_OPAQUE_SOLID_LUT[nCh.blocks[tlx + tlz * CHUNK_SIZE + wy * 256]];
    };

    const fastExposed = (wx: number, wy: number, wz: number): boolean => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return true;
      const rlx = wx - startX;
      const rlz = wz - startZ;
      if ((rlx & ~15) === 0 && (rlz & ~15) === 0) {
        return wy >= ch.topSkyBlock[rlx + rlz * CHUNK_SIZE];
      }
      const gx = rlx < 0 ? 0 : rlx >= CHUNK_SIZE ? 2 : 1;
      const gz = rlz < 0 ? 0 : rlz >= CHUNK_SIZE ? 2 : 1;
      const nCh = nGrid[gx * 3 + gz];
      if (!nCh) return true;
      const tlx = rlx - (gx - 1) * CHUNK_SIZE;
      const tlz = rlz - (gz - 1) * CHUNK_SIZE;
      return wy >= nCh.topSkyBlock[tlx + tlz * CHUNK_SIZE];
    };

    const fastSkyLight = (wx: number, wy: number, wz: number): number => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return 1.0;
      if (fastExposed(wx, wy, wz)) return 1.0;
      for (let dist = 1; dist <= 3; dist++) {
        if (
          fastExposed(wx + dist, wy + 1, wz) ||
          fastExposed(wx - dist, wy + 1, wz) ||
          fastExposed(wx, wy + 1, wz + dist) ||
          fastExposed(wx, wy + 1, wz - dist)
        ) {
          return dist === 1 ? 0.68 : dist === 2 ? 0.38 : 0.18;
        }
      }
      return 0.07;
    };

    const fastWaterHeight = (wx: number, wy: number, wz: number): number => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
      const rlx = wx - startX;
      const rlz = wz - startZ;
      let nCh: ChunkData | undefined;
      let tlx: number;
      let tlz: number;
      if ((rlx & ~15) === 0 && (rlz & ~15) === 0) {
        nCh = ch;
        tlx = rlx;
        tlz = rlz;
      } else {
        const gx = rlx < 0 ? 0 : rlx >= CHUNK_SIZE ? 2 : 1;
        const gz = rlz < 0 ? 0 : rlz >= CHUNK_SIZE ? 2 : 1;
        nCh = nGrid[gx * 3 + gz];
        if (!nCh) return 0;
        tlx = rlx - (gx - 1) * CHUNK_SIZE;
        tlz = rlz - (gz - 1) * CHUNK_SIZE;
      }
      const idx = tlx + tlz * CHUNK_SIZE + wy * 256;
      const b = nCh.blocks[idx] as BlockId;
      const wl = nCh.waterLevels[idx];
      const submergedHere = BLOCK_SUBMERGED_LUT[b] === 1 || (b === BlockId.Boulder && wl > 0);
      if (!submergedHere) return 0;
      if (wy + 1 < WORLD_HEIGHT) {
        const above = nCh.blocks[idx + 256] as BlockId;
        const aboveWl = nCh.waterLevels[idx + 256];
        if (BLOCK_SUBMERGED_LUT[above] === 1 || (above === BlockId.Boulder && aboveWl > 0)) return 1.0;
      }
      if (
        b === BlockId.Water ||
        b === BlockId.Seaweed ||
        b === BlockId.ThornySeaweed ||
        b === BlockId.BedSkull ||
        b === BlockId.CoralPink ||
        b === BlockId.CoralCyan ||
        b === BlockId.CoralYellow ||
        b === BlockId.CoralPurple ||
        b === BlockId.CoralOrange ||
        b === BlockId.OctopusEgg ||
        b === BlockId.Boulder
      ) return 0.86;
      const lvl = Math.max(1, wl || 1);
      return 0.14 + (lvl / 8) * 0.7;
    };

    const fastIsSubmerged = (wx: number, wy: number, wz: number): boolean => {
      if (wy < 0 || wy >= WORLD_HEIGHT) return false;
      const rlx = wx - startX;
      const rlz = wz - startZ;
      let nCh: ChunkData | undefined;
      let tlx: number;
      let tlz: number;
      if ((rlx & ~15) === 0 && (rlz & ~15) === 0) {
        nCh = ch;
        tlx = rlx;
        tlz = rlz;
      } else {
        const gx = rlx < 0 ? 0 : rlx >= CHUNK_SIZE ? 2 : 1;
        const gz = rlz < 0 ? 0 : rlz >= CHUNK_SIZE ? 2 : 1;
        nCh = nGrid[gx * 3 + gz];
        if (!nCh) return false;
        tlx = rlx - (gx - 1) * CHUNK_SIZE;
        tlz = rlz - (gz - 1) * CHUNK_SIZE;
      }
      const idx = tlx + tlz * CHUNK_SIZE + wy * 256;
      const b = nCh.blocks[idx] as BlockId;
      return BLOCK_SUBMERGED_LUT[b] === 1 || (b === BlockId.Boulder && nCh.waterLevels[idx] > 0);
    };

    const fastWaterCornerHeight = (wx: number, wy: number, wz: number): number => {
      let sum = 0;
      let cnt = 0;
      let hasSourceSurface = false;
      for (let dx = -1; dx <= 0; dx++) {
        for (let dz = -1; dz <= 0; dz++) {
          const h = fastWaterHeight(wx + dx, wy, wz + dz);
          if (h >= 0.999) return 1.0;
          if (h > 0) {
            if (h >= 0.855) hasSourceSurface = true;
            sum += h;
            cnt++;
          }
        }
      }
      if (hasSourceSurface) return 0.86;
      return cnt > 0 ? sum / cnt : 0.86;
    };

    _icePos.length = 0;
    _iceNorm.length = 0;
    _iceUv.length = 0;
    _iceCol.length = 0;
    _iceIdx.length = 0;
    const icePos = _icePos;
    const iceNorm = _iceNorm;
    const iceUv = _iceUv;
    const iceCol = _iceCol;
    const iceIdx = _iceIdx;

    // Precompute 17x17 vertex biome tint LUT once per chunk into pooled module typed arrays
    const vInfLUT = _vInfLUT;
    const vWlLUT = _vWlLUT;
    const vTaigaLUT = _vTaigaLUT;
    const vOceanLUT = _vOceanLUT;
    const vWarmOceanLUT = _vWarmOceanLUT;
    vWlLUT.fill(0);
    vTaigaLUT.fill(0);
    vWarmOceanLUT.fill(0);
    for (let ix = 0; ix <= 16; ix++) {
      const vx = startX + ix;
      for (let iz = 0; iz <= 16; iz++) {
        const vz = startZ + iz;
        const k = ix * 17 + iz;
        const infF = this.getInfectedFactor(vx, vz);
        vInfLUT[k] = infF;
        let isCold = false;
        if (infF <= 0.005) {
          vWlLUT[k] = this.getWastelandFactor(vx, vz);
          vTaigaLUT[k] = this.getTaigaFactor(vx, vz);
          isCold = vTaigaLUT[k] > 0.24 || this.isTundraAt(vx, vz);
        }
        const cCont = computeContinentAt(vx, vz, this.seed);
        vOceanLUT[k] = smoothstep(Math.max(0, Math.min(1, (0.315 - cCont) / 0.11)));
        if (infF <= 0.05 && !isCold && cCont < 0.34) {
          vWarmOceanLUT[k] = computeWarmOceanFactor(vx, vz, this.seed) * smoothstep(Math.max(0, Math.min(1, (0.34 - cCont) / 0.045)));
        }
      }
    }

    const castShadowChunk = this.shadowsEnabled && this.isChunkWithinShadowRange(ch.cx, ch.cz);

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        for (let y = minY; y < maxY; y++) {
          const idxHere = this.localIdx(lx, y, lz);
          const block = ch.blocks[idxHere] as BlockId;
          if (block === BlockId.Air) continue;

          // Baked single-draw-call flora, cave moss, dripstone & torch geometry!
          if (
            block === BlockId.Wheat1 ||
            block === BlockId.Wheat2 ||
            block === BlockId.Wheat3 ||
            block === BlockId.Wheat4 ||
            block === BlockId.Wheat5
          ) {
            const stage =
              block === BlockId.Wheat1
                ? 1
                : block === BlockId.Wheat2
                ? 2
                : block === BlockId.Wheat3
                ? 3
                : block === BlockId.Wheat4
                ? 4
                : 5;
            const stalkH = 0.2 + stage * 0.135;
            const ripe = (stage - 1) / 4;
            const sr = 0.34 + ripe * 0.56;
            const sg = 0.62 + ripe * 0.14;
            const sb = 0.22 - ripe * 0.06;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const offsets = [-0.28, -0.09, 0.09, 0.28];
            for (let ixW = 0; ixW < 4; ixW++) {
              for (let izW = 0; izW < 4; izW++) {
                if ((ixW + izW) % 2 === 0 && stage === 1) continue;
                const wx = cxB + offsets[ixW] + (hash2D(x + ixW, z + izW, 991) - 0.5) * 0.05;
                const wz = czB + offsets[izW] + (hash2D(x - ixW, z - izW, 992) - 0.5) * 0.05;
                const h = stalkH * (0.86 + hash2D(x + ixW * 3, z + izW * 5, 993) * 0.26);
                appendColoredBox(
                  decoPos,
                  decoNorm,
                  decoCol,
                  decoIdx,
                  wx,
                  y + h * 0.5,
                  wz,
                  0.045,
                  h,
                  0.045,
                  sr,
                  sg,
                  sb,
                  0,
                  0,
                  0,
                  decoSway,
                  0,
                  0.22,
                );
                if (stage >= 4) {
                  appendColoredBox(
                    decoPos,
                    decoNorm,
                    decoCol,
                    decoIdx,
                    wx,
                    y + h + 0.05,
                    wz,
                    0.072,
                    0.13,
                    0.072,
                    0.95,
                    0.82,
                    0.26,
                    0.3,
                    0,
                    0,
                    decoSway,
                    0.22,
                    0.28,
                  );
                }
              }
            }
            continue;
          }

          if (
            block === BlockId.EdibleMushroom ||
            block === BlockId.PoisonMushroom ||
            block === BlockId.InfectedMushroom
          ) {
            const poisonous = block === BlockId.PoisonMushroom;
            const infected = block === BlockId.InfectedMushroom;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            if (infected) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.12, czB, 0.14, 0.24, 0.14, 0.34, 0.14, 0.28, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.28, czB, 0.38, 0.16, 0.38, 0.62, 0.12, 0.52, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB - 0.08, y + 0.37, czB - 0.08, 0.08, 0.04, 0.08, 0.92, 0.48, 0.98);
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + 0.08, y + 0.37, czB + 0.09, 0.08, 0.04, 0.08, 0.92, 0.48, 0.98);
            } else if (poisonous) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.12, czB, 0.14, 0.24, 0.14, 0.96, 0.94, 0.88, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.28, czB, 0.38, 0.16, 0.38, 0.86, 0.15, 0.15, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.09, y + 0.37, czB - 0.08, 0.08, 0.04, 0.08, 0.99, 0.99, 0.99, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.08, y + 0.37, czB + 0.09, 0.08, 0.04, 0.08, 0.99, 0.99, 0.99, 0, 0, 0, decoSway, 0, 0);
            } else {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.12, czB, 0.14, 0.24, 0.14, 0.96, 0.94, 0.88, 0, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.28, czB, 0.38, 0.16, 0.38, 0.6, 0.36, 0.08, 0, 0, 0, decoSway, 0, 0);
            }
            continue;
          }

          if (block === BlockId.CaveMoss) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 620) * Math.PI;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.04, czB, 0.84, 0.08, 0.84, 0.19, 0.48, 0.23, rot * 0.2, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.16, y + 0.15, czB + 0.14, 0.14, 0.18, 0.14, 0.25, 0.62, 0.3, rot, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.18, y + 0.14, czB - 0.15, 0.12, 0.16, 0.12, 0.22, 0.56, 0.26, -rot, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.16, y + 0.26, czB + 0.14, 0.08, 0.06, 0.08, 0.38, 0.94, 0.82, 0, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.18, y + 0.24, czB - 0.15, 0.07, 0.05, 0.07, 0.46, 0.96, 0.86, 0, 0, 0, decoSway, 0, 0);
            continue;
          }

          if (block === BlockId.Dripstone) {
            const aboveB = y + 1 < WORLD_HEIGHT ? ch.blocks[this.localIdx(lx, y + 1, lz)] : BlockId.Air;
            const belowB = y > 1 ? ch.blocks[this.localIdx(lx, y - 1, lz)] : BlockId.Air;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 651) * Math.PI;
            const isHanging =
              aboveB === BlockId.Stone ||
              aboveB === BlockId.MossyStone ||
              aboveB === BlockId.Dripstone;
            const dripBelow = belowB === BlockId.Dripstone;
            const skyMult = fastSkyLight(x, y, z);
            const dsShade = 0.22 + 0.78 * skyMult;
            const r = 0.55 * dsShade;
            const g = 0.48 * dsShade;
            const b = 0.4 * dsShade;
            if (isHanging && !dripBelow) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.84, czB, 0.46, 0.32, 0.46, r, g, b, rot, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.52, czB, 0.3, 0.36, 0.3, r * 0.95, g * 0.95, b * 0.95, rot, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.2, czB, 0.15, 0.34, 0.15, r * 0.9, g * 0.9, b * 0.9, rot, 0, 0, decoSway, 0, 0);
            } else if (isHanging && dripBelow) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.5, czB, 0.52, 1.0, 0.52, r, g, b, rot, 0, 0, decoSway, 0, 0);
            } else {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.17, czB, 0.48, 0.34, 0.48, r, g, b, rot, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.5, czB, 0.31, 0.36, 0.31, r * 1.04, g * 1.04, b * 1.04, rot, 0, 0, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.82, czB, 0.14, 0.32, 0.14, r * 1.08, g * 1.08, b * 1.08, rot, 0, 0, decoSway, 0, 0);
            }
            void dripTileUV;
            continue;
          }

          if (
            block === BlockId.BerryBushRipe ||
            block === BlockId.BerryBushEmpty ||
            block === BlockId.BerryBushSapling
          ) {
            const ripe = block === BlockId.BerryBushRipe;
            const sapling = block === BlockId.BerryBushSapling;
            const sc = sapling ? 0.55 : 1.0;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.29 * sc, czB, 0.74 * sc, 0.58 * sc, 0.74 * sc, 0.17, 0.42, 0.15, 0, 0, 0, decoSway, 0, 0.12);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.68 * sc, czB, 0.56 * sc, 0.24 * sc, 0.56 * sc, 0.13, 0.32, 0.11, 0, 0, 0, decoSway, 0.08, 0.2);
            if (ripe) {
              const berries: [number, number, number][] = [
                [-0.38, 0.42, -0.14],
                [-0.38, 0.24, 0.18],
                [0.38, 0.38, 0.16],
                [0.38, 0.22, -0.18],
                [0.14, 0.44, 0.38],
                [-0.18, 0.25, 0.38],
                [-0.12, 0.42, -0.38],
                [0.18, 0.28, -0.38],
                [0.05, 0.78, 0.08],
              ];
              for (const [bx, by, bz] of berries) {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + bx, y + by, czB + bz, 0.12, 0.12, 0.12, 0.88, 0.11, 0.28, 0, 0, 0, decoSway, 0.1, 0.18);
              }
            }
            continue;
          }

          if (
            block === BlockId.BlackberryBushRipe ||
            block === BlockId.BlackberryBushEmpty ||
            block === BlockId.BlackberryBushSapling
          ) {
            const ripe = block === BlockId.BlackberryBushRipe;
            const sapling = block === BlockId.BlackberryBushSapling;
            const sc = sapling ? 0.55 : 1.0;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 2183) * Math.PI * 2;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.3 * sc, czB, 0.72 * sc, 0.56 * sc, 0.72 * sc, 0.14, 0.31, 0.18, rot * 0.2, 0, 0, decoSway, 0, 0.1);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.66 * sc, czB, 0.54 * sc, 0.22 * sc, 0.54 * sc, 0.11, 0.25, 0.15, -rot * 0.2, 0, 0, decoSway, 0.06, 0.18);
            // Sharp dark-olive thorns sticking out of the blackberry bramble
            for (let ti = 0; ti < 4; ti++) {
              const a = rot + (ti * Math.PI) / 2;
              appendColoredBox(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                cxB + Math.cos(a) * 0.42 * sc,
                y + (0.28 + (ti % 2) * 0.2) * sc,
                czB + Math.sin(a) * 0.42 * sc,
                0.22 * sc,
                0.05 * sc,
                0.05 * sc,
                0.38,
                0.28,
                0.18,
                a,
                0.2,
                -0.3,
                decoSway,
                0.08,
                0.15,
              );
            }
            if (ripe) {
              const berries: [number, number, number][] = [
                [-0.36, 0.44, -0.16],
                [-0.35, 0.26, 0.2],
                [0.37, 0.4, 0.14],
                [0.36, 0.24, -0.18],
                [0.14, 0.46, 0.36],
                [-0.18, 0.26, 0.36],
                [-0.12, 0.44, -0.36],
                [0.18, 0.3, -0.36],
                [0.04, 0.78, 0.06],
              ];
              for (const [bx, by, bz] of berries) {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + bx, y + by, czB + bz, 0.13, 0.13, 0.13, 0.25, 0.09, 0.38, 0, 0, 0, decoSway, 0.1, 0.18);
              }
            }
            continue;
          }

          if (block === BlockId.SnowLayer) {
            const skyM = fastSkyLight(x, y + 1, z);
            const lm = 0.28 + 0.72 * skyM;
            appendTexturedBox(
              opPos,
              opNorm,
              opUv,
              opCol,
              opIdx,
              x + 0.5,
              y + 0.08,
              z + 0.5,
              1.0,
              0.16,
              1.0,
              TileId.SnowTop,
              TileId.SnowSide,
              lm,
            );
            continue;
          }

          if (block === BlockId.CactusFruit) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const skyMult = fastSkyLight(x, y + 1, z);
            const sh = 0.28 + 0.72 * skyMult;
            appendColoredBox(
              decoPos,
              decoNorm,
              decoCol,
              decoIdx,
              cxB,
              y + 0.18,
              czB,
              0.38,
              0.36,
              0.38,
              0.88 * sh,
              0.18 * sh,
              0.44 * sh,
              0.2,
              0,
              0,
              decoSway,
              0,
              0,
            );
            appendColoredBox(
              decoPos,
              decoNorm,
              decoCol,
              decoIdx,
              cxB,
              y + 0.38,
              czB,
              0.16,
              0.08,
              0.16,
              0.96 * sh,
              0.78 * sh,
              0.28 * sh,
              0.4,
              0,
              0,
              decoSway,
              0,
              0,
            );
            continue;
          }

          if (block === BlockId.ThornyBush || block === BlockId.ThornyBushSapling) {
            const sapling = block === BlockId.ThornyBushSapling;
            const sc = sapling ? 0.52 : 1.0;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 863) * Math.PI * 2;
            const skyMult = fastSkyLight(x, y, z);
            const shade = 0.25 + 0.75 * skyMult;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.14 * sc, czB, 0.22 * sc, 0.28 * sc, 0.22 * sc, 0.26 * shade, 0.19 * shade, 0.14 * shade, rot, 0, 0, decoSway, 0, 0.04);
            const arms: [number, number, number, number, number][] = [
              [0, 0.42, 0.34, 0.09, 0.76],
              [1.05, -0.48, 0.38, 0.08, 0.72],
              [2.1, 0.46, -0.32, 0.085, 0.74],
              [3.15, -0.4, -0.44, 0.08, 0.7],
              [0.55, 0.25, -0.52, 0.075, 0.68],
              [2.6, -0.26, 0.48, 0.075, 0.68],
            ];
            for (let ai = 0; ai < arms.length; ai++) {
              const [angOff, txTilt, tzTilt, w, h] = arms[ai];
              const a = rot + angOff;
              const dx = Math.cos(a) * 0.15 * sc;
              const dz = Math.sin(a) * 0.15 * sc;
              const r = (ai % 2 === 0 ? 0.31 : 0.25) * shade;
              const g = (ai % 2 === 0 ? 0.23 : 0.18) * shade;
              const b = (ai % 2 === 0 ? 0.16 : 0.13) * shade;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + dx, y + 0.34 * sc, czB + dz, w * sc, h * sc, w * sc, r, g, b, a, txTilt, tzTilt, decoSway, 0.05, 0.16);
              if (!sapling || ai % 2 === 0) {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + dx * 1.9, y + (0.28 + (ai % 3) * 0.14) * sc, czB + dz * 1.9, 0.18 * sc, 0.045 * sc, 0.045 * sc, 0.62 * shade, 0.54 * shade, 0.38 * shade, a + 0.7, 0.25, -0.35, decoSway, 0.08, 0.16);
              }
            }
            continue;
          }

          if (block === BlockId.AloeBush) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 839) * Math.PI * 2;
            // Central rosette core + 6 spiky teal-green succulent leaves
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.12, czB, 0.26, 0.24, 0.26, 0.18, 0.52, 0.32, rot, 0, 0, decoSway, 0, 0.04);
            for (let li = 0; li < 6; li++) {
              const a = rot + (li / 6) * Math.PI * 2;
              const dist = 0.22;
              appendColoredBox(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                cxB + Math.cos(a) * dist,
                y + 0.34,
                czB + Math.sin(a) * dist,
                0.14,
                0.56,
                0.1,
                0.24,
                0.68,
                0.42,
                a,
                0.38,
                0,
                decoSway,
                0.08,
                0.15,
              );
            }
            // Golden aloe resin droplets nestled near center
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.09, y + 0.28, czB - 0.06, 0.1, 0.12, 0.1, 0.94, 0.72, 0.2, rot, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.08, y + 0.32, czB + 0.08, 0.09, 0.1, 0.09, 0.96, 0.78, 0.24, rot, 0, 0, decoSway, 0, 0);
            continue;
          }

          const isWaterloggedBoulder =
            block === BlockId.Boulder && ch.waterLevels[idxHere] > 0;
          if (block === BlockId.Boulder) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 377) * Math.PI * 2;
            const skyMult = fastSkyLight(x, y + 1, z);
            const shade = 0.25 + 0.75 * skyMult;
            const r = 0.46 * shade;
            const g = 0.45 * shade;
            const b = 0.43 * shade;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.28, czB, 0.84, 0.56, 0.78, r, g, b, rot, 0.08, -0.06, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.06, y + 0.62, czB - 0.05, 0.62, 0.46, 0.58, r * 1.08, g * 1.08, b * 1.06, rot + 0.5, -0.08, 0.1, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.16, y + 0.24, czB + 0.16, 0.44, 0.38, 0.44, r * 0.88, g * 0.88, b * 0.9, rot - 0.4, 0.1, 0.08, decoSway, 0, 0);
            if (!isWaterloggedBoulder) continue;
          }

          if (block === BlockId.CoconutCluster) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 783) * Math.PI * 2;
            const skyMult = fastSkyLight(x, y, z);
            const shade = 0.3 + 0.7 * skyMult;
            // Short woody stem attached to underside of crown
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.88, czB, 0.1, 0.22, 0.1, 0.34 * shade, 0.26 * shade, 0.14 * shade, rot, 0, 0, decoSway, 0, 0);
            // 2 clustered coconuts
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.14, y + 0.62, czB + 0.08, 0.3, 0.34, 0.28, 0.38 * shade, 0.23 * shade, 0.12 * shade, rot, 0.12, -0.12, decoSway, 0, 0.05);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.14, y + 0.58, czB - 0.09, 0.28, 0.32, 0.27, 0.33 * shade, 0.19 * shade, 0.1 * shade, rot + 0.7, -0.1, 0.14, decoSway, 0, 0.05);
            continue;
          }

          if (block === BlockId.BedSkull) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 359) * Math.PI * 2;
            const cr = 0.76;
            const cg = 0.73;
            const cb = 0.68;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.18, czB, 0.42, 0.32, 0.44, cr, cg, cb, rot, 0.18, 0.1, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.sin(rot) * 0.12, y + 0.08, czB + Math.cos(rot) * 0.12, 0.28, 0.12, 0.26, cr * 0.9, cg * 0.9, cb * 0.9, rot, 0.1, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.sin(rot) * 0.22 - Math.cos(rot) * 0.09, y + 0.2, czB + Math.cos(rot) * 0.22 + Math.sin(rot) * 0.09, 0.09, 0.09, 0.06, 0.14, 0.08, 0.18, rot, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.sin(rot) * 0.22 + Math.cos(rot) * 0.09, y + 0.2, czB + Math.cos(rot) * 0.22 - Math.sin(rot) * 0.09, 0.09, 0.09, 0.06, 0.14, 0.08, 0.18, rot, 0, 0, decoSway, 0, 0);
            continue;
          }

          if (
            block === BlockId.CoralPink ||
            block === BlockId.CoralCyan ||
            block === BlockId.CoralYellow ||
            block === BlockId.CoralPurple ||
            block === BlockId.CoralOrange
          ) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x + y, z - y, 3451) * Math.PI * 2;
            const palette: Record<number, [number, number, number]> = {
              [BlockId.CoralPink]: [0.96, 0.36, 0.62],
              [BlockId.CoralCyan]: [0.16, 0.88, 0.86],
              [BlockId.CoralYellow]: [0.98, 0.84, 0.22],
              [BlockId.CoralPurple]: [0.68, 0.32, 0.96],
              [BlockId.CoralOrange]: [0.98, 0.52, 0.20],
            };
            const [cr, cg, cb] = palette[block] ?? [0.96, 0.36, 0.62];
            // Central reef stem + 4 branching coral fans/polyps
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.24, czB, 0.24, 0.48, 0.24, cr * 0.85, cg * 0.85, cb * 0.85, rot, 0, 0, decoSway, 0, 0.04);
            for (let bi = 0; bi < 4; bi++) {
              const a = rot + (bi * Math.PI) / 2 + 0.35;
              const dist = 0.2;
              const armH = 0.44 + (bi % 2) * 0.18;
              appendColoredBox(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                cxB + Math.cos(a) * dist,
                y + 0.34 + (bi % 2) * 0.08,
                czB + Math.sin(a) * dist,
                0.24,
                armH,
                0.1,
                cr * (bi % 2 === 0 ? 1.0 : 0.9),
                cg * (bi % 2 === 0 ? 1.0 : 0.9),
                cb * (bi % 2 === 0 ? 1.0 : 0.9),
                a,
                0.22,
                (bi % 2 === 0 ? 0.14 : -0.14),
                decoSway,
                0.04,
                0.14,
              );
            }
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.56, czB, 0.32, 0.22, 0.14, Math.min(1, cr * 1.1), Math.min(1, cg * 1.1), Math.min(1, cb * 1.1), rot + 0.7, 0.1, -0.08, decoSway, 0.08, 0.16);
            continue;
          }

          if (block === BlockId.OctopusEgg) {
            const cxB = x + 0.5;
            const czB = z + 0.5;
            // Speckled abyssal-teal & bioluminescent egg shell sitting on OctopusNest
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.34, czB, 0.62, 0.68, 0.62, 0.08, 0.30, 0.38, 0.2, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.66, czB, 0.46, 0.32, 0.46, 0.12, 0.42, 0.52, 0.5, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.84, czB, 0.26, 0.16, 0.26, 0.18, 0.58, 0.66, 0.2, 0, 0, decoSway, 0, 0);
            // Glowing spots + crown beacon shard
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + 0.22, y + 0.44, czB + 0.18, 0.12, 0.16, 0.12, 0.22, 0.92, 0.96, 0.3, 0, 0);
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB - 0.2, y + 0.52, czB - 0.18, 0.12, 0.16, 0.12, 0.45, 0.88, 1.0, 0.8, 0, 0);
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB, y + 0.96, czB, 0.14, 0.18, 0.14, 0.35, 0.95, 1.0, Math.PI / 4, 0, 0);
            continue;
          }

          if (block === BlockId.Seaweed || block === BlockId.ThornySeaweed) {
            const isThorny = block === BlockId.ThornySeaweed;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const rot = hash2D(x, z, 349) * Math.PI;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const strands: [number, number, number][] = [
              [-0.15, -0.1, 0.12],
              [0.14, 0.12, -0.14],
              [-0.04, 0.16, 0.08],
            ];
            for (let i = 0; i < strands.length; i++) {
              const [ox, oz, tilt] = strands[i];
              const wx = cxB + ox * cosR + oz * sinR;
              const wz = czB - ox * sinR + oz * cosR;
              const light = i % 2 === 1;
              const cr = isThorny ? (light ? 0.36 : 0.24) : light ? 0.14 : 0.1;
              const cg = isThorny ? (light ? 0.09 : 0.05) : light ? 0.48 : 0.38;
              const cb = isThorny ? (light ? 0.44 : 0.3) : light ? 0.26 : 0.21;
              appendColoredBox(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx,
                y + 0.26,
                wz,
                0.08,
                0.52,
                0.025,
                cr,
                cg,
                cb,
                rot + i * 0.9,
                tilt * 0.4,
                tilt,
                decoSway,
                0.15,
                0.55,
              );
              appendColoredBox(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx + Math.sin(rot) * 0.03,
                y + 0.72,
                wz + Math.cos(rot) * 0.03,
                0.055,
                0.46,
                0.02,
                cr * 1.15,
                cg * 1.18,
                cb * 1.12,
                rot + i * 0.9 + 0.25,
                -tilt * 0.5,
                -tilt * 0.8,
                decoSway,
                0.55,
                1.15,
              );
              if (isThorny) {
                appendColoredBox(
                  decoPos,
                  decoNorm,
                  decoCol,
                  decoIdx,
                  wx + Math.cos(rot + i) * 0.06,
                  y + 0.48,
                  wz - Math.sin(rot + i) * 0.06,
                  0.14,
                  0.04,
                  0.04,
                  0.78,
                  0.18,
                  0.48,
                  rot + i * 0.9,
                  0,
                  0.4,
                  decoSway,
                  0.4,
                  0.65,
                );
              }
            }
            continue;
          }

          if (block === BlockId.DryGrass) {
            const rot = hash2D(x, z, 83) * Math.PI;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const blades: [number, number, number, number][] = [
              [-0.18, -0.14, 0.21, 0.36],
              [0.18, 0.13, -0.22, 0.42],
              [-0.04, 0.19, 0.18, 0.34],
            ];
            for (let i = 0; i < blades.length; i++) {
              const [ox, oz, tilt, bh] = blades[i];
              const wx = cxB + ox * cosR + oz * sinR;
              const wz = czB - ox * sinR + oz * cosR;
              const light = i % 2 === 1;
              const cr = light ? 0.54 : 0.42;
              const cg = light ? 0.43 : 0.33;
              const cb = light ? 0.25 : 0.19;
              const bRot = rot + i * 0.72;
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx,
                y + bh * 0.28,
                wz,
                0.038,
                bh * 0.56,
                cr,
                cg,
                cb,
                bRot,
                tilt * 0.55,
                tilt,
                decoSway,
                0,
                0.32,
              );
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx + Math.cos(bRot) * tilt * 0.08,
                y + bh * 0.72,
                wz - Math.sin(bRot) * tilt * 0.08,
                0.024,
                bh * 0.48,
                cr * 1.12,
                cg * 1.1,
                cb * 1.05,
                bRot,
                tilt * 0.9,
                tilt * 1.5,
                decoSway,
                0.32,
                0.76,
              );
            }
            continue;
          }

          if (block === BlockId.TallGrass) {
            const infBlend = Math.min(1, vInfLUT[lx * 17 + lz] * 1.35);
            const wlBlend = infBlend > 0.05 ? 0 : Math.min(1, vWlLUT[lx * 17 + lz]);
            const rot = hash2D(x, z, 77) * Math.PI;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const blades: [number, number, number, number][] = [
              [-0.19, -0.15, 0.16, 0.42],
              [0.18, 0.14, -0.18, 0.5],
              [-0.04, 0.19, 0.13, 0.4],
            ];
            for (let i = 0; i < blades.length; i++) {
              const [ox, oz, tilt, bh] = blades[i];
              const wx = cxB + ox * cosR + oz * sinR;
              const wz = czB - ox * sinR + oz * cosR;
              const light = i % 2 === 1;
              const nr = (light ? 0.44 : 0.33) * (1 + wlBlend * 0.38);
              const ng = (light ? 0.72 : 0.58) * (1 - wlBlend * 0.30);
              const nb = (light ? 0.28 : 0.21) * (1 + wlBlend * 0.32);
              const ir = light ? 0.34 : 0.24;
              const ig = light ? 0.14 : 0.09;
              const ib = light ? 0.56 : 0.4;
              const cr = nr + (ir - nr) * infBlend;
              const cg = ng + (ig - ng) * infBlend;
              const cb = nb + (ib - nb) * infBlend;
              const bRot = rot + i * 0.7;
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx,
                y + bh * 0.28,
                wz,
                0.04,
                bh * 0.56,
                cr,
                cg,
                cb,
                bRot,
                tilt * 0.5,
                tilt,
                decoSway,
                0,
                0.42,
              );
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx + Math.cos(bRot) * tilt * 0.08,
                y + bh * 0.72,
                wz - Math.sin(bRot) * tilt * 0.08,
                0.025,
                bh * 0.48,
                cr * 1.12,
                cg * 1.12,
                cb * 1.08,
                bRot,
                tilt * 0.85,
                tilt * 1.45,
                decoSway,
                0.42,
                0.92,
              );
            }
            continue;
          }

          if (block === BlockId.LongGrass) {
            const infBlend = Math.min(1, vInfLUT[lx * 17 + lz] * 1.35);
            const rot = hash2D(x, z, 131) * Math.PI;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const blades: [number, number, number, boolean][] = [
              [-0.2, -0.15, 0.13, true],
              [0.2, 0.14, -0.12, true],
              [-0.04, 0.21, 0.1, false],
            ];
            for (let i = 0; i < blades.length; i++) {
              const [ox, oz, tilt, tall] = blades[i];
              const h = tall ? 1.38 : 1.02;
              const wx = cxB + ox * cosR + oz * sinR;
              const wz = czB - ox * sinR + oz * cosR;
              const light = i % 2 === 1;
              const nr = light ? 0.44 : 0.33;
              const ng = light ? 0.72 : 0.58;
              const nb = light ? 0.28 : 0.21;
              const ir = light ? 0.34 : 0.24;
              const ig = light ? 0.14 : 0.09;
              const ib = light ? 0.56 : 0.4;
              const cr = nr + (ir - nr) * infBlend;
              const cg = ng + (ig - ng) * infBlend;
              const cb = nb + (ib - nb) * infBlend;
              const bRot = rot + i * 0.65;
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx,
                y + h * 0.28,
                wz,
                0.044,
                h * 0.56,
                cr,
                cg,
                cb,
                bRot,
                tilt * 0.45,
                tilt * 0.85,
                decoSway,
                0,
                0.52,
              );
              appendBladeQuad(
                decoPos,
                decoNorm,
                decoCol,
                decoIdx,
                wx + Math.cos(bRot) * tilt * 0.14,
                y + h * 0.78,
                wz - Math.sin(bRot) * tilt * 0.14,
                0.028,
                h * 0.5,
                cr * 1.14,
                cg * 1.14,
                cb * 1.08,
                bRot,
                tilt * 0.85,
                tilt * 1.55,
                decoSway,
                0.52,
                1.2,
              );
            }
            continue;
          }

          if (block === BlockId.WildFlower) {
            const onInfected = y > 1 && ch.blocks[this.localIdx(lx, y - 1, lz)] === BlockId.InfectedTurf;
            const variant = Math.floor(hash2D(x, z, 91) * FLOWER_COLORS.length);
            const [pr, pg, pb] = FLOWER_COLORS[variant % FLOWER_COLORS.length];
            const cxB = x + 0.5;
            const czB = z + 0.5;
            const stems: [number, number][] = [
              [-0.14, -0.1],
              [0.14, 0.12],
            ];
            for (const [sx, sz] of stems) {
              if (onInfected) {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + 0.17, czB + sz, 0.035, 0.34, 0.035, 0.24, 0.09, 0.38, 0, 0, 0, decoSway, 0, 0.42);
                appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + sx, y + 0.36, czB + sz, 0.2, 0.08, 0.2, 0.85, 0.32, 0.98);
              } else {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + 0.17, czB + sz, 0.035, 0.34, 0.035, 0.33, 0.6, 0.22, 0, 0, 0, decoSway, 0, 0.42);
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + 0.36, czB + sz, 0.2, 0.07, 0.2, pr, pg, pb, 0, 0, 0, decoSway, 0.42, 0.46);
              }
            }
            continue;
          }

          if (block === BlockId.Torch) {
            const attachDir = this.torchAttachDirs.get(`${x},${y},${z}`) ?? 0;
            const cxB = x + 0.5;
            const czB = z + 0.5;
            if (attachDir === 0) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.29, czB, 0.12, 0.58, 0.12, 0.44, 0.3, 0.18, 0, 0, 0, decoSway, 0, 0);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.67, czB, 0.17, 0.21, 0.17, 1.0, 0.62, 0.12, 0.1, 0.85);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.68, czB, 0.10, 0.18, 0.10, 1.0, 0.96, 0.58, 0.15, 0.9);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.81, czB, 0.08, 0.11, 0.08, 1.0, 0.78, 0.22, 0.55, 1.0);
            } else {
              // Wall-mounted torch anchored cleanly against its supporting wall face tilted ~24 deg
              let offX = 0;
              let offZ = 0;
              let tiltX = 0;
              let tiltZ = 0;
              if (attachDir === 1) {
                offX = -0.34;
                tiltZ = -0.42;
              } else if (attachDir === 2) {
                offX = 0.34;
                tiltZ = 0.42;
              } else if (attachDir === 3) {
                offZ = -0.34;
                tiltX = 0.42;
              } else {
                offZ = 0.34;
                tiltX = -0.42;
              }
              const fOffX = offX * 0.52;
              const fOffZ = offZ * 0.52;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + offX * 0.75, y + 0.44, czB + offZ * 0.75, 0.11, 0.54, 0.11, 0.44, 0.3, 0.18, 0, tiltX, tiltZ, decoSway, 0, 0);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB + fOffX, y + 0.75, czB + fOffZ, 0.16, 0.2, 0.16, 1.0, 0.62, 0.12, 0.1, 0.85, 0, tiltX * 0.5, tiltZ * 0.5);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB + fOffX, y + 0.76, czB + fOffZ, 0.095, 0.17, 0.095, 1.0, 0.96, 0.58, 0.15, 0.9, 0, tiltX * 0.5, tiltZ * 0.5);
              appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB + fOffX * 0.9, y + 0.88, czB + fOffZ * 0.9, 0.075, 0.11, 0.075, 1.0, 0.78, 0.22, 0.55, 1.0);
            }
            continue;
          }

          if (
            block === BlockId.Water ||
            block === BlockId.FlowingWater ||
            isWaterloggedBoulder
          ) {
            const h00 = fastWaterCornerHeight(x, y, z);
            const h10 = fastWaterCornerHeight(x + 1, y, z);
            const h11 = fastWaterCornerHeight(x + 1, y, z + 1);
            const h01 = fastWaterCornerHeight(x, y, z + 1);
            const selfTopH = fastWaterHeight(x, y, z);
            let waterDepthCols = 0;
            for (let dy = 1; dy <= 7; dy++) {
              if (!fastIsSubmerged(x, y - dy, z)) break;
              waterDepthCols++;
            }
            const baseDepthVal = Math.min(1, waterDepthCols / 5);

            for (const f of FACES) {
              const nx = x + f.dir[0];
              const ny = y + f.dir[1];
              const nz = z + f.dir[2];
              const nb = fastGetBlock(nx, ny, nz);
              const nbSubmerged = fastIsSubmerged(nx, ny, nz);

              let shouldEmit = false;
              if (f.faceKind === 'top') {
                shouldEmit = !nbSubmerged;
              } else if (f.faceKind === 'bottom') {
                shouldEmit = !nbSubmerged && !(BLOCKS[nb]?.solid ?? false);
              } else {
                if (!nbSubmerged) {
                  shouldEmit = !(BLOCKS[nb]?.solid ?? false);
                } else if (nb === BlockId.FlowingWater) {
                  const nbH = fastWaterHeight(nx, ny, nz);
                  shouldEmit = selfTopH > nbH + 0.04;
                }
              }
              if (!shouldEmit) continue;

              const skyMult =
                ny >= WORLD_HEIGHT - 6 || (f.faceKind === 'top' && y === WATER_LEVEL && nb === BlockId.Air)
                  ? 1.0
                  : fastSkyLight(nx, ny, nz);
              const shade = f.shade * (0.28 + 0.72 * skyMult);
              const baseIdx = waPos.length / 3;
              for (const c of f.corners) {
                let vy = y + c[1];
                if (c[1] === 1) {
                  const cornerH =
                    c[0] === 0 && c[2] === 0
                      ? h00
                      : c[0] === 1 && c[2] === 0
                      ? h10
                      : c[0] === 1 && c[2] === 1
                      ? h11
                      : h01;
                  vy = y + cornerH;
                }
                const vx = x + c[0];
                const vz = z + c[2];
                const lutIdx = (lx + c[0]) * 17 + (lz + c[2]);
                const cInf = vInfLUT[lutIdx];
                const cOcean = vOceanLUT[lutIdx];
                const cWarm = vWarmOceanLUT[lutIdx];
                waPos.push(vx, vy, vz);
                waNorm.push(f.dir[0], f.dir[1], f.dir[2]);
                waCol.push(shade * 0.92, shade * 0.96, shade);
                waBiome.push(cInf, cOcean, baseDepthVal, cWarm);
              }
              waUv.push(
                waterTileUV.u0,
                waterTileUV.v0,
                waterTileUV.u1,
                waterTileUV.v0,
                waterTileUV.u1,
                waterTileUV.v1,
                waterTileUV.u0,
                waterTileUV.v1,
              );
              waIdx.push(
                baseIdx,
                baseIdx + 1,
                baseIdx + 2,
                baseIdx,
                baseIdx + 2,
                baseIdx + 3,
              );
            }
            continue;
          }

          if (block === BlockId.WastelandLog) {
            const upW = fastGetBlock(x, y + 1, z) === BlockId.WastelandLog;
            const dnW = fastGetBlock(x, y - 1, z) === BlockId.WastelandLog;
            const pxW = fastGetBlock(x + 1, y, z) === BlockId.WastelandLog;
            const nxW = fastGetBlock(x - 1, y, z) === BlockId.WastelandLog;
            const pzW = fastGetBlock(x, y, z + 1) === BlockId.WastelandLog;
            const nzW = fastGetBlock(x, y, z - 1) === BlockId.WastelandLog;
            const skyM = Math.max(
              fastSkyLight(x + 1, y, z),
              fastSkyLight(x - 1, y, z),
              fastSkyLight(x, y + 1, z),
              fastSkyLight(x, y, z + 1),
              fastSkyLight(x, y, z - 1),
            );
            const lm = 0.22 + 0.78 * skyM;
            const isTrunk = upW || dnW || (!pxW && !nxW && !pzW && !nzW);
            const cxB = x + 0.5;
            const cyB = y + 0.5;
            const czB = z + 0.5;
            if (isTrunk) {
              appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB, czB, 0.52, 1.0, 0.52, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (pxW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB + 0.36, cyB + 0.04, czB, 0.28, 0.3, 0.3, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (nxW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB - 0.36, cyB + 0.04, czB, 0.28, 0.3, 0.3, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (pzW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB + 0.04, czB + 0.36, 0.3, 0.3, 0.28, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (nzW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB + 0.04, czB - 0.36, 0.3, 0.3, 0.28, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
            } else {
              appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB, czB, 0.34, 0.34, 0.34, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (pxW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB + 0.33, cyB, czB, 0.34, 0.26, 0.26, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (nxW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB - 0.33, cyB, czB, 0.34, 0.26, 0.26, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (pzW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB, czB + 0.33, 0.26, 0.26, 0.34, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              if (nzW) appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, cxB, cyB, czB - 0.33, 0.26, 0.26, 0.34, TileId.WastelandWoodSide, TileId.WastelandWoodTop, lm);
              const twigAng = hash2D(x, z, 881) * Math.PI * 2;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(twigAng) * 0.22, cyB + 0.24, czB + Math.sin(twigAng) * 0.22, 0.1, 0.42, 0.1, 0.42 * lm, 0.36 * lm, 0.28 * lm, twigAng, 0.45, 0.22, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - Math.sin(twigAng) * 0.2, cyB + 0.18, czB + Math.cos(twigAng) * 0.2, 0.08, 0.34, 0.08, 0.38 * lm, 0.32 * lm, 0.25 * lm, twigAng + 1.4, -0.4, 0.35, decoSway, 0, 0);
            }
            continue;
          }

          if (block === BlockId.Cactus) {
            const skyM = Math.max(
              fastSkyLight(x + 1, y, z),
              fastSkyLight(x - 1, y, z),
              fastSkyLight(x, y + 1, z),
              fastSkyLight(x, y, z + 1),
              fastSkyLight(x, y, z - 1),
            );
            const lm = 0.26 + 0.74 * skyM;
            appendTexturedBox(
              opPos,
              opNorm,
              opUv,
              opCol,
              opIdx,
              x + 0.5,
              y + 0.5,
              z + 0.5,
              0.86,
              1.0,
              0.86,
              TileId.CactusSide,
              TileId.CactusTop,
              lm,
            );
            continue;
          }

          const isLeaf = BLOCK_LEAF_LUT[block] === 1;
          const isIce = block === BlockId.Ice || block === BlockId.FragileIce;
          const isTrans = !isLeaf && !isIce && BLOCK_TRANSPARENT_LUT[block] === 1;
          const posArr = isLeaf ? lfPos : isIce ? icePos : isTrans ? trPos : opPos;
          const normArr = isLeaf ? lfNorm : isIce ? iceNorm : isTrans ? trNorm : opNorm;
          const uvArr = isLeaf ? lfUv : isIce ? iceUv : isTrans ? trUv : opUv;
          const colArr = isLeaf ? lfCol : isIce ? iceCol : isTrans ? trCol : opCol;
          const idxArr = isLeaf ? lfIdx : isIce ? iceIdx : isTrans ? trIdx : opIdx;

          const leafTint = isLeaf ? 0.9 + hash2D(x + y, z - y, 740) * 0.18 : 1.0;

          for (const f of FACES) {
            const nx = x + f.dir[0];
            const ny = y + f.dir[1];
            const nz = z + f.dir[2];
            const nb = fastGetBlock(nx, ny, nz);
            const nbTransparent = BLOCK_TRANSPARENT_LUT[nb] === 1;

            if (!nbTransparent) continue;
            if ((isTrans || isIce) && (nb === block || (isIce && (nb === BlockId.Ice || nb === BlockId.FragileIce || nb === BlockId.Water)))) {
              continue;
            }

            const skyMult = ny >= WORLD_HEIGHT - 6 ? 1.0 : fastSkyLight(nx, ny, nz);
            const baseShade = f.shade * (0.12 + 0.88 * skyMult) * leafTint;

            const tile = getBlockTile(block, f.faceKind, f.dir);
            const { u0, v0, u1, v1 } = getTileUV(tile);
            const baseIdx = posArr.length / 3;

            const cornerAOs: [number, number, number, number] = [1, 1, 1, 1];

            for (let ci = 0; ci < 4; ci++) {
              const c = f.corners[ci];
              let ao = 1.0;
              if (!isLeaf && !isTrans && !isIce) {
                const sx = c[0] === 0 ? -1 : 1;
                const sy = c[1] === 0 ? -1 : 1;
                const sz = c[2] === 0 ? -1 : 1;
                let s1 = 0;
                let s2 = 0;
                let cr = 0;
                if (f.dir[1] !== 0) {
                  s1 = fastAo(nx + sx, ny, nz);
                  s2 = fastAo(nx, ny, nz + sz);
                  cr = fastAo(nx + sx, ny, nz + sz);
                } else if (f.dir[0] !== 0) {
                  s1 = fastAo(nx, ny + sy, nz);
                  s2 = fastAo(nx, ny, nz + sz);
                  cr = fastAo(nx, ny + sy, nz + sz);
                } else {
                  s1 = fastAo(nx + sx, ny, nz);
                  s2 = fastAo(nx, ny + sy, nz);
                  cr = fastAo(nx + sx, ny + sy, nz);
                }
                ao = s1 && s2 ? 0.58 : 1.0 - (s1 + s2 + cr) * 0.13;
              }
              cornerAOs[ci] = ao;
              const vShade = baseShade * ao;
              const vx = x + c[0];
              const vz = z + c[2];
              let vr = vShade;
              let vg = vShade;
              let vb = vShade;
              const lutIdx = (lx + c[0]) * 17 + (lz + c[2]);
              if (block === BlockId.Turf || block === BlockId.Leaves) {
                const infT = Math.min(1, vInfLUT[lutIdx] * 2.2);
                if (infT > 0.01) {
                  vr *= 1 - infT * 0.24;
                  vg *= 1 - infT * 0.44;
                  vb *= 1 + infT * 0.18;
                } else {
                  const wlT = Math.min(1, vWlLUT[lutIdx] * 1.45);
                  if (wlT > 0.01) {
                    vr *= 1 + wlT * 0.78;
                    vg *= 1 - wlT * 0.14;
                    vb *= 1 + wlT * 0.38;
                  } else {
                    const taigaT = Math.min(1, vTaigaLUT[lutIdx] * 1.25);
                    if (taigaT > 0.01) {
                      vr *= 1 - taigaT * 0.24;
                      vg *= 1 - taigaT * 0.08;
                      vb *= 1 + taigaT * 0.22;
                    }
                  }
                }
              } else if (block === BlockId.InfectedTurf || block === BlockId.InfectedLeaves) {
                const infT = Math.max(0, Math.min(1, (vInfLUT[lutIdx] - 0.16) / 0.45));
                if (infT < 0.99) {
                  const edgeWarm = 1 - infT;
                  vr *= 1 - edgeWarm * 0.18;
                  vg *= 1 + edgeWarm * 0.46;
                  vb *= 1 - edgeWarm * 0.18;
                }
              }
              posArr.push(vx, y + c[1], vz);
              normArr.push(f.dir[0], f.dir[1], f.dir[2]);
              colArr.push(vr, vg, vb);
            }

            // Rotate UVs 90 deg on horizontal side/top bark faces so fallen log grain runs along the trunk axis
            const rotateLogUv =
              ((block === BlockId.WoodLogX ||
                block === BlockId.InfectedWoodLogX ||
                block === BlockId.SpruceLogX ||
                block === BlockId.MossySpruceLogX ||
                block === BlockId.PineLogX) &&
                f.dir[0] === 0) ||
              ((block === BlockId.WoodLogZ ||
                block === BlockId.InfectedWoodLogZ ||
                block === BlockId.SpruceLogZ ||
                block === BlockId.MossySpruceLogZ ||
                block === BlockId.PineLogZ) &&
                f.dir[0] !== 0);
            if (rotateLogUv) {
              uvArr.push(u0, v1, u0, v0, u1, v0, u1, v1);
            } else {
              uvArr.push(u0, v0, u1, v0, u1, v1, u0, v1);
            }
            if (cornerAOs[0] + cornerAOs[2] < cornerAOs[1] + cornerAOs[3]) {
              idxArr.push(
                baseIdx + 1,
                baseIdx + 2,
                baseIdx + 3,
                baseIdx + 1,
                baseIdx + 3,
                baseIdx,
              );
            } else {
              idxArr.push(
                baseIdx,
                baseIdx + 1,
                baseIdx + 2,
                baseIdx,
                baseIdx + 2,
                baseIdx + 3,
              );
            }
          }

          if (block === BlockId.Altar) {
            const altarSpent = this.spentAltars.has(`${x},${y},${z}`);
            if (altarSpent) {
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, x + 0.5, y + 1.15, z + 0.5, 0.22, 0.22, 0.22, 0.28, 0.16, 0.36, Math.PI / 4, Math.PI / 6, Math.PI / 6);
            } else {
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, x + 0.5, y + 1.18, z + 0.5, 0.24, 0.24, 0.24, 0.85, 0.35, 1.0, Math.PI / 4, Math.PI / 6, Math.PI / 6);
              const beamStartY = y + 1.32;
              const beamHeight = Math.max(40, WORLD_HEIGHT - beamStartY + 130);
              appendColoredBox(
                violetPos,
                violetNorm,
                violetCol,
                violetIdx,
                x + 0.5,
                beamStartY + beamHeight * 0.5,
                z + 0.5,
                0.2,
                beamHeight,
                0.2,
                0.9,
                0.42,
                1.0,
                Math.PI / 4,
                0,
                0,
              );
            }
          }

          if (block === BlockId.CrabAltarClaw) {
            const altarSpent =
              this.spentAltars.has(`${x},${y},${z}`) ||
              this.spentAltars.has(`crab:${x},${y},${z}`);
            const cxB = x + 0.5;
            const czB = z + 0.5;
            // Coral-sand crater pedestal ring around the burrow
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.16, czB, 1.18, 0.32, 1.18, 0.58, 0.5, 0.36, 0, 0, 0, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.34, czB, 0.88, 0.22, 0.88, 0.42, 0.36, 0.34, 0.35, 0, 0, decoSway, 0, 0);
            if (!altarSpent) {
              // Exact giant King Crab forearm (#b91c1c & #7f1d1d) and golden pincer (#f59e0b) sticking out of the earth
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.78, czB, 0.52, 0.92, 0.52, 0.725, 0.11, 0.11, 0.12, 0.08, -0.1, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.06, y + 0.96, czB + 0.05, 0.56, 0.32, 0.56, 0.498, 0.114, 0.114, 0.12, 0.06, -0.08, decoSway, 0, 0);
              // Golden pincer palm + serrated upper/lower jaws
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.04, y + 1.48, czB + 0.04, 0.64, 0.56, 0.58, 0.961, 0.62, 0.043, 0.1, 0.05, -0.1, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.2, y + 2.02, czB + 0.05, 0.28, 0.64, 0.32, 0.961, 0.62, 0.043, 0.1, 0, 0.18, decoSway, 0, 0);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.22, y + 1.94, czB - 0.03, 0.24, 0.54, 0.28, 0.92, 0.54, 0.04, -0.05, 0, -0.24, decoSway, 0, 0);
              // Teal glow core inside raised King Crab pincer
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + 0.02, y + 1.72, czB, 0.22, 0.22, 0.22, 0.18, 0.92, 0.84, Math.PI / 4, 0.3, 0.2);
            } else {
              // Empty burrowed hole + dim spent shard
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB, y + 0.48, czB, 0.2, 0.14, 0.2, 0.2, 0.24, 0.28, Math.PI / 4, 0.2, 0.1);
            }
          }
        }
      }
    }

    const makeIdxAttr = (arr: number[], vertCount: number) =>
      vertCount <= 65535
        ? new THREE.Uint16BufferAttribute(arr, 1)
        : new THREE.Uint32BufferAttribute(arr, 1);

    if (opPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(opNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(opUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(opCol, 3));
      geo.setIndex(makeIdxAttr(opIdx, opPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.opaqueMat);
      mesh.castShadow = castShadowChunk;
      mesh.receiveShadow = this.shadowsEnabled;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (lfPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(lfPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(lfNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(lfUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(lfCol, 3));
      geo.setIndex(makeIdxAttr(lfIdx, lfPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.leafMat);
      mesh.castShadow = castShadowChunk && this.leafShadowsEnabled;
      mesh.receiveShadow = this.shadowsEnabled;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (trPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(trPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(trNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(trUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(trCol, 3));
      geo.setIndex(makeIdxAttr(trIdx, trPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.transMat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (icePos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(icePos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(iceNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(iceUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(iceCol, 3));
      geo.setIndex(makeIdxAttr(iceIdx, icePos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.iceMat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = 1;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (decoPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(decoPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(decoNorm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(decoCol, 3));
      geo.setAttribute('aSway', new THREE.Float32BufferAttribute(decoSway, 1));
      geo.setIndex(makeIdxAttr(decoIdx, decoPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.decoMat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (flamePos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(flamePos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(flameNorm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(flameCol, 3));
      geo.setAttribute('aFlameTip', new THREE.Float32BufferAttribute(flameTipArr, 1));
      geo.setIndex(makeIdxAttr(flameIdx, flamePos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.flameMat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (violetPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(violetPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(violetNorm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(violetCol, 3));
      geo.setIndex(makeIdxAttr(violetIdx, violetPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.violetGlowMat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (waPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(waPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(waNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(waUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(waCol, 3));
      geo.setAttribute('aWaterBiome', new THREE.Float32BufferAttribute(waBiome, 4));
      geo.setIndex(makeIdxAttr(waIdx, waPos.length / 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.waterMat);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    ch.meshBuilt = true;
    ch.meshDirty = false;
    if (this.attachedScene && !ch.inScene) {
      this.attachedScene.add(ch.group);
      ch.inScene = true;
    }
  }

  private getNeighborBlockFast(
    curChunk: ChunkData,
    lx: number,
    y: number,
    lz: number,
    wx: number,
    wz: number,
  ): BlockId {
    if (y < 0 || y >= WORLD_HEIGHT) return BlockId.Air;
    if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
      return curChunk.blocks[this.localIdx(lx, y, lz)] as BlockId;
    }
    return this.getBlockLoadedOnly(wx, y, wz);
  }

  public raycast(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.5,
    includeWater = false,
  ): {
    hit: boolean;
    blockPos: [number, number, number];
    placePos: [number, number, number];
    blockId: BlockId;
    distance: number;
  } | null {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : 1e9;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : 1e9;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : 1e9;

    let tMaxX =
      dir.x !== 0
        ? (dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX
        : 1e9;
    let tMaxY =
      dir.y !== 0
        ? (dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY
        : 1e9;
    let tMaxZ =
      dir.z !== 0
        ? (dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ
        : 1e9;

    let prevX = x;
    let prevY = y;
    let prevZ = z;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      if (this.inBounds(x, y, z)) {
        const b = this.getBlock(x, y, z);
        if (b !== BlockId.Air && (includeWater || !isWaterBlock(b))) {
          return {
            hit: true,
            blockPos: [x, y, z],
            placePos: [prevX, prevY, prevZ],
            blockId: b,
            distance: dist,
          };
        }
      }

      prevX = x;
      prevY = y;
      prevZ = z;

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
        }
      }

      if (dist > maxDist) break;
    }

    return null;
  }

  public dispose() {
    for (const ch of this.chunks.values()) {
      this.disposeChunkGroup(ch);
      if (ch.inScene && this.attachedScene) {
        this.attachedScene.remove(ch.group);
      }
    }
    this.chunks.clear();
    this.opaqueMat.dispose();
    this.leafMat.dispose();
    this.transMat.dispose();
    this.iceMat.dispose();
    this.waterMat.dispose();
    this.decoMat.dispose();
    this.flameMat.dispose();
    this.violetGlowMat.dispose();
  }
}
