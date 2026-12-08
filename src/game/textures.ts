import * as THREE from 'three';
import { BlockId } from './types';

// High-detail 32x32 pixel-art tiles in a 16x6 atlas (512x192)
export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 6;
const TILE_PX = 32;

export enum TileId {
  TurfTop = 0,
  TurfSide = 1,
  Dirt = 2,
  Stone = 3,
  Bedrock = 4,
  WoodSide = 5,
  WoodTop = 6,
  Leaves = 7,
  CoalOre = 8,
  IronOre = 9,
  Sand = 10,
  Water = 11,
  Planks = 12,
  Cobblestone = 13,
  WorkbenchTop = 14,
  WorkbenchSide = 15,
  FurnaceFront = 16,
  FurnaceSide = 17,
  ImprovedFurnaceFront = 18,
  Clay = 19,
  RawBrick = 20,
  DriedBrick = 21,
  BrickWall = 22,
  Glass = 23,
  Concrete = 24,
  MetalPlate = 25,
  TintedGlass = 26,
  InfectedTurfTop = 27,
  InfectedTurfSide = 28,
  InfectedWoodSide = 29,
  InfectedWoodTop = 30,
  InfectedLeaves = 31,
  AltarTop = 32,
  AltarSide = 33,
  SmithingTop = 34,
  SmithingSide = 35,
  MossyStone = 36,
  CaveMoss = 37,
  Dripstone = 38,
  Gravel = 39,
  PalmWoodSide = 40,
  PalmWoodTop = 41,
  PalmLeaves = 42,
  Coconut = 43,
  BoulderStone = 44,
  CrabClaw = 45,
  GrinderTop = 46,
  GrinderSide = 47,
  SignWood = 48,
  SulfurOre = 49,
  Mud = 50,
  TilledSoilDry = 51,
  TilledSoilWet = 52,
  WastelandWoodSide = 53,
  WastelandWoodTop = 54,
  TaigaTurfTop = 55,
  TaigaTurfSide = 56,
  TundraTurfTop = 57,
  TundraTurfSide = 58,
  SnowTop = 59,
  SnowSide = 60,
  SpruceWoodSide = 61,
  SpruceWoodTop = 62,
  MossySpruceWoodSide = 63,
  SpruceLeaves = 64,
  CactusSide = 65,
  CactusTop = 66,
  CactusFruitSide = 67,
  CactusFruitTop = 68,
  Ice = 69,
  FragileIce = 70,
  PineWoodSide = 71,
  PineWoodTop = 72,
  PineLeaves = 73,
  CoralPink = 74,
  CoralCyan = 75,
  CoralYellow = 76,
  CoralPurple = 77,
  CoralOrange = 78,
  OctopusAltarPillar = 79,
  OctopusNestTop = 80,
  OctopusNestSide = 81,
  OctopusEggSide = 82,
  OctopusEggTop = 83,
}

export function getBlockTile(
  block: BlockId,
  face: 'top' | 'bottom' | 'side',
  dir?: [number, number, number],
): TileId {
  switch (block) {
    case BlockId.Turf:
      return face === 'top'
        ? TileId.TurfTop
        : face === 'bottom'
        ? TileId.Dirt
        : TileId.TurfSide;
    case BlockId.Dirt:
      return TileId.Dirt;
    case BlockId.Stone:
      return TileId.Stone;
    case BlockId.Bedrock:
      return TileId.Bedrock;
    case BlockId.WoodLog:
      return face === 'top' || face === 'bottom'
        ? TileId.WoodTop
        : TileId.WoodSide;
    case BlockId.WastelandLog:
      return face === 'top' || face === 'bottom'
        ? TileId.WastelandWoodTop
        : TileId.WastelandWoodSide;
    case BlockId.WoodLogX:
      return dir && dir[0] !== 0 ? TileId.WoodTop : TileId.WoodSide;
    case BlockId.WoodLogZ:
      return dir && dir[2] !== 0 ? TileId.WoodTop : TileId.WoodSide;
    case BlockId.Leaves:
      return TileId.Leaves;
    case BlockId.CoalOre:
      return TileId.CoalOre;
    case BlockId.IronOre:
      return TileId.IronOre;
    case BlockId.SulfurOre:
      return TileId.SulfurOre;
    case BlockId.Sand:
      return TileId.Sand;
    case BlockId.Gravel:
      return TileId.Gravel;
    case BlockId.Water:
    case BlockId.FlowingWater:
      return TileId.Water;
    case BlockId.Planks:
      return TileId.Planks;
    case BlockId.Cobblestone:
      return TileId.Cobblestone;
    case BlockId.Workbench:
      return face === 'top' ? TileId.WorkbenchTop : TileId.WorkbenchSide;
    case BlockId.Furnace:
      return face === 'side' ? TileId.FurnaceFront : TileId.FurnaceSide;
    case BlockId.ImprovedFurnace:
      return face === 'side'
        ? TileId.ImprovedFurnaceFront
        : TileId.BrickWall;
    case BlockId.ClayBlock:
      return TileId.Clay;
    case BlockId.RawBrick:
      return TileId.RawBrick;
    case BlockId.DriedBrick:
      return TileId.DriedBrick;
    case BlockId.BrickWall:
      return TileId.BrickWall;
    case BlockId.Glass:
      return TileId.Glass;
    case BlockId.InfectedTurf:
      return face === 'top'
        ? TileId.InfectedTurfTop
        : face === 'bottom'
        ? TileId.Dirt
        : TileId.InfectedTurfSide;
    case BlockId.InfectedWoodLog:
      return face === 'top' || face === 'bottom'
        ? TileId.InfectedWoodTop
        : TileId.InfectedWoodSide;
    case BlockId.InfectedWoodLogX:
      return dir && dir[0] !== 0 ? TileId.InfectedWoodTop : TileId.InfectedWoodSide;
    case BlockId.InfectedWoodLogZ:
      return dir && dir[2] !== 0 ? TileId.InfectedWoodTop : TileId.InfectedWoodSide;
    case BlockId.InfectedLeaves:
      return TileId.InfectedLeaves;
    case BlockId.Altar:
      return face === 'top' ? TileId.AltarTop : TileId.AltarSide;
    case BlockId.SmithingTable:
      return face === 'top' ? TileId.SmithingTop : TileId.SmithingSide;
    case BlockId.MossyStone:
      return TileId.MossyStone;
    case BlockId.CaveMoss:
      return TileId.CaveMoss;
    case BlockId.Dripstone:
      return TileId.Dripstone;
    case BlockId.PalmLog:
      return face === 'top' || face === 'bottom'
        ? TileId.PalmWoodTop
        : TileId.PalmWoodSide;
    case BlockId.PalmLeaves:
      return TileId.PalmLeaves;
    case BlockId.CoconutCluster:
      return TileId.Coconut;
    case BlockId.Boulder:
      return TileId.BoulderStone;
    case BlockId.CrabAltarClaw:
      return TileId.CrabClaw;
    case BlockId.Grinder:
      return face === 'top' ? TileId.GrinderTop : TileId.GrinderSide;
    case BlockId.Sign:
      return TileId.SignWood;
    case BlockId.Mud:
      return TileId.Mud;
    case BlockId.TilledSoilDry:
      return face === 'top' ? TileId.TilledSoilDry : TileId.Dirt;
    case BlockId.TilledSoilWet:
      return face === 'top' ? TileId.TilledSoilWet : TileId.Dirt;
    case BlockId.TaigaTurf:
      return face === 'top'
        ? TileId.TaigaTurfTop
        : face === 'bottom'
        ? TileId.Dirt
        : TileId.TaigaTurfSide;
    case BlockId.TundraTurf:
      return face === 'top'
        ? TileId.TundraTurfTop
        : face === 'bottom'
        ? TileId.Dirt
        : TileId.TundraTurfSide;
    case BlockId.SnowBlock:
    case BlockId.SnowLayer:
      return face === 'top' || face === 'bottom' ? TileId.SnowTop : TileId.SnowSide;
    case BlockId.SpruceLog:
      return face === 'top' || face === 'bottom'
        ? TileId.SpruceWoodTop
        : TileId.SpruceWoodSide;
    case BlockId.MossySpruceLog:
      return face === 'top' || face === 'bottom'
        ? TileId.SpruceWoodTop
        : TileId.MossySpruceWoodSide;
    case BlockId.SpruceLogX:
      return dir && dir[0] !== 0 ? TileId.SpruceWoodTop : TileId.SpruceWoodSide;
    case BlockId.SpruceLogZ:
      return dir && dir[2] !== 0 ? TileId.SpruceWoodTop : TileId.SpruceWoodSide;
    case BlockId.MossySpruceLogX:
      return dir && dir[0] !== 0 ? TileId.SpruceWoodTop : TileId.MossySpruceWoodSide;
    case BlockId.MossySpruceLogZ:
      return dir && dir[2] !== 0 ? TileId.SpruceWoodTop : TileId.MossySpruceWoodSide;
    case BlockId.SpruceLeaves:
      return TileId.SpruceLeaves;
    case BlockId.Cactus:
      return face === 'top' || face === 'bottom' ? TileId.CactusTop : TileId.CactusSide;
    case BlockId.CactusFruit:
      return face === 'top' || face === 'bottom' ? TileId.CactusFruitTop : TileId.CactusFruitSide;
    case BlockId.Ice:
      return TileId.Ice;
    case BlockId.FragileIce:
      return TileId.FragileIce;
    case BlockId.PineLog:
      return face === 'top' || face === 'bottom' ? TileId.PineWoodTop : TileId.PineWoodSide;
    case BlockId.PineLogX:
      return dir && dir[0] !== 0 ? TileId.PineWoodTop : TileId.PineWoodSide;
    case BlockId.PineLogZ:
      return dir && dir[2] !== 0 ? TileId.PineWoodTop : TileId.PineWoodSide;
    case BlockId.PineLeaves:
      return TileId.PineLeaves;
    case BlockId.CoralPink:
      return TileId.CoralPink;
    case BlockId.CoralCyan:
      return TileId.CoralCyan;
    case BlockId.CoralYellow:
      return TileId.CoralYellow;
    case BlockId.CoralPurple:
      return TileId.CoralPurple;
    case BlockId.CoralOrange:
      return TileId.CoralOrange;
    case BlockId.OctopusAltarPillar:
      return TileId.OctopusAltarPillar;
    case BlockId.OctopusNest:
      return face === 'top' ? TileId.OctopusNestTop : TileId.OctopusNestSide;
    case BlockId.OctopusEgg:
      return face === 'top' || face === 'bottom' ? TileId.OctopusEggTop : TileId.OctopusEggSide;
    default:
      return TileId.Stone;
  }
}

export function getTileUV(tile: TileId): {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
} {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const pad = 0.0008;
  const u0 = col / ATLAS_COLS + pad;
  const u1 = (col + 1) / ATLAS_COLS - pad;
  const v1 = 1 - row / ATLAS_ROWS - pad;
  const v0 = 1 - (row + 1) / ATLAS_ROWS + pad;
  return { u0, v0, u1, v1 };
}

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function tileOrigin(tile: TileId): [number, number] {
  return [(tile % ATLAS_COLS) * TILE_PX, Math.floor(tile / ATLAS_COLS) * TILE_PX];
}

const _hexRgbCache = new Map<string, [number, number, number]>();
function hexToRgbBytes(hex: string): [number, number, number] {
  let cached = _hexRgbCache.get(hex);
  if (cached) return cached;
  const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  cached = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  _hexRgbCache.set(hex, cached);
  return cached;
}

let _tileImg: ImageData | null = null;
function getTileBuffer(ctx: CanvasRenderingContext2D): ImageData {
  if (!_tileImg) {
    _tileImg = ctx.createImageData(TILE_PX, TILE_PX);
  }
  return _tileImg;
}

function drawSpeckled(
  ctx: CanvasRenderingContext2D,
  tile: TileId,
  palette: string[],
  seed: number,
) {
  const [ox, oy] = tileOrigin(tile);
  const img = getTileBuffer(ctx);
  const data = img.data;
  const palRgb = palette.map(hexToRgbBytes);
  const palLen = palRgb.length;
  for (let y = 0; y < TILE_PX; y++) {
    const y2 = y >> 1;
    const rowBase = y * TILE_PX;
    for (let x = 0; x < TILE_PX; x++) {
      const c =
        hash2(x >> 1, y2, seed) * 0.55 +
        hash2(x, y, seed + 13) * 0.45;
      const idx = Math.min(palLen - 1, Math.floor(c * palLen));
      const rgb = palRgb[idx];
      const p = (rowBase + x) * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, ox, oy);
}

function drawLeafClusterTile(
  ctx: CanvasRenderingContext2D,
  tile: TileId,
  palette: string[],
  highlightColor: string,
  twigColor: string,
  seed: number,
) {
  const [ox, oy] = tileOrigin(tile);
  const img = getTileBuffer(ctx);
  const data = img.data;
  data.fill(0);

  // Subtle crossed branch twigs behind foliage gaps
  const twigRgb = hexToRgbBytes(twigColor);
  for (let i = 0; i < 6; i++) {
    const tx = 4 + Math.floor(hash2(i, 9, seed) * 24);
    const ty = 4 + Math.floor(hash2(i, 12, seed) * 24);
    for (let dy = 0; dy < 3; dy++) {
      const py = ty + dy;
      if (py >= TILE_PX) continue;
      for (let dx = 0; dx < 2; dx++) {
        const px = tx + dx;
        if (px >= TILE_PX) continue;
        const p = (py * TILE_PX + px) * 4;
        data[p] = twigRgb[0];
        data[p + 1] = twigRgb[1];
        data[p + 2] = twigRgb[2];
        data[p + 3] = 255;
      }
    }
  }

  const palRgb = palette.map(hexToRgbBytes);
  const palLen = palRgb.length;
  const hiRgb = hexToRgbBytes(highlightColor);

  // Paint crisp overlapping leaf clusters with ~26% alpha=0 gaps for airy voxel canopies
  for (let y = 0; y < TILE_PX; y++) {
    const y3 = Math.floor(y / 3);
    const rowBase = y * TILE_PX;
    for (let x = 0; x < TILE_PX; x++) {
      const cluster = hash2(Math.floor(x / 3), y3, seed + 3);
      const micro = hash2(x, y, seed + 19);
      const borderEdge =
        x === 0 || x === TILE_PX - 1 || y === 0 || y === TILE_PX - 1
          ? hash2(x + 7, y + 11, seed + 29)
          : 1;
      const density = cluster * 0.62 + micro * 0.38;

      if (density < 0.28 || (borderEdge < 0.36 && density < 0.58)) {
        continue; // Transparent cutout gap
      }

      const rgb =
        micro > 0.89 && cluster > 0.45
          ? hiRgb
          : palRgb[Math.min(palLen - 1, Math.floor(((density - 0.28) / 0.72) * palLen))];
      const p = (rowBase + x) * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, ox, oy);
}

export function createVoxelAtlasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = ATLAS_ROWS * TILE_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 0: Turf Top (soft, pleasant warm meadow greens & gentle clover highlights)
  drawSpeckled(
    ctx,
    TileId.TurfTop,
    ['#54963c', '#5fa445', '#6ab04e', '#76bc58', '#4b8a35'],
    1,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TurfTop);
    for (let i = 0; i < 64; i++) {
      const gx = Math.floor(hash2(i, 1, 88) * 31);
      const gy = Math.floor(hash2(i, 2, 88) * 29);
      ctx.fillStyle = i % 4 === 0 ? '#89cd69' : i % 3 === 0 ? '#74ba56' : '#437c2f';
      ctx.fillRect(ox + gx, oy + gy, 1, i % 5 === 0 ? 3 : 2);
    }
  }

  // 1: Turf Side (rich soil pebbles + pleasant soft overhanging grass edge)
  drawSpeckled(
    ctx,
    TileId.TurfSide,
    ['#6b492f', '#5a3d27', '#7b5538', '#4d331f', '#875f40'],
    2,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TurfSide);
    for (let i = 0; i < 18; i++) {
      const px = Math.floor(hash2(i, 5, 19) * 30);
      const py = 11 + Math.floor(hash2(i, 6, 19) * 19);
      ctx.fillStyle = i % 2 === 0 ? '#412b1a' : '#8f6747';
      ctx.fillRect(ox + px, oy + py, 2, 1);
    }
    for (let x = 0; x < TILE_PX; x++) {
      const drop = 5 + Math.floor(hash2(x, 0, 99) * 6);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle =
          y < 2
            ? hash2(x, y, 31) > 0.5
              ? '#74bc56'
              : '#65ad49'
            : y < drop - 1
            ? '#52933a'
            : '#3f762b';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // 2: Dirt (textured loam with tiny roots & pebbles)
  drawSpeckled(
    ctx,
    TileId.Dirt,
    ['#6a482e', '#593c26', '#795437', '#4c321e', '#865f42'],
    3,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Dirt);
    for (let i = 0; i < 24; i++) {
      const px = Math.floor(hash2(i, 7, 37) * 30);
      const py = Math.floor(hash2(i, 8, 37) * 30);
      ctx.fillStyle = i % 3 === 0 ? '#916a4b' : '#3d2716';
      ctx.fillRect(ox + px, oy + py, 2, 1);
    }
  }

  // 3: Stone (chiseled rock strata, fractures & mineral highlights)
  drawSpeckled(
    ctx,
    TileId.Stone,
    ['#72777f', '#666b73', '#80858e', '#5b6068', '#8c929b'],
    4,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Stone);
    ctx.fillStyle = '#484c54';
    ctx.fillRect(ox + 2, oy + 7, 11, 1);
    ctx.fillRect(ox + 16, oy + 17, 13, 1);
    ctx.fillRect(ox + 6, oy + 25, 10, 1);
    ctx.fillRect(ox + 22, oy + 4, 6, 1);
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(ox + 3, oy + 6, 8, 1);
    ctx.fillRect(ox + 17, oy + 16, 10, 1);
    ctx.fillRect(ox + 7, oy + 24, 7, 1);
  }

  // 4: Bedrock
  drawSpeckled(ctx, TileId.Bedrock, ['#18181f', '#272731', '#111116', '#333340'], 5);

  // 5: Wood Side (deep vertical bark ridges + knots)
  drawSpeckled(
    ctx,
    TileId.WoodSide,
    ['#5c3e24', '#4a301b', '#6d4c2f', '#3b2413'],
    6,
  );
  {
    const [ox, oy] = tileOrigin(TileId.WoodSide);
    for (let x = 2; x < TILE_PX; x += 5) {
      ctx.fillStyle = '#2c1b0e';
      ctx.fillRect(ox + x, oy, 2, TILE_PX);
      ctx.fillStyle = '#7e5939';
      ctx.fillRect(ox + x + 2, oy, 1, TILE_PX);
    }
    ctx.fillStyle = '#241509';
    ctx.fillRect(ox + 13, oy + 11, 4, 5);
    ctx.fillStyle = '#8b6543';
    ctx.fillRect(ox + 14, oy + 12, 2, 3);
  }

  // 6: Wood Top (concentric growth rings)
  {
    const [ox, oy] = tileOrigin(TileId.WoodTop);
    ctx.fillStyle = '#4b311b';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#c89e68';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#9b703f';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 6, oy + 6, 20, 20);
    ctx.strokeStyle = '#7c552b';
    ctx.strokeRect(ox + 11, oy + 11, 10, 10);
    ctx.fillStyle = '#57391e';
    ctx.fillRect(ox + 14, oy + 14, 4, 4);
  }

  // 7: Leaves (alpha-cutout leafy clusters with sunlit emerald highlights)
  drawLeafClusterTile(
    ctx,
    TileId.Leaves,
    ['#1b4616', '#245b1e', '#2e7027', '#3a8731', '#489d3d'],
    '#66ba54',
    '#3d2917',
    7,
  );

  // 8: Coal Ore (rock + faceted black anthracite seams)
  drawSpeckled(ctx, TileId.CoalOre, ['#72777f', '#666b73', '#80858e', '#5b6068'], 8);
  {
    const [ox, oy] = tileOrigin(TileId.CoalOre);
    const crystals = [
      [4, 5, 7, 5],
      [18, 5, 8, 6],
      [7, 17, 7, 6],
      [19, 20, 7, 6],
      [13, 11, 5, 5],
    ];
    for (const [cx, cy, w, h] of crystals) {
      ctx.fillStyle = '#111115';
      ctx.fillRect(ox + cx, oy + cy, w, h);
      ctx.fillStyle = '#27272e';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, w - 2, h - 2);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, 2, 2);
    }
  }

  // 9: Iron Ore (rock + metallic raw iron nodules with specular sheen)
  drawSpeckled(ctx, TileId.IronOre, ['#72777f', '#666b73', '#80858e', '#5b6068'], 9);
  {
    const [ox, oy] = tileOrigin(TileId.IronOre);
    const nuggets = [
      [4, 6, 7, 5],
      [18, 4, 8, 6],
      [6, 19, 7, 6],
      [20, 18, 7, 7],
      [13, 12, 6, 5],
    ];
    for (const [cx, cy, w, h] of nuggets) {
      ctx.fillStyle = '#9b552f';
      ctx.fillRect(ox + cx, oy + cy, w, h);
      ctx.fillStyle = '#cb7e50';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, w - 2, h - 2);
      ctx.fillStyle = '#f5cb9f';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, w - 3, 2);
    }
  }

  // 10: Sand (rippled warm pond sand)
  drawSpeckled(ctx, TileId.Sand, ['#e6d196', '#d9bf7d', '#eedba9', '#ceb169'], 10);
  {
    const [ox, oy] = tileOrigin(TileId.Sand);
    ctx.fillStyle = '#c4a65e';
    for (let y = 5; y < TILE_PX; y += 8) {
      ctx.fillRect(ox + 2, oy + y, 12, 1);
      ctx.fillRect(ox + 16, oy + y + 2, 13, 1);
    }
  }

  // 11: Water (silky translucent azure surface blended with shader ripples)
  {
    const [ox, oy] = tileOrigin(TileId.Water);
    const waterRgb = ['#317bc9', '#3885d4', '#4090de', '#499be7'].map(hexToRgbBytes);
    const img = getTileBuffer(ctx);
    const data = img.data;
    for (let y = 0; y < TILE_PX; y++) {
      const y2 = y >> 1;
      const rowBase = y * TILE_PX;
      for (let x = 0; x < TILE_PX; x++) {
        const wave =
          Math.sin(x * 0.35 + y * 0.45) * 0.25 +
          0.35 +
          hash2(Math.floor(x / 3), y2, 11) * 0.4;
        const idx = Math.max(0, Math.min(3, Math.floor(wave * 4)));
        const rgb = waterRgb[idx];
        const p = (rowBase + x) * 4;
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, ox, oy);
    ctx.fillStyle = 'rgba(191, 227, 255, 0.36)';
    for (let i = 0; i < 10; i++) {
      const wx = Math.floor(hash2(i, 3, 112) * 25);
      const wy = Math.floor(hash2(i, 4, 112) * 30);
      ctx.fillRect(ox + wx, oy + wy, 5 + (i % 3), 1);
    }
  }

  // 12: Planks (detailed tongue-and-groove boards + wood grain + nails)
  {
    const [ox, oy] = tileOrigin(TileId.Planks);
    drawSpeckled(ctx, TileId.Planks, ['#c4945a', '#b6854c', '#ce9e65', '#a97942'], 12);
    for (let y = 0; y < TILE_PX; y += 8) {
      ctx.fillStyle = '#785026';
      ctx.fillRect(ox, oy + y, TILE_PX, 1);
      ctx.fillStyle = '#ddb47d';
      ctx.fillRect(ox, oy + y + 1, TILE_PX, 1);
    }
    ctx.fillStyle = '#65421f';
    ctx.fillRect(ox + 15, oy, 1, 8);
    ctx.fillRect(ox + 7, oy + 8, 1, 8);
    ctx.fillRect(ox + 23, oy + 16, 1, 8);
    ctx.fillRect(ox + 11, oy + 24, 1, 8);
    // Nail heads
    ctx.fillStyle = '#473018';
    ctx.fillRect(ox + 2, oy + 3, 1, 1);
    ctx.fillRect(ox + 17, oy + 3, 1, 1);
    ctx.fillRect(ox + 9, oy + 11, 1, 1);
    ctx.fillRect(ox + 25, oy + 19, 1, 1);
  }

  // 13: Cobblestone (rounded stone blocks with dark mortar + bevel highlights)
  drawSpeckled(
    ctx,
    TileId.Cobblestone,
    ['#787d86', '#646870', '#8d929b', '#6d727a'],
    13,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Cobblestone);
    ctx.fillStyle = '#3d4047';
    ctx.fillRect(ox, oy + 10, TILE_PX, 2);
    ctx.fillRect(ox, oy + 21, TILE_PX, 2);
    ctx.fillRect(ox + 14, oy, 2, 10);
    ctx.fillRect(ox + 24, oy + 12, 2, 9);
    ctx.fillRect(ox + 9, oy + 23, 2, 9);
    ctx.fillStyle = '#9ca1aa';
    ctx.fillRect(ox + 1, oy + 1, 12, 1);
    ctx.fillRect(ox + 17, oy + 1, 14, 1);
    ctx.fillRect(ox + 1, oy + 12, 22, 1);
    ctx.fillRect(ox + 12, oy + 23, 19, 1);
  }

  // 14: Workbench Top
  {
    const [ox, oy] = tileOrigin(TileId.WorkbenchTop);
    ctx.fillStyle = '#b9874f';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#5e3c1e';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.fillStyle = '#d4a66a';
    for (let gx = 0; gx < 3; gx++) {
      for (let gy = 0; gy < 3; gy++) {
        ctx.fillRect(ox + 5 + gx * 8, oy + 5 + gy * 8, 6, 6);
      }
    }
  }

  // 15: Workbench Side
  {
    const [ox, oy] = tileOrigin(TileId.WorkbenchSide);
    ctx.fillStyle = '#9c6c3c';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#523418';
    ctx.fillRect(ox, oy, TILE_PX, 5);
    ctx.fillStyle = '#6f4824';
    ctx.fillRect(ox + 4, oy + 8, 5, 18);
    ctx.fillRect(ox + 18, oy + 9, 8, 14);
  }

  // 16: Furnace Front
  {
    const [ox, oy] = tileOrigin(TileId.FurnaceFront);
    drawSpeckled(ctx, TileId.FurnaceFront, ['#686c73', '#5a5e65', '#767a82'], 16);
    ctx.fillStyle = '#383b40';
    ctx.fillRect(ox + 4, oy + 4, 24, 7);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ox + 6, oy + 15, 20, 14);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(ox + 9, oy + 21, 14, 6);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 12, oy + 23, 8, 3);
  }

  // 17: Furnace Side
  drawSpeckled(ctx, TileId.FurnaceSide, ['#686c73', '#5a5e65', '#787c84'], 17);

  // 18: Improved Furnace Front
  {
    const [ox, oy] = tileOrigin(TileId.ImprovedFurnaceFront);
    ctx.fillStyle = '#9f3d2f';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(ox, oy, TILE_PX, 5);
    ctx.fillRect(ox, oy + 28, TILE_PX, 4);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ox + 5, oy + 12, 22, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 8, oy + 18, 16, 8);
  }

  // 19: Clay
  drawSpeckled(ctx, TileId.Clay, ['#8c97a4', '#7e8996', '#9aa5b2'], 19);

  // 20: Raw Brick
  {
    const [ox, oy] = tileOrigin(TileId.RawBrick);
    ctx.fillStyle = '#6f5140';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#94715d';
    ctx.fillRect(ox + 2, oy + 2, 12, 12);
    ctx.fillRect(ox + 18, oy + 2, 12, 12);
    ctx.fillRect(ox + 2, oy + 18, 12, 12);
    ctx.fillRect(ox + 18, oy + 18, 12, 12);
  }

  // 21: Dried Brick
  {
    const [ox, oy] = tileOrigin(TileId.DriedBrick);
    ctx.fillStyle = '#923527';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#c4513f';
    ctx.fillRect(ox + 2, oy + 2, 12, 12);
    ctx.fillRect(ox + 18, oy + 2, 12, 12);
    ctx.fillRect(ox + 2, oy + 18, 12, 12);
    ctx.fillRect(ox + 18, oy + 18, 12, 12);
  }

  // 22: Brick Wall
  {
    const [ox, oy] = tileOrigin(TileId.BrickWall);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#a63e2e';
    for (let row = 0; row < 4; row++) {
      const y = oy + row * 8;
      const offset = row % 2 === 0 ? 0 : 8;
      ctx.fillRect(ox + ((0 + offset) % 32), y, 14, 6);
      ctx.fillRect(ox + ((16 + offset) % 32), y, 14, 6);
    }
  }

  // 23: Glass
  {
    const [ox, oy] = tileOrigin(TileId.Glass);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.fillRect(ox, oy, TILE_PX, 2);
    ctx.fillRect(ox, oy + TILE_PX - 2, TILE_PX, 2);
    ctx.fillRect(ox, oy, 2, TILE_PX);
    ctx.fillRect(ox + TILE_PX - 2, oy, 2, TILE_PX);
    ctx.fillRect(ox + 6, oy + 6, 6, 2);
    ctx.fillRect(ox + 8, oy + 8, 4, 2);
  }

  // 24: Concrete (Бетон для 2x2 фундамента)
  drawSpeckled(ctx, TileId.Concrete, ['#9ca3af', '#8f96a3', '#a8aeb9', '#838995'], 24);

  // 25: Metal Plate (Металл для 2x2 построек с заклёпками)
  {
    const [ox, oy] = tileOrigin(TileId.MetalPlate);
    drawSpeckled(ctx, TileId.MetalPlate, ['#64748b', '#526073', '#75859c'], 25);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 1, oy + 1, TILE_PX - 2, TILE_PX - 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 4, oy + 4, 2, 2);
    ctx.fillRect(ox + 26, oy + 4, 2, 2);
    ctx.fillRect(ox + 4, oy + 26, 2, 2);
    ctx.fillRect(ox + 26, oy + 26, 2, 2);
  }

  // 26: Tinted Glass (Тонированное стекло для металлического окна)
  {
    const [ox, oy] = tileOrigin(TileId.TintedGlass);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(71, 85, 105, 0.9)';
    ctx.fillRect(ox, oy, TILE_PX, 2);
    ctx.fillRect(ox, oy + TILE_PX - 2, TILE_PX, 2);
    ctx.fillRect(ox, oy, 2, TILE_PX);
    ctx.fillRect(ox + TILE_PX - 2, oy, 2, TILE_PX);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(ox + 5, oy + 5, 8, 2);
    ctx.fillRect(ox + 7, oy + 7, 5, 2);
  }

  // 27: Infected Turf Top (dark obsidian-blackish turf with violet spore flecks)
  drawSpeckled(ctx, TileId.InfectedTurfTop, ['#14101b', '#1b1526', '#241b35', '#0e0b13'], 27);
  {
    const [ox, oy] = tileOrigin(TileId.InfectedTurfTop);
    for (let i = 0; i < 42; i++) {
      const gx = Math.floor(hash2(i, 3, 271) * 30);
      const gy = Math.floor(hash2(i, 4, 271) * 29);
      ctx.fillStyle = i % 4 === 0 ? '#9333ea' : i % 2 === 0 ? '#6b21a8' : '#2e1065';
      ctx.fillRect(ox + gx, oy + gy, 1, 2);
    }
  }

  // 28: Infected Turf Side
  drawSpeckled(ctx, TileId.InfectedTurfSide, ['#2f242c', '#241b22', '#3a2c36', '#1c151a'], 28);
  {
    const [ox, oy] = tileOrigin(TileId.InfectedTurfSide);
    for (let x = 0; x < TILE_PX; x++) {
      const drop = 5 + Math.floor(hash2(x, 0, 281) * 5);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y < 2 ? '#241b35' : y < drop - 1 ? '#171122' : '#4c1d95';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // 29: Infected Wood Side
  drawSpeckled(ctx, TileId.InfectedWoodSide, ['#3b1d52', '#2b133d', '#4c2669', '#1e0c2b'], 29);
  {
    const [ox, oy] = tileOrigin(TileId.InfectedWoodSide);
    for (let x = 2; x < TILE_PX; x += 5) {
      ctx.fillStyle = '#150721';
      ctx.fillRect(ox + x, oy, 2, TILE_PX);
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(ox + x + 2, oy, 1, TILE_PX);
    }
  }

  // 30: Infected Wood Top
  {
    const [ox, oy] = tileOrigin(TileId.InfectedWoodTop);
    ctx.fillStyle = '#2b133d';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#6d448f';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 6, oy + 6, 20, 20);
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(ox + 13, oy + 13, 6, 6);
  }

  // 31: Infected Leaves (alpha-cutout dark twilight canopy with violet-magenta tips)
  drawLeafClusterTile(
    ctx,
    TileId.InfectedLeaves,
    ['#0b0711', '#150e20', '#1f1433', '#2e1b4b', '#3b2161'],
    '#7e22ce',
    '#241136',
    31,
  );

  // 32: Altar Top (ritual obsidian + glowing purple runes)
  {
    const [ox, oy] = tileOrigin(TileId.AltarTop);
    ctx.fillStyle = '#1e1b29';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 2, oy + 2, 28, 28);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(ox + 12, oy + 12, 8, 8);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillRect(ox + 15, oy + 6, 2, 20);
    ctx.fillRect(ox + 6, oy + 15, 20, 2);
  }

  // 33: Altar Side
  {
    const [ox, oy] = tileOrigin(TileId.AltarSide);
    drawSpeckled(ctx, TileId.AltarSide, ['#262133', '#1c1826', '#322b42'], 33);
    ctx.fillStyle = '#9333ea';
    ctx.fillRect(ox, oy + 4, TILE_PX, 3);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(ox + 13, oy + 11, 6, 14);
  }

  // 34: Smithing Top
  {
    const [ox, oy] = tileOrigin(TileId.SmithingTop);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 8, oy + 9, 16, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 5, oy + 22, 6, 5);
  }

  // 35: Smithing Side
  {
    const [ox, oy] = tileOrigin(TileId.SmithingSide);
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox, oy, TILE_PX, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 5, oy + 12, 8, 12);
    ctx.fillRect(ox + 18, oy + 12, 8, 12);
  }

  // 36: Mossy Stone (cavern stone overgrown with creeping green moss)
  drawSpeckled(ctx, TileId.MossyStone, ['#6c7179', '#61666e', '#7b8088', '#565b62'], 36);
  {
    const [ox, oy] = tileOrigin(TileId.MossyStone);
    const mossRgb = ['#2d6a2e', '#3b8238', '#4c9e44', '#235224'].map(hexToRgbBytes);
    const img = ctx.getImageData(ox, oy, TILE_PX, TILE_PX);
    const data = img.data;
    for (let y = 0; y < TILE_PX; y++) {
      const y3 = Math.floor(y / 3);
      const rowBase = y * TILE_PX;
      for (let x = 0; x < TILE_PX; x++) {
        const patch =
          hash2(Math.floor(x / 3), y3, 361) * 0.7 +
          hash2(x, y, 362) * 0.3;
        if (patch > 0.54) {
          const idx = Math.min(3, Math.floor(((patch - 0.54) / 0.46) * 4));
          const rgb = mossRgb[idx];
          const p = (rowBase + x) * 4;
          data[p] = rgb[0];
          data[p + 1] = rgb[1];
          data[p + 2] = rgb[2];
          data[p + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, ox, oy);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(ox + 6, oy + 9, 1, 1);
    ctx.fillRect(ox + 21, oy + 22, 1, 1);
  }

  // 37: Cave Moss (lush bioluminescent cavern moss pad)
  drawSpeckled(
    ctx,
    TileId.CaveMoss,
    ['#265c29', '#347835', '#42943f', '#1d4720'],
    37,
  );
  {
    const [ox, oy] = tileOrigin(TileId.CaveMoss);
    for (let i = 0; i < 16; i++) {
      const sx = Math.floor(hash2(i, 2, 375) * 30);
      const sy = Math.floor(hash2(i, 3, 375) * 30);
      ctx.fillStyle = i % 3 === 0 ? '#5eead4' : '#86efac';
      ctx.fillRect(ox + sx, oy + sy, 2, 1);
    }
  }

  // 38: Dripstone (limestone/travertine striated stalactite rock)
  drawSpeckled(
    ctx,
    TileId.Dripstone,
    ['#877562', '#756452', '#998672', '#645444'],
    38,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Dripstone);
    for (let x = 3; x < TILE_PX; x += 6) {
      ctx.fillStyle = '#534538';
      ctx.fillRect(ox + x, oy, 1, TILE_PX);
      ctx.fillStyle = '#ab9884';
      ctx.fillRect(ox + x + 1, oy, 1, TILE_PX);
    }
  }

  // 39: Gravel (rounded river & seabed pebbles)
  drawSpeckled(
    ctx,
    TileId.Gravel,
    ['#74767a', '#87888c', '#636569', '#949396', '#6b6764'],
    39,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Gravel);
    const pebbles = ['#525458', '#9c9ea3', '#7e7975', '#a8a9ad', '#5e5b58'];
    for (let i = 0; i < 26; i++) {
      const px = 1 + Math.floor(hash2(i, 1, 391) * 27);
      const py = 1 + Math.floor(hash2(i, 2, 391) * 27);
      const pw = 2 + Math.floor(hash2(i, 3, 391) * 3);
      const ph = 2 + Math.floor(hash2(i, 4, 391) * 2);
      ctx.fillStyle = pebbles[i % pebbles.length];
      ctx.fillRect(ox + px, oy + py, pw, ph);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(ox + px, oy + py, pw - 1, 1);
    }
  }

  // 40: Palm Wood Side (ringed tropical bark)
  drawSpeckled(ctx, TileId.PalmWoodSide, ['#8f6a47', '#7b593a', '#a17a53', '#6b4b2f'], 40);
  {
    const [ox, oy] = tileOrigin(TileId.PalmWoodSide);
    for (let y = 2; y < TILE_PX; y += 5) {
      ctx.fillStyle = '#573a22';
      ctx.fillRect(ox, oy + y, TILE_PX, 2);
      ctx.fillStyle = '#b48d65';
      ctx.fillRect(ox, oy + y + 2, TILE_PX, 1);
    }
  }

  // 41: Palm Wood Top
  {
    const [ox, oy] = tileOrigin(TileId.PalmWoodTop);
    ctx.fillStyle = '#7b593a';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#d4b28a';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#9c7349';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 7, oy + 7, 18, 18);
    ctx.fillStyle = '#6b4b2f';
    ctx.fillRect(ox + 13, oy + 13, 6, 6);
  }

  // 42: Palm Leaves (vibrant sunny tropical green fronds)
  drawLeafClusterTile(
    ctx,
    TileId.PalmLeaves,
    ['#2a6f2e', '#388e3c', '#4caf50', '#66bb6a', '#235e26'],
    '#a5d6a7',
    '#4e6b2a',
    42,
  );

  // 43: Coconut Shell (fibrous dark brown tropical nut)
  drawSpeckled(ctx, TileId.Coconut, ['#5a371e', '#492a15', '#6c4427', '#3d210f'], 43);
  {
    const [ox, oy] = tileOrigin(TileId.Coconut);
    ctx.fillStyle = '#2d180a';
    ctx.fillRect(ox + 10, oy + 8, 3, 3);
    ctx.fillRect(ox + 18, oy + 8, 3, 3);
    ctx.fillRect(ox + 14, oy + 13, 3, 3);
  }

  // 44: Coastal Boulder Stone (weathered coastal granite with subtle sea-salt highlights)
  drawSpeckled(ctx, TileId.BoulderStone, ['#72767d', '#62666d', '#84888f', '#555960'], 44);
  {
    const [ox, oy] = tileOrigin(TileId.BoulderStone);
    ctx.fillStyle = '#9ea3ab';
    for (let i = 0; i < 14; i++) {
      const bx = 2 + Math.floor(hash2(i, 1, 441) * 24);
      const by = 2 + Math.floor(hash2(i, 2, 441) * 24);
      ctx.fillRect(ox + bx, oy + by, 4, 2);
    }
    ctx.fillStyle = '#474a50';
    for (let i = 0; i < 10; i++) {
      const bx = 2 + Math.floor(hash2(i, 3, 442) * 24);
      const by = 2 + Math.floor(hash2(i, 4, 442) * 24);
      ctx.fillRect(ox + bx, oy + by, 3, 2);
    }
  }

  // 45: King Crab Claw Shell (coralline crimson-orange carapace with amber ridges)
  drawSpeckled(ctx, TileId.CrabClaw, ['#b91c1c', '#dc2626', '#991b1b', '#ea580c'], 45);
  {
    const [ox, oy] = tileOrigin(TileId.CrabClaw);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ox + 3, oy + 6, 26, 2);
    ctx.fillRect(ox + 3, oy + 18, 26, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(ox + 8, oy + 11, 3, 3);
    ctx.fillRect(ox + 21, oy + 23, 3, 3);
  }

  // 46: Grinder Top (steel shredder hopper & spinning teeth)
  {
    const [ox, oy] = tileOrigin(TileId.GrinderTop);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ox + 4, oy + 4, 24, 24);
    ctx.fillStyle = '#a1a1aa';
    for (let i = 6; i < 26; i += 5) {
      ctx.fillRect(ox + i, oy + 6, 3, 20);
    }
    ctx.fillStyle = '#e4e4e7';
    for (let i = 6; i < 26; i += 5) {
      ctx.fillRect(ox + i, oy + 10, 3, 2);
      ctx.fillRect(ox + i, oy + 19, 3, 2);
    }
  }

  // 47: Grinder Side (reinforced wood + iron gears)
  {
    const [ox, oy] = tileOrigin(TileId.GrinderSide);
    drawSpeckled(ctx, TileId.GrinderSide, ['#855e3c', '#714e30', '#966b45'], 47);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(ox, oy, TILE_PX, 5);
    ctx.fillRect(ox, oy + 27, TILE_PX, 5);
    ctx.fillStyle = '#a1a1aa';
    ctx.fillRect(ox + 10, oy + 11, 12, 10);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(ox + 13, oy + 14, 6, 4);
  }

  // 48: Sign Wood (smooth light oak grain)
  drawSpeckled(ctx, TileId.SignWood, ['#cfa064', '#be8f53', '#dcb077', '#aa7c44'], 48);

  // 49: Sulfur Ore (deep rock with vibrant yellow sulfur crystals)
  drawSpeckled(ctx, TileId.SulfurOre, ['#5a5e66', '#50545c', '#686d76', '#464a52'], 49);
  {
    const [ox, oy] = tileOrigin(TileId.SulfurOre);
    const crystals = [
      [4, 5, 7, 5],
      [18, 4, 8, 6],
      [6, 18, 7, 6],
      [19, 19, 8, 7],
      [12, 11, 6, 6],
    ];
    for (const [cx, cy, w, h] of crystals) {
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + cx, oy + cy, w, h);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, w - 2, h - 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + cx + 1, oy + cy + 1, Math.max(2, w - 3), 2);
    }
  }

  // 50: Mud (rich dark wet boggy wasteland mud with subtle puddles/clods)
  drawSpeckled(ctx, TileId.Mud, ['#3b2a1e', '#473325', '#302218', '#523b2a'], 50);
  {
    const [ox, oy] = tileOrigin(TileId.Mud);
    ctx.fillStyle = '#291d14';
    for (let i = 0; i < 12; i++) {
      const mx = 2 + Math.floor(hash2(i, 1, 501) * 24);
      const my = 2 + Math.floor(hash2(i, 2, 501) * 24);
      ctx.fillRect(ox + mx, oy + my, 4, 3);
    }
    ctx.fillStyle = 'rgba(130, 155, 165, 0.18)';
    ctx.fillRect(ox + 5, oy + 7, 9, 4);
    ctx.fillRect(ox + 17, oy + 19, 8, 5);
  }

  // 51: Tilled Soil Dry (furrowed dry farmland ridges)
  drawSpeckled(ctx, TileId.TilledSoilDry, ['#6e4d30', '#7c5838', '#5e4026'], 51);
  {
    const [ox, oy] = tileOrigin(TileId.TilledSoilDry);
    for (let y = 2; y < TILE_PX; y += 6) {
      ctx.fillStyle = '#4a311c';
      ctx.fillRect(ox, oy + y, TILE_PX, 2);
      ctx.fillStyle = '#8b6543';
      ctx.fillRect(ox, oy + y + 2, TILE_PX, 1);
    }
  }

  // 52: Tilled Soil Wet (dark hydrated farmland furrows)
  drawSpeckled(ctx, TileId.TilledSoilWet, ['#3a2515', '#462e1b', '#2f1d10'], 52);
  {
    const [ox, oy] = tileOrigin(TileId.TilledSoilWet);
    for (let y = 2; y < TILE_PX; y += 6) {
      ctx.fillStyle = '#22140a';
      ctx.fillRect(ox, oy + y, TILE_PX, 2);
      ctx.fillStyle = '#573a23';
      ctx.fillRect(ox, oy + y + 2, TILE_PX, 1);
    }
  }

  // 53: Wasteland Wood Side (pale weathered cracked dry bark)
  drawSpeckled(ctx, TileId.WastelandWoodSide, ['#6b6156', '#5c5247', '#7a7064', '#4d443b'], 53);
  {
    const [ox, oy] = tileOrigin(TileId.WastelandWoodSide);
    for (let x = 2; x < TILE_PX; x += 5) {
      ctx.fillStyle = '#38312a';
      ctx.fillRect(ox + x, oy, 2, TILE_PX);
      ctx.fillStyle = '#8b8072';
      ctx.fillRect(ox + x + 2, oy, 1, TILE_PX);
    }
    ctx.fillStyle = '#2e2721';
    ctx.fillRect(ox + 9, oy + 7, 2, 7);
    ctx.fillRect(ox + 20, oy + 16, 2, 8);
  }

  // 54: Wasteland Wood Top (dry ash-grey rings)
  {
    const [ox, oy] = tileOrigin(TileId.WastelandWoodTop);
    ctx.fillStyle = '#574e44';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#9e9181';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#73685a';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 6, oy + 6, 20, 20);
    ctx.strokeStyle = '#5c5246';
    ctx.strokeRect(ox + 11, oy + 11, 10, 10);
    ctx.fillStyle = '#3e362e';
    ctx.fillRect(ox + 14, oy + 14, 4, 4);
  }

  // 55: Taiga Turf Top (cool pine-blue-green northern forest floor)
  drawSpeckled(
    ctx,
    TileId.TaigaTurfTop,
    ['#36694a', '#3f7655', '#2e5c40', '#48815e', '#325d44'],
    55,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TaigaTurfTop);
    for (let i = 0; i < 48; i++) {
      const gx = Math.floor(hash2(i, 1, 551) * 30);
      const gy = Math.floor(hash2(i, 2, 551) * 29);
      ctx.fillStyle = i % 3 === 0 ? '#5b9b73' : '#254a34';
      ctx.fillRect(ox + gx, oy + gy, 1, 2);
    }
  }

  // 56: Taiga Turf Side (cold loamy soil + cool pine-green overhang)
  drawSpeckled(
    ctx,
    TileId.TaigaTurfSide,
    ['#543c2c', '#473224', '#614634', '#3d2a1d'],
    56,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TaigaTurfSide);
    for (let x = 0; x < TILE_PX; x++) {
      const drop = 5 + Math.floor(hash2(x, 0, 561) * 6);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y < 2 ? '#4b8662' : y < drop - 1 ? '#36694a' : '#254a34';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // 57: Tundra Turf Top (frosted pale lichen-teal frozen grass)
  drawSpeckled(
    ctx,
    TileId.TundraTurfTop,
    ['#68887f', '#77988e', '#59786f', '#89aba2', '#9dbdb5'],
    57,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TundraTurfTop);
    for (let i = 0; i < 38; i++) {
      const fx = Math.floor(hash2(i, 1, 571) * 30);
      const fy = Math.floor(hash2(i, 2, 571) * 30);
      ctx.fillStyle = i % 2 === 0 ? '#dbeafe' : '#4a6860';
      ctx.fillRect(ox + fx, oy + fy, 2, 1);
    }
  }

  // 58: Tundra Turf Side (permafrost dirt + frosted turf rim)
  drawSpeckled(
    ctx,
    TileId.TundraTurfSide,
    ['#4f4640', '#423a35', '#5d534c', '#362f2b'],
    58,
  );
  {
    const [ox, oy] = tileOrigin(TileId.TundraTurfSide);
    for (let x = 0; x < TILE_PX; x++) {
      const drop = 5 + Math.floor(hash2(x, 0, 581) * 5);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y < 2 ? '#b4cfc8' : y < drop - 1 ? '#68887f' : '#4e6b63';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // 59: Snow Top (crisp winter snow with soft ice-blue shadow flecks)
  drawSpeckled(
    ctx,
    TileId.SnowTop,
    ['#f1f5f9', '#f8fafc', '#e2e8f0', '#eff6ff'],
    59,
  );

  // 60: Snow Side (bright top + soft icy drift edge)
  drawSpeckled(
    ctx,
    TileId.SnowSide,
    ['#e2e8f0', '#f1f5f9', '#cbd5e1', '#f8fafc'],
    60,
  );
  {
    const [ox, oy] = tileOrigin(TileId.SnowSide);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy, TILE_PX, 4);
    ctx.fillStyle = '#bfdbfe';
    ctx.fillRect(ox + 3, oy + 12, 8, 2);
    ctx.fillRect(ox + 18, oy + 20, 9, 2);
  }

  // 61: Spruce Wood Side (deep dark conifer bark)
  drawSpeckled(
    ctx,
    TileId.SpruceWoodSide,
    ['#3d281a', '#311f14', '#4b3222', '#26170e'],
    61,
  );
  {
    const [ox, oy] = tileOrigin(TileId.SpruceWoodSide);
    for (let x = 2; x < TILE_PX; x += 4) {
      ctx.fillStyle = '#1f120b';
      ctx.fillRect(ox + x, oy, 1, TILE_PX);
      ctx.fillStyle = '#5a3d29';
      ctx.fillRect(ox + x + 1, oy, 1, TILE_PX);
    }
  }

  // 62: Spruce Wood Top (concentric dark spruce rings)
  {
    const [ox, oy] = tileOrigin(TileId.SpruceWoodTop);
    ctx.fillStyle = '#2d1c11';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#b48a5a';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#7c5532';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 7, oy + 7, 18, 18);
    ctx.fillStyle = '#472c1a';
    ctx.fillRect(ox + 13, oy + 13, 6, 6);
  }

  // 63: Mossy Spruce Wood Side (spruce bark dappled with velvety taiga moss patches)
  drawSpeckled(
    ctx,
    TileId.MossySpruceWoodSide,
    ['#3d281a', '#311f14', '#4b3222', '#26170e'],
    63,
  );
  {
    const [ox, oy] = tileOrigin(TileId.MossySpruceWoodSide);
    for (let x = 2; x < TILE_PX; x += 4) {
      ctx.fillStyle = '#1f120b';
      ctx.fillRect(ox + x, oy, 1, TILE_PX);
    }
    const mossRgb = ['#2f6e33', '#3e8e42', '#4da850', '#245828'].map(hexToRgbBytes);
    const img = ctx.getImageData(ox, oy, TILE_PX, TILE_PX);
    const data = img.data;
    for (let y = 0; y < TILE_PX; y++) {
      const y3 = Math.floor(y / 3);
      const rowBase = y * TILE_PX;
      for (let x = 0; x < TILE_PX; x++) {
        const p = hash2(Math.floor(x / 3), y3, 631) * 0.72 + hash2(x, y, 632) * 0.28;
        if (p > 0.52) {
          const rgb = mossRgb[Math.min(3, Math.floor(((p - 0.52) / 0.48) * 4))];
          const idx = (rowBase + x) * 4;
          data[idx] = rgb[0];
          data[idx + 1] = rgb[1];
          data[idx + 2] = rgb[2];
          data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, ox, oy);
  }

  // 64: Spruce Leaves (deep evergreen pine needles with cool highlight)
  drawLeafClusterTile(
    ctx,
    TileId.SpruceLeaves,
    ['#133322', '#1a452e', '#21573b', '#2b6b49', '#347d56'],
    '#529e74',
    '#2a1a0f',
    64,
  );

  // 65: Cactus Side (ribbed desert succulent green + sharp pale spines)
  drawSpeckled(
    ctx,
    TileId.CactusSide,
    ['#2c7a3b', '#246631', '#358c46', '#1c5427'],
    65,
  );
  {
    const [ox, oy] = tileOrigin(TileId.CactusSide);
    for (let x = 3; x < TILE_PX; x += 6) {
      ctx.fillStyle = '#16421f';
      ctx.fillRect(ox + x, oy, 2, TILE_PX);
      ctx.fillStyle = '#47a659';
      ctx.fillRect(ox + x + 2, oy, 1, TILE_PX);
    }
    ctx.fillStyle = '#fef3c7';
    for (let i = 0; i < 16; i++) {
      const sx = 2 + Math.floor(hash2(i, 1, 651) * 28);
      const sy = 2 + Math.floor(hash2(i, 2, 651) * 28);
      ctx.fillRect(ox + sx, oy + sy, 2, 1);
    }
  }

  // 66: Cactus Top (star-ribbed top crown)
  {
    const [ox, oy] = tileOrigin(TileId.CactusTop);
    ctx.fillStyle = '#246631';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#389149';
    ctx.fillRect(ox + 4, oy + 4, 24, 24);
    ctx.fillStyle = '#16421f';
    ctx.fillRect(ox + 15, oy + 2, 2, 28);
    ctx.fillRect(ox + 2, oy + 15, 28, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(ox + 14, oy + 14, 4, 4);
  }

  // 67: Cactus Fruit Side (vibrant magenta-crimson prickly pear pod)
  drawSpeckled(
    ctx,
    TileId.CactusFruitSide,
    ['#be185d', '#db2777', '#9d174d', '#e11d48'],
    67,
  );
  {
    const [ox, oy] = tileOrigin(TileId.CactusFruitSide);
    ctx.fillStyle = '#fde68a';
    for (let i = 0; i < 8; i++) {
      const sx = 4 + Math.floor(hash2(i, 3, 671) * 24);
      const sy = 4 + Math.floor(hash2(i, 4, 671) * 24);
      ctx.fillRect(ox + sx, oy + sy, 1, 1);
    }
  }

  // 68: Cactus Fruit Top
  {
    const [ox, oy] = tileOrigin(TileId.CactusFruitTop);
    ctx.fillStyle = '#9d174d';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(ox + 6, oy + 6, 20, 20);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(ox + 11, oy + 11, 10, 10);
  }

  // 69: Ice (translucent glacial pale blue with crisp diagonal frost highlights)
  drawSpeckled(
    ctx,
    TileId.Ice,
    ['#7dd3fc', '#93c5fd', '#bae6fd', '#60a5fa'],
    69,
  );
  {
    const [ox, oy] = tileOrigin(TileId.Ice);
    ctx.fillStyle = '#e0f2fe';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(ox + 3 + i * 2, oy + 18 - i * 2, 3, 2);
      ctx.fillRect(ox + 14 + i * 2, oy + 26 - i * 2, 2, 2);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ox, oy, TILE_PX, 1);
    ctx.fillRect(ox, oy + TILE_PX - 1, TILE_PX, 1);
  }

  // 70: Fragile Ice (pale thin frosty ice with visible dark stress fractures)
  drawSpeckled(
    ctx,
    TileId.FragileIce,
    ['#bae6fd', '#cbd5e1', '#e0f2fe', '#93c5fd'],
    70,
  );
  {
    const [ox, oy] = tileOrigin(TileId.FragileIce);
    ctx.fillStyle = '#334155';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(ox + 4 + i * 2, oy + 5 + Math.floor(i * 1.4), 2, 1);
      ctx.fillRect(ox + 26 - i * 2, oy + 8 + Math.floor(i * 1.1), 1, 2);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ox + 2, oy + 2, 7, 2);
    ctx.fillRect(ox + 20, oy + 24, 9, 2);
  }

  // 71: Pine Wood Side (warm reddish-amber Scots pine bark plates)
  drawSpeckled(
    ctx,
    TileId.PineWoodSide,
    ['#7c4625', '#68381b', '#8e532e', '#562d15'],
    71,
  );
  {
    const [ox, oy] = tileOrigin(TileId.PineWoodSide);
    for (let x = 2; x < TILE_PX; x += 5) {
      ctx.fillStyle = '#401f0c';
      ctx.fillRect(ox + x, oy, 1, TILE_PX);
      ctx.fillStyle = '#ad683a';
      ctx.fillRect(ox + x + 1, oy + ((x * 3) % 8), 2, 12);
      ctx.fillRect(ox + x + 1, oy + 16 + ((x * 5) % 6), 2, 9);
    }
  }

  // 72: Pine Wood Top (warm amber pine heartwood rings)
  {
    const [ox, oy] = tileOrigin(TileId.PineWoodTop);
    ctx.fillStyle = '#5c3116';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#d4a26a';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.strokeStyle = '#9a6434';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 7, oy + 7, 18, 18);
    ctx.fillStyle = '#754420';
    ctx.fillRect(ox + 13, oy + 13, 6, 6);
  }

  // 73: Pine Leaves (rich forest-taiga pine needles)
  drawLeafClusterTile(
    ctx,
    TileId.PineLeaves,
    ['#1c4728', '#245932', '#2d6d3d', '#378249', '#459657'],
    '#68b878',
    '#52321d',
    73,
  );

  // 74..78: Vibrant Warm Ocean Corals (porous reef polyp fan patterns with transparent gaps)
  const drawCoralTile = (
    tile: TileId,
    pal: string[],
    highlight: string,
    seed: number,
  ) => {
    const [ox, oy] = tileOrigin(tile);
    const img = getTileBuffer(ctx);
    const data = img.data;
    data.fill(0);
    const palRgb = pal.map(hexToRgbBytes);
    const hiRgb = hexToRgbBytes(highlight);
    for (let y = 0; y < TILE_PX; y++) {
      const yf = y / TILE_PX;
      const rowBase = y * TILE_PX;
      for (let x = 0; x < TILE_PX; x++) {
        const dx = Math.abs(x - 15.5) / 15.5;
        // Branching upward reef coral silhouette + honeycomb polyp pores
        const baseMask = 1 - dx * (0.68 - 0.35 * (1 - yf));
        const branchWave = Math.sin(x * 0.65 + seed) * 0.16 + Math.cos(y * 0.45 + seed * 2) * 0.12;
        const pore = hash2(Math.floor(x / 2), Math.floor(y / 2), seed + 7);
        const micro = hash2(x, y, seed + 23);
        const shapeScore = baseMask + branchWave + (1 - yf) * 0.25;
        if (yf < 0.12 && pore < 0.6) continue;
        if (shapeScore < 0.56 || (pore < 0.23 && micro < 0.72)) continue;
        const idx = Math.min(palRgb.length - 1, Math.floor((pore * 0.6 + micro * 0.4) * palRgb.length));
        const rgb = micro > 0.87 && yf < 0.7 ? hiRgb : palRgb[idx];
        const p = (rowBase + x) * 4;
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, ox, oy);
  };

  drawCoralTile(TileId.CoralPink, ['#be185d', '#db2777', '#ec4899', '#f472b6'], '#fbcfe8', 74);
  drawCoralTile(TileId.CoralCyan, ['#0e7490', '#0891b2', '#06b6d4', '#22d3ee'], '#cffafe', 75);
  drawCoralTile(TileId.CoralYellow, ['#ca8a04', '#eab308', '#facc15', '#fde047'], '#fef9c3', 76);
  drawCoralTile(TileId.CoralPurple, ['#6b21a8', '#7e22ce', '#9333ea', '#a855f7'], '#e9d5ff', 77);
  drawCoralTile(TileId.CoralOrange, ['#c2410c', '#ea580c', '#f97316', '#fb923c'], '#fed7aa', 78);

  // 79: Octopus Altar Pillar (ancient carved deep-sea prismarine stone)
  drawSpeckled(
    ctx,
    TileId.OctopusAltarPillar,
    ['#334155', '#3f4f63', '#273445', '#475569'],
    79,
  );
  {
    const [ox, oy] = tileOrigin(TileId.OctopusAltarPillar);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox, oy, TILE_PX, 4);
    ctx.fillRect(ox, oy + 28, TILE_PX, 4);
    ctx.fillRect(ox + 6, oy + 6, 3, 20);
    ctx.fillRect(ox + 15, oy + 6, 3, 20);
    ctx.fillRect(ox + 23, oy + 6, 3, 20);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(ox + 10, oy + 13, 4, 4);
    ctx.fillRect(ox + 19, oy + 13, 4, 4);
  }

  // 80: Octopus Nest Top (woven dark kelp & coral shrine cradle)
  drawSpeckled(
    ctx,
    TileId.OctopusNestTop,
    ['#1e293b', '#164e63', '#0f172a', '#265c6b'],
    80,
  );
  {
    const [ox, oy] = tileOrigin(TileId.OctopusNestTop);
    ctx.strokeStyle = '#0891b2';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 4, oy + 4, 24, 24);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox + 9, oy + 9, 14, 14);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ox + 14, oy + 6, 4, 2);
    ctx.fillRect(ox + 14, oy + 24, 4, 2);
  }

  // 81: Octopus Nest Side
  drawSpeckled(
    ctx,
    TileId.OctopusNestSide,
    ['#273445', '#164e63', '#1e293b', '#0f172a'],
    81,
  );
  {
    const [ox, oy] = tileOrigin(TileId.OctopusNestSide);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(ox + 4, oy + 5, 24, 2);
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(ox + 8, oy + 14, 16, 4);
  }

  // 82: Octopus Egg Side (bioluminescent teal-indigo mottled egg shell)
  drawSpeckled(
    ctx,
    TileId.OctopusEggSide,
    ['#0f172a', '#164e63', '#155e75', '#312e81'],
    82,
  );
  {
    const [ox, oy] = tileOrigin(TileId.OctopusEggSide);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ox + 6, oy + 8, 5, 6);
    ctx.fillRect(ox + 20, oy + 15, 6, 6);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(ox + 14, oy + 5, 4, 5);
    ctx.fillRect(ox + 9, oy + 21, 5, 4);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(ox + 7, oy + 9, 2, 2);
    ctx.fillRect(ox + 22, oy + 16, 2, 2);
  }

  // 83: Octopus Egg Top
  drawSpeckled(
    ctx,
    TileId.OctopusEggTop,
    ['#155e75', '#164e63', '#312e81', '#0f172a'],
    83,
  );
  {
    const [ox, oy] = tileOrigin(TileId.OctopusEggTop);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ox + 10, oy + 10, 12, 12);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(ox + 13, oy + 13, 6, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
