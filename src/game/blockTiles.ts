import { BlockId } from './types';

// High-detail 32x32 pixel-art tiles in a 16x6 atlas (512x192)
export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 6;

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
  RedSand = 84,
  RedRock = 85,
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
    case BlockId.RedSand:
      return TileId.RedSand;
    case BlockId.RedRock:
      return TileId.RedRock;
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
