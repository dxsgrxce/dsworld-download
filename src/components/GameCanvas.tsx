import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ArmorSlotType,
  BlockId,
  BossHudInfo,
  CameraViewMode,
  ChestState,
  DEFAULT_PLAYER_APPEARANCE,
  DebugInfo,
  FurnaceState,
  GameMode,
  GameSettings,
  GrinderState,
  HitMarkerInfo,
  InventorySlot,
  ItemId,
  LobbyWorldSyncPayload,
  MobSyncEntry,
  MobType,
  PlacedBuildingInfo,
  PlacedBuildingTorchInfo,
  PlacedGravestoneInfo,
  PlacedScarecrowInfo,
  PlacedSignInfo,
  PlacedStationInfo,
  PlayerAppearance,
  ProspectorTraderState,
  RecipeIngredient,
  RemotePlayerState,
  StationKind,
  TamedCamelState,
  TargetInfo,
  TotemState,
  WorldDifficulty,
  WorldSaveSnapshot,
} from '../game/types';
import {
  BLOCKS,
  BUILDING_OPTIONS,
  ITEMS,
  SMELT_RECIPES,
  createItemSlot,
  getEffectiveAttackDamage,
  getEffectiveMiningSpeed,
  getSpearChargeDuration,
  getWeaponCooldown,
  isSpearItem,
} from '../game/items';
import { createVoxelAtlasTexture } from '../game/textures';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  VoxelWorld,
  WORLD_BOUND_LIMIT,
  computeSunkenShipLootSeed,
  getOctopusAltarByEggBlock,
  isSubmergedBlock,
  isWaterBlock,
} from '../game/world';
import { MobDrop, MobManager, PlayerPoisonPayload } from '../game/mobs';
import { BuildingManager } from '../game/buildings';
import { GravestoneManager } from '../game/gravestones';
import { ScarecrowManager, SignManager, StationManager } from '../game/stations';
import { SettlementManager } from '../game/settlements';
import { RemotePlayerManager } from '../game/remotePlayers';
import {
  animateAvatarCosmetics,
  attachAvatarCosmetics,
  syncAvatarCosmetics,
} from '../game/playerCosmetics';
import { buildHeldItemModel } from '../game/viewmodels';
import { soundEngine } from '../game/audio';
import {
  initPointerLockListeners,
  safeExitPointerLock,
  safeRequestPointerLock,
} from '../game/pointerLock';
import { MobileTouchInputState } from '../game/controls';
import { computePlayerBuffStats, PlayerBuffStats } from '../game/buffs';

const DEFAULT_BUFF_STATS: PlayerBuffStats = computePlayerBuffStats([]);

export interface GameEngineCallbacks {
  onTargetUpdate: (info: TargetInfo | null) => void;
  onAddItem: (itemId: ItemId, count: number) => boolean;
  onConsumeHeldItem: () => void;
  onConsumeSlotItem?: (slotIdx: number) => void;
  onConsumeResources: (reqs: RecipeIngredient[]) => boolean;
  onEatHeldItem: () => void;
  onEatSlotItem?: (slotIdx: number) => void;
  onSwapOffhand?: () => void;
  onPlayerDamage: (
    amount: number,
    source: string,
    attackerMobId?: string,
    poison?: PlayerPoisonPayload,
  ) => void;
  onUseActiveTool?: (cost?: number, slotIdx?: number) => void;
  onBucketUpdate: (slotIdx: number, waterStored: number) => void;
  onBossHudUpdate: (boss: BossHudInfo | null) => void;
  onAltarRitualComplete?: (altarKey: string) => void;
  onProximityChange: (nearWorkbench: boolean, nearFurnace: boolean) => void;
  onUnderwaterChange: (isUnderwater: boolean, isInfectedUnderwater?: boolean) => void;
  onCycleTimeUpdate: (seconds: number) => void;
  onFlyingChange?: (isFlying: boolean) => void;
  onCameraModeChange?: (mode: CameraViewMode) => void;
  onWeatherChange?: (isRaining: boolean) => void;
  onActivityUpdate?: (rate: 'idle' | 'walk' | 'exertion') => void;
  onHungerSpend?: (amount: number) => void;
  onGainXp?: (xp: number, isDeathDrop?: boolean, syncId?: string) => void;
  onGainSilver?: (silver: number) => void;
  onAttackCooldownChange?: (remaining: number, total: number) => void;
  onBowChargeChange?: (charge: number) => void;
  onSpearChargeChange?: (charge: number, maxSeconds: number) => void;
  onHasArrow?: () => boolean;
  onConsumeArrow?: () => 'bone' | 'metal' | boolean;
  onOpenChat?: () => void;
  onHitMarker?: (info: HitMarkerInfo) => void;
  onDebugInfoUpdate?: (info: DebugInfo) => void;
  onMapExplore?: () => void;
  onDropSlotItem?: (slotIdx: number, count: number) => InventorySlot | null;
  onPickupDroppedItem?: (slot: InventorySlot) => boolean;
  onOpenWorkbench: () => void;
  onOpenSmithing: () => void;
  onOpenTrader?: (trader: ProspectorTraderState) => void;
  onOpenAltar: (altarKey: string) => void;
  onOpenFurnace: (furnace: FurnaceState) => void;
  onFurnaceTickUpdate: (furnace: FurnaceState) => void;
  onOpenChest: (chestId: string) => void;
  onOpenSlumChest?: (chestId: string, lootSeed: number) => void;
  onOpenRtChest?: (chestId: string, lootSeed: number) => void;
  onOpenMinecart?: (minecartId: string, lootSeed: number) => void;
  onOpenShipChest?: (chestId: string, lootSeed: number) => void;
  onBreakShipChest?: (chestId: string, lootSeed: number) => void;
  onConsumeHeatCream?: (slotIdx: number) => void;
  onChestPlace: (stationId: string, adjacentSingleId: string | null) => void;
  onChestBreak: (stationId: string) => void;
  onOpenGrinder?: (grinder: GrinderState) => void;
  onGrinderTickUpdate?: (grinder: GrinderState) => void;
  onGrinderBreak?: (stationId: string) => void;
  onOpenSign?: (signId: string, text: string) => void;
  onSignBreak?: (signId: string) => void;
  onOpenBook?: (slotIdx: number) => void;
  onActivateUltimate?: () => {
    activateRing: boolean;
    activateEarrings: boolean;
    dischargePearlDmg: number;
  } | null;
  onConfirmPearlDischarged?: () => void;
  onOctopusBlackout?: () => void;
  onHealChannelChange?: (remaining: number, total: number, label: string) => void;
  onCompleteHealChannel?: (slotIdx: number, itemId: ItemId) => void;
  onInteractHoldChange?: (
    hold: { label: string; progress: number; tone?: 'amber' | 'rose' | 'emerald' } | null,
  ) => void;
  onPlayerInked?: (seconds: number) => void;
  onOpenTotem?: (totemId: string) => void;
  onTotemPlace?: (station: PlacedStationInfo) => void;
  onTotemBreak?: (stationId: string) => void;
  onConsumeTotemCharge?: (totemId: string) => void;
  onBuildWheelOpenChange: (open: boolean) => void;
  onOpenUpgradeModal: (piece: PlacedBuildingInfo) => void;
  onAmbientTempUpdate?: (tempC: number, inTundra: boolean, inInfected?: boolean) => void;
  onOpenCamel?: (camel: TamedCamelState) => void;
  onMountedCamelChange?: (camelId: string | null, camelName: string | null) => void;
  onToast: (
    title: string,
    detail: string,
    kind: 'craft' | 'info' | 'warning',
    itemId?: ItemId,
  ) => void;
  onLockChange: (locked: boolean) => void;
  onLocalPoseUpdate?: (pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    crouch: boolean;
    swingAnim: number;
    heldItemId: ItemId | null;
    offhandItemId: ItemId | null;
  }) => void;
  onLocalBlockEdits?: (edits: [number, number, number, number][]) => void;
  onLocalBuildingPlace?: (building: PlacedBuildingInfo) => void;
  onLocalBuildingUpdate?: (building: PlacedBuildingInfo) => void;
  onLocalBuildingRemove?: (buildingId: string) => void;
  onLocalTorchPlace?: (torch: PlacedBuildingTorchInfo) => void;
  onLocalTorchRemove?: (torchId: string) => void;
  onLocalStationPlace?: (station: PlacedStationInfo) => void;
  onLocalStationRemove?: (stationId: string) => void;
  onLocalSignUpdate?: (sign: PlacedSignInfo) => void;
  onLocalScarecrowPlace?: (scarecrow: PlacedScarecrowInfo) => void;
  onLocalScarecrowRemove?: (scarecrowId: string) => void;
  onLocalScarecrowHit?: (scarecrowId: string, dirX: number, dirZ: number) => void;
  onLocalTreeFall?: (payload: {
    bx: number;
    by: number;
    bz: number;
    brokenId: number;
    dirX: number;
    dirZ: number;
    logs: [number, number, number][];
    leaves: [number, number, number][];
    coconuts: [number, number, number][];
  }) => void;
  onLocalMobSync?: (mobs: MobSyncEntry[]) => void;
  onLocalMobHit?: (payload: {
    mobId: string;
    damage: number;
    isCrit: boolean;
    dirX: number;
    dirZ: number;
    weaponHasPoison?: boolean;
    deathProc?: boolean;
  }) => void;
  onLocalMobLoot?: (payload: {
    targetAccountId: string;
    mobName: string;
    drops: MobDrop[];
    xp: number;
    silver: number;
    killed: boolean;
  }) => void;
  onPvpHit?: (
    targetAccountId: string,
    damage: number,
    isCrit: boolean,
    dirX: number,
    dirZ: number,
  ) => void;
}

export interface ChestSyncBridge {
  pairChests: (idA: string, idB: string) => boolean;
  unpairChest: (id: string) => string | null;
  findAdjacentSingleId: (id: string) => string | null;
  setChestLevel: (id: string, level: number) => void;
}

export interface SignSyncBridge {
  updateSignText: (id: string, text: string) => boolean;
}

export interface BuildingSyncBridge {
  removeBuilding: (
    id: string,
  ) => { building: PlacedBuildingInfo; removedTorchCount: number; removedOilLampCount: number } | null;
}

export interface TraderSyncBridge {
  recordTrade: (mobId: string) => ProspectorTraderState | null;
}

export interface DropBridge {
  dropItem: (slotIdx: number, dropAll?: boolean) => void;
}

export interface WorldSaveBridge {
  exportSnapshot: () => Pick<
    WorldSaveSnapshot,
    | 'playerPos'
    | 'yaw'
    | 'pitch'
    | 'cycleSeconds'
    | 'isFlying'
    | 'modifiedBlocks'
    | 'stations'
    | 'buildings'
    | 'buildingTorches'
    | 'c4Charges'
    | 'signs'
    | 'scarecrows'
    | 'gravestones'
    | 'spentAltarKeys'
    | 'tamedCamels'
    | 'unlitOilLamps'
  > | null;
  applySnapshot: (snap: WorldSaveSnapshot) => void;
}

export interface CamelSyncBridge {
  setMounted: (camelId: string | null) => void;
  updateCamelState: (camel: TamedCamelState) => void;
  getCamelState: (camelId: string) => TamedCamelState | null;
}

export interface WorldControlBridge {
  setTimeOfDay: (mode: 'day' | 'night') => void;
  setWeather: (mode: 'rain' | 'clear') => void;
  spawnGravestone: (items: InventorySlot[]) => boolean;
  locateBiome: (
    query: string,
  ) => { x: number; y: number; z: number; biomeId: string; biomeRu: string } | null;
  locateStructure: (
    query: string,
  ) => { x: number; y: number; z: number; structureId: string; structureRu: string } | null;
  killMobs: (filter: string) => { killed: number; label: string; ok: boolean };
  damageMobs: (amount: number) => { damaged: number; killed: number };
  summonMobs: (
    mobType: MobType,
    count: number,
  ) => { spawned: number; x: number; y: number; z: number };
  teleportTo: (x: number, z: number) => { x: number; y: number; z: number };
  spawnLocalDeathXpOrb: (amount: number) => { syncId: string; x: number; y: number; z: number } | null;
}

export interface TotemVisualBridge {
  setTotemLit: (id: string, lit: boolean) => void;
}

export interface MultiplayerSyncBridge {
  syncPlayers: (players: RemotePlayerState[], selfAccountId: string | null) => void;
  applyWorldSync: (payload: LobbyWorldSyncPayload) => void;
  applyBlockEdits: (flat: number[]) => void;
  applyBuildingPlace: (building: PlacedBuildingInfo) => void;
  applyBuildingUpdate: (building: PlacedBuildingInfo) => void;
  applyBuildingRemove: (buildingId: string) => void;
  applyTorchPlace: (torch: PlacedBuildingTorchInfo) => void;
  applyTorchRemove: (torchId: string) => void;
  applyStationPlace: (station: PlacedStationInfo) => void;
  applyStationRemove: (stationId: string) => void;
  applySignUpdate: (sign: PlacedSignInfo) => void;
  applyScarecrowPlace: (scarecrow: PlacedScarecrowInfo) => void;
  applyScarecrowRemove: (scarecrowId: string) => void;
  applyScarecrowHit: (scarecrowId: string, dirX: number, dirZ: number) => void;
  applyTreeFall: (payload: {
    bx: number;
    by: number;
    bz: number;
    brokenId: number;
    dirX: number;
    dirZ: number;
    logs: [number, number, number][];
    leaves: [number, number, number][];
    coconuts: [number, number, number][];
  }) => void;
  applyMobSync: (mobs: MobSyncEntry[]) => void;
  applyRemoteMobHit: (msg: {
    mobId: string;
    damage: number;
    isCrit: boolean;
    dirX: number;
    dirZ: number;
    attackerAccountId: string;
    weaponHasPoison?: boolean;
    deathProc?: boolean;
  }) => void;
  applyTime: (cycleSeconds: number) => void;
  applyWeather: (isRaining: boolean) => void;
  applyKnockback: (dirX: number, dirZ: number) => void;
  spawnDeathXpOrb: (syncId: string, x: number, y: number, z: number, amount: number) => void;
  removeXpOrb: (syncId: string) => void;
  getCurrentCycleSeconds: () => number;
}

interface GameCanvasProps {
  worldSeed: number;
  worldSessionId: string;
  settings: GameSettings;
  gameMode: GameMode;
  difficulty?: WorldDifficulty;
  isPaused: boolean;
  pausedForMenu?: boolean;
  isModalOpen: boolean;
  isDead: boolean;
  buffStats?: PlayerBuffStats;
  isBuildWheelOpen: boolean;
  selectedBuildId: string;
  slots: (InventorySlot | null)[];
  offhand?: InventorySlot | null;
  selectedHotbar: number;
  armor?: Record<ArmorSlotType, InventorySlot | null>;
  appearance?: PlayerAppearance;
  playerHpRatio?: number;
  infectionLevel?: number;
  workbenchLevel?: 1 | 2 | 3;
  furnaces: Map<string, FurnaceState>;
  activeFurnaceKey: string | null;
  chests: Map<string, ChestState>;
  grindersMap?: Map<string, GrinderState>;
  activeGrinderId?: string | null;
  totemsMap?: Map<string, TotemState>;
  activeBoundTotem?: TotemState | null;
  savedWorldSnapshot?: WorldSaveSnapshot | null;
  spentAltarKeys?: string[];
  respawnNonce: number;
  playerCritChance: number;
  upgradeRequest: { id: string; tier: PlacedBuildingInfo['tier']; nonce: number } | null;
  teleportRequest?: { x: number; z: number; nonce: number } | null;
  playerPoseRef?: React.MutableRefObject<{ x: number; z: number; yaw: number }>;
  exploredChunksRef?: React.MutableRefObject<Map<number, Uint32Array>>;
  thornsReflectRef?: React.MutableRefObject<((mobId: string, reflectDmg: number) => void) | null>;
  chestBridgeRef?: React.MutableRefObject<ChestSyncBridge | null>;
  signBridgeRef?: React.MutableRefObject<SignSyncBridge | null>;
  buildingBridgeRef?: React.MutableRefObject<BuildingSyncBridge | null>;
  altarBridgeRef?: React.MutableRefObject<{ startRitual: (altarKey: string) => void } | null>;
  lichHealBridgeRef?: React.MutableRefObject<((attackerMobId?: string) => void) | null>;
  traderBridgeRef?: React.MutableRefObject<TraderSyncBridge | null>;
  dropBridgeRef?: React.MutableRefObject<DropBridge | null>;
  worldSaveBridgeRef?: React.MutableRefObject<WorldSaveBridge | null>;
  worldControlBridgeRef?: React.MutableRefObject<WorldControlBridge | null>;
  totemBridgeRef?: React.MutableRefObject<TotemVisualBridge | null>;
  ultimateBridgeRef?: React.MutableRefObject<(() => void) | null>;
  camelBridgeRef?: React.MutableRefObject<CamelSyncBridge | null>;
  isStunned?: boolean;
  playerInjured?: boolean;
  isDebugOpen?: boolean;
  isMobileControls?: boolean;
  mobileInputRef?: React.MutableRefObject<MobileTouchInputState>;
  cameraToggleNonce?: number;
  isMultiplayer?: boolean;
  isMultiplayerHost?: boolean;
  friendlyFire?: boolean;
  selfAccountId?: string | null;
  multiplayerBridgeRef?: React.MutableRefObject<MultiplayerSyncBridge | null>;
  callbacks: GameEngineCallbacks;
}

const _camForward = new THREE.Vector3();
const _moveForward = new THREE.Vector3();
const _moveRight = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _scratchHitPt = new THREE.Vector3();
const _scratchStep = new THREE.Vector3();
const _scratchNextPos = new THREE.Vector3();
const _scratchStepDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const _sharedPoisonCloudGeo = new THREE.BoxGeometry(3.0, 0.9, 3.0);
const _sharedInfCloudGeo = new THREE.BoxGeometry(3.4, 1.0, 3.4);
const _sharedAltarBeaconGeo = new THREE.BoxGeometry(0.56, 260, 0.56);
const _sharedShockwaveGeo = new THREE.SphereGeometry(1.0, 14, 10);
const _dayColor = new THREE.Color(0x9bc4e2);
const _sunsetColor = new THREE.Color(0xd97757);
const _nightColor = new THREE.Color(0x02040a);
const _curSkyColor = new THREE.Color();

const _hemiSkyDay = new THREE.Color(0xdbeafe);
const _hemiSkyNight = new THREE.Color(0x10182b);
const _hemiGroundDay = new THREE.Color(0x28331e);
const _hemiGroundNight = new THREE.Color(0x05080f);

const _rainSkyColor = new THREE.Color(0x475569);
const _caveFogColor = new THREE.Color(0x030408);
const _infectedSkyColor = new THREE.Color(0x030206);
const _infectedHemiColor = new THREE.Color(0x2e1065);
const _sunNoonColor = new THREE.Color(0xfff4d6);
const _sunSunsetColor = new THREE.Color(0xff9b6a);
const _moonLightColor = new THREE.Color(0x94a3b8);
const _underwaterFogColor = new THREE.Color(0x0c3c54);
const _infectedUnderwaterFogColor = new THREE.Color(0x280c42);
const _redDesertSkyTint = new THREE.Color(0xd9734e);
const _finalSkyColor = new THREE.Color();
const _waterFlowVec = new THREE.Vector3();
const _eyePos = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _tpRaycastDir = new THREE.Vector3();
const _aimOrigin = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _camAimDir = new THREE.Vector3();
const _aimTargetVec = new THREE.Vector3();
const _camOrbitDir = new THREE.Vector3();
const _playerLookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _camOrbitEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _dropCenter = new THREE.Vector3();
const _sunDirVec = new THREE.Vector3(0.4, 0.85, -0.3).normalize();
const _insectMat4 = new THREE.Matrix4();
const _insectPos = new THREE.Vector3();
const _insectQuat = new THREE.Quaternion();
const _insectEuler = new THREE.Euler();
const _insectScale = new THREE.Vector3(1, 1, 1);
const _insectColor = new THREE.Color();

function getArmorTierStyle(itemId: ItemId | undefined): {
  color: number;
  roughness: number;
  metalness: number;
} | null {
  if (!itemId) return null;
  if (
    itemId === ItemId.ClothHat ||
    itemId === ItemId.RagsChest ||
    itemId === ItemId.SackPants ||
    itemId === ItemId.FeltBoots
  ) {
    return { color: 0xb89b72, roughness: 0.94, metalness: 0.0 };
  }
  if (
    itemId === ItemId.InsulatedHat ||
    itemId === ItemId.WinterShirt ||
    itemId === ItemId.ThickPants ||
    itemId === ItemId.LeatherBoots
  ) {
    return { color: 0x7a4b2a, roughness: 0.84, metalness: 0.06 };
  }
  if (
    itemId === ItemId.MetalCoif ||
    itemId === ItemId.MetalArmor ||
    itemId === ItemId.MetalGreaves ||
    itemId === ItemId.MetalBoots
  ) {
    return { color: 0x94a3b8, roughness: 0.36, metalness: 0.68 };
  }
  if (
    itemId === ItemId.ChitinHelmet ||
    itemId === ItemId.ChitinChestplate ||
    itemId === ItemId.ChitinLeggings ||
    itemId === ItemId.ChitinBoots
  ) {
    return { color: 0x9a3412, roughness: 0.45, metalness: 0.22 };
  }
  if (itemId === ItemId.MinerHelmet) {
    return { color: 0xca8a04, roughness: 0.42, metalness: 0.35 };
  }
  if (
    itemId === ItemId.ExtremeWarmHat ||
    itemId === ItemId.ExtremeWarmChest ||
    itemId === ItemId.ExtremeWarmPants ||
    itemId === ItemId.ExtremeWarmBoots
  ) {
    return { color: 0xea580c, roughness: 0.78, metalness: 0.05 };
  }
  return null;
}

const _infectionPurpleTint = new THREE.Color(0x7e22ce);

function packMapChunkKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

function hashSporeCoord(gx: number, gz: number, salt: number): number {
  let h = Math.imul(gx, 374761393) + Math.imul(gz, 668265263) + Math.imul(salt, 1442695041);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function getStationKindForItem(itemId: ItemId): StationKind | null {
  if (itemId === ItemId.Workbench) return 'workbench';
  if (itemId === ItemId.Furnace) return 'furnace';
  if (itemId === ItemId.ImprovedFurnace) return 'improved_furnace';
  if (itemId === ItemId.Chest) return 'chest';
  if (itemId === ItemId.SmithingTable) return 'smithing_table';
  if (itemId === ItemId.Totem) return 'totem';
  if (itemId === ItemId.Grinder) return 'grinder';
  return null;
}

function isBowItem(itemId: ItemId | null | undefined): boolean {
  return itemId === ItemId.Bow || itemId === ItemId.OctopusBow;
}

function itemHasSecondaryAction(itemId: ItemId, allowCombatItems = true): boolean {
  const def = ITEMS[itemId];
  if (!def) return false;
  if (isBowItem(itemId) || itemId === ItemId.BuildingHammer || isSpearItem(itemId)) {
    return allowCombatItems;
  }
  if (
    itemId === ItemId.Book ||
    itemId === ItemId.InkFlask ||
    itemId === ItemId.Sign ||
    itemId === ItemId.Scarecrow ||
    itemId === ItemId.WheatSeeds ||
    itemId === ItemId.C4 ||
    itemId === ItemId.PoisonFlask ||
    itemId === ItemId.InfectedFlask ||
    itemId === ItemId.Bandage ||
    itemId === ItemId.HealingSalve ||
    itemId === ItemId.HeatCream ||
    itemId === ItemId.WildBerries
  ) {
    return true;
  }
  if (def.toolKind === 'bucket' || def.toolKind === 'hoe') return true;
  if (getStationKindForItem(itemId)) return true;
  if (def.spawnMobType) return true;
  if (def.edible) return true;
  if (def.placeBlock !== undefined) return true;
  return false;
}

function getBlockIdForStation(kind: StationKind): BlockId {
  if (kind === 'workbench') return BlockId.Workbench;
  if (kind === 'furnace') return BlockId.Furnace;
  if (kind === 'improved_furnace') return BlockId.ImprovedFurnace;
  if (kind === 'smithing_table') return BlockId.SmithingTable;
  if (kind === 'totem') return BlockId.Totem;
  if (kind === 'grinder') return BlockId.Grinder;
  return BlockId.Chest;
}

function disposeObjectChildren(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child === root) return;
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) m?.dispose();
    } else if (mat && typeof (mat as THREE.Material).dispose === 'function') {
      (mat as THREE.Material).dispose();
    }
  });
  root.clear();
}

export const GameCanvas: React.FC<GameCanvasProps> = React.memo(({
  worldSeed,
  worldSessionId,
  settings,
  gameMode,
  difficulty = 'normal',
  isPaused,
  pausedForMenu = false,
  isModalOpen,
  isDead,
  buffStats = DEFAULT_BUFF_STATS,
  isBuildWheelOpen,
  selectedBuildId,
  slots,
  offhand = null,
  selectedHotbar,
  armor,
  appearance = DEFAULT_PLAYER_APPEARANCE,
  playerHpRatio = 1,
  infectionLevel = 0,
  workbenchLevel = 1,
  furnaces,
  activeFurnaceKey,
  chests,
  grindersMap,
  activeGrinderId = null,
  totemsMap,
  activeBoundTotem = null,
  savedWorldSnapshot = null,
  spentAltarKeys = [],
  respawnNonce,
  playerCritChance,
  upgradeRequest,
  teleportRequest = null,
  playerPoseRef,
  exploredChunksRef,
  thornsReflectRef,
  chestBridgeRef,
  signBridgeRef,
  buildingBridgeRef,
  altarBridgeRef,
  lichHealBridgeRef,
  traderBridgeRef,
  dropBridgeRef,
  worldSaveBridgeRef,
  worldControlBridgeRef,
  totemBridgeRef,
  ultimateBridgeRef,
  camelBridgeRef,
  isStunned = false,
  playerInjured = false,
  isDebugOpen = false,
  isMobileControls = false,
  mobileInputRef,
  cameraToggleNonce = 0,
  isMultiplayer = false,
  isMultiplayerHost = true,
  friendlyFire = false,
  selfAccountId = null,
  multiplayerBridgeRef,
  callbacks,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({
    worldSeed,
    settings,
    gameMode,
    difficulty,
    isPaused,
    pausedForMenu,
    isModalOpen,
    isDead,
    buffStats,
    isBuildWheelOpen,
    selectedBuildId,
    slots,
    offhand,
    selectedHotbar,
    armor,
    appearance,
    playerHpRatio,
    infectionLevel,
    workbenchLevel,
    furnaces,
    activeFurnaceKey,
    chests,
    grindersMap,
    activeGrinderId,
    totemsMap,
    activeBoundTotem,
    savedWorldSnapshot,
    spentAltarKeys,
    playerCritChance,
    isStunned,
    playerInjured,
    isDebugOpen,
    isMobileControls,
    mobileInputRef,
    isMultiplayer,
    isMultiplayerHost,
    friendlyFire,
    selfAccountId,
    callbacks,
  });
  stateRef.current = {
    worldSeed,
    settings,
    gameMode,
    difficulty,
    isPaused,
    pausedForMenu,
    isModalOpen,
    isDead,
    buffStats,
    isBuildWheelOpen,
    selectedBuildId,
    slots,
    offhand,
    selectedHotbar,
    armor,
    appearance,
    playerHpRatio,
    infectionLevel,
    workbenchLevel,
    furnaces,
    activeFurnaceKey,
    chests,
    grindersMap,
    activeGrinderId,
    totemsMap,
    activeBoundTotem,
    savedWorldSnapshot,
    spentAltarKeys,
    playerCritChance,
    isStunned,
    playerInjured,
    isDebugOpen,
    isMobileControls,
    mobileInputRef,
    isMultiplayer,
    isMultiplayerHost,
    friendlyFire,
    selfAccountId,
    callbacks,
  };

  const applySettingsRef = useRef<((s: GameSettings) => void) | null>(null);
  const toggleCameraRef = useRef<(() => void) | null>(null);
  const applyAppearanceRef = useRef<((a: PlayerAppearance) => void) | null>(null);
  const applySpentAltarsRef = useRef<((keys: string[]) => void) | null>(null);
  const applyWorkbenchLevelRef = useRef<((lv: number) => void) | null>(null);

  const triggerShakeRef = useRef<(amount: number) => void>(() => {});
  const worldRef = useRef<VoxelWorld | null>(null);
  const mobManagerRef = useRef<MobManager | null>(null);
  const buildingManagerRef = useRef<BuildingManager | null>(null);
  const stationManagerRef = useRef<StationManager | null>(null);
  const playerPosRef = useRef<THREE.Vector3>(new THREE.Vector3(128.5, 159, 128.5));
  const playerVelRef = useRef<THREE.Vector3>(new THREE.Vector3());

  // Respawn reset: bound Totem if charged (never inside totem collider!), else forest spawn + wolves & boars forget aggro!
  useEffect(() => {
    if (respawnNonce > 0 && worldRef.current) {
      const boundTotem = stateRef.current.activeBoundTotem;
      const w = worldRef.current;
      const stMgr = stationManagerRef.current;
      const bldMgr = buildingManagerRef.current;
      if (boundTotem && boundTotem.charges > 0) {
        const isSafeSpawnSpot = (cx: number, cy: number, cz: number): boolean => {
          const hw = 0.28;
          for (let bx = Math.floor(cx - hw); bx <= Math.floor(cx + hw); bx++) {
            for (let by = Math.floor(cy + 0.05); by <= Math.floor(cy + 1.72); by++) {
              for (let bz = Math.floor(cz - hw); bz <= Math.floor(cz + hw); bz++) {
                if (w.isSolid(bx, by, bz)) return false;
              }
            }
          }
          if (stMgr?.collidesBox(cx, cy, cz, hw, 1.72)) return false;
          if (bldMgr?.collidesPlayer(cx, cy, cz, hw, 1.72)) return false;
          const bFloor = bldMgr?.getFloorTopAt(cx, cy - 0.1, cz) ?? null;
          const hasBlockUnder =
            w.isSolid(Math.floor(cx), Math.floor(cy - 0.15), Math.floor(cz)) ||
            bFloor !== null;
          return hasBlockUnder;
        };

        let spawnX = boundTotem.x;
        let spawnY = boundTotem.y + 1.55;
        let spawnZ = boundTotem.z;
        let foundSafe = false;

        outer: for (const radius of [1.25, 1.55, 1.95]) {
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2;
            const tx = boundTotem.x + Math.cos(ang) * radius;
            const tz = boundTotem.z + Math.sin(ang) * radius;
            for (const dy of [0.05, 1.05, -0.95]) {
              const ty = boundTotem.y + dy;
              if (isSafeSpawnSpot(tx, ty, tz)) {
                spawnX = tx;
                spawnY = ty;
                spawnZ = tz;
                foundSafe = true;
                break outer;
              }
            }
          }
        }
        if (!foundSafe) {
          spawnY = boundTotem.y + 1.55;
        }

        playerPosRef.current.set(spawnX, spawnY, spawnZ);
        playerVelRef.current.set(0, 0, 0);
        mobManagerRef.current?.forgetPlayerAggro();
        stateRef.current.callbacks.onConsumeTotemCharge?.(boundTotem.id);
      } else {
        playerPosRef.current.copy(w.spawnPoint);
        playerVelRef.current.set(0, 0, 0);
        mobManagerRef.current?.forgetPlayerAggro();
      }
      camelBridgeRef?.current?.setMounted(null);
    }
  }, [respawnNonce]);

  // Apply building upgrade from UpgradeModal
  useEffect(() => {
    if (upgradeRequest && buildingManagerRef.current) {
      const ok = buildingManagerRef.current.upgradeBuilding(
        upgradeRequest.id,
        upgradeRequest.tier,
      );
      soundEngine.playBlockPlace();
      if (ok && stateRef.current.isMultiplayer) {
        const b = buildingManagerRef.current.getById(upgradeRequest.id);
        if (b) {
          stateRef.current.callbacks.onLocalBuildingUpdate?.({
            id: b.id,
            kind: b.kind,
            tier: b.tier,
            gx: b.gx,
            gy: b.gy,
            gz: b.gz,
            rotY: b.rotY,
            wx: b.mesh.position.x,
            wz: b.mesh.position.z,
            isOpen: Boolean(b.isOpen),
            hp: b.hp,
            maxHp: b.maxHp,
          });
        }
      }
    }
  }, [upgradeRequest]);

  useEffect(() => {
    applySettingsRef.current?.(settings);
  }, [settings]);

  useEffect(() => {
    applyAppearanceRef.current?.(appearance);
  }, [appearance, infectionLevel]);

  useEffect(() => {
    applySpentAltarsRef.current?.(spentAltarKeys);
  }, [spentAltarKeys]);

  useEffect(() => {
    applyWorkbenchLevelRef.current?.(workbenchLevel);
  }, [workbenchLevel]);

  useEffect(() => {
    mobManagerRef.current?.setRemoteClientMode(Boolean(isMultiplayer && !isMultiplayerHost));
  }, [isMultiplayer, isMultiplayerHost]);

  useEffect(() => {
    if (teleportRequest && worldRef.current) {
      const w = worldRef.current;
      const clampedX = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, teleportRequest.x));
      const clampedZ = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, teleportRequest.z));
      const surfY = Math.max(WATER_LEVEL + 1.5, w.getSurfaceYLoaded(clampedX, clampedZ) + 2.2);
      playerPosRef.current.set(clampedX, surfY, clampedZ);
      playerVelRef.current.set(0, 0, 0);
      soundEngine.playTotemAction('bind');
    }
  }, [teleportRequest]);

  useEffect(() => {
    if (cameraToggleNonce > 0) {
      toggleCameraRef.current?.();
    }
  }, [cameraToggleNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const initSettings = stateRef.current.settings;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && initSettings.graphicsQuality === 'high',
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
      } catch {
        renderer = null;
      }
    }
    if (!renderer) {
      setWebglUnavailable(true);
      return;
    }
    setWebglUnavailable(false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.appendChild(renderer.domElement);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      renderer!.shadowMap.needsUpdate = true;
      shadowRefreshPending = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = _dayColor.clone();
    scene.fog = new THREE.Fog(0x9bc4e2, 34, 112);

    let envTexture: THREE.Texture | null = null;

    const camera = new THREE.PerspectiveCamera(
      initSettings.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      Math.max(320, initSettings.renderDistance * CHUNK_SIZE + 120),
    );

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x28331e, 0.56);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.25);
    sunLight.position.set(80, 220, 80);
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 12;
    sunLight.shadow.camera.far = 135;
    sunLight.shadow.camera.left = -32;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -32;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Torch point light placed in world space near player's hand (always visible=true to avoid shader recompiles)
    const handTorchLight = new THREE.PointLight(0xffbe66, 0, 42, 0.85);
    handTorchLight.position.set(0, -1000, 0);
    scene.add(handTorchLight);

    // Fixed pool of 2 PointLights for nearest placed torches (always visible=true; disabled via intensity=0)
    const torchLightPool: THREE.PointLight[] = [];
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffbe66, 0, 38, 0.9);
      pl.position.set(0, -1000, 0);
      scene.add(pl);
      torchLightPool.push(pl);
    }

    // Fixed 1 red PointLight for nearest armed beeping C4 charge (always visible=true; disabled via intensity=0)
    const c4LightPool: THREE.PointLight[] = [];
    const c4LightOut: THREE.Vector3[] = [];
    for (let i = 0; i < 1; i++) {
      const pl = new THREE.PointLight(0xff2b2b, 0, 16, 1.35);
      pl.position.set(0, -1000, 0);
      scene.add(pl);
      c4LightPool.push(pl);
    }

    // Sky Group: Procedural Atmospheric Sky Dome, Sun, Moon, Stars, and Drifting Clouds
    const skyGroup = new THREE.Group();
    scene.add(skyGroup);

    const skyDomeGeo = new THREE.SphereGeometry(240, 24, 16);
    const skyDomeUniforms = {
      uSunDir: { value: new THREE.Vector3(0.4, 0.85, -0.3).normalize() },
      uDayFactor: { value: 1.0 },
      uRainDarkness: { value: 0.0 },
      uInfFactor: { value: 0.0 },
      uCaveDarkness: { value: 0.0 },
    };
    const skyDomeMat = new THREE.ShaderMaterial({
      uniforms: skyDomeUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vSkyDir;
        void main() {
          vSkyDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uDayFactor;
        uniform float uRainDarkness;
        uniform float uInfFactor;
        uniform float uCaveDarkness;
        varying vec3 vSkyDir;

        void main() {
          vec3 dir = normalize(vSkyDir);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          float upMask = smoothstep(-0.08, 0.65, dir.y);

          vec3 dayZenith = vec3(0.22, 0.47, 0.79);
          vec3 dayHorizon = vec3(0.66, 0.80, 0.92);
          vec3 daySky = mix(dayHorizon, dayZenith, upMask);

          vec3 sunsetZenith = vec3(0.16, 0.20, 0.36);
          vec3 sunsetHorizon = vec3(0.92, 0.48, 0.28);
          vec3 sunsetSky = mix(sunsetHorizon, sunsetZenith, pow(upMask, 0.72));

          vec3 nightZenith = vec3(0.012, 0.020, 0.048);
          vec3 nightHorizon = vec3(0.032, 0.048, 0.088);
          vec3 nightSky = mix(nightHorizon, nightZenith, upMask);

          vec3 sky = mix(nightSky, sunsetSky, smoothstep(0.0, 0.38, uDayFactor));
          sky = mix(sky, daySky, smoothstep(0.32, 0.95, uDayFactor));

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieGlow = pow(sunDot, 12.0) * 0.26 * smoothstep(0.05, 0.7, uDayFactor);
          float horizonBand = exp(-abs(dir.y) * 5.0) * pow(sunDot, 3.0) * (1.0 - abs(uDayFactor - 0.35) * 1.4);
          sky += vec3(1.0, 0.68, 0.42) * max(horizonBand, 0.0) * 0.45;
          sky += vec3(1.0, 0.93, 0.76) * mieGlow;

          vec3 rainTint = vec3(0.25, 0.30, 0.37);
          sky = mix(sky, rainTint, uRainDarkness * 0.65);

          vec3 caveTint = vec3(0.015, 0.02, 0.032);
          sky = mix(sky, caveTint, uCaveDarkness * 0.92);

          vec3 infTint = vec3(0.025, 0.014, 0.045);
          sky = mix(sky, infTint, uInfFactor * 0.95);

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyDomeMesh = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    skyDomeMesh.renderOrder = -2;
    skyDomeMesh.frustumCulled = false;
    skyGroup.add(skyDomeMesh);

    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      fog: false,
    });
    const sunMesh = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 1.4), sunMat);
    skyGroup.add(sunMesh);

    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      fog: false,
    });
    const moonMesh = new THREE.Mesh(new THREE.BoxGeometry(9.5, 9.5, 1.4), moonMat);
    skyGroup.add(moonMesh);

    // 360 Night Stars in a high sky dome
    const starPositions: number[] = [];
    for (let i = 0; i < 360; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 155;
      starPositions.push(
        Math.cos(theta) * Math.sin(phi) * r,
        Math.cos(phi) * r * 0.72 + 16,
        Math.sin(theta) * Math.sin(phi) * r,
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 1.15,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    skyGroup.add(starPoints);

    // Simple drifting blocky clouds anchored in world space (wrapped cleanly far from player)
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      fog: true,
    });
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    const CLOUD_SPAN = 220;
    const clouds: { mesh: THREE.Mesh; wx: number; wz: number; y: number; speed: number }[] = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      const sx = 9 + Math.random() * 14;
      const sz = 6 + Math.random() * 10;
      m.scale.set(sx, 1.8 + Math.random() * 1.4, sz);
      const wx = playerPosRef.current.x + (Math.random() - 0.5) * CLOUD_SPAN;
      const wz = playerPosRef.current.z + (Math.random() - 0.5) * CLOUD_SPAN;
      const cy = 204 + Math.random() * 12;
      m.position.set(wx, cy, wz);
      scene.add(m);
      clouds.push({ mesh: m, wx, wz, y: cy, speed: 1.2 + Math.random() * 1.4 });
    }

    // 3D Falling Rain Streaks around camera
    const RAIN_DROPS = 340;
    const rainPositions = new Float32Array(RAIN_DROPS * 6);
    const rainSeeds: { x: number; y: number; z: number; spd: number }[] = [];
    for (let i = 0; i < RAIN_DROPS; i++) {
      rainSeeds.push({
        x: (Math.random() - 0.5) * 28,
        y: Math.random() * 18,
        z: (Math.random() - 0.5) * 28,
        spd: 17 + Math.random() * 7,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xa5c8e8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    // Infected Forest Purple Spores anchored to fixed world-space grid cells
    const SPORE_GRID_RADIUS = 4; // (2*4+1)^2 = 81 cells spaced 4m apart
    const FIREFLY_COUNT = (SPORE_GRID_RADIUS * 2 + 1) * (SPORE_GRID_RADIUS * 2 + 1);
    const fireflyPositions = new Float32Array(FIREFLY_COUNT * 3);
    const sporeSurfCache = new Map<number, { y: number; infected: boolean }>();
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflyMat = new THREE.PointsMaterial({
      color: 0xe879f9,
      size: 0.25,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    });
    const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
    fireflyPoints.visible = false;
    fireflyPoints.frustumCulled = false;
    scene.add(fireflyPoints);

    // Sparse Daytime Fluttering Insects (Butterflies & Dragonflies near grass, flowers, and water)
    const INSECT_COUNT = 38;
    const insectWingLeftGeo = new THREE.PlaneGeometry(0.14, 0.12);
    insectWingLeftGeo.rotateX(-Math.PI / 2);
    insectWingLeftGeo.translate(-0.07, 0, 0);
    const insectWingRightGeo = new THREE.PlaneGeometry(0.14, 0.12);
    insectWingRightGeo.rotateX(-Math.PI / 2);
    insectWingRightGeo.translate(0.07, 0, 0);
    const insectWingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const insectLeftInst = new THREE.InstancedMesh(insectWingLeftGeo, insectWingMat, INSECT_COUNT);
    const insectRightInst = new THREE.InstancedMesh(insectWingRightGeo, insectWingMat, INSECT_COUNT);
    insectLeftInst.frustumCulled = false;
    insectRightInst.frustumCulled = false;
    insectLeftInst.visible = false;
    insectRightInst.visible = false;

    const insectPalette = [0xfef08a, 0xf8fafc, 0x7dd3fc, 0xfb923c, 0x6ee7b7];
    const insectSeeds: {
      wx: number;
      wz: number;
      baseY: number;
      radius: number;
      speed: number;
      flapFreq: number;
      phase: number;
      scale: number;
    }[] = [];
    for (let i = 0; i < INSECT_COUNT; i++) {
      const ang = (i / INSECT_COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 10 + Math.random() * 28;
      insectSeeds.push({
        wx: Math.cos(ang) * dist,
        wz: Math.sin(ang) * dist,
        baseY: WATER_LEVEL + 2.5,
        radius: 1.5 + Math.random() * 3.0,
        speed: 0.65 + Math.random() * 0.75,
        flapFreq: 18 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        scale: 0.8 + Math.random() * 0.5,
      });
      _insectColor.setHex(insectPalette[i % insectPalette.length]);
      insectLeftInst.setColorAt(i, _insectColor);
      insectRightInst.setColorAt(i, _insectColor);
    }
    if (insectLeftInst.instanceColor) insectLeftInst.instanceColor.needsUpdate = true;
    if (insectRightInst.instanceColor) insectRightInst.instanceColor.needsUpdate = true;
    scene.add(insectLeftInst, insectRightInst);

    const atlasTexture = createVoxelAtlasTexture();
    const initialRad = Math.min(5, Math.max(3, initSettings.renderDistance - 1));
    const world = new VoxelWorld(atlasTexture, stateRef.current.worldSeed, initialRad);
    worldRef.current = world;
    world.setSpentAltars(stateRef.current.spentAltarKeys ?? []);
    applySpentAltarsRef.current = (keys: string[]) => {
      world.setSpentAltars(keys);
    };
    world.attachToScene(scene);

    const buildingManager = new BuildingManager();
    buildingManagerRef.current = buildingManager;
    scene.add(buildingManager.container);

    const pendingBlockEdits: [number, number, number, number][] = [];
    let blockEditFlushTimer = 0;
    let poseSyncTimer = 0;
    let lastSwingEmitMs = 0;
    let mobSyncTimer = 0;
    let lastCrouchState = false;

    world.onLocalBlockEdit = (x, y, z, packed) => {
      if (!stateRef.current.isMultiplayer) return;
      pendingBlockEdits.push([x, y, z, packed]);
      if (pendingBlockEdits.length >= 64) {
        const batch = pendingBlockEdits.splice(0, pendingBlockEdits.length);
        stateRef.current.callbacks.onLocalBlockEdits?.(batch);
      }
    };

    const remotePlayerManager = new RemotePlayerManager();
    scene.add(remotePlayerManager.container);

    if (buildingBridgeRef) {
      buildingBridgeRef.current = {
        removeBuilding: (id: string) => {
          const res = buildingManager.removeBuilding(id);
          if (res && stateRef.current.isMultiplayer) {
            stateRef.current.callbacks.onLocalBuildingRemove?.(id);
          }
          return res;
        },
      };
    }

    const stationManager = new StationManager();
    stationManagerRef.current = stationManager;
    stationManager.setWorkbenchLevel(stateRef.current.workbenchLevel ?? 1);
    applyWorkbenchLevelRef.current = (lv: number) => {
      stationManager.setWorkbenchLevel(lv);
    };
    scene.add(stationManager.container);

    const signManager = new SignManager();
    scene.add(signManager.container);

    if (signBridgeRef) {
      signBridgeRef.current = {
        updateSignText: (id: string, text: string) => {
          const ok = signManager.updateSignText(id, text);
          if (ok && stateRef.current.isMultiplayer) {
            const sg = signManager.getById(id);
            if (sg) {
              stateRef.current.callbacks.onLocalSignUpdate?.({
                id: sg.id,
                x: sg.x,
                y: sg.y,
                z: sg.z,
                rotY: sg.rotY,
                isWall: sg.isWall,
                isHanging: Boolean(sg.isHanging),
                text: sg.text,
              });
            }
          }
          return ok;
        },
      };
    }

    const settlementManager = new SettlementManager(world, stateRef.current.worldSeed);
    scene.add(settlementManager.container);

    const scarecrowManager = new ScarecrowManager(world, buildingManager);
    scene.add(scarecrowManager.container);

    const gravestoneManager = new GravestoneManager();
    scene.add(gravestoneManager.container);

    if (chestBridgeRef) {
      chestBridgeRef.current = {
        pairChests: (idA: string, idB: string) => stationManager.pairChests(idA, idB),
        unpairChest: (id: string) => stationManager.unpairChest(id),
        findAdjacentSingleId: (id: string) => {
          const st = stationManager.getById(id);
          if (!st) return null;
          return stationManager.findAdjacentSingleChest(st)?.id ?? null;
        },
        setChestLevel: (id: string, level: number) => stationManager.setChestLevel(id, level),
      };
    }

    const mobManager = new MobManager(
      world,
      buildingManager,
      stationManager,
      settlementManager,
      scarecrowManager,
      Boolean(stateRef.current.isMultiplayer && !stateRef.current.isMultiplayerHost),
    );
    mobManager.onRemoteMobHit = (payload) => {
      stateRef.current.callbacks.onLocalMobHit?.(payload);
    };
    mobManager.onSettlementCampDespawn = (campId) => {
      settlementManager.markCampDespawned(campId);
    };
    mobManagerRef.current = mobManager;
    scene.add(mobManager.container);

    if (traderBridgeRef) {
      traderBridgeRef.current = {
        recordTrade: (mobId: string) => {
          const st = mobManager.recordProspectorTrade(mobId);
          return st ? { mobId, ...st } : null;
        },
      };
    }

    const activeRituals: {
      altarKey: string;
      pos: THREE.Vector3;
      remaining: number;
      beacon: THREE.Mesh;
    }[] = [];

    if (altarBridgeRef) {
      altarBridgeRef.current = {
        startRitual: (altarKey: string) => {
          if (world.isAltarSpent(altarKey)) return;
          if (activeRituals.some((r) => r.altarKey === altarKey)) return;
          const parts = altarKey.split(',').map((n) => parseInt(n, 10));
          if (parts.length !== 3 || parts.some(Number.isNaN)) return;
          const [ax, ay, az] = parts;
          const beaconMat = new THREE.MeshBasicMaterial({
            color: 0xc026d3,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
          });
          const beacon = new THREE.Mesh(_sharedAltarBeaconGeo, beaconMat);
          beacon.position.set(ax + 0.5, ay + 131.0, az + 0.5);
          scene.add(beacon);
          activeRituals.push({
            altarKey,
            pos: new THREE.Vector3(ax + 0.5, ay + 1.0, az + 0.5),
            remaining: 5.0,
            beacon,
          });
          soundEngine.playCraftStart();
        },
      };
    }

    if (lichHealBridgeRef) {
      lichHealBridgeRef.current = (attackerMobId?: string) => {
        mobManager.healLichesOnPlayerKill(attackerMobId);
      };
    }

    // Sea Earrings Vortex & Wind Blast FX around player
    let seaVortexTimer = 0;
    let seaVortexPvpTimer = 0;
    let octopusVortexDmgAccum = 0;
    const seaVortexGroup = new THREE.Group();
    seaVortexGroup.visible = false;
    const seaVortexMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const seaVortexGeos: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 3; r++) {
      const rg = new THREE.RingGeometry(1.1 + r * 0.72, 1.32 + r * 0.72, 28);
      rg.rotateX(-Math.PI / 2);
      seaVortexGeos.push(rg);
      const rm = new THREE.Mesh(rg, seaVortexMat);
      rm.position.y = 0.2 + r * 0.48;
      seaVortexGroup.add(rm);
    }
    scene.add(seaVortexGroup);

    let windBlastTimer = 0;
    const windBlastGeo = new THREE.RingGeometry(0.6, 1.2, 32);
    windBlastGeo.rotateX(-Math.PI / 2);
    const windBlastMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const windBlastMesh = new THREE.Mesh(windBlastGeo, windBlastMat);
    windBlastMesh.visible = false;
    scene.add(windBlastMesh);

    const triggerReinforcementUltimate = () => {
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        armor: curArmorNow,
        gameMode: gmNow,
        difficulty: diffNow,
        callbacks: cbNow,
      } = stateRef.current;
      if (p || m || d || bw) return;
      const m1 = curArmorNow?.magic?.itemId;
      const m2 = curArmorNow?.magic2?.itemId;
      const hasAnyUltMagic =
        m1 === ItemId.ReinforcementRing ||
        m1 === ItemId.SeaEarrings ||
        m1 === ItemId.PearlNecklace ||
        m2 === ItemId.ReinforcementRing ||
        m2 === ItemId.SeaEarrings ||
        m2 === ItemId.PearlNecklace;
      if (!hasAnyUltMagic) return;
      const plan = cbNow.onActivateUltimate?.();
      if (!plan) return;
      if (plan.activateEarrings) {
        seaVortexTimer = 7.0;
        seaVortexPvpTimer = 0.25;
        seaVortexGroup.visible = true;
        seaVortexGroup.position.copy(playerPosRef.current);
        soundEngine.playSeaEarringsUlt();
        cbNow.onToast(
          'Морской вихрь активирован!',
          'Стягивает врагов, -90% урона, отбрасывает при завершении (7с)',
          'craft',
          ItemId.SeaEarrings,
        );
      }
      if (plan.activateRing) {
        getPlayerAimDir(_rayDir);
        const spawned = mobManager.spawnHelperGoblins(playerPosRef.current, _rayDir);
        if (spawned > 0) {
          soundEngine.playTotemAction('bind');
          cbNow.onToast(
            'Подкрепление призвано!',
            `Гоблины-помощники (${spawned}) атакуют ваших врагов 10с`,
            'craft',
            ItemId.ReinforcementRing,
          );
        }
      }
      if (plan.dischargePearlDmg > 0) {
        const isPassiveMode = gmNow === 'creative' || diffNow === 'adventure';
        const res = mobManager.dischargePearlNecklace(
          playerPosRef.current,
          plan.dischargePearlDmg,
          isPassiveMode,
          32,
        );
        if (res.hit) {
          cbNow.onConfirmPearlDischarged?.();
          cbNow.onHitMarker?.({
            damage: res.damage,
            isCrit: true,
            nonce: Date.now() + Math.random(),
          });
          soundEngine.playBowShoot();
          soundEngine.playArrowHit(true, true);
          if (res.killed) {
            if (res.mobType) soundEngine.playMobDeath(res.mobType);
            for (const drop of res.drops) cbNow.onAddItem(drop.itemId, drop.count);
            if (res.silver > 0) cbNow.onGainSilver?.(res.silver);
          }
          cbNow.onToast(
            'Жемчужный разряд!',
            `${res.mobName || 'Цель'}: −${Math.round(res.damage)} ХП`,
            'craft',
            ItemId.PearlNecklace,
          );
        } else {
          cbNow.onToast(
            'Нет цели для ожерелья',
            'Подойдите ближе к мобу (до 32 блоков)',
            'warning',
            ItemId.PearlNecklace,
          );
        }
      }
    };

    if (ultimateBridgeRef) {
      ultimateBridgeRef.current = triggerReinforcementUltimate;
    }

    // Third-person 3D Player Character Avatar (created before applyGraphicsSettings so shadows sync)
    const playerAvatarGroup = new THREE.Group();
    const playerBodyPivot = new THREE.Group();
    const avatarBaseGeos: THREE.BufferGeometry[] = [];
    const avatarBaseMats: THREE.Material[] = [];
    const makeAvatarPart = (
      w: number,
      h: number,
      d: number,
      color: number,
      rough = 0.8,
    ): THREE.Mesh => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: rough });
      avatarBaseGeos.push(geo);
      avatarBaseMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      return m;
    };

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.11, 0.72, 0);
    const leftPants = makeAvatarPart(0.2, 0.48, 0.22, 0x334155);
    leftPants.position.y = -0.24;
    const leftBoot = makeAvatarPart(0.21, 0.24, 0.24, 0x452b1c);
    leftBoot.position.y = -0.6;
    leftLegPivot.add(leftPants, leftBoot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.11, 0.72, 0);
    const rightPants = makeAvatarPart(0.2, 0.48, 0.22, 0x334155);
    rightPants.position.y = -0.24;
    const rightBoot = makeAvatarPart(0.21, 0.24, 0.24, 0x452b1c);
    rightBoot.position.y = -0.6;
    rightLegPivot.add(rightPants, rightBoot);

    const torsoMesh = makeAvatarPart(0.48, 0.62, 0.26, 0x3b6e52);
    torsoMesh.position.set(0, 1.03, 0);
    const beltMesh = makeAvatarPart(0.5, 0.1, 0.28, 0x5c3a1e);
    beltMesh.position.set(0, 0.78, 0);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.53, 0);
    const headSkin = makeAvatarPart(0.38, 0.38, 0.38, 0xd9a982, 0.75);
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b311c, roughness: 0.88 });
    avatarBaseMats.push(hairMat);
    const makeHairPart = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      avatarBaseGeos.push(geo);
      const m = new THREE.Mesh(geo, hairMat);
      m.position.set(x, y, z);
      return m;
    };

    const hairGroup = new THREE.Group();
    const hairShortGroup = new THREE.Group();
    hairShortGroup.add(
      makeHairPart(0.4, 0.12, 0.4, 0, 0.16, 0),
      makeHairPart(0.4, 0.28, 0.12, 0, 0.04, 0.15),
    );
    const hairSpikyGroup = new THREE.Group();
    hairSpikyGroup.add(
      makeHairPart(0.4, 0.1, 0.4, 0, 0.16, 0),
      makeHairPart(0.1, 0.13, 0.1, -0.1, 0.25, -0.05),
      makeHairPart(0.11, 0.16, 0.11, 0, 0.27, 0.02),
      makeHairPart(0.1, 0.13, 0.1, 0.1, 0.25, -0.04),
      makeHairPart(0.4, 0.22, 0.11, 0, 0.06, 0.15),
    );
    const hairLongGroup = new THREE.Group();
    hairLongGroup.add(
      makeHairPart(0.41, 0.12, 0.41, 0, 0.16, 0),
      makeHairPart(0.42, 0.56, 0.14, 0, -0.08, 0.15),
      makeHairPart(0.08, 0.36, 0.14, -0.18, -0.01, -0.02),
      makeHairPart(0.08, 0.36, 0.14, 0.18, -0.01, -0.02),
    );
    const hairBobGroup = new THREE.Group();
    hairBobGroup.add(
      makeHairPart(0.42, 0.12, 0.42, 0, 0.16, 0),
      makeHairPart(0.42, 0.34, 0.15, 0, 0.01, 0.15),
      makeHairPart(0.08, 0.26, 0.24, -0.19, 0.03, 0.04),
      makeHairPart(0.08, 0.26, 0.24, 0.19, 0.03, 0.04),
    );
    const hairMohawkGroup = new THREE.Group();
    hairMohawkGroup.add(
      makeHairPart(0.12, 0.18, 0.4, 0, 0.23, 0),
      makeHairPart(0.12, 0.32, 0.11, 0, 0.04, 0.16),
    );
    hairGroup.add(hairShortGroup, hairSpikyGroup, hairLongGroup, hairBobGroup, hairMohawkGroup);

    const eyeL = makeAvatarPart(0.06, 0.06, 0.03, 0x1e293b, 0.4);
    eyeL.position.set(-0.08, 0.02, -0.19);
    const eyeR = makeAvatarPart(0.06, 0.06, 0.03, 0x1e293b, 0.4);
    eyeR.position.set(0.08, 0.02, -0.19);
    headGroup.add(headSkin, hairGroup, eyeL, eyeR);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.33, 1.31, 0);
    const leftSleeve = makeAvatarPart(0.18, 0.32, 0.18, 0x3b6e52);
    leftSleeve.position.y = -0.16;
    const leftHand = makeAvatarPart(0.16, 0.26, 0.16, 0xd9a982, 0.75);
    leftHand.position.y = -0.45;
    const tpOffhandAnchor = new THREE.Group();
    tpOffhandAnchor.position.set(0, -0.54, -0.14);
    tpOffhandAnchor.scale.setScalar(0.82);
    leftArmPivot.add(leftSleeve, leftHand, tpOffhandAnchor);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.33, 1.31, 0);
    const rightSleeve = makeAvatarPart(0.18, 0.32, 0.18, 0x3b6e52);
    rightSleeve.position.y = -0.16;
    const rightHand = makeAvatarPart(0.16, 0.26, 0.16, 0xd9a982, 0.75);
    rightHand.position.y = -0.45;
    const tpHeldAnchor = new THREE.Group();
    tpHeldAnchor.position.set(0, -0.54, -0.14);
    tpHeldAnchor.scale.setScalar(0.82);
    rightArmPivot.add(rightSleeve, rightHand, tpHeldAnchor);

    // 3rd-Person Avatar 3D Armor Meshes & Backpack
    const makeArmorMat = () => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6, metalness: 0.15 });
      avatarBaseMats.push(mat);
      return mat;
    };
    const makeArmorBox = (w: number, h: number, d: number, mat: THREE.MeshStandardMaterial) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      avatarBaseGeos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      return m;
    };

    const headArmorMat = makeArmorMat();
    const headArmorTop = makeArmorBox(0.43, 0.22, 0.43, headArmorMat);
    headArmorTop.position.set(0, 0.1, 0);
    const headArmorBack = makeArmorBox(0.43, 0.28, 0.11, headArmorMat);
    headArmorBack.position.set(0, -0.04, 0.165);
    headGroup.add(headArmorTop, headArmorBack);

    const chestArmorMat = makeArmorMat();
    const chestArmorMesh = makeArmorBox(0.53, 0.63, 0.31, chestArmorMat);
    chestArmorMesh.position.set(0, 1.03, 0);
    const pauldronL = makeArmorBox(0.22, 0.26, 0.22, chestArmorMat);
    pauldronL.position.set(0, -0.13, 0);
    const pauldronR = makeArmorBox(0.22, 0.26, 0.22, chestArmorMat);
    pauldronR.position.set(0, -0.13, 0);
    leftArmPivot.add(pauldronL);
    rightArmPivot.add(pauldronR);

    const legsArmorMat = makeArmorMat();
    const legArmorL = makeArmorBox(0.23, 0.46, 0.25, legsArmorMat);
    legArmorL.position.set(0, -0.23, 0);
    const legArmorR = makeArmorBox(0.23, 0.46, 0.25, legsArmorMat);
    legArmorR.position.set(0, -0.23, 0);
    leftLegPivot.add(legArmorL);
    rightLegPivot.add(legArmorR);

    const feetArmorMat = makeArmorMat();
    const bootArmorL = makeArmorBox(0.24, 0.24, 0.27, feetArmorMat);
    bootArmorL.position.set(0, -0.6, -0.01);
    const bootArmorR = makeArmorBox(0.24, 0.24, 0.27, feetArmorMat);
    bootArmorR.position.set(0, -0.6, -0.01);
    leftLegPivot.add(bootArmorL);
    rightLegPivot.add(bootArmorR);

    const backpackMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.9 });
    avatarBaseMats.push(backpackMat);
    const backpackMesh = makeArmorBox(0.38, 0.48, 0.18, backpackMat);
    backpackMesh.position.set(0, 1.05, 0.22);

    // Progressive Crimson Blood Stains (visible on 3rd-person avatar as HP drops)
    const bloodStainMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.55,
      metalness: 0.05,
    });
    avatarBaseMats.push(bloodStainMat);
    const bloodTorsoFront = makeArmorBox(0.18, 0.22, 0.02, bloodStainMat);
    bloodTorsoFront.position.set(-0.08, 1.08, -0.155);
    const bloodArmL = makeArmorBox(0.19, 0.16, 0.19, bloodStainMat);
    bloodArmL.position.set(0, -0.22, 0);
    leftArmPivot.add(bloodArmL);
    const bloodTorsoBack = makeArmorBox(0.22, 0.24, 0.02, bloodStainMat);
    bloodTorsoBack.position.set(0.06, 0.96, 0.155);
    const bloodLegR = makeArmorBox(0.23, 0.18, 0.25, bloodStainMat);
    bloodLegR.position.set(0, -0.3, 0);
    rightLegPivot.add(bloodLegR);
    const bloodHead = makeArmorBox(0.16, 0.13, 0.02, bloodStainMat);
    bloodHead.position.set(0.08, -0.06, -0.195);
    headGroup.add(bloodHead);

    const avatarCosmetics = attachAvatarCosmetics(
      headGroup,
      playerBodyPivot,
      avatarBaseGeos,
      avatarBaseMats,
    );

    playerBodyPivot.add(
      leftLegPivot,
      rightLegPivot,
      torsoMesh,
      beltMesh,
      chestArmorMesh,
      backpackMesh,
      bloodTorsoFront,
      bloodTorsoBack,
      headGroup,
      leftArmPivot,
      rightArmPivot,
    );
    playerAvatarGroup.add(playerBodyPivot);
    playerAvatarGroup.visible = false;
    scene.add(playerAvatarGroup);

    const setAvatarShadows = (enabled: boolean) => {
      playerAvatarGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = enabled;
          obj.receiveShadow = enabled;
        }
      });
    };

    const composer = !isSoftwareGl ? new EffectComposer(renderer) : null;
    const renderPass = composer ? new RenderPass(scene, camera) : null;
    const atmosphereUniforms = {
      tDiffuse: { value: null },
      uUnderwater: { value: 0.0 },
      uInfectedUnderwater: { value: 0.0 },
      uNightFactor: { value: 0.0 },
    };
    const atmospherePass = composer
      ? new ShaderPass({
          uniforms: atmosphereUniforms,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform float uUnderwater;
            uniform float uInfectedUnderwater;
            uniform float uNightFactor;
            varying vec2 vUv;
            void main() {
              vec4 tex = texture2D(tDiffuse, vUv);
              vec3 col = tex.rgb;
              if (uUnderwater > 0.01) {
                float b = 0.0042 * uUnderwater;
                vec3 blurCol = col * 0.24;
                blurCol += texture2D(tDiffuse, vUv + vec2(b, 0.0)).rgb * 0.12;
                blurCol += texture2D(tDiffuse, vUv - vec2(b, 0.0)).rgb * 0.12;
                blurCol += texture2D(tDiffuse, vUv + vec2(0.0, b)).rgb * 0.12;
                blurCol += texture2D(tDiffuse, vUv - vec2(0.0, b)).rgb * 0.12;
                blurCol += texture2D(tDiffuse, vUv + vec2(b * 0.8, b * 0.8)).rgb * 0.07;
                blurCol += texture2D(tDiffuse, vUv + vec2(-b * 0.8, b * 0.8)).rgb * 0.07;
                blurCol += texture2D(tDiffuse, vUv + vec2(b * 0.8, -b * 0.8)).rgb * 0.07;
                blurCol += texture2D(tDiffuse, vUv + vec2(-b * 0.8, -b * 0.8)).rgb * 0.07;
                col = mix(col, blurCol, uUnderwater);
              }
              col = clamp((col - 0.5) * 1.07 + 0.5, 0.0, 1.0);
              vec3 grade = mix(vec3(1.01, 1.0, 0.97), vec3(0.92, 0.95, 1.04), uNightFactor);
              col *= grade;
              vec3 normalWaterCol = col * vec3(0.68, 0.90, 1.04) + vec3(0.0, 0.04, 0.08);
              vec3 infWaterCol = col * vec3(0.84, 0.56, 1.06) + vec3(0.08, 0.01, 0.13);
              vec3 targetWater = mix(normalWaterCol, infWaterCol, clamp(uInfectedUnderwater, 0.0, 1.0));
              col = mix(col, targetWater, uUnderwater * 0.76);
              float dist = distance(vUv, vec2(0.5));
              float vig = smoothstep(0.38, 0.96, dist);
              col *= (1.0 - vig * 0.16);
              gl_FragColor = vec4(col, tex.a);
            }
          `,
        })
      : null;
    const outputPass = composer ? new OutputPass() : null;
    if (composer && renderPass && atmospherePass && outputPass) {
      composer.addPass(renderPass);
      composer.addPass(atmospherePass);
      composer.addPass(outputPass);
    }
    let useComposer = false;
    let currentFov = initSettings.fov;

    const applyGraphicsSettings = (gs: GameSettings) => {
      const isMobilePerf = Boolean(
        stateRef.current.isMobileControls ||
          (typeof window !== 'undefined' &&
            (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window)),
      );
      const maxAutoDpr = isMobilePerf ? 1.0 : gs.graphicsQuality === 'high' ? 1.25 : 1.0;
      const pr =
        gs.renderScale === '0.75'
          ? 0.75
          : gs.renderScale === '1.0'
          ? 1
          : isSoftwareGl
          ? 1
          : Math.min(window.devicePixelRatio || 1, maxAutoDpr);
      renderer.setPixelRatio(pr);
      renderer.setSize(container.clientWidth, container.clientHeight);
      if (composer) {
        composer.setPixelRatio(pr);
        composer.setSize(container.clientWidth, container.clientHeight);
      }
      useComposer = Boolean(
        composer &&
          !isSoftwareGl &&
          gs.graphicsQuality === 'high' &&
          (!isMobilePerf || gs.renderScale === '1.0'),
      );

      camera.fov = gs.fov;
      currentFov = gs.fov;
      camera.far = Math.min(340, Math.max(260, gs.renderDistance * CHUNK_SIZE + 100));
      camera.updateProjectionMatrix();

      if (gs.graphicsQuality === 'high') {
        if (!envTexture) {
          const pmremGenerator = new THREE.PMREMGenerator(renderer);
          const roomEnv = new RoomEnvironment();
          envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
          roomEnv.dispose();
          pmremGenerator.dispose();
        }
        scene.environment = envTexture;
      } else {
        scene.environment = null;
      }

      for (let i = 0; i < torchLightPool.length; i++) {
        const pl = torchLightPool[i];
        if (i >= gs.torchLightLimit && pl.intensity !== 0) {
          pl.intensity = 0;
          pl.position.set(0, -1000, 0);
        }
      }

      const effShadow =
        isSoftwareGl && gs.shadowQuality === 'high' ? 'low' : gs.shadowQuality;
      if (effShadow === 'off') {
        renderer.shadowMap.enabled = false;
        sunLight.castShadow = false;
        world.setShadowsEnabled(false);
        world.setLeafShadowsEnabled(false);
        mobManager.setShadowsEnabled(false);
        setAvatarShadows(false);
      } else if (effShadow === 'low') {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.BasicShadowMap;
        renderer.shadowMap.autoUpdate = false;
        sunLight.castShadow = true;
        sunLight.shadow.camera.left = -24;
        sunLight.shadow.camera.right = 24;
        sunLight.shadow.camera.top = 24;
        sunLight.shadow.camera.bottom = -24;
        sunLight.shadow.camera.updateProjectionMatrix();
        if (sunLight.shadow.mapSize.x !== 512) {
          sunLight.shadow.mapSize.set(512, 512);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        world.setShadowsEnabled(true);
        world.setLeafShadowsEnabled(false);
        mobManager.setShadowsEnabled(true);
        setAvatarShadows(true);
        renderer.shadowMap.needsUpdate = true;
      } else {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = false;
        sunLight.castShadow = true;
        sunLight.shadow.camera.left = -30;
        sunLight.shadow.camera.right = 30;
        sunLight.shadow.camera.top = 30;
        sunLight.shadow.camera.bottom = -30;
        sunLight.shadow.camera.updateProjectionMatrix();
        const targetShadowRes = gs.graphicsQuality === 'high' ? 1024 : 768;
        if (sunLight.shadow.mapSize.x !== targetShadowRes) {
          sunLight.shadow.mapSize.set(targetShadowRes, targetShadowRes);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        world.setShadowsEnabled(true);
        world.setLeafShadowsEnabled(gs.graphicsQuality === 'high');
        mobManager.setShadowsEnabled(true);
        setAvatarShadows(true);
        renderer.shadowMap.needsUpdate = true;
      }

      if (!gs.weatherEffects) {
        starPoints.visible = false;
        rainLines.visible = false;
        for (const c of clouds) c.mesh.visible = false;
      } else {
        for (const c of clouds) c.mesh.visible = true;
      }

      mobManager.setAnimationStyle(gs.animationStyle ?? 'new');
      remotePlayerManager.setAnimationStyle(gs.animationStyle ?? 'new');
      applyDominantHandLayout?.(gs.dominantHand === 'left');
    };

    let applyDominantHandLayout: ((isLeft: boolean) => void) | null = null;
    applyGraphicsSettings(initSettings);
    applySettingsRef.current = applyGraphicsSettings;
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore shader pre-warm issues on constrained contexts
      }
    }

    playerPosRef.current.copy(world.spawnPoint);
    playerVelRef.current.set(0, 0, 0);
    for (const ins of insectSeeds) {
      ins.wx += world.spawnPoint.x;
      ins.wz += world.spawnPoint.z;
    }

    const highlightGeo = new THREE.BoxGeometry(1.01, 1.01, 1.01);
    const highlightEdges = new THREE.EdgesGeometry(highlightGeo);
    const highlightMesh = new THREE.LineSegments(
      highlightEdges,
      new THREE.LineBasicMaterial({ color: 0xfef08a }),
    );
    highlightMesh.visible = false;
    scene.add(highlightMesh);

    // First-Person Viewmodel (with real 3D tool geometries & custom sleeve/skin)
    const viewGroup = new THREE.Group();
    const handMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xeab88f, roughness: 0.75 }),
    );
    handMesh.position.set(0.36, -0.34, -0.46);
    handMesh.rotation.set(0.18, -0.25, 0);
    viewGroup.add(handMesh);

    const handSleeveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 }),
    );
    handSleeveMesh.position.set(0.42, -0.38, -0.25);
    handSleeveMesh.rotation.set(0.18, -0.25, 0);
    viewGroup.add(handSleeveMesh);

    // Offhand (left) 1st-person viewmodel: strictly hidden when empty, visible only when holding an offhand item
    const leftViewGroup = new THREE.Group();
    const leftHandMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xeab88f, roughness: 0.75 }),
    );
    leftHandMesh.position.set(-0.36, -0.34, -0.46);
    leftHandMesh.rotation.set(0.18, 0.25, 0);
    leftViewGroup.add(leftHandMesh);

    const leftHandSleeveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 }),
    );
    leftHandSleeveMesh.position.set(-0.42, -0.38, -0.25);
    leftHandSleeveMesh.rotation.set(0.18, 0.25, 0);
    leftViewGroup.add(leftHandSleeveMesh);

    const applyAvatarAppearance = (app: PlayerAppearance) => {
      const infNorm = Math.max(0, Math.min(1, (stateRef.current.infectionLevel ?? 0) / 100));
      const setInfColor = (mat: THREE.MeshStandardMaterial, baseHex: string) => {
        mat.color.set(baseHex);
        if (infNorm > 0.005) {
          mat.color.lerp(_infectionPurpleTint, infNorm * 0.82);
        }
      };

      setInfColor(headSkin.material as THREE.MeshStandardMaterial, app.skinColor);
      setInfColor(leftHand.material as THREE.MeshStandardMaterial, app.skinColor);
      setInfColor(rightHand.material as THREE.MeshStandardMaterial, app.skinColor);
      setInfColor(handMesh.material as THREE.MeshStandardMaterial, app.skinColor);
      setInfColor(leftHandMesh.material as THREE.MeshStandardMaterial, app.skinColor);

      setInfColor(torsoMesh.material as THREE.MeshStandardMaterial, app.shirtColor);
      setInfColor(leftSleeve.material as THREE.MeshStandardMaterial, app.shirtColor);
      setInfColor(rightSleeve.material as THREE.MeshStandardMaterial, app.shirtColor);
      setInfColor(handSleeveMesh.material as THREE.MeshStandardMaterial, app.shirtColor);
      setInfColor(leftHandSleeveMesh.material as THREE.MeshStandardMaterial, app.shirtColor);

      setInfColor(leftPants.material as THREE.MeshStandardMaterial, app.pantsColor);
      setInfColor(rightPants.material as THREE.MeshStandardMaterial, app.pantsColor);
      setInfColor(leftBoot.material as THREE.MeshStandardMaterial, app.shoesColor);
      setInfColor(rightBoot.material as THREE.MeshStandardMaterial, app.shoesColor);
      (eyeL.material as THREE.MeshStandardMaterial).color.set(app.eyeColor);
      (eyeR.material as THREE.MeshStandardMaterial).color.set(app.eyeColor);

      setInfColor(hairMat, app.hairColor);
      hairShortGroup.visible = app.hairStyle === 'short';
      hairSpikyGroup.visible = app.hairStyle === 'spiky';
      hairLongGroup.visible = app.hairStyle === 'long';
      hairBobGroup.visible = app.hairStyle === 'bob';
      hairMohawkGroup.visible = app.hairStyle === 'mohawk';

      syncAvatarCosmetics(
        avatarCosmetics,
        app,
        Boolean(stateRef.current.armor?.head?.itemId),
        Boolean(stateRef.current.armor?.backpack),
      );
    };
    applyAppearanceRef.current = applyAvatarAppearance;
    applyAvatarAppearance(stateRef.current.appearance ?? DEFAULT_PLAYER_APPEARANCE);

    const heldAnchor = new THREE.Group();
    heldAnchor.position.set(0.35, -0.24, -0.58);
    viewGroup.add(heldAnchor);
    let lastHeldItemId: ItemId | null = null;
    let lastHeldWaterStored = -1;

    const offhandAnchor = new THREE.Group();
    offhandAnchor.position.set(-0.35, -0.24, -0.58);
    leftViewGroup.add(offhandAnchor);
    leftViewGroup.visible = false;
    let lastOffhandItemId: ItemId | null = null;
    let lastOffhandWaterStored = -1;

    camera.add(viewGroup);
    camera.add(leftViewGroup);
    scene.add(camera);

    applyDominantHandLayout = (isLeft: boolean) => {
      const sign = isLeft ? -1 : 1;
      handMesh.position.set(0.36 * sign, -0.34, -0.46);
      handMesh.rotation.set(0.18, -0.25 * sign, 0);
      handSleeveMesh.position.set(0.42 * sign, -0.38, -0.25);
      handSleeveMesh.rotation.set(0.18, -0.25 * sign, 0);
      leftHandMesh.position.set(-0.36 * sign, -0.34, -0.46);
      leftHandMesh.rotation.set(0.18, 0.25 * sign, 0);
      leftHandSleeveMesh.position.set(-0.42 * sign, -0.38, -0.25);
      leftHandSleeveMesh.rotation.set(0.18, 0.25 * sign, 0);
      offhandAnchor.position.set(-0.35 * sign, -0.24, -0.58);
      if (isLeft) {
        leftArmPivot.add(tpHeldAnchor);
        rightArmPivot.add(tpOffhandAnchor);
      } else {
        rightArmPivot.add(tpHeldAnchor);
        leftArmPivot.add(tpOffhandAnchor);
      }
    };
    applyDominantHandLayout(initSettings.dominantHand === 'left');

    let yaw = 0;
    let pitch = -0.1;
    let camYaw = 0;
    let camPitch = -0.1;
    let freeLookReturning = false;
    let prevYaw = yaw;
    let prevPitch = pitch;
    let grounded = false;
    let isFlying = false;
    let cameraMode: CameraViewMode = 'first';
    const cycleCameraMode = () => {
      cameraMode =
        cameraMode === 'first'
          ? 'third'
          : cameraMode === 'third'
          ? 'second'
          : 'first';
      if (cameraMode === 'first') {
        camYaw = yaw;
        camPitch = pitch;
        freeLookReturning = false;
      }
      stateRef.current.callbacks.onCameraModeChange?.(cameraMode);
    };
    toggleCameraRef.current = cycleCameraMode;
    let lastSpaceDownMs = 0;
    let airPeakY = playerPosRef.current.y;
    let walkBobPhase = 0;
    let footstepTimer = 0;
    let swimStrokeTimer = 0;
    let damageShake = 0;
    let hitKick = 0;
    let cleaveSign = 1;
    let swingAnim = 0;
    let offhandSwingAnim = 0;
    const emitSwingPoseNow = (amp: number) => {
      const curState = stateRef.current;
      if (!curState.isMultiplayer) return;
      const now = performance.now();
      if (amp > 0 && now - lastSwingEmitMs < 45) return;
      lastSwingEmitMs = now;
      const p = playerPosRef.current;
      curState.callbacks.onLocalPoseUpdate?.({
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
        yaw: Number(yaw.toFixed(4)),
        pitch: Number(pitch.toFixed(4)),
        crouch: lastCrouchState,
        swingAnim: Number(amp.toFixed(2)),
        heldItemId: curState.slots[curState.selectedHotbar]?.itemId ?? null,
        offhandItemId: curState.offhand?.itemId ?? null,
      });
    };
    let attackCooldown = 0;
    let attackCooldownTotal = 0.45;
    let lastReportedCd = -1;
    let pointerLocked = false;
    let dragLooking = false;
    let pcCrouchToggled = false;
    let pcSprintToggled = false;
    let mobileSecHeld = false;
    let mobileSecHoldTimer = 0;
    let mobileSecAimedBuilding: PlacedBuildingInfo | null = null;
    let cycleSeconds = 180; // Start in morning (20 min day = 0..1200, 10 min night = 1200..1800)
    let cycleReportTimer = 0;
    let bossHudTimer = 0;
    let audioEnvTimer = 0;
    let wasUnderwater = false;
    let wasInWater = false;
    let wasInfectedUnderwater = false;
    let smoothSkyLight = 1.0;
    let smoothInfectedFactor = 0.0;
    let lastActivityRate: 'idle' | 'walk' | 'exertion' = 'idle';
    let crouchCamDrop = 0;
    let crouchAnimFactor = 0;
    let avatarClock = 0;
    let landSquash = 0;
    let wasGroundedPrev = true;
    let thornyDmgTimer = 0.15;
    let thornyBushDmgTimer = 0.15;
    let cactusDmgTimer = 0.15;
    let mudSlowTimer = 0;
    let tempReportTimer = 0;
    let snowAccumTimer = 0;
    let autoJumpCooldown = 0;
    let mountedCamelIdLocal: string | null = null;
    const setMountedCamel = (camelId: string | null) => {
      if (camelId) {
        const camelMob = mobManager.getMobById(camelId);
        if (!camelMob || camelMob.type !== 'camel' || !camelMob.tamed || camelMob.hp <= 0) {
          camelId = null;
        } else {
          mountedCamelIdLocal = camelId;
          mobManager.setCamelMounted(camelId);
          playerPosRef.current.set(camelMob.pos.x, camelMob.pos.y, camelMob.pos.z);
          playerVelRef.current.set(0, 0, 0);
          stateRef.current.callbacks.onMountedCamelChange?.(
            camelId,
            camelMob.camelName || camelMob.name || 'Верблюд',
          );
          return;
        }
      }
      if (mountedCamelIdLocal !== null || camelId === null) {
        const prev = mountedCamelIdLocal;
        mountedCamelIdLocal = null;
        mobManager.setCamelMounted(null);
        if (prev !== null) {
          stateRef.current.callbacks.onMountedCamelChange?.(null, null);
        }
      }
    };
    if (camelBridgeRef) {
      camelBridgeRef.current = {
        setMounted: (id) => setMountedCamel(id),
        updateCamelState: (camel) => mobManager.applyCamelStateUpdate(camel),
        getCamelState: (id) => {
          const m = mobManager.getMobById(id);
          return m ? mobManager.toCamelState(m) : null;
        },
      };
    }
    let lastMapExploreX = Number.NaN;
    let lastMapExploreZ = Number.NaN;
    let mapExploreTimer = 0;
    let debugFpsFrames = 0;
    let debugFpsAccum = 0;
    let currentFps = 60;
    let debugReportTimer = 0;

    // Hourly Random 5-Minute Rain Scheduler (each 3600s real hour picks a random 300s window)
    let weatherHourElapsed = 0;
    let rainStartSec = 180 + Math.random() * 3060;
    const RAIN_DURATION = 300; // 5 minutes
    let rainDarkness = 0;
    let prevIsRaining = false;

    triggerShakeRef.current = (amt: number) => {
      damageShake = Math.max(damageShake, amt);
    };

    if (thornsReflectRef) {
      thornsReflectRef.current = (mobId: string, reflectDmg: number) => {
        if (reflectDmg <= 0) return;
        const ignoreAggro =
          stateRef.current.gameMode === 'creative' || stateRef.current.difficulty === 'adventure';
        const res = mobManager.damageMob(
          mobId,
          reflectDmg,
          playerPosRef.current,
          false,
          false,
          ignoreAggro,
        );
        if (res.killed) {
          const cbNow = stateRef.current.callbacks;
          for (const drop of res.drops) {
            cbNow.onAddItem(drop.itemId, drop.count);
          }
          if (res.silver > 0) cbNow.onGainSilver?.(res.silver);
          const parts = res.drops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
          if (res.silver > 0) parts.push(`Серебро +${res.silver}`);
          const summary = parts.length > 0 ? parts.join(', ') : 'Без добычи';
          cbNow.onToast(`Шипы: повержен ${res.mobName}`, summary, 'info');
        }
      };
    }

    const poisonFlasks: {
      kind: 'poison' | 'infected';
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      life: number;
      mesh: THREE.Group;
    }[] = [];
    const activeDynamites: {
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      fuse: number;
      mesh: THREE.Group;
      isBossBomb?: boolean;
    }[] = [];
    const poisonClouds: {
      mesh: THREE.Mesh;
      life: number;
      maxLife: number;
      isShockwave?: boolean;
      maxScale?: number;
    }[] = [];

    const spawnExplosionFx = (center: THREE.Vector3, big: boolean) => {
      mobManager.spawnParticles(
        center,
        'fire',
        big ? 36 : 22,
        big ? 10.5 : 7.5,
        big ? 0.28 : 0.22,
        7,
        big ? 5.2 : 3.8,
        0.78,
      );
      mobManager.spawnParticles(
        center,
        'smoke',
        big ? 22 : 14,
        big ? 6.5 : 4.5,
        big ? 0.34 : 0.26,
        -2.5,
        big ? 4.2 : 3.2,
        0.95,
      );
      mobManager.spawnParticles(
        center,
        'ember',
        big ? 24 : 14,
        big ? 12 : 8.5,
        0.14,
        12,
        big ? 5.8 : 4.2,
        0.65,
      );
      const waveMesh = new THREE.Mesh(
        _sharedShockwaveGeo,
        new THREE.MeshBasicMaterial({
          color: big ? 0xf97316 : 0xfacc15,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      waveMesh.position.copy(center);
      scene.add(waveMesh);
      poisonClouds.push({
        mesh: waveMesh,
        life: big ? 0.58 : 0.42,
        maxLife: big ? 0.58 : 0.42,
        isShockwave: true,
        maxScale: big ? 7.4 : 4.0,
      });
    };

    const fallingTrees: {
      pivot: THREE.Group;
      axis: THREE.Vector3;
      age: number;
      impacted: boolean;
      logMat: THREE.MeshLambertMaterial;
      leafMat: THREE.MeshLambertMaterial;
    }[] = [];

    const spawnFallingTreeVisual = (
      bx: number,
      by: number,
      bz: number,
      brokenId: number,
      dirX: number,
      dirZ: number,
      logs: [number, number, number][],
      leaves: [number, number, number][],
      coconuts: [number, number, number][],
    ) => {
      if (fallingTrees.length >= 14) return;
      const isInfTree =
        brokenId === BlockId.InfectedWoodLog ||
        brokenId === BlockId.InfectedWoodLogX ||
        brokenId === BlockId.InfectedWoodLogZ;
      const isPalmTree = brokenId === BlockId.PalmLog;
      const isWastelandTree = brokenId === BlockId.WastelandLog;
      const isPineTree =
        brokenId === BlockId.PineLog ||
        brokenId === BlockId.PineLogX ||
        brokenId === BlockId.PineLogZ;
      const isSpruceTree =
        brokenId === BlockId.SpruceLog ||
        brokenId === BlockId.SpruceLogX ||
        brokenId === BlockId.SpruceLogZ ||
        brokenId === BlockId.MossySpruceLog ||
        brokenId === BlockId.MossySpruceLogX ||
        brokenId === BlockId.MossySpruceLogZ;
      const pivot = new THREE.Group();
      pivot.position.set(bx + 0.5, by, bz + 0.5);
      const dLen = Math.hypot(dirX, dirZ) || 1;
      const dx = dirX / dLen;
      const dz = dirZ / dLen;
      const axis = new THREE.Vector3(dz, 0, -dx).normalize();
      const logMat = new THREE.MeshLambertMaterial({
        color: isInfTree
          ? 0x3b1d4a
          : isPalmTree
          ? 0x85593b
          : isWastelandTree
          ? 0x766c5c
          : isPineTree
          ? 0x5c3621
          : isSpruceTree
          ? 0x3d281a
          : 0x6d4c2f,
        transparent: true,
        opacity: 1,
      });
      const leafMat = new THREE.MeshLambertMaterial({
        color: isInfTree
          ? 0x581c87
          : isPalmTree
          ? 0x4ca638
          : isPineTree
          ? 0x225a3c
          : isSpruceTree
          ? 0x1a452e
          : 0x3d7d2c,
        transparent: true,
        opacity: 1,
      });
      for (const [lx, ly, lz] of logs) {
        const m = new THREE.Mesh(_sharedUnitBoxGeo, logMat);
        m.position.set(lx - bx, ly - by + 0.5, lz - bz);
        pivot.add(m);
      }
      for (const [lx, ly, lz] of leaves) {
        const m = new THREE.Mesh(_sharedUnitBoxGeo, leafMat);
        m.position.set(lx - bx, ly - by + 0.5, lz - bz);
        pivot.add(m);
      }
      for (const [lx, ly, lz] of coconuts) {
        const m = new THREE.Mesh(_sharedUnitBoxGeo, logMat);
        m.scale.setScalar(0.55);
        m.position.set(lx - bx, ly - by + 0.5, lz - bz);
        pivot.add(m);
      }
      scene.add(pivot);
      fallingTrees.push({
        pivot,
        axis,
        age: 0,
        impacted: false,
        logMat,
        leafMat,
      });
    };

    const getPlayerAimDir = (out: THREE.Vector3): THREE.Vector3 => {
      _playerLookEuler.set(pitch, yaw, 0, 'YXZ');
      return out.set(0, 0, -1).applyEuler(_playerLookEuler).normalize();
    };

    let aimCacheFrame = -1;
    let aimCacheYaw = 0;
    let aimCachePitch = 0;
    const _cachedAimOrigin = new THREE.Vector3();
    const _cachedAimDir = new THREE.Vector3();

    const computeAimOrigin = (dir: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 => {
      if (cameraMode === 'first') {
        return out.copy(camera.position);
      }
      const isFreeLookKey =
        Boolean(keys['KeyC']) &&
        stateRef.current.settings.pcControls.keybindings.crouch !== 'KeyC';
      if (
        cameraMode === 'third' &&
        !isFreeLookKey &&
        aimCacheFrame === frameCounter &&
        aimCacheYaw === yaw &&
        aimCachePitch === pitch
      ) {
        dir.copy(_cachedAimDir);
        return out.copy(_cachedAimOrigin);
      }
      const pPos = playerPosRef.current;
      const mountLift = mountedCamelIdLocal ? 1.12 : 0;
      out.set(pPos.x, pPos.y + 1.56 + mountLift + crouchCamDrop, pPos.z);

      if (cameraMode === 'third' && !isFreeLookKey) {
        _playerLookEuler.set(pitch, yaw, 0, 'YXZ');
        _camAimDir.set(0, 0, -1).applyEuler(_playerLookEuler).normalize();
        const camEyeDist = camera.position.distanceTo(out);
        let bestT = 40;
        const wHit = world.raycast(camera.position, _camAimDir, 40);
        if (wHit && wHit.distance > camEyeDist * 0.6) {
          bestT = Math.min(bestT, wHit.distance);
        }
        const bHit = buildingManager.raycastBuilding(camera.position, _camAimDir, 40);
        if (
          bHit &&
          !(bHit.piece.kind === 'door' && bHit.piece.isOpen) &&
          bHit.distance > camEyeDist * 0.6
        ) {
          bestT = Math.min(bestT, bHit.distance);
        }
        const mHit = mobManager.raycastMob(camera.position, _camAimDir, 40);
        if (mHit) {
          const mDist = camera.position.distanceTo(mHit.pos);
          if (mDist > camEyeDist * 0.6) {
            bestT = Math.min(bestT, mDist);
          }
        }
        _aimTargetVec.copy(camera.position).addScaledVector(_camAimDir, bestT);
        _aimTargetVec.sub(out);
        if (_aimTargetVec.dot(_camAimDir) > 0.35 && _aimTargetVec.lengthSq() > 0.04) {
          dir.copy(_aimTargetVec).normalize();
        }
        aimCacheFrame = frameCounter;
        aimCacheYaw = yaw;
        aimCachePitch = pitch;
        _cachedAimOrigin.copy(out);
        _cachedAimDir.copy(dir);
      }
      return out;
    };

    const droppedItems: {
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      slot: InventorySlot;
      mesh: THREE.Group;
      age: number;
      pickupDelay: number;
    }[] = [];

    const spawnDroppedItem = (
      slot: InventorySlot,
      dropPos?: THREE.Vector3,
      dropVel?: THREE.Vector3,
      ignoreCap = false,
    ) => {
      if (!ignoreCap && droppedItems.length >= 40) {
        const oldest = droppedItems.shift();
        if (oldest) {
          scene.remove(oldest.mesh);
          disposeObjectChildren(oldest.mesh);
        }
      }
      const mesh = buildHeldItemModel(slot.itemId, slot.waterStored ?? 0);
      mesh.scale.setScalar(0.68);
      const pos = dropPos
        ? dropPos.clone()
        : playerPosRef.current.clone().add(new THREE.Vector3(0, 1.25, 0));
      const vel = dropVel ? dropVel.clone() : new THREE.Vector3(0, 2.0, 0);
      mesh.position.copy(pos);
      scene.add(mesh);
      droppedItems.push({
        pos,
        vel,
        slot: { ...slot },
        mesh,
        age: 0,
        pickupDelay: 0.72,
      });
    };

    const dropFromSlot = (slotIdx: number, dropAll = false) => {
      const cbNow = stateRef.current.callbacks;
      const curSlot =
        slotIdx === -1 ? stateRef.current.offhand : stateRef.current.slots[slotIdx];
      if (!curSlot) return;
      const dropAmt = dropAll ? curSlot.count : 1;
      const dropped = cbNow.onDropSlotItem?.(slotIdx, dropAmt);
      if (!dropped) return;

      getPlayerAimDir(_rayDir);
      const pPos = playerPosRef.current;
      const startPos = new THREE.Vector3(
        pPos.x + _rayDir.x * 0.48,
        pPos.y + 1.25 + crouchCamDrop,
        pPos.z + _rayDir.z * 0.48,
      );
      const throwVel = _rayDir.clone().multiplyScalar(5.1);
      throwVel.y = Math.max(1.8, throwVel.y + 2.2);
      spawnDroppedItem(dropped, startPos, throwVel);
      swingAnim = 0.55;
      soundEngine.playItemDrop();
    };

    if (dropBridgeRef) {
      dropBridgeRef.current = {
        dropItem: dropFromSlot,
      };
    }

    if (totemBridgeRef) {
      totemBridgeRef.current = {
        setTotemLit: (id, lit) => stationManager.setTotemLit(id, lit),
      };
    }

    const applyWorldSnapshot = (snap: WorldSaveSnapshot) => {
      if (snap.modifiedBlocks?.length) {
        world.applyModifiedBlocks(snap.modifiedBlocks);
      }
      world.setUnlitOilLamps(snap.unlitOilLamps ?? []);
      world.setSpentAltars(snap.spentAltarKeys ?? []);
      if (snap.stations?.length) {
        stationManager.importStations(snap.stations);
      }
      if (typeof snap.workbenchLevel === 'number') {
        stationManager.setWorkbenchLevel(snap.workbenchLevel);
      }
      for (const c of snap.chests ?? []) {
        if (c.level && c.level >= 2) {
          stationManager.setChestLevel(c.id, c.level);
        }
      }
      if (snap.signs?.length) {
        signManager.importSigns(snap.signs);
      }
      if (snap.scarecrows?.length) {
        scarecrowManager.importScarecrows(snap.scarecrows);
      }
      if (snap.gravestones?.length) {
        gravestoneManager.importGravestones(snap.gravestones);
      } else {
        gravestoneManager.importGravestones([]);
      }
      if (snap.buildings?.length) {
        buildingManager.importBuildings(snap.buildings);
      }
      if (snap.buildingTorches?.length) {
        buildingManager.importBuildingTorches(snap.buildingTorches);
      }
      if (snap.c4Charges?.length) {
        buildingManager.importC4Charges(snap.c4Charges);
      }
      if (Array.isArray(snap.playerPos) && snap.playerPos.length === 3) {
        playerPosRef.current.set(
          snap.playerPos[0],
          snap.playerPos[1],
          snap.playerPos[2],
        );
        playerVelRef.current.set(0, 0, 0);
      }
      if (typeof snap.yaw === 'number') yaw = snap.yaw;
      if (typeof snap.pitch === 'number') pitch = snap.pitch;
      if (typeof snap.cycleSeconds === 'number') cycleSeconds = snap.cycleSeconds;
      if (typeof snap.isFlying === 'boolean') isFlying = snap.isFlying;
      const tMap = stateRef.current.totemsMap;
      if (tMap) {
        for (const [tid, t] of tMap.entries()) {
          stationManager.setTotemLit(tid, t.charges > 0);
        }
      }
      if (snap.tamedCamels?.length) {
        mobManager.syncTamedCamelsFromSave(snap.tamedCamels);
      }
      setMountedCamel(null);
    };

    if (stateRef.current.savedWorldSnapshot) {
      applyWorldSnapshot(stateRef.current.savedWorldSnapshot);
    }

    if (worldSaveBridgeRef) {
      worldSaveBridgeRef.current = {
        exportSnapshot: () => ({
          playerPos: [
            Number(playerPosRef.current.x.toFixed(2)),
            Number(playerPosRef.current.y.toFixed(2)),
            Number(playerPosRef.current.z.toFixed(2)),
          ],
          yaw: Number(yaw.toFixed(4)),
          pitch: Number(pitch.toFixed(4)),
          cycleSeconds: Number(cycleSeconds.toFixed(1)),
          isFlying,
          modifiedBlocks: world.exportModifiedBlocks(),
          unlitOilLamps: world.exportUnlitOilLamps(),
          stations: stationManager.exportStations(),
          buildings: buildingManager.exportBuildings(),
          buildingTorches: buildingManager.exportBuildingTorches(),
          c4Charges: buildingManager.exportC4Charges(),
          signs: signManager.exportSigns(),
          scarecrows: scarecrowManager.exportScarecrows(),
          gravestones: gravestoneManager.exportGravestones(),
          spentAltarKeys: stateRef.current.spentAltarKeys
            ? [...stateRef.current.spentAltarKeys]
            : [],
          tamedCamels: mobManager.exportTamedCamels(),
        }),
        applySnapshot: applyWorldSnapshot,
      };
    }

    if (worldControlBridgeRef) {
      worldControlBridgeRef.current = {
        setTimeOfDay: (mode) => {
          const diff = stateRef.current.difficulty ?? 'normal';
          const dayDur = diff === 'hardcore' || diff === 'nightmare' ? 900 : 1200;
          cycleSeconds = mode === 'day' ? 180 : Math.min(1760, dayDur + 40);
          stateRef.current.callbacks.onCycleTimeUpdate(cycleSeconds);
        },
        setWeather: (mode) => {
          if (mode === 'rain') {
            rainStartSec = weatherHourElapsed;
            if (!prevIsRaining) {
              prevIsRaining = true;
              stateRef.current.callbacks.onWeatherChange?.(true);
            }
          } else {
            weatherHourElapsed = 0;
            rainStartSec = 600 + Math.random() * 2600;
            if (prevIsRaining) {
              prevIsRaining = false;
              stateRef.current.callbacks.onWeatherChange?.(false);
            }
          }
        },
        spawnGravestone: (items) => {
          if (items.length === 0) return false;
          const p = playerPosRef.current;
          const gx = Math.floor(p.x) + 0.5;
          const gz = Math.floor(p.z) + 0.5;
          let gy = Math.floor(p.y);
          let foundGround = false;
          for (let dy = 2; dy >= -12; dy--) {
            const checkY = gy + dy;
            if (
              world.isSolid(Math.floor(gx), checkY - 1, Math.floor(gz)) &&
              !world.isSolid(Math.floor(gx), checkY, Math.floor(gz))
            ) {
              gy = checkY;
              foundGround = true;
              break;
            }
          }
          if (!foundGround) {
            gy = Math.max(2, world.getSurfaceYLoaded(gx, gz) + 1);
          }
          gravestoneManager.addGravestone({
            id: `gs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            x: gx,
            y: gy,
            z: gz,
            rotY: yaw + Math.PI,
            items,
          });
          return true;
        },
        locateBiome: (query) => {
          return world.locateBiome(playerPosRef.current.x, playerPosRef.current.z, query);
        },
        locateStructure: (query) => {
          return world.locateStructure(playerPosRef.current.x, playerPosRef.current.z, query);
        },
        killMobs: (filter) => {
          const res = mobManager.killMobsByCommand(filter);
          if (res.killed > 0) {
            stateRef.current.callbacks.onBossHudUpdate(
              mobManager.getNearestBossHud(playerPosRef.current),
            );
          }
          return res;
        },
        damageMobs: (amount) => {
          const res = mobManager.damageAllMobs(amount);
          if (res.damaged > 0 || res.killed > 0) {
            stateRef.current.callbacks.onBossHudUpdate(
              mobManager.getNearestBossHud(playerPosRef.current),
            );
          }
          return res;
        },
        summonMobs: (mobType, count) => {
          const safeCount = Math.max(1, Math.min(25, Math.floor(count)));
          getPlayerAimDir(_rayDir);
          const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
          const bHit = buildingManager.raycastBuilding(aimOrig, _rayDir, 48);
          const wHit = world.raycast(aimOrig, _rayDir, 48);
          let basePos: THREE.Vector3;
          if (bHit && (!wHit || bHit.distance <= wHit.distance)) {
            basePos = bHit.point.clone().addScaledVector(bHit.normal, 0.35);
          } else if (wHit) {
            basePos = new THREE.Vector3(
              wHit.placePos[0] + 0.5,
              wHit.placePos[1] + 0.05,
              wHit.placePos[2] + 0.5,
            );
          } else {
            const fallback = aimOrig.clone().addScaledVector(_rayDir, 10);
            fallback.x = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, fallback.x));
            fallback.z = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, fallback.z));
            fallback.y = Math.max(WATER_LEVEL + 0.5, world.getSurfaceYLoaded(fallback.x, fallback.z) + 1);
            basePos = fallback;
          }
          basePos.x = Math.max(-WORLD_BOUND_LIMIT + 3, Math.min(WORLD_BOUND_LIMIT - 3, basePos.x));
          basePos.z = Math.max(-WORLD_BOUND_LIMIT + 3, Math.min(WORLD_BOUND_LIMIT - 3, basePos.z));
          for (let i = 0; i < safeCount; i++) {
            const spawnPt = basePos.clone();
            if (safeCount > 1) {
              const ang = (i / safeCount) * Math.PI * 2;
              const rad = Math.min(2.2, 0.55 + safeCount * 0.06);
              spawnPt.x += Math.cos(ang) * rad;
              spawnPt.z += Math.sin(ang) * rad;
            }
            mobManager.spawnMobFromEgg(mobType, spawnPt);
          }
          stateRef.current.callbacks.onBossHudUpdate(
            mobManager.getNearestBossHud(playerPosRef.current),
          );
          return {
            spawned: safeCount,
            x: Math.round(basePos.x),
            y: Math.round(basePos.y),
            z: Math.round(basePos.z),
          };
        },
        teleportTo: (x, z) => {
          const clampedX = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, x));
          const clampedZ = Math.max(-WORLD_BOUND_LIMIT + 4, Math.min(WORLD_BOUND_LIMIT - 4, z));
          const surfY = Math.max(WATER_LEVEL + 1.5, world.getSurfaceYLoaded(clampedX, clampedZ) + 2.2);
          playerPosRef.current.set(clampedX, surfY, clampedZ);
          playerVelRef.current.set(0, 0, 0);
          soundEngine.playTotemAction('bind');
          return { x: Math.round(clampedX), y: Math.round(surfY), z: Math.round(clampedZ) };
        },
        spawnLocalDeathXpOrb: (amount) => {
          if (amount <= 0) return null;
          const syncId = `dxp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const origin = playerPosRef.current.clone();
          mobManager.spawnSyncedDeathXpOrb(syncId, origin, Math.round(amount));
          return { syncId, x: origin.x, y: origin.y, z: origin.z };
        },
      };
    }

    if (multiplayerBridgeRef) {
      multiplayerBridgeRef.current = {
        syncPlayers: (players, selfId) => {
          remotePlayerManager.syncPlayers(players, selfId);
        },
        applyWorldSync: (payload) => {
          if (payload.modifiedBlocks?.length) {
            world.applyModifiedBlocks(payload.modifiedBlocks);
          }
          if (payload.buildings) {
            buildingManager.importBuildings(payload.buildings);
          }
          if (payload.buildingTorches) {
            buildingManager.importBuildingTorches(payload.buildingTorches);
          }
          if (payload.stations) {
            stationManager.importStations(payload.stations);
          }
          if (payload.signs) {
            signManager.importSigns(payload.signs);
          }
          if (payload.scarecrows) {
            scarecrowManager.importScarecrows(payload.scarecrows);
          }
          if (typeof payload.cycleSeconds === 'number') {
            cycleSeconds = payload.cycleSeconds;
            stateRef.current.callbacks.onCycleTimeUpdate(cycleSeconds);
          }
          if (typeof payload.isRaining === 'boolean') {
            if (payload.isRaining) {
              rainStartSec = weatherHourElapsed;
              if (!prevIsRaining) {
                prevIsRaining = true;
                stateRef.current.callbacks.onWeatherChange?.(true);
              }
            } else {
              weatherHourElapsed = 0;
              rainStartSec = 600 + Math.random() * 2600;
              if (prevIsRaining) {
                prevIsRaining = false;
                stateRef.current.callbacks.onWeatherChange?.(false);
              }
            }
          }
        },
        applyBlockEdits: (flat) => {
          if (flat.length >= 4) {
            world.applyModifiedBlocks(flat);
          }
        },
        applyBuildingPlace: (building) => {
          buildingManager.addRemoteBuilding(building);
        },
        applyBuildingUpdate: (building) => {
          buildingManager.updateRemoteBuilding(building);
        },
        applyBuildingRemove: (buildingId) => {
          buildingManager.removeBuilding(buildingId);
        },
        applyTorchPlace: (torch) => {
          buildingManager.addRemoteBuildingTorch(torch);
        },
        applyTorchRemove: (torchId) => {
          buildingManager.removeBuildingTorch(torchId);
        },
        applyStationPlace: (station) => {
          stationManager.addRemoteStation(station);
        },
        applyStationRemove: (stationId) => {
          stationManager.removeStation(stationId);
        },
        applySignUpdate: (sign) => {
          signManager.upsertRemoteSign(sign);
        },
        applyScarecrowPlace: (scarecrow) => {
          scarecrowManager.addRemoteScarecrow(scarecrow);
        },
        applyScarecrowRemove: (scarecrowId) => {
          scarecrowManager.removeScarecrow(scarecrowId);
        },
        applyScarecrowHit: (scarecrowId, dirX, dirZ) => {
          scarecrowManager.triggerHit(scarecrowId, dirX, dirZ);
        },
        applyTreeFall: (payload) => {
          const allTreeCoords = [...payload.logs, ...payload.leaves, ...payload.coconuts];
          if (allTreeCoords.length > 0) {
            world.removeBlocksBatch(allTreeCoords);
          }
          soundEngine.playBlockBreak(payload.brokenId);
          spawnFallingTreeVisual(
            payload.bx,
            payload.by,
            payload.bz,
            payload.brokenId,
            payload.dirX,
            payload.dirZ,
            payload.logs,
            payload.leaves,
            payload.coconuts,
          );
        },
        applyMobSync: (mobs) => {
          mobManager.applyRemoteMobSync(mobs);
        },
        applyRemoteMobHit: (msg) => {
          const { gameMode: gmNow, difficulty: diffNow, callbacks: cbNow } = stateRef.current;
          const isPassive = gmNow === 'creative' || diffNow === 'adventure';
          const res = mobManager.applyRemoteMobHit(msg, isPassive);
          if (res && (res.killed || res.drops.length > 0 || res.silver > 0 || res.xp > 0)) {
            cbNow.onLocalMobLoot?.({
              targetAccountId: msg.attackerAccountId,
              mobName: res.mobName,
              drops: res.drops,
              xp: res.xp,
              silver: res.silver,
              killed: res.killed,
            });
          }
        },
        applyTime: (secs) => {
          cycleSeconds = Math.max(0, Math.min(1800, secs));
          stateRef.current.callbacks.onCycleTimeUpdate(cycleSeconds);
        },
        applyWeather: (raining) => {
          if (raining) {
            rainStartSec = weatherHourElapsed;
            if (!prevIsRaining) {
              prevIsRaining = true;
              stateRef.current.callbacks.onWeatherChange?.(true);
            }
          } else {
            weatherHourElapsed = 0;
            rainStartSec = 600 + Math.random() * 2600;
            if (prevIsRaining) {
              prevIsRaining = false;
              stateRef.current.callbacks.onWeatherChange?.(false);
            }
          }
        },
        applyKnockback: (dirX, dirZ) => {
          const pv = playerVelRef.current;
          pv.x += dirX * 5.2;
          pv.z += dirZ * 5.2;
          pv.y = Math.max(pv.y, 3.2);
          damageShake = Math.max(damageShake, 0.36);
        },
        spawnDeathXpOrb: (syncId, x, y, z, amount) => {
          mobManager.spawnSyncedDeathXpOrb(syncId, new THREE.Vector3(x, y, z), amount);
        },
        removeXpOrb: (syncId) => {
          mobManager.removeXpOrbBySyncId(syncId);
        },
        getCurrentCycleSeconds: () => cycleSeconds,
      };
    }

    let bowCharging = false;
    let bowChargeTimer = 0;
    const BOW_MAX_DRAW = 0.85;
    let lastReportedBowCharge = 0;

    let healCharging = false;
    let healChargeTimer = 0;
    let healItem: ItemId | null = null;
    let healSlotIdx = -1;
    let lastReportedHealRemain = -1;
    const HEAL_CHANNEL_SECONDS = 2.0;

    const cancelHealChannel = () => {
      if (!healCharging && lastReportedHealRemain <= 0) return;
      healCharging = false;
      healChargeTimer = 0;
      healItem = null;
      healSlotIdx = -1;
      if (lastReportedHealRemain !== 0) {
        lastReportedHealRemain = 0;
        stateRef.current.callbacks.onHealChannelChange?.(0, HEAL_CHANNEL_SECONDS, '');
      }
    };

    const startHealChannel = (slotIdx: number, itemId: ItemId) => {
      healCharging = true;
      healChargeTimer = 0;
      healItem = itemId;
      healSlotIdx = slotIdx;
      lastReportedHealRemain = HEAL_CHANNEL_SECONDS;
      const label =
        itemId === ItemId.HealingSalve ? 'Нанесение лечебной мази' : 'Перевязка бинтом';
      stateRef.current.callbacks.onHealChannelChange?.(
        HEAL_CHANNEL_SECONDS,
        HEAL_CHANNEL_SECONDS,
        label,
      );
    };

    const cancelBow = () => {
      if (!bowCharging) return;
      bowCharging = false;
      bowChargeTimer = 0;
      if (lastReportedBowCharge !== 0) {
        lastReportedBowCharge = 0;
        stateRef.current.callbacks.onBowChargeChange?.(0);
      }
    };

    const releaseBow = () => {
      if (!bowCharging) return;
      bowCharging = false;
      const charge = Math.min(1, bowChargeTimer / BOW_MAX_DRAW);
      bowChargeTimer = 0;
      if (lastReportedBowCharge !== 0) {
        lastReportedBowCharge = 0;
        stateRef.current.callbacks.onBowChargeChange?.(0);
      }
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        gameMode: gmNow,
        slots: curSlotsNow,
        selectedHotbar: hbNow,
        armor: curArmorNow,
        playerCritChance: critChanceNow,
        buffStats: curBuffs = DEFAULT_BUFF_STATS,
        callbacks: cbNow,
      } = stateRef.current;
      if (p || m || d || bw) return;
      const heldNow = curSlotsNow[hbNow];
      if (!heldNow || !isBowItem(heldNow.itemId)) return;
      if (charge < 0.08) return;
      const arrowRes = gmNow === 'creative' ? 'metal' : cbNow.onConsumeArrow?.();
      if (!arrowRes) {
        cbNow.onToast(
          'Нет стрел',
          'Скрафтите стрелы, чтобы стрелять из лука',
          'warning',
          ItemId.Arrow,
        );
        return;
      }
      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
      const hasDeathBracelet =
        curArmorNow?.magic?.itemId === ItemId.DeathBracelet ||
        curArmorNow?.magic2?.itemId === ItemId.DeathBracelet;
      const arrowDamageMult = 1 + curBuffs.damagePct;
      const arrowCritChance = critChanceNow + curBuffs.critChancePct;
      const arrowCritBonus = curBuffs.critDamagePct;
      const arrowInstaKill = curBuffs.instaKillChance;
      mobManager.shootPlayerArrow(
        aimOrig,
        _rayDir,
        charge,
        hasDeathBracelet,
        arrowRes === 'metal',
        Boolean(heldNow.poisonMod),
        arrowDamageMult,
        arrowCritChance,
        arrowCritBonus,
        arrowInstaKill,
      );
      if (curBuffs.doubleHitChance > 0 && Math.random() < curBuffs.doubleHitChance) {
        const secondDir = _rayDir.clone().applyAxisAngle(_up, (Math.random() - 0.5) * 0.04);
        mobManager.shootPlayerArrow(
          aimOrig,
          secondDir,
          charge,
          hasDeathBracelet,
          arrowRes === 'metal',
          Boolean(heldNow.poisonMod),
          arrowDamageMult,
          arrowCritChance,
          arrowCritBonus,
          arrowInstaKill,
        );
      }
      swingAnim = 0.45;
      if (gmNow === 'survival') {
        cbNow.onHungerSpend?.(0.1);
        cbNow.onUseActiveTool?.(1);
      }
    };

    let spearCharging = false;
    let spearChargeTimer = 0;
    let spearChargeMax = 3.0;
    let spearThrustAnim = 0;
    let lastReportedSpearCharge = 0;

    const cancelSpearCharge = () => {
      if (!spearCharging && lastReportedSpearCharge === 0) return;
      spearCharging = false;
      spearChargeTimer = 0;
      if (lastReportedSpearCharge !== 0) {
        lastReportedSpearCharge = 0;
        stateRef.current.callbacks.onSpearChargeChange?.(0, 0);
      }
    };

    const releaseSpearThrust = () => {
      if (!spearCharging) return;
      const chargeFrac = Math.max(0, Math.min(1, spearChargeTimer / Math.max(0.1, spearChargeMax)));
      spearCharging = false;
      spearChargeTimer = 0;
      if (lastReportedSpearCharge !== 0) {
        lastReportedSpearCharge = 0;
        stateRef.current.callbacks.onSpearChargeChange?.(0, 0);
      }

      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        isStunned: stunnedNow,
        gameMode: gmNow,
        difficulty: diffNow,
        slots: curSlotsNow,
        selectedHotbar: hbNow,
        armor: curArmorNow,
        playerCritChance: critChance,
        buffStats: curBuffs = DEFAULT_BUFF_STATS,
        callbacks: cbNow,
      } = stateRef.current;
      if (p || m || d || bw || stunnedNow) return;
      const heldNow = curSlotsNow[hbNow];
      if (!heldNow || !isSpearItem(heldNow.itemId)) return;
      if (attackCooldown > 0) return;

      const cdTotal = getWeaponCooldown(heldNow.itemId);
      attackCooldown = cdTotal;
      attackCooldownTotal = cdTotal;
      lastReportedCd = cdTotal;
      cbNow.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);

      spearThrustAnim = 1;
      swingAnim = 0.85;
      cleaveSign = -cleaveSign;

      const dmgMultiplier = (1 + chargeFrac) * (1 + curBuffs.damagePct);
      const thrustReach = 4.95;
      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);

      const pvpHit =
        stateRef.current.isMultiplayer && stateRef.current.friendlyFire
          ? remotePlayerManager.raycastPlayer(aimOrig, _rayDir, thrustReach)
          : null;
      const mobHit = mobManager.raycastMob(aimOrig, _rayDir, thrustReach);
      const scarecrowAim = scarecrowManager.raycastScarecrow(aimOrig, _rayDir, thrustReach);

      const heldDef = ITEMS[heldNow.itemId];
      const baseDmg = getEffectiveAttackDamage(heldNow);
      const isCreative = gmNow === 'creative';
      const isPassiveMode = isCreative || diffNow === 'adventure';
      const effCritChance = critChance + curBuffs.critChancePct;
      const critMult = 1.5 + curBuffs.critDamagePct;

      if (pvpHit && (!mobHit || pvpHit.distance <= mobHit.pos.distanceTo(aimOrig))) {
        const isCrit = Math.random() < effCritChance;
        const dmg = Number((baseDmg * dmgMultiplier * (isCrit ? critMult : 1)).toFixed(1));
        hitKick = Math.min(1.25, 0.55 + chargeFrac * 0.55 + (isCrit ? 0.25 : 0));
        soundEngine.playMeleeHit(isCrit || chargeFrac >= 0.75);
        cbNow.onHitMarker?.({
          damage: dmg,
          isCrit: isCrit || chargeFrac >= 0.9,
          nonce: Date.now() + Math.random(),
        });
        cbNow.onPvpHit?.(pvpHit.player.accountId, dmg, isCrit, _rayDir.x, _rayDir.z);
        if (!isCreative) {
          cbNow.onHungerSpend?.(0.14 + chargeFrac * 0.14);
          if (heldDef?.maxDurability) cbNow.onUseActiveTool?.();
        }
        return;
      }

      if (mobHit) {
        const hasDeathBracelet =
          curArmorNow?.magic?.itemId === ItemId.DeathBracelet ||
          curArmorNow?.magic2?.itemId === ItemId.DeathBracelet;
        const isBossTarget =
          mobHit.type === 'lich' ||
          mobHit.type === 'lich_hand' ||
          mobHit.type === 'king_crab' ||
          mobHit.type === 'goblin_mother' ||
          mobHit.type === 'giant_octopus';
        const deathProc =
          !isBossTarget &&
          ((hasDeathBracelet && Math.random() < 0.01) ||
            (curBuffs.instaKillChance > 0 && Math.random() < curBuffs.instaKillChance));
        const isCrit = deathProc || Math.random() < effCritChance;
        const dmg = deathProc
          ? Math.max(baseDmg * dmgMultiplier, Math.ceil(mobHit.hp + 100))
          : Number((baseDmg * dmgMultiplier * (isCrit ? critMult : 1)).toFixed(1));

        hitKick = Math.min(1.25, 0.55 + chargeFrac * 0.55 + (isCrit ? 0.25 : 0));
        let res = mobManager.damageMob(
          mobHit.id,
          dmg,
          playerPosRef.current,
          true,
          false,
          isPassiveMode,
          isCrit || chargeFrac >= 0.9,
          undefined,
          Boolean(heldNow.poisonMod),
        );
        let totalShownDmg = dmg;
        if (curBuffs.doubleHitChance > 0 && !res.killed && Math.random() < curBuffs.doubleHitChance) {
          const crit2 = Math.random() < effCritChance;
          const dmg2 = Number((baseDmg * dmgMultiplier * (crit2 ? critMult : 1)).toFixed(1));
          const res2 = mobManager.damageMob(
            mobHit.id,
            dmg2,
            playerPosRef.current,
            true,
            false,
            isPassiveMode,
            crit2,
            undefined,
            Boolean(heldNow.poisonMod),
          );
          totalShownDmg = Number((dmg + dmg2).toFixed(1));
          if (res2.killed) res = res2;
        }
        if (deathProc) {
          soundEngine.playDeathScytheProc();
          cbNow.onToast(
            hasDeathBracelet ? 'Браслет смерти сработал!' : 'Сработал точный укол!',
            `${mobHit.name} мгновенно повержен`,
            'craft',
            hasDeathBracelet ? ItemId.DeathBracelet : undefined,
          );
        } else {
          soundEngine.playMeleeHit(isCrit || chargeFrac >= 0.75);
        }
        cbNow.onHitMarker?.({
          damage: totalShownDmg,
          isCrit: isCrit || chargeFrac >= 0.9,
          nonce: Date.now() + Math.random(),
        });
        if (!isCreative) {
          cbNow.onHungerSpend?.(0.14 + chargeFrac * 0.14);
          if (heldDef?.maxDurability) cbNow.onUseActiveTool?.();
        }
        if (res.killed) {
          const finalDrops = res.drops.map((dr) => ({
            ...dr,
            count: dr.count + (curBuffs.luckPct > 0 && Math.random() < curBuffs.luckPct ? 1 : 0),
          }));
          for (const drop of finalDrops) {
            cbNow.onAddItem(drop.itemId, drop.count);
          }
          if (res.silver > 0) cbNow.onGainSilver?.(res.silver);
          const parts = finalDrops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
          if (res.silver > 0) parts.push(`Серебро +${res.silver}`);
          const summary = parts.length > 0 ? parts.join(', ') : 'Без добычи';
          cbNow.onToast(`Добыча: ${res.mobName}`, summary, 'info');
        }
        return;
      }

      if (scarecrowAim) {
        const isCrit = Math.random() < critChance;
        const dmg = Number((baseDmg * dmgMultiplier * (isCrit ? 1.5 : 1)).toFixed(1));
        hitKick = Math.min(1.2, 0.55 + chargeFrac * 0.5);
        scarecrowManager.triggerHit(scarecrowAim.scarecrow.id, _rayDir.x, _rayDir.z);
        if (stateRef.current.isMultiplayer) {
          cbNow.onLocalScarecrowHit?.(scarecrowAim.scarecrow.id, _rayDir.x, _rayDir.z);
        }
        emitSwingPoseNow(swingAnim);
        soundEngine.playMeleeHit(isCrit || chargeFrac >= 0.75);
        cbNow.onHitMarker?.({
          damage: dmg,
          isCrit: isCrit || chargeFrac >= 0.9,
          nonce: Date.now() + Math.random(),
        });
        return;
      }

      emitSwingPoseNow(swingAnim);
      soundEngine.playAttackSwing();
    };

    let miningKey = '';
    let miningElapsed = 0;
    let miningTickSoundTimer = 0;
    let cachedTreeKey = '';
    let cachedTreeData: ReturnType<VoxelWorld['detectStandingTree']> = null;
    let isLeftMouseDown = false;
    let proxCheckTimer = 0;

    // Building Hammer RMB hold vs tap tracking
    let rmbHeld = false;
    let rmbHoldTimer = 0;
    let rmbAimedBuilding: PlacedBuildingInfo | null = null;

    // Hold-E (Interact) state for Dynamite throw charge & C4 arm/disarm
    let dynamiteCharging = false;
    let dynamiteHoldTimer = 0;
    const DYNAMITE_MAX_HOLD = 5.0;
    let c4HoldingId: string | null = null;
    let c4HoldTimer = 0;
    const C4_HOLD_SECONDS = 3.0;
    let interactConsumedByTap = false;
    let prevMobileInteractHeld = false;
    let lastInteractHoldSig = '';

    const reportInteractHold = (
      hold: { label: string; progress: number; tone?: 'amber' | 'rose' | 'emerald' } | null,
    ) => {
      const sig = hold
        ? `${hold.label}|${hold.progress.toFixed(2)}|${hold.tone ?? 'amber'}`
        : '';
      if (sig === lastInteractHoldSig) return;
      lastInteractHoldSig = sig;
      stateRef.current.callbacks.onInteractHoldChange?.(hold);
    };

    const releaseDynamite = () => {
      if (!dynamiteCharging) return;
      dynamiteCharging = false;
      const charge = Math.max(0, Math.min(1, dynamiteHoldTimer / DYNAMITE_MAX_HOLD));
      dynamiteHoldTimer = 0;
      reportInteractHold(null);

      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        gameMode: gmNow,
        slots: curSlotsNow,
        offhand: curOffNow,
        selectedHotbar: hbNow,
        callbacks: cbNow,
      } = stateRef.current;
      if (p || m || d || bw) return;

      const dynSlotIdx =
        curSlotsNow[hbNow]?.itemId === ItemId.Dynamite
          ? hbNow
          : curOffNow?.itemId === ItemId.Dynamite
          ? -1
          : null;
      if (dynSlotIdx === null) return;

      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
      const startPos = aimOrig.clone().addScaledVector(_rayDir, 0.65);
      const dynMesh = buildHeldItemModel(ItemId.Dynamite);
      dynMesh.position.copy(startPos);
      scene.add(dynMesh);

      const throwSpeed = 8.0 + 22.0 * charge;
      const vel = _rayDir.clone().multiplyScalar(throwSpeed);
      vel.y += 2.6 + 2.4 * charge;
      activeDynamites.push({
        pos: startPos,
        vel,
        fuse: 2.0,
        mesh: dynMesh,
      });

      if (dynSlotIdx === -1) offhandSwingAnim = 0.85;
      else swingAnim = 0.85;
      soundEngine.playAttackSwing();

      if (gmNow === 'survival') {
        if (cbNow.onConsumeSlotItem) cbNow.onConsumeSlotItem(dynSlotIdx);
        else if (dynSlotIdx >= 0) cbNow.onConsumeHeldItem();
      }
    };

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code === 'KeyR' ||
          e.code === 'KeyF' ||
          e.code === 'KeyQ' ||
          e.code === 'KeyE' ||
          e.code === 'KeyC' ||
          e.code === 'Space')
      ) {
        e.preventDefault();
      }
      const wasDown = keys[e.code];
      keys[e.code] = true;

      const {
        gameMode: gm,
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        settings: curSettings,
        slots: curSlotsNow,
        offhand: curOffNow,
        selectedHotbar: hb,
        callbacks: cb,
      } = stateRef.current;
      if (p || m || d || bw || wasDown) return;

      const kb = curSettings.pcControls.keybindings;

      if (e.code === kb.interact) {
        if (performInteractAction()) {
          interactConsumedByTap = true;
          e.preventDefault();
          return;
        }
        if (
          curSlotsNow[hb]?.itemId === ItemId.Dynamite ||
          curOffNow?.itemId === ItemId.Dynamite
        ) {
          e.preventDefault();
        }
      }

      if (e.code === kb.camera || e.code === 'F5') {
        if (e.code === 'F5') e.preventDefault();
        cycleCameraMode();
        return;
      }

      if (e.code === kb.drop) {
        e.preventDefault();
        dropFromSlot(hb, e.ctrlKey || e.metaKey || e.shiftKey);
        return;
      }

      if (e.code === kb.swapOffhand) {
        e.preventDefault();
        cb.onSwapOffhand?.();
        return;
      }

      if (e.code === kb.ultimate) {
        e.preventDefault();
        triggerReinforcementUltimate();
        return;
      }

      if (e.code === kb.chat) {
        e.preventDefault();
        safeExitPointerLock();
        cb.onOpenChat?.();
        return;
      }

      if (
        curSettings.pcControls.toggleCrouch &&
        (e.code === kb.crouch ||
          (kb.crouch === 'KeyC' && (e.code === 'ControlLeft' || e.code === 'ControlRight')))
      ) {
        pcCrouchToggled = !pcCrouchToggled;
      }

      if (
        curSettings.pcControls.toggleSprint &&
        (e.code === kb.sprint || (kb.sprint === 'ShiftLeft' && e.code === 'ShiftRight'))
      ) {
        pcSprintToggled = !pcSprintToggled;
      }

      if (gm !== 'creative') return;

      if (e.code === kb.jump) {
        const now = performance.now();
        if (now - lastSpaceDownMs < 320) {
          isFlying = !isFlying;
          playerVelRef.current.y = 0;
          cb.onFlyingChange?.(isFlying);
          lastSpaceDownMs = 0;
        } else {
          lastSpaceDownMs = now;
        }
      } else if (e.code === kb.fly) {
        isFlying = !isFlying;
        playerVelRef.current.y = 0;
        cb.onFlyingChange?.(isFlying);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
      const kb = stateRef.current.settings.pcControls.keybindings;
      if (e.code === 'KeyC' && kb.crouch !== 'KeyC' && cameraMode !== 'first') {
        freeLookReturning = true;
      }
      if (e.code === kb.interact) {
        interactConsumedByTap = false;
        if (dynamiteCharging) {
          releaseDynamite();
        }
      }
    };
    const onWindowBlur = () => {
      for (const k in keys) keys[k] = false;
      freeLookReturning = false;
      camYaw = yaw;
      camPitch = pitch;
      isLeftMouseDown = false;
      dragLooking = false;
      rmbHeld = false;
      rmbAimedBuilding = null;
      pcCrouchToggled = false;
      pcSprintToggled = false;
      mobileSecHeld = false;
      mobileSecAimedBuilding = null;
      interactConsumedByTap = false;
      dynamiteCharging = false;
      dynamiteHoldTimer = 0;
      c4HoldingId = null;
      c4HoldTimer = 0;
      reportInteractHold(null);
      cancelBow();
      cancelHealChannel();
    };

    initPointerLockListeners();

    const onPointerLockChange = () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
      stateRef.current.callbacks.onLockChange(pointerLocked);
      if (!pointerLocked) {
        isLeftMouseDown = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const { isPaused: p, isModalOpen: m, isDead: d, isBuildWheelOpen: bw, settings: curSettings } =
        stateRef.current;
      if (p || m || d || bw) return;
      if (pointerLocked || dragLooking) {
        const sens = 0.0022 * curSettings.mouseSensitivity;
        const invY = curSettings.pcControls.invertMouseY ? -1 : 1;
        const freeLookHeld =
          Boolean(keys['KeyC']) &&
          curSettings.pcControls.keybindings.crouch !== 'KeyC' &&
          cameraMode !== 'first';
        if (freeLookHeld) {
          freeLookReturning = false;
          camYaw -= e.movementX * sens;
          camPitch -= e.movementY * sens * invY;
          camPitch = Math.max(-Math.PI / 2 + 0.04, Math.min(Math.PI / 2 - 0.04, camPitch));
        } else {
          yaw -= e.movementX * sens;
          pitch -= e.movementY * sens * invY;
          pitch = Math.max(-Math.PI / 2 + 0.04, Math.min(Math.PI / 2 - 0.04, pitch));
          freeLookReturning = false;
          camYaw = yaw;
          camPitch = pitch;
        }
      }
    };

    const performPrimaryClickAction = () => {
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        isStunned: stunnedNow,
        selectedBuildId: bId,
        slots: curSlots,
        selectedHotbar: hb,
        playerCritChance: critChance,
        callbacks: cb,
      } = stateRef.current;
      if (p || m || d || bw || stunnedNow) return;

      const held = curSlots[hb];

      // Building Hammer placement on LMB
      if (held?.itemId === ItemId.BuildingHammer) {
        swingAnim = 1;
        const opt = BUILDING_OPTIONS.find((o) => o.id === bId);
        if (!opt) return;
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const bHit = buildingManager.raycastBuilding(aimOrig, _rayDir, 6.5);
        const wHit = world.raycast(aimOrig, _rayDir, 6.5);
        let hitPt: THREE.Vector3 | null = null;
        if (bHit && (!wHit || bHit.distance < wHit.distance)) {
          hitPt = aimOrig.clone().addScaledVector(_rayDir, bHit.distance);
        } else if (wHit) {
          if (wHit.blockId === BlockId.SnowLayer) {
            hitPt = new THREE.Vector3(
              wHit.blockPos[0] + 0.5,
              wHit.blockPos[1],
              wHit.blockPos[2] + 0.5,
            );
          } else {
            hitPt = new THREE.Vector3(
              wHit.placePos[0] + 0.5,
              wHit.blockPos[1] + 1,
              wHit.placePos[2] + 0.5,
            );
          }
        }
        if (!hitPt) return;

        const placement = buildingManager.computePlacement(opt.kind, hitPt, yaw, bHit);
        if (!placement.valid) {
          cb.onToast(
            'Нельзя построить здесь',
            opt.kind === 'foundation'
              ? 'Место уже занято фундаментом'
              : opt.kind === 'wall' || opt.kind === 'door' || opt.kind === 'window'
              ? 'Стены ставятся только на фундамент, другую стену или плоскую крышу!'
              : 'Крыша должна примыкать к стенам, фундаменту или другой секции крыши!',
            'warning',
          );
          return;
        }

        if (stateRef.current.gameMode === 'survival' && !cb.onConsumeResources(opt.cost)) {
          cb.onToast('Не хватает ресурсов', opt.label, 'warning');
          return;
        }
        const placedBld = buildingManager.placeBuilding(opt.kind, opt.tier, hitPt, yaw, bHit);
        if (placedBld && opt.kind === 'foundation') {
          const baseX = Math.floor(placedBld.gx);
          const baseY = Math.floor(placedBld.gy);
          const baseZ = Math.floor(placedBld.gz);
          for (let ox = 0; ox <= 1; ox++) {
            for (let oz = 0; oz <= 1; oz++) {
              if (
                world.inBounds(baseX + ox, baseY, baseZ + oz) &&
                world.getBlock(baseX + ox, baseY, baseZ + oz) === BlockId.SnowLayer
              ) {
                world.setBlock(baseX + ox, baseY, baseZ + oz, BlockId.Air);
              }
            }
          }
        }
        soundEngine.playBlockPlace();
        if (placedBld && stateRef.current.isMultiplayer) {
          cb.onLocalBuildingPlace?.({
            id: placedBld.id,
            kind: placedBld.kind,
            tier: placedBld.tier,
            gx: placedBld.gx,
            gy: placedBld.gy,
            gz: placedBld.gz,
            rotY: placedBld.rotY,
            wx: placedBld.mesh.position.x,
            wz: placedBld.mesh.position.z,
            isOpen: Boolean(placedBld.isOpen),
            hp: placedBld.hp,
            maxHp: placedBld.maxHp,
          });
        }
        if (stateRef.current.gameMode === 'survival') {
          cb.onHungerSpend?.(0.18);
        }
        return;
      }

      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
      const pvpHit =
        stateRef.current.isMultiplayer && stateRef.current.friendlyFire
          ? remotePlayerManager.raycastPlayer(aimOrig, _rayDir, 4.2)
          : null;
      const mobHit = mobManager.raycastMob(aimOrig, _rayDir, 4.2);
      if (pvpHit && (!mobHit || pvpHit.distance <= mobHit.pos.distanceTo(aimOrig))) {
        if (attackCooldown > 0) return;
        const cdTotal = getWeaponCooldown(held?.itemId ?? null);
        attackCooldown = cdTotal;
        attackCooldownTotal = cdTotal;
        lastReportedCd = cdTotal;
        cb.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);

        swingAnim = 1;
        cleaveSign = -cleaveSign;

        const isCreative = stateRef.current.gameMode === 'creative';
        const curBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
        const heldDef = held ? ITEMS[held.itemId] : null;
        const baseDmg = Number((getEffectiveAttackDamage(held) * (1 + curBuffs.damagePct)).toFixed(2));
        const effCritChance = critChance + curBuffs.critChancePct;
        const critMult = 1.5 + curBuffs.critDamagePct;
        const isCrit = Math.random() < effCritChance;
        const dmg = isCrit ? Number((baseDmg * critMult).toFixed(1)) : Number(baseDmg.toFixed(1));
        hitKick = isCrit ? 1.0 : 0.6;
        soundEngine.playMeleeHit(isCrit);
        cb.onHitMarker?.({
          damage: dmg,
          isCrit,
          nonce: Date.now() + Math.random(),
        });
        cb.onPvpHit?.(pvpHit.player.accountId, dmg, isCrit, _rayDir.x, _rayDir.z);
        if (!isCreative) {
          cb.onHungerSpend?.(0.14);
          if (heldDef?.maxDurability) {
            cb.onUseActiveTool?.();
          }
        }
        return;
      }
      if (mobHit) {
        if (attackCooldown > 0) return;
        const cdTotal = getWeaponCooldown(held?.itemId ?? null);
        attackCooldown = cdTotal;
        attackCooldownTotal = cdTotal;
        lastReportedCd = cdTotal;
        cb.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);

        swingAnim = 1;
        emitSwingPoseNow(1);
        cleaveSign = -cleaveSign;

        const isCreative = stateRef.current.gameMode === 'creative';
        const isPassiveMode = isCreative || stateRef.current.difficulty === 'adventure';
        const curBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
        const heldDef = held ? ITEMS[held.itemId] : null;
        const baseDmg = Number((getEffectiveAttackDamage(held) * (1 + curBuffs.damagePct)).toFixed(2));
        const effCritChance = critChance + curBuffs.critChancePct;
        const critMult = 1.5 + curBuffs.critDamagePct;
        const hasDeathBracelet =
          stateRef.current.armor?.magic?.itemId === ItemId.DeathBracelet ||
          stateRef.current.armor?.magic2?.itemId === ItemId.DeathBracelet;
        const isBossTarget =
          mobHit.type === 'lich' ||
          mobHit.type === 'lich_hand' ||
          mobHit.type === 'king_crab' ||
          mobHit.type === 'goblin_mother' ||
          mobHit.type === 'giant_octopus';
        const deathProc =
          !isBossTarget &&
          ((hasDeathBracelet && Math.random() < 0.01) ||
            (curBuffs.instaKillChance > 0 && Math.random() < curBuffs.instaKillChance));
        const isCrit = deathProc || Math.random() < effCritChance;
        const dmg = deathProc
          ? Math.max(baseDmg, Math.ceil(mobHit.hp + 100))
          : isCrit
          ? Number((baseDmg * critMult).toFixed(1))
          : Number(baseDmg.toFixed(1));

        hitKick = isCrit ? 1.0 : 0.6;
        let res = mobManager.damageMob(
          mobHit.id,
          dmg,
          playerPosRef.current,
          true,
          false,
          isPassiveMode,
          isCrit,
          undefined,
          Boolean(held?.poisonMod),
        );
        let totalShownDmg = dmg;
        if (curBuffs.doubleHitChance > 0 && !res.killed && Math.random() < curBuffs.doubleHitChance) {
          const crit2 = Math.random() < effCritChance;
          const dmg2 = crit2 ? Number((baseDmg * critMult).toFixed(1)) : Number(baseDmg.toFixed(1));
          const res2 = mobManager.damageMob(
            mobHit.id,
            dmg2,
            playerPosRef.current,
            true,
            false,
            isPassiveMode,
            crit2,
            undefined,
            Boolean(held?.poisonMod),
          );
          totalShownDmg = Number((dmg + dmg2).toFixed(1));
          if (res2.killed) res = res2;
        }
        if (deathProc) {
          soundEngine.playDeathScytheProc();
          cb.onToast(
            hasDeathBracelet ? 'Браслет смерти сработал!' : 'Сработал точный укол!',
            `${mobHit.name} мгновенно повержен`,
            'craft',
            hasDeathBracelet ? ItemId.DeathBracelet : undefined,
          );
        } else {
          soundEngine.playMeleeHit(isCrit);
        }
        cb.onHitMarker?.({
          damage: totalShownDmg,
          isCrit,
          nonce: Date.now() + Math.random(),
        });

        if (!isCreative) {
          cb.onHungerSpend?.(0.14);
          if (heldDef?.maxDurability) {
            cb.onUseActiveTool?.();
          }
        }
        if (res.killed) {
          const finalDrops = res.drops.map((dr) => ({
            ...dr,
            count: dr.count + (curBuffs.luckPct > 0 && Math.random() < curBuffs.luckPct ? 1 : 0),
          }));
          for (const drop of finalDrops) {
            cb.onAddItem(drop.itemId, drop.count);
          }
          if (res.silver > 0) cb.onGainSilver?.(res.silver);
          const parts = finalDrops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
          if (res.silver > 0) parts.push(`Серебро +${res.silver}`);
          const summary = parts.length > 0 ? parts.join(', ') : 'Без добычи';
          cb.onToast(`Добыча: ${res.mobName}`, summary, 'info');
        }
        return;
      }

      const blockAim = world.raycast(aimOrig, _rayDir, 5.5);
      const stationAim = stationManager.raycastStation(aimOrig, _rayDir, 5.5);
      const structAim = settlementManager.raycastStructure(aimOrig, _rayDir, 5.2);
      const scarecrowAim = scarecrowManager.raycastScarecrow(aimOrig, _rayDir, 4.8);
      const bAim = buildingManager.raycastBuilding(aimOrig, _rayDir, 5.0);
      const solidBAimPrim =
        bAim && !(bAim.piece.kind === 'door' && bAim.piece.isOpen) ? bAim : null;
      if (
        scarecrowAim &&
        (!blockAim || scarecrowAim.distance <= blockAim.distance + 0.05) &&
        (!stationAim || scarecrowAim.distance <= stationAim.distance + 0.04) &&
        (!structAim || scarecrowAim.distance <= structAim.distance + 0.04) &&
        (!solidBAimPrim || scarecrowAim.distance <= solidBAimPrim.distance + 0.04)
      ) {
        if (attackCooldown > 0) return;
        const cdTotal = getWeaponCooldown(held?.itemId ?? null);
        attackCooldown = cdTotal;
        attackCooldownTotal = cdTotal;
        lastReportedCd = cdTotal;
        cb.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);

        swingAnim = 1;
        emitSwingPoseNow(1);
        cleaveSign = -cleaveSign;

        const curBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
        const baseDmg = Number((getEffectiveAttackDamage(held) * (1 + curBuffs.damagePct)).toFixed(2));
        const isCrit = Math.random() < (critChance + curBuffs.critChancePct);
        const dmg = isCrit ? Number((baseDmg * (1.5 + curBuffs.critDamagePct)).toFixed(1)) : Number(baseDmg.toFixed(1));
        hitKick = isCrit ? 1.0 : 0.6;
        scarecrowManager.triggerHit(scarecrowAim.scarecrow.id, _rayDir.x, _rayDir.z);
        if (stateRef.current.isMultiplayer) {
          cb.onLocalScarecrowHit?.(scarecrowAim.scarecrow.id, _rayDir.x, _rayDir.z);
        }
        soundEngine.playMeleeHit(isCrit);
        cb.onHitMarker?.({
          damage: dmg,
          isCrit,
          nonce: Date.now() + Math.random(),
        });
        return;
      }

      if (!blockAim && !stationAim && !structAim) {
        if (attackCooldown > 0) return;
        const cdTotal = getWeaponCooldown(held?.itemId ?? null);
        attackCooldown = cdTotal;
        attackCooldownTotal = cdTotal;
        lastReportedCd = cdTotal;
        cb.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);
        swingAnim = 1;
        emitSwingPoseNow(1);
        cleaveSign = -cleaveSign;
        soundEngine.playAttackSwing();
      } else {
        swingAnim = 0.7;
        emitSwingPoseNow(0.7);
      }
    };

    const performInteractAction = (): boolean => {
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        furnaces: furnMap,
        callbacks: cb,
      } = stateRef.current;
      if (p || m || d) return false;

      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);

      const mobHit = mobManager.raycastMob(aimOrig, _rayDir, 4.5);
      const bHit = buildingManager.raycastBuilding(aimOrig, _rayDir, 5.5);
      const sHit = stationManager.raycastStation(aimOrig, _rayDir, 5.5);
      const signHit = signManager.raycastSign(aimOrig, _rayDir, 5.5);
      const hit = world.raycast(aimOrig, _rayDir, 5.5);

      const solidBuildingHit =
        bHit && !(bHit.piece.kind === 'door' && bHit.piece.isOpen) ? bHit : null;

      if (mobHit && mobHit.type === 'prospector_goblin') {
        const mobDist = mobHit.pos.distanceTo(aimOrig);
        const minObstacle = Math.min(
          solidBuildingHit ? solidBuildingHit.distance : Infinity,
          sHit ? sHit.distance : Infinity,
          signHit ? signHit.distance : Infinity,
          hit ? hit.distance : Infinity,
        );
        if (mobDist <= minObstacle + 0.35) {
          if (mobHit.provoked) {
            cb.onToast(
              'Гоблин-старатель враждебен',
              'После нападения он отказывается торговать',
              'warning',
            );
          } else {
            const traderState = mobManager.getProspectorTraderState(mobHit.id);
            if (traderState) {
              soundEngine.playContainerOpen('trader');
              safeExitPointerLock();
              cb.onOpenTrader?.({ mobId: mobHit.id, ...traderState });
            }
          }
          return true;
        }
      }

      if (mobHit && mobHit.type === 'camel') {
        const mobDist = mobHit.pos.distanceTo(aimOrig);
        const minObstacle = Math.min(
          solidBuildingHit ? solidBuildingHit.distance : Infinity,
          sHit ? sHit.distance : Infinity,
          signHit ? signHit.distance : Infinity,
          hit ? hit.distance : Infinity,
        );
        if (mobDist <= minObstacle + 0.35) {
          const { slots: curSlotsNow, selectedHotbar: hbNow, gameMode: gmNow } = stateRef.current;
          const heldNow = curSlotsNow[hbNow];
          const res = mobManager.tryFeedOrInteractCamel(mobHit.id, heldNow?.itemId ?? null);
          if (res.outcome === 'need_berries') {
            cb.onToast(
              'Дикий верблюд',
              'Возьмите в руку Дикие ягоды или Ежевику, чтобы приручить верблюда',
              'info',
              ItemId.WildBerries,
            );
            return true;
          }
          if (res.consumeOne && gmNow === 'survival') {
            if (cb.onConsumeSlotItem) cb.onConsumeSlotItem(hbNow);
            else cb.onConsumeHeldItem();
          }
          if (res.outcome === 'tamed') {
            soundEngine.playBerryPick();
            swingAnim = 0.7;
            cb.onToast(
              'Верблюд приручён!',
              'Нажмите [E] без ягод, чтобы открыть седло и рюкзаки',
              'craft',
            );
            return true;
          }
          if (res.outcome === 'fed') {
            soundEngine.playEat(false);
            swingAnim = 0.65;
            cb.onToast('Верблюд накормлен', 'Здоровье и сытость восстановлены', 'info');
            return true;
          }
          if (res.outcome === 'open_ui' && res.camel) {
            soundEngine.playChestOpen(true);
            safeExitPointerLock();
            cb.onOpenCamel?.(res.camel);
            return true;
          }
        }
      }

      const slumHit = settlementManager.raycastSlumInteract(aimOrig, _rayDir, 5.0);
      if (
        slumHit &&
        (!solidBuildingHit || slumHit.distance <= solidBuildingHit.distance + 0.04) &&
        (!sHit || slumHit.distance <= sHit.distance + 0.04) &&
        (!signHit || slumHit.distance <= signHit.distance + 0.04) &&
        (!hit || slumHit.distance <= hit.distance + 0.04)
      ) {
        if (slumHit.kind === 'slum_door') {
          const res = settlementManager.toggleSlumDoor(slumHit.id);
          if (res) {
            soundEngine.playDoorToggle(res.isOpen);
            swingAnim = 0.6;
            if (res.isOpen) {
              const activated = mobManager.activateGoblinMotherByTown(res.townId);
              if (activated) {
                cb.onToast(
                  'Мать Гоблинов пробудилась!',
                  'Она защищает свою резиденцию в Трущобах гоблинов!',
                  'warning',
                );
              }
            }
          }
          return true;
        }
        if (slumHit.kind === 'slum_chest') {
          soundEngine.playChestOpen(true);
          safeExitPointerLock();
          cb.onOpenSlumChest?.(slumHit.id, slumHit.lootSeed);
          return true;
        }
        if (slumHit.kind === 'rt_chest') {
          soundEngine.playChestOpen(true);
          safeExitPointerLock();
          cb.onOpenRtChest?.(slumHit.id, slumHit.lootSeed);
          return true;
        }
        if (slumHit.kind === 'minecart') {
          soundEngine.playChestOpen(true);
          safeExitPointerLock();
          cb.onOpenMinecart?.(slumHit.id, slumHit.lootSeed);
          return true;
        }
      }

      if (settlementManager.pickupSackByRay(aimOrig, _rayDir, 4.5)) {
        cb.onAddItem(ItemId.ResourceSack, 1);
        soundEngine.playBerryPick();
        swingAnim = 0.65;
        cb.onToast(
          'Найден мешок с ресурсами',
          'Откройте его на ЛКМ в инвентаре',
          'craft',
          ItemId.ResourceSack,
        );
        return true;
      }

      const bTorchHit = buildingManager.raycastBuildingTorch(aimOrig, _rayDir, 5.5);
      if (
        bTorchHit &&
        bTorchHit.torch.isOilLamp &&
        (!solidBuildingHit || bTorchHit.distance <= solidBuildingHit.distance + 0.08) &&
        (!sHit || bTorchHit.distance <= sHit.distance + 0.04) &&
        (!signHit || bTorchHit.distance <= signHit.distance + 0.04) &&
        (!hit || bTorchHit.distance <= hit.distance + 0.04)
      ) {
        const nowLit = buildingManager.toggleBuildingOilLamp(bTorchHit.torch.id);
        if (nowLit !== null) {
          soundEngine.playUiClick();
          swingAnim = 0.55;
          cb.onToast(
            'Масляная лампа',
            nowLit ? 'Лампа зажжена' : 'Лампа потушена',
            'info',
            ItemId.OilLamp,
          );
          return true;
        }
      }

      if (
        bHit &&
        bHit.piece.kind === 'door' &&
        (!sHit || bHit.distance <= sHit.distance) &&
        (!signHit || bHit.distance <= signHit.distance) &&
        (!hit || bHit.distance <= hit.distance)
      ) {
        const nextOpen = !bHit.piece.isOpen;
        const toggled = buildingManager.toggleDoor(bHit.piece.id);
        soundEngine.playDoorToggle(nextOpen);
        if (toggled && stateRef.current.isMultiplayer) {
          cb.onLocalBuildingUpdate?.({
            id: toggled.id,
            kind: toggled.kind,
            tier: toggled.tier,
            gx: toggled.gx,
            gy: toggled.gy,
            gz: toggled.gz,
            rotY: toggled.rotY,
            wx: toggled.mesh.position.x,
            wz: toggled.mesh.position.z,
            isOpen: Boolean(toggled.isOpen),
            hp: toggled.hp,
            maxHp: toggled.maxHp,
          });
        }
        return true;
      }

      if (
        signHit &&
        (!solidBuildingHit || signHit.distance <= solidBuildingHit.distance + 0.04) &&
        (!sHit || signHit.distance <= sHit.distance) &&
        (!hit || signHit.distance <= hit.distance)
      ) {
        soundEngine.playUiClick();
        safeExitPointerLock();
        cb.onOpenSign?.(signHit.sign.id, signHit.sign.text);
        return true;
      }

      if (
        sHit &&
        (!solidBuildingHit || sHit.distance <= solidBuildingHit.distance + 0.04) &&
        (!hit || sHit.distance <= hit.distance)
      ) {
        const st = sHit.station;
        if (st.kind === 'workbench') {
          soundEngine.playContainerOpen('workbench');
          safeExitPointerLock();
          cb.onProximityChange(true, stationManager.hasStationNear(playerPosRef.current, 4.6, ['furnace', 'improved_furnace']));
          cb.onOpenWorkbench();
          return true;
        }
        if (st.kind === 'smithing_table') {
          soundEngine.playContainerOpen('smithing');
          safeExitPointerLock();
          cb.onOpenSmithing();
          return true;
        }
        if (st.kind === 'furnace' || st.kind === 'improved_furnace') {
          let furn = furnMap.get(st.id);
          if (!furn) {
            furn = {
              key: st.id,
              isImproved: st.kind === 'improved_furnace',
              inputItem: null,
              inputCount: 0,
              fuelItem: null,
              fuelCount: 0,
              outputItem: null,
              outputCount: 0,
              burnRemaining: 0,
              burnTotal: 1,
              smeltProgress: 0,
              smeltTotal: 4,
            };
            furnMap.set(st.id, furn);
          }
          soundEngine.playContainerOpen('furnace');
          safeExitPointerLock();
          cb.onOpenFurnace(furn);
          return true;
        }
        if (st.kind === 'grinder') {
          const gMap = stateRef.current.grindersMap;
          let g = gMap?.get(st.id);
          if (!g) {
            g = {
              id: st.id,
              inputCount: 0,
              outputCount: 0,
              cutterDurability: 0,
              cutterMaxDurability: 150,
              progress: 0,
              totalSeconds: 4,
            };
            gMap?.set(st.id, g);
          }
          soundEngine.playContainerOpen('workbench');
          safeExitPointerLock();
          cb.onOpenGrinder?.({ ...g });
          return true;
        }
        if (st.kind === 'chest') {
          soundEngine.playChestOpen(true);
          safeExitPointerLock();
          cb.onOpenChest(st.id);
          return true;
        }
        if (st.kind === 'totem') {
          soundEngine.playContainerOpen('totem');
          safeExitPointerLock();
          cb.onOpenTotem?.(st.id);
          return true;
        }
      }

      if (mobManager.scoopInkPuddleAt(aimOrig, _rayDir, 4.6)) {
        cb.onAddItem(ItemId.InkFlask, 1);
        swingAnim = 0.65;
        cb.onToast(
          'Собраны чернила',
          'Получена Чернильная склянка ×1',
          'craft',
          ItemId.InkFlask,
        );
        return true;
      }

      if (hit && (!solidBuildingHit || hit.distance <= solidBuildingHit.distance + 0.04)) {
        const [bx, by, bz] = hit.blockPos;
        if (hit.blockId === BlockId.OilLamp) {
          const nowLit = world.toggleOilLampLit(bx, by, bz);
          if (nowLit !== null) {
            soundEngine.playUiClick();
            swingAnim = 0.55;
            cb.onToast(
              'Масляная лампа',
              nowLit ? 'Лампа зажжена' : 'Лампа потушена',
              'info',
              ItemId.OilLamp,
            );
          }
          return true;
        }
        if (hit.blockId === BlockId.BerryBushRipe) {
          const berries = world.harvestBerryBush(bx, by, bz);
          if (berries > 0) {
            cb.onAddItem(ItemId.WildBerries, berries);
            soundEngine.playBerryPick();
            swingAnim = 0.65;
            cb.onToast(
              'Собраны дикие ягоды',
              `+${berries} шт. Куст созреет снова через ~1 мин.`,
              'info',
              ItemId.WildBerries,
            );
          }
          return true;
        }
        if (hit.blockId === BlockId.BlackberryBushRipe) {
          const berries = world.harvestBlackberryBush(bx, by, bz);
          if (berries > 0) {
            cb.onAddItem(ItemId.Blackberry, berries);
            soundEngine.playBerryPick();
            swingAnim = 0.65;
            cb.onToast(
              'Собрана колючая ежевика',
              `+${berries} шт. Куст созреет снова через ~1 мин.`,
              'info',
              ItemId.Blackberry,
            );
          }
          return true;
        }
        if (hit.blockId === BlockId.AloeBush) {
          const resin = world.harvestAloeBush(bx, by, bz);
          if (resin > 0) {
            cb.onAddItem(ItemId.AloeResin, resin);
            soundEngine.playBerryPick();
            swingAnim = 0.65;
            cb.onToast(
              'Собрано алоэ',
              `Смола алоэ ×${resin}`,
              'craft',
              ItemId.AloeResin,
            );
          }
          return true;
        }
        if (hit.blockId === BlockId.CrabAltarClaw) {
          const altarKey = `crab:${bx},${by},${bz}`;
          if (world.isAltarSpent(altarKey)) {
            cb.onToast(
              'Клешня иссякла',
              'На этом алтаре Король крабов уже был призван',
              'warning',
            );
          } else {
            mobManager.spawnKingCrabBoss(new THREE.Vector3(bx + 0.5, by + 0.8, bz + 0.5));
            world.markAltarSpent(altarKey);
            cb.onAltarRitualComplete?.(altarKey);
            damageShake = Math.max(damageShake, 0.36);
            soundEngine.playArcaneExplosion();
            cb.onToast(
              'Босс пробуждён: Королевский краб!',
              'Остерегайтесь клешней, водоворотов и водяных шаров!',
              'warning',
            );
          }
          return true;
        }
        if (hit.blockId === BlockId.Workbench) {
          soundEngine.playContainerOpen('workbench');
          safeExitPointerLock();
          cb.onProximityChange(true, stationManager.hasStationNear(playerPosRef.current, 4.6, ['furnace', 'improved_furnace']));
          cb.onOpenWorkbench();
          return true;
        }
        if (hit.blockId === BlockId.SmithingTable) {
          soundEngine.playContainerOpen('smithing');
          safeExitPointerLock();
          cb.onOpenSmithing();
          return true;
        }
        if (hit.blockId === BlockId.Altar) {
          soundEngine.playContainerOpen('altar');
          safeExitPointerLock();
          cb.onOpenAltar(`${bx},${by},${bz}`);
          return true;
        }
        if (
          hit.blockId === BlockId.Furnace ||
          hit.blockId === BlockId.ImprovedFurnace
        ) {
          const key = `${bx},${by},${bz}`;
          let furn = furnMap.get(key);
          if (!furn) {
            furn = {
              key,
              isImproved: hit.blockId === BlockId.ImprovedFurnace,
              inputItem: null,
              inputCount: 0,
              fuelItem: null,
              fuelCount: 0,
              outputItem: null,
              outputCount: 0,
              burnRemaining: 0,
              burnTotal: 1,
              smeltProgress: 0,
              smeltTotal: 4,
            };
            furnMap.set(key, furn);
          }
          soundEngine.playContainerOpen('furnace');
          safeExitPointerLock();
          cb.onOpenFurnace(furn);
          return true;
        }
        if (hit.blockId === BlockId.Chest) {
          soundEngine.playChestOpen(true);
          safeExitPointerLock();
          cb.onOpenShipChest?.(
            `shipchest:${bx},${by},${bz}`,
            computeSunkenShipLootSeed(bx, by, bz, stateRef.current.worldSeed),
          );
          return true;
        }
      }
      if (mountedCamelIdLocal) {
        setMountedCamel(null);
        return true;
      }
      return false;
    };

    const performSecondaryClickAction = (
      actionSlotIdx: number,
      actionSlot: InventorySlot,
    ) => {
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        furnaces: furnMap,
        callbacks: cb,
      } = stateRef.current;
      if (p || m || d) return;

      getPlayerAimDir(_rayDir);
      const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);

      const bHit = buildingManager.raycastBuilding(aimOrig, _rayDir, 5.5);
      const sHit = stationManager.raycastStation(aimOrig, _rayDir, 5.5);
      const signHit = signManager.raycastSign(aimOrig, _rayDir, 5.5);
      const scarecrowHit = scarecrowManager.raycastScarecrow(aimOrig, _rayDir, 5.5);
      const hit = world.raycast(aimOrig, _rayDir, 5.5);

      const overlapsAnyConstruction = (
        minX: number,
        minY: number,
        minZ: number,
        maxX: number,
        maxY: number,
        maxZ: number,
      ): boolean =>
        stationManager.overlapsBox(minX, minY, minZ, maxX, maxY, maxZ, 0.02) ||
        signManager.overlapsBox(minX, minY, minZ, maxX, maxY, maxZ, 0.02) ||
        scarecrowManager.overlapsBox(minX, minY, minZ, maxX, maxY, maxZ, 0.02);

      const solidBuildingHit =
        bHit && !(bHit.piece.kind === 'door' && bHit.piece.isOpen) ? bHit : null;

      const held = actionSlot;
      const def = ITEMS[held.itemId];
      const consumeUsedItem = () => {
        if (cb.onConsumeSlotItem) cb.onConsumeSlotItem(actionSlotIdx);
        else if (actionSlotIdx >= 0) cb.onConsumeHeldItem();
      };
      const triggerHandSwing = (amp = 0.7) => {
        if (actionSlotIdx === -1) offhandSwingAnim = amp;
        else {
          swingAnim = amp;
          emitSwingPoseNow(amp);
        }
      };

      // Open Book (ПКМ)
      if (held.itemId === ItemId.Book) {
        soundEngine.playUiClick();
        safeExitPointerLock();
        cb.onOpenBook?.(actionSlotIdx);
        return;
      }

      // Heat Cream (ПКМ): +10°C heat threshold for 4 minutes
      if (held.itemId === ItemId.HeatCream) {
        triggerHandSwing(0.75);
        soundEngine.playEat(false);
        cb.onConsumeHeatCream?.(actionSlotIdx);
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
        }
        return;
      }

      // Throwing Ink Flask (ПКМ)
      if (held.itemId === ItemId.InkFlask) {
        mobManager.throwInkFlask(aimOrig, _rayDir, true);
        triggerHandSwing(0.85);
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
        }
        return;
      }

      // Placing Sign (ПКМ)
      if (held.itemId === ItemId.Sign) {
        const signPlacement = signManager.computePlacement(
          aimOrig,
          _rayDir,
          world,
          buildingManager,
          yaw,
        );
        if (!signPlacement || !signPlacement.valid) return;
        {
          const sgMinY = signPlacement.isWall
            ? signPlacement.y - 0.24
            : signPlacement.isHanging
            ? signPlacement.y - 0.85
            : signPlacement.y + 0.02;
          const sgMaxY = signPlacement.isWall
            ? signPlacement.y + 0.24
            : signPlacement.isHanging
            ? signPlacement.y - 0.02
            : signPlacement.y + 0.96;
          const sgHw = signPlacement.isWall ? 0.32 : 0.42;
          if (
            stationManager.overlapsBox(
              signPlacement.x - sgHw,
              sgMinY,
              signPlacement.z - sgHw,
              signPlacement.x + sgHw,
              sgMaxY,
              signPlacement.z + sgHw,
              0.02,
            ) ||
            signManager.overlapsBox(
              signPlacement.x - sgHw,
              sgMinY,
              signPlacement.z - sgHw,
              signPlacement.x + sgHw,
              sgMaxY,
              signPlacement.z + sgHw,
              0.02,
            ) ||
            scarecrowManager.overlapsBox(
              signPlacement.x - sgHw,
              sgMinY,
              signPlacement.z - sgHw,
              signPlacement.x + sgHw,
              sgMaxY,
              signPlacement.z + sgHw,
              0.02,
            )
          ) {
            return;
          }
        }
        const placedSign = signManager.placeSign(signPlacement, 'Табличка');
        const sgx = Math.floor(placedSign.x);
        const sgy = Math.floor(placedSign.y);
        const sgz = Math.floor(placedSign.z);
        if (!placedSign.isWall && world.inBounds(sgx, sgy, sgz) && world.getBlock(sgx, sgy, sgz) === BlockId.SnowLayer) {
          world.setBlock(sgx, sgy, sgz, BlockId.Air);
        }
        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.isMultiplayer) {
          cb.onLocalSignUpdate?.({
            id: placedSign.id,
            x: placedSign.x,
            y: placedSign.y,
            z: placedSign.z,
            rotY: placedSign.rotY,
            isWall: placedSign.isWall,
            isHanging: Boolean(placedSign.isHanging),
            text: placedSign.text,
          });
        }
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
          cb.onHungerSpend?.(0.06);
        }
        safeExitPointerLock();
        cb.onOpenSign?.(placedSign.id, placedSign.text);
        return;
      }

      // Placing C4 Explosive on player buildings (ПКМ)
      if (held.itemId === ItemId.C4) {
        if (
          bHit &&
          (!hit || bHit.distance <= hit.distance + 0.05) &&
          (!sHit || bHit.distance <= sHit.distance + 0.05)
        ) {
          const placedC4 = buildingManager.placeC4(bHit.piece.id, bHit.point, bHit.normal);
          if (placedC4) {
            soundEngine.playBlockPlace();
            triggerHandSwing(0.7);
            if (stateRef.current.gameMode === 'survival') {
              consumeUsedItem();
              cb.onHungerSpend?.(0.06);
            }
            cb.onToast(
              'C4 закреплена',
              'Наведитесь и зажмите [E] на 3с для активации',
              'info',
              ItemId.C4,
            );
          }
        } else {
          cb.onToast(
            'C4 крепится только на постройки',
            'Наведите прицел на стену, дверь, крышу или фундамент',
            'warning',
            ItemId.C4,
          );
        }
        return;
      }

      // Throwing Poison / Infected Flask (ПКМ)
      if (held.itemId === ItemId.PoisonFlask || held.itemId === ItemId.InfectedFlask) {
        const flaskKind = held.itemId === ItemId.InfectedFlask ? 'infected' : 'poison';
        const bottleMesh = buildHeldItemModel(held.itemId);
        const startPos = aimOrig.clone().addScaledVector(_rayDir, 0.65);
        bottleMesh.position.copy(startPos);
        scene.add(bottleMesh);

        const vel = _rayDir.clone().multiplyScalar(15.5);
        vel.y += 3.2;
        poisonFlasks.push({
          kind: flaskKind,
          pos: startPos,
          vel,
          life: 4.0,
          mesh: bottleMesh,
        });
        triggerHandSwing(0.85);
        soundEngine.playAttackSwing();
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
        }
        return;
      }

      // Water Buckets (Wooden 1 block / Iron 2 blocks): scoop from source water or pour water
      if (def.toolKind === 'bucket') {
        const stored = held.waterStored ?? 0;
        const cap = held.waterCapacity ?? 1;
        if (stored < cap) {
          const wHit = world.raycast(aimOrig, _rayDir, 5.5, true);
          if (wHit && wHit.blockId === BlockId.Water) {
            const [wx, wy, wz] = wHit.blockPos;
            if (world.scoopWaterSource(wx, wy, wz)) {
              cb.onBucketUpdate(actionSlotIdx, stored + 1);
              soundEngine.playBucketFill(true);
              triggerHandSwing(0.7);
              return;
            }
          }
        }
        if (stored > 0 && hit) {
          const nearestObjDist = Math.min(
            sHit ? sHit.distance : Infinity,
            signHit ? signHit.distance : Infinity,
            scarecrowHit ? scarecrowHit.distance : Infinity,
          );
          if (nearestObjDist < hit.distance - 0.02) return;
          const [px, py, pz] = hit.placePos;
          if (overlapsAnyConstruction(px, py, pz, px + 1, py + 1, pz + 1)) return;
          if (world.placeWaterSource(px, py, pz)) {
            cb.onBucketUpdate(actionSlotIdx, stored - 1);
            soundEngine.playBucketFill(false);
            triggerHandSwing(0.7);
            return;
          }
        }
        return;
      }

      // Hoe: till Dirt/Turf on RMB (including through thin SnowLayer)
      if (def.toolKind === 'hoe') {
        if (hit && (!solidBuildingHit || hit.distance <= solidBuildingHit.distance + 0.04)) {
          const [bx, by, bz] = hit.blockPos;
          const tilled =
            world.tillSoil(bx, by, bz) ||
            (hit.blockId === BlockId.SnowLayer && world.tillSoil(bx, by - 1, bz));
          if (tilled) {
            soundEngine.playBlockPlace();
            triggerHandSwing(0.75);
            if (stateRef.current.gameMode === 'survival') {
              cb.onUseActiveTool?.(1, actionSlotIdx);
              cb.onHungerSpend?.(0.06);
            }
          }
        }
        return;
      }

      // Wheat Seeds: plant on wet tilled soil on RMB (including through thin SnowLayer)
      if (held.itemId === ItemId.WheatSeeds) {
        if (hit && (!solidBuildingHit || hit.distance <= solidBuildingHit.distance + 0.04)) {
          const [bx, by, bz] = hit.blockPos;
          const [px, py, pz] = hit.placePos;
          const planted =
            world.plantWheatSeeds(bx, by, bz) ||
            (hit.blockId === BlockId.SnowLayer && world.plantWheatSeeds(bx, by - 1, bz)) ||
            (py === by + 1 && world.plantWheatSeeds(px, py - 1, pz));
          if (planted) {
            soundEngine.playBlockPlace();
            triggerHandSwing(0.68);
            if (stateRef.current.gameMode === 'survival') {
              consumeUsedItem();
              cb.onHungerSpend?.(0.04);
            }
          } else {
            cb.onToast(
              'Нужна увлажнённая грядка',
              'Вспашите землю мотыгой рядом с водой (радиус 4 блока)',
              'warning',
              ItemId.WheatSeeds,
            );
          }
        }
        return;
      }

      // Placing Scarecrow (ПКМ)
      if (held.itemId === ItemId.Scarecrow) {
        const scPlacement = scarecrowManager.computePlacement(
          aimOrig,
          _rayDir,
          yaw,
          playerPosRef.current,
        );
        if (
          !scPlacement ||
          !scPlacement.valid ||
          stationManager.overlapsBox(
            scPlacement.x - scPlacement.halfW,
            scPlacement.y + 0.02,
            scPlacement.z - scPlacement.halfD,
            scPlacement.x + scPlacement.halfW,
            scPlacement.y + scPlacement.height - 0.02,
            scPlacement.z + scPlacement.halfD,
            0.02,
          ) ||
          signManager.overlapsBox(
            scPlacement.x - scPlacement.halfW,
            scPlacement.y + 0.02,
            scPlacement.z - scPlacement.halfD,
            scPlacement.x + scPlacement.halfW,
            scPlacement.y + scPlacement.height - 0.02,
            scPlacement.z + scPlacement.halfD,
            0.02,
          )
        ) {
          return;
        }
        const placedSc = scarecrowManager.placeScarecrow(scPlacement);
        const scx = Math.floor(placedSc.x);
        const scy = Math.floor(placedSc.y);
        const scz = Math.floor(placedSc.z);
        if (world.inBounds(scx, scy, scz) && world.getBlock(scx, scy, scz) === BlockId.SnowLayer) {
          world.setBlock(scx, scy, scz, BlockId.Air);
        }
        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.isMultiplayer) {
          cb.onLocalScarecrowPlace?.({
            id: placedSc.id,
            x: placedSc.x,
            y: placedSc.y,
            z: placedSc.z,
            rotY: placedSc.rotY,
            durability: placedSc.durability,
            maxDurability: placedSc.maxDurability,
          });
        }
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
          cb.onHungerSpend?.(0.08);
        }
        return;
      }

      // Placing 3D Stations (Workbench, Furnace, ImprovedFurnace, Chest, SmithingTable, Totem, Grinder) on Terrain or Foundations!
      const stationKind = getStationKindForItem(held.itemId);
      if (stationKind) {
        const placement = stationManager.computePlacement(
          stationKind,
          aimOrig,
          _rayDir,
          world,
          buildingManager,
          playerPosRef.current,
          yaw,
        );
        if (
          !placement ||
          !placement.valid ||
          signManager.overlapsBox(
            placement.x - placement.halfW,
            placement.y + 0.02,
            placement.z - placement.halfD,
            placement.x + placement.halfW,
            placement.y + placement.height - 0.02,
            placement.z + placement.halfD,
            0.02,
          ) ||
          scarecrowManager.overlapsBox(
            placement.x - placement.halfW,
            placement.y + 0.02,
            placement.z - placement.halfD,
            placement.x + placement.halfW,
            placement.y + placement.height - 0.02,
            placement.z + placement.halfD,
            0.02,
          )
        ) {
          return;
        }

        const st = stationManager.placeStation(stationKind, placement);
        const minSx = Math.floor(st.x - st.halfW + 0.05);
        const maxSx = Math.floor(st.x + st.halfW - 0.05);
        const syFloor = Math.floor(st.y);
        const minSz = Math.floor(st.z - st.halfD + 0.05);
        const maxSz = Math.floor(st.z + st.halfD - 0.05);
        for (let sx = minSx; sx <= maxSx; sx++) {
          for (let sz = minSz; sz <= maxSz; sz++) {
            if (world.inBounds(sx, syFloor, sz) && world.getBlock(sx, syFloor, sz) === BlockId.SnowLayer) {
              world.setBlock(sx, syFloor, sz, BlockId.Air);
            }
          }
        }
        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
          cb.onHungerSpend?.(0.08);
        }

        if (stationKind === 'furnace' || stationKind === 'improved_furnace') {
          furnMap.set(st.id, {
            key: st.id,
            isImproved: stationKind === 'improved_furnace',
            inputItem: null,
            inputCount: 0,
            fuelItem: null,
            fuelCount: 0,
            outputItem: null,
            outputCount: 0,
            burnRemaining: 0,
            burnTotal: 1,
            smeltProgress: 0,
            smeltTotal: 4,
          });
        } else if (stationKind === 'grinder') {
          stateRef.current.grindersMap?.set(st.id, {
            id: st.id,
            inputCount: 0,
            outputCount: 0,
            cutterDurability: 0,
            cutterMaxDurability: 150,
            progress: 0,
            totalSeconds: 4,
          });
        } else if (stationKind === 'chest') {
          const adj = stationManager.findAdjacentSingleChest(st);
          if (adj) {
            stationManager.pairChests(st.id, adj.id);
            cb.onChestPlace(st.id, adj.id);
          } else {
            cb.onChestPlace(st.id, null);
          }
        } else if (stationKind === 'totem') {
          stationManager.setTotemLit(st.id, true);
          cb.onTotemPlace?.(st);
        }
        if (stateRef.current.isMultiplayer) {
          cb.onLocalStationPlace?.({
            id: st.id,
            kind: st.kind,
            x: st.x,
            y: st.y,
            z: st.z,
            rotY: st.rotY,
            halfW: st.halfW,
            height: st.height,
            halfD: st.halfD,
            onFoundation: st.onFoundation,
            partnerId: st.partnerId,
          });
        }
        return;
      }

      // Planting Wild Berries or Blackberry into a small sapling bush when RMB on Turf/Dirt top face (or through SnowLayer)
      if ((held.itemId === ItemId.WildBerries || held.itemId === ItemId.Blackberry) && hit) {
        const nearestObjDist = Math.min(
          sHit ? sHit.distance : Infinity,
          signHit ? signHit.distance : Infinity,
          scarecrowHit ? scarecrowHit.distance : Infinity,
        );
        if (nearestObjDist < hit.distance - 0.02) return;
        const isSnowTop = hit.blockId === BlockId.SnowLayer;
        const [tx, ty, tz] = isSnowTop ? hit.blockPos : hit.placePos;
        const groundId = isSnowTop ? world.getBlock(tx, ty - 1, tz) : hit.blockId;
        const validTopFace = isSnowTop || hit.placePos[1] === hit.blockPos[1] + 1;
        if (overlapsAnyConstruction(tx, ty, tz, tx + 1, ty + 1, tz + 1)) return;
        if (
          validTopFace &&
          (groundId === BlockId.Turf ||
            groundId === BlockId.TaigaTurf ||
            groundId === BlockId.TundraTurf ||
            groundId === BlockId.Dirt) &&
          world.inBounds(tx, ty, tz) &&
          (world.getBlock(tx, ty, tz) === BlockId.Air ||
            world.getBlock(tx, ty, tz) === BlockId.SnowLayer)
        ) {
          const isBlackberry = held.itemId === ItemId.Blackberry;
          world.setBlock(
            tx,
            ty,
            tz,
            isBlackberry ? BlockId.BlackberryBushSapling : BlockId.BerryBushSapling,
          );
          soundEngine.playBlockPlace();
          triggerHandSwing(0.65);
          if (stateRef.current.gameMode === 'survival') {
            consumeUsedItem();
          }
          cb.onToast(
            isBlackberry ? 'Посажен куст ежевики' : 'Посажен ягодный куст',
            'Кустик вырастет в целый куст через 5 минут',
            'info',
            held.itemId,
          );
          return;
        }
      }

      // Thorny bush seed planting on turf, dirt, mud, sand, or infected turf (or through SnowLayer)
      if (def.id === ItemId.ThornyBushSeeds && hit) {
        const nearestObjDist = Math.min(
          sHit ? sHit.distance : Infinity,
          signHit ? signHit.distance : Infinity,
          scarecrowHit ? scarecrowHit.distance : Infinity,
        );
        if (nearestObjDist < hit.distance - 0.02) return;
        const isSnowTop = hit.blockId === BlockId.SnowLayer;
        const [tx, ty, tz] = isSnowTop ? hit.blockPos : hit.placePos;
        const groundId = isSnowTop ? world.getBlock(tx, ty - 1, tz) : hit.blockId;
        const validTopFace = isSnowTop || hit.placePos[1] === hit.blockPos[1] + 1;
        if (overlapsAnyConstruction(tx, ty, tz, tx + 1, ty + 1, tz + 1)) return;
        if (
          validTopFace &&
          (groundId === BlockId.Turf ||
            groundId === BlockId.TaigaTurf ||
            groundId === BlockId.TundraTurf ||
            groundId === BlockId.Dirt ||
            groundId === BlockId.Mud ||
            groundId === BlockId.Sand ||
            groundId === BlockId.InfectedTurf) &&
          world.inBounds(tx, ty, tz) &&
          (world.getBlock(tx, ty, tz) === BlockId.Air ||
            world.getBlock(tx, ty, tz) === BlockId.SnowLayer)
        ) {
          world.setBlock(tx, ty, tz, BlockId.ThornyBushSapling);
          soundEngine.playBlockPlace();
          triggerHandSwing(0.65);
          if (stateRef.current.gameMode === 'survival') {
            consumeUsedItem();
          }
          cb.onToast(
            'Посажены колючие кусты',
            'Куст вырастет через 5 минут',
            'info',
            ItemId.ThornyBushSeeds,
          );
          return;
        }
      }

      // Creative / Spawn Egg placement (ПКМ по блоку или фундаменту)
      if (def.spawnMobType && (hit || bHit)) {
        let spawnVec: THREE.Vector3 | null = null;
        if (bHit && (!hit || bHit.distance < hit.distance)) {
          spawnVec = bHit.point.clone().addScaledVector(bHit.normal, 0.45);
        } else if (hit) {
          const [px, py, pz] = hit.placePos;
          if (world.inBounds(px, py, pz)) {
            spawnVec = new THREE.Vector3(px + 0.5, py + 0.05, pz + 0.5);
          }
        }
        if (!spawnVec) return;
        mobManager.spawnMobFromEgg(def.spawnMobType, spawnVec);
        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
        }
        return;
      }

      if (def.edible) {
        if (cb.onEatSlotItem) cb.onEatSlotItem(actionSlotIdx);
        else if (actionSlotIdx >= 0) cb.onEatHeldItem();
        triggerHandSwing(0.8);
        return;
      }

      if (
        (def.placeBlock === BlockId.Torch || def.placeBlock === BlockId.OilLamp) &&
        solidBuildingHit &&
        solidBuildingHit.piece.kind !== 'door' &&
        (!hit || solidBuildingHit.distance <= hit.distance + 0.04) &&
        (!sHit || solidBuildingHit.distance <= sHit.distance + 0.04)
      ) {
        const isOilLampPlace = def.placeBlock === BlockId.OilLamp;
        const placedTorch = buildingManager.placeBuildingTorch(
          solidBuildingHit.point,
          solidBuildingHit.normal,
          isOilLampPlace,
        );
        if (!placedTorch) {
          const isCeilingHit = solidBuildingHit.normal.y < -0.35;
          cb.onToast(
            !isOilLampPlace && isCeilingHit
              ? 'Факел нельзя повесить на потолок'
              : isOilLampPlace
              ? 'Лампу нельзя повесить здесь'
              : 'Факел нельзя повесить здесь',
            !isOilLampPlace && isCeilingHit
              ? 'На потолок можно повесить только Масляную лампу'
              : isOilLampPlace
              ? 'Установите лампу на стену, окно, пол или потолок дома'
              : 'Установите факел на пол, окно или стену дома',
            'warning',
          );
          return;
        }
        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.isMultiplayer) {
          cb.onLocalTorchPlace?.({
            id: placedTorch.id,
            x: placedTorch.x,
            y: placedTorch.y,
            z: placedTorch.z,
            nx: placedTorch.nx,
            ny: placedTorch.ny,
            nz: placedTorch.nz,
            ...(placedTorch.isOilLamp ? { isOilLamp: true, isLit: placedTorch.isLit ?? true } : {}),
          });
        }
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
          cb.onHungerSpend?.(0.08);
        }
        return;
      }

      if (def.placeBlock !== undefined && (hit || bHit || sHit)) {
        const isCoralPlace =
          def.placeBlock === BlockId.CoralPink ||
          def.placeBlock === BlockId.CoralCyan ||
          def.placeBlock === BlockId.CoralYellow ||
          def.placeBlock === BlockId.CoralPurple ||
          def.placeBlock === BlockId.CoralOrange;
        const isAquaticFlora =
          def.placeBlock === BlockId.Seaweed || def.placeBlock === BlockId.ThornySeaweed;
        const isFloraPlace =
          def.placeBlock === BlockId.BerryBushEmpty ||
          def.placeBlock === BlockId.BlackberryBushEmpty ||
          def.placeBlock === BlockId.ThornyBush ||
          def.placeBlock === BlockId.TallGrass ||
          def.placeBlock === BlockId.DryGrass ||
          def.placeBlock === BlockId.LongGrass ||
          def.placeBlock === BlockId.WildFlower ||
          def.placeBlock === BlockId.InfectedOrchid ||
          def.placeBlock === BlockId.SporeLily ||
          def.placeBlock === BlockId.FrostBell ||
          def.placeBlock === BlockId.ArcticCotton ||
          def.placeBlock === BlockId.TaigaFireweed ||
          def.placeBlock === BlockId.BorealSnowdrop ||
          def.placeBlock === BlockId.AloeBush ||
          def.placeBlock === BlockId.CaveMoss ||
          isCoralPlace ||
          isAquaticFlora;
        const isPassableBlock =
          def.placeBlock === BlockId.Torch ||
          def.placeBlock === BlockId.OilLamp ||
          def.placeBlock === BlockId.TigerRug ||
          def.placeBlock === BlockId.SnowLayer ||
          isFloraPlace;
        const nearestConstrDist = Math.min(
          sHit ? sHit.distance : Infinity,
          signHit ? signHit.distance : Infinity,
          scarecrowHit ? scarecrowHit.distance : Infinity,
        );

        let px = 0;
        let py = 0;
        let pz = 0;
        let faceNormal: [number, number, number] = [0, 1, 0];
        if (
          sHit &&
          (!bHit || sHit.distance <= bHit.distance) &&
          (!hit || sHit.distance < hit.distance)
        ) {
          if (isPassableBlock || def.placeBlock === BlockId.Cactus) return;
          const placePt = sHit.point.clone().addScaledVector(sHit.normal, 0.5);
          px = Math.floor(placePt.x);
          py = Math.floor(placePt.y);
          pz = Math.floor(placePt.z);
          faceNormal = [
            Math.round(sHit.normal.x),
            Math.round(sHit.normal.y),
            Math.round(sHit.normal.z),
          ];
        } else if (
          bHit &&
          (bHit.piece.kind === 'foundation' ||
            bHit.piece.kind === 'roof' ||
            bHit.piece.kind === 'wall' ||
            bHit.piece.kind === 'sloped_roof' ||
            bHit.piece.kind === 'sloped_roof_corner') &&
          (!hit || bHit.distance < hit.distance)
        ) {
          if (nearestConstrDist < bHit.distance - 0.02) return;
          if (isFloraPlace || def.placeBlock === BlockId.Cactus) return;
          const placePt = bHit.point.clone().addScaledVector(bHit.normal, 0.35);
          px = Math.floor(placePt.x);
          py = Math.floor(placePt.y);
          pz = Math.floor(placePt.z);
          faceNormal = [
            Math.round(bHit.normal.x),
            Math.round(bHit.normal.y),
            Math.round(bHit.normal.z),
          ];
        } else if (hit) {
          if (nearestConstrDist < hit.distance - 0.02) return;
          if (hit.blockId === BlockId.SnowLayer) {
            // Non-full SnowLayer is cleanly replaced in-place by placed blocks/flora
            if (def.placeBlock === BlockId.SnowLayer) return;
            [px, py, pz] = hit.blockPos;
            faceNormal = [0, 1, 0];
          } else {
            [px, py, pz] = hit.placePos;
            faceNormal = [
              hit.placePos[0] - hit.blockPos[0],
              hit.placePos[1] - hit.blockPos[1],
              hit.placePos[2] - hit.blockPos[2],
            ];
          }
        } else {
          return;
        }

        if (!world.inBounds(px, py, pz)) return;
        const curBlock = world.getBlock(px, py, pz);
        const curSubmerged = world.isSubmergedAt(px, py, pz);
        if (curBlock !== BlockId.Air && curBlock !== BlockId.SnowLayer && !curSubmerged) return;
        if (overlapsAnyConstruction(px, py, pz, px + 1, py + 1, pz + 1)) return;

        if (def.placeBlock === BlockId.Cactus) {
          if (curSubmerged) return;
          const belowId = world.getBlock(px, py - 1, pz);
          if (belowId !== BlockId.Sand) {
            cb.onToast('Кактус не посажен', 'Кактусы можно сажать только на песок', 'warning', ItemId.Cactus);
            return;
          }
        }

        if (isFloraPlace) {
          const belowId = world.getBlock(px, py - 1, pz);
          const belowMeta = BLOCKS[belowId];
          const isUnsupportedDecor =
            belowId === BlockId.CaveMoss ||
            belowId === BlockId.AloeBush ||
            belowId === BlockId.WildFlower ||
            belowId === BlockId.InfectedOrchid ||
            belowId === BlockId.SporeLily ||
            belowId === BlockId.FrostBell ||
            belowId === BlockId.ArcticCotton ||
            belowId === BlockId.TaigaFireweed ||
            belowId === BlockId.BorealSnowdrop ||
            belowId === BlockId.TallGrass ||
            belowId === BlockId.LongGrass ||
            belowId === BlockId.DryGrass ||
            belowId === BlockId.CoralPink ||
            belowId === BlockId.CoralCyan ||
            belowId === BlockId.CoralYellow ||
            belowId === BlockId.CoralPurple ||
            belowId === BlockId.CoralOrange ||
            belowId === BlockId.Seaweed ||
            belowId === BlockId.ThornySeaweed ||
            belowId === BlockId.BedSkull ||
            belowId === BlockId.Cactus ||
            belowId === BlockId.Dripstone ||
            belowId === BlockId.Boulder ||
            belowId === BlockId.SnowLayer ||
            belowId === BlockId.Leaves ||
            belowId === BlockId.InfectedLeaves ||
            belowId === BlockId.PalmLeaves ||
            belowId === BlockId.SpruceLeaves ||
            belowId === BlockId.PineLeaves;

          if (isAquaticFlora) {
            if (!isWaterBlock(curBlock)) {
              cb.onToast('Только в воде', 'Водоросли можно посадить только под водой', 'warning');
              return;
            }
            const validAquaticBase =
              belowId === def.placeBlock ||
              (Boolean(belowMeta?.solid) && !isUnsupportedDecor);
            if (!validAquaticBase) return;
          } else if (isCoralPlace) {
            if (curSubmerged && !isWaterBlock(curBlock)) return;
            if (!belowMeta || !belowMeta.solid || isUnsupportedDecor) return;
          } else {
            if (curSubmerged) return;
            if (!belowMeta || !belowMeta.solid || isUnsupportedDecor) return;
          }
        }
        if (def.placeBlock === BlockId.SnowLayer) {
          if (curSubmerged) return;
          const belowMeta = BLOCKS[world.getBlock(px, py - 1, pz)];
          if (!belowMeta || !belowMeta.solid) return;
        }
        if (def.placeBlock === BlockId.TigerRug) {
          if (curSubmerged) return;
          const belowMeta = BLOCKS[world.getBlock(px, py - 1, pz)];
          if (!belowMeta || !belowMeta.solid) return;
        }
        if (def.placeBlock === BlockId.Torch && curSubmerged) {
          cb.onToast('Факел гаснет в воде', 'Под водой светит только Масляная лампа', 'warning');
          return;
        }

        const pPos = playerPosRef.current;
        const overlapsPlayer =
          !isPassableBlock &&
          px + 1 > pPos.x - 0.3 &&
          px < pPos.x + 0.3 &&
          pz + 1 > pPos.z - 0.3 &&
          pz < pPos.z + 0.3 &&
          py + 1 > pPos.y &&
          py < pPos.y + 1.75;
        if (overlapsPlayer) return;

        if (def.placeBlock === BlockId.Torch || def.placeBlock === BlockId.OilLamp) {
          const isOil = def.placeBlock === BlockId.OilLamp;
          if (!world.placeTorch(px, py, pz, faceNormal, def.placeBlock)) {
            const isCeilingFace = faceNormal[1] < 0;
            cb.onToast(
              !isOil && isCeilingFace
                ? 'Факел нельзя повесить на потолок'
                : isOil
                ? 'Лампу нельзя повесить здесь'
                : 'Факел нельзя повесить здесь',
              !isOil && isCeilingFace
                ? 'На потолок можно повесить только Масляную лампу'
                : isOil
                ? 'Установите лампу на пол, твёрдую стену или потолок'
                : 'Установите факел на пол или твёрдую стену',
              'warning',
            );
            return;
          }
        } else {
          let placeBlockId = def.placeBlock;
          if (
            stateRef.current.gameMode === 'survival' &&
            def.placeBlock === BlockId.TallGrass &&
            world.isWastelandAt(px, pz)
          ) {
            placeBlockId = BlockId.DryGrass;
          } else if (
            stateRef.current.gameMode === 'survival' &&
            (def.placeBlock === BlockId.Turf ||
              def.placeBlock === BlockId.WoodLog ||
              def.placeBlock === BlockId.Leaves)
          ) {
            const isTurfLike = def.placeBlock === BlockId.Turf;
            const isLogLike = def.placeBlock === BlockId.WoodLog;

            if (world.isInfectedAt(px, pz)) {
              placeBlockId = isTurfLike
                ? BlockId.InfectedTurf
                : isLogLike
                ? BlockId.InfectedWoodLog
                : BlockId.InfectedLeaves;
            } else if (world.isTundraAt(px, pz)) {
              if (isTurfLike) placeBlockId = BlockId.TundraTurf;
              else if (isLogLike) placeBlockId = BlockId.SpruceLog;
              else placeBlockId = BlockId.SpruceLeaves;
            } else if (world.isTaigaAt(px, pz)) {
              if (isTurfLike) placeBlockId = BlockId.TaigaTurf;
              else if (isLogLike) placeBlockId = BlockId.SpruceLog;
              else placeBlockId = BlockId.SpruceLeaves;
            } else if (world.isWastelandAt(px, pz)) {
              if (isTurfLike) placeBlockId = BlockId.Turf;
              else if (isLogLike) placeBlockId = BlockId.WastelandLog;
            } else if (
              world.getArchipelagoAt(px, pz).inArchipelago ||
              world.isOceanCoastAt(px, pz)
            ) {
              if (isTurfLike) placeBlockId = BlockId.Turf;
              else if (isLogLike) placeBlockId = BlockId.PalmLog;
              else placeBlockId = BlockId.PalmLeaves;
            } else {
              if (isTurfLike) placeBlockId = BlockId.Turf;
              else if (isLogLike) placeBlockId = BlockId.WoodLog;
              else placeBlockId = BlockId.Leaves;
            }
          }
          world.setBlock(px, py, pz, placeBlockId);
        }

        if (exploredChunksRef) {
          const mcx = Math.floor(px / CHUNK_SIZE);
          const mcz = Math.floor(pz / CHUNK_SIZE);
          const mArr = exploredChunksRef.current.get(packMapChunkKey(mcx, mcz));
          if (mArr) {
            const lx = px - mcx * CHUNK_SIZE;
            const lz = pz - mcz * CHUNK_SIZE;
            mArr[lz * CHUNK_SIZE + lx] = world.getColumnMapColor(px, pz);
            mapExploreDirty = true;
          }
        }

        soundEngine.playBlockPlace();
        triggerHandSwing(0.7);
        if (stateRef.current.gameMode === 'survival') {
          consumeUsedItem();
          cb.onHungerSpend?.(0.08);
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const {
        isPaused: p,
        isModalOpen: m,
        isDead: d,
        isBuildWheelOpen: bw,
        isMobileControls: mobileActive,
        slots: curSlots,
        offhand: curOffhand,
        selectedHotbar: hb,
        callbacks: cb,
      } = stateRef.current;
      if (p || m || d || mobileActive) return;

      const held = curSlots[hb];

      if (!pointerLocked && !bw && e.button !== 2) {
        safeRequestPointerLock(renderer.domElement);
        dragLooking = true;
      }

      if (e.button === 0) {
        if (!bw) {
          isLeftMouseDown = true;
          performPrimaryClickAction();
        }
      } else if (e.button === 2) {
        // Right hand always has priority first; offhand executes only if right hand has no RMB action (and cannot fight/use Bow)
        const rightHasSec = Boolean(held && itemHasSecondaryAction(held.itemId, true));
        const useOffhandSec =
          !rightHasSec && Boolean(curOffhand && itemHasSecondaryAction(curOffhand.itemId, false));
        const secSlotIdx = useOffhandSec ? -1 : hb;
        const secSlot = useOffhandSec ? curOffhand : held;
        if (!secSlot) return;

        if (!useOffhandSec && secSlot.itemId === ItemId.BuildingHammer) {
          rmbHeld = true;
          rmbHoldTimer = 0;
          getPlayerAimDir(_rayDir);
          const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
          const hitB = buildingManager.raycastBuilding(aimOrig, _rayDir, 6.0);
          rmbAimedBuilding = hitB ? { ...hitB.piece } : null;
          // If not aiming at an existing building, open the semi-transparent build wheel right away
          if (!rmbAimedBuilding) {
            safeExitPointerLock();
            cb.onBuildWheelOpenChange(true);
          }
        } else if (!useOffhandSec && isBowItem(secSlot.itemId)) {
          if (!pointerLocked) {
            safeRequestPointerLock(renderer.domElement);
          }
          if (stateRef.current.gameMode === 'creative' || cb.onHasArrow?.()) {
            bowCharging = true;
            bowChargeTimer = 0;
            soundEngine.playBowDraw();
          } else {
            cb.onToast(
              'Нет стрел',
              'Скрафтите стрелы, чтобы стрелять из лука',
              'warning',
              ItemId.Arrow,
            );
          }
        } else if (!useOffhandSec && isSpearItem(secSlot.itemId)) {
          if (!pointerLocked) {
            safeRequestPointerLock(renderer.domElement);
          }
          spearCharging = true;
          spearChargeTimer = 0;
          spearChargeMax = getSpearChargeDuration(secSlot.itemId);
        } else if (secSlot.itemId === ItemId.Bandage || secSlot.itemId === ItemId.HealingSalve) {
          if (!pointerLocked) {
            safeRequestPointerLock(renderer.domElement);
          }
          startHealChannel(secSlotIdx, secSlot.itemId);
        } else {
          if (!pointerLocked) {
            safeRequestPointerLock(renderer.domElement);
          }
          performSecondaryClickAction(secSlotIdx, secSlot);
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      const { isBuildWheelOpen: bw, callbacks: cb } = stateRef.current;
      if (e.button === 0) {
        isLeftMouseDown = false;
        miningElapsed = 0;
      }
      if (e.button === 2) {
        if (bowCharging) {
          releaseBow();
        }
        if (spearCharging) {
          releaseSpearThrust();
        }
        if (healCharging) {
          cancelHealChannel();
        }
        if (rmbHeld) {
          rmbHeld = false;
          if (bw) {
            cb.onBuildWheelOpenChange(false);
            safeRequestPointerLock(renderer.domElement);
          } else if (rmbAimedBuilding && rmbHoldTimer < 0.25) {
            safeExitPointerLock();
            cb.onOpenUpgradeModal(rmbAimedBuilding);
          }
          rmbAimedBuilding = null;
        }
      }
      dragLooking = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    const collidesAt = (x: number, y: number, z: number): boolean => {
      const hw = 0.28;
      const minX = Math.floor(x - hw);
      const maxX = Math.floor(x + hw);
      const minY = Math.floor(y);
      const maxY = Math.floor(y + 1.72);
      const minZ = Math.floor(z - hw);
      const maxZ = Math.floor(z + hw);
      for (let bx = minX; bx <= maxX; bx++) {
        for (let by = minY; by <= maxY; by++) {
          for (let bz = minZ; bz <= maxZ; bz++) {
            if (world.isSolid(bx, by, bz)) return true;
          }
        }
      }
      if (buildingManager.collidesPlayer(x, y, z, hw, 1.72)) return true;
      if (stationManager.collidesBox(x, y, z, hw, 1.72)) return true;
      if (settlementManager.collidesBox(x, y, z, hw, 1.72)) return true;
      if (scarecrowManager.collidesBox(x, y, z, hw, 1.72)) return true;
      return false;
    };

    const hasGroundSupport = (x: number, y: number, z: number): boolean => {
      const floorB = buildingManager.getFloorTopAt(x, y - 0.55, z);
      if (floorB !== null && floorB >= y - 0.65) return true;
      const floorS = stationManager.getTopAt(x, y - 0.55, z, 0.28);
      if (floorS !== null && floorS >= y - 0.65) return true;
      const hw = 0.24;
      const minX = Math.floor(x - hw);
      const maxX = Math.floor(x + hw);
      const minZ = Math.floor(z - hw);
      const maxZ = Math.floor(z + hw);
      const checkY = Math.floor(y - 0.35);
      for (let bx = minX; bx <= maxX; bx++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (world.isSolidLoaded(bx, checkY, bz) || world.isSolidLoaded(bx, checkY - 1, bz)) {
            return true;
          }
        }
      }
      return false;
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 20);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const torchLightOut: THREE.Vector3[] = [];
    const torchLightIsOil: boolean[] = [];
    const torchCandidates: { pos: THREE.Vector3; isOil: boolean; d2: number }[] = [];
    let torchScanTimer = 0;
    let frameCounter = 0;
    let lastTargetSig = '';
    let lastAvatarSyncSig = '';
    let hadActiveC4Lights = false;
    let cachedBiomeX = Number.NaN;
    let cachedBiomeZ = Number.NaN;
    let cachedBiomeTimer = 0;
    let cachedInTundra = false;
    let cachedInDesert = false;
    let cachedInRedDesert = false;
    let cachedInWasteland = false;
    interface CachedFlameRef {
      flame: THREE.Object3D;
      embers: (THREE.Object3D | undefined)[];
    }
    const extractFlameRef = (anchor: THREE.Object3D): CachedFlameRef | null => {
      const flame = anchor.getObjectByName('torch_flame');
      if (!flame) return null;
      return {
        flame,
        embers: [
          flame.getObjectByName('torch_ember_0'),
          flame.getObjectByName('torch_ember_1'),
          flame.getObjectByName('torch_ember_2'),
        ],
      };
    };
    let heldFlameRef: CachedFlameRef | null = null;
    let tpHeldFlameRef: CachedFlameRef | null = null;
    let offhandFlameRef: CachedFlameRef | null = null;
    let tpOffhandFlameRef: CachedFlameRef | null = null;
    let lastSlotsRef: (InventorySlot | null)[] | null = null;
    const cachedSlotCounts = new Map<ItemId, number>();
    let wasPaused = stateRef.current.isPaused;
    let mapExploreDirty = false;
    let shadowRefreshPending = false;
    let lastShadowPx = 0;
    let lastShadowPz = 0;
    let lastShadowSunAng = -1;
    let smoothFrameDt = 0.016;
    let shadowElapsed = 0;
    let lastBossHudSig = '';

    const tick = () => {
      if (disposed) return;
      try {
      frameCounter++;
      aimCacheFrame = -1;
      const dt = Math.min(0.05, clock.getDelta());
      smoothFrameDt = smoothFrameDt * 0.85 + dt * 0.15;
      const elapsed = clock.elapsedTime;
      const {
        settings: curSettings,
        gameMode: gm,
        isPaused: paused,
        pausedForMenu: menuPaused,
        isModalOpen: modal,
        isDead: dead,
        isBuildWheelOpen: bwOpen,
        selectedBuildId: selBuildId,
        slots: curSlots,
        offhand: curOffhand,
        selectedHotbar: hb,
        furnaces: furnMap,
        activeFurnaceKey: activeFKey,
        mobileInputRef: mInputRef,
        callbacks: cb,
      } = stateRef.current;

      if (menuPaused) {
        if (!disposed) {
          if (isSoftwareGl) {
            afterDraw(tick);
          } else {
            frameId = requestAnimationFrame(tick);
          }
        }
        return;
      }

      const mInput = mInputRef?.current;
      const renderBlocksNow = curSettings.renderDistance * CHUNK_SIZE;
      const isMobileStream = Boolean(stateRef.current.isMobileControls);

      if (gm !== 'creative' && isFlying) {
        isFlying = false;
        cb.onFlyingChange?.(false);
      }

      if (attackCooldown > 0) {
        attackCooldown = Math.max(0, attackCooldown - dt);
        if (attackCooldown === 0 || Math.abs(attackCooldown - lastReportedCd) >= 0.065) {
          lastReportedCd = attackCooldown;
          cb.onAttackCooldownChange?.(attackCooldown, attackCooldownTotal);
        }
      } else if (lastReportedCd !== 0) {
        lastReportedCd = 0;
        cb.onAttackCooldownChange?.(0, attackCooldownTotal);
      }

      // Consume or flush Mobile Touch Input
      if (mInput) {
        if (paused || modal || dead) {
          mInput.lookDeltaX = 0;
          mInput.lookDeltaY = 0;
          mInput.primaryPulseCount = 0;
          mInput.secondaryPulseCount = 0;
          mInput.interactPulseCount = 0;
          mInput.toggleFlyPulseCount = 0;
          mInput.ultimatePulseCount = 0;
          mobileSecHeld = false;
          mobileSecAimedBuilding = null;
          cancelBow();
          cancelHealChannel();
        } else {
          if (mInput.lookDeltaX !== 0 || mInput.lookDeltaY !== 0) {
            const tSens = 0.0042 * curSettings.mobileControls.touchSensitivity;
            const tInvY = curSettings.mobileControls.invertLookY ? -1 : 1;
            yaw -= mInput.lookDeltaX * tSens;
            pitch -= mInput.lookDeltaY * tSens * tInvY;
            pitch = Math.max(-Math.PI / 2 + 0.04, Math.min(Math.PI / 2 - 0.04, pitch));
            mInput.lookDeltaX = 0;
            mInput.lookDeltaY = 0;
          }

          if (mInput.toggleFlyPulseCount > 0) {
            mInput.toggleFlyPulseCount = 0;
            if (gm === 'creative') {
              isFlying = !isFlying;
              playerVelRef.current.y = 0;
              cb.onFlyingChange?.(isFlying);
            }
          }

          if (mInput.ultimatePulseCount > 0) {
            mInput.ultimatePulseCount = 0;
            triggerReinforcementUltimate();
          }

          if (mInput.interactPulseCount > 0) {
            mInput.interactPulseCount = 0;
            if (!bwOpen) {
              if (performInteractAction()) {
                interactConsumedByTap = true;
              }
            }
          }
          if (!mInput.interactHeld && prevMobileInteractHeld) {
            interactConsumedByTap = false;
            if (dynamiteCharging) {
              releaseDynamite();
            }
          }
          prevMobileInteractHeld = mInput.interactHeld;

          if (mInput.primaryPulseCount > 0) {
            mInput.primaryPulseCount = 0;
            if (!bwOpen) {
              performPrimaryClickAction();
            }
          }

          const heldNow = curSlots[hb];
          if (mInput.secondaryPulseCount > 0) {
            mInput.secondaryPulseCount = 0;
            const rightHasSec = Boolean(heldNow && itemHasSecondaryAction(heldNow.itemId, true));
            const useOffhandSec =
              !rightHasSec &&
              Boolean(curOffhand && itemHasSecondaryAction(curOffhand.itemId, false));
            const secSlotIdx = useOffhandSec ? -1 : hb;
            const secSlot = useOffhandSec ? curOffhand : heldNow;
            if (secSlot) {
              if (!useOffhandSec && secSlot.itemId === ItemId.BuildingHammer) {
                mobileSecHeld = true;
                mobileSecHoldTimer = 0;
                getPlayerAimDir(_rayDir);
                const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
                const hitB = buildingManager.raycastBuilding(aimOrig, _rayDir, 6.0);
                mobileSecAimedBuilding = hitB ? { ...hitB.piece } : null;
                if (!mobileSecAimedBuilding) {
                  cb.onBuildWheelOpenChange(true);
                }
              } else if (!useOffhandSec && isBowItem(secSlot.itemId)) {
                if (gm === 'creative' || cb.onHasArrow?.()) {
                  bowCharging = true;
                  bowChargeTimer = 0;
                } else {
                  cb.onToast(
                    'Нет стрел',
                    'Скрафтите стрелы, чтобы стрелять из лука',
                    'warning',
                    ItemId.Arrow,
                  );
                }
              } else if (!useOffhandSec && isSpearItem(secSlot.itemId)) {
                spearCharging = true;
                spearChargeTimer = 0;
                spearChargeMax = getSpearChargeDuration(secSlot.itemId);
              } else if (secSlot.itemId === ItemId.Bandage || secSlot.itemId === ItemId.HealingSalve) {
                startHealChannel(secSlotIdx, secSlot.itemId);
              } else {
                performSecondaryClickAction(secSlotIdx, secSlot);
              }
            }
          }

          if (bowCharging && stateRef.current.isMobileControls && !mInput.secondaryHeld) {
            releaseBow();
          }

          if (spearCharging && stateRef.current.isMobileControls && !mInput.secondaryHeld) {
            releaseSpearThrust();
          }

          if (healCharging && stateRef.current.isMobileControls && !mInput.secondaryHeld) {
            cancelHealChannel();
          }

          if (mobileSecHeld) {
            if (mInput.secondaryHeld) {
              if (!bwOpen && mobileSecAimedBuilding) {
                mobileSecHoldTimer += dt;
                if (mobileSecHoldTimer >= 0.22) {
                  cb.onBuildWheelOpenChange(true);
                }
              }
            } else {
              mobileSecHeld = false;
              if (!bwOpen && mobileSecAimedBuilding && mobileSecHoldTimer < 0.25) {
                cb.onOpenUpgradeModal(mobileSecAimedBuilding);
              }
              mobileSecAimedBuilding = null;
            }
          }
        }
      }

      // Bow tension timer & HUD sync
      const activeHeldId = curSlots[hb]?.itemId ?? null;
      if (paused || modal || dead || bwOpen || !isBowItem(activeHeldId)) {
        cancelBow();
      } else if (bowCharging) {
        bowChargeTimer = Math.min(BOW_MAX_DRAW, bowChargeTimer + dt);
        if (activeHeldId === ItemId.OctopusBow) {
          mobManager.highlightMobsNear(playerPosRef.current, 10, 1.5);
        }
        const curCharge = bowChargeTimer / BOW_MAX_DRAW;
        if (Math.abs(curCharge - lastReportedBowCharge) >= 0.04 || (curCharge >= 1 && lastReportedBowCharge < 1)) {
          lastReportedBowCharge = curCharge;
          cb.onBowChargeChange?.(curCharge);
        }
      }

      // Spear wind-up charge timer & HUD sync (2.0s - 3.0s depending on spear material)
      if (paused || modal || dead || bwOpen || !isSpearItem(activeHeldId)) {
        cancelSpearCharge();
      } else if (spearCharging) {
        spearChargeMax = getSpearChargeDuration(activeHeldId);
        spearChargeTimer = Math.min(spearChargeMax, spearChargeTimer + dt);
        const curCharge = spearChargeTimer / Math.max(0.1, spearChargeMax);
        if (Math.abs(curCharge - lastReportedSpearCharge) >= 0.025 || (curCharge >= 1 && lastReportedSpearCharge < 1)) {
          lastReportedSpearCharge = curCharge;
          cb.onSpearChargeChange?.(curCharge, spearChargeMax);
        }
      }

      // Bandage / Healing Salve 2.0s hold channel (supports right hand or offhand -1)
      const healSourceItemId =
        healSlotIdx === -1
          ? curOffhand?.itemId ?? null
          : curSlots[healSlotIdx]?.itemId ?? null;
      if (
        paused ||
        modal ||
        dead ||
        bwOpen ||
        !healCharging ||
        !healItem ||
        healSourceItemId !== healItem ||
        (healSlotIdx !== -1 && healSlotIdx !== hb)
      ) {
        cancelHealChannel();
      } else {
        healChargeTimer = Math.min(HEAL_CHANNEL_SECONDS, healChargeTimer + dt);
        const remaining = Math.max(0, HEAL_CHANNEL_SECONDS - healChargeTimer);
        if (healChargeTimer >= HEAL_CHANNEL_SECONDS) {
          const doneSlot = healSlotIdx;
          const doneItem = healItem;
          cancelHealChannel();
          if (doneSlot === -1) offhandSwingAnim = 0.75;
          else swingAnim = 0.75;
          cb.onCompleteHealChannel?.(doneSlot, doneItem);
        } else if (Math.abs(remaining - lastReportedHealRemain) >= 0.06) {
          lastReportedHealRemain = remaining;
          const label =
            healItem === ItemId.HealingSalve ? 'Нанесение лечебной мази' : 'Перевязка бинтом';
          cb.onHealChannelChange?.(remaining, HEAL_CHANNEL_SECONDS, label);
        }
      }

      // Hold-E (Interact): 3s C4 arm/disarm OR up to 5s Dynamite throw charge
      const interactDown =
        !paused &&
        !modal &&
        !dead &&
        !bwOpen &&
        (Boolean(keys[curSettings.pcControls.keybindings.interact]) ||
          Boolean(mInput?.interactHeld)) &&
        !interactConsumedByTap;

      if (!interactDown) {
        if (dynamiteCharging) {
          releaseDynamite();
        }
        c4HoldingId = null;
        c4HoldTimer = 0;
        reportInteractHold(null);
      } else {
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const c4Aim = buildingManager.raycastC4(aimOrig, _rayDir, 5.5);
        const c4WallBlock = c4Aim ? world.raycast(aimOrig, _rayDir, c4Aim.distance) : null;
        const c4BuildingBlock = c4Aim
          ? buildingManager.raycastBuilding(aimOrig, _rayDir, Math.max(0.01, c4Aim.distance - 0.12))
          : null;
        const c4DirectHit =
          c4Aim &&
          (!c4WallBlock || c4WallBlock.distance >= c4Aim.distance - 0.05) &&
          (!c4BuildingBlock ||
            c4BuildingBlock.piece.id === c4Aim.c4.buildingId ||
            (c4BuildingBlock.piece.kind === 'door' && c4BuildingBlock.piece.isOpen) ||
            c4BuildingBlock.distance >= c4Aim.distance - 0.05)
            ? c4Aim
            : null;

        if (c4DirectHit) {
          dynamiteCharging = false;
          dynamiteHoldTimer = 0;
          if (c4HoldingId !== c4DirectHit.c4.id) {
            c4HoldingId = c4DirectHit.c4.id;
            c4HoldTimer = 0;
          }
          c4HoldTimer += dt;
          if (c4HoldTimer >= C4_HOLD_SECONDS) {
            const nextArmed = !c4DirectHit.c4.armed;
            buildingManager.setC4Armed(c4DirectHit.c4.id, nextArmed);
            c4HoldingId = null;
            c4HoldTimer = 0;
            interactConsumedByTap = true;
            reportInteractHold(null);
            cb.onToast(
              nextArmed ? 'C4 активирована!' : 'C4 обезврежена',
              nextArmed
                ? 'Детонация через 15 секунд!'
                : 'Таймер взрыва отменён',
              nextArmed ? 'warning' : 'info',
              ItemId.C4,
            );
          } else {
            reportInteractHold({
              label: c4DirectHit.c4.armed
                ? `Отмена взрыва C4... ${(C4_HOLD_SECONDS - c4HoldTimer).toFixed(1)}с`
                : `Активация C4... ${(C4_HOLD_SECONDS - c4HoldTimer).toFixed(1)}с`,
              progress: Math.min(1, c4HoldTimer / C4_HOLD_SECONDS),
              tone: c4DirectHit.c4.armed ? 'amber' : 'rose',
            });
          }
        } else {
          c4HoldingId = null;
          c4HoldTimer = 0;
          const hasDynamite =
            curSlots[hb]?.itemId === ItemId.Dynamite ||
            curOffhand?.itemId === ItemId.Dynamite;
          if (hasDynamite) {
            dynamiteCharging = true;
            dynamiteHoldTimer = Math.min(DYNAMITE_MAX_HOLD, dynamiteHoldTimer + dt);
            const pct = Math.round((dynamiteHoldTimer / DYNAMITE_MAX_HOLD) * 100);
            reportInteractHold({
              label: `Сила броска динамита: ${pct}%`,
              progress: Math.max(0.02, dynamiteHoldTimer / DYNAMITE_MAX_HOLD),
              tone: 'amber',
            });
          } else {
            if (dynamiteCharging) {
              dynamiteCharging = false;
              dynamiteHoldTimer = 0;
            }
            reportInteractHold(null);
          }
        }
      }

      // Handle holding RMB on a building to switch into Build Wheel after 200ms
      if (rmbHeld && !bwOpen && rmbAimedBuilding) {
        rmbHoldTimer += dt;
        if (rmbHoldTimer >= 0.2) {
          safeExitPointerLock();
          cb.onBuildWheelOpenChange(true);
        }
      }

      // Day / Night Cycle (20 min day = 1200s, 10 min night = 600s, total 1800s) & Hourly Rain (5 min)
      if (!paused && !dead) {
        cycleSeconds = (cycleSeconds + dt) % 1800;
        cycleReportTimer += dt;
        if (cycleReportTimer >= 0.5) {
          cycleReportTimer = 0;
          cb.onCycleTimeUpdate(cycleSeconds);
        }

        weatherHourElapsed += dt;
        if (weatherHourElapsed >= 3600) {
          weatherHourElapsed = 0;
          rainStartSec = 180 + Math.random() * 3060;
        }
        world.tickFlora(dt, prevIsRaining);
        world.tickWater(dt, playerPosRef.current, Math.min(56, renderBlocksNow + 8));

        // Altar Summoning Rituals (5s -> Lich Boss)
        for (let i = activeRituals.length - 1; i >= 0; i--) {
          const r = activeRituals[i];
          r.remaining -= dt;
          r.beacon.rotation.y += dt * 4.5;
          const pulse = 0.85 + Math.sin(elapsed * 12) * 0.25;
          r.beacon.scale.set(pulse, 1, pulse);
          if (r.remaining <= 0) {
            scene.remove(r.beacon);
            (r.beacon.material as THREE.Material).dispose();
            activeRituals.splice(i, 1);

            const burstCenter = r.pos.clone().add(new THREE.Vector3(0, 0.9, 0));
            mobManager.spawnParticles(burstCenter, 'purple', 42, 10.5, 0.24, 8, 5.8, 0.9);
            const innerWave = new THREE.Mesh(
              _sharedShockwaveGeo,
              new THREE.MeshBasicMaterial({
                color: 0xf0abfc,
                transparent: true,
                opacity: 0.78,
                depthWrite: false,
              }),
            );
            innerWave.position.copy(burstCenter);
            scene.add(innerWave);
            poisonClouds.push({
              mesh: innerWave,
              life: 0.55,
              maxLife: 0.55,
              isShockwave: true,
              maxScale: 5.4,
            });
            const outerWave = new THREE.Mesh(
              _sharedShockwaveGeo,
              new THREE.MeshBasicMaterial({
                color: 0xa855f7,
                transparent: true,
                opacity: 0.52,
                depthWrite: false,
              }),
            );
            outerWave.position.copy(burstCenter);
            scene.add(outerWave);
            poisonClouds.push({
              mesh: outerWave,
              life: 0.72,
              maxLife: 0.72,
              isShockwave: true,
              maxScale: 7.4,
            });
            damageShake = Math.max(damageShake, 0.42);
            soundEngine.playArcaneExplosion();

            mobManager.spawnMob('lich', r.pos.clone().add(new THREE.Vector3(0, 1.05, 0)), `ritual_${Date.now()}`);
            world.markAltarSpent(r.altarKey);
            cb.onAltarRitualComplete?.(r.altarKey);
            cb.onToast('Босс пробуждён: Лич!', 'Защищайтесь от пронзающих лучей и нежити!', 'warning');
          }
        }
      }

      const isRainingNow =
        weatherHourElapsed >= rainStartSec &&
        weatherHourElapsed < rainStartSec + RAIN_DURATION;
      if (isRainingNow !== prevIsRaining) {
        prevIsRaining = isRainingNow;
        cb.onWeatherChange?.(isRainingNow);
      }
      rainDarkness = THREE.MathUtils.damp(
        rainDarkness,
        isRainingNow ? 1 : 0,
        1.5,
        dt,
      );

      // Smooth Sun/Sky/Fog interpolation + Rain, Dark Caves & Infected Forest black atmosphere
      const curDiff = stateRef.current.difficulty ?? 'normal';
      const dayDuration = curDiff === 'hardcore' || curDiff === 'nightmare' ? 900 : 1200;
      const sunsetStart = dayDuration - 120;
      let dayFactor = 1.0;
      if (cycleSeconds < sunsetStart) {
        dayFactor = 1.0;
      } else if (cycleSeconds < dayDuration) {
        dayFactor = 1.0 - (cycleSeconds - sunsetStart) / 120; // sunset
      } else if (cycleSeconds < 1680) {
        dayFactor = 0.0; // night
      } else {
        dayFactor = (cycleSeconds - 1680) / 120; // sunrise
      }

      if (dayFactor > 0.35) {
        _curSkyColor.copy(_sunsetColor).lerp(_dayColor, (dayFactor - 0.35) / 0.65);
      } else {
        _curSkyColor.copy(_nightColor).lerp(_sunsetColor, dayFactor / 0.35);
      }
      if (rainDarkness > 0.01) {
        _curSkyColor.lerp(_rainSkyColor, rainDarkness * 0.58);
      }

      const pPos = playerPosRef.current;

      // Stream open-world chunks around player with strict ms frame budget
      const shouldRunStreaming = !isMobileStream || smoothFrameDt <= 0.045 || frameCounter % 2 === 0;
      const didStreamWork = shouldRunStreaming
        ? world.updateStreaming(
            pPos,
            curSettings.renderDistance,
            paused ? 1 : isMobileStream ? 2 : 3,
            isMobileStream,
          )
        : false;
      if (frameCounter % 10 === 0) {
        const cullDistSq = (renderBlocksNow + 8) * (renderBlocksNow + 8);
        buildingManager.cullByDistance(pPos, cullDistSq);
        stationManager.cullByDistance(pPos, cullDistSq);
        signManager.cullByDistance(pPos, cullDistSq);
        scarecrowManager.cullByDistance(pPos, cullDistSq);
      }

      // Progressive Circular Exploration Rasterization for Minimap & World Map (time-budgeted)
      if (exploredChunksRef) {
        if (modal && mapExploreDirty) {
          mapExploreDirty = false;
          cb.onMapExplore?.();
        }
        mapExploreTimer -= dt;
        const distMovedMap = Math.hypot(pPos.x - lastMapExploreX, pPos.z - lastMapExploreZ);
        const minMapDist = isFlying ? 8.0 : 4.0;
        if (
          !didStreamWork &&
          mapExploreTimer <= 0 &&
          (Number.isNaN(lastMapExploreX) || distMovedMap >= minMapDist)
        ) {
          const mapStartMs = performance.now();
          let hitMapBudget = false;
          const R = isFlying ? 24 : 32;
          const rSq = R * R;
          const px0 = Math.floor(pPos.x);
          const pz0 = Math.floor(pPos.z);
          const minCx = Math.floor((px0 - R) / CHUNK_SIZE);
          const maxCx = Math.floor((px0 + R) / CHUNK_SIZE);
          const minCz = Math.floor((pz0 - R) / CHUNK_SIZE);
          const maxCz = Math.floor((pz0 + R) / CHUNK_SIZE);
          let updatedMap = false;

          for (let mcx = minCx; mcx <= maxCx && !hitMapBudget; mcx++) {
            for (let mcz = minCz; mcz <= maxCz; mcz++) {
              const key = packMapChunkKey(mcx, mcz);
              let arr = exploredChunksRef.current.get(key);
              const baseX = mcx * CHUNK_SIZE;
              const baseZ = mcz * CHUNK_SIZE;
              for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                const wz = baseZ + lz;
                const dz = wz - pz0;
                const dzSq = dz * dz;
                if (dzSq > rSq) continue;
                for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                  const wx = baseX + lx;
                  const dx = wx - px0;
                  if (dx * dx + dzSq > rSq) continue;
                  const idx = lz * CHUNK_SIZE + lx;
                  if (!arr) {
                    arr = new Uint32Array(CHUNK_SIZE * CHUNK_SIZE);
                    exploredChunksRef.current.set(key, arr);
                  }
                  if (arr[idx] === 0) {
                    arr[idx] = world.getColumnMapColor(wx, wz);
                    updatedMap = true;
                  }
                }
              }
              if (performance.now() - mapStartMs >= 1.15) {
                hitMapBudget = true;
                break;
              }
            }
          }
          if (hitMapBudget) {
            mapExploreTimer = 0.05;
          } else {
            mapExploreTimer = isFlying ? 0.55 : 0.35;
            lastMapExploreX = pPos.x;
            lastMapExploreZ = pPos.z;
          }
          if (updatedMap) {
            if (modal) {
              mapExploreDirty = false;
              cb.onMapExplore?.();
            } else {
              mapExploreDirty = true;
            }
          }
        }
      }

      const targetSkyLight = world.getSkyLightAt(pPos.x, pPos.y + 1.4, pPos.z);
      smoothSkyLight = THREE.MathUtils.damp(smoothSkyLight, targetSkyLight, 5.5, dt);
      const targetInf = world.getInfectedFactor(pPos.x, pPos.z);
      smoothInfectedFactor = THREE.MathUtils.damp(smoothInfectedFactor, targetInf, 2.5, dt);
      const curLightBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
      const darkVisBoost = Math.max(0, Math.min(0.65, curLightBuffs.darkVisibilityPct));

      _finalSkyColor.copy(_curSkyColor).lerp(
        _caveFogColor,
        Math.max(0, 1 - smoothSkyLight) * Math.max(0.28, 0.85 * (1 - darkVisBoost * 0.55)),
      );
      if (cachedInRedDesert && dayFactor > 0.15) {
        _finalSkyColor.lerp(_redDesertSkyTint, 0.22 * dayFactor * (1 - smoothInfectedFactor));
      }
      if (smoothInfectedFactor > 0.01) {
        _finalSkyColor.lerp(_infectedSkyColor, smoothInfectedFactor * 0.96);
      }
      (scene.background as THREE.Color).copy(_finalSkyColor);
      const fogDayMult = Math.min(
        1.15,
        (0.52 + 0.48 * dayFactor + darkVisBoost * 0.35 * (1 - dayFactor)) * (1 - smoothInfectedFactor * 0.25),
      );
      const maxFogFar = Math.max(54, curSettings.renderDistance * CHUNK_SIZE - 4);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(_finalSkyColor);
        scene.fog.near = Math.min(
          maxFogFar * 0.48,
          (16 + (smoothSkyLight + darkVisBoost * 0.45) * 18 - rainDarkness * 6) * fogDayMult,
        );
        scene.fog.far = Math.min(
          maxFogFar,
          (34 + Math.min(1, smoothSkyLight + darkVisBoost * 0.5) * (maxFogFar - 30) - rainDarkness * 16) * fogDayMult,
        );
      }

      const rainLightMult = 1 - rainDarkness * 0.35;
      const infLightMult = 1 - smoothInfectedFactor * 0.52;
      const skyVisFactor = Math.min(1, 0.08 + darkVisBoost * 0.45 + 0.92 * smoothSkyLight);
      const effectiveDayLight = Math.min(1, dayFactor + darkVisBoost * 0.32 * (1 - dayFactor));
      hemiLight.color.copy(_hemiSkyNight).lerp(_hemiSkyDay, dayFactor);
      if (smoothInfectedFactor > 0.01) {
        hemiLight.color.lerp(_infectedHemiColor, smoothInfectedFactor * 0.7);
      }
      hemiLight.groundColor.copy(_hemiGroundNight).lerp(_hemiGroundDay, dayFactor);
      if (dayFactor > 0.35) {
        sunLight.color.copy(_sunSunsetColor).lerp(_sunNoonColor, (dayFactor - 0.35) / 0.65);
      } else {
        sunLight.color.copy(_moonLightColor).lerp(_sunSunsetColor, dayFactor / 0.35);
      }
      sunLight.intensity =
        (0.03 + effectiveDayLight * 1.24) * rainLightMult * infLightMult * skyVisFactor;
      hemiLight.intensity =
        (0.045 + effectiveDayLight * 0.54) * rainLightMult * (1 - smoothInfectedFactor * 0.35) * skyVisFactor;
      scene.environmentIntensity =
        (0.04 + effectiveDayLight * 0.44) * skyVisFactor * rainLightMult * infLightMult;

      // Sky Dome positioning: Procedural Shader Sky, Sun, Moon, Stars & Clouds
      skyGroup.position.set(pPos.x, 160, pPos.z);
      const sunAngle = (cycleSeconds / dayDuration) * Math.PI; // 0..PI across day
      if (cycleSeconds < dayDuration) {
        _sunDirVec.set(Math.cos(sunAngle) * 0.86, Math.max(0.14, Math.sin(sunAngle) * 0.94), -0.25).normalize();
      } else {
        _sunDirVec.set(0.25, 0.72, 0.2).normalize();
      }
      skyDomeUniforms.uSunDir.value.copy(_sunDirVec);
      skyDomeUniforms.uDayFactor.value = dayFactor;
      skyDomeUniforms.uRainDarkness.value = rainDarkness;
      skyDomeUniforms.uInfFactor.value = smoothInfectedFactor;
      skyDomeUniforms.uCaveDarkness.value = Math.max(0, (1 - smoothSkyLight) * (1 - darkVisBoost * 0.55));
      world.tickShaders(
        elapsed,
        _sunDirVec,
        dayFactor,
        smoothInfectedFactor,
        pPos,
        playerVelRef.current,
      );

      if (cycleSeconds < dayDuration) {
        sunMesh.visible = true;
        sunMesh.position.set(Math.cos(sunAngle) * 165, Math.sin(sunAngle) * 115 + 14, -36);
        sunMesh.lookAt(pPos.x, 160, pPos.z);
        sunMat.color.setHex(dayFactor < 0.5 ? 0xfb923c : 0xfde047).lerp(_infectedSkyColor, smoothInfectedFactor * 0.92);
      } else {
        sunMesh.visible = false;
      }

      const moonStart = dayDuration - 60;
      const moonTotalSpan = 1800 - moonStart + 60;
      if (cycleSeconds >= moonStart || cycleSeconds < 60) {
        const moonPhase =
          cycleSeconds >= moonStart
            ? (cycleSeconds - moonStart) / moonTotalSpan
            : (cycleSeconds + (1800 - moonStart)) / moonTotalSpan;
        const moonAngle = moonPhase * Math.PI;
        moonMesh.visible = true;
        moonMesh.position.set(Math.cos(moonAngle) * 160, Math.sin(moonAngle) * 108 + 14, 34);
        moonMesh.lookAt(pPos.x, 160, pPos.z);
        moonMat.color.setHex(0xe2e8f0).lerp(_infectedSkyColor, smoothInfectedFactor * 0.92);
      } else {
        moonMesh.visible = false;
      }

      cachedBiomeTimer += dt;
      const biomeMoveSq =
        Number.isFinite(cachedBiomeX)
          ? (pPos.x - cachedBiomeX) * (pPos.x - cachedBiomeX) +
            (pPos.z - cachedBiomeZ) * (pPos.z - cachedBiomeZ)
          : Infinity;
      if (biomeMoveSq >= 4.0 || cachedBiomeTimer >= 0.25) {
        cachedBiomeX = pPos.x;
        cachedBiomeZ = pPos.z;
        cachedBiomeTimer = 0;
        cachedInTundra = world.isTundraAt(pPos.x, pPos.z);
        cachedInDesert = world.isDesertAt(pPos.x, pPos.z);
        cachedInRedDesert = world.isRedDesertAt(pPos.x, pPos.z);
        cachedInWasteland = world.isWastelandAt(pPos.x, pPos.z);
      }

      if (!paused) {
        if (curSettings.weatherEffects) {
          starMat.opacity = Math.max(
            0,
            (1 - dayFactor * 1.4) *
              (1 - rainDarkness * 0.9) *
              (1 - smoothInfectedFactor * 0.9) *
              smoothSkyLight,
          );
          starPoints.visible = starMat.opacity > 0.03;

          cloudMat.color
            .setHex(rainDarkness > 0.4 ? 0x64748b : dayFactor < 0.2 ? 0x334155 : 0xffffff)
            .lerp(_infectedSkyColor, smoothInfectedFactor * 0.92);
          cloudMat.opacity = 0.72 + rainDarkness * 0.2;
          const wrapCloud = (val: number, center: number) => {
            const half = CLOUD_SPAN * 0.5;
            let d = (val - center) % CLOUD_SPAN;
            if (d > half) d -= CLOUD_SPAN;
            if (d < -half) d += CLOUD_SPAN;
            return center + d;
          };
          for (const c of clouds) {
            c.mesh.visible = true;
            c.wx = wrapCloud(c.wx + c.speed * dt, pPos.x);
            c.wz = wrapCloud(c.wz, pPos.z);
            c.mesh.position.set(c.wx, c.y, c.wz);
          }

          // Falling Rain Streaks / Tundra Snowflakes & Ground Accumulation
          const playerInTundra = cachedInTundra;
          if (rainDarkness > 0.08 && smoothSkyLight > 0.65) {
            rainLines.visible = true;
            rainMat.color.setHex(playerInTundra ? 0xe0f2fe : 0xa5c8e8);
            rainMat.opacity = playerInTundra ? 0.82 : 0.55;
            const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;
            for (let i = 0; i < RAIN_DROPS; i++) {
              const rs = rainSeeds[i];
              rs.y -= rs.spd * (playerInTundra ? 0.24 : 1.0) * dt;
              if (rs.y < 0) rs.y += 18;
              const flutterX = playerInTundra ? Math.sin(elapsed * 2.1 + i * 0.7) * 0.45 : 0;
              const flutterZ = playerInTundra ? Math.cos(elapsed * 1.7 + i * 0.9) * 0.45 : 0;
              const rx = pPos.x + rs.x + flutterX;
              const ry = pPos.y - 3 + rs.y;
              const rz = pPos.z + rs.z + flutterZ;
              const idx6 = i * 6;
              arr[idx6] = rx;
              arr[idx6 + 1] = ry;
              arr[idx6 + 2] = rz;
              arr[idx6 + 3] = rx - (playerInTundra ? 0.02 : 0.06);
              arr[idx6 + 4] = ry + (playerInTundra ? 0.16 : 0.72);
              arr[idx6 + 5] = rz - (playerInTundra ? 0.02 : 0.06);
            }
            posAttr.needsUpdate = true;
            if (isRainingNow) {
              snowAccumTimer += dt;
              if (snowAccumTimer >= 0.45) {
                world.accumulateTundraSnow(pPos, true, snowAccumTimer);
                snowAccumTimer = 0;
              }
            }
          } else {
            rainLines.visible = false;
            snowAccumTimer = 0;
          }
        } else {
          starPoints.visible = false;
          rainLines.visible = false;
          snowAccumTimer = 0;
        }

        // Infected Forest Purple Spores anchored at fixed world-space coordinates
        fireflyMat.opacity = Math.max(0, smoothInfectedFactor * 0.9 * smoothSkyLight);
        if (fireflyMat.opacity > 0.04) {
          fireflyPoints.visible = true;
          const fAttr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
          const farr = fAttr.array as Float32Array;
          const baseGx = Math.floor(pPos.x / 4);
          const baseGz = Math.floor(pPos.z / 4);
          let spIdx = 0;
          for (let ix = -SPORE_GRID_RADIUS; ix <= SPORE_GRID_RADIUS; ix++) {
            for (let iz = -SPORE_GRID_RADIUS; iz <= SPORE_GRID_RADIUS; iz++) {
              const gx = (baseGx + ix) * 4;
              const gz = (baseGz + iz) * 4;
              const cKey = (gx + 32768) * 65536 + (gz + 32768);
              let cached = sporeSurfCache.get(cKey);
              if (!cached) {
                if (sporeSurfCache.size > 500) sporeSurfCache.clear();
                cached = {
                  y: world.getSurfaceYLoaded(gx + 2, gz + 2),
                  infected: world.isInfectedAt(gx + 2, gz + 2),
                };
                sporeSurfCache.set(cKey, cached);
              }
              if (!cached.infected) {
                farr[spIdx * 3] = gx;
                farr[spIdx * 3 + 1] = -999;
                farr[spIdx * 3 + 2] = gz;
              } else {
                const hx = hashSporeCoord(gx, gz, 11);
                const hy = hashSporeCoord(gx, gz, 23);
                const hz = hashSporeCoord(gx, gz, 37);
                const spd = 0.8 + hashSporeCoord(gx, gz, 53) * 1.1;
                const phase = hashSporeCoord(gx, gz, 71) * Math.PI * 2;
                const t = elapsed * spd + phase;
                farr[spIdx * 3] = gx + hx * 3.6 + Math.sin(t) * 0.75;
                farr[spIdx * 3 + 1] =
                  Math.max(WATER_LEVEL + 1.0, cached.y + 1.1 + hy * 4.2) +
                  Math.cos(t * 1.25) * 0.42;
                farr[spIdx * 3 + 2] = gz + hz * 3.6 + Math.cos(t * 0.85) * 0.75;
              }
              spIdx++;
            }
          }
          fAttr.needsUpdate = true;
        } else {
          fireflyPoints.visible = false;
        }

        // Sparse Daytime Fluttering Insects (disabled on low graphics, Tundra, Desert, and Wasteland)
        const noInsectsBiome = cachedInTundra || cachedInDesert || cachedInWasteland;
        const showInsects =
          curSettings.graphicsQuality !== 'low' &&
          !noInsectsBiome &&
          dayFactor > 0.25 &&
          rainDarkness < 0.35 &&
          smoothSkyLight > 0.6 &&
          smoothInfectedFactor < 0.55;
        if (showInsects) {
          insectLeftInst.visible = true;
          insectRightInst.visible = true;
          const updateInsectsThisFrame =
            (!isMobileStream && curSettings.graphicsQuality === 'high') ||
            (frameCounter & 1) === 0;
          if (updateInsectsThisFrame) {
            for (let i = 0; i < INSECT_COUNT; i++) {
              const ins = insectSeeds[i];
              const dwx = ins.wx - pPos.x;
              const dwz = ins.wz - pPos.z;
              if (dwx * dwx + dwz * dwz > 40 * 40) {
                const ang = Math.random() * Math.PI * 2;
                const dist = 12 + Math.random() * 22;
                ins.wx = pPos.x + Math.cos(ang) * dist;
                ins.wz = pPos.z + Math.sin(ang) * dist;
                const surfY = world.getSurfaceYLoaded(ins.wx, ins.wz);
                ins.baseY = Math.max(WATER_LEVEL + 0.45, surfY + 1.2) + (i % 3) * 0.45;
              }
              const t = elapsed * ins.speed + ins.phase;
              const ix = ins.wx + Math.sin(t) * ins.radius;
              const iz = ins.wz + Math.cos(t * 0.85) * ins.radius;
              if ((frameCounter + i) % 10 === 0) {
                const surfY = world.getSurfaceYLoaded(ix, iz);
                ins.baseY = Math.max(WATER_LEVEL + 0.45, surfY + 1.2) + (i % 3) * 0.45;
              }
              const iy = ins.baseY + Math.sin(t * 2.3) * 0.42;
              const vx = Math.cos(t) * ins.radius * ins.speed;
              const vz = -Math.sin(t * 0.85) * ins.radius * ins.speed * 0.85;
              const heading = Math.atan2(vx, vz);
              const flap = Math.sin(elapsed * ins.flapFreq + ins.phase) * 0.82;

              _insectPos.set(ix, iy, iz);
              _insectScale.setScalar(ins.scale);
              _insectEuler.set(0, heading, flap);
              _insectQuat.setFromEuler(_insectEuler);
              _insectMat4.compose(_insectPos, _insectQuat, _insectScale);
              insectLeftInst.setMatrixAt(i, _insectMat4);

              _insectEuler.set(0, heading, -flap);
              _insectQuat.setFromEuler(_insectEuler);
              _insectMat4.compose(_insectPos, _insectQuat, _insectScale);
              insectRightInst.setMatrixAt(i, _insectMat4);
            }
            insectLeftInst.instanceMatrix.needsUpdate = true;
            insectRightInst.instanceMatrix.needsUpdate = true;
          }
        } else {
          insectLeftInst.visible = false;
          insectRightInst.visible = false;
        }
      }

      if (!paused) {
        tempReportTimer += dt;
        if (tempReportTimer >= 0.35) {
          tempReportTimer = 0;
          let furnaceWarmth = 0;
          for (const f of furnMap.values()) {
            if (f.burnRemaining <= 0) continue;
            let fx: number | undefined;
            let fy: number | undefined;
            let fz: number | undefined;
            if (f.key.includes(',')) {
              const parts = f.key.split(',');
              if (parts.length === 3) {
                fx = Number(parts[0]) + 0.5;
                fy = Number(parts[1]) + 0.5;
                fz = Number(parts[2]) + 0.5;
              }
            } else {
              const stObj = stationManager.stations.find((s) => s.id === f.key);
              if (stObj) {
                fx = stObj.x;
                fy = stObj.y;
                fz = stObj.z;
              }
            }
            if (fx !== undefined && fy !== undefined && fz !== undefined) {
              const dist = Math.hypot(pPos.x - fx, pPos.y + 0.8 - fy, pPos.z - fz);
              if (dist <= 8.0) {
                const warmth = (1 - dist / 8.0) * (f.isImproved ? 16 : 12);
                if (warmth > furnaceWarmth) furnaceWarmth = warmth;
              }
            }
          }
          const baseTempC = world.getAmbientTemperatureAt(
            pPos.x,
            pPos.z,
            dayFactor,
            isRainingNow,
            smoothSkyLight,
          );
          const rugWarmth = world.hasTigerRugWithin(pPos.x, pPos.y, pPos.z, 3) ? 4 : 0;
          const effectiveTempC = Math.round(baseTempC + furnaceWarmth + rugWarmth);
          const inInfectedBiome = world.isInfectedAt(pPos.x, pPos.z);
          world.tickTemperatureIce(pPos, effectiveTempC, 0.35);
          cb.onAmbientTempUpdate?.(effectiveTempC, cachedInTundra, inInfectedBiome);
        }
      }

      // Dynamic Placed Torch & Oil Lamp PointLight Pool (voxel + house torches/lamps, culled when out of range)
      buildingManager.tickTorches(elapsed, pPos, playerVelRef.current);
      torchScanTimer -= dt;
      const maxTorches = Math.min(torchLightPool.length, curSettings.torchLightLimit);
      if (torchScanTimer <= 0) {
        torchScanTimer = 0.16;
        if (maxTorches > 0) {
          torchLightIsOil.length = 0;
          world.getNearestTorches(pPos, maxTorches, torchLightOut, torchLightIsOil);
          torchCandidates.length = 0;
          for (let ti = 0; ti < torchLightOut.length; ti++) {
            const p = torchLightOut[ti];
            torchCandidates.push({
              pos: p,
              isOil: Boolean(torchLightIsOil[ti]),
              d2: p.distanceToSquared(pPos),
            });
          }
          for (const bt of buildingManager.torches) {
            if (bt.isOilLamp && bt.isLit === false) continue;
            const d2 = bt.lightPos.distanceToSquared(pPos);
            if (d2 <= 44 * 44) {
              torchCandidates.push({
                pos: bt.lightPos,
                isOil: Boolean(bt.isOilLamp),
                d2,
              });
            }
          }
          if (torchCandidates.length > 1) {
            torchCandidates.sort((a, b) => a.d2 - b.d2);
          }
          const keepCount = Math.min(maxTorches, torchCandidates.length);
          torchLightOut.length = keepCount;
          torchLightIsOil.length = keepCount;
          for (let ti = 0; ti < keepCount; ti++) {
            torchLightOut[ti] = torchCandidates[ti].pos;
            torchLightIsOil[ti] = torchCandidates[ti].isOil;
          }
        } else {
          torchLightOut.length = 0;
          torchLightIsOil.length = 0;
        }
      }
      for (let i = 0; i < torchLightPool.length; i++) {
        const pl = torchLightPool[i];
        const active = i < maxTorches && i < torchLightOut.length;
        if (active) {
          const isOil = Boolean(torchLightIsOil[i]);
          pl.position.copy(torchLightOut[i]);
          if (isOil) {
            pl.color.setHex(0xffd07a);
            pl.distance = 49.4;
            pl.intensity =
              (8.4 +
                Math.sin(elapsed * 12.5 + i * 2.1) * 0.45 +
                Math.cos(elapsed * 23.0 + i * 1.3) * 0.22) *
              1.3;
          } else {
            pl.color.setHex(0xffbe66);
            pl.distance = 38;
            pl.intensity =
              8.4 +
              Math.sin(elapsed * 12.5 + i * 2.1) * 0.72 +
              Math.cos(elapsed * 23.0 + i * 1.3) * 0.34;
          }
        } else if (pl.intensity !== 0) {
          pl.intensity = 0;
          pl.position.set(0, -1000, 0);
        }
      }

      if (buildingManager.c4Charges.length > 0 || hadActiveC4Lights) {
        buildingManager.fillNearestArmedC4Lights(pPos, c4LightPool.length, c4LightOut);
        let anyC4Active = false;
        for (let i = 0; i < c4LightPool.length; i++) {
          const pl = c4LightPool[i];
          const active = i < c4LightOut.length;
          if (active) {
            anyC4Active = true;
            pl.position.copy(c4LightOut[i]);
            pl.intensity = 14.0;
          } else if (pl.intensity !== 0) {
            pl.intensity = 0;
            pl.position.set(0, -1000, 0);
          }
        }
        hadActiveC4Lights = anyC4Active;
      }

      // Update held 3D tool model (right hand + offhand), torch/oil lamp light & movement-reactive flame
      const heldSlot = curSlots[hb];
      const heldId = heldSlot ? heldSlot.itemId : null;
      const heldWaterStored = heldSlot?.waterStored ?? 0;
      const heldIsLightItem = heldId === ItemId.Torch || heldId === ItemId.OilLamp;
      if (heldId !== lastHeldItemId || heldWaterStored !== lastHeldWaterStored) {
        lastHeldItemId = heldId;
        lastHeldWaterStored = heldWaterStored;
        disposeObjectChildren(heldAnchor);
        disposeObjectChildren(tpHeldAnchor);
        heldFlameRef = null;
        tpHeldFlameRef = null;
        if (heldId) {
          heldAnchor.add(buildHeldItemModel(heldId, heldWaterStored));
          tpHeldAnchor.add(buildHeldItemModel(heldId, heldWaterStored));
          if (heldIsLightItem) {
            heldFlameRef = extractFlameRef(heldAnchor);
            tpHeldFlameRef = extractFlameRef(tpHeldAnchor);
          }
        }
      }

      const offhandSlot = curOffhand;
      const offhandId = offhandSlot ? offhandSlot.itemId : null;
      const offhandWaterStored = offhandSlot?.waterStored ?? 0;
      const offhandIsLightItem = offhandId === ItemId.Torch || offhandId === ItemId.OilLamp;
      if (offhandId !== lastOffhandItemId || offhandWaterStored !== lastOffhandWaterStored) {
        lastOffhandItemId = offhandId;
        lastOffhandWaterStored = offhandWaterStored;
        disposeObjectChildren(offhandAnchor);
        disposeObjectChildren(tpOffhandAnchor);
        offhandFlameRef = null;
        tpOffhandFlameRef = null;
        if (offhandId) {
          offhandAnchor.add(buildHeldItemModel(offhandId, offhandWaterStored));
          tpOffhandAnchor.add(buildHeldItemModel(offhandId, offhandWaterStored));
          if (offhandIsLightItem) {
            offhandFlameRef = extractFlameRef(offhandAnchor);
            tpOffhandFlameRef = extractFlameRef(tpOffhandAnchor);
          }
        }
      }

      const pVelNow = playerVelRef.current;
      const dYaw = (yaw - prevYaw) / Math.max(0.008, dt);
      const dPitch = (pitch - prevPitch) / Math.max(0.008, dt);
      prevYaw = yaw;
      prevPitch = pitch;

      if (heldIsLightItem || offhandIsLightItem) {
        const holdingOilLamp = heldId === ItemId.OilLamp || offhandId === ItemId.OilLamp;
        const strafeVel = pVelNow.x * Math.cos(yaw) - pVelNow.z * Math.sin(yaw);
        const fwdVel = -pVelNow.x * Math.sin(yaw) - pVelNow.z * Math.cos(yaw);
        const speedNorm = Math.min(1.6, Math.hypot(pVelNow.x, pVelNow.z) / 3.05);
        const leanX = THREE.MathUtils.clamp(
          -strafeVel * 0.085 - dYaw * 0.045 + Math.sin(elapsed * 13) * 0.06,
          -0.48,
          0.48,
        );
        const leanZ = THREE.MathUtils.clamp(
          fwdVel * 0.08 + dPitch * 0.03 + pVelNow.y * 0.025 + Math.cos(elapsed * 16) * 0.05,
          -0.44,
          0.52,
        );
        const flick =
          1.0 +
          Math.sin(elapsed * 18.0) * 0.14 +
          Math.cos(elapsed * 31.0) * 0.09 +
          speedNorm * 0.08;

        const updateCachedFlame = (ref: CachedFlameRef | null) => {
          if (!ref) return;
          const { flame, embers } = ref;
          flame.rotation.set(leanZ, 0, -leanX);
          flame.scale.set(
            1.0 + (flick - 1.0) * 0.45,
            flick,
            1.0 + (flick - 1.0) * 0.45,
          );
          for (let ei = 0; ei < 3; ei++) {
            const ember = embers[ei];
            if (ember) {
              const phase = (elapsed * (1.7 + ei * 0.45) + ei * 0.37) % 1;
              ember.position.set(
                Math.sin(elapsed * 7 + ei * 2.1) * 0.028 + leanX * phase * 0.08,
                0.09 + phase * 0.22,
                leanZ * phase * 0.08,
              );
              ember.scale.setScalar(Math.max(0.25, 1.05 - phase * 0.75));
            }
          }
        };

        if (heldIsLightItem) {
          updateCachedFlame(heldFlameRef);
          if (cameraMode !== 'first') updateCachedFlame(tpHeldFlameRef);
        }
        if (offhandIsLightItem) {
          updateCachedFlame(offhandFlameRef);
          if (cameraMode !== 'first') updateCachedFlame(tpOffhandFlameRef);
        }

        if (holdingOilLamp) {
          handTorchLight.color.setHex(0xffd07a);
          handTorchLight.distance = 54.6;
          handTorchLight.intensity =
            (8.8 +
              Math.sin(elapsed * 15) * 0.55 +
              Math.cos(elapsed * 27) * 0.25 +
              speedNorm * 0.25) *
            1.3;
        } else {
          handTorchLight.color.setHex(0xffbe66);
          handTorchLight.distance = 42;
          handTorchLight.intensity =
            8.8 +
            Math.sin(elapsed * 15) * 0.8 +
            Math.cos(elapsed * 27) * 0.35 +
            speedNorm * 0.35;
        }
      } else if (
        stateRef.current.armor?.head?.itemId === ItemId.MinerHelmet &&
        (stateRef.current.armor?.head?.durability ?? 1) > 0
      ) {
        handTorchLight.color.setHex(0xcffafe);
        handTorchLight.distance = 42;
        handTorchLight.intensity = 10.4 + Math.sin(elapsed * 8) * 0.25;
      } else if (handTorchLight.intensity !== 0) {
        handTorchLight.intensity = 0;
        handTorchLight.position.set(0, -1000, 0);
      }

      const bowDrawNorm = bowCharging ? Math.min(1, bowChargeTimer / BOW_MAX_DRAW) : 0;
      const spearWindupNorm = spearCharging
        ? Math.min(1, spearChargeTimer / Math.max(0.1, spearChargeMax))
        : 0;
      const bowHandSign = curSettings.dominantHand === 'left' ? -1 : 1;
      if (isBowItem(heldId)) {
        heldAnchor.position.set(
          bowHandSign * (0.35 - bowDrawNorm * 0.14),
          -0.24 + bowDrawNorm * 0.04,
          -0.58 + bowDrawNorm * 0.07,
        );
        const bowHasArrow = gm === 'creative' || Boolean(cb.onHasArrow?.());
        for (const anchor of [heldAnchor, tpHeldAnchor]) {
          const strObj = anchor.getObjectByName('bow_string');
          if (strObj) {
            strObj.position.z = 0.095 + bowDrawNorm * 0.14;
          }
          const arrObj = anchor.getObjectByName('bow_arrow');
          if (arrObj) {
            arrObj.visible = bowHasArrow;
            arrObj.position.z = 0.02 + bowDrawNorm * 0.14;
          }
        }
      } else if (isSpearItem(heldId) && spearWindupNorm > 0) {
        const readyJitter = spearWindupNorm >= 0.99 ? Math.sin(elapsed * 28) * 0.004 : 0;
        heldAnchor.position.set(
          bowHandSign * (0.35 - spearWindupNorm * 0.06) + readyJitter,
          -0.24 + spearWindupNorm * 0.09,
          -0.58 + spearWindupNorm * 0.24,
        );
      } else {
        heldAnchor.position.set(0.35 * bowHandSign, -0.24, -0.58);
      }

      // Background C4 charges, thrown Dynamite & Poison / Infected Flasks
      if (!paused && !dead) {
        const c4Dets = buildingManager.tickC4(dt, elapsed, pPos);
        for (const detPos of c4Dets) {
          spawnExplosionFx(detPos, true);
          damageShake = Math.max(damageShake, 0.55);
          soundEngine.playExplosion(true);
          const dmgRes = buildingManager.damageBuildingsInRadius(detPos, 7.5, 10, 100);
          if (dmgRes.damagedCount > 0) {
            cb.onToast(
              'Взрыв C4!',
              dmgRes.destroyedCount > 0
                ? `Разрушено построек: ${dmgRes.destroyedCount}`
                : `Повреждено построек: ${dmgRes.damagedCount}`,
              'warning',
              ItemId.C4,
            );
          }

          const mobRes = mobManager.damageMobsInRadius(
            detPos,
            7.5,
            2,
            40,
            gm === 'creative' || curDiff === 'adventure',
          );
          if (gm === 'survival') {
            for (const drop of mobRes.drops) {
              cb.onAddItem(drop.itemId, drop.count);
            }
            if (mobRes.silver > 0) cb.onGainSilver?.(mobRes.silver);
            const pDist = Math.hypot(
              pPos.x - detPos.x,
              pPos.y + 0.9 - detPos.y,
              pPos.z - detPos.z,
            );
            if (pDist <= 7.5) {
              const pDmg = Math.max(2, Math.min(40, Math.round(2 + 38 * (1 - pDist / 7.5))));
              cb.onPlayerDamage(pDmg, 'Взрыв C4');
            }
          }
        }

        for (let i = activeDynamites.length - 1; i >= 0; i--) {
          const dyn = activeDynamites[i];
          if (
            !Number.isFinite(dyn.pos.x) ||
            !Number.isFinite(dyn.pos.y) ||
            !Number.isFinite(dyn.pos.z)
          ) {
            scene.remove(dyn.mesh);
            disposeObjectChildren(dyn.mesh);
            activeDynamites.splice(i, 1);
            continue;
          }

          dyn.fuse -= dt;
          dyn.vel.y -= 18 * dt;

          const nx = dyn.pos.x + dyn.vel.x * dt;
          const ny = dyn.pos.y + dyn.vel.y * dt;
          const nz = dyn.pos.z + dyn.vel.z * dt;

          if (world.isSolid(Math.floor(nx), Math.floor(dyn.pos.y), Math.floor(dyn.pos.z))) {
            dyn.vel.x *= -0.45;
          } else {
            dyn.pos.x = nx;
          }
          if (world.isSolid(Math.floor(dyn.pos.x), Math.floor(dyn.pos.y), Math.floor(nz))) {
            dyn.vel.z *= -0.45;
          } else {
            dyn.pos.z = nz;
          }
          if (world.isSolid(Math.floor(dyn.pos.x), Math.floor(ny), Math.floor(dyn.pos.z))) {
            if (dyn.vel.y < 0) {
              dyn.vel.y = -dyn.vel.y * 0.25;
              dyn.vel.x *= 0.65;
              dyn.vel.z *= 0.65;
              if (Math.abs(dyn.vel.y) < 0.7) dyn.vel.y = 0;
            } else {
              dyn.vel.y = -dyn.vel.y * 0.35;
            }
          } else {
            dyn.pos.y = ny;
          }

          dyn.mesh.position.copy(dyn.pos);
          dyn.mesh.rotation.x += dt * 7;
          dyn.mesh.rotation.z += dt * 5;
          if (Math.random() < dt * 16) {
            mobManager.spawnParticles(dyn.pos, 'ember', 1, 2.2, 0.09, 6, 1.6, 0.22);
          }

          if (dyn.fuse <= 0) {
            scene.remove(dyn.mesh);
            disposeObjectChildren(dyn.mesh);
            activeDynamites.splice(i, 1);

            soundEngine.playExplosion(false);
            spawnExplosionFx(dyn.pos, false);
            damageShake = Math.max(damageShake, 0.35);

            if (!dyn.isBossBomb) {
              // Dynamite destroys ONLY stone, ores, and trees/wood; never dirt, turf, sand, stations, or player buildings
              const rad = 3.2;
              const rCeil = Math.ceil(rad);
              const cx = Math.floor(dyn.pos.x);
              const cy = Math.floor(dyn.pos.y);
              const cz = Math.floor(dyn.pos.z);
              const airCoords: [number, number, number][] = [];
              const waterCoords: [number, number, number][] = [];
              const handledSet = new Set<string>();
              const lootMap = new Map<ItemId, number>();

              const addLoot = (id: ItemId, cnt: number) => {
                if (cnt <= 0) return;
                lootMap.set(id, (lootMap.get(id) ?? 0) + cnt);
              };

              const isTreeStandingLog = (id: BlockId) =>
                id === BlockId.WoodLog ||
                id === BlockId.InfectedWoodLog ||
                id === BlockId.PalmLog ||
                id === BlockId.WastelandLog;

              const isDynamiteEligible = (id: BlockId) =>
                id === BlockId.Stone ||
                id === BlockId.MossyStone ||
                id === BlockId.Dripstone ||
                id === BlockId.Cobblestone ||
                id === BlockId.Boulder ||
                id === BlockId.CoalOre ||
                id === BlockId.IronOre ||
                id === BlockId.SulfurOre ||
                id === BlockId.WoodLog ||
                id === BlockId.WoodLogX ||
                id === BlockId.WoodLogZ ||
                id === BlockId.InfectedWoodLog ||
                id === BlockId.InfectedWoodLogX ||
                id === BlockId.InfectedWoodLogZ ||
                id === BlockId.PalmLog ||
                id === BlockId.WastelandLog;

              for (let dx = -rCeil; dx <= rCeil; dx++) {
                for (let dy = -rCeil; dy <= rCeil; dy++) {
                  for (let dz = -rCeil; dz <= rCeil; dz++) {
                    if (dx * dx + dy * dy + dz * dz > rad * rad) continue;
                    const bx = cx + dx;
                    const by = cy + dy;
                    const bz = cz + dz;
                    if (!world.inBounds(bx, by, bz) || by <= 1) continue;
                    const key = `${bx},${by},${bz}`;
                    if (handledSet.has(key)) continue;

                    const bid = world.getBlock(bx, by, bz);
                    if (!isDynamiteEligible(bid)) continue;
                    const bMeta = BLOCKS[bid];
                    if (!bMeta || bMeta.unbreakable) continue;

                    if (isTreeStandingLog(bid)) {
                      const tree = world.detectStandingTree(bx, by, bz);
                      if (tree) {
                        const isInfTree = bid === BlockId.InfectedWoodLog;
                        const isPalmTree = bid === BlockId.PalmLog;
                        const isWastelandTree = bid === BlockId.WastelandLog;
                        let newlyCollectedLogs = 0;
                        let newlyCollectedCoconuts = 0;

                        let baseX = bx;
                        let baseY = by;
                        let baseZ = bz;
                        for (const [lx, ly, lz] of tree.logs) {
                          if (ly < baseY) {
                            baseX = lx;
                            baseY = ly;
                            baseZ = lz;
                          }
                          const k = `${lx},${ly},${lz}`;
                          if (!handledSet.has(k)) {
                            handledSet.add(k);
                            airCoords.push([lx, ly, lz]);
                            newlyCollectedLogs++;
                          }
                        }
                        for (const [lx, ly, lz] of tree.leaves) {
                          const k = `${lx},${ly},${lz}`;
                          if (!handledSet.has(k)) {
                            handledSet.add(k);
                            airCoords.push([lx, ly, lz]);
                          }
                        }
                        for (const [lx, ly, lz] of tree.coconuts) {
                          const k = `${lx},${ly},${lz}`;
                          if (!handledSet.has(k)) {
                            handledSet.add(k);
                            airCoords.push([lx, ly, lz]);
                            newlyCollectedCoconuts++;
                          }
                        }

                        if (newlyCollectedLogs > 0) {
                          addLoot(bMeta.dropItem ?? ItemId.WoodLog, newlyCollectedLogs);
                        }
                        if (newlyCollectedCoconuts > 0) {
                          addLoot(ItemId.Coconut, newlyCollectedCoconuts);
                        }

                        if (fallingTrees.length < 14) {
                          const pivot = new THREE.Group();
                          pivot.position.set(baseX + 0.5, baseY, baseZ + 0.5);
                          let tdx = baseX + 0.5 - dyn.pos.x;
                          let tdz = baseZ + 0.5 - dyn.pos.z;
                          const tLen = Math.hypot(tdx, tdz);
                          if (tLen < 0.05) {
                            tdx = 1;
                            tdz = 0;
                          } else {
                            tdx /= tLen;
                            tdz /= tLen;
                          }
                          const axis = new THREE.Vector3(tdz, 0, -tdx).normalize();
                          const logMat = new THREE.MeshLambertMaterial({
                            color: isInfTree
                              ? 0x3b1d4a
                              : isPalmTree
                              ? 0x85593b
                              : isWastelandTree
                              ? 0x766c5c
                              : 0x6d4c2f,
                            transparent: true,
                            opacity: 1,
                          });
                          const leafMat = new THREE.MeshLambertMaterial({
                            color: isInfTree ? 0x581c87 : isPalmTree ? 0x4ca638 : 0x3d7d2c,
                            transparent: true,
                            opacity: 1,
                          });
                          for (const [lx, ly, lz] of tree.logs) {
                            const m = new THREE.Mesh(_sharedUnitBoxGeo, logMat);
                            m.position.set(lx - baseX, ly - baseY + 0.5, lz - baseZ);
                            pivot.add(m);
                          }
                          for (const [lx, ly, lz] of tree.leaves) {
                            const m = new THREE.Mesh(_sharedUnitBoxGeo, leafMat);
                            m.position.set(lx - baseX, ly - baseY + 0.5, lz - baseZ);
                            pivot.add(m);
                          }
                          for (const [lx, ly, lz] of tree.coconuts) {
                            const m = new THREE.Mesh(_sharedUnitBoxGeo, logMat);
                            m.scale.setScalar(0.55);
                            m.position.set(lx - baseX, ly - baseY + 0.5, lz - baseZ);
                            pivot.add(m);
                          }
                          scene.add(pivot);
                          fallingTrees.push({
                            pivot,
                            axis,
                            age: 0,
                            impacted: false,
                            logMat,
                            leafMat,
                          });
                        }
                        continue;
                      }
                    }

                    handledSet.add(key);
                    const subReplace =
                      by <= WATER_LEVEL &&
                      (world.getWaterLevel(bx, by, bz) > 0 ||
                        world.isSubmergedAt(bx, by + 1, bz) ||
                        world.isSubmergedAt(bx + 1, by, bz) ||
                        world.isSubmergedAt(bx - 1, by, bz) ||
                        world.isSubmergedAt(bx, by, bz + 1) ||
                        world.isSubmergedAt(bx, by, bz - 1));
                    if (subReplace) {
                      waterCoords.push([bx, by, bz]);
                    } else {
                      airCoords.push([bx, by, bz]);
                    }

                    if (bid === BlockId.SulfurOre) {
                      addLoot(ItemId.Sulfur, 1 + Math.floor(Math.random() * 2));
                    } else if (bid === BlockId.CoalOre) {
                      addLoot(ItemId.Coal, 1 + Math.floor(Math.random() * 3));
                    } else if (bid === BlockId.IronOre) {
                      addLoot(ItemId.IronOre, 1);
                    } else if (bMeta.dropItem) {
                      addLoot(bMeta.dropItem, 1);
                    }
                  }
                }
              }

              if (airCoords.length > 0 || waterCoords.length > 0) {
                const poppedTorches = world.setBlocksBatch(airCoords, waterCoords);
                if (poppedTorches > 0) addLoot(ItemId.Torch, poppedTorches);
                const poppedOilLamps = world.consumePoppedOilLamps();
                if (poppedOilLamps > 0) addLoot(ItemId.OilLamp, poppedOilLamps);

                if (exploredChunksRef) {
                  for (const [tx, , tz] of airCoords) {
                    const mcx = Math.floor(tx / CHUNK_SIZE);
                    const mcz = Math.floor(tz / CHUNK_SIZE);
                    const mArr = exploredChunksRef.current.get(packMapChunkKey(mcx, mcz));
                    if (mArr) {
                      mArr[(tz - mcz * CHUNK_SIZE) * CHUNK_SIZE + (tx - mcx * CHUNK_SIZE)] =
                        world.getColumnMapColor(tx, tz);
                    }
                  }
                  for (const [tx, , tz] of waterCoords) {
                    const mcx = Math.floor(tx / CHUNK_SIZE);
                    const mcz = Math.floor(tz / CHUNK_SIZE);
                    const mArr = exploredChunksRef.current.get(packMapChunkKey(mcx, mcz));
                    if (mArr) {
                      mArr[(tz - mcz * CHUNK_SIZE) * CHUNK_SIZE + (tx - mcx * CHUNK_SIZE)] =
                        world.getColumnMapColor(tx, tz);
                    }
                  }
                  mapExploreDirty = true;
                }
                if (curSettings.shadowQuality === 'low') {
                  shadowRefreshPending = true;
                }
              }

              if (gm === 'survival') {
                for (const [dropId, totalCount] of lootMap) {
                  if (ITEMS[dropId] && totalCount > 0) {
                    cb.onAddItem(dropId, totalCount);
                  }
                }
              }

              const dynMobRes = mobManager.damageMobsInRadius(
                dyn.pos,
                4.6,
                1,
                15,
                gm === 'creative' || curDiff === 'adventure',
              );
              if (gm === 'survival') {
                for (const drop of dynMobRes.drops) {
                  cb.onAddItem(drop.itemId, drop.count);
                }
                if (dynMobRes.silver > 0) cb.onGainSilver?.(dynMobRes.silver);
              }
            }

            if (gm === 'survival') {
              const pDist = Math.hypot(
                pPos.x - dyn.pos.x,
                pPos.y + 0.9 - dyn.pos.y,
                pPos.z - dyn.pos.z,
              );
              if (pDist <= 4.6) {
                const pDmg = Math.max(1, Math.min(15, Math.round(1 + 14 * (1 - pDist / 4.6))));
                cb.onPlayerDamage(
                  pDmg,
                  dyn.isBossBomb ? 'Динамит Матери гоблинов' : 'Взрыв динамита',
                );
              }
            }
          }
        }

        for (let i = poisonFlasks.length - 1; i >= 0; i--) {
          const pf = poisonFlasks[i];
          pf.life -= dt;
          pf.vel.y -= 18 * dt;
          _scratchStep.copy(pf.vel).multiplyScalar(dt);
          _scratchNextPos.copy(pf.pos).add(_scratchStep);
          const stepLen = _scratchStep.length();
          if (stepLen > 0.0001) {
            _scratchStepDir.copy(_scratchStep).divideScalar(stepLen);
          } else {
            _scratchStepDir.copy(_rayDir);
          }
          const bHit = buildingManager.raycastBuilding(pf.pos, _scratchStepDir, stepLen + 0.15);
          const hitBuilding = Boolean(bHit && !(bHit.piece.kind === 'door' && bHit.piece.isOpen));
          const hitTerrain = world.isSolid(
            Math.floor(_scratchNextPos.x),
            Math.floor(_scratchNextPos.y),
            Math.floor(_scratchNextPos.z),
          );
          const hitMob = mobManager.raycastMob(pf.pos, _scratchStepDir, stepLen + 0.3);

          if (hitBuilding || hitTerrain || hitMob || pf.life <= 0) {
            const impactPos = hitMob ? hitMob.pos.clone() : _scratchNextPos.clone();
            scene.remove(pf.mesh);
            disposeObjectChildren(pf.mesh);
            poisonFlasks.splice(i, 1);

            if (pf.kind === 'infected') {
              const splash = mobManager.applyInfectedFlaskSplash(impactPos, gm === 'creative');
              const cloudMat = new THREE.MeshBasicMaterial({
                color: 0xc026d3,
                transparent: true,
                opacity: 0.52,
                depthWrite: false,
              });
              const cloudMesh = new THREE.Mesh(_sharedInfCloudGeo, cloudMat);
              cloudMesh.position.set(impactPos.x, impactPos.y + 0.5, impactPos.z);
              scene.add(cloudMesh);
              poisonClouds.push({ mesh: cloudMesh, life: 0.7, maxLife: 0.7 });
              soundEngine.playBlockBreak('glass');

              for (const k of splash.kills) {
                for (const drop of k.drops) {
                  cb.onAddItem(drop.itemId, drop.count);
                }
                if (k.silver > 0) cb.onGainSilver?.(k.silver);
                const lootParts = k.drops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
                if (k.silver > 0) lootParts.push(`Серебро +${k.silver}`);
                const summary = lootParts.length > 0 ? lootParts.join(', ') : 'Без добычи';
                cb.onToast(`Добыча: ${k.mobName}`, summary, 'info', ItemId.InfectedFlask);
              }
              if (splash.damagedLiving > 0 || splash.healedUndead > 0) {
                const parts: string[] = [];
                if (splash.damagedLiving > 0) {
                  parts.push(`Урон живым (${splash.damagedLiving}): 10`);
                }
                if (splash.healedUndead > 0) {
                  parts.push(`Исцелена нежить (${splash.healedUndead}): +10 ХП`);
                }
                cb.onToast('Склянка с заразой', parts.join(' · '), 'info', ItemId.InfectedFlask);
              }
            } else {
              const splash = mobManager.applyPoisonSplash(impactPos, gm === 'creative');
              const cloudMat = new THREE.MeshBasicMaterial({
                color: 0xa3e635,
                transparent: true,
                opacity: 0.48,
                depthWrite: false,
              });
              const cloudMesh = new THREE.Mesh(_sharedPoisonCloudGeo, cloudMat);
              cloudMesh.position.set(impactPos.x, impactPos.y + 0.45, impactPos.z);
              scene.add(cloudMesh);
              poisonClouds.push({ mesh: cloudMesh, life: 0.65, maxLife: 0.65 });
              soundEngine.playBlockBreak('glass');

              if (splash.affected > 0) {
                cb.onToast(
                  'Склянка с ядом',
                  `Отравлено мобов: ${splash.affected} (-25% ХП за 5с)`,
                  'info',
                  ItemId.PoisonFlask,
                );
              } else if (splash.immuneSkeletons > 0) {
                cb.onToast(
                  'Иммунитет к яду',
                  'Нежить не подвержена действию яда',
                  'warning',
                  ItemId.PoisonFlask,
                );
              } else if (splash.alreadyPoisoned > 0) {
                cb.onToast(
                  'Яд уже сработал',
                  'Повторно отравить одного и того же моба нельзя',
                  'warning',
                  ItemId.PoisonFlask,
                );
              }
            }
          } else {
            pf.pos.copy(_scratchNextPos);
            pf.mesh.position.copy(pf.pos);
            pf.mesh.rotation.x += dt * 9;
            pf.mesh.rotation.z += dt * 6;
          }
        }

        for (let i = poisonClouds.length - 1; i >= 0; i--) {
          const pc = poisonClouds[i];
          pc.life -= dt;
          if (pc.life <= 0) {
            scene.remove(pc.mesh);
            (pc.mesh.material as THREE.Material).dispose();
            poisonClouds.splice(i, 1);
          } else {
            const frac = pc.life / pc.maxLife;
            if (pc.isShockwave) {
              const s = 0.6 + (1 - frac) * (pc.maxScale ?? 6.0);
              pc.mesh.scale.set(s, s, s);
              (pc.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.68;
            } else {
              const s = 0.8 + (1 - frac) * 0.35;
              pc.mesh.scale.set(s, s, s);
              (pc.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.45;
            }
          }
        }

        // Falling Trees animation
        for (let i = fallingTrees.length - 1; i >= 0; i--) {
          const ft = fallingTrees[i];
          ft.age += dt;
          if (ft.age < 0.72) {
            const p = ft.age / 0.72;
            const ang = p * p * (Math.PI * 0.48);
            ft.pivot.quaternion.setFromAxisAngle(ft.axis, ang);
          } else if (ft.age < 0.9) {
            if (!ft.impacted) {
              ft.impacted = true;
              soundEngine.playBlockBreak('wood');
            }
            const b = (ft.age - 0.72) / 0.18;
            const ang = Math.PI * 0.48 - Math.sin(b * Math.PI) * 0.045;
            ft.pivot.quaternion.setFromAxisAngle(ft.axis, ang);
          } else if (ft.age < 1.3) {
            ft.pivot.quaternion.setFromAxisAngle(ft.axis, Math.PI * 0.48);
            ft.pivot.position.y -= dt * 0.45;
            const op = Math.max(0, 1 - (ft.age - 0.9) / 0.4);
            ft.logMat.opacity = op;
            ft.leafMat.opacity = op;
          } else {
            scene.remove(ft.pivot);
            ft.logMat.dispose();
            ft.leafMat.dispose();
            fallingTrees.splice(i, 1);
          }
        }

        // Dropped 3D Items Physics + Auto-Pickup + Out-of-Range Eviction
        const curPlayerPos = playerPosRef.current;
        const dropDespawnDistSq = (renderBlocksNow + 24) * (renderBlocksNow + 24);
        const dropVisibleDistSq = (renderBlocksNow + 4) * (renderBlocksNow + 4);
        _dropCenter.set(curPlayerPos.x, curPlayerPos.y + 0.9, curPlayerPos.z);
        for (let i = droppedItems.length - 1; i >= 0; i--) {
          const item = droppedItems[i];
          item.age += dt;
          item.pickupDelay = Math.max(0, item.pickupDelay - dt);
          const dxp = item.pos.x - curPlayerPos.x;
          const dzp = item.pos.z - curPlayerPos.z;
          const distXZSq = dxp * dxp + dzp * dzp;
          if (item.age >= 240 || distXZSq > dropDespawnDistSq) {
            scene.remove(item.mesh);
            disposeObjectChildren(item.mesh);
            droppedItems.splice(i, 1);
            continue;
          }

          const inVisRange = distXZSq <= dropVisibleDistSq;
          item.mesh.visible = inVisRange;
          if (!inVisRange) continue;

          item.vel.y -= 16 * dt;
          const nx = item.pos.x + item.vel.x * dt;
          if (!world.isSolid(Math.floor(nx), Math.floor(item.pos.y + 0.12), Math.floor(item.pos.z))) {
            item.pos.x = nx;
          } else {
            item.vel.x *= -0.35;
          }
          const nz = item.pos.z + item.vel.z * dt;
          if (!world.isSolid(Math.floor(item.pos.x), Math.floor(item.pos.y + 0.12), Math.floor(nz))) {
            item.pos.z = nz;
          } else {
            item.vel.z *= -0.35;
          }

          const ny = item.pos.y + item.vel.y * dt;
          const floorB = buildingManager.getFloorTopAt(item.pos.x, ny, item.pos.z);
          const floorS = stationManager.getTopAt(item.pos.x, ny, item.pos.z, 0.22);
          const floorEnt =
            floorB !== null && floorS !== null ? Math.max(floorB, floorS) : floorB ?? floorS;
          if (item.vel.y <= 0 && floorEnt !== null && ny <= floorEnt) {
            item.pos.y = floorEnt + 0.02;
            item.vel.y = 0;
            item.vel.x *= 0.8;
            item.vel.z *= 0.8;
          } else if (
            item.vel.y <= 0 &&
            world.isSolid(Math.floor(item.pos.x), Math.floor(ny), Math.floor(item.pos.z))
          ) {
            item.pos.y = Math.floor(ny) + 1.02;
            item.vel.y = 0;
            item.vel.x *= 0.8;
            item.vel.z *= 0.8;
          } else {
            item.pos.y = ny;
          }

          item.mesh.position.set(
            item.pos.x,
            item.pos.y + 0.14 + Math.sin(elapsed * 3.2 + i) * 0.05,
            item.pos.z,
          );
          item.mesh.rotation.y += dt * 1.9;

          if (item.pickupDelay <= 0 && item.pos.distanceToSquared(_dropCenter) < 1.45 * 1.45) {
            const picked = cb.onPickupDroppedItem?.(item.slot) ?? false;
            if (picked) {
              soundEngine.playBerryPick();
              scene.remove(item.mesh);
              disposeObjectChildren(item.mesh);
              droppedItems.splice(i, 1);
            }
          }
        }

        for (const f of furnMap.values()) {
          const fuelMult = f.burnRemaining > 0 ? (f.burnSpeedMult ?? 1.0) : 1.0;
          const speedMult = (f.isImproved ? 2.0 : 1.0) * fuelMult;
          const recipe =
            f.inputItem && f.inputCount > 0 ? SMELT_RECIPES[f.inputItem] : null;
          const canOutput =
            recipe &&
            (!f.outputItem || f.outputItem === recipe.output) &&
            f.outputCount < 64;

          if (f.burnRemaining > 0) {
            f.burnRemaining = Math.max(0, f.burnRemaining - dt);
          }

          if (recipe && canOutput && f.burnRemaining <= 0 && f.fuelItem && f.fuelCount > 0) {
            const fuelDef = ITEMS[f.fuelItem];
            const fuelSec = fuelDef.fuelSeconds || 8;
            f.fuelCount -= 1;
            if (f.fuelCount <= 0) f.fuelItem = null;
            f.burnTotal = fuelSec;
            f.burnRemaining = fuelSec;
            f.burnSpeedMult = fuelDef.fuelSpeedMult ?? 1.0;
          }

          if (recipe && canOutput && f.burnRemaining > 0) {
            const activeSpeedMult = (f.isImproved ? 2.0 : 1.0) * (f.burnSpeedMult ?? 1.0);
            f.smeltTotal = recipe.seconds / activeSpeedMult;
            f.smeltProgress += dt;
            if (f.smeltProgress >= f.smeltTotal) {
              f.smeltProgress = 0;
              f.inputCount -= 1;
              if (f.inputCount <= 0) f.inputItem = null;
              f.outputItem = recipe.output;
              f.outputCount += recipe.outputCount;
              soundEngine.playCraftComplete();
              cb.onToast(
                f.isImproved ? 'Улучшенная печь' : 'Печь',
                `Готово: ${ITEMS[recipe.output].name}`,
                'craft',
                recipe.output,
              );
            }
          } else {
            f.smeltProgress = 0;
          }

          if (activeFKey === f.key) {
            cb.onFurnaceTickUpdate({ ...f });
          }
        }

        // Grinders processing & 3D roller animation
        const activeGrinderIds = new Set<string>();
        const gMap = stateRef.current.grindersMap;
        if (gMap) {
          for (const g of gMap.values()) {
            if (g.inputCount >= 2 && g.cutterDurability > 0 && g.outputCount < 64) {
              activeGrinderIds.add(g.id);
              g.progress += dt;
              if (g.progress >= g.totalSeconds) {
                g.progress = 0;
                g.inputCount = Math.max(0, g.inputCount - 2);
                g.outputCount += 1;
                g.cutterDurability = Math.max(0, g.cutterDurability - 1);
                soundEngine.playCraftComplete();
                cb.onToast('Измельчитель', 'Готово: Целлюлоза ×1', 'craft', ItemId.Cellulose);
              }
            } else {
              g.progress = 0;
            }
            if (stateRef.current.activeGrinderId === g.id) {
              cb.onGrinderTickUpdate?.({ ...g });
            }
          }
        }
        stationManager.tickAnimations(dt, activeGrinderIds);
      }

      // Player movement, swimming, crouching, thorny seaweed & creative flight
      const pVel = playerVelRef.current;
      const feetInWater = world.isSubmergedAt(
        Math.floor(pPos.x),
        Math.floor(pPos.y + 0.2),
        Math.floor(pPos.z),
      );
      const headUnderWater = world.isSubmergedAt(
        Math.floor(pPos.x),
        Math.floor(pPos.y + 1.48),
        Math.floor(pPos.z),
      );
      const inWater = feetInWater || headUnderWater;
      const isInfectedUnderwater = headUnderWater && world.isInfectedAt(pPos.x, pPos.z);
      world.setUnderwater(headUnderWater);

      if (inWater !== wasInWater) {
        wasInWater = inWater;
        if (!paused && !dead) {
          soundEngine.playWaterSplash(inWater, inWater && pVel.y < -3.2);
        }
      }

      if (headUnderWater !== wasUnderwater || isInfectedUnderwater !== wasInfectedUnderwater) {
        const enteredSubmerged = headUnderWater && !wasUnderwater;
        wasUnderwater = headUnderWater;
        wasInfectedUnderwater = isInfectedUnderwater;
        if (enteredSubmerged && !paused && !dead) {
          soundEngine.playSubmerge();
        }
        cb.onUnderwaterChange(headUnderWater, isInfectedUnderwater);
      }

      audioEnvTimer -= dt;
      if (audioEnvTimer <= 0) {
        audioEnvTimer = 0.18;
        soundEngine.updateEnvironment({
          biome: world.getBiomeNameAt(pPos.x, pPos.z),
          isCave: smoothSkyLight < 0.48,
          isUnderwater: headUnderWater,
          isInfected: smoothInfectedFactor > 0.35,
          isRaining: isRainingNow && smoothSkyLight > 0.55,
          dayFactor,
          active: !paused && !dead,
        });
      }

      if (headUnderWater) {
        _finalSkyColor.lerp(
          isInfectedUnderwater ? _infectedUnderwaterFogColor : _underwaterFogColor,
          0.86,
        );
        (scene.background as THREE.Color).copy(_finalSkyColor);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.copy(_finalSkyColor);
          scene.fog.near = 2.0;
          scene.fog.far = isInfectedUnderwater ? 15.0 : 18.0;
        }
      }

      if (playerPoseRef) {
        playerPoseRef.current.x = pPos.x;
        playerPoseRef.current.z = pPos.z;
        playerPoseRef.current.yaw = yaw;
      }

      let isCrouchingNow = false;

      const isPlayerStunned = Boolean(stateRef.current.isStunned);
      const effectiveMiningDown =
        !isPlayerStunned &&
        (isLeftMouseDown || Boolean(!paused && !modal && !dead && !bwOpen && mInput?.primaryHeld));

      autoJumpCooldown = Math.max(0, autoJumpCooldown - dt);

      if (!paused && !modal && !dead) {
        const kb = curSettings.pcControls.keybindings;
        const isForwardKey = Boolean(keys[kb.forward]);
        const isBackwardKey = Boolean(keys[kb.backward]);
        const isLeftKey = Boolean(keys[kb.left]);
        const isRightKey = Boolean(keys[kb.right]);
        const isJumpKey = Boolean(keys[kb.jump]);
        const isSprintKeyHeld = Boolean(
          keys[kb.sprint] || (kb.sprint === 'ShiftLeft' && keys['ShiftRight']),
        );
        const isCrouchKeyHeld = Boolean(
          keys[kb.crouch] ||
            (kb.crouch === 'KeyC' && (keys['ControlLeft'] || keys['ControlRight'])),
        );

        _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        _moveRight.crossVectors(_camForward, _up).normalize();

        let moveX = 0;
        let moveZ = 0;
        if (!isPlayerStunned) {
          if (isForwardKey) {
            moveX += _camForward.x;
            moveZ += _camForward.z;
          }
          if (isBackwardKey) {
            moveX -= _camForward.x;
            moveZ -= _camForward.z;
          }
          if (isRightKey) {
            moveX += _moveRight.x;
            moveZ += _moveRight.z;
          }
          if (isLeftKey) {
            moveX -= _moveRight.x;
            moveZ -= _moveRight.z;
          }
        }

        const hasKeyMove = moveX !== 0 || moveZ !== 0;
        const joyX = isPlayerStunned ? 0 : mInput?.moveX ?? 0;
        const joyY = isPlayerStunned ? 0 : mInput?.moveY ?? 0;
        const joyMag = Math.min(1, Math.hypot(joyX, joyY));
        if (joyMag > 0.001) {
          moveX += _camForward.x * joyY + _moveRight.x * joyX;
          moveZ += _camForward.z * joyY + _moveRight.z * joyX;
        }

        _moveForward.set(moveX, 0, moveZ);
        const rawLen = _moveForward.length();
        if (rawLen > 1) {
          _moveForward.divideScalar(rawLen);
        } else if (!hasKeyMove && joyMag > 0.001 && rawLen > 0.001) {
          const analogScale = 0.35 + 0.65 * joyMag;
          _moveForward.multiplyScalar(analogScale / rawLen);
        } else if (rawLen > 0.001) {
          _moveForward.divideScalar(rawLen);
        }

        const isMoving = _moveForward.lengthSq() > 0.001;
        if (!isMoving && curSettings.pcControls.toggleSprint) {
          pcSprintToggled = false;
        }
        if (inWater || isFlying) {
          pcCrouchToggled = false;
        }

        const pcCrouchActive = curSettings.pcControls.toggleCrouch ? pcCrouchToggled : isCrouchKeyHeld;
        const pcSprintActive = curSettings.pcControls.toggleSprint ? pcSprintToggled : isSprintKeyHeld;
        const autoJoySprint = Boolean(
          mInput &&
            curSettings.mobileControls.autoSprint &&
            joyY > 0.8 &&
            Math.abs(joyX) < 0.58,
        );

        isCrouchingNow =
          !isFlying &&
          !inWater &&
          (pcCrouchActive || Boolean(mInput?.crouchToggled));

        if (mountedCamelIdLocal && (isFlying || inWater || isCrouchingNow)) {
          pcCrouchToggled = false;
          setMountedCamel(null);
        }

        const isSprinting =
          !isFlying &&
          !inWater &&
          !isCrouchingNow &&
          isMoving &&
          (pcSprintActive || Boolean(mInput?.sprintToggled) || autoJoySprint);
        mudSlowTimer = Math.max(0, mudSlowTimer - dt);
        const standingMud =
          !isFlying &&
          (world.getBlock(Math.floor(pPos.x), Math.floor(pPos.y - 0.15), Math.floor(pPos.z)) ===
            BlockId.Mud ||
            world.getBlock(Math.floor(pPos.x), Math.floor(pPos.y + 0.1), Math.floor(pPos.z)) ===
              BlockId.Mud);
        const mudSpeedMult = (standingMud ? 0.7 : 1.0) * (mudSlowTimer > 0 ? 0.6 : 1.0);
        let touchingThornyBush = false;
        if (!isFlying) {
          const minBx = Math.floor(pPos.x - 0.24);
          const maxBx = Math.floor(pPos.x + 0.24);
          const minBy = Math.floor(pPos.y);
          const maxBy = Math.floor(pPos.y + 1.45);
          const minBz = Math.floor(pPos.z - 0.24);
          const maxBz = Math.floor(pPos.z + 0.24);
          for (let tx = minBx; tx <= maxBx && !touchingThornyBush; tx++) {
            for (let ty = minBy; ty <= maxBy && !touchingThornyBush; ty++) {
              for (let tz = minBz; tz <= maxBz; tz++) {
                const tb = world.getBlock(tx, ty, tz);
                if (
                  tb === BlockId.ThornyBush ||
                  tb === BlockId.BlackberryBushRipe ||
                  tb === BlockId.BlackberryBushEmpty
                ) {
                  touchingThornyBush = true;
                  break;
                }
              }
            }
          }
        }
        const thornyBushMult = touchingThornyBush ? 0.3 : 1.0;
        const hasBreathAmulet =
          stateRef.current.armor?.magic?.itemId === ItemId.BreathAmulet ||
          stateRef.current.armor?.magic2?.itemId === ItemId.BreathAmulet;
        const curMoveBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
        const seaVortexSpeedMult = seaVortexTimer > 0 ? 1.4 : 1.0;
        const speed = (isFlying
          ? 10.0
          : inWater
          ? 2.25 *
            (hasBreathAmulet ? 1.25 : 1.0) *
            (mudSlowTimer > 0 ? 0.6 : 1.0) *
            thornyBushMult *
            (1 + curMoveBuffs.swimSpeedPct)
          : mountedCamelIdLocal
          ? (isSprinting ? 5.2 : 2.1) * mudSpeedMult * thornyBushMult * (1 + curMoveBuffs.moveSpeedPct)
          : (isCrouchingNow
              ? 3.05 * 0.55 * (1 + curMoveBuffs.moveSpeedPct + curMoveBuffs.crouchSpeedPct)
              : (isSprinting ? 5.15 : 3.05) * (1 + curMoveBuffs.moveSpeedPct)) *
            (hasBreathAmulet ? 0.8 : 1.0) *
            mudSpeedMult *
            thornyBushMult) * seaVortexSpeedMult;
        let flowVx = 0;
        let flowVz = 0;
        if (inWater && !isFlying) {
          world.getWaterFlowVector(pPos.x, pPos.y + 0.3, pPos.z, _waterFlowVec);
          flowVx = _waterFlowVec.x * 1.55;
          flowVz = _waterFlowVec.z * 1.55;
          if (mobManager.getActiveWhirlpoolPullAt(pPos, _waterFlowVec)) {
            flowVx += _waterFlowVec.x;
            flowVz += _waterFlowVec.z;
            pVel.y += _waterFlowVec.y * dt;
          }
        }
        // Giant Octopus Phase 3/5 vortex pull & 10 dmg/s close-range damage (clinging to solid blocks resists pull)
        if (!isFlying) {
          const octoPull = mobManager.getActiveOctopusVortexPullAt(pPos, _waterFlowVec);
          if (octoPull.pulling) {
            const pxf = pPos.x;
            const pyf = Math.floor(pPos.y + 0.55);
            const pzf = pPos.z;
            const isClingingToBlock =
              isCrouchingNow ||
              world.isSolid(Math.floor(pxf + 0.56), pyf, Math.floor(pzf)) ||
              world.isSolid(Math.floor(pxf - 0.56), pyf, Math.floor(pzf)) ||
              world.isSolid(Math.floor(pxf), pyf, Math.floor(pzf + 0.56)) ||
              world.isSolid(Math.floor(pxf), pyf, Math.floor(pzf - 0.56));
            if (!isClingingToBlock) {
              flowVx += _waterFlowVec.x;
              flowVz += _waterFlowVec.z;
              if (inWater) pVel.y += _waterFlowVec.y * dt;
            }
            if (octoPull.closeDmgPerSec > 0 && gm !== 'creative' && curDiff !== 'adventure') {
              octopusVortexDmgAccum += octoPull.closeDmgPerSec * dt;
              if (octopusVortexDmgAccum >= 5.0) {
                octopusVortexDmgAccum -= 5.0;
                damageShake = Math.max(damageShake, 0.32);
                cb.onPlayerDamage(5.0, octoPull.bossName || 'Вихрь гигантского осьминога');
              }
            }
          } else {
            octopusVortexDmgAccum = 0;
          }
        }
        let footBlock =
          !isFlying && !inWater && grounded
            ? world.getBlock(Math.floor(pPos.x), Math.floor(pPos.y - 0.15), Math.floor(pPos.z))
            : BlockId.Air;
        if (footBlock === BlockId.Air && !isFlying && !inWater && grounded) {
          footBlock = world.getBlock(Math.floor(pPos.x), Math.floor(pPos.y - 0.35), Math.floor(pPos.z));
        }
        const onIceSurface =
          !isFlying &&
          !inWater &&
          grounded &&
          (footBlock === BlockId.Ice || footBlock === BlockId.FragileIce);
        const horizDamp = onIceSurface ? 1.65 : 14;
        pVel.x = THREE.MathUtils.damp(pVel.x, _moveForward.x * speed + flowVx, horizDamp, dt);
        pVel.z = THREE.MathUtils.damp(pVel.z, _moveForward.z * speed + flowVz, horizDamp, dt);

        const nextActivity: 'idle' | 'walk' | 'exertion' =
          isSprinting || inWater || effectiveMiningDown || swingAnim > 0.15
            ? 'exertion'
            : isMoving
            ? 'walk'
            : 'idle';
        if (nextActivity !== lastActivityRate) {
          lastActivityRate = nextActivity;
          cb.onActivityUpdate?.(nextActivity);
        }

        const jumpInputHeld = !isPlayerStunned && (isJumpKey || Boolean(mInput?.jumpHeld));
        const descendInputHeld = !isPlayerStunned && (isSprintKeyHeld || Boolean(mInput?.descendHeld));

        if (isFlying) {
          airPeakY = pPos.y;
          grounded = false;
          if (jumpInputHeld) {
            pVel.y = THREE.MathUtils.damp(pVel.y, 7.6, 10, dt);
          } else if (descendInputHeld) {
            pVel.y = THREE.MathUtils.damp(pVel.y, -7.6, 10, dt);
          } else {
            pVel.y = THREE.MathUtils.damp(pVel.y, 0, 12, dt);
          }
        } else if (inWater) {
          airPeakY = pPos.y;
          if (jumpInputHeld) {
            pVel.y = THREE.MathUtils.damp(pVel.y, 3.8, 8, dt);
          } else if (descendInputHeld) {
            pVel.y = THREE.MathUtils.damp(pVel.y, -3.2, 8, dt);
          } else {
            pVel.y = THREE.MathUtils.damp(pVel.y, -0.55, 5, dt);
          }
        } else {
          pVel.y -= 23 * dt;
          if (jumpInputHeld && grounded) {
            pVel.y = 7.9;
            grounded = false;
            soundEngine.playJump();
          }
        }

        // Un-wedge player if head or feet ever slightly overlap an overhead/floor block (e.g. creative flight)
        if (collidesAt(pPos.x, pPos.y + 0.05, pPos.z)) {
          for (let step = 1; step <= 14; step++) {
            const downY = pPos.y - step * 0.05;
            if (!collidesAt(pPos.x, downY, pPos.z)) {
              pPos.y = downY;
              break;
            }
            const upY = pPos.y + step * 0.05;
            if (!collidesAt(pPos.x, upY, pPos.z)) {
              pPos.y = upY;
              break;
            }
          }
        }

        const boundLim = WORLD_BOUND_LIMIT - 2;
        let xBlocked = false;
        let zBlocked = false;
        const nextX = Math.max(-boundLim, Math.min(boundLim, pPos.x + pVel.x * dt));
        if (!collidesAt(nextX, pPos.y + 0.05, pPos.z)) {
          if (isCrouchingNow && grounded && !hasGroundSupport(nextX, pPos.y, pPos.z)) {
            pVel.x = 0;
          } else {
            pPos.x = nextX;
          }
        } else if (
          inWater &&
          !isFlying &&
          isMoving &&
          !collidesAt(nextX, pPos.y + 1.05, pPos.z) &&
          !collidesAt(pPos.x, pPos.y + 1.05, pPos.z)
        ) {
          // Effortless step-up assist from water onto shoreline sand bank
          pPos.x = nextX;
          pPos.y = Math.max(pPos.y, Math.floor(pPos.y) + 1.01);
          pVel.y = Math.max(pVel.y, 4.2);
        } else {
          pVel.x = 0;
          xBlocked = true;
        }

        const nextZ = Math.max(-boundLim, Math.min(boundLim, pPos.z + pVel.z * dt));
        if (!collidesAt(pPos.x, pPos.y + 0.05, nextZ)) {
          if (isCrouchingNow && grounded && !hasGroundSupport(pPos.x, pPos.y, nextZ)) {
            pVel.z = 0;
          } else {
            pPos.z = nextZ;
          }
        } else if (
          inWater &&
          !isFlying &&
          isMoving &&
          !collidesAt(pPos.x, pPos.y + 1.05, nextZ) &&
          !collidesAt(pPos.x, pPos.y + 1.05, pPos.z)
        ) {
          pPos.z = nextZ;
          pPos.y = Math.max(pPos.y, Math.floor(pPos.y) + 1.01);
          pVel.y = Math.max(pVel.y, 4.2);
        } else {
          pVel.z = 0;
          zBlocked = true;
        }

        if (
          (xBlocked || zBlocked) &&
          curSettings.autoJump &&
          grounded &&
          !inWater &&
          !isFlying &&
          !isCrouchingNow &&
          !isPlayerStunned &&
          !mountedCamelIdLocal &&
          isMoving &&
          !jumpInputHeld &&
          autoJumpCooldown <= 0
        ) {
          const stepDirX =
            Math.abs(_moveForward.x) > 0.05 ? Math.sign(_moveForward.x) : Math.sign(nextX - pPos.x);
          const stepDirZ =
            Math.abs(_moveForward.z) > 0.05 ? Math.sign(_moveForward.z) : Math.sign(nextZ - pPos.z);
          const probeStepX = Math.max(-boundLim, Math.min(boundLim, pPos.x + stepDirX * 0.2));
          const probeStepZ = Math.max(-boundLim, Math.min(boundLim, pPos.z + stepDirZ * 0.2));
          const headroomClear = !collidesAt(pPos.x, pPos.y + 1.06, pPos.z);
          const canAutoJumpX =
            xBlocked && stepDirX !== 0 && !collidesAt(probeStepX, pPos.y + 1.06, pPos.z);
          const canAutoJumpZ =
            zBlocked && stepDirZ !== 0 && !collidesAt(pPos.x, pPos.y + 1.06, probeStepZ);
          if (headroomClear && (canAutoJumpX || canAutoJumpZ)) {
            pVel.y = 7.9;
            grounded = false;
            autoJumpCooldown = 0.26;
            soundEngine.playJump();
          }
        }

        const nextY = pPos.y + pVel.y * dt;
        const floorBuildingTop = buildingManager.getFloorTopAt(pPos.x, nextY, pPos.z);
        const floorStationTop = stationManager.getTopAt(pPos.x, nextY, pPos.z, 0.28);
        const floorEntityTop =
          floorBuildingTop !== null && floorStationTop !== null
            ? Math.max(floorBuildingTop, floorStationTop)
            : floorBuildingTop ?? floorStationTop;

        if (pVel.y <= 0) {
          const curFallBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
          const fallDmgMult = Math.max(0, 1 - curFallBuffs.fallDamageReductionPct);
          if (floorEntityTop !== null && nextY <= floorEntityTop) {
            if (!grounded && !inWater) {
              const fallBlocks = airPeakY - pPos.y;
              if (fallBlocks > 0.75) {
                soundEngine.playLand(fallBlocks > 2.4);
              }
              if (fallBlocks > 3.05) {
                const extra = fallBlocks - 3.0;
                const fallDmg = Number(
                  ((extra * 1.6 + Math.pow(extra, 1.35) * 0.6) * fallDmgMult).toFixed(1),
                );
                if (fallDmg > 0) {
                  damageShake = Math.max(damageShake, 0.28);
                  cb.onPlayerDamage(fallDmg, 'Падение с высоты');
                }
              }
            }
            pPos.y = floorEntityTop + 0.001;
            pVel.y = 0;
            grounded = true;
            airPeakY = pPos.y;
          } else if (collidesAt(pPos.x, nextY, pPos.z)) {
            if (!grounded && !inWater) {
              const fallBlocks = airPeakY - pPos.y;
              if (fallBlocks > 0.75) {
                soundEngine.playLand(fallBlocks > 2.4);
              }
              if (fallBlocks > 3.05) {
                const extra = fallBlocks - 3.0;
                const fallDmg = Number(
                  ((extra * 1.6 + Math.pow(extra, 1.35) * 0.6) * fallDmgMult).toFixed(1),
                );
                if (fallDmg > 0) {
                  damageShake = Math.max(damageShake, 0.28);
                  cb.onPlayerDamage(fallDmg, 'Падение с высоты');
                }
              }
            }
            const clampedFootY = Math.floor(nextY) + 1.001;
            if (!collidesAt(pPos.x, clampedFootY, pPos.z)) {
              pPos.y = clampedFootY;
            }
            pVel.y = 0;
            grounded = true;
            airPeakY = pPos.y;
          } else {
            pPos.y = nextY;
            grounded = false;
            if (pPos.y > airPeakY) airPeakY = pPos.y;
          }
        } else {
          if (collidesAt(pPos.x, nextY, pPos.z)) {
            const ceilMaxY = Math.floor(nextY + 1.72) - 1.72 - 0.01;
            if (ceilMaxY > pPos.y - 0.15 && !collidesAt(pPos.x, ceilMaxY, pPos.z)) {
              pPos.y = ceilMaxY;
            }
            pVel.y = 0;
          } else {
            pPos.y = nextY;
            grounded = false;
            if (pPos.y > airPeakY) airPeakY = pPos.y;
          }
        }

        if (grounded && !isFlying && floorEntityTop === null) {
          world.touchFragileIce(
            Math.floor(pPos.x),
            Math.floor(pPos.y - 0.35),
            Math.floor(pPos.z),
            dt,
          );
        }

        // ThornySeaweed 1 HP/sec contact damage in Infected Water
        if (gm === 'survival' && inWater) {
          let touchingThorns = false;
          const minTx = Math.floor(pPos.x - 0.22);
          const maxTx = Math.floor(pPos.x + 0.22);
          const minTy = Math.floor(pPos.y);
          const maxTy = Math.floor(pPos.y + 1.5);
          const minTz = Math.floor(pPos.z - 0.22);
          const maxTz = Math.floor(pPos.z + 0.22);
          for (let tx = minTx; tx <= maxTx && !touchingThorns; tx++) {
            for (let ty = minTy; ty <= maxTy && !touchingThorns; ty++) {
              for (let tz = minTz; tz <= maxTz; tz++) {
                if (world.getBlock(tx, ty, tz) === BlockId.ThornySeaweed) {
                  touchingThorns = true;
                  break;
                }
              }
            }
          }
          if (touchingThorns) {
            thornyDmgTimer -= dt;
            if (thornyDmgTimer <= 0) {
              thornyDmgTimer = 1.0;
              damageShake = Math.max(damageShake, 0.22);
              cb.onPlayerDamage(1, 'Колючие водоросли');
            }
          } else {
            thornyDmgTimer = Math.min(thornyDmgTimer, 0.2);
          }
        }

        if (mountedCamelIdLocal) {
          if (!mobManager.updateMountedCamel(mountedCamelIdLocal, pPos, yaw, dt)) {
            setMountedCamel(null);
          }
        }

        // ThornyBush / BlackberryBush 0.5 HP / 0.5s contact damage
        if (gm === 'survival' && !isFlying) {
          let insideThornyBush = false;
          const minBx = Math.floor(pPos.x - 0.24);
          const maxBx = Math.floor(pPos.x + 0.24);
          const minBy = Math.floor(pPos.y);
          const maxBy = Math.floor(pPos.y + 1.45);
          const minBz = Math.floor(pPos.z - 0.24);
          const maxBz = Math.floor(pPos.z + 0.24);
          for (let tx = minBx; tx <= maxBx && !insideThornyBush; tx++) {
            for (let ty = minBy; ty <= maxBy && !insideThornyBush; ty++) {
              for (let tz = minBz; tz <= maxBz; tz++) {
                const tb = world.getBlock(tx, ty, tz);
                if (
                  tb === BlockId.ThornyBush ||
                  tb === BlockId.BlackberryBushRipe ||
                  tb === BlockId.BlackberryBushEmpty
                ) {
                  insideThornyBush = true;
                  break;
                }
              }
            }
          }
          if (insideThornyBush) {
            thornyBushDmgTimer -= dt;
            if (thornyBushDmgTimer <= 0) {
              thornyBushDmgTimer = 0.5;
              damageShake = Math.max(damageShake, 0.16);
              cb.onPlayerDamage(0.5, 'Колючие заросли');
            }
          } else {
            thornyBushDmgTimer = Math.min(thornyBushDmgTimer, 0.15);
          }

          // Cactus 1 HP / 0.6s contact damage in Desert
          let touchingCactus = false;
          const minCx = Math.floor(pPos.x - 0.34);
          const maxCx = Math.floor(pPos.x + 0.34);
          const minCy = Math.floor(pPos.y);
          const maxCy = Math.floor(pPos.y + 1.5);
          const minCz = Math.floor(pPos.z - 0.34);
          const maxCz = Math.floor(pPos.z + 0.34);
          for (let cx = minCx; cx <= maxCx && !touchingCactus; cx++) {
            for (let cy = minCy; cy <= maxCy && !touchingCactus; cy++) {
              for (let cz = minCz; cz <= maxCz; cz++) {
                if (world.getBlock(cx, cy, cz) === BlockId.Cactus) {
                  touchingCactus = true;
                  break;
                }
              }
            }
          }
          if (touchingCactus) {
            cactusDmgTimer -= dt;
            if (cactusDmgTimer <= 0) {
              cactusDmgTimer = 0.6;
              damageShake = Math.max(damageShake, 0.18);
              cb.onPlayerDamage(1, 'Кактус');
            }
          } else {
            cactusDmgTimer = Math.min(cactusDmgTimer, 0.15);
          }
        }

        const isNight = cycleSeconds >= dayDuration && cycleSeconds < 1800;
        const { collectedSacks } = settlementManager.updateNearPlayer(pPos, dt, isNight, renderBlocksNow);
        if (collectedSacks > 0) {
          cb.onAddItem(ItemId.ResourceSack, collectedSacks);
          soundEngine.playBerryPick();
          cb.onToast(
            'Найден мешок с ресурсами',
            `Мешок с ресурсами ×${collectedSacks} · Откройте ЛКМ в инвентаре`,
            'craft',
            ItemId.ResourceSack,
          );
        }

        scarecrowManager.tick(dt);
        mobManager.update(
          dt,
          pPos,
          isNight,
          gm === 'creative' || curDiff === 'adventure',
          (dmg, sourceName, attackerMobId, poison) => {
            if (stateRef.current.gameMode === 'creative') return;
            damageShake = Math.max(damageShake, 0.34);
            cb.onPlayerDamage(dmg, sourceName, attackerMobId, poison);
          },
          (mobName, drops, _xp, silver) => {
            const curMobBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
            const finalDrops = drops.map((dr) => ({
              ...dr,
              count: dr.count + (curMobBuffs.luckPct > 0 && Math.random() < curMobBuffs.luckPct ? 1 : 0),
            }));
            for (const drop of finalDrops) {
              cb.onAddItem(drop.itemId, drop.count);
            }
            if (silver > 0) cb.onGainSilver?.(silver);
            const parts = finalDrops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
            if (silver > 0) parts.push(`Серебро +${silver}`);
            const summary = parts.length > 0 ? parts.join(', ') : 'Без добычи';
            cb.onToast(`Добыча (яд): ${mobName}`, summary, 'info');
          },
          curSettings.renderDistance * CHUNK_SIZE,
          (xp, isDeathDrop, syncId) => {
            if (xp > 0) cb.onGainXp?.(xp, isDeathDrop, syncId);
          },
          heldIsLightItem || offhandIsLightItem,
          (mobName, damage, isCrit, killed, drops, silver) => {
            soundEngine.playMeleeHit(isCrit);
            cb.onHitMarker?.({
              damage: Number(damage.toFixed(1)),
              isCrit,
              nonce: Date.now() + Math.random(),
            });
            if (killed) {
              const curMobBuffs = stateRef.current.buffStats ?? DEFAULT_BUFF_STATS;
              const finalDrops = drops.map((dr) => ({
                ...dr,
                count: dr.count + (curMobBuffs.luckPct > 0 && Math.random() < curMobBuffs.luckPct ? 1 : 0),
              }));
              for (const drop of finalDrops) {
                cb.onAddItem(drop.itemId, drop.count);
              }
              if (silver > 0) cb.onGainSilver?.(silver);
              const parts = finalDrops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
              if (silver > 0) parts.push(`Серебро +${silver}`);
              const summary = parts.length > 0 ? parts.join(', ') : 'Без добычи';
              cb.onToast(`Добыча: ${mobName}`, summary, 'info');
            }
          },
          getPlayerAimDir(_rayDir),
          (secs) => {
            cb.onPlayerInked?.(secs);
          },
          (dirX, dirZ, force) => {
            pVel.x += dirX * force;
            pVel.z += dirZ * force;
            pVel.y = Math.max(pVel.y, 3.6);
            damageShake = Math.max(damageShake, 0.35);
          },
          (secs) => {
            if (stateRef.current.gameMode === 'creative') return;
            mudSlowTimer = Math.max(mudSlowTimer, secs);
          },
          (origin, vel) => {
            const dynMesh = buildHeldItemModel(ItemId.Dynamite);
            dynMesh.position.copy(origin);
            scene.add(dynMesh);
            activeDynamites.push({
              pos: origin.clone(),
              vel: vel.clone(),
              fuse: 1.65,
              mesh: dynMesh,
              isBossBomb: true,
            });
          },
          (prevPos, nextPos, damage) => {
            if (!stateRef.current.isMultiplayer || !stateRef.current.friendlyFire) return false;
            const hitRemote = remotePlayerManager.checkArrowHit(prevPos, nextPos);
            if (!hitRemote) return false;
            const dx = nextPos.x - prevPos.x;
            const dz = nextPos.z - prevPos.z;
            const dLen = Math.hypot(dx, dz) || 1;
            const isCrit = damage >= 4.75;
            soundEngine.playArrowHit(true, isCrit);
            cb.onHitMarker?.({
              damage: Number(damage.toFixed(1)),
              isCrit,
              nonce: Date.now() + Math.random(),
            });
            cb.onPvpHit?.(hitRemote.accountId, Number(damage.toFixed(1)), isCrit, dx / dLen, dz / dLen);
            return true;
          },
          Boolean(stateRef.current.playerInjured),
        );

        // Sea Earrings Ultimate Active Tick & Wind Blast End Knockback
        if (seaVortexTimer > 0) {
          if (
            stateRef.current.armor?.magic?.itemId !== ItemId.SeaEarrings &&
            stateRef.current.armor?.magic2?.itemId !== ItemId.SeaEarrings
          ) {
            seaVortexTimer = 0;
            seaVortexGroup.visible = false;
          } else {
            seaVortexTimer = Math.max(0, seaVortexTimer - dt);
            seaVortexGroup.visible = true;
            seaVortexGroup.position.set(pPos.x, pPos.y + 0.08, pPos.z);
            seaVortexGroup.rotation.y += dt * 7.8;
            seaVortexMat.opacity = 0.42 + Math.sin(elapsed * 12) * 0.14;
            mobManager.applySeaVortexTick(
              pPos,
              3.0,
              5.0,
              dt,
              gm === 'creative' || curDiff === 'adventure',
              (mobName, drops, silver) => {
                for (const drop of drops) cb.onAddItem(drop.itemId, drop.count);
                if (silver > 0) cb.onGainSilver?.(silver);
                const parts = drops.map((dr) => `${ITEMS[dr.itemId].name} ×${dr.count}`);
                if (silver > 0) parts.push(`Серебро +${silver}`);
                cb.onToast(`Добыча (вихрь): ${mobName}`, parts.length > 0 ? parts.join(', ') : 'Без добычи', 'info');
              },
            );
            if (stateRef.current.isMultiplayer && stateRef.current.friendlyFire) {
              seaVortexPvpTimer -= dt;
              if (seaVortexPvpTimer <= 0) {
                seaVortexPvpTimer = 0.5;
                const nearbyPlayers = remotePlayerManager.getPlayersWithinRadius(pPos, 3.0);
                for (const rp of nearbyPlayers) {
                  const dx = pPos.x - rp.pos.x;
                  const dz = pPos.z - rp.pos.z;
                  const dLen = Math.hypot(dx, dz) || 1;
                  cb.onPvpHit?.(rp.accountId, 2.5, false, dx / dLen, dz / dLen);
                }
              }
            }
            if (seaVortexTimer <= 0) {
              seaVortexGroup.visible = false;
              mobManager.applyWindBlastKnockback(pPos, 4.5, 4.0);
              soundEngine.playWindBlast();
              windBlastTimer = 0.36;
              windBlastMesh.visible = true;
              windBlastMesh.position.set(pPos.x, pPos.y + 0.45, pPos.z);
              windBlastMesh.scale.setScalar(0.5);
              if (stateRef.current.isMultiplayer && stateRef.current.friendlyFire) {
                const pushPlayers = remotePlayerManager.getPlayersWithinRadius(pPos, 4.5);
                for (const rp of pushPlayers) {
                  const dx = rp.pos.x - pPos.x;
                  const dz = rp.pos.z - pPos.z;
                  const dLen = Math.hypot(dx, dz) || 1;
                  cb.onPvpHit?.(rp.accountId, 0, false, (dx / dLen) * 4.0, (dz / dLen) * 4.0);
                }
              }
            }
          }
        } else {
          seaVortexGroup.visible = false;
        }
        if (windBlastTimer > 0) {
          windBlastTimer = Math.max(0, windBlastTimer - dt);
          const frac = 1 - windBlastTimer / 0.36;
          windBlastMesh.scale.setScalar(0.6 + frac * 4.2);
          windBlastMat.opacity = Math.max(0, (1 - frac) * 0.78);
          if (windBlastTimer <= 0) windBlastMesh.visible = false;
        }

        mobManager.resolvePlayerMobCollisions(pPos, pVel, 0.28, 1.72, isFlying, collidesAt);

        lastCrouchState = isCrouchingNow;
        if (stateRef.current.isMultiplayer) {
          remotePlayerManager.update(dt);
          blockEditFlushTimer += dt;
          if (pendingBlockEdits.length > 0 && blockEditFlushTimer >= 0.06) {
            blockEditFlushTimer = 0;
            const batch = pendingBlockEdits.splice(0, pendingBlockEdits.length);
            cb.onLocalBlockEdits?.(batch);
          }
          poseSyncTimer += dt;
          if (poseSyncTimer >= 0.065) {
            poseSyncTimer = 0;
            cb.onLocalPoseUpdate?.({
              x: Number(pPos.x.toFixed(3)),
              y: Number(pPos.y.toFixed(3)),
              z: Number(pPos.z.toFixed(3)),
              yaw: Number(yaw.toFixed(4)),
              pitch: Number(pitch.toFixed(4)),
              crouch: isCrouchingNow,
              swingAnim: Number(swingAnim.toFixed(2)),
              heldItemId: heldId ?? null,
              offhandItemId: offhandId ?? null,
            });
          }
          if (stateRef.current.isMultiplayerHost) {
            mobSyncTimer += dt;
            if (mobSyncTimer >= 0.11) {
              mobSyncTimer = 0;
              const playerRefs = [pPos, ...remotePlayerManager.getAllPositions()];
              cb.onLocalMobSync?.(mobManager.exportMobSyncBatch(playerRefs));
            }
          }
        } else if (pendingBlockEdits.length > 0) {
          pendingBlockEdits.length = 0;
        }

        bossHudTimer -= dt;
        if (bossHudTimer <= 0) {
          bossHudTimer = 0.14;
          const bossHud = mobManager.getNearestBossHud(pPos);
          const bossSig = bossHud
            ? `${bossHud.id}|${Math.round(bossHud.hp)}|${Math.round(bossHud.maxHp)}|${bossHud.stage}|${bossHud.handsCount}`
            : 'none';
          if (bossSig !== lastBossHudSig) {
            lastBossHudSig = bossSig;
            cb.onBossHudUpdate(bossHud);
          }
        }

        proxCheckTimer += dt;
        if (proxCheckTimer >= 0.25) {
          proxCheckTimer = 0;
          let nearWb = stationManager.hasStationNear(pPos, 4.6, ['workbench']);
          let nearFurn = stationManager.hasStationNear(pPos, 4.6, [
            'furnace',
            'improved_furnace',
          ]);
          const px = Math.floor(pPos.x);
          const py = Math.floor(pPos.y);
          const pz = Math.floor(pPos.z);
          for (let dx = -4; dx <= 4 && (!nearWb || !nearFurn); dx++) {
            for (let dy = -2; dy <= 3 && (!nearWb || !nearFurn); dy++) {
              for (let dz = -4; dz <= 4; dz++) {
                const b = world.getBlock(px + dx, py + dy, pz + dz);
                if (b === BlockId.Workbench) nearWb = true;
                if (b === BlockId.Furnace || b === BlockId.ImprovedFurnace) {
                  nearFurn = true;
                }
              }
            }
          }
          cb.onProximityChange(nearWb, nearFurn);
        }
      }

      // Camera bob, silent crouch, & 3rd-person avatar armor/blood rendering
      const horizSpeed = Math.hypot(pVel.x, pVel.z);
      crouchCamDrop = THREE.MathUtils.damp(crouchCamDrop, isCrouchingNow ? -0.28 : 0, 14, dt);
      crouchAnimFactor = THREE.MathUtils.damp(crouchAnimFactor, isCrouchingNow ? 1 : 0, 14, dt);

      if (inWater && !grounded && horizSpeed > 0.45 && !paused && !modal && !dead) {
        swimStrokeTimer -= dt;
        if (swimStrokeTimer <= 0) {
          swimStrokeTimer = 0.5;
          soundEngine.playSwimStroke();
        }
      } else {
        swimStrokeTimer = Math.min(swimStrokeTimer, 0.15);
      }

      if (grounded && horizSpeed > 0.3 && !paused && !modal) {
        walkBobPhase += dt * horizSpeed * 2.15;
        if (!isCrouchingNow) {
          footstepTimer -= dt;
          if (footstepTimer <= 0) {
            const spKey = curSettings.pcControls.keybindings.sprint;
            const footstepSprint =
              !isFlying &&
              !inWater &&
              (Boolean(keys[spKey] || (spKey === 'ShiftLeft' && keys['ShiftRight'])) ||
                pcSprintToggled ||
                Boolean(mInput?.sprintToggled));
            footstepTimer = footstepSprint ? 0.27 : 0.38;
            const pxBlock = Math.floor(pPos.x);
            const pzBlock = Math.floor(pPos.z);
            const atFeet = world.getBlock(pxBlock, Math.floor(pPos.y + 0.05), pzBlock);
            let under = world.getBlock(pxBlock, Math.floor(pPos.y - 0.2), pzBlock);
            if (under === BlockId.Air) {
              under = world.getBlock(pxBlock, Math.floor(pPos.y - 0.45), pzBlock);
            }
            const surf = inWater
              ? 'water'
              : atFeet === BlockId.SnowLayer ||
                under === BlockId.SnowBlock ||
                under === BlockId.SnowLayer
              ? 'snow'
              : under === BlockId.Ice || under === BlockId.FragileIce
              ? 'ice'
              : under === BlockId.Sand
              ? 'sand'
              : under === BlockId.Gravel ||
                under === BlockId.Mud ||
                under === BlockId.ClayBlock ||
                under === BlockId.TilledSoilDry ||
                under === BlockId.TilledSoilWet
              ? 'gravel'
              : under === BlockId.Stone ||
                under === BlockId.Cobblestone ||
                under === BlockId.MossyStone ||
                under === BlockId.Boulder ||
                under === BlockId.CoalOre ||
                under === BlockId.IronOre ||
                under === BlockId.SulfurOre ||
                under === BlockId.Bedrock
              ? 'stone'
              : under === BlockId.Planks ||
                under === BlockId.WoodLog ||
                under === BlockId.WoodLogX ||
                under === BlockId.WoodLogZ ||
                under === BlockId.InfectedWoodLog ||
                under === BlockId.InfectedWoodLogX ||
                under === BlockId.InfectedWoodLogZ ||
                under === BlockId.SpruceLog ||
                under === BlockId.SpruceLogX ||
                under === BlockId.SpruceLogZ ||
                under === BlockId.MossySpruceLog ||
                under === BlockId.MossySpruceLogX ||
                under === BlockId.MossySpruceLogZ ||
                under === BlockId.PineLog ||
                under === BlockId.PineLogX ||
                under === BlockId.PineLogZ ||
                under === BlockId.PalmLog
              ? 'wood'
              : 'grass';
            soundEngine.playFootstep(surf);
          }
        }
      } else {
        walkBobPhase = THREE.MathUtils.damp(walkBobPhase, 0, 5, dt);
      }

      const walkShakeAmp = grounded && horizSpeed > 0.3 ? (isCrouchingNow ? 0.018 : 0.042) : 0;
      const walkBobY = Math.sin(walkBobPhase * 2) * walkShakeAmp;
      const walkBobX = Math.cos(walkBobPhase) * walkShakeAmp * 0.6;

      damageShake = Math.max(0, damageShake - dt * 1.4);
      hitKick = Math.max(0, hitKick - dt * 5.2);
      const dmgOffX = (Math.random() - 0.5) * damageShake * 0.32;
      const dmgOffY = (Math.random() - 0.5) * damageShake * 0.32;
      const dmgRoll = (Math.random() - 0.5) * damageShake * 0.14;

      const freeLookHeldNow =
        Boolean(keys['KeyC']) &&
        curSettings.pcControls.keybindings.crouch !== 'KeyC' &&
        cameraMode !== 'first';
      if (!freeLookHeldNow) {
        if (freeLookReturning) {
          const yDiff = Math.atan2(Math.sin(yaw - camYaw), Math.cos(yaw - camYaw));
          const pDiff = pitch - camPitch;
          const k = Math.min(1, dt * 14);
          camYaw += yDiff * k;
          camPitch += pDiff * k;
          if (Math.abs(yDiff) < 0.008 && Math.abs(pDiff) < 0.008) {
            camYaw = yaw;
            camPitch = pitch;
            freeLookReturning = false;
          }
        } else {
          camYaw = yaw;
          camPitch = pitch;
        }
      }

      const targetFov =
        bowCharging && cameraMode === 'third'
          ? Math.max(40, curSettings.fov * 0.72)
          : curSettings.fov;
      currentFov = THREE.MathUtils.damp(currentFov, targetFov, 11, dt);
      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      camera.rotation.order = 'YXZ';
      camera.rotation.y = cameraMode === 'first' ? yaw : camYaw;
      camera.rotation.x = (cameraMode === 'first' ? pitch : camPitch) + hitKick * 0.035;
      camera.rotation.z = dmgRoll;
      getPlayerAimDir(_aimDir);
      _camOrbitEuler.set(camPitch, camYaw, 0, 'YXZ');
      _camOrbitDir.set(0, 0, -1).applyEuler(_camOrbitEuler).normalize();

      swingAnim = Math.max(0, swingAnim - dt * 4.8);
      offhandSwingAnim = Math.max(0, offhandSwingAnim - dt * 4.8);
      spearThrustAnim = Math.max(0, spearThrustAnim - dt * 5.2);
      const swingArc = Math.sin(swingAnim * Math.PI);
      const offhandSwingArc = Math.sin(offhandSwingAnim * Math.PI);
      const spearThrustArc = Math.sin(spearThrustAnim * Math.PI);

      const camelEyeLift = mountedCamelIdLocal ? 1.12 : 0;
      avatarClock += dt;
      if (grounded && !wasGroundedPrev && pVel.y <= -1.2) {
        landSquash = Math.min(0.16, Math.abs(pVel.y) * 0.015);
      }
      wasGroundedPrev = grounded;
      landSquash = THREE.MathUtils.damp(landSquash, 0, 12, dt);

      if (cameraMode !== 'first') {
        playerAvatarGroup.visible = true;
        viewGroup.visible = false;
        leftViewGroup.visible = false;
        const avatarMountLift = mountedCamelIdLocal ? 1.15 : 0;
        playerAvatarGroup.position.set(
          pPos.x,
          pPos.y + avatarMountLift - crouchAnimFactor * 0.14 - landSquash * 0.45,
          pPos.z,
        );
        playerAvatarGroup.rotation.y = yaw;

        // Sync equipped 3D armor meshes + hide hair/hat under helmet + progressive blood stains
        const curArmor = stateRef.current.armor;
        const hpRatio = stateRef.current.playerHpRatio ?? 1;
        const hpTier = hpRatio <= 0.28 ? 3 : hpRatio <= 0.5 ? 2 : hpRatio <= 0.75 ? 1 : 0;
        const avatarSyncSig = `${curArmor?.head?.itemId ?? ''}|${curArmor?.chest?.itemId ?? ''}|${curArmor?.legs?.itemId ?? ''}|${curArmor?.feet?.itemId ?? ''}|${curArmor?.backpack ? 1 : 0}|${hpTier}`;
        if (avatarSyncSig !== lastAvatarSyncSig) {
          lastAvatarSyncSig = avatarSyncSig;
          const headStyle = getArmorTierStyle(curArmor?.head?.itemId);
          if (headStyle) {
            headArmorMat.color.setHex(headStyle.color);
            headArmorMat.roughness = headStyle.roughness;
            headArmorMat.metalness = headStyle.metalness;
            headArmorTop.visible = true;
            headArmorBack.visible = true;
            hairGroup.visible = false;
          } else {
            headArmorTop.visible = false;
            headArmorBack.visible = false;
            hairGroup.visible = true;
          }
          const chestStyle = getArmorTierStyle(curArmor?.chest?.itemId);
          if (chestStyle) {
            chestArmorMat.color.setHex(chestStyle.color);
            chestArmorMat.roughness = chestStyle.roughness;
            chestArmorMat.metalness = chestStyle.metalness;
            chestArmorMesh.visible = true;
            pauldronL.visible = true;
            pauldronR.visible = true;
          } else {
            chestArmorMesh.visible = false;
            pauldronL.visible = false;
            pauldronR.visible = false;
          }
          const legsStyle = getArmorTierStyle(curArmor?.legs?.itemId);
          if (legsStyle) {
            legsArmorMat.color.setHex(legsStyle.color);
            legsArmorMat.roughness = legsStyle.roughness;
            legsArmorMat.metalness = legsStyle.metalness;
            legArmorL.visible = true;
            legArmorR.visible = true;
          } else {
            legArmorL.visible = false;
            legArmorR.visible = false;
          }
          const feetStyle = getArmorTierStyle(curArmor?.feet?.itemId);
          if (feetStyle) {
            feetArmorMat.color.setHex(feetStyle.color);
            feetArmorMat.roughness = feetStyle.roughness;
            feetArmorMat.metalness = feetStyle.metalness;
            bootArmorL.visible = true;
            bootArmorR.visible = true;
          } else {
            bootArmorL.visible = false;
            bootArmorR.visible = false;
          }
          backpackMesh.visible = Boolean(curArmor?.backpack);
          syncAvatarCosmetics(
            avatarCosmetics,
            stateRef.current.appearance ?? DEFAULT_PLAYER_APPEARANCE,
            Boolean(headStyle),
            Boolean(curArmor?.backpack),
          );

          bloodTorsoFront.visible = hpTier >= 1;
          bloodArmL.visible = hpTier >= 1;
          bloodTorsoBack.visible = hpTier >= 2;
          bloodLegR.visible = hpTier >= 2;
          bloodHead.visible = hpTier >= 3;
        }

        const useOldPlayerAnim = curSettings.animationStyle === 'old';
        const isLeftDominant = curSettings.dominantHand === 'left';
        const speedRatio = Math.min(1, horizSpeed / 5.1);
        const sprintBlend = Math.max(0, Math.min(1, (speedRatio - 0.55) / 0.45));
        const idleBreath = useOldPlayerAnim ? 0 : Math.sin(avatarClock * 2.2) * (1 - speedRatio * 0.75);
        const strideLift =
          !useOldPlayerAnim && grounded && !mountedCamelIdLocal
            ? Math.abs(Math.sin(walkBobPhase)) * 0.065 * speedRatio
            : 0;
        const swimRoll = !useOldPlayerAnim && inWater && !grounded ? Math.sin(avatarClock * 4.5) * 0.08 : 0;

        // Torso & body lean, counter-twist, crouch & landing compression
        const torsoTwist = useOldPlayerAnim
          ? 0
          : Math.sin(walkBobPhase) * 0.08 * speedRatio -
            swingArc * 0.26 * cleaveSign * (isLeftDominant ? -1 : 1) +
            offhandSwingArc * 0.22 * (isLeftDominant ? -1 : 1);
        playerBodyPivot.position.y = strideLift + idleBreath * 0.012;
        playerBodyPivot.rotation.y = torsoTwist;
        playerBodyPivot.rotation.z = swimRoll;
        const squashScaleY = useOldPlayerAnim ? 1 : 1 - landSquash * 0.55;
        const squashScaleXZ = useOldPlayerAnim ? 1 : 1 + landSquash * 0.25;
        playerBodyPivot.scale.y = squashScaleY;
        playerBodyPivot.scale.x = squashScaleXZ;
        playerBodyPivot.scale.z = squashScaleXZ;

        const cTilt = useOldPlayerAnim
          ? crouchAnimFactor * 0.24
          : crouchAnimFactor * 0.34 +
            (inWater && !grounded ? 0.36 : speedRatio * 0.13 * (1 - crouchAnimFactor * 0.4));
        torsoMesh.rotation.x = cTilt;
        chestArmorMesh.rotation.x = cTilt;
        beltMesh.rotation.x = cTilt;
        backpackMesh.rotation.x = cTilt;
        bloodTorsoFront.rotation.x = cTilt;
        bloodTorsoBack.rotation.x = cTilt;
        torsoMesh.position.y = 1.03 - crouchAnimFactor * 0.05;
        chestArmorMesh.position.y = 1.03 - crouchAnimFactor * 0.05;
        backpackMesh.position.set(
          0,
          1.05 - crouchAnimFactor * 0.05,
          0.22 + crouchAnimFactor * 0.06,
        );
        headGroup.position.set(0, 1.53 - crouchAnimFactor * 0.09, -crouchAnimFactor * 0.12);
        leftArmPivot.position.set(-0.33, 1.31 - crouchAnimFactor * 0.07, -crouchAnimFactor * 0.08);
        rightArmPivot.position.set(0.33, 1.31 - crouchAnimFactor * 0.07, -crouchAnimFactor * 0.08);

        const walkFactor = Math.min(1, horizSpeed / 4.2);
        const legSwing = inWater && !grounded
          ? Math.sin(avatarClock * 7.2) * 0.42
          : grounded
          ? Math.sin(walkBobPhase) * (useOldPlayerAnim ? 0.54 : 0.56 + sprintBlend * 0.24) * walkFactor
          : useOldPlayerAnim
          ? 0
          : pVel.y > 0.5
          ? 0.36
          : -0.24;
        if (mountedCamelIdLocal) {
          leftLegPivot.rotation.x = 1.05;
          rightLegPivot.rotation.x = 1.05;
          leftLegPivot.rotation.z = -0.24;
          rightLegPivot.rotation.z = 0.24;
        } else {
          leftLegPivot.rotation.x = legSwing + crouchAnimFactor * 0.22;
          rightLegPivot.rotation.x = -legSwing + crouchAnimFactor * 0.22;
          leftLegPivot.rotation.z = !useOldPlayerAnim && !grounded && !inWater ? -0.07 : 0;
          rightLegPivot.rotation.z = !useOldPlayerAnim && !grounded && !inWater ? 0.07 : 0;
        }

        const armIdleDrift = idleBreath * 0.04;
        const swimArmL = inWater && !grounded ? -0.85 + Math.sin(avatarClock * 5.2) * 0.62 : 0;
        const swimArmR = inWater && !grounded ? -0.85 - Math.sin(avatarClock * 5.2) * 0.62 : 0;
        const mainSwingX = -swingArc * 1.45;
        const offSwingX = -offhandSwingArc * 1.25;

        if (isLeftDominant) {
          leftArmPivot.rotation.x = bowCharging
            ? -Math.PI * 0.45 + pitch * 0.55
            : spearCharging
            ? -0.45 + spearWindupNorm * 0.78
            : spearThrustAnim > 0.01
            ? -1.48 * spearThrustArc
            : swingAnim > 0.01
            ? mainSwingX
            : mountedCamelIdLocal
            ? 0.36
            : inWater && !grounded
            ? swimArmL
            : -legSwing * (useOldPlayerAnim ? 0.5 : 0.8 + sprintBlend * 0.2) - crouchAnimFactor * 0.15 + armIdleDrift;
          leftArmPivot.rotation.z =
            swingAnim > 0.01
              ? -swingArc * 0.28 * cleaveSign
              : inWater && !grounded
              ? -0.26
              : !useOldPlayerAnim && !grounded && !isFlying
              ? -0.22
              : -0.04 - idleBreath * 0.02;

          rightArmPivot.rotation.x =
            offhandSwingAnim > 0.01
              ? offSwingX
              : offhandIsLightItem
              ? -0.48 - legSwing * 0.22
              : mountedCamelIdLocal
              ? 0.36
              : inWater && !grounded
              ? swimArmR
              : legSwing * (useOldPlayerAnim ? 0.5 : 0.8 + sprintBlend * 0.2) - crouchAnimFactor * 0.15 - armIdleDrift + (useOldPlayerAnim ? 0 : swingArc * 0.22);
          rightArmPivot.rotation.z =
            inWater && !grounded
              ? 0.26
              : !useOldPlayerAnim && !grounded && !isFlying
              ? 0.22
              : 0.04 + idleBreath * 0.02;
        } else {
          leftArmPivot.rotation.x =
            offhandSwingAnim > 0.01
              ? offSwingX
              : offhandIsLightItem
              ? -0.48 - legSwing * 0.22
              : mountedCamelIdLocal
              ? 0.36
              : inWater && !grounded
              ? swimArmL
              : -legSwing * (useOldPlayerAnim ? 0.5 : 0.8 + sprintBlend * 0.2) - crouchAnimFactor * 0.15 + armIdleDrift + (useOldPlayerAnim ? 0 : swingArc * 0.22);
          leftArmPivot.rotation.z =
            inWater && !grounded
              ? -0.26
              : !useOldPlayerAnim && !grounded && !isFlying
              ? -0.22
              : -0.04 - idleBreath * 0.02;

          rightArmPivot.rotation.x = bowCharging
            ? -Math.PI * 0.45 + pitch * 0.55
            : spearCharging
            ? -0.45 + spearWindupNorm * 0.78
            : spearThrustAnim > 0.01
            ? -1.48 * spearThrustArc
            : swingAnim > 0.01
            ? mainSwingX
            : mountedCamelIdLocal
            ? 0.36
            : inWater && !grounded
            ? swimArmR
            : legSwing * (useOldPlayerAnim ? 0.5 : 0.8 + sprintBlend * 0.2) - crouchAnimFactor * 0.15 - armIdleDrift;
          rightArmPivot.rotation.z =
            swingAnim > 0.01
              ? swingArc * 0.28 * cleaveSign
              : inWater && !grounded
              ? 0.26
              : !useOldPlayerAnim && !grounded && !isFlying
              ? 0.22
              : 0.04 + idleBreath * 0.02;
        }

        headGroup.rotation.x = THREE.MathUtils.clamp(
          pitch * 0.55 + idleBreath * 0.02,
          -0.55,
          0.55,
        );
        headGroup.rotation.y = -torsoTwist * 0.55;

        animateAvatarCosmetics(
          avatarCosmetics,
          avatarClock,
          useOldPlayerAnim ? 0 : speedRatio,
          useOldPlayerAnim ? false : !grounded && !inWater,
          crouchAnimFactor,
        );

        _eyePos.set(
          pPos.x + dmgOffX,
          pPos.y + 1.56 + camelEyeLift + crouchCamDrop + dmgOffY,
          pPos.z,
        );
        if (cameraMode === 'second') {
          // 2nd-person front camera positioned in front of player looking back at player
          _desiredCamPos
            .copy(_eyePos)
            .addScaledVector(_camOrbitDir, 3.25)
            .addScaledVector(_up, 0.22);
        } else {
          _camRight.crossVectors(_camOrbitDir, _up);
          if (_camRight.lengthSq() > 0.0001) {
            _camRight.normalize();
          } else {
            _camRight.set(1, 0, 0);
          }
          _desiredCamPos
            .copy(_eyePos)
            .addScaledVector(_camOrbitDir, -3.6)
            .addScaledVector(_camRight, 0.42)
            .addScaledVector(_up, 0.28);
        }

        _tpRaycastDir.copy(_desiredCamPos).sub(_eyePos);
        const maxCamDist = _tpRaycastDir.length();
        let safeDist = maxCamDist;
        if (maxCamDist > 0.01) {
          _tpRaycastDir.divideScalar(maxCamDist);
          const bCamHit = buildingManager.raycastBuilding(_eyePos, _tpRaycastDir, maxCamDist);
          if (bCamHit && !(bCamHit.piece.kind === 'door' && bCamHit.piece.isOpen)) {
            safeDist = Math.min(safeDist, bCamHit.distance);
          }
          for (let d = 0.35; d <= safeDist; d += 0.16) {
            const cx = _eyePos.x + _tpRaycastDir.x * d;
            const cy = _eyePos.y + _tpRaycastDir.y * d;
            const cz = _eyePos.z + _tpRaycastDir.z * d;
            if (world.isSolidLoaded(Math.floor(cx), Math.floor(cy), Math.floor(cz))) {
              safeDist = d;
              break;
            }
          }
          safeDist = Math.max(0.5, safeDist - 0.25);
          camera.position.copy(_eyePos).addScaledVector(_tpRaycastDir, safeDist);
        } else {
          camera.position.copy(_eyePos);
        }

        if (cameraMode === 'second') {
          camera.lookAt(_eyePos);
          camera.rotation.z += dmgRoll;
        }
      } else {
        playerAvatarGroup.visible = false;
        viewGroup.visible = true;
        leftViewGroup.visible = Boolean(offhandId);
        camera.position.set(
          pPos.x + walkBobX + dmgOffX,
          pPos.y + 1.56 + camelEyeLift + crouchCamDrop + walkBobY + dmgOffY,
          pPos.z,
        );
      }

      const handSign = curSettings.dominantHand === 'left' ? -1 : 1;
      if (heldIsLightItem) {
        handTorchLight.position
          .set(pPos.x, pPos.y + 1.35, pPos.z)
          .addScaledVector(_aimDir, 0.55);
      } else if (offhandIsLightItem) {
        _camRight.crossVectors(_aimDir, _up);
        if (_camRight.lengthSq() > 0.0001) _camRight.normalize();
        else _camRight.set(1, 0, 0);
        handTorchLight.position
          .set(pPos.x, pPos.y + 1.35, pPos.z)
          .addScaledVector(_aimDir, 0.52)
          .addScaledVector(_camRight, -0.35 * handSign);
      } else if (
        stateRef.current.armor?.head?.itemId === ItemId.MinerHelmet &&
        (stateRef.current.armor?.head?.durability ?? 1) > 0
      ) {
        handTorchLight.position
          .set(pPos.x, pPos.y + 1.62 + crouchCamDrop, pPos.z)
          .addScaledVector(_aimDir, 0.65);
      }

      // Sync Directional Light direction dynamically with Sun/Moon sky position (0.5m texel snap)
      const shadowAnchorX = Math.round(pPos.x * 2) * 0.5;
      const shadowAnchorY = Math.round(pPos.y * 2) * 0.5;
      const shadowAnchorZ = Math.round(pPos.z * 2) * 0.5;
      const curSunAng =
        cycleSeconds < dayDuration ? (cycleSeconds / dayDuration) * Math.PI : -1;
      if (curSunAng >= 0) {
        sunLight.position.set(
          shadowAnchorX + Math.cos(curSunAng) * 55,
          shadowAnchorY + Math.max(18, Math.sin(curSunAng) * 65),
          shadowAnchorZ - 18,
        );
      } else {
        sunLight.position.set(shadowAnchorX + 22, shadowAnchorY + 48, shadowAnchorZ + 18);
      }
      sunLight.target.position.set(shadowAnchorX, shadowAnchorY, shadowAnchorZ);

      const useOldViewAnim = curSettings.animationStyle === 'old';
      const viewIdleY = useOldViewAnim ? 0 : Math.sin(avatarClock * 2.1) * 0.008;
      const viewSprintDip = useOldViewAnim ? 0 : Math.min(1, horizSpeed / 5.0) * 0.025;
      const weightedSwing = spearThrustAnim > 0.01 ? 0 : Math.pow(Math.max(0, swingArc), 0.78);
      viewGroup.position.set(
        -weightedSwing * 0.16 * cleaveSign * handSign + walkBobX * 0.38 - spearWindupNorm * 0.04 * handSign,
        viewIdleY + Math.abs(walkBobY) * 0.52 - weightedSwing * 0.09 - viewSprintDip - (useOldViewAnim ? 0 : landSquash * 0.25) + spearThrustArc * 0.06,
        -weightedSwing * 0.15 - spearThrustArc * 0.42,
      );
      viewGroup.rotation.set(
        -weightedSwing * 0.98 - viewSprintDip * 1.5 + spearWindupNorm * 0.22 - spearThrustArc * 0.48,
        weightedSwing * 0.45 * cleaveSign * handSign,
        weightedSwing * 0.36 * cleaveSign * handSign,
      );

      if (leftViewGroup.visible) {
        const weightedOffSwing = Math.pow(Math.max(0, offhandSwingArc), 0.78);
        leftViewGroup.position.set(
          weightedOffSwing * 0.16 * handSign - walkBobX * 0.38,
          viewIdleY + Math.abs(walkBobY) * 0.52 - weightedOffSwing * 0.09 - viewSprintDip - (useOldViewAnim ? 0 : landSquash * 0.25),
          -weightedOffSwing * 0.15,
        );
        leftViewGroup.rotation.set(
          -weightedOffSwing * 0.9 - viewSprintDip * 1.5,
          -weightedOffSwing * 0.38 * handSign,
          -weightedOffSwing * 0.3 * handSign,
        );
      }

      // Update Building Hammer Ghost Preview
      if (!paused && !modal && !dead && heldId === ItemId.BuildingHammer) {
        const opt = BUILDING_OPTIONS.find((o) => o.id === selBuildId);
        if (opt) {
          getPlayerAimDir(_rayDir);
          const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
          const bHit = buildingManager.raycastBuilding(aimOrig, _rayDir, 6.5);
          const wHit = world.raycast(aimOrig, _rayDir, 6.5);
          let hitPt: THREE.Vector3 | null = null;
          if (bHit && (!wHit || bHit.distance < wHit.distance)) {
            _scratchHitPt.copy(aimOrig).addScaledVector(_rayDir, bHit.distance);
            hitPt = _scratchHitPt;
          } else if (wHit) {
            if (wHit.blockId === BlockId.SnowLayer) {
              _scratchHitPt.set(
                wHit.blockPos[0] + 0.5,
                wHit.blockPos[1],
                wHit.blockPos[2] + 0.5,
              );
            } else {
              _scratchHitPt.set(
                wHit.placePos[0] + 0.5,
                wHit.blockPos[1] + 1,
                wHit.placePos[2] + 0.5,
              );
            }
            hitPt = _scratchHitPt;
          }
          if (curSlots !== lastSlotsRef) {
            lastSlotsRef = curSlots;
            cachedSlotCounts.clear();
            for (const s of curSlots) {
              if (s) cachedSlotCounts.set(s.itemId, (cachedSlotCounts.get(s.itemId) || 0) + s.count);
            }
          }
          const canAfford =
            gm === 'creative' ||
            opt.cost.every((c) => (cachedSlotCounts.get(c.itemId) || 0) >= c.count);
          buildingManager.updateGhost(true, opt.kind, hitPt, yaw, canAfford, bHit);
        } else {
          buildingManager.updateGhost(false, 'foundation', null, 0, false);
        }
      } else {
        buildingManager.updateGhost(false, 'foundation', null, 0, false);
      }

      // Station Placement Ghost Preview
      const heldStationKind = heldId ? getStationKindForItem(heldId) : null;
      if (!paused && !modal && !dead && !bwOpen && heldStationKind) {
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const stPlacement = stationManager.computePlacement(
          heldStationKind,
          aimOrig,
          _rayDir,
          world,
          buildingManager,
          pPos,
          yaw,
        );
        if (
          stPlacement &&
          stPlacement.valid &&
          (signManager.overlapsBox(
            stPlacement.x - stPlacement.halfW,
            stPlacement.y + 0.02,
            stPlacement.z - stPlacement.halfD,
            stPlacement.x + stPlacement.halfW,
            stPlacement.y + stPlacement.height - 0.02,
            stPlacement.z + stPlacement.halfD,
            0.02,
          ) ||
            scarecrowManager.overlapsBox(
              stPlacement.x - stPlacement.halfW,
              stPlacement.y + 0.02,
              stPlacement.z - stPlacement.halfD,
              stPlacement.x + stPlacement.halfW,
              stPlacement.y + stPlacement.height - 0.02,
              stPlacement.z + stPlacement.halfD,
              0.02,
            ))
        ) {
          stPlacement.valid = false;
        }
        stationManager.updateGhost(true, heldStationKind, stPlacement);
      } else {
        stationManager.updateGhost(false, null, null);
      }

      // Sign Placement Ghost Preview
      if (!paused && !modal && !dead && !bwOpen && heldId === ItemId.Sign) {
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const sgPlacement = signManager.computePlacement(
          aimOrig,
          _rayDir,
          world,
          buildingManager,
          yaw,
        );
        if (sgPlacement && sgPlacement.valid) {
          const sgMinY = sgPlacement.isWall
            ? sgPlacement.y - 0.24
            : sgPlacement.isHanging
            ? sgPlacement.y - 0.85
            : sgPlacement.y + 0.02;
          const sgMaxY = sgPlacement.isWall
            ? sgPlacement.y + 0.24
            : sgPlacement.isHanging
            ? sgPlacement.y - 0.02
            : sgPlacement.y + 0.96;
          const sgHw = sgPlacement.isWall ? 0.32 : 0.42;
          if (
            stationManager.overlapsBox(
              sgPlacement.x - sgHw,
              sgMinY,
              sgPlacement.z - sgHw,
              sgPlacement.x + sgHw,
              sgMaxY,
              sgPlacement.z + sgHw,
              0.02,
            ) ||
            signManager.overlapsBox(
              sgPlacement.x - sgHw,
              sgMinY,
              sgPlacement.z - sgHw,
              sgPlacement.x + sgHw,
              sgMaxY,
              sgPlacement.z + sgHw,
              0.02,
            ) ||
            scarecrowManager.overlapsBox(
              sgPlacement.x - sgHw,
              sgMinY,
              sgPlacement.z - sgHw,
              sgPlacement.x + sgHw,
              sgMaxY,
              sgPlacement.z + sgHw,
              0.02,
            )
          ) {
            sgPlacement.valid = false;
          }
        }
        signManager.updateGhost(true, sgPlacement);
      } else {
        signManager.updateGhost(false, null);
      }

      // Scarecrow Placement Ghost Preview
      if (!paused && !modal && !dead && !bwOpen && heldId === ItemId.Scarecrow) {
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const scPlacement = scarecrowManager.computePlacement(
          aimOrig,
          _rayDir,
          yaw,
          pPos,
        );
        if (
          scPlacement &&
          scPlacement.valid &&
          (stationManager.overlapsBox(
            scPlacement.x - scPlacement.halfW,
            scPlacement.y + 0.02,
            scPlacement.z - scPlacement.halfD,
            scPlacement.x + scPlacement.halfW,
            scPlacement.y + scPlacement.height - 0.02,
            scPlacement.z + scPlacement.halfD,
            0.02,
          ) ||
            signManager.overlapsBox(
              scPlacement.x - scPlacement.halfW,
              scPlacement.y + 0.02,
              scPlacement.z - scPlacement.halfD,
              scPlacement.x + scPlacement.halfW,
              scPlacement.y + scPlacement.height - 0.02,
              scPlacement.z + scPlacement.halfD,
              0.02,
            ))
        ) {
          scPlacement.valid = false;
        }
        scarecrowManager.updateGhost(scPlacement);
      } else {
        scarecrowManager.updateGhost(null);
      }

      const emitTarget = (next: TargetInfo | null, sig: string) => {
        if (sig !== lastTargetSig) {
          lastTargetSig = sig;
          cb.onTargetUpdate(next);
        }
      };

      // Raycast target (Mob, Station, Sign, Camp Structure, or Block) + Mining Progress
      let debugAimedBlockName: string | null = null;
      let debugAimedBlockId: number | null = null;
      if (!paused && !modal && !dead && !bwOpen) {
        getPlayerAimDir(_rayDir);
        const aimOrig = computeAimOrigin(_rayDir, _aimOrigin);
        const isHammer = heldId === ItemId.BuildingHammer;
        const blockHit = isHammer ? null : world.raycast(aimOrig, _rayDir, 5.5);
        if (blockHit) {
          debugAimedBlockId = blockHit.blockId;
          debugAimedBlockName = BLOCKS[blockHit.blockId]?.name ?? null;
        }
        const isFloraBlock =
          blockHit &&
          (blockHit.blockId === BlockId.TallGrass ||
            blockHit.blockId === BlockId.LongGrass ||
            blockHit.blockId === BlockId.WildFlower ||
            blockHit.blockId === BlockId.InfectedOrchid ||
            blockHit.blockId === BlockId.SporeLily ||
            blockHit.blockId === BlockId.FrostBell ||
            blockHit.blockId === BlockId.ArcticCotton ||
            blockHit.blockId === BlockId.TaigaFireweed ||
            blockHit.blockId === BlockId.BorealSnowdrop ||
            blockHit.blockId === BlockId.CaveMoss);
        const maxObjDist = blockHit && !isFloraBlock ? Math.min(5.5, blockHit.distance + 0.1) : 5.5;
        const bHitAim = buildingManager.raycastBuilding(aimOrig, _rayDir, maxObjDist);
        const solidBAim =
          bHitAim && !(bHitAim.piece.kind === 'door' && bHitAim.piece.isOpen)
            ? bHitAim
            : null;
        const tightDist = solidBAim ? Math.min(maxObjDist, solidBAim.distance + 0.1) : maxObjDist;
        const mobHit = mobManager.raycastMob(
          aimOrig,
          _rayDir,
          Math.min(4.2, tightDist + 0.35),
        );
        const stationHit =
          isHammer || stationManager.stations.length === 0
            ? null
            : stationManager.raycastStation(aimOrig, _rayDir, tightDist);
        const signAimHit =
          isHammer || signManager.signs.length === 0
            ? null
            : signManager.raycastSign(aimOrig, _rayDir, tightDist);
        const structHit = isHammer
          ? null
          : settlementManager.raycastStructure(aimOrig, _rayDir, Math.min(5.2, tightDist));
        const scarecrowAimHit =
          isHammer || scarecrowManager.scarecrows.length === 0
            ? null
            : scarecrowManager.raycastScarecrow(aimOrig, _rayDir, Math.min(5.2, tightDist));
        const gsAimHit = isHammer
          ? null
          : gravestoneManager.raycastGravestone(aimOrig, _rayDir, tightDist);
        const bTorchHit =
          isHammer || buildingManager.torches.length === 0
            ? null
            : buildingManager.raycastBuildingTorch(aimOrig, _rayDir, tightDist);
        const c4AimHit =
          isHammer || buildingManager.c4Charges.length === 0
            ? null
            : buildingManager.raycastC4(aimOrig, _rayDir, tightDist);

        const c4Closest =
          c4AimHit &&
          (!solidBAim ||
            solidBAim.piece.id === c4AimHit.c4.buildingId ||
            c4AimHit.distance <= solidBAim.distance + 0.08) &&
          (!stationHit || c4AimHit.distance <= stationHit.distance + 0.04) &&
          (!signAimHit || c4AimHit.distance <= signAimHit.distance + 0.04) &&
          (!structHit || c4AimHit.distance <= structHit.distance + 0.04) &&
          (!scarecrowAimHit || c4AimHit.distance <= scarecrowAimHit.distance + 0.04) &&
          (!gsAimHit || c4AimHit.distance <= gsAimHit.distance + 0.04) &&
          (!bTorchHit || c4AimHit.distance <= bTorchHit.distance + 0.02) &&
          (!blockHit || isFloraBlock || c4AimHit.distance <= blockHit.distance + 0.05);

        const bTorchClosest =
          !c4Closest &&
          bTorchHit &&
          (!solidBAim || bTorchHit.distance <= solidBAim.distance + 0.08) &&
          (!stationHit || bTorchHit.distance <= stationHit.distance + 0.04) &&
          (!signAimHit || bTorchHit.distance <= signAimHit.distance + 0.04) &&
          (!structHit || bTorchHit.distance <= structHit.distance + 0.04) &&
          (!scarecrowAimHit || bTorchHit.distance <= scarecrowAimHit.distance + 0.04) &&
          (!gsAimHit || bTorchHit.distance <= gsAimHit.distance + 0.04) &&
          (!blockHit || isFloraBlock || bTorchHit.distance <= blockHit.distance);

        const signClosest =
          !c4Closest &&
          !bTorchClosest &&
          signAimHit &&
          (!solidBAim || signAimHit.distance <= solidBAim.distance + 0.04) &&
          (!stationHit || signAimHit.distance <= stationHit.distance + 0.02) &&
          (!scarecrowAimHit || signAimHit.distance <= scarecrowAimHit.distance + 0.02) &&
          (!gsAimHit || signAimHit.distance <= gsAimHit.distance + 0.02) &&
          (!blockHit || isFloraBlock || signAimHit.distance <= blockHit.distance) &&
          (!structHit || signAimHit.distance <= structHit.distance);

        const gsClosest =
          !c4Closest &&
          !bTorchClosest &&
          !signClosest &&
          gsAimHit &&
          (!solidBAim || gsAimHit.distance <= solidBAim.distance + 0.04) &&
          (!stationHit || gsAimHit.distance <= stationHit.distance + 0.02) &&
          (!scarecrowAimHit || gsAimHit.distance <= scarecrowAimHit.distance + 0.02) &&
          (!blockHit || isFloraBlock || gsAimHit.distance <= blockHit.distance) &&
          (!structHit || gsAimHit.distance <= structHit.distance);

        const scarecrowClosest =
          !c4Closest &&
          !bTorchClosest &&
          !signClosest &&
          !gsClosest &&
          scarecrowAimHit &&
          (!solidBAim || scarecrowAimHit.distance <= solidBAim.distance + 0.04) &&
          (!stationHit || scarecrowAimHit.distance <= stationHit.distance + 0.02) &&
          (!blockHit || isFloraBlock || scarecrowAimHit.distance <= blockHit.distance) &&
          (!structHit || scarecrowAimHit.distance <= structHit.distance);

        const stationClosest =
          !c4Closest &&
          !bTorchClosest &&
          !signClosest &&
          !gsClosest &&
          !scarecrowClosest &&
          stationHit &&
          (!solidBAim || stationHit.distance <= solidBAim.distance + 0.04) &&
          (!blockHit || isFloraBlock || stationHit.distance <= blockHit.distance) &&
          (!structHit || stationHit.distance <= structHit.distance);

        const structClosest =
          !c4Closest &&
          !bTorchClosest &&
          !signClosest &&
          !gsClosest &&
          !scarecrowClosest &&
          structHit &&
          !stationClosest &&
          (!solidBAim || structHit.distance <= solidBAim.distance + 0.04) &&
          (!blockHit || isFloraBlock || structHit.distance <= blockHit.distance);

        const buildingFront =
          bHitAim &&
          !c4Closest &&
          !bTorchClosest &&
          !signClosest &&
          !gsClosest &&
          !scarecrowClosest &&
          !stationClosest &&
          !structClosest &&
          (isHammer || !blockHit || isFloraBlock || bHitAim.distance <= blockHit.distance + 0.02);

        const buildingHpPct =
          bHitAim &&
          bHitAim.piece.maxHp > 0 &&
          bHitAim.piece.hp < bHitAim.piece.maxHp
            ? Math.min(99, Math.max(1, Math.round((bHitAim.piece.hp / bHitAim.piece.maxHp) * 100)))
            : undefined;

        const minSurfaceDist = Math.min(
          c4Closest && c4AimHit ? c4AimHit.distance : Infinity,
          bTorchClosest && bTorchHit ? bTorchHit.distance : Infinity,
          signClosest && signAimHit ? signAimHit.distance : Infinity,
          gsClosest && gsAimHit ? gsAimHit.distance : Infinity,
          scarecrowClosest && scarecrowAimHit ? scarecrowAimHit.distance : Infinity,
          stationClosest && stationHit ? stationHit.distance : Infinity,
          structClosest && structHit ? structHit.distance : Infinity,
          solidBAim ? solidBAim.distance : Infinity,
          blockHit && !isFloraBlock ? blockHit.distance : Infinity,
        );

        if (
          mobHit &&
          (!Number.isFinite(minSurfaceDist) ||
            mobHit.pos.distanceTo(aimOrig) <= minSurfaceDist + 0.35)
        ) {
          highlightMesh.visible = false;
          miningElapsed = 0;
          const prog = Math.max(0, mobHit.hp / mobHit.maxHp);
          emitTarget(
            {
              kind: 'mob',
              progress: prog,
              isMining: false,
              mob: mobManager.toHudTarget(mobHit),
            },
            `mob:${mobHit.id}:${mobHit.hp.toFixed(1)}:${mobHit.aggressive ? 1 : 0}`,
          );
        } else if (c4Closest && c4AimHit) {
          const c4 = c4AimHit.c4;
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            c4.boxMax.x - c4.boxMin.x + 0.04,
            c4.boxMax.y - c4.boxMin.y + 0.04,
            c4.boxMax.z - c4.boxMin.z + 0.04,
          );
          highlightMesh.position.set(
            (c4.boxMin.x + c4.boxMax.x) * 0.5,
            (c4.boxMin.y + c4.boxMax.y) * 0.5,
            (c4.boxMin.z + c4.boxMax.z) * 0.5,
          );
          if (c4.id !== miningKey) {
            miningKey = c4.id;
            miningElapsed = 0;
          }
          const effectiveHardness = gm === 'creative' ? 0.08 : 0.25;
          if (effectiveMiningDown && !c4.armed) {
            swingAnim = 0.7;
            miningElapsed += dt;
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              buildingManager.removeC4(c4.id);
              soundEngine.playBlockBreak('metal');
              if (gm === 'survival') {
                cb.onAddItem(ItemId.C4, 1);
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }
          const prog = c4.armed ? 0 : Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown && !c4.armed,
              c4Target: {
                id: c4.id,
                armed: c4.armed,
                countdown: Number(Math.max(0, c4.countdown).toFixed(1)),
              },
            },
            `c4:${c4.id}:${c4.armed ? 1 : 0}:${c4.countdown.toFixed(1)}:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (signClosest && signAimHit && heldId !== ItemId.BuildingHammer) {
          const sg = signAimHit.sign;
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            sg.boxMax.x - sg.boxMin.x + 0.04,
            sg.boxMax.y - sg.boxMin.y + 0.04,
            sg.boxMax.z - sg.boxMin.z + 0.04,
          );
          highlightMesh.position.set(
            (sg.boxMin.x + sg.boxMax.x) * 0.5,
            (sg.boxMin.y + sg.boxMax.y) * 0.5,
            (sg.boxMin.z + sg.boxMax.z) * 0.5,
          );
          if (sg.id !== miningKey) {
            miningKey = sg.id;
            miningElapsed = 0;
          }
          const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
          const effectiveHardness = gm === 'creative' ? 0.08 : 0.4;
          if (effectiveMiningDown) {
            swingAnim = 0.7;
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.2;
              soundEngine.playMineTick('wood');
            }
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              signManager.removeSign(sg.id);
              soundEngine.playBlockBreak('wood');
              cb.onSignBreak?.(sg.id);
              if (gm === 'survival') {
                cb.onHungerSpend?.(0.06);
                if (heldDef?.maxDurability) cb.onUseActiveTool?.(1);
                cb.onAddItem(ItemId.Sign, 1);
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }
          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `sg:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (gsClosest && gsAimHit && heldId !== ItemId.BuildingHammer) {
          const gs = gsAimHit.gravestone;
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            gs.boxMax.x - gs.boxMin.x + 0.04,
            gs.boxMax.y - gs.boxMin.y + 0.04,
            gs.boxMax.z - gs.boxMin.z + 0.04,
          );
          highlightMesh.position.set(
            (gs.boxMin.x + gs.boxMax.x) * 0.5,
            (gs.boxMin.y + gs.boxMax.y) * 0.5,
            (gs.boxMin.z + gs.boxMax.z) * 0.5,
          );
          if (gs.id !== miningKey) {
            miningKey = gs.id;
            miningElapsed = 0;
          }
          const effectiveHardness = gm === 'creative' ? 0.08 : 0.75;
          if (effectiveMiningDown) {
            swingAnim = 0.7;
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.22;
              soundEngine.playMineTick('stone');
            }
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              const removedGs = gravestoneManager.removeGravestone(gs.id);
              soundEngine.playBlockBreak('stone');
              if (removedGs) {
                for (let ii = 0; ii < removedGs.items.length; ii++) {
                  const ang = (ii / Math.max(1, removedGs.items.length)) * Math.PI * 2;
                  const dropOrigin = new THREE.Vector3(
                    removedGs.x,
                    removedGs.y + 0.6,
                    removedGs.z,
                  );
                  const vel = new THREE.Vector3(
                    Math.cos(ang) * 1.9,
                    2.2 + Math.random() * 1.4,
                    Math.sin(ang) * 1.9,
                  );
                  spawnDroppedItem(removedGs.items[ii], dropOrigin, vel, true);
                }
                cb.onToast(
                  'Могилка вскрыта',
                  `Выпало предметов: ${removedGs.items.length}`,
                  'info',
                );
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }
          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `gs:${gs.id}:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (scarecrowClosest && scarecrowAimHit && heldId !== ItemId.BuildingHammer) {
          const sc = scarecrowAimHit.scarecrow;
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            sc.boxMax.x - sc.boxMin.x + 0.04,
            sc.boxMax.y - sc.boxMin.y + 0.04,
            sc.boxMax.z - sc.boxMin.z + 0.04,
          );
          highlightMesh.position.set(
            (sc.boxMin.x + sc.boxMax.x) * 0.5,
            (sc.boxMin.y + sc.boxMax.y) * 0.5,
            (sc.boxMin.z + sc.boxMax.z) * 0.5,
          );
          if (sc.id !== miningKey) {
            miningKey = sc.id;
            miningElapsed = 0;
          }
          const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
          const effSpeed = getEffectiveMiningSpeed(heldSlot);
          const speedMult =
            heldDef?.toolKind === 'axe' && heldDef.miningSpeed ? effSpeed : 1.0;
          const effectiveHardness = gm === 'creative' ? 0.08 : 0.85 / speedMult;
          if (effectiveMiningDown) {
            swingAnim = 0.7;
            emitSwingPoseNow(0.7);
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.22;
              soundEngine.playMineTick(BlockId.WoodLog);
            }
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              scarecrowManager.removeScarecrow(sc.id);
              soundEngine.playBlockBreak(BlockId.WoodLog);
              if (stateRef.current.isMultiplayer) {
                cb.onLocalScarecrowRemove?.(sc.id);
              }
              if (gm === 'survival') {
                cb.onHungerSpend?.(0.08);
                if (heldDef?.maxDurability) cb.onUseActiveTool?.(1);
                cb.onAddItem(ItemId.Scarecrow, 1);
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }
          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `sc:${sc.id}:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (bTorchClosest && bTorchHit && heldId !== ItemId.BuildingHammer) {
          const bt = bTorchHit.torch;
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            bt.boxMax.x - bt.boxMin.x + 0.04,
            bt.boxMax.y - bt.boxMin.y + 0.04,
            bt.boxMax.z - bt.boxMin.z + 0.04,
          );
          highlightMesh.position.set(
            (bt.boxMin.x + bt.boxMax.x) * 0.5,
            (bt.boxMin.y + bt.boxMax.y) * 0.5,
            (bt.boxMin.z + bt.boxMax.z) * 0.5,
          );
          if (bt.id !== miningKey) {
            miningKey = bt.id;
            miningElapsed = 0;
          }
          const effectiveHardness = gm === 'creative' ? 0.08 : 0.15;
          if (effectiveMiningDown) {
            swingAnim = 0.7;
            miningElapsed += dt;
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              buildingManager.removeBuildingTorch(bt.id);
              soundEngine.playBlockBreak('wood');
              if (stateRef.current.isMultiplayer) {
                cb.onLocalTorchRemove?.(bt.id);
              }
              if (gm === 'survival') {
                cb.onAddItem(bt.isOilLamp ? ItemId.OilLamp : ItemId.Torch, 1);
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }
          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `bt:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (stationClosest && stationHit && heldId !== ItemId.BuildingHammer) {
          const st = stationHit.station;
          const partner =
            st.kind === 'chest' && st.partnerId
              ? stationManager.getById(st.partnerId)
              : undefined;
          highlightMesh.visible = true;
          if (partner) {
            const minX = Math.min(st.boxMin.x, partner.boxMin.x);
            const maxX = Math.max(st.boxMax.x, partner.boxMax.x);
            const minY = Math.min(st.boxMin.y, partner.boxMin.y);
            const maxY = Math.max(st.boxMax.y, partner.boxMax.y);
            const minZ = Math.min(st.boxMin.z, partner.boxMin.z);
            const maxZ = Math.max(st.boxMax.z, partner.boxMax.z);
            highlightMesh.scale.set(
              maxX - minX + 0.02,
              maxY - minY + 0.02,
              maxZ - minZ + 0.02,
            );
            highlightMesh.position.set(
              (minX + maxX) * 0.5,
              (minY + maxY) * 0.5,
              (minZ + maxZ) * 0.5,
            );
          } else {
            highlightMesh.scale.set(
              st.halfW * 2 + 0.02,
              st.height + 0.02,
              st.halfD * 2 + 0.02,
            );
            highlightMesh.position.set(st.x, st.y + st.height / 2, st.z);
          }

          const bId = getBlockIdForStation(st.kind);
          const bMeta = BLOCKS[bId];
          const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
          if (st.id !== miningKey) {
            miningKey = st.id;
            miningElapsed = 0;
          }

          const hasReqTool =
            bMeta.requiredTool === 'none' ||
            heldDef?.toolKind === bMeta.requiredTool;
          const effSpeed = getEffectiveMiningSpeed(heldSlot);
          const speedMult =
            heldDef?.toolKind === bMeta.requiredTool && heldDef.miningSpeed
              ? effSpeed
              : 1.0;
          const effectiveHardness =
            gm === 'creative' ? 0.1 : bMeta.hardness / speedMult;

          if (effectiveMiningDown) {
            swingAnim = 0.7;
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.22;
              soundEngine.playMineTick(bId);
            }

            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              stationManager.removeStation(st.id);
              if (stateRef.current.isMultiplayer) {
                cb.onLocalStationRemove?.(st.id);
              }
              if (st.kind === 'totem') {
                soundEngine.playTotemAction('break');
              } else {
                soundEngine.playBlockBreak(bId);
              }

              if (gm === 'survival') {
                cb.onHungerSpend?.(0.08);
                if (heldDef?.maxDurability) {
                  cb.onUseActiveTool?.();
                }
              }

              if (st.kind === 'furnace' || st.kind === 'improved_furnace') {
                furnMap.delete(st.id);
              } else if (st.kind === 'grinder') {
                cb.onGrinderBreak?.(st.id);
              } else if (st.kind === 'chest') {
                cb.onChestBreak(st.id);
              } else if (st.kind === 'totem') {
                cb.onTotemBreak?.(st.id);
                cb.onGainXp?.(10);
                cb.onToast(
                  'Тотем разрушен',
                  'Точка возрождения сброшена (+10 опыта)',
                  'warning',
                );
              }

              if (gm === 'survival') {
                if (
                  st.kind === 'furnace' ||
                  st.kind === 'improved_furnace'
                ) {
                  if (hasReqTool && bMeta.dropItem) {
                    cb.onAddItem(bMeta.dropItem, 1);
                  } else {
                    cb.onToast('Нужна кирка', `${bMeta.name} требует кирку`, 'warning');
                  }
                } else if (bMeta.dropItem) {
                  cb.onAddItem(bMeta.dropItem, 1);
                }
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }

          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `blk:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (structClosest && structHit && heldId !== ItemId.BuildingHammer) {
          highlightMesh.visible = true;
          highlightMesh.scale.set(
            structHit.kind === 'campfire' ? 1.45 : 2.2,
            structHit.kind === 'campfire' ? 0.65 : 1.9,
            structHit.kind === 'campfire' ? 1.45 : 2.2,
          );
          highlightMesh.position.set(
            structHit.hitPoint.x,
            structHit.hitPoint.y,
            structHit.hitPoint.z,
          );
          if (structHit.id !== miningKey) {
            miningKey = structHit.id;
            miningElapsed = 0;
          }
          const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
          const effSpeed = getEffectiveMiningSpeed(heldSlot);
          const matchTool =
            (structHit.kind === 'tent' && heldDef?.toolKind === 'axe') ||
            (structHit.kind === 'campfire' && heldDef?.toolKind === 'pickaxe');
          const speedMult = matchTool && heldDef?.miningSpeed ? effSpeed : 1.0;
          const effectiveHardness = gm === 'creative' ? 0.1 : 0.85 / speedMult;

          if (effectiveMiningDown) {
            swingAnim = 0.7;
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.22;
              soundEngine.playMineTick(structHit.kind === 'campfire' ? 'stone' : 'foliage');
            }
            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              miningKey = '';
              // Destructible Goblin camp structures break with zero item drops
              settlementManager.destroyStructure(structHit.id);
              soundEngine.playBlockBreak(structHit.kind === 'campfire' ? 'stone' : 'foliage');
              if (gm === 'survival') {
                cb.onHungerSpend?.(0.08);
                if (heldDef?.maxDurability) {
                  cb.onUseActiveTool?.(1);
                }
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }

          const prog = Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: effectiveMiningDown,
            },
            `str:${effectiveMiningDown ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (
          blockHit &&
          heldId !== ItemId.BuildingHammer &&
          (!solidBAim || isFloraBlock || blockHit.distance <= solidBAim.distance + 0.02)
        ) {
          const [bx, by, bz] = blockHit.blockPos;
          highlightMesh.visible = true;
          if (blockHit.blockId === BlockId.SnowLayer || blockHit.blockId === BlockId.TigerRug) {
            highlightMesh.scale.set(1, 0.16, 1);
            highlightMesh.position.set(bx + 0.5, by + 0.08, bz + 0.5);
          } else {
            highlightMesh.scale.set(1, 1, 1);
            highlightMesh.position.set(bx + 0.5, by + 0.5, bz + 0.5);
          }

          const bMeta = BLOCKS[blockHit.blockId];
          const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
          const key = `${bx},${by},${bz}`;
          if (key !== miningKey) {
            miningKey = key;
            miningElapsed = 0;
            if (
              blockHit.blockId === BlockId.WoodLog ||
              blockHit.blockId === BlockId.WoodLogX ||
              blockHit.blockId === BlockId.WoodLogZ ||
              blockHit.blockId === BlockId.InfectedWoodLog ||
              blockHit.blockId === BlockId.InfectedWoodLogX ||
              blockHit.blockId === BlockId.InfectedWoodLogZ ||
              blockHit.blockId === BlockId.SpruceLog ||
              blockHit.blockId === BlockId.SpruceLogX ||
              blockHit.blockId === BlockId.SpruceLogZ ||
              blockHit.blockId === BlockId.MossySpruceLog ||
              blockHit.blockId === BlockId.MossySpruceLogX ||
              blockHit.blockId === BlockId.MossySpruceLogZ ||
              blockHit.blockId === BlockId.PineLog ||
              blockHit.blockId === BlockId.PineLogX ||
              blockHit.blockId === BlockId.PineLogZ ||
              blockHit.blockId === BlockId.PalmLog ||
              blockHit.blockId === BlockId.WastelandLog
            ) {
              cachedTreeData = world.detectStandingTree(bx, by, bz);
              cachedTreeKey = key;
            } else {
              cachedTreeData = null;
              cachedTreeKey = '';
            }
          }

          const hasReqTool =
            bMeta.requiredTool === 'none' ||
            heldDef?.toolKind === bMeta.requiredTool;

          let speedMult = 1.0;
          const effSpeed = getEffectiveMiningSpeed(heldSlot);
          if (heldDef?.toolKind === bMeta.requiredTool && heldDef.miningSpeed) {
            speedMult = effSpeed;
          }
          const isStoneOrOreBlock =
            bMeta.id === BlockId.Stone ||
            bMeta.id === BlockId.RedRock ||
            bMeta.id === BlockId.MossyStone ||
            bMeta.id === BlockId.Dripstone ||
            bMeta.id === BlockId.Cobblestone ||
            bMeta.id === BlockId.Boulder ||
            bMeta.id === BlockId.CoalOre ||
            bMeta.id === BlockId.IronOre ||
            bMeta.id === BlockId.SulfurOre;
          if (isStoneOrOreBlock) {
            const mineBuff = stateRef.current.buffStats?.stoneOreMiningSpeedPct ?? 0;
            if (mineBuff > 0) {
              speedMult *= 1 + mineBuff;
            }
          } else if (
            (bMeta.id === BlockId.WoodLog ||
              bMeta.id === BlockId.WoodLogX ||
              bMeta.id === BlockId.WoodLogZ ||
              bMeta.id === BlockId.InfectedWoodLog ||
              bMeta.id === BlockId.InfectedWoodLogX ||
              bMeta.id === BlockId.InfectedWoodLogZ ||
              bMeta.id === BlockId.SpruceLog ||
              bMeta.id === BlockId.SpruceLogX ||
              bMeta.id === BlockId.SpruceLogZ ||
              bMeta.id === BlockId.MossySpruceLog ||
              bMeta.id === BlockId.MossySpruceLogX ||
              bMeta.id === BlockId.MossySpruceLogZ ||
              bMeta.id === BlockId.PineLog ||
              bMeta.id === BlockId.PineLogX ||
              bMeta.id === BlockId.PineLogZ ||
              bMeta.id === BlockId.PalmLog ||
              bMeta.id === BlockId.WastelandLog) &&
            heldDef?.toolKind === 'axe' &&
            heldDef.miningSpeed
          ) {
            speedMult = effSpeed;
          } else if (
            (bMeta.id === BlockId.Dirt ||
              bMeta.id === BlockId.Turf ||
              bMeta.id === BlockId.TaigaTurf ||
              bMeta.id === BlockId.TundraTurf ||
              bMeta.id === BlockId.SnowBlock ||
              bMeta.id === BlockId.SnowLayer ||
              bMeta.id === BlockId.Gravel) &&
            heldDef?.toolKind === 'shovel' &&
            heldDef.miningSpeed
          ) {
            speedMult = effSpeed;
          } else if (
            (bMeta.id === BlockId.Leaves ||
              bMeta.id === BlockId.InfectedLeaves ||
              bMeta.id === BlockId.SpruceLeaves ||
              bMeta.id === BlockId.PineLeaves ||
              bMeta.id === BlockId.PalmLeaves ||
              bMeta.id === BlockId.Seaweed ||
              bMeta.id === BlockId.ThornySeaweed ||
              bMeta.id === BlockId.WildFlower ||
              bMeta.id === BlockId.InfectedOrchid ||
              bMeta.id === BlockId.SporeLily ||
              bMeta.id === BlockId.FrostBell ||
              bMeta.id === BlockId.ArcticCotton ||
              bMeta.id === BlockId.TaigaFireweed ||
              bMeta.id === BlockId.BorealSnowdrop) &&
            heldDef?.toolKind === 'shears' &&
            heldDef.miningSpeed
          ) {
            speedMult = effSpeed;
          }

          const activeStandingTree =
            cachedTreeKey === key &&
            cachedTreeData &&
            cachedTreeData.logs.length >= 2
              ? cachedTreeData
              : null;
          const treeLogCount = activeStandingTree ? activeStandingTree.logs.length : 1;
          const effectiveHardness =
            gm === 'creative'
              ? activeStandingTree
                ? 0.14
                : 0.1
              : (bMeta.hardness / speedMult) * treeLogCount;

          if (effectiveMiningDown && (gm === 'creative' || !bMeta.unbreakable)) {
            swingAnim = 0.7;
            miningElapsed += dt;
            miningTickSoundTimer -= dt;
            if (miningTickSoundTimer <= 0) {
              miningTickSoundTimer = 0.22;
              soundEngine.playMineTick(blockHit.blockId);
            }

            if (miningElapsed >= effectiveHardness) {
              miningElapsed = 0;
              const brokenId = blockHit.blockId;

              if (activeStandingTree) {
                const tree = activeStandingTree;
                const logCount = tree.logs.length;
                const isInfTree =
                  brokenId === BlockId.InfectedWoodLog ||
                  brokenId === BlockId.InfectedWoodLogX ||
                  brokenId === BlockId.InfectedWoodLogZ;
                const isPalmTree = brokenId === BlockId.PalmLog;
                const isWastelandTree = brokenId === BlockId.WastelandLog;
                const isPineTree =
                  brokenId === BlockId.PineLog ||
                  brokenId === BlockId.PineLogX ||
                  brokenId === BlockId.PineLogZ;
                const isSpruceTree =
                  brokenId === BlockId.SpruceLog ||
                  brokenId === BlockId.SpruceLogX ||
                  brokenId === BlockId.SpruceLogZ ||
                  brokenId === BlockId.MossySpruceLog ||
                  brokenId === BlockId.MossySpruceLogX ||
                  brokenId === BlockId.MossySpruceLogZ;
                cachedTreeData = null;
                cachedTreeKey = '';
                miningKey = '';

                const allTreeCoords = [
                  ...tree.logs,
                  ...tree.leaves,
                  ...tree.coconuts,
                ];
                const poppedTorches = world.removeBlocksBatch(allTreeCoords);
                if (poppedTorches > 0 && gm === 'survival') {
                  cb.onAddItem(ItemId.Torch, poppedTorches);
                }
                const poppedOilLampsTree = world.consumePoppedOilLamps();
                if (poppedOilLampsTree > 0 && gm === 'survival') {
                  cb.onAddItem(ItemId.OilLamp, poppedOilLampsTree);
                }
                if (exploredChunksRef) {
                  for (const [tx, , tz] of allTreeCoords) {
                    const mcx = Math.floor(tx / CHUNK_SIZE);
                    const mcz = Math.floor(tz / CHUNK_SIZE);
                    const mArr = exploredChunksRef.current.get(packMapChunkKey(mcx, mcz));
                    if (mArr) {
                      mArr[(tz - mcz * CHUNK_SIZE) * CHUNK_SIZE + (tx - mcx * CHUNK_SIZE)] =
                        world.getColumnMapColor(tx, tz);
                    }
                  }
                  mapExploreDirty = true;
                }
                if (curSettings.shadowQuality === 'low') {
                  shadowRefreshPending = true;
                }
                soundEngine.playBlockBreak(brokenId);

                let dx = bx + 0.5 - pPos.x;
                let dz = bz + 0.5 - pPos.z;
                const dLen = Math.hypot(dx, dz);
                if (dLen < 0.05) {
                  dx = 1;
                  dz = 0;
                } else {
                  dx /= dLen;
                  dz /= dLen;
                }
                spawnFallingTreeVisual(
                  bx,
                  by,
                  bz,
                  brokenId,
                  dx,
                  dz,
                  tree.logs,
                  tree.leaves,
                  tree.coconuts,
                );
                if (stateRef.current.isMultiplayer) {
                  cb.onLocalTreeFall?.({
                    bx,
                    by,
                    bz,
                    brokenId,
                    dirX: dx,
                    dirZ: dz,
                    logs: tree.logs,
                    leaves: tree.leaves,
                    coconuts: tree.coconuts,
                  });
                }

                if (gm === 'survival') {
                  cb.onHungerSpend?.(0.08 * logCount);
                  if (heldDef?.maxDurability) {
                    cb.onUseActiveTool?.(logCount);
                  }
                  cb.onAddItem(
                    isPineTree
                      ? ItemId.PineLog
                      : isSpruceTree
                      ? ItemId.SpruceLog
                      : ItemId.WoodLog,
                    logCount,
                  );
                  if (tree.coconuts.length > 0) {
                    cb.onAddItem(ItemId.Coconut, tree.coconuts.length);
                  }
                }
              } else {
                const cactusBreakInfo =
                  brokenId === BlockId.Cactus ? world.breakCactusColumn(bx, by, bz) : null;
                const neighborSubmerged =
                  world.isSubmergedAt(bx, by + 1, bz) ||
                  world.isSubmergedAt(bx + 1, by, bz) ||
                  world.isSubmergedAt(bx - 1, by, bz) ||
                  world.isSubmergedAt(bx, by, bz + 1) ||
                  world.isSubmergedAt(bx, by, bz - 1);
                const isSubmergedReplacement =
                  brokenId === BlockId.Seaweed ||
                  brokenId === BlockId.ThornySeaweed ||
                  world.getWaterLevel(bx, by, bz) > 0 ||
                  (by <= WATER_LEVEL && neighborSubmerged);
                const poppedTorches = cactusBreakInfo
                  ? 0
                  : world.setBlock(
                      bx,
                      by,
                      bz,
                      isSubmergedReplacement ? BlockId.Water : BlockId.Air,
                    );
                if (poppedTorches > 0 && gm === 'survival') {
                  cb.onAddItem(ItemId.Torch, poppedTorches);
                }
                const poppedOilLampsBlk = world.consumePoppedOilLamps();
                if (poppedOilLampsBlk > 0 && gm === 'survival') {
                  cb.onAddItem(ItemId.OilLamp, poppedOilLampsBlk);
                }
                if (brokenId === BlockId.SnowBlock) {
                  const tigerCand = world.checkTigerCaveSnowBreak(bx, by, bz);
                  if (tigerCand) {
                    mobManager.spawnMob(
                      'amur_tiger',
                      new THREE.Vector3(tigerCand.cx, tigerCand.floorY + 0.5, tigerCand.cz),
                      'tiger_cave',
                    );
                    cb.onToast(
                      'Пробуждён Амурский тигр!',
                      'Вы расчистили вход в пещеру тундры!',
                      'warning',
                    );
                  }
                } else if (brokenId === BlockId.OctopusEgg) {
                  const octoAltar = getOctopusAltarByEggBlock(bx, by, bz, stateRef.current.worldSeed);
                  if (octoAltar) {
                    world.markAltarSpent(octoAltar.key);
                    cb.onAltarRitualComplete?.(octoAltar.key);
                  }
                  soundEngine.playOctopusEggShatter();
                  cb.onOctopusBlackout?.();
                  getPlayerAimDir(_rayDir);
                  const hLen = Math.hypot(_rayDir.x, _rayDir.z) || 1;
                  const hdx = _rayDir.x / hLen;
                  const hdz = _rayDir.z / hLen;
                  const spawnX = Math.max(
                    -WORLD_BOUND_LIMIT + 4,
                    Math.min(WORLD_BOUND_LIMIT - 4, pPos.x + hdx * 9.0),
                  );
                  const spawnZ = Math.max(
                    -WORLD_BOUND_LIMIT + 4,
                    Math.min(WORLD_BOUND_LIMIT - 4, pPos.z + hdz * 9.0),
                  );
                  const groundY = world.getSurfaceYLoaded(spawnX, spawnZ);
                  const spawnY = Math.min(WATER_LEVEL - 4.0, Math.max(groundY + 2.4, by + 1.4));
                  mobManager.spawnGiantOctopusBoss(new THREE.Vector3(spawnX, spawnY, spawnZ));
                  damageShake = Math.max(damageShake, 0.45);
                  cb.onToast(
                    'Босс пробуждён: Гигантский осьминог!',
                    'Разрушено яйцо осьминога на подводном алтаре!',
                    'warning',
                  );
                } else if (brokenId === BlockId.Chest && gm === 'survival') {
                  cb.onBreakShipChest?.(
                    `shipchest:${bx},${by},${bz}`,
                    computeSunkenShipLootSeed(bx, by, bz, stateRef.current.worldSeed),
                  );
                }
                if (exploredChunksRef) {
                  const mcx = Math.floor(bx / CHUNK_SIZE);
                  const mcz = Math.floor(bz / CHUNK_SIZE);
                  const mArr = exploredChunksRef.current.get(packMapChunkKey(mcx, mcz));
                  if (mArr) {
                    mArr[(bz - mcz * CHUNK_SIZE) * CHUNK_SIZE + (bx - mcx * CHUNK_SIZE)] =
                      world.getColumnMapColor(bx, bz);
                    mapExploreDirty = true;
                  }
                }
                soundEngine.playBlockBreak(brokenId);
                if (gm === 'survival') {
                  cb.onHungerSpend?.(0.08);
                  if (heldDef?.maxDurability) {
                    cb.onUseActiveTool?.(1);
                  }
                }

                if (
                  brokenId === BlockId.Furnace ||
                  brokenId === BlockId.ImprovedFurnace
                ) {
                  furnMap.delete(key);
                }

                if (gm === 'survival') {
                  const curLuck = stateRef.current.buffStats?.luckPct ?? 0;
                  const rollLuckExtra = () => (curLuck > 0 && Math.random() < curLuck ? 1 : 0);
                  if (cactusBreakInfo) {
                    if (cactusBreakInfo.cactiBroken > 0) {
                      cb.onAddItem(ItemId.Cactus, cactusBreakInfo.cactiBroken);
                    }
                    if (cactusBreakInfo.fruitBroken > 0) {
                      cb.onAddItem(ItemId.CactusFruit, cactusBreakInfo.fruitBroken);
                    }
                  } else if (brokenId === BlockId.Succulent) {
                    cb.onAddItem(ItemId.HeatCream, 1 + Math.floor(Math.random() * 2) + rollLuckExtra());
                  } else if (brokenId === BlockId.BerryBushRipe) {
                    cb.onAddItem(ItemId.WildBerries, 1 + Math.floor(Math.random() * 2));
                  } else if (brokenId === BlockId.BlackberryBushRipe) {
                    cb.onAddItem(ItemId.Blackberry, 1 + Math.floor(Math.random() * 2));
                  } else if (brokenId === BlockId.AloeBush) {
                    cb.onAddItem(ItemId.AloeResin, 2 + Math.floor(Math.random() * 2));
                  } else if (brokenId === BlockId.ThornyBush) {
                    if (Math.random() < 0.5) {
                      cb.onAddItem(ItemId.ThornyBushSeeds, 1);
                    }
                  } else if (
                    brokenId === BlockId.BerryBushEmpty ||
                    brokenId === BlockId.BerryBushSapling ||
                    brokenId === BlockId.BlackberryBushEmpty ||
                    brokenId === BlockId.BlackberryBushSapling ||
                    brokenId === BlockId.ThornyBushSapling
                  ) {
                    // Breaking berry/thorny saplings does not drop bush items
                  } else if (brokenId === BlockId.CoalOre) {
                    if (hasReqTool) {
                      cb.onAddItem(ItemId.Coal, 1 + Math.floor(Math.random() * 3) + rollLuckExtra());
                    } else {
                      cb.onToast('Нужна кирка', 'Уголь добывается киркой', 'warning');
                    }
                  } else if (brokenId === BlockId.IronOre) {
                    if (hasReqTool) {
                      cb.onAddItem(ItemId.IronOre, 1 + rollLuckExtra());
                    } else {
                      cb.onToast('Нужна кирка', 'Железная руда добывается киркой', 'warning');
                    }
                  } else if (brokenId === BlockId.SulfurOre) {
                    if (hasReqTool) {
                      cb.onAddItem(ItemId.Sulfur, 1 + Math.floor(Math.random() * 2) + rollLuckExtra());
                    } else {
                      cb.onToast('Нужна кирка', 'Сера добывается киркой', 'warning');
                    }
                  } else if (brokenId === BlockId.Sand) {
                    if (hasReqTool) {
                      cb.onAddItem(ItemId.Sand, 1);
                    } else {
                      cb.onToast('Нужна лопата', 'Песок собирается лопатой', 'warning');
                    }
                  } else if (
                    brokenId === BlockId.Stone ||
                    brokenId === BlockId.RedRock ||
                    brokenId === BlockId.MossyStone ||
                    brokenId === BlockId.Dripstone ||
                    brokenId === BlockId.Cobblestone ||
                    brokenId === BlockId.Boulder ||
                    brokenId === BlockId.Furnace ||
                    brokenId === BlockId.ImprovedFurnace ||
                    brokenId === BlockId.SmithingTable
                  ) {
                    if (hasReqTool && bMeta.dropItem) {
                      const extraStone =
                        brokenId === BlockId.Stone ||
                        brokenId === BlockId.RedRock ||
                        brokenId === BlockId.Cobblestone
                          ? rollLuckExtra()
                          : 0;
                      cb.onAddItem(bMeta.dropItem, 1 + extraStone);
                    } else {
                      cb.onToast('Нужна кирка', `${bMeta.name} требует кирку`, 'warning');
                    }
                  } else if (brokenId === BlockId.BedSkull) {
                    const sinewCnt = Math.floor(Math.random() * 3);
                    if (sinewCnt > 0) cb.onAddItem(ItemId.Sinew, sinewCnt);
                  } else if (
                    brokenId === BlockId.Wheat1 ||
                    brokenId === BlockId.Wheat2 ||
                    brokenId === BlockId.Wheat3 ||
                    brokenId === BlockId.Wheat4
                  ) {
                    cb.onAddItem(ItemId.WheatSeeds, 1);
                  } else if (brokenId === BlockId.Wheat5) {
                    cb.onAddItem(ItemId.Wheat, 1 + Math.floor(Math.random() * 2));
                    cb.onAddItem(ItemId.WheatSeeds, 1 + Math.floor(Math.random() * 2));
                  } else if (
                    brokenId === BlockId.Leaves ||
                    brokenId === BlockId.InfectedLeaves ||
                    brokenId === BlockId.SpruceLeaves ||
                    brokenId === BlockId.PineLeaves ||
                    brokenId === BlockId.PalmLeaves ||
                    brokenId === BlockId.Seaweed ||
                    brokenId === BlockId.ThornySeaweed
                  ) {
                    if (heldDef?.toolKind === 'shears' && bMeta.dropItem) {
                      cb.onAddItem(bMeta.dropItem, 1);
                    }
                  } else if (bMeta.dropItem) {
                    cb.onAddItem(bMeta.dropItem, 1);
                  }
                }
              }
            }
          } else {
            miningElapsed = Math.max(0, miningElapsed - dt * 2.5);
          }

          const isMiningBlock = effectiveMiningDown && (gm === 'creative' || !bMeta.unbreakable);
          const prog =
            bMeta.unbreakable && gm !== 'creative'
              ? 0
              : Math.min(1, miningElapsed / Math.max(0.05, effectiveHardness));
          emitTarget(
            {
              kind: 'block',
              progress: prog,
              isMining: isMiningBlock,
            },
            `blk:${isMiningBlock ? 1 : 0}:${prog.toFixed(2)}`,
          );
        } else if (buildingFront && buildingHpPct !== undefined) {
          highlightMesh.visible = false;
          miningElapsed = 0;
          emitTarget(
            {
              kind: 'block',
              progress: 0,
              isMining: false,
              buildingHpPct,
            },
            `bhp:${bHitAim?.piece.id ?? ''}:${buildingHpPct}`,
          );
        } else {
          highlightMesh.visible = false;
          miningElapsed = 0;
          emitTarget(null, 'none');
        }
      } else {
        highlightMesh.visible = false;
        emitTarget(null, 'none');
      }

      // Throttled F3 Debug HUD state emission (~8 Hz) only when F3 overlay is open
      if (stateRef.current.isDebugOpen) {
        debugFpsFrames++;
        debugFpsAccum += dt;
        if (debugFpsAccum >= 0.45) {
          currentFps = Math.round(debugFpsFrames / debugFpsAccum);
          debugFpsFrames = 0;
          debugFpsAccum = 0;
        }
        debugReportTimer += dt;
        if (debugReportTimer >= 0.12 && cb.onDebugInfoUpdate) {
          debugReportTimer = 0;
          cb.onDebugInfoUpdate({
            fps: currentFps,
            x: Number(pPos.x.toFixed(1)),
            y: Number(pPos.y.toFixed(1)),
            z: Number(pPos.z.toFixed(1)),
            biome: world.getBiomeNameAt(pPos.x, pPos.z),
            aimedBlockName: debugAimedBlockName,
            aimedBlockId: debugAimedBlockId,
            isCrouching: isCrouchingNow,
          });
        }
      }

      const justUnpaused = wasPaused && !paused;
      wasPaused = paused;

      // MainMenu полностью перекрывает экран; при паузе рендерим только раз в 15 кадров для экономии GPU/CPU
      const shouldRender = !paused || frameCounter <= 2 || frameCounter % 15 === 0 || justUnpaused;
      if (shouldRender && !contextLost && !renderer.getContext().isContextLost()) {
        shadowElapsed += dt;
        if (justUnpaused && curSettings.shadowQuality !== 'off') {
          shadowRefreshPending = true;
        } else if (curSettings.shadowQuality !== 'off') {
          const shadowDistThreshold = isFlying ? 10.0 : 4.0;
          const movedForShadow =
            Math.hypot(pPos.x - lastShadowPx, pPos.z - lastShadowPz) >= shadowDistThreshold;
          const sunMovedForShadow = Math.abs(curSunAng - lastShadowSunAng) >= 0.045;
          const playerMoving = Math.abs(pVelNow.x) + Math.abs(pVelNow.z) > 0.1;
          const minShadowInterval = isSoftwareGl
            ? isFlying
              ? 1.1
              : 0.65
            : isFlying
            ? 0.85
            : curSettings.shadowQuality === 'high'
            ? playerMoving
              ? 0.35
              : 1.15
            : playerMoving
            ? 0.5
            : 1.35;
          if (
            (movedForShadow || sunMovedForShadow) && shadowElapsed >= minShadowInterval * 0.5 ||
            shadowElapsed >= minShadowInterval
          ) {
            shadowRefreshPending = true;
          }
        }
        if (shadowRefreshPending && !didStreamWork && curSettings.shadowQuality !== 'off') {
          renderer.shadowMap.needsUpdate = true;
          shadowRefreshPending = false;
          shadowElapsed = 0;
          lastShadowPx = pPos.x;
          lastShadowPz = pPos.z;
          lastShadowSunAng = curSunAng;
        }
        if (useComposer && composer && atmospherePass) {
          atmosphereUniforms.uUnderwater.value = headUnderWater ? 1.0 : 0.0;
          atmosphereUniforms.uInfectedUnderwater.value = isInfectedUnderwater ? 1.0 : 0.0;
          atmosphereUniforms.uNightFactor.value = 1.0 - dayFactor;
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
      }
      } catch (err) {
        console.error('GameCanvas tick error:', err);
      }

      if (!disposed) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      applySettingsRef.current = null;
      applyAppearanceRef.current = null;
      applySpentAltarsRef.current = null;
      applyWorkbenchLevelRef.current = null;
      if (ultimateBridgeRef) ultimateBridgeRef.current = null;
      if (worldControlBridgeRef) worldControlBridgeRef.current = null;
      if (multiplayerBridgeRef) multiplayerBridgeRef.current = null;
      world.onLocalBlockEdit = undefined;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      for (const s of signManager.signs) {
        if (s.tex) s.tex.dispose();
      }
      world.dispose();
      remotePlayerManager.dispose();
      mobManager.dispose();
      for (const g of seaVortexGeos) g.dispose();
      seaVortexMat.dispose();
      windBlastGeo.dispose();
      windBlastMat.dispose();
      scarecrowManager.dispose();
      gravestoneManager.dispose();
      settlementManager.dispose();
      buildingManager.dispose();
      atlasTexture.dispose();
      envTexture?.dispose();
      sunMesh.geometry.dispose();
      sunMat.dispose();
      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      moonMesh.geometry.dispose();
      moonMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      insectWingLeftGeo.dispose();
      insectWingRightGeo.dispose();
      insectWingMat.dispose();
      renderPass?.dispose();
      atmospherePass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      for (const r of activeRituals) {
        scene.remove(r.beacon);
        (r.beacon.material as THREE.Material).dispose();
      }
      for (const pf of poisonFlasks) {
        scene.remove(pf.mesh);
        disposeObjectChildren(pf.mesh);
      }
      for (const dyn of activeDynamites) {
        scene.remove(dyn.mesh);
        disposeObjectChildren(dyn.mesh);
      }
      for (const pc of poisonClouds) {
        scene.remove(pc.mesh);
        (pc.mesh.material as THREE.Material).dispose();
      }
      for (const di of droppedItems) {
        scene.remove(di.mesh);
        disposeObjectChildren(di.mesh);
      }
      for (const ft of fallingTrees) {
        scene.remove(ft.pivot);
        ft.logMat.dispose();
        ft.leafMat.dispose();
      }
      disposeObjectChildren(heldAnchor);
      disposeObjectChildren(tpHeldAnchor);
      disposeObjectChildren(offhandAnchor);
      disposeObjectChildren(tpOffhandAnchor);
      scene.remove(playerAvatarGroup);
      for (const g of avatarBaseGeos) g.dispose();
      for (const m of avatarBaseMats) m.dispose();
      handMesh.geometry.dispose();
      (handMesh.material as THREE.Material).dispose();
      handSleeveMesh.geometry.dispose();
      (handSleeveMesh.material as THREE.Material).dispose();
      leftHandMesh.geometry.dispose();
      (leftHandMesh.material as THREE.Material).dispose();
      leftHandSleeveMesh.geometry.dispose();
      (leftHandSleeveMesh.material as THREE.Material).dispose();
      highlightGeo.dispose();
      highlightEdges.dispose();
      (highlightMesh.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [worldSessionId]);

  useEffect(() => {
    (window as unknown as { __triggerGameShake?: (v: number) => void }).__triggerGameShake =
      triggerShakeRef.current;
  }, []);

  return (
    <div ref={mountRef} className="w-full h-full relative bg-zinc-950">
      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-zinc-400">
          3D-рендеринг WebGL временно недоступен в этом браузере. Откройте игру в Chrome или Safari с включённым ускорением графики.
        </div>
      )}
    </div>
  );
});
