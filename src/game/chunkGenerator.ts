import { BlockId } from './types';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  WORLD_HEIGHT,
  hash2D,
  isSkyTransparentBlock,
  mulberry32,
  valueNoise2D,
  valueNoise3D,
} from './worldNoise';
import {
  BaseSurfaceTop,
  OCTOPUS_ALTAR_CELL,
  SUNKEN_SHIP_CELL,
  TUNDRA_CELL_SIZE,
  computeArchipelagoAt,
  computeDesertBiomeAt,
  computeRedDesertBiomeAt,
  computeWastelandBiomeAt,
  getAbandonedMinesOverlappingChunk,
  getBaseSurfaceTop,
  getCampInfluenceAt,
  getCavesOverlappingChunk,
  getOctopusAltarCandidate,
  getRTTownInfluenceAt,
  getSlumInfluenceAt,
  getSunkenShipCandidate,
  getTigerCaveCandidate,
  isPalmTrunkAt,
  isTreeTrunkAt,
} from './worldBiomes';

export interface GeneratedChunkResult {
  cx: number;
  cz: number;
  blocks: Uint8Array;
  waterLevels: Uint8Array;
  topSkyBlock: Uint8Array;
  surfaceTop: Uint8Array;
  minY: number;
  maxY: number;
  modifiedByPlayer: boolean;
  caveSites: [number, number, number][];
  altarSites: [number, number, number][];
  archipelagoSites: [number, number, number][];
  octopusAltarSites: [number, number, number][];
}

function localIdx(lx: number, y: number, lz: number): number {
  return lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
}

// Compute feathered biome surface classification consistently for both inside-chunk and cross-chunk queries
function classifyColumnSurface(
  x: number,
  z: number,
  seed: number,
  colBase: BaseSurfaceTop,
): {
  useInf: boolean;
  useTundra: boolean;
  useTaiga: boolean;
  useWasteland: boolean;
  useRedDesert: boolean;
  useRedRockCliff: boolean;
  desertEdgeBlend: boolean;
  isCold: boolean;
  expectedTopBlock: BlockId;
} {
  const infF = colBase.infectedFactor;
  const useInf =
    !colBase.isOceanWater &&
    (infF >= 0.36 || (infF > 0.14 && hash2D(x, z, seed + 919) < (infF - 0.14) / 0.22));

  const tundraF = colBase.tundraFactor;
  const useTundra =
    !colBase.isOceanWater &&
    !useInf &&
    (tundraF >= 0.36 || (tundraF > 0.14 && hash2D(x, z, seed + 2219) < (tundraF - 0.14) / 0.22));

  const taigaF = colBase.taigaFactor;
  const useTaiga =
    !colBase.isOceanWater &&
    !useInf &&
    !useTundra &&
    (taigaF >= 0.36 || (taigaF > 0.14 && hash2D(x, z, seed + 2119) < (taigaF - 0.14) / 0.22));

  const wlF = colBase.wastelandFactor;
  const useWasteland =
    !colBase.isOceanWater &&
    !useInf &&
    !useTundra &&
    !useTaiga &&
    (wlF >= 0.34 || (wlF > 0.14 && hash2D(x, z, seed + 1219) < (wlF - 0.14) / 0.2));

  const desertEdgeBlend =
    colBase.desert ||
    (!useInf &&
      !useTundra &&
      !useTaiga &&
      !useWasteland &&
      colBase.desertFactor > 0.16 &&
      hash2D(x, z, seed + 2319) < (colBase.desertFactor - 0.16) / 0.16);

  const rdF = colBase.redDesertFactor;
  const useRedDesert =
    desertEdgeBlend &&
    !useInf &&
    !useTundra &&
    !useTaiga &&
    !useWasteland &&
    (colBase.redDesert ||
      (rdF > 0.18 && hash2D(x, z, seed + 2519) < (rdF - 0.18) / 0.14));

  const useRedRockCliff =
    useRedDesert &&
    !colBase.inRtClearing &&
    (colBase.hillOffset >= 15 ||
      (colBase.hillOffset >= 11 && hash2D(x, z, seed + 2529) > 0.42));

  const isCold = useTundra || useTaiga;

  let expectedTopBlock = BlockId.Turf;
  if (colBase.isAltarDais) {
    expectedTopBlock = BlockId.Cobblestone;
  } else if (colBase.isCrabAltarPad) {
    expectedTopBlock = colBase.isCrabAltarCenter ? BlockId.Cobblestone : BlockId.Sand;
  } else if (colBase.isPondWater) {
    expectedTopBlock = isCold ? BlockId.Ice : BlockId.Water;
  } else if (colBase.isPondSand) {
    if (colBase.isGravelBed) {
      expectedTopBlock = BlockId.Gravel;
    } else if (useTundra) {
      expectedTopBlock = BlockId.TundraTurf;
    } else if (useTaiga) {
      expectedTopBlock = BlockId.TaigaTurf;
    } else {
      expectedTopBlock = useRedDesert ? BlockId.RedSand : BlockId.Sand;
    }
  } else if (useRedRockCliff) {
    expectedTopBlock = BlockId.RedRock;
  } else if (useRedDesert) {
    expectedTopBlock = BlockId.RedSand;
  } else if (
    colBase.hillOffset >= 18 &&
    !colBase.inCampClearing &&
    !colBase.inSlumClearing &&
    !colBase.desert &&
    hash2D(x, z, seed + 22) > 0.48
  ) {
    expectedTopBlock = BlockId.Stone;
  } else if (useInf) {
    expectedTopBlock = BlockId.InfectedTurf;
  } else if (desertEdgeBlend) {
    expectedTopBlock = BlockId.Sand;
  } else if (useTundra) {
    const driftN = valueNoise2D(x * 0.11, z * 0.11, seed + 2231);
    if (
      !colBase.inCampClearing &&
      !colBase.inSlumClearing &&
      driftN > 0.68 - tundraF * 0.14 &&
      isTreeTrunkAt(x, z, seed) === 0
    ) {
      expectedTopBlock = BlockId.SnowBlock;
    } else {
      expectedTopBlock = BlockId.TundraTurf;
    }
  } else if (useTaiga) {
    expectedTopBlock = BlockId.TaigaTurf;
  } else if (useWasteland) {
    const mudN =
      valueNoise2D(x * 0.13, z * 0.13, seed + 1221) * 0.72 +
      valueNoise2D(x * 0.31, z * 0.31, seed + 1222) * 0.28;
    const isMudPuddle =
      !colBase.inCampClearing &&
      !colBase.inSlumClearing &&
      mudN > 0.63 - wlF * 0.14 &&
      isTreeTrunkAt(x, z, seed) === 0;
    expectedTopBlock = isMudPuddle ? BlockId.Mud : BlockId.Turf;
  }

  return {
    useInf,
    useTundra,
    useTaiga,
    useWasteland,
    useRedDesert,
    useRedRockCliff,
    desertEdgeBlend,
    isCold,
    expectedTopBlock,
  };
}

export function generateChunkData(
  cx: number,
  cz: number,
  seed: number,
  spentAltars: ReadonlySet<string>,
  chunkMods?: ReadonlyArray<[number, number]> | ReadonlyMap<number, number>,
  rawTerrainHeightCache?: Map<string, number>,
): GeneratedChunkResult {
  const blocks = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
  const waterLevels = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
  const topSkyBlock = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const surfaceTop = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);

  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;
  const rng = mulberry32(
    (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ seed) >>> 0,
  );

  const caveWallSpots: [number, number, number][] = [];
  const caveSites: [number, number, number][] = [];
  const altarSites: [number, number, number][] = [];
  const archipelagoSites: [number, number, number][] = [];
  const octopusAltarSites: [number, number, number][] = [];

  const colHasWater = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const colBaseCache = new Array<BaseSurfaceTop>(CHUNK_SIZE * CHUNK_SIZE);

  // 1. Columns
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const x = startX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = startZ + lz;
      const colBase = getBaseSurfaceTop(x, z, seed, rawTerrainHeightCache);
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
        isAltarDais,
        isAltarCenter,
        inCampClearing,
        inSlumClearing,
        isCrabAltarPad,
        isCrabAltarCenter,
      } = colBase;

      const cls = classifyColumnSurface(x, z, seed, colBase);
      const coldBiome = cls.isCold;
      if (isPondWater) colHasWater[colIdx] = 1;
      blocks[localIdx(lx, 0, lz)] = BlockId.Bedrock;

      for (let y = 1; y <= stoneTop; y++) {
        blocks[localIdx(lx, y, lz)] =
          cls.useRedDesert && y >= stoneTop - 4 ? BlockId.RedRock : BlockId.Stone;
      }

      const dirtBottom = stoneTop + 1;
      const dirtTop = stoneTop + 5;
      const fillId =
        coldBiome
          ? isPondWater && isGravelBed
            ? BlockId.Gravel
            : BlockId.Dirt
          : cls.useRedRockCliff
          ? BlockId.RedRock
          : cls.useRedDesert
          ? BlockId.RedSand
          : isPondSand || isPondWater || cls.desertEdgeBlend
          ? BlockId.Sand
          : BlockId.Dirt;
      for (let y = dirtBottom; y <= dirtTop; y++) {
        blocks[localIdx(lx, y, lz)] = fillId;
      }

      if (isAltarDais) {
        blocks[localIdx(lx, turfY, lz)] = BlockId.Cobblestone;
        if (isAltarCenter) {
          blocks[localIdx(lx, turfY + 1, lz)] = BlockId.Altar;
          altarSites.push([x + 0.5, turfY + 1, z + 0.5]);
        }
        surfaceTop[colIdx] = isAltarCenter ? turfY + 1 : turfY;
      } else if (isCrabAltarPad) {
        blocks[localIdx(lx, turfY, lz)] = BlockId.Sand;
        if (isCrabAltarCenter) {
          blocks[localIdx(lx, turfY, lz)] = BlockId.Cobblestone;
          blocks[localIdx(lx, turfY + 1, lz)] = BlockId.CrabAltarClaw;
          archipelagoSites.push([x + 0.5, turfY + 1, z + 0.5]);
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
          hash2D(x + 19, z - 13, seed + 357) < 0.048;

        if (colBase.isWarmOcean && waterDepth >= 3 && !inCampClearing && !inSlumClearing) {
          const coralPatch = valueNoise2D(x * 0.14, z * 0.14, seed + 3411);
          const coralRand = hash2D(x + 5, z - 9, seed + 3412);
          if (coralPatch > 0.42 && coralRand < 0.28) {
            const palette = [
              BlockId.CoralPink,
              BlockId.CoralCyan,
              BlockId.CoralYellow,
              BlockId.CoralPurple,
              BlockId.CoralOrange,
            ];
            coralBlock = palette[Math.floor(hash2D(x * 3, z * 7, seed + 3413) * palette.length) % palette.length];
            const maxCoralH = waterDepth >= 5 && hash2D(x - 3, z + 11, seed + 3414) < 0.34 ? 2 : 1;
            coralTopY = dirtTop + maxCoralH;
          }
        }

        if (waterDepth >= 2 && !spawnSkull && coralBlock === BlockId.Air) {
          const kelpCluster = valueNoise2D(x * 0.095, z * 0.095, seed + 344);
          const kelpRand = hash2D(x, z, seed + 345);
          if (kelpCluster > 0.43 && kelpRand < (isOceanWater ? 0.36 : infected ? 0.25 : 0.22)) {
            const maxKelpH = Math.min(isOceanWater ? 5 : 2, waterDepth - 1);
            const kelpH = 1 + Math.floor(hash2D(x + 11, z - 7, seed + 346) * maxKelpH);
            kelpTopY = dirtTop + kelpH;
          }
        }
        const kelpBlock = infected ? BlockId.ThornySeaweed : BlockId.Seaweed;
        for (let y = dirtTop; y <= WATER_LEVEL; y++) {
          const wIdx = localIdx(lx, y, lz);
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
        if (
          isOceanWater &&
          !coldBiome &&
          waterDepth === 1 &&
          !inCampClearing &&
          !inSlumClearing &&
          hash2D(x, z, seed + 371) < 0.022
        ) {
          const bIdx = localIdx(lx, WATER_LEVEL, lz);
          blocks[bIdx] = BlockId.Boulder;
          waterLevels[bIdx] = 8;
        }
        surfaceTop[colIdx] = WATER_LEVEL;
      } else if (isPondSand) {
        if (coldBiome) {
          if (cls.useTundra) {
            blocks[localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.TundraTurf;
            if (!isGravelBed && isTreeTrunkAt(x, z, seed) === 0) {
              blocks[localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
            }
          } else {
            blocks[localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.TaigaTurf;
          }
        } else {
          blocks[localIdx(lx, turfY, lz)] = isGravelBed ? BlockId.Gravel : BlockId.Sand;
          if (
            isOceanCoast &&
            !inCampClearing &&
            !inSlumClearing &&
            !isGravelBed &&
            hash2D(x, z, seed + 371) < 0.018 &&
            !isPalmTrunkAt(x, z, seed)
          ) {
            blocks[localIdx(lx, turfY + 1, lz)] = BlockId.Boulder;
          }
        }
        surfaceTop[colIdx] = turfY;
      } else {
        if (cls.expectedTopBlock === BlockId.Stone) {
          blocks[localIdx(lx, turfY, lz)] = BlockId.Stone;
          blocks[localIdx(lx, turfY - 1, lz)] = BlockId.Stone;
          if (cls.useTundra) {
            blocks[localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
          }
        } else {
          blocks[localIdx(lx, turfY, lz)] = cls.expectedTopBlock;
          if (
            cls.expectedTopBlock === BlockId.TundraTurf &&
            !inCampClearing &&
            !inSlumClearing &&
            isTreeTrunkAt(x, z, seed) === 0
          ) {
            blocks[localIdx(lx, turfY + 1, lz)] = BlockId.SnowLayer;
          }
        }
        surfaceTop[colIdx] = turfY;
      }
      void hillOffset;
    }
  }

  // Columns near surface water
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
          } else if (getBaseSurfaceTop(startX + lx + dx, startZ + lz + dz, seed, rawTerrainHeightCache).isPondWater) {
            nearW = true;
            break;
          }
        }
      }
      if (nearW) colNearWater[lx + lz * CHUNK_SIZE] = 1;
    }
  }

  // Shallow 3D cavern pockets
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const x = startX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = startZ + lz;
      const colIdx = lx + lz * CHUNK_SIZE;
      if (colNearWater[colIdx]) continue;
      const base = colBaseCache[colIdx];
      if (
        base.isPondWater ||
        base.isPondSand ||
        base.isAltarDais ||
        base.isCrabAltarPad ||
        base.inArchipelago ||
        base.inCampClearing ||
        base.inSlumClearing ||
        base.inRtClearing
      ) {
        continue;
      }
      for (let y = 132; y <= 152; y++) {
        const cv = valueNoise3D(x * 0.092, y * 0.125, z * 0.092, seed + 55);
        if (cv > 0.735) {
          blocks[localIdx(lx, y, lz)] = BlockId.Air;
          if (caveWallSpots.length < 64 && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1) {
            caveWallSpots.push([lx, y, lz]);
          }
        }
      }
    }
  }

  let lowestCarvedY = 128;

  // 2. Hillside Caves
  const nearbyCaves = getCavesOverlappingChunk(startX, startZ, seed);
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
            const idx = localIdx(lx, by, lz);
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
    caveSites.push([cave.ex, cave.ey, cave.ez]);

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

  // 2b. Abandoned Mines inside Red Desert
  const nearbyMines = getAbandonedMinesOverlappingChunk(startX, startZ, seed);
  for (const mine of nearbyMines) {
    const carveMineBox = (
      cxM: number,
      floorY: number,
      czM: number,
      halfW: number,
      height: number,
      placeBeamFrame: boolean,
      dxAxis: number,
      dzAxis: number,
    ) => {
      const rCeil = Math.ceil(halfW + 1);
      const minBx = Math.max(startX, Math.floor(cxM - rCeil));
      const maxBx = Math.min(startX + CHUNK_SIZE - 1, Math.ceil(cxM + rCeil));
      const minBz = Math.max(startZ, Math.floor(czM - rCeil));
      const maxBz = Math.min(startZ + CHUNK_SIZE - 1, Math.ceil(czM + rCeil));
      if (minBx > maxBx || minBz > maxBz) return;

      const perpX = -dzAxis;
      const perpZ = dxAxis;

      for (let bx = minBx; bx <= maxBx; bx++) {
        const lx = bx - startX;
        for (let bz = minBz; bz <= maxBz; bz++) {
          const lz = bz - startZ;
          const dx = bx - cxM;
          const dz = bz - czM;
          const distSide = Math.abs(dx * perpX + dz * perpZ);
          const distFwd = Math.abs(dx * dxAxis + dz * dzAxis);
          if (distSide > halfW || distFwd > 1.35) continue;

          // Floor reinforcement
          if (floorY >= 2 && floorY < WORLD_HEIGHT - 6) {
            const fIdx = localIdx(lx, floorY, lz);
            if (blocks[fIdx] === BlockId.Air || blocks[fIdx] === BlockId.RedSand || distSide < 0.75) {
              blocks[fIdx] = distSide < 0.65 ? BlockId.Cobblestone : BlockId.RedRock;
            }
          }

          for (let dy = 1; dy <= height; dy++) {
            const by = floorY + dy;
            if (by <= 1 || by >= WORLD_HEIGHT - 1) continue;
            const idx = localIdx(lx, by, lz);
            const isOuterPost = distSide >= halfW - 0.72;
            const isTopBeam = dy === height;
            if (placeBeamFrame && (isOuterPost || isTopBeam) && blocks[idx] !== BlockId.Air) {
              blocks[idx] = isTopBeam ? BlockId.Planks : BlockId.WoodLog;
            } else if (placeBeamFrame && isOuterPost && dy < height) {
              blocks[idx] = BlockId.WoodLog;
            } else if (placeBeamFrame && isTopBeam) {
              blocks[idx] = BlockId.Planks;
            } else {
              blocks[idx] = BlockId.Air;
            }
            if (by < lowestCarvedY) lowestCarvedY = by;
          }
          // Ensure ceiling above tunnel inside rocky cliff is RedRock
          const ceilY = floorY + height + 1;
          if (ceilY < WORLD_HEIGHT - 1) {
            const cIdx = localIdx(lx, ceilY, lz);
            if (blocks[cIdx] === BlockId.RedSand) {
              blocks[cIdx] = BlockId.RedRock;
            }
          }
        }
      }

      const slx = Math.round(cxM) - startX;
      const slz = Math.round(czM) - startZ;
      const sly = Math.max(96, Math.min(172, floorY + 2));
      if (slx >= 1 && slx < CHUNK_SIZE - 1 && slz >= 1 && slz < CHUNK_SIZE - 1) {
        caveWallSpots.push([slx, sly, slz]);
      }
    };

    // Descending entry ramp from ground into the mine portal (step = -10..0)
    for (let s = -10; s <= 0; s++) {
      const rx = mine.ex + mine.dirX * s;
      const rz = mine.ez + mine.dirZ * s;
      const rampFloor = Math.round(mine.floorY + Math.max(0, -s) * 0.9);
      carveMineBox(rx, rampFloor, rz, 1.85, 4, s === -1 || s === -6, mine.dirX, mine.dirZ);
    }

    // Main horizontal mine tunnel
    for (let s = 1; s <= mine.length; s++) {
      const mx = mine.ex + mine.dirX * s;
      const mz = mine.ez + mine.dirZ * s;
      carveMineBox(mx, mine.floorY, mz, 1.85, 4, s % 5 === 0, mine.dirX, mine.dirZ);
    }

    // Side mine galleries
    for (const br of mine.branches) {
      for (let s = 1; s <= br.length; s++) {
        const bx = br.startX + br.dirX * s;
        const bz = br.startZ + br.dirZ * s;
        carveMineBox(bx, mine.floorY, bz, 1.65, 3, s % 5 === 0, br.dirX, br.dirZ);
      }
    }
  }

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const x = startX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = startZ + lz;
      if (colNearWater[lx + lz * CHUNK_SIZE]) continue;
      for (let y = 92; y <= 131; y++) {
        const cv = valueNoise3D(x * 0.085, y * 0.115, z * 0.085, seed + 56);
        if (cv > 0.745 && blocks[localIdx(lx, y, lz)] === BlockId.Stone) {
          blocks[localIdx(lx, y, lz)] = BlockId.Air;
          if (y < lowestCarvedY) lowestCarvedY = y;
          if (caveWallSpots.length < 110 && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1) {
            caveWallSpots.push([lx, y, lz]);
          }
        }
      }
    }
  }

  // 3. Ores & cave details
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
          const idx = localIdx(vx, vy, vz);
          if (blocks[idx] === BlockId.Stone || blocks[idx] === BlockId.RedRock) {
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
    if (blocks[localIdx(lx, ly, lz)] === BlockId.Stone) {
      placeLocalVein(lx, ly, lz, BlockId.CoalOre, 4 + Math.floor(rng() * 10));
    }
  }
  for (let i = 0; i < 16; i++) {
    const lx = Math.floor(rng() * CHUNK_SIZE);
    const lz = Math.floor(rng() * CHUNK_SIZE);
    const ly = 8 + Math.floor(rng() * 148);
    if (blocks[localIdx(lx, ly, lz)] === BlockId.Stone) {
      placeLocalVein(lx, ly, lz, BlockId.IronOre, 4 + Math.floor(rng() * 7));
    }
  }
  for (let i = 0; i < 16; i++) {
    const lx = Math.floor(rng() * CHUNK_SIZE);
    const lz = Math.floor(rng() * CHUNK_SIZE);
    const maxSulfurY = Math.max(8, surfaceTop[lx + lz * CHUNK_SIZE] - 41);
    if (maxSulfurY > 8) {
      const ly = 6 + Math.floor(rng() * (maxSulfurY - 6));
      if (blocks[localIdx(lx, ly, lz)] === BlockId.Stone) {
        placeLocalVein(lx, ly, lz, BlockId.SulfurOre, 4 + Math.floor(rng() * 6), 41);
      }
    }
  }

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

    const scanMinY = Math.max(104, lowestCarvedY - 1);
    const scanMaxY = 166;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = startZ + lz;
        const surfY = surfaceTop[lx + lz * CHUNK_SIZE];
        const mossCluster = valueNoise2D(x * 0.145, z * 0.145, seed + 613);
        const allowMossyStone = mossCluster > 0.62;
        const allowCaveMoss = mossCluster > 0.64;

        for (let y = scanMinY; y <= Math.min(scanMaxY, surfY - 2); y++) {
          const idx = localIdx(lx, y, lz);
          const cur = blocks[idx];
          if (cur === BlockId.Stone && allowMossyStone) {
            const adjAir =
              blocks[localIdx(lx, y + 1, lz)] === BlockId.Air ||
              blocks[localIdx(lx, y - 1, lz)] === BlockId.Air ||
              (lx > 0 && blocks[localIdx(lx - 1, y, lz)] === BlockId.Air) ||
              (lx < CHUNK_SIZE - 1 && blocks[localIdx(lx + 1, y, lz)] === BlockId.Air) ||
              (lz > 0 && blocks[localIdx(lx, y, lz - 1)] === BlockId.Air) ||
              (lz < CHUNK_SIZE - 1 && blocks[localIdx(lx, y, lz + 1)] === BlockId.Air);
            if (adjAir && hash2D(x + y * 3, z - y * 5, seed + 601) < dominantMossRichness * 0.72) {
              blocks[idx] = BlockId.MossyStone;
            }
          }
        }

        for (let y = scanMinY + 1; y <= Math.min(scanMaxY, surfY - 3); y++) {
          const idx = localIdx(lx, y, lz);
          if (blocks[idx] !== BlockId.Air) continue;
          const above = blocks[localIdx(lx, y + 1, lz)];
          const below = blocks[localIdx(lx, y - 1, lz)];
          const rDeco = hash2D(x * 7 + y, z * 11 - y, seed + 607);

          if (
            (above === BlockId.Stone || above === BlockId.MossyStone) &&
            blocks[localIdx(lx, y - 1, lz)] === BlockId.Air &&
            blocks[localIdx(lx, y - 2, lz)] === BlockId.Air &&
            rDeco < 0.085
          ) {
            blocks[idx] = BlockId.Dripstone;
            if (
              y - 3 > scanMinY &&
              blocks[localIdx(lx, y - 3, lz)] === BlockId.Air &&
              rDeco < 0.025
            ) {
              blocks[localIdx(lx, y - 1, lz)] = BlockId.Dripstone;
            }
            continue;
          }

          if (
            (below === BlockId.Stone || below === BlockId.MossyStone) &&
            blocks[localIdx(lx, y + 1, lz)] === BlockId.Air
          ) {
            if (rDeco > 0.91 && blocks[localIdx(lx, y + 2, lz)] === BlockId.Air) {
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
    for (let i = 0; i < 6; i++) {
      const lx = Math.floor(rng() * CHUNK_SIZE);
      const lz = Math.floor(rng() * CHUNK_SIZE);
      const ly = 132 + Math.floor(rng() * 20);
      if (blocks[localIdx(lx, ly, lz)] === BlockId.Stone) {
        placeLocalVein(lx, ly, lz, i % 2 === 0 ? BlockId.CoalOre : BlockId.IronOre, 5 + Math.floor(rng() * 5));
      }
    }
  }

  // 3b. Tiger Caves in Tundra
  const tcCellX = Math.floor((startX + 8) / TUNDRA_CELL_SIZE);
  const tcCellZ = Math.floor((startZ + 8) / TUNDRA_CELL_SIZE);
  for (let dxC = -1; dxC <= 1; dxC++) {
    for (let dzC = -1; dzC <= 1; dzC++) {
      const cand = getTigerCaveCandidate(tcCellX + dxC, tcCellZ + dzC, seed);
      if (!cand) continue;
      if (Math.abs(startX + 8 - cand.cx) > 22 || Math.abs(startZ + 8 - cand.cz) > 22) continue;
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

          for (let y = floorY - 1; y <= floorY + 5; y++) {
            if (y <= 1 || y >= WORLD_HEIGHT - 1) continue;
            const dy = y - (floorY + 1.3);
            const shellR = Math.hypot(dx, dy * 1.18, dz);
            const idx = localIdx(lx, y, lz);

            if (y === floorY) {
              if (distXZ <= 5.8) {
                blocks[idx] = hash2D(wx, wz, seed + 2290) < 0.35 ? BlockId.MossyStone : BlockId.Stone;
              }
              continue;
            }

            if (forwardProj >= 2.2 && forwardProj <= 6.2 && sideProj <= 1.8 && y >= floorY + 1 && y <= floorY + 3) {
              blocks[idx] = forwardProj >= 3.2 && forwardProj <= 5.4 ? BlockId.SnowBlock : BlockId.Air;
              continue;
            }

            if (shellR <= 4.3 && y > floorY) {
              blocks[idx] = BlockId.Air;
            } else if (shellR <= 6.6 && y > floorY) {
              if (y >= floorY + 4 || hash2D(wx + y, wz - y, seed + 2292) < 0.38) {
                blocks[idx] = BlockId.SnowBlock;
              } else {
                blocks[idx] = hash2D(wx, wz + y, seed + 2293) < 0.3 ? BlockId.MossyStone : BlockId.Stone;
              }
            }
          }
        }
      }
    }
  }

  // 4. Deterministic Cross-Chunk Trees aligned with feathered turf ground
  for (let tx = startX - 3; tx < startX + CHUNK_SIZE + 3; tx++) {
    for (let tz = startZ - 3; tz < startZ + CHUNK_SIZE + 3; tz++) {
      const trunkH = isTreeTrunkAt(tx, tz, seed);
      if (trunkH === 0) continue;

      const tlx = tx - startX;
      const tlz = tz - startZ;
      const inThisChunk = tlx >= 0 && tlx < CHUNK_SIZE && tlz >= 0 && tlz < CHUNK_SIZE;
      const base = inThisChunk
        ? colBaseCache[tlx + tlz * CHUNK_SIZE]
        : getBaseSurfaceTop(tx, tz, seed, rawTerrainHeightCache);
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
      const cls = classifyColumnSurface(tx, tz, seed, base);
      const ground = inThisChunk
        ? (blocks[localIdx(tlx, base.turfY, tlz)] as BlockId)
        : cls.expectedTopBlock;
      if (
        ground !== BlockId.Turf &&
        ground !== BlockId.InfectedTurf &&
        ground !== BlockId.TaigaTurf &&
        ground !== BlockId.TundraTurf &&
        ground !== BlockId.Sand &&
        ground !== BlockId.SnowBlock
      ) {
        continue;
      }
      if (ground === BlockId.Sand && hash2D(tx, tz, seed + 2390) >= 0.085) {
        continue;
      }
      const ty = base.turfY;
      if (valueNoise3D(tx * 0.092, (ty - 1) * 0.125, tz * 0.092, seed + 55) > 0.735) {
        continue;
      }

      const isInfTree = ground === BlockId.InfectedTurf;
      const isTundraTree = ground === BlockId.TundraTurf || ground === BlockId.SnowBlock;
      const isTaigaTree = ground === BlockId.TaigaTurf;
      const isPine =
        isTaigaTree && hash2D(Math.floor(tx / 5), Math.floor(tz / 5), seed + 706) < 0.42;
      const isSpruce = (isTaigaTree || isTundraTree) && !isPine;
      const isDryBranchy =
        ground === BlockId.Sand || (ground === BlockId.Turf && cls.useWasteland);
      const primaryLogBlock = isInfTree
        ? BlockId.InfectedWoodLog
        : isDryBranchy
        ? BlockId.WastelandLog
        : isPine
        ? BlockId.PineLog
        : isSpruce
        ? BlockId.SpruceLog
        : BlockId.WoodLog;
      const leafBlock = isInfTree
        ? BlockId.InfectedLeaves
        : isPine
        ? BlockId.PineLeaves
        : isSpruce
        ? BlockId.SpruceLeaves
        : BlockId.Leaves;
      const effTrunkH = isDryBranchy
        ? 3 + (hash2D(tx, tz, seed + 1275) < 0.5 ? 0 : 1)
        : trunkH;

      const pickSpruceLogAtY = (h: number): BlockId => {
        if (!isTaigaTree) return BlockId.SpruceLog;
        const mossChance = h <= 2 ? 0.56 : 0.28;
        return hash2D(tx + h * 7, tz - h * 5, seed + 2145) < mossChance
          ? BlockId.MossySpruceLog
          : BlockId.SpruceLog;
      };

      if (inThisChunk) {
        if (blocks[localIdx(tlx, ty + 1, tlz)] === BlockId.SnowLayer) {
          blocks[localIdx(tlx, ty + 1, tlz)] = BlockId.Air;
        }
        for (let h = 1; h <= effTrunkH; h++) {
          blocks[localIdx(tlx, ty + h, tlz)] = isSpruce
            ? pickSpruceLogAtY(h)
            : primaryLogBlock;
        }
      }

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
          const bIdx = localIdx(wx - startX, wy, wz - startZ);
          if (blocks[bIdx] === BlockId.Air) {
            blocks[bIdx] = BlockId.WastelandLog;
          }
        };
        const bCount = 3 + Math.floor(hash2D(tx, tz, seed + 1277) * 2);
        const startDir = Math.floor(hash2D(tx + 3, tz - 5, seed + 1278) * 4);
        for (let bi = 0; bi < bCount; bi++) {
          const dirIdx = (startDir + bi) % 4;
          const [bdx, bdz] = branchDirs[dirIdx];
          const baseBy = ty + Math.max(2, effTrunkH - (bi % 2));
          setWlInChunk(tx + bdx, baseBy, tz + bdz);
          if (hash2D(tx + bi * 7, tz - bi * 3, seed + 1279) < 0.72) {
            setWlInChunk(tx + bdx, baseBy + 1, tz + bdz);
            setWlInChunk(tx + bdx * 2, baseBy + 1, tz + bdz * 2);
          }
        }
        const [topDx, topDz] = branchDirs[(startDir + 1) % 4];
        setWlInChunk(tx + topDx, ty + effTrunkH, tz + topDz);
        setWlInChunk(tx + topDx, ty + effTrunkH + 1, tz + topDz);
      } else if (isPine) {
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
          const idx = localIdx(wx - startX, wy, wz - startZ);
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
          const idx = localIdx(wx - startX, wy, wz - startZ);
          if (blocks[idx] === BlockId.Air || blocks[idx] === BlockId.SnowLayer) {
            blocks[idx] = BlockId.SpruceLeaves;
          }
        };
        const startCrownY = ty + 2 + (isTundraTree ? 1 : 0);
        const topY = ty + effTrunkH;
        for (let ly = startCrownY; ly <= topY + 2; ly++) {
          const distFromApex = topY + 2 - ly;
          let rad = 0;
          if (distFromApex === 0) rad = 0;
          else if (distFromApex <= 2) rad = 1;
          else if (distFromApex % 2 === 1) rad = distFromApex >= 5 ? 3 : 2;
          else rad = isTaigaTree && distFromApex >= 4 ? 2 : 1;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (dx === 0 && dz === 0 && ly <= topY) continue;
              if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad >= 2) continue;
              if (rad === 3 && Math.abs(dx) + Math.abs(dz) > (isTaigaTree ? 4 : 3)) continue;
              setSpruceLeaf(tx + dx, ly, tz + dz);
            }
          }
        }
      } else {
        const crownBase = ty + trunkH - 1;
        for (let dy = 0; dy <= 3; dy++) {
          const rad = dy === 3 ? 1 : 2;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (dx === 0 && dz === 0 && dy <= 1) continue;
              if (
                Math.abs(dx) === rad &&
                Math.abs(dz) === rad &&
                (dy === 0 || hash2D(tx + dx, tz + dz + dy, seed + 711) < 0.6)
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
              const idx = localIdx(llx, ly, llz);
              if (blocks[idx] === BlockId.Air) {
                blocks[idx] = leafBlock;
              }
            }
          }
        }
      }
    }
  }

  // 4a. Coastal Palms
  for (let px = startX - 4; px < startX + CHUNK_SIZE + 4; px++) {
    for (let pz = startZ - 4; pz < startZ + CHUNK_SIZE + 4; pz++) {
      const palm = isPalmTrunkAt(px, pz, seed);
      if (!palm) continue;
      const plx = px - startX;
      const plz = pz - startZ;
      const base =
        plx >= 0 && plx < CHUNK_SIZE && plz >= 0 && plz < CHUNK_SIZE
          ? colBaseCache[plx + plz * CHUNK_SIZE]
          : getBaseSurfaceTop(px, pz, seed, rawTerrainHeightCache);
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
        const idx = localIdx(lx, wy, lz);
        if (blocks[idx] === BlockId.Air) blocks[idx] = id;
      };

      for (let h = 1; h <= height; h++) {
        const shift = h >= Math.floor(height * 0.72) ? 2 : h >= Math.floor(height * 0.4) ? 1 : 0;
        setInChunkIfAir(px + leanX * shift, ty + h, pz + leanZ * shift, BlockId.PalmLog);
      }

      const topX = px + leanX * 2;
      const topZ = pz + leanZ * 2;
      const topY = ty + height;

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
      for (const [ddx, ddz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        setInChunkIfAir(topX + ddx, topY + 1, topZ + ddz, BlockId.PalmLeaves);
      }

      const cocoCount = Math.floor(hash2D(px, pz, seed + 779) * 3);
      const cocoOffsets: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (let c = 0; c < cocoCount; c++) {
        const pick = (Math.floor(hash2D(px + c * 5, pz - c * 7, seed + 781) * 4) + c) % 4;
        const [cdx, cdz] = cocoOffsets[pick];
        setInChunkIfAir(topX + cdx, topY, topZ + cdz, BlockId.CoconutCluster);
      }
    }
  }

  // 4b. Fallen Trees
  const FALLEN_CELL = 18;
  const minFCX = Math.floor((startX - 6) / FALLEN_CELL);
  const maxFCX = Math.floor((startX + CHUNK_SIZE + 6) / FALLEN_CELL);
  const minFCZ = Math.floor((startZ - 6) / FALLEN_CELL);
  const maxFCZ = Math.floor((startZ + CHUNK_SIZE + 6) / FALLEN_CELL);
  for (let fcx = minFCX; fcx <= maxFCX; fcx++) {
    for (let fcz = minFCZ; fcz <= maxFCZ; fcz++) {
      if (hash2D(fcx, fcz, seed + 751) >= 0.48) continue;
      const fx = fcx * FALLEN_CELL + 3 + Math.floor(hash2D(fcx, fcz, seed + 752) * (FALLEN_CELL - 8));
      const fz = fcz * FALLEN_CELL + 3 + Math.floor(hash2D(fcx, fcz, seed + 753) * (FALLEN_CELL - 8));

      const flx = fx - startX;
      const flz = fz - startZ;
      const baseOrigin =
        flx >= 0 && flx < CHUNK_SIZE && flz >= 0 && flz < CHUNK_SIZE
          ? colBaseCache[flx + flz * CHUNK_SIZE]
          : getBaseSurfaceTop(fx, fz, seed, rawTerrainHeightCache);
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

      const alongX = hash2D(fcx, fcz, seed + 754) < 0.5;
      const dxStep = alongX ? 1 : 0;
      const dzStep = alongX ? 0 : 1;
      const len = 3 + Math.floor(hash2D(fcx, fcz, seed + 755) * 3);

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
        if (isTreeTrunkAt(wx, wz, seed) > 0) {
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
            : getBaseSurfaceTop(wx, wz, seed, rawTerrainHeightCache);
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

      for (const sc of spanCols) {
        if (
          sc.wx >= startX &&
          sc.wx < startX + CHUNK_SIZE &&
          sc.wz >= startZ &&
          sc.wz < startZ + CHUNK_SIZE
        ) {
          const lx = sc.wx - startX;
          const lz = sc.wz - startZ;
          const ground = blocks[localIdx(lx, sc.ty, lz)];
          if (
            ground === BlockId.Turf ||
            ground === BlockId.InfectedTurf ||
            ground === BlockId.TaigaTurf ||
            ground === BlockId.TundraTurf
          ) {
            const isTaigaLog = ground === BlockId.TaigaTurf;
            const isTundraLog = ground === BlockId.TundraTurf;
            const isInfLog = ground === BlockId.InfectedTurf;
            const mossyFall = isTaigaLog && hash2D(sc.wx, sc.wz, seed + 2161) < 0.62;
            const logId = isInfLog
              ? alongX
                ? BlockId.InfectedWoodLogX
                : BlockId.InfectedWoodLogZ
              : isTaigaLog || isTundraLog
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
            const idx = localIdx(lx, sc.ty + 1, lz);
            const cur = blocks[idx];
            if (cur === BlockId.Air || cur === BlockId.SnowLayer) {
              blocks[idx] = logId;
            }
            const mx = sc.wx + (alongX ? 0 : 1);
            const mz = sc.wz + (alongX ? 1 : 0);
            if (
              mx >= startX &&
              mx < startX + CHUNK_SIZE &&
              mz >= startZ &&
              mz < startZ + CHUNK_SIZE &&
              hash2D(mx, mz, seed + 759) < 0.28
            ) {
              const mlx = mx - startX;
              const mlz = mz - startZ;
              const mTy = surfaceTop[mlx + mlz * CHUNK_SIZE];
              const mGround = blocks[localIdx(mlx, mTy, mlz)];
              if (
                (mGround === BlockId.Turf ||
                  mGround === BlockId.InfectedTurf ||
                  mGround === BlockId.TaigaTurf) &&
                blocks[localIdx(mlx, mTy + 1, mlz)] === BlockId.Air
              ) {
                const taigaPoison =
                  mGround === BlockId.TaigaTurf && hash2D(mx + 3, mz - 3, seed + 762) < 0.42;
                blocks[localIdx(mlx, mTy + 1, mlz)] =
                  mGround === BlockId.InfectedTurf
                    ? BlockId.InfectedMushroom
                    : sc.wasteland || taigaPoison
                    ? BlockId.PoisonMushroom
                    : BlockId.EdibleMushroom;
              }
            }
          }
        }
      }

      if (hash2D(fcx, fcz, seed + 756) < 0.45) {
        const sx = fx - dxStep * 2;
        const sz = fz - dzStep * 2;
        if (
          sx >= startX &&
          sx < startX + CHUNK_SIZE &&
          sz >= startZ &&
          sz < startZ + CHUNK_SIZE &&
          isTreeTrunkAt(sx, sz, seed) === 0
        ) {
          const sLx = sx - startX;
          const sLz = sz - startZ;
          const sTy = surfaceTop[sLx + sLz * CHUNK_SIZE];
          const sGround = blocks[localIdx(sLx, sTy, sLz)];
          if (
            (sGround === BlockId.Turf ||
              sGround === BlockId.InfectedTurf ||
              sGround === BlockId.TaigaTurf ||
              sGround === BlockId.TundraTurf) &&
            (blocks[localIdx(sLx, sTy + 1, sLz)] === BlockId.Air ||
              blocks[localIdx(sLx, sTy + 1, sLz)] === BlockId.SnowLayer)
          ) {
            blocks[localIdx(sLx, sTy + 1, sLz)] =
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

  // 5. Surface Flora
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const x = startX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = startZ + lz;
      const ty = surfaceTop[lx + lz * CHUNK_SIZE];
      const topGround = blocks[localIdx(lx, ty, lz)];
      if (
        topGround !== BlockId.Turf &&
        topGround !== BlockId.TaigaTurf &&
        topGround !== BlockId.TundraTurf &&
        topGround !== BlockId.InfectedTurf &&
        topGround !== BlockId.Sand &&
        topGround !== BlockId.RedSand &&
        topGround !== BlockId.Mud
      ) {
        continue;
      }
      const aboveCur = blocks[localIdx(lx, ty + 1, lz)];
      if (aboveCur !== BlockId.Air && aboveCur !== BlockId.SnowLayer) continue;

      const r = hash2D(x, z, seed + 801);
      const grassPatch = valueNoise2D(x * 0.13, z * 0.13, seed + 809);
      const archHit = topGround !== BlockId.InfectedTurf ? computeArchipelagoAt(x, z, seed) : null;

      if (topGround === BlockId.RedSand) {
        const rdHit = computeRedDesertBiomeAt(x, z, seed);
        const rtHere = getRTTownInfluenceAt(x, z, seed);
        if (rdHit.inBiome && (!rtHere || rtHere.dist > 36)) {
          if (r < 0.015) {
            blocks[localIdx(lx, ty + 1, lz)] = BlockId.Succulent;
          } else if (r < 0.031) {
            blocks[localIdx(lx, ty + 1, lz)] = BlockId.DryGrass;
          } else if (r < 0.036) {
            blocks[localIdx(lx, ty + 1, lz)] = BlockId.ThornyBush;
          }
        }
        continue;
      }

      if (topGround === BlockId.Sand) {
        const desertHit = computeDesertBiomeAt(x, z, seed);
        if (desertHit.inBiome && !getSlumInfluenceAt(x, z, seed) && !getCampInfluenceAt(x, z, seed)) {
          if (desertHit.factor < 0.44) {
            const thornCluster = valueNoise2D(x * 0.145, z * 0.145, seed + 2391);
            if (thornCluster > 0.62 && hash2D(x, z, seed + 2392) < 0.34) {
              blocks[localIdx(lx, ty + 1, lz)] = BlockId.ThornyBush;
              continue;
            }
          }
          const cCell = 10;
          const cgx = Math.floor(x / cCell);
          const cgz = Math.floor(z / cCell);
          const cox = cgx * cCell + 2 + Math.floor(hash2D(cgx, cgz, seed + 2371) * 6);
          const coz = cgz * cCell + 2 + Math.floor(hash2D(cgx, cgz, seed + 2372) * 6);
          if (x === cox && z === coz && hash2D(cgx, cgz, seed + 2373) < 0.36) {
            let flatBase = true;
            for (const [sdx, sdz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
              const nSurf = getBaseSurfaceTop(x + sdx, z + sdz, seed, rawTerrainHeightCache);
              if (nSurf.isPondWater || Math.abs(nSurf.turfY - ty) > 1) {
                flatBase = false;
                break;
              }
            }
            if (flatBase) {
              const cHeight = 2 + (hash2D(cgx, cgz, seed + 2374) < 0.45 ? 1 : 0);
              for (let ch = 1; ch <= cHeight; ch++) {
                if (ty + ch < WORLD_HEIGHT - 1) {
                  blocks[localIdx(lx, ty + ch, lz)] = BlockId.Cactus;
                }
              }
              if (
                ty + cHeight + 1 < WORLD_HEIGHT - 1 &&
                hash2D(cgx, cgz, seed + 2375) < 0.44
              ) {
                blocks[localIdx(lx, ty + cHeight + 1, lz)] = BlockId.CactusFruit;
              }
            }
          }
        } else if (archHit?.inArchipelago && !archHit.isAltarPad && r < 0.036) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
        } else if (!desertHit.inBiome && r < 0.0022 && hash2D(x + 7, z - 3, seed + 811) < 0.45) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
        }
        continue;
      }

      const campInfHere = getCampInfluenceAt(x, z, seed);
      const slumInfHere = getSlumInfluenceAt(x, z, seed);
      const insideCampPad = campInfHere !== null && campInfHere.dist <= 6.8;
      const insideSlumPad = slumInfHere !== null && slumInfHere.dist <= 16.0;

      if (topGround === BlockId.TundraTurf) {
        if (!insideCampPad && aboveCur === BlockId.Air) {
          if (r < 0.0085) {
            blocks[localIdx(lx, ty + 1, lz)] =
              hash2D(x, z, seed + 2401) < 0.5
                ? BlockId.FrostBell
                : BlockId.ArcticCotton;
          } else if (r < 0.044) {
            blocks[localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
          }
        }
        continue;
      }

      if (topGround === BlockId.TaigaTurf) {
        if (insideCampPad) {
          if (r < 0.09) blocks[localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
          continue;
        }
        const bbCluster = valueNoise2D(x * 0.14, z * 0.14, seed + 2191);
        if (
          !campInfHere &&
          bbCluster > 0.6 &&
          hash2D(x, z, seed + 2192) < 0.36
        ) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.BlackberryBushRipe;
        } else if (r < 0.0022) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.BerryBushRipe;
        } else if (r < 0.0068) {
          const isPoison = hash2D(x, z, seed + 2194) < 0.45;
          blocks[localIdx(lx, ty + 1, lz)] = isPoison
            ? BlockId.PoisonMushroom
            : BlockId.EdibleMushroom;
        } else if (r < 0.0175) {
          blocks[localIdx(lx, ty + 1, lz)] =
            hash2D(x, z, seed + 2402) < 0.52
              ? BlockId.TaigaFireweed
              : BlockId.BorealSnowdrop;
        } else if (r < 0.19 + grassPatch * 0.1) {
          const isLong =
            hash2D(x, z, seed + 803) < 0.22 &&
            blocks[localIdx(lx, ty + 2, lz)] === BlockId.Air;
          blocks[localIdx(lx, ty + 1, lz)] = isLong
            ? BlockId.LongGrass
            : BlockId.TallGrass;
        }
        continue;
      }

      if (topGround === BlockId.InfectedTurf) {
        if (r < 0.005) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.InfectedMushroom;
        } else if (r < 0.0185) {
          blocks[localIdx(lx, ty + 1, lz)] =
            hash2D(x, z, seed + 2403) < 0.52
              ? BlockId.InfectedOrchid
              : BlockId.SporeLily;
        } else if (r < 0.18 + grassPatch * 0.09) {
          const isLong =
            hash2D(x, z, seed + 803) < 0.26 &&
            blocks[localIdx(lx, ty + 2, lz)] === BlockId.Air;
          blocks[localIdx(lx, ty + 1, lz)] = isLong
            ? BlockId.LongGrass
            : BlockId.TallGrass;
        }
      } else if (computeWastelandBiomeAt(x, z, seed).inBiome) {
        const thornCluster = valueNoise2D(x * 0.145, z * 0.145, seed + 1291);
        if (
          !slumInfHere &&
          !campInfHere &&
          thornCluster > 0.61 &&
          hash2D(x, z, seed + 1292) < 0.44
        ) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.ThornyBush;
        } else if (topGround === BlockId.Turf && r < 0.0075 && !slumInfHere && !insideCampPad) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.PoisonMushroom;
        } else if (
          topGround === BlockId.Turf &&
          !insideSlumPad &&
          (!insideCampPad ? r < 0.24 + grassPatch * 0.1 : r < 0.11)
        ) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.DryGrass;
        }
      } else if (topGround !== BlockId.Mud) {
        if (insideCampPad) {
          if (r < 0.1) blocks[localIdx(lx, ty + 1, lz)] = BlockId.TallGrass;
        } else if (archHit?.inArchipelago && !archHit.isAltarPad && r < 0.028) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.AloeBush;
        } else if (!archHit?.inArchipelago && r < 0.0024) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.BerryBushRipe;
        } else if (r < 0.0038) {
          const isPoison = hash2D(x, z, seed + 802) < 0.35;
          blocks[localIdx(lx, ty + 1, lz)] = isPoison
            ? BlockId.PoisonMushroom
            : BlockId.EdibleMushroom;
        } else if (r < 0.018) {
          blocks[localIdx(lx, ty + 1, lz)] = BlockId.WildFlower;
        } else if (r < 0.22 + grassPatch * 0.11) {
          const isLong =
            hash2D(x, z, seed + 803) < 0.25 &&
            blocks[localIdx(lx, ty + 2, lz)] === BlockId.Air;
          blocks[localIdx(lx, ty + 1, lz)] = isLong
            ? BlockId.LongGrass
            : BlockId.TallGrass;
        }
      }
    }
  }

  // 5b. Sunken Ships
  const shipCellX = Math.floor((startX + 8) / SUNKEN_SHIP_CELL);
  const shipCellZ = Math.floor((startZ + 8) / SUNKEN_SHIP_CELL);
  for (let dxC = -1; dxC <= 1; dxC++) {
    for (let dzC = -1; dzC <= 1; dzC++) {
      const ship = getSunkenShipCandidate(shipCellX + dxC, shipCellZ + dzC, seed);
      if (!ship) continue;
      if (Math.abs(startX + 8 - ship.cx) > 26 || Math.abs(startZ + 8 - ship.cz) > 26) continue;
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
        const idx = localIdx(lx, wy, lz);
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

          if (ship.variant === 'no_bow' && u > Math.floor(halfL * 0.2)) {
            if (u <= Math.floor(halfL * 0.45) && absV <= 1 && hash2D(wx, wz, seed + 3531) < 0.45) {
              setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
            }
            continue;
          }
          if (ship.variant === 'half_ship' && u > 1) {
            if (u <= 3 && v <= 0 && hash2D(wx, wz, seed + 3532) < 0.35) {
              setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
            }
            continue;
          }

          const isOuterWall = u <= halfL && (absV === effHalfW || u === -halfL);
          const inCabin = u <= -halfL + 4;

          if (u <= halfL) {
            setShipBlock(wx, ship.floorY, wz, BlockId.WoodLog, 0);
            const hullDamage =
              ship.variant !== 'intact' && !isChestSupport(u, 1, v) && hash2D(wx, wz, seed + 3533) < 0.14;
            if (!hullDamage) {
              setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
            }
            if (isOuterWall) {
              const rotHole = ship.variant !== 'intact' && hash2D(wx + 2, wz - 3, seed + 3534) < 0.22;
              if (!rotHole) {
                setShipBlock(wx, ship.floorY + 2, wz, logAlongHull, 0);
              }
              if (inCabin || hash2D(wx, wz, seed + 3535) < (ship.variant === 'intact' ? 0.92 : 0.6)) {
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
            if (inCabin && !isOuterWall && ship.floorY + 5 < WATER_LEVEL) {
              setShipBlock(wx, ship.floorY + 5, wz, BlockId.Planks, 0);
            }
            if (isChestCell(u, 2, v)) {
              setShipBlock(wx, ship.floorY + 1, wz, BlockId.Planks, 0);
              setShipBlock(wx, ship.floorY + 2, wz, BlockId.Chest, 0);
            }
          } else {
            if (ship.variant === 'intact') {
              setShipBlock(wx, ship.floorY + 3 + (u - halfL), wz, logAlongHull, 0);
            }
          }
        }
      }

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

      for (let u = -halfL - 2; u <= halfL + 3; u++) {
        for (let v = -halfB - 2; v <= halfB + 2; v++) {
          const [wx, wz] = toWorld(u, v);
          if (wx < startX || wx >= startX + CHUNK_SIZE || wz < startZ || wz >= startZ + CHUNK_SIZE) {
            continue;
          }
          const lx = wx - startX;
          const lz = wz - startZ;
          if (hash2D(wx + 31, wz - 17, seed + 3541) >= 0.42) continue;
          for (let y = ship.floorY + 1; y <= Math.min(WATER_LEVEL - 1, ship.floorY + 7); y++) {
            const bBelow = blocks[localIdx(lx, y - 1, lz)];
            const bHere = blocks[localIdx(lx, y, lz)];
            if (
              bHere === BlockId.Water &&
              (bBelow === BlockId.Planks ||
                bBelow === BlockId.WoodLog ||
                bBelow === BlockId.WoodLogX ||
                bBelow === BlockId.WoodLogZ ||
                bBelow === BlockId.Sand)
            ) {
              const swH = 1 + (hash2D(wx - 7, wz + 13, seed + 3542) < 0.45 ? 1 : 0);
              for (let s = 0; s < swH && y + s < WATER_LEVEL; s++) {
                if (blocks[localIdx(lx, y + s, lz)] === BlockId.Water) {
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

  // 5c. Octopus Altars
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
      const octo = getOctopusAltarCandidate(octoCellX + dxC, octoCellZ + dzC, seed);
      if (!octo) continue;
      if (Math.abs(startX + 8 - octo.ax) > 20 || Math.abs(startZ + 8 - octo.az) > 20) continue;
      octopusAltarSites.push([octo.ax + 0.5, octo.eggY, octo.az + 0.5]);

      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wz = startZ + lz;
          const d = Math.hypot(wx - octo.ax, wz - octo.az);
          if (d > 8.5) continue;
          for (let y = Math.min(octo.floorY, 140); y < octo.floorY; y++) {
            const idx = localIdx(lx, y, lz);
            if (blocks[idx] === BlockId.Water || blocks[idx] === BlockId.Air) {
              blocks[idx] = BlockId.Sand;
              waterLevels[idx] = 0;
            }
          }
          blocks[localIdx(lx, octo.floorY, lz)] = d <= 2.4 ? BlockId.Cobblestone : BlockId.Sand;
          waterLevels[localIdx(lx, octo.floorY, lz)] = 0;
          for (let y = octo.floorY + 1; y < WATER_LEVEL; y++) {
            const idx = localIdx(lx, y, lz);
            blocks[idx] = BlockId.Water;
            waterLevels[idx] = 8;
          }
        }
      }

      if (
        octo.ax >= startX &&
        octo.ax < startX + CHUNK_SIZE &&
        octo.az >= startZ &&
        octo.az < startZ + CHUNK_SIZE
      ) {
        const nlx = octo.ax - startX;
        const nlz = octo.az - startZ;
        const nestIdx = localIdx(nlx, octo.floorY + 1, nlz);
        blocks[nestIdx] = BlockId.OctopusNest;
        waterLevels[nestIdx] = 0;
        if (!spentAltars.has(octo.key)) {
          const eggIdx = localIdx(nlx, octo.eggY, nlz);
          blocks[eggIdx] = BlockId.OctopusEgg;
          waterLevels[eggIdx] = 8;
        }
      }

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
          const pIdx = localIdx(plx, octo.floorY + h, plz);
          blocks[pIdx] = BlockId.OctopusAltarPillar;
          waterLevels[pIdx] = 0;
        }
      }
    }
  }

  let wasModifiedByPlayer = false;
  if (chunkMods) {
    for (const [mIdx, packed] of chunkMods) {
      wasModifiedByPlayer = true;
      const rawBlockId = packed & 0xff;
      const bId = (rawBlockId === 19 ? BlockId.DriedBrick : rawBlockId) as BlockId;
      const wl = (packed >> 8) & 0x0f;
      blocks[mIdx] = bId;
      waterLevels[mIdx] = bId === BlockId.Water ? 8 : bId === BlockId.FlowingWater ? wl : 0;
    }
  }

  // 6. Compute per-column topSkyBlock and track chunk maxY
  let chunkMaxY = 160;
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      let topY = 0;
      let colMaxFound = false;
      for (let y = WORLD_HEIGHT - 1; y >= 1; y--) {
        const b = blocks[localIdx(lx, y, lz)] as BlockId;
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

  return {
    cx,
    cz,
    blocks,
    waterLevels,
    topSkyBlock,
    surfaceTop,
    minY: Math.max(4, Math.min(128, lowestCarvedY - 3)),
    maxY: Math.min(WORLD_HEIGHT, chunkMaxY + 1),
    modifiedByPlayer: wasModifiedByPlayer,
    caveSites,
    altarSites,
    archipelagoSites,
    octopusAltarSites,
  };
}
