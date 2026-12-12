import * as THREE from 'three';
import { BlockId, BossHudInfo, InventorySlot, ItemId, MobHudTarget, MobSyncEntry, MobType, ProspectorOffer, TamedCamelState } from './types';
import {
  CHUNK_SIZE,
  VoxelWorld,
  WATER_LEVEL,
  WORLD_BOUND_LIMIT,
  WORLD_HEIGHT,
  getNearestSunkenShipCandidate,
  isWaterBlock,
  isSubmergedBlock,
} from './world';
import { BuildingManager } from './buildings';
import { StationManager } from './stations';
import { SettlementManager, PendingSlumSpawn } from './settlements';
import { rollProspectorOffers } from './items';
import { soundEngine } from './audio';

export const PLAYER_WALK_SPEED = 3.05;

export const MOB_TEMPERAMENT: Record<MobType, 'peaceful' | 'neutral' | 'aggressive'> = {
  rabbit: 'peaceful',
  fish: 'peaceful',
  fox: 'peaceful',
  jerboa: 'peaceful',
  boar: 'neutral',
  wolf: 'neutral',
  coyote: 'neutral',
  crab: 'neutral',
  squid: 'neutral',
  prospector_goblin: 'neutral',
  goblin_helper: 'neutral',
  solifuge: 'neutral',
  camel: 'neutral',
  infected_rabbit: 'aggressive',
  bear: 'aggressive',
  brown_bear: 'aggressive',
  amur_tiger: 'aggressive',
  black_scorpion: 'aggressive',
  skeleton_guard: 'aggressive',
  skeleton_archer: 'aggressive',
  skeleton_prospector: 'aggressive',
  cave_spider: 'aggressive',
  orc: 'aggressive',
  lich: 'aggressive',
  lich_hand: 'aggressive',
  bat: 'aggressive',
  goblin_peasant: 'aggressive',
  goblin_hunter: 'aggressive',
  goblin_elder: 'aggressive',
  goblin_guard: 'aggressive',
  goblin_mud: 'aggressive',
  goblin_mother: 'aggressive',
  anglerfish: 'aggressive',
  king_crab: 'aggressive',
  giant_clam: 'peaceful',
  shark: 'aggressive',
  giant_octopus: 'aggressive',
  baby_octopus: 'aggressive',
  knight_octopus: 'aggressive',
  tokar: 'aggressive',
  red_venomtooth: 'aggressive',
  scarab: 'peaceful',
  irradiated_boar: 'neutral',
};

export interface MobDrop {
  itemId: ItemId;
  count: number;
}

export interface PlayerPoisonPayload {
  poisonSecs: number;
  poisonDps: number;
  stunSecs?: number;
}

export interface MobActor {
  id: string;
  type: MobType;
  name: string;
  packId: string;
  isLeader: boolean;
  isSummoned?: boolean;
  summonerId?: string;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  hunger: number; // 0..100
  oxygen: number; // 0..10 (underwater breath)
  drownTick: number;
  sunBurnTick: number;
  aggressive: boolean;
  provoked: boolean;
  respawnGrace: number; // ignores player briefly after player respawn
  attackCooldown: number;
  hurtFlash: number;
  breedTimer: number;
  jumpCooldown: number;
  grounded: boolean;
  airPeakY: number;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  wanderAngle: number;
  wanderTimer: number;
  idlePauseTimer: number;
  grazeTimer: number;
  grazeCooldown: number;
  ambientVoiceTimer?: number;
  stalkTimer: number;
  stalkTargetId: string;
  avoidTimer: number;
  avoidAngle: number;
  avoidSide: number;
  batPhase?: number;
  batVertBias?: number;
  isRoosting?: boolean;
  crabScale?: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  group: THREE.Group;
  legs: THREE.Mesh[];
  walkPhase: number;
  hitBoxHalf: THREE.Vector3;
  targetMobId: string | null;
  poisonedOnce: boolean;
  poisonTimer: number;
  poisonDps: number;
  hurtKind: 'damage' | 'poison' | 'sun' | 'magic' | 'crit';
  isBurningInSun: boolean;
  sunParticleTimer: number;
  lichLastStage?: 1 | 2 | 3 | 4;
  lichSummonTimer?: number;
  lichHandRespawnTimer?: number;
  lichNoDamageTimer?: number;
  lichBeamCooldown?: number;
  lichBeamChargeTimer?: number;
  lichBeamStart?: THREE.Vector3;
  lichBeamDir?: THREE.Vector3;
  lichOrbs?: THREE.Mesh[];
  traderOffers?: ProspectorOffer[];
  traderTradesCount?: number;
  campId?: string;
  campCenter?: THREE.Vector3;
  campReturning?: boolean;
  regenTimer?: number;
  huntCooldown?: number;
  carryingMeat?: boolean;
  meatBundleMesh?: THREE.Mesh;
  shoreTarget?: THREE.Vector3 | null;
  shoreScanTimer?: number;
  isDownedPile?: boolean;
  revivedOnce?: boolean;
  inkDisorientTimer?: number;
  inkedOnce?: boolean;
  spiderOnCeiling?: boolean;
  squidInkCooldown?: number;
  kingCrabStage?: 1 | 2 | 3;
  kingCrabLastStage?: 1 | 2 | 3;
  kingCrabPhase?: 'island' | 'water';
  kingCrabPhaseTimer?: number;
  kingCrabSlamCd?: number;
  kingCrabWaterBallCd?: number;
  kingCrabWhirlpoolCd?: number;
  kingCrabRegenTick?: number;
  kingCrabHomePos?: THREE.Vector3;
  kingCrabWaterTarget?: THREE.Vector3 | null;
  kingCrabSwimScanCd?: number;
  kingCrabEmergeTimer?: number;
  kingCrabEmergeDuration?: number;
  outOfWaterTimer?: number;
  landSuffocateTick?: number;
  spiderShadeTarget?: THREE.Vector3 | null;
  spiderShadeTimer?: number;
  isMuddy?: boolean;
  wallowTimer?: number;
  wallowCooldown?: number;
  mudOverlayGroup?: THREE.Group;
  isMotherSummoned?: boolean;
  isPlayerSummoned?: boolean;
  motherTownId?: string;
  motherActive?: boolean;
  motherStage?: 1 | 2 | 3;
  motherLastStage?: 1 | 2 | 3;
  motherSummonTimer?: number;
  motherDynamiteTimer?: number;
  guardChargeTimer?: number;
  mudThrowTimer?: number;
  helperLifetime?: number;
  scarecrowFearTimer?: number;
  scarecrowFearOrigin?: THREE.Vector3 | null;
  scatterFleeTimer?: number;
  thornyDamageTimer?: number;
  cactusDmgCooldown?: number;
  furVariant?: 'normal' | 'tundra';
  lungeTimer?: number;
  lungeCooldown?: number;
  kickCooldown?: number;
  isBurrowed?: boolean;
  tamed?: boolean;
  camelName?: string;
  camelHunger?: number;
  camelMaxHunger?: number;
  camelBackpacks?: [InventorySlot | null, InventorySlot | null];
  camelCargo?: (InventorySlot | null)[];
  isMounted?: boolean;
  clamClosedTimer?: number;
  clamBurstTimer?: number;
  clamBurstCd?: number;
  clamMouthOpen?: boolean;
  sharkRetreatTimer?: number;
  sharkRetreatAngle?: number;
  octopusPhase?: 1 | 2 | 3 | 4 | 5;
  octopusLastPhase?: 1 | 2 | 3 | 4 | 5;
  octopusTentacleCd?: number;
  octopusSummonCd?: number;
  octopusVortexCd?: number;
  octopusVortexActiveTimer?: number;
  octopusPerimeterAngle?: number;
  octopusSpitCd?: number;
  highlightTimer?: number;
  tokarCastTimer?: number;
  tokarRepositionTimer?: number;
  scarabVertBias?: number;
  scarabPhase?: number;
  flashMats: {
    mat: THREE.MeshLambertMaterial;
    baseEmissive: THREE.Color;
    baseIntensity: number;
  }[];
  hasClonedFlashMats?: boolean;
  primaryShadowMeshes?: THREE.Mesh[];
  syncTargetPos?: THREE.Vector3;
  syncTargetYaw?: number;
}

interface PoisonSpitProjectile {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  ownerId: string;
  mesh: THREE.Mesh;
}

interface OctopusBubbleProjectile {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  ownerId: string;
  mesh: THREE.Mesh;
}

interface MudProjectile {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  ownerId: string;
  mesh: THREE.Mesh;
}

interface PendingGoblinSummon {
  type: MobType;
  pos: THREE.Vector3;
  packId: string;
  summonerId: string;
  campId?: string;
  campCenter?: THREE.Vector3;
  delay: number;
  smokeGroup: THREE.Group;
  smokeMats: THREE.MeshBasicMaterial[];
}

interface InkPuddle {
  id: string;
  pos: THREE.Vector3;
  radius: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface InkProjectile {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  isPlayer: boolean;
  mesh: THREE.Mesh;
}

interface KingCrabWaterBall {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  mesh: THREE.Mesh;
}

interface WhirlpoolFx {
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  radius: number;
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  ownerId?: string;
  isOctopusVortex?: boolean;
}

interface XpOrb {
  mesh: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  xp: number;
  age: number;
  phase: number;
  baseSize: number;
  grounded: boolean;
  syncId?: string;
  isDeathDrop?: boolean;
}

interface BossBeamFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface MobParticle {
  mesh: THREE.Mesh;
  colorKey: MobParticleColor;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
}

interface SlashFx {
  group: THREE.Group;
  slash1: THREE.Mesh;
  slash2: THREE.Mesh;
  slashMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

interface DyingCorpse {
  group: THREE.Group;
  flashMats: MobActor['flashMats'];
  kind: 'damage' | 'sun';
  bossType?: 'lich' | 'king_crab' | 'goblin_mother' | 'giant_octopus';
  life: number;
  maxLife: number;
  particleTimer: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotY: number;
  hitHeight: number;
  burstTriggered?: boolean;
}

interface ArrowProjectile {
  id: string;
  ownerId: string;
  ownerType: MobType | 'player';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  canDeathProc?: boolean;
  canPoisonProc?: boolean;
  critChance?: number;
  critDamageBonus?: number;
  instaKillChance?: number;
  life: number;
  mesh: THREE.Group;
}

let mobUidCounter = 1;
function nextMobId(prefix: string): string {
  return `${prefix}_${mobUidCounter++}`;
}

function rollMobXp(type: MobType, isLeader: boolean): number {
  const randInt = (min: number, max: number) =>
    min + Math.floor(Math.random() * (max - min + 1));
  switch (type) {
    case 'rabbit':
      return randInt(1, 2);
    case 'jerboa':
      return randInt(1, 3);
    case 'fox':
      return randInt(1, 3);
    case 'bat':
      return randInt(2, 5);
    case 'crab':
      return 1;
    case 'fish':
      return 0;
    case 'boar':
      return randInt(3, 4);
    case 'wolf':
    case 'coyote':
      return isLeader ? randInt(7, 10) : randInt(4, 5);
    case 'camel':
      return randInt(6, 10);
    case 'black_scorpion':
      return randInt(10, 15);
    case 'solifuge':
      return randInt(12, 16);
    case 'prospector_goblin':
      return randInt(0, 1);
    case 'goblin_peasant':
      return randInt(2, 4);
    case 'goblin_hunter':
      return randInt(5, 10);
    case 'goblin_elder':
      return randInt(12, 20);
    case 'goblin_guard':
      return randInt(15, 25);
    case 'goblin_mud':
      return randInt(8, 12);
    case 'goblin_helper':
      return 0;
    case 'goblin_mother':
      return 250;
    case 'bear':
      return randInt(8, 12);
    case 'brown_bear':
      return randInt(14, 22);
    case 'amur_tiger':
      return 50;
    case 'infected_rabbit':
      return randInt(4, 10);
    case 'skeleton_archer':
      return randInt(10, 16);
    case 'skeleton_guard':
      return randInt(12, 18);
    case 'skeleton_prospector':
      return randInt(10, 24);
    case 'cave_spider':
      return randInt(8, 10);
    case 'squid':
      return randInt(2, 4);
    case 'anglerfish':
      return randInt(16, 30);
    case 'king_crab':
      return randInt(150, 200);
    case 'giant_clam':
      return randInt(4, 8);
    case 'shark':
      return randInt(20, 30);
    case 'baby_octopus':
    case 'knight_octopus':
      return randInt(4, 10);
    case 'giant_octopus':
      return 300;
    case 'orc':
      return randInt(14, 24);
    case 'lich':
      return randInt(80, 120);
    case 'lich_hand':
      return randInt(15, 30);
    case 'tokar':
      return randInt(12, 20);
    case 'red_venomtooth':
      return randInt(16, 26);
    case 'scarab':
      return randInt(30, 50);
    case 'irradiated_boar':
      return randInt(3, 4);
    default:
      return 1;
  }
}

function rollMobSilver(type: MobType): number {
  const randInt = (min: number, max: number) =>
    min + Math.floor(Math.random() * (max - min + 1));
  switch (type) {
    case 'goblin_peasant':
      return randInt(0, 1);
    case 'goblin_hunter':
      return randInt(0, 2);
    case 'goblin_elder':
      return randInt(4, 8);
    case 'goblin_guard':
      return randInt(3, 5);
    case 'goblin_mud':
      return randInt(1, 2);
    case 'goblin_mother':
      return randInt(15, 30);
    default:
      return 0;
  }
}

const _boxGeoCache = new Map<string, THREE.BoxGeometry>();
const _sharedGeos = new Set<THREE.BufferGeometry>();
const _sharedMats = new Set<THREE.Material>();

function getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${w}_${h}_${d}`;
  let geo = _boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    _boxGeoCache.set(key, geo);
    _sharedGeos.add(geo);
  }
  return geo;
}

const _mobMatCache = new Map<string, THREE.MeshLambertMaterial>();

function getSharedMobMat(
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; side?: THREE.Side },
): THREE.MeshLambertMaterial {
  const emissive = opts?.emissive ?? 0x000000;
  const emissiveIntensity = opts?.emissiveIntensity ?? 1;
  const side = opts?.side ?? THREE.FrontSide;
  const key = `${color}_${emissive}_${emissiveIntensity}_${side}`;
  let mat = _mobMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      emissive,
      emissiveIntensity: emissive !== 0 ? emissiveIntensity : 0,
      side,
    });
    _mobMatCache.set(key, mat);
    _sharedMats.add(mat);
  }
  return mat;
}

const _batWingGeoL = new THREE.BoxGeometry(0.44, 0.03, 0.24);
_batWingGeoL.translate(-0.22, 0, 0);
const _batWingGeoR = new THREE.BoxGeometry(0.44, 0.03, 0.24);
_batWingGeoR.translate(0.22, 0, 0);
_sharedGeos.add(_batWingGeoL);
_sharedGeos.add(_batWingGeoR);

const _lichBeamGeo = new THREE.CylinderGeometry(0.18, 0.18, 28, 8);
_lichBeamGeo.rotateX(Math.PI / 2);
const _lichTeleGeo = new THREE.CylinderGeometry(0.035, 0.035, 28, 6);
_lichTeleGeo.rotateX(Math.PI / 2);
_sharedGeos.add(_lichBeamGeo);
_sharedGeos.add(_lichTeleGeo);

const _arrowShaftGeo = getBoxGeo(0.04, 0.04, 0.72);
const _arrowTipGeo = getBoxGeo(0.06, 0.06, 0.14);
const _arrowFletchGeo = getBoxGeo(0.11, 0.11, 0.12);
const _arrowShaftMat = new THREE.MeshLambertMaterial({ color: 0x9c6c3c });
const _arrowTipMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
const _metalArrowTipMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
const _arrowFletchMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
_sharedMats.add(_arrowShaftMat);
_sharedMats.add(_arrowTipMat);
_sharedMats.add(_metalArrowTipMat);
_sharedMats.add(_arrowFletchMat);

function buildArrowMesh(isMetal = false): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(_arrowShaftGeo, _arrowShaftMat);
  const tip = new THREE.Mesh(_arrowTipGeo, isMetal ? _metalArrowTipMat : _arrowTipMat);
  tip.position.set(0, 0, 0.4);
  const fletch = new THREE.Mesh(_arrowFletchGeo, _arrowFletchMat);
  fletch.position.set(0, 0, -0.34);

  g.add(shaft, tip, fletch);
  return g;
}

const _shadowGeo = new THREE.CircleGeometry(0.45, 16);
_shadowGeo.rotateX(-Math.PI / 2);
const _shadowMat = new THREE.MeshBasicMaterial({
  color: 0x05080d,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});
_sharedGeos.add(_shadowGeo);
_sharedMats.add(_shadowMat);

const _disposedMatCache = new Set<THREE.Material>();
function disposeMobGroup(group: THREE.Object3D) {
  _disposedMatCache.clear();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !_sharedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !_sharedMats.has(m) && !_disposedMatCache.has(m)) {
          _disposedMatCache.add(m);
          m.dispose();
        }
      }
    }
  });
  _disposedMatCache.clear();
}

function buildMobMesh(
  type: MobType,
  isLeader: boolean,
  furVariant: 'normal' | 'tundra' = 'normal',
): {
  group: THREE.Group;
  legs: THREE.Mesh[];
  hitBoxHalf: THREE.Vector3;
  lichOrbs?: THREE.Mesh[];
  meatBundleMesh?: THREE.Mesh;
  crabScale?: number;
  mudOverlayGroup?: THREE.Group;
} {
  const group = new THREE.Group();
  const legs: THREE.Mesh[] = [];

  const shadowScale =
    type === 'rabbit' || type === 'bat' || type === 'jerboa' || type === 'scarab'
      ? 0.7
      : type === 'crab' || type === 'giant_clam'
      ? type === 'giant_clam' ? 1.55 : 0.62
      : type === 'fish' || type === 'baby_octopus' || type === 'knight_octopus'
      ? 0.52
      : type === 'shark'
      ? 1.45
      : type === 'giant_octopus'
      ? 3.1
      : type === 'goblin_peasant' || type === 'goblin_mud' || type === 'goblin_helper'
      ? 0.85
      : type === 'prospector_goblin' || type === 'goblin_hunter' || type === 'fox'
      ? 0.95
      : type === 'goblin_elder' || type === 'goblin_guard'
      ? 1.12
      : type === 'goblin_mother'
      ? 2.4
      : type === 'infected_rabbit'
      ? 0.9
      : type === 'bear' || type === 'brown_bear' || type === 'amur_tiger' || type === 'camel'
      ? 2.0
      : type === 'tokar'
      ? 1.45
      : type === 'lich'
      ? 2.1
      : type === 'lich_hand'
      ? 1.35
      : type === 'orc'
      ? 1.5
      : type === 'skeleton_guard' || type === 'skeleton_archer'
      ? 1.0
      : 1.25;
  const shadowDisc = new THREE.Mesh(_shadowGeo, _shadowMat);
  shadowDisc.position.y = 0.03;
  shadowDisc.scale.setScalar(shadowScale);
  if (
    type === 'bat' ||
    type === 'scarab' ||
    type === 'fish' ||
    type === 'shark' ||
    type === 'baby_octopus' ||
    type === 'knight_octopus'
  ) {
    shadowDisc.visible = false;
  }
  group.add(shadowDisc);

  if (
    type === 'goblin_peasant' ||
    type === 'goblin_hunter' ||
    type === 'goblin_elder' ||
    type === 'goblin_guard' ||
    type === 'goblin_mud' ||
    type === 'goblin_helper'
  ) {
    const isPeasant = type === 'goblin_peasant';
    const isHunter = type === 'goblin_hunter';
    const isElder = type === 'goblin_elder';
    const isGuard = type === 'goblin_guard';
    const isMud = type === 'goblin_mud';
    const isHelper = type === 'goblin_helper';

    const skinMat = getSharedMobMat(
      isElder ? 0x4b6e2f : isHunter ? 0x567d36 : isGuard ? 0x4d7330 : isMud ? 0x587836 : 0x648d3f,
    );
    const darkSkinMat = getSharedMobMat(0x3b5824);
    const shirtMat = getSharedMobMat(
      isHelper
        ? 0xf3f4f6
        : isGuard
        ? 0x64748b
        : isElder
        ? 0x452d1d
        : isHunter
        ? 0x5c4632
        : 0x8f826c,
    );
    const shortsMat = getSharedMobMat(
      isHelper ? 0x18181b : isElder ? 0x2c221b : isGuard ? 0x334155 : 0x5e472d,
    );
    const eyeMat = getSharedMobMat(
      isElder ? 0xf59e0b : isGuard ? 0xef4444 : 0xfacc15,
      { emissive: isGuard ? 0x991b1b : 0x854d0e, emissiveIntensity: 0.45 },
    );

    const torsoW = isPeasant || isMud || isHelper ? 0.34 : isHunter ? 0.38 : isGuard ? 0.43 : 0.44;
    const torsoD = isPeasant || isMud || isHelper ? 0.22 : 0.26;
    const torso = new THREE.Mesh(getBoxGeo(torsoW, 0.42, torsoD), shirtMat);
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;
    group.add(torso);

    const waist = new THREE.Mesh(
      getBoxGeo(torsoW + 0.02, 0.16, torsoD + 0.02),
      shortsMat,
    );
    waist.position.set(0, 0.34, 0);
    group.add(waist);

    // Head + pointed goblin ears
    const head = new THREE.Mesh(getBoxGeo(0.32, 0.30, 0.30), skinMat);
    head.position.set(0, 0.92, 0.03);
    head.castShadow = true;
    const nose = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.11), darkSkinMat);
    nose.position.set(0, 0.89, 0.20);
    const earL = new THREE.Mesh(getBoxGeo(0.18, 0.06, 0.05), darkSkinMat);
    earL.position.set(-0.23, 0.95, 0.02);
    earL.rotation.z = 0.24;
    const earR = new THREE.Mesh(getBoxGeo(0.18, 0.06, 0.05), darkSkinMat);
    earR.position.set(0.23, 0.95, 0.02);
    earR.rotation.z = -0.24;
    const eyeL = new THREE.Mesh(getBoxGeo(0.055, 0.045, 0.04), eyeMat);
    eyeL.position.set(-0.075, 0.94, 0.18);
    const eyeR = new THREE.Mesh(getBoxGeo(0.055, 0.045, 0.04), eyeMat);
    eyeR.position.set(0.075, 0.94, 0.18);
    group.add(head, nose, earL, earR, eyeL, eyeR);

    // Legs (0, 1)
    const legGeo = getBoxGeo(isPeasant ? 0.11 : 0.13, 0.32, 0.13);
    const legL = new THREE.Mesh(legGeo, isElder ? shortsMat : skinMat);
    legL.position.set(-0.10, 0.16, 0);
    const legR = new THREE.Mesh(legGeo, isElder ? shortsMat : skinMat);
    legR.position.set(0.10, 0.16, 0);
    group.add(legL, legR);

    // Arms (2, 3)
    const armGeo = getBoxGeo(isPeasant ? 0.095 : 0.11, 0.36, 0.11);
    const armR = new THREE.Mesh(armGeo, skinMat);
    armR.position.set(torsoW * 0.5 + 0.06, 0.58, 0.06);
    armR.rotation.x = isElder ? -0.55 : -0.22;
    const armL = new THREE.Mesh(armGeo, skinMat);
    armL.position.set(-(torsoW * 0.5 + 0.06), 0.58, 0.06);
    armL.rotation.x = isHunter ? -1.05 : -0.22;
    group.add(armR, armL);

    let meatBundleMesh: THREE.Mesh | undefined;

    if (isHunter) {
      // Rabbit-hide shoulder wrap + burlap belt pouch + quiver + bow + hidden carried meat bundle
      const hideMat = getSharedMobMat(0xd6cab8);
      const burlapMat = getSharedMobMat(0x9c7648);
      const bowWoodMat = getSharedMobMat(0x6b4423);
      const arrowMat = getSharedMobMat(0xe7e5e4);

      const hideCape = new THREE.Mesh(getBoxGeo(0.46, 0.24, 0.32), hideMat);
      hideCape.position.set(0, 0.72, -0.02);
      const pouch = new THREE.Mesh(getBoxGeo(0.14, 0.16, 0.14), burlapMat);
      pouch.position.set(0.20, 0.38, 0.11);
      const quiver = new THREE.Mesh(getBoxGeo(0.12, 0.36, 0.11), bowWoodMat);
      quiver.position.set(-0.08, 0.66, -0.18);
      quiver.rotation.z = 0.28;
      const arrFletch = new THREE.Mesh(getBoxGeo(0.1, 0.08, 0.09), arrowMat);
      arrFletch.position.set(-0.14, 0.85, -0.18);
      group.add(hideCape, pouch, quiver, arrFletch);

      const bowBody = new THREE.Mesh(getBoxGeo(0.045, 0.62, 0.07), bowWoodMat);
      bowBody.position.set(0, -0.22, 0.22);
      const bowTipT = new THREE.Mesh(getBoxGeo(0.045, 0.16, 0.05), bowWoodMat);
      bowTipT.position.set(0, 0.10, 0.15);
      bowTipT.rotation.x = 0.55;
      const bowTipB = new THREE.Mesh(getBoxGeo(0.045, 0.16, 0.05), bowWoodMat);
      bowTipB.position.set(0, -0.54, 0.15);
      bowTipB.rotation.x = -0.55;
      const bowStr = new THREE.Mesh(getBoxGeo(0.014, 0.68, 0.014), arrowMat);
      bowStr.position.set(0, -0.22, 0.10);
      armL.add(bowBody, bowTipT, bowTipB, bowStr);

      const meatMat = getSharedMobMat(0xb91c1c);
      meatBundleMesh = new THREE.Mesh(getBoxGeo(0.18, 0.14, 0.22), meatMat);
      meatBundleMesh.position.set(0, -0.20, 0.12);
      meatBundleMesh.visible = false;
      armR.add(meatBundleMesh);
    } else if (isElder) {
      // Elder grey beard, heavy leather boots, sturdy collar, and iron blade
      const beardMat = getSharedMobMat(0xcbd5e1);
      const bootMat = getSharedMobMat(0x1c1917);
      const bladeMat = getSharedMobMat(0xd4d4d8);

      const beard = new THREE.Mesh(getBoxGeo(0.30, 0.24, 0.16), beardMat);
      beard.position.set(0, 0.72, 0.15);
      const beardTip = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.12), beardMat);
      beardTip.position.set(0, 0.55, 0.16);
      const brow = new THREE.Mesh(getBoxGeo(0.30, 0.05, 0.08), beardMat);
      brow.position.set(0, 0.99, 0.18);
      const collar = new THREE.Mesh(getBoxGeo(0.50, 0.10, 0.32), shortsMat);
      collar.position.set(0, 0.76, 0);
      const bootL = new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.18), bootMat);
      bootL.position.set(0, -0.10, 0.02);
      legL.add(bootL);
      const bootR = new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.18), bootMat);
      bootR.position.set(0, -0.10, 0.02);
      legR.add(bootR);
      group.add(beard, beardTip, brow, collar);

      const hilt = new THREE.Mesh(getBoxGeo(0.05, 0.14, 0.05), shortsMat);
      hilt.position.set(0, -0.20, 0.09);
      const guard = new THREE.Mesh(getBoxGeo(0.16, 0.04, 0.06), bladeMat);
      guard.position.set(0, -0.20, 0.18);
      const blade = new THREE.Mesh(getBoxGeo(0.04, 0.08, 0.48), bladeMat);
      blade.position.set(0, -0.20, 0.44);
      armR.add(hilt, guard, blade);
    } else if (isGuard) {
      // Iron breastplate, pauldrons, and spear in right hand
      const armorMat = getSharedMobMat(0x94a3b8);
      const shaftMat = getSharedMobMat(0x6b4423);
      const plate = new THREE.Mesh(getBoxGeo(0.46, 0.40, 0.30), armorMat);
      plate.position.set(0, 0.57, 0);
      const pauldronL = new THREE.Mesh(getBoxGeo(0.15, 0.14, 0.22), armorMat);
      pauldronL.position.set(-0.27, 0.72, 0);
      const pauldronR = new THREE.Mesh(getBoxGeo(0.15, 0.14, 0.22), armorMat);
      pauldronR.position.set(0.27, 0.72, 0);
      group.add(plate, pauldronL, pauldronR);

      const spearShaft = new THREE.Mesh(getBoxGeo(0.045, 0.045, 1.35), shaftMat);
      spearShaft.position.set(0, -0.20, 0.42);
      const spearTip = new THREE.Mesh(getBoxGeo(0.08, 0.05, 0.28), armorMat);
      spearTip.position.set(0, -0.20, 1.16);
      armR.add(spearShaft, spearTip);
    } else if (isMud) {
      // Wide straw hat + mud splotches covering peasant goblin
      const strawMat = getSharedMobMat(0xd9b95b);
      const mudMat = getSharedMobMat(0x4b3626);
      const hatBrim = new THREE.Mesh(getBoxGeo(0.60, 0.045, 0.60), strawMat);
      hatBrim.position.set(0, 1.07, 0.03);
      const hatCrown = new THREE.Mesh(getBoxGeo(0.36, 0.14, 0.36), strawMat);
      hatCrown.position.set(0, 1.15, 0.03);
      const mudHat = new THREE.Mesh(getBoxGeo(0.22, 0.055, 0.18), mudMat);
      mudHat.position.set(0.12, 1.09, 0.12);
      const mudChest = new THREE.Mesh(getBoxGeo(0.24, 0.22, 0.25), mudMat);
      mudChest.position.set(-0.04, 0.55, 0.01);
      const mudFace = new THREE.Mesh(getBoxGeo(0.14, 0.10, 0.04), mudMat);
      mudFace.position.set(-0.08, 0.86, 0.18);
      const mudLegL = new THREE.Mesh(getBoxGeo(0.13, 0.16, 0.15), mudMat);
      mudLegL.position.set(-0.10, 0.10, 0);
      const mudLegR = new THREE.Mesh(getBoxGeo(0.13, 0.16, 0.15), mudMat);
      mudLegR.position.set(0.10, 0.10, 0);
      group.add(hatBrim, hatCrown, mudHat, mudChest, mudFace, mudLegL, mudLegR);
    } else if (isHelper) {
      // Black face bandana + dagger in right hand
      const bandMat = getSharedMobMat(0x18181b);
      const daggerMat = getSharedMobMat(0xe2e8f0);
      const bandana = new THREE.Mesh(getBoxGeo(0.34, 0.14, 0.33), bandMat);
      bandana.position.set(0, 0.84, 0.04);
      const knot = new THREE.Mesh(getBoxGeo(0.12, 0.09, 0.08), bandMat);
      knot.position.set(0, 0.85, -0.15);
      group.add(bandana, knot);

      const dHilt = new THREE.Mesh(getBoxGeo(0.045, 0.10, 0.045), bandMat);
      dHilt.position.set(0, -0.18, 0.08);
      const dBlade = new THREE.Mesh(getBoxGeo(0.035, 0.06, 0.32), daggerMat);
      dBlade.position.set(0, -0.18, 0.28);
      armR.add(dHilt, dBlade);
    }

    legs.push(legL, legR, armR, armL);
    const scale = isElder ? 1.16 : isGuard ? 1.14 : isPeasant || isMud || isHelper ? 0.96 : 1.0;
    if (scale !== 1.0) group.scale.setScalar(scale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.36 * scale, 0.58 * scale, 0.36 * scale),
      meatBundleMesh,
    };
  }

  if (type === 'goblin_mother') {
    const silverMat = getSharedMobMat(0xcbd5e1);
    const silverDarkMat = getSharedMobMat(0x94a3b8);
    const redVelvetMat = getSharedMobMat(0xb91c1c);
    const skinMat = getSharedMobMat(0x567a34);
    const darkSkinMat = getSharedMobMat(0x3b5824);
    const leatherMat = getSharedMobMat(0x5c3a21);
    const darkLeatherMat = getSharedMobMat(0x3a2212);
    const eyeMat = getSharedMobMat(0xfacc15, { emissive: 0xa16207, emissiveIntensity: 0.75 });
    const staffMat = getSharedMobMat(0x4b2e19);
    const crystalMat = getSharedMobMat(0x4ade80, { emissive: 0x16a34a, emissiveIntensity: 1.8 });

    // Silver throne + soft red seat
    const throneBase = new THREE.Mesh(getBoxGeo(1.92, 0.42, 1.56), silverMat);
    throneBase.position.set(0, 0.21, -0.05);
    throneBase.castShadow = true;
    const redSeat = new THREE.Mesh(getBoxGeo(1.56, 0.22, 1.30), redVelvetMat);
    redSeat.position.set(0, 0.51, 0.04);
    const throneBack = new THREE.Mesh(getBoxGeo(1.88, 2.25, 0.28), silverMat);
    throneBack.position.set(0, 1.48, -0.72);
    throneBack.castShadow = true;
    const redBackPad = new THREE.Mesh(getBoxGeo(1.48, 1.55, 0.14), redVelvetMat);
    redBackPad.position.set(0, 1.35, -0.56);
    const armRestL = new THREE.Mesh(getBoxGeo(0.24, 0.56, 1.24), silverDarkMat);
    armRestL.position.set(-0.86, 0.72, -0.04);
    const armRestR = new THREE.Mesh(getBoxGeo(0.24, 0.56, 1.24), silverDarkMat);
    armRestR.position.set(0.86, 0.72, -0.04);
    const spireL = new THREE.Mesh(getBoxGeo(0.20, 0.44, 0.20), silverDarkMat);
    spireL.position.set(-0.74, 2.75, -0.72);
    const spireC = new THREE.Mesh(getBoxGeo(0.26, 0.58, 0.24), silverMat);
    spireC.position.set(0, 2.82, -0.72);
    const spireR = new THREE.Mesh(getBoxGeo(0.20, 0.44, 0.20), silverDarkMat);
    spireR.position.set(0.74, 2.75, -0.72);
    group.add(throneBase, redSeat, throneBack, redBackPad, armRestL, armRestR, spireL, spireC, spireR);

    // Massive fat goblin seated on throne in tattered thick leather dress
    const dressSkirt = new THREE.Mesh(getBoxGeo(1.36, 0.72, 1.10), leatherMat);
    dressSkirt.position.set(0, 0.74, 0.08);
    dressSkirt.castShadow = true;
    const belly = new THREE.Mesh(getBoxGeo(1.26, 0.94, 0.98), leatherMat);
    belly.position.set(0, 1.26, 0.12);
    belly.castShadow = true;
    const tatterStrip1 = new THREE.Mesh(getBoxGeo(0.26, 0.38, 0.12), darkLeatherMat);
    tatterStrip1.position.set(-0.42, 0.52, 0.62);
    const tatterStrip2 = new THREE.Mesh(getBoxGeo(0.28, 0.42, 0.12), darkLeatherMat);
    tatterStrip2.position.set(0.08, 0.48, 0.64);
    const tatterStrip3 = new THREE.Mesh(getBoxGeo(0.24, 0.34, 0.12), darkLeatherMat);
    tatterStrip3.position.set(0.45, 0.54, 0.61);
    const beltStrap = new THREE.Mesh(getBoxGeo(1.30, 0.16, 1.02), darkLeatherMat);
    beltStrap.position.set(0, 1.04, 0.12);
    const shoulders = new THREE.Mesh(getBoxGeo(1.16, 0.42, 0.76), skinMat);
    shoulders.position.set(0, 1.72, 0.0);
    group.add(dressSkirt, belly, tatterStrip1, tatterStrip2, tatterStrip3, beltStrap, shoulders);

    // Head, double chin, ears, glowing eyes
    const chin = new THREE.Mesh(getBoxGeo(0.58, 0.22, 0.50), darkSkinMat);
    chin.position.set(0, 1.88, 0.18);
    const head = new THREE.Mesh(getBoxGeo(0.58, 0.46, 0.52), skinMat);
    head.position.set(0, 2.12, 0.12);
    head.castShadow = true;
    const nose = new THREE.Mesh(getBoxGeo(0.14, 0.12, 0.18), darkSkinMat);
    nose.position.set(0, 2.08, 0.42);
    const earL = new THREE.Mesh(getBoxGeo(0.28, 0.10, 0.08), darkSkinMat);
    earL.position.set(-0.40, 2.16, 0.08);
    earL.rotation.z = 0.25;
    const earR = new THREE.Mesh(getBoxGeo(0.28, 0.10, 0.08), darkSkinMat);
    earR.position.set(0.40, 2.16, 0.08);
    earR.rotation.z = -0.25;
    const eyeL = new THREE.Mesh(getBoxGeo(0.09, 0.07, 0.05), eyeMat);
    eyeL.position.set(-0.14, 2.18, 0.38);
    const eyeR = new THREE.Mesh(getBoxGeo(0.09, 0.07, 0.05), eyeMat);
    eyeR.position.set(0.14, 2.18, 0.38);
    const crown = new THREE.Mesh(getBoxGeo(0.42, 0.12, 0.40), silverMat);
    crown.position.set(0, 2.40, 0.12);
    group.add(chin, head, nose, earL, earR, eyeL, eyeR, crown);

    // Stubby dangling legs & heavy arms (indices 0..3)
    const legL = new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), skinMat);
    legL.position.set(-0.32, 0.36, 0.62);
    const legR = new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), skinMat);
    legR.position.set(0.32, 0.36, 0.62);
    const armR = new THREE.Mesh(getBoxGeo(0.24, 0.66, 0.24), skinMat);
    armR.position.set(0.70, 1.54, 0.20);
    armR.rotation.x = -0.68;
    const armL = new THREE.Mesh(getBoxGeo(0.24, 0.62, 0.24), skinMat);
    armL.position.set(-0.70, 1.52, 0.16);
    armL.rotation.x = -0.42;
    group.add(legL, legR, armR, armL);

    // Staff with green crystal tip in right hand
    const staffShaft = new THREE.Mesh(getBoxGeo(0.09, 2.15, 0.09), staffMat);
    staffShaft.position.set(0, -0.10, 0.36);
    staffShaft.rotation.x = 0.68;
    const crystalProng = new THREE.Mesh(getBoxGeo(0.22, 0.14, 0.22), silverDarkMat);
    crystalProng.position.set(0, 0.56, 1.06);
    const crystalTip = new THREE.Mesh(getBoxGeo(0.26, 0.36, 0.26), crystalMat);
    crystalTip.position.set(0, 0.78, 1.20);
    armR.add(staffShaft, crystalProng, crystalTip);

    legs.push(legL, legR, armR, armL);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.95, 1.35, 0.95),
    };
  }

  if (type === 'prospector_goblin') {
    const skinMat = getSharedMobMat(0x5d823b);
    const darkSkinMat = getSharedMobMat(0x45632a);
    const coatMat = getSharedMobMat(0x57402d);
    const beardMat = getSharedMobMat(0x8a6d52);
    const helmetMat = getSharedMobMat(0xd97706);
    const lampMat = getSharedMobMat(0xfef9c3, { emissive: 0xfde047, emissiveIntensity: 2.2 });
    const eyeMat = getSharedMobMat(0xfbbf24, { emissive: 0xb45309, emissiveIntensity: 0.65 });
    const packMat = getSharedMobMat(0x6b4423);
    const packTrimMat = getSharedMobMat(0x3e2715);
    const rollMat = getSharedMobMat(0xa8a29e);
    const pickShaftMat = getSharedMobMat(0x7c5329);
    const pickMetalMat = getSharedMobMat(0xd4d4d8);

    // Short stout goblin torso
    const torso = new THREE.Mesh(getBoxGeo(0.42, 0.38, 0.28), coatMat);
    torso.position.set(0, 0.52, 0.04);
    torso.castShadow = true;
    group.add(torso);

    // Massive oversized backpack — visibly bigger than the goblin himself!
    const packMain = new THREE.Mesh(getBoxGeo(0.66, 0.78, 0.52), packMat);
    packMain.position.set(0, 0.68, -0.34);
    packMain.castShadow = true;
    const packPocketL = new THREE.Mesh(getBoxGeo(0.14, 0.44, 0.26), packTrimMat);
    packPocketL.position.set(-0.36, 0.58, -0.34);
    const packPocketR = new THREE.Mesh(getBoxGeo(0.14, 0.44, 0.26), packTrimMat);
    packPocketR.position.set(0.36, 0.58, -0.34);
    const packFlap = new THREE.Mesh(getBoxGeo(0.68, 0.16, 0.54), packTrimMat);
    packFlap.position.set(0, 1.04, -0.34);
    const packRoll = new THREE.Mesh(getBoxGeo(0.58, 0.18, 0.18), rollMat);
    packRoll.position.set(0, 1.18, -0.34);
    const packOre = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.16), helmetMat);
    packOre.position.set(0.16, 0.96, -0.58);
    group.add(packMain, packPocketL, packPocketR, packFlap, packRoll, packOre);

    // Goblin head + pointed ears + thick beard + miner's helmet with glowing headlamp
    const head = new THREE.Mesh(getBoxGeo(0.34, 0.30, 0.32), skinMat);
    head.position.set(0, 0.85, 0.08);
    head.castShadow = true;
    const nose = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.12), darkSkinMat);
    nose.position.set(0, 0.83, 0.26);
    const earL = new THREE.Mesh(getBoxGeo(0.18, 0.07, 0.06), darkSkinMat);
    earL.position.set(-0.24, 0.87, 0.06);
    earL.rotation.z = 0.22;
    const earR = new THREE.Mesh(getBoxGeo(0.18, 0.07, 0.06), darkSkinMat);
    earR.position.set(0.24, 0.87, 0.06);
    earR.rotation.z = -0.22;
    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.05, 0.04), eyeMat);
    eyeL.position.set(-0.08, 0.87, 0.24);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.05, 0.04), eyeMat);
    eyeR.position.set(0.08, 0.87, 0.24);
    const beard = new THREE.Mesh(getBoxGeo(0.32, 0.28, 0.18), beardMat);
    beard.position.set(0, 0.65, 0.21);
    const beardTip = new THREE.Mesh(getBoxGeo(0.18, 0.14, 0.12), beardMat);
    beardTip.position.set(0, 0.48, 0.22);

    const helmetBrim = new THREE.Mesh(getBoxGeo(0.42, 0.05, 0.40), helmetMat);
    helmetBrim.position.set(0, 0.99, 0.09);
    const helmetDome = new THREE.Mesh(getBoxGeo(0.36, 0.14, 0.34), helmetMat);
    helmetDome.position.set(0, 1.07, 0.08);
    const headlamp = new THREE.Mesh(getBoxGeo(0.11, 0.09, 0.08), lampMat);
    headlamp.position.set(0, 1.06, 0.27);
    group.add(head, nose, earL, earR, eyeL, eyeR, beard, beardTip, helmetBrim, helmetDome, headlamp);

    // Short goblin legs (0, 1)
    const legGeo = getBoxGeo(0.14, 0.34, 0.15);
    const legL = new THREE.Mesh(legGeo, packTrimMat);
    legL.position.set(-0.11, 0.17, 0.04);
    const legR = new THREE.Mesh(legGeo, packTrimMat);
    legR.position.set(0.11, 0.17, 0.04);
    group.add(legL, legR);

    // Arms (2, 3) + Pickaxe in right hand
    const armGeo = getBoxGeo(0.12, 0.34, 0.12);
    const armR = new THREE.Mesh(armGeo, skinMat);
    armR.position.set(0.27, 0.54, 0.10);
    armR.rotation.x = -0.55;
    const armL = new THREE.Mesh(armGeo, skinMat);
    armL.position.set(-0.27, 0.54, 0.08);
    armL.rotation.x = -0.25;
    group.add(armR, armL);

    const pickShaft = new THREE.Mesh(getBoxGeo(0.045, 0.045, 0.56), pickShaftMat);
    pickShaft.position.set(0, -0.15, 0.22);
    const pickHead = new THREE.Mesh(getBoxGeo(0.36, 0.07, 0.07), pickMetalMat);
    pickHead.position.set(0, -0.15, 0.47);
    const pickTipL = new THREE.Mesh(getBoxGeo(0.08, 0.055, 0.08), pickMetalMat);
    pickTipL.position.set(-0.19, -0.15, 0.43);
    const pickTipR = new THREE.Mesh(getBoxGeo(0.08, 0.055, 0.08), pickMetalMat);
    pickTipR.position.set(0.19, -0.15, 0.43);
    armR.add(pickShaft, pickHead, pickTipL, pickTipR);

    legs.push(legL, legR, armR, armL);
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.4, 0.6, 0.42) };
  }

  if (type === 'bat') {
    const furMat = getSharedMobMat(0x27232b);
    const wingMat = getSharedMobMat(0x18151c, { side: THREE.DoubleSide });
    const eyeMat = getSharedMobMat(0xf87171, { emissive: 0xef4444, emissiveIntensity: 1.4 });

    const body = new THREE.Mesh(getBoxGeo(0.22, 0.24, 0.30), furMat);
    body.position.set(0, 0.28, 0);
    body.castShadow = true;
    const head = new THREE.Mesh(getBoxGeo(0.20, 0.18, 0.18), furMat);
    head.position.set(0, 0.36, 0.18);
    const earL = new THREE.Mesh(getBoxGeo(0.05, 0.13, 0.04), furMat);
    earL.position.set(-0.07, 0.49, 0.18);
    const earR = new THREE.Mesh(getBoxGeo(0.05, 0.13, 0.04), furMat);
    earR.position.set(0.07, 0.49, 0.18);
    const eyeL = new THREE.Mesh(getBoxGeo(0.04, 0.04, 0.04), eyeMat);
    eyeL.position.set(-0.055, 0.37, 0.27);
    const eyeR = new THREE.Mesh(getBoxGeo(0.04, 0.04, 0.04), eyeMat);
    eyeR.position.set(0.055, 0.37, 0.27);
    group.add(body, head, earL, earR, eyeL, eyeR);

    const wingL = new THREE.Mesh(_batWingGeoL, wingMat);
    wingL.position.set(-0.1, 0.31, 0);

    const wingR = new THREE.Mesh(_batWingGeoR, wingMat);
    wingR.position.set(0.1, 0.31, 0);

    group.add(wingL, wingR);
    legs.push(wingL, wingR);
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.36, 0.3, 0.36) };
  }

  if (type === 'crab') {
    const CRAB_SCALES = [0.68, 0.85, 1.0, 1.18, 1.38];
    const crabScale = CRAB_SCALES[Math.floor(Math.random() * CRAB_SCALES.length)];
    const shellMat = getSharedMobMat(0xd94826);
    const trimMat = getSharedMobMat(0x9a2e16);
    const underMat = getSharedMobMat(0xf4a261);
    const eyeMat = getSharedMobMat(0x09090b);

    const carapace = new THREE.Mesh(getBoxGeo(0.46, 0.14, 0.36), shellMat);
    carapace.position.set(0, 0.16, 0);
    carapace.castShadow = true;
    const shellRim = new THREE.Mesh(getBoxGeo(0.50, 0.06, 0.40), trimMat);
    shellRim.position.set(0, 0.11, 0);
    const belly = new THREE.Mesh(getBoxGeo(0.38, 0.06, 0.28), underMat);
    belly.position.set(0, 0.08, 0);
    group.add(carapace, shellRim, belly);

    // Eyestalks & eyes
    const stalkL = new THREE.Mesh(getBoxGeo(0.04, 0.09, 0.04), trimMat);
    stalkL.position.set(-0.1, 0.26, 0.15);
    const stalkR = new THREE.Mesh(getBoxGeo(0.04, 0.09, 0.04), trimMat);
    stalkR.position.set(0.1, 0.26, 0.15);
    const eyeL = new THREE.Mesh(getBoxGeo(0.05, 0.05, 0.05), eyeMat);
    eyeL.position.set(-0.1, 0.31, 0.16);
    const eyeR = new THREE.Mesh(getBoxGeo(0.05, 0.05, 0.05), eyeMat);
    eyeR.position.set(0.1, 0.31, 0.16);
    group.add(stalkL, stalkR, eyeL, eyeR);

    // 6 Side Legs (indices 0..5)
    const legGeo = getBoxGeo(0.20, 0.05, 0.05);
    for (const lz of [0.11, 0.0, -0.11]) {
      const legL = new THREE.Mesh(legGeo, trimMat);
      legL.position.set(-0.28, 0.08, lz);
      legL.rotation.z = 0.35;
      const legR = new THREE.Mesh(legGeo, trimMat);
      legR.position.set(0.28, 0.08, lz);
      legR.rotation.z = -0.35;
      group.add(legL, legR);
      legs.push(legL, legR);
    }

    // 2 Front Pincer Arms (indices 6, 7)
    const clawArmL = new THREE.Mesh(getBoxGeo(0.11, 0.08, 0.22), shellMat);
    clawArmL.position.set(-0.18, 0.14, 0.24);
    const pincerL = new THREE.Mesh(getBoxGeo(0.13, 0.09, 0.12), trimMat);
    pincerL.position.set(0, 0.02, 0.13);
    clawArmL.add(pincerL);

    const clawArmR = new THREE.Mesh(getBoxGeo(0.11, 0.08, 0.22), shellMat);
    clawArmR.position.set(0.18, 0.14, 0.24);
    const pincerR = new THREE.Mesh(getBoxGeo(0.13, 0.09, 0.12), trimMat);
    pincerR.position.set(0, 0.02, 0.13);
    clawArmR.add(pincerR);
    group.add(clawArmL, clawArmR);
    legs.push(clawArmR, clawArmL);

    group.scale.setScalar(crabScale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.32 * crabScale, 0.22 * crabScale, 0.32 * crabScale),
      crabScale,
    };
  }

  if (type === 'fish') {
    const palettes: [number, number, number][] = [
      [0xf59e0b, 0xfef08a, 0xfffbeb], // Goldfish
      [0x38bdf8, 0xe0f2fe, 0xbae6fd], // Blue chromis
      [0xf97316, 0xffffff, 0xfdba74], // Clownfish
      [0xec4899, 0xfbcfe8, 0xfde047], // Anthias pink-gold
      [0xa855f7, 0x22d3ee, 0xe9d5ff], // Royal tang
      [0x22c55e, 0xfacc15, 0xbef264], // Reef parrotfish
      [0x2563eb, 0xfacc15, 0x60a5fa], // Yellowtail tang
    ];
    const [bCol, fCol, sCol] = palettes[Math.floor(Math.random() * palettes.length)];
    const bodyMat = getSharedMobMat(bCol);
    const finMat = getSharedMobMat(fCol);
    const stripeMat = getSharedMobMat(sCol);
    const eyeMat = getSharedMobMat(0x09090b);

    const body = new THREE.Mesh(getBoxGeo(0.16, 0.20, 0.42), bodyMat);
    body.position.set(0, 0.14, 0);
    const stripe = new THREE.Mesh(getBoxGeo(0.17, 0.14, 0.10), stripeMat);
    stripe.position.set(0, 0.14, 0.02);
    const dorsal = new THREE.Mesh(getBoxGeo(0.03, 0.10, 0.20), finMat);
    dorsal.position.set(0, 0.27, -0.03);
    const finL = new THREE.Mesh(getBoxGeo(0.14, 0.02, 0.10), finMat);
    finL.position.set(-0.12, 0.12, 0.04);
    finL.rotation.z = -0.3;
    const finR = new THREE.Mesh(getBoxGeo(0.14, 0.02, 0.10), finMat);
    finR.position.set(0.12, 0.12, 0.04);
    finR.rotation.z = 0.3;
    const eyeL = new THREE.Mesh(getBoxGeo(0.03, 0.04, 0.04), eyeMat);
    eyeL.position.set(-0.085, 0.17, 0.13);
    const eyeR = new THREE.Mesh(getBoxGeo(0.03, 0.04, 0.04), eyeMat);
    eyeR.position.set(0.085, 0.17, 0.13);
    const tail = new THREE.Mesh(getBoxGeo(0.04, 0.22, 0.18), finMat);
    tail.position.set(0, 0.14, -0.28);
    group.add(body, stripe, dorsal, finL, finR, eyeL, eyeR, tail);
    legs.push(tail);

    const fScale = 0.72 + Math.random() * 0.42;
    group.scale.setScalar(fScale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.22 * fScale, 0.16 * fScale, 0.34 * fScale),
    };
  }

  if (type === 'rabbit' || type === 'infected_rabbit' || type === 'jerboa') {
    const isInfected = type === 'infected_rabbit';
    const isJerboa = type === 'jerboa';
    const isTundraRabbit = type === 'rabbit' && furVariant === 'tundra';
    const furMat = getSharedMobMat(
      isInfected ? 0x2e1065 : isJerboa ? 0xd2b48c : isTundraRabbit ? 0x9ca3af : 0x8b8f94,
    );
    const undercoatMat = getSharedMobMat(isJerboa ? 0xf5e6c8 : 0xf1f5f9);
    const spotMat = getSharedMobMat(0x090514);
    const noseMat = getSharedMobMat(
      isInfected ? 0xe879f9 : 0xf472b6,
      isInfected ? { emissive: 0x701a75 } : undefined,
    );
    const eyeMat = getSharedMobMat(
      isInfected ? 0xf0abfc : 0x18181b,
      isInfected ? { emissive: 0xd946ef, emissiveIntensity: 1.1 } : undefined,
    );

    const body = new THREE.Mesh(getBoxGeo(0.32, 0.26, 0.44), furMat);
    body.position.set(0, isJerboa ? 0.28 : 0.22, 0);
    body.castShadow = true;
    group.add(body);

    if (isTundraRabbit || isJerboa) {
      const belly = new THREE.Mesh(getBoxGeo(0.28, 0.08, 0.38), undercoatMat);
      belly.position.set(0, isJerboa ? 0.17 : 0.11, 0.02);
      group.add(belly);
    }

    if (isInfected) {
      const blotch1 = new THREE.Mesh(getBoxGeo(0.18, 0.14, 0.22), spotMat);
      blotch1.position.set(-0.08, 0.29, -0.05);
      const blotch2 = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.16), noseMat);
      blotch2.position.set(0.09, 0.24, 0.12);
      group.add(blotch1, blotch2);
    }

    const head = new THREE.Mesh(getBoxGeo(0.24, 0.22, 0.24), furMat);
    head.position.set(0, isJerboa ? 0.41 : 0.36, 0.24);
    head.castShadow = true;
    group.add(head);

    const earL = new THREE.Mesh(
      getBoxGeo(isJerboa ? 0.09 : 0.06, isJerboa ? 0.28 : 0.22, 0.06),
      isInfected ? spotMat : furMat,
    );
    earL.position.set(-0.08, isJerboa ? 0.62 : 0.54, 0.2);
    const earR = new THREE.Mesh(
      getBoxGeo(isJerboa ? 0.09 : 0.06, isJerboa ? 0.28 : 0.22, 0.06),
      isInfected ? noseMat : furMat,
    );
    earR.position.set(0.08, isJerboa ? 0.62 : 0.54, 0.2);
    const nose = new THREE.Mesh(getBoxGeo(0.08, 0.05, 0.05), noseMat);
    nose.position.set(0, isJerboa ? 0.39 : 0.34, 0.37);
    const tail = new THREE.Mesh(
      getBoxGeo(0.09, 0.09, isJerboa ? 0.52 : 0.12),
      isInfected ? spotMat : isTundraRabbit ? undercoatMat : furMat,
    );
    tail.position.set(0, isJerboa ? 0.25 : 0.22, isJerboa ? -0.44 : -0.25);
    if (isJerboa) tail.rotation.x = 0.2;
    const eyeL = new THREE.Mesh(getBoxGeo(0.045, 0.045, 0.045), eyeMat);
    eyeL.position.set(-0.12, isJerboa ? 0.44 : 0.39, 0.3);
    const eyeR = new THREE.Mesh(getBoxGeo(0.045, 0.045, 0.045), eyeMat);
    eyeR.position.set(0.12, isJerboa ? 0.44 : 0.39, 0.3);
    group.add(earL, earR, nose, tail, eyeL, eyeR);

    if (isJerboa) {
      const tuft = new THREE.Mesh(getBoxGeo(0.12, 0.12, 0.14), undercoatMat);
      tuft.position.set(0, 0.29, -0.70);
      group.add(tuft);
    }

    const legGeo = getBoxGeo(0.08, isJerboa ? 0.22 : 0.14, isJerboa ? 0.14 : 0.1);
    const offsets: [number, number][] = [
      [-0.1, 0.14],
      [0.1, 0.14],
      [-0.11, -0.14],
      [0.11, -0.14],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [lx, lz] = offsets[i];
      const leg = new THREE.Mesh(
        i < 2 && isJerboa ? getBoxGeo(0.06, 0.12, 0.07) : legGeo,
        isInfected ? spotMat : isTundraRabbit ? undercoatMat : furMat,
      );
      leg.position.set(lx, isJerboa ? (i < 2 ? 0.12 : 0.11) : 0.07, lz);
      group.add(leg);
      legs.push(leg);
    }

    const scale = isInfected ? 1.22 : 1.0;
    if (isInfected) group.scale.setScalar(scale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.35 * scale, 0.45 * scale, 0.35 * scale),
    };
  }

  if (type === 'lich') {
    const robeMat = getSharedMobMat(0x1e0936);
    const trimMat = getSharedMobMat(0x581c87);
    const boneMat = getSharedMobMat(0xe7e5df);
    const crownMat = getSharedMobMat(0x4c1d95);
    const glowMat = getSharedMobMat(0xf0abfc, { emissive: 0xc026d3, emissiveIntensity: 1.4 });

    // Floating necromancer robe & mantle
    const lowerRobe = new THREE.Mesh(getBoxGeo(0.68, 0.86, 0.44), robeMat);
    lowerRobe.position.set(0, 0.78, 0);
    lowerRobe.castShadow = true;
    const chestRobe = new THREE.Mesh(getBoxGeo(0.74, 0.78, 0.46), robeMat);
    chestRobe.position.set(0, 1.54, 0);
    chestRobe.castShadow = true;
    const mantle = new THREE.Mesh(getBoxGeo(1.12, 0.2, 0.56), trimMat);
    mantle.position.set(0, 1.88, 0);
    const ribPlate = new THREE.Mesh(getBoxGeo(0.42, 0.52, 0.48), boneMat);
    ribPlate.position.set(0, 1.54, 0.02);
    group.add(lowerRobe, chestRobe, mantle, ribPlate);

    // Skull + Crown + 3 glowing purple eyes
    const skull = new THREE.Mesh(getBoxGeo(0.46, 0.46, 0.46), boneMat);
    skull.position.set(0, 2.22, 0.02);
    skull.castShadow = true;
    const hood = new THREE.Mesh(getBoxGeo(0.54, 0.52, 0.48), robeMat);
    hood.position.set(0, 2.26, -0.04);
    const crownBase = new THREE.Mesh(getBoxGeo(0.5, 0.12, 0.5), crownMat);
    crownBase.position.set(0, 2.52, 0.02);
    const spireL = new THREE.Mesh(getBoxGeo(0.1, 0.24, 0.1), crownMat);
    spireL.position.set(-0.2, 2.66, 0.06);
    const spireC = new THREE.Mesh(getBoxGeo(0.12, 0.34, 0.12), glowMat);
    spireC.position.set(0, 2.72, 0.12);
    const spireR = new THREE.Mesh(getBoxGeo(0.1, 0.24, 0.1), crownMat);
    spireR.position.set(0.2, 2.66, 0.06);

    const eyeL = new THREE.Mesh(getBoxGeo(0.09, 0.08, 0.06), glowMat);
    eyeL.position.set(-0.11, 2.22, 0.24);
    const eyeR = new THREE.Mesh(getBoxGeo(0.09, 0.08, 0.06), glowMat);
    eyeR.position.set(0.11, 2.22, 0.24);
    const eyeMid = new THREE.Mesh(getBoxGeo(0.08, 0.09, 0.06), glowMat);
    eyeMid.position.set(0, 2.34, 0.25);

    group.add(skull, hood, crownBase, spireL, spireC, spireR, eyeL, eyeR, eyeMid);

    // Skeletal hovering legs + arms (indices 0..3)
    const legL = new THREE.Mesh(getBoxGeo(0.14, 0.52, 0.14), boneMat);
    legL.position.set(-0.16, 0.36, 0);
    const legR = new THREE.Mesh(getBoxGeo(0.14, 0.52, 0.14), boneMat);
    legR.position.set(0.16, 0.36, 0);
    const armR = new THREE.Mesh(getBoxGeo(0.15, 0.72, 0.15), boneMat);
    armR.position.set(0.5, 1.5, 0.16);
    armR.rotation.x = -0.8;
    const armL = new THREE.Mesh(getBoxGeo(0.15, 0.72, 0.15), boneMat);
    armL.position.set(-0.5, 1.5, 0.12);
    armL.rotation.x = -0.5;
    group.add(legL, legR, armR, armL);
    legs.push(legL, legR, armR, armL);

    // Necromancer Staff in right hand
    const staffShaft = new THREE.Mesh(getBoxGeo(0.08, 2.1, 0.08), crownMat);
    staffShaft.position.set(0, -0.15, 0.42);
    staffShaft.rotation.x = 0.75;
    const staffHead = new THREE.Mesh(getBoxGeo(0.24, 0.28, 0.24), glowMat);
    staffHead.position.set(0, 0.65, 1.12);
    armR.add(staffShaft, staffHead);

    // 4 Orbiting Skull Orbs (one activates per Boss Stage 1..4)
    const lichOrbs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(getBoxGeo(0.28, 0.28, 0.28), glowMat);
      orb.position.set(Math.cos((i * Math.PI) / 2) * 1.15, 1.85, Math.sin((i * Math.PI) / 2) * 1.15);
      orb.visible = i === 0;
      group.add(orb);
      lichOrbs.push(orb);
    }

    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.72, 1.38, 0.72),
      lichOrbs,
    };
  }

  if (type === 'lich_hand') {
    const boneMat = getSharedMobMat(0xe7e5df);
    const darkMat = getSharedMobMat(0x2e1065);
    const glowMat = getSharedMobMat(0xe879f9, { emissive: 0xa21caf, emissiveIntensity: 1.2 });

    const mound = new THREE.Mesh(getBoxGeo(1.15, 0.22, 1.15), darkMat);
    mound.position.set(0, 0.11, 0);
    const wrist = new THREE.Mesh(getBoxGeo(0.46, 0.55, 0.42), boneMat);
    wrist.position.set(0, 0.45, 0);
    wrist.castShadow = true;
    const palm = new THREE.Mesh(getBoxGeo(0.84, 0.62, 0.34), boneMat);
    palm.position.set(0, 0.96, 0);
    palm.castShadow = true;
    const palmRune = new THREE.Mesh(getBoxGeo(0.28, 0.28, 0.38), glowMat);
    palmRune.position.set(0, 0.96, 0.02);
    group.add(mound, wrist, palm, palmRune);

    const fingerOffsets = [-0.33, -0.11, 0.11, 0.33];
    const fingerHeights = [0.68, 0.84, 0.8, 0.62];
    for (let f = 0; f < fingerOffsets.length; f++) {
      const fh = fingerHeights[f];
      const fMesh = new THREE.Mesh(getBoxGeo(0.16, fh, 0.18), boneMat);
      fMesh.position.set(fingerOffsets[f], 1.25 + fh * 0.5, 0.04);
      fMesh.rotation.x = 0.14;
      group.add(fMesh);
      legs.push(fMesh);
    }
    const thumb = new THREE.Mesh(getBoxGeo(0.16, 0.56, 0.18), boneMat);
    thumb.position.set(-0.52, 1.02, 0.14);
    thumb.rotation.z = 0.42;
    group.add(thumb);

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.58, 1.05, 0.58) };
  }

  if (type === 'boar' || type === 'irradiated_boar') {
    const isIrrad = type === 'irradiated_boar';
    const hideMat = getSharedMobMat(isIrrad ? 0x44393b : 0x5c3c28);
    const snoutMat = getSharedMobMat(isIrrad ? 0x9b6d66 : 0xc08475);
    const tuskMat = getSharedMobMat(isIrrad ? 0xe5e7eb : 0xfef3c7);
    const eyeMat = getSharedMobMat(isIrrad ? 0xdc2626 : 0x18181b);

    const body = new THREE.Mesh(getBoxGeo(0.68, 0.56, 1.04), hideMat);
    body.position.set(0, 0.56, 0);
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(getBoxGeo(0.52, 0.48, 0.48), hideMat);
    head.position.set(0, 0.62, 0.66);
    head.castShadow = true;
    group.add(head);

    if (isIrrad) {
      const blotchMatA = getSharedMobMat(0x27272a);
      const blotchMatB = getSharedMobMat(0x4d5e36);
      const patches: [number, number, number, number, number, number, THREE.MeshLambertMaterial][] = [
        [0.35, 0.60, 0.14, 0.04, 0.24, 0.32, blotchMatA],
        [-0.35, 0.54, -0.18, 0.04, 0.22, 0.36, blotchMatB],
        [0.08, 0.85, -0.06, 0.34, 0.04, 0.42, blotchMatA],
        [-0.14, 0.85, 0.24, 0.22, 0.04, 0.24, blotchMatB],
        [0.265, 0.58, 0.60, 0.03, 0.18, 0.22, blotchMatB],
      ];
      for (const [px, py, pz, pw, ph, pd, pmat] of patches) {
        const pm = new THREE.Mesh(getBoxGeo(pw, ph, pd), pmat);
        pm.position.set(px, py, pz);
        group.add(pm);
      }
    }

    const snout = new THREE.Mesh(getBoxGeo(0.32, 0.22, 0.18), snoutMat);
    snout.position.set(0, 0.52, 0.95);
    const tuskL = new THREE.Mesh(getBoxGeo(0.06, 0.16, 0.06), tuskMat);
    tuskL.position.set(-0.18, 0.54, 0.92);
    const tuskR = new THREE.Mesh(getBoxGeo(0.06, 0.16, 0.06), tuskMat);
    tuskR.position.set(0.18, 0.54, 0.92);
    const eyeL = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.07), eyeMat);
    eyeL.position.set(-0.26, 0.7, 0.75);
    const eyeR = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.07), eyeMat);
    eyeR.position.set(0.26, 0.7, 0.75);
    group.add(snout, tuskL, tuskR, eyeL, eyeR);

    const legGeo = getBoxGeo(0.16, 0.34, 0.16);
    const offsets: [number, number][] = [
      [-0.22, 0.34],
      [0.22, 0.34],
      [-0.22, -0.34],
      [0.22, -0.34],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, hideMat);
      leg.position.set(lx, 0.17, lz);
      group.add(leg);
      legs.push(leg);
    }

    const mudOverlayGroup = new THREE.Group();
    const mudMat = getSharedMobMat(0x3b2819);
    const mudSpots: [number, number, number, number, number, number][] = [
      [0.36, 0.46, 0.12, 0.08, 0.36, 0.58],
      [-0.36, 0.46, -0.06, 0.08, 0.34, 0.62],
      [0.0, 0.85, -0.14, 0.46, 0.06, 0.56],
      [0.08, 0.68, 0.66, 0.38, 0.18, 0.36],
      [-0.22, 0.16, 0.34, 0.18, 0.22, 0.18],
      [0.22, 0.16, 0.34, 0.18, 0.22, 0.18],
      [-0.22, 0.16, -0.34, 0.18, 0.22, 0.18],
      [0.22, 0.16, -0.34, 0.18, 0.22, 0.18],
    ];
    for (const [mx, my, mz, mw, mh, md] of mudSpots) {
      const mMesh = new THREE.Mesh(getBoxGeo(mw, mh, md), mudMat);
      mMesh.position.set(mx, my, mz);
      mudOverlayGroup.add(mMesh);
    }
    mudOverlayGroup.visible = false;
    group.add(mudOverlayGroup);

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.5, 0.65, 0.65), mudOverlayGroup };
  }

  if (type === 'tokar') {
    const furMainMat = getSharedMobMat(0x9a2b16);
    const furDarkMat = getSharedMobMat(0x5b181c);
    const legDarkMat = getSharedMobMat(0x2f1215);
    const hoofMat = getSharedMobMat(0x181416);
    const beakMat = getSharedMobMat(0xd99b52);
    const beakLightMat = getSharedMobMat(0xe8b976);
    const cyanTuftMat = getSharedMobMat(0x06b6d4);
    const cyanTipMat = getSharedMobMat(0x22d3ee);
    const eyeMat = getSharedMobMat(0x111827);

    // Muscular rust-red torso + layered ruff
    const torso = new THREE.Mesh(getBoxGeo(0.58, 0.52, 0.96), furMainMat);
    torso.position.set(0, 1.18, -0.02);
    torso.rotation.x = -0.18;
    torso.castShadow = true;
    const hind = new THREE.Mesh(getBoxGeo(0.52, 0.44, 0.52), furDarkMat);
    hind.position.set(0, 1.06, -0.42);
    const chestRuff = new THREE.Mesh(getBoxGeo(0.62, 0.52, 0.42), furMainMat);
    chestRuff.position.set(0, 1.38, 0.34);
    const neck = new THREE.Mesh(getBoxGeo(0.42, 0.42, 0.36), furMainMat);
    neck.position.set(0, 1.66, 0.48);
    neck.rotation.x = 0.25;
    group.add(torso, hind, chestRuff, neck);

    // Head, horned beak crest, and bright cyan ear tufts
    const head = new THREE.Mesh(getBoxGeo(0.4, 0.34, 0.44), furMainMat);
    head.position.set(0, 1.88, 0.64);
    head.castShadow = true;
    const upperBeak = new THREE.Mesh(getBoxGeo(0.24, 0.16, 0.34), beakMat);
    upperBeak.position.set(0, 1.86, 0.96);
    const lowerBeak = new THREE.Mesh(getBoxGeo(0.18, 0.08, 0.28), beakLightMat);
    lowerBeak.position.set(0, 1.75, 0.92);
    const crestHorn = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.24), beakLightMat);
    crestHorn.position.set(0, 2.04, 0.84);
    crestHorn.rotation.x = 0.3;

    const earL = new THREE.Mesh(getBoxGeo(0.12, 0.18, 0.46), cyanTuftMat);
    earL.position.set(-0.22, 2.04, 0.48);
    earL.rotation.set(0.32, -0.22, 0.12);
    const earR = new THREE.Mesh(getBoxGeo(0.12, 0.18, 0.46), cyanTuftMat);
    earR.position.set(0.22, 2.04, 0.48);
    earR.rotation.set(0.32, 0.22, -0.12);
    const earTipL = new THREE.Mesh(getBoxGeo(0.08, 0.1, 0.22), cyanTipMat);
    earTipL.position.set(-0.26, 2.13, 0.26);
    const earTipR = new THREE.Mesh(getBoxGeo(0.08, 0.1, 0.22), cyanTipMat);
    earTipR.position.set(0.26, 2.13, 0.26);

    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.07, 0.07), eyeMat);
    eyeL.position.set(-0.2, 1.92, 0.74);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.07, 0.07), eyeMat);
    eyeR.position.set(0.2, 1.92, 0.74);
    group.add(head, upperBeak, lowerBeak, crestHorn, earL, earR, earTipL, earTipR, eyeL, eyeR);

    // Upturned tail with cyan feather plume
    const tailBase = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.64), furDarkMat);
    tailBase.position.set(0, 0.92, -0.82);
    tailBase.rotation.x = 0.48;
    const tailTip = new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.28), cyanTipMat);
    tailTip.position.set(0, 0.76, -1.18);
    tailTip.rotation.x = -0.25;
    group.add(tailBase, tailTip);

    // 4 tall slender dark legs
    const legGeo = getBoxGeo(0.16, 0.96, 0.16);
    const legOffsets: [number, number, number][] = [
      [-0.24, 0.48, 0.38],
      [0.24, 0.48, 0.38],
      [-0.22, 0.46, -0.42],
      [0.22, 0.46, -0.42],
    ];
    for (const [lx, ly, lz] of legOffsets) {
      const leg = new THREE.Mesh(legGeo, legDarkMat);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      const hoof = new THREE.Mesh(getBoxGeo(0.17, 0.14, 0.19), hoofMat);
      hoof.position.set(0, -0.44, 0.02);
      leg.add(hoof);
      group.add(leg);
      legs.push(leg);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.54, 1.05, 0.82) };
  }

  if (type === 'red_venomtooth') {
    const crimsonMat = getSharedMobMat(0x991b1b);
    const brightRedMat = getSharedMobMat(0xdc2626);
    const spineMat = getSharedMobMat(0x450a0a);
    const venomFangMat = getSharedMobMat(0x84cc16);
    const eyeMat = getSharedMobMat(0xfacc15);

    const body = new THREE.Mesh(getBoxGeo(0.56, 0.44, 1.18), crimsonMat);
    body.position.set(0, 0.62, 0);
    body.castShadow = true;
    const crest = new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.98), spineMat);
    crest.position.set(0, 0.88, -0.02);
    const tail = new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.64), spineMat);
    tail.position.set(0, 0.66, -0.84);
    tail.rotation.x = 0.18;
    group.add(body, crest, tail);

    const head = new THREE.Mesh(getBoxGeo(0.48, 0.4, 0.56), brightRedMat);
    head.position.set(0, 0.72, 0.74);
    head.castShadow = true;
    const jaw = new THREE.Mesh(getBoxGeo(0.42, 0.14, 0.42), spineMat);
    jaw.position.set(0, 0.48, 0.82);
    const fangL = new THREE.Mesh(getBoxGeo(0.07, 0.2, 0.07), venomFangMat);
    fangL.position.set(-0.14, 0.52, 1.02);
    const fangR = new THREE.Mesh(getBoxGeo(0.07, 0.2, 0.07), venomFangMat);
    fangR.position.set(0.14, 0.52, 1.02);
    const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), eyeMat);
    eyeL.position.set(-0.22, 0.8, 0.92);
    const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), eyeMat);
    eyeR.position.set(0.22, 0.8, 0.92);
    group.add(head, jaw, fangL, fangR, eyeL, eyeR);

    const legGeo = getBoxGeo(0.16, 0.46, 0.18);
    const offsets: [number, number][] = [
      [-0.22, 0.4],
      [0.22, 0.4],
      [-0.22, -0.4],
      [0.22, -0.4],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, spineMat);
      leg.position.set(lx, 0.23, lz);
      leg.castShadow = true;
      group.add(leg);
      legs.push(leg);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.52, 0.68, 0.85) };
  }

  if (type === 'scarab') {
    const shellMat = getSharedMobMat(0x0d9488);
    const shellHiMat = getSharedMobMat(0x10b981);
    const goldMat = getSharedMobMat(0xf59e0b);
    const wingMat = getSharedMobMat(0x99f6e4);
    const darkMat = getSharedMobMat(0x064e3b);

    const carapace = new THREE.Mesh(getBoxGeo(0.52, 0.28, 0.68), shellMat);
    carapace.position.set(0, 0.26, -0.02);
    const dorsalStripe = new THREE.Mesh(getBoxGeo(0.12, 0.31, 0.62), goldMat);
    dorsalStripe.position.set(0, 0.28, -0.02);
    const pronotum = new THREE.Mesh(getBoxGeo(0.44, 0.22, 0.26), shellHiMat);
    pronotum.position.set(0, 0.24, 0.36);
    const head = new THREE.Mesh(getBoxGeo(0.28, 0.18, 0.2), darkMat);
    head.position.set(0, 0.22, 0.54);
    const horn = new THREE.Mesh(getBoxGeo(0.08, 0.14, 0.16), goldMat);
    horn.position.set(0, 0.28, 0.66);
    horn.rotation.x = -0.35;
    group.add(carapace, dorsalStripe, pronotum, head, horn);

    const wingGeo = getBoxGeo(0.54, 0.04, 0.44);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.36, 0.4, 0.04);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.36, 0.4, 0.04);
    group.add(wingL, wingR);
    legs.push(wingL, wingR);

    for (const [lx, lz] of [
      [-0.28, 0.2],
      [0.28, 0.2],
      [-0.28, -0.18],
      [0.28, -0.18],
    ] as [number, number][]) {
      const beetleLeg = new THREE.Mesh(getBoxGeo(0.14, 0.1, 0.06), darkMat);
      beetleLeg.position.set(lx, 0.1, lz);
      group.add(beetleLeg);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.48, 0.36, 0.56) };
  }

  if (type === 'fox') {
    const isTundraCoat = furVariant === 'tundra';
    const furMat = getSharedMobMat(isTundraCoat ? 0xf1f5f9 : 0xeb6518);
    const backMat = getSharedMobMat(isTundraCoat ? 0xe2e8f0 : 0xc84b0c);
    const whiteMat = getSharedMobMat(0xf8fafc);
    const darkMat = getSharedMobMat(0x141417);
    const eyeMat = getSharedMobMat(0x18181b);

    // Low slender body + dorsal stripe + white underbelly & fluffy white chest
    const body = new THREE.Mesh(getBoxGeo(0.36, 0.3, 0.82), furMat);
    body.position.set(0, 0.34, 0);
    body.castShadow = true;
    const backStripe = new THREE.Mesh(getBoxGeo(0.24, 0.05, 0.72), backMat);
    backStripe.position.set(0, 0.495, -0.02);
    const belly = new THREE.Mesh(getBoxGeo(0.24, 0.06, 0.68), whiteMat);
    belly.position.set(0, 0.2, 0.02);
    const chest = new THREE.Mesh(getBoxGeo(0.33, 0.25, 0.22), whiteMat);
    chest.position.set(0, 0.33, 0.34);
    const neck = new THREE.Mesh(getBoxGeo(0.31, 0.25, 0.22), furMat);
    neck.position.set(0, 0.42, 0.35);
    group.add(body, backStripe, belly, chest, neck);

    // Head with white cheek tufts and narrow pointed muzzle + black nose tip
    const head = new THREE.Mesh(getBoxGeo(0.34, 0.28, 0.34), furMat);
    head.position.set(0, 0.49, 0.54);
    head.castShadow = true;
    const cheeks = new THREE.Mesh(getBoxGeo(0.4, 0.11, 0.19), whiteMat);
    cheeks.position.set(0, 0.42, 0.52);
    const muzzle = new THREE.Mesh(getBoxGeo(0.15, 0.11, 0.24), furMat);
    muzzle.position.set(0, 0.44, 0.78);
    const lowerJaw = new THREE.Mesh(getBoxGeo(0.12, 0.045, 0.2), whiteMat);
    lowerJaw.position.set(0, 0.39, 0.76);
    const nose = new THREE.Mesh(getBoxGeo(0.075, 0.055, 0.06), darkMat);
    nose.position.set(0, 0.46, 0.91);
    const eyeL = new THREE.Mesh(getBoxGeo(0.05, 0.05, 0.05), eyeMat);
    eyeL.position.set(-0.125, 0.53, 0.7);
    const eyeR = new THREE.Mesh(getBoxGeo(0.05, 0.05, 0.05), eyeMat);
    eyeR.position.set(0.125, 0.53, 0.7);
    group.add(head, cheeks, muzzle, lowerJaw, nose, eyeL, eyeR);

    // Tall pointed black ears
    const earL = new THREE.Mesh(getBoxGeo(0.11, 0.15, 0.07), darkMat);
    earL.position.set(-0.115, 0.69, 0.49);
    earL.rotation.z = 0.12;
    const earTipL = new THREE.Mesh(getBoxGeo(0.065, 0.075, 0.055), darkMat);
    earTipL.position.set(-0.13, 0.785, 0.49);
    earTipL.rotation.z = 0.12;
    const earR = new THREE.Mesh(getBoxGeo(0.11, 0.15, 0.07), darkMat);
    earR.position.set(0.115, 0.69, 0.49);
    earR.rotation.z = -0.12;
    const earTipR = new THREE.Mesh(getBoxGeo(0.065, 0.075, 0.055), darkMat);
    earTipR.position.set(0.13, 0.785, 0.49);
    earTipR.rotation.z = -0.12;
    group.add(earL, earTipL, earR, earTipR);

    // Bushy orange tail with bright white tip
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.38, -0.4);
    tailGroup.rotation.x = -0.26;
    const tailBase = new THREE.Mesh(getBoxGeo(0.17, 0.17, 0.34), furMat);
    tailBase.position.set(0, 0, -0.14);
    const tailMid = new THREE.Mesh(getBoxGeo(0.21, 0.21, 0.32), furMat);
    tailMid.position.set(0, 0.01, -0.34);
    const tailTip = new THREE.Mesh(getBoxGeo(0.17, 0.17, 0.22), whiteMat);
    tailTip.position.set(0, 0.015, -0.55);
    tailGroup.add(tailBase, tailMid, tailTip);
    group.add(tailGroup);

    // Shorter nimble legs with black paws
    const legGeo = getBoxGeo(0.095, 0.22, 0.095);
    const pawGeo = getBoxGeo(0.105, 0.09, 0.115);
    const foxLegOffsets: [number, number][] = [
      [-0.125, 0.29],
      [0.125, 0.29],
      [-0.125, -0.29],
      [0.125, -0.29],
    ];
    for (const [lx, lz] of foxLegOffsets) {
      const leg = new THREE.Mesh(legGeo, furMat);
      leg.position.set(lx, 0.115, lz);
      const paw = new THREE.Mesh(pawGeo, darkMat);
      paw.position.set(0, -0.07, 0.012);
      leg.add(paw);
      group.add(leg);
      legs.push(leg);
    }

    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.32, 0.42, 0.56),
    };
  }

  if (type === 'wolf' || type === 'coyote') {
    const isCoyote = type === 'coyote';
    const isTundraCoat = !isCoyote && furVariant === 'tundra';
    const scale = isLeader ? 1.18 : 1.0;
    const furColor = isCoyote
      ? 0xc49e6c
      : isTundraCoat
      ? isLeader
        ? 0xdbeafe
        : 0xf1f5f9
      : isLeader
      ? 0x3f434a
      : 0x8e939c;
    const ruffColor = isCoyote
      ? 0x8a6d46
      : isTundraCoat
      ? isLeader
        ? 0x94a3b8
        : 0xcbd5e1
      : isLeader
      ? 0x1e2024
      : 0x626770;
    const furMat = getSharedMobMat(furColor);
    const ruffMat = getSharedMobMat(ruffColor);
    const eyeMat = getSharedMobMat(
      isLeader ? 0xf59e0b : 0xfef08a,
      isLeader ? { emissive: 0x78350f } : undefined,
    );

    const body = new THREE.Mesh(getBoxGeo(0.46, 0.44, 0.96), furMat);
    body.position.set(0, 0.56, 0);
    body.castShadow = true;
    group.add(body);

    const ruff = new THREE.Mesh(getBoxGeo(0.54, 0.5, 0.32), ruffMat);
    ruff.position.set(0, 0.6, 0.32);
    group.add(ruff);

    const head = new THREE.Mesh(getBoxGeo(0.4, 0.38, 0.4), furMat);
    head.position.set(0, 0.68, 0.64);
    head.castShadow = true;
    group.add(head);

    const muzzle = new THREE.Mesh(getBoxGeo(0.22, 0.18, 0.24), ruffMat);
    muzzle.position.set(0, 0.6, 0.88);
    const earL = new THREE.Mesh(getBoxGeo(0.1, 0.16, 0.08), ruffMat);
    earL.position.set(-0.14, 0.92, 0.58);
    const earR = new THREE.Mesh(getBoxGeo(0.1, 0.16, 0.08), ruffMat);
    earR.position.set(0.14, 0.92, 0.58);
    const tail = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.44), ruffMat);
    tail.position.set(0, 0.64, -0.62);
    tail.rotation.x = -0.35;
    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeL.position.set(-0.14, 0.74, 0.84);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeR.position.set(0.14, 0.74, 0.84);
    group.add(muzzle, earL, earR, tail, eyeL, eyeR);

    const legGeo = getBoxGeo(0.13, 0.4, 0.13);
    const offsets: [number, number][] = [
      [-0.15, 0.34],
      [0.15, 0.34],
      [-0.15, -0.34],
      [0.15, -0.34],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, furMat);
      leg.position.set(lx, 0.2, lz);
      group.add(leg);
      legs.push(leg);
    }

    group.scale.setScalar(scale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(0.45 * scale, 0.6 * scale, 0.65 * scale),
    };
  }

  if (type === 'skeleton_guard' || type === 'skeleton_archer') {
    const isArcher = type === 'skeleton_archer';
    const boneMat = getSharedMobMat(isArcher ? 0xd6d3cd : 0xe7e5df);
    const darkMat = getSharedMobMat(0x18181b);
    const eyeGlowMat = getSharedMobMat(
      isArcher ? 0x38bdf8 : 0xf43f5e,
      { emissive: isArcher ? 0x0284c7 : 0x9f1239, emissiveIntensity: 0.7 },
    );
    const metalMat = getSharedMobMat(0xd4d4d8);
    const leatherMat = getSharedMobMat(0x5c3c24);

    // Pelvis & spine
    const pelvis = new THREE.Mesh(getBoxGeo(0.42, 0.14, 0.24), boneMat);
    pelvis.position.set(0, 0.78, 0);
    const spine = new THREE.Mesh(getBoxGeo(0.14, 0.62, 0.14), boneMat);
    spine.position.set(0, 1.12, -0.02);
    group.add(pelvis, spine);

    // Ribcage slats
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(getBoxGeo(0.44, 0.08, 0.24), boneMat);
      rib.position.set(0, 0.98 + r * 0.16, 0.02);
      if (r === 1) rib.castShadow = true;
      group.add(rib);
    }

    // Skull
    const skull = new THREE.Mesh(getBoxGeo(0.38, 0.38, 0.38), boneMat);
    skull.position.set(0, 1.62, 0.02);
    skull.castShadow = true;
    const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.05), eyeGlowMat);
    eyeL.position.set(-0.09, 1.64, 0.2);
    const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.05), eyeGlowMat);
    eyeR.position.set(0.09, 1.64, 0.2);
    const jaw = new THREE.Mesh(getBoxGeo(0.24, 0.07, 0.06), darkMat);
    jaw.position.set(0, 1.49, 0.2);
    group.add(skull, eyeL, eyeR, jaw);

    // Legs (indices 0, 1)
    const legGeo = getBoxGeo(0.13, 0.74, 0.13);
    const legL = new THREE.Mesh(legGeo, boneMat);
    legL.position.set(-0.13, 0.37, 0);
    const legR = new THREE.Mesh(legGeo, boneMat);
    legR.position.set(0.13, 0.37, 0);
    group.add(legL, legR);

    // Arms (indices 2, 3)
    const armGeo = getBoxGeo(0.11, 0.62, 0.11);
    const armR = new THREE.Mesh(armGeo, boneMat);
    armR.position.set(0.31, 1.12, 0.12);
    armR.rotation.x = -0.65;

    const armL = new THREE.Mesh(armGeo, boneMat);
    armL.position.set(-0.31, 1.12, 0.12);
    armL.rotation.x = isArcher ? -1.15 : -0.45;
    group.add(armR, armL);

    if (!isArcher) {
      // Guard Iron Sword in right hand
      const hilt = new THREE.Mesh(getBoxGeo(0.06, 0.2, 0.06), leatherMat);
      hilt.position.set(0, -0.34, 0.12);
      const guard = new THREE.Mesh(getBoxGeo(0.24, 0.05, 0.08), metalMat);
      guard.position.set(0, -0.34, 0.24);
      const blade = new THREE.Mesh(getBoxGeo(0.05, 0.09, 0.74), metalMat);
      blade.position.set(0, -0.34, 0.62);
      armR.add(hilt, guard, blade);

      // Shoulder pauldrons for Страж
      const pauldronL = new THREE.Mesh(getBoxGeo(0.18, 0.12, 0.2), metalMat);
      pauldronL.position.set(-0.31, 1.38, 0);
      const pauldronR = new THREE.Mesh(getBoxGeo(0.18, 0.12, 0.2), metalMat);
      pauldronR.position.set(0.31, 1.38, 0);
      group.add(pauldronL, pauldronR);
    } else {
      // Archer Bow in left hand + Quiver on back
      const quiver = new THREE.Mesh(getBoxGeo(0.16, 0.48, 0.14), leatherMat);
      quiver.position.set(-0.1, 1.18, -0.2);
      quiver.rotation.z = 0.25;
      group.add(quiver);

      const bowWood = new THREE.Mesh(getBoxGeo(0.06, 0.82, 0.1), leatherMat);
      bowWood.position.set(0, -0.32, 0.26);
      const bowTop = new THREE.Mesh(getBoxGeo(0.06, 0.22, 0.08), leatherMat);
      bowTop.position.set(0, 0.12, 0.18);
      bowTop.rotation.x = 0.6;
      const bowBot = new THREE.Mesh(getBoxGeo(0.06, 0.22, 0.08), leatherMat);
      bowBot.position.set(0, -0.76, 0.18);
      bowBot.rotation.x = -0.6;
      const stringMesh = new THREE.Mesh(getBoxGeo(0.015, 0.92, 0.015), boneMat);
      stringMesh.position.set(0, -0.32, 0.12);
      armL.add(bowWood, bowTop, bowBot, stringMesh);
    }

    legs.push(legL, legR, armR, armL);
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.4, 0.95, 0.4) };
  }

  if (type === 'orc') {
    const skinMat = getSharedMobMat(0x4d7c32);
    const darkSkinMat = getSharedMobMat(0x365921);
    const clothMat = getSharedMobMat(0x452b19);
    const tuskMat = getSharedMobMat(0xfef3c7);
    const eyeMat = getSharedMobMat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.55 });

    // Massive Orc torso & broad shoulders (no weapon)
    const waist = new THREE.Mesh(getBoxGeo(0.76, 0.36, 0.52), clothMat);
    waist.position.set(0, 0.92, 0);
    const torso = new THREE.Mesh(getBoxGeo(0.96, 0.78, 0.58), skinMat);
    torso.position.set(0, 1.44, 0);
    torso.castShadow = true;
    const shoulderL = new THREE.Mesh(getBoxGeo(0.34, 0.32, 0.48), darkSkinMat);
    shoulderL.position.set(-0.58, 1.66, 0);
    const shoulderR = new THREE.Mesh(getBoxGeo(0.34, 0.32, 0.48), darkSkinMat);
    shoulderR.position.set(0.58, 1.66, 0);
    group.add(waist, torso, shoulderL, shoulderR);

    // Head + heavy jaw + protruding tusks
    const head = new THREE.Mesh(getBoxGeo(0.54, 0.52, 0.52), skinMat);
    head.position.set(0, 2.06, 0.08);
    head.castShadow = true;
    const brow = new THREE.Mesh(getBoxGeo(0.56, 0.12, 0.14), darkSkinMat);
    brow.position.set(0, 2.18, 0.32);
    const tuskL = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.08), tuskMat);
    tuskL.position.set(-0.15, 1.94, 0.36);
    const tuskR = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.08), tuskMat);
    tuskR.position.set(0.15, 1.94, 0.36);
    const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.06, 0.05), eyeMat);
    eyeL.position.set(-0.13, 2.1, 0.34);
    const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.06, 0.05), eyeMat);
    eyeR.position.set(0.13, 2.1, 0.34);
    group.add(head, brow, tuskL, tuskR, eyeL, eyeR);

    // Legs (0, 1)
    const legGeo = getBoxGeo(0.3, 0.78, 0.32);
    const legL = new THREE.Mesh(legGeo, darkSkinMat);
    legL.position.set(-0.22, 0.39, 0);
    const legR = new THREE.Mesh(legGeo, darkSkinMat);
    legR.position.set(0.22, 0.39, 0);
    group.add(legL, legR);

    // Heavy unarmed muscular arms (2, 3)
    const armGeo = getBoxGeo(0.28, 0.88, 0.3);
    const armR = new THREE.Mesh(armGeo, skinMat);
    armR.position.set(0.64, 1.24, 0.1);
    armR.rotation.x = -0.35;
    const armL = new THREE.Mesh(armGeo, skinMat);
    armL.position.set(-0.64, 1.24, 0.1);
    armL.rotation.x = -0.35;
    group.add(armR, armL);

    legs.push(legL, legR, armR, armL);
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.66, 1.22, 0.66) };
  }

  if (type === 'skeleton_prospector') {
    const boneMat = getSharedMobMat(0xdedad0);
    const darkMat = getSharedMobMat(0x18181b);
    const eyeGlowMat = getSharedMobMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.95 });
    const helmetMat = getSharedMobMat(0xb45309);
    const crackMat = getSharedMobMat(0x292524);
    const pickShaftMat = getSharedMobMat(0x6b4423);
    const pickMetalMat = getSharedMobMat(0x94a3b8);

    const pelvis = new THREE.Mesh(getBoxGeo(0.44, 0.14, 0.25), boneMat);
    pelvis.position.set(0, 0.78, 0);
    const spine = new THREE.Mesh(getBoxGeo(0.14, 0.64, 0.14), boneMat);
    spine.position.set(0, 1.13, -0.02);
    group.add(pelvis, spine);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(getBoxGeo(0.46, 0.08, 0.24), boneMat);
      rib.position.set(0, 0.99 + r * 0.16, 0.02);
      if (r === 1) rib.castShadow = true;
      group.add(rib);
    }

    const skull = new THREE.Mesh(getBoxGeo(0.38, 0.38, 0.38), boneMat);
    skull.position.set(0, 1.63, 0.02);
    skull.castShadow = true;
    const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.05), eyeGlowMat);
    eyeL.position.set(-0.09, 1.65, 0.20);
    const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.05), eyeGlowMat);
    eyeR.position.set(0.09, 1.65, 0.20);
    const jaw = new THREE.Mesh(getBoxGeo(0.24, 0.07, 0.06), darkMat);
    jaw.position.set(0, 1.50, 0.20);

    // Old cracked miner helmet
    const helmetBrim = new THREE.Mesh(getBoxGeo(0.48, 0.05, 0.48), helmetMat);
    helmetBrim.position.set(0, 1.80, 0.04);
    helmetBrim.rotation.z = 0.06;
    const helmetDome = new THREE.Mesh(getBoxGeo(0.42, 0.18, 0.42), helmetMat);
    helmetDome.position.set(0, 1.90, 0.02);
    const crack = new THREE.Mesh(getBoxGeo(0.06, 0.15, 0.44), crackMat);
    crack.position.set(0.08, 1.91, 0.03);
    crack.rotation.z = -0.25;
    const deadLamp = new THREE.Mesh(getBoxGeo(0.11, 0.09, 0.08), crackMat);
    deadLamp.position.set(0, 1.88, 0.25);
    group.add(skull, eyeL, eyeR, jaw, helmetBrim, helmetDome, crack, deadLamp);

    const legGeo = getBoxGeo(0.13, 0.74, 0.13);
    const legL = new THREE.Mesh(legGeo, boneMat);
    legL.position.set(-0.13, 0.37, 0);
    const legR = new THREE.Mesh(legGeo, boneMat);
    legR.position.set(0.13, 0.33, 0);
    group.add(legL, legR);

    const armGeo = getBoxGeo(0.11, 0.62, 0.11);
    const armR = new THREE.Mesh(armGeo, boneMat);
    armR.position.set(0.32, 1.12, 0.12);
    armR.rotation.x = -0.7;
    const armL = new THREE.Mesh(armGeo, boneMat);
    armL.position.set(-0.32, 1.12, 0.08);
    armL.rotation.x = -0.35;
    group.add(armR, armL);

    // Mining pickaxe in right hand
    const pickShaft = new THREE.Mesh(getBoxGeo(0.055, 0.055, 0.86), pickShaftMat);
    pickShaft.position.set(0, -0.30, 0.34);
    const pickHead = new THREE.Mesh(getBoxGeo(0.56, 0.09, 0.09), pickMetalMat);
    pickHead.position.set(0, -0.30, 0.72);
    const pickTipL = new THREE.Mesh(getBoxGeo(0.12, 0.07, 0.10), pickMetalMat);
    pickTipL.position.set(-0.30, -0.30, 0.66);
    const pickTipR = new THREE.Mesh(getBoxGeo(0.12, 0.07, 0.10), pickMetalMat);
    pickTipR.position.set(0.30, -0.30, 0.66);
    armR.add(pickShaft, pickHead, pickTipL, pickTipR);

    // 1 head taller than regular skeletons (~1.24x height)
    const scale = 1.24;
    group.scale.setScalar(scale);
    legs.push(legL, legR, armR, armL);
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.46, 1.16, 0.46) };
  }

  if (type === 'cave_spider') {
    const bodyMat = getSharedMobMat(0x111116);
    const chitinMat = getSharedMobMat(0x27272f);
    const eyeMat = getSharedMobMat(0xf87171, { emissive: 0xdc2626, emissiveIntensity: 1.45 });
    const fangMat = getSharedMobMat(0xe4e4e7);

    const thorax = new THREE.Mesh(getBoxGeo(0.42, 0.24, 0.42), chitinMat);
    thorax.position.set(0, 0.28, 0.16);
    thorax.castShadow = true;
    const abdomen = new THREE.Mesh(getBoxGeo(0.56, 0.36, 0.66), bodyMat);
    abdomen.position.set(0, 0.34, -0.34);
    abdomen.castShadow = true;
    const head = new THREE.Mesh(getBoxGeo(0.34, 0.22, 0.26), bodyMat);
    head.position.set(0, 0.28, 0.44);
    group.add(thorax, abdomen, head);

    const eyeOffsets: [number, number][] = [
      [-0.09, 0.33],
      [0.09, 0.33],
      [-0.04, 0.36],
      [0.04, 0.36],
      [-0.13, 0.28],
      [0.13, 0.28],
    ];
    for (const [ex, ey] of eyeOffsets) {
      const eye = new THREE.Mesh(getBoxGeo(0.045, 0.045, 0.04), eyeMat);
      eye.position.set(ex, ey, 0.57);
      group.add(eye);
    }
    const fangL = new THREE.Mesh(getBoxGeo(0.05, 0.11, 0.06), fangMat);
    fangL.position.set(-0.07, 0.19, 0.58);
    const fangR = new THREE.Mesh(getBoxGeo(0.05, 0.11, 0.06), fangMat);
    fangR.position.set(0.07, 0.19, 0.58);
    group.add(fangL, fangR);

    // 8 articulated spider legs
    const legGeo = getBoxGeo(0.48, 0.06, 0.06);
    for (let i = 0; i < 4; i++) {
      const zOff = 0.28 - i * 0.18;
      const legL = new THREE.Mesh(legGeo, bodyMat);
      legL.position.set(-0.38, 0.22, zOff);
      legL.rotation.z = 0.48;
      legL.rotation.y = (1.5 - i) * 0.18;
      const legR = new THREE.Mesh(legGeo, bodyMat);
      legR.position.set(0.38, 0.22, zOff);
      legR.rotation.z = -0.48;
      legR.rotation.y = -(1.5 - i) * 0.18;
      group.add(legL, legR);
      legs.push(legL, legR);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.55, 0.38, 0.62) };
  }

  if (type === 'squid') {
    const mantleMat = getSharedMobMat(0x64748b);
    const finMat = getSharedMobMat(0x475569);
    const eyeMat = getSharedMobMat(0x09090b);

    const mantle = new THREE.Mesh(getBoxGeo(0.34, 0.30, 0.58), mantleMat);
    mantle.position.set(0, 0.26, 0.12);
    const finL = new THREE.Mesh(getBoxGeo(0.24, 0.04, 0.24), finMat);
    finL.position.set(-0.22, 0.28, 0.32);
    finL.rotation.y = 0.55;
    const finR = new THREE.Mesh(getBoxGeo(0.24, 0.04, 0.24), finMat);
    finR.position.set(0.22, 0.28, 0.32);
    finR.rotation.y = -0.55;
    const collar = new THREE.Mesh(getBoxGeo(0.28, 0.24, 0.20), finMat);
    collar.position.set(0, 0.24, -0.22);
    const eyeL = new THREE.Mesh(getBoxGeo(0.05, 0.07, 0.07), eyeMat);
    eyeL.position.set(-0.15, 0.27, -0.18);
    const eyeR = new THREE.Mesh(getBoxGeo(0.05, 0.07, 0.07), eyeMat);
    eyeR.position.set(0.15, 0.27, -0.18);
    group.add(mantle, finL, finR, collar, eyeL, eyeR);

    const tentGeo = getBoxGeo(0.055, 0.055, 0.44);
    for (let t = 0; t < 6; t++) {
      const ang = (t / 6) * Math.PI * 2;
      const tent = new THREE.Mesh(tentGeo, mantleMat);
      tent.position.set(Math.cos(ang) * 0.09, 0.24 + Math.sin(ang) * 0.08, -0.48);
      group.add(tent);
      legs.push(tent);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.34, 0.28, 0.56) };
  }

  if (type === 'anglerfish') {
    const bodyMat = getSharedMobMat(0x1e2436);
    const darkMat = getSharedMobMat(0x0f1422);
    const eyeMat = getSharedMobMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.9 });
    const toothMat = getSharedMobMat(0xf8fafc);
    const lureMat = getSharedMobMat(0xfef08a, { emissive: 0x67e8f9, emissiveIntensity: 3.2 });
    const lureHaloMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const body = new THREE.Mesh(getBoxGeo(0.68, 0.64, 0.84), bodyMat);
    body.position.set(0, 0.42, -0.05);
    const dorsal = new THREE.Mesh(getBoxGeo(0.08, 0.22, 0.42), darkMat);
    dorsal.position.set(0, 0.80, -0.18);
    const lowerJaw = new THREE.Mesh(getBoxGeo(0.64, 0.18, 0.54), darkMat);
    lowerJaw.position.set(0, 0.18, 0.32);
    lowerJaw.rotation.x = 0.22;
    group.add(body, dorsal, lowerJaw);

    // Long sharp teeth
    for (let tx = -2; tx <= 2; tx++) {
      const toothBot = new THREE.Mesh(getBoxGeo(0.04, 0.16, 0.04), toothMat);
      toothBot.position.set(tx * 0.12, 0.30, 0.54);
      group.add(toothBot);
      if (tx !== 0) {
        const toothTop = new THREE.Mesh(getBoxGeo(0.04, 0.13, 0.04), toothMat);
        toothTop.position.set(tx * 0.11, 0.50, 0.40);
        group.add(toothTop);
      }
    }

    // Bright cyan eyes
    const eyeL = new THREE.Mesh(getBoxGeo(0.07, 0.10, 0.10), eyeMat);
    eyeL.position.set(-0.34, 0.54, 0.24);
    const eyeR = new THREE.Mesh(getBoxGeo(0.07, 0.10, 0.10), eyeMat);
    eyeR.position.set(0.34, 0.54, 0.24);
    group.add(eyeL, eyeR);

    // Forehead illicium stalk + bright glowing lure visible from afar
    const stalk1 = new THREE.Mesh(getBoxGeo(0.04, 0.36, 0.04), darkMat);
    stalk1.position.set(0, 0.84, 0.28);
    stalk1.rotation.x = 0.55;
    const stalk2 = new THREE.Mesh(getBoxGeo(0.035, 0.38, 0.035), darkMat);
    stalk2.position.set(0, 0.94, 0.54);
    stalk2.rotation.x = 1.25;
    const lureBulb = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.14), lureMat);
    lureBulb.position.set(0, 0.84, 0.74);
    const lureHalo = new THREE.Mesh(getBoxGeo(0.30, 0.30, 0.30), lureHaloMat);
    lureHalo.position.copy(lureBulb.position);
    group.add(stalk1, stalk2, lureBulb, lureHalo);

    const finL = new THREE.Mesh(getBoxGeo(0.24, 0.05, 0.22), darkMat);
    finL.position.set(-0.42, 0.34, 0.04);
    const finR = new THREE.Mesh(getBoxGeo(0.24, 0.05, 0.22), darkMat);
    finR.position.set(0.42, 0.34, 0.04);
    const tail = new THREE.Mesh(getBoxGeo(0.06, 0.42, 0.32), darkMat);
    tail.position.set(0, 0.42, -0.60);
    group.add(finL, finR, tail);
    legs.push(tail, finL, finR);

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.48, 0.46, 0.64) };
  }

  if (type === 'giant_clam') {
    const shellMat = getSharedMobMat(0xc4b5d6);
    const ridgeMat = getSharedMobMat(0x7c6a92);
    const innerMat = getSharedMobMat(0xf472b6, { emissive: 0x9d174d, emissiveIntensity: 0.25 });
    const pearlMat = getSharedMobMat(0xfefefe, { emissive: 0xbae6fd, emissiveIntensity: 0.55 });

    const lowerShell = new THREE.Mesh(getBoxGeo(1.18, 0.24, 1.04), shellMat);
    lowerShell.position.set(0, 0.14, 0);
    lowerShell.castShadow = true;
    const mantle = new THREE.Mesh(getBoxGeo(0.92, 0.14, 0.8), innerMat);
    mantle.position.set(0, 0.25, 0.04);
    const pearl = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), pearlMat);
    pearl.position.set(0, 0.34, 0.06);
    group.add(lowerShell, mantle, pearl);

    // Upper hinged lid (rotates on legs[0] around rear hinge z = -0.45)
    const upperPivot = new THREE.Mesh(getBoxGeo(0.32, 0.14, 0.14), ridgeMat);
    upperPivot.position.set(0, 0.28, -0.44);
    const upperShell = new THREE.Mesh(getBoxGeo(1.18, 0.24, 1.04), shellMat);
    upperShell.position.set(0, 0.08, 0.46);
    upperShell.castShadow = true;
    for (let rx = -2; rx <= 2; rx++) {
      const ridge = new THREE.Mesh(getBoxGeo(0.14, 0.08, 0.96), ridgeMat);
      ridge.position.set(rx * 0.22, 0.2, 0.46);
      upperPivot.add(ridge);
    }
    upperPivot.add(upperShell);
    group.add(upperPivot);
    legs.push(upperPivot);

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.7, 0.44, 0.7) };
  }

  if (type === 'shark') {
    const dorsalMat = getSharedMobMat(0x475569);
    const bellyMat = getSharedMobMat(0xe2e8f0);
    const finMat = getSharedMobMat(0x334155);
    const eyeMat = getSharedMobMat(0x09090b);
    const toothMat = getSharedMobMat(0xf8fafc);

    const torso = new THREE.Mesh(getBoxGeo(0.66, 0.56, 1.56), dorsalMat);
    torso.position.set(0, 0.42, 0);
    const belly = new THREE.Mesh(getBoxGeo(0.58, 0.20, 1.46), bellyMat);
    belly.position.set(0, 0.18, 0.02);
    const snout = new THREE.Mesh(getBoxGeo(0.52, 0.34, 0.56), dorsalMat);
    snout.position.set(0, 0.46, 0.98);
    const dorsalFin = new THREE.Mesh(getBoxGeo(0.08, 0.48, 0.42), finMat);
    dorsalFin.position.set(0, 0.88, -0.08);
    dorsalFin.rotation.x = -0.26;
    const pecL = new THREE.Mesh(getBoxGeo(0.52, 0.06, 0.32), finMat);
    pecL.position.set(-0.54, 0.22, 0.26);
    pecL.rotation.z = -0.22;
    pecL.rotation.y = -0.25;
    const pecR = new THREE.Mesh(getBoxGeo(0.52, 0.06, 0.32), finMat);
    pecR.position.set(0.54, 0.22, 0.26);
    pecR.rotation.z = 0.22;
    pecR.rotation.y = 0.25;
    const eyeL = new THREE.Mesh(getBoxGeo(0.05, 0.08, 0.08), eyeMat);
    eyeL.position.set(-0.28, 0.52, 0.88);
    const eyeR = new THREE.Mesh(getBoxGeo(0.05, 0.08, 0.08), eyeMat);
    eyeR.position.set(0.28, 0.52, 0.88);
    group.add(torso, belly, snout, dorsalFin, pecL, pecR, eyeL, eyeR);

    const jaw = new THREE.Mesh(getBoxGeo(0.46, 0.12, 0.44), bellyMat);
    jaw.position.set(0, 0.22, 0.90);
    for (let tx = -2; tx <= 2; tx++) {
      const tooth = new THREE.Mesh(getBoxGeo(0.05, 0.08, 0.05), toothMat);
      tooth.position.set(tx * 0.09, 0.08, 0.16);
      jaw.add(tooth);
    }
    group.add(jaw);

    const tailBase = new THREE.Mesh(getBoxGeo(0.32, 0.34, 0.62), dorsalMat);
    tailBase.position.set(0, 0.42, -1.02);
    const tailUpper = new THREE.Mesh(getBoxGeo(0.07, 0.58, 0.34), finMat);
    tailUpper.position.set(0, 0.22, -0.34);
    tailUpper.rotation.x = -0.45;
    const tailLower = new THREE.Mesh(getBoxGeo(0.07, 0.34, 0.26), finMat);
    tailLower.position.set(0, -0.14, -0.26);
    tailLower.rotation.x = 0.45;
    tailBase.add(tailUpper, tailLower);
    group.add(tailBase);
    legs.push(tailBase, jaw);

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.56, 0.46, 1.15) };
  }

  if (type === 'baby_octopus' || type === 'knight_octopus') {
    const isKnight = type === 'knight_octopus';
    const skinMat = getSharedMobMat(isKnight ? 0x6d28d9 : 0x7c3aed);
    const tentMat = getSharedMobMat(isKnight ? 0x5b21b6 : 0x6d28d9);
    const eyeMat = getSharedMobMat(0xfef08a, { emissive: 0x06b6d4, emissiveIntensity: 0.7 });
    const pupilMat = getSharedMobMat(0x09090b);

    const head = new THREE.Mesh(getBoxGeo(0.46, 0.46, 0.46), skinMat);
    head.position.set(0, 0.48, 0);
    const eyeL = new THREE.Mesh(getBoxGeo(0.10, 0.10, 0.06), eyeMat);
    eyeL.position.set(-0.12, 0.48, 0.24);
    const eyeR = new THREE.Mesh(getBoxGeo(0.10, 0.10, 0.06), eyeMat);
    eyeR.position.set(0.12, 0.48, 0.24);
    const pupL = new THREE.Mesh(getBoxGeo(0.04, 0.05, 0.02), pupilMat);
    pupL.position.set(-0.12, 0.48, 0.27);
    const pupR = new THREE.Mesh(getBoxGeo(0.04, 0.05, 0.02), pupilMat);
    pupR.position.set(0.12, 0.48, 0.27);
    group.add(head, eyeL, eyeR, pupL, pupR);

    if (isKnight) {
      const armorMat = getSharedMobMat(0x94a3b8);
      const visorMat = getSharedMobMat(0x334155);
      const plumeMat = getSharedMobMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.4 });
      const helm = new THREE.Mesh(getBoxGeo(0.54, 0.28, 0.54), armorMat);
      helm.position.set(0, 0.66, 0);
      const visor = new THREE.Mesh(getBoxGeo(0.50, 0.10, 0.14), visorMat);
      visor.position.set(0, 0.58, 0.25);
      const crest = new THREE.Mesh(getBoxGeo(0.10, 0.22, 0.44), plumeMat);
      crest.position.set(0, 0.88, -0.02);
      group.add(helm, visor, crest);
    }

    for (let t = 0; t < 6; t++) {
      const ang = (t / 6) * Math.PI * 2;
      const tent = new THREE.Mesh(getBoxGeo(0.09, 0.36, 0.09), tentMat);
      tent.position.set(Math.cos(ang) * 0.18, 0.18, Math.sin(ang) * 0.18);
      tent.rotation.y = -ang;
      group.add(tent);
      legs.push(tent);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(0.36, 0.44, 0.36) };
  }

  if (type === 'giant_octopus') {
    const bodyMat = getSharedMobMat(0x164e63);
    const domeMat = getSharedMobMat(0x3b0764);
    const spotMat = getSharedMobMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.5 });
    const eyeMat = getSharedMobMat(0xfef08a, { emissive: 0xeab308, emissiveIntensity: 1.2 });
    const tentMat = getSharedMobMat(0x1e293b);
    const suckerMat = getSharedMobMat(0xc084fc);

    const mantle = new THREE.Mesh(getBoxGeo(2.0, 2.3, 2.0), bodyMat);
    mantle.position.set(0, 2.45, 0);
    mantle.castShadow = true;
    const crown = new THREE.Mesh(getBoxGeo(1.6, 1.35, 1.8), domeMat);
    crown.position.set(0, 3.85, -0.15);
    crown.castShadow = true;
    const collar = new THREE.Mesh(getBoxGeo(2.2, 0.65, 2.2), bodyMat);
    collar.position.set(0, 1.35, 0);
    const eyeL = new THREE.Mesh(getBoxGeo(0.42, 0.32, 0.14), eyeMat);
    eyeL.position.set(-0.62, 2.15, 1.04);
    const eyeR = new THREE.Mesh(getBoxGeo(0.42, 0.32, 0.14), eyeMat);
    eyeR.position.set(0.62, 2.15, 1.04);
    group.add(mantle, crown, collar, eyeL, eyeR);

    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const spot = new THREE.Mesh(getBoxGeo(0.24, 0.32, 0.14), spotMat);
      spot.position.set(Math.cos(ang) * 1.02, 2.8 + (s % 2) * 0.45, Math.sin(ang) * 1.02);
      spot.rotation.y = -ang;
      group.add(spot);
    }

    // 8 articulated tentacles radiated around the base
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const arm = new THREE.Mesh(getBoxGeo(0.42, 0.42, 2.45), tentMat);
      arm.position.set(Math.cos(ang) * 1.55, 0.88, Math.sin(ang) * 1.55);
      arm.rotation.y = -ang + Math.PI / 2;
      for (let sk = 0; sk < 3; sk++) {
        const cup = new THREE.Mesh(getBoxGeo(0.22, 0.10, 0.22), suckerMat);
        cup.position.set(0, -0.22, -0.7 + sk * 0.65);
        arm.add(cup);
      }
      group.add(arm);
      legs.push(arm);
    }

    return { group, legs, hitBoxHalf: new THREE.Vector3(1.55, 2.2, 1.55) };
  }

  if (type === 'king_crab') {
    const shellMat = getSharedMobMat(0xb91c1c);
    const armorMat = getSharedMobMat(0x7f1d1d);
    const crownMat = getSharedMobMat(0xf59e0b);
    const eyeMat = getSharedMobMat(0x2dd4bf, { emissive: 0x14b8a6, emissiveIntensity: 1.5 });

    const carapace = new THREE.Mesh(getBoxGeo(0.56, 0.18, 0.44), shellMat);
    carapace.position.set(0, 0.20, 0);
    carapace.castShadow = true;
    const shellRim = new THREE.Mesh(getBoxGeo(0.62, 0.08, 0.48), armorMat);
    shellRim.position.set(0, 0.13, 0);
    const crownBase = new THREE.Mesh(getBoxGeo(0.30, 0.07, 0.24), crownMat);
    crownBase.position.set(0, 0.31, 0.04);
    const spikeC = new THREE.Mesh(getBoxGeo(0.07, 0.14, 0.07), crownMat);
    spikeC.position.set(0, 0.39, 0.08);
    const spikeL = new THREE.Mesh(getBoxGeo(0.06, 0.11, 0.06), crownMat);
    spikeL.position.set(-0.11, 0.37, 0.04);
    const spikeR = new THREE.Mesh(getBoxGeo(0.06, 0.11, 0.06), crownMat);
    spikeR.position.set(0.11, 0.37, 0.04);
    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeL.position.set(-0.12, 0.34, 0.20);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeR.position.set(0.12, 0.34, 0.20);
    group.add(carapace, shellRim, crownBase, spikeC, spikeL, spikeR, eyeL, eyeR);

    const legGeo = getBoxGeo(0.26, 0.07, 0.07);
    for (const lz of [0.14, 0.0, -0.14]) {
      const legL = new THREE.Mesh(legGeo, armorMat);
      legL.position.set(-0.36, 0.09, lz);
      legL.rotation.z = 0.32;
      const legR = new THREE.Mesh(legGeo, armorMat);
      legR.position.set(0.36, 0.09, lz);
      legR.rotation.z = -0.32;
      group.add(legL, legR);
      legs.push(legL, legR);
    }

    const clawArmL = new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.30), shellMat);
    clawArmL.position.set(-0.24, 0.17, 0.30);
    const pincerL = new THREE.Mesh(getBoxGeo(0.20, 0.14, 0.18), crownMat);
    pincerL.position.set(0, 0.02, 0.18);
    clawArmL.add(pincerL);

    const clawArmR = new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.30), shellMat);
    clawArmR.position.set(0.24, 0.17, 0.30);
    const pincerR = new THREE.Mesh(getBoxGeo(0.20, 0.14, 0.18), crownMat);
    pincerR.position.set(0, 0.02, 0.18);
    clawArmR.add(pincerR);
    group.add(clawArmL, clawArmR);
    legs.push(clawArmR, clawArmL);

    const bossScale = 3.2;
    group.scale.setScalar(bossScale);
    return {
      group,
      legs,
      hitBoxHalf: new THREE.Vector3(1.55, 1.05, 1.55),
      crabScale: bossScale,
    };
  }

  if (type === 'amur_tiger') {
    const coatMat = getSharedMobMat(0xea7a26);
    const bellyMat = getSharedMobMat(0xf8fafc);
    const stripeMat = getSharedMobMat(0x18181b);
    const eyeMat = getSharedMobMat(0xfef08a, { emissive: 0xca8a04, emissiveIntensity: 0.55 });

    const body = new THREE.Mesh(getBoxGeo(0.84, 0.72, 1.62), coatMat);
    body.position.set(0, 0.82, 0);
    body.castShadow = true;
    const belly = new THREE.Mesh(getBoxGeo(0.72, 0.16, 1.48), bellyMat);
    belly.position.set(0, 0.48, 0);
    group.add(body, belly);

    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(getBoxGeo(0.88, 0.48, 0.10), stripeMat);
      stripe.position.set(0, 0.88, s * 0.28);
      group.add(stripe);
    }

    const head = new THREE.Mesh(getBoxGeo(0.66, 0.58, 0.62), coatMat);
    head.position.set(0, 0.98, 1.04);
    head.castShadow = true;
    const muzzle = new THREE.Mesh(getBoxGeo(0.38, 0.24, 0.22), bellyMat);
    muzzle.position.set(0, 0.84, 1.42);
    const earL = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.08), stripeMat);
    earL.position.set(-0.24, 1.30, 0.98);
    const earR = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.08), stripeMat);
    earR.position.set(0.24, 1.30, 0.98);
    const tail = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.96), coatMat);
    tail.position.set(0, 0.82, -1.24);
    tail.rotation.x = -0.3;
    const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.06), eyeMat);
    eyeL.position.set(-0.18, 1.06, 1.34);
    const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.07, 0.06), eyeMat);
    eyeR.position.set(0.18, 1.06, 1.34);
    group.add(head, muzzle, earL, earR, tail, eyeL, eyeR);

    const legGeo = getBoxGeo(0.22, 0.52, 0.22);
    const offsets: [number, number][] = [
      [-0.28, 0.54],
      [0.28, 0.54],
      [-0.28, -0.54],
      [0.28, -0.54],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 0.26, lz);
      group.add(leg);
      legs.push(leg);
    }
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.7, 0.95, 1.0) };
  }

  if (type === 'black_scorpion') {
    const shellMat = getSharedMobMat(0x18181b);
    const stingerMat = getSharedMobMat(0x84cc16, { emissive: 0x365314, emissiveIntensity: 0.45 });
    const eyeMat = getSharedMobMat(0xef4444);

    const body = new THREE.Mesh(getBoxGeo(0.68, 0.34, 0.98), shellMat);
    body.position.set(0, 0.34, 0);
    body.castShadow = true;
    const seg1 = new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.32), shellMat);
    seg1.position.set(0, 0.52, -0.58);
    const seg2 = new THREE.Mesh(getBoxGeo(0.20, 0.38, 0.22), shellMat);
    seg2.position.set(0, 0.80, -0.62);
    const seg3 = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.36), shellMat);
    seg3.position.set(0, 0.98, -0.44);
    const sting = new THREE.Mesh(getBoxGeo(0.10, 0.16, 0.18), stingerMat);
    sting.position.set(0, 0.94, -0.20);
    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeL.position.set(-0.14, 0.42, 0.48);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.06), eyeMat);
    eyeR.position.set(0.14, 0.42, 0.48);
    group.add(body, seg1, seg2, seg3, sting, eyeL, eyeR);

    const pincerL = new THREE.Mesh(getBoxGeo(0.22, 0.18, 0.56), shellMat);
    pincerL.position.set(-0.42, 0.34, 0.62);
    const pincerR = new THREE.Mesh(getBoxGeo(0.22, 0.18, 0.56), shellMat);
    pincerR.position.set(0.42, 0.34, 0.62);
    group.add(pincerL, pincerR);

    const legGeo = getBoxGeo(0.28, 0.10, 0.10);
    for (const lz of [0.28, -0.28]) {
      const legL = new THREE.Mesh(legGeo, shellMat);
      legL.position.set(-0.46, 0.16, lz);
      const legR = new THREE.Mesh(legGeo, shellMat);
      legR.position.set(0.46, 0.16, lz);
      group.add(legL, legR);
      legs.push(legL, legR);
    }
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.56, 0.55, 0.68) };
  }

  if (type === 'solifuge') {
    const sandMat = getSharedMobMat(0xd9be8c);
    const darkSandMat = getSharedMobMat(0xa6895b);
    const eyeMat = getSharedMobMat(0x18181b);

    const abdomen = new THREE.Mesh(getBoxGeo(0.48, 0.34, 0.58), sandMat);
    abdomen.position.set(0, 0.34, -0.24);
    abdomen.castShadow = true;
    const head = new THREE.Mesh(getBoxGeo(0.38, 0.28, 0.42), darkSandMat);
    head.position.set(0, 0.32, 0.28);
    const jawL = new THREE.Mesh(getBoxGeo(0.11, 0.14, 0.24), darkSandMat);
    jawL.position.set(-0.11, 0.26, 0.56);
    const jawR = new THREE.Mesh(getBoxGeo(0.11, 0.14, 0.24), darkSandMat);
    jawR.position.set(0.11, 0.26, 0.56);
    const eyeL = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.05), eyeMat);
    eyeL.position.set(-0.08, 0.42, 0.48);
    const eyeR = new THREE.Mesh(getBoxGeo(0.06, 0.06, 0.05), eyeMat);
    eyeR.position.set(0.08, 0.42, 0.48);
    group.add(abdomen, head, jawL, jawR, eyeL, eyeR);

    const legGeo = getBoxGeo(0.44, 0.07, 0.07);
    for (let i = 0; i < 4; i++) {
      const zOff = 0.26 - i * 0.18;
      const legL = new THREE.Mesh(legGeo, sandMat);
      legL.position.set(-0.38, 0.20, zOff);
      legL.rotation.z = 0.42;
      const legR = new THREE.Mesh(legGeo, sandMat);
      legR.position.set(0.38, 0.20, zOff);
      legR.rotation.z = -0.42;
      group.add(legL, legR);
      legs.push(legL, legR);
    }
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.5, 0.45, 0.62) };
  }

  if (type === 'camel') {
    const coatMat = getSharedMobMat(0xc9a36b);
    const darkMat = getSharedMobMat(0x8c6d41);
    const eyeMat = getSharedMobMat(0x18181b);

    const body = new THREE.Mesh(getBoxGeo(0.92, 0.82, 1.56), coatMat);
    body.position.set(0, 1.38, 0);
    body.castShadow = true;
    const hump = new THREE.Mesh(getBoxGeo(0.68, 0.48, 0.72), darkMat);
    hump.position.set(0, 1.98, -0.05);
    hump.castShadow = true;
    const neck = new THREE.Mesh(getBoxGeo(0.38, 0.92, 0.38), coatMat);
    neck.position.set(0, 1.78, 0.86);
    neck.rotation.x = 0.28;
    const head = new THREE.Mesh(getBoxGeo(0.46, 0.42, 0.64), coatMat);
    head.position.set(0, 2.26, 1.12);
    head.castShadow = true;
    const earL = new THREE.Mesh(getBoxGeo(0.10, 0.14, 0.08), darkMat);
    earL.position.set(-0.22, 2.50, 0.92);
    const earR = new THREE.Mesh(getBoxGeo(0.10, 0.14, 0.08), darkMat);
    earR.position.set(0.22, 2.50, 0.92);
    const tail = new THREE.Mesh(getBoxGeo(0.10, 0.56, 0.10), darkMat);
    tail.position.set(0, 1.18, -0.82);
    const eyeL = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.06), eyeMat);
    eyeL.position.set(-0.23, 2.32, 1.24);
    const eyeR = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.06), eyeMat);
    eyeR.position.set(0.23, 2.32, 1.24);
    group.add(body, hump, neck, head, earL, earR, tail, eyeL, eyeR);

    const legGeo = getBoxGeo(0.22, 0.98, 0.22);
    const offsets: [number, number][] = [
      [-0.30, 0.54],
      [0.30, 0.54],
      [-0.30, -0.54],
      [0.30, -0.54],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 0.49, lz);
      group.add(leg);
      legs.push(leg);
    }
    return { group, legs, hitBoxHalf: new THREE.Vector3(0.68, 1.28, 0.96) };
  }

  // Bear / Brown Bear
  const isBrownBear = type === 'brown_bear';
  const furMat = getSharedMobMat(isBrownBear ? 0x26170e : 0x3b2619);
  const muzzleMat = getSharedMobMat(isBrownBear ? 0x4d3423 : 0x6b4b35);
  const clawMat = getSharedMobMat(0xe4e4e7);
  const eyeMat = getSharedMobMat(0xef4444);

  const body = new THREE.Mesh(getBoxGeo(1.06, 0.94, 1.54), furMat);
  body.position.set(0, 0.92, 0);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(getBoxGeo(0.76, 0.7, 0.68), furMat);
  head.position.set(0, 1.08, 1.0);
  head.castShadow = true;
  group.add(head);

  const muzzle = new THREE.Mesh(getBoxGeo(0.42, 0.3, 0.28), muzzleMat);
  muzzle.position.set(0, 0.94, 1.42);
  const earL = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.1), furMat);
  earL.position.set(-0.28, 1.46, 0.94);
  const earR = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.1), furMat);
  earR.position.set(0.28, 1.46, 0.94);
  const eyeL = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), eyeMat);
  eyeL.position.set(-0.22, 1.18, 1.34);
  const eyeR = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), eyeMat);
  eyeR.position.set(0.22, 1.18, 1.34);
  group.add(muzzle, earL, earR, eyeL, eyeR);

  const legGeo = getBoxGeo(0.28, 0.56, 0.28);
  const offsets: [number, number][] = [
    [-0.36, 0.52],
    [0.36, 0.52],
    [-0.36, -0.52],
    [0.36, -0.52],
  ];
  for (const [lx, lz] of offsets) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.28, lz);
    const claw = new THREE.Mesh(getBoxGeo(0.2, 0.06, 0.12), clawMat);
    claw.position.set(0, -0.25, 0.14);
    leg.add(claw);
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, hitBoxHalf: new THREE.Vector3(0.75, 1.05, 0.95) };
}

const _tmpDir = new THREE.Vector3();
const _arrowStepDir = new THREE.Vector3();
const _arrowStep = new THREE.Vector3();
const _arrowNextPos = new THREE.Vector3();
const _arrowLookAt = new THREE.Vector3();
const _tmpVec1 = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpVec3 = new THREE.Vector3();
const _tmpVec4 = new THREE.Vector3();

const _particleBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const _slashPlaneGeo = new THREE.BoxGeometry(0.08, 1.55, 0.08);
const _critRingGeo = new THREE.RingGeometry(0.28, 0.44, 18);
_sharedGeos.add(_particleBoxGeo);
_sharedGeos.add(_slashPlaneGeo);
_sharedGeos.add(_critRingGeo);

const _particleMats = {
  red: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  fire: new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  ember: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  ash: new THREE.MeshBasicMaterial({ color: 0x3f3f46 }),
  smoke: new THREE.MeshBasicMaterial({ color: 0x71717a }),
  poison: new THREE.MeshBasicMaterial({ color: 0x84cc16 }),
  purple: new THREE.MeshBasicMaterial({ color: 0xc084fc }),
  crit: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  grass: new THREE.MeshBasicMaterial({ color: 0x5fa445 }),
  mud: new THREE.MeshBasicMaterial({ color: 0x4b3525 }),
  aqua: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
};
for (const m of Object.values(_particleMats)) _sharedMats.add(m);
type MobParticleColor = keyof typeof _particleMats;

const _flashRed = new THREE.Color(0xdc2626);
const _flashFire = new THREE.Color(0xf97316);
const _flashPoison = new THREE.Color(0x84cc16);
const _flashMagic = new THREE.Color(0xc026d3);
const _flashCrit = new THREE.Color(0xf59e0b);
const _flashHighlight = new THREE.Color(0x22d3ee);

const _emitOrigin = new THREE.Vector3();
const _mobFlowVec = new THREE.Vector3();

const _xpOrbGeo = new THREE.BoxGeometry(1, 1, 1);
_sharedGeos.add(_xpOrbGeo);
const _xpCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
_sharedMats.add(_xpCoreMat);

export class MobManager {
  public mobs: MobActor[] = [];
  public readonly container = new THREE.Group();
  private arrows: ArrowProjectile[] = [];
  private bossBeams: BossBeamFx[] = [];
  private particles: MobParticle[] = [];
  private slashFxs: SlashFx[] = [];
  private dyingCorpses: DyingCorpse[] = [];
  private xpOrbs: XpOrb[] = [];
  private effectClock = 0;
  private shadowsEnabled = true;
  private animationStyle: 'new' | 'old' = 'new';
  private lodTick = 0;
  private lastPlayerChunkX = Number.NaN;
  private lastPlayerChunkZ = Number.NaN;
  public onSettlementCampDespawn?: (campId: string) => void;
  private _lastPlayerPos = new THREE.Vector3();

  // Reusable per-frame buckets & sets to avoid GC pressure
  private _rabbits: MobActor[] = [];
  private _infectedRabbits: MobActor[] = [];
  private _boars: MobActor[] = [];
  private _wolves: MobActor[] = [];
  private _bears: MobActor[] = [];
  private _foxes: MobActor[] = [];
  private _brownBears: MobActor[] = [];
  private _amurTigers: MobActor[] = [];
  private _scorpions: MobActor[] = [];
  private _solifuges: MobActor[] = [];
  private _camels: MobActor[] = [];
  private _jerboas: MobActor[] = [];
  private _coyotes: MobActor[] = [];
  private _tokars: MobActor[] = [];
  private _redVenomtooths: MobActor[] = [];
  private _scarabs: MobActor[] = [];
  private _irradiatedBoars: MobActor[] = [];
  private _skeletons: MobActor[] = [];
  private _orcs: MobActor[] = [];
  private _liches: MobActor[] = [];
  private _lichHands: MobActor[] = [];
  private _prospectors: MobActor[] = [];
  private _bats: MobActor[] = [];
  private _crabs: MobActor[] = [];
  private _fish: MobActor[] = [];
  private _skeletonProspectors: MobActor[] = [];
  private _caveSpiders: MobActor[] = [];
  private _squids: MobActor[] = [];
  private _anglerfish: MobActor[] = [];
  private _kingCrabs: MobActor[] = [];
  private _villagerGoblins: MobActor[] = [];
  private _helperGoblins: MobActor[] = [];
  private _goblinMothers: MobActor[] = [];
  private _giantClams: MobActor[] = [];
  private _sharks: MobActor[] = [];
  private _giantOctopuses: MobActor[] = [];
  private _babyOctopuses: MobActor[] = [];
  private _snapshot: MobActor[] = [];
  private _tmpTorchList: THREE.Vector3[] = [];
  private _mobById = new Map<string, MobActor>();
  private _deadMobs = new Set<string>();
  private _sunDeadMobs = new Set<string>();
  private _ralliedCamps = new Set<string>();
  private _ralliedGoblinIds = new Set<string>();
  private _particlePool: Partial<Record<MobParticleColor, THREE.Mesh[]>> = {};
  private _particleEntryPool: MobParticle[] = [];
  private _xpOrbPool: XpOrb[] = [];
  private _slashPool: SlashFx[] = [];
  private _sepBuckets = new Map<number, number[]>();
  private _sepBucketPool: number[][] = [];
  private _sepUsedKeys: number[] = [];
  private _newSpawns: {
    type: MobType;
    pos: THREE.Vector3;
    packId: string;
    options?: {
      isSummoned?: boolean;
      summonerId?: string;
      kingCrabHomePos?: THREE.Vector3;
      isMotherSummoned?: boolean;
      isPlayerSummoned?: boolean;
      campId?: string;
      campCenter?: THREE.Vector3;
      motherTownId?: string;
    };
  }[] = [];

  private inkPuddles: InkPuddle[] = [];
  private inkProjectiles: InkProjectile[] = [];
  private mudProjectiles: MudProjectile[] = [];
  private poisonSpits: PoisonSpitProjectile[] = [];
  private pendingGoblinSummons: PendingGoblinSummon[] = [];
  private waterBalls: KingCrabWaterBall[] = [];
  private whirlpools: WhirlpoolFx[] = [];
  private octopusBubbles: OctopusBubbleProjectile[] = [];
  private playerInkCooldown = 0;
  private isUpdating = false;
  private deferredDeadMobs = new Set<string>();

  private rabbitRespawnTimer = 0; // 22s
  private infectedRabbitRespawnTimer = 0; // 18s inside Infected Forest
  private boarRespawnTimer = 0; // 50s
  private wolfRespawnTimer = 0; // 65s
  private bearRespawnTimer = 0; // 105s
  private prospectorRespawnTimer = 18; // deep caves
  private batRespawnTimer = 8; // random in caves
  private caveSpiderRespawnTimer = 10; // caves
  private skeletonProspectorRespawnTimer = 16; // deep caves
  private crabRespawnTimer = 8; // coastal beaches
  private fishRespawnTimer = 4; // coastal/pond water
  private squidRespawnTimer = 11; // ocean mid-depth
  private anglerRespawnTimer = 16; // deep ocean seabed
  private giantClamRespawnTimer = 10; // warm ocean seabed
  private sharkRespawnTimer = 10; // oceans & sunken ships
  private skeletonSquadTimer = 40; // spawns every 55s at night
  private orcSpawnTimer = 28; // spawns every 42s at night
  private wastelandOrcTimer = 6; // frequent day+night orc spawns in Wasteland
  private wastelandMudGoblinTimer = 4; // frequent mud goblins in Wasteland mud puddles
  private taigaTundraSpawnTimer = 5; // spawns wolves/rabbits/foxes/brown bears in Taiga & Tundra
  private desertSpawnTimer = 5; // spawns scorpions/solifuges/camels/jerboas/coyotes in Desert
  private redDesertSpawnTimer = 6; // spawns red_venomtooth/tokar/scarab in RedDesert

  public isRemoteClient = false;
  public onRemoteMobHit?: (payload: {
    mobId: string;
    damage: number;
    isCrit: boolean;
    dirX: number;
    dirZ: number;
    weaponHasPoison: boolean;
    deathProc: boolean;
  }) => void;

  constructor(
    private world: VoxelWorld,
    private buildings: BuildingManager,
    private stations?: StationManager,
    private settlements?: SettlementManager,
    private scarecrows?: { collidesBox: (x: number, y: number, z: number, hw: number, height: number) => boolean; scarecrows: { x: number; y: number; z: number }[] },
    initialRemoteClient = false,
  ) {
    this.isRemoteClient = initialRemoteClient;
    if (!this.isRemoteClient) {
      this.spawnInitialWildlife();
    }
  }

  public setRemoteClientMode(remote: boolean) {
    if (this.isRemoteClient === remote) return;
    this.isRemoteClient = remote;
    if (remote) {
      for (const m of this.mobs) {
        this.container.remove(m.group);
        disposeMobGroup(m.group);
      }
      this.mobs.length = 0;
    } else if (this.mobs.length === 0) {
      this.spawnInitialWildlife();
    }
  }

  public exportMobSyncBatch(playerRefs: THREE.Vector3[]): MobSyncEntry[] {
    if (this.isRemoteClient || this.mobs.length === 0) return [];
    const maxRangeSq = 88 * 88;
    const candidates: { mob: MobActor; distSq: number }[] = [];
    for (const m of this.mobs) {
      if (m.hp <= 0) continue;
      let bestSq = Infinity;
      for (const pr of playerRefs) {
        const dSq = m.pos.distanceToSquared(pr);
        if (dSq < bestSq) bestSq = dSq;
      }
      const isBoss =
        m.type === 'lich' ||
        m.type === 'lich_hand' ||
        m.type === 'king_crab' ||
        m.type === 'goblin_mother' ||
        m.type === 'giant_octopus';
      if (isBoss || bestSq <= maxRangeSq) {
        candidates.push({ mob: m, distSq: bestSq });
      }
    }
    candidates.sort((a, b) => a.distSq - b.distSq);
    const slice = candidates.slice(0, 48);
    return slice.map(({ mob: m }) => ({
      id: m.id,
      type: m.type,
      x: Number(m.pos.x.toFixed(2)),
      y: Number(m.pos.y.toFixed(2)),
      z: Number(m.pos.z.toFixed(2)),
      yaw: Number(m.group.rotation.y.toFixed(3)),
      hp: Number(m.hp.toFixed(1)),
      maxHp: Number(m.maxHp.toFixed(1)),
      isLeader: m.isLeader || undefined,
      furVariant: m.furVariant,
      crabScale: m.crabScale,
      hurtFlash: m.hurtFlash > 0.02 ? Number(m.hurtFlash.toFixed(2)) : undefined,
      hurtKind: m.hurtFlash > 0.02 ? m.hurtKind : undefined,
      provoked: m.provoked || undefined,
      isRoosting: m.isRoosting || undefined,
      isBurrowed: m.isBurrowed || undefined,
      tamed: m.tamed || undefined,
      clamClosed: (m.clamClosedTimer ?? 0) > 0 || undefined,
      clamMouthOpen: m.clamMouthOpen || undefined,
      spiderOnCeiling: m.spiderOnCeiling || undefined,
      isDownedPile: m.isDownedPile || undefined,
    }));
  }

  public applyRemoteMobSync(entries: MobSyncEntry[]) {
    if (!this.isRemoteClient) return;
    const seen = new Set<string>();
    for (const e of entries) {
      seen.add(e.id);
      let mob = this.mobs.find((m) => m.id === e.id);
      if (!mob) {
        mob = this.spawnMob(e.type, new THREE.Vector3(e.x, e.y, e.z), e.id, Boolean(e.isLeader), {
          isRoosting: e.isRoosting,
          furVariant: e.furVariant,
          initialYaw: e.yaw,
        });
        mob.id = e.id;
        mob.crabScale = e.crabScale;
        mob.syncTargetPos = new THREE.Vector3(e.x, e.y, e.z);
        mob.syncTargetYaw = e.yaw;
      } else {
        if (!mob.syncTargetPos) mob.syncTargetPos = new THREE.Vector3(e.x, e.y, e.z);
        else mob.syncTargetPos.set(e.x, e.y, e.z);
        mob.syncTargetYaw = e.yaw;
      }
      mob.hp = e.hp;
      mob.maxHp = e.maxHp;
      if (e.hurtFlash && e.hurtFlash > 0.05 && mob.hurtFlash <= 0.02) {
        mob.hurtFlash = e.hurtFlash;
        mob.hurtKind = e.hurtKind ?? 'damage';
        soundEngine.playMobHurt(mob.type);
      }
      mob.provoked = Boolean(e.provoked);
      mob.isRoosting = e.isRoosting;
      mob.isBurrowed = e.isBurrowed;
      mob.tamed = e.tamed;
      mob.clamClosedTimer = e.clamClosed ? 1.0 : 0;
      mob.clamMouthOpen = e.clamMouthOpen;
      mob.spiderOnCeiling = e.spiderOnCeiling;
      mob.isDownedPile = e.isDownedPile;
      mob.group.visible = !mob.isBurrowed;
    }

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!seen.has(m.id)) {
        if (m.hp <= 0) {
          soundEngine.playMobDeath(m.type);
          this.startCorpseDeath(m, 'damage');
        } else {
          this.container.remove(m.group);
          disposeMobGroup(m.group);
        }
        this.mobs.splice(i, 1);
      }
    }
  }

  public applyRemoteMobHit(
    msg: {
      mobId: string;
      damage: number;
      isCrit: boolean;
      dirX: number;
      dirZ: number;
      weaponHasPoison?: boolean;
      deathProc?: boolean;
    },
    isPassiveLobby = false,
  ) {
    if (this.isRemoteClient) return null;
    const mob = this.mobs.find((m) => m.id === msg.mobId);
    if (!mob) return null;
    const synthAttackerPos = new THREE.Vector3(
      mob.pos.x - (msg.dirX || 0) * 2.0,
      mob.pos.y,
      mob.pos.z - (msg.dirZ || 0) * 2.0,
    );
    const dmg = Math.max(0.5, Math.min(9999, Number(msg.damage) || 1));
    return this.damageMob(
      mob.id,
      dmg,
      synthAttackerPos,
      true,
      false,
      isPassiveLobby,
      Boolean(msg.isCrit),
      undefined,
      Boolean(msg.weaponHasPoison),
    );
  }

  public setScarecrowManager(
    scarecrows: { collidesBox: (x: number, y: number, z: number, hw: number, height: number) => boolean; scarecrows: { x: number; y: number; z: number }[] },
  ) {
    this.scarecrows = scarecrows;
  }

  public setAnimationStyle(style: 'new' | 'old') {
    this.animationStyle = style;
  }

  public setShadowsEnabled(enabled: boolean) {
    if (this.shadowsEnabled === enabled) return;
    this.shadowsEnabled = enabled;
    for (const mob of this.mobs) {
      if (mob.primaryShadowMeshes) {
        for (const m of mob.primaryShadowMeshes) {
          m.castShadow = enabled && mob.group.visible;
        }
      }
    }
  }

  public isUndeadMob(type: MobType): boolean {
    return (
      type === 'skeleton_guard' ||
      type === 'skeleton_archer' ||
      type === 'skeleton_prospector' ||
      type === 'lich' ||
      type === 'lich_hand'
    );
  }

  public isGoblinMob(type: MobType): boolean {
    return (
      type === 'prospector_goblin' ||
      type === 'goblin_peasant' ||
      type === 'goblin_hunter' ||
      type === 'goblin_elder' ||
      type === 'goblin_guard' ||
      type === 'goblin_mud' ||
      type === 'goblin_mother'
    );
  }

  public isVillagerGoblin(type: MobType): boolean {
    return (
      type === 'goblin_peasant' ||
      type === 'goblin_hunter' ||
      type === 'goblin_elder' ||
      type === 'goblin_guard' ||
      type === 'goblin_mud'
    );
  }

  private isNightMob(type: MobType): boolean {
    return (
      type === 'skeleton_guard' ||
      type === 'skeleton_archer' ||
      type === 'skeleton_prospector'
    );
  }

  public getProspectorTraderState(
    mobId: string,
  ): { offers: ProspectorOffer[]; tradesCompleted: number } | null {
    const mob = this.mobs.find((m) => m.id === mobId && m.type === 'prospector_goblin');
    if (!mob) return null;
    if (
      !mob.traderOffers ||
      mob.traderOffers.length === 0 ||
      typeof mob.traderOffers[0]?.giveSilver !== 'number'
    ) {
      mob.traderOffers = rollProspectorOffers();
    }
    return {
      offers: mob.traderOffers,
      tradesCompleted: mob.traderTradesCount ?? 0,
    };
  }

  public recordProspectorTrade(
    mobId: string,
  ): { offers: ProspectorOffer[]; tradesCompleted: number } | null {
    const mob = this.mobs.find((m) => m.id === mobId && m.type === 'prospector_goblin');
    if (!mob) return null;
    mob.traderTradesCount = (mob.traderTradesCount ?? 0) + 1;
    if (
      !mob.traderOffers ||
      mob.traderOffers.length === 0 ||
      typeof mob.traderOffers[0]?.giveSilver !== 'number'
    ) {
      mob.traderOffers = rollProspectorOffers();
    }
    return {
      offers: mob.traderOffers,
      tradesCompleted: mob.traderTradesCount,
    };
  }

  private spawnSettlementGoblins(
    campId: string,
    center: THREE.Vector3,
    goblinCount: number,
    seedHash: number,
  ) {
    const elderCount = 1;
    const maxHunters = Math.floor(goblinCount * 0.4);
    const hunterCount = Math.min(maxHunters, Math.max(1, Math.floor(goblinCount * 0.35)));
    const peasantCount = Math.max(1, goblinCount - elderCount - hunterCount);

    const roster: MobType[] = [];
    for (let i = 0; i < elderCount; i++) roster.push('goblin_elder');
    for (let i = 0; i < hunterCount; i++) roster.push('goblin_hunter');
    for (let i = 0; i < peasantCount; i++) roster.push('goblin_peasant');

    for (let i = 0; i < roster.length; i++) {
      const ang = (i / roster.length) * Math.PI * 2 + seedHash * 6.28;
      const rad = 2.6 + (i % 3) * 1.4;
      const pt = this.randomSurfacePoint(
        center.x + Math.cos(ang) * rad,
        center.z + Math.sin(ang) * rad,
        2.5,
      );
      if (this.world.isInfectedAt(pt.x, pt.z)) continue;
      this.spawnMob(roster[i], pt, campId, false, {
        campId,
        campCenter: center.clone(),
      });
    }

    // Orcs often guard/visit friendly goblin settlements
    if (seedHash < 0.72) {
      const orcPt = this.randomSurfacePoint(center.x + 4.5, center.z - 4.5, 4);
      if (!this.world.isInfectedAt(orcPt.x, orcPt.z)) {
        this.spawnMob('orc', orcPt, campId, false, {
          campId,
          campCenter: center.clone(),
        });
      }
    }
  }

  private spawnSlumInhabitants(slum: PendingSlumSpawn) {
    for (const pt of slum.peasantSpawns) {
      this.spawnMob('goblin_peasant', pt, slum.townId, false, {
        campId: slum.townId,
        campCenter: slum.center.clone(),
      });
    }
    for (const pt of slum.hunterSpawns) {
      this.spawnMob('goblin_hunter', pt, slum.townId, false, {
        campId: slum.townId,
        campCenter: slum.center.clone(),
      });
    }
    this.spawnMob('goblin_mother', slum.motherPos, slum.townId, false, {
      campId: slum.townId,
      campCenter: slum.center.clone(),
      motherTownId: slum.townId,
      motherActive: false,
      initialYaw: slum.motherYaw,
    });
  }

  private getMobCollider(mob: MobActor): { hw: number; height: number } {
    const hw = Math.max(0.28, Math.max(mob.hitBoxHalf.x, mob.hitBoxHalf.z) * 0.72);
    const height = Math.min(2.1, Math.max(0.75, mob.hitBoxHalf.y * 1.72));
    return { hw, height };
  }

  private isMobTerrainSolid(bx: number, by: number, bz: number): boolean {
    const blk = this.world.getBlockLoaded(bx, by, bz);
    if (
      blk === BlockId.Leaves ||
      blk === BlockId.InfectedLeaves ||
      blk === BlockId.PalmLeaves ||
      blk === BlockId.SpruceLeaves ||
      blk === BlockId.CactusFruit ||
      blk === BlockId.SnowLayer
    ) {
      return false;
    }
    return this.world.isBlockIdSolid(blk);
  }

  private collidesWorldAndBuildings(
    x: number,
    y: number,
    z: number,
    hw: number,
    height: number,
  ): { blocked: boolean; hitTallBuilding: boolean } {
    const bRes = this.buildings.collidesMob(x, y, z, hw, height);
    if (bRes.hitTallStructure) {
      return { blocked: true, hitTallBuilding: true };
    }

    const stationBlocked = this.stations?.collidesBox(x, y, z, hw, height) ?? false;
    const scarecrowBlocked = this.scarecrows?.collidesBox(x, y, z, hw, height) ?? false;
    const tentBlocked = this.settlements?.collidesBox(x, y, z, hw, height) ?? false;
    if (tentBlocked) {
      return { blocked: true, hitTallBuilding: true };
    }

    const minX = Math.floor(x - hw);
    const maxX = Math.floor(x + hw);
    const minY = Math.floor(y);
    const maxY = Math.floor(y + height);
    const minZ = Math.floor(z - hw);
    const maxZ = Math.floor(z + hw);

    let worldBlocked = false;
    for (let bx = minX; bx <= maxX && !worldBlocked; bx++) {
      for (let by = minY; by <= maxY && !worldBlocked; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (this.isMobTerrainSolid(bx, by, bz)) {
            worldBlocked = true;
            break;
          }
        }
      }
    }

    return {
      blocked: bRes.blocked || stationBlocked || scarecrowBlocked || worldBlocked,
      hitTallBuilding: bRes.hitTallStructure,
    };
  }

  private resolveMobTerrainPushOut(pos: THREE.Vector3, hw: number, height: number) {
    this.buildings.resolveMobPushOut(pos, hw, height);
    const check = this.collidesWorldAndBuildings(pos.x, pos.y + 0.08, pos.z, hw, height);
    if (!check.blocked) return;

    // Try radial horizontal escape offsets so a mob never stays wedged inside a block corner
    const radii = [0.22, 0.48, 0.78, 1.05];
    const clampLim = WORLD_BOUND_LIMIT - 4;
    for (const r of radii) {
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const tx = Math.max(-clampLim, Math.min(clampLim, pos.x + Math.cos(ang) * r));
        const tz = Math.max(-clampLim, Math.min(clampLim, pos.z + Math.sin(ang) * r));
        if (!this.collidesWorldAndBuildings(tx, pos.y + 0.08, tz, hw, height).blocked) {
          pos.x = tx;
          pos.z = tz;
          return;
        }
      }
    }

    // Last resort: step up 1 block if headroom is clear and not inside a building wall/roof
    if (
      !check.hitTallBuilding &&
      !this.collidesWorldAndBuildings(pos.x, pos.y + 1.08, pos.z, hw, height).blocked
    ) {
      pos.y += 1.0;
    }
  }

  private isWaterHazard(x: number, y: number, z: number, hw: number): boolean {
    if (y > WATER_LEVEL + 3.0) return false;
    const probeR = hw + 0.35;
    if (
      this.world.isWaterColumn(x, z) ||
      this.world.isWaterColumn(x + probeR, z) ||
      this.world.isWaterColumn(x - probeR, z) ||
      this.world.isWaterColumn(x, z + probeR) ||
      this.world.isWaterColumn(x, z - probeR)
    ) {
      return this.buildings.getFloorTopAt(x, y, z, hw) === null;
    }
    return false;
  }

  private pickAvoidAngle(
    mob: MobActor,
    hw: number,
    height: number,
    curDirX: number,
    curDirZ: number,
    avoidWater = true,
  ): number {
    const baseAngle =
      curDirX !== 0 || curDirZ !== 0 ? Math.atan2(curDirZ, curDirX) : mob.wanderAngle;
    const s = mob.avoidSide >= 0 ? 1 : -1;
    // Prefer gentle tangent steering along the SAME turn side rather than bouncing 180 degrees back & forth
    const candidates = [
      baseAngle + s * Math.PI * 0.42,
      baseAngle + s * Math.PI * 0.65,
      baseAngle - s * Math.PI * 0.42,
      baseAngle - s * Math.PI * 0.65,
      baseAngle + s * Math.PI * 0.85,
      baseAngle - s * Math.PI * 0.85,
      baseAngle + Math.PI,
    ];
    const clampLim = WORLD_BOUND_LIMIT - 4;
    for (const ang of candidates) {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const tx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + cosA * 1.05));
      const tz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + sinA * 1.05));
      if (this.collidesWorldAndBuildings(tx, mob.pos.y + 0.08, tz, hw, height).blocked) {
        continue;
      }
      if (avoidWater) {
        const fx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + cosA * 1.75));
        const fz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + sinA * 1.75));
        if (this.isWaterHazard(tx, mob.pos.y, tz, hw) || this.isWaterHazard(fx, mob.pos.y, fz, hw)) {
          continue;
        }
      }
      return ang;
    }
    return baseAngle + s * Math.PI * 0.78;
  }

  private isWaterAtBlock(bx: number, by: number, bz: number): boolean {
    return (
      this.world.isSubmergedAt(bx, by, bz) ||
      isSubmergedBlock(this.world.getBlockLoaded(bx, by, bz))
    );
  }

  private isMarineMobType(type: MobType): boolean {
    return (
      type === 'fish' ||
      type === 'squid' ||
      type === 'anglerfish' ||
      type === 'giant_clam' ||
      type === 'shark' ||
      type === 'baby_octopus' ||
      type === 'knight_octopus' ||
      type === 'giant_octopus'
    );
  }

  private isChunkCapExempt(mob: MobActor): boolean {
    return Boolean(
      mob.campId ||
        mob.motherTownId ||
        mob.isSummoned ||
        mob.isMotherSummoned ||
        mob.isPlayerSummoned ||
        mob.tamed ||
        this.isRemoteClient ||
        mob.type === 'lich' ||
        mob.type === 'king_crab' ||
        mob.type === 'goblin_mother' ||
        mob.type === 'giant_octopus' ||
        mob.type === 'lich_hand' ||
        mob.type === 'baby_octopus' ||
        mob.type === 'knight_octopus',
    );
  }

  private countNaturalMobsInChunk(cx: number, cz: number): number {
    let count = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.hp <= 0 || this.isChunkCapExempt(m)) continue;
      if (Math.floor(m.pos.x / CHUNK_SIZE) === cx && Math.floor(m.pos.z / CHUNK_SIZE) === cz) {
        count++;
      }
    }
    return count;
  }

  private isNaturalWaterSpawnBlocked(type: MobType, pos: THREE.Vector3): boolean {
    if (this.isMarineMobType(type)) return false;
    const ix = Math.floor(pos.x);
    const iy = Math.floor(pos.y);
    const iz = Math.floor(pos.z);
    if (this.world.isWaterColumn(pos.x, pos.z)) return true;
    if (
      this.isWaterAtBlock(ix, iy, iz) ||
      this.isWaterAtBlock(ix, Math.floor(pos.y + 0.45), iz) ||
      this.isWaterAtBlock(ix, Math.floor(pos.y - 0.35), iz)
    ) {
      return true;
    }
    return false;
  }

  private canSpawnNaturalMobAt(type: MobType, pos: THREE.Vector3): boolean {
    if (this.isNaturalWaterSpawnBlocked(type, pos)) return false;
    const cx = Math.floor(pos.x / CHUNK_SIZE);
    const cz = Math.floor(pos.z / CHUNK_SIZE);
    return this.countNaturalMobsInChunk(cx, cz) < 10;
  }

  private trySpawnNaturalMob(
    type: MobType,
    pos: THREE.Vector3,
    packId: string,
    isLeader = false,
    options?: {
      isSummoned?: boolean;
      summonerId?: string;
      campId?: string;
      campCenter?: THREE.Vector3;
      isRoosting?: boolean;
      kingCrabHomePos?: THREE.Vector3;
      isMotherSummoned?: boolean;
      isPlayerSummoned?: boolean;
      motherTownId?: string;
      motherActive?: boolean;
      initialYaw?: number;
      furVariant?: 'normal' | 'tundra';
      camelState?: TamedCamelState;
    },
  ): MobActor | null {
    if (!this.canSpawnNaturalMobAt(type, pos)) return null;
    return this.spawnMob(type, pos, packId, isLeader, options);
  }

  private findDryShoreTarget(pos: THREE.Vector3): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 4;
    let fallback: THREE.Vector3 | null = null;
    for (const r of [1.2, 2.2, 3.5, 5.0, 7.0, 9.5, 12.5, 15.0]) {
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const tx = Math.max(-clampLim, Math.min(clampLim, pos.x + Math.cos(ang) * r));
        const tz = Math.max(-clampLim, Math.min(clampLim, pos.z + Math.sin(ang) * r));
        if (this.world.isWaterColumn(tx, tz)) continue;
        const surfY = this.world.getSurfaceYLoaded(tx, tz);
        const ix = Math.floor(tx);
        const iz = Math.floor(tz);
        if (this.isWaterAtBlock(ix, surfY, iz) || this.isWaterAtBlock(ix, surfY + 1, iz)) continue;
        if (!this.collidesWorldAndBuildings(tx, surfY + 1.05, tz, 0.42, 1.8).blocked) {
          const cand = new THREE.Vector3(tx, surfY + 1.02, tz);
          // Prefer low, easy-climb shore banks flush with WATER_LEVEL
          if (surfY <= WATER_LEVEL + 1) {
            return cand;
          }
          if (!fallback) fallback = cand;
        }
      }
    }
    return fallback;
  }

  private randomInfectedSurfacePoint(
    cx: number,
    cz: number,
    spread: number,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 8;
    for (let i = 0; i < 20; i++) {
      const x = Math.max(-clampLim, Math.min(clampLim, cx + (Math.random() - 0.5) * spread * 2));
      const z = Math.max(-clampLim, Math.min(clampLim, cz + (Math.random() - 0.5) * spread * 2));
      if (!this.world.isInfectedAt(x, z)) continue;
      if (this.world.isWaterColumn(x, z)) continue;
      const y = this.world.getSurfaceYLoaded(x, z);
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      if (
        !this.isWaterAtBlock(ix, y, iz) &&
        !this.isWaterAtBlock(ix, y + 1, iz) &&
        !this.isWaterHazard(x, y + 1.02, z, 0.45) &&
        !this.collidesWorldAndBuildings(x, y + 1.05, z, 0.5, 1.5).blocked
      ) {
        return new THREE.Vector3(x, y + 1.02, z);
      }
    }
    return null;
  }

  private randomWastelandSurfacePoint(
    cx: number,
    cz: number,
    spread: number,
    preferMud = false,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 8;
    let fallback: THREE.Vector3 | null = null;
    for (let i = 0; i < 26; i++) {
      const x = Math.max(-clampLim, Math.min(clampLim, cx + (Math.random() - 0.5) * spread * 2));
      const z = Math.max(-clampLim, Math.min(clampLim, cz + (Math.random() - 0.5) * spread * 2));
      if (!this.world.isWastelandAt(x, z)) continue;
      if (this.world.isWaterColumn(x, z)) continue;
      const y = this.world.getSurfaceYLoaded(x, z);
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const blk = this.world.getBlockLoaded(ix, y, iz);
      if (this.isWaterAtBlock(ix, y, iz) || this.isWaterAtBlock(ix, y + 1, iz)) continue;
      if (this.isWaterHazard(x, y + 1.02, z, 0.45)) continue;
      if (this.collidesWorldAndBuildings(x, y + 1.05, z, 0.5, 1.5).blocked) continue;
      const pt = new THREE.Vector3(x, y + 1.02, z);
      if (preferMud && blk === BlockId.Mud) return pt;
      if (!fallback) fallback = pt;
      if (!preferMud) return pt;
    }
    return fallback;
  }

  private randomBiomeSurfacePoint(
    cx: number,
    cz: number,
    spread: number,
    pred: (x: number, z: number) => boolean,
  ): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 8;
    for (let i = 0; i < 24; i++) {
      const x = Math.max(-clampLim, Math.min(clampLim, cx + (Math.random() - 0.5) * spread * 2));
      const z = Math.max(-clampLim, Math.min(clampLim, cz + (Math.random() - 0.5) * spread * 2));
      if (!pred(x, z)) continue;
      if (this.world.isWaterColumn(x, z)) continue;
      const y = this.world.getSurfaceYLoaded(x, z);
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      if (
        !this.isWaterAtBlock(ix, y, iz) &&
        !this.isWaterAtBlock(ix, y + 1, iz) &&
        !this.isWaterHazard(x, y + 1.02, z, 0.5) &&
        !this.collidesWorldAndBuildings(x, y + 1.05, z, 0.55, 1.8).blocked
      ) {
        return new THREE.Vector3(x, y + 1.02, z);
      }
    }
    return null;
  }

  private tryRandomDrySurfacePoint(cx: number, cz: number, spread: number): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 8;
    for (let i = 0; i < 18; i++) {
      const x = Math.max(
        -clampLim,
        Math.min(clampLim, cx + (Math.random() - 0.5) * spread * 2),
      );
      const z = Math.max(
        -clampLim,
        Math.min(clampLim, cz + (Math.random() - 0.5) * spread * 2),
      );
      if (this.world.isWaterColumn(x, z)) continue;
      const y = this.world.getSurfaceYLoaded(x, z);
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      if (
        !this.isWaterAtBlock(ix, y, iz) &&
        !this.isWaterAtBlock(ix, y + 1, iz) &&
        !this.isWaterHazard(x, y + 1.02, z, 0.52) &&
        !this.collidesWorldAndBuildings(x, y + 1.05, z, 0.72, 1.95).blocked
      ) {
        return new THREE.Vector3(x, y + 1.02, z);
      }
    }
    return null;
  }

  private randomSurfacePoint(cx: number, cz: number, spread: number): THREE.Vector3 {
    const dryPt = this.tryRandomDrySurfacePoint(cx, cz, spread);
    if (dryPt) return dryPt;
    const y = this.world.getSurfaceYLoaded(cx, cz);
    const centerPt = new THREE.Vector3(cx, y + 1.02, cz);
    if (
      !this.world.isWaterColumn(cx, cz) &&
      !this.isWaterAtBlock(Math.floor(cx), y, Math.floor(cz)) &&
      !this.isWaterAtBlock(Math.floor(cx), y + 1, Math.floor(cz))
    ) {
      return centerPt;
    }
    return this.findDryShoreTarget(centerPt) ?? centerPt;
  }

  private randomNightSpawnPoint(playerPos: THREE.Vector3): THREE.Vector3 | null {
    const clampLim = WORLD_BOUND_LIMIT - 8;
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 18;
      const x = Math.max(-clampLim, Math.min(clampLim, playerPos.x + Math.cos(angle) * dist));
      const z = Math.max(-clampLim, Math.min(clampLim, playerPos.z + Math.sin(angle) * dist));
      if (this.world.isWaterColumn(x, z)) continue;
      const y = this.world.getSurfaceYLoaded(x, z);
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      if (
        !this.isWaterAtBlock(ix, y, iz) &&
        !this.isWaterAtBlock(ix, y + 1, iz) &&
        !this.isWaterHazard(x, y + 1.02, z, 0.52) &&
        !this.collidesWorldAndBuildings(x, y + 1.05, z, 0.72, 2.2).blocked
      ) {
        return new THREE.Vector3(x, y + 1.02, z);
      }
    }
    return null;
  }

  public spawnMob(
    type: MobType,
    pos: THREE.Vector3,
    packId: string,
    isLeader = false,
    options?: {
      isSummoned?: boolean;
      summonerId?: string;
      campId?: string;
      campCenter?: THREE.Vector3;
      isRoosting?: boolean;
      kingCrabHomePos?: THREE.Vector3;
      isMotherSummoned?: boolean;
      isPlayerSummoned?: boolean;
      motherTownId?: string;
      motherActive?: boolean;
      initialYaw?: number;
      furVariant?: 'normal' | 'tundra';
      camelState?: TamedCamelState;
    },
  ): MobActor {
    const furVariant: 'normal' | 'tundra' =
      options?.furVariant ??
      ((type === 'rabbit' || type === 'fox' || type === 'wolf') && this.world.isTundraAt(pos.x, pos.z)
        ? 'tundra'
        : 'normal');
    const { group, legs, hitBoxHalf, lichOrbs, meatBundleMesh, crabScale, mudOverlayGroup } = buildMobMesh(
      type,
      isLeader,
      furVariant,
    );
    if (options?.initialYaw !== undefined) {
      group.rotation.y = options.initialYaw;
    }
    if (!this.shadowsEnabled) {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.castShadow = false;
      });
    }
    const isRoosting = type === 'bat' ? (options?.isRoosting ?? true) : undefined;
    if (isRoosting) {
      group.rotation.x = Math.PI;
    }
    group.position.copy(pos);
    this.container.add(group);

    let maxHp = 4;
    let damage = 0;
    let speed = PLAYER_WALK_SPEED;
    let name = 'Кролик';
    let aggressive = false;

    if (type === 'rabbit') {
      maxHp = 4;
      damage = 0;
      speed = 4.65;
      name = 'Кролик';
    } else if (type === 'crab') {
      maxHp = 3;
      damage = 1;
      speed = 1.75;
      name = 'Краб';
    } else if (type === 'fish') {
      maxHp = 4;
      damage = 0;
      speed = 2.55;
      name = 'Рыба';
    } else if (type === 'squid') {
      maxHp = 16;
      damage = 6;
      speed = 3.2;
      name = 'Кальмар';
    } else if (type === 'anglerfish') {
      maxHp = 45;
      damage = 10;
      speed = 3.6;
      name = 'Удильщик';
      aggressive = true;
    } else if (type === 'giant_clam') {
      maxHp = 20;
      damage = 0;
      speed = 4.1;
      name = 'Гигантский моллюск';
    } else if (type === 'shark') {
      maxHp = 40;
      damage = 10;
      speed = 4.95;
      name = 'Акула';
      aggressive = true;
    } else if (type === 'baby_octopus') {
      maxHp = 20;
      damage = 3;
      speed = 2.65;
      name = 'Осьминожек';
      aggressive = true;
    } else if (type === 'knight_octopus') {
      maxHp = 20;
      damage = 2;
      speed = 2.45;
      name = 'Осьминожек-рыцарь';
      aggressive = true;
    } else if (type === 'giant_octopus') {
      maxHp = 500;
      damage = 15;
      speed = 2.9;
      name = 'Гигантский осьминог';
      aggressive = true;
    } else if (type === 'king_crab') {
      maxHp = 950;
      damage = 18;
      speed = 3.8;
      name = 'Королевский краб';
      aggressive = true;
    } else if (type === 'skeleton_prospector') {
      maxHp = 36;
      damage = 7;
      speed = 1.85;
      name = 'Скелет-старатель';
      aggressive = true;
    } else if (type === 'cave_spider') {
      maxHp = 24;
      damage = 3;
      speed = 5.35;
      name = 'Пещерный паук';
      aggressive = true;
    } else if (type === 'infected_rabbit') {
      maxHp = 12;
      damage = 2;
      speed = 4.95;
      name = 'Заражённый кролик';
      aggressive = true;
    } else if (type === 'boar') {
      maxHp = 15;
      damage = 2;
      speed = 2.65;
      name = 'Кабан';
    } else if (type === 'wolf') {
      maxHp = isLeader ? 18 : 12;
      damage = isLeader ? 3.6 : 3;
      speed = 4.3;
      name = isLeader ? 'Вожак волков' : 'Волк';
    } else if (type === 'bear') {
      maxHp = 40;
      damage = 5;
      speed = 3.5;
      name = 'Медведь';
      aggressive = true;
    } else if (type === 'skeleton_guard') {
      maxHp = 20;
      damage = 4;
      speed = 2.75;
      name = 'Страж (скелет)';
      aggressive = true;
    } else if (type === 'skeleton_archer') {
      maxHp = 16;
      damage = 2.5;
      speed = 2.05;
      name = 'Лучник (скелет)';
      aggressive = true;
    } else if (type === 'orc') {
      maxHp = 60;
      damage = 5;
      speed = 2.8;
      name = 'Орк';
      aggressive = true;
    } else if (type === 'prospector_goblin') {
      maxHp = 18;
      damage = 6;
      speed = 2.25;
      name = 'Гоблин-старатель';
      aggressive = false;
    } else if (type === 'goblin_peasant') {
      maxHp = 14;
      damage = 1.5;
      speed = 4.0;
      name = 'Гоблин-крестьянин';
      aggressive = true;
    } else if (type === 'goblin_hunter') {
      maxHp = 18;
      damage = 3;
      speed = 4.0;
      name = 'Гоблин-охотник';
      aggressive = true;
    } else if (type === 'goblin_elder') {
      maxHp = 20;
      damage = 5;
      speed = 3.45;
      name = 'Гоблин-старейшина';
      aggressive = true;
    } else if (type === 'goblin_guard') {
      maxHp = 30;
      damage = 7;
      speed = PLAYER_WALK_SPEED * 0.75;
      name = 'Гоблин-стражник';
      aggressive = true;
    } else if (type === 'goblin_mud') {
      maxHp = 16;
      damage = 2;
      speed = 4.0;
      name = 'Гоблин-грязевик';
      aggressive = true;
    } else if (type === 'goblin_helper') {
      maxHp = 15;
      damage = 3;
      speed = 4.0;
      name = 'Гоблин-помощник';
      aggressive = false;
    } else if (type === 'goblin_mother') {
      maxHp = 500;
      damage = 0;
      speed = 0;
      name = 'Мать Гоблинов';
      aggressive = true;
    } else if (type === 'bat') {
      maxHp = 6;
      damage = 2;
      speed = 5.4;
      name = 'Летучая мышь';
      aggressive = true;
    } else if (type === 'lich') {
      maxHp = 400;
      damage = 8;
      speed = 2.55;
      name = 'Лич';
      aggressive = true;
    } else if (type === 'lich_hand') {
      maxHp = 45;
      damage = 4;
      speed = 0;
      name = 'Костяная рука';
      aggressive = true;
    } else if (type === 'fox') {
      maxHp = 8;
      damage = 0;
      speed = 4.65;
      name = furVariant === 'tundra' ? 'Песец' : 'Лиса';
    } else if (type === 'brown_bear') {
      maxHp = 60;
      damage = 7.5;
      speed = 3.5;
      name = 'Бурый медведь';
      aggressive = true;
    } else if (type === 'amur_tiger') {
      maxHp = 120;
      damage = 15;
      speed = 4.45;
      name = 'Амурский тигр';
      aggressive = true;
    } else if (type === 'black_scorpion') {
      maxHp = 16;
      damage = 3;
      speed = 2.3;
      name = 'Чёрный скорпион';
      aggressive = true;
    } else if (type === 'solifuge') {
      maxHp = 18;
      damage = 5;
      speed = 4.85;
      name = 'Фаланга';
    } else if (type === 'camel') {
      maxHp = options?.camelState ? options.camelState.maxHp : 50;
      damage = 10;
      speed = 2.1;
      name = options?.camelState?.name || 'Верблюд';
    } else if (type === 'jerboa') {
      maxHp = 10;
      damage = 1;
      speed = 4.85;
      name = 'Тушканчик';
    } else if (type === 'coyote') {
      maxHp = isLeader ? 20 : 14;
      damage = Number(((isLeader ? 3.6 : 3) * 1.4).toFixed(2));
      speed = 4.55;
      name = isLeader ? 'Вожак койотов' : 'Койот';
    } else if (type === 'tokar') {
      maxHp = 30;
      damage = 5;
      speed = 4.4;
      name = 'Токар';
      aggressive = true;
    } else if (type === 'red_venomtooth') {
      maxHp = 20;
      damage = 6;
      speed = 10.0;
      name = 'Красный ядозуб';
      aggressive = true;
    } else if (type === 'scarab') {
      maxHp = 4;
      damage = 0;
      speed = 5.2;
      name = 'Скарабей';
      aggressive = false;
    } else if (type === 'irradiated_boar') {
      maxHp = 19;
      damage = 2;
      speed = 3.55;
      name = 'Облучённый кабан';
      aggressive = false;
    }

    const seenMats = new Set<THREE.MeshLambertMaterial>();
    const flashMats: MobActor['flashMats'] = [];
    const primaryShadowMeshes: THREE.Mesh[] = [];
    const dynamicObjs = new Set<THREE.Object3D>([group, ...legs, ...(lichOrbs ?? [])]);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.castShadow) {
          primaryShadowMeshes.push(obj);
          obj.castShadow = this.shadowsEnabled;
        }
        if (obj.material instanceof THREE.MeshLambertMaterial && !seenMats.has(obj.material)) {
          seenMats.add(obj.material);
          flashMats.push({
            mat: obj.material,
            baseEmissive: obj.material.emissive.clone(),
            baseIntensity: obj.material.emissiveIntensity,
          });
        }
      }
      if (!dynamicObjs.has(obj)) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    });

    const initWanderDur = 5.2 + Math.random() * 5.2;
    const mob: MobActor = {
      id: options?.camelState?.id || nextMobId(type),
      type,
      name,
      packId,
      isLeader,
      isSummoned: options?.isSummoned,
      summonerId: options?.summonerId,
      campId: options?.campId,
      campCenter: options?.campCenter,
      hp: options?.camelState ? Math.min(options.camelState.maxHp, options.camelState.hp) : maxHp,
      maxHp,
      damage,
      speed,
      hunger: type === 'wolf' || type === 'coyote' ? 60 + Math.random() * 35 : 100,
      oxygen: 10,
      drownTick: 0,
      sunBurnTick: 0,
      aggressive,
      provoked: false,
      respawnGrace: 0,
      attackCooldown: 0,
      hurtFlash: 0,
      breedTimer: 0,
      jumpCooldown: 0,
      grounded:
        type !== 'bat' &&
        type !== 'scarab' &&
        type !== 'fish' &&
        type !== 'squid' &&
        type !== 'anglerfish' &&
        type !== 'shark' &&
        type !== 'baby_octopus' &&
        type !== 'knight_octopus' &&
        type !== 'giant_octopus',
      airPeakY: pos.y,
      stuckTimer: 0,
      lastCheckPos: pos.clone(),
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: initWanderDur,
      idlePauseTimer: initWanderDur * (0.62 + Math.random() * 0.2),
      grazeTimer: 0,
      grazeCooldown: 3.5 + Math.random() * 6.5,
      ambientVoiceTimer: 4.5 + Math.random() * 13,
      stalkTimer: 0,
      stalkTargetId: '',
      avoidTimer: 0,
      avoidAngle: 0,
      avoidSide: Math.random() < 0.5 ? 1 : -1,
      batPhase: type === 'bat' ? Math.random() * Math.PI * 2 : undefined,
      batVertBias: type === 'bat' ? (Math.random() - 0.5) * 1.4 : undefined,
      isRoosting,
      crabScale,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      group,
      legs,
      walkPhase: Math.random() * Math.PI * 2,
      hitBoxHalf,
      targetMobId: null,
      poisonedOnce: false,
      poisonTimer: 0,
      poisonDps: 0,
      hurtKind: 'damage',
      isBurningInSun: false,
      sunParticleTimer: 0,
      lichLastStage: type === 'lich' ? 1 : undefined,
      lichSummonTimer: type === 'lich' ? 5.0 : undefined,
      lichHandRespawnTimer: type === 'lich' ? 0 : undefined,
      lichNoDamageTimer: type === 'lich' ? 0 : undefined,
      lichBeamCooldown: type === 'lich' ? 3.5 : undefined,
      lichBeamChargeTimer: type === 'lich' ? 0 : undefined,
      lichOrbs,
      traderOffers: type === 'prospector_goblin' ? rollProspectorOffers() : undefined,
      traderTradesCount: type === 'prospector_goblin' ? 0 : undefined,
      regenTimer: this.isVillagerGoblin(type) ? Math.random() * 12 : undefined,
      huntCooldown: type === 'goblin_hunter' ? 4 + Math.random() * 8 : undefined,
      carryingMeat: false,
      meatBundleMesh,
      mudOverlayGroup,
      isMuddy: false,
      wallowTimer: 0,
      wallowCooldown: 10 + Math.random() * 18,
      isMotherSummoned: options?.isMotherSummoned,
      isPlayerSummoned: options?.isPlayerSummoned,
      motherTownId: options?.motherTownId,
      motherActive: type === 'goblin_mother' ? (options?.motherActive ?? !options?.motherTownId) : undefined,
      motherStage: type === 'goblin_mother' ? 1 : undefined,
      motherLastStage: type === 'goblin_mother' ? 1 : undefined,
      motherSummonTimer: type === 'goblin_mother' ? 1.8 : undefined,
      motherDynamiteTimer: type === 'goblin_mother' ? 5.0 : undefined,
      guardChargeTimer: type === 'goblin_guard' ? 0 : undefined,
      mudThrowTimer: type === 'goblin_mud' ? 1.5 + Math.random() * 2.5 : undefined,
      helperLifetime: type === 'goblin_helper' ? 10.0 : undefined,
      scarecrowFearTimer: 0,
      scarecrowFearOrigin: null,
      scatterFleeTimer: 0,
      furVariant,
      lungeTimer: 0,
      lungeCooldown: type === 'amur_tiger' ? 2.5 : undefined,
      kickCooldown: type === 'camel' || type === 'jerboa' ? 0 : undefined,
      isBurrowed: false,
      tamed: type === 'camel' ? Boolean(options?.camelState) : undefined,
      camelName: type === 'camel' ? (options?.camelState?.name ?? 'Верблюд') : undefined,
      camelHunger: type === 'camel' ? (options?.camelState?.hunger ?? 100) : undefined,
      camelMaxHunger: type === 'camel' ? (options?.camelState?.maxHunger ?? 100) : undefined,
      camelBackpacks:
        type === 'camel'
          ? options?.camelState?.backpacks ?? [null, null]
          : undefined,
      camelCargo:
        type === 'camel'
          ? options?.camelState?.cargo ?? []
          : undefined,
      isMounted: false,
      kingCrabStage: type === 'king_crab' ? 1 : undefined,
      kingCrabLastStage: type === 'king_crab' ? 1 : undefined,
      kingCrabPhase: type === 'king_crab' ? 'island' : undefined,
      kingCrabPhaseTimer: type === 'king_crab' ? 25 : undefined,
      kingCrabSlamCd: type === 'king_crab' ? 6 : undefined,
      kingCrabWaterBallCd: type === 'king_crab' ? 2.6 : undefined,
      kingCrabWhirlpoolCd: type === 'king_crab' ? 8 : undefined,
      kingCrabRegenTick: type === 'king_crab' ? 0 : undefined,
      kingCrabHomePos: type === 'king_crab' ? (options?.kingCrabHomePos?.clone() ?? pos.clone()) : undefined,
      clamClosedTimer: type === 'giant_clam' ? 0 : undefined,
      clamBurstTimer: type === 'giant_clam' ? 0 : undefined,
      clamBurstCd: type === 'giant_clam' ? 0 : undefined,
      clamMouthOpen: type === 'giant_clam' ? false : undefined,
      sharkRetreatTimer: type === 'shark' ? 0 : undefined,
      sharkRetreatAngle: type === 'shark' ? 0 : undefined,
      octopusPhase: type === 'giant_octopus' ? 1 : undefined,
      octopusLastPhase: type === 'giant_octopus' ? 1 : undefined,
      octopusTentacleCd: type === 'giant_octopus' ? 3.5 : undefined,
      octopusSummonCd: type === 'giant_octopus' ? 6.0 : undefined,
      octopusVortexCd: type === 'giant_octopus' ? 20.0 : undefined,
      octopusVortexActiveTimer: type === 'giant_octopus' ? 0 : undefined,
      octopusPerimeterAngle: type === 'giant_octopus' ? 0 : undefined,
      octopusSpitCd: type === 'knight_octopus' ? 1.5 + Math.random() * 1.0 : undefined,
      highlightTimer: 0,
      tokarCastTimer: 0,
      tokarRepositionTimer: 0,
      scarabPhase: type === 'scarab' ? Math.random() * Math.PI * 2 : undefined,
      scarabVertBias: type === 'scarab' ? (Math.random() - 0.5) * 1.4 : undefined,
      flashMats,
      hasClonedFlashMats: false,
      primaryShadowMeshes,
    };

    this.mobs.push(mob);
    return mob;
  }

  public getMobById(id: string): MobActor | undefined {
    return this.mobs.find((m) => m.id === id);
  }

  public toCamelState(mob: MobActor): TamedCamelState | null {
    if (mob.type !== 'camel' || !mob.tamed) return null;
    return {
      id: mob.id,
      name: mob.camelName || mob.name || 'Верблюд',
      x: Number(mob.pos.x.toFixed(2)),
      y: Number(mob.pos.y.toFixed(2)),
      z: Number(mob.pos.z.toFixed(2)),
      yaw: Number(mob.group.rotation.y.toFixed(3)),
      hp: Number(mob.hp.toFixed(1)),
      maxHp: mob.maxHp,
      hunger: Number((mob.camelHunger ?? 100).toFixed(1)),
      maxHunger: mob.camelMaxHunger ?? 100,
      backpacks: [
        mob.camelBackpacks?.[0] ? { ...mob.camelBackpacks[0] } : null,
        mob.camelBackpacks?.[1] ? { ...mob.camelBackpacks[1] } : null,
      ],
      cargo: (mob.camelCargo ?? []).map((s) => (s ? { ...s } : null)),
    };
  }

  public exportTamedCamels(): TamedCamelState[] {
    const out: TamedCamelState[] = [];
    for (const m of this.mobs) {
      if (m.type === 'camel' && m.tamed && m.hp > 0) {
        const st = this.toCamelState(m);
        if (st) out.push(st);
      }
    }
    return out;
  }

  public syncTamedCamelsFromSave(saved: TamedCamelState[]) {
    for (const st of saved) {
      if (!st || !st.id) continue;
      const existing = this.mobs.find((m) => m.id === st.id);
      if (existing) continue;
      this.spawnMob('camel', new THREE.Vector3(st.x, st.y, st.z), nextMobId('camel'), false, {
        initialYaw: st.yaw,
        camelState: st,
        isPlayerSummoned: true,
      });
    }
  }

  public setCamelMounted(mobId: string | null) {
    for (const m of this.mobs) {
      if (m.type === 'camel') {
        m.isMounted = Boolean(mobId && m.id === mobId);
      }
    }
  }

  public updateMountedCamel(mobId: string, playerPos: THREE.Vector3, yaw: number, stepDt: number): boolean {
    const mob = this.mobs.find((m) => m.id === mobId && m.type === 'camel' && m.hp > 0);
    if (!mob) return false;
    const prevX = mob.pos.x;
    const prevZ = mob.pos.z;
    mob.pos.set(playerPos.x, playerPos.y, playerPos.z);
    mob.vel.set(0, 0, 0);
    mob.group.position.copy(mob.pos);
    mob.group.rotation.y = yaw + Math.PI;
    const moved = Math.hypot(mob.pos.x - prevX, mob.pos.z - prevZ) / Math.max(0.001, stepDt);
    if (moved > 0.2 && mob.legs.length >= 4) {
      mob.walkPhase += stepDt * moved * 2.4;
      const swing = Math.sin(mob.walkPhase) * 0.45;
      mob.legs[0].rotation.x = swing;
      mob.legs[1].rotation.x = -swing;
      mob.legs[2].rotation.x = -swing;
      mob.legs[3].rotation.x = swing;
    }
    return true;
  }

  public tryFeedOrInteractCamel(
    mobId: string,
    heldItem: ItemId | null,
  ): {
    outcome: 'tamed' | 'fed' | 'healed' | 'open_ui' | 'need_berries' | 'none';
    consumeOne: boolean;
    camel?: TamedCamelState;
  } {
    const mob = this.mobs.find((m) => m.id === mobId && m.type === 'camel' && m.hp > 0);
    if (!mob) return { outcome: 'none', consumeOne: false };
    const isBerry = heldItem === ItemId.WildBerries || heldItem === ItemId.Blackberry;
    const isFood = isBerry || heldItem === ItemId.CactusFruit || heldItem === ItemId.CookedCactusFruit;

    if (!mob.tamed) {
      if (!isBerry) return { outcome: 'need_berries', consumeOne: false };
      mob.tamed = true;
      mob.maxHp = 70;
      mob.hp = 70;
      mob.provoked = false;
      mob.aggressive = false;
      mob.camelName = mob.camelName || 'Верблюд';
      mob.camelHunger = 100;
      mob.camelMaxHunger = 100;
      mob.camelBackpacks = mob.camelBackpacks ?? [null, null];
      mob.camelCargo = mob.camelCargo ?? [];
      _emitOrigin.set(mob.pos.x, mob.pos.y + 1.5, mob.pos.z);
      this.spawnParticles(_emitOrigin, 'ember', 12, 2.8, 0.14, 4, 2.2, 0.65);
      return { outcome: 'tamed', consumeOne: true, camel: this.toCamelState(mob) ?? undefined };
    }

    if (isFood && ((mob.camelHunger ?? 100) < (mob.camelMaxHunger ?? 100) || mob.hp < mob.maxHp)) {
      mob.camelHunger = Math.min(mob.camelMaxHunger ?? 100, (mob.camelHunger ?? 100) + (heldItem === ItemId.CookedCactusFruit ? 30 : 20));
      mob.hp = Math.min(mob.maxHp, mob.hp + 10);
      _emitOrigin.set(mob.pos.x, mob.pos.y + 1.5, mob.pos.z);
      this.spawnParticles(_emitOrigin, 'grass', 6, 2.0, 0.12, 6, 1.6, 0.45);
      return { outcome: 'fed', consumeOne: true, camel: this.toCamelState(mob) ?? undefined };
    }

    return { outcome: 'open_ui', consumeOne: false, camel: this.toCamelState(mob) ?? undefined };
  }

  public applyCamelStateUpdate(state: TamedCamelState) {
    const mob = this.mobs.find((m) => m.id === state.id && m.type === 'camel');
    if (!mob) return;
    mob.camelName = state.name;
    mob.name = state.name;
    mob.hp = Math.max(0, Math.min(mob.maxHp, state.hp));
    mob.camelHunger = state.hunger;
    mob.camelBackpacks = [
      state.backpacks[0] ? { ...state.backpacks[0] } : null,
      state.backpacks[1] ? { ...state.backpacks[1] } : null,
    ];
    mob.camelCargo = state.cargo.map((s) => (s ? { ...s } : null));
  }

  public spawnParticles(
    origin: THREE.Vector3,
    colorKey: MobParticleColor,
    count: number,
    speed: number,
    size: number,
    gravity: number,
    upwardBias = 1.6,
    life = 0.55,
  ) {
    if (this.particles.length >= 96) return;
    const mat = _particleMats[colorKey];
    let pool = this._particlePool[colorKey];
    if (!pool) {
      pool = [];
      this._particlePool[colorKey] = pool;
    }
    const emitCount = Math.min(count, 96 - this.particles.length);
    for (let i = 0; i < emitCount; i++) {
      let mesh = pool.pop();
      if (!mesh) {
        mesh = new THREE.Mesh(_particleBoxGeo, mat);
      } else {
        mesh.rotation.set(0, 0, 0);
      }
      const s = size * (0.75 + Math.random() * 0.55);
      mesh.scale.setScalar(s);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.45,
        origin.y + (Math.random() - 0.5) * 0.45,
        origin.z + (Math.random() - 0.5) * 0.45,
      );
      mesh.visible = true;
      this.container.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.65) * speed;
      const vx = Math.cos(angle) * horiz;
      const vy = upwardBias + Math.random() * speed * 0.85;
      const vz = Math.sin(angle) * horiz;
      const pLife = life * (0.75 + Math.random() * 0.45);
      const entry = this._particleEntryPool.pop();
      if (entry) {
        entry.mesh = mesh;
        entry.colorKey = colorKey;
        entry.vel.set(vx, vy, vz);
        entry.life = pLife;
        entry.maxLife = life;
        entry.gravity = gravity;
        entry.baseScale = s;
        this.particles.push(entry);
      } else {
        this.particles.push({
          mesh,
          colorKey,
          vel: new THREE.Vector3(vx, vy, vz),
          life: pLife,
          maxLife: life,
          gravity,
          baseScale: s,
        });
      }
    }
  }

  public spawnXpOrbs(origin: THREE.Vector3, totalXp: number, isDeathDrop = false) {
    if (totalXp <= 0) return;
    let remaining = Math.round(totalXp);
    const maxOrbs = isDeathDrop ? 1 : totalXp >= 40 ? 7 : totalXp >= 12 ? 4 : totalXp >= 4 ? 3 : 2;
    const chunks: number[] = [];
    while (remaining > 0 && chunks.length < maxOrbs) {
      const leftSlots = maxOrbs - chunks.length;
      const share =
        leftSlots <= 1
          ? remaining
          : Math.max(1, Math.min(remaining, Math.ceil(remaining / leftSlots + (Math.random() - 0.3) * 2)));
      chunks.push(share);
      remaining -= share;
    }
    if (remaining > 0 && chunks.length > 0) chunks[0] += remaining;

    for (const xpVal of chunks) {
      if (this.xpOrbs.length >= 96) break;
      const baseSize =
        isDeathDrop ? 0.28 : xpVal >= 16 ? 0.25 : xpVal >= 7 ? 0.19 : xpVal >= 3 ? 0.145 : 0.11;

      const px = origin.x + (isDeathDrop ? 0 : (Math.random() - 0.5) * 0.45);
      const py = origin.y + 0.35 + (isDeathDrop ? 0.1 : Math.random() * 0.35);
      const pz = origin.z + (isDeathDrop ? 0 : (Math.random() - 0.5) * 0.45);
      const ang = Math.random() * Math.PI * 2;
      const spd = isDeathDrop ? 0.2 : 1.1 + Math.random() * 1.9;
      const vx = Math.cos(ang) * spd;
      const vy = isDeathDrop ? 2.1 : 3.4 + Math.random() * 2.1;
      const vz = Math.sin(ang) * spd;

      const pooled = this._xpOrbPool.pop();
      if (pooled) {
        pooled.coreMesh.scale.setScalar(baseSize);
        pooled.haloMesh.scale.setScalar(baseSize * 1.55);
        pooled.haloMat.color.setHex(isDeathDrop ? 0xfde047 : 0xffffff);
        pooled.haloMat.opacity = isDeathDrop ? 0.52 : 0.36;
        pooled.pos.set(px, py, pz);
        pooled.vel.set(vx, vy, vz);
        pooled.mesh.position.set(px, py, pz);
        pooled.mesh.rotation.set(0, 0, 0);
        pooled.xp = xpVal;
        pooled.age = 0;
        pooled.phase = Math.random() * Math.PI * 2;
        pooled.baseSize = baseSize;
        pooled.grounded = false;
        pooled.syncId = undefined;
        pooled.isDeathDrop = isDeathDrop;
        this.container.add(pooled.mesh);
        this.xpOrbs.push(pooled);
      } else {
        const orbGroup = new THREE.Group();
        const haloMat = new THREE.MeshBasicMaterial({
          color: isDeathDrop ? 0xfde047 : 0xffffff,
          transparent: true,
          opacity: isDeathDrop ? 0.52 : 0.36,
          depthWrite: false,
        });
        const coreMesh = new THREE.Mesh(_xpOrbGeo, _xpCoreMat);
        coreMesh.scale.setScalar(baseSize);
        const haloMesh = new THREE.Mesh(_xpOrbGeo, haloMat);
        haloMesh.scale.setScalar(baseSize * 1.55);
        orbGroup.add(coreMesh, haloMesh);

        const pos = new THREE.Vector3(px, py, pz);
        orbGroup.position.copy(pos);
        this.container.add(orbGroup);

        this.xpOrbs.push({
          mesh: orbGroup,
          coreMesh,
          haloMesh,
          haloMat,
          pos,
          vel: new THREE.Vector3(vx, vy, vz),
          xp: xpVal,
          age: 0,
          phase: Math.random() * Math.PI * 2,
          baseSize,
          grounded: false,
          isDeathDrop,
        });
      }
    }
  }

  public spawnSyncedDeathXpOrb(syncId: string, origin: THREE.Vector3, totalXp: number) {
    if (totalXp <= 0) return;
    if (this.xpOrbs.some((o) => o.syncId === syncId)) return;
    this.spawnXpOrbs(origin, totalXp, true);
    const created = this.xpOrbs[this.xpOrbs.length - 1];
    if (created) {
      created.syncId = syncId;
      created.isDeathDrop = true;
    }
  }

  public removeXpOrbBySyncId(syncId: string) {
    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      if (orb.syncId === syncId) {
        this.container.remove(orb.mesh);
        if (this._xpOrbPool.length < 64) {
          this._xpOrbPool.push(orb);
        } else {
          orb.haloMat.dispose();
        }
        this.xpOrbs.splice(i, 1);
      }
    }
  }

  private updateXpOrbs(
    dt: number,
    playerPos: THREE.Vector3,
    onCollectXp?: (xp: number, isDeathDrop?: boolean, syncId?: string) => void,
  ) {
    const magnetCenterX = playerPos.x;
    const magnetCenterY = playerPos.y + 0.92;
    const magnetCenterZ = playerPos.z;
    const pickupRadiusSq = 4.0 * 4.0;

    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      orb.age += dt;
      if (orb.age >= 600) {
        this.container.remove(orb.mesh);
        if (this._xpOrbPool.length < 64) {
          this._xpOrbPool.push(orb);
        } else {
          orb.haloMat.dispose();
        }
        this.xpOrbs.splice(i, 1);
        continue;
      }

      const dx = magnetCenterX - orb.pos.x;
      const dy = magnetCenterY - orb.pos.y;
      const dz = magnetCenterZ - orb.pos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq <= 0.72 * 0.72) {
        onCollectXp?.(orb.xp, Boolean(orb.isDeathDrop), orb.syncId);
        soundEngine.playXpPickup();
        this.container.remove(orb.mesh);
        if (this._xpOrbPool.length < 64) {
          this._xpOrbPool.push(orb);
        } else {
          orb.haloMat.dispose();
        }
        this.xpOrbs.splice(i, 1);
        continue;
      }

      if (distSq <= pickupRadiusSq) {
        const dist = Math.sqrt(distSq);
        const pullSpeed = 7.5 + (4.0 - dist) * 3.4;
        orb.vel.x = THREE.MathUtils.damp(orb.vel.x, (dx / dist) * pullSpeed, 14, dt);
        orb.vel.y = THREE.MathUtils.damp(orb.vel.y, (dy / dist) * pullSpeed, 14, dt);
        orb.vel.z = THREE.MathUtils.damp(orb.vel.z, (dz / dist) * pullSpeed, 14, dt);
        orb.pos.addScaledVector(orb.vel, dt);
        orb.grounded = false;
      } else {
        orb.vel.y -= 16 * dt;
        const nx = orb.pos.x + orb.vel.x * dt;
        const nz = orb.pos.z + orb.vel.z * dt;
        if (!this.isMobTerrainSolid(Math.floor(nx), Math.floor(orb.pos.y + 0.1), Math.floor(orb.pos.z))) {
          orb.pos.x = nx;
        } else {
          orb.vel.x *= -0.45;
        }
        if (!this.isMobTerrainSolid(Math.floor(orb.pos.x), Math.floor(orb.pos.y + 0.1), Math.floor(nz))) {
          orb.pos.z = nz;
        } else {
          orb.vel.z *= -0.45;
        }

        const nextY = orb.pos.y + orb.vel.y * dt;
        const groundY = this.findGroundUnder(orb.pos.x, orb.pos.y + 0.15, orb.pos.z, 0.1);
        const floorY = groundY + orb.baseSize * 0.65;
        if (nextY <= floorY && orb.vel.y <= 0) {
          orb.pos.y = floorY;
          if (Math.abs(orb.vel.y) > 1.8) {
            orb.vel.y = -orb.vel.y * 0.36;
          } else {
            orb.vel.y = 0;
            orb.grounded = true;
          }
          orb.vel.x *= 0.72;
          orb.vel.z *= 0.72;
        } else {
          orb.pos.y = nextY;
          orb.grounded = false;
        }
      }

      const animT = orb.age + orb.phase;
      const hoverOffset = orb.grounded ? Math.sin(animT * 4.2) * 0.065 : 0;
      orb.mesh.position.set(orb.pos.x, orb.pos.y + hoverOffset, orb.pos.z);
      orb.mesh.rotation.y = animT * 2.4;
      orb.mesh.rotation.x = Math.sin(animT * 1.8) * 0.25;
      const pulse = 0.28 + Math.sin(animT * 6.5) * 0.12;
      orb.haloMat.opacity = pulse;
    }
  }

  private spawnSlashFx(origin: THREE.Vector3, attackerPos: THREE.Vector3, isCrit: boolean) {
    if (this.slashFxs.length >= 24) return;
    const dx = origin.x - attackerPos.x;
    const dz = origin.z - attackerPos.z;
    const yaw = Math.atan2(dx, dz);
    const maxLife = isCrit ? 0.30 : 0.21;
    const rot1 = (Math.random() < 0.5 ? 1 : -1) * (0.62 + Math.random() * 0.22);

    const pooled = this._slashPool.pop();
    if (pooled) {
      pooled.group.position.copy(origin);
      pooled.group.rotation.set(0, yaw, 0);
      pooled.group.scale.set(1, 1, 1);
      pooled.slashMat.color.setHex(isCrit ? 0xfef08a : 0xe0f2fe);
      pooled.slashMat.opacity = 0.96;
      pooled.slash1.rotation.z = rot1;
      pooled.slash1.scale.set(isCrit ? 1.7 : 1.25, isCrit ? 1.48 : 1.12, 1.2);
      pooled.slash2.rotation.z = -rot1 * 0.85;
      pooled.slash2.scale.set(isCrit ? 1.4 : 0.95, isCrit ? 1.32 : 0.92, 1.0);
      pooled.ringMat.color.setHex(isCrit ? 0xfacc15 : 0xbae6fd);
      pooled.ringMat.opacity = isCrit ? 0.95 : 0.72;
      pooled.ringMesh.scale.setScalar(isCrit ? 1.15 : 0.72);
      pooled.life = maxLife;
      pooled.maxLife = maxLife;
      pooled.isCrit = isCrit;
      this.container.add(pooled.group);
      this.slashFxs.push(pooled);
      return;
    }

    const fxGroup = new THREE.Group();
    fxGroup.position.copy(origin);
    fxGroup.rotation.y = yaw;

    const slashMat = new THREE.MeshBasicMaterial({
      color: isCrit ? 0xfef08a : 0xe0f2fe,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const slash1 = new THREE.Mesh(_slashPlaneGeo, slashMat);
    slash1.rotation.z = rot1;
    slash1.scale.set(isCrit ? 1.7 : 1.25, isCrit ? 1.48 : 1.12, 1.2);
    fxGroup.add(slash1);

    const slash2 = new THREE.Mesh(_slashPlaneGeo, slashMat);
    slash2.rotation.z = -rot1 * 0.85;
    slash2.scale.set(isCrit ? 1.4 : 0.95, isCrit ? 1.32 : 0.92, 1.0);
    fxGroup.add(slash2);

    const ringMat = new THREE.MeshBasicMaterial({
      color: isCrit ? 0xfacc15 : 0xbae6fd,
      transparent: true,
      opacity: isCrit ? 0.95 : 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(_critRingGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.scale.setScalar(isCrit ? 1.15 : 0.72);
    fxGroup.add(ringMesh);

    this.container.add(fxGroup);
    this.slashFxs.push({
      group: fxGroup,
      slash1,
      slash2,
      slashMat,
      ringMat,
      ringMesh,
      life: maxLife,
      maxLife,
      isCrit,
    });
  }

  private ensureMobUniqueMats(mob: MobActor) {
    if (mob.hasClonedFlashMats) return;
    mob.hasClonedFlashMats = true;
    const oldToNew = new Map<THREE.MeshLambertMaterial, THREE.MeshLambertMaterial>();
    for (const fm of mob.flashMats) {
      const cloned = fm.mat.clone();
      oldToNew.set(fm.mat, cloned);
      fm.mat = cloned;
    }
    mob.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshLambertMaterial) {
        const replacement = oldToNew.get(obj.material);
        if (replacement) obj.material = replacement;
      }
    });
  }

  private startCorpseDeath(
    mob: MobActor & { deathSoundPlayed?: boolean },
    kind: 'damage' | 'sun',
    quiet = false,
  ) {
    this.ensureMobUniqueMats(mob);
    _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
    const bossType =
      mob.type === 'lich' ||
      mob.type === 'king_crab' ||
      mob.type === 'goblin_mother' ||
      mob.type === 'giant_octopus'
        ? mob.type
        : undefined;

    if (!quiet && !mob.deathSoundPlayed) {
      mob.deathSoundPlayed = true;
      if (bossType) {
        soundEngine.playBossDeath(bossType);
      } else if (mob.pos.distanceToSquared(this._lastPlayerPos) < 900) {
        soundEngine.playMobDeath(mob.type);
      }
    }

    if (bossType === 'lich') {
      this.spawnParticles(_emitOrigin, 'purple', 18, 4.2, 0.17, -1.8, 2.5, 0.85);
      this.spawnParticles(_emitOrigin, 'ash', 14, 3.0, 0.16, -1.0, 1.8, 0.9);
    } else if (bossType === 'king_crab') {
      this.spawnParticles(_emitOrigin, 'aqua', 20, 4.8, 0.19, 10, 3.2, 0.85);
      this.spawnParticles(_emitOrigin, 'red', 10, 3.6, 0.16, 12, 2.6, 0.7);
    } else if (bossType === 'goblin_mother') {
      this.spawnParticles(_emitOrigin, 'fire', 16, 4.0, 0.18, -2.0, 2.8, 0.85);
      this.spawnParticles(_emitOrigin, 'poison', 14, 3.5, 0.16, -1.2, 2.2, 0.85);
    } else if (bossType === 'giant_octopus') {
      this.spawnParticles(_emitOrigin, 'aqua', 24, 5.2, 0.22, 6, 3.6, 0.95);
      this.spawnParticles(_emitOrigin, 'purple', 20, 4.6, 0.2, 4, 3.2, 0.9);
      for (let wi = this.whirlpools.length - 1; wi >= 0; wi--) {
        const w = this.whirlpools[wi];
        if (w.ownerId === mob.id) {
          this.container.remove(w.group);
          w.mat.dispose();
          this.whirlpools.splice(wi, 1);
        }
      }
    } else if (kind === 'sun') {
      this.spawnParticles(_emitOrigin, 'fire', 12, 2.4, 0.16, -2.6, 2.2, 0.75);
      this.spawnParticles(_emitOrigin, 'ember', 8, 2.8, 0.11, -3.2, 2.6, 0.7);
      this.spawnParticles(_emitOrigin, 'ash', 10, 1.8, 0.15, -1.6, 1.4, 0.85);
    } else {
      this.spawnParticles(_emitOrigin, 'red', 8, 3.2, 0.11, 14, 2.2, 0.48);
      this.spawnParticles(_emitOrigin, 'smoke', 7, 1.8, 0.16, -1.2, 1.2, 0.6);
    }

    const duration =
      bossType === 'lich'
        ? 1.85
        : bossType === 'king_crab'
        ? 1.75
        : bossType === 'goblin_mother' || bossType === 'giant_octopus'
        ? 1.85
        : kind === 'sun'
        ? 0.9
        : 0.42;

    this.dyingCorpses.push({
      group: mob.group,
      flashMats: mob.flashMats,
      kind,
      bossType,
      life: duration,
      maxLife: duration,
      particleTimer: 0,
      baseX: mob.pos.x,
      baseY: mob.pos.y,
      baseZ: mob.pos.z,
      baseRotY: mob.group.rotation.y,
      hitHeight: mob.hitBoxHalf.y * 2,
      burstTriggered: false,
    });
  }

  private updateEffects(dt: number) {
    this.effectClock += dt;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.container.remove(p.mesh);
        const pool = this._particlePool[p.colorKey];
        if (pool && pool.length < 64) {
          pool.push(p.mesh);
        }
        if (this._particleEntryPool.length < 96) {
          this._particleEntryPool.push(p);
        }
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const frac = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(p.baseScale * frac);
    }

    for (let i = this.dyingCorpses.length - 1; i >= 0; i--) {
      const c = this.dyingCorpses[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.container.remove(c.group);
        disposeMobGroup(c.group);
        this.dyingCorpses.splice(i, 1);
        continue;
      }
      const progress = 1 - c.life / c.maxLife;

      if (c.bossType === 'lich') {
        // Lich: levitate + accelerating spectral spin + arcane violet burst & void implosion
        const lift = progress < 0.72 ? Math.sin((progress / 0.72) * Math.PI * 0.5) * 1.85 : 1.85 - (progress - 0.72) * 1.6;
        c.group.position.set(
          c.baseX + Math.sin(progress * 48) * 0.08 * (1 - progress),
          c.baseY + lift,
          c.baseZ + Math.cos(progress * 44) * 0.08 * (1 - progress),
        );
        c.group.rotation.y += dt * (3.5 + progress * 18);
        c.group.rotation.z = Math.sin(progress * 20) * 0.18;
        if (progress < 0.72) {
          const pulse = 1 + Math.sin(progress * 32) * 0.06;
          c.group.scale.set(pulse, pulse + progress * 0.18, pulse);
        } else {
          if (!c.burstTriggered) {
            c.burstTriggered = true;
            _emitOrigin.set(c.baseX, c.baseY + c.hitHeight * 0.6 + 1.4, c.baseZ);
            this.spawnParticles(_emitOrigin, 'purple', 28, 7.2, 0.22, -1.6, 4.0, 1.05);
            this.spawnParticles(_emitOrigin, 'crit', 16, 6.0, 0.16, -2.0, 3.2, 0.9);
            this.spawnParticles(_emitOrigin, 'ash', 18, 4.5, 0.2, 1.5, 2.5, 1.1);
          }
          const tImplode = (progress - 0.72) / 0.28;
          const scXZ = Math.max(0.04, 1 - tImplode * 0.96);
          const scY = Math.max(0.04, (1 + tImplode * 0.65) * (1 - tImplode * 0.96));
          c.group.scale.set(scXZ, scY, scXZ);
        }
        for (const fm of c.flashMats) {
          fm.mat.emissive.copy(_flashMagic);
          fm.mat.emissiveIntensity = 0.6 + Math.sin(progress * 26) * 0.38;
        }
        c.particleTimer += dt;
        if (c.particleTimer >= 0.09) {
          c.particleTimer = 0;
          _emitOrigin.set(c.group.position.x, c.group.position.y + c.hitHeight * 0.5, c.group.position.z);
          this.spawnParticles(_emitOrigin, 'purple', 3, 2.2, 0.15, -2.8, 2.2, 0.65);
          this.spawnParticles(_emitOrigin, 'ash', 2, 1.6, 0.14, -1.8, 1.4, 0.6);
        }
      } else if (c.bossType === 'king_crab') {
        // King Crab: violent shake & rear up -> upside-down slam -> aqua & shell shatter
        const shake = (1 - progress) * Math.sin(progress * 54) * 0.18;
        if (progress < 0.52) {
          const p1 = progress / 0.52;
          c.group.rotation.x = -p1 * 0.42;
          c.group.rotation.z = shake;
          c.group.position.set(c.baseX + shake * 0.6, c.baseY + p1 * 0.55, c.baseZ);
          c.group.scale.set(1, 1, 1);
        } else {
          if (!c.burstTriggered) {
            c.burstTriggered = true;
            _emitOrigin.set(c.baseX, c.baseY + c.hitHeight * 0.55, c.baseZ);
            this.spawnParticles(_emitOrigin, 'aqua', 32, 7.6, 0.24, 11, 4.2, 1.0);
            this.spawnParticles(_emitOrigin, 'red', 14, 5.4, 0.18, 13, 3.0, 0.85);
            this.spawnParticles(_emitOrigin, 'smoke', 16, 4.2, 0.22, -1.5, 2.2, 0.95);
          }
          const p2 = (progress - 0.52) / 0.48;
          const flipT = Math.min(1, p2 * 2.2);
          c.group.rotation.x = -0.42 * (1 - flipT);
          c.group.rotation.z = flipT * Math.PI;
          const slamY = c.baseY + (1 - flipT) * 0.55 + flipT * 0.42 - Math.max(0, p2 - 0.55) * 0.65;
          c.group.position.set(c.baseX, slamY, c.baseZ);
          const shrink = Math.max(0.14, 1 - Math.max(0, p2 - 0.35) * 1.25);
          c.group.scale.set(shrink, shrink * 0.85, shrink);
        }
        for (const fm of c.flashMats) {
          fm.mat.emissive.copy(progress < 0.52 ? _flashCrit : _flashRed);
          fm.mat.emissiveIntensity = 0.45 + Math.sin(progress * 28) * 0.35;
        }
        c.particleTimer += dt;
        if (c.particleTimer >= 0.09) {
          c.particleTimer = 0;
          _emitOrigin.set(c.baseX, c.baseY + c.hitHeight * 0.5, c.baseZ);
          this.spawnParticles(_emitOrigin, 'aqua', 3, 3.2, 0.16, 9, 2.6, 0.6);
        }
      } else if (c.bossType === 'goblin_mother' || c.bossType === 'giant_octopus') {
        const isOcto = c.bossType === 'giant_octopus';
        if (progress < 0.6) {
          const p1 = progress / 0.6;
          const wobble = Math.sin(p1 * 48) * 0.18;
          const swell = 1 + p1 * 0.16 + Math.sin(p1 * 38) * 0.05;
          c.group.position.set(
            c.baseX + Math.sin(p1 * 62) * 0.12,
            c.baseY + Math.abs(Math.sin(p1 * 22)) * 0.32,
            c.baseZ + Math.cos(p1 * 56) * 0.12,
          );
          c.group.rotation.z = wobble;
          c.group.rotation.y = c.baseRotY + (isOcto ? p1 * 4.5 : Math.sin(p1 * 28) * 0.25);
          c.group.scale.set(swell, swell, swell);
        } else {
          if (!c.burstTriggered) {
            c.burstTriggered = true;
            _emitOrigin.set(c.baseX, c.baseY + c.hitHeight * 0.6, c.baseZ);
            if (isOcto) {
              this.spawnParticles(_emitOrigin, 'aqua', 32, 8.0, 0.24, 5, 4.4, 1.1);
              this.spawnParticles(_emitOrigin, 'purple', 24, 6.8, 0.22, 4, 3.8, 1.0);
              this.spawnParticles(_emitOrigin, 'ash', 18, 4.8, 0.24, 2, 2.6, 1.1);
            } else {
              this.spawnParticles(_emitOrigin, 'fire', 28, 7.5, 0.24, -2.5, 4.4, 1.05);
              this.spawnParticles(_emitOrigin, 'ember', 22, 8.2, 0.16, -2.0, 4.6, 0.95);
              this.spawnParticles(_emitOrigin, 'poison', 16, 5.5, 0.2, -1.4, 3.2, 0.95);
              this.spawnParticles(_emitOrigin, 'smoke', 18, 4.4, 0.26, -1.8, 2.4, 1.15);
            }
          }
          const p2 = (progress - 0.6) / 0.4;
          c.group.rotation.x = -p2 * 1.45;
          c.group.rotation.z = p2 * 0.85;
          c.group.position.set(
            c.baseX,
            c.baseY + Math.sin(p2 * Math.PI) * 0.9 - p2 * 0.25,
            c.baseZ,
          );
          const shrink = Math.max(0.12, 1 - p2 * 0.88);
          c.group.scale.set(shrink, shrink, shrink);
        }
        for (const fm of c.flashMats) {
          fm.mat.emissive.copy(isOcto ? _flashMagic : progress < 0.6 ? _flashFire : _flashPoison);
          fm.mat.emissiveIntensity = 0.55 + Math.sin(progress * 30) * 0.4;
        }
        c.particleTimer += dt;
        if (c.particleTimer >= 0.085) {
          c.particleTimer = 0;
          _emitOrigin.set(c.baseX, c.baseY + c.hitHeight * 0.55, c.baseZ);
          this.spawnParticles(_emitOrigin, isOcto ? 'aqua' : 'ember', 2, 2.8, 0.12, -2.5, 2.4, 0.55);
          this.spawnParticles(_emitOrigin, isOcto ? 'purple' : 'smoke', 2, 1.6, 0.18, -1.4, 1.5, 0.65);
        }
      } else {
        c.group.rotation.z = progress * (c.kind === 'sun' ? 1.45 : 1.35);
        c.group.position.y = c.baseY + Math.min(0.28, progress * 0.28);

        if (c.kind === 'sun') {
          const shrink = Math.max(0.18, 1 - progress * 0.75);
          c.group.scale.set(shrink, shrink, shrink);
          for (const fm of c.flashMats) {
            fm.mat.emissive.copy(_flashFire);
            fm.mat.emissiveIntensity = 0.75 + Math.sin(progress * 18) * 0.25;
          }
          c.particleTimer += dt;
          if (c.particleTimer >= 0.1) {
            c.particleTimer = 0;
            _emitOrigin.set(
              c.group.position.x,
              c.baseY + c.hitHeight * 0.35,
              c.group.position.z,
            );
            this.spawnParticles(_emitOrigin, 'fire', 2, 1.2, 0.13, -2.5, 1.8, 0.5);
            this.spawnParticles(_emitOrigin, 'ash', 2, 1.0, 0.12, -1.8, 1.4, 0.6);
          }
        } else {
          const shrink = Math.max(0.45, 1 - progress * 0.55);
          c.group.scale.set(shrink, shrink, shrink);
          for (const fm of c.flashMats) {
            fm.mat.emissive.copy(_flashRed);
            fm.mat.emissiveIntensity = (1 - progress) * 0.8;
          }
        }
      }
    }
    for (let i = this.bossBeams.length - 1; i >= 0; i--) {
      const b = this.bossBeams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.container.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bossBeams.splice(i, 1);
      } else {
        const frac = Math.max(0.05, b.life / b.maxLife);
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.92;
      }
    }

    for (let i = this.slashFxs.length - 1; i >= 0; i--) {
      const s = this.slashFxs[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.container.remove(s.group);
        if (this._slashPool.length < 32) {
          this._slashPool.push(s);
        } else {
          s.slashMat.dispose();
          s.ringMat.dispose();
        }
        this.slashFxs.splice(i, 1);
      } else {
        const prog = 1 - s.life / s.maxLife;
        s.slashMat.opacity = (1 - prog) * 0.95;
        const stretch = 1 + prog * (s.isCrit ? 0.85 : 0.5);
        s.group.scale.set(stretch, stretch, stretch);
        const ringScale = 1 + prog * 2.4;
        s.ringMesh.scale.set(ringScale, ringScale, ringScale);
        s.ringMat.opacity = (1 - prog) * 0.9;
      }
    }
  }

  public spawnMobFromEgg(type: MobType, pos: THREE.Vector3): MobActor {
    const isTundraWolf = type === 'wolf' && this.world.isTundraAt(pos.x, pos.z);
    const isLeader = (type === 'wolf' || type === 'coyote') && Math.random() < (isTundraWolf ? 0.25 : 0.1);
    const spawnPos = pos.clone();
    spawnPos.y += 0.15;
    const mob = this.spawnMob(type, spawnPos, nextMobId('egg'), isLeader, {
      isRoosting: type === 'bat' ? false : undefined,
      isPlayerSummoned: true,
    });
    const { hw, height } = this.getMobCollider(mob);
    this.resolveMobTerrainPushOut(mob.pos, hw, height);
    mob.group.position.copy(mob.pos);
    return mob;
  }

  public healLichesOnPlayerKill(attackerMobId?: string): boolean {
    let healed = false;
    let attackerSummonerId: string | undefined;
    if (attackerMobId) {
      const attacker = this.mobs.find((m) => m.id === attackerMobId);
      if (attacker) {
        attackerSummonerId = attacker.type === 'lich' ? attacker.id : attacker.summonerId;
      }
    }
    for (const m of this.mobs) {
      if (m.type !== 'lich' || m.hp <= 0) continue;
      if (
        (attackerSummonerId && m.id === attackerSummonerId) ||
        attackerMobId === m.id
      ) {
        m.hp = Math.min(m.maxHp, m.hp + 50);
        m.hurtFlash = 0.35;
        m.hurtKind = 'magic';
        _emitOrigin.set(m.pos.x, m.pos.y + 1.4, m.pos.z);
        this.spawnParticles(
          _emitOrigin,
          'purple',
          14,
          3.5,
          0.16,
          -2.0,
          2.2,
          0.7,
        );
        healed = true;
      }
    }
    return healed;
  }

  public spawnKingCrabBoss(pos: THREE.Vector3): MobActor {
    const bossPos = pos.clone();
    bossPos.y += 0.25;
    const boss = this.spawnMob('king_crab', bossPos, nextMobId('kingcrab'), true, {
      kingCrabHomePos: bossPos,
    });
    boss.kingCrabEmergeTimer = 2.4;
    boss.kingCrabEmergeDuration = 2.4;
    boss.group.position.set(bossPos.x, bossPos.y - 3.2, bossPos.z);
    if (boss.legs.length >= 7) {
      boss.legs[6].rotation.x = -1.1;
    }
    _emitOrigin.set(bossPos.x, bossPos.y + 0.5, bossPos.z);
    this.spawnParticles(_emitOrigin, 'ash', 18, 4.5, 0.18, 12, 3.6, 0.75);
    this.spawnParticles(_emitOrigin, 'ember', 10, 3.2, 0.14, 10, 2.8, 0.6);
    soundEngine.playMobAlert('king_crab');
    return boss;
  }

  public spawnGiantOctopusBoss(pos: THREE.Vector3): MobActor {
    const bossPos = pos.clone();
    bossPos.y = Math.min(WATER_LEVEL - 4.2, Math.max(bossPos.y, WATER_LEVEL - 14));
    const boss = this.spawnMob('giant_octopus', bossPos, nextMobId('octopus_boss'), true);
    _emitOrigin.set(bossPos.x, bossPos.y + 2.0, bossPos.z);
    this.spawnParticles(_emitOrigin, 'aqua', 24, 5.4, 0.22, 6, 3.8, 0.9);
    this.spawnParticles(_emitOrigin, 'purple', 18, 4.6, 0.18, 4, 3.2, 0.85);
    soundEngine.playMobAlert('giant_octopus');
    return boss;
  }

  public highlightMobsNear(origin: THREE.Vector3, radius: number, duration = 1.5): void {
    const rSq = radius * radius;
    for (const m of this.mobs) {
      if (m.hp <= 0 || m.isBurrowed) continue;
      if (m.pos.distanceToSquared(origin) <= rSq) {
        m.highlightTimer = Math.max(m.highlightTimer ?? 0, duration);
      }
    }
  }

  public applySeaVortexTick(
    center: THREE.Vector3,
    radius: number,
    dps: number,
    dt: number,
    isPlayerCreative = false,
    onKill?: (mobName: string, drops: MobDrop[], silver: number, hitCenter: THREE.Vector3) => void,
  ): void {
    const dmg = dps * dt;
    const snap = [...this.mobs];
    for (const mob of snap) {
      if (mob.hp <= 0 || mob.isBurrowed || mob.isMounted) continue;
      const dist = Math.hypot(mob.pos.x - center.x, mob.pos.z - center.z);
      if (dist > radius || Math.abs(mob.pos.y - center.y) > radius + 2.0) continue;

      if (
        dist > 0.35 &&
        mob.type !== 'lich' &&
        mob.type !== 'lich_hand' &&
        mob.type !== 'king_crab' &&
        mob.type !== 'goblin_mother' &&
        mob.type !== 'giant_octopus' &&
        !(mob.type === 'giant_clam' && (mob.clamClosedTimer ?? 0) > 0)
      ) {
        const pullFactor = Math.min(1, dt * 6.5);
        const nx = (center.x - mob.pos.x) / dist;
        const nz = (center.z - mob.pos.z) / dist;
        mob.pos.x += nx * Math.min(dist - 0.3, 4.8 * dt) * pullFactor;
        mob.pos.z += nz * Math.min(dist - 0.3, 4.8 * dt) * pullFactor;
        mob.vel.x += nx * 12 * dt;
        mob.vel.z += nz * 12 * dt;
      }

      if (dmg > 0) {
        if (mob.type === 'giant_clam' && (mob.clamClosedTimer ?? 0) > 0) {
          mob.hp -= dmg * 0.1;
        } else {
          mob.hp -= dmg;
        }
        mob.hurtFlash = Math.max(mob.hurtFlash, 0.18);
        mob.hurtKind = 'magic';
        if (mob.type === 'giant_clam' && mob.hp > 0) {
          mob.clamClosedTimer = 5.0;
          mob.clamMouthOpen = false;
          mob.vel.set(0, 0, 0);
        }
        if (mob.hp <= 0) {
          const hitCenter = new THREE.Vector3(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
          const drops = this.rollDrops(mob);
          const xp = rollMobXp(mob.type, mob.isLeader);
          const silver = rollMobSilver(mob.type);
          if (xp > 0) this.spawnXpOrbs(hitCenter, xp);
          const idx = this.mobs.indexOf(mob);
          if (idx !== -1 && !this.isUpdating) {
            this.startCorpseDeath(mob, 'damage');
            this.mobs.splice(idx, 1);
          } else {
            this.deferredDeadMobs.add(mob.id);
          }
          onKill?.(mob.name, drops, silver, hitCenter);
        } else if (!isPlayerCreative && MOB_TEMPERAMENT[mob.type] !== 'peaceful') {
          mob.provoked = true;
          mob.aggressive = true;
        }
      }
    }
  }

  public applyWindBlastKnockback(center: THREE.Vector3, radius: number, pushBlocks = 4): void {
    const clampLim = WORLD_BOUND_LIMIT - 2;
    for (const mob of this.mobs) {
      if (mob.hp <= 0 || mob.isBurrowed || mob.isMounted) continue;
      const dx = mob.pos.x - center.x;
      const dz = mob.pos.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius || Math.abs(mob.pos.y - center.y) > radius + 2.2) continue;
      const nx = dist > 0.05 ? dx / dist : Math.cos(mob.wanderAngle);
      const nz = dist > 0.05 ? dz / dist : Math.sin(mob.wanderAngle);
      const scale =
        mob.type === 'lich' || mob.type === 'king_crab' || mob.type === 'goblin_mother' || mob.type === 'giant_octopus'
          ? 0.25
          : 1.0;
      const { hw, height } = this.getMobCollider(mob);
      const stepDist = pushBlocks * scale;
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const tx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + (nx * stepDist) / steps));
        const tz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + (nz * stepDist) / steps));
        if (!this.collidesWorldAndBuildings(tx, mob.pos.y + 0.08, tz, hw, height).blocked) {
          mob.pos.x = tx;
          mob.pos.z = tz;
        } else {
          break;
        }
      }
      mob.vel.x += nx * 10.5 * scale;
      mob.vel.z += nz * 10.5 * scale;
      mob.vel.y = Math.max(mob.vel.y, 4.8 * scale);
      mob.group.position.copy(mob.pos);
    }
  }

  public dischargePearlNecklace(
    origin: THREE.Vector3,
    damage: number,
    isPlayerCreative = false,
    maxRadius = 32,
  ): {
    hit: boolean;
    mobId?: string;
    mobType?: MobType;
    mobName?: string;
    damage: number;
    killed: boolean;
    drops: MobDrop[];
    silver: number;
    hitCenter?: THREE.Vector3;
  } {
    if (damage <= 0) {
      return { hit: false, damage: 0, killed: false, drops: [], silver: 0 };
    }
    let nearest: MobActor | null = null;
    let bestDistSq = maxRadius * maxRadius;
    for (const mob of this.mobs) {
      if (
        mob.hp <= 0 ||
        this.deferredDeadMobs.has(mob.id) ||
        mob.isDownedPile ||
        mob.isBurrowed ||
        mob.isMounted ||
        (mob.kingCrabEmergeTimer ?? 0) > 0 ||
        mob.type === 'goblin_helper' ||
        mob.type === 'fish' ||
        mob.tamed
      ) {
        continue;
      }
      const cx = mob.pos.x - origin.x;
      const cy = mob.pos.y + mob.hitBoxHalf.y - (origin.y + 0.9);
      const cz = mob.pos.z - origin.z;
      const dSq = cx * cx + cy * cy + cz * cz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        nearest = mob;
      }
    }
    if (!nearest) {
      return { hit: false, damage: 0, killed: false, drops: [], silver: 0 };
    }
    const targetCenter = new THREE.Vector3(
      nearest.pos.x,
      nearest.pos.y + nearest.hitBoxHalf.y,
      nearest.pos.z,
    );
    const steps = 8;
    const startPt = new THREE.Vector3(origin.x, origin.y + 1.15, origin.z);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const pt = new THREE.Vector3().lerpVectors(startPt, targetCenter, t);
      this.spawnParticles(pt, i % 2 === 0 ? 'aqua' : 'crit', 2, 1.4, 0.13, 0.5, 0.4, 0.45);
    }
    this.spawnParticles(targetCenter, 'aqua', 16, 4.8, 0.15, 6, 2.2, 0.6);
    const dmgVal = Number(damage.toFixed(1));
    const res = this.damageMob(
      nearest.id,
      dmgVal,
      origin,
      true,
      false,
      isPlayerCreative,
      true,
    );
    return {
      hit: true,
      mobId: nearest.id,
      mobType: nearest.type,
      mobName: res.mobName || nearest.name,
      damage: dmgVal,
      killed: res.killed,
      drops: res.drops,
      silver: res.silver,
      hitCenter: res.hitCenter,
    };
  }

  public getActiveOctopusVortexPullAt(
    pos: THREE.Vector3,
    outPull: THREE.Vector3,
  ): { pulling: boolean; bossPos?: THREE.Vector3; bossName?: string; closeDmgPerSec: number } {
    outPull.set(0, 0, 0);
    for (const m of this.mobs) {
      if (m.type !== 'giant_octopus' || m.hp <= 0 || (m.octopusVortexActiveTimer ?? 0) <= 0) continue;
      const dx = m.pos.x - pos.x;
      const dy = m.pos.y + 1.4 - pos.y;
      const dz = m.pos.z - pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d <= 24) {
        const horiz = Math.hypot(dx, dz);
        if (horiz > 0.3) {
          const pullStrength = 8.4 + Math.max(0, 1 - d / 24) * 3.8;
          outPull.x = (dx / horiz) * pullStrength - (dz / horiz) * pullStrength * 0.35;
          outPull.z = (dz / horiz) * pullStrength + (dx / horiz) * pullStrength * 0.35;
        }
        outPull.y = Math.max(-3.5, Math.min(3.5, dy * 1.4));
        return {
          pulling: true,
          bossPos: m.pos,
          bossName: m.name,
          closeDmgPerSec: d <= 4.8 ? 10 : 0,
        };
      }
    }
    return { pulling: false, closeDmgPerSec: 0 };
  }

  public hasActiveInkPuddleNear(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 4.6): boolean {
    for (const p of this.inkPuddles) {
      if (p.life <= 0) continue;
      _tmpVec1.copy(p.pos).sub(origin);
      const dist = _tmpVec1.length();
      if (dist <= maxDist) {
        if (dist < 2.2) return true;
        _tmpVec1.divideScalar(dist);
        if (_tmpVec1.dot(dir) > 0.72) return true;
      }
    }
    return false;
  }

  public scoopInkPuddleAt(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 4.6): boolean {
    let bestIdx = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.inkPuddles.length; i++) {
      const p = this.inkPuddles[i];
      if (p.life <= 0) continue;
      _tmpVec1.copy(p.pos).sub(origin);
      const dist = _tmpVec1.length();
      if (dist <= bestD) {
        if (dist >= 2.2) {
          _tmpVec1.divideScalar(dist);
          if (_tmpVec1.dot(dir) <= 0.72) continue;
        }
        bestD = dist;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return false;
    const picked = this.inkPuddles[bestIdx];
    this.container.remove(picked.mesh);
    picked.mesh.geometry.dispose();
    picked.mat.dispose();
    this.inkPuddles.splice(bestIdx, 1);
    soundEngine.playBucketFill(true);
    return true;
  }

  public throwInkFlask(origin: THREE.Vector3, dir: THREE.Vector3, isPlayer = true) {
    const normDir = dir.clone().normalize();
    const startPos = origin.clone().addScaledVector(normDir, 0.5);
    const mat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const mesh = new THREE.Mesh(getBoxGeo(0.22, 0.24, 0.22), mat);
    mesh.position.copy(startPos);
    this.container.add(mesh);
    this.inkProjectiles.push({
      pos: startPos,
      vel: normDir.multiplyScalar(15.5).add(new THREE.Vector3(0, 2.2, 0)),
      life: 3.5,
      isPlayer,
      mesh,
    });
    soundEngine.playAttackSwing();
  }

  public getActiveWhirlpoolPullAt(pos: THREE.Vector3, outPull: THREE.Vector3): boolean {
    outPull.set(0, 0, 0);
    let active = false;
    for (const w of this.whirlpools) {
      if (w.life <= 0) continue;
      const dx = w.pos.x - pos.x;
      const dz = w.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= w.radius && pos.y <= WATER_LEVEL + 1.2) {
        const strength = (1 - d / w.radius) * 7.2 + 2.2;
        if (d > 0.2) {
          // Swirl inward and tangential
          outPull.x += (dx / d) * strength - (dz / d) * strength * 0.45;
          outPull.z += (dz / d) * strength + (dx / d) * strength * 0.45;
        }
        outPull.y -= 3.8 * (1 - d / (w.radius * 1.15));
        active = true;
      }
    }
    return active;
  }

  public activateGoblinMotherByTown(townId: string): boolean {
    let activated = false;
    for (const m of this.mobs) {
      if (m.type === 'goblin_mother' && m.motherTownId === townId && m.hp > 0) {
        if (!m.motherActive) {
          m.motherActive = true;
          m.provoked = true;
          m.motherSummonTimer = 1.4;
          m.motherDynamiteTimer = 5.0;
          soundEngine.playMobAlert('goblin_elder');
        }
        activated = true;
      }
    }
    return activated;
  }

  public spawnHelperGoblins(origin: THREE.Vector3, forwardDir: THREE.Vector3): number {
    let spawned = 0;
    const rightX = -forwardDir.z;
    const rightZ = forwardDir.x;
    const lenR = Math.hypot(rightX, rightZ) || 1;
    const rx = rightX / lenR;
    const rz = rightZ / lenR;
    const offsets = [-1.45, 1.45];
    for (const off of offsets) {
      const sx = origin.x + forwardDir.x * 1.85 + rx * off;
      const sz = origin.z + forwardDir.z * 1.85 + rz * off;
      const sy = this.findGroundUnder(sx, origin.y + 3.0, sz, 0.34);
      const pt = new THREE.Vector3(sx, sy, sz);
      this.spawnMob('goblin_helper', pt, nextMobId('helper'), false, {
        initialYaw: Math.atan2(forwardDir.x, forwardDir.z),
        isPlayerSummoned: true,
      });
      _emitOrigin.set(pt.x, pt.y + 0.65, pt.z);
      this.spawnParticles(_emitOrigin, 'poison', 7, 2.4, 0.14, -1.2, 1.8, 0.55);
      spawned++;
    }
    soundEngine.playBossAttack('summon');
    return spawned;
  }

  private scatterMotherSummons(motherId: string) {
    for (const m of this.mobs) {
      if (m.summonerId === motherId && m.isMotherSummoned && m.hp > 0) {
        m.scatterFleeTimer = 8.0;
        m.aggressive = false;
        m.provoked = false;
        m.targetMobId = null;
        m.respawnGrace = 20;
      }
    }
    for (let i = this.pendingGoblinSummons.length - 1; i >= 0; i--) {
      const ps = this.pendingGoblinSummons[i];
      if (ps.summonerId === motherId) {
        this.container.remove(ps.smokeGroup);
        for (const sm of ps.smokeMats) sm.dispose();
        this.pendingGoblinSummons.splice(i, 1);
      }
    }
  }

  private queueGoblinSummon(
    type: MobType,
    pos: THREE.Vector3,
    summoner: MobActor,
  ) {
    const dimW = type === 'orc' ? 1.25 : type === 'goblin_guard' ? 0.85 : 0.72;
    const dimH = type === 'orc' ? 2.35 : type === 'goblin_guard' ? 1.38 : 1.16;
    const smokeGroup = new THREE.Group();
    smokeGroup.position.set(pos.x, pos.y, pos.z);
    const smokeMats: THREE.MeshBasicMaterial[] = [];
    for (let k = 0; k < 3; k++) {
      const sm = new THREE.MeshBasicMaterial({
        color: k === 1 ? 0x2f5a2a : 0x3b6e34,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const puff = new THREE.Mesh(
        getBoxGeo(dimW * (0.95 - k * 0.12), dimH * (0.48 + k * 0.18), dimW * (0.95 - k * 0.12)),
        sm,
      );
      puff.position.set(
        (k - 1) * dimW * 0.12,
        dimH * (0.3 + k * 0.24),
        (1 - k) * dimW * 0.08,
      );
      smokeGroup.add(puff);
      smokeMats.push(sm);
    }
    this.container.add(smokeGroup);
    this.pendingGoblinSummons.push({
      type,
      pos: pos.clone(),
      packId: summoner.packId,
      summonerId: summoner.id,
      campId: summoner.campId,
      campCenter: summoner.campCenter,
      delay: 0.72,
      smokeGroup,
      smokeMats,
    });
  }

  public getNearestBossHud(playerPos: THREE.Vector3): BossHudInfo | null {
    let best: MobActor | null = null;
    let bestD2 = 72 * 72;
    for (const m of this.mobs) {
      if (
        (m.type !== 'lich' &&
          m.type !== 'king_crab' &&
          m.type !== 'giant_octopus' &&
          !(m.type === 'goblin_mother' && m.motherActive)) ||
        m.hp <= 0
      ) {
        continue;
      }
      const d2 = m.pos.distanceToSquared(playerPos);
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = m;
      }
    }
    if (!best) return null;
    if (best.type === 'giant_octopus') {
      const stage: 1 | 2 | 3 | 4 | 5 =
        best.hp > 600 ? 1 : best.hp > 450 ? 2 : best.hp > 300 ? 3 : best.hp > 150 ? 4 : 5;
      let octoMinions = 0;
      for (const m of this.mobs) {
        if ((m.type === 'baby_octopus' || m.type === 'knight_octopus') && m.summonerId === best.id && m.hp > 0) {
          octoMinions++;
        }
      }
      return {
        id: best.id,
        bossType: 'giant_octopus',
        name: best.name,
        hp: best.hp,
        maxHp: best.maxHp,
        stage,
        handsCount: octoMinions,
      };
    }
    if (best.type === 'king_crab') {
      return {
        id: best.id,
        bossType: 'king_crab',
        name: best.name,
        hp: best.hp,
        maxHp: best.maxHp,
        stage: best.kingCrabStage ?? 1,
        handsCount: this.whirlpools.length,
      };
    }
    if (best.type === 'goblin_mother') {
      const pct = best.hp / Math.max(1, best.maxHp);
      const stage: 1 | 2 | 3 = pct > 0.66 ? 1 : pct > 0.33 ? 2 : 3;
      let summonsAlive = 0;
      for (const m of this.mobs) {
        if (m.summonerId === best.id && m.isMotherSummoned && m.hp > 0) {
          summonsAlive++;
        }
      }
      return {
        id: best.id,
        bossType: 'goblin_mother',
        name: best.name,
        hp: best.hp,
        maxHp: best.maxHp,
        stage,
        handsCount: summonsAlive,
      };
    }
    const pct = best.hp / best.maxHp;
    const stage: 1 | 2 | 3 | 4 =
      pct > 0.75 ? 1 : pct > 0.5 ? 2 : pct > 0.25 ? 3 : 4;
    let handsCount = 0;
    for (const m of this.mobs) {
      if (m.type === 'lich_hand' && m.summonerId === best.id && m.hp > 0) {
        handsCount++;
      }
    }
    return {
      id: best.id,
      bossType: 'lich',
      name: best.name,
      hp: best.hp,
      maxHp: best.maxHp,
      stage,
      handsCount,
    };
  }

  private spawnInitialWildlife() {
    const sx = this.world.spawnPoint.x;
    const sz = this.world.spawnPoint.z;

    const rabbitSpots = [
      [sx - 18, sz + 14],
      [sx + 20, sz + 16],
      [sx - 34, sz - 24],
      [sx + 38, sz - 22],
      [sx - 44, sz + 38],
      [sx + 48, sz + 36],
    ];
    for (const [rx, rz] of rabbitSpots) {
      const packId = nextMobId('rpack');
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const pt = this.tryRandomDrySurfacePoint(rx, rz, 6);
        if (pt && !this.world.isInfectedAt(pt.x, pt.z) && !this.world.isWastelandAt(pt.x, pt.z)) {
          this.trySpawnNaturalMob('rabbit', pt, packId);
        }
      }
    }

    const boarSpots = [
      [sx - 26, sz + 26],
      [sx + 28, sz + 28],
      [sx - 42, sz - 36],
      [sx + 44, sz - 32],
    ];
    for (const [bx, bz] of boarSpots) {
      const packId = nextMobId('bpack');
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const pt = this.tryRandomDrySurfacePoint(bx, bz, 6);
        if (pt && !this.world.isInfectedAt(pt.x, pt.z)) {
          this.trySpawnNaturalMob('boar', pt, packId);
        }
      }
    }

    const wolfSpots = [
      [sx + 36, sz - 28],
      [sx - 36, sz + 42],
      [sx + 48, sz + 46],
    ];
    for (const [wx, wz] of wolfSpots) {
      const packId = nextMobId('wpack');
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const pt = this.tryRandomDrySurfacePoint(wx, wz, 6);
        if (pt && !this.world.isInfectedAt(pt.x, pt.z) && !this.world.isWastelandAt(pt.x, pt.z)) {
          this.trySpawnNaturalMob('wolf', pt, packId, i === 0);
        }
      }
    }

    for (let i = 0; i < Math.min(4, this.world.caveSites.length); i++) {
      const cavePos = this.world.caveSites[i];
      const pt = this.tryRandomDrySurfacePoint(cavePos.x - 10, cavePos.z + 6, 6);
      if (pt && !this.world.isInfectedAt(pt.x, pt.z) && !this.world.isWastelandAt(pt.x, pt.z)) {
        this.trySpawnNaturalMob('bear', pt, nextMobId('bear'));
      }
    }

    for (let i = 0; i < 2; i++) {
      const goblinSpot = this.world.findDeepCavePoint(this.world.spawnPoint, 10, 62, 144);
      if (goblinSpot) {
        this.trySpawnNaturalMob('prospector_goblin', goblinSpot, nextMobId('prosp'));
      }
    }
    for (let i = 0; i < 10; i++) {
      const batSpot = this.world.findCaveCeilingRoost(this.world.spawnPoint, 8, 72, 158);
      if (batSpot) {
        this.trySpawnNaturalMob('bat', batSpot, nextMobId('bat'), false, { isRoosting: true });
      }
    }
    for (let i = 0; i < 4; i++) {
      const crabSpot = this.world.findBeachPoint(this.world.spawnPoint, 10, 56);
      if (crabSpot) {
        this.trySpawnNaturalMob('crab', crabSpot, nextMobId('crab'));
      }
    }
    for (let i = 0; i < 6; i++) {
      const fishSpot = this.world.findWaterSwimPoint(this.world.spawnPoint, 6, 48, true);
      if (fishSpot) {
        this.trySpawnNaturalMob('fish', fishSpot, nextMobId('fish'));
      }
    }
  }

  public forgetPlayerAggro() {
    for (const mob of this.mobs) {
      if (
        mob.type === 'boar' ||
        mob.type === 'wolf' ||
        mob.type === 'coyote' ||
        mob.type === 'solifuge' ||
        mob.type === 'camel' ||
        mob.type === 'jerboa' ||
        mob.type === 'irradiated_boar'
      ) {
        mob.provoked = false;
        mob.aggressive = false;
        mob.respawnGrace = 12.0;
      } else if (this.isNightMob(mob.type)) {
        mob.respawnGrace = 6.0;
      }
    }
  }

  public damageMob(
    mobId: string,
    amount: number,
    attackerPos: THREE.Vector3,
    isPlayerAttack = true,
    deferRemoval = false,
    isPlayerCreative = false,
    isCrit = false,
    attackerMobId?: string,
    weaponHasPoison = false,
  ): {
    killed: boolean;
    drops: MobDrop[];
    mobName: string;
    xp: number;
    silver: number;
    hitCenter: THREE.Vector3;
  } {
    const idx = this.mobs.findIndex((m) => m.id === mobId);
    if (idx === -1) {
      return {
        killed: false,
        drops: [],
        mobName: '',
        xp: 0,
        silver: 0,
        hitCenter: new THREE.Vector3(),
      };
    }
    const mob = this.mobs[idx];
    const hitCenter = new THREE.Vector3(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);

    if (
      mob.hp <= 0 ||
      this.deferredDeadMobs.has(mob.id) ||
      mob.isDownedPile ||
      mob.isBurrowed ||
      (mob.kingCrabEmergeTimer ?? 0) > 0
    ) {
      return {
        killed: false,
        drops: [],
        mobName: mob.name,
        xp: 0,
        silver: 0,
        hitCenter,
      };
    }

    if (mob.type === 'giant_clam' && (mob.clamClosedTimer ?? 0) > 0) {
      amount = Number((amount * 0.1).toFixed(2));
    }

    if (this.isRemoteClient && isPlayerAttack) {
      mob.hurtFlash = isCrit ? 0.34 : 0.28;
      mob.hurtKind = isCrit ? 'crit' : 'damage';
      this.spawnSlashFx(hitCenter, attackerPos, isCrit);
      this.spawnParticles(
        hitCenter,
        isCrit ? 'crit' : 'ember',
        isCrit ? 10 : 6,
        isCrit ? 5.2 : 3.8,
        isCrit ? 0.11 : 0.085,
        10,
        2.3,
        0.42,
      );
      this.spawnParticles(
        hitCenter,
        'red',
        isCrit ? 12 : 8,
        isCrit ? 4.4 : 3.5,
        0.11,
        15,
        2.2,
        0.46,
      );
      _tmpDir.copy(mob.pos).sub(attackerPos);
      _tmpDir.y = 0;
      if (_tmpDir.lengthSq() > 0.001) _tmpDir.normalize();
      else _tmpDir.set(0, 0, 1);
      this.onRemoteMobHit?.({
        mobId,
        damage: amount,
        isCrit,
        dirX: Number(_tmpDir.x.toFixed(3)),
        dirZ: Number(_tmpDir.z.toFixed(3)),
        weaponHasPoison,
        deathProc: amount >= mob.hp + 50,
      });
      return { killed: false, drops: [], mobName: mob.name, xp: 0, silver: 0, hitCenter };
    }

    mob.hp -= amount;
    mob.hurtFlash = isCrit ? 0.34 : 0.28;
    mob.hurtKind = isCrit ? 'crit' : 'damage';
    if (mob.type === 'giant_clam' && amount > 0 && mob.hp > 0) {
      mob.clamClosedTimer = 5.0;
      mob.clamMouthOpen = false;
      mob.clamBurstTimer = 0;
      mob.vel.set(0, 0, 0);
      if (mob.legs.length >= 1) mob.legs[0].rotation.x = 0;
    }
    if (
      weaponHasPoison &&
      isPlayerAttack &&
      mob.hp > 0 &&
      !this.isUndeadMob(mob.type) &&
      Math.random() < 0.2
    ) {
      mob.poisonTimer = 5.0;
      mob.poisonDps = Math.max(mob.poisonDps, 2.0);
      mob.hurtKind = 'poison';
      this.spawnParticles(hitCenter, 'poison', 6, 2.0, 0.1, 4, 1.4, 0.45);
    }
    if (mob.type === 'lich') {
      mob.lichNoDamageTimer = 0;
    }

    if (mob.type === 'squid' && (mob.squidInkCooldown ?? 0) <= 0) {
      mob.squidInkCooldown = 4.5;
      this.spawnInkPuddle(mob.pos);
    }

    if (isPlayerAttack) {
      this.spawnSlashFx(hitCenter, attackerPos, isCrit);
      this.spawnParticles(
        hitCenter,
        isCrit ? 'crit' : 'ember',
        isCrit ? 10 : 6,
        isCrit ? 5.2 : 3.8,
        isCrit ? 0.11 : 0.085,
        10,
        2.3,
        0.42,
      );
    }
    this.spawnParticles(
      hitCenter,
      'red',
      isCrit ? 12 : 8,
      isCrit ? 4.4 : 3.5,
      0.11,
      15,
      2.2,
      0.46,
    );

    if (isPlayerAttack && mob.type === 'bat' && mob.isRoosting) {
      mob.isRoosting = false;
      mob.vel.y = -2.2;
      soundEngine.playMobAlert('bat');
    }

    const wasProvoked = mob.provoked;
    if (isPlayerAttack && !isPlayerCreative) {
      mob.provoked = true;
      mob.respawnGrace = 0;
      if (mob.type === 'goblin_mother' && !mob.motherActive) {
        mob.motherActive = true;
        mob.motherSummonTimer = 1.2;
        mob.motherDynamiteTimer = 5.0;
      }
      if (mob.type === 'bat') {
        mob.isRoosting = false;
      }
      if (mob.type !== 'rabbit' && mob.type !== 'crab' && mob.type !== 'fish' && mob.type !== 'fox') {
        mob.aggressive = true;
      }
    } else if (!isPlayerAttack && attackerMobId && attackerMobId !== mob.id && mob.hp > 0) {
      mob.targetMobId = attackerMobId;
      if (mob.type === 'bat') {
        mob.isRoosting = false;
      }
      if (mob.type !== 'rabbit' && mob.type !== 'crab' && mob.type !== 'fish' && mob.type !== 'fox') {
        mob.provoked = true;
        mob.aggressive = true;
      }
    }

    _tmpDir.copy(mob.pos).sub(attackerPos);
    _tmpDir.y = 0;
    if (
      _tmpDir.lengthSq() > 0.001 &&
      mob.type !== 'lich' &&
      mob.type !== 'lich_hand' &&
      mob.type !== 'king_crab' &&
      mob.type !== 'goblin_mother' &&
      mob.type !== 'giant_octopus' &&
      !(mob.type === 'giant_clam' && (mob.clamClosedTimer ?? 0) > 0)
    ) {
      _tmpDir.normalize();
      const baseKb =
        mob.type === 'orc' || mob.type === 'bear' || mob.type === 'brown_bear' || mob.type === 'camel' || mob.type === 'shark'
          ? 3.4
          : 5.2;
      const kb = baseKb * (isCrit ? 1.38 : 1.0);
      mob.vel.x += _tmpDir.x * kb;
      mob.vel.z += _tmpDir.z * kb;
      mob.vel.y = Math.max(mob.vel.y, 3.4 * (isCrit ? 1.18 : 1.0));
    }

    if (
      isPlayerAttack &&
      !isPlayerCreative &&
      (mob.type === 'boar' || mob.type === 'irradiated_boar' || mob.type === 'wolf' || mob.type === 'coyote')
    ) {
      for (const ally of this.mobs) {
        if (ally.packId === mob.packId && ally.id !== mob.id) {
          ally.provoked = true;
          ally.aggressive = true;
          ally.respawnGrace = 0;
        }
      }
    }

    if (mob.type === 'solifuge' && mob.hp > 0 && mob.hp <= 6 && !mob.isBurrowed) {
      mob.isBurrowed = true;
      mob.group.visible = false;
      mob.vel.set(0, 0, 0);
      this.spawnParticles(hitCenter, 'ash', 10, 2.5, 0.14, 12, 2.2, 0.5);
    }

    if (mob.hp <= 0) {
      if (mob.type === 'skeleton_prospector' && !mob.revivedOnce) {
        mob.isDownedPile = true;
        mob.hp = 1;
        mob.vel.set(0, 0, 0);
        mob.group.rotation.x = Math.PI * 0.48;
        mob.group.scale.y = 0.34;
        if (isPlayerAttack || mob.pos.distanceToSquared(attackerPos) < 900) {
          soundEngine.playMobDeath(mob.type);
        }
        this.spawnParticles(hitCenter, 'ash', 10, 2.2, 0.12, 8, 1.4, 0.55);
        return { killed: false, drops: [], mobName: mob.name, xp: 0, silver: 0, hitCenter };
      }
      if (isPlayerAttack || mob.pos.distanceToSquared(attackerPos) < 900) {
        (mob as MobActor & { deathSoundPlayed?: boolean }).deathSoundPlayed = true;
        if (
          mob.type === 'lich' ||
          mob.type === 'king_crab' ||
          mob.type === 'goblin_mother' ||
          mob.type === 'giant_octopus'
        ) {
          soundEngine.playBossDeath(mob.type);
        } else {
          soundEngine.playMobDeath(mob.type);
        }
      }
    } else if (isPlayerAttack || mob.pos.distanceToSquared(attackerPos) < 625) {
      if (isPlayerAttack && !wasProvoked && mob.provoked) {
        soundEngine.playMobAlert(mob.type);
      } else {
        soundEngine.playMobHurt(mob.type);
      }
    }

    if (mob.hp <= 0) {
      const drops = this.rollDrops(mob);
      const xp = rollMobXp(mob.type, mob.isLeader);
      const silver = rollMobSilver(mob.type);
      if (xp > 0) {
        this.spawnXpOrbs(hitCenter, xp);
      }
      if (!deferRemoval && !this.isUpdating) {
        if (mob.type === 'lich') {
          this.removeHandsForLich(mob.id);
        } else if (mob.type === 'goblin_mother') {
          this.scatterMotherSummons(mob.id);
        }
        this.startCorpseDeath(mob, 'damage');
        this.mobs.splice(idx, 1);
      } else if (this.isUpdating) {
        this.deferredDeadMobs.add(mob.id);
      }
      return { killed: true, drops, mobName: mob.name, xp: 0, silver, hitCenter };
    }

    return { killed: false, drops: [], mobName: mob.name, xp: 0, silver: 0, hitCenter };
  }

  public killMobsByCommand(filterRaw: string): {
    killed: number;
    label: string;
    ok: boolean;
  } {
    const raw = filterRaw.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const norm =
      raw === 'peacfeful'
        ? 'peaceful'
        : raw === 'agressive'
        ? 'aggressive'
        : raw;

    let label = '';
    let predicate: ((m: MobActor) => boolean) | null = null;

    if (norm === 'all' || norm === 'mobs') {
      label = 'всех мобов';
      predicate = () => true;
    } else if (norm === 'peaceful') {
      label = 'мирных мобов';
      predicate = (m) => MOB_TEMPERAMENT[m.type] === 'peaceful';
    } else if (norm === 'neutral') {
      label = 'нейтральных мобов';
      predicate = (m) => MOB_TEMPERAMENT[m.type] === 'neutral';
    } else if (norm === 'aggressive') {
      label = 'агрессивных мобов';
      predicate = (m) => MOB_TEMPERAMENT[m.type] === 'aggressive';
    } else if (norm in MOB_TEMPERAMENT) {
      label = norm;
      predicate = (m) => m.type === norm;
    }

    if (!predicate) {
      return { killed: 0, label: filterRaw, ok: false };
    }

    let killed = 0;
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!predicate(m)) continue;
      if (m.type === 'lich') {
        this.removeHandsForLich(m.id);
      } else if (m.type === 'goblin_mother') {
        this.scatterMotherSummons(m.id);
      }
      this.startCorpseDeath(m, 'damage', true);
      this.mobs.splice(i, 1);
      killed++;
    }

    return { killed, label, ok: true };
  }

  public damageAllMobs(amount: number): {
    damaged: number;
    killed: number;
  } {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { damaged: 0, killed: 0 };
    }
    let damaged = 0;
    let killed = 0;
    const snapshot = [...this.mobs];
    for (const mob of snapshot) {
      if (
        mob.hp <= 0 ||
        this.deferredDeadMobs.has(mob.id) ||
        mob.isDownedPile ||
        mob.isBurrowed ||
        (mob.kingCrabEmergeTimer ?? 0) > 0
      ) {
        continue;
      }
      damaged++;
      const res = this.damageMob(mob.id, amount, mob.pos, false, false, false, false);
      if (res.killed) killed++;
    }
    return { damaged, killed };
  }

  public damageMobsInRadius(
    center: THREE.Vector3,
    radius: number,
    minDmg: number,
    maxDmg: number,
    isPlayerCreative = false,
  ): {
    damagedCount: number;
    killedNames: string[];
    drops: MobDrop[];
    silver: number;
  } {
    const targets: { id: string; dmg: number }[] = [];
    for (const mob of this.mobs) {
      if (
        mob.hp <= 0 ||
        this.deferredDeadMobs.has(mob.id) ||
        mob.isDownedPile ||
        mob.isBurrowed ||
        (mob.kingCrabEmergeTimer ?? 0) > 0
      ) {
        continue;
      }
      const cy = mob.pos.y + mob.hitBoxHalf.y;
      const dx = mob.pos.x - center.x;
      const dy = cy - center.y;
      const dz = mob.pos.z - center.z;
      const dist = Math.hypot(dx, dy, dz);
      const effDist = Math.max(0, dist - Math.max(mob.hitBoxHalf.x, mob.hitBoxHalf.z));
      if (effDist > radius) continue;
      const t = 1 - Math.max(0, Math.min(1, effDist / Math.max(0.01, radius)));
      const dmg = Math.max(minDmg, Math.min(maxDmg, Math.round(minDmg + (maxDmg - minDmg) * t)));
      targets.push({ id: mob.id, dmg });
    }

    let damagedCount = 0;
    const killedNames: string[] = [];
    const drops: MobDrop[] = [];
    let silver = 0;
    for (const t of targets) {
      const res = this.damageMob(t.id, t.dmg, center, true, false, isPlayerCreative, false);
      if (res.mobName) damagedCount++;
      if (res.killed) {
        killedNames.push(res.mobName);
        drops.push(...res.drops);
        silver += res.silver;
      }
    }
    return { damagedCount, killedNames, drops, silver };
  }

  private removeHandsForLich(lichId: string) {
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const h = this.mobs[i];
      if (h.type === 'lich_hand' && h.summonerId === lichId) {
        this.startCorpseDeath(h, 'damage');
        this.mobs.splice(i, 1);
      }
    }
  }

  private rollDrops(mob: MobActor): MobDrop[] {
    if (
      mob.isSummoned ||
      mob.type === 'lich_hand' ||
      mob.type === 'prospector_goblin' ||
      mob.type === 'goblin_peasant' ||
      mob.type === 'goblin_helper' ||
      mob.type === 'fish'
    ) {
      return [];
    }
    const drops: MobDrop[] = [];
    const randInt = (min: number, max: number) =>
      min + Math.floor(Math.random() * (max - min + 1));

    if (mob.type === 'rabbit' || mob.type === 'bat' || mob.type === 'jerboa') {
      const meat = randInt(0, 2);
      const hide = randInt(0, 1);
      if (meat > 0) drops.push({ itemId: ItemId.RawMeat, count: meat });
      if (hide > 0) drops.push({ itemId: ItemId.Hide, count: hide });
    } else if (mob.type === 'fox') {
      const hide = randInt(0, 1);
      const sinew = randInt(0, 1);
      if (hide > 0) drops.push({ itemId: ItemId.Hide, count: hide });
      if (sinew > 0) drops.push({ itemId: ItemId.Sinew, count: sinew });
    } else if (mob.type === 'crab') {
      drops.push({ itemId: ItemId.RawCrabMeat, count: 1 });
      const chitin = randInt(0, 1);
      if (chitin > 0) drops.push({ itemId: ItemId.Chitin, count: chitin });
    } else if (mob.type === 'squid') {
      const meat = randInt(0, 1);
      if (meat > 0) drops.push({ itemId: ItemId.RawMeat, count: meat });
    } else if (mob.type === 'anglerfish') {
      drops.push({ itemId: ItemId.ToughHide, count: randInt(1, 2) });
      if (Math.random() < 0.05) drops.push({ itemId: ItemId.AnglerLantern, count: 1 });
    } else if (mob.type === 'giant_clam') {
      const shellCount = randInt(0, 1);
      if (shellCount > 0) drops.push({ itemId: ItemId.ClamShell, count: shellCount });
      if (Math.random() < 0.05) drops.push({ itemId: ItemId.Pearl, count: 1 });
    } else if (mob.type === 'shark') {
      drops.push({ itemId: ItemId.Hide, count: randInt(2, 3) });
      const sinCount = randInt(0, 1);
      if (sinCount > 0) drops.push({ itemId: ItemId.Sinew, count: sinCount });
      drops.push({ itemId: ItemId.RawMeat, count: randInt(2, 4) });
    } else if (mob.type === 'giant_octopus') {
      drops.push({ itemId: ItemId.SeaSapphire, count: 1 });
      drops.push({ itemId: ItemId.OctopusTentacle, count: randInt(4, 8) });
      if (Math.random() < 0.5) drops.push({ itemId: ItemId.OctopusEye, count: 1 });
    } else if (mob.type === 'king_crab') {
      drops.push({ itemId: ItemId.Aquamarine, count: 1 });
      drops.push({ itemId: ItemId.ChitinPlate, count: randInt(1, 3) });
      drops.push({ itemId: ItemId.RawCrabMeat, count: randInt(10, 16) });
      drops.push({ itemId: ItemId.Chitin, count: randInt(15, 30) });
    } else if (mob.type === 'skeleton_prospector') {
      drops.push({ itemId: ItemId.Sinew, count: randInt(2, 4) });
      const metal = randInt(0, 1);
      if (metal > 0) drops.push({ itemId: ItemId.IronIngot, count: metal });
    } else if (mob.type === 'cave_spider') {
      drops.push({ itemId: ItemId.Thread, count: randInt(2, 3) });
      drops.push({ itemId: ItemId.Chitin, count: randInt(1, 2) });
    } else if (mob.type === 'infected_rabbit') {
      const hide = randInt(0, 1);
      if (hide > 0) drops.push({ itemId: ItemId.Hide, count: hide });
      if (Math.random() < 0.25) drops.push({ itemId: ItemId.InfectedMushroom, count: 1 });
    } else if (mob.type === 'boar') {
      drops.push({ itemId: ItemId.RawMeat, count: randInt(1, 4) });
      drops.push({ itemId: ItemId.Hide, count: randInt(1, 2) });
      const sinew = randInt(0, 1);
      const fat = randInt(0, 1);
      if (sinew > 0) drops.push({ itemId: ItemId.Sinew, count: sinew });
      if (fat > 0) drops.push({ itemId: ItemId.Fat, count: fat });
      if (Math.random() < 0.1) drops.push({ itemId: ItemId.Tusk, count: 1 });
    } else if (mob.type === 'wolf' || mob.type === 'coyote') {
      const hide = randInt(0, 2);
      const sinew = randInt(0, 1);
      if (hide > 0) drops.push({ itemId: ItemId.Hide, count: hide });
      if (sinew > 0) drops.push({ itemId: ItemId.Sinew, count: sinew });
      if (mob.isLeader && Math.random() < 0.25) drops.push({ itemId: ItemId.Fang, count: 1 });
    } else if (mob.type === 'bear') {
      const toughHide = randInt(0, 1);
      if (toughHide > 0) drops.push({ itemId: ItemId.ToughHide, count: toughHide });
      drops.push({ itemId: ItemId.Sinew, count: randInt(1, 2) });
      if (Math.random() < 0.25) drops.push({ itemId: ItemId.Claws, count: 1 });
    } else if (mob.type === 'brown_bear') {
      drops.push({ itemId: ItemId.ToughHide, count: randInt(2, 3) });
      drops.push({ itemId: ItemId.Fat, count: randInt(2, 3) });
      drops.push({ itemId: ItemId.Sinew, count: randInt(1, 2) });
      if (Math.random() < 0.35) drops.push({ itemId: ItemId.Claws, count: 1 });
    } else if (mob.type === 'amur_tiger') {
      drops.push({ itemId: ItemId.TigerHide, count: randInt(1, 2) });
      drops.push({ itemId: ItemId.Sinew, count: randInt(2, 4) });
    } else if (mob.type === 'black_scorpion') {
      drops.push({ itemId: ItemId.Chitin, count: randInt(2, 4) });
      drops.push({ itemId: ItemId.RawCrabMeat, count: randInt(1, 2) });
      if (Math.random() < 0.1) drops.push({ itemId: ItemId.ScorpionStinger, count: 1 });
    } else if (mob.type === 'solifuge') {
      drops.push({ itemId: ItemId.Chitin, count: randInt(2, 3) });
      drops.push({ itemId: ItemId.RawCrabMeat, count: randInt(1, 2) });
    } else if (mob.type === 'camel') {
      drops.push({ itemId: ItemId.Fat, count: randInt(1, 2) });
      drops.push({ itemId: ItemId.ToughHide, count: randInt(1, 2) });
      if (mob.camelBackpacks) {
        for (const bp of mob.camelBackpacks) {
          if (bp) drops.push({ itemId: bp.itemId, count: bp.count });
        }
      }
      if (mob.camelCargo) {
        for (const c of mob.camelCargo) {
          if (c) drops.push({ itemId: c.itemId, count: c.count });
        }
      }
    } else if (mob.type === 'skeleton_guard' || mob.type === 'skeleton_archer') {
      drops.push({ itemId: ItemId.Sinew, count: randInt(2, 4) });
      const arrows = randInt(0, 1);
      if (arrows > 0) drops.push({ itemId: ItemId.Arrow, count: arrows });
    } else if (mob.type === 'goblin_hunter') {
      const arrows = randInt(0, 1);
      if (arrows > 0) drops.push({ itemId: ItemId.Arrow, count: arrows });
    } else if (mob.type === 'goblin_mud') {
      const seeds = randInt(0, 1);
      if (seeds > 0) drops.push({ itemId: ItemId.WheatSeeds, count: seeds });
    } else if (mob.type === 'goblin_elder') {
      drops.push({ itemId: ItemId.ResourceSack, count: 1 });
    } else if (mob.type === 'goblin_mother') {
      drops.push({ itemId: ItemId.GluttonyEmerald, count: 1 });
      drops.push({ itemId: ItemId.ChitinCloth, count: randInt(4, 8) });
    } else if (mob.type === 'orc') {
      drops.push({ itemId: ItemId.ToughHide, count: randInt(1, 2) });
      drops.push({ itemId: ItemId.RawOrcMeat, count: randInt(1, 3) });
      const fat = randInt(0, 1);
      if (fat > 0) drops.push({ itemId: ItemId.Fat, count: fat });
    } else if (mob.type === 'lich') {
      drops.push({ itemId: ItemId.InfectedSkull, count: randInt(1, 4) });
      drops.push({ itemId: ItemId.DeathAmethyst, count: 1 });
    } else if (mob.type === 'tokar') {
      drops.push({ itemId: ItemId.Sinew, count: randInt(1, 2) });
      drops.push({ itemId: ItemId.ToughHide, count: randInt(1, 2) });
      if (Math.random() < 0.1) drops.push({ itemId: ItemId.PoisonGland, count: 1 });
    } else if (mob.type === 'red_venomtooth') {
      drops.push({ itemId: ItemId.ToughHide, count: randInt(1, 2) });
      drops.push({ itemId: ItemId.Chitin, count: randInt(3, 5) });
      drops.push({ itemId: ItemId.Fat, count: randInt(1, 2) });
    } else if (mob.type === 'scarab') {
      const ch = randInt(0, 1);
      if (ch > 0) drops.push({ itemId: ItemId.Chitin, count: ch });
      if (Math.random() < 0.05) drops.push({ itemId: ItemId.Essence, count: 1 });
    } else if (mob.type === 'irradiated_boar') {
      drops.push({ itemId: ItemId.RawMeat, count: randInt(1, 4) });
      drops.push({ itemId: ItemId.Hide, count: randInt(1, 2) });
      const sinew = randInt(0, 1);
      const fat = randInt(0, 1);
      if (sinew > 0) drops.push({ itemId: ItemId.Sinew, count: sinew });
      if (fat > 0) drops.push({ itemId: ItemId.Fat, count: fat });
      if (Math.random() < 0.1) drops.push({ itemId: ItemId.Tusk, count: 1 });
    }
    return drops;
  }

  private spawnInkPuddle(pos: THREE.Vector3) {
    if (this.inkPuddles.length >= 16) return;
    const puddleGeo = new THREE.CircleGeometry(2.2, 16);
    puddleGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puddleGeo, mat);
    const py = Math.min(WATER_LEVEL - 0.15, pos.y + 0.18);
    mesh.position.set(pos.x, py, pos.z);
    this.container.add(mesh);
    this.inkPuddles.push({
      id: nextMobId('inkp'),
      pos: new THREE.Vector3(pos.x, py, pos.z),
      radius: 2.2,
      life: 16,
      maxLife: 16,
      mesh,
      mat,
    });
    soundEngine.playInkSplash();
    this.spawnParticles(pos, 'ash', 10, 2.8, 0.18, -0.6, 0.8, 0.75);
  }

  public applyPoisonSplash(
    center: THREE.Vector3,
    isPlayerCreative = false,
  ): { affected: number; immuneSkeletons: number; alreadyPoisoned: number } {
    let affected = 0;
    let immuneSkeletons = 0;
    let alreadyPoisoned = 0;

    for (const mob of this.mobs) {
      if (mob.hp <= 0 || mob.type === 'fish') continue;
      if (
        Math.abs(mob.pos.x - center.x) <= 1.6 &&
        Math.abs(mob.pos.z - center.z) <= 1.6 &&
        Math.abs(mob.pos.y + mob.hitBoxHalf.y - center.y) <= 2.4
      ) {
        if (this.isUndeadMob(mob.type)) {
          immuneSkeletons++;
          continue;
        }
        if (mob.poisonedOnce) {
          alreadyPoisoned++;
          continue;
        }
        mob.poisonedOnce = true;
        mob.poisonTimer = 5.0;
        mob.poisonDps = (mob.maxHp * 0.25) / 5.0;
        mob.hurtFlash = 0.28;
        mob.hurtKind = 'poison';
        _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
        this.spawnParticles(
          _emitOrigin,
          'poison',
          6,
          2.2,
          0.11,
          5,
          1.5,
          0.5,
        );
        if (!isPlayerCreative) {
          mob.provoked = true;
          mob.respawnGrace = 0;
          if (mob.type !== 'rabbit' && mob.type !== 'crab') {
            mob.aggressive = true;
          }
        }
        affected++;
      }
    }

    return { affected, immuneSkeletons, alreadyPoisoned };
  }

  public applyInfectedFlaskSplash(
    center: THREE.Vector3,
    isPlayerCreative = false,
  ): {
    damagedLiving: number;
    healedUndead: number;
    kills: { mobName: string; drops: MobDrop[]; xp: number; silver: number }[];
  } {
    let damagedLiving = 0;
    let healedUndead = 0;
    const kills: { mobName: string; drops: MobDrop[]; xp: number; silver: number }[] = [];

    const snap = [...this.mobs];
    for (const mob of snap) {
      if (mob.hp <= 0 || mob.type === 'fish') continue;
      if (
        Math.abs(mob.pos.x - center.x) <= 1.9 &&
        Math.abs(mob.pos.z - center.z) <= 1.9 &&
        Math.abs(mob.pos.y + mob.hitBoxHalf.y - center.y) <= 2.6
      ) {
        if (this.isUndeadMob(mob.type)) {
          mob.hp = Math.min(mob.maxHp, mob.hp + 10);
          mob.hurtFlash = 0.28;
          mob.hurtKind = 'magic';
          _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
          this.spawnParticles(
            _emitOrigin,
            'purple',
            8,
            2.4,
            0.13,
            -2,
            1.6,
            0.55,
          );
          healedUndead++;
        } else {
          const res = this.damageMob(mob.id, 10, center, true, false, isPlayerCreative);
          damagedLiving++;
          if (res.killed) {
            kills.push({
              mobName: res.mobName,
              drops: res.drops,
              xp: res.xp,
              silver: res.silver,
            });
          }
        }
      }
    }

    return { damagedLiving, healedUndead, kills };
  }

  private shootArrow(
    shooter: MobActor,
    targetPos: THREE.Vector3,
    targetHeightOffset = 1.2,
  ) {
    const origin = new THREE.Vector3(shooter.pos.x, shooter.pos.y + 1.38, shooter.pos.z);
    _tmpVec2.set(targetPos.x, targetPos.y + targetHeightOffset, targetPos.z);
    const dist = origin.distanceTo(_tmpVec2);
    const speed = 22.0;
    const travelT = dist / speed;
    // Compensate for arrow gravity
    _tmpVec2.y += 0.5 * 9.8 * travelT * travelT * 0.72;

    const dir = _tmpVec2.sub(origin).normalize();
    const mesh = buildArrowMesh();
    mesh.position.copy(origin);
    _tmpVec1.copy(origin).add(dir);
    mesh.lookAt(_tmpVec1);
    this.container.add(mesh);

    this.arrows.push({
      id: nextMobId('arr'),
      ownerId: shooter.id,
      ownerType: shooter.type,
      pos: origin,
      vel: new THREE.Vector3(dir.x * speed, dir.y * speed, dir.z * speed),
      damage: shooter.damage,
      life: 4.5,
      mesh,
    });
    soundEngine.playBowShoot();
  }

  public shootPlayerArrow(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    charge01: number,
    hasDeathBracelet = false,
    isMetalArrow = false,
    hasPoisonMod = false,
    damageMult = 1,
    critChance = 0.05,
    critDamageBonus = 0,
    instaKillChance = 0,
  ) {
    const clamped = Math.max(0, Math.min(1, charge01));
    const baseDamage = isMetalArrow ? 2 + clamped * 5.5 : 1 + clamped * 4;
    const damage = Number((baseDamage * damageMult).toFixed(2));
    const speed = isMetalArrow ? 18.0 + clamped * 25.0 : 15.5 + clamped * 23.0;
    const normDir = dir.clone().normalize();
    const spawnOrigin = origin.clone().addScaledVector(normDir, 0.45);
    const mesh = buildArrowMesh(isMetalArrow);
    mesh.position.copy(spawnOrigin);
    _tmpVec1.copy(spawnOrigin).add(normDir);
    mesh.lookAt(_tmpVec1);
    this.container.add(mesh);

    this.arrows.push({
      id: nextMobId('parr'),
      ownerId: 'player',
      ownerType: 'player',
      pos: spawnOrigin,
      vel: normDir.multiplyScalar(speed),
      damage,
      canDeathProc: hasDeathBracelet,
      canPoisonProc: hasPoisonMod,
      critChance,
      critDamageBonus,
      instaKillChance,
      life: 4.5,
      mesh,
    });
    soundEngine.playBowShoot();
  }

  private updateArrows(
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerCreative: boolean,
    onDamagePlayer: (dmg: number, sourceName: string, attackerMobId?: string) => void,
    deadMobs: Set<string>,
    onPlayerArrowHit?: (
      mobName: string,
      damage: number,
      isCrit: boolean,
      killed: boolean,
      drops: MobDrop[],
      silver: number,
      hitCenter: THREE.Vector3,
    ) => void,
    onRemotePlayerArrowHit?: (
      prevPos: THREE.Vector3,
      nextPos: THREE.Vector3,
      damage: number,
    ) => boolean,
  ) {
    const aliveArrows: ArrowProjectile[] = [];

    for (const arrow of this.arrows) {
      arrow.life -= dt;
      if (arrow.life <= 0) {
        this.container.remove(arrow.mesh);
        continue;
      }

      arrow.vel.y -= 9.8 * dt;
      _arrowStep.copy(arrow.vel).multiplyScalar(dt);
      const stepLen = _arrowStep.length();
      if (stepLen > 0.0001) {
        _arrowStepDir.copy(_arrowStep).divideScalar(stepLen);
      } else {
        _arrowStepDir.set(0, 0, 1);
      }

      _arrowNextPos.copy(arrow.pos).add(_arrowStep);

      // 1. Check placed building hit (walls, closed doors, windows, roofs stop arrows!)
      const bHit = this.buildings.raycastBuilding(arrow.pos, _arrowStepDir, stepLen + 0.12);
      if (bHit && !(bHit.piece.kind === 'door' && bHit.piece.isOpen)) {
        if (arrow.ownerType === 'player' || _arrowNextPos.distanceToSquared(playerPos) < 900) {
          soundEngine.playArrowHit(false);
        }
        this.container.remove(arrow.mesh);
        continue;
      }

      // 2. Check solid world block hit
      if (
        this.world.isSolid(
          Math.floor(_arrowNextPos.x),
          Math.floor(_arrowNextPos.y),
          Math.floor(_arrowNextPos.z),
        )
      ) {
        if (arrow.ownerType === 'player' || _arrowNextPos.distanceToSquared(playerPos) < 900) {
          soundEngine.playArrowHit(false);
        }
        this.container.remove(arrow.mesh);
        continue;
      }

      // 3. Check player hit (Player's own arrows and Creative mode players are ignored)
      if (arrow.ownerType !== 'player' && !isPlayerCreative) {
        const hitPlayer =
          Math.abs(_arrowNextPos.x - playerPos.x) <= 0.42 &&
          Math.abs(_arrowNextPos.z - playerPos.z) <= 0.42 &&
          _arrowNextPos.y >= playerPos.y &&
          _arrowNextPos.y <= playerPos.y + 1.82;
        if (hitPlayer) {
          const sourceLabel =
            arrow.ownerType === 'goblin_hunter'
              ? 'Гоблин-охотник (стрела)'
              : 'Лучник (стрела)';
          onDamagePlayer(arrow.damage, sourceLabel, arrow.ownerId);
          this.container.remove(arrow.mesh);
          continue;
        }
      }

      if (
        arrow.ownerType === 'player' &&
        onRemotePlayerArrowHit &&
        onRemotePlayerArrowHit(arrow.pos, _arrowNextPos, arrow.damage)
      ) {
        this.container.remove(arrow.mesh);
        continue;
      }

      // 4. Check mob hit
      let hitMob: MobActor | null = null;
      for (const m of this.mobs) {
        if (m.id === arrow.ownerId || deadMobs.has(m.id) || m.type === 'fish' || m.isBurrowed) continue;
        // Skeleton archers don't damage fellow undead (skeletons, lich, hands)
        if (
          arrow.ownerType === 'skeleton_archer' &&
          this.isUndeadMob(m.type)
        ) {
          continue;
        }
        // Goblin hunters don't damage fellow goblins or friendly orcs
        if (
          arrow.ownerType === 'goblin_hunter' &&
          (this.isGoblinMob(m.type) || m.type === 'orc')
        ) {
          continue;
        }
        if (
          Math.abs(_arrowNextPos.x - m.pos.x) <= m.hitBoxHalf.x + 0.18 &&
          Math.abs(_arrowNextPos.z - m.pos.z) <= m.hitBoxHalf.z + 0.18 &&
          _arrowNextPos.y >= m.pos.y - 0.08 &&
          _arrowNextPos.y <= m.pos.y + m.hitBoxHalf.y * 2 + 0.08
        ) {
          hitMob = m;
          break;
        }
      }

      if (hitMob) {
        const isPlayerShot = arrow.ownerType === 'player';
        const isBoss =
          hitMob.type === 'lich' ||
          hitMob.type === 'lich_hand' ||
          hitMob.type === 'king_crab' ||
          hitMob.type === 'goblin_mother' ||
          hitMob.type === 'giant_octopus';
        const deathProc = Boolean(
          isPlayerShot &&
            !isBoss &&
            ((arrow.canDeathProc && Math.random() < 0.01) ||
              ((arrow.instaKillChance ?? 0) > 0 && Math.random() < (arrow.instaKillChance ?? 0))),
        );
        const rolledCrit = Boolean(
          !deathProc && isPlayerShot && Math.random() < (arrow.critChance ?? 0.05),
        );
        const isCrit = deathProc || rolledCrit || (isPlayerShot && arrow.damage >= 4.75);
        const effDamage = deathProc
          ? Math.max(arrow.damage, hitMob.hp + 100)
          : rolledCrit
          ? Number((arrow.damage * (1.5 + (arrow.critDamageBonus ?? 0))).toFixed(2))
          : arrow.damage;
        if (deathProc) {
          soundEngine.playDeathScytheProc();
        }
        const res = this.damageMob(
          hitMob.id,
          effDamage,
          arrow.pos,
          isPlayerShot,
          true,
          isPlayerShot ? isPlayerCreative : false,
          isCrit,
          isPlayerShot ? undefined : arrow.ownerId,
          Boolean(isPlayerShot && arrow.canPoisonProc),
        );
        if (res.killed) {
          deadMobs.add(hitMob.id);
          if (hitMob.type === 'lich') {
            for (const h of this.mobs) {
              if (h.type === 'lich_hand' && h.summonerId === hitMob.id) {
                deadMobs.add(h.id);
              }
            }
          }
          if (arrow.ownerType === 'goblin_hunter' && hitMob.type === 'rabbit') {
            const shooter = this.mobs.find((m) => m.id === arrow.ownerId);
            if (shooter) {
              shooter.carryingMeat = true;
              if (shooter.meatBundleMesh) shooter.meatBundleMesh.visible = true;
            }
          }
        }
        if (isPlayerShot) {
          soundEngine.playArrowHit(true, isCrit);
          onPlayerArrowHit?.(
            res.mobName,
            effDamage,
            isCrit,
            res.killed,
            res.drops,
            res.silver,
            res.hitCenter,
          );
        }
        this.container.remove(arrow.mesh);
        continue;
      }

      arrow.pos.copy(_arrowNextPos);
      arrow.mesh.position.copy(arrow.pos);
      _arrowLookAt.copy(arrow.pos).add(arrow.vel);
      arrow.mesh.lookAt(_arrowLookAt);
      aliveArrows.push(arrow);
    }

    this.arrows = aliveArrows;
  }

  public raycastMob(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 4.2,
  ): MobActor | null {
    let bestMob: MobActor | null = null;
    let bestT = maxDist;

    for (const mob of this.mobs) {
      if (mob.type === 'fish' || mob.isBurrowed || mob.isMounted) continue;
      const minX = mob.pos.x - mob.hitBoxHalf.x;
      const maxX = mob.pos.x + mob.hitBoxHalf.x;
      const minY = mob.pos.y;
      const maxY = mob.pos.y + mob.hitBoxHalf.y * 2;
      const minZ = mob.pos.z - mob.hitBoxHalf.z;
      const maxZ = mob.pos.z + mob.hitBoxHalf.z;

      const t1 = (minX - origin.x) / (dir.x || 1e-8);
      const t2 = (maxX - origin.x) / (dir.x || 1e-8);
      const t3 = (minY - origin.y) / (dir.y || 1e-8);
      const t4 = (maxY - origin.y) / (dir.y || 1e-8);
      const t5 = (minZ - origin.z) / (dir.z || 1e-8);
      const t6 = (maxZ - origin.z) / (dir.z || 1e-8);

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin < bestT && tmin >= 0) {
        bestT = tmin;
        bestMob = mob;
      }
    }

    return bestMob;
  }

  public toHudTarget(mob: MobActor): MobHudTarget {
    return {
      id: mob.id,
      type: mob.type,
      name: mob.type === 'camel' && mob.camelName ? mob.camelName : mob.name,
      hp: mob.hp,
      maxHp: mob.maxHp,
      isLeader: mob.isLeader,
      aggressive: mob.aggressive,
      hunger:
        mob.type === 'wolf' || mob.type === 'coyote'
          ? Math.round(mob.hunger)
          : mob.type === 'camel' && mob.tamed
          ? Math.round(mob.camelHunger ?? 100)
          : undefined,
      tamed: mob.tamed,
      camelName: mob.camelName,
    };
  }

  private applyMobFlashAndHighlight(mob: MobActor) {
    if (mob.hurtFlash > 0) {
      this.ensureMobUniqueMats(mob);
      const pulse = Math.min(1, mob.hurtFlash / 0.28);
      const flashColor =
        mob.hurtKind === 'poison'
          ? _flashPoison
          : mob.hurtKind === 'sun'
          ? _flashFire
          : mob.hurtKind === 'magic'
          ? _flashMagic
          : mob.hurtKind === 'crit'
          ? _flashCrit
          : _flashRed;
      for (const fm of mob.flashMats) {
        fm.mat.emissive.copy(flashColor);
        fm.mat.emissiveIntensity = Math.max(fm.baseIntensity, pulse * 0.95);
      }
    } else if (mob.isBurningInSun) {
      this.ensureMobUniqueMats(mob);
      const flicker = 0.32 + Math.sin(this.effectClock * 20 + mob.walkPhase) * 0.16;
      for (const fm of mob.flashMats) {
        fm.mat.emissive.copy(_flashFire);
        fm.mat.emissiveIntensity = Math.max(fm.baseIntensity, flicker);
      }
    } else if ((mob.highlightTimer ?? 0) > 0) {
      this.ensureMobUniqueMats(mob);
      const glow = 0.65 + Math.sin(this.effectClock * 9 + mob.walkPhase) * 0.22;
      for (const fm of mob.flashMats) {
        fm.mat.emissive.copy(_flashHighlight);
        fm.mat.emissiveIntensity = Math.max(fm.baseIntensity, glow);
      }
    } else if (mob.hasClonedFlashMats) {
      for (const fm of mob.flashMats) {
        if (fm.mat.emissiveIntensity !== fm.baseIntensity) {
          fm.mat.emissive.copy(fm.baseEmissive);
          fm.mat.emissiveIntensity = fm.baseIntensity;
        }
      }
    }
  }

  private spawnOctopusTentacleWhip(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    isPlayerCreative: boolean,
    playerPos: THREE.Vector3,
    onDamagePlayer: (dmg: number, sourceName: string, attackerMobId?: string) => void,
    bossName: string,
    bossId: string,
  ): boolean {
    const start = origin.clone();
    const diff = target.clone().sub(start);
    const len = Math.max(2.0, diff.length());
    const dir = diff.normalize();
    const mid = start.clone().addScaledVector(dir, len * 0.5);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.9,
    });
    const beamGeo = new THREE.CylinderGeometry(0.18, 0.32, len, 7);
    beamGeo.rotateX(Math.PI / 2);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.copy(mid);
    beamMesh.lookAt(start.clone().add(dir));
    this.container.add(beamMesh);
    this.bossBeams.push({ mesh: beamMesh, life: 0.42, maxLife: 0.42 });

    this.spawnParticles(target, 'aqua', 10, 4.2, 0.14, 8, 2.0, 0.55);
    this.spawnParticles(target, 'purple', 8, 3.6, 0.14, 4, 1.8, 0.5);

    if (!isPlayerCreative) {
      // Closest point on segment [start, target] to player center
      const pCenter = new THREE.Vector3(playerPos.x, playerPos.y + 0.9, playerPos.z);
      const ap = pCenter.clone().sub(start);
      const t = Math.max(0, Math.min(len, ap.dot(dir)));
      const closest = start.clone().addScaledVector(dir, t);
      if (closest.distanceTo(pCenter) <= 1.75) {
        onDamagePlayer(15, bossName, bossId);
        return true;
      }
    }
    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isNight: boolean,
    isPlayerCreative: boolean,
    onDamagePlayer: (
      dmg: number,
      sourceName: string,
      attackerMobId?: string,
      poison?: PlayerPoisonPayload,
    ) => void,
    onMobEffectKill?: (mobName: string, drops: MobDrop[], xp: number, silver: number) => void,
    renderDistanceBlocks = 96,
    onCollectXp?: (xp: number, isDeathDrop?: boolean, syncId?: string) => void,
    isPlayerHoldingTorch = false,
    onPlayerArrowHit?: (
      mobName: string,
      damage: number,
      isCrit: boolean,
      killed: boolean,
      drops: MobDrop[],
      silver: number,
      hitCenter: THREE.Vector3,
    ) => void,
    playerLookDir?: THREE.Vector3,
    onPlayerInked?: (secs: number) => void,
    onKnockbackPlayer?: (dirX: number, dirZ: number, force: number) => void,
    onPlayerMudSlow?: (secs: number) => void,
    onBossThrowDynamite?: (origin: THREE.Vector3, vel: THREE.Vector3) => void,
    onRemotePlayerArrowHit?: (
      prevPos: THREE.Vector3,
      nextPos: THREE.Vector3,
      damage: number,
    ) => boolean,
    playerInjured = false,
  ) {
    this.lodTick = (this.lodTick + 1) & 1023;
    this.playerInkCooldown = Math.max(0, this.playerInkCooldown - dt);
    this.deferredDeadMobs.clear();
    this.isUpdating = true;
    try {
    this.updateXpOrbs(dt, playerPos, onCollectXp);

    // Update active ink puddles
    for (let i = this.inkPuddles.length - 1; i >= 0; i--) {
      const p = this.inkPuddles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.container.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mat.dispose();
        this.inkPuddles.splice(i, 1);
        continue;
      }
      p.mat.opacity = Math.min(0.75, (p.life / p.maxLife) * 0.9);
      if (!isPlayerCreative && this.playerInkCooldown <= 0) {
        const dPlayer = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (dPlayer <= p.radius && Math.abs(playerPos.y - p.pos.y) < 1.8) {
          this.playerInkCooldown = 5.0;
          onDamagePlayer(0.1, 'Чернила кальмара', p.id, { poisonSecs: 5, poisonDps: 2 });
        }
      }
    }

    // Update thrown ink projectiles
    for (let i = this.inkProjectiles.length - 1; i >= 0; i--) {
      const proj = this.inkProjectiles[i];
      proj.life -= dt;
      proj.vel.y -= 13 * dt;
      proj.pos.addScaledVector(proj.vel, dt);
      proj.mesh.position.copy(proj.pos);
      proj.mesh.rotation.x += dt * 7;
      proj.mesh.rotation.y += dt * 6;
      const hitSolid =
        this.world.isSolid(Math.floor(proj.pos.x), Math.floor(proj.pos.y), Math.floor(proj.pos.z)) ||
        isWaterBlock(this.world.getBlockLoaded(Math.floor(proj.pos.x), Math.floor(proj.pos.y), Math.floor(proj.pos.z)));
      let hitMob = false;
      for (const m of this.mobs) {
        if (m.hp <= 0 || m.type === 'fish') continue;
        if (
          Math.abs(proj.pos.x - m.pos.x) <= m.hitBoxHalf.x + 0.3 &&
          Math.abs(proj.pos.z - m.pos.z) <= m.hitBoxHalf.z + 0.3 &&
          proj.pos.y >= m.pos.y - 0.2 &&
          proj.pos.y <= m.pos.y + m.hitBoxHalf.y * 2 + 0.2
        ) {
          hitMob = true;
          break;
        }
      }
      if (proj.life <= 0 || hitSolid || hitMob) {
        soundEngine.playInkSplash();
        this.spawnParticles(proj.pos, 'ash', 14, 3.8, 0.14, 6, 1.8, 0.65);
        for (const m of this.mobs) {
          if (m.hp <= 0 || m.inkedOnce) continue;
          if (m.pos.distanceTo(proj.pos) <= 2.6) {
            m.inkedOnce = true;
            m.inkDisorientTimer = 4.0;
            m.hurtFlash = 0.28;
            m.hurtKind = 'magic';
          }
        }
        if (!isPlayerCreative && playerPos.distanceTo(proj.pos) <= 2.2) {
          onPlayerInked?.(4.0);
        }
        this.container.remove(proj.mesh);
        (proj.mesh.material as THREE.Material).dispose();
        this.inkProjectiles.splice(i, 1);
      }
    }

    // Update King Crab water ball projectiles
    for (let i = this.waterBalls.length - 1; i >= 0; i--) {
      const wb = this.waterBalls[i];
      wb.life -= dt;
      wb.vel.y -= 9.5 * dt;
      wb.pos.addScaledVector(wb.vel, dt);
      wb.mesh.position.copy(wb.pos);
      const hitSolid = this.world.isSolid(Math.floor(wb.pos.x), Math.floor(wb.pos.y), Math.floor(wb.pos.z));
      const hitPlayer =
        !isPlayerCreative &&
        Math.hypot(wb.pos.x - playerPos.x, wb.pos.z - playerPos.z) <= 1.05 &&
        wb.pos.y >= playerPos.y &&
        wb.pos.y <= playerPos.y + 1.95;
      if (hitPlayer) {
        onDamagePlayer(wb.damage, 'Королевский краб (водяной шар)');
      }
      if (wb.life <= 0 || hitSolid || hitPlayer) {
        soundEngine.playWaterSplash(true);
        this.spawnParticles(wb.pos, 'grass', 8, 3.0, 0.12, 8, 1.4, 0.45);
        this.container.remove(wb.mesh);
        (wb.mesh.material as THREE.Material).dispose();
        this.waterBalls.splice(i, 1);
      }
    }

    // Update Stage 3 Whirlpools
    for (let i = this.whirlpools.length - 1; i >= 0; i--) {
      const w = this.whirlpools[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.container.remove(w.group);
        w.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
        w.mat.dispose();
        this.whirlpools.splice(i, 1);
        continue;
      }
      w.group.rotation.y += dt * 4.8;
      w.mat.opacity = Math.min(0.65, (w.life / w.maxLife) * 0.85);
    }

    // Update thrown Mud Clump projectiles (goblin_mud)
    for (let i = this.mudProjectiles.length - 1; i >= 0; i--) {
      const mp = this.mudProjectiles[i];
      mp.life -= dt;
      mp.vel.y -= 13.5 * dt;
      mp.pos.addScaledVector(mp.vel, dt);
      mp.mesh.position.copy(mp.pos);
      mp.mesh.rotation.x += dt * 8;
      mp.mesh.rotation.z += dt * 6;
      const hitSolid =
        this.world.isSolid(Math.floor(mp.pos.x), Math.floor(mp.pos.y), Math.floor(mp.pos.z)) ||
        isWaterBlock(this.world.getBlockLoaded(Math.floor(mp.pos.x), Math.floor(mp.pos.y), Math.floor(mp.pos.z)));
      const hitPlayer =
        !isPlayerCreative &&
        Math.hypot(mp.pos.x - playerPos.x, mp.pos.z - playerPos.z) <= 0.85 &&
        mp.pos.y >= playerPos.y &&
        mp.pos.y <= playerPos.y + 1.85;
      let hitHelper: MobActor | null = null;
      if (!hitPlayer) {
        for (const hg of this._helperGoblins) {
          if (hg.hp <= 0) continue;
          if (
            Math.abs(mp.pos.x - hg.pos.x) <= hg.hitBoxHalf.x + 0.25 &&
            Math.abs(mp.pos.z - hg.pos.z) <= hg.hitBoxHalf.z + 0.25 &&
            mp.pos.y >= hg.pos.y - 0.1 &&
            mp.pos.y <= hg.pos.y + hg.hitBoxHalf.y * 2 + 0.2
          ) {
            hitHelper = hg;
            break;
          }
        }
      }
      if (hitPlayer) {
        onDamagePlayer(mp.damage, 'Гоблин-грязевик', mp.ownerId);
        onPlayerMudSlow?.(2.0);
      } else if (hitHelper) {
        this.damageMob(hitHelper.id, mp.damage, mp.pos, false, true, false, false, mp.ownerId);
      }
      if (mp.life <= 0 || hitSolid || hitPlayer || hitHelper) {
        this.spawnParticles(mp.pos, 'mud', 8, 2.8, 0.11, 10, 1.4, 0.45);
        soundEngine.playMineTick(false);
        this.container.remove(mp.mesh);
        (mp.mesh.material as THREE.Material).dispose();
        this.mudProjectiles.splice(i, 1);
      }
    }

    // Update pending Goblin Mother summons (dim green smoke -> spawn)
    for (let i = this.pendingGoblinSummons.length - 1; i >= 0; i--) {
      const ps = this.pendingGoblinSummons[i];
      ps.delay -= dt;
      ps.smokeGroup.rotation.y += dt * 1.4;
      ps.smokeGroup.position.y += dt * 0.22;
      const frac = Math.max(0, Math.min(1, ps.delay / 0.72));
      for (const sm of ps.smokeMats) {
        sm.opacity = 0.18 + Math.sin((1 - frac) * Math.PI) * 0.42;
      }
      if (ps.delay <= 0) {
        this.spawnMob(ps.type, ps.pos, ps.packId, false, {
          isMotherSummoned: true,
          summonerId: ps.summonerId,
          campId: ps.campId,
          campCenter: ps.campCenter,
        });
        this.spawnParticles(ps.pos, 'poison', 6, 1.9, 0.12, -0.8, 1.5, 0.5);
        this.container.remove(ps.smokeGroup);
        for (const sm of ps.smokeMats) sm.dispose();
        this.pendingGoblinSummons.splice(i, 1);
      }
    }

    // Update Knight Octopus Bubble Projectiles
    for (let i = this.octopusBubbles.length - 1; i >= 0; i--) {
      const ob = this.octopusBubbles[i];
      ob.life -= dt;
      ob.pos.addScaledVector(ob.vel, dt);
      ob.mesh.position.copy(ob.pos);
      const hitSolid = this.world.isSolid(Math.floor(ob.pos.x), Math.floor(ob.pos.y), Math.floor(ob.pos.z));
      const hitPlayer =
        !isPlayerCreative &&
        Math.hypot(ob.pos.x - playerPos.x, ob.pos.z - playerPos.z) <= 0.85 &&
        ob.pos.y >= playerPos.y &&
        ob.pos.y <= playerPos.y + 1.85;
      if (hitPlayer) {
        onDamagePlayer(ob.damage, 'Осьминожек-рыцарь (пузырь)', ob.ownerId);
      }
      if (ob.life <= 0 || hitSolid || hitPlayer) {
        this.spawnParticles(ob.pos, 'aqua', 5, 2.2, 0.1, 2, 1.1, 0.35);
        this.container.remove(ob.mesh);
        (ob.mesh.material as THREE.Material).dispose();
        this.octopusBubbles.splice(i, 1);
      }
    }

    // Update Tokar Poison Spit Projectiles
    for (let i = this.poisonSpits.length - 1; i >= 0; i--) {
      const ps = this.poisonSpits[i];
      ps.life -= dt;
      ps.vel.y -= 5.5 * dt;
      ps.pos.addScaledVector(ps.vel, dt);
      ps.mesh.position.copy(ps.pos);
      ps.mesh.rotation.x += dt * 9;
      ps.mesh.rotation.y += dt * 7;
      if (Math.random() < dt * 10) {
        this.spawnParticles(ps.pos, 'poison', 1, 0.9, 0.08, 0.5, 0.8, 0.3);
      }
      const hitSolid =
        this.world.isSolid(Math.floor(ps.pos.x), Math.floor(ps.pos.y), Math.floor(ps.pos.z)) ||
        isWaterBlock(this.world.getBlockLoaded(Math.floor(ps.pos.x), Math.floor(ps.pos.y), Math.floor(ps.pos.z)));
      const hitPlayer =
        !isPlayerCreative &&
        Math.hypot(ps.pos.x - playerPos.x, ps.pos.z - playerPos.z) <= 0.85 &&
        ps.pos.y >= playerPos.y &&
        ps.pos.y <= playerPos.y + 1.85;
      let hitMob: MobActor | null = null;
      if (!hitPlayer) {
        for (const hm of this._helperGoblins) {
          if (hm.hp <= 0) continue;
          if (
            Math.abs(ps.pos.x - hm.pos.x) <= hm.hitBoxHalf.x + 0.25 &&
            Math.abs(ps.pos.z - hm.pos.z) <= hm.hitBoxHalf.z + 0.25 &&
            ps.pos.y >= hm.pos.y - 0.1 &&
            ps.pos.y <= hm.pos.y + hm.hitBoxHalf.y * 2 + 0.2
          ) {
            hitMob = hm;
            break;
          }
        }
      }
      if (hitPlayer) {
        onDamagePlayer(ps.damage, 'Токар (плевок ядом)', ps.ownerId, {
          poisonSecs: 5,
          poisonDps: 1,
        });
      } else if (hitMob) {
        this.damageMob(hitMob.id, ps.damage, ps.pos, false, true, false, false, ps.ownerId, true);
      }
      if (ps.life <= 0 || hitSolid || hitPlayer || hitMob) {
        this.spawnParticles(ps.pos, 'poison', 9, 2.8, 0.12, 2, 1.4, 0.45);
        this.container.remove(ps.mesh);
        (ps.mesh.material as THREE.Material).dispose();
        this.poisonSpits.splice(i, 1);
      }
    }

    if (this.isRemoteClient) {
      this.updateEffects(dt);
      const lerpAlpha = Math.min(1, dt * 11);
      for (const mob of this.mobs) {
        if (mob.hurtFlash > 0) {
          mob.hurtFlash = Math.max(0, mob.hurtFlash - dt);
        }
        if (mob.type === 'scarab' && mob.legs.length >= 2) {
          const flap = Math.sin(this.effectClock * 28 + (mob.scarabPhase ?? 0)) * 0.85;
          mob.legs[0].rotation.z = flap;
          mob.legs[1].rotation.z = -flap;
        }
        if (mob.syncTargetPos) {
          const prevX = mob.pos.x;
          const prevZ = mob.pos.z;
          mob.pos.lerp(mob.syncTargetPos, lerpAlpha);
          const horizMove = Math.hypot(mob.pos.x - prevX, mob.pos.z - prevZ);
          const speedEst = dt > 0.001 ? horizMove / dt : 0;
          if (mob.type === 'scarab') {
            // Wings handled above
          } else if (speedEst > 0.25 && mob.legs.length >= 4) {
            mob.walkPhase += dt * Math.min(6, speedEst) * 2.6;
            const sw = Math.sin(mob.walkPhase) * 0.48;
            mob.legs[0].rotation.x = sw;
            mob.legs[1].rotation.x = -sw;
            mob.legs[2].rotation.x = -sw;
            mob.legs[3].rotation.x = sw;
          } else {
            for (const leg of mob.legs) leg.rotation.x *= 0.85;
          }
        }
        if (typeof mob.syncTargetYaw === 'number') {
          let dyaw = mob.syncTargetYaw - mob.group.rotation.y;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          mob.group.rotation.y += dyaw * lerpAlpha;
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        mob.group.visible = !mob.isBurrowed;
      }
      return;
    }

    if (this.settlements) {
      const pendingCamps = this.settlements.consumePendingCampSpawns();
      for (const camp of pendingCamps) {
        this.spawnSettlementGoblins(camp.campId, camp.center, camp.goblinCount, camp.seedHash);
      }
      const pendingSlums = this.settlements.consumePendingSlumSpawns();
      for (const slum of pendingSlums) {
        this.spawnSlumInhabitants(slum);
      }
      const pendingRts = this.settlements.consumePendingRtSpawns();
      for (const rt of pendingRts) {
        for (const tPt of rt.tokarSpawns) {
          this.spawnMob('tokar', tPt, rt.rtId, false, {
            campId: rt.rtId,
            campCenter: rt.center.clone(),
          });
        }
        for (const bPt of rt.boarSpawns) {
          this.spawnMob('irradiated_boar', bPt, rt.rtId, false, {
            campId: rt.rtId,
            campCenter: rt.center.clone(),
          });
        }
      }
      const pendingMines = this.settlements.consumePendingMineSpawns();
      for (const mine of pendingMines) {
        for (const pPt of mine.prospectorSpawns) {
          this.spawnMob('skeleton_prospector', pPt, mine.mineId, false, {
            campId: mine.mineId,
            campCenter: mine.center.clone(),
          });
        }
      }
    }

    // Bedrock-style immediate chunk-exit & render-distance despawn: nothing outside active visibility stays in RAM/CPU!
    const pcx = Math.floor(playerPos.x / 16);
    const pcz = Math.floor(playerPos.z / 16);
    const playerChangedChunk = pcx !== this.lastPlayerChunkX || pcz !== this.lastPlayerChunkZ;
    this.lastPlayerChunkX = pcx;
    this.lastPlayerChunkZ = pcz;

    const renderChunks = Math.max(2, Math.round(renderDistanceBlocks / 16));
    const activeWildChunkRadius = Math.max(1, Math.min(renderChunks - 1, 2));
    const maxRenderDist = Math.max(40, renderDistanceBlocks);
    const maxRenderDistSq = maxRenderDist * maxRenderDist;
    const maxWildDist = Math.max(28, Math.min(48, maxRenderDist - 6));
    const maxWildDistSq = maxWildDist * maxWildDist;

    if (playerChangedChunk || (this.lodTick & 7) === 0) {
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        if (
          m.type === 'lich' ||
          m.type === 'lich_hand' ||
          m.type === 'king_crab' ||
          m.type === 'giant_octopus' ||
          m.type === 'goblin_mother' ||
          m.type === 'goblin_helper' ||
          m.type === 'amur_tiger' ||
          (m.type === 'camel' && m.tamed)
        ) {
          continue;
        }
        const dSq = m.pos.distanceToSquared(playerPos);
        if (m.campId) {
          if (dSq > maxRenderDistSq + 16 * 16) {
            this.onSettlementCampDespawn?.(m.campId);
            this.container.remove(m.group);
            disposeMobGroup(m.group);
            this.mobs.splice(i, 1);
          }
          continue;
        }
        const mcx = Math.floor(m.pos.x / 16);
        const mcz = Math.floor(m.pos.z / 16);
        const chunkOutOfRange =
          Math.abs(mcx - pcx) > activeWildChunkRadius ||
          Math.abs(mcz - pcz) > activeWildChunkRadius;
        if (dSq > maxRenderDistSq || (!m.provoked && (chunkOutOfRange || dSq > maxWildDistSq))) {
          this.container.remove(m.group);
          disposeMobGroup(m.group);
          this.mobs.splice(i, 1);
        }
      }
      // Also cull expired/far corpses & orbs strictly past render distance
      for (let i = this.dyingCorpses.length - 1; i >= 0; i--) {
        const c = this.dyingCorpses[i];
        if (c.group.position.distanceToSquared(playerPos) > maxRenderDistSq) {
          this.container.remove(c.group);
          disposeMobGroup(c.group);
          this.dyingCorpses.splice(i, 1);
        }
      }
    }

    // Zero-allocation typed buckets
    this._rabbits.length = 0;
    this._infectedRabbits.length = 0;
    this._boars.length = 0;
    this._wolves.length = 0;
    this._bears.length = 0;
    this._skeletons.length = 0;
    this._orcs.length = 0;
    this._liches.length = 0;
    this._lichHands.length = 0;
    this._prospectors.length = 0;
    this._bats.length = 0;
    this._crabs.length = 0;
    this._fish.length = 0;
    this._skeletonProspectors.length = 0;
    this._caveSpiders.length = 0;
    this._squids.length = 0;
    this._anglerfish.length = 0;
    this._kingCrabs.length = 0;
    this._villagerGoblins.length = 0;
    this._helperGoblins.length = 0;
    this._goblinMothers.length = 0;
    this._giantClams.length = 0;
    this._sharks.length = 0;
    this._giantOctopuses.length = 0;
    this._babyOctopuses.length = 0;
    this._foxes.length = 0;
    this._brownBears.length = 0;
    this._amurTigers.length = 0;
    this._scorpions.length = 0;
    this._solifuges.length = 0;
    this._camels.length = 0;
    this._jerboas.length = 0;
    this._coyotes.length = 0;
    this._tokars.length = 0;
    this._redVenomtooths.length = 0;
    this._scarabs.length = 0;
    this._irradiatedBoars.length = 0;
    for (const m of this.mobs) {
      if (m.type === 'rabbit') this._rabbits.push(m);
      else if (m.type === 'infected_rabbit') this._infectedRabbits.push(m);
      else if (m.type === 'boar') this._boars.push(m);
      else if (m.type === 'irradiated_boar') this._irradiatedBoars.push(m);
      else if (m.type === 'wolf') this._wolves.push(m);
      else if (m.type === 'bear') this._bears.push(m);
      else if (
        m.type === 'skeleton_guard' ||
        m.type === 'skeleton_archer' ||
        m.type === 'skeleton_prospector'
      ) {
        this._skeletons.push(m);
        if (m.type === 'skeleton_prospector') this._skeletonProspectors.push(m);
      }
      else if (m.type === 'cave_spider') this._caveSpiders.push(m);
      else if (m.type === 'orc') this._orcs.push(m);
      else if (m.type === 'lich') this._liches.push(m);
      else if (m.type === 'lich_hand') this._lichHands.push(m);
      else if (m.type === 'prospector_goblin') this._prospectors.push(m);
      else if (m.type === 'bat') this._bats.push(m);
      else if (m.type === 'crab') this._crabs.push(m);
      else if (m.type === 'fish') this._fish.push(m);
      else if (m.type === 'squid') this._squids.push(m);
      else if (m.type === 'anglerfish') this._anglerfish.push(m);
      else if (m.type === 'king_crab') this._kingCrabs.push(m);
      else if (m.type === 'giant_clam') this._giantClams.push(m);
      else if (m.type === 'shark') this._sharks.push(m);
      else if (m.type === 'giant_octopus') this._giantOctopuses.push(m);
      else if (m.type === 'baby_octopus' || m.type === 'knight_octopus') this._babyOctopuses.push(m);
      else if (m.type === 'goblin_helper') this._helperGoblins.push(m);
      else if (m.type === 'goblin_mother') this._goblinMothers.push(m);
      else if (m.type === 'fox') this._foxes.push(m);
      else if (m.type === 'brown_bear') this._brownBears.push(m);
      else if (m.type === 'amur_tiger') this._amurTigers.push(m);
      else if (m.type === 'black_scorpion') this._scorpions.push(m);
      else if (m.type === 'solifuge') this._solifuges.push(m);
      else if (m.type === 'camel') this._camels.push(m);
      else if (m.type === 'jerboa') this._jerboas.push(m);
      else if (m.type === 'coyote') this._coyotes.push(m);
      else if (m.type === 'tokar') this._tokars.push(m);
      else if (m.type === 'red_venomtooth') this._redVenomtooths.push(m);
      else if (m.type === 'scarab') this._scarabs.push(m);
      else if (this.isVillagerGoblin(m.type)) this._villagerGoblins.push(m);
    }

    const rabbitCount = this._rabbits.length;
    const infectedRabbitCount = this._infectedRabbits.length;
    const boarCount = this._boars.length;
    const wolfCount = this._wolves.length;
    const bearCount = this._bears.length;
    const skProspectorCount = this._skeletonProspectors.length;
    const totalSkeletons = this._skeletons.length - skProspectorCount;
    const orcCount = this._orcs.length;
    const prospectorCount = this._prospectors.length;
    const batCount = this._bats.length;
    const crabCount = this._crabs.length;
    const fishCount = this._fish.length;
    const caveSpiderCount = this._caveSpiders.length;
    const squidCount = this._squids.length;
    const anglerCount = this._anglerfish.length;
    const clampLim = WORLD_BOUND_LIMIT - 12;
    const maxSpawnDist = Math.max(20, Math.min(44, maxRenderDist - 12));
    const maxTotalWildMobs = maxRenderDist <= 72 ? 28 : 40;
    const allowWildSpawns = this.mobs.length < maxTotalWildMobs;

    const pickExploreSpot = () => {
      const angle = Math.random() * Math.PI * 2;
      const minD = Math.min(16, maxSpawnDist * 0.45);
      const dist = minD + Math.random() * Math.max(4, maxSpawnDist - minD);
      const sx = Math.max(-clampLim, Math.min(clampLim, playerPos.x + Math.cos(angle) * dist));
      const sz = Math.max(-clampLim, Math.min(clampLim, playerPos.z + Math.sin(angle) * dist));
      return this.tryRandomDrySurfacePoint(sx, sz, 6);
    };

    // Rabbits every 22s (never spawn normal animals inside Infected Forest, Wasteland, or Desert)
    this.rabbitRespawnTimer += dt;
    if (this.rabbitRespawnTimer >= 22) {
      this.rabbitRespawnTimer = 0;
      if (allowWildSpawns && rabbitCount < 14) {
        const pt = pickExploreSpot();
        if (
          pt &&
          !this.world.isInfectedAt(pt.x, pt.z) &&
          !this.world.isWastelandAt(pt.x, pt.z) &&
          !this.world.isDesertAt(pt.x, pt.z)
        ) {
          this.trySpawnNaturalMob('rabbit', pt, nextMobId('rpack'));
        }
      }
    }

    // Infected Rabbits naturally inhabit the expanded Infected Forest biome
    this.infectedRabbitRespawnTimer += dt;
    if (this.infectedRabbitRespawnTimer >= 16) {
      this.infectedRabbitRespawnTimer = 0;
      if (allowWildSpawns && infectedRabbitCount < 10) {
        const pt = this.randomInfectedSurfacePoint(playerPos.x, playerPos.z, maxSpawnDist);
        if (pt) {
          this.trySpawnNaturalMob('infected_rabbit', pt, nextMobId('irpack'));
        }
      }
    }

    // Boars every 50s (excluded from Desert & Tundra & Infected)
    this.boarRespawnTimer += dt;
    if (this.boarRespawnTimer >= 50) {
      this.boarRespawnTimer = 0;
      if (allowWildSpawns && boarCount < 8) {
        const packId = nextMobId('bpack');
        const center = pickExploreSpot();
        if (
          center &&
          !this.world.isInfectedAt(center.x, center.z) &&
          !this.world.isDesertAt(center.x, center.z) &&
          !this.world.isTundraAt(center.x, center.z)
        ) {
          this.trySpawnNaturalMob('boar', center, packId);
          if (boarCount + 1 < 8) {
            const partnerPt = this.tryRandomDrySurfacePoint(center.x, center.z, 5);
            if (partnerPt) {
              this.trySpawnNaturalMob('boar', partnerPt, packId);
            }
          }
        }
      }
    }

    // Wolves every 65s (excluded from Wasteland & Desert)
    this.wolfRespawnTimer += dt;
    if (this.wolfRespawnTimer >= 65) {
      this.wolfRespawnTimer = 0;
      if (allowWildSpawns && wolfCount < 8) {
        const packId = nextMobId('wpack');
        const center = pickExploreSpot();
        if (
          center &&
          !this.world.isInfectedAt(center.x, center.z) &&
          !this.world.isWastelandAt(center.x, center.z) &&
          !this.world.isDesertAt(center.x, center.z)
        ) {
          const isTundra = this.world.isTundraAt(center.x, center.z);
          this.trySpawnNaturalMob(
            'wolf',
            center,
            packId,
            wolfCount === 0 || (isTundra && Math.random() < 0.25),
          );
        }
      }
    }

    // Bears every 105s (excluded from Wasteland & Desert & Tundra)
    this.bearRespawnTimer += dt;
    if (this.bearRespawnTimer >= 105) {
      this.bearRespawnTimer = 0;
      if (allowWildSpawns && bearCount < 4) {
        const pt =
          this.world.caveSites.length > 0 && Math.random() < 0.5
            ? (() => {
                const cave =
                  this.world.caveSites[Math.floor(Math.random() * this.world.caveSites.length)];
                return cave.distanceToSquared(playerPos) < maxSpawnDist * maxSpawnDist
                  ? this.tryRandomDrySurfacePoint(cave.x - 10, cave.z + 6, 8)
                  : pickExploreSpot();
              })()
            : pickExploreSpot();
        if (
          pt &&
          !this.world.isInfectedAt(pt.x, pt.z) &&
          !this.world.isWastelandAt(pt.x, pt.z) &&
          !this.world.isDesertAt(pt.x, pt.z) &&
          !this.world.isTundraAt(pt.x, pt.z)
        ) {
          this.trySpawnNaturalMob('bear', pt, nextMobId('bear'));
        }
      }
    }

    // Taiga & Tundra dedicated wildlife spawner
    this.taigaTundraSpawnTimer += dt;
    if (this.taigaTundraSpawnTimer >= 11) {
      this.taigaTundraSpawnTimer = 0;
      if (allowWildSpawns) {
        const taigaPt = this.randomBiomeSurfacePoint(
          playerPos.x,
          playerPos.z,
          maxSpawnDist,
          (x, z) => this.world.isTaigaAt(x, z),
        );
        if (taigaPt && taigaPt.distanceTo(playerPos) >= 14) {
          const roll = Math.random();
          if (roll < 0.34 && this._foxes.length < 8) {
            this.trySpawnNaturalMob('fox', taigaPt, nextMobId('fox'));
          } else if (roll < 0.62 && rabbitCount < 14) {
            this.trySpawnNaturalMob('rabbit', taigaPt, nextMobId('trpack'));
          } else if (roll < 0.88 && wolfCount < 8) {
            this.trySpawnNaturalMob('wolf', taigaPt, nextMobId('twpack'), Math.random() < 0.1);
          } else if (bearCount < 4) {
            this.trySpawnNaturalMob('bear', taigaPt, nextMobId('tbear'));
          }
        }

        const tundraPt = this.randomBiomeSurfacePoint(
          playerPos.x,
          playerPos.z,
          maxSpawnDist,
          (x, z) => this.world.isTundraAt(x, z),
        );
        if (tundraPt && tundraPt.distanceTo(playerPos) >= 14) {
          const roll = Math.random();
          if (roll < 0.30 && this._foxes.length < 8) {
            this.trySpawnNaturalMob('fox', tundraPt, nextMobId('tfox'));
          } else if (roll < 0.56 && rabbitCount < 14) {
            this.trySpawnNaturalMob('rabbit', tundraPt, nextMobId('turpack'));
          } else if (roll < 0.84 && wolfCount < 8) {
            this.trySpawnNaturalMob('wolf', tundraPt, nextMobId('tuwpack'), Math.random() < 0.25);
          } else if (this._brownBears.length < 4) {
            this.trySpawnNaturalMob('brown_bear', tundraPt, nextMobId('bbear'));
          }
        }
      }
    }

    // Desert dedicated wildlife & monster spawner (excluding RedDesert)
    this.desertSpawnTimer += dt;
    if (this.desertSpawnTimer >= 10) {
      this.desertSpawnTimer = 0;
      if (allowWildSpawns) {
        const desertPt = this.randomBiomeSurfacePoint(
          playerPos.x,
          playerPos.z,
          maxSpawnDist,
          (x, z) => this.world.isDesertAt(x, z) && !this.world.isRedDesertAt(x, z),
        );
        if (desertPt && desertPt.distanceTo(playerPos) >= 14) {
          const roll = Math.random();
          if (roll < 0.26 && this._scorpions.length < 7) {
            this.trySpawnNaturalMob('black_scorpion', desertPt, nextMobId('scorp'));
          } else if (roll < 0.46 && this._solifuges.length < 6) {
            this.trySpawnNaturalMob('solifuge', desertPt, nextMobId('soli'));
          } else if (roll < 0.68 && this._jerboas.length < 8) {
            this.trySpawnNaturalMob('jerboa', desertPt, nextMobId('jerb'));
          } else if (roll < 0.86 && this._coyotes.length < 6) {
            this.trySpawnNaturalMob('coyote', desertPt, nextMobId('coyote'));
          } else if (this._camels.length < 5) {
            this.trySpawnNaturalMob('camel', desertPt, nextMobId('camel'));
          }
        }
      }
    }

    // RedDesert spawner: red_venomtooth, tokar, rare flying scarab
    this.redDesertSpawnTimer += dt;
    if (this.redDesertSpawnTimer >= 9) {
      this.redDesertSpawnTimer = 0;
      if (allowWildSpawns) {
        const redPt = this.randomBiomeSurfacePoint(
          playerPos.x,
          playerPos.z,
          maxSpawnDist,
          (x, z) => this.world.isRedDesertAt(x, z),
        );
        if (redPt && redPt.distanceTo(playerPos) >= 14) {
          const roll = Math.random();
          if (roll < 0.14 && this._scarabs.length < 3) {
            redPt.y += 2.6 + Math.random() * 2.0;
            this.trySpawnNaturalMob('scarab', redPt, nextMobId('scarab'));
          } else if (roll < 0.59 && this._redVenomtooths.length < 7) {
            this.trySpawnNaturalMob('red_venomtooth', redPt, nextMobId('rvenom'));
          } else if (this._tokars.length < 6) {
            this.trySpawnNaturalMob('tokar', redPt, nextMobId('tokar'));
          }
        }
      }
    }

    // Deep Cave Prospector Goblins every 34s
    this.prospectorRespawnTimer += dt;
    if (this.prospectorRespawnTimer >= 34) {
      this.prospectorRespawnTimer = 0;
      if (allowWildSpawns && prospectorCount < 3) {
        const pt = this.world.findDeepCavePoint(playerPos, 12, maxSpawnDist, 144);
        if (pt) {
          this.trySpawnNaturalMob('prospector_goblin', pt, nextMobId('prosp'));
        }
      }
    }

    // Random Cave Bats every 9s (higher spawn rate & roosting ceiling sites)
    this.batRespawnTimer += dt;
    if (this.batRespawnTimer >= 9) {
      this.batRespawnTimer = 0;
      if (allowWildSpawns && batCount < 10) {
        const pt = this.world.findCaveCeilingRoost(playerPos, 8, maxSpawnDist, 158);
        if (pt) {
          this.trySpawnNaturalMob('bat', pt, nextMobId('bat'), false, { isRoosting: true });
        }
      }
    }

    // Coastal Crabs every 20s
    this.crabRespawnTimer += dt;
    if (this.crabRespawnTimer >= 20) {
      this.crabRespawnTimer = 0;
      if (allowWildSpawns && crabCount < 7) {
        const pt = this.world.findBeachPoint(playerPos, 8, Math.min(44, maxSpawnDist));
        if (pt) {
          this.trySpawnNaturalMob('crab', pt, nextMobId('crab'));
        }
      }
    }

    // Ambient Swimming Fish (larger tropical schools inside Warm Ocean!)
    this.fishRespawnTimer += dt;
    const inWarmOceanZone = this.world.isWarmOceanAt(playerPos.x, playerPos.z);
    const maxFishCap = inWarmOceanZone ? 16 : 9;
    if (this.fishRespawnTimer >= (inWarmOceanZone ? 5.5 : 10)) {
      this.fishRespawnTimer = 0;
      if (allowWildSpawns && fishCount < maxFishCap) {
        const pt = inWarmOceanZone
          ? this.world.findOceanSwimPoint(playerPos, 6, Math.min(40, maxSpawnDist), 0.8, 5.5) ??
            this.world.findWaterSwimPoint(playerPos, 8, Math.min(38, maxSpawnDist), true)
          : this.world.findWaterSwimPoint(playerPos, 8, Math.min(38, maxSpawnDist), true);
        if (pt) {
          if (this.world.isWarmOceanAt(pt.x, pt.z)) {
            const schoolCount = 2 + Math.floor(Math.random() * 2);
            for (let fi = 0; fi < schoolCount && this._fish.length + fi < maxFishCap; fi++) {
              const offsetPt = new THREE.Vector3(
                pt.x + (Math.random() - 0.5) * 3.5,
                pt.y + (Math.random() - 0.5) * 1.2,
                pt.z + (Math.random() - 0.5) * 3.5,
              );
              this.trySpawnNaturalMob('fish', offsetPt, nextMobId('fish'));
            }
          } else {
            this.trySpawnNaturalMob('fish', pt, nextMobId('fish'));
          }
        }
      }
    }

    // Cave Spiders every 12s inside caves
    this.caveSpiderRespawnTimer += dt;
    if (this.caveSpiderRespawnTimer >= 12) {
      this.caveSpiderRespawnTimer = 0;
      if (allowWildSpawns && caveSpiderCount < 6) {
        const pt = this.world.findDeepCavePoint(playerPos, 10, maxSpawnDist, 152);
        if (pt) {
          this.trySpawnNaturalMob('cave_spider', pt, nextMobId('cspider'));
        }
      }
    }

    // Skeleton Prospectors every 18s in deep caves
    this.skeletonProspectorRespawnTimer += dt;
    if (this.skeletonProspectorRespawnTimer >= 18) {
      this.skeletonProspectorRespawnTimer = 0;
      if (allowWildSpawns && skProspectorCount < 4) {
        const pt = this.world.findDeepCavePoint(playerPos, 10, maxSpawnDist, 146);
        if (pt) {
          this.trySpawnNaturalMob('skeleton_prospector', pt, nextMobId('skprosp'));
        }
      }
    }

    // Ocean Squids every 12s at mid-depth (-5..-15)
    this.squidRespawnTimer += dt;
    if (this.squidRespawnTimer >= 12) {
      this.squidRespawnTimer = 0;
      if (allowWildSpawns && squidCount < 7) {
        const pt = this.world.findOceanSwimPoint(playerPos, 10, maxSpawnDist, 5, 15);
        if (pt) {
          this.trySpawnNaturalMob('squid', pt, nextMobId('squid'));
        }
      }
    }

    // Deep Ocean Anglerfish every 18s (<= WATER_LEVEL - 10)
    this.anglerRespawnTimer += dt;
    if (this.anglerRespawnTimer >= 18) {
      this.anglerRespawnTimer = 0;
      if (allowWildSpawns && anglerCount < 4) {
        const pt = this.world.findOceanSwimPoint(playerPos, 12, maxSpawnDist, 10, 17);
        if (pt) {
          this.trySpawnNaturalMob('anglerfish', pt, nextMobId('angler'));
        }
      }
    }

    // Warm Ocean Seabed Giant Clams every 10s
    this.giantClamRespawnTimer += dt;
    if (this.giantClamRespawnTimer >= 10) {
      this.giantClamRespawnTimer = 0;
      if (allowWildSpawns && this._giantClams.length < 5) {
        const pt = this.world.findOceanSwimPoint(playerPos, 8, Math.min(44, maxSpawnDist), 3.5, 17);
        if (pt && this.world.isWarmOceanAt(pt.x, pt.z)) {
          const gy = this.findGroundUnder(pt.x, pt.y + 1, pt.z, 0.45);
          if (gy < WATER_LEVEL - 2.5) {
            pt.y = gy;
            this.trySpawnNaturalMob('giant_clam', pt, nextMobId('gclam'));
          }
        }
      }
    }

    // Sharks in Oceans & much more frequently around Sunken Ships
    this.sharkRespawnTimer += dt;
    const nearShip = getNearestSunkenShipCandidate(playerPos.x, playerPos.z, this.world.seed);
    const shipClose = nearShip && nearShip.dist < Math.min(72, maxRenderDist);
    if (this.sharkRespawnTimer >= (shipClose ? 6.0 : 15.0)) {
      this.sharkRespawnTimer = 0;
      const sharkCap = shipClose ? 6 : 4;
      if (allowWildSpawns && this._sharks.length < sharkCap) {
        const anchor = shipClose
          ? new THREE.Vector3(nearShip.ship.cx, WATER_LEVEL - 4, nearShip.ship.cz)
          : playerPos;
        const pt = this.world.findOceanSwimPoint(anchor, shipClose ? 8 : 12, shipClose ? 32 : maxSpawnDist, 2, 13);
        if (pt && pt.distanceTo(playerPos) >= 12 && pt.distanceTo(playerPos) <= maxSpawnDist) {
          this.trySpawnNaturalMob('shark', pt, nextMobId('shark'));
        }
      }
    }

    // Night Hostile Spawning
    if (isNight) {
      this.skeletonSquadTimer += dt;
      if (this.skeletonSquadTimer >= 55) {
        this.skeletonSquadTimer = 0;
        if (allowWildSpawns && totalSkeletons < 6) {
          const squadCenter = this.randomNightSpawnPoint(playerPos);
          if (squadCenter && squadCenter.distanceToSquared(playerPos) <= maxSpawnDist * maxSpawnDist) {
            const squadSize = 2 + Math.floor(Math.random() * 2);
            const squadId = nextMobId('sksquad');
            for (let i = 0; i < squadSize; i++) {
              const pt =
                i === 0
                  ? squadCenter
                  : this.tryRandomDrySurfacePoint(squadCenter.x, squadCenter.z, 4.5);
              if (!pt) continue;
              const skType: MobType =
                i === 0 || Math.random() < 0.65
                  ? 'skeleton_guard'
                  : 'skeleton_archer';
              this.trySpawnNaturalMob(skType, pt, squadId);
            }
          }
        }
      }

      this.orcSpawnTimer += dt;
      if (this.orcSpawnTimer >= 42) {
        this.orcSpawnTimer = 0;
        if (allowWildSpawns && orcCount < 3) {
          let pt: THREE.Vector3 | null = null;
          if (this._skeletons.length > 0 && Math.random() < 0.65) {
            const sk =
              this._skeletons[Math.floor(Math.random() * this._skeletons.length)];
            pt = this.tryRandomDrySurfacePoint(sk.pos.x, sk.pos.z, 10);
          } else {
            pt = this.randomNightSpawnPoint(playerPos);
          }
          if (pt && pt.distanceToSquared(playerPos) <= maxSpawnDist * maxSpawnDist) {
            this.trySpawnNaturalMob('orc', pt, nextMobId('orc'));
          }
        }
      }
    } else {
      this.skeletonSquadTimer = 38;
      this.orcSpawnTimer = 28;
    }

    // Wasteland biome spawns (day AND night): frequent Mud Goblins and frequent Orcs
    this.wastelandMudGoblinTimer += dt;
    if (this.wastelandMudGoblinTimer >= 9) {
      this.wastelandMudGoblinTimer = 0;
      let wildMudCount = 0;
      for (const vg of this._villagerGoblins) {
        if (vg.type === 'goblin_mud' && !vg.isMotherSummoned) wildMudCount++;
      }
      if (allowWildSpawns && wildMudCount < 7) {
        const pt = this.randomWastelandSurfacePoint(playerPos.x, playerPos.z, maxSpawnDist, true);
        if (pt && pt.distanceTo(playerPos) >= 14) {
          this.trySpawnNaturalMob('goblin_mud', pt, nextMobId('gmud'));
        }
      }
    }

    this.wastelandOrcTimer += dt;
    if (this.wastelandOrcTimer >= 11) {
      this.wastelandOrcTimer = 0;
      if (allowWildSpawns && orcCount < 5) {
        const pt = this.randomWastelandSurfacePoint(playerPos.x, playerPos.z, maxSpawnDist, false);
        if (pt && pt.distanceTo(playerPos) >= 14) {
          this.trySpawnNaturalMob('orc', pt, nextMobId('worc'));
        }
      }
    }

    this.updateEffects(dt);

    const newSpawns = this._newSpawns;
    newSpawns.length = 0;
    const deadMobs = this._deadMobs;
    deadMobs.clear();
    const sunDeadMobs = this._sunDeadMobs;
    sunDeadMobs.clear();

    const rabbits = this._rabbits;
    const boars = this._boars;
    const wolves = this._wolves;
    const bears = this._bears;
    const skeletons = this._skeletons;
    const orcs = this._orcs;
    const villagerGoblins = this._villagerGoblins;

    this._snapshot.length = 0;
    const mobById = this._mobById;
    mobById.clear();
    for (const m of this.mobs) {
      this._snapshot.push(m);
      mobById.set(m.id, m);
    }

    // Precompute coordinated Goblin Village Rally against nearby skeletons
    const ralliedCamps = this._ralliedCamps;
    ralliedCamps.clear();
    const ralliedGoblinIds = this._ralliedGoblinIds;
    ralliedGoblinIds.clear();
    if (skeletons.length > 0 && villagerGoblins.length > 0) {
      for (const vg of villagerGoblins) {
        if (vg.hp <= 0) continue;
        for (const sk of skeletons) {
          if (sk.hp <= 0) continue;
          if (vg.pos.distanceToSquared(sk.pos) <= 24 * 24) {
            if (vg.campId) ralliedCamps.add(vg.campId);
            ralliedGoblinIds.add(vg.id);
            break;
          }
        }
      }
      if (ralliedGoblinIds.size > 0 || ralliedCamps.size > 0) {
        for (const vg of villagerGoblins) {
          if (vg.campId && ralliedCamps.has(vg.campId)) {
            ralliedGoblinIds.add(vg.id);
          } else {
            for (const rid of ralliedGoblinIds) {
              const ally = mobById.get(rid);
              if (ally && ally.pos.distanceToSquared(vg.pos) <= 26 * 26) {
                ralliedGoblinIds.add(vg.id);
                break;
              }
            }
          }
        }
      }
    }

    // Update flying arrows first
    this.updateArrows(
      dt,
      playerPos,
      isPlayerCreative,
      onDamagePlayer,
      deadMobs,
      onPlayerArrowHit,
      onRemotePlayerArrowHit,
    );
    this._lastPlayerPos.copy(playerPos);
    const visDistSq = (maxRenderDist + 4) * (maxRenderDist + 4);
    const simLodDist = Math.min(28, maxRenderDist * 0.55);
    const simLodDistSq = simLodDist * simLodDist;

    for (let mIdx = 0; mIdx < this._snapshot.length; mIdx++) {
      const mob = this._snapshot[mIdx];
      if (deadMobs.has(mob.id) || this.deferredDeadMobs.has(mob.id) || mob.hp <= 0) continue;
      if (
        !Number.isFinite(mob.pos.x) ||
        !Number.isFinite(mob.pos.y) ||
        !Number.isFinite(mob.pos.z)
      ) {
        if (mob.kingCrabHomePos) {
          mob.pos.copy(mob.kingCrabHomePos);
          mob.vel.set(0, 0, 0);
        } else {
          deadMobs.add(mob.id);
          continue;
        }
      }

      const distSqToPlayer = mob.pos.distanceToSquared(playerPos);
      const isVisible = distSqToPlayer <= visDistSq;
      if (mob.group.visible !== isVisible) mob.group.visible = isVisible;
      if (!isVisible && mob.type !== 'goblin_helper' && !(mob.type === 'camel' && mob.tamed)) {
        // Hibernate out-of-range persistent bosses / tigers so they use 0% CPU & GPU
        continue;
      }
      if (mob.primaryShadowMeshes) {
        const castMobShadow = this.shadowsEnabled && isVisible && distSqToPlayer <= 28 * 28;
        for (const sm of mob.primaryShadowMeshes) {
          if (sm.castShadow !== castMobShadow) sm.castShadow = castMobShadow;
        }
      }

      // Bedrock-style simulation LOD throttling beyond active close simulation distance
      let stepDt = dt;
      if (
        mob.type !== 'lich' &&
        mob.type !== 'lich_hand' &&
        mob.type !== 'king_crab' &&
        mob.type !== 'giant_octopus' &&
        !(mob.type === 'shark' && playerInjured) &&
        distSqToPlayer > simLodDistSq
      ) {
        if ((this.lodTick + mIdx) % 3 !== 0) continue;
        stepDt = Math.min(0.15, dt * 3);
      }

      if (mob.highlightTimer !== undefined && mob.highlightTimer > 0) {
        mob.highlightTimer = Math.max(0, mob.highlightTimer - stepDt);
      }

      if (mob.poisonTimer > 0) {
        const step = Math.min(stepDt, mob.poisonTimer);
        mob.poisonTimer = Math.max(0, mob.poisonTimer - stepDt);
        mob.hp -= mob.poisonDps * step;
        if (Math.random() < stepDt * 4.5) {
          mob.hurtFlash = 0.16;
          mob.hurtKind = 'poison';
          _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y * 1.4, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'poison', 1, 1.1, 0.09, -1.0, 1.1, 0.45);
        }
        if (mob.hp <= 0) {
          deadMobs.add(mob.id);
          const xpVal = rollMobXp(mob.type, mob.isLeader);
          if (xpVal > 0) {
            _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
            this.spawnXpOrbs(_emitOrigin, xpVal);
          }
          onMobEffectKill?.(mob.name, this.rollDrops(mob), 0, rollMobSilver(mob.type));
          continue;
        }
      }

      mob.attackCooldown = Math.max(0, mob.attackCooldown - stepDt);
      mob.hurtFlash = Math.max(0, mob.hurtFlash - stepDt);
      mob.respawnGrace = Math.max(0, mob.respawnGrace - stepDt);
      mob.jumpCooldown = Math.max(0, mob.jumpCooldown - stepDt);
      mob.grazeCooldown = Math.max(0, mob.grazeCooldown - stepDt);
      if (mob.lungeTimer !== undefined && mob.lungeTimer > 0) {
        mob.lungeTimer = Math.max(0, mob.lungeTimer - stepDt);
      }
      if (mob.lungeCooldown !== undefined && mob.lungeCooldown > 0) {
        mob.lungeCooldown = Math.max(0, mob.lungeCooldown - stepDt);
      }
      if (mob.kickCooldown !== undefined && mob.kickCooldown > 0) {
        mob.kickCooldown = Math.max(0, mob.kickCooldown - stepDt);
      }
      if (mob.squidInkCooldown !== undefined) {
        mob.squidInkCooldown = Math.max(0, mob.squidInkCooldown - stepDt);
      }
      if (mob.inkDisorientTimer !== undefined && mob.inkDisorientTimer > 0) {
        mob.inkDisorientTimer = Math.max(0, mob.inkDisorientTimer - stepDt);
      }
      if (mob.scatterFleeTimer !== undefined && mob.scatterFleeTimer > 0) {
        mob.scatterFleeTimer = Math.max(0, mob.scatterFleeTimer - stepDt);
      }
      if (mob.scarecrowFearTimer !== undefined && mob.scarecrowFearTimer > 0) {
        mob.scarecrowFearTimer = Math.max(0, mob.scarecrowFearTimer - stepDt);
      }
      if (mob.mudThrowTimer !== undefined && mob.mudThrowTimer > 0) {
        mob.mudThrowTimer = Math.max(0, mob.mudThrowTimer - stepDt);
      }
      if (mob.wallowCooldown !== undefined && mob.wallowCooldown > 0) {
        mob.wallowCooldown = Math.max(0, mob.wallowCooldown - stepDt);
      }
      if (mob.isMounted) {
        mob.vel.set(0, 0, 0);
        mob.group.position.copy(mob.pos);
        continue;
      }
      if (mob.type === 'solifuge' && mob.isBurrowed) {
        mob.group.visible = false;
        mob.vel.set(0, 0, 0);
        if (distSqToPlayer >= 20 * 20) {
          mob.isBurrowed = false;
          mob.provoked = false;
          mob.aggressive = false;
          mob.hp = mob.maxHp;
          mob.group.visible = distSqToPlayer <= visDistSq;
          _emitOrigin.set(mob.pos.x, mob.pos.y + 0.25, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'mud', 8, 2.2, 0.11, 14, 1.5, 0.45);
        }
        continue;
      }
      if (mob.type === 'goblin_helper') {
        mob.helperLifetime = (mob.helperLifetime ?? 10.0) - stepDt;
        if (mob.helperLifetime <= 0) {
          _emitOrigin.set(mob.pos.x, mob.pos.y + 0.65, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'poison', 6, 2.0, 0.12, -1.0, 1.4, 0.45);
          deadMobs.add(mob.id);
          continue;
        }
      }
      mob.isBurningInSun = false;

      if (isPlayerCreative) {
        mob.provoked = false;
        if (
          mob.type === 'wolf' ||
          mob.type === 'coyote' ||
          mob.type === 'boar' ||
          mob.type === 'solifuge' ||
          mob.type === 'camel' ||
          mob.type === 'jerboa' ||
          mob.type === 'irradiated_boar'
        ) {
          mob.aggressive = false;
        }
      }

      // Skeleton Prospector bone pile: revives once at 50% max HP when player turns away!
      if (mob.isDownedPile) {
        let playerLookingAtMob = false;
        if (playerLookDir) {
          _tmpVec1.set(mob.pos.x - playerPos.x, 0, mob.pos.z - playerPos.z);
          const hd = _tmpVec1.length();
          if (hd > 0.01 && hd < 24) {
            _tmpVec1.divideScalar(hd);
            const lookHorizLen = Math.hypot(playerLookDir.x, playerLookDir.z) || 1;
            const dot =
              (_tmpVec1.x * playerLookDir.x + _tmpVec1.z * playerLookDir.z) / lookHorizLen;
            playerLookingAtMob = dot > 0.28;
          }
        }
        if (!playerLookingAtMob) {
          mob.isDownedPile = false;
          mob.revivedOnce = true;
          mob.hp = Math.round(mob.maxHp * 0.5);
          mob.hurtFlash = 0.4;
          mob.hurtKind = 'magic';
          mob.group.rotation.x = 0;
          mob.group.scale.y = 1.0;
          soundEngine.playSkeletonRevive();
          _emitOrigin.set(mob.pos.x, mob.pos.y + 0.85, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'ember', 10, 2.5, 0.11, -1.2, 1.8, 0.55);
        }
        continue;
      }

      // Daylight burn for night monsters exposed to open sky (exempt inside Infected Forest!)
      if (!isNight && this.isNightMob(mob.type) && !this.world.isInfectedAt(mob.pos.x, mob.pos.z)) {
        const exposed = !this.world.isShadedAt(
          Math.floor(mob.pos.x),
          Math.floor(mob.pos.y + 1),
          Math.floor(mob.pos.z),
        );
        const underRoof = this.buildings.getFloorTopAt(
          mob.pos.x,
          mob.pos.y + 2.6,
          mob.pos.z,
          0.4,
        );
        if (exposed && underRoof === null) {
          mob.isBurningInSun = true;
          mob.sunParticleTimer += stepDt;
          if (mob.sunParticleTimer >= 0.13) {
            mob.sunParticleTimer = 0;
            _emitOrigin.set(
              mob.pos.x,
              mob.pos.y + mob.hitBoxHalf.y * 1.15,
              mob.pos.z,
            );
            this.spawnParticles(_emitOrigin, 'fire', 2, 0.9, 0.13, -2.4, 1.8, 0.48);
            this.spawnParticles(_emitOrigin, 'ember', 1, 1.1, 0.08, -2.8, 2.2, 0.42);
            if (Math.random() < 0.65) {
              this.spawnParticles(_emitOrigin, 'smoke', 1, 0.7, 0.14, -1.6, 1.3, 0.55);
            }
          }

          mob.sunBurnTick += stepDt;
          if (mob.sunBurnTick >= 1.0) {
            mob.sunBurnTick = 0;
            mob.hp -= 3.5;
            mob.hurtFlash = 0.28;
            mob.hurtKind = 'sun';
            _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y, mob.pos.z);
            this.spawnParticles(
              _emitOrigin,
              'fire',
              5,
              2.2,
              0.13,
              -2.2,
              2.0,
              0.55,
            );
            if (mob.hp <= 0) {
              sunDeadMobs.add(mob.id);
              deadMobs.add(mob.id);
              continue;
            }
          }
        }
      }

      const distToPlayer = mob.pos.distanceTo(playerPos);

      // Proximity ambient mob calls (solifuge runs silently and never vocalizes!)
      if (
        distToPlayer < 26 &&
        mob.type !== 'fish' &&
        mob.type !== 'solifuge' &&
        !mob.isRoosting &&
        !mob.isBurrowed
      ) {
        mob.ambientVoiceTimer = (mob.ambientVoiceTimer ?? 6) - stepDt;
        if (mob.ambientVoiceTimer <= 0) {
          mob.ambientVoiceTimer =
            mob.type === 'lich'
              ? 7 + Math.random() * 6
              : mob.type === 'wolf' || mob.type === 'coyote'
              ? 10 + Math.random() * 14
              : 8 + Math.random() * 15;
          const prox = Math.max(0.18, 1 - distToPlayer / 26);
          soundEngine.playMobAmbient(mob.type, prox);
        }
      }

      let moveDirX = 0;
      let moveDirZ = 0;
      let currentSpeed = mob.speed * 0.34;
      let forcedLookTarget: THREE.Vector3 | null = null;
      let isGrazing = false;
      let isStalking = false;
      let isWallowing = false;

      // Scarecrow fear trigger for neutral & peaceful mobs within 5 blocks (scares for 3s)
      if (
        this.scarecrows &&
        this.scarecrows.scarecrows.length > 0 &&
        (mob.type === 'rabbit' ||
          mob.type === 'fox' ||
          mob.type === 'jerboa' ||
          mob.type === 'scarab' ||
          mob.type === 'crab' ||
          (mob.type === 'camel' && !mob.tamed && !mob.provoked) ||
          ((mob.type === 'boar' || mob.type === 'irradiated_boar' || mob.type === 'wolf' || mob.type === 'coyote' || mob.type === 'solifuge') &&
            !mob.provoked &&
            !mob.aggressive) ||
          (mob.type === 'prospector_goblin' && !mob.provoked))
      ) {
        for (const sc of this.scarecrows.scarecrows) {
          const dx = mob.pos.x - sc.x;
          const dz = mob.pos.z - sc.z;
          if (dx * dx + dz * dz <= 25 && Math.abs(mob.pos.y - sc.y) < 3.5) {
            mob.scarecrowFearTimer = 3.0;
            if (!mob.scarecrowFearOrigin) mob.scarecrowFearOrigin = new THREE.Vector3();
            mob.scarecrowFearOrigin.set(sc.x, sc.y, sc.z);
            break;
          }
        }
      }

      // Water / Swimming & Drowning check for Mobs (Lich and Bone Hands don't drown)
      const mFloorX = Math.floor(mob.pos.x);
      const mFloorZ = Math.floor(mob.pos.z);
      const bodyY = Math.floor(mob.pos.y + 0.15);
      const headY = Math.floor(mob.pos.y + mob.hitBoxHalf.y * 1.4);
      const inWater =
        this.isWaterAtBlock(mFloorX, bodyY, mFloorZ) ||
        this.isWaterAtBlock(mFloorX, headY, mFloorZ);
      const headSubmerged = this.isWaterAtBlock(mFloorX, headY, mFloorZ);

      if (
        headSubmerged &&
        !this.isUndeadMob(mob.type) &&
        mob.type !== 'crab' &&
        mob.type !== 'fish' &&
        mob.type !== 'squid' &&
        mob.type !== 'anglerfish' &&
        mob.type !== 'king_crab' &&
        mob.type !== 'giant_clam' &&
        mob.type !== 'shark' &&
        mob.type !== 'baby_octopus' &&
        mob.type !== 'knight_octopus' &&
        mob.type !== 'giant_octopus'
      ) {
        mob.oxygen = Math.max(0, mob.oxygen - stepDt);
        if (mob.oxygen <= 0) {
          mob.drownTick += stepDt;
          if (mob.drownTick >= 1.0) {
            mob.drownTick = 0;
            mob.hp -= 2;
            if (mob.hp <= 0) {
              deadMobs.add(mob.id);
              continue;
            }
          }
        }
      } else {
        mob.oxygen = Math.min(10, mob.oxygen + stepDt * 3);
        mob.drownTick = 0;
      }

      // Resolve valid non-player retaliation target (e.g. infected_rabbit or helper goblin that attacked this mob)
      let retaliateTarget: MobActor | null = null;
      let retaliateDist = Infinity;
      if (mob.targetMobId) {
        const cand = mobById.get(mob.targetMobId);
        if (
          cand &&
          cand.id !== mob.id &&
          cand.hp > 0 &&
          !deadMobs.has(cand.id)
        ) {
          const dRet = cand.pos.distanceTo(mob.pos);
          if (dRet < 30) {
            retaliateTarget = cand;
            retaliateDist = dRet;
          } else {
            mob.targetMobId = null;
          }
        } else {
          mob.targetMobId = null;
        }
      }

      if ((mob.scatterFleeTimer ?? 0) > 0) {
        _tmpDir.copy(mob.pos).sub(playerPos);
        _tmpDir.y = 0;
        if (_tmpDir.lengthSq() < 0.01) _tmpDir.set(Math.cos(mob.wanderAngle), 0, Math.sin(mob.wanderAngle));
        _tmpDir.normalize();
        moveDirX = _tmpDir.x;
        moveDirZ = _tmpDir.z;
        currentSpeed = mob.speed * 1.25;
      } else if ((mob.scarecrowFearTimer ?? 0) > 0 && mob.scarecrowFearOrigin) {
        _tmpDir.copy(mob.pos).sub(mob.scarecrowFearOrigin);
        _tmpDir.y = 0;
        if (_tmpDir.lengthSq() < 0.01) _tmpDir.set(Math.cos(mob.wanderAngle), 0, Math.sin(mob.wanderAngle));
        _tmpDir.normalize();
        moveDirX = _tmpDir.x;
        moveDirZ = _tmpDir.z;
        currentSpeed = mob.speed * 1.35;
      } else
      if (mob.type === 'rabbit') {
        let mate: MobActor | null = null;
        for (let i = 0; i < rabbits.length; i++) {
          const r = rabbits[i];
          if (r.id !== mob.id && !deadMobs.has(r.id) && r.pos.distanceToSquared(mob.pos) < 100) {
            mate = r;
            break;
          }
        }
        if (mate && rabbits.length + newSpawns.length < 34) {
          mob.breedTimer += stepDt;
          if (mob.breedTimer >= 120) {
            mob.breedTimer = 0;
            mate.breedTimer = 0;
            newSpawns.push({
              type: 'rabbit',
              pos: this.randomSurfacePoint(mob.pos.x, mob.pos.z, 2.5),
              packId: mob.packId,
            });
          }
        } else {
          mob.breedTimer = Math.max(0, mob.breedTimer - stepDt * 0.25);
        }

        if (retaliateTarget) {
          mob.grazeTimer = 0;
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.55 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            const res = this.damageMob(
              retaliateTarget.id,
              1.0,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else {
          let threat: THREE.Vector3 | null = null;
          if (!isPlayerCreative && distToPlayer < 9.5) {
            threat = playerPos;
          } else {
            for (const w of wolves) {
              if (w.pos.distanceToSquared(mob.pos) < 130) {
                threat = w.pos;
                break;
              }
            }
            if (!threat) {
              for (const f of this._foxes) {
                if (!deadMobs.has(f.id) && f.pos.distanceToSquared(mob.pos) < 120) {
                  threat = f.pos;
                  break;
                }
              }
            }
            if (!threat) {
              for (const c of this._coyotes) {
                if (!deadMobs.has(c.id) && c.pos.distanceToSquared(mob.pos) < 130) {
                  threat = c.pos;
                  break;
                }
              }
            }
          }

          if (threat) {
            mob.grazeTimer = 0;
            _tmpDir.copy(mob.pos).sub(threat);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            }
          } else if (mob.grounded && !inWater) {
            // Calm grazing on grass/turf
            if (mob.grazeTimer > 0) {
              mob.grazeTimer = Math.max(0, mob.grazeTimer - stepDt);
              isGrazing = true;
              if (Math.random() < stepDt * 2.1) {
                _emitOrigin.set(mob.pos.x, mob.pos.y + 0.14, mob.pos.z);
                this.spawnParticles(_emitOrigin, 'grass', 1, 1.0, 0.055, 10, 1.3, 0.32);
              }
            } else if (mob.grazeCooldown <= 0) {
              const bx = Math.floor(mob.pos.x);
              const by = Math.floor(mob.pos.y);
              const bz = Math.floor(mob.pos.z);
              const feetBlk = this.world.getBlockLoaded(bx, by, bz);
              const underBlk = this.world.getBlockLoaded(bx, by - 1, bz);
              if (
                feetBlk === BlockId.TallGrass ||
                feetBlk === BlockId.LongGrass ||
                underBlk === BlockId.Turf
              ) {
                mob.grazeTimer = 2.4 + Math.random() * 2.5;
                mob.grazeCooldown = 6.5 + Math.random() * 7.5;
                isGrazing = true;
              } else {
                mob.grazeCooldown = 2.0;
              }
            }
          }
        }
      } else if (mob.type === 'boar' || mob.type === 'irradiated_boar') {
        if (mob.type === 'boar') {
          let mate: MobActor | null = null;
          for (let i = 0; i < boars.length; i++) {
            const b = boars[i];
            if (b.id !== mob.id && !deadMobs.has(b.id) && b.pos.distanceToSquared(mob.pos) < 144) {
              mate = b;
              break;
            }
          }
          if (mate && boars.length + newSpawns.length < 24) {
            mob.breedTimer += stepDt;
            if (mob.breedTimer >= 240) {
              mob.breedTimer = 0;
              mate.breedTimer = 0;
              newSpawns.push({
                type: 'boar',
                pos: this.randomSurfacePoint(mob.pos.x, mob.pos.z, 3.0),
                packId: mob.packId,
              });
            }
          } else {
            mob.breedTimer = Math.max(0, mob.breedTimer - stepDt * 0.25);
          }
        }

        const chasePlayer =
          !isPlayerCreative &&
          mob.provoked &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 22 &&
          (!retaliateTarget || distToPlayer < retaliateDist);

        if (inWater && mob.isMuddy) {
          mob.isMuddy = false;
          if (mob.mudOverlayGroup) mob.mudOverlayGroup.visible = false;
        }

        if (chasePlayer) {
          mob.grazeTimer = 0;
          mob.wallowTimer = 0;
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          mob.grazeTimer = 0;
          mob.wallowTimer = 0;
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            const res = this.damageMob(
              retaliateTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else {
          if (distToPlayer > 26 || isPlayerCreative) {
            mob.provoked = false;
            mob.aggressive = false;
          }
          if (mob.grounded && !inWater) {
            if ((mob.wallowTimer ?? 0) > 0) {
              mob.wallowTimer = Math.max(0, (mob.wallowTimer ?? 0) - stepDt);
              isWallowing = true;
              moveDirX = 0;
              moveDirZ = 0;
              currentSpeed = 0;
              if (!mob.isMuddy) {
                mob.isMuddy = true;
                if (mob.mudOverlayGroup) mob.mudOverlayGroup.visible = true;
              }
              if (Math.random() < stepDt * 4.0) {
                _emitOrigin.set(mob.pos.x, mob.pos.y + 0.18, mob.pos.z);
                this.spawnParticles(_emitOrigin, 'mud', 2, 1.6, 0.08, 12, 1.4, 0.4);
              }
            } else {
              const bx = Math.floor(mob.pos.x);
              const by = Math.floor(mob.pos.y);
              const bz = Math.floor(mob.pos.z);
              const underBlk = this.world.getBlockLoaded(bx, by - 1, bz);
              const feetBlk = this.world.getBlockLoaded(bx, by, bz);
              const nearMud =
                underBlk === BlockId.Mud ||
                this.world.getBlockLoaded(bx + 1, by - 1, bz) === BlockId.Mud ||
                this.world.getBlockLoaded(bx - 1, by - 1, bz) === BlockId.Mud ||
                this.world.getBlockLoaded(bx, by - 1, bz + 1) === BlockId.Mud ||
                this.world.getBlockLoaded(bx, by - 1, bz - 1) === BlockId.Mud;
              if (mob.type === 'boar' && nearMud && (mob.wallowCooldown ?? 0) <= 0) {
                mob.wallowTimer = 2.6 + Math.random() * 1.4;
                mob.wallowCooldown = 14 + Math.random() * 10;
                mob.grazeTimer = 0;
                isWallowing = true;
              } else if (mob.grazeTimer > 0) {
                mob.grazeTimer = Math.max(0, mob.grazeTimer - stepDt);
                isGrazing = true;
                if (Math.random() < stepDt * 2.2) {
                  _emitOrigin.set(mob.pos.x, mob.pos.y + 0.16, mob.pos.z);
                  this.spawnParticles(_emitOrigin, 'grass', 1, 1.1, 0.065, 11, 1.4, 0.35);
                }
              } else if (mob.grazeCooldown <= 0) {
                if (
                  feetBlk === BlockId.TallGrass ||
                  feetBlk === BlockId.LongGrass ||
                  underBlk === BlockId.Turf
                ) {
                  mob.grazeTimer = 2.6 + Math.random() * 2.8;
                  mob.grazeCooldown = 7.5 + Math.random() * 8.5;
                  isGrazing = true;
                } else {
                  mob.grazeCooldown = 2.5;
                }
              }
            }
          }
        }
      } else if (mob.type === 'wolf') {
        mob.hunger = Math.max(0, mob.hunger - stepDt * 0.35);

        let mate: MobActor | null = null;
        for (let i = 0; i < wolves.length; i++) {
          const w = wolves[i];
          if (w.id !== mob.id && !deadMobs.has(w.id) && w.pos.distanceToSquared(mob.pos) < 196) {
            mate = w;
            break;
          }
        }
        if (mate && wolves.length + newSpawns.length < 18) {
          mob.breedTimer += stepDt;
          if (mob.breedTimer >= 600) {
            mob.breedTimer = 0;
            mate.breedTimer = 0;
            newSpawns.push({
              type: 'wolf',
              pos: this.randomSurfacePoint(mob.pos.x, mob.pos.z, 3.0),
              packId: mob.packId,
            });
          }
        } else {
          mob.breedTimer = Math.max(0, mob.breedTimer - stepDt * 0.25);
        }

        let nearbyWolves = 0;
        for (const w of wolves) {
          if (w.pos.distanceToSquared(mob.pos) < 196) nearbyWolves++;
        }

        const packAggro =
          !isPlayerCreative &&
          nearbyWolves >= 3 &&
          distToPlayer < 16 &&
          mob.respawnGrace <= 0;

        let nearestRabbit: MobActor | null = null;
        let nearestRabbitDistSq = 28 * 28;
        for (const r of rabbits) {
          if (deadMobs.has(r.id)) continue;
          const d2 = r.pos.distanceToSquared(mob.pos);
          if (d2 < nearestRabbitDistSq) {
            nearestRabbitDistSq = d2;
            nearestRabbit = r;
          }
        }

        const starvingNoRabbits =
          !isPlayerCreative &&
          mob.hunger < 10 &&
          !nearestRabbit &&
          mob.respawnGrace <= 0;
        mob.aggressive =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          (mob.provoked || packAggro || starvingNoRabbits);

        const chasePlayer =
          !isPlayerCreative &&
          mob.aggressive &&
          distToPlayer < 24 &&
          (!retaliateTarget || distToPlayer < retaliateDist);

        if (chasePlayer) {
          if (mob.stalkTargetId !== 'player') {
            mob.stalkTargetId = 'player';
            mob.stalkTimer = !mob.provoked && distToPlayer > 5.0 ? 1.6 + Math.random() * 1.1 : 0;
          }
          if (!mob.provoked && mob.stalkTimer > 0 && distToPlayer > 4.5) {
            mob.stalkTimer = Math.max(0, mob.stalkTimer - stepDt);
            isStalking = true;
          }
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = isStalking ? mob.speed * 0.42 : mob.speed;
          }
          if (distToPlayer < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          mob.stalkTargetId = retaliateTarget.id;
          mob.stalkTimer = 0;
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            const res = this.damageMob(
              retaliateTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else if (mob.hunger < 60 && nearestRabbit) {
          const rDist = Math.sqrt(nearestRabbitDistSq);
          if (mob.stalkTargetId !== nearestRabbit.id) {
            mob.stalkTargetId = nearestRabbit.id;
            mob.stalkTimer = rDist > 4.5 ? 1.5 + Math.random() * 1.2 : 0;
          }
          if (mob.stalkTimer > 0 && rDist > 4.2) {
            mob.stalkTimer = Math.max(0, mob.stalkTimer - stepDt);
            isStalking = true;
          }
          _tmpDir.copy(nearestRabbit.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = isStalking ? mob.speed * 0.38 : mob.speed * 1.05;
          }
          if (nearestRabbitDistSq < 1.35 * 1.35) {
            deadMobs.add(nearestRabbit.id);
            mob.hunger = Math.min(100, mob.hunger + 45);
            mob.stalkTargetId = '';
          }
        } else {
          mob.stalkTargetId = '';
          mob.stalkTimer = 0;
        }
      } else if (mob.type === 'bear' || mob.type === 'brown_bear') {
        let mate: MobActor | null = null;
        if (mob.type === 'bear') {
          for (let i = 0; i < bears.length; i++) {
            const b = bears[i];
            if (b.id !== mob.id && !deadMobs.has(b.id) && b.pos.distanceToSquared(mob.pos) < 324) {
              mate = b;
              break;
            }
          }
          if (mate && bears.length + newSpawns.length < 10) {
            mob.breedTimer += stepDt;
            if (mob.breedTimer >= 900) {
              mob.breedTimer = 0;
              mate.breedTimer = 0;
              newSpawns.push({
                type: 'bear',
                pos: this.randomSurfacePoint(mob.pos.x, mob.pos.z, 3.5),
                packId: mob.packId,
              });
            }
          } else {
            mob.breedTimer = Math.max(0, mob.breedTimer - stepDt * 0.25);
          }
        }

        mob.aggressive = !isPlayerCreative;
        let helperBearTarget: MobActor | null = null;
        let helperBearDist = 18;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d < helperBearDist) {
            helperBearDist = d;
            helperBearTarget = hg;
          }
        }
        const chasePlayer =
          !isPlayerCreative &&
          distToPlayer < 18 &&
          (!helperBearTarget || distToPlayer < helperBearDist) &&
          (!retaliateTarget || distToPlayer < retaliateDist);
        const effBearTarget = helperBearTarget && (!retaliateTarget || helperBearDist <= retaliateDist) ? helperBearTarget : retaliateTarget;
        const effBearDist = helperBearTarget && (!retaliateTarget || helperBearDist <= retaliateDist) ? helperBearDist : retaliateDist;

        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 2.15 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.35;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (effBearTarget) {
          _tmpDir.copy(effBearTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (effBearDist < 2.15 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.35;
            const res = this.damageMob(
              effBearTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(effBearTarget.id);
              mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'fox') {
        let nearestPrey: MobActor | null = null;
        let nearestPreyDistSq = 26 * 26;
        for (const r of rabbits) {
          if (deadMobs.has(r.id)) continue;
          const d2 = r.pos.distanceToSquared(mob.pos);
          if (d2 < nearestPreyDistSq) {
            nearestPreyDistSq = d2;
            nearestPrey = r;
          }
        }
        if (!isPlayerCreative && distToPlayer < 10.5) {
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(mob.pos).sub(retaliateTarget.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
        } else if (mob.hunger < 70 && nearestPrey) {
          const pDist = Math.sqrt(nearestPreyDistSq);
          if (mob.stalkTargetId !== nearestPrey.id) {
            mob.stalkTargetId = nearestPrey.id;
            mob.stalkTimer = pDist > 4.2 ? 1.2 + Math.random() * 0.9 : 0;
          }
          if (mob.stalkTimer > 0 && pDist > 4.0) {
            mob.stalkTimer = Math.max(0, mob.stalkTimer - stepDt);
            isStalking = true;
          }
          _tmpDir.copy(nearestPrey.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = isStalking ? mob.speed * 0.42 : mob.speed;
          }
          if (nearestPreyDistSq < 1.35 * 1.35) {
            deadMobs.add(nearestPrey.id);
            mob.hunger = Math.min(100, mob.hunger + 40);
            mob.stalkTargetId = '';
          }
        } else {
          mob.hunger = Math.max(0, mob.hunger - stepDt * 0.25);
          mob.stalkTargetId = '';
        }
      } else if (mob.type === 'jerboa') {
        if (!isPlayerCreative && mob.provoked && (mob.kickCooldown ?? 0) <= 0 && distToPlayer < 12) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.2;
          }
          if (distToPlayer < 1.85) {
            mob.kickCooldown = 60;
            mob.provoked = false;
            mob.vel.y = 4.6;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(1, mob.name, mob.id, { poisonSecs: 0, poisonDps: 0, stunSecs: 2 });
          }
        } else {
          let threat: THREE.Vector3 | null = null;
          if (!isPlayerCreative && distToPlayer < 9.5) {
            threat = playerPos;
          } else {
            for (const c of this._coyotes) {
              if (!deadMobs.has(c.id) && c.pos.distanceToSquared(mob.pos) < 130) {
                threat = c.pos;
                break;
              }
            }
          }
          if (threat) {
            _tmpDir.copy(mob.pos).sub(threat);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            }
          }
        }
      } else if (mob.type === 'coyote') {
        mob.hunger = Math.max(0, mob.hunger - stepDt * 0.35);
        let nearbyCoyotes = 0;
        for (const c of this._coyotes) {
          if (c.pos.distanceToSquared(mob.pos) < 196) nearbyCoyotes++;
        }
        const packAggro = !isPlayerCreative && nearbyCoyotes >= 3 && distToPlayer < 16 && mob.respawnGrace <= 0;
        let nearestPrey: MobActor | null = null;
        let nearestPreyDistSq = 28 * 28;
        for (const j of this._jerboas) {
          if (deadMobs.has(j.id)) continue;
          const d2 = j.pos.distanceToSquared(mob.pos);
          if (d2 < nearestPreyDistSq) {
            nearestPreyDistSq = d2;
            nearestPrey = j;
          }
        }
        for (const r of rabbits) {
          if (deadMobs.has(r.id)) continue;
          const d2 = r.pos.distanceToSquared(mob.pos);
          if (d2 < nearestPreyDistSq) {
            nearestPreyDistSq = d2;
            nearestPrey = r;
          }
        }
        const starvingNoPrey = !isPlayerCreative && mob.hunger < 10 && !nearestPrey && mob.respawnGrace <= 0;
        mob.aggressive = !isPlayerCreative && mob.respawnGrace <= 0 && (mob.provoked || packAggro || starvingNoPrey);
        const chasePlayer = !isPlayerCreative && mob.aggressive && distToPlayer < 24 && (!retaliateTarget || distToPlayer < retaliateDist);
        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.0;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.0;
            const res = this.damageMob(retaliateTarget.id, mob.damage, mob.pos, false, true, false, false, mob.id);
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else if (mob.hunger < 60 && nearestPrey) {
          _tmpDir.copy(nearestPrey.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.05;
          }
          if (nearestPreyDistSq < 1.35 * 1.35) {
            deadMobs.add(nearestPrey.id);
            mob.hunger = Math.min(100, mob.hunger + 45);
          }
        }
      } else if (mob.type === 'amur_tiger') {
        mob.aggressive = !isPlayerCreative;
        if (!isPlayerCreative && distToPlayer < 26) {
          if ((mob.lungeCooldown ?? 0) <= 0 && distToPlayer > 3.2 && distToPlayer < 13 && (mob.lungeTimer ?? 0) <= 0) {
            mob.lungeTimer = 0.55;
            mob.lungeCooldown = 5.0;
            if (mob.grounded) {
              mob.vel.y = 4.4;
              mob.grounded = false;
            }
            soundEngine.playMobAttack(mob.type);
          }
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = (mob.lungeTimer ?? 0) > 0 ? mob.speed * 1.8 : mob.speed;
          }
          if (distToPlayer < 2.35 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 2.35 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            const res = this.damageMob(retaliateTarget.id, mob.damage, mob.pos, false, true, false, false, mob.id);
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'black_scorpion') {
        mob.aggressive = !isPlayerCreative;
        if (!isPlayerCreative && distToPlayer < 18 && (!retaliateTarget || distToPlayer < retaliateDist)) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.8 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id, { poisonSecs: 3, poisonDps: 1.5 });
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.8 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            const res = this.damageMob(retaliateTarget.id, mob.damage, mob.pos, false, true, false, false, mob.id);
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'solifuge') {
        if (!isPlayerCreative && mob.provoked && distToPlayer < 24) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.15;
          }
          if (distToPlayer < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.95;
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (!isPlayerCreative && distToPlayer < 11.5) {
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
        }
      } else if (mob.type === 'tokar') {
        mob.aggressive = !isPlayerCreative;
        if ((mob.tokarRepositionTimer ?? 0) > 0) {
          mob.tokarRepositionTimer = Math.max(0, (mob.tokarRepositionTimer ?? 0) - stepDt);
        }
        const chasePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 26 &&
          (!retaliateTarget || distToPlayer <= retaliateDist);
        const targetPos = chasePlayer ? playerPos : retaliateTarget ? retaliateTarget.pos : null;
        const targetDist = chasePlayer ? distToPlayer : retaliateTarget ? retaliateDist : Infinity;

        if (targetPos) {
          if ((mob.tokarCastTimer ?? 0) > 0) {
            mob.tokarCastTimer = Math.max(0, (mob.tokarCastTimer ?? 0) - stepDt);
            moveDirX = 0;
            moveDirZ = 0;
            currentSpeed = 0;
            forcedLookTarget = targetPos;
            if (Math.random() < stepDt * 7) {
              _emitOrigin.set(mob.pos.x, mob.pos.y + 1.05, mob.pos.z);
              this.spawnParticles(_emitOrigin, 'poison', 1, 1.3, 0.09, -0.4, 1.0, 0.38);
            }
            if ((mob.tokarCastTimer ?? 0) <= 0) {
              const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.05, mob.pos.z);
              const aim = new THREE.Vector3(targetPos.x, targetPos.y + 0.95, targetPos.z);
              const d = origin.distanceTo(aim);
              const spd = 18.5;
              const tt = d / spd;
              aim.y += 0.5 * 5.5 * tt * tt * 0.9;
              const dir = aim.sub(origin);
              if (dir.lengthSq() > 0.001) {
                dir.normalize();
                const sMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
                const sMesh = new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.24), sMat);
                sMesh.position.copy(origin);
                this.container.add(sMesh);
                this.poisonSpits.push({
                  pos: origin,
                  vel: dir.multiplyScalar(spd),
                  damage: 5,
                  life: 2.8,
                  ownerId: mob.id,
                  mesh: sMesh,
                });
                soundEngine.playMobAttack(mob.type);
              }
              mob.attackCooldown = 3.2;
              mob.tokarRepositionTimer = 2.4;
            }
          } else if ((mob.tokarRepositionTimer ?? 0) > 0) {
            _tmpDir.copy(targetPos).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              if (targetDist < 9.5) {
                moveDirX = -_tmpDir.x + -_tmpDir.z * 0.35 * mob.avoidSide;
                moveDirZ = -_tmpDir.z + _tmpDir.x * 0.35 * mob.avoidSide;
              } else {
                moveDirX = -_tmpDir.z * mob.avoidSide;
                moveDirZ = _tmpDir.x * mob.avoidSide;
              }
              const mLen = Math.hypot(moveDirX, moveDirZ) || 1;
              moveDirX /= mLen;
              moveDirZ /= mLen;
              currentSpeed = mob.speed;
            }
          } else if (targetDist <= 14.5 && mob.attackCooldown <= 0 && this.poisonSpits.length < 24) {
            mob.tokarCastTimer = 2.0;
            moveDirX = 0;
            moveDirZ = 0;
            currentSpeed = 0;
            forcedLookTarget = targetPos;
            soundEngine.playMobAlert(mob.type);
          } else {
            _tmpDir.copy(targetPos).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            }
            if (targetDist < 1.85 && mob.attackCooldown <= 0) {
              mob.attackCooldown = 1.3;
              if (chasePlayer) {
                soundEngine.playMobAttack(mob.type);
                onDamagePlayer(mob.damage, mob.name, mob.id);
              } else if (retaliateTarget) {
                const res = this.damageMob(
                  retaliateTarget.id,
                  mob.damage,
                  mob.pos,
                  false,
                  true,
                  false,
                  false,
                  mob.id,
                );
                if (res.killed) {
                  deadMobs.add(retaliateTarget.id);
                  mob.targetMobId = null;
                }
              }
            }
          }
        }
      } else if (mob.type === 'red_venomtooth') {
        mob.aggressive = !isPlayerCreative;
        const chasePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 26 &&
          (!retaliateTarget || distToPlayer <= retaliateDist);
        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.9 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.72;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.9 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.72;
            const res = this.damageMob(
              retaliateTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'scarab') {
        mob.scarabPhase = (mob.scarabPhase ?? 0) + stepDt * 4.6;
        const { hw, height } = this.getMobCollider(mob);
        this.resolveMobTerrainPushOut(mob.pos, hw, height);

        let goalX = Math.cos(mob.wanderAngle);
        let goalZ = Math.sin(mob.wanderAngle);
        let goalYVel = (mob.scarabVertBias ?? 0) + Math.sin(mob.scarabPhase) * 0.9;

        const fleePlayer = !isPlayerCreative && (distToPlayer < 6.8 || mob.hurtFlash > 0 || mob.provoked);
        if (fleePlayer) {
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            goalX = _tmpDir.x;
            goalZ = _tmpDir.z;
            goalYVel = 2.1;
            currentSpeed = mob.speed * 1.35;
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 1.6 + Math.random() * 2.4;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.15;
            mob.scarabVertBias = (Math.random() - 0.5) * 1.8;
          }
          currentSpeed = mob.speed * 0.85;
          const groundUnder = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.3, mob.pos.z, hw);
          const alt = mob.pos.y - groundUnder;
          if (alt < 2.2) goalYVel = Math.max(goalYVel, 2.0);
          else if (alt > 6.5) goalYVel = Math.min(goalYVel, -1.8);
          if (mob.pos.y < WATER_LEVEL + 1.8) goalYVel = 2.4;
        }

        const gLen = Math.hypot(goalX, goalZ);
        if (gLen > 0.001) {
          const gnx = goalX / gLen;
          const gnz = goalZ / gLen;
          if (
            this.collidesWorldAndBuildings(
              mob.pos.x + gnx * 1.4,
              mob.pos.y + 0.05,
              mob.pos.z + gnz * 1.4,
              hw,
              height,
            ).blocked
          ) {
            mob.wanderAngle += mob.avoidSide * Math.PI * 0.65;
            goalX = Math.cos(mob.wanderAngle);
            goalZ = Math.sin(mob.wanderAngle);
          }
        }

        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, goalX * currentSpeed, 8, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, goalZ * currentSpeed, 8, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, goalYVel, 6, stepDt);

        const nx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        if (!this.collidesWorldAndBuildings(nx, mob.pos.y, mob.pos.z, hw, height).blocked) {
          mob.pos.x = nx;
        } else {
          mob.vel.x *= -0.4;
          mob.wanderAngle += mob.avoidSide * 1.6;
        }
        const nz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y, nz, hw, height).blocked) {
          mob.pos.z = nz;
        } else {
          mob.vel.z *= -0.4;
          mob.wanderAngle += mob.avoidSide * 1.6;
        }
        const ny = Math.max(WATER_LEVEL + 1.2, Math.min(WORLD_HEIGHT - 4, mob.pos.y + mob.vel.y * stepDt));
        if (!this.collidesWorldAndBuildings(mob.pos.x, ny, mob.pos.z, hw, height).blocked) {
          mob.pos.y = ny;
        } else {
          mob.vel.y = 1.6;
        }
        mob.grounded = false;
        mob.airPeakY = mob.pos.y;

        const scHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        if (scHoriz > 0.15) {
          const targetYaw = Math.atan2(mob.vel.x, mob.vel.z);
          const diff = Math.atan2(
            Math.sin(targetYaw - mob.group.rotation.y),
            Math.cos(targetYaw - mob.group.rotation.y),
          );
          mob.group.rotation.y += diff * Math.min(1, stepDt * 10);
        }
        if (mob.legs.length >= 2) {
          const flap = Math.sin(this.effectClock * 28 + (mob.scarabPhase ?? 0)) * 0.85;
          mob.legs[0].rotation.z = flap;
          mob.legs[1].rotation.z = -flap;
        }
        mob.group.rotation.x = THREE.MathUtils.damp(
          mob.group.rotation.x,
          THREE.MathUtils.clamp(-mob.vel.y * 0.06 + (scHoriz > 0.6 ? 0.12 : 0), -0.35, 0.35),
          7,
          stepDt,
        );
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'camel') {
        if (mob.tamed) {
          mob.provoked = false;
          mob.aggressive = false;
          if ((mob.camelHunger ?? 100) > 35 && mob.hp < mob.maxHp) {
            mob.hp = Math.min(mob.maxHp, mob.hp + stepDt * 0.25);
          }
          // Tamed camels stand calmly where parked
          moveDirX = 0;
          moveDirZ = 0;
          currentSpeed = 0;
        } else if (!isPlayerCreative && mob.provoked && distToPlayer < 24) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 2.25 && (mob.kickCooldown ?? 0) <= 0) {
            mob.kickCooldown = 20;
            mob.attackCooldown = 1.6;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(10, mob.name, mob.id, { poisonSecs: 0, poisonDps: 0, stunSecs: 4 });
          } else if (distToPlayer < 2.15 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.4;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(4, mob.name, mob.id);
          }
        }
      } else if (mob.type === 'orc') {
        // Orcs are friendly with all wild/slum Goblins, but helper goblins distract them!
        let targetMob: MobActor | null =
          retaliateTarget && (!this.isGoblinMob(retaliateTarget.type) || retaliateTarget.type === 'goblin_helper') ? retaliateTarget : null;
        let bestScore = targetMob ? retaliateDist * 0.85 : 26;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d * 0.72 < bestScore) {
            bestScore = d * 0.72;
            targetMob = hg;
          }
        }
        for (const sk of skeletons) {
          if (deadMobs.has(sk.id) || sk.hp <= 0) continue;
          const d = sk.pos.distanceTo(mob.pos);
          if (d * 0.9 < bestScore) {
            bestScore = d * 0.9;
            targetMob = sk;
          }
        }

        const usePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 24 &&
          (!targetMob || distToPlayer < bestScore);

        if (usePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 2.15 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (targetMob) {
          const dMob = mob.pos.distanceTo(targetMob.pos);
          _tmpDir.copy(targetMob.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (dMob < 2.1 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            const res = this.damageMob(
              targetMob.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(targetMob.id);
              if (mob.targetMobId === targetMob.id) mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'skeleton_guard') {
        let nearestEnemy: MobActor | null = null;
        let nearestEnemyDist = 22;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d * 0.72 < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = hg;
          }
        }
        for (const o of orcs) {
          if (deadMobs.has(o.id) || o.hp <= 0) continue;
          const d = o.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = o;
          }
        }
        for (const vg of villagerGoblins) {
          if (deadMobs.has(vg.id) || vg.hp <= 0) continue;
          const d = vg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = vg;
          }
        }
        for (const pg of this._prospectors) {
          if (deadMobs.has(pg.id) || pg.hp <= 0) continue;
          const d = pg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = pg;
          }
        }

        const usePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 22 &&
          (!nearestEnemy || distToPlayer <= nearestEnemyDist);

        if (usePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.95 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.1;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (nearestEnemy) {
          _tmpDir.copy(nearestEnemy.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (nearestEnemyDist < 2.0 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.1;
            const res = this.damageMob(
              nearestEnemy.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) deadMobs.add(nearestEnemy.id);
          }
        }
      } else if (mob.type === 'skeleton_archer') {
        let nearestEnemy: MobActor | null = null;
        let nearestEnemyDist = 24;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d * 0.72 < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = hg;
          }
        }
        for (const o of orcs) {
          if (deadMobs.has(o.id) || o.hp <= 0) continue;
          const d = o.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = o;
          }
        }
        for (const vg of villagerGoblins) {
          if (deadMobs.has(vg.id) || vg.hp <= 0) continue;
          const d = vg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = vg;
          }
        }
        for (const pg of this._prospectors) {
          if (deadMobs.has(pg.id) || pg.hp <= 0) continue;
          const d = pg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = pg;
          }
        }

        const usePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 26 &&
          (!nearestEnemy || distToPlayer <= nearestEnemyDist);

        const targetPos = usePlayer ? playerPos : nearestEnemy ? nearestEnemy.pos : null;
        const targetDist = usePlayer ? distToPlayer : nearestEnemyDist;

        if (targetPos) {
          forcedLookTarget = targetPos;
          _tmpDir.copy(targetPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            if (targetDist < 7.5) {
              moveDirX = -_tmpDir.x;
              moveDirZ = -_tmpDir.z;
              currentSpeed = mob.speed;
            } else if (targetDist > 15.0) {
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            } else {
              const strafeSign = parseInt(mob.id.split('_').pop() || '0', 10) % 2 === 0 ? 1 : -1;
              moveDirX = -_tmpDir.z * 0.45 * strafeSign;
              moveDirZ = _tmpDir.x * 0.45 * strafeSign;
              currentSpeed = mob.speed * 0.6;
            }
          }

          if (targetDist <= 22 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 2.05;
            this.shootArrow(mob, targetPos, usePlayer ? 1.15 : 1.35);
          }
        }
      } else if (mob.type === 'infected_rabbit') {
        // Aggressive to non-undead living mobs + non-creative player
        let livingTarget: MobActor | null = retaliateTarget;
        let livingDist = retaliateTarget ? retaliateDist : 18;
        for (const other of this._snapshot) {
          if (
            other.id === mob.id ||
            deadMobs.has(other.id) ||
            other.hp <= 0 ||
            other.type === 'infected_rabbit' ||
            other.type === 'fish' ||
            this.isUndeadMob(other.type)
          ) {
            continue;
          }
          const d = other.pos.distanceTo(mob.pos);
          if (d < livingDist) {
            livingDist = d;
            livingTarget = other;
          }
        }
        const chasePlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 20 &&
          (!livingTarget || distToPlayer <= livingDist);
        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.45 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            soundEngine.playMobAttack(mob.type);
            const poison: PlayerPoisonPayload | undefined =
              Math.random() < 0.2 ? { poisonSecs: 5, poisonDps: 1 } : undefined;
            onDamagePlayer(mob.damage, mob.name, mob.id, poison);
          }
        } else if (livingTarget) {
          _tmpDir.copy(livingTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (livingDist < 1.45 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            const res = this.damageMob(
              livingTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (Math.random() < 0.2 && !res.killed) {
              livingTarget.poisonTimer = 5.0;
              livingTarget.poisonDps = 1.0;
            }
            if (res.killed) {
              deadMobs.add(livingTarget.id);
              if (mob.targetMobId === livingTarget.id) mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'lich') {
        const hpRatio = mob.hp / mob.maxHp;
        const stage: 1 | 2 | 3 | 4 =
          hpRatio > 0.75 ? 1 : hpRatio > 0.5 ? 2 : hpRatio > 0.25 ? 3 : 4;
        const stageChanged = mob.lichLastStage !== stage;
        mob.lichLastStage = stage;

        // Sync orbiting stage skulls
        if (mob.lichOrbs) {
          for (let oi = 0; oi < mob.lichOrbs.length; oi++) {
            const orb = mob.lichOrbs[oi];
            orb.visible = oi < stage;
            const ang = this.effectClock * 2.2 + (oi * Math.PI * 2) / stage;
            orb.position.set(
              Math.cos(ang) * 1.18,
              1.75 + Math.sin(this.effectClock * 3.1 + oi) * 0.14,
              Math.sin(ang) * 1.18,
            );
            orb.rotation.y += stepDt * 3;
          }
        }

        // Track 60s inactivity without player damage -> despawn giant hands
        mob.lichNoDamageTimer = (mob.lichNoDamageTimer ?? 0) + stepDt;
        const inCombat = !isPlayerCreative && distToPlayer < 48 && mob.lichNoDamageTimer <= 60;

        if (mob.lichNoDamageTimer > 60) {
          for (const h of this._lichHands) {
            if (h.summonerId === mob.id && !deadMobs.has(h.id)) {
              deadMobs.add(h.id);
            }
          }
        }

        // Giant Bone Hands management (Stage 3: 2 hands, Stage 4: 3 hands, 30s respawn cooldown)
        const targetHands = stage === 3 ? 2 : stage === 4 ? 3 : 0;
        if (targetHands > 0 && inCombat) {
          let activeHands = 0;
          for (const h of this._lichHands) {
            if (h.summonerId === mob.id && !deadMobs.has(h.id) && h.hp > 0) activeHands++;
          }
          const spawnMissingHands = (needed: number) => {
            for (let k = 0; k < needed; k++) {
              const ang = Math.random() * Math.PI * 2;
              const dist = 3.0 + Math.random() * 4.0;
              const hx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + Math.cos(ang) * dist));
              const hz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + Math.sin(ang) * dist));
              const hy = this.world.getSurfaceYLoaded(hx, hz) + 1.02;
              newSpawns.push({
                type: 'lich_hand',
                pos: new THREE.Vector3(hx, hy, hz),
                packId: mob.id,
                options: { isSummoned: true, summonerId: mob.id },
              });
            }
          };

          if (stageChanged && activeHands < targetHands) {
            mob.lichHandRespawnTimer = 0;
            spawnMissingHands(targetHands - activeHands);
          } else if (activeHands === 0) {
            mob.lichHandRespawnTimer = (mob.lichHandRespawnTimer ?? 0) + stepDt;
            if (mob.lichHandRespawnTimer >= 30) {
              mob.lichHandRespawnTimer = 0;
              spawnMissingHands(targetHands);
            }
          } else {
            mob.lichHandRespawnTimer = 0;
          }
        }

        // Stage 2+: Skeleton summons every 10 seconds
        if (stage >= 2 && !isPlayerCreative && distToPlayer < 45) {
          mob.lichSummonTimer = (mob.lichSummonTimer ?? 10) - stepDt;
          if (mob.lichSummonTimer <= 0) {
            mob.lichSummonTimer = 10.0;
            let ownedSkeletons = 0;
            for (const sk of skeletons) {
              if (sk.summonerId === mob.id && !deadMobs.has(sk.id)) ownedSkeletons++;
            }
            const maxOwned = 10;
            if (ownedSkeletons < maxOwned) {
              const batch =
                stage === 2
                  ? 1 + Math.floor(Math.random() * 2)
                  : stage === 3
                  ? 2 + Math.floor(Math.random() * 2)
                  : 3 + Math.floor(Math.random() * 3);
              const spawnCount = Math.min(batch, maxOwned - ownedSkeletons);
              for (let k = 0; k < spawnCount; k++) {
                const pt = this.randomSurfacePoint(mob.pos.x, mob.pos.z, 7.0);
                const skType: MobType =
                  Math.random() < 0.5 ? 'skeleton_guard' : 'skeleton_archer';
                newSpawns.push({
                  type: skType,
                  pos: pt,
                  packId: mob.id,
                  options: { isSummoned: true, summonerId: mob.id },
                });
              }
              soundEngine.playBossAttack('summon', 'lich');
            }
          }
        }

        // Telegraphed Piercing Beam Attack (dodgeable; no close-range melee attack)
        if (!isPlayerCreative && distToPlayer < 30) {
          forcedLookTarget = playerPos;
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            if (distToPlayer > 14.5) {
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            } else if (distToPlayer < 7.5) {
              moveDirX = -_tmpDir.x * 0.75;
              moveDirZ = -_tmpDir.z * 0.75;
              currentSpeed = mob.speed * 0.8;
            } else {
              const sSign = parseInt(mob.id.split('_').pop() || '0', 10) % 2 === 0 ? 1 : -1;
              moveDirX = -_tmpDir.z * 0.65 * sSign;
              moveDirZ = _tmpDir.x * 0.65 * sSign;
              currentSpeed = mob.speed * 0.75;
            }
          }

          if ((mob.lichBeamChargeTimer ?? 0) > 0) {
            mob.lichBeamChargeTimer = Math.max(0, (mob.lichBeamChargeTimer ?? 0) - stepDt);
            if (mob.lichBeamChargeTimer <= 0 && mob.lichBeamStart && mob.lichBeamDir) {
              // Fire piercing beam along the telegraphed line
              const bLen = 28;
              const start = mob.lichBeamStart;
              const dir = mob.lichBeamDir;
              _tmpVec1.set(playerPos.x, playerPos.y + 0.95, playerPos.z);
              _tmpVec2.copy(_tmpVec1).sub(start);
              const proj = Math.max(0, Math.min(bLen, _tmpVec2.dot(dir)));
              _tmpVec3.copy(start).addScaledVector(dir, proj);
              if (_tmpVec3.distanceTo(_tmpVec1) <= 0.95 && !isPlayerCreative) {
                onDamagePlayer(mob.damage, 'Лич (луч пустоты)', mob.id);
              }
              const beamMat = new THREE.MeshBasicMaterial({
                color: 0xe879f9,
                transparent: true,
                opacity: 0.92,
              });
              const beamMesh = new THREE.Mesh(_lichBeamGeo, beamMat);
              beamMesh.position.copy(start).addScaledVector(dir, bLen * 0.5);
              _tmpVec4.copy(start).addScaledVector(dir, bLen);
              beamMesh.lookAt(_tmpVec4);
              this.container.add(beamMesh);
              this.bossBeams.push({ mesh: beamMesh, life: 0.28, maxLife: 0.28 });
              soundEngine.playBossAttack('beam');
              mob.lichBeamCooldown = Math.max(2.3, 4.0 - stage * 0.4);
            }
          } else {
            mob.lichBeamCooldown = Math.max(0, (mob.lichBeamCooldown ?? 3) - stepDt);
            if (mob.lichBeamCooldown <= 0 && distToPlayer <= 26) {
              const start = mob.lichBeamStart ?? new THREE.Vector3();
              start.set(mob.pos.x, mob.pos.y + 1.85, mob.pos.z);
              _tmpVec1.set(playerPos.x, playerPos.y + 0.95, playerPos.z);
              const dir = mob.lichBeamDir ?? new THREE.Vector3();
              dir.copy(_tmpVec1).sub(start).normalize();
              mob.lichBeamStart = start;
              mob.lichBeamDir = dir;
              mob.lichBeamChargeTimer = 0.65;
              soundEngine.playBossAttack('telegraph');
              // Draw thin telegraph laser line
              const tLen = 28;
              const teleMat = new THREE.MeshBasicMaterial({
                color: 0xf0abfc,
                transparent: true,
                opacity: 0.55,
              });
              const teleMesh = new THREE.Mesh(_lichTeleGeo, teleMat);
              teleMesh.position.copy(start).addScaledVector(dir, tLen * 0.5);
              _tmpVec4.copy(start).addScaledVector(dir, tLen);
              teleMesh.lookAt(_tmpVec4);
              this.container.add(teleMesh);
              this.bossBeams.push({ mesh: teleMesh, life: 0.65, maxLife: 0.65 });
            }
          }
        }
      } else if (mob.type === 'prospector_goblin') {
        const chasePlayer =
          !isPlayerCreative &&
          mob.provoked &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 20 &&
          (!retaliateTarget || distToPlayer <= retaliateDist);

        // When friendly (!provoked), prospectors defend against both cave bats and undead (skeletons, lich, hands)
        let guardEnemy: MobActor | null = null;
        let guardEnemyDist = 18;
        if (!mob.provoked) {
          for (const b of this._bats) {
            if (deadMobs.has(b.id) || b.hp <= 0 || b.isRoosting) continue;
            const dProsp = b.pos.distanceTo(mob.pos);
            const dPly = b.pos.distanceTo(playerPos);
            const threateningPlayer = !isPlayerCreative && dPly < 14 && distToPlayer < 20;
            if (dProsp < guardEnemyDist && (threateningPlayer || dProsp < 10)) {
              guardEnemyDist = dProsp;
              guardEnemy = b;
            }
          }
          const undeadGroups = [this._skeletons, this._liches, this._lichHands];
          for (let g = 0; g < undeadGroups.length; g++) {
            const grp = undeadGroups[g];
            for (const und of grp) {
              if (deadMobs.has(und.id) || und.hp <= 0) continue;
              const dProsp = und.pos.distanceTo(mob.pos);
              if (dProsp < guardEnemyDist) {
                guardEnemyDist = dProsp;
                guardEnemy = und;
              }
            }
          }
        }

        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (guardEnemy) {
          forcedLookTarget = guardEnemy.pos;
          _tmpDir.copy(guardEnemy.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.12;
          }
          const hitRange = guardEnemy.type === 'bat' ? 2.25 : 2.0;
          if (guardEnemyDist < hitRange && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.95;
            const res = this.damageMob(
              guardEnemy.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(guardEnemy.id);
              if (guardEnemy.type === 'lich') {
                for (const h of this.mobs) {
                  if (h.type === 'lich_hand' && h.summonerId === guardEnemy.id) {
                    deadMobs.add(h.id);
                  }
                }
              }
            }
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.85 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            const res = this.damageMob(
              retaliateTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else {
          if (distToPlayer > 24 || isPlayerCreative) {
            mob.provoked = false;
            mob.aggressive = false;
          }
          if (distToPlayer < 5.2 && !mob.provoked) {
            forcedLookTarget = playerPos;
          }
        }
      } else if (this.isVillagerGoblin(mob.type)) {
        // Regenerate +1 HP every 30s when below maxHp
        mob.regenTimer = (mob.regenTimer ?? 0) + stepDt;
        if (mob.regenTimer >= 30) {
          mob.regenTimer = 0;
          if (mob.hp > 0 && mob.hp < mob.maxHp) {
            mob.hp = Math.min(mob.maxHp, mob.hp + 1);
            _emitOrigin.set(mob.pos.x, mob.pos.y + mob.hitBoxHalf.y * 1.4, mob.pos.z);
            this.spawnParticles(_emitOrigin, 'grass', 3, 1.4, 0.09, -1.5, 1.4, 0.5);
          }
        }
        if (mob.huntCooldown !== undefined) {
          mob.huntCooldown = Math.max(0, mob.huntCooldown - stepDt);
        }

        const safeRetaliate =
          retaliateTarget && !this.isGoblinMob(retaliateTarget.type) && retaliateTarget.type !== 'orc'
            ? retaliateTarget
            : null;

        // Camp Leashing: skip if summoned by Goblin Mother (they press the attack!)
        const distFromCamp = mob.campCenter ? mob.pos.distanceTo(mob.campCenter) : 0;
        if (mob.campCenter && !mob.isMotherSummoned) {
          if (distFromCamp > 30) {
            mob.campReturning = true;
            mob.targetMobId = null;
          } else if (mob.campReturning && distFromCamp <= 12) {
            mob.campReturning = false;
          }
        } else {
          mob.campReturning = false;
        }

        // Check nearest skeleton or distracting helper goblin
        let nearestSkeleton: MobActor | null = null;
        let nearestSkelDist = ralliedGoblinIds.has(mob.id) ? 38 : 24;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d * 0.72 < nearestSkelDist) {
            nearestSkelDist = d;
            nearestSkeleton = hg;
          }
        }
        for (const sk of skeletons) {
          if (deadMobs.has(sk.id) || sk.hp <= 0) continue;
          if (mob.campCenter && !mob.isMotherSummoned && sk.pos.distanceTo(mob.campCenter) > 34) continue;
          const d = sk.pos.distanceTo(mob.pos);
          if (d < nearestSkelDist) {
            nearestSkelDist = d;
            nearestSkeleton = sk;
          }
        }

        // Flee when HP drops below 40% (Goblin Mother summons NEVER flee until she dies)
        if (mob.campReturning && mob.campCenter && !(nearestSkeleton && nearestSkelDist < 5.0)) {
          _tmpDir.copy(mob.campCenter).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 0.92;
          }
        } else if (!mob.isMotherSummoned && mob.hp < mob.maxHp * 0.4) {
          let threatPos: THREE.Vector3 | null = null;
          let bestThreatDist = 20;
          if (!isPlayerCreative && mob.respawnGrace <= 0 && distToPlayer < bestThreatDist) {
            bestThreatDist = distToPlayer;
            threatPos = playerPos;
          }
          if (safeRetaliate && retaliateDist < bestThreatDist) {
            bestThreatDist = retaliateDist;
            threatPos = safeRetaliate.pos;
          }
          if (nearestSkeleton && nearestSkelDist < bestThreatDist) {
            threatPos = nearestSkeleton.pos;
          }
          if (threatPos) {
            _tmpDir.copy(mob.pos).sub(threatPos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed * 1.05;
            }
          }
        } else {
          // Coordinated Skeleton/Helper defense takes top priority
          const playerThreatDist = !isPlayerCreative && mob.respawnGrace <= 0 ? distToPlayer : Infinity;
          const fightSkeleton =
            nearestSkeleton !== null &&
            (ralliedGoblinIds.has(mob.id) || nearestSkelDist <= playerThreatDist);
          const maxAggroRange = mob.isMotherSummoned ? 42 : 19;
          const playerNearCamp =
            mob.isMotherSummoned || !mob.campCenter || playerPos.distanceTo(mob.campCenter) <= 32;
          const fightPlayer =
            !fightSkeleton &&
            !isPlayerCreative &&
            mob.respawnGrace <= 0 &&
            distToPlayer < maxAggroRange &&
            playerNearCamp &&
            (!safeRetaliate || distToPlayer <= retaliateDist);

          if (mob.type === 'goblin_hunter') {
            // Hunter fights skeletons/helpers or player with bow, else hunts rabbits & brings meat back to camp
            const targetPos = fightSkeleton && nearestSkeleton
              ? nearestSkeleton.pos
              : fightPlayer
              ? playerPos
              : safeRetaliate
              ? safeRetaliate.pos
              : null;
            const targetDist = fightSkeleton
              ? nearestSkelDist
              : fightPlayer
              ? distToPlayer
              : retaliateDist;
            const isTargetPlayer = !fightSkeleton && fightPlayer;

            if (targetPos) {
              forcedLookTarget = targetPos;
              _tmpDir.copy(targetPos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                if (targetDist < 6.5) {
                  moveDirX = -_tmpDir.x;
                  moveDirZ = -_tmpDir.z;
                  currentSpeed = mob.speed;
                } else if (targetDist > 14.5) {
                  moveDirX = _tmpDir.x;
                  moveDirZ = _tmpDir.z;
                  currentSpeed = mob.speed;
                } else {
                  const strafe = parseInt(mob.id.split('_').pop() || '0', 10) % 2 === 0 ? 1 : -1;
                  moveDirX = -_tmpDir.z * 0.45 * strafe;
                  moveDirZ = _tmpDir.x * 0.45 * strafe;
                  currentSpeed = mob.speed * 0.65;
                }
              }
              if (targetDist <= 20 && mob.attackCooldown <= 0) {
                mob.attackCooldown = 1.95;
                this.shootArrow(mob, targetPos, isTargetPlayer ? 1.15 : 0.95);
              }
            } else if (mob.carryingMeat && mob.campCenter) {
              const dCamp = mob.pos.distanceTo(mob.campCenter);
              if (dCamp > 2.6) {
                _tmpDir.copy(mob.campCenter).sub(mob.pos);
                _tmpDir.y = 0;
                if (_tmpDir.lengthSq() > 0.001) {
                  _tmpDir.normalize();
                  moveDirX = _tmpDir.x;
                  moveDirZ = _tmpDir.z;
                  currentSpeed = mob.speed * 0.78;
                }
              } else {
                mob.carryingMeat = false;
                if (mob.meatBundleMesh) mob.meatBundleMesh.visible = false;
                mob.huntCooldown = 16 + Math.random() * 12;
              }
            } else if ((mob.huntCooldown ?? 0) <= 0 && !mob.isMotherSummoned) {
              let prey: MobActor | null = null;
              let preyDist = 24;
              for (const r of rabbits) {
                if (deadMobs.has(r.id) || r.hp <= 0) continue;
                if (mob.campCenter && r.pos.distanceTo(mob.campCenter) > 29) continue;
                const d = r.pos.distanceTo(mob.pos);
                if (d < preyDist) {
                  preyDist = d;
                  prey = r;
                }
              }
              if (prey) {
                forcedLookTarget = prey.pos;
                _tmpDir.copy(prey.pos).sub(mob.pos);
                _tmpDir.y = 0;
                if (_tmpDir.lengthSq() > 0.001) {
                  _tmpDir.normalize();
                  if (preyDist > 9.5) {
                    moveDirX = _tmpDir.x;
                    moveDirZ = _tmpDir.z;
                    currentSpeed = mob.speed * 0.95;
                  }
                }
                if (preyDist < 1.75 && mob.attackCooldown <= 0) {
                  mob.attackCooldown = 1.1;
                  const res = this.damageMob(prey.id, mob.damage, mob.pos, false, true, false, false, mob.id);
                  if (res.killed) {
                    deadMobs.add(prey.id);
                    mob.carryingMeat = true;
                    if (mob.meatBundleMesh) mob.meatBundleMesh.visible = true;
                  }
                } else if (preyDist <= 16 && mob.attackCooldown <= 0) {
                  mob.attackCooldown = 2.05;
                  this.shootArrow(mob, prey.pos, 0.35);
                }
              }
            } else if (mob.campCenter && distFromCamp > 13 && !mob.isMotherSummoned) {
              _tmpDir.copy(mob.campCenter).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed * 0.65;
              }
            }
          } else if (mob.type === 'goblin_guard') {
            // Goblin Guard: 2-second wind-up charge attack dealing 7 dmg!
            const targetEnemy = fightSkeleton && nearestSkeleton ? nearestSkeleton : !fightPlayer ? safeRetaliate : null;
            const targetPos = targetEnemy ? targetEnemy.pos : fightPlayer ? playerPos : null;
            const targetDist = targetEnemy ? (fightSkeleton ? nearestSkelDist : retaliateDist) : distToPlayer;
            if (targetPos) {
              forcedLookTarget = targetPos;
              _tmpDir.copy(targetPos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed;
              }
              if ((mob.guardChargeTimer ?? 0) > 0) {
                mob.guardChargeTimer = Math.max(0, (mob.guardChargeTimer ?? 0) - stepDt);
                if (mob.guardChargeTimer <= 0) {
                  mob.attackCooldown = 1.15;
                  if (targetDist < 3.4) {
                    soundEngine.playMobAttack('goblin_guard');
                    if (targetEnemy) {
                      const res = this.damageMob(targetEnemy.id, mob.damage, mob.pos, false, true, false, false, mob.id);
                      if (res.killed) deadMobs.add(targetEnemy.id);
                    } else if (!isPlayerCreative) {
                      onDamagePlayer(mob.damage, mob.name, mob.id);
                    }
                  }
                }
              } else if (targetDist < 3.6 && mob.attackCooldown <= 0) {
                mob.guardChargeTimer = 2.0;
              }
            } else {
              mob.guardChargeTimer = 0;
              if (mob.campCenter && distFromCamp > 12.5 && !mob.isMotherSummoned) {
                _tmpDir.copy(mob.campCenter).sub(mob.pos);
                _tmpDir.y = 0;
                if (_tmpDir.lengthSq() > 0.001) {
                  _tmpDir.normalize();
                  moveDirX = _tmpDir.x;
                  moveDirZ = _tmpDir.z;
                  currentSpeed = mob.speed * 0.65;
                }
              }
            }
          } else if (mob.type === 'goblin_mud') {
            // Mud Goblin: throws mud clumps every 5s (2 dmg + 40% slow for 2s)
            const targetEnemy = fightSkeleton && nearestSkeleton ? nearestSkeleton : !fightPlayer ? safeRetaliate : null;
            const targetPos = targetEnemy ? targetEnemy.pos : fightPlayer ? playerPos : null;
            const targetDist = targetEnemy ? (fightSkeleton ? nearestSkelDist : retaliateDist) : distToPlayer;
            if (targetPos) {
              forcedLookTarget = targetPos;
              _tmpDir.copy(targetPos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                if (targetDist < 5.0) {
                  moveDirX = -_tmpDir.x;
                  moveDirZ = -_tmpDir.z;
                  currentSpeed = mob.speed * 0.9;
                } else if (targetDist > 11.5) {
                  moveDirX = _tmpDir.x;
                  moveDirZ = _tmpDir.z;
                  currentSpeed = mob.speed;
                }
              }
              if ((mob.mudThrowTimer ?? 0) <= 0 && targetDist <= 16.5 && this.mudProjectiles.length < 24) {
                mob.mudThrowTimer = 5.0;
                const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.0, mob.pos.z);
                const aim = new THREE.Vector3(targetPos.x, targetPos.y + 0.95, targetPos.z);
                const d = origin.distanceTo(aim);
                const spd = 14.5;
                const tt = d / spd;
                aim.y += 0.5 * 13.5 * tt * tt * 0.78;
                const dir = aim.sub(origin);
                if (dir.lengthSq() > 0.001) {
                  dir.normalize();
                  const mMat = new THREE.MeshBasicMaterial({ color: 0x5c3d22 });
                  const mMesh = new THREE.Mesh(getBoxGeo(0.26, 0.24, 0.26), mMat);
                  mMesh.position.copy(origin);
                  this.container.add(mMesh);
                  this.mudProjectiles.push({
                    pos: origin,
                    vel: dir.multiplyScalar(spd),
                    damage: 2,
                    life: 3.5,
                    ownerId: mob.id,
                    mesh: mMesh,
                  });
                  soundEngine.playAttackSwing();
                }
              } else if (targetDist < 1.75 && mob.attackCooldown <= 0) {
                mob.attackCooldown = 1.2;
                if (targetEnemy) {
                  const res = this.damageMob(targetEnemy.id, mob.damage, mob.pos, false, true, false, false, mob.id);
                  if (res.killed) deadMobs.add(targetEnemy.id);
                } else if (!isPlayerCreative) {
                  soundEngine.playMobAttack(mob.type);
                  onDamagePlayer(mob.damage, mob.name, mob.id);
                }
              }
            } else if (mob.campCenter && distFromCamp > 12.5 && !mob.isMotherSummoned) {
              _tmpDir.copy(mob.campCenter).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed * 0.65;
              }
            }
          } else {
            // Goblin Peasant & Goblin Elder melee combat + camp patrol
            if (fightSkeleton && nearestSkeleton) {
              _tmpDir.copy(nearestSkeleton.pos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed;
              }
              if (nearestSkelDist < 1.95 && mob.attackCooldown <= 0) {
                mob.attackCooldown = 1.0;
                const res = this.damageMob(
                  nearestSkeleton.id,
                  mob.damage,
                  mob.pos,
                  false,
                  true,
                  false,
                  false,
                  mob.id,
                );
                if (res.killed) deadMobs.add(nearestSkeleton.id);
              }
            } else if (fightPlayer) {
              _tmpDir.copy(playerPos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed;
              }
              if (distToPlayer < 1.9 && mob.attackCooldown <= 0) {
                mob.attackCooldown = 1.0;
                soundEngine.playMobAttack(mob.type);
                onDamagePlayer(mob.damage, mob.name, mob.id);
              }
            } else if (safeRetaliate && (mob.isMotherSummoned || !mob.campCenter || safeRetaliate.pos.distanceTo(mob.campCenter) <= 32)) {
              _tmpDir.copy(safeRetaliate.pos).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed;
              }
              if (retaliateDist < 1.9 && mob.attackCooldown <= 0) {
                mob.attackCooldown = 1.0;
                const res = this.damageMob(
                  safeRetaliate.id,
                  mob.damage,
                  mob.pos,
                  false,
                  true,
                  false,
                  false,
                  mob.id,
                );
                if (res.killed) {
                  deadMobs.add(safeRetaliate.id);
                  mob.targetMobId = null;
                }
              }
            } else if (mob.campCenter && distFromCamp > 12.5 && !mob.isMotherSummoned) {
              _tmpDir.copy(mob.campCenter).sub(mob.pos);
              _tmpDir.y = 0;
              if (_tmpDir.lengthSq() > 0.001) {
                _tmpDir.normalize();
                moveDirX = _tmpDir.x;
                moveDirZ = _tmpDir.z;
                currentSpeed = mob.speed * 0.65;
              }
            }
          }
        }
      } else if (mob.type === 'bat') {
        mob.batPhase = (mob.batPhase ?? 0) + stepDt * 4.2;

        if (mob.isRoosting) {
          let wakeUp =
            mob.provoked ||
            mob.hurtFlash > 0 ||
            (isPlayerHoldingTorch && distToPlayer <= 14) ||
            (!isPlayerCreative && distToPlayer < 3.4);

          if (!wakeUp) {
            const ceilSolid = this.isMobTerrainSolid(
              Math.floor(mob.pos.x),
              Math.floor(mob.pos.y + 0.65),
              Math.floor(mob.pos.z),
            );
            if (!ceilSolid) {
              wakeUp = true;
            } else {
              this.world.getNearestTorches(mob.pos, 2, this._tmpTorchList);
              for (const tp of this._tmpTorchList) {
                if (tp.distanceToSquared(mob.pos) <= 12 * 12) {
                  wakeUp = true;
                  break;
                }
              }
              if (!wakeUp && this.buildings.torches.length > 0) {
                for (const bt of this.buildings.torches) {
                  if (bt.lightPos.distanceToSquared(mob.pos) <= 12 * 12) {
                    wakeUp = true;
                    break;
                  }
                }
              }
            }
          }

          if (wakeUp) {
            mob.isRoosting = false;
            const { hw, height } = this.getMobCollider(mob);
            if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y - 0.25, mob.pos.z, hw, height).blocked) {
              mob.pos.y -= 0.25;
            }
            mob.vel.y = -2.4;
            mob.group.rotation.x = 0.15;
            soundEngine.playMobAlert('bat');
            this.spawnParticles(mob.pos, 'ash', 4, 1.8, 0.08, 2, 0.2, 0.4);
          } else {
            mob.vel.set(0, 0, 0);
            mob.grounded = false;
            mob.airPeakY = mob.pos.y;
            mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, Math.PI, 12, stepDt);
            if (mob.legs.length >= 2) {
              mob.legs[0].rotation.z = -1.15;
              mob.legs[1].rotation.z = 1.15;
            }
            mob.group.position.set(
              mob.pos.x,
              mob.pos.y + Math.sin(this.effectClock * 2.4 + (mob.batPhase ?? 0)) * 0.025,
              mob.pos.z,
            );
            if (mob.hurtFlash > 0) {
              this.ensureMobUniqueMats(mob);
              const pulse = Math.min(1, mob.hurtFlash / 0.28);
              const flashColor = mob.hurtKind === 'crit' ? _flashCrit : _flashRed;
              for (const fm of mob.flashMats) {
                fm.mat.emissive.copy(flashColor);
                fm.mat.emissiveIntensity = Math.max(fm.baseIntensity, pulse * 0.95);
              }
            } else if (mob.hasClonedFlashMats) {
              for (const fm of mob.flashMats) {
                if (fm.mat.emissiveIntensity !== fm.baseIntensity) {
                  fm.mat.emissive.copy(fm.baseEmissive);
                  fm.mat.emissiveIntensity = fm.baseIntensity;
                }
              }
            }
            continue;
          }
        }

        mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, 0, 12, stepDt);

        const { hw, height } = this.getMobCollider(mob);
        this.resolveMobTerrainPushOut(mob.pos, hw, height);

        const swoopPlayer =
          !isPlayerCreative &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 18 &&
          (!retaliateTarget || distToPlayer <= retaliateDist);

        let goalX = Math.cos(mob.wanderAngle);
        let goalZ = Math.sin(mob.wanderAngle);
        let goalYVel = (mob.batVertBias ?? 0) + Math.sin(mob.batPhase) * 1.1;

        if (swoopPlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = playerPos.y + 1.25 - mob.pos.y;
          const d3 = _tmpDir.length();
          if (d3 > 0.001) {
            _tmpDir.divideScalar(d3);
            const jink = Math.sin(mob.batPhase * 1.35) * 0.28;
            goalX = _tmpDir.x - _tmpDir.z * jink;
            goalZ = _tmpDir.z + _tmpDir.x * jink;
            goalYVel = _tmpDir.y * mob.speed;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.55 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.92;
            soundEngine.playMobAttack(mob.type);
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (retaliateTarget) {
          _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
          _tmpDir.y = retaliateTarget.pos.y + retaliateTarget.hitBoxHalf.y - mob.pos.y;
          const d3 = _tmpDir.length();
          if (d3 > 0.001) {
            _tmpDir.divideScalar(d3);
            goalX = _tmpDir.x;
            goalZ = _tmpDir.z;
            goalYVel = _tmpDir.y * mob.speed;
            currentSpeed = mob.speed;
          }
          if (retaliateDist < 1.5 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.92;
            const res = this.damageMob(
              retaliateTarget.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) {
              deadMobs.add(retaliateTarget.id);
              mob.targetMobId = null;
            }
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 1.4 + Math.random() * 2.2;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.25;
            // Free 3D climb/dive impulse across multi-level caves instead of flat hovering
            mob.batVertBias = (Math.random() - 0.5) * 3.2;
          }
          currentSpeed = mob.speed * 0.78;
          // Gently steer away from floor (<1.6m) or ceiling (<0.9m) without locking to a flat band
          const nearFloor = this.collidesWorldAndBuildings(
            mob.pos.x,
            mob.pos.y - 1.35,
            mob.pos.z,
            hw,
            height,
          ).blocked;
          const nearCeil = this.collidesWorldAndBuildings(
            mob.pos.x,
            mob.pos.y + 0.95,
            mob.pos.z,
            hw,
            height,
          ).blocked;
          const exposedSky = this.world.isExposedToSky(
            Math.floor(mob.pos.x),
            Math.floor(mob.pos.y + 0.4),
            Math.floor(mob.pos.z),
          );
          if (exposedSky && mob.pos.y > 148) {
            goalYVel = -2.8;
          } else if (nearFloor && !nearCeil) {
            goalYVel = Math.max(goalYVel, 2.2);
          } else if (nearCeil && !nearFloor) {
            goalYVel = Math.min(goalYVel, -2.2);
          }
        }

        // Proactive 3D obstacle look-ahead so bats turn & climb/dive BEFORE hitting blocks
        const goalHorizLen = Math.hypot(goalX, goalZ);
        if (goalHorizLen > 0.001) {
          const gnx = goalX / goalHorizLen;
          const gnz = goalZ / goalHorizLen;
          const probe1 = this.collidesWorldAndBuildings(
            mob.pos.x + gnx * 1.35,
            mob.pos.y + 0.04,
            mob.pos.z + gnz * 1.35,
            hw,
            height,
          ).blocked;
          const probe2 =
            probe1 ||
            this.collidesWorldAndBuildings(
              mob.pos.x + gnx * 2.25,
              mob.pos.y + 0.04,
              mob.pos.z + gnz * 2.25,
              hw,
              height,
            ).blocked;
          if (probe2) {
            const baseAng = Math.atan2(gnz, gnx);
            const candOffsets = [0.65, -0.65, 1.3, -1.3, 2.0, -2.0, Math.PI];
            let bestAng = baseAng + mob.avoidSide * 1.35;
            let foundOpen = false;
            for (const off of candOffsets) {
              const ang = baseAng + off * mob.avoidSide;
              const cx = mob.pos.x + Math.cos(ang) * 1.85;
              const cz = mob.pos.z + Math.sin(ang) * 1.85;
              if (!this.collidesWorldAndBuildings(cx, mob.pos.y + 0.04, cz, hw, height).blocked) {
                bestAng = ang;
                foundOpen = true;
                break;
              }
            }
            if (foundOpen) {
              goalX = Math.cos(bestAng);
              goalZ = Math.sin(bestAng);
              if (!swoopPlayer && !retaliateTarget) {
                mob.wanderAngle = bestAng;
              }
            } else {
              // Tunnel narrows horizontally: climb or dive through vertical openings!
              const canUp = !this.collidesWorldAndBuildings(
                mob.pos.x + gnx * 1.25,
                mob.pos.y + 1.25,
                mob.pos.z + gnz * 1.25,
                hw,
                height,
              ).blocked;
              const canDown = !this.collidesWorldAndBuildings(
                mob.pos.x + gnx * 1.25,
                mob.pos.y - 1.25,
                mob.pos.z + gnz * 1.25,
                hw,
                height,
              ).blocked;
              if (canUp && !canDown) goalYVel = 3.2;
              else if (canDown && !canUp) goalYVel = -3.2;
              else if (canUp || canDown) goalYVel = mob.avoidSide > 0 ? 3.0 : -3.0;
              else {
                mob.wanderAngle += mob.avoidSide * Math.PI * 0.85;
                goalX = Math.cos(mob.wanderAngle);
                goalZ = Math.sin(mob.wanderAngle);
              }
            }
          }
        }

        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, goalX * currentSpeed, 9, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, goalZ * currentSpeed, 9, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, goalYVel, 7, stepDt);

        // Substepped X / Z / Y collision so bats never tunnel through thin walls or blocks
        const batDx = mob.vel.x * stepDt;
        const batStepsX = Math.max(1, Math.ceil(Math.abs(batDx) / 0.12));
        for (let s = 0; s < batStepsX; s++) {
          const nx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + batDx / batStepsX));
          if (!this.collidesWorldAndBuildings(nx, mob.pos.y, mob.pos.z, hw, height).blocked) {
            mob.pos.x = nx;
          } else {
            mob.vel.x = -mob.vel.x * 0.35;
            mob.wanderAngle += mob.avoidSide * Math.PI * 0.72;
            break;
          }
        }

        const batDz = mob.vel.z * stepDt;
        const batStepsZ = Math.max(1, Math.ceil(Math.abs(batDz) / 0.12));
        for (let s = 0; s < batStepsZ; s++) {
          const nz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + batDz / batStepsZ));
          if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y, nz, hw, height).blocked) {
            mob.pos.z = nz;
          } else {
            mob.vel.z = -mob.vel.z * 0.35;
            mob.wanderAngle += mob.avoidSide * Math.PI * 0.72;
            break;
          }
        }

        const batDy = mob.vel.y * stepDt;
        const batStepsY = Math.max(1, Math.ceil(Math.abs(batDy) / 0.12));
        for (let s = 0; s < batStepsY; s++) {
          const ny = Math.max(8, Math.min(WORLD_HEIGHT - 4, mob.pos.y + batDy / batStepsY));
          const blockedY = this.collidesWorldAndBuildings(mob.pos.x, ny, mob.pos.z, hw, height).blocked;
          const underWaterY = isSubmergedBlock(
            this.world.getBlockLoaded(Math.floor(mob.pos.x), Math.floor(ny), Math.floor(mob.pos.z)),
          );
          const exposedBat = this.world.isExposedToSky(
            Math.floor(mob.pos.x),
            Math.floor(ny),
            Math.floor(mob.pos.z),
          );
          if (!blockedY && !underWaterY && (!exposedBat || ny <= 150)) {
            mob.pos.y = ny;
          } else {
            mob.vel.y = exposedBat || mob.vel.y > 0 ? -2.2 : 2.2;
            mob.batVertBias = mob.vel.y;
            break;
          }
        }
        this.resolveMobTerrainPushOut(mob.pos, hw, height);
        mob.grounded = false;
        mob.airPeakY = mob.pos.y;

        const batHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        if (batHoriz > 0.15) {
          const targetYaw = Math.atan2(mob.vel.x, mob.vel.z);
          const diff = Math.atan2(
            Math.sin(targetYaw - mob.group.rotation.y),
            Math.cos(targetYaw - mob.group.rotation.y),
          );
          mob.group.rotation.y += diff * Math.min(1, stepDt * 10);
        }
        if (mob.legs.length >= 2) {
          const flap = Math.sin(this.effectClock * 22 + (mob.batPhase ?? 0)) * 0.82;
          mob.legs[0].rotation.z = flap;
          mob.legs[1].rotation.z = -flap;
        }
        const targetBank = Math.max(-0.4, Math.min(0.4, (mob.vel.x - mob.vel.z) * 0.06));
        mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, targetBank, 6, stepDt);
        mob.group.rotation.x = THREE.MathUtils.damp(
          mob.group.rotation.x,
          THREE.MathUtils.clamp(-mob.vel.y * 0.08 + (batHoriz > 1 ? 0.16 : 0), -0.45, 0.45),
          7,
          stepDt,
        );
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'fish') {
        mob.walkPhase += stepDt * 3.2;
        if (!inWater) {
          mob.outOfWaterTimer = (mob.outOfWaterTimer ?? 0) + stepDt;
          mob.vel.y -= 18 * stepDt;
          mob.vel.x = THREE.MathUtils.damp(mob.vel.x, 0, 4, stepDt);
          mob.vel.z = THREE.MathUtils.damp(mob.vel.z, 0, 4, stepDt);
          const { hw: fhw } = this.getMobCollider(mob);
          const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.35, mob.pos.z, fhw);
          mob.pos.x = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
          mob.pos.z = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
          mob.pos.y += mob.vel.y * stepDt;
          if (mob.pos.y <= groundY) {
            mob.pos.y = groundY;
            mob.vel.y = 0;
            mob.grounded = true;
            if (Math.random() < stepDt * 3.5) {
              mob.vel.y = 2.8;
              mob.vel.x = (Math.random() - 0.5) * 2.6;
              mob.vel.z = (Math.random() - 0.5) * 2.6;
              mob.grounded = false;
            }
          }
          if ((mob.outOfWaterTimer ?? 0) > 5.0) {
            mob.landSuffocateTick = (mob.landSuffocateTick ?? 0) + stepDt;
            if (mob.landSuffocateTick >= 1.0) {
              mob.landSuffocateTick = 0;
              mob.hp -= 3;
              mob.hurtFlash = 0.25;
              mob.hurtKind = 'damage';
              _emitOrigin.set(mob.pos.x, mob.pos.y + 0.25, mob.pos.z);
              this.spawnParticles(_emitOrigin, 'ash', 3, 1.6, 0.08, 6, 1.4, 0.35);
              if (mob.hp <= 0) {
                deadMobs.add(mob.id);
                continue;
              }
            }
          }
          if (mob.legs.length >= 1) {
            mob.legs[0].rotation.y = Math.sin(this.effectClock * 16 + mob.walkPhase) * 0.55;
          }
          mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, Math.PI * 0.42, 8, stepDt);
          mob.group.position.copy(mob.pos);
          continue;
        }
        mob.outOfWaterTimer = 0;
        mob.landSuffocateTick = 0;
        mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, 0, 8, stepDt);

        if (!isPlayerCreative && distToPlayer < 5.5) {
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            mob.wanderAngle = Math.atan2(_tmpDir.z, _tmpDir.x);
            currentSpeed = mob.speed * 1.45;
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 2.0 + Math.random() * 2.8;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.1;
          }
          currentSpeed = mob.speed * 0.65;
        }

        const dirX = Math.cos(mob.wanderAngle);
        const dirZ = Math.sin(mob.wanderAngle);
        const targetY =
          (this.world.isWarmOceanAt(mob.pos.x, mob.pos.z) ? WATER_LEVEL - 2.3 : WATER_LEVEL - 0.55) +
          Math.sin(mob.walkPhase * 0.6) * 0.55;
        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, dirX * currentSpeed, 6, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, dirZ * currentSpeed, 6, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (targetY - mob.pos.y) * 2.4, 5, stepDt);

        const fx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const fz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        const candB = this.world.getBlockLoaded(Math.floor(fx), Math.floor(mob.pos.y + 0.15), Math.floor(fz));
        if (isSubmergedBlock(candB) && !this.world.isInfectedAt(fx, fz)) {
          mob.pos.x = fx;
          mob.pos.z = fz;
        } else {
          mob.wanderAngle += Math.PI * (0.65 + Math.random() * 0.6);
          mob.vel.x = 0;
          mob.vel.z = 0;
        }
        const minFishY = this.world.isWarmOceanAt(mob.pos.x, mob.pos.z) ? WATER_LEVEL - 5.5 : WATER_LEVEL - 1.35;
        const fy = Math.max(minFishY, Math.min(WATER_LEVEL - 0.14, mob.pos.y + mob.vel.y * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(mob.pos.x), Math.floor(fy + 0.1), Math.floor(mob.pos.z)))) {
          mob.pos.y = fy;
        }

        const fHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        const swimWave = Math.sin(this.effectClock * (8 + fHoriz * 2.5) + mob.walkPhase);
        if (fHoriz > 0.08) {
          mob.group.rotation.y = Math.atan2(mob.vel.x, mob.vel.z) + swimWave * 0.07;
        }
        mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, -mob.vel.y * 0.14, 8, stepDt);
        if (mob.legs.length >= 1) {
          mob.legs[0].rotation.y = swimWave * (0.32 + Math.min(0.28, fHoriz * 0.1));
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'squid') {
        mob.walkPhase += stepDt * 3.5;
        if (!inWater) {
          mob.outOfWaterTimer = (mob.outOfWaterTimer ?? 0) + stepDt;
          mob.vel.y -= 18 * stepDt;
          mob.vel.x = THREE.MathUtils.damp(mob.vel.x, 0, 4, stepDt);
          mob.vel.z = THREE.MathUtils.damp(mob.vel.z, 0, 4, stepDt);
          const { hw: shw } = this.getMobCollider(mob);
          const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.35, mob.pos.z, shw);
          mob.pos.x = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
          mob.pos.z = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
          mob.pos.y += mob.vel.y * stepDt;
          if (mob.pos.y <= groundY) {
            mob.pos.y = groundY;
            mob.vel.y = 0;
            mob.grounded = true;
            if (Math.random() < stepDt * 2.5) {
              mob.vel.y = 2.4;
              mob.vel.x = (Math.random() - 0.5) * 2.2;
              mob.vel.z = (Math.random() - 0.5) * 2.2;
              mob.grounded = false;
            }
          }
          if ((mob.outOfWaterTimer ?? 0) > 5.0) {
            mob.landSuffocateTick = (mob.landSuffocateTick ?? 0) + stepDt;
            if (mob.landSuffocateTick >= 1.0) {
              mob.landSuffocateTick = 0;
              mob.hp -= 3.5;
              mob.hurtFlash = 0.25;
              mob.hurtKind = 'damage';
              _emitOrigin.set(mob.pos.x, mob.pos.y + 0.35, mob.pos.z);
              this.spawnParticles(_emitOrigin, 'ash', 3, 1.8, 0.08, 6, 1.5, 0.35);
              if (mob.hp <= 0) {
                deadMobs.add(mob.id);
                continue;
              }
            }
          }
          for (let t = 0; t < mob.legs.length; t++) {
            mob.legs[t].rotation.x = Math.sin(this.effectClock * 11 + t) * 0.32;
          }
          mob.group.position.copy(mob.pos);
          continue;
        }
        mob.outOfWaterTimer = 0;
        mob.landSuffocateTick = 0;

        let crabPrey: MobActor | null = null;
        let crabDist = 14;
        for (const c of this._crabs) {
          if (deadMobs.has(c.id) || c.hp <= 0) continue;
          const d = c.pos.distanceTo(mob.pos);
          if (d < crabDist) {
            crabDist = d;
            crabPrey = c;
          }
        }

        if (!isPlayerCreative && distToPlayer < 9.5) {
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            mob.wanderAngle = Math.atan2(_tmpDir.z, _tmpDir.x);
            currentSpeed = mob.speed * 1.45;
          }
        } else if (crabPrey && (mob.inkDisorientTimer ?? 0) <= 0) {
          _tmpDir.copy(crabPrey.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            mob.wanderAngle = Math.atan2(_tmpDir.z, _tmpDir.x);
            currentSpeed = mob.speed * 1.15;
          }
          if (crabDist < 1.35 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.15;
            const sqDmg = 2 + Math.floor(Math.random() * 9);
            const res = this.damageMob(crabPrey.id, sqDmg, mob.pos, false, true, false, false, mob.id);
            if (res.killed) deadMobs.add(crabPrey.id);
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 2.0 + Math.random() * 2.5;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.1;
          }
          currentSpeed = mob.speed * 0.65;
        }

        const dirX = Math.cos(mob.wanderAngle);
        const dirZ = Math.sin(mob.wanderAngle);
        const targetY = WATER_LEVEL - 8.5 + Math.sin(mob.walkPhase * 0.45) * 2.2;
        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, dirX * currentSpeed, 6, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, dirZ * currentSpeed, 6, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (targetY - mob.pos.y) * 1.8, 5, stepDt);

        const sx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const sz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(sx), Math.floor(mob.pos.y + 0.15), Math.floor(sz)))) {
          mob.pos.x = sx;
          mob.pos.z = sz;
        } else {
          mob.wanderAngle += Math.PI * 0.72;
          mob.vel.x = 0;
          mob.vel.z = 0;
        }
        const sy = Math.max(WATER_LEVEL - 15, Math.min(WATER_LEVEL - 4.2, mob.pos.y + mob.vel.y * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(mob.pos.x), Math.floor(sy + 0.15), Math.floor(mob.pos.z)))) {
          mob.pos.y = sy;
        }
        const sqHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        if (sqHoriz > 0.1) {
          mob.group.rotation.y = Math.atan2(mob.vel.x, mob.vel.z);
        }
        const mantlePulse = Math.sin(this.effectClock * (3.6 + sqHoriz * 0.8) + mob.walkPhase);
        mob.group.scale.y = 1 + mantlePulse * 0.08;
        mob.group.scale.x = 1 - mantlePulse * 0.05;
        mob.group.scale.z = 1 - mantlePulse * 0.05;
        mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, -mob.vel.y * 0.12 + 0.12, 6, stepDt);
        for (let t = 0; t < mob.legs.length; t++) {
          mob.legs[t].rotation.x = 0.18 + Math.sin(this.effectClock * 7.2 + t * 0.65) * (0.28 + Math.min(0.18, sqHoriz * 0.06));
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'anglerfish') {
        mob.walkPhase += stepDt * 3.6;
        if (!inWater) {
          mob.outOfWaterTimer = (mob.outOfWaterTimer ?? 0) + stepDt;
          mob.vel.y -= 18 * stepDt;
          mob.vel.x = THREE.MathUtils.damp(mob.vel.x, 0, 4, stepDt);
          mob.vel.z = THREE.MathUtils.damp(mob.vel.z, 0, 4, stepDt);
          const { hw: ahw } = this.getMobCollider(mob);
          const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.4, mob.pos.z, ahw);
          mob.pos.x = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
          mob.pos.z = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
          mob.pos.y += mob.vel.y * stepDt;
          if (mob.pos.y <= groundY) {
            mob.pos.y = groundY;
            mob.vel.y = 0;
            mob.grounded = true;
            if (Math.random() < stepDt * 2.8) {
              mob.vel.y = 2.6;
              mob.vel.x = (Math.random() - 0.5) * 2.4;
              mob.vel.z = (Math.random() - 0.5) * 2.4;
              mob.grounded = false;
            }
          }
          if ((mob.outOfWaterTimer ?? 0) > 5.0) {
            mob.landSuffocateTick = (mob.landSuffocateTick ?? 0) + stepDt;
            if (mob.landSuffocateTick >= 1.0) {
              mob.landSuffocateTick = 0;
              mob.hp -= 4;
              mob.hurtFlash = 0.25;
              mob.hurtKind = 'damage';
              _emitOrigin.set(mob.pos.x, mob.pos.y + 0.35, mob.pos.z);
              this.spawnParticles(_emitOrigin, 'ash', 3, 1.8, 0.08, 6, 1.5, 0.35);
              if (mob.hp <= 0) {
                deadMobs.add(mob.id);
                continue;
              }
            }
          }
          if (mob.legs.length >= 1) {
            mob.legs[0].rotation.y = Math.sin(this.effectClock * 14 + mob.walkPhase) * 0.5;
          }
          mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, Math.PI * 0.4, 8, stepDt);
          this.applyMobFlashAndHighlight(mob);
          mob.group.position.copy(mob.pos);
          continue;
        }
        mob.outOfWaterTimer = 0;
        mob.landSuffocateTick = 0;
        mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, 0, 8, stepDt);

        const playerSubmerged = playerPos.y < WATER_LEVEL - 1.5;
        const chasePlayer =
          !isPlayerCreative &&
          (mob.inkDisorientTimer ?? 0) <= 0 &&
          playerSubmerged &&
          distToPlayer < 24;

        let dirX = Math.cos(mob.wanderAngle);
        let dirZ = Math.sin(mob.wanderAngle);
        let targetY = WATER_LEVEL - 12.5 + Math.sin(mob.walkPhase * 0.4) * 1.2;

        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            dirX = _tmpDir.x;
            dirZ = _tmpDir.z;
            targetY = Math.min(WATER_LEVEL - 8.5, playerPos.y + 0.6);
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 1.65 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.2;
            soundEngine.playMobAttack('anglerfish');
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 2.5 + Math.random() * 2.8;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.1;
          }
          currentSpeed = mob.speed * 0.58;
        }

        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, dirX * currentSpeed, 6, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, dirZ * currentSpeed, 6, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (targetY - mob.pos.y) * 2.2, 5, stepDt);

        const ax = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const az = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(ax), Math.floor(mob.pos.y + 0.2), Math.floor(az)))) {
          mob.pos.x = ax;
          mob.pos.z = az;
        } else {
          mob.wanderAngle += Math.PI * 0.72;
          mob.vel.x = 0;
          mob.vel.z = 0;
        }
        const ay = Math.max(WATER_LEVEL - 16.5, Math.min(WATER_LEVEL - 9.0, mob.pos.y + mob.vel.y * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(mob.pos.x), Math.floor(ay + 0.2), Math.floor(mob.pos.z)))) {
          mob.pos.y = ay;
        }
        const angHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        const angWave = Math.sin(this.effectClock * (7.5 + angHoriz * 2.2) + mob.walkPhase);
        if (angHoriz > 0.1) {
          mob.group.rotation.y = Math.atan2(mob.vel.x, mob.vel.z) + angWave * 0.05;
        }
        mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, -mob.vel.y * 0.16, 7, stepDt);
        if (mob.legs.length >= 1) {
          mob.legs[0].rotation.y = angWave * (0.36 + Math.min(0.24, angHoriz * 0.08));
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'giant_clam') {
        mob.walkPhase += stepDt * 3.0;
        if ((mob.clamClosedTimer ?? 0) > 0) {
          mob.clamClosedTimer = Math.max(0, (mob.clamClosedTimer ?? 0) - stepDt);
          mob.clamMouthOpen = false;
          mob.clamBurstTimer = 0;
          mob.vel.set(0, 0, 0);
          if (mob.legs.length >= 1) {
            mob.legs[0].rotation.x = THREE.MathUtils.damp(mob.legs[0].rotation.x, 0, 16, stepDt);
          }
          const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.4, mob.pos.z, 0.45);
          mob.pos.y = Math.max(groundY, mob.pos.y - 6 * stepDt);
          if (mob.pos.y <= groundY + 0.04) mob.pos.y = groundY;
          this.applyMobFlashAndHighlight(mob);
          mob.group.position.copy(mob.pos);
          continue;
        }

        mob.clamBurstCd = Math.max(0, (mob.clamBurstCd ?? 0) - stepDt);
        mob.clamBurstTimer = Math.max(0, (mob.clamBurstTimer ?? 0) - stepDt);
        const nearThreat = !isPlayerCreative && distToPlayer <= 14.5;
        mob.clamMouthOpen = nearThreat;

        if (nearThreat && mob.clamBurstCd <= 0 && inWater) {
          mob.clamBurstCd = 1.15;
          mob.clamBurstTimer = 0.42;
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() < 0.001) _tmpDir.set(Math.cos(mob.wanderAngle), 0, Math.sin(mob.wanderAngle));
          _tmpDir.normalize();
          mob.wanderAngle = Math.atan2(_tmpDir.z, _tmpDir.x);
          mob.vel.x = _tmpDir.x * mob.speed * 2.35;
          mob.vel.z = _tmpDir.z * mob.speed * 2.35;
          mob.vel.y = 1.85;
          _emitOrigin.set(mob.pos.x, mob.pos.y + 0.3, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'aqua', 6, 2.4, 0.1, 4, 1.3, 0.4);
          soundEngine.playMobAmbient('giant_clam', Math.max(0.25, 1 - distToPlayer / 18));
        } else {
          mob.vel.x = THREE.MathUtils.damp(mob.vel.x, 0, 4.2, stepDt);
          mob.vel.z = THREE.MathUtils.damp(mob.vel.z, 0, 4.2, stepDt);
          mob.vel.y -= (inWater ? 5.5 : 16) * stepDt;
        }

        const cx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const cz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        const { hw: chw, height: chh } = this.getMobCollider(mob);
        if (!this.collidesWorldAndBuildings(cx, mob.pos.y + 0.15, mob.pos.z, chw, chh).blocked) {
          mob.pos.x = cx;
        } else {
          mob.vel.x *= -0.5;
        }
        if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.15, cz, chw, chh).blocked) {
          mob.pos.z = cz;
        } else {
          mob.vel.z *= -0.5;
        }
        const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.5, mob.pos.z, chw);
        const ny = Math.min(WATER_LEVEL - 0.8, mob.pos.y + mob.vel.y * stepDt);
        if (ny <= groundY) {
          mob.pos.y = groundY;
          mob.vel.y = 0;
        } else {
          mob.pos.y = ny;
        }
        if (mob.legs.length >= 1) {
          const openAngle = mob.clamMouthOpen
            ? -0.68 - Math.max(0, Math.sin(this.effectClock * 7.5)) * 0.25
            : -0.14 - Math.sin(mob.walkPhase * 0.7) * 0.06;
          mob.legs[0].rotation.x = THREE.MathUtils.damp(mob.legs[0].rotation.x, openAngle, 12, stepDt);
        }
        const ch = Math.hypot(mob.vel.x, mob.vel.z);
        if (ch > 0.2) mob.group.rotation.y = Math.atan2(mob.vel.x, mob.vel.z);
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'shark') {
        mob.walkPhase += stepDt * 4.2;
        if (!inWater) {
          mob.outOfWaterTimer = (mob.outOfWaterTimer ?? 0) + stepDt;
          mob.vel.y -= 18 * stepDt;
          const { hw: shw } = this.getMobCollider(mob);
          const groundY = this.findGroundUnder(mob.pos.x, mob.pos.y + 0.4, mob.pos.z, shw);
          mob.pos.x = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
          mob.pos.z = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
          mob.pos.y += mob.vel.y * stepDt;
          if (mob.pos.y <= groundY) {
            mob.pos.y = groundY;
            mob.vel.y = 0;
            if (Math.random() < stepDt * 2.5) {
              mob.vel.y = 2.6;
              mob.vel.x = (Math.random() - 0.5) * 3.0;
              mob.vel.z = (Math.random() - 0.5) * 3.0;
            }
          }
          if ((mob.outOfWaterTimer ?? 0) > 6.0) {
            mob.landSuffocateTick = (mob.landSuffocateTick ?? 0) + stepDt;
            if (mob.landSuffocateTick >= 1.0) {
              mob.landSuffocateTick = 0;
              mob.hp -= 4;
              mob.hurtFlash = 0.25;
              mob.hurtKind = 'damage';
              if (mob.hp <= 0) {
                deadMobs.add(mob.id);
                continue;
              }
            }
          }
          mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, Math.PI * 0.4, 8, stepDt);
          this.applyMobFlashAndHighlight(mob);
          mob.group.position.copy(mob.pos);
          continue;
        }
        mob.outOfWaterTimer = 0;
        mob.landSuffocateTick = 0;
        mob.group.rotation.z = THREE.MathUtils.damp(mob.group.rotation.z, 0, 8, stepDt);
        if ((mob.sharkRetreatTimer ?? 0) > 0) {
          mob.sharkRetreatTimer = Math.max(0, (mob.sharkRetreatTimer ?? 0) - stepDt);
        }

        const sharkDetectRadius = playerInjured ? 110 : 22;
        const playerInSea = playerPos.y <= WATER_LEVEL + 1.2;
        const canHuntPlayer =
          !isPlayerCreative &&
          (mob.inkDisorientTimer ?? 0) <= 0 &&
          playerInSea &&
          distToPlayer < sharkDetectRadius;

        let dirX = Math.cos(mob.wanderAngle);
        let dirZ = Math.sin(mob.wanderAngle);
        let targetY = WATER_LEVEL - 2.6 + Math.sin(mob.walkPhase * 0.45) * 1.1;

        if ((mob.sharkRetreatTimer ?? 0) > 0) {
          // Swims away/circles after biting before charging back
          const retAng = mob.sharkRetreatAngle ?? mob.wanderAngle;
          dirX = Math.cos(retAng);
          dirZ = Math.sin(retAng);
          currentSpeed = mob.speed * 1.15;
          targetY = Math.min(WATER_LEVEL - 1.2, playerPos.y + 0.5);
        } else if (canHuntPlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            dirX = _tmpDir.x;
            dirZ = _tmpDir.z;
            targetY = Math.min(WATER_LEVEL - 0.65, playerPos.y + 0.45);
            currentSpeed = mob.speed * (distToPlayer < 12 ? 1.32 : 1.1);
          }
          if (distToPlayer < 2.35 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 2.8;
            mob.sharkRetreatTimer = 2.55;
            const awayAng = Math.atan2(mob.pos.z - playerPos.z, mob.pos.x - playerPos.x);
            mob.sharkRetreatAngle = awayAng + (Math.random() < 0.5 ? 0.55 : -0.55);
            soundEngine.playMobAttack('shark');
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 2.4 + Math.random() * 2.5;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.05;
          }
          currentSpeed = mob.speed * 0.56;
        }

        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, dirX * currentSpeed, 6, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, dirZ * currentSpeed, 6, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (targetY - mob.pos.y) * 2.2, 5, stepDt);

        const sx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const sz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(sx), Math.floor(mob.pos.y + 0.35), Math.floor(sz)))) {
          mob.pos.x = sx;
          mob.pos.z = sz;
        } else {
          mob.wanderAngle += Math.PI * 0.72;
          if ((mob.sharkRetreatTimer ?? 0) > 0) mob.sharkRetreatAngle = (mob.sharkRetreatAngle ?? 0) + Math.PI * 0.72;
          mob.vel.x = 0;
          mob.vel.z = 0;
        }
        const sy = Math.max(WATER_LEVEL - 16.5, Math.min(WATER_LEVEL - 0.55, mob.pos.y + mob.vel.y * stepDt));
        if (isSubmergedBlock(this.world.getBlockLoaded(Math.floor(mob.pos.x), Math.floor(sy + 0.25), Math.floor(mob.pos.z)))) {
          mob.pos.y = sy;
        }
        const shHoriz = Math.hypot(mob.vel.x, mob.vel.z);
        const shWave = Math.sin(this.effectClock * (8 + shHoriz * 1.8) + mob.walkPhase);
        if (shHoriz > 0.1) mob.group.rotation.y = Math.atan2(mob.vel.x, mob.vel.z) + shWave * 0.04;
        mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, -mob.vel.y * 0.14, 7, stepDt);
        if (mob.legs.length >= 1) mob.legs[0].rotation.y = shWave * (0.34 + Math.min(0.24, shHoriz * 0.07));
        if (mob.legs.length >= 2) {
          mob.legs[1].rotation.x = canHuntPlayer && distToPlayer < 4.5 ? 0.28 + Math.abs(shWave) * 0.22 : 0.04;
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'baby_octopus' || mob.type === 'knight_octopus') {
        mob.walkPhase += stepDt * 4.0;
        const isKnight = mob.type === 'knight_octopus';
        if (mob.octopusSpitCd !== undefined) mob.octopusSpitCd = Math.max(0, mob.octopusSpitCd - stepDt);
        const targetWaterY = Math.min(WATER_LEVEL - 0.7, Math.max(WATER_LEVEL - 15, playerPos.y + (isKnight ? 1.4 : 0.4)));
        let dirX = Math.cos(mob.wanderAngle);
        let dirZ = Math.sin(mob.wanderAngle);
        if (!isPlayerCreative && (mob.inkDisorientTimer ?? 0) <= 0 && distToPlayer < 32) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            dirX = _tmpDir.x;
            dirZ = _tmpDir.z;
          }
          if (isKnight) {
            // Stays at medium range (6..16) and spits bubbles dealing 2 dmg
            currentSpeed = distToPlayer < 5.5 ? -mob.speed * 0.55 : distToPlayer > 11 ? mob.speed : mob.speed * 0.25;
            if ((mob.octopusSpitCd ?? 0) <= 0 && distToPlayer <= 22) {
              mob.octopusSpitCd = 1.9;
              const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 0.5, mob.pos.z);
              const aim = new THREE.Vector3(playerPos.x, playerPos.y + 0.9, playerPos.z).sub(origin);
              if (aim.lengthSq() > 0.001) {
                aim.normalize();
                const bubMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.85 });
                const bubMesh = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), bubMat);
                bubMesh.position.copy(origin);
                this.container.add(bubMesh);
                this.octopusBubbles.push({
                  pos: origin,
                  vel: aim.multiplyScalar(13.5),
                  damage: 2,
                  life: 2.5,
                  ownerId: mob.id,
                  mesh: bubMesh,
                });
                soundEngine.playMobAttack('knight_octopus');
              }
            }
          } else {
            currentSpeed = mob.speed;
            if (distToPlayer <= 1.55 && mob.attackCooldown <= 0) {
              mob.attackCooldown = 1.1;
              soundEngine.playMobAttack('baby_octopus');
              onDamagePlayer(mob.damage, mob.name, mob.id);
            }
          }
        } else {
          mob.wanderTimer -= stepDt;
          if (mob.wanderTimer <= 0) {
            mob.wanderTimer = 2.0 + Math.random() * 2.2;
            mob.wanderAngle += (Math.random() - 0.5) * Math.PI;
          }
          currentSpeed = mob.speed * 0.5;
        }
        mob.vel.x = THREE.MathUtils.damp(mob.vel.x, dirX * currentSpeed, 6, stepDt);
        mob.vel.z = THREE.MathUtils.damp(mob.vel.z, dirZ * currentSpeed, 6, stepDt);
        mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (targetWaterY - mob.pos.y) * 2.2, 5, stepDt);
        const bx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + mob.vel.x * stepDt));
        const bz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + mob.vel.z * stepDt));
        const { hw: bhw, height: bhh } = this.getMobCollider(mob);
        if (!this.collidesWorldAndBuildings(bx, mob.pos.y + 0.1, mob.pos.z, bhw, bhh).blocked) mob.pos.x = bx;
        if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.1, bz, bhw, bhh).blocked) mob.pos.z = bz;
        const by = Math.max(WATER_LEVEL - 16.5, Math.min(WATER_LEVEL - 0.4, mob.pos.y + mob.vel.y * stepDt));
        if (!this.isMobTerrainSolid(Math.floor(mob.pos.x), Math.floor(by), Math.floor(mob.pos.z))) {
          mob.pos.y = by;
        }
        if (Math.hypot(mob.vel.x, mob.vel.z) > 0.1) {
          mob.group.rotation.y = Math.atan2(dirX, dirZ);
        }
        for (let t = 0; t < mob.legs.length; t++) {
          mob.legs[t].rotation.x = Math.sin(this.effectClock * 8 + t * 0.9) * 0.38;
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.copy(mob.pos);
        continue;
      } else if (mob.type === 'giant_octopus') {
        mob.walkPhase += stepDt * 2.4;
        const phase: 1 | 2 | 3 | 4 | 5 =
          mob.hp > 400 ? 1 : mob.hp > 300 ? 2 : mob.hp > 200 ? 3 : mob.hp > 100 ? 4 : 5;
        mob.octopusPhase = phase;
        if (phase > (mob.octopusLastPhase ?? 1)) {
          mob.octopusLastPhase = phase;
          soundEngine.playMobAlert('giant_octopus');
          _emitOrigin.set(mob.pos.x, mob.pos.y + 2.2, mob.pos.z);
          this.spawnParticles(_emitOrigin, 'purple', 16, 4.8, 0.2, 4, 3.0, 0.85);
          if (phase === 3 || phase === 5) {
            mob.octopusVortexCd = Math.min(mob.octopusVortexCd ?? 20, 4.0);
          }
        }

        // Hover gently underwater / keep player in sight
        const desiredY = Math.min(WATER_LEVEL - 4.0, Math.max(WATER_LEVEL - 14.0, playerPos.y - 0.6));
        if (distToPlayer > 12 && distToPlayer < 48 && !isPlayerCreative) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.01) {
            _tmpDir.normalize();
            const nx = mob.pos.x + _tmpDir.x * mob.speed * 0.72 * stepDt;
            const nz = mob.pos.z + _tmpDir.z * mob.speed * 0.72 * stepDt;
            if (!this.isMobTerrainSolid(Math.floor(nx), Math.floor(mob.pos.y + 1), Math.floor(nz))) {
              mob.pos.x = Math.max(-clampLim, Math.min(clampLim, nx));
              mob.pos.z = Math.max(-clampLim, Math.min(clampLim, nz));
            }
          }
        }
        const ny = mob.pos.y + (desiredY - mob.pos.y) * Math.min(1, stepDt * 1.4);
        if (!this.isMobTerrainSolid(Math.floor(mob.pos.x), Math.floor(ny), Math.floor(mob.pos.z))) {
          mob.pos.y = ny;
        }

        // Phase 3 & 5: Every 20s spins in 7s vortex
        if (phase === 3 || phase === 5) {
          if ((mob.octopusVortexActiveTimer ?? 0) > 0) {
            mob.octopusVortexActiveTimer = Math.max(0, (mob.octopusVortexActiveTimer ?? 0) - stepDt);
            if (Math.random() < stepDt * 14) {
              _emitOrigin.set(
                mob.pos.x + (Math.random() - 0.5) * 4.2,
                mob.pos.y + 1.4,
                mob.pos.z + (Math.random() - 0.5) * 4.2,
              );
              this.spawnParticles(_emitOrigin, 'aqua', 2, 3.6, 0.16, 4, 2.2, 0.55);
            }
          } else {
            mob.octopusVortexCd = (mob.octopusVortexCd ?? 20.0) - stepDt;
            if (mob.octopusVortexCd <= 0 && distToPlayer < 44 && !isPlayerCreative) {
              mob.octopusVortexCd = 20.0;
              mob.octopusVortexActiveTimer = 7.0;
              soundEngine.playWhirlpoolPulse();
              const wpGroup = new THREE.Group();
              const wpMat = new THREE.MeshBasicMaterial({
                color: 0x06b6d4,
                transparent: true,
                opacity: 0.65,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              for (let r = 0; r < 3; r++) {
                const ringGeo = new THREE.RingGeometry(2.2 + r * 2.1, 2.75 + r * 2.1, 28);
                ringGeo.rotateX(-Math.PI / 2);
                const ringMesh = new THREE.Mesh(ringGeo, wpMat);
                ringMesh.position.y = r * 0.65;
                wpGroup.add(ringMesh);
              }
              wpGroup.position.set(mob.pos.x, mob.pos.y + 0.4, mob.pos.z);
              this.container.add(wpGroup);
              this.whirlpools.push({
                pos: new THREE.Vector3(mob.pos.x, mob.pos.y + 0.4, mob.pos.z),
                life: 7.0,
                maxLife: 7.0,
                radius: 10.0,
                group: wpGroup,
                mat: wpMat,
                ownerId: mob.id,
                isOctopusVortex: true,
              });
            }
          }
        } else {
          mob.octopusVortexActiveTimer = 0;
        }

        // Summon minion squads every 15s
        mob.octopusSummonCd = (mob.octopusSummonCd ?? 15.0) - stepDt;
        if (mob.octopusSummonCd <= 0 && !isPlayerCreative && distToPlayer < 52) {
          mob.octopusSummonCd = 15.0;
          let activeOctos = 0;
          for (const bo of this._babyOctopuses) {
            if (bo.summonerId === mob.id && bo.hp > 0 && !deadMobs.has(bo.id)) activeOctos++;
          }
          const rInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
          const wanted =
            phase === 1 ? rInt(2, 4) : phase === 2 ? rInt(3, 5) : rInt(3, 6);
          const count = Math.max(0, Math.min(wanted, 14 - activeOctos));
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 5.5 + Math.random() * 5.5;
            const sx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + Math.cos(ang) * rad));
            const sz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + Math.sin(ang) * rad));
            const sy = Math.min(WATER_LEVEL - 1.2, Math.max(mob.pos.y - 1.5, WATER_LEVEL - 13));
            const sType: MobType = phase >= 4 && Math.random() < 0.5 ? 'knight_octopus' : 'baby_octopus';
            newSpawns.push({
              type: sType,
              pos: new THREE.Vector3(sx, sy, sz),
              packId: mob.packId,
              options: { isSummoned: true, summonerId: mob.id },
            });
          }
          if (count > 0) soundEngine.playBossAttack('summon', 'giant_octopus');
        }

        // Tentacle strikes (10s in P1..P4, 5s in P5)
        mob.octopusTentacleCd = (mob.octopusTentacleCd ?? 6.0) - stepDt;
        if (mob.octopusTentacleCd <= 0 && !isPlayerCreative && distToPlayer < 40) {
          mob.octopusTentacleCd = phase === 5 ? 5.0 : 10.0;
          const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.4, mob.pos.z);
          const pAim = new THREE.Vector3(playerPos.x, playerPos.y + 0.9, playerPos.z);
          let hitYet = false;

          if (phase === 1 || phase === 3) {
            const extendTarget = origin.clone().addScaledVector(
              pAim.clone().sub(origin).normalize(),
              Math.min(24, Math.max(12, distToPlayer + 2)),
            );
            this.spawnOctopusTentacleWhip(origin, extendTarget, isPlayerCreative, playerPos, onDamagePlayer, mob.name, mob.id);
          } else if (phase === 2) {
            // Two tentacles flanking/sweeping across the player
            const baseAng = Math.atan2(pAim.z - origin.z, pAim.x - origin.x);
            const reach = Math.min(24, Math.max(12, distToPlayer + 2.5));
            for (const offset of [-0.18, 0.18]) {
              const tPos = new THREE.Vector3(
                origin.x + Math.cos(baseAng + offset) * reach,
                pAim.y,
                origin.z + Math.sin(baseAng + offset) * reach,
              );
              const didHit = this.spawnOctopusTentacleWhip(
                origin,
                tPos,
                hitYet || isPlayerCreative,
                playerPos,
                onDamagePlayer,
                mob.name,
                mob.id,
              );
              if (didHit) hitYet = true;
            }
          } else {
            // Phase 4 (4 perimeter tentacles) & Phase 5 (all 8 perimeter tentacles)
            const count = phase === 5 ? 8 : 4;
            const baseRot = (mob.octopusPerimeterAngle ?? 0) + (phase === 4 ? 0.55 : 0.35);
            mob.octopusPerimeterAngle = baseRot;
            const reach = 19;
            for (let ti = 0; ti < count; ti++) {
              const ang = baseRot + (ti / count) * Math.PI * 2;
              const tPos = new THREE.Vector3(
                origin.x + Math.cos(ang) * reach,
                Math.min(WATER_LEVEL - 0.8, pAim.y),
                origin.z + Math.sin(ang) * reach,
              );
              const didHit = this.spawnOctopusTentacleWhip(
                origin,
                tPos,
                hitYet || isPlayerCreative,
                playerPos,
                onDamagePlayer,
                mob.name,
                mob.id,
              );
              if (didHit) hitYet = true;
            }
          }
          soundEngine.playBossAttack('slam', 'giant_octopus');
        }

        // Visual spin during vortex or look toward player
        if ((mob.octopusVortexActiveTimer ?? 0) > 0) {
          mob.group.rotation.y += stepDt * 6.8;
        } else {
          const targetYaw = Math.atan2(playerPos.x - mob.pos.x, playerPos.z - mob.pos.z);
          const diff = Math.atan2(Math.sin(targetYaw - mob.group.rotation.y), Math.cos(targetYaw - mob.group.rotation.y));
          mob.group.rotation.y += diff * Math.min(1, stepDt * 4.5);
        }
        const bobY = Math.sin(this.effectClock * 2.2 + mob.walkPhase) * 0.25;
        for (let t = 0; t < mob.legs.length; t++) {
          mob.legs[t].rotation.x = Math.sin(this.effectClock * 3.8 + t * 0.8) * 0.34;
        }
        this.applyMobFlashAndHighlight(mob);
        mob.group.position.set(mob.pos.x, mob.pos.y + bobY, mob.pos.z);
        continue;
      } else if (mob.type === 'skeleton_prospector') {
        let nearestEnemy: MobActor | null =
          retaliateTarget && !this.isUndeadMob(retaliateTarget.type) ? retaliateTarget : null;
        let nearestEnemyDist = nearestEnemy ? retaliateDist : 20;
        for (const hg of this._helperGoblins) {
          if (deadMobs.has(hg.id) || hg.hp <= 0) continue;
          const d = hg.pos.distanceTo(mob.pos);
          if (d * 0.72 < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = hg;
          }
        }
        for (const o of orcs) {
          if (deadMobs.has(o.id) || o.hp <= 0) continue;
          const d = o.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = o;
          }
        }
        for (const vg of villagerGoblins) {
          if (deadMobs.has(vg.id) || vg.hp <= 0) continue;
          const d = vg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = vg;
          }
        }
        for (const pg of this._prospectors) {
          if (deadMobs.has(pg.id) || pg.hp <= 0) continue;
          const d = pg.pos.distanceTo(mob.pos);
          if (d < nearestEnemyDist) {
            nearestEnemyDist = d;
            nearestEnemy = pg;
          }
        }

        const chasePlayer =
          !isPlayerCreative &&
          (mob.inkDisorientTimer ?? 0) <= 0 &&
          mob.respawnGrace <= 0 &&
          distToPlayer < 20 &&
          (!nearestEnemy || distToPlayer <= nearestEnemyDist);

        if (chasePlayer) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (distToPlayer < 2.05 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            soundEngine.playMobAttack('skeleton_prospector');
            onDamagePlayer(mob.damage, mob.name, mob.id);
          }
        } else if (nearestEnemy && (mob.inkDisorientTimer ?? 0) <= 0) {
          _tmpDir.copy(nearestEnemy.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          if (nearestEnemyDist < 2.05 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.25;
            const res = this.damageMob(nearestEnemy.id, mob.damage, mob.pos, false, true, false, false, mob.id);
            if (res.killed) {
              deadMobs.add(nearestEnemy.id);
              if (mob.targetMobId === nearestEnemy.id) mob.targetMobId = null;
            }
          }
        }
      } else if (mob.type === 'cave_spider') {
        const scaredByTorch = isPlayerHoldingTorch && distToPlayer < 13.5;
        const underRoof = this.buildings.getFloorTopAt(mob.pos.x, mob.pos.y + 2.6, mob.pos.z, 0.4);
        const inBrightDaylight =
          !isNight &&
          underRoof === null &&
          !this.world.isInfectedAt(mob.pos.x, mob.pos.z) &&
          !this.world.isShadedAt(
            Math.floor(mob.pos.x),
            Math.floor(mob.pos.y + 0.6),
            Math.floor(mob.pos.z),
          );

        if (scaredByTorch) {
          mob.spiderOnCeiling = false;
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.25;
          }
        } else if (inBrightDaylight) {
          mob.spiderOnCeiling = false;
          mob.spiderShadeTimer = (mob.spiderShadeTimer ?? 0) - stepDt;
          if (mob.spiderShadeTimer <= 0 || !mob.spiderShadeTarget) {
            mob.spiderShadeTimer = 0.55;
            let bestSpot: THREE.Vector3 | null = null;
            let bestDistSq = Infinity;
            for (const rad of [3, 6, 10, 14, 18]) {
              for (let aIdx = 0; aIdx < 16; aIdx++) {
                const ang = (aIdx / 16) * Math.PI * 2;
                const cx = mob.pos.x + Math.cos(ang) * rad;
                const cz = mob.pos.z + Math.sin(ang) * rad;
                if (Math.abs(cx) > clampLim || Math.abs(cz) > clampLim) continue;
                const gy = this.findGroundUnder(cx, mob.pos.y + 4.5, cz, 0.25);
                if (gy < WATER_LEVEL - 0.1 || Math.abs(gy - mob.pos.y) > 7) continue;
                const candShaded =
                  this.world.isShadedAt(Math.floor(cx), Math.floor(gy + 0.6), Math.floor(cz)) ||
                  this.buildings.getFloorTopAt(cx, gy + 2.6, cz, 0.4) !== null;
                if (candShaded) {
                  const dSq = (cx - mob.pos.x) ** 2 + (cz - mob.pos.z) ** 2;
                  if (dSq < bestDistSq) {
                    bestDistSq = dSq;
                    bestSpot = new THREE.Vector3(cx, gy, cz);
                  }
                }
              }
              if (bestSpot) break;
            }
            mob.spiderShadeTarget = bestSpot;
          }
          if (mob.spiderShadeTarget) {
            _tmpDir.copy(mob.spiderShadeTarget).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.36) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed * 1.18;
            }
          } else {
            // Keep searching away from open sky
            mob.wanderTimer -= stepDt;
            if (mob.wanderTimer <= 0) {
              mob.wanderTimer = 1.6;
              mob.wanderAngle += (Math.random() - 0.5) * Math.PI;
            }
            moveDirX = Math.cos(mob.wanderAngle);
            moveDirZ = Math.sin(mob.wanderAngle);
            currentSpeed = mob.speed * 1.05;
          }
        } else {
          mob.spiderShadeTarget = null;
          const chasePlayer =
            !isPlayerCreative &&
            (mob.inkDisorientTimer ?? 0) <= 0 &&
            mob.respawnGrace <= 0 &&
            (mob.provoked ? distToPlayer < 16 : distToPlayer <= 5.5) &&
            (!retaliateTarget || distToPlayer <= retaliateDist);

          if (chasePlayer) {
            _tmpDir.copy(playerPos).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            }
            if (mob.spiderOnCeiling && distToPlayer < 4.5 && mob.pos.y > playerPos.y + 1.5) {
              mob.spiderOnCeiling = false;
              mob.vel.y = -3.0;
            }
            if (distToPlayer < 1.6 && mob.attackCooldown <= 0) {
              mob.attackCooldown = 0.85;
              soundEngine.playMobAttack('cave_spider');
              onDamagePlayer(mob.damage, mob.name, mob.id);
            }
          } else if (retaliateTarget && (mob.inkDisorientTimer ?? 0) <= 0) {
            _tmpDir.copy(retaliateTarget.pos).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.speed;
            }
            if (retaliateDist < 1.6 && mob.attackCooldown <= 0) {
              mob.attackCooldown = 0.85;
              const res = this.damageMob(retaliateTarget.id, mob.damage, mob.pos, false, true, false, false, mob.id);
              if (res.killed) {
                deadMobs.add(retaliateTarget.id);
                mob.targetMobId = null;
              }
            }
          }
        }
      } else if (mob.type === 'king_crab') {
        if ((mob.kingCrabEmergeTimer ?? 0) > 0) {
          mob.kingCrabEmergeTimer = Math.max(0, (mob.kingCrabEmergeTimer ?? 0) - stepDt);
          forcedLookTarget = playerPos;
          if (Math.random() < stepDt * 18) {
            _emitOrigin.set(
              mob.pos.x + (Math.random() - 0.5) * 1.6,
              mob.pos.y + 0.35,
              mob.pos.z + (Math.random() - 0.5) * 1.6,
            );
            this.spawnParticles(_emitOrigin, 'ash', 2, 3.4, 0.16, 11, 3.0, 0.55);
          }
        } else {
          const hpRatio = mob.hp / Math.max(1, mob.maxHp);
          const stage: 1 | 2 | 3 = hpRatio > 0.67 ? 1 : hpRatio > 0.33 ? 2 : 3;
          mob.kingCrabStage = stage;
          const prevStage = mob.kingCrabLastStage ?? 1;
          if (stage > prevStage) {
            mob.kingCrabLastStage = stage;
            soundEngine.playMobAlert('king_crab');
            if (stage >= 2) {
              mob.kingCrabPhase = 'water';
              mob.kingCrabPhaseTimer = 22;
              mob.kingCrabWaterTarget =
                this.world.findOceanSwimPoint(mob.pos, 10, 28, 5, 14) ??
                this.world.findOceanSwimPoint(mob.kingCrabHomePos ?? mob.pos, 10, 36, 4, 15);
            }
          }

          if (inWater) {
            mob.kingCrabRegenTick = (mob.kingCrabRegenTick ?? 0) + stepDt;
            if (mob.kingCrabRegenTick >= 1.0) {
              mob.kingCrabRegenTick = 0;
              mob.hp = Math.min(mob.maxHp, mob.hp + 2);
            }
          }

          if (stage >= 2) {
            if ((mob.kingCrabSwimScanCd ?? 0) > 0) {
              mob.kingCrabSwimScanCd = Math.max(0, (mob.kingCrabSwimScanCd ?? 0) - stepDt);
            }
            mob.kingCrabPhaseTimer = (mob.kingCrabPhaseTimer ?? 22) - stepDt;
            if (mob.kingCrabPhaseTimer <= 0) {
              mob.kingCrabPhase = mob.kingCrabPhase === 'island' ? 'water' : 'island';
              mob.kingCrabPhaseTimer = mob.kingCrabPhase === 'water' ? 22 : 14;
              mob.kingCrabSwimScanCd = 0;
              if (mob.kingCrabPhase === 'water') {
                mob.kingCrabWaterTarget =
                  this.world.findOceanSwimPoint(mob.pos, 10, 28, 5, 14) ??
                  this.world.findOceanSwimPoint(mob.kingCrabHomePos ?? mob.pos, 10, 36, 4, 15);
                mob.kingCrabSwimScanCd = 0.45;
              } else {
                mob.kingCrabWaterTarget = null;
              }
            } else if (mob.kingCrabPhase === 'water') {
              const wt = mob.kingCrabWaterTarget;
              if ((!wt || Math.hypot(mob.pos.x - wt.x, mob.pos.z - wt.z) < 2.2) && (mob.kingCrabSwimScanCd ?? 0) <= 0) {
                mob.kingCrabSwimScanCd = 0.45;
                mob.kingCrabWaterTarget =
                  this.world.findOceanSwimPoint(playerPos, 6, 18, 4, 13) ??
                  this.world.findOceanSwimPoint(mob.kingCrabHomePos ?? mob.pos, 10, 32, 4, 14);
              }
            }
          } else {
            mob.kingCrabPhase = 'island';
          }

          // Stage 2 & 3 whirlpools pulling player into deep water
          if (stage >= 2 && (inWater || mob.kingCrabPhase === 'water') && !isPlayerCreative) {
            const wpCooldown = stage === 3 ? 10 : 14;
            mob.kingCrabWhirlpoolCd = (mob.kingCrabWhirlpoolCd ?? wpCooldown) - stepDt;
            if (mob.kingCrabWhirlpoolCd <= 0) {
              mob.kingCrabWhirlpoolCd = wpCooldown;
              while (this.whirlpools.length >= 4) {
                const oldW = this.whirlpools.shift();
                if (oldW) {
                  this.container.remove(oldW.group);
                  oldW.group.traverse((obj) => {
                    if (obj instanceof THREE.Mesh) obj.geometry.dispose();
                  });
                  oldW.mat.dispose();
                }
              }
              const wpGroup = new THREE.Group();
              const wpMat = new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.62,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              for (let r = 0; r < 3; r++) {
                const ringGeo = new THREE.RingGeometry(1.4 + r * 1.45, 1.85 + r * 1.45, 24);
                ringGeo.rotateX(-Math.PI / 2);
                const ringMesh = new THREE.Mesh(ringGeo, wpMat);
                ringMesh.position.y = -r * 0.25;
                wpGroup.add(ringMesh);
              }
              const wx = (playerPos.x + mob.pos.x) * 0.5;
              const wz = (playerPos.z + mob.pos.z) * 0.5;
              wpGroup.position.set(wx, WATER_LEVEL - 0.12, wz);
              this.container.add(wpGroup);
              this.whirlpools.push({
                pos: new THREE.Vector3(wx, WATER_LEVEL - 0.12, wz),
                life: stage === 3 ? 5.5 : 4.5,
                maxLife: stage === 3 ? 5.5 : 4.5,
                radius: stage === 3 ? 7.2 : 6.0,
                group: wpGroup,
                mat: wpMat,
              });
              soundEngine.playWhirlpoolPulse();
            }
          }

          mob.kingCrabWaterBallCd = Math.max(0, (mob.kingCrabWaterBallCd ?? 2.6) - stepDt);

          // Active water diving / island return without chasing player infinitely across the map
          const distHome = mob.kingCrabHomePos ? mob.pos.distanceTo(mob.kingCrabHomePos) : 0;
          const moveTarget =
            mob.kingCrabPhase === 'water' && mob.kingCrabWaterTarget
              ? mob.kingCrabWaterTarget
              : mob.kingCrabPhase === 'island' && !isPlayerCreative && distToPlayer <= 8.5 && distHome <= 16
              ? playerPos
              : mob.kingCrabPhase === 'island' && mob.kingCrabHomePos && (inWater || distHome > 3.5)
              ? mob.kingCrabHomePos
              : null;

          if (moveTarget && (mob.inkDisorientTimer ?? 0) <= 0) {
            _tmpDir.copy(moveTarget).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.25) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = mob.kingCrabPhase === 'water' ? mob.speed * 1.25 : mob.speed;
            }
          }

          // Close-range melee claw attack when player gets near
          if (
            !isPlayerCreative &&
            (mob.inkDisorientTimer ?? 0) <= 0 &&
            distToPlayer <= 3.7 &&
            Math.abs(playerPos.y - mob.pos.y) <= 2.7
          ) {
            forcedLookTarget = playerPos;
            if (mob.attackCooldown <= 0) {
              mob.attackCooldown = stage === 3 ? 1.0 : 1.25;
              const meleeDmg = stage === 3 ? mob.damage + 4 : mob.damage;
              soundEngine.playBossAttack('slam', 'king_crab');
              soundEngine.playMobAttack('king_crab');
              _emitOrigin.set(mob.pos.x, mob.pos.y + 0.9, mob.pos.z);
              this.spawnParticles(_emitOrigin, 'ash', 7, 3.0, 0.14, 10, 2.2, 0.45);
              onDamagePlayer(meleeDmg, mob.name, mob.id);
              if (onKnockbackPlayer) {
                const kx = playerPos.x - mob.pos.x;
                const kz = playerPos.z - mob.pos.z;
                const kl = Math.hypot(kx, kz);
                if (kl > 0.01) {
                  onKnockbackPlayer(kx / kl, kz / kl, 5.2);
                }
              }
            }
          }

          if (!isPlayerCreative && (mob.inkDisorientTimer ?? 0) <= 0 && distToPlayer < 38) {
            forcedLookTarget = playerPos;
            if (mob.kingCrabWaterBallCd <= 0 && this.waterBalls.length < 24) {
              mob.kingCrabWaterBallCd = stage === 3 ? 2.1 : stage === 2 ? 2.6 : 3.0;
              const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.45, mob.pos.z);
              const aim = new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z);
              const dist = origin.distanceTo(aim);
              const spd = 17.5;
              const tt = dist / spd;
              aim.y += 0.5 * 9.5 * tt * tt * 0.72;
              const dir = aim.sub(origin);
              if (dir.lengthSq() > 0.001) {
                dir.normalize();
                const wbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
                const wbMesh = new THREE.Mesh(getBoxGeo(0.45, 0.45, 0.45), wbMat);
                wbMesh.position.copy(origin);
                this.container.add(wbMesh);
                this.waterBalls.push({
                  pos: origin,
                  vel: dir.multiplyScalar(spd),
                  damage: stage === 3 ? 16 : 14,
                  life: 4.0,
                  mesh: wbMesh,
                });
                soundEngine.playWaterSplash(false);
              }
            }
          }
        }
      } else if (mob.type === 'crab') {
        if (
          !isPlayerCreative &&
          mob.attackCooldown <= 0 &&
          distToPlayer < 0.85 &&
          Math.abs(playerPos.y - mob.pos.y) < 1.15
        ) {
          mob.attackCooldown = 0.85;
          soundEngine.playMobAttack('crab');
          onDamagePlayer(mob.damage, mob.name, mob.id);
        }
        if (!isPlayerCreative && distToPlayer < 7.5) {
          // Flee away from player toward coastal water
          _tmpDir.copy(mob.pos).sub(playerPos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 1.45;
          }
        }
      } else if (mob.type === 'lich_hand') {
        forcedLookTarget = playerPos;
        if (!isPlayerCreative && distToPlayer <= 3.05 && mob.attackCooldown <= 0) {
          mob.attackCooldown = 1.2;
          soundEngine.playBossAttack('slam');
          onDamagePlayer(mob.damage, mob.name, mob.id);
        }
      } else if (mob.type === 'goblin_helper') {
        let bestEnemy: MobActor | null = null;
        let bestEnemyDist = 22;
        for (const other of this._snapshot) {
          if (
            other.id === mob.id ||
            deadMobs.has(other.id) ||
            other.hp <= 0 ||
            other.type === 'goblin_helper' ||
            other.type === 'rabbit' ||
            other.type === 'fish' ||
            other.type === 'crab' ||
            (other.type === 'prospector_goblin' && !other.provoked) ||
            ((other.type === 'boar' || other.type === 'wolf') && !other.provoked && !other.aggressive)
          ) {
            continue;
          }
          const d = other.pos.distanceTo(mob.pos);
          if (d < bestEnemyDist) {
            bestEnemyDist = d;
            bestEnemy = other;
          }
        }
        if (bestEnemy) {
          forcedLookTarget = bestEnemy.pos;
          _tmpDir.copy(bestEnemy.pos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed;
          }
          // Distract target onto helper goblin
          if (!bestEnemy.targetMobId || Math.random() < stepDt * 2.5) {
            bestEnemy.targetMobId = mob.id;
          }
          const hitRange = Math.max(1.85, bestEnemy.hitBoxHalf.x + 1.15);
          if (bestEnemyDist <= hitRange && mob.attackCooldown <= 0) {
            mob.attackCooldown = 0.85;
            const res = this.damageMob(
              bestEnemy.id,
              mob.damage,
              mob.pos,
              false,
              true,
              false,
              false,
              mob.id,
            );
            if (res.killed) deadMobs.add(bestEnemy.id);
          }
        } else if (distToPlayer > 4.2) {
          _tmpDir.copy(playerPos).sub(mob.pos);
          _tmpDir.y = 0;
          if (_tmpDir.lengthSq() > 0.001) {
            _tmpDir.normalize();
            moveDirX = _tmpDir.x;
            moveDirZ = _tmpDir.z;
            currentSpeed = mob.speed * 0.85;
          }
        }
      } else if (mob.type === 'goblin_mother') {
        const hpRatio = mob.hp / Math.max(1, mob.maxHp);
        const stage: 1 | 2 | 3 = hpRatio > 0.66 ? 1 : hpRatio > 0.33 ? 2 : 3;
        mob.motherStage = stage;
        if (!mob.motherActive && !isPlayerCreative && distToPlayer < 4.0) {
          // Backup activation if player walks right up to her throne
          mob.motherActive = true;
          mob.provoked = true;
          mob.motherSummonTimer = 1.5;
          mob.motherDynamiteTimer = 5.0;
        }
        if (mob.motherActive && !isPlayerCreative && distToPlayer < 56) {
          forcedLookTarget = playerPos;
          mob.motherSummonTimer = (mob.motherSummonTimer ?? 2.0) - stepDt;
          if (mob.motherSummonTimer <= 0) {
            mob.motherSummonTimer = 10.0;
            let activeSummons = this.pendingGoblinSummons.filter((ps) => ps.summonerId === mob.id).length;
            for (const m of this._snapshot) {
              if (m.summonerId === mob.id && m.isMotherSummoned && !deadMobs.has(m.id) && m.hp > 0) {
                activeSummons++;
              }
            }
            const maxSummons = 22;
            const queueList: MobType[] = [];
            const rInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
            if (stage === 1) {
              const gC = rInt(1, 2);
              const hC = rInt(1, 2);
              for (let i = 0; i < gC; i++) queueList.push('goblin_guard');
              for (let i = 0; i < hC; i++) queueList.push('goblin_hunter');
            } else if (stage === 2) {
              const gC = rInt(2, 3);
              const hC = rInt(2, 3);
              const mC = rInt(1, 2);
              queueList.push('orc');
              for (let i = 0; i < gC; i++) queueList.push('goblin_guard');
              for (let i = 0; i < hC; i++) queueList.push('goblin_hunter');
              for (let i = 0; i < mC; i++) queueList.push('goblin_mud');
            } else {
              const oC = rInt(1, 2);
              const gC = rInt(4, 5);
              const hC = rInt(5, 6);
              const mC = rInt(3, 4);
              for (let i = 0; i < oC; i++) queueList.push('orc');
              for (let i = 0; i < gC; i++) queueList.push('goblin_guard');
              for (let i = 0; i < hC; i++) queueList.push('goblin_hunter');
              for (let i = 0; i < mC; i++) queueList.push('goblin_mud');
            }
            const canSpawn = Math.max(0, maxSummons - activeSummons);
            const fwdX = Math.sin(mob.group.rotation.y);
            const fwdZ = Math.cos(mob.group.rotation.y);
            for (let k = 0; k < Math.min(canSpawn, queueList.length); k++) {
              const ang = mob.group.rotation.y + (Math.random() - 0.5) * 1.65;
              const dist = 2.6 + Math.random() * 5.2;
              const sx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + Math.sin(ang) * dist + fwdX * 1.4));
              const sz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + Math.cos(ang) * dist + fwdZ * 1.4));
              const sy = this.findGroundUnder(sx, mob.pos.y + 3.0, sz, 0.4);
              this.queueGoblinSummon(queueList[k], new THREE.Vector3(sx, sy, sz), mob);
            }
            if (canSpawn > 0 && queueList.length > 0) {
              soundEngine.playBossAttack('summon', 'goblin_mother');
              soundEngine.playMobAlert('goblin_mother');
            }
          }

          if (stage === 3 && onBossThrowDynamite) {
            mob.motherDynamiteTimer = (mob.motherDynamiteTimer ?? 5.0) - stepDt;
            if (mob.motherDynamiteTimer <= 0 && distToPlayer <= 28) {
              mob.motherDynamiteTimer = 5.0;
              const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.85, mob.pos.z);
              const aim = new THREE.Vector3(playerPos.x, playerPos.y + 0.9, playerPos.z);
              const dist = Math.max(2.0, origin.distanceTo(aim));
              const horiz = Math.max(1.0, Math.hypot(aim.x - origin.x, aim.z - origin.z));
              const flightT = Math.min(1.35, Math.max(0.45, dist / 15.0));
              const vx = (aim.x - origin.x) / flightT;
              const vz = (aim.z - origin.z) / flightT;
              const vy = (aim.y - origin.y + 0.5 * 14.5 * flightT * flightT) / flightT;
              if (Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz) && horiz < 32) {
                onBossThrowDynamite(origin, new THREE.Vector3(vx, vy, vz));
                soundEngine.playAttackSwing();
              }
            }
          }
        }
      }

      if (
        mob.type === 'lich_hand' ||
        mob.type === 'goblin_mother' ||
        (mob.type === 'king_crab' && (mob.kingCrabEmergeTimer ?? 0) > 0)
      ) {
        moveDirX = 0;
        moveDirZ = 0;
        mob.vel.set(0, 0, 0);
      } else if (inWater && mob.type !== 'crab' && mob.type !== 'king_crab') {
        // Active escape from ponds: navigate toward nearest dry shore block, preserving wall-avoidance steering
        if (mob.avoidTimer > 0) {
          mob.avoidTimer = Math.max(0, mob.avoidTimer - stepDt);
          moveDirX = Math.cos(mob.avoidAngle);
          moveDirZ = Math.sin(mob.avoidAngle);
          currentSpeed = Math.max(currentSpeed, mob.speed * 0.95);
        } else {
          mob.shoreScanTimer = (mob.shoreScanTimer ?? 0) - stepDt;
          if (mob.shoreScanTimer <= 0 || !mob.shoreTarget) {
            mob.shoreScanTimer = 0.4;
            mob.shoreTarget = this.findDryShoreTarget(mob.pos);
          }
          const shore = mob.shoreTarget ?? null;
          if (shore) {
            _tmpDir.copy(shore).sub(mob.pos);
            _tmpDir.y = 0;
            if (_tmpDir.lengthSq() > 0.001) {
              _tmpDir.normalize();
              moveDirX = _tmpDir.x;
              moveDirZ = _tmpDir.z;
              currentSpeed = Math.max(currentSpeed, mob.speed * 0.95);
            }
          }
        }
      } else if (mob.avoidTimer > 0 && currentSpeed >= mob.speed * 0.55) {
        mob.avoidTimer = Math.max(0, mob.avoidTimer - stepDt);
        moveDirX = Math.cos(mob.avoidAngle);
        moveDirZ = Math.sin(mob.avoidAngle);
      } else if (isGrazing) {
        moveDirX = 0;
        moveDirZ = 0;
        currentSpeed = 0;
      } else if (moveDirX === 0 && moveDirZ === 0 && !forcedLookTarget) {
        mob.avoidTimer = 0;
        mob.wanderTimer -= stepDt;
        if (mob.wanderTimer <= 0) {
          mob.wanderTimer = 5.4 + Math.random() * 5.6;
          // Calm mobs stand still ~66% of the cycle and stroll calmly ~34%
          mob.idlePauseTimer = mob.wanderTimer * (0.6 + Math.random() * 0.18);
          mob.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.15;
        }
        if (mob.wanderTimer > mob.idlePauseTimer) {
          moveDirX = Math.cos(mob.wanderAngle);
          moveDirZ = Math.sin(mob.wanderAngle);
          currentSpeed = mob.speed * 0.28;
        } else {
          currentSpeed = 0;
        }
      }

      const isUrgentMove =
        inWater || forcedLookTarget !== null || currentSpeed >= mob.speed * 0.55;
      const { hw, height } = this.getMobCollider(mob);

      // Proactive pond-edge steering BEFORE movement so mobs steer around water instead of ping-ponging
      if (!inWater && mob.type !== 'lich' && mob.type !== 'lich_hand' && mob.type !== 'crab' && mob.type !== 'king_crab' && (moveDirX !== 0 || moveDirZ !== 0)) {
        const lookX = mob.pos.x + moveDirX * (hw + 0.95);
        const lookZ = mob.pos.z + moveDirZ * (hw + 0.95);
        if (this.isWaterHazard(lookX, mob.pos.y, lookZ, hw)) {
          if (isUrgentMove) {
            const safeAng = this.pickAvoidAngle(mob, hw, height, moveDirX, moveDirZ, true);
            moveDirX = Math.cos(safeAng);
            moveDirZ = Math.sin(safeAng);
            mob.avoidAngle = safeAng;
            mob.avoidTimer = 0.45;
            mob.wanderAngle = safeAng;
          } else {
            // Stop walking and rest calmly instead of ping-ponging away from shore!
            moveDirX = 0;
            moveDirZ = 0;
            currentSpeed = 0;
            mob.wanderTimer = Math.min(mob.wanderTimer, mob.idlePauseTimer);
            mob.wanderAngle = this.pickAvoidAngle(mob, hw, height, Math.cos(mob.wanderAngle), Math.sin(mob.wanderAngle), true);
          }
        }
      }

      if (mob.inkDisorientTimer && mob.inkDisorientTimer > 0) {
        const spin = this.effectClock * 4.5 + mob.walkPhase;
        moveDirX = Math.cos(spin);
        moveDirZ = Math.sin(spin);
        currentSpeed = mob.speed * 0.45;
        forcedLookTarget = null;
      }

      // Swimming speed & buoyancy + Mob Jumping behavior (don't leap into ponds!)
      if (mob.type === 'lich_hand') {
        mob.vel.y = 0;
      } else if (mob.type === 'cave_spider' && mob.spiderOnCeiling) {
        const ceilSolid = this.isMobTerrainSolid(
          Math.floor(mob.pos.x),
          Math.floor(mob.pos.y + height + 0.32),
          Math.floor(mob.pos.z),
        );
        if (!ceilSolid) {
          mob.spiderOnCeiling = false;
          mob.vel.y = -2.0;
        } else {
          mob.vel.y = 0;
        }
      } else if (inWater && mob.type !== 'crab' && mob.type !== 'king_crab') {
        currentSpeed = Math.max(currentSpeed * 0.85, mob.speed * 0.78);
        mob.airPeakY = mob.pos.y;
        const targetSwimY = WATER_LEVEL + 0.52;
        if (mob.pos.y < targetSwimY) {
          mob.vel.y = THREE.MathUtils.damp(mob.vel.y, 4.6, 8, stepDt);
        } else {
          mob.vel.y = THREE.MathUtils.damp(mob.vel.y, -0.25, 6, stepDt);
        }
      } else if (inWater && mob.type === 'king_crab') {
        if (mob.kingCrabPhase === 'water') {
          const groundFloor = this.findGroundUnder(mob.pos.x, WATER_LEVEL + 1, mob.pos.z, hw) + 0.25;
          const desiredSwimY = mob.kingCrabWaterTarget
            ? Math.max(groundFloor, Math.min(WATER_LEVEL - 3.5, mob.kingCrabWaterTarget.y))
            : Math.max(groundFloor, WATER_LEVEL - 7);
          mob.vel.y = THREE.MathUtils.damp(mob.vel.y, (desiredSwimY - mob.pos.y) * 2.5, 6, stepDt);
        } else {
          mob.vel.y = THREE.MathUtils.damp(mob.vel.y, 4.2, 6, stepDt);
        }
      } else {
        mob.vel.y -= 22 * stepDt;
      }

      const jumpLandingInWater =
        !inWater &&
        mob.type !== 'crab' &&
        (moveDirX !== 0 || moveDirZ !== 0) &&
        this.isWaterHazard(
          mob.pos.x + moveDirX * (hw + 1.25),
          mob.pos.y,
          mob.pos.z + moveDirZ * (hw + 1.25),
          hw,
        );

      // Calmer rabbit hopping when wandering, faster hops only when fleeing/chasing
      if (mob.grounded && !inWater && !jumpLandingInWater && mob.jumpCooldown <= 0) {
        if (mob.type === 'rabbit' && !isGrazing && (moveDirX !== 0 || moveDirZ !== 0)) {
          const isFleeOrChase = currentSpeed >= mob.speed * 0.78;
          mob.vel.y = isFleeOrChase ? 5.3 : 4.25;
          mob.grounded = false;
          mob.jumpCooldown = isFleeOrChase
            ? 0.55 + Math.random() * 0.35
            : 1.5 + Math.random() * 1.8;
        } else if (
          mob.type !== 'crab' &&
          currentSpeed >= mob.speed * 0.9 &&
          (moveDirX !== 0 || moveDirZ !== 0) &&
          Math.random() < stepDt * 0.28
        ) {
          mob.vel.y = 6.2;
          mob.grounded = false;
          mob.jumpCooldown = 1.4;
        }
      }

      // ThornyBush / BlackberryBush hazard: 70% slow & 0.5 damage every 0.5s + active escape steering
      let inThornyBush = false;
      const isThornyBlk = (b: BlockId) =>
        b === BlockId.ThornyBush ||
        b === BlockId.BlackberryBushRipe ||
        b === BlockId.BlackberryBushEmpty;
      if (mob.type !== 'lich_hand') {
        const minTx = Math.floor(mob.pos.x - hw * 0.85);
        const maxTx = Math.floor(mob.pos.x + hw * 0.85);
        const minTy = Math.floor(mob.pos.y);
        const maxTy = Math.floor(mob.pos.y + Math.min(1.4, height));
        const minTz = Math.floor(mob.pos.z - hw * 0.85);
        const maxTz = Math.floor(mob.pos.z + hw * 0.85);
        for (let tx = minTx; tx <= maxTx && !inThornyBush; tx++) {
          for (let ty = minTy; ty <= maxTy && !inThornyBush; ty++) {
            for (let tz = minTz; tz <= maxTz; tz++) {
              if (isThornyBlk(this.world.getBlockLoaded(tx, ty, tz))) {
                inThornyBush = true;
                break;
              }
            }
          }
        }
      }
      if (inThornyBush) {
        // Actively steer out of thorny bush clusters toward clearest radial exit
        let bestExitX = 0;
        let bestExitZ = 0;
        let foundExit = false;
        const baseExitAng = (moveDirX !== 0 || moveDirZ !== 0) ? Math.atan2(moveDirZ, moveDirX) : mob.wanderAngle;
        for (let step = 0; step < 8; step++) {
          const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 4);
          const ang = baseExitAng + offset;
          const dx = Math.cos(ang);
          const dz = Math.sin(ang);
          const nearBlk = this.world.getBlockLoaded(
            Math.floor(mob.pos.x + dx * 1.15),
            Math.floor(mob.pos.y + 0.35),
            Math.floor(mob.pos.z + dz * 1.15),
          );
          const farBlk = this.world.getBlockLoaded(
            Math.floor(mob.pos.x + dx * 2.0),
            Math.floor(mob.pos.y + 0.35),
            Math.floor(mob.pos.z + dz * 2.0),
          );
          if (
            !isThornyBlk(nearBlk) &&
            !isThornyBlk(farBlk) &&
            !this.collidesWorldAndBuildings(mob.pos.x + dx * 1.1, mob.pos.y + 0.08, mob.pos.z + dz * 1.1, hw, height).blocked
          ) {
            bestExitX = dx;
            bestExitZ = dz;
            foundExit = true;
            break;
          }
        }
        if (foundExit) {
          moveDirX = bestExitX;
          moveDirZ = bestExitZ;
          mob.wanderAngle = Math.atan2(bestExitZ, bestExitX);
        } else if (moveDirX === 0 && moveDirZ === 0) {
          moveDirX = Math.cos(mob.wanderAngle);
          moveDirZ = Math.sin(mob.wanderAngle);
        }
        currentSpeed = Math.max(currentSpeed, mob.speed * 0.92) * 0.3;
        if (mob.grounded && !inWater && mob.jumpCooldown <= 0) {
          mob.vel.y = 5.4;
          mob.grounded = false;
          mob.jumpCooldown = 0.75;
        }
        mob.thornyDamageTimer = (mob.thornyDamageTimer ?? 0.25) - stepDt;
        if (mob.thornyDamageTimer <= 0) {
          mob.thornyDamageTimer = 0.5;
          mob.hp -= 0.5;
          mob.hurtFlash = 0.14;
          mob.hurtKind = 'damage';
          if (mob.hp <= 0) {
            deadMobs.add(mob.id);
            continue;
          }
        }
      } else {
        mob.thornyDamageTimer = Math.min(mob.thornyDamageTimer ?? 0.25, 0.25);
      }

      // Cactus contact hazard: deals 1 damage every 0.6s to mobs and nudges them outward
      let hitCactusX = 0;
      let hitCactusZ = 0;
      let touchingCactus = false;
      if (
        mob.type !== 'lich_hand' &&
        !mob.isDownedPile &&
        !mob.isBurrowed &&
        (mob.kingCrabEmergeTimer ?? 0) <= 0
      ) {
        const cPad = hw + 0.14;
        const minCx = Math.floor(mob.pos.x - cPad);
        const maxCx = Math.floor(mob.pos.x + cPad);
        const minCy = Math.floor(mob.pos.y);
        const maxCy = Math.floor(mob.pos.y + Math.min(1.5, height));
        const minCz = Math.floor(mob.pos.z - cPad);
        const maxCz = Math.floor(mob.pos.z + cPad);
        for (let cx = minCx; cx <= maxCx && !touchingCactus; cx++) {
          for (let cy = minCy; cy <= maxCy && !touchingCactus; cy++) {
            for (let cz = minCz; cz <= maxCz; cz++) {
              if (this.world.getBlockLoaded(cx, cy, cz) === BlockId.Cactus) {
                touchingCactus = true;
                hitCactusX = cx + 0.5;
                hitCactusZ = cz + 0.5;
                break;
              }
            }
          }
        }
      }
      if (touchingCactus) {
        let awayX = mob.pos.x - hitCactusX;
        let awayZ = mob.pos.z - hitCactusZ;
        const awayLen = Math.hypot(awayX, awayZ);
        if (awayLen > 0.001) {
          awayX /= awayLen;
          awayZ /= awayLen;
        } else {
          awayX = Math.cos(mob.wanderAngle + Math.PI);
          awayZ = Math.sin(mob.wanderAngle + Math.PI);
        }
        mob.cactusDmgCooldown = (mob.cactusDmgCooldown ?? 0) - stepDt;
        if (mob.cactusDmgCooldown <= 0) {
          mob.cactusDmgCooldown = 0.6;
          mob.hp -= 1;
          mob.hurtFlash = 0.26;
          mob.hurtKind = 'damage';
          _emitOrigin.set(mob.pos.x, mob.pos.y + Math.max(0.28, height * 0.5), mob.pos.z);
          this.spawnParticles(_emitOrigin, 'red', 7, 3.2, 0.1, 14, 2.0, 0.44);
          if (
            mob.type !== 'lich' &&
            mob.type !== 'king_crab' &&
            mob.type !== 'goblin_mother'
          ) {
            mob.vel.x += awayX * 3.4;
            mob.vel.z += awayZ * 3.4;
            if (mob.grounded && !inWater) {
              mob.vel.y = Math.max(mob.vel.y, 2.4);
              mob.grounded = false;
            }
            mob.wanderAngle = Math.atan2(awayZ, awayX);
          }
          if (mob.hp <= 0) {
            if (mob.type === 'skeleton_prospector' && !mob.revivedOnce) {
              mob.isDownedPile = true;
              mob.hp = 1;
              mob.vel.set(0, 0, 0);
              mob.group.rotation.x = Math.PI * 0.48;
              mob.group.scale.y = 0.34;
              if (mob.pos.distanceToSquared(playerPos) < 900) {
                soundEngine.playMobDeath(mob.type);
              }
              this.spawnParticles(_emitOrigin, 'ash', 10, 2.2, 0.12, 8, 1.4, 0.55);
            } else {
              deadMobs.add(mob.id);
              continue;
            }
          } else if (mob.pos.distanceToSquared(playerPos) < 625) {
            soundEngine.playMobHurt(mob.type);
          }
        }
      } else {
        mob.cactusDmgCooldown = Math.min(mob.cactusDmgCooldown ?? 0, 0);
      }

      let flowVx = 0;
      let flowVz = 0;
      if (inWater && mob.type !== 'lich_hand') {
        this.world.getWaterFlowVector(mob.pos.x, mob.pos.y + 0.3, mob.pos.z, _mobFlowVec);
        flowVx = _mobFlowVec.x * 1.45;
        flowVz = _mobFlowVec.z * 1.45;
      }

      const desiredVx = Number.isFinite(moveDirX * currentSpeed + flowVx)
        ? moveDirX * currentSpeed + flowVx
        : 0;
      const desiredVz = Number.isFinite(moveDirZ * currentSpeed + flowVz)
        ? moveDirZ * currentSpeed + flowVz
        : 0;
      if (!Number.isFinite(mob.vel.x)) mob.vel.x = 0;
      if (!Number.isFinite(mob.vel.y)) mob.vel.y = 0;
      if (!Number.isFinite(mob.vel.z)) mob.vel.z = 0;
      if (!Number.isFinite(mob.pos.x)) mob.pos.x = 0;
      if (!Number.isFinite(mob.pos.y)) mob.pos.y = 10;
      if (!Number.isFinite(mob.pos.z)) mob.pos.z = 0;

      const underBlock =
        !inWater && mob.grounded
          ? this.world.getBlockLoaded(
              Math.floor(mob.pos.x),
              Math.floor(mob.pos.y - 0.18),
              Math.floor(mob.pos.z),
            )
          : BlockId.Air;
      const mobOnIce = underBlock === BlockId.Ice || underBlock === BlockId.FragileIce;
      const mobHorizDamp = mobOnIce ? 1.65 : 8;
      mob.vel.x = Math.max(-40, Math.min(40, THREE.MathUtils.damp(mob.vel.x, desiredVx, mobHorizDamp, stepDt)));
      mob.vel.z = Math.max(-40, Math.min(40, THREE.MathUtils.damp(mob.vel.z, desiredVz, mobHorizDamp, stepDt)));
      mob.vel.y = Math.max(-60, Math.min(40, mob.vel.y));

      // Push out horizontally from any accidental block/building/station overlap BEFORE stepping
      this.resolveMobTerrainPushOut(mob.pos, hw, height);

      const ignoreWaterHazard = inWater || mob.type === 'crab' || mob.type === 'king_crab';
      const currentlyInWaterEdge =
        !ignoreWaterHazard && this.isWaterHazard(mob.pos.x, mob.pos.y, mob.pos.z, hw);

      const findStepTop = (tx: number, tz: number): number | null => {
        const baseStep = Math.floor(mob.pos.y + 0.08) + 1.02;
        if (!this.collidesWorldAndBuildings(tx, baseStep + 0.04, tz, hw, height).blocked) {
          return baseStep;
        }
        if (inWater || currentlyInWaterEdge) {
          const bankStep = baseStep + 1.0;
          if (
            bankStep - mob.pos.y <= 1.78 &&
            !this.collidesWorldAndBuildings(tx, bankStep + 0.04, tz, hw, height).blocked
          ) {
            return bankStep;
          }
        }
        return null;
      };

      // Substepped axis-separated AABB collision against world terrain, stations, placed buildings, and pond edges
      const totalDx = mob.vel.x * stepDt;
      const stepsX = Math.min(24, Math.max(1, Math.ceil(Math.abs(totalDx) / 0.08)));
      const stepDx = totalDx / stepsX;
      for (let s = 0; s < stepsX; s++) {
        const nx = Math.max(-clampLim, Math.min(clampLim, mob.pos.x + stepDx));
        const waterBlocked =
          !ignoreWaterHazard &&
          this.isWaterHazard(nx, mob.pos.y, mob.pos.z, hw) &&
          (!currentlyInWaterEdge || this.world.isWaterColumn(nx, mob.pos.z));
        const xCol = waterBlocked
          ? { blocked: true, hitTallBuilding: true }
          : this.collidesWorldAndBuildings(nx, mob.pos.y + 0.08, mob.pos.z, hw, height);
        if (!xCol.blocked) {
          mob.pos.x = nx;
        } else {
          const stepTop = !waterBlocked && !xCol.hitTallBuilding ? findStepTop(nx, mob.pos.z) : null;
          if (stepTop !== null) {
            if ((inWater || currentlyInWaterEdge) && stepTop - mob.pos.y <= 1.32) {
              mob.pos.x = nx;
              mob.pos.y = stepTop;
              mob.vel.y = 0;
              mob.grounded = true;
            } else if (inWater || currentlyInWaterEdge) {
              mob.vel.y = Math.max(mob.vel.y, 7.6);
              mob.grounded = false;
              mob.jumpCooldown = 0.45;
              mob.pos.y = Math.min(stepTop - 0.12, mob.pos.y + 0.42);
            } else if ((mob.grounded || Math.abs(mob.vel.y) < 1.2) && mob.jumpCooldown <= 0) {
              mob.vel.y = 7.8;
              mob.grounded = false;
              mob.jumpCooldown = 0.42;
            }
            break;
          } else {
            if (mob.type === 'cave_spider') {
              const ceilHit = this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.45, mob.pos.z, hw, height).blocked;
              if (!ceilHit) {
                mob.vel.y = 4.6;
              } else {
                mob.spiderOnCeiling = true;
              }
            }
            mob.vel.x = 0;
            if (isUrgentMove && mob.avoidTimer <= 0 && (moveDirX !== 0 || moveDirZ !== 0)) {
              mob.avoidAngle = this.pickAvoidAngle(mob, hw, height, moveDirX, moveDirZ, !ignoreWaterHazard);
              mob.avoidTimer = 0.55;
            } else if (!isUrgentMove) {
              mob.wanderTimer = Math.min(mob.wanderTimer, mob.idlePauseTimer);
              mob.wanderAngle += mob.avoidSide * Math.PI * 0.48;
            }
            break;
          }
        }
      }

      const totalDz = mob.vel.z * stepDt;
      const stepsZ = Math.min(24, Math.max(1, Math.ceil(Math.abs(totalDz) / 0.08)));
      const stepDz = totalDz / stepsZ;
      for (let s = 0; s < stepsZ; s++) {
        const nz = Math.max(-clampLim, Math.min(clampLim, mob.pos.z + stepDz));
        const waterBlocked =
          !ignoreWaterHazard &&
          this.isWaterHazard(mob.pos.x, mob.pos.y, nz, hw) &&
          (!currentlyInWaterEdge || this.world.isWaterColumn(mob.pos.x, nz));
        const zCol = waterBlocked
          ? { blocked: true, hitTallBuilding: true }
          : this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.08, nz, hw, height);
        if (!zCol.blocked) {
          mob.pos.z = nz;
        } else {
          const stepTop = !waterBlocked && !zCol.hitTallBuilding ? findStepTop(mob.pos.x, nz) : null;
          if (stepTop !== null) {
            if ((inWater || currentlyInWaterEdge) && stepTop - mob.pos.y <= 1.32) {
              mob.pos.z = nz;
              mob.pos.y = stepTop;
              mob.vel.y = 0;
              mob.grounded = true;
            } else if (inWater || currentlyInWaterEdge) {
              mob.vel.y = Math.max(mob.vel.y, 7.6);
              mob.grounded = false;
              mob.jumpCooldown = 0.45;
              mob.pos.y = Math.min(stepTop - 0.12, mob.pos.y + 0.42);
            } else if ((mob.grounded || Math.abs(mob.vel.y) < 1.2) && mob.jumpCooldown <= 0) {
              mob.vel.y = 7.8;
              mob.grounded = false;
              mob.jumpCooldown = 0.42;
            }
            break;
          } else {
            if (mob.type === 'cave_spider') {
              const ceilHit = this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.45, mob.pos.z, hw, height).blocked;
              if (!ceilHit) {
                mob.vel.y = 4.6;
              } else {
                mob.spiderOnCeiling = true;
              }
            }
            mob.vel.z = 0;
            if (isUrgentMove && mob.avoidTimer <= 0 && (moveDirX !== 0 || moveDirZ !== 0)) {
              mob.avoidAngle = this.pickAvoidAngle(mob, hw, height, moveDirX, moveDirZ, !ignoreWaterHazard);
              mob.avoidTimer = 0.55;
            } else if (!isUrgentMove) {
              mob.wanderTimer = Math.min(mob.wanderTimer, mob.idlePauseTimer);
              mob.wanderAngle += mob.avoidSide * Math.PI * 0.48;
            }
            break;
          }
        }
      }

      this.resolveMobTerrainPushOut(mob.pos, hw, height);

      // Stuck failsafe when chasing/wandering/swimming out of water
      const wantMove = moveDirX !== 0 || moveDirZ !== 0;
      const movedDist = Math.hypot(
        mob.pos.x - mob.lastCheckPos.x,
        mob.pos.z - mob.lastCheckPos.z,
      );
      if (wantMove && movedDist < 0.14 * stepDt) {
        mob.stuckTimer += stepDt;
        if (mob.stuckTimer > 0.65) {
          mob.stuckTimer = 0;
          if (isUrgentMove) {
            if (inWater) {
              mob.shoreTarget = null;
              mob.shoreScanTimer = 0;
              mob.avoidSide = -mob.avoidSide;
            }
            mob.avoidAngle = this.pickAvoidAngle(mob, hw, height, moveDirX, moveDirZ, !inWater && !currentlyInWaterEdge);
            mob.avoidTimer = inWater ? 0.75 : 0.55;
            mob.wanderAngle = mob.avoidAngle;
            if (
              inWater &&
              mob.jumpCooldown <= 0 &&
              !this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.8, mob.pos.z, hw, height).blocked
            ) {
              mob.vel.y = 7.4;
              mob.jumpCooldown = 0.65;
            } else if (
              mob.grounded &&
              !inWater &&
              !jumpLandingInWater &&
              !this.isWaterHazard(mob.pos.x, mob.pos.y, mob.pos.z, hw) &&
              mob.jumpCooldown <= 0
            ) {
              mob.vel.y = 7.4;
              mob.grounded = false;
              mob.jumpCooldown = 0.65;
            }
          } else {
            mob.wanderTimer = Math.min(mob.wanderTimer, mob.idlePauseTimer);
            mob.wanderAngle += mob.avoidSide * Math.PI * 0.62;
          }
        }
      } else {
        mob.stuckTimer = 0;
      }
      mob.lastCheckPos.copy(mob.pos);

      const nextY = mob.pos.y + mob.vel.y * stepDt;
      const bFloorTop = this.buildings.getFloorTopAt(mob.pos.x, nextY, mob.pos.z, hw);
      const sFloorTop = this.stations?.getTopAt(mob.pos.x, nextY, mob.pos.z, hw) ?? null;
      const terrainFloorTop = this.findGroundUnder(mob.pos.x, mob.pos.y, mob.pos.z, hw);
      let effectiveGroundY = terrainFloorTop;
      if (bFloorTop !== null) effectiveGroundY = Math.max(effectiveGroundY, bFloorTop);
      if (sFloorTop !== null) effectiveGroundY = Math.max(effectiveGroundY, sFloorTop);

      if (mob.vel.y <= 0) {
        if (nextY <= effectiveGroundY) {
          if (!mob.grounded && !inWater) {
            const fallBlocks = mob.airPeakY - effectiveGroundY;
            if (fallBlocks > 3.25) {
              const extra = fallBlocks - 3.0;
              const fallDmg = Number(
                (extra * 1.65 + Math.pow(extra, 1.3) * 0.55).toFixed(1),
              );
              if (fallDmg > 0) {
                mob.hp -= fallDmg;
                mob.hurtFlash = 0.28;
                mob.hurtKind = 'damage';
                _emitOrigin.set(mob.pos.x, effectiveGroundY + 0.35, mob.pos.z);
                this.spawnParticles(_emitOrigin, 'red', 4, 2.0, 0.1, 14, 1.8, 0.38);
                if (mob.hp <= 0) {
                  deadMobs.add(mob.id);
                  continue;
                }
              }
            }
          }
          mob.pos.y = effectiveGroundY;
          mob.vel.y = 0;
          mob.grounded = true;
          mob.airPeakY = mob.pos.y;
          if (bFloorTop === null && sFloorTop === null) {
            this.world.touchFragileIce(
              Math.floor(mob.pos.x),
              Math.floor(mob.pos.y - 0.35),
              Math.floor(mob.pos.z),
              stepDt,
            );
          }
        } else {
          mob.pos.y = nextY;
          mob.grounded = false;
          if (mob.pos.y > mob.airPeakY) mob.airPeakY = mob.pos.y;
        }
      } else {
        const ceilCol = this.collidesWorldAndBuildings(
          mob.pos.x,
          nextY,
          mob.pos.z,
          hw,
          height,
        );
        if (ceilCol.blocked) {
          mob.vel.y = 0;
          if (mob.type === 'cave_spider') {
            mob.spiderOnCeiling = true;
          }
        } else {
          mob.pos.y = nextY;
          mob.grounded = false;
          if (mob.pos.y > mob.airPeakY) mob.airPeakY = mob.pos.y;
        }
      }

      const horizSpeed = Math.hypot(mob.vel.x, mob.vel.z);
      if (!mob.group.visible) {
        mob.group.position.copy(mob.pos);
        continue;
      }

      if (forcedLookTarget) {
        const targetYaw = Math.atan2(
          forcedLookTarget.x - mob.pos.x,
          forcedLookTarget.z - mob.pos.z,
        );
        const diff = Math.atan2(
          Math.sin(targetYaw - mob.group.rotation.y),
          Math.cos(targetYaw - mob.group.rotation.y),
        );
        mob.group.rotation.y += diff * Math.min(1, stepDt * 11);
      } else if (horizSpeed > 0.25) {
        const targetYaw = Math.atan2(mob.vel.x, mob.vel.z);
        const diff = Math.atan2(
          Math.sin(targetYaw - mob.group.rotation.y),
          Math.cos(targetYaw - mob.group.rotation.y),
        );
        mob.group.rotation.y += diff * Math.min(1, stepDt * 9);
      }

      const speedNorm = Math.min(1.4, horizSpeed / Math.max(0.8, mob.speed));
      const strikePulse =
        mob.attackCooldown > 0.72
          ? Math.sin(((mob.attackCooldown - 0.72) / 0.45) * Math.PI)
          : 0;

      if ((mob.type === 'crab' || mob.type === 'king_crab') && mob.legs.length >= 8) {
        if (horizSpeed > 0.12) {
          mob.walkPhase += stepDt * horizSpeed * 6.5;
          for (let li = 0; li < 6; li++) {
            const side = li % 2 === 0 ? 1 : -1;
            mob.legs[li].rotation.y = Math.sin(mob.walkPhase + li * 1.1) * 0.38 * side;
          }
          mob.legs[6].rotation.x = Math.sin(mob.walkPhase) * 0.18 - strikePulse * 0.65;
          mob.legs[7].rotation.x = -Math.sin(mob.walkPhase) * 0.18 - strikePulse * 0.65;
        } else {
          for (let li = 0; li < 6; li++) mob.legs[li].rotation.y *= 0.85;
          const snap = Math.sin(this.effectClock * 2.5 + mob.walkPhase) * 0.12 - strikePulse * 0.65;
          mob.legs[6].rotation.x = snap;
          mob.legs[7].rotation.x = snap;
        }
      } else if (mob.type === 'cave_spider' && mob.legs.length >= 8) {
        if (horizSpeed > 0.12) {
          mob.walkPhase += stepDt * horizSpeed * 5.2;
          for (let li = 0; li < 8; li++) {
            const side = li % 2 === 0 ? 1 : -1;
            mob.legs[li].rotation.y = Math.sin(mob.walkPhase + li * 0.9) * 0.42 * side;
          }
        } else {
          for (let li = 0; li < 8; li++) mob.legs[li].rotation.y *= 0.85;
        }
      } else if (mob.type === 'skeleton_prospector' && mob.legs.length >= 4) {
        if (horizSpeed > 0.15) {
          mob.walkPhase += stepDt * horizSpeed * 2.6;
          const limpSwing = Math.sin(mob.walkPhase) * 0.6;
          mob.legs[0].rotation.x = limpSwing;
          mob.legs[1].rotation.x = limpSwing * 0.32 - 0.15;
          mob.legs[2].rotation.x = -limpSwing * 0.65 - strikePulse * 1.15;
          mob.legs[3].rotation.x = limpSwing * 0.45;
        } else {
          for (let li = 0; li < mob.legs.length; li++) {
            if (li === 2 && strikePulse > 0.01) {
              mob.legs[li].rotation.x = -strikePulse * 1.15;
            } else {
              mob.legs[li].rotation.x *= 0.85;
            }
          }
        }
      } else if (horizSpeed > 0.2) {
        mob.walkPhase += stepDt * horizSpeed * 2.7;
        const swing = Math.sin(mob.walkPhase) * (0.42 + Math.min(0.28, speedNorm * 0.2));
        if (mob.legs.length >= 4) {
          mob.legs[0].rotation.x = swing;
          mob.legs[1].rotation.x = -swing;
          mob.legs[2].rotation.x =
            mob.type === 'goblin_guard' && (mob.guardChargeTimer ?? 0) > 0
              ? -2.15
              : -swing - strikePulse * 1.1;
          mob.legs[3].rotation.x = swing;
        }
      } else {
        const idleShift = Math.sin(this.effectClock * 1.9 + mob.walkPhase) * 0.04;
        for (let li = 0; li < mob.legs.length; li++) {
          if (mob.type === 'goblin_guard' && li === 2 && (mob.guardChargeTimer ?? 0) > 0) {
            mob.legs[li].rotation.x = THREE.MathUtils.damp(mob.legs[li].rotation.x, -2.15, 12, stepDt);
          } else if (li === 2 && strikePulse > 0.01) {
            mob.legs[li].rotation.x = -strikePulse * 1.1;
          } else {
            mob.legs[li].rotation.x = THREE.MathUtils.damp(
              mob.legs[li].rotation.x,
              li >= 2 ? idleShift * (li === 2 ? 1 : -1) : 0,
              10,
              stepDt,
            );
          }
        }
      }

      // Apply hurt flash / recoil, daylight burning, or Octopus Bow highlight glow
      this.applyMobFlashAndHighlight(mob);
      if (mob.hurtFlash > 0) {
        const pulse = Math.min(1, mob.hurtFlash / 0.28);
        mob.group.rotation.z = Math.sin(pulse * Math.PI) * 0.16;
      } else if (mob.isBurningInSun) {
        mob.group.rotation.z *= 0.8;
      }
      const useOldMobAnim = this.animationStyle === 'old';
      const strideRoll =
        !useOldMobAnim && horizSpeed > 0.35 && mob.grounded
          ? Math.sin(mob.walkPhase) * 0.045 * Math.min(1, speedNorm)
          : 0;
      if (!(mob.hurtFlash > 0) && !mob.isBurningInSun) {
        mob.group.rotation.z = isWallowing
          ? Math.sin(this.effectClock * 7.5 + mob.walkPhase) * 0.65
          : THREE.MathUtils.damp(mob.group.rotation.z, strideRoll, 10, stepDt);
      }

      const isIdleStanding = horizSpeed <= 0.2 && !isGrazing && !isStalking && !isWallowing && mob.type !== 'lich_hand' && mob.type !== 'goblin_mother';
      const idleBreath = useOldMobAnim
        ? 0
        : isIdleStanding
        ? Math.sin(this.effectClock * 2.1 + mob.walkPhase) * 0.032
        : Math.sin(mob.walkPhase * 2) * 0.015 * Math.min(1, speedNorm);
      const idlePitchSway = useOldMobAnim
        ? 0
        : isIdleStanding
        ? Math.sin(this.effectClock * 1.45 + mob.walkPhase) * 0.025
        : 0;

      const isHopper =
        mob.type === 'rabbit' || mob.type === 'infected_rabbit' || mob.type === 'jerboa';
      const hopPitch = !useOldMobAnim && isHopper && !mob.grounded ? THREE.MathUtils.clamp(-mob.vel.y * 0.09, -0.35, 0.35) : 0;
      const sprintPitch = !useOldMobAnim && horizSpeed > 0.4 ? Math.min(0.11, speedNorm * 0.075) : 0;

      const targetPitch =
        mob.type === 'cave_spider' && mob.spiderOnCeiling
          ? Math.PI
          : mob.type === 'skeleton_prospector' && horizSpeed > 0.15
          ? 0.08 + (useOldMobAnim ? 0 : Math.sin(mob.walkPhase * 2) * 0.06)
          : isGrazing
          ? 0.28 + Math.sin(this.effectClock * 11 + mob.walkPhase) * 0.08
          : isStalking
          ? 0.12
          : mob.type === 'goblin_mother'
          ? 0
          : hopPitch + sprintPitch + idlePitchSway + strikePulse * 0.24;
      mob.group.rotation.x = THREE.MathUtils.damp(mob.group.rotation.x, targetPitch, 10, stepDt);
      const baseScaleY =
        mob.type === 'infected_rabbit'
          ? 1.22
          : mob.type === 'skeleton_prospector'
          ? 1.24
          : mob.type === 'goblin_elder'
          ? 1.16
          : mob.type === 'goblin_guard'
          ? 1.14
          : mob.type === 'goblin_peasant' || mob.type === 'goblin_mud' || mob.type === 'goblin_helper'
          ? 0.96
          : mob.type === 'crab' || mob.type === 'king_crab'
          ? mob.crabScale ?? 1.0
          : (mob.type === 'wolf' || mob.type === 'coyote') && mob.isLeader
          ? 1.18
          : 1.0;
      const targetScaleY = isStalking ? baseScaleY * 0.84 : baseScaleY * (1.0 + idleBreath);
      mob.group.scale.y = THREE.MathUtils.damp(mob.group.scale.y, targetScaleY, 10, stepDt);

      const visualStrideBounce =
        !useOldMobAnim && mob.grounded && horizSpeed > 0.28 && mob.type !== 'lich_hand' && mob.type !== 'goblin_mother'
          ? Math.abs(Math.sin(mob.walkPhase)) * (isHopper ? 0.11 : 0.052) * Math.min(1, speedNorm)
          : 0;

      if (mob.type === 'king_crab' && (mob.kingCrabEmergeTimer ?? 0) > 0) {
        const dur = mob.kingCrabEmergeDuration || 2.4;
        const p = Math.max(0, Math.min(1, 1 - (mob.kingCrabEmergeTimer ?? 0) / dur));
        const ease = 1 - Math.pow(1 - p, 3);
        const tremor = Math.sin(this.effectClock * 38) * 0.07 * (1 - ease);
        if (mob.legs.length >= 8) {
          mob.legs[6].rotation.x = -1.05 * (1 - ease) - 0.14;
          mob.legs[7].rotation.x = -0.35 * (1 - ease);
        }
        mob.group.rotation.x = -0.32 * (1 - ease);
        mob.group.position.set(
          mob.pos.x + tremor,
          mob.pos.y - 3.2 * (1 - ease),
          mob.pos.z - tremor * 0.6,
        );
      } else {
        mob.group.position.set(mob.pos.x, mob.pos.y + visualStrideBounce, mob.pos.z);
      }
    }

    // Solid Mob-to-Mob horizontal hitbox separation via zero-alloc 2D spatial hash grid (O(N))
    const mobCount = this._snapshot.length;
    const sepBuckets = this._sepBuckets;
    for (let u = 0; u < this._sepUsedKeys.length; u++) {
      const k = this._sepUsedKeys[u];
      const arr = sepBuckets.get(k);
      if (arr) {
        arr.length = 0;
        this._sepBucketPool.push(arr);
        sepBuckets.delete(k);
      }
    }
    this._sepUsedKeys.length = 0;

    for (let i = 0; i < mobCount; i++) {
      const m = this._snapshot[i];
      if (
        m.type === 'lich_hand' ||
        m.type === 'fish' ||
        m.isRoosting ||
        m.isBurrowed ||
        m.isMounted ||
        !m.group.visible ||
        deadMobs.has(m.id) ||
        m.hp <= 0 ||
        m.pos.distanceToSquared(playerPos) > 28 * 28
      ) {
        continue;
      }
      const gx = Math.floor(m.pos.x * 0.25);
      const gz = Math.floor(m.pos.z * 0.25);
      const cKey = (gx + 4096) * 8192 + (gz + 4096);
      let bucket = sepBuckets.get(cKey);
      if (!bucket) {
        bucket = this._sepBucketPool.pop() ?? [];
        sepBuckets.set(cKey, bucket);
        this._sepUsedKeys.push(cKey);
      }
      bucket.push(i);
    }

    for (let i = 0; i < mobCount; i++) {
      const a = this._snapshot[i];
      if (
        a.type === 'lich_hand' ||
        a.type === 'fish' ||
        a.isRoosting ||
        a.isBurrowed ||
        a.isMounted ||
        !a.group.visible ||
        deadMobs.has(a.id) ||
        a.hp <= 0 ||
        a.pos.distanceToSquared(playerPos) > 28 * 28
      ) {
        continue;
      }
      const cA = this.getMobCollider(a);
      const radA = Math.max(a.hitBoxHalf.x, a.hitBoxHalf.z) * 0.92;
      const agx = Math.floor(a.pos.x * 0.25);
      const agz = Math.floor(a.pos.z * 0.25);

      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const nKey = (agx + ox + 4096) * 8192 + (agz + oz + 4096);
          const cell = sepBuckets.get(nKey);
          if (!cell) continue;
          for (let ci = 0; ci < cell.length; ci++) {
            const j = cell[ci];
            if (j <= i) continue;
            const b = this._snapshot[j];
            const cB = this.getMobCollider(b);
            const radB = Math.max(b.hitBoxHalf.x, b.hitBoxHalf.z) * 0.92;
            const minSep = radA + radB;
            const dx = b.pos.x - a.pos.x;
            const dz = b.pos.z - a.pos.z;
            if (Math.abs(dx) >= minSep || Math.abs(dz) >= minSep) continue;
            if (a.pos.y >= b.pos.y + cB.height - 0.1 || b.pos.y >= a.pos.y + cA.height - 0.1) continue;

            const dSq = dx * dx + dz * dz;
            if (dSq >= minSep * minSep) continue;

            let nx = 1;
            let nz = 0;
            let dist = 0;
            if (dSq > 0.0001) {
              dist = Math.sqrt(dSq);
              nx = dx / dist;
              nz = dz / dist;
            } else {
              const ang = ((i * 7 + j * 13) % 16) * (Math.PI / 8);
              nx = Math.cos(ang);
              nz = Math.sin(ang);
            }

            const overlap = minSep - dist;
            const totalRad = radA + radB;
            const shareA = (radB / totalRad) * overlap;
            const shareB = (radA / totalRad) * overlap;

            const ax = Math.max(-clampLim, Math.min(clampLim, a.pos.x - nx * shareA));
            const az = Math.max(-clampLim, Math.min(clampLim, a.pos.z - nz * shareA));
            if (!this.collidesWorldAndBuildings(ax, a.pos.y + 0.08, a.pos.z, cA.hw, cA.height).blocked) {
              a.pos.x = ax;
            }
            if (!this.collidesWorldAndBuildings(a.pos.x, a.pos.y + 0.08, az, cA.hw, cA.height).blocked) {
              a.pos.z = az;
            }
            a.group.position.copy(a.pos);

            const bx = Math.max(-clampLim, Math.min(clampLim, b.pos.x + nx * shareB));
            const bz = Math.max(-clampLim, Math.min(clampLim, b.pos.z + nz * shareB));
            if (!this.collidesWorldAndBuildings(bx, b.pos.y + 0.08, b.pos.z, cB.hw, cB.height).blocked) {
              b.pos.x = bx;
            }
            if (!this.collidesWorldAndBuildings(b.pos.x, b.pos.y + 0.08, bz, cB.hw, cB.height).blocked) {
              b.pos.z = bz;
            }
            b.group.position.copy(b.pos);
          }
        }
      }
    }

    for (const id of this.deferredDeadMobs) {
      deadMobs.add(id);
    }
    this.deferredDeadMobs.clear();

    if (deadMobs.size > 0) {
      this.mobs = this.mobs.filter((m) => {
        if (deadMobs.has(m.id)) {
          if (m.type === 'lich') {
            this.removeHandsForLich(m.id);
          } else if (m.type === 'goblin_mother') {
            this.scatterMotherSummons(m.id);
          }
          this.startCorpseDeath(m, sunDeadMobs.has(m.id) ? 'sun' : 'damage');
          return false;
        }
        return true;
      });
    }

    for (const sp of newSpawns) {
      const isExemptSpawn = Boolean(
        sp.options?.isSummoned ||
          sp.options?.isMotherSummoned ||
          sp.options?.isPlayerSummoned ||
          sp.options?.campId ||
          sp.options?.motherTownId ||
          sp.type === 'lich_hand' ||
          sp.type === 'baby_octopus' ||
          sp.type === 'knight_octopus',
      );
      if (isExemptSpawn) {
        this.spawnMob(sp.type, sp.pos, sp.packId, false, sp.options);
      } else {
        this.trySpawnNaturalMob(sp.type, sp.pos, sp.packId, false, sp.options);
      }
    }
    } finally {
      this.isUpdating = false;
    }
  }

  public resolvePlayerMobCollisions(
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    playerRadius = 0.28,
    playerHeight = 1.72,
    isFlying = false,
    collidesWorldAt?: (x: number, y: number, z: number) => boolean,
  ) {
    if (isFlying) return;
    const clampLim = WORLD_BOUND_LIMIT - 2;
    for (let i = 0; i < this.mobs.length; i++) {
      const mob = this.mobs[i];
      if (mob.type === 'lich_hand' || mob.type === 'fish' || mob.isBurrowed || mob.isMounted || mob.hp <= 0) continue;
      const { hw, height } = this.getMobCollider(mob);
      const mobRad = Math.max(mob.hitBoxHalf.x, mob.hitBoxHalf.z) * 0.92;
      const minSep = playerRadius + mobRad;

      const dx = playerPos.x - mob.pos.x;
      const dz = playerPos.z - mob.pos.z;
      if (Math.abs(dx) >= minSep || Math.abs(dz) >= minSep) continue;
      if (playerPos.y >= mob.pos.y + height - 0.08 || mob.pos.y >= playerPos.y + playerHeight - 0.08) {
        continue;
      }

      const dSq = dx * dx + dz * dz;
      if (dSq >= minSep * minSep) continue;

      let nx = 1;
      let nz = 0;
      let dist = 0;
      if (dSq > 0.0001) {
        dist = Math.sqrt(dSq);
        nx = dx / dist;
        nz = dz / dist;
      } else {
        nx = 0.707;
        nz = 0.707;
      }

      const overlap = minSep - dist;
      // Weight separation so heavier mobs (bear, brown_bear, amur_tiger, camel, orc, lich) resist being pushed more than rabbits
      const playerRatio =
        mob.type === 'lich' ||
        mob.type === 'bear' ||
        mob.type === 'brown_bear' ||
        mob.type === 'amur_tiger' ||
        mob.type === 'camel' ||
        mob.type === 'orc'
          ? 0.72
          : mob.type === 'rabbit' || mob.type === 'infected_rabbit' || mob.type === 'jerboa'
          ? 0.25
          : 0.52;
      let pShare = overlap * playerRatio;
      let mShare = overlap * (1 - playerRatio);

      // Push mob away first; if mob hits a wall, transfer remaining push to player
      const mxCandX = Math.max(-clampLim, Math.min(clampLim, mob.pos.x - nx * mShare));
      const mxCandZ = Math.max(-clampLim, Math.min(clampLim, mob.pos.z - nz * mShare));
      let mobMoved = false;
      if (!this.collidesWorldAndBuildings(mxCandX, mob.pos.y + 0.08, mob.pos.z, hw, height).blocked) {
        mob.pos.x = mxCandX;
        mobMoved = true;
      }
      if (!this.collidesWorldAndBuildings(mob.pos.x, mob.pos.y + 0.08, mxCandZ, hw, height).blocked) {
        mob.pos.z = mxCandZ;
        mobMoved = true;
      }
      if (!mobMoved) {
        pShare = overlap;
      } else {
        mob.group.position.copy(mob.pos);
      }

      const pxCandX = Math.max(-clampLim, Math.min(clampLim, playerPos.x + nx * pShare));
      const pxCandZ = Math.max(-clampLim, Math.min(clampLim, playerPos.z + nz * pShare));
      if (!collidesWorldAt || !collidesWorldAt(pxCandX, playerPos.y + 0.05, playerPos.z)) {
        playerPos.x = pxCandX;
      }
      if (!collidesWorldAt || !collidesWorldAt(playerPos.x, playerPos.y + 0.05, pxCandZ)) {
        playerPos.z = pxCandZ;
      }

      // Cancel inward velocity component into the mob
      const relVn = playerVel.x * nx + playerVel.z * nz;
      if (relVn < 0) {
        playerVel.x -= nx * relVn;
        playerVel.z -= nz * relVn;
      }
    }
  }

  private findGroundUnder(x: number, y: number, z: number, hw = 0.2): number {
    const r = Math.max(0.1, hw - 0.015);
    const minX = Math.floor(x - r);
    const maxX = Math.floor(x + r);
    const minZ = Math.floor(z - r);
    const maxZ = Math.floor(z + r);
    // Start strictly below current feet (+0.06 tolerance) so side walls never snap the mob upward
    const startY = Math.min(WORLD_HEIGHT - 2, Math.floor(y - 0.06));
    for (let cy = startY; cy >= 1; cy--) {
      for (let ix = minX; ix <= maxX; ix++) {
        for (let iz = minZ; iz <= maxZ; iz++) {
          if (this.isMobTerrainSolid(ix, cy, iz)) {
            return cy + 1;
          }
        }
      }
    }
    return 156;
  }

  public dispose() {
    for (const m of this.mobs) {
      disposeMobGroup(m.group);
    }
    for (const c of this.dyingCorpses) {
      disposeMobGroup(c.group);
    }
    for (const b of this.bossBeams) {
      this.container.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    for (const s of this.slashFxs) {
      this.container.remove(s.group);
      s.slashMat.dispose();
      s.ringMat.dispose();
    }
    for (const s of this._slashPool) {
      s.slashMat.dispose();
      s.ringMat.dispose();
    }
    for (const o of this.xpOrbs) {
      this.container.remove(o.mesh);
      o.haloMat.dispose();
    }
    for (const o of this._xpOrbPool) {
      o.haloMat.dispose();
    }
    for (const p of this.inkPuddles) {
      this.container.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mat.dispose();
    }
    for (const pr of this.inkProjectiles) {
      this.container.remove(pr.mesh);
      (pr.mesh.material as THREE.Material).dispose();
    }
    for (const wb of this.waterBalls) {
      this.container.remove(wb.mesh);
      (wb.mesh.material as THREE.Material).dispose();
    }
    for (const w of this.whirlpools) {
      this.container.remove(w.group);
      w.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      w.mat.dispose();
    }
    for (const mp of this.mudProjectiles) {
      this.container.remove(mp.mesh);
      (mp.mesh.material as THREE.Material).dispose();
    }
    for (const ps of this.pendingGoblinSummons) {
      this.container.remove(ps.smokeGroup);
      for (const sm of ps.smokeMats) sm.dispose();
    }
    for (const ob of this.octopusBubbles) {
      this.container.remove(ob.mesh);
      (ob.mesh.material as THREE.Material).dispose();
    }
    for (const ps of this.poisonSpits) {
      this.container.remove(ps.mesh);
      (ps.mesh.material as THREE.Material).dispose();
    }
    this.poisonSpits.length = 0;
    this.octopusBubbles.length = 0;
    this.mudProjectiles.length = 0;
    this.pendingGoblinSummons.length = 0;
    this.inkPuddles.length = 0;
    this.inkProjectiles.length = 0;
    this.waterBalls.length = 0;
    this.whirlpools.length = 0;
    this.xpOrbs.length = 0;
    this._xpOrbPool.length = 0;
    this.slashFxs.length = 0;
    this._slashPool.length = 0;
    this._particleEntryPool.length = 0;
    this.bossBeams.length = 0;
    this.container.clear();
    this.mobs.length = 0;
    this.arrows.length = 0;
    this.particles.length = 0;
    this.dyingCorpses.length = 0;
    this._snapshot.length = 0;
  }
}
