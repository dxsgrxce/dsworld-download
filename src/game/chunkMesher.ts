import { BlockId } from './types';
import { BLOCKS } from './items';
import { getBlockTile, getTileUV, TileId } from './blockTiles';
import {
  BLOCK_LEAF_LUT,
  BLOCK_OPAQUE_SOLID_LUT,
  BLOCK_SUBMERGED_LUT,
  BLOCK_TRANSPARENT_LUT,
  BLOCK_WATERLOGGABLE_LUT,
  CHUNK_SIZE,
  FACES,
  FLOWER_COLORS,
  WATER_LEVEL,
  WHEAT_OFFSETS,
  WORLD_HEIGHT,
  appendBladeQuad,
  appendColoredBox,
  appendFlameBox,
  appendTexturedBox,
  hash2D,
  smoothstep,
} from './worldNoise';
import {
  computeContinentAt,
  computeInfectedBiomeAt,
  computeTaigaBiomeAt,
  computeTundraBiomeAt,
  computeWarmOceanFactor,
  computeWastelandBiomeAt,
} from './worldBiomes';

export const PAD_XZ = CHUNK_SIZE + 2; // 18: covers [-1..16]
export const PAD_STRIDE_Y = PAD_XZ * PAD_XZ; // 324
export const PAD_SKY_XZ = CHUNK_SIZE + 8; // 24: covers [-4..19]

export interface ChunkMeshInput {
  cx: number;
  cz: number;
  seed: number;
  minY: number;
  maxY: number;
  padBlocks: Uint8Array;
  padWater: Uint8Array;
  padSky: Uint8Array;
  spentAltars: string[];
  torchDirs: number[]; // flat [wx, wy, wz, attachDir, ...]
}

export interface TexturableMeshChannel {
  pos: Float32Array;
  norm: Float32Array;
  uv: Float32Array;
  col: Float32Array;
  idx: Uint16Array | Uint32Array;
}

export interface DecoMeshChannel {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  sway: Float32Array;
  idx: Uint16Array | Uint32Array;
}

export interface FlameMeshChannel {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  tip: Float32Array;
  idx: Uint16Array | Uint32Array;
}

export interface VioletMeshChannel {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  idx: Uint16Array | Uint32Array;
}

export interface WaterMeshChannel {
  pos: Float32Array;
  norm: Float32Array;
  uv: Float32Array;
  col: Float32Array;
  biome: Float32Array;
  idx: Uint16Array | Uint32Array;
}

export interface BuiltChunkMeshBuffers {
  cx: number;
  cz: number;
  op: TexturableMeshChannel | null;
  lf: TexturableMeshChannel | null;
  tr: TexturableMeshChannel | null;
  ice: TexturableMeshChannel | null;
  deco: DecoMeshChannel | null;
  flame: FlameMeshChannel | null;
  violet: VioletMeshChannel | null;
  wa: WaterMeshChannel | null;
}

// Module-level reusable scratch arrays (safe inside each worker or main thread)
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

const _icePos: number[] = [];
const _iceNorm: number[] = [];
const _iceUv: number[] = [];
const _iceCol: number[] = [];
const _iceIdx: number[] = [];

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

const _vInfLUT = new Float32Array(17 * 17);
const _vWlLUT = new Float32Array(17 * 17);
const _vTaigaLUT = new Float32Array(17 * 17);
const _vOceanLUT = new Float32Array(17 * 17);
const _vWarmOceanLUT = new Float32Array(17 * 17);

function toIndexArray(arr: number[], vertCount: number): Uint16Array | Uint32Array {
  return vertCount <= 65535 ? new Uint16Array(arr) : new Uint32Array(arr);
}

function packTexturable(
  pos: number[],
  norm: number[],
  uv: number[],
  col: number[],
  idx: number[],
): TexturableMeshChannel | null {
  if (pos.length === 0) return null;
  return {
    pos: new Float32Array(pos),
    norm: new Float32Array(norm),
    uv: new Float32Array(uv),
    col: new Float32Array(col),
    idx: toIndexArray(idx, pos.length / 3),
  };
}

export function collectMeshTransferables(built: BuiltChunkMeshBuffers): Transferable[] {
  const list: Transferable[] = [];
  const pushTex = (c: TexturableMeshChannel | null) => {
    if (!c) return;
    list.push(c.pos.buffer, c.norm.buffer, c.uv.buffer, c.col.buffer, c.idx.buffer);
  };
  pushTex(built.op);
  pushTex(built.lf);
  pushTex(built.tr);
  pushTex(built.ice);
  if (built.deco) {
    list.push(
      built.deco.pos.buffer,
      built.deco.norm.buffer,
      built.deco.col.buffer,
      built.deco.sway.buffer,
      built.deco.idx.buffer,
    );
  }
  if (built.flame) {
    list.push(
      built.flame.pos.buffer,
      built.flame.norm.buffer,
      built.flame.col.buffer,
      built.flame.tip.buffer,
      built.flame.idx.buffer,
    );
  }
  if (built.violet) {
    list.push(
      built.violet.pos.buffer,
      built.violet.norm.buffer,
      built.violet.col.buffer,
      built.violet.idx.buffer,
    );
  }
  if (built.wa) {
    list.push(
      built.wa.pos.buffer,
      built.wa.norm.buffer,
      built.wa.uv.buffer,
      built.wa.col.buffer,
      built.wa.biome.buffer,
      built.wa.idx.buffer,
    );
  }
  return list;
}

export function buildChunkMeshBuffers(input: ChunkMeshInput): BuiltChunkMeshBuffers {
  const { cx, cz, seed, minY, maxY, padBlocks, padWater, padSky, spentAltars, torchDirs } = input;

  _opPos.length = 0; _opNorm.length = 0; _opUv.length = 0; _opCol.length = 0; _opIdx.length = 0;
  _lfPos.length = 0; _lfNorm.length = 0; _lfUv.length = 0; _lfCol.length = 0; _lfIdx.length = 0;
  _trPos.length = 0; _trNorm.length = 0; _trUv.length = 0; _trCol.length = 0; _trIdx.length = 0;
  _icePos.length = 0; _iceNorm.length = 0; _iceUv.length = 0; _iceCol.length = 0; _iceIdx.length = 0;
  _waPos.length = 0; _waNorm.length = 0; _waUv.length = 0; _waCol.length = 0; _waBiome.length = 0; _waIdx.length = 0;
  _decoPos.length = 0; _decoNorm.length = 0; _decoCol.length = 0; _decoSway.length = 0; _decoIdx.length = 0;
  _flamePos.length = 0; _flameNorm.length = 0; _flameCol.length = 0; _flameTipArr.length = 0; _flameIdx.length = 0;
  _violetPos.length = 0; _violetNorm.length = 0; _violetCol.length = 0; _violetIdx.length = 0;

  const opPos = _opPos; const opNorm = _opNorm; const opUv = _opUv; const opCol = _opCol; const opIdx = _opIdx;
  const lfPos = _lfPos; const lfNorm = _lfNorm; const lfUv = _lfUv; const lfCol = _lfCol; const lfIdx = _lfIdx;
  const trPos = _trPos; const trNorm = _trNorm; const trUv = _trUv; const trCol = _trCol; const trIdx = _trIdx;
  const icePos = _icePos; const iceNorm = _iceNorm; const iceUv = _iceUv; const iceCol = _iceCol; const iceIdx = _iceIdx;
  const waPos = _waPos; const waNorm = _waNorm; const waUv = _waUv; const waCol = _waCol; const waBiome = _waBiome; const waIdx = _waIdx;
  const decoPos = _decoPos; const decoNorm = _decoNorm; const decoCol = _decoCol; const decoSway = _decoSway; const decoIdx = _decoIdx;
  const flamePos = _flamePos; const flameNorm = _flameNorm; const flameCol = _flameCol; const flameTipArr = _flameTipArr; const flameIdx = _flameIdx;
  const violetPos = _violetPos; const violetNorm = _violetNorm; const violetCol = _violetCol; const violetIdx = _violetIdx;

  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;
  const waterTileUV = getTileUV(getBlockTile(BlockId.Water, 'top'));
  const spentAltarSet = spentAltars.length > 0 ? new Set(spentAltars) : null;

  const getTorchDir = (wx: number, wy: number, wz: number): number => {
    for (let i = 0; i + 3 < torchDirs.length; i += 4) {
      if (torchDirs[i] === wx && torchDirs[i + 1] === wy && torchDirs[i + 2] === wz) {
        return torchDirs[i + 3];
      }
    }
    return 0;
  };

  const padIdx = (px: number, py: number, pz: number) => px + pz * PAD_XZ + py * PAD_STRIDE_Y;

  const fastGetBlock = (wx: number, wy: number, wz: number): BlockId => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return BlockId.Air;
    const px = wx - startX + 1;
    const pz = wz - startZ + 1;
    if (px < 0 || px >= PAD_XZ || pz < 0 || pz >= PAD_XZ) return BlockId.Air;
    return padBlocks[padIdx(px, wy, pz)] as BlockId;
  };

  const fastAo = (wx: number, wy: number, wz: number): number => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const px = wx - startX + 1;
    const pz = wz - startZ + 1;
    if (px < 0 || px >= PAD_XZ || pz < 0 || pz >= PAD_XZ) return 0;
    return BLOCK_OPAQUE_SOLID_LUT[padBlocks[padIdx(px, wy, pz)]];
  };

  const fastExposed = (wx: number, wy: number, wz: number): boolean => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return true;
    const sx = wx - startX + 4;
    const sz = wz - startZ + 4;
    if (sx < 0 || sx >= PAD_SKY_XZ || sz < 0 || sz >= PAD_SKY_XZ) return true;
    return wy >= padSky[sx + sz * PAD_SKY_XZ];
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

  const isCellSubmergedAtIdx = (idx: number): boolean => {
    const b = padBlocks[idx] as BlockId;
    if (BLOCK_SUBMERGED_LUT[b] === 1) return true;
    return BLOCK_WATERLOGGABLE_LUT[b] === 1 && padWater[idx] > 0;
  };

  const fastWaterHeight = (wx: number, wy: number, wz: number): number => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const px = wx - startX + 1;
    const pz = wz - startZ + 1;
    if (px < 0 || px >= PAD_XZ || pz < 0 || pz >= PAD_XZ) return 0;
    const idx = padIdx(px, wy, pz);
    const b = padBlocks[idx] as BlockId;
    const wl = padWater[idx];
    const submergedHere =
      BLOCK_SUBMERGED_LUT[b] === 1 || (BLOCK_WATERLOGGABLE_LUT[b] === 1 && wl > 0);
    if (!submergedHere) return 0;
    if (wy + 1 < WORLD_HEIGHT) {
      const aboveIdx = idx + PAD_STRIDE_Y;
      if (isCellSubmergedAtIdx(aboveIdx)) return 1.0;
    }
    if (b === BlockId.FlowingWater || (BLOCK_WATERLOGGABLE_LUT[b] === 1 && wl > 0 && wl < 8)) {
      const lvl = Math.max(1, wl || 1);
      return 0.14 + (lvl / 8) * 0.7;
    }
    return 0.86;
  };

  const fastIsSubmerged = (wx: number, wy: number, wz: number): boolean => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return false;
    const px = wx - startX + 1;
    const pz = wz - startZ + 1;
    if (px < 0 || px >= PAD_XZ || pz < 0 || pz >= PAD_XZ) return false;
    return isCellSubmergedAtIdx(padIdx(px, wy, pz));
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

  // Precompute 17x17 vertex biome tint LUT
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
      const infF = computeInfectedBiomeAt(vx, vz, seed).factor;
      vInfLUT[k] = infF;
      let isCold = false;
      if (infF <= 0.005) {
        vWlLUT[k] = computeWastelandBiomeAt(vx, vz, seed).factor;
        vTaigaLUT[k] = computeTaigaBiomeAt(vx, vz, seed).factor;
        isCold = vTaigaLUT[k] > 0.24 || computeTundraBiomeAt(vx, vz, seed).inBiome;
      }
      const cCont = computeContinentAt(vx, vz, seed);
      vOceanLUT[k] = smoothstep(Math.max(0, Math.min(1, (0.315 - cCont) / 0.11)));
      if (infF <= 0.05 && !isCold && cCont < 0.34) {
        vWarmOceanLUT[k] =
          computeWarmOceanFactor(vx, vz, seed) *
          smoothstep(Math.max(0, Math.min(1, (0.34 - cCont) / 0.045)));
      }
    }
  }

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const x = startX + lx;
    const px = lx + 1;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = startZ + lz;
      const pz = lz + 1;
      for (let y = minY; y < maxY; y++) {
        const idxHere = padIdx(px, y, pz);
        const block = padBlocks[idxHere] as BlockId;
        if (block === BlockId.Air) continue;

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
          for (let ixW = 0; ixW < 4; ixW++) {
            for (let izW = 0; izW < 4; izW++) {
              if ((ixW + izW) % 2 === 0 && stage === 1) continue;
              const wx = cxB + WHEAT_OFFSETS[ixW] + (hash2D(x + ixW, z + izW, 991) - 0.5) * 0.05;
              const wz = czB + WHEAT_OFFSETS[izW] + (hash2D(x - ixW, z - izW, 992) - 0.5) * 0.05;
              const h = stalkH * (0.86 + hash2D(x + ixW * 3, z + izW * 5, 993) * 0.26);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + h * 0.5, wz, 0.045, h, 0.045, sr, sg, sb, 0, 0, 0, decoSway, 0, 0.22);
              if (stage >= 4) {
                appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + h + 0.05, wz, 0.072, 0.13, 0.072, 0.95, 0.82, 0.26, 0.3, 0, 0, decoSway, 0.22, 0.28);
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
          const rot = hash2D(x, z, 620) * Math.PI * 2;
          const rot2 = hash2D(x + 3, z - 5, 621) * Math.PI * 2;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.032, czB, 0.92, 0.064, 0.92, 0.12, 0.34, 0.16, rot * 0.15, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - cosR * 0.15, y + 0.075, czB + sinR * 0.14, 0.48, 0.09, 0.44, 0.18, 0.48, 0.22, rot, 0.05, -0.04, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + cosR * 0.16, y + 0.07, czB - sinR * 0.15, 0.44, 0.085, 0.46, 0.22, 0.56, 0.26, rot2, -0.04, 0.05, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sinR * 0.12, y + 0.11, czB + cosR * 0.1, 0.28, 0.09, 0.26, 0.26, 0.64, 0.3, rot + 0.5, 0, 0, decoSway, 0, 0.02);

          const shoots: [number, number, number, number, number][] = [
            [-0.24, -0.18, 0.24, 0.22, -0.26],
            [0.25, 0.16, 0.22, -0.24, 0.22],
            [-0.18, 0.26, 0.2, 0.26, 0.18],
            [0.2, -0.25, 0.21, -0.22, -0.2],
            [0.02, -0.02, 0.27, 0.08, 0.06],
          ];
          for (let si = 0; si < shoots.length; si++) {
            const [sx, sz, sh, tx, tz] = shoots[si];
            const wx = cxB + sx * cosR - sz * sinR;
            const wz = czB + sx * sinR + sz * cosR;
            const shade = si % 2 === 0 ? 1.0 : 0.86;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + sh * 0.5 + 0.05, wz, 0.095, sh, 0.095, 0.24 * shade, 0.62 * shade, 0.29 * shade, rot + si * 0.7, tx, tz, decoSway, 0, 0.06);
            if (si < 3) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx + tz * 0.1, y + sh * 0.72, wz + tx * 0.1, 0.14, 0.045, 0.06, 0.32, 0.72, 0.36, rot + si * 1.1, tx * 0.5, tz * 0.5, decoSway, 0.02, 0.07);
            }
          }

          const spores: [number, number, number][] = [
            [-0.17, 0.15, 0.31],
            [0.19, -0.14, 0.28],
            [0.03, 0.21, 0.25],
          ];
          for (let sp = 0; sp < spores.length; sp++) {
            const [ox, oz, h] = spores[sp];
            const sx = cxB + ox * cosR - oz * sinR;
            const sz = czB + ox * sinR + oz * cosR;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, sx, y + h * 0.5 + 0.06, sz, 0.038, h, 0.038, 0.2, 0.54, 0.34, rot, (sp - 1) * 0.12, (1 - sp) * 0.1, decoSway, 0, 0.08);
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, sx, y + h + 0.07, sz, 0.085, 0.055, 0.085, 0.34, 0.96, 0.86, rot + sp * 0.5, 0, 0);
          }
          continue;
        }

        if (block === BlockId.Dripstone) {
          const aboveB = y + 1 < WORLD_HEIGHT ? (padBlocks[idxHere + PAD_STRIDE_Y] as BlockId) : BlockId.Air;
          const belowB = y > 1 ? (padBlocks[idxHere - PAD_STRIDE_Y] as BlockId) : BlockId.Air;
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const rot = hash2D(x, z, 651) * Math.PI;
          const isHanging = aboveB === BlockId.Dripstone || Boolean(BLOCKS[aboveB]?.solid);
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
          for (let ti = 0; ti < 4; ti++) {
            const a = rot + (ti * Math.PI) / 2;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(a) * 0.42 * sc, y + (0.28 + (ti % 2) * 0.2) * sc, czB + Math.sin(a) * 0.42 * sc, 0.22 * sc, 0.05 * sc, 0.05 * sc, 0.38, 0.28, 0.18, a, 0.2, -0.3, decoSway, 0.08, 0.15);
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
          appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, x + 0.5, y + 0.08, z + 0.5, 1.0, 0.16, 1.0, TileId.SnowTop, TileId.SnowSide, lm);
          continue;
        }

        if (block === BlockId.CactusFruit) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const skyMult = fastSkyLight(x, y + 1, z);
          const sh = 0.28 + 0.72 * skyMult;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.18, czB, 0.38, 0.36, 0.38, 0.88 * sh, 0.18 * sh, 0.44 * sh, 0.2, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.38, czB, 0.16, 0.08, 0.16, 0.96 * sh, 0.78 * sh, 0.28 * sh, 0.4, 0, 0, decoSway, 0, 0);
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
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.12, czB, 0.26, 0.24, 0.26, 0.18, 0.52, 0.32, rot, 0, 0, decoSway, 0, 0.04);
          for (let li = 0; li < 6; li++) {
            const a = rot + (li / 6) * Math.PI * 2;
            const dist = 0.22;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(a) * dist, y + 0.34, czB + Math.sin(a) * dist, 0.14, 0.56, 0.1, 0.24, 0.68, 0.42, a, 0.38, 0, decoSway, 0.08, 0.15);
          }
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.09, y + 0.28, czB - 0.06, 0.1, 0.12, 0.1, 0.94, 0.72, 0.2, rot, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.08, y + 0.32, czB + 0.08, 0.09, 0.1, 0.09, 0.96, 0.78, 0.24, rot, 0, 0, decoSway, 0, 0);
          continue;
        }

        if (block === BlockId.Succulent) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const rot = hash2D(x, z, 2541) * Math.PI * 2;
          const skyMult = fastSkyLight(x, y + 1, z);
          const shade = 0.35 + 0.65 * skyMult;
          // Tall 2-block-high thick desert succulent stem + tiered spiky green leaves
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.55, czB, 0.24, 1.1, 0.24, 0.14 * shade, 0.46 * shade, 0.22 * shade, rot, 0, 0, decoSway, 0, 0.04);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 1.38, czB, 0.16, 0.76, 0.16, 0.2 * shade, 0.58 * shade, 0.28 * shade, rot + 0.4, 0, 0, decoSway, 0.04, 0.12);
          for (let li = 0; li < 8; li++) {
            const a = rot + (li / 8) * Math.PI * 2;
            const dist = 0.28;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(a) * dist, y + 0.48 + (li % 2) * 0.1, czB + Math.sin(a) * dist, 0.14, 0.78, 0.08, 0.18 * shade, 0.62 * shade, 0.28 * shade, a, 0.48, 0.06, decoSway, 0.04, 0.14);
          }
          for (let li = 0; li < 6; li++) {
            const a = rot + 0.35 + (li / 6) * Math.PI * 2;
            const dist = 0.21;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(a) * dist, y + 1.18 + (li % 2) * 0.12, czB + Math.sin(a) * dist, 0.12, 0.72, 0.075, 0.24 * shade, 0.74 * shade, 0.32 * shade, a, 0.32, -0.04, decoSway, 0.12, 0.24);
          }
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 1.78, czB, 0.12, 0.28, 0.12, 0.48 * shade, 0.86 * shade, 0.36 * shade, rot, 0, 0, decoSway, 0.2, 0.3);
          continue;
        }

        const isWaterloggedBoulder = block === BlockId.Boulder && padWater[idxHere] > 0;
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
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.88, czB, 0.1, 0.22, 0.1, 0.34 * shade, 0.26 * shade, 0.14 * shade, rot, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.14, y + 0.62, czB + 0.08, 0.3, 0.34, 0.28, 0.38 * shade, 0.23 * shade, 0.12 * shade, rot, 0.12, -0.12, decoSway, 0, 0.05);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.14, y + 0.58, czB - 0.09, 0.28, 0.32, 0.27, 0.33 * shade, 0.19 * shade, 0.1 * shade, rot + 0.7, -0.1, 0.14, decoSway, 0, 0.05);
          continue;
        }

        const isWaterloggedBedSkull = block === BlockId.BedSkull && padWater[idxHere] > 0;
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
          if (!isWaterloggedBedSkull) continue;
        }

        const isCoralBlock =
          block === BlockId.CoralPink ||
          block === BlockId.CoralCyan ||
          block === BlockId.CoralYellow ||
          block === BlockId.CoralPurple ||
          block === BlockId.CoralOrange;
        const isWaterloggedCoral = isCoralBlock && padWater[idxHere] > 0;
        if (isCoralBlock) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const rot = hash2D(x + y, z - y, 3451) * Math.PI * 2;
          const palette: Record<number, [number, number, number]> = {
            [BlockId.CoralPink]: [0.96, 0.36, 0.62],
            [BlockId.CoralCyan]: [0.16, 0.88, 0.86],
            [BlockId.CoralYellow]: [0.98, 0.84, 0.22],
            [BlockId.CoralPurple]: [0.68, 0.32, 0.96],
            [BlockId.CoralOrange]: [0.98, 0.52, 0.2],
          };
          const [cr, cg, cb] = palette[block] ?? [0.96, 0.36, 0.62];
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.24, czB, 0.24, 0.48, 0.24, cr * 0.85, cg * 0.85, cb * 0.85, rot, 0, 0, decoSway, 0, 0.04);
          for (let bi = 0; bi < 4; bi++) {
            const a = rot + (bi * Math.PI) / 2 + 0.35;
            const dist = 0.2;
            const armH = 0.44 + (bi % 2) * 0.18;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + Math.cos(a) * dist, y + 0.34 + (bi % 2) * 0.08, czB + Math.sin(a) * dist, 0.24, armH, 0.1, cr * (bi % 2 === 0 ? 1.0 : 0.9), cg * (bi % 2 === 0 ? 1.0 : 0.9), cb * (bi % 2 === 0 ? 1.0 : 0.9), a, 0.22, bi % 2 === 0 ? 0.14 : -0.14, decoSway, 0.04, 0.14);
          }
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.56, czB, 0.32, 0.22, 0.14, Math.min(1, cr * 1.1), Math.min(1, cg * 1.1), Math.min(1, cb * 1.1), rot + 0.7, 0.1, -0.08, decoSway, 0.08, 0.16);
          if (!isWaterloggedCoral) continue;
        }

        const isWaterloggedOctopusEgg = block === BlockId.OctopusEgg && padWater[idxHere] > 0;
        if (block === BlockId.OctopusEgg) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.34, czB, 0.62, 0.68, 0.62, 0.08, 0.3, 0.38, 0.2, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.66, czB, 0.46, 0.32, 0.46, 0.12, 0.42, 0.52, 0.5, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.84, czB, 0.26, 0.16, 0.26, 0.18, 0.58, 0.66, 0.2, 0, 0, decoSway, 0, 0);
          appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + 0.22, y + 0.44, czB + 0.18, 0.12, 0.16, 0.12, 0.22, 0.92, 0.96, 0.3, 0, 0);
          appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB - 0.2, y + 0.52, czB - 0.18, 0.12, 0.16, 0.12, 0.45, 0.88, 1.0, 0.8, 0, 0);
          appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB, y + 0.96, czB, 0.14, 0.18, 0.14, 0.35, 0.95, 1.0, Math.PI / 4, 0, 0);
          if (!isWaterloggedOctopusEgg) continue;
        }

        const isWaterloggedSeaweed = block === BlockId.Seaweed || block === BlockId.ThornySeaweed;
        if (isWaterloggedSeaweed) {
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
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + 0.26, wz, 0.08, 0.52, 0.025, cr, cg, cb, rot + i * 0.9, tilt * 0.4, tilt, decoSway, 0.15, 0.55);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx + Math.sin(rot) * 0.03, y + 0.72, wz + Math.cos(rot) * 0.03, 0.055, 0.46, 0.02, cr * 1.15, cg * 1.18, cb * 1.12, rot + i * 0.9 + 0.25, -tilt * 0.5, -tilt * 0.8, decoSway, 0.55, 1.15);
            if (isThorny) {
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx + Math.cos(rot + i) * 0.06, y + 0.48, wz - Math.sin(rot + i) * 0.06, 0.14, 0.04, 0.04, 0.78, 0.18, 0.48, rot + i * 0.9, 0, 0.4, decoSway, 0.4, 0.65);
            }
          }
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
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx, y + bh * 0.28, wz, 0.038, bh * 0.56, cr, cg, cb, bRot, tilt * 0.55, tilt, decoSway, 0, 0.32);
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx + Math.cos(bRot) * tilt * 0.08, y + bh * 0.72, wz - Math.sin(bRot) * tilt * 0.08, 0.024, bh * 0.48, cr * 1.12, cg * 1.1, cb * 1.05, bRot, tilt * 0.9, tilt * 1.5, decoSway, 0.32, 0.76);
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
            const ng = (light ? 0.72 : 0.58) * (1 - wlBlend * 0.3);
            const nb = (light ? 0.28 : 0.21) * (1 + wlBlend * 0.32);
            const ir = light ? 0.34 : 0.24;
            const ig = light ? 0.14 : 0.09;
            const ib = light ? 0.56 : 0.4;
            const cr = nr + (ir - nr) * infBlend;
            const cg = ng + (ig - ng) * infBlend;
            const cb = nb + (ib - nb) * infBlend;
            const bRot = rot + i * 0.7;
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx, y + bh * 0.28, wz, 0.04, bh * 0.56, cr, cg, cb, bRot, tilt * 0.5, tilt, decoSway, 0, 0.42);
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx + Math.cos(bRot) * tilt * 0.08, y + bh * 0.72, wz - Math.sin(bRot) * tilt * 0.08, 0.025, bh * 0.48, cr * 1.12, cg * 1.12, cb * 1.08, bRot, tilt * 0.85, tilt * 1.45, decoSway, 0.42, 0.92);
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
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx, y + h * 0.28, wz, 0.044, h * 0.56, cr, cg, cb, bRot, tilt * 0.45, tilt * 0.85, decoSway, 0, 0.52);
            appendBladeQuad(decoPos, decoNorm, decoCol, decoIdx, wx + Math.cos(bRot) * tilt * 0.14, y + h * 0.78, wz - Math.sin(bRot) * tilt * 0.14, 0.028, h * 0.5, cr * 1.14, cg * 1.14, cb * 1.08, bRot, tilt * 0.85, tilt * 1.55, decoSway, 0.52, 1.2);
          }
          continue;
        }

        if (block === BlockId.WildFlower) {
          const onInfected = y > 1 && padBlocks[idxHere - PAD_STRIDE_Y] === BlockId.InfectedTurf;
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

        if (
          block === BlockId.InfectedOrchid ||
          block === BlockId.SporeLily ||
          block === BlockId.FrostBell ||
          block === BlockId.ArcticCotton ||
          block === BlockId.TaigaFireweed ||
          block === BlockId.BorealSnowdrop
        ) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const rotYaw = hash2D(x, z, 907) * Math.PI * 2;
          const stems: [number, number, number][] = [
            [-0.15, -0.1, 1.0],
            [0.15, 0.11, 0.82],
          ];
          for (const [sx, sz, sc] of stems) {
            if (block === BlockId.InfectedOrchid) {
              const h = 0.44 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.5, czB + sz, 0.04, h, 0.04, 0.3, 0.11, 0.54, rotYaw, 0, 0, decoSway, 0, 0.4);
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + sx, y + h + 0.04, czB + sz, 0.22 * sc, 0.08 * sc, 0.22 * sc, 0.68, 0.32, 0.96, rotYaw);
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + sx, y + h + 0.07, czB + sz, 0.11 * sc, 0.1 * sc, 0.11 * sc, 0.96, 0.46, 0.72, rotYaw);
            } else if (block === BlockId.SporeLily) {
              const h = 0.34 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.5, czB + sz, 0.045, h, 0.045, 0.22, 0.06, 0.38, rotYaw, 0, 0, decoSway, 0, 0.35);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h, czB + sz, 0.24 * sc, 0.06 * sc, 0.24 * sc, 0.48, 0.14, 0.78, rotYaw, 0, 0, decoSway, 0.35, 0.38);
              appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + sx, y + h + 0.07, czB + sz, 0.1 * sc, 0.14 * sc, 0.1 * sc, 0.94, 0.48, 0.98, rotYaw);
            } else if (block === BlockId.FrostBell) {
              const h = 0.38 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.5, czB + sz, 0.036, h, 0.036, 0.17, 0.43, 0.4, rotYaw, 0, 0, decoSway, 0, 0.42);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx + 0.04, y + h - 0.03, czB + sz, 0.15 * sc, 0.13 * sc, 0.15 * sc, 0.22, 0.74, 0.97, rotYaw, 0, 0, decoSway, 0.42, 0.46);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx + 0.04, y + h - 0.09, czB + sz, 0.18 * sc, 0.04 * sc, 0.18 * sc, 0.88, 0.95, 1.0, rotYaw, 0, 0, decoSway, 0.42, 0.46);
            } else if (block === BlockId.ArcticCotton) {
              const h = 0.32 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.5, czB + sz, 0.034, h, 0.034, 0.32, 0.42, 0.36, rotYaw, 0, 0, decoSway, 0, 0.4);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h + 0.05, czB + sz, 0.17 * sc, 0.14 * sc, 0.17 * sc, 0.97, 0.98, 1.0, rotYaw, 0, 0, decoSway, 0.4, 0.46);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h + 0.01, czB + sz, 0.19 * sc, 0.04 * sc, 0.19 * sc, 0.78, 0.84, 0.9, rotYaw, 0, 0, decoSway, 0.4, 0.44);
            } else if (block === BlockId.TaigaFireweed) {
              const h = 0.52 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.42, czB + sz, 0.04, h * 0.84, 0.04, 0.18, 0.42, 0.2, rotYaw, 0, 0, decoSway, 0, 0.4);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.72, czB + sz, 0.16 * sc, 0.15 * sc, 0.16 * sc, 0.92, 0.28, 0.6, rotYaw, 0, 0, decoSway, 0.38, 0.52);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.95, czB + sz, 0.11 * sc, 0.14 * sc, 0.11 * sc, 0.98, 0.65, 0.84, rotYaw, 0, 0, decoSway, 0.52, 0.64);
            } else {
              const h = 0.3 * sc;
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx, y + h * 0.5, czB + sz, 0.034, h, 0.034, 0.2, 0.48, 0.4, rotYaw, 0, 0, decoSway, 0, 0.38);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx + 0.03, y + h - 0.01, czB + sz, 0.14 * sc, 0.1 * sc, 0.14 * sc, 0.95, 0.97, 1.0, rotYaw, 0, 0, decoSway, 0.38, 0.44);
              appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + sx + 0.03, y + h - 0.06, czB + sz, 0.09 * sc, 0.05 * sc, 0.09 * sc, 0.4, 0.9, 0.97, rotYaw, 0, 0, decoSway, 0.38, 0.44);
            }
          }
          continue;
        }

        if (block === BlockId.Torch) {
          const attachDir = getTorchDir(x, y, z);
          const cxB = x + 0.5;
          const czB = z + 0.5;
          if (attachDir === 0) {
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.29, czB, 0.12, 0.58, 0.12, 0.44, 0.3, 0.18, 0, 0, 0, decoSway, 0, 0);
            appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.67, czB, 0.17, 0.21, 0.17, 1.0, 0.62, 0.12, 0.1, 0.85);
            appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.68, czB, 0.1, 0.18, 0.1, 1.0, 0.96, 0.58, 0.15, 0.9);
            appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, cxB, y + 0.81, czB, 0.08, 0.11, 0.08, 1.0, 0.78, 0.22, 0.55, 1.0);
          } else {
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

        const isWaterloggedOilLamp = block === BlockId.OilLamp && padWater[idxHere] > 0;
        if (block === BlockId.OilLamp) {
          const rawDir = getTorchDir(x, y, z);
          const attachDir = rawDir & 7;
          const isLit = (rawDir & 8) === 0;
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const skyMult = fastSkyLight(x, y, z);
          const shade = isLit ? 0.92 : 0.35 + 0.65 * skyMult;
          const brR = 0.72 * shade;
          const brG = 0.46 * shade;
          const brB = 0.12 * shade;
          const dkR = 0.24 * shade;
          const dkG = 0.15 * shade;
          const dkB = 0.08 * shade;
          const glR = isLit ? 0.92 : 0.42 * shade;
          const glG = isLit ? 0.88 : 0.58 * shade;
          const glB = isLit ? 0.72 : 0.66 * shade;

          let lxPos = cxB;
          let lyPos = y + 0.22;
          let lzPos = czB;

          if (attachDir === 5) {
            // Ceiling-hung oil lamp
            lyPos = y + 0.62;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, y + 0.9, lzPos, 0.055, 0.2, 0.055, dkR, dkG, dkB);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, y + 0.97, lzPos, 0.16, 0.05, 0.16, brR, brG, brB);
          } else if (attachDir === 0) {
            // Floor-standing oil lamp
            lyPos = y + 0.21;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, y + 0.035, lzPos, 0.28, 0.07, 0.28, dkR, dkG, dkB);
          } else {
            // Wall-mounted oil lamp bracket
            let offX = 0;
            let offZ = 0;
            if (attachDir === 1) offX = -0.24;
            else if (attachDir === 2) offX = 0.24;
            else if (attachDir === 3) offZ = -0.24;
            else offZ = 0.24;
            lxPos = cxB + offX;
            lzPos = czB + offZ;
            lyPos = y + 0.42;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + offX * 1.45, y + 0.63, czB + offZ * 1.45, Math.abs(offX) > 0 ? 0.24 : 0.08, 0.06, Math.abs(offZ) > 0 ? 0.24 : 0.08, dkR, dkG, dkB);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, y + 0.58, lzPos, 0.05, 0.1, 0.05, dkR, dkG, dkB);
          }

          // Lantern base, cap, corner struts & glass chamber
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, lyPos - 0.11, lzPos, 0.24, 0.06, 0.24, brR, brG, brB);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, lyPos + 0.13, lzPos, 0.22, 0.05, 0.22, brR, brG, brB);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, lyPos + 0.17, lzPos, 0.12, 0.04, 0.12, dkR, dkG, dkB);
          for (const [sx, sz] of [[-0.095, -0.095], [0.095, -0.095], [-0.095, 0.095], [0.095, 0.095]]) {
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos + sx, lyPos + 0.01, lzPos + sz, 0.032, 0.2, 0.032, dkR, dkG, dkB);
          }
          if (isLit) {
            appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, lxPos, lyPos, lzPos, 0.15, 0.17, 0.15, 1.0, 0.68, 0.18, 0.12, 0.85);
            appendFlameBox(flamePos, flameNorm, flameCol, flameTipArr, flameIdx, lxPos, lyPos + 0.01, lzPos, 0.09, 0.14, 0.09, 1.0, 0.97, 0.66, 0.15, 0.92);
          } else {
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, lyPos + 0.01, lzPos, 0.14, 0.16, 0.14, glR, glG, glB);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, lxPos, lyPos - 0.05, lzPos, 0.04, 0.07, 0.04, 0.1, 0.09, 0.09);
          }
          if (!isWaterloggedOilLamp) continue;
        }

        if (block === BlockId.TigerRug) {
          const cxB = x + 0.5;
          const czB = z + 0.5;
          const rot = Math.floor(hash2D(x, z, 919) * 4) * (Math.PI * 0.5);
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);
          const skyMult = fastSkyLight(x, y, z);
          const shade = 0.32 + 0.68 * skyMult;
          const furR = 0.92 * shade;
          const furG = 0.42 * shade;
          const furB = 0.09 * shade;
          const strR = 0.12 * shade;
          const strG = 0.1 * shade;
          const strB = 0.1 * shade;
          const belR = 0.95 * shade;
          const belG = 0.9 * shade;
          const belB = 0.78 * shade;

          // Main 3x2 block tiger pelt carpet (2 blocks wide, 3 blocks long)
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.025, czB, 1.88, 0.048, 2.86, furR, furG, furB, rot);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.031, czB, 1.2, 0.05, 2.34, belR, belG, belB, rot);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.037, czB, 1.52, 0.052, 2.22, furR, furG, furB, rot);
          // Four splayed tiger paws reaching the corners of the 3x2 rug
          for (const [px, pz] of [[-0.84, -1.16], [0.84, -1.16], [-0.84, 1.16], [0.84, 1.16]]) {
            const wx = cxB + px * cosR + pz * sinR;
            const wz = czB - px * sinR + pz * cosR;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + 0.022, wz, 0.34, 0.044, 0.42, furR * 0.95, furG * 0.95, furB * 0.95, rot);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + 0.025, wz, 0.2, 0.046, 0.24, belR, belG, belB, rot);
          }
          // Black tiger stripes along the 3-block length
          for (const sz of [-0.94, -0.63, -0.32, 0.0, 0.32, 0.63, 0.94]) {
            const wx = cxB + sz * sinR;
            const wz = czB + sz * cosR;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, wx, y + 0.044, wz, 1.56, 0.044, 0.13, strR, strG, strB, rot);
          }
          // Tiger tail at the rear edge
          const tx0 = cxB + 1.32 * sinR;
          const tz0 = czB + 1.32 * cosR;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, tx0, y + 0.034, tz0, 0.18, 0.052, 0.32, furR * 0.96, furG * 0.96, furB * 0.96, rot);
          const tx1 = cxB + 1.46 * sinR;
          const tz1 = czB + 1.46 * cosR;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, tx1, y + 0.036, tz1, 0.15, 0.054, 0.14, strR, strG, strB, rot);
          // Sculpted tiger head cushion on the front end
          const hx = cxB - 1.12 * sinR;
          const hz = czB - 1.12 * cosR;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, hx, y + 0.085, hz, 0.68, 0.14, 0.58, furR, furG, furB, rot);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, hx, y + 0.098, hz, 0.42, 0.142, 0.1, strR, strG, strB, rot);
          const mx = cxB - 1.38 * sinR;
          const mz = czB - 1.38 * cosR;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, mx, y + 0.068, mz, 0.34, 0.1, 0.22, belR, belG, belB, rot);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, mx, y + 0.09, mz, 0.12, 0.06, 0.08, strR, strG, strB, rot);
          for (const ex of [-0.24, 0.24]) {
            const ewx = cxB + ex * cosR - 0.98 * sinR;
            const ewz = czB - ex * sinR - 0.98 * cosR;
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, ewx, y + 0.155, ewz, 0.16, 0.08, 0.12, furR * 0.9, furG * 0.9, furB * 0.9, rot);
          }
          continue;
        }

        if (
          block === BlockId.Water ||
          block === BlockId.FlowingWater ||
          isWaterloggedBoulder ||
          isWaterloggedBedSkull ||
          isWaterloggedCoral ||
          isWaterloggedOctopusEgg ||
          isWaterloggedSeaweed ||
          isWaterloggedOilLamp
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
              shouldEmit =
                !nbSubmerged &&
                (!(BLOCKS[nb]?.solid ?? false) || Boolean(BLOCKS[nb]?.transparent));
            } else {
              if (!nbSubmerged) {
                shouldEmit = !(BLOCKS[nb]?.solid ?? false) || Boolean(BLOCKS[nb]?.transparent);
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
              waPos.push(vx, vy, vz);
              waNorm.push(f.dir[0], f.dir[1], f.dir[2]);
              waCol.push(shade * 0.92, shade * 0.96, shade);
              waBiome.push(vInfLUT[lutIdx], vOceanLUT[lutIdx], baseDepthVal, vWarmOceanLUT[lutIdx]);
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
            waIdx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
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
          appendTexturedBox(opPos, opNorm, opUv, opCol, opIdx, x + 0.5, y + 0.5, z + 0.5, 0.86, 1.0, 0.86, TileId.CactusSide, TileId.CactusTop, lm);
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
            idxArr.push(baseIdx + 1, baseIdx + 2, baseIdx + 3, baseIdx + 1, baseIdx + 3, baseIdx);
          } else {
            idxArr.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
          }
        }

        if (block === BlockId.Altar) {
          const altarSpent = spentAltarSet?.has(`${x},${y},${z}`) ?? false;
          if (altarSpent) {
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, x + 0.5, y + 1.15, z + 0.5, 0.22, 0.22, 0.22, 0.28, 0.16, 0.36, Math.PI / 4, Math.PI / 6, Math.PI / 6);
          } else {
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, x + 0.5, y + 1.18, z + 0.5, 0.24, 0.24, 0.24, 0.85, 0.35, 1.0, Math.PI / 4, Math.PI / 6, Math.PI / 6);
            const beamStartY = y + 1.32;
            const beamHeight = Math.max(40, WORLD_HEIGHT - beamStartY + 130);
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, x + 0.5, beamStartY + beamHeight * 0.5, z + 0.5, 0.2, beamHeight, 0.2, 0.9, 0.42, 1.0, Math.PI / 4, 0, 0);
          }
        }

        if (block === BlockId.CrabAltarClaw) {
          const altarSpent =
            (spentAltarSet?.has(`${x},${y},${z}`) || spentAltarSet?.has(`crab:${x},${y},${z}`)) ?? false;
          const cxB = x + 0.5;
          const czB = z + 0.5;
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.16, czB, 1.18, 0.32, 1.18, 0.58, 0.5, 0.36, 0, 0, 0, decoSway, 0, 0);
          appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.34, czB, 0.88, 0.22, 0.88, 0.42, 0.36, 0.34, 0.35, 0, 0, decoSway, 0, 0);
          if (!altarSpent) {
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB, y + 0.78, czB, 0.52, 0.92, 0.52, 0.725, 0.11, 0.11, 0.12, 0.08, -0.1, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.06, y + 0.96, czB + 0.05, 0.56, 0.32, 0.56, 0.498, 0.114, 0.114, 0.12, 0.06, -0.08, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.04, y + 1.48, czB + 0.04, 0.64, 0.56, 0.58, 0.961, 0.62, 0.043, 0.1, 0.05, -0.1, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB - 0.2, y + 2.02, czB + 0.05, 0.28, 0.64, 0.32, 0.961, 0.62, 0.043, 0.1, 0, 0.18, decoSway, 0, 0);
            appendColoredBox(decoPos, decoNorm, decoCol, decoIdx, cxB + 0.22, y + 1.94, czB - 0.03, 0.24, 0.54, 0.28, 0.92, 0.54, 0.04, -0.05, 0, -0.24, decoSway, 0, 0);
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB + 0.02, y + 1.72, czB, 0.22, 0.22, 0.22, 0.18, 0.92, 0.84, Math.PI / 4, 0.3, 0.2);
          } else {
            appendColoredBox(violetPos, violetNorm, violetCol, violetIdx, cxB, y + 0.48, czB, 0.2, 0.14, 0.2, 0.2, 0.24, 0.28, Math.PI / 4, 0.2, 0.1);
          }
        }
      }
    }
  }

  return {
    cx,
    cz,
    op: packTexturable(opPos, opNorm, opUv, opCol, opIdx),
    lf: packTexturable(lfPos, lfNorm, lfUv, lfCol, lfIdx),
    tr: packTexturable(trPos, trNorm, trUv, trCol, trIdx),
    ice: packTexturable(icePos, iceNorm, iceUv, iceCol, iceIdx),
    deco:
      decoPos.length > 0
        ? {
            pos: new Float32Array(decoPos),
            norm: new Float32Array(decoNorm),
            col: new Float32Array(decoCol),
            sway: new Float32Array(decoSway),
            idx: toIndexArray(decoIdx, decoPos.length / 3),
          }
        : null,
    flame:
      flamePos.length > 0
        ? {
            pos: new Float32Array(flamePos),
            norm: new Float32Array(flameNorm),
            col: new Float32Array(flameCol),
            tip: new Float32Array(flameTipArr),
            idx: toIndexArray(flameIdx, flamePos.length / 3),
          }
        : null,
    violet:
      violetPos.length > 0
        ? {
            pos: new Float32Array(violetPos),
            norm: new Float32Array(violetNorm),
            col: new Float32Array(violetCol),
            idx: toIndexArray(violetIdx, violetPos.length / 3),
          }
        : null,
    wa:
      waPos.length > 0
        ? {
            pos: new Float32Array(waPos),
            norm: new Float32Array(waNorm),
            uv: new Float32Array(waUv),
            col: new Float32Array(waCol),
            biome: new Float32Array(waBiome),
            idx: toIndexArray(waIdx, waPos.length / 3),
          }
        : null,
  };
}
