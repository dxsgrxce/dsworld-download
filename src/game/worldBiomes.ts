import {
  CHUNK_SIZE,
  WATER_LEVEL,
  WORLD_BOUND_LIMIT,
  hash2D,
  smoothstep,
  valueNoise2D,
} from './worldNoise';

export interface SettlementCampCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
}

export const WASTELAND_CELL_SIZE = 360;
export const TAIGA_CELL_SIZE = 520;
export const TUNDRA_CELL_SIZE = 540;
export const DESERT_CELL_SIZE = 460;
export const CAMP_CELL_SIZE = 192;
export const WASTELAND_EXTRA_CAMP_CELL = 160;
export const SUNKEN_SHIP_CELL = 210;
export const OCTOPUS_ALTAR_CELL = 250;

export interface RTTownCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
}

export interface AbandonedMineBranch {
  startX: number;
  startZ: number;
  dirX: number;
  dirZ: number;
  length: number;
}

export interface AbandonedMineCandidate {
  rcx: number;
  rcz: number;
  key: string;
  ex: number;
  ez: number;
  floorY: number;
  dirX: number;
  dirZ: number;
  length: number;
  branches: AbandonedMineBranch[];
  minecarts: { x: number; y: number; z: number; yaw: number; lootSeed: number }[];
}

export interface SlumTownCandidate {
  rcx: number;
  rcz: number;
  key: string;
  cx: number;
  cz: number;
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

export interface ArchipelagoHitInfo {
  contBoost: number;
  inArchipelago: boolean;
  isAltarPad: boolean;
  isAltarCenter: boolean;
  altarCenter: { ax: number; az: number } | null;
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

export interface OctopusAltarCandidate {
  rcx: number;
  rcz: number;
  key: string;
  ax: number;
  az: number;
  floorY: number;
  eggY: number;
}

export type CaveVariant = 'winding_tunnel' | 'deep_chasm' | 'lush_grotto' | 'branching_mine';

export interface CaveSpec {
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

export interface BaseSurfaceTop {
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
  redDesert: boolean;
  redDesertFactor: number;
  isAltarDais: boolean;
  isAltarCenter: boolean;
  inCampClearing: boolean;
  inSlumClearing: boolean;
  inRtClearing: boolean;
  inArchipelago: boolean;
  isCrabAltarPad: boolean;
  isCrabAltarCenter: boolean;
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

export function computeWastelandBiomeAt(
  x: number,
  z: number,
  seed: number,
): {
  inBiome: boolean;
  factor: number;
} {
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

export function computeTaigaBiomeAt(
  x: number,
  z: number,
  seed: number,
  margin = 0,
): {
  inBiome: boolean;
  factor: number;
} {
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
      const rad = isOriginDesert ? 158 : 134 + hash2D(rcx, rcz, seed + 2304) * 46;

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

  const finalFactor = bestFactor * coldMask;
  return { inBiome: finalFactor > 0.24, factor: finalFactor };
}

export function computeRedDesertBiomeAt(
  x: number,
  z: number,
  seed: number,
): {
  inBiome: boolean;
  factor: number;
} {
  // CRITICAL BORDER INVARIANT: RedDesert may ONLY border normal Desert (never forest, wasteland, infected, taiga, tundra)
  const desertRaw = computeDesertBiomeAt(x, z, seed);
  if (desertRaw.factor < 0.44) {
    return { inBiome: false, factor: 0 };
  }
  const desertEnvelope = smoothstep(Math.max(0, Math.min(1, (desertRaw.factor - 0.44) / 0.22)));

  // Extra buffer away from Infected & Wasteland so normal Desert always separates them cleanly
  const infBuf = Math.max(
    computeInfectedBiomeAt(x, z, seed).factor,
    computeInfectedBiomeAt(x + 38, z, seed).factor,
    computeInfectedBiomeAt(x - 38, z, seed).factor,
    computeInfectedBiomeAt(x, z + 38, seed).factor,
    computeInfectedBiomeAt(x, z - 38, seed).factor,
  );
  const wlBuf = Math.max(
    computeWastelandBiomeAt(x, z, seed).factor,
    computeWastelandBiomeAt(x + 38, z, seed).factor,
    computeWastelandBiomeAt(x - 38, z, seed).factor,
    computeWastelandBiomeAt(x, z + 38, seed).factor,
    computeWastelandBiomeAt(x, z - 38, seed).factor,
  );
  const nonDesertNear = Math.max(infBuf, wlBuf);
  if (nonDesertNear >= 0.22) {
    return { inBiome: false, factor: 0 };
  }
  const safeMask = 1 - smoothstep(Math.max(0, Math.min(1, nonDesertNear / 0.22)));

  const CELL = DESERT_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let bestCore = 0;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = cellX + dx;
      const rcz = cellZ + dz;
      const isOriginDesert = rcx === -1 && rcz === -1;
      const hasDesert = isOriginDesert || hash2D(rcx, rcz, seed + 2301) < 0.58;
      if (!hasDesert) continue;
      if (!isOriginDesert && hash2D(rcx, rcz, seed + 2501) >= 0.78) continue;

      const dbx = isOriginDesert
        ? -280
        : rcx * CELL + 110 + hash2D(rcx, rcz, seed + 2302) * (CELL - 220);
      const dbz = isOriginDesert
        ? -115
        : rcz * CELL + 110 + hash2D(rcx, rcz, seed + 2303) * (CELL - 220);
      const dRad = isOriginDesert ? 158 : 134 + hash2D(rcx, rcz, seed + 2304) * 46;

      // Concentric (slightly shifted) inside Desert core so Desert always forms a full outer border ring
      const offX = (hash2D(rcx, rcz, seed + 2502) - 0.5) * 18;
      const offZ = (hash2D(rcx, rcz, seed + 2503) - 0.5) * 18;
      const bx = dbx + offX;
      const bz = dbz + offZ;
      const rad = dRad * 0.56;

      const edgeJitter =
        (valueNoise2D(x * 0.033, z * 0.033, seed + 2506) - 0.5) * 10 +
        (valueNoise2D(x * 0.1, z * 0.1, seed + 2507) - 0.5) * 4;
      const d = Math.hypot(x - bx, z - bz) + edgeJitter;
      if (d < rad) {
        const factor = Math.max(0, Math.min(1, (rad - d) / 22));
        if (factor > bestCore) bestCore = factor;
      }
    }
  }

  const finalFactor = bestCore * desertEnvelope * safeMask;
  return { inBiome: finalFactor > 0.24, factor: finalFactor };
}

const _rtTownCache = new Map<string, RTTownCandidate | null>();

export function getRTTownCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): RTTownCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _rtTownCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const isOriginDesert = rcx === -1 && rcz === -1;
  const hasDesert = isOriginDesert || hash2D(rcx, rcz, seed + 2301) < 0.58;
  const hasRed = isOriginDesert || hash2D(rcx, rcz, seed + 2501) < 0.78;
  const hasRT = isOriginDesert || hash2D(rcx, rcz, seed + 2601) < 0.82;
  if (!hasDesert || !hasRed || !hasRT) {
    if (_rtTownCache.size > 2048) _rtTownCache.clear();
    _rtTownCache.set(cacheKey, null);
    return null;
  }

  const CELL = DESERT_CELL_SIZE;
  const dbx = isOriginDesert
    ? -280
    : rcx * CELL + 110 + hash2D(rcx, rcz, seed + 2302) * (CELL - 220);
  const dbz = isOriginDesert
    ? -115
    : rcz * CELL + 110 + hash2D(rcx, rcz, seed + 2303) * (CELL - 220);
  const bx = Math.round(dbx + (hash2D(rcx, rcz, seed + 2502) - 0.5) * 18);
  const bz = Math.round(dbz + (hash2D(rcx, rcz, seed + 2503) - 0.5) * 18);

  const offsets: [number, number][] = [
    [0, 0],
    [22, 16],
    [-22, -16],
    [26, -20],
    [-26, 20],
  ];

  let chosen: RTTownCandidate | null = null;
  for (const [ox, oz] of offsets) {
    const cx = bx + ox;
    const cz = bz + oz;
    if (
      Math.abs(cx) > WORLD_BOUND_LIMIT - 52 ||
      Math.abs(cz) > WORLD_BOUND_LIMIT - 52
    ) {
      continue;
    }
    if (computeRedDesertBiomeAt(cx, cz, seed).factor < 0.45) continue;
    let ok = true;
    for (const [px, pz] of [
      [0, 0],
      [28, 0],
      [-28, 0],
      [0, 28],
      [0, -28],
    ] as const) {
      const tx = cx + px;
      const tz = cz + pz;
      if (computeContinentAt(tx, tz, seed) < 0.365) {
        ok = false;
        break;
      }
      if (!computeDesertBiomeAt(tx, tz, seed).inBiome) {
        ok = false;
        break;
      }
    }
    if (ok) {
      chosen = { rcx, rcz, key: `rt:${rcx},${rcz}`, cx, cz };
      break;
    }
  }

  if (_rtTownCache.size > 2048) _rtTownCache.clear();
  _rtTownCache.set(cacheKey, chosen);
  return chosen;
}

const _abandonedMineCache = new Map<string, AbandonedMineCandidate | null>();

export function getAbandonedMineCandidate(
  rcx: number,
  rcz: number,
  seed: number,
): AbandonedMineCandidate | null {
  const cacheKey = `${seed}:${rcx},${rcz}`;
  const cached = _abandonedMineCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const isOriginDesert = rcx === -1 && rcz === -1;
  const hasDesert = isOriginDesert || hash2D(rcx, rcz, seed + 2301) < 0.58;
  const hasRed = isOriginDesert || hash2D(rcx, rcz, seed + 2501) < 0.78;
  const hasMine = isOriginDesert || hash2D(rcx, rcz, seed + 2701) < 0.88;
  if (!hasDesert || !hasRed || !hasMine) {
    if (_abandonedMineCache.size > 2048) _abandonedMineCache.clear();
    _abandonedMineCache.set(cacheKey, null);
    return null;
  }

  const CELL = DESERT_CELL_SIZE;
  const dbx = isOriginDesert
    ? -280
    : rcx * CELL + 110 + hash2D(rcx, rcz, seed + 2302) * (CELL - 220);
  const dbz = isOriginDesert
    ? -115
    : rcz * CELL + 110 + hash2D(rcx, rcz, seed + 2303) * (CELL - 220);
  const bx = Math.round(dbx + (hash2D(rcx, rcz, seed + 2502) - 0.5) * 18);
  const bz = Math.round(dbz + (hash2D(rcx, rcz, seed + 2503) - 0.5) * 18);
  const rt = getRTTownCandidate(rcx, rcz, seed);

  let chosen: AbandonedMineCandidate | null = null;
  const baseAng = hash2D(rcx, rcz, seed + 2702) * Math.PI * 2;
  for (let attempt = 0; attempt < 8; attempt++) {
    const ang = baseAng + (attempt / 8) * Math.PI * 2;
    const dist = 46 + (attempt % 2) * 14;
    const ex = Math.round(bx + Math.cos(ang) * dist);
    const ez = Math.round(bz + Math.sin(ang) * dist);
    if (
      Math.abs(ex) > WORLD_BOUND_LIMIT - 48 ||
      Math.abs(ez) > WORLD_BOUND_LIMIT - 48
    ) {
      continue;
    }
    if (rt && Math.hypot(ex - rt.cx, ez - rt.cz) < 60) continue;
    if (computeRedDesertBiomeAt(ex, ez, seed).factor < 0.36) continue;
    if (computeContinentAt(ex, ez, seed) < 0.37) continue;

    // Point tunnel inward toward the RedDesert mesa massif
    const inAng = Math.atan2(bz - ez, bx - ex) + (hash2D(rcx + attempt, rcz, seed + 2703) - 0.5) * 0.5;
    const dirX = Math.cos(inAng);
    const dirZ = Math.sin(inAng);
    const length = 34 + Math.floor(hash2D(rcx, rcz + attempt, seed + 2704) * 14);
    const floorY = 144 + Math.floor(hash2D(rcx * 3, rcz * 5, seed + 2705) * 6);

    const perpX = -dirZ;
    const perpZ = dirX;
    const b1Step = 14;
    const b2Step = 24;
    const branches: AbandonedMineBranch[] = [
      {
        startX: Math.round(ex + dirX * b1Step),
        startZ: Math.round(ez + dirZ * b1Step),
        dirX: perpX,
        dirZ: perpZ,
        length: 14,
      },
      {
        startX: Math.round(ex + dirX * b2Step),
        startZ: Math.round(ez + dirZ * b2Step),
        dirX: -perpX,
        dirZ: -perpZ,
        length: 16,
      },
    ];

    const yawMain = Math.atan2(dirX, dirZ);
    const yawB1 = Math.atan2(perpX, perpZ);
    const yawB2 = Math.atan2(-perpX, -perpZ);
    const minecarts: AbandonedMineCandidate['minecarts'] = [
      {
        x: Math.round(ex + dirX * 19) + 0.5,
        y: floorY + 1,
        z: Math.round(ez + dirZ * 19) + 0.5,
        yaw: yawMain,
        lootSeed: Math.floor(hash2D(rcx * 11, rcz * 13, seed + 2711) * 1e7),
      },
      {
        x: Math.round(branches[0].startX + perpX * 10) + 0.5,
        y: floorY + 1,
        z: Math.round(branches[0].startZ + perpZ * 10) + 0.5,
        yaw: yawB1,
        lootSeed: Math.floor(hash2D(rcx * 17, rcz * 19, seed + 2712) * 1e7),
      },
      {
        x: Math.round(branches[1].startX - perpX * 11) + 0.5,
        y: floorY + 1,
        z: Math.round(branches[1].startZ - perpZ * 11) + 0.5,
        yaw: yawB2,
        lootSeed: Math.floor(hash2D(rcx * 23, rcz * 29, seed + 2713) * 1e7),
      },
    ];

    chosen = {
      rcx,
      rcz,
      key: `mine:${rcx},${rcz}`,
      ex,
      ez,
      floorY,
      dirX,
      dirZ,
      length,
      branches,
      minecarts,
    };
    break;
  }

  if (_abandonedMineCache.size > 2048) _abandonedMineCache.clear();
  _abandonedMineCache.set(cacheKey, chosen);
  return chosen;
}

export function getRTTownInfluenceAt(
  x: number,
  z: number,
  seed: number,
): { cand: RTTownCandidate; dist: number } | null {
  const CELL = DESERT_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let best: { cand: RTTownCandidate; dist: number } | null = null;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getRTTownCandidate(cellX + dx, cellZ + dz, seed);
      if (!cand) continue;
      const d = Math.hypot(x - cand.cx, z - cand.cz);
      if (d <= 44.0 && (!best || d < best.dist)) {
        best = { cand, dist: d };
      }
    }
  }
  return best;
}

export function getAbandonedMinesOverlappingChunk(
  startX: number,
  startZ: number,
  seed: number,
): AbandonedMineCandidate[] {
  const CELL = DESERT_CELL_SIZE;
  const midX = startX + CHUNK_SIZE * 0.5;
  const midZ = startZ + CHUNK_SIZE * 0.5;
  const cellX = Math.floor(midX / CELL);
  const cellZ = Math.floor(midZ / CELL);
  const list: AbandonedMineCandidate[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getAbandonedMineCandidate(cellX + dx, cellZ + dz, seed);
      if (!cand) continue;
      if (Math.hypot(midX - cand.ex, midZ - cand.ez) <= cand.length + 34) {
        list.push(cand);
      }
    }
  }
  return list;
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
  let fallback: SlumTownCandidate | null = null;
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
    if (computeWastelandBiomeAt(cx, cz, seed).factor < 0.5) continue;
    let ok = true;
    let waterClear = true;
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
      if (
        computePondEdgeAt(tx, tz, seed) < 6.0 ||
        computeRiverEdgeAt(tx, tz, seed) < 6.5
      ) {
        waterClear = false;
      }
    }
    if (ok) {
      const cand: SlumTownCandidate = {
        rcx,
        rcz,
        key: `slum:${rcx},${rcz}`,
        cx,
        cz,
      };
      if (waterClear) {
        chosen = cand;
        break;
      }
      if (!fallback) fallback = cand;
    }
  }
  if (!chosen) chosen = fallback;

  if (_slumCandCache.size > 2048) _slumCandCache.clear();
  _slumCandCache.set(cacheKey, chosen);
  return chosen;
}

export function computeArchipelagoAt(
  x: number,
  z: number,
  seed: number,
): ArchipelagoHitInfo {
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
      const targetCont = 0.295 + smoothstep(t) * 0.082;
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
  const baseCont =
    valueNoise2D(wx * 0.0026, wz * 0.0026, seed + 101) * 0.72 +
    valueNoise2D(wx * 0.0085, wz * 0.0085, seed + 102) * 0.28;
  if (baseCont < 0.305) {
    const archBoost = computeArchipelagoAt(x, z, seed).contBoost;
    const islandCont = computeOceanIslandBoostAt(x, z, seed);
    const best = Math.max(archBoost, islandCont);
    if (best > baseCont) return best;
  }
  return baseCont;
}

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
  _spawnDist = 999,
): number {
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
  const h = Math.round(rawRolling + macroHill);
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
    const riverEdge = computeRiverEdgeAt(px, pz, seed);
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
  const seaShelf = Math.round(Math.pow(seaNorm, 0.9) * 16);
  return 149 - seaShelf + 5;
}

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
    const length = 13 + Math.floor(hash2D(rcx, rcz, seed + 3506) * 4);
    const beam = hash2D(rcx, rcz, seed + 3507) < 0.5 ? 5 : 7;
    const hasForeMast = hash2D(rcx, rcz, seed + 3508) < 0.55;
    const chestCount = 1 + Math.floor(hash2D(rcx, rcz, seed + 3509) * 4);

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

export function getPondInfoAt(x: number, z: number, seed: number): { dist: number } | null {
  const minDist = computePondEdgeAt(x, z, seed);
  return minDist < 24.0 ? { dist: minDist } : null;
}

export function getCampInfluenceAt(
  x: number,
  z: number,
  seed: number,
): { cx: number; cz: number; dist: number } | null {
  const CELL = CAMP_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let best: { cx: number; cz: number; dist: number } | null = null;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getSettlementCampCandidate(cellX + dx, cellZ + dz, seed);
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
      const cand = getWastelandExtraCampCandidate(wlCellX + dx, wlCellZ + dz, seed);
      if (!cand) continue;
      const d = Math.hypot(x - cand.cx, z - cand.cz);
      if (d <= 14.5 && (!best || d < best.dist)) {
        best = { cx: cand.cx, cz: cand.cz, dist: d };
      }
    }
  }
  return best;
}

export function getSlumInfluenceAt(
  x: number,
  z: number,
  seed: number,
): { cx: number; cz: number; dist: number } | null {
  const CELL = WASTELAND_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let best: { cx: number; cz: number; dist: number } | null = null;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getSlumTownCandidate(cellX + dx, cellZ + dz, seed);
      if (!cand) continue;
      const d = Math.hypot(x - cand.cx, z - cand.cz);
      if (d <= 32.0 && (!best || d < best.dist)) {
        best = { cx: cand.cx, cz: cand.cz, dist: d };
      }
    }
  }
  return best;
}

export function getTigerCaveInfluenceAt(
  x: number,
  z: number,
  seed: number,
): { cand: TigerCaveCandidate; dist: number } | null {
  const CELL = TUNDRA_CELL_SIZE;
  const cellX = Math.floor(x / CELL);
  const cellZ = Math.floor(z / CELL);
  let best: { cand: TigerCaveCandidate; dist: number } | null = null;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const cand = getTigerCaveCandidate(cellX + dx, cellZ + dz, seed);
      if (!cand) continue;
      const d = Math.hypot(x - cand.cx, z - cand.cz);
      if (d <= 12 && (!best || d < best.dist)) {
        best = { cand, dist: d };
      }
    }
  }
  return best;
}

export function buildCaveSpec(
  rcx: number,
  rcz: number,
  hx: number,
  hz: number,
  hr: number,
  isOriginCell: boolean,
  seed: number,
): CaveSpec {
  const variants: CaveVariant[] = [
    'winding_tunnel',
    'deep_chasm',
    'lush_grotto',
    'branching_mine',
  ];
  const variant: CaveVariant = isOriginCell
    ? 'lush_grotto'
    : variants[Math.floor(hash2D(rcx, rcz, seed + 414) * variants.length) % variants.length];

  const angle = isOriginCell
    ? Math.PI * 0.96
    : hash2D(rcx, rcz, seed + 406) * Math.PI * 2;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const ex = Math.round(hx - dirX * hr * 0.76);
  const ez = Math.round(hz - dirZ * hr * 0.76);

  const baseSteps = isOriginCell ? 44 : 32 + Math.floor(hash2D(rcx, rcz, seed + 407) * 30);
  const steps =
    variant === 'deep_chasm'
      ? baseSteps + 12
      : variant === 'branching_mine'
      ? baseSteps + 8
      : baseSteps;
  const depth =
    variant === 'deep_chasm'
      ? 26 + hash2D(rcx, rcz, seed + 408) * 14
      : variant === 'lush_grotto'
      ? 16 + hash2D(rcx, rcz, seed + 408) * 10
      : isOriginCell
      ? 18
      : 12 + hash2D(rcx, rcz, seed + 408) * 14;
  const freq = 0.14 + hash2D(rcx, rcz, seed + 409) * 0.22;
  const amp =
    variant === 'deep_chasm'
      ? 2.2 + hash2D(rcx, rcz, seed + 410) * 3.4
      : 1.8 + hash2D(rcx, rcz, seed + 410) * 3.6;
  const phase = hash2D(rcx, rcz, seed + 411) * Math.PI * 2;
  const chamberStep = Math.floor(steps * (0.45 + hash2D(rcx, rcz, seed + 412) * 0.35));
  const chamberBoost =
    variant === 'lush_grotto'
      ? 2.8 + hash2D(rcx, rcz, seed + 413) * 2.2
      : variant === 'deep_chasm'
      ? 2.2 + hash2D(rcx, rcz, seed + 413) * 2.0
      : 1.4 + hash2D(rcx, rcz, seed + 413) * 2.4;
  const branchStep = Math.floor(steps * (0.3 + hash2D(rcx, rcz, seed + 415) * 0.35));
  const branchSign = hash2D(rcx, rcz, seed + 416) < 0.5 ? 1 : -1;
  const branchAngle = angle + branchSign * (0.75 + hash2D(rcx, rcz, seed + 417) * 0.5);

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
    hasPool: variant === 'lush_grotto' || hash2D(rcx, rcz, seed + 418) < 0.3,
    mossRichness: variant === 'lush_grotto' ? 0.38 : 0.16,
  };
}

export function getCavesOverlappingChunk(startX: number, startZ: number, seed: number): CaveSpec[] {
  const CELL = 80;
  const midX = startX + CHUNK_SIZE * 0.5;
  const midZ = startZ + CHUNK_SIZE * 0.5;
  const cellX = Math.floor(midX / CELL);
  const cellZ = Math.floor(midZ / CELL);
  const caves: CaveSpec[] = [];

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
      const hr = isOriginCell ? 18 : 15 + hash2D(rcx, rcz, seed + 404) * 6;

      const spec = buildCaveSpec(rcx, rcz, hx, hz, hr, isOriginCell, seed);
      const maxReach = spec.steps * 0.95 + 22;
      if (Math.hypot(midX - spec.ex, midZ - spec.ez) <= maxReach) {
        caves.push(spec);
      }
    }
  }
  return caves;
}

export function isTreeTrunkAt(tx: number, tz: number, seed: number): number {
  const CELL = 5;
  const gx = Math.floor(tx / CELL);
  const gz = Math.floor(tz / CELL);
  const ox = gx * CELL + 1 + Math.floor(hash2D(gx, gz, seed + 701) * 3);
  const oz = gz * CELL + 1 + Math.floor(hash2D(gx, gz, seed + 702) * 3);
  if (tx !== ox || tz !== oz) return 0;

  if (hash2D(gx, gz, seed + 703) > 0.46) return 0;

  const camp = getCampInfluenceAt(tx, tz, seed);
  if (camp && camp.dist <= 13.5) return 0;
  const slum = getSlumInfluenceAt(tx, tz, seed);
  if (slum && slum.dist <= 30.0) return 0;
  const rt = getRTTownInfluenceAt(tx, tz, seed);
  if (rt && rt.dist <= 40.0) return 0;
  if (computeRedDesertBiomeAt(tx, tz, seed).factor > 0.08) return 0;

  const pond = getPondInfoAt(tx, tz, seed);
  if (pond && pond.dist < 5.5) return 0;

  const inf = computeInfectedBiomeAt(tx, tz, seed);
  if (inf.altarCenter) return 0;

  const tigerCave = getTigerCaveInfluenceAt(tx, tz, seed);
  if (tigerCave && tigerCave.dist <= 9.5) return 0;

  if (!inf.inBiome && computeTundraBiomeAt(tx, tz, seed).inBiome) {
    return 9 + Math.floor(hash2D(gx, gz, seed + 704) * 5);
  }
  if (!inf.inBiome && computeTaigaBiomeAt(tx, tz, seed).inBiome) {
    const isPine = hash2D(gx, gz, seed + 706) < 0.42;
    if (isPine) {
      return 13 + Math.floor(hash2D(gx, gz, seed + 707) * 6);
    }
    return 9 + Math.floor(hash2D(gx, gz, seed + 704) * 5);
  }

  return 5 + Math.floor(hash2D(gx, gz, seed + 704) * 3);
}

export function isPalmTrunkAt(
  tx: number,
  tz: number,
  seed: number,
): { height: number; leanX: number; leanZ: number } | null {
  const CELL = 9;
  const gx = Math.floor(tx / CELL);
  const gz = Math.floor(tz / CELL);
  const ox = gx * CELL + 2 + Math.floor(hash2D(gx, gz, seed + 771) * 5);
  const oz = gz * CELL + 2 + Math.floor(hash2D(gx, gz, seed + 772) * 5);
  if (tx !== ox || tz !== oz) return null;
  if (hash2D(gx, gz, seed + 773) > 0.56) return null;

  const camp = getCampInfluenceAt(tx, tz, seed);
  if (camp && camp.dist <= 13.5) return null;
  const slum = getSlumInfluenceAt(tx, tz, seed);
  if (slum && slum.dist <= 30.0) return null;
  if (computeRedDesertBiomeAt(tx, tz, seed).factor > 0.08) return null;

  const height = 5 + Math.floor(hash2D(gx, gz, seed + 774) * 3);
  const ang = hash2D(gx, gz, seed + 775) * Math.PI * 2;
  const leanX = Math.round(Math.cos(ang));
  const leanZ = Math.round(Math.sin(ang));
  return { height, leanX, leanZ };
}

export function getBaseSurfaceTop(
  x: number,
  z: number,
  seed: number,
  rawTerrainHeightCache?: Map<string, number>,
): BaseSurfaceTop {
  const n1 = valueNoise2D(x * 0.022, z * 0.022, seed + 1);
  const n2 = valueNoise2D(x * 0.058, z * 0.058, seed + 2);
  const n3 = valueNoise2D(x * 0.009, z * 0.009, seed + 3);
  const ridgeRaw = 1 - Math.abs(valueNoise2D(x * 0.014, z * 0.014, seed + 4) * 2 - 1);
  const rawRolling =
    (n1 - 0.28) * 8.2 +
    (n2 - 0.34) * 3.4 +
    (n3 - 0.32) * 9.5 +
    ridgeRaw * ridgeRaw * 6.8;

  const campInf = getCampInfluenceAt(x, z, seed);
  const slumInf = getSlumInfluenceAt(x, z, seed);
  const rtInf = getRTTownInfluenceAt(x, z, seed);
  const inCampClearing = campInf !== null && campInf.dist <= 13.5;
  const inSlumClearing = slumInf !== null && slumInf.dist <= 38.0;
  const inRtClearing = rtInf !== null && rtInf.dist <= 42.0;
  const anySettlementClearing = inCampClearing || inSlumClearing || inRtClearing;

  const archInfo = computeArchipelagoAt(x, z, seed);
  const inArchipelago = archInfo.inArchipelago;
  const isCrabAltarPad = archInfo.isAltarPad;
  const isCrabAltarCenter = archInfo.isAltarCenter;

  const continent = computeContinentAt(x, z, seed);
  const oceanCoastStart = 0.355;
  const oceanWaterStart = 0.305;
  const isOceanWater = continent < oceanWaterStart;
  const isOceanCoast = !isOceanWater && continent < oceanCoastStart;
  const contOverWater = Math.max(0, continent - oceanWaterStart);
  const oceanLandFlat = smoothstep(Math.max(0, Math.min(1, contOverWater / 0.16)));

  const infInfo = computeInfectedBiomeAt(x, z, seed);
  const tundraInfo = infInfo.inBiome
    ? { inBiome: false, factor: 0 }
    : computeTundraBiomeAt(x, z, seed);
  const taigaInfo =
    infInfo.inBiome || tundraInfo.inBiome
      ? { inBiome: false, factor: 0 }
      : computeTaigaBiomeAt(x, z, seed);
  const wastelandInfo =
    infInfo.inBiome || tundraInfo.inBiome || taigaInfo.inBiome
      ? { inBiome: false, factor: 0 }
      : computeWastelandBiomeAt(x, z, seed);
  const rawDesertInfo = computeDesertBiomeAt(x, z, seed);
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
  const rawRedDesertInfo =
    desertInfo.inBiome && !isOceanWater && !isOceanCoast && nonDesertBiomeFactor < 0.05
      ? computeRedDesertBiomeAt(x, z, seed)
      : { inBiome: false, factor: 0 };
  const redDesertTerrainFactor =
    rawRedDesertInfo.factor * smoothstep(Math.max(0, Math.min(1, (continent - 0.345) / 0.025)));
  const redDesertInfo = {
    inBiome: redDesertTerrainFactor > 0.24 && desertInfo.inBiome,
    factor: redDesertTerrainFactor,
  };

  const isAltarCenter =
    infInfo.altarCenter !== null &&
    x === infInfo.altarCenter.ax &&
    z === infInfo.altarCenter.az;
  const isAltarDais =
    infInfo.altarCenter !== null &&
    Math.abs(x - infInfo.altarCenter.ax) <= 2 &&
    Math.abs(z - infInfo.altarCenter.az) <= 2;

  const noisePond = (valueNoise2D(x * 0.14, z * 0.14, seed + 7) - 0.5) * 2.2;
  const pond = isAltarDais || isCrabAltarPad || isOceanWater || anySettlementClearing ? null : getPondInfoAt(x, z, seed);
  const desertAridity = smoothstep(Math.max(0, Math.min(1, (desertTerrainFactor - 0.08) / 0.34)));
  const redAridity = smoothstep(Math.max(0, Math.min(1, redDesertTerrainFactor / 0.25)));
  const pondEdge = (pond ? pond.dist + noisePond : 99) + desertAridity * 28 + redAridity * 30;

  const macroHill = computeHillOffsetAt(x, z, seed);
  const river =
    isAltarDais || isCrabAltarPad || isOceanWater || anySettlementClearing
      ? { edge: 99 }
      : { edge: computeRiverEdgeAt(x, z, seed) };
  const riverEdge = river.edge + desertAridity * 28 + redAridity * 30;

  const waterEdge = Math.min(pondEdge, riverEdge);
  const isPondWater = isOceanWater || waterEdge < 0;
  const isRiverWater = !isOceanWater && riverEdge < 0 && riverEdge <= pondEdge;
  const isPondSand = !isPondWater && (waterEdge < 3.4 || isOceanCoast);
  const pondFlat =
    waterEdge < 20.0
      ? smoothstep(Math.max(0, Math.min(1, waterEdge / 20.0)))
      : 1.0;

  const shoreEase = Math.min(pondFlat, oceanLandFlat);
  const desertDune =
    desertTerrainFactor > 0.03
      ? Math.sin(x * 0.085 + z * 0.04) * 1.6 * desertTerrainFactor
      : 0;
  let redMesaBoost = 0;
  if (redDesertTerrainFactor > 0.2 && !inRtClearing) {
    const mesaNoise = valueNoise2D(x * 0.021, z * 0.021, seed + 2521);
    const mesaDetail = valueNoise2D(x * 0.055, z * 0.055, seed + 2522);
    if (mesaNoise > 0.52) {
      const ramp = smoothstep(Math.min(1, (mesaNoise - 0.52) / 0.2));
      const terrace = Math.round(ramp * (22 + mesaDetail * 18) * redDesertTerrainFactor);
      const stepQ = terrace >= 16 ? Math.round(terrace / 4) * 4 : terrace;
      redMesaBoost = stepQ;
    }
  }
  let hillOffset = inArchipelago
    ? Math.max(0, Math.min(3, Math.round(rawRolling * 0.18 * oceanLandFlat)))
    : Math.round((rawRolling + macroHill + desertDune) * shoreEase + redMesaBoost);
  const maxHill = redDesertTerrainFactor > 0.22 ? 46 : 28;
  hillOffset = Math.max(0, Math.min(maxHill, hillOffset));

  let stoneTop = 150 + hillOffset;

  const getCachedRawH = (key: string, rx: number, rz: number, minH: number, maxH: number) => {
    let val = rawTerrainHeightCache?.get(key);
    if (val === undefined) {
      val = Math.max(minH, Math.min(maxH, computeRawTerrainHeight(rx, rz, seed)));
      if (rawTerrainHeightCache) {
        if (rawTerrainHeightCache.size > 512) rawTerrainHeightCache.clear();
        rawTerrainHeightCache.set(key, val);
      }
    }
    return val;
  };

  if (infInfo.altarCenter !== null) {
    const altarStoneTop = getCachedRawH(
      `a:${infInfo.altarCenter.ax},${infInfo.altarCenter.az}`,
      infInfo.altarCenter.ax,
      infInfo.altarCenter.az,
      151,
      168,
    );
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

  if (rtInf !== null) {
    const rtStoneTop = getCachedRawH(`rt:${rtInf.cand.cx},${rtInf.cand.cz}`, rtInf.cand.cx, rtInf.cand.cz, 150, 160);
    if (rtInf.dist <= 34.5) {
      stoneTop = rtStoneTop;
    } else {
      const blend = smoothstep(Math.max(0, Math.min(1, (rtInf.dist - 34.5) / 9.5)));
      stoneTop = Math.round(rtStoneTop * (1 - blend) + stoneTop * blend);
    }
  } else if (slumInf !== null) {
    const slumStoneTop = getCachedRawH(`s:${slumInf.cx},${slumInf.cz}`, slumInf.cx, slumInf.cz, 151, 164);
    if (slumInf.dist <= 26.5) {
      stoneTop = slumStoneTop;
    } else {
      const blend = smoothstep(Math.max(0, Math.min(1, (slumInf.dist - 26.5) / 5.5)));
      stoneTop = Math.round(slumStoneTop * (1 - blend) + stoneTop * blend);
    }
  } else if (campInf !== null) {
    const campStoneTop = getCachedRawH(`c:${campInf.cx},${campInf.cz}`, campInf.cx, campInf.cz, 150, 162);
    if (campInf.dist <= 10.5) {
      stoneTop = campStoneTop;
    } else {
      const blend = smoothstep(Math.max(0, Math.min(1, (campInf.dist - 10.5) / 4.0)));
      stoneTop = Math.round(campStoneTop * (1 - blend) + stoneTop * blend);
    }
  }

  // Smooth continuous shoreline & seabed transition with zero cliff-wall steps
  if (isOceanWater) {
    const seaNorm = Math.max(0, Math.min(1, (oceanWaterStart - continent) / 0.12));
    const seaShelf = Math.round(Math.pow(seaNorm, 0.9) * 16);
    stoneTop = 149 - seaShelf;
  } else if (isCrabAltarPad) {
    stoneTop = 151;
  } else if (waterEdge < 0) {
    const depth =
      waterEdge > -1.8
        ? 0
        : Math.min(5, 1 + Math.round((-waterEdge - 1.8) * 0.65));
    stoneTop = 149 - depth;
  } else if (!anySettlementClearing) {
    const distFromShore = Math.min(waterEdge, contOverWater * 150);
    const sandRimBlend = smoothstep(Math.max(0, Math.min(1, distFromShore / 2.2)));
    stoneTop = Math.round(149 * (1 - sandRimBlend) + stoneTop * sandRimBlend);
  }

  const gravelNoise = valueNoise2D(x * 0.11, z * 0.11, seed + 333);
  const isGravelBed =
    (isPondWater && gravelNoise > 0.56) ||
    (isPondSand && waterEdge < 1.3 && gravelNoise > 0.72);

  const warmRaw =
    isOceanWater && !infInfo.inBiome && !tundraInfo.inBiome && !taigaInfo.inBiome && !inArchipelago
      ? computeWarmOceanFactor(x, z, seed)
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
    redDesert:
      redDesertInfo.inBiome &&
      desertInfo.inBiome &&
      !infInfo.inBiome &&
      !tundraInfo.inBiome &&
      !taigaInfo.inBiome &&
      !wastelandInfo.inBiome &&
      !isOceanWater,
    redDesertFactor:
      desertInfo.inBiome && !infInfo.inBiome && !tundraInfo.inBiome && !taigaInfo.inBiome && !wastelandInfo.inBiome
        ? redDesertInfo.factor
        : 0,
    isAltarDais,
    isAltarCenter,
    inCampClearing,
    inSlumClearing,
    inRtClearing,
    inArchipelago,
    isCrabAltarPad,
    isCrabAltarCenter,
  };
}

export type SpawnBiomeKind = 'coast' | 'forest_plains' | 'taiga';

function isNearStructure(x: number, z: number, seed: number, minDist: number, includeHillsideCaves: boolean): boolean {
  // 1. Goblin camps
  const campCx = Math.floor(x / CAMP_CELL_SIZE);
  const campCz = Math.floor(z / CAMP_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const c = getSettlementCampCandidate(campCx + dx, campCz + dz, seed);
      if (c && Math.hypot(x - c.cx, z - c.cz) < minDist) return true;
    }
  }

  // 2. Wasteland extra camps
  const wlCx = Math.floor(x / WASTELAND_EXTRA_CAMP_CELL);
  const wlCz = Math.floor(z / WASTELAND_EXTRA_CAMP_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const c = getWastelandExtraCampCandidate(wlCx + dx, wlCz + dz, seed);
      if (c && Math.hypot(x - c.cx, z - c.cz) < minDist) return true;
    }
  }

  // 3. Goblin slums towns
  const slumCx = Math.floor(x / WASTELAND_CELL_SIZE);
  const slumCz = Math.floor(z / WASTELAND_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const s = getSlumTownCandidate(slumCx + dx, slumCz + dz, seed);
      if (s && Math.hypot(x - s.cx, z - s.cz) < minDist) return true;
    }
  }

  // 4. Sunken ships
  const shipCx = Math.floor(x / SUNKEN_SHIP_CELL);
  const shipCz = Math.floor(z / SUNKEN_SHIP_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const s = getSunkenShipCandidate(shipCx + dx, shipCz + dz, seed);
      if (s && Math.hypot(x - s.cx, z - s.cz) < minDist) return true;
    }
  }

  // 5. Octopus altars
  const octoCx = Math.floor(x / OCTOPUS_ALTAR_CELL);
  const octoCz = Math.floor(z / OCTOPUS_ALTAR_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const o = getOctopusAltarCandidate(octoCx + dx, octoCz + dz, seed);
      if (o && Math.hypot(x - o.ax, z - o.az) < minDist) return true;
    }
  }

  // 6. Tiger caves
  const tcCx = Math.floor(x / TUNDRA_CELL_SIZE);
  const tcCz = Math.floor(z / TUNDRA_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const t = getTigerCaveCandidate(tcCx + dx, tcCz + dz, seed);
      if (t && Math.hypot(x - t.cx, z - t.cz) < minDist) return true;
    }
  }

  // 7. Infected Lich Altars (CELL = 300)
  const infCx = Math.floor(x / 300);
  const infCz = Math.floor(z / 300);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = infCx + dx;
      const rcz = infCz + dz;
      const isOriginCell = rcx === 0 && rcz === 0;
      if (!isOriginCell && hash2D(rcx, rcz, seed + 901) >= 0.52) continue;
      if (!isOriginCell && hash2D(rcx, rcz, seed + 905) >= 0.65) continue;
      const ax = isOriginCell
        ? 135
        : Math.round(rcx * 300 + 70 + hash2D(rcx, rcz, seed + 902) * 160);
      const az = isOriginCell
        ? 115
        : Math.round(rcz * 300 + 70 + hash2D(rcx, rcz, seed + 903) * 160);
      if (Math.hypot(x - ax, z - az) < minDist) return true;
    }
  }

  // 8. King Crab Archipelago Altars (CELL = 340)
  const crabCx = Math.floor(x / 340);
  const crabCz = Math.floor(z / 340);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rcx = crabCx + dx;
      const rcz = crabCz + dz;
      if (hash2D(rcx, rcz, seed + 9301) >= 0.62) continue;
      const ax = Math.round(rcx * 340 + 68 + hash2D(rcx, rcz, seed + 9302) * 204);
      const az = Math.round(rcz * 340 + 68 + hash2D(rcx, rcz, seed + 9303) * 204);
      const centerCont =
        valueNoise2D(ax * 0.0026, az * 0.0026, seed + 101) * 0.72 +
        valueNoise2D(ax * 0.0085, az * 0.0085, seed + 102) * 0.28;
      if (centerCont >= 0.286) continue;
      if (Math.hypot(x - ax, z - az) < minDist) return true;
    }
  }

  // 9. Red Desert RT Towns & Abandoned Mines
  const rdCx = Math.floor(x / DESERT_CELL_SIZE);
  const rdCz = Math.floor(z / DESERT_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const rt = getRTTownCandidate(rdCx + dx, rdCz + dz, seed);
      if (rt && Math.hypot(x - rt.cx, z - rt.cz) < minDist) return true;
      const mine = getAbandonedMineCandidate(rdCx + dx, rdCz + dz, seed);
      if (mine && Math.hypot(x - mine.ex, z - mine.ez) < minDist) return true;
    }
  }

  // 10. Hillside cave entrances (CELL = 80)
  if (includeHillsideCaves) {
    const caveCx = Math.floor(x / 80);
    const caveCz = Math.floor(z / 80);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const rcx = caveCx + dx;
        const rcz = caveCz + dz;
        const isOriginCell = rcx === 0 && rcz === 0;
        const hasHill = isOriginCell || hash2D(rcx, rcz, seed + 401) < 0.72;
        if (!hasHill) continue;
        const hx = isOriginCell ? 34 : rcx * 80 + 22 + hash2D(rcx, rcz, seed + 402) * 36;
        const hz = isOriginCell ? -14 : rcz * 80 + 22 + hash2D(rcx, rcz, seed + 403) * 36;
        const hr = isOriginCell ? 18 : 15 + hash2D(rcx, rcz, seed + 404) * 6;
        const spec = buildCaveSpec(rcx, rcz, hx, hz, hr, isOriginCell, seed);
        if (Math.hypot(x - spec.ex, z - spec.ez) < minDist) return true;
      }
    }
  }

  return false;
}

function matchesSpawnBiome(surf: BaseSurfaceTop, kind: SpawnBiomeKind): boolean {
  if (surf.isPondWater || surf.isOceanWater || surf.isRiverWater || surf.inArchipelago) return false;
  if (surf.infected || surf.tundra || surf.wasteland || surf.desert) return false;
  if (kind === 'coast') {
    return surf.isOceanCoast && !surf.taiga && surf.taigaFactor < 0.14 && surf.tundraFactor < 0.14;
  }
  if (kind === 'taiga') {
    return surf.taiga && surf.taigaFactor >= 0.35 && !surf.isOceanCoast && !surf.isPondSand && surf.hillOffset < 12;
  }
  // forest_plains
  return (
    !surf.isOceanCoast &&
    !surf.isPondSand &&
    !surf.taiga &&
    surf.taigaFactor < 0.16 &&
    surf.tundraFactor < 0.14 &&
    surf.infectedFactor < 0.14 &&
    surf.wastelandFactor < 0.16 &&
    surf.desertFactor < 0.16 &&
    surf.hillOffset < 7
  );
}

function isSafeFlatSpawnPad(x: number, z: number, seed: number, targetKind: SpawnBiomeKind): boolean {
  const center = getBaseSurfaceTop(x, z, seed);
  if (!matchesSpawnBiome(center, targetKind)) return false;

  // Ensure dry 3x3 pad with <=1 block elevation diff & no tree trunks within radius 2
  for (let ox = -2; ox <= 2; ox++) {
    for (let oz = -2; oz <= 2; oz++) {
      const tx = x + ox;
      const tz = z + oz;
      if (Math.abs(ox) <= 1 && Math.abs(oz) <= 1) {
        const nb = getBaseSurfaceTop(tx, tz, seed);
        if (nb.isPondWater || nb.isOceanWater || nb.isRiverWater) return false;
        if (Math.abs(nb.turfY - center.turfY) > 1) return false;
      }
      if (isTreeTrunkAt(tx, tz, seed) > 0 || isPalmTrunkAt(tx, tz, seed) !== null) {
        return false;
      }
    }
  }
  return true;
}

export function findSafeSpawnCoords(seed: number): { sx: number; sz: number; biome: SpawnBiomeKind } {
  const kinds: SpawnBiomeKind[] = ['coast', 'forest_plains', 'taiga'];
  const startIdx = Math.floor(hash2D(seed, 9973, seed + 17) * kinds.length) % kinds.length;
  const orderedKinds: SpawnBiomeKind[] = [
    kinds[startIdx],
    kinds[(startIdx + 1) % 3],
    kinds[(startIdx + 2) % 3],
  ];

  // Try preferred biome first (including >=54 block clearance from all structures & cave entrances),
  // then fall back to remaining allowed spawn biomes, and finally relax only hillside cave entrances if needed.
  for (const checkCaves of [true, false]) {
    for (const kind of orderedKinds) {
      const maxSearchR = kind === orderedKinds[0] ? 1600 : 1200;
      const angOffset = hash2D(seed + 31, orderedKinds.indexOf(kind), seed + 97) * Math.PI * 2;
      for (let r = 0; r <= maxSearchR; r += r < 120 ? 8 : r < 480 ? 16 : 28) {
        const steps = r === 0 ? 1 : Math.max(12, Math.min(48, Math.round((2 * Math.PI * r) / 24)));
        for (let i = 0; i < steps; i++) {
          const ang = angOffset + (i / steps) * Math.PI * 2;
          const x = Math.round(Math.cos(ang) * r);
          const z = Math.round(Math.sin(ang) * r);
          if (Math.abs(x) > WORLD_BOUND_LIMIT - 96 || Math.abs(z) > WORLD_BOUND_LIMIT - 96) continue;
          if (!isSafeFlatSpawnPad(x, z, seed, kind)) continue;
          if (isNearStructure(x, z, seed, 54, checkCaves)) continue;
          return { sx: x, sz: z, biome: kind };
        }
      }
    }
  }

  return { sx: 8, sz: 8, biome: 'forest_plains' };
}
