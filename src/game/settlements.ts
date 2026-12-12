import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CAMP_CELL_SIZE,
  DESERT_CELL_SIZE,
  getAbandonedMineCandidate,
  getRTTownCandidate,
  getSettlementCampCandidate,
  getSlumTownCandidate,
  getWastelandExtraCampCandidate,
  VoxelWorld,
  WASTELAND_CELL_SIZE,
  WASTELAND_EXTRA_CAMP_CELL,
  WATER_LEVEL,
} from './world';

function hash2D(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export interface TentCollider {
  cx: number;
  baseY: number;
  cz: number;
  cosY: number;
  sinY: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface TentSack {
  id: string;
  pos: THREE.Vector3;
  baseY: number;
  phase: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface DestructibleStructure {
  id: string;
  kind: 'tent' | 'campfire';
  campId: string;
  mesh: THREE.Group;
  center: THREE.Vector3;
  halfExtents: THREE.Vector3;
  cosY: number;
  sinY: number;
  tentRef?: TentCollider;
}

export interface GoblinSettlement {
  id: string;
  cellKey: string;
  center: THREE.Vector3;
  tentCount: number;
  goblinCount: number;
  spawnedMobs: boolean;
  group: THREE.Group;
  tents: TentCollider[];
  sacks: TentSack[];
  campfireMesh: THREE.Group | null;
  campfireEmbers: THREE.Mesh | null;
  campfireFlames: THREE.Group | null;
  campfireUnlit: THREE.Mesh | null;
}

export interface PendingCampSpawn {
  campId: string;
  center: THREE.Vector3;
  goblinCount: number;
  seedHash: number;
}

export interface PendingSlumSpawn {
  townId: string;
  center: THREE.Vector3;
  peasantSpawns: THREE.Vector3[];
  hunterSpawns: THREE.Vector3[];
  motherPos: THREE.Vector3;
  motherYaw: number;
  residenceDoorId: string;
}

export interface SlumWallBox {
  cx: number;
  baseY: number;
  cz: number;
  cosY: number;
  sinY: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface SlumDoorObj {
  id: string;
  townId: string;
  pivot: THREE.Group;
  closedBox: SlumWallBox;
  center: THREE.Vector3;
  halfExtents: THREE.Vector3;
  cosY: number;
  sinY: number;
  isOpen: boolean;
}

export interface SlumChestObj {
  id: string;
  lootSeed: number;
  center: THREE.Vector3;
  halfExtents: THREE.Vector3;
  cosY: number;
  sinY: number;
}

export interface GoblinSlumTown {
  id: string;
  cellKey: string;
  center: THREE.Vector3;
  group: THREE.Group;
  walls: SlumWallBox[];
  tents: TentCollider[];
  sacks: TentSack[];
  doors: SlumDoorObj[];
  chests: SlumChestObj[];
  peasantSpawns: THREE.Vector3[];
  hunterSpawns: THREE.Vector3[];
  motherPos: THREE.Vector3;
  motherYaw: number;
  residenceDoorId: string;
  spawnedMobs: boolean;
}

export interface PendingRtSpawn {
  rtId: string;
  center: THREE.Vector3;
  tokarSpawns: THREE.Vector3[];
  boarSpawns: THREE.Vector3[];
}

export interface PendingMineSpawn {
  mineId: string;
  center: THREE.Vector3;
  prospectorSpawns: THREE.Vector3[];
}

export interface RTTownObj {
  id: string;
  cellKey: string;
  center: THREE.Vector3;
  group: THREE.Group;
  walls: SlumWallBox[];
  chests: SlumChestObj[];
  tokarSpawns: THREE.Vector3[];
  boarSpawns: THREE.Vector3[];
  spawnedMobs: boolean;
}

export interface AbandonedMineObj {
  id: string;
  cellKey: string;
  center: THREE.Vector3;
  group: THREE.Group;
  walls: SlumWallBox[];
  minecarts: SlumChestObj[];
  prospectorSpawns: THREE.Vector3[];
  spawnedMobs: boolean;
}

// Shared materials and geometries across all tents & sacks (disposed cleanly on unmount)
export class SettlementManager {
  public readonly container = new THREE.Group();
  private readonly settlements = new Map<string, GoblinSettlement>();
  private readonly slumTowns = new Map<string, GoblinSlumTown>();
  private readonly rtTowns = new Map<string, RTTownObj>();
  private readonly abandonedMines = new Map<string, AbandonedMineObj>();
  private readonly structures = new Map<string, DestructibleStructure>();
  private readonly checkedCells = new Set<string>();
  private readonly checkedWlCells = new Set<string>();
  private readonly checkedSlumCells = new Set<string>();
  private readonly checkedRtCells = new Set<string>();
  private readonly checkedMineCells = new Set<string>();
  private readonly pendingSpawns: PendingCampSpawn[] = [];
  private readonly pendingSlumSpawns: PendingSlumSpawn[] = [];
  private readonly pendingRtSpawns: PendingRtSpawn[] = [];
  private readonly pendingMineSpawns: PendingMineSpawn[] = [];
  private readonly mergedGeos: THREE.BufferGeometry[] = [];
  private animClock = 0;

  private readonly campfireLight = new THREE.PointLight(0xff8c32, 0, 28, 1.35);

  private readonly clayWallTex = this.createClayPlasterTexture(false);
  private readonly clayDarkTex = this.createClayPlasterTexture(true);
  private readonly thatchTex = this.createThatchTexture(false);
  private readonly thatchDarkTex = this.createThatchTexture(true);
  private readonly timberTex = this.createTimberTexture();
  private readonly concreteTex = this.createConcreteFacadeTexture(false);
  private readonly concreteDarkTex = this.createConcreteFacadeTexture(true);

  private readonly woodMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.timberTex });
  private readonly clayWallMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.clayWallTex });
  private readonly clayDarkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.clayDarkTex });
  private readonly thatchMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.thatchTex, side: THREE.DoubleSide });
  private readonly thatchDarkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.thatchDarkTex, side: THREE.DoubleSide });
  private readonly concreteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.concreteTex });
  private readonly concreteDarkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.concreteDarkTex });
  private readonly asphaltMat = new THREE.MeshLambertMaterial({ color: 0x2a2b30 });
  private readonly roadStripeMat = new THREE.MeshLambertMaterial({ color: 0xa1a1aa });
  private readonly windowGlassMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  private readonly steelMat = new THREE.MeshLambertMaterial({ color: 0x52525b });
  private readonly doorWoodMat = new THREE.MeshLambertMaterial({ color: 0x7c4f2b, map: this.timberTex });
  private readonly doorIronMat = new THREE.MeshLambertMaterial({ color: 0x52525b });
  private readonly bannerMat = new THREE.MeshLambertMaterial({ color: 0x7f1d1d, side: THREE.DoubleSide });
  private readonly chestWoodMat = new THREE.MeshLambertMaterial({ color: 0x7c4a21 });
  private readonly chestTrimMat = new THREE.MeshLambertMaterial({ color: 0xa1a1aa });
  private readonly tarpMatA = new THREE.MeshLambertMaterial({
    color: 0x8f714e,
    side: THREE.DoubleSide,
  });
  private readonly tarpMatB = new THREE.MeshLambertMaterial({
    color: 0x735638,
    side: THREE.DoubleSide,
  });
  private readonly patchMat = new THREE.MeshLambertMaterial({
    color: 0xa4855e,
    side: THREE.DoubleSide,
  });
  private readonly hideMat = new THREE.MeshLambertMaterial({
    color: 0x5c3c28,
  });
  private readonly stoneMat = new THREE.MeshLambertMaterial({ color: 0x52525b });
  private readonly emberMat = new THREE.MeshLambertMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 3.1,
  });
  private readonly flameMat = new THREE.MeshLambertMaterial({
    color: 0xfde047,
    emissive: 0xff8c1a,
    emissiveIntensity: 4.0,
  });
  private readonly unlitAshMat = new THREE.MeshLambertMaterial({
    color: 0x27272a,
  });
  private readonly sackMat = new THREE.MeshLambertMaterial({ color: 0xa16207 });
  private readonly sackTieMat = new THREE.MeshLambertMaterial({
    color: 0xfacc15,
    emissive: 0x713f12,
    emissiveIntensity: 0.45,
  });
  private readonly sackShineMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  private readonly poleGeo = new THREE.BoxGeometry(0.11, 2.05, 0.11);
  private readonly ridgeGeo = new THREE.BoxGeometry(0.1, 0.1, 2.75);
  private readonly roofPanelGeo = new THREE.BoxGeometry(1.55, 0.07, 2.8);
  private readonly sideWallGeo = new THREE.BoxGeometry(0.08, 1.05, 2.72);
  private readonly backWallGeo = new THREE.BoxGeometry(2.35, 1.35, 0.08);
  private readonly patchGeo = new THREE.BoxGeometry(0.7, 0.08, 0.85);
  private readonly rugGeo = new THREE.BoxGeometry(1.75, 0.05, 2.1);
  private readonly stoneGeo = new THREE.BoxGeometry(0.28, 0.18, 0.28);
  private readonly fireLogGeo = new THREE.BoxGeometry(0.14, 0.14, 0.92);
  private readonly emberGeo = new THREE.BoxGeometry(0.46, 0.14, 0.46);
  private readonly flameCoreGeo = new THREE.BoxGeometry(0.22, 0.34, 0.22);
  private readonly flameTipGeo = new THREE.BoxGeometry(0.12, 0.24, 0.12);
  private readonly sackBodyGeo = new THREE.BoxGeometry(0.52, 0.48, 0.46);
  private readonly sackNeckGeo = new THREE.BoxGeometry(0.28, 0.18, 0.28);
  private readonly sackTieGeo = new THREE.BoxGeometry(0.32, 0.07, 0.32);
  private readonly sackRingGeo = new THREE.RingGeometry(0.32, 0.44, 16);
  private readonly unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  constructor(
    private readonly world: VoxelWorld,
    private readonly seed: number,
  ) {
    this.sackRingGeo.rotateX(-Math.PI / 2);
    this.campfireLight.position.set(0, -1000, 0);
    this.container.add(this.campfireLight);
  }

  private createClayPlasterTexture(dark: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = dark ? '#785a40' : '#9c7c5c';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      const offset = (y / 8) % 2 === 0 ? 0 : 8;
      for (let x = -8; x < 64; x += 16) {
        const shade = ((x * 7 + y * 13) & 15) - 7;
        const r = (dark ? 116 : 152) + shade;
        const g = (dark ? 88 : 120) + shade;
        const b = (dark ? 62 : 88) + shade;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + offset + 1, y + 1, 14, 6);
      }
      ctx.fillStyle = dark ? 'rgba(35,22,12,0.45)' : 'rgba(58,38,22,0.34)';
      ctx.fillRect(0, y, 64, 1);
    }
    // Weathering & mud cracks
    ctx.fillStyle = dark ? 'rgba(42,26,14,0.35)' : 'rgba(78,56,36,0.28)';
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 29 + 11) % 60);
      const ry = ((i * 19 + 5) % 60);
      ctx.fillRect(rx, ry, 2 + (i % 3), 2);
    }
    ctx.fillStyle = dark ? 'rgba(138,112,86,0.22)' : 'rgba(182,150,114,0.26)';
    for (let i = 0; i < 16; i++) {
      const rx = ((i * 37 + 3) % 58);
      const ry = ((i * 23 + 9) % 58);
      ctx.fillRect(rx, ry, 4, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private createConcreteFacadeTexture(dark: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = dark ? '#585c63' : '#868b92';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) {
      ctx.fillStyle = dark ? 'rgba(30,32,36,0.42)' : 'rgba(48,52,58,0.35)';
      ctx.fillRect(0, y, 64, 1);
      for (let x = 0; x < 64; x += 16) {
        const j = ((x * 7 + y * 11) % 14) - 7;
        const base = (dark ? 88 : 134) + j;
        ctx.fillStyle = `rgb(${base},${base + 2},${base + 5})`;
        ctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
    ctx.fillStyle = 'rgba(28,30,34,0.22)';
    for (let i = 0; i < 36; i++) {
      ctx.fillRect((i * 19) % 62, (i * 29) % 62, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private createThatchTexture(dark: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = dark ? '#8d7236' : '#baa054';
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 2) {
      const jitter = ((x * 17) % 18) - 9;
      const r = (dark ? 142 : 186) + jitter;
      const g = (dark ? 114 : 158) + jitter;
      const b = (dark ? 52 : 82) + Math.round(jitter * 0.5);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, 0, 1, 64);
    }
    // Layered straw tiers & shadow overlap
    for (let y = 0; y < 64; y += 12) {
      ctx.fillStyle = dark ? 'rgba(42,30,10,0.42)' : 'rgba(68,52,18,0.34)';
      ctx.fillRect(0, y, 64, 2);
      ctx.fillStyle = dark ? 'rgba(195,165,92,0.28)' : 'rgba(228,202,126,0.34)';
      ctx.fillRect(0, y + 2, 64, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private createTimberTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#684222';
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 4) {
      const shade = ((x * 11) % 16) - 8;
      ctx.fillStyle = `rgb(${102 + shade},${65 + Math.round(shade * 0.7)},${34 + Math.round(shade * 0.4)})`;
      ctx.fillRect(x, 0, 3, 64);
      ctx.fillStyle = 'rgba(30,18,8,0.45)';
      ctx.fillRect(x + 3, 0, 1, 64);
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(28,16,8,0.36)';
      ctx.fillRect((i * 19) % 60, (i * 23) % 58, 2, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private buildSackMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.sackBodyGeo, this.sackMat);
    body.position.y = 0.24;
    body.castShadow = true;
    const neck = new THREE.Mesh(this.sackNeckGeo, this.sackMat);
    neck.position.y = 0.54;
    const tie = new THREE.Mesh(this.sackTieGeo, this.sackTieMat);
    tie.position.y = 0.47;
    const ring = new THREE.Mesh(this.sackRingGeo, this.sackShineMat);
    ring.position.y = 0.03;
    g.add(body, neck, tie, ring);
    g.scale.setScalar(0.65);
    return g;
  }

  private buildTentMesh(variantSeed: number): THREE.Group {
    const g = new THREE.Group();
    const tarpMain = variantSeed < 0.5 ? this.tarpMatA : this.tarpMatB;

    // 4 upright corner stakes + 2 center ridge stakes
    const stakeCoords: [number, number, number][] = [
      [-1.12, 0.55, -1.25],
      [1.12, 0.55, -1.25],
      [-1.12, 0.55, 1.25],
      [1.12, 0.55, 1.25],
      [0, 1.02, -1.3],
      [0, 1.02, 1.3],
    ];
    for (const [sx, sy, sz] of stakeCoords) {
      const stake = new THREE.Mesh(this.poleGeo, this.woodMat);
      stake.scale.y = sy > 0.8 ? 1.02 : 0.58;
      stake.position.set(sx, sy, sz);
      stake.castShadow = true;
      g.add(stake);
    }

    const ridge = new THREE.Mesh(this.ridgeGeo, this.woodMat);
    ridge.position.set(0, 2.02, 0);
    ridge.castShadow = true;
    g.add(ridge);

    const leftSlope = new THREE.Mesh(this.roofPanelGeo, tarpMain);
    leftSlope.position.set(-0.62, 1.56, 0);
    leftSlope.rotation.z = 0.68;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;

    const rightSlope = new THREE.Mesh(this.roofPanelGeo, tarpMain);
    rightSlope.position.set(0.62, 1.56, 0);
    rightSlope.rotation.z = -0.68;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;

    const patch = new THREE.Mesh(this.patchGeo, this.patchMat);
    patch.position.set(variantSeed < 0.5 ? -0.58 : 0.58, 1.62, (variantSeed - 0.5) * 0.9);
    patch.rotation.z = variantSeed < 0.5 ? 0.68 : -0.68;

    const leftWall = new THREE.Mesh(this.sideWallGeo, tarpMain);
    leftWall.position.set(-1.14, 0.52, 0);
    leftWall.castShadow = true;
    const rightWall = new THREE.Mesh(this.sideWallGeo, tarpMain);
    rightWall.position.set(1.14, 0.52, 0);
    rightWall.castShadow = true;
    const backWall = new THREE.Mesh(this.backWallGeo, this.tarpMatB);
    backWall.position.set(0, 0.72, -1.28);
    backWall.castShadow = true;

    const rug = new THREE.Mesh(this.rugGeo, this.hideMat);
    rug.position.set(0, 0.025, 0);
    rug.receiveShadow = true;

    g.add(leftSlope, rightSlope, patch, leftWall, rightWall, backWall, rug);
    this.bakeGroupByMaterial(g);
    return g;
  }

  private buildCampfireMesh(): {
    group: THREE.Group;
    embers: THREE.Mesh;
    flames: THREE.Group;
    unlit: THREE.Mesh;
  } {
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(this.stoneGeo, this.stoneMat);
      st.position.set(Math.cos(ang) * 0.66, 0.09, Math.sin(ang) * 0.66);
      st.rotation.y = ang;
      g.add(st);
    }
    const log1 = new THREE.Mesh(this.fireLogGeo, this.woodMat);
    log1.position.y = 0.09;
    log1.rotation.y = 0.55;
    const log2 = new THREE.Mesh(this.fireLogGeo, this.woodMat);
    log2.position.y = 0.13;
    log2.rotation.y = -0.65;

    const embers = new THREE.Mesh(this.emberGeo, this.emberMat);
    embers.position.y = 0.11;
    embers.visible = false;

    const unlit = new THREE.Mesh(this.emberGeo, this.unlitAshMat);
    unlit.position.y = 0.11;
    unlit.visible = true;

    const flames = new THREE.Group();
    const core = new THREE.Mesh(this.flameCoreGeo, this.flameMat);
    core.position.y = 0.3;
    core.rotation.y = 0.4;
    const tip = new THREE.Mesh(this.flameTipGeo, this.flameMat);
    tip.position.y = 0.52;
    tip.rotation.y = 0.8;
    flames.add(core, tip);
    flames.visible = false;

    g.add(log1, log2, embers, unlit, flames);
    return { group: g, embers, flames, unlit };
  }

  private tryCreateSettlementInCell(
    rcx: number,
    rcz: number,
    extraWasteland = false,
  ): boolean {
    const key = extraWasteland ? `wl:${rcx},${rcz}` : `${rcx},${rcz}`;
    const cacheSet = extraWasteland ? this.checkedWlCells : this.checkedCells;
    if (cacheSet.has(key)) return false;
    cacheSet.add(key);

    const cand = extraWasteland
      ? getWastelandExtraCampCandidate(rcx, rcz, this.seed)
      : getSettlementCampCandidate(rcx, rcz, this.seed);
    if (!cand) return false;

    const { cx, cz } = cand;
    if (
      this.world.isTundraAt(cx, cz) ||
      this.world.isDesertAt(cx, cz) ||
      this.world.isInfectedAt(cx, cz) ||
      this.world.isWaterColumn(cx, cz)
    ) {
      return false;
    }
    for (const s of this.settlements.values()) {
      if (Math.hypot(s.center.x - (cx + 0.5), s.center.z - (cz + 0.5)) < 90) {
        return false;
      }
    }
    const centerGroundY = this.world.getSurfaceY(cx, cz) + 1;
    if (centerGroundY <= WATER_LEVEL + 1 || this.world.isWaterColumn(cx, cz)) return true;

    const tentCount = 3 + Math.floor(hash2D(rcx, rcz, this.seed + 1704) * 3); // 3..5 tents
    const goblinCount = 5 + Math.floor(hash2D(rcx, rcz, this.seed + 1705) * 6); // 5..10 goblins

    const campId = `camp_${key}`;
    const campGroup = new THREE.Group();
    const campCenter = new THREE.Vector3(cx + 0.5, centerGroundY, cz + 0.5);

    const fireBuild = this.buildCampfireMesh();
    fireBuild.group.position.copy(campCenter);
    campGroup.add(fireBuild.group);

    this.structures.set(`struct_fire_${key}`, {
      id: `struct_fire_${key}`,
      kind: 'campfire',
      campId,
      mesh: fireBuild.group,
      center: new THREE.Vector3(campCenter.x, campCenter.y + 0.25, campCenter.z),
      halfExtents: new THREE.Vector3(0.82, 0.38, 0.82),
      cosY: 1,
      sinY: 0,
    });

    const tents: TentCollider[] = [];
    const sacks: TentSack[] = [];
    const baseAngle = hash2D(rcx, rcz, this.seed + 1706) * Math.PI * 2;

    for (let i = 0; i < tentCount; i++) {
      const ang =
        baseAngle +
        (i / tentCount) * Math.PI * 2 +
        (hash2D(rcx * 7 + i, rcz * 11 + i, this.seed + 1707) - 0.5) * 0.24;
      const dist = 5.6 + hash2D(rcx * 13 + i, rcz * 5, this.seed + 1708) * 1.6;
      const tx = cx + 0.5 + Math.cos(ang) * dist;
      const tz = cz + 0.5 + Math.sin(ang) * dist;

      if (
        this.world.isInfectedAt(tx, tz) ||
        this.world.isTundraAt(tx, tz) ||
        this.world.isDesertAt(tx, tz) ||
        this.world.isWaterColumn(tx, tz)
      ) {
        continue;
      }
      const ty = this.world.getSurfaceY(Math.floor(tx), Math.floor(tz)) + 1;
      if (ty <= WATER_LEVEL) continue;
      if (Math.abs(ty - centerGroundY) > 4) continue;

      // Tent front (+Z) faces inward toward the central campfire
      const yaw = Math.atan2(campCenter.x - tx, campCenter.z - tz);
      const tentMesh = this.buildTentMesh(hash2D(rcx + i, rcz - i, this.seed + 1709));
      tentMesh.position.set(tx, ty, tz);
      tentMesh.rotation.y = yaw;
      campGroup.add(tentMesh);

      const cosY = Math.cos(-yaw);
      const sinY = Math.sin(-yaw);
      const tentCollider: TentCollider = {
        cx: tx,
        baseY: ty,
        cz: tz,
        cosY,
        sinY,
        halfW: 1.22,
        halfD: 1.38,
        height: 2.0,
      };
      tents.push(tentCollider);

      this.structures.set(`struct_tent_${key}_${i}`, {
        id: `struct_tent_${key}_${i}`,
        kind: 'tent',
        campId,
        mesh: tentMesh,
        center: new THREE.Vector3(tx, ty + 1.0, tz),
        halfExtents: new THREE.Vector3(1.26, 1.05, 1.42),
        cosY,
        sinY,
        tentRef: tentCollider,
      });

      // Resource Sack spawns inside tent with 20% probability & smaller scale (0.65)
      if (hash2D(rcx * 17 + i, rcz * 19 + i, this.seed + 1719) < 0.20) {
        const sackWorld = new THREE.Vector3(tx, ty + 0.05, tz);
        const sackMesh = this.buildSackMesh();
        sackMesh.position.copy(sackWorld);
        sackMesh.rotation.y = yaw + 0.35;
        campGroup.add(sackMesh);
        sacks.push({
          id: `sack_${key}_${i}`,
          pos: sackWorld,
          baseY: ty + 0.05,
          phase: i * 1.3,
          collected: false,
          mesh: sackMesh,
        });
      }
    }

    if (tents.length < 2) {
      this.structures.delete(`struct_fire_${key}`);
      for (let i = 0; i < tentCount; i++) {
        this.structures.delete(`struct_tent_${key}_${i}`);
      }
      return true;
    }

    this.container.add(campGroup);
    const camp: GoblinSettlement = {
      id: campId,
      cellKey: key,
      center: campCenter,
      tentCount: tents.length,
      goblinCount,
      spawnedMobs: false,
      group: campGroup,
      tents,
      sacks,
      campfireMesh: fireBuild.group,
      campfireEmbers: fireBuild.embers,
      campfireFlames: fireBuild.flames,
      campfireUnlit: fireBuild.unlit,
    };
    this.settlements.set(key, camp);
    return true;
  }

  private buildRtBuilding(
    rtGroup: THREE.Group,
    cx: number,
    baseY: number,
    cz: number,
    yaw: number,
    width: number,
    depth: number,
    height: number,
    floors: number,
    withChest: boolean,
    chestId: string,
    lootSeed: number,
    walls: SlumWallBox[],
    chests: SlumChestObj[],
    darkStyle: boolean,
  ) {
    const g = new THREE.Group();
    g.position.set(cx, baseY, cz);
    g.rotation.y = yaw;
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const wThick = 0.42;
    const doorHalf = 1.05;
    const doorH = 2.6;
    const wallMat = darkStyle ? this.concreteDarkMat : this.concreteMat;
    const trimMat = darkStyle ? this.concreteMat : this.concreteDarkMat;
    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);

    const toWorld = (lx: number, lz: number): [number, number] => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      return [cx + lx * cy + lz * sy, cz - lx * sy + lz * cy];
    };

    // Concrete foundation slab
    this.addBoxPart(g, this.concreteDarkMat, width + 0.4, 0.2, depth + 0.4, 0, 0.08, 0);
    // Back & Side exterior concrete walls
    this.addBoxPart(g, wallMat, width, height, wThick, 0, height * 0.5, -hd + wThick * 0.5);
    this.addBoxPart(g, wallMat, wThick, height, depth - wThick, -hw + wThick * 0.5, height * 0.5, 0);
    this.addBoxPart(g, wallMat, wThick, height, depth - wThick, hw - wThick * 0.5, height * 0.5, 0);

    // Front wall with open doorway
    const segW = Math.max(0.6, hw - doorHalf);
    const segCenterX = doorHalf + segW * 0.5;
    this.addBoxPart(g, wallMat, segW, height, wThick, -segCenterX, height * 0.5, hd - wThick * 0.5);
    this.addBoxPart(g, wallMat, segW, height, wThick, segCenterX, height * 0.5, hd - wThick * 0.5);
    this.addBoxPart(g, trimMat, doorHalf * 2 + 0.16, Math.max(0.5, height - doorH), wThick, 0, doorH + (height - doorH) * 0.5, hd - wThick * 0.5);

    // Rooftop slab & ruined parapet
    this.addBoxPart(g, trimMat, width + 0.24, 0.34, depth + 0.24, 0, height + 0.14, 0);
    this.addBoxPart(g, trimMat, width + 0.24, 0.55, 0.28, 0, height + 0.56, -hd);
    this.addBoxPart(g, trimMat, 0.28, 0.55, depth + 0.2, -hw, height + 0.56, 0);
    this.addBoxPart(g, trimMat, 0.28, 0.55, depth + 0.2, hw, height + 0.56, 0);
    this.addBoxPart(g, this.steelMat, 1.8, 0.85, 1.5, -hw * 0.35, height + 0.72, -hd * 0.25);

    // Gridded dark window facade panels across stories above ground doorway
    const colsX = Math.max(2, Math.floor((width - 1.2) / 1.8));
    const colsZ = Math.max(2, Math.floor((depth - 1.2) / 1.8));
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl === 0 ? 1.55 : 2.95 + (fl - 1) * 2.85;
      if (fy + 0.8 > height - 0.3) continue;
      // Floor band ledge
      this.addBoxPart(g, trimMat, width + 0.2, 0.14, depth + 0.2, 0, fy + 1.15, 0);
      for (let ci = 0; ci < colsX; ci++) {
        const wx = -hw + 1.1 + ((width - 2.2) * (ci + 0.5)) / colsX;
        if (fl === 0 && Math.abs(wx) < doorHalf + 0.45) continue;
        this.addBoxPart(g, this.windowGlassMat, 0.96, 1.15, 0.12, wx, fy, hd + 0.02);
        this.addBoxPart(g, this.windowGlassMat, 0.96, 1.15, 0.12, wx, fy, -hd - 0.02);
      }
      for (let ci = 0; ci < colsZ; ci++) {
        const wz = -hd + 1.1 + ((depth - 2.2) * (ci + 0.5)) / colsZ;
        this.addBoxPart(g, this.windowGlassMat, 0.12, 1.15, 0.96, -hw - 0.02, fy, wz);
        this.addBoxPart(g, this.windowGlassMat, 0.12, 1.15, 0.96, hw + 0.02, fy, wz);
      }
    }

    // Wall & roof colliders (leaving doorway open for player)
    const addLocalWall = (lx: number, lz: number, w: number, d: number, yOff = 0, hOverride?: number) => {
      const [wx, wz] = toWorld(lx, lz);
      walls.push({
        cx: wx,
        baseY: baseY + yOff,
        cz: wz,
        cosY,
        sinY,
        halfW: w * 0.5,
        halfD: d * 0.5,
        height: hOverride ?? height,
      });
    };
    addLocalWall(0, -hd + wThick * 0.5, width, wThick);
    addLocalWall(-hw + wThick * 0.5, 0, wThick, depth);
    addLocalWall(hw - wThick * 0.5, 0, wThick, depth);
    addLocalWall(-segCenterX, hd - wThick * 0.5, segW, wThick);
    addLocalWall(segCenterX, hd - wThick * 0.5, segW, wThick);
    addLocalWall(0, hd - wThick * 0.5, doorHalf * 2 + 0.15, wThick, doorH, Math.max(0.5, height - doorH));
    addLocalWall(0, 0, width + 0.25, depth + 0.25, height, 0.6);

    if (withChest) {
      const [chx, chz] = toWorld(hw - 1.15, -hd + 1.05);
      this.buildSlumChest(rtGroup, chestId, lootSeed, chx, baseY + 0.14, chz, yaw, chests, walls);
    }

    this.bakeGroupByMaterial(g);
    rtGroup.add(g);
  }

  private tryCreateRTTownInCell(rcx: number, rcz: number): boolean {
    const key = `rt:${rcx},${rcz}`;
    if (this.checkedRtCells.has(key)) return false;
    this.checkedRtCells.add(key);

    const cand = getRTTownCandidate(rcx, rcz, this.seed);
    if (!cand) return false;

    const { cx, cz } = cand;
    const centerY = this.world.getSurfaceY(cx, cz) + 1;
    if (centerY <= WATER_LEVEL + 1 || this.world.isWaterColumn(cx, cz)) return true;

    const rtGroup = new THREE.Group();
    const rtCenter = new THREE.Vector3(cx + 0.5, centerY, cz + 0.5);
    const walls: SlumWallBox[] = [];
    const chests: SlumChestObj[] = [];

    // 1. Asphalt cross avenues + center plaza matching urban RT layout
    const roadGroup = new THREE.Group();
    roadGroup.position.set(cx + 0.5, centerY, cz + 0.5);
    this.addBoxPart(roadGroup, this.asphaltMat, 64, 0.12, 7.6, 0, 0.04, 0);
    this.addBoxPart(roadGroup, this.asphaltMat, 7.6, 0.12, 64, 0, 0.04, 0);
    this.addBoxPart(roadGroup, this.asphaltMat, 52, 0.11, 5.4, 0, 0.035, -18);
    this.addBoxPart(roadGroup, this.asphaltMat, 5.4, 0.11, 52, 18, 0.035, 0);
    for (let s = -28; s <= 28; s += 4.5) {
      this.addBoxPart(roadGroup, this.roadStripeMat, 2.2, 0.02, 0.24, s, 0.11, 0);
      this.addBoxPart(roadGroup, this.roadStripeMat, 0.24, 0.02, 2.2, 0, 0.11, s);
    }
    this.bakeGroupByMaterial(roadGroup);
    rtGroup.add(roadGroup);

    // 2. Ruined high-rises & concrete urban blocks around the asphalt grid
    const buildingSpecs: {
      dx: number;
      dz: number;
      yaw: number;
      w: number;
      d: number;
      h: number;
      floors: number;
      hasChest: boolean;
      dark: boolean;
    }[] = [
      { dx: -12, dz: -10, yaw: 0, w: 9.2, d: 8.6, h: 19.5, floors: 6, hasChest: true, dark: true },
      { dx: 11, dz: -10.5, yaw: 0, w: 8.4, d: 8.0, h: 14.5, floors: 5, hasChest: true, dark: false },
      { dx: -11.5, dz: 10.5, yaw: Math.PI, w: 8.2, d: 7.4, h: 8.8, floors: 3, hasChest: true, dark: false },
      { dx: 11.5, dz: 10.0, yaw: Math.PI, w: 9.6, d: 8.2, h: 11.2, floors: 4, hasChest: true, dark: true },
      { dx: -24, dz: 9.5, yaw: Math.PI * 0.5, w: 6.8, d: 6.6, h: 6.4, floors: 2, hasChest: hash2D(rcx, rcz, this.seed + 2610) < 0.65, dark: false },
      { dx: 25, dz: -9.0, yaw: -Math.PI * 0.5, w: 7.2, d: 6.8, h: 7.4, floors: 2, hasChest: hash2D(rcx + 3, rcz, this.seed + 2611) < 0.5, dark: true },
    ];

    for (let bi = 0; bi < buildingSpecs.length; bi++) {
      const b = buildingSpecs[bi];
      const bx = cx + 0.5 + b.dx;
      const bz = cz + 0.5 + b.dz;
      const by = this.world.getSurfaceY(Math.floor(bx), Math.floor(bz)) + 1;
      this.buildRtBuilding(
        rtGroup,
        bx,
        by,
        bz,
        b.yaw,
        b.w,
        b.d,
        b.h,
        b.floors,
        b.hasChest,
        `rt_chest_${rcx}_${rcz}_${bi}`,
        Math.floor(hash2D(rcx * 13 + bi, rcz * 17 - bi, this.seed + 2620) * 1e7),
        walls,
        chests,
        b.dark,
      );
    }

    // 3. Spawn Tokars patrolling avenues & Irradiated Boars near RT outskirts
    const tokarCount = 4 + Math.floor(hash2D(rcx, rcz, this.seed + 2631) * 3); // 4..6 Tokars
    const boarCount = 3 + Math.floor(hash2D(rcx, rcz, this.seed + 2632) * 3); // 3..5 Irradiated Boars
    const tokarSpawns: THREE.Vector3[] = [];
    const boarSpawns: THREE.Vector3[] = [];
    for (let ti = 0; ti < tokarCount; ti++) {
      const onX = ti % 2 === 0;
      const off = (hash2D(rcx + ti, rcz, this.seed + 2633) - 0.5) * 38;
      const sx = cx + 0.5 + (onX ? off : (ti % 4 === 1 ? 1.8 : -1.8));
      const sz = cz + 0.5 + (onX ? (ti % 4 === 0 ? 1.8 : -1.8) : off);
      const sy = this.world.getSurfaceY(Math.floor(sx), Math.floor(sz)) + 1;
      tokarSpawns.push(new THREE.Vector3(sx, sy + 0.1, sz));
    }
    for (let bi = 0; bi < boarCount; bi++) {
      const ang = (bi / boarCount) * Math.PI * 2 + 0.4;
      const dist = 24 + hash2D(rcx, rcz + bi, this.seed + 2634) * 12;
      const sx = cx + 0.5 + Math.cos(ang) * dist;
      const sz = cz + 0.5 + Math.sin(ang) * dist;
      const sy = this.world.getSurfaceY(Math.floor(sx), Math.floor(sz)) + 1;
      boarSpawns.push(new THREE.Vector3(sx, sy + 0.1, sz));
    }

    this.container.add(rtGroup);
    this.rtTowns.set(key, {
      id: key,
      cellKey: key,
      center: rtCenter,
      group: rtGroup,
      walls,
      chests,
      tokarSpawns,
      boarSpawns,
      spawnedMobs: false,
    });
    return true;
  }

  private buildMinecartProp(
    parent: THREE.Group,
    cartId: string,
    lootSeed: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    minecarts: SlumChestObj[],
    walls: SlumWallBox[],
  ) {
    const g = new THREE.Group();
    g.position.set(wx, wy, wz);
    g.rotation.y = yaw;

    // Iron wheels & wooden/iron minecart bin
    for (const wzOff of [-0.36, 0.36]) {
      for (const wxOff of [-0.38, 0.38]) {
        this.addBoxPart(g, this.steelMat, 0.08, 0.22, 0.22, wxOff, 0.12, wzOff);
      }
      this.addBoxPart(g, this.steelMat, 0.84, 0.06, 0.06, 0, 0.12, wzOff);
    }
    this.addBoxPart(g, this.chestWoodMat, 0.86, 0.12, 1.18, 0, 0.24, 0);
    this.addBoxPart(g, this.chestWoodMat, 0.08, 0.52, 1.18, -0.4, 0.52, 0);
    this.addBoxPart(g, this.chestWoodMat, 0.08, 0.52, 1.18, 0.4, 0.52, 0);
    this.addBoxPart(g, this.chestWoodMat, 0.78, 0.52, 0.08, 0, 0.52, -0.55);
    this.addBoxPart(g, this.chestWoodMat, 0.78, 0.52, 0.08, 0, 0.52, 0.55);
    // Steel rim & ore heap inside
    this.addBoxPart(g, this.steelMat, 0.9, 0.08, 1.22, 0, 0.78, 0);
    this.addBoxPart(g, this.concreteDarkMat, 0.52, 0.22, 0.72, 0, 0.42, 0);

    this.bakeGroupByMaterial(g);
    parent.add(g);

    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);
    minecarts.push({
      id: cartId,
      lootSeed,
      center: new THREE.Vector3(wx, wy + 0.42, wz),
      halfExtents: new THREE.Vector3(0.54, 0.44, 0.68),
      cosY,
      sinY,
    });
    walls.push({
      cx: wx,
      baseY: wy,
      cz: wz,
      cosY,
      sinY,
      halfW: 0.46,
      halfD: 0.62,
      height: 0.82,
    });
  }

  private tryCreateAbandonedMineInCell(rcx: number, rcz: number): boolean {
    const key = `mine:${rcx},${rcz}`;
    if (this.checkedMineCells.has(key)) return false;
    this.checkedMineCells.add(key);

    const cand = getAbandonedMineCandidate(rcx, rcz, this.seed);
    if (!cand) return false;

    const mineGroup = new THREE.Group();
    const center = new THREE.Vector3(cand.ex + 0.5, cand.floorY + 1, cand.ez + 0.5);
    const walls: SlumWallBox[] = [];
    const minecarts: SlumChestObj[] = [];

    // Iron rails + wooden sleepers down main gallery & branches
    const railHolder = new THREE.Group();
    const buildRailStrip = (sx: number, sz: number, dx: number, dz: number, len: number, yBase: number) => {
      const yaw = Math.atan2(dx, dz);
      const seg = new THREE.Group();
      seg.position.set(sx + dx * (len * 0.5), yBase, sz + dz * (len * 0.5));
      seg.rotation.y = yaw;
      this.addBoxPart(seg, this.steelMat, 0.07, 0.06, len, -0.34, 0.04, 0);
      this.addBoxPart(seg, this.steelMat, 0.07, 0.06, len, 0.34, 0.04, 0);
      for (let z = -len * 0.48; z <= len * 0.48; z += 1.2) {
        this.addBoxPart(seg, this.woodMat, 0.92, 0.04, 0.16, 0, 0.02, z);
      }
      railHolder.add(seg);
    };
    buildRailStrip(cand.ex, cand.ez, cand.dirX, cand.dirZ, cand.length - 1, cand.floorY + 1);
    for (const br of cand.branches) {
      buildRailStrip(br.startX, br.startZ, br.dirX, br.dirZ, br.length - 1, cand.floorY + 1);
    }
    this.bakeGroupByMaterial(railHolder);
    mineGroup.add(railHolder);

    for (let mi = 0; mi < cand.minecarts.length; mi++) {
      const mc = cand.minecarts[mi];
      this.buildMinecartProp(
        mineGroup,
        `minecart_${rcx}_${rcz}_${mi}`,
        mc.lootSeed,
        mc.x,
        mc.y,
        mc.z,
        mc.yaw,
        minecarts,
        walls,
      );
    }

    const prospectorSpawns: THREE.Vector3[] = [
      new THREE.Vector3(cand.ex + cand.dirX * 10, cand.floorY + 1.1, cand.ez + cand.dirZ * 10),
      new THREE.Vector3(cand.ex + cand.dirX * 22, cand.floorY + 1.1, cand.ez + cand.dirZ * 22),
      new THREE.Vector3(cand.branches[0].startX + cand.branches[0].dirX * 6, cand.floorY + 1.1, cand.branches[0].startZ + cand.branches[0].dirZ * 6),
      new THREE.Vector3(cand.branches[1].startX + cand.branches[1].dirX * 7, cand.floorY + 1.1, cand.branches[1].startZ + cand.branches[1].dirZ * 7),
    ];

    this.container.add(mineGroup);
    this.abandonedMines.set(key, {
      id: key,
      cellKey: key,
      center,
      group: mineGroup,
      walls,
      minecarts,
      prospectorSpawns,
      spawnedMobs: false,
    });
    return true;
  }
}

  private addBoxPart(
    parent: THREE.Object3D,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitBoxGeo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    if (rx !== 0 || ry !== 0 || rz !== 0) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  private bakeGroupByMaterial(root: THREE.Group) {
    root.updateMatrixWorld(true);
    const invRoot = root.matrixWorld.clone().invert();
    const relMat = new THREE.Matrix4();
    const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }>();

    const collect = (obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh && !Array.isArray(obj.material)) {
        const geo = obj.geometry.clone();
        relMat.multiplyMatrices(invRoot, obj.matrixWorld);
        geo.applyMatrix4(relMat);
        let bucket = byMat.get(obj.material);
        if (!bucket) {
          bucket = { geos: [], castShadow: obj.castShadow, receiveShadow: obj.receiveShadow };
          byMat.set(obj.material, bucket);
        } else {
          bucket.castShadow = bucket.castShadow || obj.castShadow;
          bucket.receiveShadow = bucket.receiveShadow || obj.receiveShadow;
        }
        bucket.geos.push(geo);
      }
      for (const child of obj.children) collect(child);
    };
    collect(root);

    root.clear();
    for (const [mat, bucket] of byMat.entries()) {
      const merged =
        bucket.geos.length === 1
          ? bucket.geos[0]
          : mergeGeometries(bucket.geos, false);
      if (bucket.geos.length > 1) {
        for (const bg of bucket.geos) bg.dispose();
      }
      if (!merged) continue;
      this.mergedGeos.push(merged);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      root.add(mesh);
    }
  }

  private buildStrawBed(parent: THREE.Group, lx: number, ly: number, lz: number, rotY = 0) {
    const bed = new THREE.Group();
    bed.position.set(lx, ly, lz);
    bed.rotation.y = rotY;
    this.addBoxPart(bed, this.woodMat, 0.96, 0.18, 1.75, 0, 0.09, 0);
    this.addBoxPart(bed, this.thatchMat, 0.84, 0.16, 1.62, 0, 0.24, 0);
    this.addBoxPart(bed, this.thatchDarkMat, 0.72, 0.12, 0.42, 0, 0.34, -0.52);
    parent.add(bed);
  }

  private buildSlumChest(
    townGroup: THREE.Group,
    chestId: string,
    lootSeed: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    chests: SlumChestObj[],
    walls: SlumWallBox[],
  ) {
    const g = new THREE.Group();
    g.position.set(wx, wy, wz);
    g.rotation.y = yaw;
    this.addBoxPart(g, this.chestWoodMat, 0.92, 0.62, 0.64, 0, 0.31, 0);
    this.addBoxPart(g, this.chestTrimMat, 0.96, 0.08, 0.68, 0, 0.48, 0);
    this.addBoxPart(g, this.chestTrimMat, 0.14, 0.16, 0.08, 0, 0.44, 0.34);
    townGroup.add(g);

    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);
    chests.push({
      id: chestId,
      lootSeed,
      center: new THREE.Vector3(wx, wy + 0.32, wz),
      halfExtents: new THREE.Vector3(0.5, 0.36, 0.38),
      cosY,
      sinY,
    });
    walls.push({
      cx: wx,
      baseY: wy,
      cz: wz,
      cosY,
      sinY,
      halfW: 0.46,
      halfD: 0.32,
      height: 0.65,
    });
  }

  private buildSlumHutRoom(
    townGroup: THREE.Group,
    cx: number,
    baseY: number,
    cz: number,
    yaw: number,
    width: number,
    depth: number,
    wallH: number,
    ruined: boolean,
    withBed: boolean,
    withChest: boolean,
    chestId: string,
    lootSeed: number,
    walls: SlumWallBox[],
    chests: SlumChestObj[],
  ) {
    const g = new THREE.Group();
    g.position.set(cx, baseY, cz);
    g.rotation.y = yaw;

    const hw = width * 0.5;
    const hd = depth * 0.5;
    const wallThick = 0.32;
    const doorHalf = 0.72;
    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);

    const toWorld = (lx: number, lz: number): [number, number] => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      return [cx + lx * cy + lz * sy, cz - lx * sy + lz * cy];
    };

    // Clay foundation plinth & timber corner posts
    this.addBoxPart(g, this.clayDarkMat, width + 0.28, 0.16, depth + 0.28, 0, 0.06, 0);
    // Back wall (no windows)
    this.addBoxPart(g, this.clayWallMat, width, wallH, wallThick, 0, wallH * 0.5, -hd + wallThick * 0.5);
    // Left wall (no windows)
    this.addBoxPart(g, this.clayWallMat, wallThick, wallH, depth - wallThick, -hw + wallThick * 0.5, wallH * 0.5, 0);
    // Right wall (no windows)
    this.addBoxPart(g, this.clayWallMat, wallThick, wallH, depth - wallThick, hw - wallThick * 0.5, wallH * 0.5, 0);
    // Corner & mid timber framing beams + mud trim plinth
    for (const cxOff of [-hw + 0.08, hw - 0.08]) {
      for (const czOff of [-hd + 0.08, hd - 0.08]) {
        this.addBoxPart(g, this.woodMat, 0.2, wallH + 0.1, 0.2, cxOff, wallH * 0.5, czOff);
      }
    }
    this.addBoxPart(g, this.woodMat, width + 0.08, 0.14, 0.14, 0, wallH * 0.54, -hd + 0.04);
    this.addBoxPart(g, this.woodMat, 0.14, 0.14, depth + 0.08, -hw + 0.04, wallH * 0.54, 0);
    this.addBoxPart(g, this.woodMat, 0.14, 0.14, depth + 0.08, hw - 0.04, wallH * 0.54, 0);

    // Front wall segments with open doorway (no doors, no windows)
    const segW = Math.max(0.45, hw - doorHalf);
    const segCenterX = doorHalf + segW * 0.5;
    const frontWallH = ruined ? wallH * 0.72 : wallH;
    this.addBoxPart(g, this.clayWallMat, segW, frontWallH, wallThick, -segCenterX, frontWallH * 0.5, hd - wallThick * 0.5);
    this.addBoxPart(g, this.clayWallMat, segW, frontWallH, wallThick, segCenterX, frontWallH * 0.5, hd - wallThick * 0.5);
    // Timber doorway posts & threshold
    this.addBoxPart(g, this.woodMat, 0.16, frontWallH, 0.36, -doorHalf, frontWallH * 0.5, hd - wallThick * 0.5);
    this.addBoxPart(g, this.woodMat, 0.16, frontWallH, 0.36, doorHalf, frontWallH * 0.5, hd - wallThick * 0.5);
    this.addBoxPart(g, this.woodMat, doorHalf * 2 + 0.24, 0.12, 0.42, 0, 0.08, hd - wallThick * 0.5);
    if (!ruined) {
      this.addBoxPart(g, this.clayDarkMat, doorHalf * 2 + 0.1, 0.44, wallThick, 0, wallH - 0.22, hd - wallThick * 0.5);
      this.addBoxPart(g, this.woodMat, doorHalf * 2 + 0.32, 0.16, 0.38, 0, wallH - 0.42, hd - wallThick * 0.5);
    }

    if (ruined) {
      // Collapsed thatched roof caving over the entrance — impassable
      this.addBoxPart(g, this.thatchDarkMat, width * 0.85, 0.24, depth * 0.82, -0.15, wallH * 0.58, 0.25, 0.42, 0.18, 0.34);
      this.addBoxPart(g, this.thatchMat, width * 0.76, 0.22, depth * 0.72, 0.22, wallH * 0.44, hd * 0.42, 0.56, -0.14, -0.38);
      this.addBoxPart(g, this.woodMat, width * 0.82, 0.16, 0.16, 0, wallH * 0.32, hd * 0.68, 0, 0.24, -0.18);
      this.addBoxPart(g, this.clayDarkMat, 1.35, 0.75, 1.05, 0, 0.38, hd * 0.65, 0.08, 0.16, 0);
      walls.push({
        cx,
        baseY,
        cz,
        cosY,
        sinY,
        halfW: hw + 0.1,
        halfD: hd + 0.25,
        height: wallH + 0.8,
      });
    } else {
      // Layered gable thatched roof with rafter beam tails & straw ridge
      const slopeW = hw + 0.58;
      this.addBoxPart(g, this.thatchMat, slopeW, 0.2, depth + 0.6, -hw * 0.52, wallH + 0.48, 0, 0, 0, 0.52);
      this.addBoxPart(g, this.thatchDarkMat, slopeW, 0.2, depth + 0.6, hw * 0.52, wallH + 0.48, 0, 0, 0, -0.52);
      this.addBoxPart(g, this.thatchDarkMat, 0.44, 0.18, depth + 0.64, 0, wallH + 0.94, 0);
      this.addBoxPart(g, this.woodMat, 0.18, 0.18, depth + 0.76, 0, wallH + 0.96, 0);
      for (const rz of [-hd * 0.65, 0, hd * 0.65]) {
        this.addBoxPart(g, this.woodMat, width + 0.52, 0.12, 0.12, 0, wallH + 0.04, rz);
      }

      // Wall colliders leaving doorway open so player can walk inside
      const addLocalWall = (lx: number, lz: number, w: number, d: number, yOff = 0, hOverride?: number) => {
        const [wx, wz] = toWorld(lx, lz);
        walls.push({
          cx: wx,
          baseY: baseY + yOff,
          cz: wz,
          cosY,
          sinY,
          halfW: w * 0.5,
          halfD: d * 0.5,
          height: hOverride ?? (wallH + 0.4),
        });
      };
      addLocalWall(0, -hd + wallThick * 0.5, width, wallThick);
      addLocalWall(-hw + wallThick * 0.5, 0, wallThick, depth);
      addLocalWall(hw - wallThick * 0.5, 0, wallThick, depth);
      addLocalWall(-segCenterX, hd - wallThick * 0.5, segW, wallThick);
      addLocalWall(segCenterX, hd - wallThick * 0.5, segW, wallThick);
      // Solid stepped roof colliders so players/mobs cannot clip through hut roofs
      addLocalWall(-hw * 0.68, 0, hw * 0.82, depth + 0.4, wallH - 0.08, 0.72);
      addLocalWall(hw * 0.68, 0, hw * 0.82, depth + 0.4, wallH - 0.08, 0.72);
      addLocalWall(0, 0, width * 0.54, depth + 0.5, wallH + 0.36, 0.78);

      if (withBed) {
        this.buildStrawBed(g, -hw + 0.82, 0.08, -hd + 1.18, 0);
      }
      if (withChest) {
        const [chx, chz] = toWorld(hw - 0.82, -hd + 0.72);
        this.buildSlumChest(townGroup, chestId, lootSeed, chx, baseY + 0.08, chz, yaw, chests, walls);
      }
    }

    this.bakeGroupByMaterial(g);
    townGroup.add(g);
  }

  private tryCreateSlumTownInCell(rcx: number, rcz: number): boolean {
    const key = `slum:${rcx},${rcz}`;
    if (this.checkedSlumCells.has(key)) return false;
    this.checkedSlumCells.add(key);

    const cand = getSlumTownCandidate(rcx, rcz, this.seed);
    if (!cand) return false;

    const { cx, cz } = cand;
    if (!this.world.isWastelandAt(cx, cz)) return false;
    const centerY = this.world.getSurfaceY(cx, cz) + 1;
    if (centerY <= WATER_LEVEL + 1 || this.world.isWaterColumn(cx, cz)) return true;

    const townGroup = new THREE.Group();
    const townCenter = new THREE.Vector3(cx + 0.5, centerY, cz + 0.5);
    const walls: SlumWallBox[] = [];
    const tents: TentCollider[] = [];
    const sacks: TentSack[] = [];
    const doors: SlumDoorObj[] = [];
    const chests: SlumChestObj[] = [];

    // 1. Goblin Mother's Residence (5x larger Throne Hall behind locked/closed door + 3-4 chest rooms)
    const resCx = cx + 0.5;
    const resCz = cz - 14.0;
    const resYaw = 0; // faces +Z toward town square
    const resGroup = new THREE.Group();
    resGroup.position.set(resCx, centerY, resCz);

    const rW = 14.8;
    const rD = 13.8;
    const rH = 5.4;
    const rwThick = 0.44;
    const rDoorHalf = 1.25;
    const roofAngle = 0.391; // ridge rise 3.05 over half-width 7.4 -> roof meets side wall top cleanly
    const roofSlopeLen = 8.92;
    const roofMidX = 4.125;
    const roofMidY = rH + 1.5;

    // Main Throne Room shell with stone-clay plinth & timber pillars
    this.addBoxPart(resGroup, this.clayDarkMat, rW + 0.5, 0.18, rD + 0.5, 0, 0.06, 0);
    // Back wall
    this.addBoxPart(resGroup, this.clayWallMat, rW, rH, rwThick, 0, rH * 0.5, -rD * 0.5 + rwThick * 0.5);
    // Side walls
    this.addBoxPart(resGroup, this.clayWallMat, rwThick, rH, rD, -rW * 0.5 + rwThick * 0.5, rH * 0.5, 0);
    this.addBoxPart(resGroup, this.clayWallMat, rwThick, rH, rD, rW * 0.5 - rwThick * 0.5, rH * 0.5, 0);
    // Sealed stepped clay gables + timber rafters on front and back ends above rH
    const gableSteps = 7;
    const gableRise = 3.0;
    const stepH = gableRise / gableSteps;
    for (let gi = 0; gi < gableSteps; gi++) {
      const fracTop = (gi + 1) / gableSteps;
      const gW = Math.max(1.2, rW * (1 - fracTop * 0.92));
      const gY = rH + stepH * (gi + 0.5) - 0.04;
      this.addBoxPart(resGroup, this.clayWallMat, gW, stepH + 0.08, rwThick, 0, gY, -rD * 0.5 + rwThick * 0.5);
      this.addBoxPart(resGroup, this.clayWallMat, gW, stepH + 0.08, rwThick, 0, gY, rD * 0.5 - rwThick * 0.5);
    }
    this.addBoxPart(resGroup, this.woodMat, rW + 0.18, 0.24, 0.26, 0, rH + 0.02, -rD * 0.5 + 0.14);
    this.addBoxPart(resGroup, this.woodMat, rW + 0.18, 0.24, 0.26, 0, rH + 0.02, rD * 0.5 - 0.14);
    this.addBoxPart(resGroup, this.woodMat, 0.28, gableRise + 0.2, 0.28, 0, rH + gableRise * 0.5, -rD * 0.5 + 0.14);
    this.addBoxPart(resGroup, this.woodMat, 0.28, gableRise + 0.2, 0.28, 0, rH + gableRise * 0.5, rD * 0.5 - 0.14);

    // Outer corner timber columns & horizontal tie beams
    for (const px of [-rW * 0.5 + 0.14, 0, rW * 0.5 - 0.14]) {
      this.addBoxPart(resGroup, this.woodMat, 0.3, rH + 0.12, 0.3, px, rH * 0.5, -rD * 0.5 + 0.14);
    }
    for (const pz of [-rD * 0.25, rD * 0.25, rD * 0.5 - 0.14]) {
      this.addBoxPart(resGroup, this.woodMat, 0.3, rH + 0.12, 0.3, -rW * 0.5 + 0.14, rH * 0.5, pz);
      this.addBoxPart(resGroup, this.woodMat, 0.3, rH + 0.12, 0.3, rW * 0.5 - 0.14, rH * 0.5, pz);
    }
    this.addBoxPart(resGroup, this.woodMat, rW + 0.16, 0.22, 0.22, 0, rH * 0.52, -rD * 0.5 + 0.1);
    this.addBoxPart(resGroup, this.woodMat, 0.22, 0.22, rD + 0.16, -rW * 0.5 + 0.1, rH * 0.52, 0);
    this.addBoxPart(resGroup, this.woodMat, 0.22, 0.22, rD + 0.16, rW * 0.5 - 0.1, rH * 0.52, 0);
    // Interior grand timber pillars extending up into the roof underside, tie crossbeams, runner & dais
    const pillarH = rH + 1.56;
    for (const ix of [-3.9, 3.9]) {
      for (const iz of [-3.2, 2.4]) {
        this.addBoxPart(resGroup, this.woodMat, 0.42, pillarH, 0.42, ix, pillarH * 0.5, iz);
      }
      this.addBoxPart(resGroup, this.woodMat, 0.28, 0.28, rD - 0.4, ix, pillarH - 0.12, 0);
    }
    for (const iz of [-3.2, 2.4]) {
      this.addBoxPart(resGroup, this.woodMat, rW - 0.8, 0.26, 0.28, 0, rH + 0.15, iz);
    }
    this.addBoxPart(resGroup, this.bannerMat, 2.5, 0.06, rD - 2.2, 0, 0.17, 0.4);
    this.addBoxPart(resGroup, this.clayDarkMat, 5.2, 0.34, 3.2, 0, 0.32, -rD * 0.5 + 2.2);
    this.addBoxPart(resGroup, this.bannerMat, 1.1, 2.6, 0.08, -2.8, rH * 0.56, -rD * 0.5 + 0.55);
    this.addBoxPart(resGroup, this.bannerMat, 1.1, 2.6, 0.08, 2.8, rH * 0.56, -rD * 0.5 + 0.55);

    // Front wall with doorway frame for interactive door
    const fSegW = rW * 0.5 - rDoorHalf;
    const fSegX = rDoorHalf + fSegW * 0.5;
    this.addBoxPart(resGroup, this.clayWallMat, fSegW, rH, rwThick, -fSegX, rH * 0.5, rD * 0.5 - rwThick * 0.5);
    this.addBoxPart(resGroup, this.clayWallMat, fSegW, rH, rwThick, fSegX, rH * 0.5, rD * 0.5 - rwThick * 0.5);
    this.addBoxPart(resGroup, this.clayDarkMat, rDoorHalf * 2 + 0.2, 2.0, rwThick, 0, rH - 1.0, rD * 0.5 - rwThick * 0.5);
    this.addBoxPart(resGroup, this.woodMat, rDoorHalf * 2 + 0.5, 0.24, 0.52, 0, 3.4, rD * 0.5 - rwThick * 0.5);
    this.addBoxPart(resGroup, this.woodMat, 0.24, 3.4, 0.52, -rDoorHalf, 1.7, rD * 0.5 - rwThick * 0.5);
    this.addBoxPart(resGroup, this.woodMat, 0.24, 3.4, 0.52, rDoorHalf, 1.7, rD * 0.5 - rwThick * 0.5);
    // Grand pitched thatch roof over main hall
    this.addBoxPart(resGroup, this.thatchMat, roofSlopeLen, 0.32, rD + 1.0, -roofMidX, roofMidY, 0, 0, 0, roofAngle);
    this.addBoxPart(resGroup, this.thatchDarkMat, roofSlopeLen, 0.32, rD + 1.0, roofMidX, roofMidY, 0, 0, 0, -roofAngle);
    this.addBoxPart(resGroup, this.thatchDarkMat, 0.78, 0.28, rD + 1.08, 0, rH + 3.16, 0);
    this.addBoxPart(resGroup, this.woodMat, 0.34, 0.34, rD + 1.24, 0, rH + 3.22, 0);
    this.bakeGroupByMaterial(resGroup);
    townGroup.add(resGroup);

    // Throne Room walls, gables & solid stepped roof colliders
    walls.push(
      { cx: resCx, baseY: centerY, cz: resCz - rD * 0.5 + rwThick * 0.5, cosY: 1, sinY: 0, halfW: rW * 0.5, halfD: rwThick * 0.5, height: rH + 0.4 },
      { cx: resCx - rW * 0.5 + rwThick * 0.5, baseY: centerY, cz: resCz, cosY: 1, sinY: 0, halfW: rwThick * 0.5, halfD: rD * 0.5, height: rH + 0.4 },
      { cx: resCx + rW * 0.5 - rwThick * 0.5, baseY: centerY, cz: resCz, cosY: 1, sinY: 0, halfW: rwThick * 0.5, halfD: rD * 0.5, height: rH + 0.4 },
      { cx: resCx - fSegX, baseY: centerY, cz: resCz + rD * 0.5 - rwThick * 0.5, cosY: 1, sinY: 0, halfW: fSegW * 0.5, halfD: rwThick * 0.5, height: rH + 0.4 },
      { cx: resCx + fSegX, baseY: centerY, cz: resCz + rD * 0.5 - rwThick * 0.5, cosY: 1, sinY: 0, halfW: fSegW * 0.5, halfD: rwThick * 0.5, height: rH + 0.4 },
      // Front door lintel above 3.4m
      { cx: resCx, baseY: centerY + 3.4, cz: resCz + rD * 0.5 - rwThick * 0.5, cosY: 1, sinY: 0, halfW: rDoorHalf + 0.1, halfD: rwThick * 0.5, height: 2.1 },
    );
    // Stepped gable & roof slope colliders so the Residence roof is completely solid
    const roofBandCenters = [-6.8, -4.6, -2.3, 0, 2.3, 4.6, 6.8];
    for (const rxOff of roofBandCenters) {
      const distFromRidge = Math.abs(rxOff);
      const slopeSurfaceY = rH + 3.05 - distFromRidge * 0.412;
      walls.push({
        cx: resCx + rxOff,
        baseY: centerY + Math.max(rH - 0.15, slopeSurfaceY - 0.38),
        cz: resCz,
        cosY: 1,
        sinY: 0,
        halfW: 1.32,
        halfD: (rD + 1.0) * 0.5,
        height: 1.05,
      });
    }
    walls.push(
      { cx: resCx, baseY: centerY + rH, cz: resCz - rD * 0.5 + rwThick * 0.5, cosY: 1, sinY: 0, halfW: 3.8, halfD: rwThick * 0.5, height: 2.95 },
      { cx: resCx, baseY: centerY + rH, cz: resCz + rD * 0.5 - rwThick * 0.5, cosY: 1, sinY: 0, halfW: 3.8, halfD: rwThick * 0.5, height: 2.95 },
    );

    // Interactive heavy wooden door into Goblin Mother's room
    const doorId = `slum_door_${rcx}_${rcz}`;
    const doorWorldX = resCx;
    const doorWorldZ = resCz + rD * 0.5 - rwThick * 0.5;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorWorldX - rDoorHalf, centerY, doorWorldZ);
    this.addBoxPart(doorPivot, this.doorWoodMat, rDoorHalf * 2, 3.35, 0.22, rDoorHalf, 1.675, 0);
    this.addBoxPart(doorPivot, this.doorIronMat, rDoorHalf * 1.9, 0.16, 0.26, rDoorHalf, 0.82, 0);
    this.addBoxPart(doorPivot, this.doorIronMat, rDoorHalf * 1.9, 0.16, 0.26, rDoorHalf, 2.46, 0);
    this.addBoxPart(doorPivot, this.doorIronMat, 0.2, 0.3, 0.3, rDoorHalf * 1.72, 1.56, 0);
    townGroup.add(doorPivot);

    doors.push({
      id: doorId,
      townId: key,
      pivot: doorPivot,
      closedBox: {
        cx: doorWorldX,
        baseY: centerY,
        cz: doorWorldZ,
        cosY: 1,
        sinY: 0,
        halfW: rDoorHalf,
        halfD: 0.24,
        height: 3.4,
      },
      center: new THREE.Vector3(doorWorldX, centerY + 1.65, doorWorldZ),
      halfExtents: new THREE.Vector3(rDoorHalf + 0.08, 1.72, 0.34),
      cosY: 1,
      sinY: 0,
      isOpen: false,
    });

    // Side & Back attached rooms (3 or 4 additional rooms, total 4-5 rooms; 100% chest in each!)
    const extraRoomCount = hash2D(rcx, rcz, this.seed + 1902) < 0.5 ? 3 : 4;
    const wingSpecs: { dx: number; dz: number; yaw: number }[] = [
      { dx: -rW * 0.5 - 2.35, dz: 1.5, yaw: 0 }, // left wing facing +Z
      { dx: rW * 0.5 + 2.35, dz: 1.5, yaw: 0 }, // right wing facing +Z
      { dx: -3.2, dz: -rD * 0.5 - 2.35, yaw: Math.PI }, // back-left facing -Z
      { dx: 3.2, dz: -rD * 0.5 - 2.35, yaw: Math.PI }, // back-right facing -Z
    ];
    for (let wi = 0; wi < extraRoomCount; wi++) {
      const ws = wingSpecs[wi];
      this.buildSlumHutRoom(
        townGroup,
        resCx + ws.dx,
        centerY,
        resCz + ws.dz,
        ws.yaw,
        4.2,
        4.2,
        2.75,
        false,
        true,
        true, // 100% chest in every Residence room!
        `slum_chest_${rcx}_${rcz}_res_${wi}`,
        Math.floor(hash2D(rcx + wi * 11, rcz - wi * 7, this.seed + 1911) * 1e7),
        walls,
        chests,
      );
    }

    // 2. 10-15 Goblin Thatch Huts around town plaza & alleys (mix of classic & ruined)
    const hutTotal = 11 + Math.floor(hash2D(rcx, rcz, this.seed + 1903) * 5); // 11..15 huts
    const ruinedCount = 2 + Math.floor(hash2D(rcx, rcz, this.seed + 1904) * 2); // 2..3 ruined
    for (let hi = 0; hi < hutTotal; hi++) {
      const ring = hi < 7 ? 0 : 1;
      const idxInRing = ring === 0 ? hi : hi - 7;
      const countInRing = ring === 0 ? 7 : hutTotal - 7;
      // Leave front corridor south of Residence slightly staggered, spread full circle avoiding Residence
      const ang =
        (idxInRing / Math.max(1, countInRing)) * Math.PI * 2 +
        ring * 0.45 +
        (hash2D(rcx * 13 + hi, rcz * 17 - hi, this.seed + 1905) - 0.5) * 0.2;
      const dist = ring === 0 ? 13.8 + hash2D(rcx + hi, rcz, this.seed + 1906) * 2.2 : 20.6 + hash2D(rcx, rcz + hi, this.seed + 1907) * 2.4;
      const hx = cx + 0.5 + Math.cos(ang) * dist;
      const hz = cz + 0.5 + Math.sin(ang) * dist;

      // Skip if overlapping Goblin Mother Residence footprint
      if (Math.abs(hx - resCx) < 12.2 && hz < resCz + 9.4 && hz > resCz - 12.2) continue;

      const hy = this.world.getSurfaceY(Math.floor(hx), Math.floor(hz)) + 1;
      if (hy <= WATER_LEVEL || Math.abs(hy - centerY) > 3) continue;

      const yaw = Math.atan2(townCenter.x - hx, townCenter.z - hz);
      const isRuined = hi >= hutTotal - ruinedCount;
      const hasChest = !isRuined && hash2D(rcx * 23 + hi, rcz * 29 + hi, this.seed + 1908) < 1 / 3;

      this.buildSlumHutRoom(
        townGroup,
        hx,
        hy,
        hz,
        yaw,
        3.9,
        3.9,
        2.5,
        isRuined,
        !isRuined,
        hasChest,
        `slum_chest_${rcx}_${rcz}_hut_${hi}`,
        Math.floor(hash2D(rcx * 31 + hi, rcz * 37 - hi, this.seed + 1919) * 1e7),
        walls,
        chests,
      );
    }

    // 3. Outer Perimeter Goblin Tents (like camps)
    const perimeterTents = 6;
    for (let ti = 0; ti < perimeterTents; ti++) {
      const ang = (ti / perimeterTents) * Math.PI * 2 + 0.35;
      const dist = 26.5 + hash2D(rcx + ti * 5, rcz - ti * 3, this.seed + 1921) * 2.4;
      const tx = cx + 0.5 + Math.cos(ang) * dist;
      const tz = cz + 0.5 + Math.sin(ang) * dist;
      if (Math.abs(tx - resCx) < 12.2 && tz < resCz + 9.4 && tz > resCz - 12.2) continue;
      if (this.world.isWaterColumn(tx, tz)) continue;
      const ty = this.world.getSurfaceY(Math.floor(tx), Math.floor(tz)) + 1;
      if (ty <= WATER_LEVEL || Math.abs(ty - centerY) > 4) continue;

      const yaw = Math.atan2(townCenter.x - tx, townCenter.z - tz);
      const tentMesh = this.buildTentMesh(hash2D(rcx + ti, rcz + ti, this.seed + 1922));
      tentMesh.position.set(tx, ty, tz);
      tentMesh.rotation.y = yaw;
      townGroup.add(tentMesh);

      tents.push({
        cx: tx,
        baseY: ty,
        cz: tz,
        cosY: Math.cos(-yaw),
        sinY: Math.sin(-yaw),
        halfW: 1.22,
        halfD: 1.38,
        height: 2.0,
      });

      if (hash2D(rcx * 19 + ti, rcz * 23 - ti, this.seed + 1923) < 0.25) {
        const sackWorld = new THREE.Vector3(tx, ty + 0.05, tz);
        const sackMesh = this.buildSackMesh();
        sackMesh.position.copy(sackWorld);
        sackMesh.rotation.y = yaw + 0.4;
        townGroup.add(sackMesh);
        sacks.push({
          id: `slum_sack_${rcx}_${rcz}_${ti}`,
          pos: sackWorld,
          baseY: ty + 0.05,
          phase: ti * 1.1,
          collected: false,
          mesh: sackMesh,
        });
      }
    }

    // 4. Town population spawn positions: 20-30 peasants & 6-10 hunters
    const peasantCount = 20 + Math.floor(hash2D(rcx, rcz, this.seed + 1931) * 11); // 20..30
    const hunterCount = 6 + Math.floor(hash2D(rcx, rcz, this.seed + 1932) * 5); // 6..10
    const peasantSpawns: THREE.Vector3[] = [];
    const hunterSpawns: THREE.Vector3[] = [];

    for (let pi = 0; pi < peasantCount; pi++) {
      const ang = (pi / peasantCount) * Math.PI * 2 + hash2D(rcx + pi, rcz, this.seed + 1933) * 0.4;
      const dist = 4.5 + hash2D(rcx, rcz + pi, this.seed + 1934) * 20.0;
      const sx = cx + 0.5 + Math.cos(ang) * dist;
      const sz = cz + 0.5 + Math.sin(ang) * dist;
      if (Math.abs(sx - resCx) < 9.5 && Math.abs(sz - resCz) < 9.0) {
        peasantSpawns.push(new THREE.Vector3(cx + 0.5 + (pi % 5) - 2, centerY + 0.05, cz + 2.5 + (pi % 4)));
      } else {
        const sy = this.world.getSurfaceY(Math.floor(sx), Math.floor(sz)) + 1;
        peasantSpawns.push(new THREE.Vector3(sx, sy + 0.05, sz));
      }
    }
    for (let hi = 0; hi < hunterCount; hi++) {
      const ang = (hi / hunterCount) * Math.PI * 2 + 0.25;
      const dist = 7.0 + hash2D(rcx - hi, rcz + hi, this.seed + 1935) * 16.0;
      const sx = cx + 0.5 + Math.cos(ang) * dist;
      const sz = cz + 0.5 + Math.sin(ang) * dist;
      if (Math.abs(sx - resCx) < 9.5 && Math.abs(sz - resCz) < 9.0) {
        hunterSpawns.push(new THREE.Vector3(cx + 0.5 + ((hi % 3) - 1) * 2, centerY + 0.05, cz + 4.5));
      } else {
        const sy = this.world.getSurfaceY(Math.floor(sx), Math.floor(sz)) + 1;
        hunterSpawns.push(new THREE.Vector3(sx, sy + 0.05, sz));
      }
    }

    this.container.add(townGroup);
    this.slumTowns.set(key, {
      id: key,
      cellKey: key,
      center: townCenter,
      group: townGroup,
      walls,
      tents,
      sacks,
      doors,
      chests,
      peasantSpawns,
      hunterSpawns,
      motherPos: new THREE.Vector3(resCx, centerY + 0.5, resCz - 4.4),
      motherYaw: resYaw,
      residenceDoorId: doorId,
      spawnedMobs: false,
    });
    return true;
  }

  public updateNearPlayer(
    playerPos: THREE.Vector3,
    dt: number,
    isNight = false,
    renderDistanceBlocks = 96,
  ): { collectedSacks: number } {
    this.animClock += dt;

    const CELL = CAMP_CELL_SIZE;
    const cellX = Math.floor(playerPos.x / CELL);
    const cellZ = Math.floor(playerPos.z / CELL);
    let createdOneThisFrame = false;
    for (let dx = -1; dx <= 1 && !createdOneThisFrame; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (this.tryCreateSettlementInCell(cellX + dx, cellZ + dz, false)) {
          createdOneThisFrame = true;
          break;
        }
      }
    }

    if (!createdOneThisFrame) {
      const wlCellX = Math.floor(playerPos.x / WASTELAND_EXTRA_CAMP_CELL);
      const wlCellZ = Math.floor(playerPos.z / WASTELAND_EXTRA_CAMP_CELL);
      for (let dx = -1; dx <= 1 && !createdOneThisFrame; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (this.tryCreateSettlementInCell(wlCellX + dx, wlCellZ + dz, true)) {
            createdOneThisFrame = true;
            break;
          }
        }
      }
    }

    if (!createdOneThisFrame) {
      const slumCellX = Math.floor(playerPos.x / WASTELAND_CELL_SIZE);
      const slumCellZ = Math.floor(playerPos.z / WASTELAND_CELL_SIZE);
      for (let dx = -1; dx <= 1 && !createdOneThisFrame; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (this.tryCreateSlumTownInCell(slumCellX + dx, slumCellZ + dz)) {
            createdOneThisFrame = true;
            break;
          }
        }
      }
    }

    if (!createdOneThisFrame) {
      const rdCellX = Math.floor(playerPos.x / DESERT_CELL_SIZE);
      const rdCellZ = Math.floor(playerPos.z / DESERT_CELL_SIZE);
      for (let dx = -1; dx <= 1 && !createdOneThisFrame; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (this.tryCreateRTTownInCell(rdCellX + dx, rdCellZ + dz)) {
            createdOneThisFrame = true;
            break;
          }
          if (this.tryCreateAbandonedMineInCell(rdCellX + dx, rdCellZ + dz)) {
            createdOneThisFrame = true;
            break;
          }
        }
      }
    }

    let collectedSacks = 0;
    let nearestFireCamp: GoblinSettlement | null = null;
    let nearestFireDistSq = 36 * 36;
    const campVisRadius = Math.max(48, renderDistanceBlocks + 10);
    const campVisDistSq = campVisRadius * campVisRadius;
    const campSpawnRadius = Math.min(88, Math.max(36, renderDistanceBlocks));
    const campSpawnDistSq = campSpawnRadius * campSpawnRadius;
    const townVisRadius = Math.max(56, renderDistanceBlocks + 16);
    const townVisDistSq = townVisRadius * townVisRadius;
    const townSpawnRadius = Math.min(96, Math.max(40, renderDistanceBlocks + 4));
    const townSpawnDistSq = townSpawnRadius * townSpawnRadius;

    for (const camp of this.settlements.values()) {
      const distSq = camp.center.distanceToSquared(playerPos);
      camp.group.visible = distSq <= campVisDistSq;

      if (!camp.spawnedMobs && distSq <= campSpawnDistSq) {
        camp.spawnedMobs = true;
        this.pendingSpawns.push({
          campId: camp.id,
          center: camp.center.clone(),
          goblinCount: camp.goblinCount,
          seedHash: hash2D(Math.floor(camp.center.x), Math.floor(camp.center.z), this.seed + 1711),
        });
      }

      if (!camp.group.visible) continue;

      // Campfires only burn at night; unlit dark ash during daytime
      if (camp.campfireMesh && camp.campfireEmbers && camp.campfireFlames && camp.campfireUnlit) {
        camp.campfireEmbers.visible = isNight;
        camp.campfireFlames.visible = isNight;
        camp.campfireUnlit.visible = !isNight;
        if (isNight) {
          const pulse = 1.0 + Math.sin(this.animClock * 11 + camp.center.x) * 0.14;
          camp.campfireFlames.scale.set(pulse, 0.9 + pulse * 0.15, pulse);
          if (distSq < nearestFireDistSq) {
            nearestFireDistSq = distSq;
            nearestFireCamp = camp;
          }
        }
      }

      for (const sack of camp.sacks) {
        if (sack.collected) continue;
        sack.mesh.position.y = sack.baseY + Math.sin(this.animClock * 2.8 + sack.phase) * 0.04;
        sack.mesh.rotation.y += dt * 0.45;

        const sdx = playerPos.x - sack.pos.x;
        const sdz = playerPos.z - sack.pos.z;
        const sdy = Math.abs(playerPos.y - sack.baseY);
        if (sdx * sdx + sdz * sdz <= 1.38 * 1.38 && sdy <= 2.1) {
          sack.collected = true;
          sack.mesh.visible = false;
          collectedSacks++;
        }
      }
    }

    for (const town of this.slumTowns.values()) {
      const distSq = town.center.distanceToSquared(playerPos);
      town.group.visible = distSq <= townVisDistSq;
      if (!town.spawnedMobs && distSq <= townSpawnDistSq) {
        town.spawnedMobs = true;
        this.pendingSlumSpawns.push({
          townId: town.id,
          center: town.center.clone(),
          peasantSpawns: town.peasantSpawns,
          hunterSpawns: town.hunterSpawns,
          motherPos: town.motherPos.clone(),
          motherYaw: town.motherYaw,
          residenceDoorId: town.residenceDoorId,
        });
      }
      if (!town.group.visible) continue;
      for (const sack of town.sacks) {
        if (sack.collected) continue;
        sack.mesh.position.y = sack.baseY + Math.sin(this.animClock * 2.8 + sack.phase) * 0.04;
        sack.mesh.rotation.y += dt * 0.45;
        const sdx = playerPos.x - sack.pos.x;
        const sdz = playerPos.z - sack.pos.z;
        const sdy = Math.abs(playerPos.y - sack.baseY);
        if (sdx * sdx + sdz * sdz <= 1.38 * 1.38 && sdy <= 2.1) {
          sack.collected = true;
          sack.mesh.visible = false;
          collectedSacks++;
        }
      }
    }

    for (const rt of this.rtTowns.values()) {
      const distSq = rt.center.distanceToSquared(playerPos);
      rt.group.visible = distSq <= townVisDistSq;
      if (!rt.spawnedMobs && distSq <= townSpawnDistSq) {
        rt.spawnedMobs = true;
        this.pendingRtSpawns.push({
          rtId: rt.id,
          center: rt.center.clone(),
          tokarSpawns: rt.tokarSpawns,
          boarSpawns: rt.boarSpawns,
        });
      }
    }

    for (const mine of this.abandonedMines.values()) {
      const distSq = mine.center.distanceToSquared(playerPos);
      mine.group.visible = distSq <= townVisDistSq;
      if (!mine.spawnedMobs && distSq <= townSpawnDistSq) {
        mine.spawnedMobs = true;
        this.pendingMineSpawns.push({
          mineId: mine.id,
          center: mine.center.clone(),
          prospectorSpawns: mine.prospectorSpawns,
        });
      }
    }

    if (isNight && nearestFireCamp) {
      this.campfireLight.position.set(
        nearestFireCamp.center.x,
        nearestFireCamp.center.y + 1.15,
        nearestFireCamp.center.z,
      );
      this.campfireLight.intensity = 7.8 + Math.sin(this.animClock * 14) * 0.9;
    } else if (this.campfireLight.intensity !== 0) {
      this.campfireLight.intensity = 0;
      this.campfireLight.position.set(0, -1000, 0);
    }

    return { collectedSacks };
  }

  public raycastStructure(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.2,
  ): {
    id: string;
    kind: 'tent' | 'campfire';
    distance: number;
    hitPoint: THREE.Vector3;
  } | null {
    let best: {
      id: string;
      kind: 'tent' | 'campfire';
      distance: number;
      hitPoint: THREE.Vector3;
    } | null = null;
    let bestT = maxDist;

    for (const s of this.structures.values()) {
      const dx = origin.x - s.center.x;
      const dy = origin.y - s.center.y;
      const dz = origin.z - s.center.z;

      // Transform origin & ray direction into structure's local space around Y
      const ox = dx * s.cosY - dz * s.sinY;
      const oz = dx * s.sinY + dz * s.cosY;
      const rx = dir.x * s.cosY - dir.z * s.sinY;
      const rz = dir.x * s.sinY + dir.z * s.cosY;

      let tMin = 0;
      let tMax = bestT;

      const checkAxis = (o: number, d: number, half: number): boolean => {
        if (Math.abs(d) < 1e-6) {
          return o >= -half && o <= half;
        }
        let t1 = (-half - o) / d;
        let t2 = (half - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        return tMin <= tMax;
      };

      if (
        checkAxis(ox, rx, s.halfExtents.x) &&
        checkAxis(dy, dir.y, s.halfExtents.y) &&
        checkAxis(oz, rz, s.halfExtents.z)
      ) {
        if (tMin > 0 && tMin < bestT) {
          bestT = tMin;
          best = {
            id: s.id,
            kind: s.kind,
            distance: tMin,
            hitPoint: origin.clone().addScaledVector(dir, tMin),
          };
        }
      }
    }

    return best;
  }

  public destroyStructure(id: string): boolean {
    const s = this.structures.get(id);
    if (!s) return false;
    this.structures.delete(id);

    for (const camp of this.settlements.values()) {
      if (camp.id !== s.campId) continue;
      camp.group.remove(s.mesh);
      if (s.kind === 'tent' && s.tentRef) {
        const idx = camp.tents.indexOf(s.tentRef);
        if (idx >= 0) camp.tents.splice(idx, 1);
      } else if (s.kind === 'campfire') {
        camp.campfireMesh = null;
        camp.campfireEmbers = null;
        camp.campfireFlames = null;
        camp.campfireUnlit = null;
      }
      return true;
    }
    return false;
  }

  public pickupSackByRay(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 4.5): boolean {
    let bestSack: TentSack | null = null;
    let bestT = maxDist;
    const toSack = new THREE.Vector3();

    for (const camp of this.settlements.values()) {
      if (!camp.group.visible) continue;
      for (const sack of camp.sacks) {
        if (sack.collected) continue;
        toSack.set(sack.pos.x, sack.baseY + 0.3, sack.pos.z).sub(origin);
        const proj = toSack.dot(dir);
        if (proj < 0 || proj > bestT) continue;
        const perpSq = toSack.lengthSq() - proj * proj;
        if (perpSq <= 0.45 * 0.45) {
          bestT = proj;
          bestSack = sack;
        }
      }
    }

    if (bestSack) {
      bestSack.collected = true;
      bestSack.mesh.visible = false;
      return true;
    }
    return false;
  }

  public consumePendingCampSpawns(): PendingCampSpawn[] {
    if (this.pendingSpawns.length === 0) return [];
    const copy = [...this.pendingSpawns];
    this.pendingSpawns.length = 0;
    return copy;
  }

  public consumePendingSlumSpawns(): PendingSlumSpawn[] {
    if (this.pendingSlumSpawns.length === 0) return [];
    const copy = [...this.pendingSlumSpawns];
    this.pendingSlumSpawns.length = 0;
    return copy;
  }

  public consumePendingRtSpawns(): PendingRtSpawn[] {
    if (this.pendingRtSpawns.length === 0) return [];
    const copy = [...this.pendingRtSpawns];
    this.pendingRtSpawns.length = 0;
    return copy;
  }

  public consumePendingMineSpawns(): PendingMineSpawn[] {
    if (this.pendingMineSpawns.length === 0) return [];
    const copy = [...this.pendingMineSpawns];
    this.pendingMineSpawns.length = 0;
    return copy;
  }

  public markCampDespawned(campId: string): void {
    const camp = this.settlements.get(campId);
    if (camp) camp.spawnedMobs = false;
    const town = this.slumTowns.get(campId);
    if (town) town.spawnedMobs = false;
    const rt = this.rtTowns.get(campId);
    if (rt) rt.spawnedMobs = false;
    const mine = this.abandonedMines.get(campId);
    if (mine) mine.spawnedMobs = false;
  }

  public raycastSlumInteract(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 4.6,
  ):
    | { kind: 'slum_chest'; id: string; lootSeed: number; distance: number }
    | { kind: 'rt_chest'; id: string; lootSeed: number; distance: number }
    | { kind: 'minecart'; id: string; lootSeed: number; distance: number }
    | { kind: 'slum_door'; id: string; townId: string; isOpen: boolean; distance: number }
    | null {
    let bestT = maxDist;
    let best:
      | { kind: 'slum_chest'; id: string; lootSeed: number; distance: number }
      | { kind: 'rt_chest'; id: string; lootSeed: number; distance: number }
      | { kind: 'minecart'; id: string; lootSeed: number; distance: number }
      | { kind: 'slum_door'; id: string; townId: string; isOpen: boolean; distance: number }
      | null = null;

    const testObb = (
      center: THREE.Vector3,
      halfExtents: THREE.Vector3,
      cosY: number,
      sinY: number,
    ): number | null => {
      const dx = origin.x - center.x;
      const dy = origin.y - center.y;
      const dz = origin.z - center.z;
      const ox = dx * cosY - dz * sinY;
      const oz = dx * sinY + dz * cosY;
      const rx = dir.x * cosY - dir.z * sinY;
      const rz = dir.x * sinY + dir.z * cosY;
      let tMin = 0;
      let tMax = bestT;
      const checkAxis = (o: number, d: number, half: number): boolean => {
        if (Math.abs(d) < 1e-6) return o >= -half && o <= half;
        let t1 = (-half - o) / d;
        let t2 = (half - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        return tMin <= tMax;
      };
      if (
        checkAxis(ox, rx, halfExtents.x) &&
        checkAxis(dy, dir.y, halfExtents.y) &&
        checkAxis(oz, rz, halfExtents.z)
      ) {
        return tMin >= 0 ? tMin : null;
      }
      return null;
    };

    for (const town of this.slumTowns.values()) {
      if (!town.group.visible) continue;
      for (const ch of town.chests) {
        const hitT = testObb(ch.center, ch.halfExtents, ch.cosY, ch.sinY);
        if (hitT !== null && hitT < bestT) {
          bestT = hitT;
          best = { kind: 'slum_chest', id: ch.id, lootSeed: ch.lootSeed, distance: hitT };
        }
      }
      for (const door of town.doors) {
        const hitT = testObb(door.center, door.halfExtents, door.cosY, door.sinY);
        if (hitT !== null && hitT < bestT) {
          bestT = hitT;
          best = {
            kind: 'slum_door',
            id: door.id,
            townId: door.townId,
            isOpen: door.isOpen,
            distance: hitT,
          };
        }
      }
    }

    for (const rt of this.rtTowns.values()) {
      if (!rt.group.visible) continue;
      for (const ch of rt.chests) {
        const hitT = testObb(ch.center, ch.halfExtents, ch.cosY, ch.sinY);
        if (hitT !== null && hitT < bestT) {
          bestT = hitT;
          best = { kind: 'rt_chest', id: ch.id, lootSeed: ch.lootSeed, distance: hitT };
        }
      }
    }

    for (const mine of this.abandonedMines.values()) {
      if (!mine.group.visible) continue;
      for (const mc of mine.minecarts) {
        const hitT = testObb(mc.center, mc.halfExtents, mc.cosY, mc.sinY);
        if (hitT !== null && hitT < bestT) {
          bestT = hitT;
          best = { kind: 'minecart', id: mc.id, lootSeed: mc.lootSeed, distance: hitT };
        }
      }
    }

    return best;
  }

  public toggleSlumDoor(doorId: string): { townId: string; isOpen: boolean } | null {
    for (const town of this.slumTowns.values()) {
      for (const door of town.doors) {
        if (door.id !== doorId) continue;
        door.isOpen = !door.isOpen;
        door.pivot.rotation.y = door.isOpen ? Math.PI * 0.48 : 0;
        return { townId: door.townId, isOpen: door.isOpen };
      }
    }
    return null;
  }

  public collidesBox(x: number, y: number, z: number, hw: number, height: number): boolean {
    for (const camp of this.settlements.values()) {
      if (Math.abs(x - camp.center.x) > 16 || Math.abs(z - camp.center.z) > 16) continue;
      for (const t of camp.tents) {
        if (y + height <= t.baseY + 0.05 || y >= t.baseY + t.height) continue;
        const dx = x - t.cx;
        const dz = z - t.cz;
        if (Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6) continue;

        const lx = dx * t.cosY - dz * t.sinY;
        const lz = dx * t.sinY + dz * t.cosY;
        if (Math.abs(lx) > t.halfW + hw || Math.abs(lz) > t.halfD + hw) continue;

        if (lx <= -1.02 + hw && Math.abs(lz) <= 1.32 + hw) return true;
        if (lx >= 1.02 - hw && Math.abs(lz) <= 1.32 + hw) return true;
        if (lz <= -1.14 + hw && Math.abs(lx) <= 1.2 + hw) return true;
      }
    }

    for (const town of this.slumTowns.values()) {
      if (Math.abs(x - town.center.x) > 34 || Math.abs(z - town.center.z) > 34) continue;
      for (const w of town.walls) {
        if (y + height <= w.baseY + 0.05 || y >= w.baseY + w.height) continue;
        const dx = x - w.cx;
        const dz = z - w.cz;
        const maxR = Math.max(w.halfW, w.halfD) + hw + 0.5;
        if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;
        const lx = dx * w.cosY - dz * w.sinY;
        const lz = dx * w.sinY + dz * w.cosY;
        if (Math.abs(lx) < w.halfW + hw && Math.abs(lz) < w.halfD + hw) return true;
      }
      for (const door of town.doors) {
        if (door.isOpen) continue;
        const w = door.closedBox;
        if (y + height <= w.baseY + 0.05 || y >= w.baseY + w.height) continue;
        const dx = x - w.cx;
        const dz = z - w.cz;
        const lx = dx * w.cosY - dz * w.sinY;
        const lz = dx * w.sinY + dz * w.cosY;
        if (Math.abs(lx) < w.halfW + hw && Math.abs(lz) < w.halfD + hw) return true;
      }
      for (const t of town.tents) {
        if (y + height <= t.baseY + 0.05 || y >= t.baseY + t.height) continue;
        const dx = x - t.cx;
        const dz = z - t.cz;
        if (Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6) continue;
        const lx = dx * t.cosY - dz * t.sinY;
        const lz = dx * t.sinY + dz * t.cosY;
        if (Math.abs(lx) > t.halfW + hw || Math.abs(lz) > t.halfD + hw) continue;
        if (lx <= -1.02 + hw && Math.abs(lz) <= 1.32 + hw) return true;
        if (lx >= 1.02 - hw && Math.abs(lz) <= 1.32 + hw) return true;
        if (lz <= -1.14 + hw && Math.abs(lx) <= 1.2 + hw) return true;
      }
    }

    for (const rt of this.rtTowns.values()) {
      if (Math.abs(x - rt.center.x) > 40 || Math.abs(z - rt.center.z) > 40) continue;
      for (const w of rt.walls) {
        if (y + height <= w.baseY + 0.05 || y >= w.baseY + w.height) continue;
        const dx = x - w.cx;
        const dz = z - w.cz;
        const maxR = Math.max(w.halfW, w.halfD) + hw + 0.5;
        if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;
        const lx = dx * w.cosY - dz * w.sinY;
        const lz = dx * w.sinY + dz * w.cosY;
        if (Math.abs(lx) < w.halfW + hw && Math.abs(lz) < w.halfD + hw) return true;
      }
    }

    for (const mine of this.abandonedMines.values()) {
      if (Math.abs(x - mine.center.x) > 54 || Math.abs(z - mine.center.z) > 54) continue;
      for (const w of mine.walls) {
        if (y + height <= w.baseY + 0.05 || y >= w.baseY + w.height) continue;
        const dx = x - w.cx;
        const dz = z - w.cz;
        if (Math.abs(dx) > 2.2 || Math.abs(dz) > 2.2) continue;
        const lx = dx * w.cosY - dz * w.sinY;
        const lz = dx * w.sinY + dz * w.cosY;
        if (Math.abs(lx) < w.halfW + hw && Math.abs(lz) < w.halfD + hw) return true;
      }
    }
    return false;
  }

  public dispose() {
    this.container.clear();
    this.settlements.clear();
    this.slumTowns.clear();
    this.rtTowns.clear();
    this.abandonedMines.clear();
    this.structures.clear();
    this.checkedCells.clear();
    this.checkedWlCells.clear();
    this.checkedSlumCells.clear();
    this.checkedRtCells.clear();
    this.checkedMineCells.clear();
    this.pendingSpawns.length = 0;
    this.pendingSlumSpawns.length = 0;
    this.pendingRtSpawns.length = 0;
    this.pendingMineSpawns.length = 0;

    this.clayWallTex.dispose();
    this.clayDarkTex.dispose();
    this.thatchTex.dispose();
    this.thatchDarkTex.dispose();
    this.timberTex.dispose();
    this.concreteTex.dispose();
    this.concreteDarkTex.dispose();

    this.woodMat.dispose();
    this.clayWallMat.dispose();
    this.clayDarkMat.dispose();
    this.thatchMat.dispose();
    this.thatchDarkMat.dispose();
    this.concreteMat.dispose();
    this.concreteDarkMat.dispose();
    this.asphaltMat.dispose();
    this.roadStripeMat.dispose();
    this.windowGlassMat.dispose();
    this.steelMat.dispose();
    this.doorWoodMat.dispose();
    this.doorIronMat.dispose();
    this.bannerMat.dispose();
    this.chestWoodMat.dispose();
    this.chestTrimMat.dispose();
    this.tarpMatA.dispose();
    this.tarpMatB.dispose();
    this.patchMat.dispose();
    this.hideMat.dispose();
    this.stoneMat.dispose();
    this.emberMat.dispose();
    this.flameMat.dispose();
    this.unlitAshMat.dispose();
    this.sackMat.dispose();
    this.sackTieMat.dispose();
    this.sackShineMat.dispose();

    this.poleGeo.dispose();
    this.ridgeGeo.dispose();
    this.roofPanelGeo.dispose();
    this.sideWallGeo.dispose();
    this.backWallGeo.dispose();
    this.patchGeo.dispose();
    this.rugGeo.dispose();
    this.stoneGeo.dispose();
    this.fireLogGeo.dispose();
    this.emberGeo.dispose();
    this.flameCoreGeo.dispose();
    this.flameTipGeo.dispose();
    this.sackBodyGeo.dispose();
    this.sackNeckGeo.dispose();
    this.sackTieGeo.dispose();
    this.sackRingGeo.dispose();
    this.unitBoxGeo.dispose();
    for (const g of this.mergedGeos) g.dispose();
    this.mergedGeos.length = 0;
  }
}
