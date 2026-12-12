import * as THREE from 'three';
import { BlockId } from './types';
import { BLOCKS } from './items';
import {
  BLOCK_SOLID_LUT,
  BLOCK_SUBMERGED_LUT,
  BLOCK_SURFACE_IGNORED_LUT,
  BLOCK_WATERLOGGABLE_LUT,
  CHUNK_SIZE,
  WATER_LEVEL,
  WORLD_BOUND_LIMIT,
  WORLD_HEIGHT,
  WORLD_SIZE_X,
  WORLD_SIZE_Z,
  chunkKey,
  hash2D,
  isSkyTransparentBlock,
  isSubmergedBlock,
  isTorchSupportBlock,
  isWaterBlock,
  isWaterReplaceableFlora,
  valueNoise2D,
} from './worldNoise';
import {
  AbandonedMineCandidate,
  ArchipelagoHitInfo,
  CAMP_CELL_SIZE,
  DESERT_CELL_SIZE,
  OCTOPUS_ALTAR_CELL,
  OctopusAltarCandidate,
  RTTownCandidate,
  SUNKEN_SHIP_CELL,
  SettlementCampCandidate,
  SlumTownCandidate,
  SunkenShipCandidate,
  SunkenShipVariant,
  TAIGA_CELL_SIZE,
  TUNDRA_CELL_SIZE,
  TigerCaveCandidate,
  WASTELAND_CELL_SIZE,
  WASTELAND_EXTRA_CAMP_CELL,
  computeArchipelagoAt,
  computeContinentAt,
  computeDesertBiomeAt,
  computeHillOffsetAt,
  computeInfectedBiomeAt,
  computePondEdgeAt,
  computeRawTerrainHeight,
  computeRedDesertBiomeAt,
  computeRiverEdgeAt,
  computeSunkenShipLootSeed,
  computeTaigaBiomeAt,
  computeTundraBiomeAt,
  computeWarmOceanFactor,
  computeWastelandBiomeAt,
  findSafeSpawnCoords,
  getAbandonedMineCandidate,
  getBaseSurfaceTop,
  getOctopusAltarByEggBlock,
  getOctopusAltarCandidate,
  getNearestSunkenShipCandidate,
  getRTTownCandidate,
  getSettlementCampCandidate,
  getSlumTownCandidate,
  getSunkenShipCandidate,
  getTigerCaveCandidate,
  getWastelandExtraCampCandidate,
} from './worldBiomes';
import { GeneratedChunkResult, generateChunkData } from './chunkGenerator';
import {
  BuiltChunkMeshBuffers,
  ChunkMeshInput,
  PAD_SKY_XZ,
  PAD_STRIDE_Y,
  PAD_XZ,
  buildChunkMeshBuffers,
} from './chunkMesher';
import type { ChunkWorkerRequest, ChunkWorkerResponse } from './chunkWorker';

export {
  WORLD_HEIGHT,
  CHUNK_SIZE,
  WATER_LEVEL,
  WORLD_BOUND_LIMIT,
  WORLD_SIZE_X,
  WORLD_SIZE_Z,
  isWaterBlock,
  isSubmergedBlock,
  WASTELAND_CELL_SIZE,
  TAIGA_CELL_SIZE,
  TUNDRA_CELL_SIZE,
  DESERT_CELL_SIZE,
  CAMP_CELL_SIZE,
  WASTELAND_EXTRA_CAMP_CELL,
  SUNKEN_SHIP_CELL,
  OCTOPUS_ALTAR_CELL,
  computeInfectedBiomeAt,
  computeWastelandBiomeAt,
  computeTaigaBiomeAt,
  computeTundraBiomeAt,
  computeDesertBiomeAt,
  computeRedDesertBiomeAt,
  getRTTownCandidate,
  getAbandonedMineCandidate,
  getTigerCaveCandidate,
  getSlumTownCandidate,
  computeArchipelagoAt,
  computeContinentAt,
  computePondEdgeAt,
  computeRiverEdgeAt,
  computeHillOffsetAt,
  computeRawTerrainHeight,
  getSettlementCampCandidate,
  getWastelandExtraCampCandidate,
  computeWarmOceanFactor,
  getSunkenShipCandidate,
  getNearestSunkenShipCandidate,
  getOctopusAltarCandidate,
  getOctopusAltarByEggBlock,
  computeSunkenShipLootSeed,
};
export type {
  AbandonedMineCandidate,
  RTTownCandidate,
  SettlementCampCandidate,
  SlumTownCandidate,
  TigerCaveCandidate,
  ArchipelagoHitInfo,
  SunkenShipVariant,
  SunkenShipCandidate,
  OctopusAltarCandidate,
};

export interface ChunkData {
  key: number;
  cx: number;
  cz: number;
  blocks: Uint8Array;
  waterLevels: Uint8Array;
  topSkyBlock: Uint8Array;
  surfaceTop: Uint8Array;
  minY: number;
  maxY: number;
  group: THREE.Group;
  inScene: boolean;
  meshBuilt: boolean;
  meshDirty: boolean;
  modifiedByPlayer: boolean;
  buildVersion: number;
  meshInFlight: boolean;
}

const _WATER_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const _streamOffsets: { dx: number; dz: number; d2: number }[] = [];
let _streamOffsetsDist = -1;

export class VoxelWorld {
  public readonly seed: number;
  public readonly spawnPoint: THREE.Vector3;
  public readonly caveSites: THREE.Vector3[] = [];
  public readonly altarSites: THREE.Vector3[] = [];
  public readonly archipelagoSites: THREE.Vector3[] = [];
  public readonly octopusAltarSites: THREE.Vector3[] = [];
  public readonly torchCoords = new Map<string, THREE.Vector3>();
  private readonly torchAttachDirs = new Map<string, number>(); // 0:floor, 1:+X wall(x-1), 2:-X wall(x+1), 3:+Z wall(z-1), 4:-Z wall(z+1), 5:ceiling(y+1)
  private readonly oilLampKeys = new Set<string>();
  private readonly unlitOilLamps = new Set<string>();
  private pendingPoppedOilLamps = 0;

  private readonly chunks = new Map<number, ChunkData>();
  private readonly caveSiteKeys = new Set<string>();
  private readonly altarSiteKeys = new Set<string>();
  private readonly archipelagoSiteKeys = new Set<string>();
  private readonly octopusAltarSiteKeys = new Set<string>();
  private readonly spentAltars = new Set<string>();
  private readonly berryRegrowTimers = new Map<string, number>();
  private readonly pendingMeshQueue: number[] = [];
  private readonly pendingMeshSet = new Set<number>();
  private readonly workers: Worker[] = [];
  private readonly workerInFlight = new Uint16Array(8);
  private workerNextJobId = 1;
  private readonly pendingGenJobs = new Map<
    number,
    { key: number; cx: number; cz: number; workerIdx: number }
  >();
  private readonly pendingGenKeys = new Set<number>();
  private readonly pendingMeshJobs = new Map<
    number,
    { key: number; buildVersion: number; workerIdx: number }
  >();
  private readonly completedGenQueue: {
    cx: number;
    cz: number;
    result: GeneratedChunkResult;
  }[] = [];
  private readonly completedMeshQueue: {
    key: number;
    buildVersion: number;
    built: BuiltChunkMeshBuffers;
  }[] = [];
  private readonly waterPendingSet = new Set<string>();
  private readonly waterPendingQueue: [number, number, number][] = [];
  private readonly deferredDirtyWaterChunks = new Set<number>();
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
  private readonly modifiedBlocksByChunk = new Map<number, Map<number, number>>();
  public onLocalBlockEdit?: (x: number, y: number, z: number, packed: number) => void;
  private readonly farmBlockCoords = new Map<string, number>();
  private readonly fragileIceTimers = new Map<string, number>();
  private farmHydrationAccum = 0;
  private floraTickAccum = 0;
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

    this.initWorkerPool();

    // Pick deterministic safe spawn in coast, forest_plains, or taiga (>= 50 blocks from any structure)
    const spawnPick = findSafeSpawnCoords(this.seed);
    const spawnCx = Math.floor(spawnPick.sx / CHUNK_SIZE);
    const spawnCz = Math.floor(spawnPick.sz / CHUNK_SIZE);

    // Generate initial chunks around spawn immediately so spawn & nearby world are ready at frame 0
    for (let dx = -initialRadius; dx <= initialRadius; dx++) {
      for (let dz = -initialRadius; dz <= initialRadius; dz++) {
        this.getOrGenerateChunk(spawnCx + dx, spawnCz + dz);
      }
    }

    // Build meshes immediately for inner core (radius <= 2), let worker pool build outer ring
    const immediateBuildR = Math.min(2, initialRadius);
    for (let dx = -immediateBuildR; dx <= immediateBuildR; dx++) {
      for (let dz = -immediateBuildR; dz <= immediateBuildR; dz++) {
        const ch = this.chunks.get(chunkKey(spawnCx + dx, spawnCz + dz));
        if (ch) {
          this.rebuildChunkData(ch);
        }
      }
    }

    const spawnY = this.getSurfaceY(spawnPick.sx, spawnPick.sz) + 2;
    this.spawnPoint = new THREE.Vector3(spawnPick.sx + 0.5, spawnY, spawnPick.sz + 0.5);
    this.lastShadowPcx = spawnCx;
    this.lastShadowPcz = spawnCz;
  }

  private initWorkerPool() {
    if (typeof Worker === 'undefined') return;
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const count = Math.max(1, Math.min(4, hw - 1));
    for (let i = 0; i < count; i++) {
      try {
        const worker = new Worker(new URL('./chunkWorker.ts', import.meta.url), {
          type: 'module',
        });
        const wIdx = i;
        worker.onmessage = (ev: MessageEvent<ChunkWorkerResponse>) => {
          this.handleWorkerMessage(wIdx, ev.data);
        };
        worker.onerror = () => {
          // Clear any stale in-flight entries on this worker so main thread or other workers recover
          for (const [jobId, info] of this.pendingGenJobs.entries()) {
            if (info.workerIdx === wIdx) {
              this.pendingGenJobs.delete(jobId);
              this.pendingGenKeys.delete(info.key);
            }
          }
          for (const [jobId, info] of this.pendingMeshJobs.entries()) {
            if (info.workerIdx === wIdx) {
              this.pendingMeshJobs.delete(jobId);
              const ch = this.chunks.get(info.key);
              if (ch) {
                ch.meshInFlight = false;
                if (ch.meshDirty) this.enqueueChunkRebuild(ch.key);
              }
            }
          }
          this.workerInFlight[wIdx] = 0;
        };
        this.workers.push(worker);
      } catch {
        break;
      }
    }
  }

  private handleWorkerMessage(workerIdx: number, msg: ChunkWorkerResponse) {
    if (this.workerInFlight[workerIdx] > 0) {
      this.workerInFlight[workerIdx]--;
    }
    if (msg.type === 'genChunkResult') {
      const info = this.pendingGenJobs.get(msg.jobId);
      if (!info) return;
      this.pendingGenJobs.delete(msg.jobId);
      this.pendingGenKeys.delete(info.key);
      if (this.chunks.has(info.key)) return;
      this.completedGenQueue.push({
        cx: info.cx,
        cz: info.cz,
        result: msg.result,
      });
    } else if (msg.type === 'buildMeshResult') {
      const info = this.pendingMeshJobs.get(msg.jobId);
      if (!info) return;
      this.pendingMeshJobs.delete(msg.jobId);
      const ch = this.chunks.get(info.key);
      if (!ch) return;
      ch.meshInFlight = false;
      if (ch.buildVersion !== msg.buildVersion) {
        if (ch.meshDirty) this.enqueueChunkRebuild(ch.key);
        return;
      }
      this.completedMeshQueue.push({
        key: info.key,
        buildVersion: msg.buildVersion,
        built: msg.built,
      });
    }
  }

  private pickLeastBusyWorker(): number {
    let bestIdx = 0;
    let bestLoad = this.workerInFlight[0];
    for (let i = 1; i < this.workers.length; i++) {
      if (this.workerInFlight[i] < bestLoad) {
        bestLoad = this.workerInFlight[i];
        bestIdx = i;
      }
    }
    return bestIdx;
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

  public isRedDesertAt(x: number, z: number): boolean {
    if (!this.isDesertAt(x, z)) return false;
    return computeRedDesertBiomeAt(x, z, this.seed).inBiome;
  }

  public getRedDesertFactor(x: number, z: number): number {
    if (
      this.isInfectedAt(x, z) ||
      this.isTundraAt(x, z) ||
      this.isTaigaAt(x, z) ||
      this.isWastelandAt(x, z)
    ) {
      return 0;
    }
    return computeRedDesertBiomeAt(x, z, this.seed).factor;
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
    const redDesertF = this.getRedDesertFactor(x, z);
    const rawDesertF = this.getDesertFactor(x, z);
    const desertF = Math.max(0, rawDesertF * (1 - redDesertF));
    const wlF = this.getWastelandFactor(x, z);

    const tundraTemp = -16 + dayFactor * 7 - (isRaining ? 3 : 0);
    const taigaTemp = -3 + dayFactor * 6 - (isRaining ? 3 : 0);
    const desertTemp = 14 + dayFactor * 22.5 - (isRaining ? 2 : 0);
    const redShimmer = Math.sin(x * 0.017 + z * 0.013) * 3.8;
    const redDesertTemp = 23 + dayFactor * (32 + redShimmer) - (isRaining ? 4 : 0);
    const wlTemp = 12 + dayFactor * 9 - (isRaining ? 2 : 0);

    const sumW = tundraF + taigaF + desertF + redDesertF + wlF;
    let temp = baseForest;
    if (sumW > 0.01) {
      const normW = Math.min(1, sumW);
      const weighted =
        (tundraF * tundraTemp +
          taigaF * taigaTemp +
          desertF * desertTemp +
          redDesertF * redDesertTemp +
          wlF * wlTemp) /
        sumW;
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
        ch.buildVersion++;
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
        ch.buildVersion++;
        if (ch.meshBuilt) {
          this.rebuildChunkData(ch);
        }
      }
    }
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

  private getContinentAt(x: number, z: number): number {
    return computeContinentAt(x, z, this.seed);
  }

  private getBaseSurfaceTop(x: number, z: number) {
    return getBaseSurfaceTop(x, z, this.seed, this.rawTerrainHeightCache);
  }

  private registerGeneratedChunk(res: GeneratedChunkResult): ChunkData {
    const { cx, cz } = res;
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    for (const [x, y, z] of res.caveSites) {
      const ck = `${x},${z}`;
      if (!this.caveSiteKeys.has(ck)) {
        this.caveSiteKeys.add(ck);
        this.caveSites.push(new THREE.Vector3(x, y, z));
      }
    }
    for (const [x, y, z] of res.altarSites) {
      const ak = `${x},${y},${z}`;
      if (!this.altarSiteKeys.has(ak)) {
        this.altarSiteKeys.add(ak);
        this.altarSites.push(new THREE.Vector3(x, y, z));
      }
    }
    for (const [x, y, z] of res.archipelagoSites) {
      const pk = `${x},${y},${z}`;
      if (!this.archipelagoSiteKeys.has(pk)) {
        this.archipelagoSiteKeys.add(pk);
        this.archipelagoSites.push(new THREE.Vector3(x, y, z));
      }
    }
    for (const [x, y, z] of res.octopusAltarSites) {
      const ok = `${x},${y},${z}`;
      if (!this.octopusAltarSiteKeys.has(ok)) {
        this.octopusAltarSiteKeys.add(ok);
        this.octopusAltarSites.push(new THREE.Vector3(x, y, z));
      }
    }

    const { blocks, waterLevels, topSkyBlock, surfaceTop } = res;
    let minY = res.minY;
    let maxY = res.maxY;
    let wasModifiedByPlayer = res.modifiedByPlayer;

    // Apply any player/mob edits recorded before or during async worker generation
    const chunkMods = this.modifiedBlocksByChunk.get(key);
    if (chunkMods && chunkMods.size > 0) {
      wasModifiedByPlayer = true;
      for (const [mIdx, packed] of chunkMods) {
        const rawBlockId = packed & 0xff;
        const bId = (rawBlockId === 19 ? BlockId.DriedBrick : rawBlockId) as BlockId;
        const wl = (packed >> 8) & 0x0f;
        blocks[mIdx] = bId;
        waterLevels[mIdx] = bId === BlockId.Water ? 8 : bId === BlockId.FlowingWater ? wl : 0;
        const y = Math.floor(mIdx / (CHUNK_SIZE * CHUNK_SIZE));
        const rem = mIdx - y * CHUNK_SIZE * CHUNK_SIZE;
        const lz = Math.floor(rem / CHUNK_SIZE);
        const lx = rem - lz * CHUNK_SIZE;
        if (y - 2 < minY) minY = Math.max(0, y - 2);
        if (bId !== BlockId.Air && y + 2 > maxY) maxY = Math.min(WORLD_HEIGHT, y + 2);
        const colIdx = lx + lz * CHUNK_SIZE;
        if (!isSkyTransparentBlock(bId)) {
          if (y > topSkyBlock[colIdx]) topSkyBlock[colIdx] = y;
        } else if (y >= topSkyBlock[colIdx]) {
          let topY = 0;
          for (let cy = y - 1; cy >= 1; cy--) {
            if (!isSkyTransparentBlock(blocks[this.localIdx(lx, cy, lz)] as BlockId)) {
              topY = cy;
              break;
            }
          }
          topSkyBlock[colIdx] = topY;
        }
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
      minY,
      maxY,
      group: chunkGroup,
      inScene: false,
      meshBuilt: false,
      meshDirty: true,
      modifiedByPlayer: wasModifiedByPlayer,
      buildVersion: 0,
      meshInFlight: false,
    };

    this.chunks.set(key, chunk);
    this.enqueueChunkRebuild(key);

    // Mark already-meshed cardinal neighbor chunks dirty so chunk border faces & water seams stay synced
    for (const [ncx, ncz] of [
      [cx - 1, cz],
      [cx + 1, cz],
      [cx, cz - 1],
      [cx, cz + 1],
    ] as const) {
      const nCh = this.chunks.get(chunkKey(ncx, ncz));
      if (nCh && nCh.meshBuilt) {
        nCh.meshDirty = true;
        nCh.buildVersion++;
        this.enqueueChunkRebuild(nCh.key);
      }
    }

    return chunk;
  }

  private getOrGenerateChunk(cx: number, cz: number): ChunkData {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;
    const chunkMods = this.modifiedBlocksByChunk.get(key);
    const res = generateChunkData(
      cx,
      cz,
      this.seed,
      this.spentAltars,
      chunkMods ? Array.from(chunkMods.entries()) : undefined,
      this.rawTerrainHeightCache,
    );
    return this.registerGeneratedChunk(res);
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
    const idxAtSurface = this.localIdx(lx, WATER_LEVEL, lz);
    const bAtSurface = ch.blocks[idxAtSurface] as BlockId;
    const submergedAtSurf =
      BLOCK_SUBMERGED_LUT[bAtSurface] === 1 ||
      (BLOCK_WATERLOGGABLE_LUT[bAtSurface] === 1 && ch.waterLevels[idxAtSurface] > 0);
    if (!submergedAtSurf) {
      return false;
    }
    // Safe if player placed a solid bridge/foundation above the water surface
    for (let y = WATER_LEVEL + 1; y <= WATER_LEVEL + 3; y++) {
      const b = ch.blocks[this.localIdx(lx, y, lz)] as BlockId;
      if (BLOCK_SOLID_LUT[b] === 1) return false;
    }
    return true;
  }

  public isSubmergedAt(x: number, y: number, z: number): boolean {
    return this.getWaterLevel(x, y, z) > 0;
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
    if (b === BlockId.Water) return 8;
    if (b === BlockId.FlowingWater) return chunk.waterLevels[idx] || 1;
    if (BLOCK_WATERLOGGABLE_LUT[b] === 1) {
      if (chunk.waterLevels[idx] > 0) return chunk.waterLevels[idx];
      return b === BlockId.Seaweed || b === BlockId.ThornySeaweed ? 8 : 0;
    }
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
        const rawBlockId = packed & 0xff;
        const blockId = (rawBlockId === 19 ? BlockId.DriedBrick : rawBlockId) as BlockId;
        const wl = (packed >> 8) & 0x0f;
        const savedAttachDir = (packed >> 12) & 7;
        const bKey = `${x},${y},${z}`;
        if ((blockId === BlockId.Torch || blockId === BlockId.OilLamp) && savedAttachDir > 0) {
          this.torchAttachDirs.set(bKey, savedAttachDir);
        }
        this.modifiedBlocksMap.set(bKey, packed);
        this.setBlockInternal(x, y, z, blockId, wl, dirtyChunks);
        if (blockId === BlockId.Air || isWaterBlock(blockId)) {
          this.enqueueWaterNeighbors(x, y, z);
        }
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
    const prevWl = chunk.waterLevels[idx];
    let effWl = 0;
    if (id === BlockId.Water) {
      effWl = 8;
    } else if (id === BlockId.FlowingWater) {
      effWl = waterLevel;
    } else if (BLOCK_WATERLOGGABLE_LUT[id] === 1) {
      if (waterLevel > 0) {
        effWl = waterLevel;
      } else if (prev === BlockId.Water) {
        effWl = 8;
      } else if (prev === BlockId.FlowingWater) {
        effWl = prevWl || 1;
      } else if (BLOCK_WATERLOGGABLE_LUT[prev] === 1 && prevWl > 0) {
        effWl = prevWl;
      } else if (id === BlockId.Seaweed || id === BlockId.ThornySeaweed) {
        effWl = 8;
      }
    }
    if (prev === id && prevWl === effWl) return;
    chunk.blocks[idx] = id;
    chunk.waterLevels[idx] = effWl;
    chunk.modifiedByPlayer = true;
    chunk.buildVersion++;
    const savedAttachDir =
      id === BlockId.Torch || id === BlockId.OilLamp
        ? (this.torchAttachDirs.get(`${x},${y},${z}`) ?? 0) & 7
        : 0;
    const packedEdit = (id & 0xff) | ((effWl & 0x0f) << 8) | (savedAttachDir << 12);
    let chunkDelta = this.modifiedBlocksByChunk.get(chunk.key);
    if (!chunkDelta) {
      chunkDelta = new Map<number, number>();
      this.modifiedBlocksByChunk.set(chunk.key, chunkDelta);
    }
    chunkDelta.set(idx, packedEdit);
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
    const wasTorchLike = prev === BlockId.Torch || prev === BlockId.OilLamp;
    const isTorchLike = id === BlockId.Torch || id === BlockId.OilLamp;
    if (wasTorchLike && !isTorchLike) {
      this.torchCoords.delete(bKey);
      this.torchAttachDirs.delete(bKey);
      this.oilLampKeys.delete(bKey);
      this.unlitOilLamps.delete(bKey);
    } else if (isTorchLike) {
      if (id === BlockId.OilLamp) {
        this.oilLampKeys.add(bKey);
      } else {
        this.oilLampKeys.delete(bKey);
        this.unlitOilLamps.delete(bKey);
      }
      let dir = this.torchAttachDirs.get(bKey);
      if (dir === undefined) {
        if (id === BlockId.OilLamp && !this.canSupportTorch(x, y, z, 0) && this.canSupportTorch(x, y, z, 5)) {
          dir = 5;
          this.torchAttachDirs.set(bKey, 5);
        } else {
          dir = 0;
        }
      }
      const offX = dir === 1 ? -0.22 : dir === 2 ? 0.22 : 0;
      const offZ = dir === 3 ? -0.22 : dir === 4 ? 0.22 : 0;
      const offY = dir === 5 ? 0.44 : dir === 0 ? 0.72 : 0.78;
      this.torchCoords.set(
        bKey,
        new THREE.Vector3(x + 0.5 + offX, y + offY, z + 0.5 + offZ),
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
    if (!this.getChunkFast(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE))) return;
    if (this.waterPendingQueue.length - this.waterQueueHead >= 2048) return;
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
    } else if (dir === 5) {
      sx = x;
      sy = y + 1;
      sz = z;
    }
    const supporter = this.getBlock(sx, sy, sz);
    return isTorchSupportBlock(supporter);
  }

  public placeTorch(
    x: number,
    y: number,
    z: number,
    faceNormal: [number, number, number],
    blockId: BlockId = BlockId.Torch,
  ): boolean {
    if (!this.inBounds(x, y, z)) return false;
    const isOilLamp = blockId === BlockId.OilLamp;
    if (!isOilLamp && faceNormal[1] < 0) return false; // Torches cannot hang upside down on ceilings
    let attachDir = 0;
    if (faceNormal[1] > 0) attachDir = 0;
    else if (faceNormal[1] < 0) attachDir = 5;
    else if (faceNormal[0] > 0) attachDir = 1;
    else if (faceNormal[0] < 0) attachDir = 2;
    else if (faceNormal[2] > 0) attachDir = 3;
    else if (faceNormal[2] < 0) attachDir = 4;

    if (!this.canSupportTorch(x, y, z, attachDir)) return false;
    const bKey = `${x},${y},${z}`;
    this.torchAttachDirs.set(bKey, attachDir);
    if (isOilLamp) {
      this.unlitOilLamps.delete(bKey);
      const existingWl = this.getWaterLevel(x, y, z);
      this.setBlockInternal(x, y, z, BlockId.OilLamp, existingWl);
    } else {
      this.setBlockInternal(x, y, z, BlockId.Torch, 0);
    }
    this.enqueueWaterNeighbors(x, y, z);
    return true;
  }

  public isOilLampLit(x: number, y: number, z: number): boolean {
    return !this.unlitOilLamps.has(`${x},${y},${z}`);
  }

  public toggleOilLampLit(x: number, y: number, z: number): boolean | null {
    if (!this.inBounds(x, y, z) || this.getBlock(x, y, z) !== BlockId.OilLamp) return null;
    const bKey = `${x},${y},${z}`;
    let nowLit: boolean;
    if (this.unlitOilLamps.has(bKey)) {
      this.unlitOilLamps.delete(bKey);
      nowLit = true;
    } else {
      this.unlitOilLamps.add(bKey);
      nowLit = false;
    }
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const ch = this.getChunkFast(cx, cz);
    if (ch) {
      ch.buildVersion++;
      if (ch.meshBuilt) this.rebuildChunkData(ch);
    }
    return nowLit;
  }

  public exportUnlitOilLamps(): string[] {
    return Array.from(this.unlitOilLamps);
  }

  public setUnlitOilLamps(keys: string[]): void {
    this.unlitOilLamps.clear();
    if (!Array.isArray(keys) || keys.length === 0) return;
    const dirtyChunks = new Set<number>();
    for (const k of keys) {
      if (typeof k !== 'string') continue;
      this.unlitOilLamps.add(k);
      const parts = k.split(',');
      if (parts.length === 3) {
        const cx = Math.floor((Number(parts[0]) | 0) / CHUNK_SIZE);
        const cz = Math.floor((Number(parts[2]) | 0) / CHUNK_SIZE);
        dirtyChunks.add(chunkKey(cx, cz));
      }
    }
    for (const ck of dirtyChunks) {
      const ch = this.chunks.get(ck);
      if (ch && ch.meshBuilt) this.rebuildChunkData(ch);
    }
  }

  public consumePoppedOilLamps(): number {
    const n = this.pendingPoppedOilLamps;
    this.pendingPoppedOilLamps = 0;
    return n;
  }

  public hasTigerRugWithin(wx: number, wy: number, wz: number, radius = 3): boolean {
    const rCeil = Math.ceil(radius + 1.5);
    const bx0 = Math.floor(wx);
    const by0 = Math.floor(wy);
    const bz0 = Math.floor(wz);
    const maxDistSq = (radius + 0.35) * (radius + 0.35);
    for (let dy = -2; dy <= 2; dy++) {
      const ty = by0 + dy;
      if (ty <= 0 || ty >= WORLD_HEIGHT) continue;
      for (let dz = -rCeil; dz <= rCeil; dz++) {
        const tz = bz0 + dz;
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          const tx = bx0 + dx;
          if (this.getBlockLoaded(tx, ty, tz) !== BlockId.TigerRug) continue;
          // 3x2 rug extends ~1.0..1.5 blocks from its center anchor
          const edgeDx = Math.max(0, Math.abs(wx - (tx + 0.5)) - 1.0);
          const edgeDz = Math.max(0, Math.abs(wz - (tz + 0.5)) - 1.0);
          const distSq = edgeDx * edgeDx + (ty + 0.15 - (wy + 0.4)) ** 2 + edgeDz * edgeDz;
          if (distSq <= maxDistSq) return true;
        }
      }
    }
    return false;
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
      [x, y - 1, z, 5],
    ];
    for (const [tx, ty, tz, expectedDir] of candidates) {
      if (ty <= 1 || ty >= WORLD_HEIGHT) continue;
      const blk = this.getBlock(tx, ty, tz);
      if (blk !== BlockId.Torch && blk !== BlockId.OilLamp) continue;
      const actualDir = this.torchAttachDirs.get(`${tx},${ty},${tz}`) ?? 0;
      if (actualDir === expectedDir && !this.canSupportTorch(tx, ty, tz, actualDir)) {
        const curWl = blk === BlockId.OilLamp ? this.getWaterLevel(tx, ty, tz) : 0;
        this.setBlockInternal(
          tx,
          ty,
          tz,
          curWl > 0 ? BlockId.Water : BlockId.Air,
          curWl > 0 ? 8 : 0,
          dirtyChunks,
        );
        if (blk === BlockId.OilLamp) {
          this.pendingPoppedOilLamps++;
        } else {
          popped++;
        }
      }
    }
    return popped;
  }

  public setBlock(x: number, y: number, z: number, id: BlockId): number {
    if (id === BlockId.Torch || id === BlockId.OilLamp) {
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
    const isOak =
      startId === BlockId.WoodLog ||
      startId === BlockId.WoodLogX ||
      startId === BlockId.WoodLogZ;
    const isInfected =
      startId === BlockId.InfectedWoodLog ||
      startId === BlockId.InfectedWoodLogX ||
      startId === BlockId.InfectedWoodLogZ;
    const isSpruce =
      startId === BlockId.SpruceLog ||
      startId === BlockId.SpruceLogX ||
      startId === BlockId.SpruceLogZ ||
      startId === BlockId.MossySpruceLog ||
      startId === BlockId.MossySpruceLogX ||
      startId === BlockId.MossySpruceLogZ;
    const isPine =
      startId === BlockId.PineLog ||
      startId === BlockId.PineLogX ||
      startId === BlockId.PineLogZ;
    const isPalm = startId === BlockId.PalmLog;
    const isWasteland = startId === BlockId.WastelandLog;
    if (!isOak && !isInfected && !isSpruce && !isPine && !isPalm && !isWasteland) {
      return null;
    }
    const leafId = isPalm
      ? BlockId.PalmLeaves
      : isPine
      ? BlockId.PineLeaves
      : isSpruce
      ? BlockId.SpruceLeaves
      : isOak
      ? BlockId.Leaves
      : BlockId.InfectedLeaves;
    const matchesTrunk = (b: BlockId) => {
      if (isOak) return b === BlockId.WoodLog || b === BlockId.WoodLogX || b === BlockId.WoodLogZ;
      if (isInfected) {
        return (
          b === BlockId.InfectedWoodLog ||
          b === BlockId.InfectedWoodLogX ||
          b === BlockId.InfectedWoodLogZ
        );
      }
      if (isSpruce) {
        return (
          b === BlockId.SpruceLog ||
          b === BlockId.SpruceLogX ||
          b === BlockId.SpruceLogZ ||
          b === BlockId.MossySpruceLog ||
          b === BlockId.MossySpruceLogX ||
          b === BlockId.MossySpruceLogZ
        );
      }
      if (isPine) return b === BlockId.PineLog || b === BlockId.PineLogX || b === BlockId.PineLogZ;
      return b === startId;
    };

    // Collect connected trunk/branch logs at y >= by within horizontal spread
    const logs: [number, number, number][] = [[bx, by, bz]];
    const logSet = new Set<string>([`${bx},${by},${bz}`]);
    let head = 0;
    let maxLogY = by;

    while (head < logs.length && logs.length < 80) {
      const [cx, cy, cz] = logs[head++];
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            const nz = cz + dz;
            if (ny < by || ny >= WORLD_HEIGHT - 1) continue;
            if (Math.abs(nx - bx) > (isPalm ? 5 : 4) || Math.abs(nz - bz) > (isPalm ? 5 : 4)) continue;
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
      if (ly < maxLogY - (isSpruce || isPine ? 4 : 3)) continue;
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

    if (topLeafCount < 1) return null;

    // Gather attached canopy leaves belonging to this tree (not supported by a neighboring standing tree)
    const leaves: [number, number, number][] = [...leafSeedQueue];
    let lHead = 0;
    const maxLeaves = isSpruce || isPine ? 300 : 200;
    const hBound = isPalm ? 7 : isSpruce || isPine ? 5 : 4;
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
      this.enqueueWaterNeighbors(x, y, z);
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

  public tickWater(dt: number, playerPos?: THREE.Vector3, maxSimDist = 52) {
    const hasPendingCells = this.waterQueueHead < this.waterPendingQueue.length;
    if (!hasPendingCells) {
      this.waterPendingQueue.length = 0;
      this.waterQueueHead = 0;
      if (this.deferredDirtyWaterChunks.size === 0) return;
    }
    this.waterTickAccum += dt;
    if (this.waterTickAccum < 0.08) return;
    this.waterTickAccum = 0;

    const pendingCount = this.waterPendingQueue.length - this.waterQueueHead;
    const budget = Math.min(pendingCount, 128);
    const dirtyChunks = this.deferredDirtyWaterChunks;
    const simDistSq = maxSimDist * maxSimDist;

    const isSupportedSourceAt = (wx: number, wy: number, wz: number): boolean => {
      if (this.getBlockLoadedOnly(wx, wy, wz) !== BlockId.Water) return false;
      const subB = wy > 1 ? this.getBlockLoadedOnly(wx, wy - 1, wz) : BlockId.Bedrock;
      return subB === BlockId.Water || Boolean(BLOCKS[subB]?.solid);
    };

    const isSideBarrierOrWater = (wx: number, wy: number, wz: number): boolean => {
      const nb = this.getBlockLoadedOnly(wx, wy, wz);
      return nb === BlockId.Water || Boolean(BLOCKS[nb]?.solid);
    };

    const canReformSource = (wx: number, wy: number, wz: number): boolean => {
      const e = isSupportedSourceAt(wx + 1, wy, wz);
      const w = isSupportedSourceAt(wx - 1, wy, wz);
      const n = isSupportedSourceAt(wx, wy, wz + 1);
      const s = isSupportedSourceAt(wx, wy, wz - 1);
      const count = (e ? 1 : 0) + (w ? 1 : 0) + (n ? 1 : 0) + (s ? 1 : 0);
      if (count < 2) return false;
      const enclosedSides =
        (isSideBarrierOrWater(wx + 1, wy, wz) ? 1 : 0) +
        (isSideBarrierOrWater(wx - 1, wy, wz) ? 1 : 0) +
        (isSideBarrierOrWater(wx, wy, wz + 1) ? 1 : 0) +
        (isSideBarrierOrWater(wx, wy, wz - 1) ? 1 : 0);
      if (count >= 3 && enclosedSides >= 3) return true;
      // Straight channel fill only when flanked on at least 3 sides so open shores never walk outward
      if (((e && w) || (n && s)) && enclosedSides >= 3) return true;
      // 2x2 infinite well ONLY when all 4 cardinal sides are solid walls or water sources (prevents runaway ocean edge flooding!)
      if (enclosedSides === 4) {
        if (e && n && isSupportedSourceAt(wx + 1, wy, wz + 1)) return true;
        if (e && s && isSupportedSourceAt(wx + 1, wy, wz - 1)) return true;
        if (w && n && isSupportedSourceAt(wx - 1, wy, wz + 1)) return true;
        if (w && s && isSupportedSourceAt(wx - 1, wy, wz - 1)) return true;
      }
      return false;
    };

    for (let i = 0; i < budget; i++) {
      const [x, y, z] = this.waterPendingQueue[this.waterQueueHead++];
      this.waterPendingSet.delete(`${x},${y},${z}`);
      if (!this.inBounds(x, y, z)) continue;
      if (playerPos) {
        const dxp = x - playerPos.x;
        const dzp = z - playerPos.z;
        if (dxp * dxp + dzp * dzp > simDistSq) continue;
      }
      if (!this.getChunkFast(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE))) continue;

      const b = this.getBlockLoadedOnly(x, y, z);
      const belowB = y > 1 ? this.getBlockLoadedOnly(x, y - 1, z) : BlockId.Bedrock;
      const canFlowIntoBelow =
        isWaterReplaceableFlora(belowB) ||
        (belowB === BlockId.FlowingWater && this.getWaterLevel(x, y - 1, z) < 7);
      const solidOrSourceBelow =
        !canFlowIntoBelow &&
        (belowB === BlockId.Water || Boolean(BLOCKS[belowB]?.solid));
      const supportedBelow =
        !canFlowIntoBelow &&
        (solidOrSourceBelow ||
          belowB === BlockId.FlowingWater ||
          isSubmergedBlock(belowB));

      // Controlled spring reformation inside enclosed pools/2x2 basins only
      if (
        (isWaterReplaceableFlora(b) || b === BlockId.FlowingWater) &&
        solidOrSourceBelow &&
        canReformSource(x, y, z)
      ) {
        this.setBlockInternal(x, y, z, BlockId.Water, 8, dirtyChunks);
        this.enqueueWaterNeighbors(x, y, z);
        continue;
      }

      if (b === BlockId.Water) {
        if (y > 1 && canFlowIntoBelow) {
          this.setBlockInternal(x, y - 1, z, BlockId.FlowingWater, 7, dirtyChunks);
          this.enqueueWaterNeighbors(x, y - 1, z);
        }
        if (supportedBelow) {
          for (let d = 0; d < 4; d++) {
            const nx = x + _WATER_DIRS[d][0];
            const nz = z + _WATER_DIRS[d][1];
            if (!this.inBounds(nx, y, nz)) continue;
            if (!this.getChunkFast(Math.floor(nx / CHUNK_SIZE), Math.floor(nz / CHUNK_SIZE))) continue;
            const nb = this.getBlockLoadedOnly(nx, y, nz);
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
        const above = y + 1 < WORLD_HEIGHT ? this.getBlockLoadedOnly(x, y + 1, z) : BlockId.Air;
        let expected = 0;
        if (above === BlockId.Water) {
          expected = 7;
        } else if (above === BlockId.FlowingWater) {
          const aboveLvl = this.getWaterLevel(x, y + 1, z);
          if (canFlowIntoBelow) {
            // Keep falling straight down without fanning horizontally on mid-air drops
            expected = Math.max(1, aboveLvl);
          } else {
            const above2 = y + 2 < WORLD_HEIGHT ? this.getBlockLoadedOnly(x, y + 2, z) : BlockId.Air;
            // True multi-block waterfall splashes outward slightly; 1-block hillside terrace strictly decays
            expected = isWaterBlock(above2)
              ? Math.max(2, Math.min(5, aboveLvl - 1))
              : Math.max(1, aboveLvl - 1);
          }
        } else {
          let maxN = 0;
          for (let d = 0; d < 4; d++) {
            const nl = this.getWaterLevel(x + _WATER_DIRS[d][0], y, z + _WATER_DIRS[d][1]);
            if (nl > maxN) maxN = nl;
          }
          expected = maxN - 1;
        }

        if (expected <= 0) {
          this.setBlockInternal(x, y, z, BlockId.Air, 0, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
          continue;
        }

        if (expected < curLvl) {
          this.setBlockInternal(x, y, z, BlockId.FlowingWater, expected, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
          continue;
        }

        if (expected > curLvl) {
          this.setBlockInternal(x, y, z, BlockId.FlowingWater, expected, dirtyChunks);
          this.enqueueWaterNeighbors(x, y, z);
        }

        const belowFallLvl = above === BlockId.Water ? 7 : Math.max(1, expected);
        if (
          y > 1 &&
          (isWaterReplaceableFlora(belowB) ||
            (belowB === BlockId.FlowingWater && this.getWaterLevel(x, y - 1, z) < belowFallLvl))
        ) {
          this.setBlockInternal(x, y - 1, z, BlockId.FlowingWater, belowFallLvl, dirtyChunks);
          this.enqueueWaterNeighbors(x, y - 1, z);
        } else if (expected > 1 && supportedBelow) {
          const nextLvl = expected - 1;
          for (let d = 0; d < 4; d++) {
            const nx = x + _WATER_DIRS[d][0];
            const nz = z + _WATER_DIRS[d][1];
            if (!this.inBounds(nx, y, nz)) continue;
            if (!this.getChunkFast(Math.floor(nx / CHUNK_SIZE), Math.floor(nz / CHUNK_SIZE))) continue;
            const nb = this.getBlockLoadedOnly(nx, y, nz);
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
      this.waterQueueHead > 256 &&
      this.waterQueueHead * 2 >= this.waterPendingQueue.length
    ) {
      this.waterPendingQueue.splice(0, this.waterQueueHead);
      this.waterQueueHead = 0;
    }

    let rebuilt = 0;
    for (const cKey of dirtyChunks) {
      dirtyChunks.delete(cKey);
      const ch = this.chunks.get(cKey);
      if (ch && ch.meshBuilt) {
        this.rebuildChunkData(ch);
        rebuilt++;
        if (rebuilt >= 4) break;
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
    if (this.berryRegrowTimers.size === 0 && this.farmBlockCoords.size === 0) return;
    this.floraTickAccum += dt;
    if (this.floraTickAccum < 0.25) return;
    const stepDt = this.floraTickAccum;
    this.floraTickAccum = 0;

    if (this.berryRegrowTimers.size > 0) {
      const rate = isRaining ? 1.35 : 1.0;
      const ready: [number, number, number, string][] = [];
      for (const [key, remaining] of this.berryRegrowTimers.entries()) {
        const next = remaining - stepDt * rate;
        if (next <= 0) {
          const [bx, by, bz] = key.split(',').map(Number);
          ready.push([bx, by, bz, key]);
        } else {
          this.berryRegrowTimers.set(key, next);
        }
      }
      for (const [bx, by, bz, key] of ready) {
        if (!this.getChunkFast(Math.floor(bx / CHUNK_SIZE), Math.floor(bz / CHUNK_SIZE))) {
          this.berryRegrowTimers.set(key, 1.0);
          continue;
        }
        this.berryRegrowTimers.delete(key);
        const cur = this.getBlockLoadedOnly(bx, by, bz);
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
    this.farmHydrationAccum += stepDt;
    const checkHydration = this.farmHydrationAccum >= 0.85;
    if (checkHydration) this.farmHydrationAccum = 0;

    const soilUpdates: [number, number, number, BlockId][] = [];
    const cropUpdates: [number, number, number, BlockId][] = [];

    for (const [key, timer] of this.farmBlockCoords.entries()) {
      const [bx, by, bz] = key.split(',').map(Number);
      if (!this.getChunkFast(Math.floor(bx / CHUNK_SIZE), Math.floor(bz / CHUNK_SIZE))) continue;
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
        const next = timer - stepDt;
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
    outIsOilLamp?: boolean[],
  ): THREE.Vector3[] {
    out.length = 0;
    if (outIsOilLamp) outIsOilLamp.length = 0;
    if (this.torchCoords.size === 0 || maxCount <= 0) return out;
    const maxDistSq = 36 * 36;
    const d2s: number[] = [];

    for (const [k, p] of this.torchCoords.entries()) {
      if (this.unlitOilLamps.has(k)) continue;
      const d2 = p.distanceToSquared(pos);
      if (d2 >= maxDistSq) continue;
      const isOil = this.oilLampKeys.has(k);
      if (out.length < maxCount) {
        out.push(p);
        d2s.push(d2);
        if (outIsOilLamp) outIsOilLamp.push(isOil);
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
          if (outIsOilLamp) outIsOilLamp[worstIdx] = isOil;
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
        const idx = this.localIdx(lx, y, lz);
        const b = chunk.blocks[idx] as BlockId;
        const isSub = isSubmergedBlock(b) || (BLOCK_WATERLOGGABLE_LUT[b] === 1 && chunk.waterLevels[idx] > 0);
        if (!isSub) {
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
    if (surf.redDesert) return 'Красная пустыня';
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
      red_desert: { id: 'red_desert', ru: 'Красная пустыня' },
      red: { id: 'red_desert', ru: 'Красная пустыня' },
      красная_пустыня: { id: 'red_desert', ru: 'Красная пустыня' },
      красная: { id: 'red_desert', ru: 'Красная пустыня' },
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
        case 'red_desert':
          return surf.redDesert;
        case 'desert':
          return surf.desert && !surf.redDesert;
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
    } else if (!best && (spec.id === 'taiga' || spec.id === 'tundra' || spec.id === 'desert' || spec.id === 'red_desert')) {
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
              if (spec.id === 'desert') {
                bx += 110;
              }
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
      rt: { id: 'rt', ru: 'РТ' },
      rt_town: { id: 'rt', ru: 'РТ' },
      рт: { id: 'rt', ru: 'РТ' },
      abandoned_mine: { id: 'abandoned_mine', ru: 'Заброшенная шахта' },
      mine: { id: 'abandoned_mine', ru: 'Заброшенная шахта' },
      шахта: { id: 'abandoned_mine', ru: 'Заброшенная шахта' },
      заброшенная_шахта: { id: 'abandoned_mine', ru: 'Заброшенная шахта' },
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
    } else if (spec.id === 'rt') {
      const CELL = DESERT_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 16; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const rt = getRTTownCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (rt) {
              consider(rt.cx, rt.cz);
              if (foundShell < 0) foundShell = rad;
            }
          }
        }
        if (foundShell >= 0 && rad >= foundShell + 1) break;
      }
    } else if (spec.id === 'abandoned_mine') {
      const CELL = DESERT_CELL_SIZE;
      const cx0 = Math.floor(fx / CELL);
      const cz0 = Math.floor(fz / CELL);
      let foundShell = -1;
      for (let rad = 0; rad <= 16; rad++) {
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const mine = getAbandonedMineCandidate(cx0 + dx, cz0 + dz, this.seed);
            if (mine) {
              consider(mine.ex, mine.ez);
              if (foundShell < 0) foundShell = rad;
            }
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
        b === BlockId.InfectedOrchid ||
        b === BlockId.SporeLily ||
        b === BlockId.FrostBell ||
        b === BlockId.ArcticCotton ||
        b === BlockId.TaigaFireweed ||
        b === BlockId.BorealSnowdrop ||
        b === BlockId.Torch ||
        b === BlockId.OilLamp
      ) {
        continue;
      }
      topB = b;
      topY = y;
      break;
    }

    if (isSubmergedBlock(topB) || this.getWaterLevel(ix, topY, iz) > 0) {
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
    if (topB === BlockId.RedSand) return shade(229, 122, 48);
    if (topB === BlockId.RedRock) return shade(168, 59, 31);
    if (topB === BlockId.Succulent) return shade(46, 160, 67);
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
    if (topB === BlockId.TigerRug) return shade(234, 88, 12);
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
      topB === BlockId.DriedBrick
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
  if (surf.redDesert) {
    return surf.hillOffset >= 15 ? shade(168, 59, 31) : shade(229, 122, 48);
  }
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

  // Stream chunks around player position cleanly using background Web Workers
  // (falls back to budgeted main-thread execution if Workers are unavailable).
  // Returns true if heavy main-thread work ran on this frame.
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

    const useWorkers = this.workers.length > 0;
    const hasCompletedWork =
      this.completedGenQueue.length > 0 || this.completedMeshQueue.length > 0;

    if (
      !movedChunk &&
      !this.streamingDirty &&
      this.pendingMeshQueue.length === 0 &&
      !hasCompletedWork
    ) {
      return false;
    }

    const tStart = performance.now();
    let didHeavyWork = false;
    let generatedOuter = false;
    const maxDistPlusOneSq = (renderDistance + 1) * (renderDistance + 1) + 2;

    // 0a. Drain completed async chunk terrain results from workers (registering only chunks still near view)
    if (this.completedGenQueue.length > 0) {
      const maxRegister = isMobile ? 4 : 8;
      let regCount = 0;
      while (this.completedGenQueue.length > 0 && regCount < maxRegister) {
        const item = this.completedGenQueue.shift()!;
        const dx = item.cx - pcx;
        const dz = item.cz - pcz;
        if (dx * dx + dz * dz > maxDistPlusOneSq) continue;
        this.registerGeneratedChunk(item.result);
        regCount++;
        if (performance.now() - tStart >= (isMobile ? 2.0 : 3.2)) break;
      }
    }

    // 0b. Drain completed async chunk meshes from workers and upload geometries within ms budget
    if (this.completedMeshQueue.length > 0) {
      const maxUploads = isMobile ? Math.max(2, maxBuildsPerFrame) : Math.max(3, maxBuildsPerFrame + 1);
      const uploadBudgetMs = isMobile ? 2.2 : 3.4;
      let uploaded = 0;
      while (this.completedMeshQueue.length > 0 && uploaded < maxUploads) {
        const item = this.completedMeshQueue.shift()!;
        const ch = this.chunks.get(item.key);
        if (!ch || ch.buildVersion !== item.buildVersion) continue;
        const dx = ch.cx - pcx;
        const dz = ch.cz - pcz;
        if (dx * dx + dz * dz > renderDistance * renderDistance + 2) continue;
        this.applyMeshBuffersToChunk(ch, item.built);
        uploaded++;
        didHeavyWork = true;
        if (performance.now() - tStart >= uploadBudgetMs) break;
      }
    }

    if (
      movedChunk ||
      this.streamingDirty ||
      (useWorkers && this.pendingGenJobs.size < this.workers.length * 3)
    ) {
      this.lastStreamPcx = pcx;
      this.lastStreamPcz = pcz;
      this.lastStreamDist = renderDistance;

      // Reuse sorted chunk offset list across frames to prevent GC churn.
      // Generate 1 chunk beyond renderDistance so border chunks always have cardinal neighbors for seamless meshing.
      const genDist = renderDistance + 1;
      if (_streamOffsetsDist !== genDist) {
        _streamOffsetsDist = genDist;
        _streamOffsets.length = 0;
        const maxD2 = genDist * genDist + 2;
        for (let dx = -genDist; dx <= genDist; dx++) {
          for (let dz = -genDist; dz <= genDist; dz++) {
            const d2 = dx * dx + dz * dz;
            if (d2 <= maxD2) _streamOffsets.push({ dx, dz, d2 });
          }
        }
        _streamOffsets.sort((a, b) => a.d2 - b.d2);
      }

      const renderDistSq = renderDistance * renderDistance + 2;
      const genBudgetMs = isMobile ? 1.35 : 2.6;
      let syncGenBudget = isMobile ? 1 : 2;
      let hasRemainingUngenerated = false;

      if (useWorkers) {
        const maxGenInFlight = this.workers.length * 4;
        const spentArr = this.spentAltars.size > 0 ? Array.from(this.spentAltars) : [];
        for (let i = 0; i < _streamOffsets.length; i++) {
          const { dx, dz, d2 } = _streamOffsets[i];
          const cx = pcx + dx;
          const cz = pcz + dz;
          const key = chunkKey(cx, cz);
          let ch = this.chunks.get(key);
          if (!ch) {
            if (d2 === 0) {
              // Ensure player's own standing chunk is immediately ready for physics/collision
              ch = this.getOrGenerateChunk(cx, cz);
              didHeavyWork = true;
            } else {
              if (!this.pendingGenKeys.has(key)) {
                if (this.pendingGenJobs.size < maxGenInFlight) {
                  const wIdx = this.pickLeastBusyWorker();
                  const jobId = this.workerNextJobId++;
                  const chunkMods = this.modifiedBlocksByChunk.get(key);
                  const req: ChunkWorkerRequest = {
                    type: 'genChunk',
                    jobId,
                    cx,
                    cz,
                    seed: this.seed,
                    spentAltars: spentArr,
                    chunkMods: chunkMods ? Array.from(chunkMods.entries()) : [],
                  };
                  this.pendingGenKeys.add(key);
                  this.pendingGenJobs.set(jobId, { key, cx, cz, workerIdx: wIdx });
                  this.workerInFlight[wIdx]++;
                  this.workers[wIdx].postMessage(req);
                } else {
                  hasRemainingUngenerated = true;
                }
              } else {
                hasRemainingUngenerated = true;
              }
              continue;
            }
          }
          if (d2 <= renderDistSq) {
            if (ch.meshBuilt && !ch.inScene && this.attachedScene) {
              this.attachedScene.add(ch.group);
              ch.inScene = true;
            } else if ((!ch.meshBuilt || ch.meshDirty) && !ch.meshInFlight) {
              this.enqueueChunkRebuild(key);
            }
          }
        }
      } else {
        // Synchronous fallback when Web Workers are unavailable
        for (let i = 0; i < _streamOffsets.length; i++) {
          const { dx, dz, d2 } = _streamOffsets[i];
          const cx = pcx + dx;
          const cz = pcz + dz;
          const key = chunkKey(cx, cz);
          let ch = this.chunks.get(key);
          if (!ch) {
            const isCurrentChunk = d2 === 0;
            if (isCurrentChunk || (syncGenBudget > 0 && performance.now() - tStart < genBudgetMs)) {
              ch = this.getOrGenerateChunk(cx, cz);
              didHeavyWork = true;
              if (!isCurrentChunk) {
                syncGenBudget--;
                generatedOuter = true;
              }
            } else {
              hasRemainingUngenerated = true;
              continue;
            }
          }
          if (d2 <= renderDistSq) {
            if (ch.meshBuilt && !ch.inScene && this.attachedScene) {
              this.attachedScene.add(ch.group);
              ch.inScene = true;
            } else if (!ch.meshBuilt || ch.meshDirty) {
              this.enqueueChunkRebuild(key);
            }
          }
        }
      }

      this.streamingDirty = hasRemainingUngenerated || this.pendingGenJobs.size > 0;

      // Bedrock-style strict memory cull: hide/dispose meshes past renderDistance & evict far chunks (edits stay in modifiedBlocksByChunk!)
      if (movedChunk) {
        this.updateChunkShadows(pcx, pcz);
        const hideDistSq = renderDistSq;
        const evictDistSq = maxDistPlusOneSq;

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
            if (d2 > evictDistSq) {
              this.chunks.delete(key);
              this.deferredDirtyWaterChunks.delete(key);
              this.pendingMeshSet.delete(key);
              if (key === this.lastChunkKey) {
                this.lastChunkKey = -1;
                this.lastChunkRef = null;
              }
            }
          }
        }
        if (this.rawTerrainHeightCache.size > 2048) {
          this.rawTerrainHeightCache.clear();
        }
      }
    }

    // 2. Dispatch pending chunk meshes (to Web Workers when available, else budgeted sync build)
    if (this.pendingMeshQueue.length > 0) {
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

      if (useWorkers) {
        const maxMeshInFlight = this.workers.length * 4;
        const maxDispatchesPerFrame = isMobile ? 3 : 6;
        let dispatched = 0;
        const deferredKeys: number[] = [];

        while (
          this.pendingMeshQueue.length > 0 &&
          this.pendingMeshJobs.size < maxMeshInFlight &&
          dispatched < maxDispatchesPerFrame
        ) {
          const key = this.pendingMeshQueue.shift()!;
          this.pendingMeshSet.delete(key);
          const ch = this.chunks.get(key);
          if (!ch || ch.meshInFlight || (!ch.meshDirty && ch.meshBuilt)) continue;
          const dx = ch.cx - pcx;
          const dz = ch.cz - pcz;
          if (dx * dx + dz * dz > renderDistance * renderDistance + 2) continue;

          if (ch.cx === pcx && ch.cz === pcz && !ch.meshBuilt) {
            // Immediate sync build for player's own unbuilt standing chunk
            this.rebuildChunkData(ch);
            didHeavyWork = true;
            continue;
          }

          // Wait until 4 cardinal neighbors exist so border culling/AO/water are exact on first build
          const hasAllCardinals =
            this.chunks.has(chunkKey(ch.cx - 1, ch.cz)) &&
            this.chunks.has(chunkKey(ch.cx + 1, ch.cz)) &&
            this.chunks.has(chunkKey(ch.cx, ch.cz - 1)) &&
            this.chunks.has(chunkKey(ch.cx, ch.cz + 1));
          if (!hasAllCardinals) {
            deferredKeys.push(key);
            continue;
          }

          const input = this.packChunkMeshInput(ch);
          const wIdx = this.pickLeastBusyWorker();
          const jobId = this.workerNextJobId++;
          const buildVersion = ch.buildVersion;
          ch.meshInFlight = true;
          this.pendingMeshJobs.set(jobId, { key, buildVersion, workerIdx: wIdx });
          this.workerInFlight[wIdx]++;
          const req: ChunkWorkerRequest = {
            type: 'buildMesh',
            jobId,
            buildVersion,
            input,
          };
          this.workers[wIdx].postMessage(req, [
            input.padBlocks.buffer,
            input.padWater.buffer,
            input.padSky.buffer,
          ]);
          dispatched++;
        }

        for (let i = 0; i < deferredKeys.length; i++) {
          this.enqueueChunkRebuild(deferredKeys[i]);
        }
      } else {
        const effectiveBuildsLimit = isMobile ? Math.min(1, maxBuildsPerFrame) : maxBuildsPerFrame;
        const totalMeshBudgetMs = isMobile ? 2.4 : 4.2;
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
  private packChunkMeshInput(ch: ChunkData): ChunkMeshInput {
    const cx = ch.cx;
    const cz = ch.cz;
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    const nGrid: (ChunkData | undefined)[] = [
      this.chunks.get(chunkKey(cx - 1, cz - 1)),
      this.chunks.get(chunkKey(cx - 1, cz)),
      this.chunks.get(chunkKey(cx - 1, cz + 1)),
      this.chunks.get(chunkKey(cx, cz - 1)),
      ch,
      this.chunks.get(chunkKey(cx, cz + 1)),
      this.chunks.get(chunkKey(cx + 1, cz - 1)),
      this.chunks.get(chunkKey(cx + 1, cz)),
      this.chunks.get(chunkKey(cx + 1, cz + 1)),
    ];

    let maxCopyY = ch.maxY + 2;
    for (let i = 0; i < 9; i++) {
      const nCh = nGrid[i];
      if (nCh && nCh.maxY + 2 > maxCopyY) maxCopyY = nCh.maxY + 2;
    }
    if (maxCopyY >= WORLD_HEIGHT) maxCopyY = WORLD_HEIGHT - 1;

    const padBlocks = new Uint8Array(PAD_STRIDE_Y * WORLD_HEIGHT);
    const padWater = new Uint8Array(PAD_STRIDE_Y * WORLD_HEIGHT);
    const padSky = new Uint8Array(PAD_SKY_XZ * PAD_SKY_XZ);

    // 1. Copy center 16x16 slices fast via subarray row copies
    const cBlocks = ch.blocks;
    const cWater = ch.waterLevels;
    for (let y = 0; y <= maxCopyY; y++) {
      const srcYBase = y * 256;
      const dstYBase = y * PAD_STRIDE_Y;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const srcRowStart = srcYBase + lz * CHUNK_SIZE;
        const dstOff = dstYBase + (lz + 1) * PAD_XZ + 1;
        padBlocks.set(cBlocks.subarray(srcRowStart, srcRowStart + CHUNK_SIZE), dstOff);
        padWater.set(cWater.subarray(srcRowStart, srcRowStart + CHUNK_SIZE), dstOff);
      }
    }

    // 2. Fill 1-block border ring (px/pz in [0, 17] except interior)
    const fillMissingColumn = (px: number, pz: number, wx: number, wz: number) => {
      const surf = this.getBaseSurfaceTop(wx, wz);
      const topFill = surf.isPondWater ? Math.max(WATER_LEVEL, surf.turfY) : surf.turfY;
      for (let y = 0; y <= topFill && y < WORLD_HEIGHT; y++) {
        const pIdx = px + pz * PAD_XZ + y * PAD_STRIDE_Y;
        if (surf.isPondWater && y <= WATER_LEVEL && y > surf.stoneTop + 5) {
          padBlocks[pIdx] = BlockId.Water;
          padWater[pIdx] = 8;
        } else if (y <= surf.turfY) {
          padBlocks[pIdx] = BlockId.Stone;
        }
      }
    };

    const copyNeighborCol = (nCh: ChunkData, nlx: number, nlz: number, px: number, pz: number) => {
      const nb = nCh.blocks;
      const nw = nCh.waterLevels;
      const colMax = Math.min(maxCopyY, nCh.maxY + 1);
      const colOffset = nlx + nlz * CHUNK_SIZE;
      const padColOffset = px + pz * PAD_XZ;
      for (let y = 0; y <= colMax; y++) {
        const sIdx = colOffset + y * 256;
        const dIdx = padColOffset + y * PAD_STRIDE_Y;
        padBlocks[dIdx] = nb[sIdx];
        padWater[dIdx] = nw[sIdx];
      }
    };

    // -X (px=0) & +X (px=17) edges for lz = 0..15 (pz = 1..16)
    const leftCh = nGrid[1];
    const rightCh = nGrid[7];
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const pz = lz + 1;
      if (leftCh) copyNeighborCol(leftCh, 15, lz, 0, pz);
      else fillMissingColumn(0, pz, startX - 1, startZ + lz);
      if (rightCh) copyNeighborCol(rightCh, 0, lz, 17, pz);
      else fillMissingColumn(17, pz, startX + 16, startZ + lz);
    }

    // -Z (pz=0) & +Z (pz=17) edges for lx = 0..15 (px = 1..16)
    const backCh = nGrid[3];
    const frontCh = nGrid[5];
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const px = lx + 1;
      if (backCh) copyNeighborCol(backCh, lx, 15, px, 0);
      else fillMissingColumn(px, 0, startX + lx, startZ - 1);
      if (frontCh) copyNeighborCol(frontCh, lx, 0, px, 17);
      else fillMissingColumn(px, 17, startX + lx, startZ + 16);
    }

    // 4 diagonal corners
    const corners: [number, number, number, number, number][] = [
      [0, 0, 15, 15, 0],
      [2, 0, 15, 0, 17],
      [6, 17, 0, 15, 0],
      [8, 17, 0, 0, 17],
    ];
    for (const [gridIdx, px, nlx, nlz, pz] of corners) {
      const nCh = nGrid[gridIdx];
      if (nCh) copyNeighborCol(nCh, nlx, nlz, px, pz);
      else fillMissingColumn(px, pz, startX + px - 1, startZ + pz - 1);
    }

    // 3. Fill 24x24 skylight heightmap (lx = -4..19, lz = -4..19)
    for (let sz = 0; sz < PAD_SKY_XZ; sz++) {
      const lz = sz - 4;
      const gcz = lz < 0 ? 0 : lz >= CHUNK_SIZE ? 2 : 1;
      const nlz = (lz + CHUNK_SIZE) & 15;
      for (let sx = 0; sx < PAD_SKY_XZ; sx++) {
        const lx = sx - 4;
        const gcx = lx < 0 ? 0 : lx >= CHUNK_SIZE ? 2 : 1;
        const nCh = nGrid[gcx * 3 + gcz];
        if (nCh) {
          padSky[sx + sz * PAD_SKY_XZ] = nCh.topSkyBlock[((lx + CHUNK_SIZE) & 15) + nlz * CHUNK_SIZE];
        }
      }
    }

    // 4. Collect local torch attachment directions for torches/oil lamps inside this chunk
    const torchDirs: number[] = [];
    if (this.torchAttachDirs.size > 0) {
      for (const [k, dir] of this.torchAttachDirs.entries()) {
        const p1 = k.indexOf(",");
        const p2 = k.indexOf(",", p1 + 1);
        const wx = Number(k.slice(0, p1)) | 0;
        if (wx < startX || wx >= startX + CHUNK_SIZE) continue;
        const wz = Number(k.slice(p2 + 1)) | 0;
        if (wz < startZ || wz >= startZ + CHUNK_SIZE) continue;
        const wy = Number(k.slice(p1 + 1, p2)) | 0;
        const packedDir = (dir & 7) | (this.unlitOilLamps.has(k) ? 8 : 0);
        torchDirs.push(wx, wy, wz, packedDir);
      }
    }

    return {
      cx,
      cz,
      seed: this.seed,
      minY: ch.minY,
      maxY: ch.maxY,
      padBlocks,
      padWater,
      padSky,
      spentAltars: this.spentAltars.size > 0 ? Array.from(this.spentAltars) : [],
      torchDirs,
    };
  }

  private applyMeshBuffersToChunk(ch: ChunkData, built: BuiltChunkMeshBuffers) {
    this.disposeChunkGroup(ch);
    const castShadowChunk = this.shadowsEnabled && this.isChunkWithinShadowRange(ch.cx, ch.cz);

    const addTexturedMesh = (
      chan: BuiltChunkMeshBuffers["op"],
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      renderOrder = 0,
    ) => {
      if (!chan) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(chan.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(chan.norm, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(chan.uv, 2));
      geo.setAttribute("color", new THREE.BufferAttribute(chan.col, 3));
      geo.setIndex(new THREE.BufferAttribute(chan.idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      if (renderOrder !== 0) mesh.renderOrder = renderOrder;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    };

    addTexturedMesh(built.op, this.opaqueMat, castShadowChunk, this.shadowsEnabled);
    addTexturedMesh(
      built.lf,
      this.leafMat,
      castShadowChunk && this.leafShadowsEnabled,
      this.shadowsEnabled,
    );
    addTexturedMesh(built.tr, this.transMat, false, false);
    addTexturedMesh(built.ice, this.iceMat, false, false, 1);

    if (built.deco) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(built.deco.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(built.deco.norm, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(built.deco.col, 3));
      geo.setAttribute("aSway", new THREE.BufferAttribute(built.deco.sway, 1));
      geo.setIndex(new THREE.BufferAttribute(built.deco.idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.decoMat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (built.flame) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(built.flame.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(built.flame.norm, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(built.flame.col, 3));
      geo.setAttribute("aFlameTip", new THREE.BufferAttribute(built.flame.tip, 1));
      geo.setIndex(new THREE.BufferAttribute(built.flame.idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.flameMat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (built.violet) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(built.violet.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(built.violet.norm, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(built.violet.col, 3));
      geo.setIndex(new THREE.BufferAttribute(built.violet.idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.violetGlowMat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    if (built.wa) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(built.wa.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(built.wa.norm, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(built.wa.uv, 2));
      geo.setAttribute("color", new THREE.BufferAttribute(built.wa.col, 3));
      geo.setAttribute("aWaterBiome", new THREE.BufferAttribute(built.wa.biome, 4));
      geo.setIndex(new THREE.BufferAttribute(built.wa.idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.waterMat);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ch.group.add(mesh);
    }

    ch.meshBuilt = true;
    ch.meshDirty = false;
    ch.meshInFlight = false;
    if (this.attachedScene && !ch.inScene) {
      this.attachedScene.add(ch.group);
      ch.inScene = true;
    }
  }

  private rebuildChunkData(ch: ChunkData) {
    const input = this.packChunkMeshInput(ch);
    const built = buildChunkMeshBuffers(input);
    this.applyMeshBuffersToChunk(ch, built);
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
    for (const w of this.workers) {
      w.terminate();
    }
    this.workers.length = 0;
    this.pendingGenJobs.clear();
    this.pendingGenKeys.clear();
    this.pendingMeshJobs.clear();
    this.completedGenQueue.length = 0;
    this.completedMeshQueue.length = 0;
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
