import React, { useEffect, useRef } from 'react';
import {
  Heart,
  Utensils,
  Skull,
  Hammer,
  X,
  CheckCircle2,
  AlertTriangle,
  Droplets,
  Sun,
  Moon,
  CloudRain,
  Feather,
  Sparkles,
  Shield,
  MessageSquare,
  Snowflake,
  Thermometer,
  Flame,
  Zap,
  WifiOff,
} from 'lucide-react';
import {
  ArmorSlotType,
  BossHudInfo,
  CameraViewMode,
  CraftQueueItem,
  DebugInfo,
  DIFFICULTY_META,
  GameMode,
  HitMarkerInfo,
  InventorySlot,
  ItemId,
  ITEM_MOD_LABELS,
  MapMarker,
  PlayerState,
  RemotePlayerState,
  TargetInfo,
  ToastNotification,
  TotemState,
  WorldDifficulty,
} from '../game/types';
import {
  BUILDING_OPTIONS,
  ITEMS,
  getItemIconUrl,
  getItemRarityMeta,
} from '../game/items';
import { CHUNK_SIZE } from '../game/world';
import { GAME_VERSION } from '../game/version';
import { packMapChunkKey } from './WorldMapModal';

interface HudOverlayProps {
  gameMode: GameMode;
  difficulty?: WorldDifficulty;
  nightmareRespawnsLeft?: number;
  isFlying: boolean;
  cameraMode: CameraViewMode;
  isRaining: boolean;
  isTundra?: boolean;
  ambientTempC?: number;
  mountedCamelName?: string | null;
  onDismountCamel?: () => void;
  player: PlayerState;
  armor: Record<ArmorSlotType, InventorySlot | null>;
  bossHud: BossHudInfo | null;
  boundTotem?: TotemState | null;
  slots: (InventorySlot | null)[];
  offhand?: InventorySlot | null;
  selectedHotbar: number;
  target: TargetInfo | null;
  attackCooldown: { remaining: number; total: number };
  bowCharge?: number;
  spearCharge?: { progress: number; maxSeconds: number } | null;
  interactHold?: { label: string; progress: number; tone?: 'amber' | 'rose' | 'emerald' } | null;
  hitMarker: HitMarkerInfo | null;
  craftQueue: CraftQueueItem[];
  toasts: ToastNotification[];
  damageFlash: number;
  isLocked: boolean;
  cycleSeconds: number; // 0..1800
  selectedBuildId: string;
  debugInfo: DebugInfo | null;
  isDebugOpen: boolean;
  isMobileControls?: boolean;
  reinforcementCooldown?: number;
  seaEarringsCooldown?: number;
  seaEarringsActive?: number;
  octopusBlackoutOpacity?: number;
  ultimateKeyLabel?: string;
  exploredChunksRef: React.MutableRefObject<Map<number, Uint32Array>>;
  playerPoseRef: React.MutableRefObject<{ x: number; z: number; yaw: number }>;
  mapMarkers?: MapMarker[];
  remotePlayers?: RemotePlayerState[];
  selfAccountId?: string | null;
  selfColorHex?: string;
  trackersEnabled?: boolean;
  isOnline?: boolean;
  onOpenMap: () => void;
  onOpenChat?: () => void;
  onCancelCraft: (uid: string) => void;
  onSelectHotbar: (idx: number) => void;
  onSwapOffhand?: () => void;
}

const STAGE_ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const;
const ARMOR_HUD_ORDER: { key: ArmorSlotType; placeholder: string }[] = [
  { key: 'head', placeholder: 'Шл' },
  { key: 'chest', placeholder: 'Кр' },
  { key: 'legs', placeholder: 'Шт' },
  { key: 'feet', placeholder: 'Бт' },
];

export const HudOverlay: React.FC<HudOverlayProps> = React.memo(({
  gameMode,
  difficulty = 'normal',
  nightmareRespawnsLeft,
  isFlying,
  cameraMode,
  isRaining,
  isTundra = false,
  ambientTempC,
  mountedCamelName = null,
  onDismountCamel,
  player,
  armor,
  bossHud,
  boundTotem = null,
  slots,
  offhand = null,
  selectedHotbar,
  target,
  attackCooldown,
  bowCharge = 0,
  spearCharge = null,
  interactHold = null,
  hitMarker,
  craftQueue,
  toasts,
  damageFlash,
  isLocked,
  cycleSeconds,
  selectedBuildId,
  debugInfo,
  isDebugOpen,
  isMobileControls = false,
  reinforcementCooldown = 0,
  seaEarringsCooldown = 0,
  seaEarringsActive = 0,
  octopusBlackoutOpacity = 0,
  ultimateKeyLabel = 'R',
  exploredChunksRef,
  playerPoseRef,
  mapMarkers = [],
  remotePlayers = [],
  selfAccountId = null,
  selfColorHex = '#ffffff',
  trackersEnabled = false,
  isOnline = true,
  onOpenMap,
  onOpenChat,
  onCancelCraft,
  onSelectHotbar,
  onSwapOffhand,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapOffscreenRef = useRef<HTMLCanvasElement | null>(null);
  const minimapTerrainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapImgDataRef = useRef<{ w: number; h: number; imgData: ImageData; u32: Uint32Array } | null>(null);
  const mapMarkersRef = useRef<MapMarker[]>(mapMarkers);
  mapMarkersRef.current = mapMarkers;
  const remotePlayersRef = useRef<RemotePlayerState[]>(remotePlayers);
  remotePlayersRef.current = remotePlayers;
  const selfAccountIdRef = useRef<string | null>(selfAccountId);
  selfAccountIdRef.current = selfAccountId;
  const selfColorHexRef = useRef<string>(selfColorHex);
  selfColorHexRef.current = selfColorHex;

  useEffect(() => {
    let lastTerrainX = Number.NaN;
    let lastTerrainZ = Number.NaN;
    let lastChunkCount = -1;
    let lastDrawX = Number.NaN;
    let lastDrawZ = Number.NaN;
    let lastDrawYaw = Number.NaN;
    let lastDrawChunks = -1;
    let lastDrawMarkers = -1;
    let lastDrawRemoteSig = '';

    const drawMinimap = () => {
      const canvas = minimapCanvasRef.current;
      if (!canvas) return;

      const size = 140;
      const pose = playerPoseRef.current;
      const chunks = exploredChunksRef.current;
      const chunkCount = chunks.size;
      const markerCount = mapMarkersRef.current.length;
      const remotes = remotePlayersRef.current;
      let remoteSig = `${selfColorHexRef.current}|${remotes.length}`;
      for (let i = 0; i < remotes.length; i++) {
        const rp = remotes[i];
        remoteSig += `|${rp.accountId}:${Math.round(rp.x * 2)},${Math.round(rp.z * 2)},${Math.round(rp.yaw * 10)},${rp.colorHex}`;
      }
      if (
        !Number.isNaN(lastDrawX) &&
        Math.abs(pose.x - lastDrawX) < 0.08 &&
        Math.abs(pose.z - lastDrawZ) < 0.08 &&
        Math.abs(pose.yaw - lastDrawYaw) < 0.03 &&
        chunkCount === lastDrawChunks &&
        markerCount === lastDrawMarkers &&
        remoteSig === lastDrawRemoteSig
      ) {
        return;
      }
      lastDrawX = pose.x;
      lastDrawZ = pose.z;
      lastDrawYaw = pose.yaw;
      lastDrawChunks = chunkCount;
      lastDrawMarkers = markerCount;
      lastDrawRemoteSig = remoteSig;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (!minimapTerrainCanvasRef.current) {
        minimapTerrainCanvasRef.current = document.createElement('canvas');
        minimapTerrainCanvasRef.current.width = size;
        minimapTerrainCanvasRef.current.height = size;
      }
      const terrainCanvas = minimapTerrainCanvasRef.current;
      const terrainCtx = terrainCanvas.getContext('2d');
      if (!terrainCtx) return;

      const needTerrainRedraw =
        Number.isNaN(lastTerrainX) ||
        Math.hypot(pose.x - lastTerrainX, pose.z - lastTerrainZ) >= 0.5 ||
        chunkCount !== lastChunkCount;

      if (needTerrainRedraw) {
        lastTerrainX = pose.x;
        lastTerrainZ = pose.z;
        lastChunkCount = chunkCount;

        terrainCtx.fillStyle = '#030305';
        terrainCtx.fillRect(0, 0, size, size);

        if (!minimapOffscreenRef.current) {
          minimapOffscreenRef.current = document.createElement('canvas');
        }
        const offCanvas = minimapOffscreenRef.current;
        const scale = 2.0; // 2px per block -> 70x70 blocks visible
        const halfBlocks = size / (2 * scale);
        const minCx = Math.floor((pose.x - halfBlocks) / CHUNK_SIZE) - 1;
        const maxCx = Math.floor((pose.x + halfBlocks) / CHUNK_SIZE) + 1;
        const minCz = Math.floor((pose.z - halfBlocks) / CHUNK_SIZE) - 1;
        const maxCz = Math.floor((pose.z + halfBlocks) / CHUNK_SIZE) + 1;

        const gridW = Math.max(CHUNK_SIZE, (maxCx - minCx + 1) * CHUNK_SIZE);
        const gridH = Math.max(CHUNK_SIZE, (maxCz - minCz + 1) * CHUNK_SIZE);
        if (offCanvas.width !== gridW || offCanvas.height !== gridH) {
          offCanvas.width = gridW;
          offCanvas.height = gridH;
        }
        const offCtx = offCanvas.getContext('2d');
        if (offCtx) {
          if (
            !minimapImgDataRef.current ||
            minimapImgDataRef.current.w !== gridW ||
            minimapImgDataRef.current.h !== gridH
          ) {
            const imgData = offCtx.createImageData(gridW, gridH);
            minimapImgDataRef.current = {
              w: gridW,
              h: gridH,
              imgData,
              u32: new Uint32Array(imgData.data.buffer),
            };
          }
          const { imgData, u32 } = minimapImgDataRef.current;
          u32.fill(0);
          let hasAnyChunk = false;
          for (let cx = minCx; cx <= maxCx; cx++) {
            for (let cz = minCz; cz <= maxCz; cz++) {
              const arr = chunks.get(packMapChunkKey(cx, cz));
              if (!arr) continue;
              hasAnyChunk = true;
              const dstX = (cx - minCx) * CHUNK_SIZE;
              const dstYBase = (cz - minCz) * CHUNK_SIZE;
              for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                const srcOff = lz * CHUNK_SIZE;
                const dstOff = (dstYBase + lz) * gridW + dstX;
                u32.set(arr.subarray(srcOff, srcOff + CHUNK_SIZE), dstOff);
              }
            }
          }
          if (hasAnyChunk) {
            offCtx.putImageData(imgData, 0, 0);
            const destX = (minCx * CHUNK_SIZE - pose.x) * scale + size * 0.5;
            const destY = (minCz * CHUNK_SIZE - pose.z) * scale + size * 0.5;
            terrainCtx.imageSmoothingEnabled = false;
            terrainCtx.drawImage(
              offCanvas,
              0,
              0,
              gridW,
              gridH,
              destX,
              destY,
              gridW * scale,
              gridH * scale,
            );
          }
        }
      }

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(terrainCanvas, 0, 0);

      // Draw custom map markers on minimap
      const mmScale = 2.0;
      for (const m of mapMarkersRef.current) {
        const mx = (m.x - pose.x) * mmScale + size * 0.5;
        const mz = (m.z - pose.z) * mmScale + size * 0.5;
        if (mx < 3 || mx > size - 3 || mz < 3 || mz > size - 3) continue;
        ctx.beginPath();
        ctx.arc(mx, mz, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = m.color || '#ef4444';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#09090b';
        ctx.stroke();
      }

      // Draw remote players inside minimap bounds
      for (const rp of remotes) {
        if (selfAccountIdRef.current && rp.accountId === selfAccountIdRef.current) continue;
        const rx = (rp.x - pose.x) * mmScale + size * 0.5;
        const rz = (rp.z - pose.z) * mmScale + size * 0.5;
        if (rx < 4 || rx > size - 4 || rz < 4 || rz > size - 4) continue;
        ctx.save();
        ctx.translate(rx, rz);
        ctx.rotate(-rp.yaw);
        ctx.beginPath();
        ctx.moveTo(0, -5.2);
        ctx.lineTo(3.4, 3.8);
        ctx.lineTo(0, 1.8);
        ctx.lineTo(-3.4, 3.8);
        ctx.closePath();
        ctx.fillStyle = rp.colorHex || '#ef4444';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = '#09090b';
        ctx.stroke();
        ctx.restore();
      }

      // Centered crisp directional arrow (colored in multiplayer or white in singleplayer)
      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);
      ctx.rotate(-pose.yaw);
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.2, 4.8);
      ctx.lineTo(0, 2.2);
      ctx.lineTo(-4.2, 4.8);
      ctx.closePath();
      ctx.fillStyle = selfColorHexRef.current || '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
      ctx.restore();
    };

    drawMinimap();
    const timer = window.setInterval(drawMinimap, 90);
    return () => window.clearInterval(timer);
  }, [exploredChunksRef, playerPoseRef]);

  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const hungerPct = Math.max(
    0,
    Math.min(100, (player.hunger / player.maxHunger) * 100),
  );
  const oxygenPct = Math.max(
    0,
    Math.min(100, (player.oxygen / player.maxOxygen) * 100),
  );
  const isPoisoned = gameMode === 'survival' && player.poisonRemaining > 0.05;

  const dayDuration = difficulty === 'hardcore' || difficulty === 'nightmare' ? 900 : 1200;
  const isNight = cycleSeconds >= dayDuration;
  const phaseRemaining = isNight ? 1800 - cycleSeconds : dayDuration - cycleSeconds;
  const mins = Math.floor(phaseRemaining / 60);
  const secs = Math.floor(phaseRemaining % 60);
  const diffMeta = DIFFICULTY_META[difficulty] ?? DIFFICULTY_META.normal;

  const held = slots[selectedHotbar];
  const isHammerHeld = held?.itemId === 'building_hammer';
  const activeBuild = BUILDING_OPTIONS.find((b) => b.id === selectedBuildId);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 select-none">
      {/* Poison Screen Blur / Haze Overlay */}
      {isPoisoned && (
        <div
          className="fixed inset-0 transition-opacity duration-300"
          style={{
            backdropFilter: 'blur(3.2px)',
            WebkitBackdropFilter: 'blur(3.2px)',
            background:
              'radial-gradient(circle at center, rgba(101, 163, 13, 0.14) 25%, rgba(88, 28, 135, 0.34) 100%)',
          }}
        />
      )}

      {/* Underwater Realistic Optical Blur & Depth Tint (Blue Normal / Purple Infected) */}
      {player.isUnderwater && (
        <div
          className="fixed inset-0"
          style={{
            backdropFilter: 'blur(7px) saturate(1.14)',
            WebkitBackdropFilter: 'blur(7px) saturate(1.14)',
            background: player.isInfectedUnderwater
              ? 'radial-gradient(circle at center, rgba(126, 34, 206, 0.30) 22%, rgba(59, 7, 100, 0.62) 100%)'
              : 'radial-gradient(circle at center, rgba(29, 78, 216, 0.24) 22%, rgba(12, 54, 138, 0.50) 100%)',
          }}
        />
      )}

      {/* Ink Flask Disorientation Splatter Overlay */}
      {gameMode === 'survival' && player.inkBlotRemaining > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{ opacity: Math.min(0.92, player.inkBlotRemaining / 1.1) }}
        >
          <div className="absolute inset-0 bg-zinc-950/55" />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <g fill="#050507">
              <circle cx="24" cy="30" r="17" />
              <circle cx="34" cy="38" r="9" />
              <circle cx="15" cy="44" r="7" />
              <circle cx="74" cy="28" r="15" />
              <circle cx="63" cy="34" r="8" />
              <circle cx="51" cy="54" r="19" />
              <circle cx="40" cy="64" r="9" />
              <circle cx="77" cy="70" r="16" />
              <circle cx="22" cy="75" r="13" />
              <ellipse cx="24" cy="58" rx="2.2" ry="11" />
              <ellipse cx="75" cy="50" rx="2.0" ry="12" />
              <ellipse cx="52" cy="79" rx="2.6" ry="13" />
            </g>
          </svg>
        </div>
      )}

      {/* Stun Vignette Overlay */}
      {gameMode === 'survival' && player.stunRemaining > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(250, 204, 21, 0.08) 35%, rgba(217, 119, 6, 0.34) 100%)',
          }}
        >
          <div className="px-3.5 py-1.5 rounded-lg bg-zinc-950/90 border border-amber-400/75 text-amber-200 text-xs font-semibold flex items-center gap-2 shadow-xl -translate-y-24">
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Оглушение · {player.stunRemaining.toFixed(1)}с</span>
          </div>
        </div>
      )}

      {/* Damage Flash Vignette */}
      {damageFlash > 0.01 && (
        <div
          className="fixed inset-0"
          style={{
            opacity: Math.min(0.75, damageFlash),
            background:
              'radial-gradient(circle at center, rgba(220,38,38,0) 40%, rgba(220,38,38,0.65) 100%)',
          }}
        />
      )}

      {/* Infection Vignette */}
      {gameMode === 'survival' && (player.infectionLevel ?? 0) > 1 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: Math.min(0.78, ((player.infectionLevel ?? 0) / 100) * 0.78),
            background:
              'radial-gradient(circle at center, rgba(126,34,206,0) 42%, rgba(126,34,206,0.72) 100%)',
          }}
        />
      )}

      {/* Octopus Egg Shatter Blackout Overlay */}
      {octopusBlackoutOpacity > 0.005 && (
        <div
          className="fixed inset-0 bg-black pointer-events-none z-50"
          style={{ opacity: Math.max(0, Math.min(1, octopusBlackoutOpacity)) }}
        />
      )}

      {/* Top-Left: Health, Hunger, Oxygen, Day/Night, Rain, Creative & Bound Totem */}
      <div
        className={`fixed flex flex-col gap-1 ${
          isMobileControls
            ? 'top-[max(0.35rem,env(safe-area-inset-top))] left-[max(0.35rem,env(safe-area-inset-left))] w-[98px] min-[400px]:w-[112px] sm:w-[140px]'
            : 'top-2.5 sm:top-4 left-2.5 sm:left-4 w-40 sm:w-60'
        }`}
      >
        <div
          className={`border rounded-lg flex flex-col ${
            isMobileControls
              ? 'bg-zinc-950/65 border-zinc-800/75 p-1.5 gap-0.5 backdrop-blur-sm'
              : 'bg-zinc-950/80 border-zinc-800 p-2 sm:p-2.5 gap-1.5'
          }`}
        >
          <div
            className={`flex items-center justify-between pb-0.5 border-b border-zinc-800/80 ${
              isMobileControls ? 'text-[9.5px]' : 'text-[11px] sm:text-xs pb-1'
            }`}
          >
            <span className="flex items-center gap-1 font-medium text-zinc-200">
              {isNight ? (
                <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-300" />
              ) : (
                <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300" />
              )}
              {isNight ? 'Ночь' : 'День'}
              {isRaining && (
                <span className={`flex items-center gap-0.5 ml-0.5 ${isTundra ? 'text-cyan-200' : 'text-sky-300'}`}>
                  {isTundra ? (
                    <Snowflake className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  ) : (
                    <CloudRain className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  )}
                  {!isMobileControls && (
                    <span className="hidden sm:inline">{isTundra ? 'Снег' : 'Дождь'}</span>
                  )}
                </span>
              )}
            </span>
            <span className="font-mono-num text-zinc-400">
              {mins}:{secs.toString().padStart(2, '0')}
            </span>
          </div>
          {cameraMode !== 'first' && !isMobileControls && (
            <div className="flex items-center justify-between text-[11px] text-sky-300 pb-1 border-b border-zinc-800/80">
              <span>{cameraMode === 'second' ? 'Камера: 2-е лицо' : 'Камера: 3-е лицо'}</span>
              <span className="font-mono-num text-zinc-400">[V / F5]</span>
            </div>
          )}

          <div
            className={`flex items-center justify-between pb-0.5 border-b border-zinc-800/70 ${
              isMobileControls ? 'text-[9px]' : 'text-[10px]'
            }`}
          >
            <span className="font-semibold truncate" style={{ color: diffMeta.badgeColor }}>
              {diffMeta.name}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {difficulty === 'nightmare' && (
                <span className="font-mono-num text-rose-300 font-semibold">
                  Возр: {Math.max(0, nightmareRespawnsLeft ?? 1)}
                </span>
              )}
            </div>
          </div>

          {!isOnline && (
            <div className="flex items-center gap-1 text-[10px] text-amber-300 pb-0.5 border-b border-zinc-800/70">
              <WifiOff className="w-3 h-3 shrink-0" />
              <span>Оффлайн-режим</span>
            </div>
          )}

          {boundTotem && (
            <div
              className={`flex items-center justify-between pb-0.5 border-b border-zinc-800/70 ${
                isMobileControls ? 'text-[9px]' : 'text-[10px]'
              } ${boundTotem.charges > 0 ? 'text-purple-300' : 'text-rose-300'}`}
            >
              <span className="truncate">Тотем возр.</span>
              <span className="font-mono-num font-semibold shrink-0">
                {boundTotem.charges}/{boundTotem.maxCharges}
              </span>
            </div>
          )}

          {gameMode === 'creative' ? (
            <div className="flex flex-col gap-1 text-[10px] sm:text-xs">
              <div className="flex items-center justify-between text-sky-300 font-semibold">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  {isMobileControls ? 'Креатив' : 'Креатив · Неуязвим'}
                </span>
              </div>
              {!isMobileControls && (
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-zinc-300">
                  <span className="flex items-center gap-1.5">
                    <Feather className={`w-3.5 h-3.5 ${isFlying ? 'text-emerald-400' : 'text-zinc-500'}`} />
                    {isFlying ? 'Полёт активен' : 'Полёт (Space×2 / F)'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <>
              <div>
                <div
                  className={`flex items-center justify-between mb-0.5 ${
                    isMobileControls ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                  }`}
                >
                  <span className="flex items-center gap-1 font-medium text-rose-300">
                    <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-rose-500 text-rose-500" />
                    {isMobileControls ? 'ХП' : 'Здоровье'}
                  </span>
                  <span className="font-mono-num font-semibold text-zinc-100">
                    {player.hp.toFixed(1)}/{player.maxHp}
                  </span>
                </div>
                <div
                  className={`${
                    isMobileControls ? 'h-1.5' : 'h-1.5 sm:h-2'
                  } rounded-full bg-zinc-800 overflow-hidden`}
                >
                  <div
                    className="h-full bg-rose-500 transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div
                  className={`flex items-center justify-between mb-0.5 ${
                    isMobileControls ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                  }`}
                >
                  <span className="flex items-center gap-1 font-medium text-amber-300">
                    <Utensils className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                    {isMobileControls ? 'Еда' : 'Сытость'}
                  </span>
                  <span className="font-mono-num font-semibold text-zinc-100">
                    {player.hunger.toFixed(0)}/{player.maxHunger}
                  </span>
                </div>
                <div
                  className={`${
                    isMobileControls ? 'h-1.5' : 'h-1.5 sm:h-2'
                  } rounded-full bg-zinc-800 overflow-hidden`}
                >
                  <div
                    className="h-full bg-amber-500 transition-all duration-150"
                    style={{ width: `${hungerPct}%` }}
                  />
                </div>
              </div>

              {player.saturationRemaining > 0.1 && (
                <div className="pt-0.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-xs text-emerald-300">
                  <span className="flex items-center gap-1 font-medium">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    {isMobileControls ? 'Сыт' : 'Насыщение'}
                  </span>
                  <span className="font-mono-num font-semibold">
                    {player.saturationRemaining.toFixed(0)}с
                  </span>
                </div>
              )}

              {(player.isUnderwater || player.oxygen < player.maxOxygen) && (
                <div>
                  <div
                    className={`flex items-center justify-between mb-0.5 ${
                      isMobileControls ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                    }`}
                  >
                    <span className="flex items-center gap-1 font-medium text-sky-300">
                      <Droplets className="w-3 h-3 text-sky-400" />
                      {isMobileControls ? 'Воздух' : 'Кислород'}
                    </span>
                    <span className="font-mono-num font-semibold text-zinc-100">
                      {player.oxygen.toFixed(1)}с
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-100"
                      style={{ width: `${oxygenPct}%` }}
                    />
                  </div>
                </div>
              )}

              {isPoisoned && (
                <div className="pt-0.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-xs text-lime-300">
                  <span className="flex items-center gap-1 font-medium">
                    <Skull className="w-3 h-3" />
                    Яд
                  </span>
                  <span className="font-mono-num">
                    {player.poisonRemaining.toFixed(1)}с
                  </span>
                </div>
              )}

              {player.bandageHotRemaining > 0.05 && (
                <div className="pt-0.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-xs text-rose-300">
                  <span className="flex items-center gap-1 font-medium">
                    <Heart className="w-3 h-3 text-rose-400" />
                    Бинт{player.bandageStacks > 1 ? ` ×${player.bandageStacks}` : ''}
                  </span>
                  <span className="font-mono-num">
                    {player.bandageHotRemaining.toFixed(1)}с
                  </span>
                </div>
              )}

              {player.intoxicationRemaining > 0.05 && (
                <div className="pt-0.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-xs text-amber-300">
                  <span className="flex items-center gap-1 font-medium">
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    Интоксикация (+50% голода)
                  </span>
                  <span className="font-mono-num">
                    {player.intoxicationRemaining.toFixed(0)}с
                  </span>
                </div>
              )}

              {(() => {
                const tempC = Math.round(ambientTempC ?? player.ambientTempC ?? 16);
                const cold = Math.max(0, Math.min(100, player.coldLevel ?? 0));
                const heat = Math.max(0, Math.min(100, player.heatLevel ?? 0));
                const infection = Math.max(0, Math.min(100, player.infectionLevel ?? 0));
                const tempTone =
                  tempC < 5 ? 'text-sky-300' : tempC > 25 ? 'text-orange-300' : 'text-emerald-300';
                return (
                  <div className="pt-0.5 border-t border-zinc-800/80 flex flex-col gap-1">
                    <div className={`flex items-center justify-between ${isMobileControls ? 'text-[10px]' : 'text-[10px] sm:text-xs'} ${tempTone}`}>
                      <span className="flex items-center gap-1 font-medium">
                        {tempC < 5 ? (
                          <Snowflake className="w-3 h-3 text-sky-400" />
                        ) : tempC > 25 ? (
                          <Flame className="w-3 h-3 text-orange-400" />
                        ) : (
                          <Thermometer className="w-3 h-3 text-emerald-400" />
                        )}
                        {isMobileControls ? 'Темп.' : 'Температура'}
                      </span>
                      <span className="font-mono-num font-semibold">
                        {tempC > 0 ? `+${tempC}` : tempC}°C
                      </span>
                    </div>
                    {cold > 0.5 && (
                      <div>
                        <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-sky-300 mb-0.5">
                          <span>Холод</span>
                          <span className="font-mono-num">{Math.round(cold)}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full transition-all duration-150"
                            style={{ width: `${cold}%`, backgroundColor: '#38bdf8' }}
                          />
                        </div>
                      </div>
                    )}
                    {heat > 0.5 && (
                      <div>
                        <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-orange-300 mb-0.5">
                          <span>Жара</span>
                          <span className="font-mono-num">{Math.round(heat)}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full transition-all duration-150"
                            style={{ width: `${heat}%`, backgroundColor: '#f97316' }}
                          />
                        </div>
                      </div>
                    )}
                    {infection > 0.5 && (
                      <div>
                        <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-purple-300 mb-0.5">
                          <span>Заражение</span>
                          <span className="font-mono-num">{Math.round(infection)}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full transition-all duration-150"
                            style={{ width: `${infection}%`, backgroundColor: '#a855f7' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Active Craft Queue Mini-Widget */}
        {craftQueue.length > 0 && (
          <div className="bg-zinc-950/85 border border-zinc-800 rounded-lg p-2.5 flex flex-col gap-1.5 pointer-events-auto">
            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-300">
              <span className="flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-emerald-400" />
                Крафт ({craftQueue.length})
              </span>
              <span className="font-mono-num text-emerald-300">
                {craftQueue[0].remainingSeconds.toFixed(1)}с
              </span>
            </div>
            {craftQueue.slice(0, 3).map((q, idx) => {
              const pct =
                idx === 0
                  ? Math.max(
                      0,
                      Math.min(
                        100,
                        ((q.totalSeconds - q.remainingSeconds) /
                          q.totalSeconds) *
                          100,
                      ),
                    )
                  : 0;
              return (
                <div
                  key={q.uid}
                  className="relative overflow-hidden rounded border border-zinc-800 bg-zinc-900/90 px-2 py-1 flex items-center justify-between gap-2"
                >
                  {idx === 0 && (
                    <div
                      className="absolute inset-y-0 left-0 bg-emerald-500/25"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative flex items-center gap-1.5 min-w-0">
                    <img
                      src={getItemIconUrl(q.outputItem)}
                      alt=""
                      className="w-4 h-4 shrink-0"
                    />
                    <span
                      className={`text-[11px] truncate font-medium ${getItemRarityMeta(q.outputItem).textClass}`}
                    >
                      {ITEMS[q.outputItem].name}
                      {q.outputCount > 1 ? ` ×${q.outputCount}` : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => onCancelCraft(q.uid)}
                    title="Отменить"
                    className="relative text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {/* F3 Debug HUD Overlay */}
        {isDebugOpen && debugInfo && (
          <div className="bg-zinc-950/85 border border-zinc-700/80 rounded-lg p-2.5 flex flex-col gap-0.5 text-[11px] font-mono-num text-zinc-200 shadow-lg">
            <div className="flex items-center justify-between text-emerald-300 font-semibold border-b border-zinc-800 pb-1 mb-0.5">
              <span>DSWorld {GAME_VERSION}</span>
              <span>FPS: {debugInfo.fps}</span>
            </div>
            <div>
              XYZ: {debugInfo.x} / {debugInfo.y} / {debugInfo.z}
            </div>
            <div className="text-sky-300">Биом: {debugInfo.biome}</div>
            <div className="text-amber-200 truncate">
              Блок:{' '}
              {debugInfo.aimedBlockName
                ? `${debugInfo.aimedBlockName} (#${debugInfo.aimedBlockId})`
                : '—'}
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span>Присед: {debugInfo.isCrouching ? 'Да' : 'Нет'}</span>
              <span>[F3]</span>
            </div>
          </div>
        )}
      </div>

      {/* Top-Center: Boss Health Bar (Lich / King Crab / Goblin Mother / Giant Octopus) */}
      {bossHud && (
        <div
          className={`fixed ${
            isMobileControls ? 'top-11' : 'top-4'
          } left-1/2 -translate-x-1/2 w-[min(440px,84vw)] bg-zinc-950/90 border rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xl ${
            bossHud.bossType === 'king_crab'
              ? 'border-cyan-400/75 shadow-cyan-950/50'
              : bossHud.bossType === 'giant_octopus'
              ? 'border-teal-400/75 shadow-teal-950/60'
              : bossHud.bossType === 'goblin_mother'
              ? 'border-emerald-400/75 shadow-emerald-950/50'
              : 'border-purple-500/70 shadow-purple-950/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <Skull
                className={`w-4 h-4 ${
                  bossHud.bossType === 'king_crab'
                    ? 'text-cyan-400'
                    : bossHud.bossType === 'giant_octopus'
                    ? 'text-teal-400'
                    : bossHud.bossType === 'goblin_mother'
                    ? 'text-emerald-400'
                    : 'text-purple-400'
                }`}
              />
              <span
                className={`font-display text-sm font-bold tracking-wide ${
                  bossHud.bossType === 'king_crab'
                    ? 'text-cyan-100'
                    : bossHud.bossType === 'giant_octopus'
                    ? 'text-teal-100'
                    : bossHud.bossType === 'goblin_mother'
                    ? 'text-emerald-100'
                    : 'text-purple-100'
                }`}
              >
                {bossHud.name}
              </span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  bossHud.bossType === 'king_crab'
                    ? 'bg-cyan-950/90 border-cyan-500/60 text-cyan-200'
                    : bossHud.bossType === 'giant_octopus'
                    ? 'bg-teal-950/90 border-teal-500/60 text-teal-200'
                    : bossHud.bossType === 'goblin_mother'
                    ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                    : 'bg-purple-950/90 border-purple-600/60 text-purple-200'
                }`}
              >
                Стадия {STAGE_ROMAN[Math.max(0, Math.min(STAGE_ROMAN.length - 1, bossHud.stage - 1))]}
              </span>
              {bossHud.bossType === 'lich' && bossHud.handsCount > 0 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
                  Руки: {bossHud.handsCount}
                </span>
              )}
              {bossHud.bossType === 'goblin_mother' && bossHud.handsCount > 0 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-200">
                  Армия: {bossHud.handsCount}
                </span>
              )}
              {bossHud.bossType === 'king_crab' && bossHud.stage >= 3 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/60 text-cyan-200">
                  Водовороты
                </span>
              )}
              {bossHud.bossType === 'giant_octopus' && bossHud.handsCount > 0 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-teal-950 border border-teal-500/60 text-teal-200">
                  Вихрь!
                </span>
              )}
            </div>
            <span
              className={`font-mono-num text-xs font-semibold ${
                bossHud.bossType === 'king_crab'
                  ? 'text-cyan-200'
                  : bossHud.bossType === 'giant_octopus'
                  ? 'text-teal-200'
                  : bossHud.bossType === 'goblin_mother'
                  ? 'text-emerald-200'
                  : 'text-purple-200'
              }`}
            >
              {Math.max(0, Math.ceil(bossHud.hp))} / {bossHud.maxHp}
            </span>
          </div>
          <div
            className={`h-2.5 rounded-full bg-zinc-900 border overflow-hidden ${
              bossHud.bossType === 'king_crab'
                ? 'border-cyan-900/70'
                : bossHud.bossType === 'giant_octopus'
                ? 'border-teal-900/70'
                : bossHud.bossType === 'goblin_mother'
                ? 'border-emerald-900/70'
                : 'border-purple-900/70'
            }`}
          >
            <div
              className={`h-full transition-all duration-150 ${
                bossHud.bossType === 'king_crab'
                  ? 'bg-gradient-to-r from-cyan-500 via-sky-400 to-rose-500'
                  : bossHud.bossType === 'giant_octopus'
                  ? 'bg-gradient-to-r from-teal-500 via-cyan-400 to-purple-500'
                  : bossHud.bossType === 'goblin_mother'
                  ? 'bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500'
                  : 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-rose-500'
              }`}
              style={{
                width: `${Math.max(0, Math.min(100, (bossHud.hp / bossHud.maxHp) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Top-Right: Live Minimap + Player Trackers */}
      <div
        className={`fixed pointer-events-none ${
          isMobileControls
            ? 'top-[max(0.35rem,env(safe-area-inset-top))] right-[max(0.35rem,env(safe-area-inset-right))] w-[60px] h-[60px] min-[420px]:w-[66px] min-[420px]:h-[66px] sm:w-[76px] sm:h-[76px]'
            : 'top-2.5 sm:top-4 right-2.5 sm:right-4 w-[86px] h-[86px] sm:w-[132px] sm:h-[132px]'
        }`}
      >
        <button
          type="button"
          onClick={onOpenMap}
          title="Открыть карту мира"
          className="relative w-full h-full rounded-xl border-2 border-zinc-700/90 bg-black shadow-2xl overflow-hidden pointer-events-auto cursor-pointer group block"
        >
          <canvas
            ref={minimapCanvasRef}
            width={140}
            height={140}
            className="w-full h-full block"
          />
          <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[8px] sm:text-[9px] font-mono-num font-bold text-zinc-200 bg-zinc-950/75 px-1 rounded">
            С
          </span>
          <span className="absolute bottom-0.5 right-0.5 text-[8px] sm:text-[9px] font-mono-num text-zinc-200 bg-zinc-950/85 border border-zinc-700/80 px-1 py-0.5 rounded group-hover:border-emerald-400">
            {isMobileControls ? 'Карта' : '[M] Карта'}
          </span>
        </button>

        {trackersEnabled &&
          remotePlayers
            .filter((rp) => !selfAccountId || rp.accountId !== selfAccountId)
            .map((rp) => {
              const pose = playerPoseRef.current;
              const dx = rp.x - pose.x;
              const dz = rp.z - pose.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 1.5) return null;
              const rad = Math.atan2(dz, dx);
              const arrowDeg = Math.atan2(dx, -dz) * (180 / Math.PI);
              const px = 50 + Math.cos(rad) * 51;
              const py = 50 + Math.sin(rad) * 51;
              return (
                <div
                  key={rp.accountId}
                  title={`${rp.name}: ${Math.round(dist)}м`}
                  className="absolute z-10 pointer-events-none flex items-center gap-0.5 px-1 py-0.5 rounded bg-zinc-950/92 border border-zinc-700/90 shadow-md -translate-x-1/2 -translate-y-1/2 whitespace-nowrap"
                  style={{ left: `${px}%`, top: `${py}%` }}
                >
                  <span
                    className="inline-block w-0 h-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent shrink-0"
                    style={{
                      borderBottomColor: rp.colorHex || '#ef4444',
                      transform: `rotate(${arrowDeg}deg)`,
                    }}
                  />
                  <span
                    className="text-[8px] sm:text-[9px] font-mono-num font-bold leading-none"
                    style={{ color: rp.colorHex || '#ef4444' }}
                  >
                    {Math.round(dist)}м
                  </span>
                </div>
              );
            })}
      </div>

      {/* Top-Right (below Minimap): Toast Notifications */}
      <div
        className={`fixed flex flex-col gap-1.5 ${
          isMobileControls
            ? 'top-[72px] sm:top-[88px] right-1.5 w-40 sm:w-52'
            : 'top-28 sm:top-40 right-2.5 sm:right-4 w-52 sm:w-72'
        }`}
      >
        {toasts.map((t) => {
          const toastRarity = t.itemId ? getItemRarityMeta(t.itemId) : null;
          return (
            <div
              key={t.id}
              className={`rounded-lg border px-3 py-2.5 flex items-center gap-2.5 shadow-lg ${
                t.kind === 'warning'
                  ? 'bg-rose-950/90 border-rose-700/80 text-rose-100'
                  : t.kind === 'craft'
                  ? 'bg-zinc-950/90 border-emerald-700/80 text-zinc-100'
                  : toastRarity
                  ? `bg-zinc-950/90 ${toastRarity.borderClass} text-zinc-100`
                  : 'bg-zinc-950/90 border-zinc-700/80 text-zinc-100'
              }`}
            >
              {t.itemId ? (
                <img
                  src={getItemIconUrl(t.itemId)}
                  alt=""
                  className="w-6 h-6 shrink-0"
                />
              ) : t.kind === 'warning' ? (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div
                  className={`text-xs font-semibold truncate ${
                    t.kind !== 'warning' && toastRarity ? toastRarity.textClass : ''
                  }`}
                >
                  {t.title}
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  {t.detail}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Crosshair, Hit Marker & Attack Cooldown Indicator */}
      {isLocked && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div className="w-4 h-0.5 bg-white/85 shadow" />
            <div className="w-0.5 h-4 bg-white/85 shadow absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            {hitMarker && (
              <>
                <span
                  className={`absolute w-2 h-0.5 rotate-45 -translate-x-2 -translate-y-2 ${
                    hitMarker.isCrit ? 'bg-amber-300 shadow-[0_0_6px_#fbbf24]' : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`absolute w-2 h-0.5 -rotate-45 translate-x-2 -translate-y-2 ${
                    hitMarker.isCrit ? 'bg-amber-300 shadow-[0_0_6px_#fbbf24]' : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`absolute w-2 h-0.5 -rotate-45 -translate-x-2 translate-y-2 ${
                    hitMarker.isCrit ? 'bg-amber-300 shadow-[0_0_6px_#fbbf24]' : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`absolute w-2 h-0.5 rotate-45 translate-x-2 translate-y-2 ${
                    hitMarker.isCrit ? 'bg-amber-300 shadow-[0_0_6px_#fbbf24]' : 'bg-rose-400'
                  }`}
                />
                <div
                  className={`absolute -top-6 whitespace-nowrap px-1.5 py-0.5 rounded text-[11px] font-mono-num font-bold shadow ${
                    hitMarker.isCrit
                      ? 'bg-amber-950/90 border border-amber-400/80 text-amber-300'
                      : 'bg-zinc-950/80 border border-zinc-700/80 text-zinc-100'
                  }`}
                >
                  {hitMarker.isCrit ? `КРИТ! -${hitMarker.damage}` : `-${hitMarker.damage}`}
                </div>
              </>
            )}
          </div>
          {bowCharge > 0.01 ? (
            <div className="absolute top-4 w-12 h-1.5 rounded-full bg-zinc-950/85 border border-amber-400/70 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400"
                style={{
                  width: `${Math.max(0, Math.min(100, bowCharge * 100))}%`,
                }}
              />
            </div>
          ) : spearCharge && spearCharge.progress > 0.01 ? (
            <div className="absolute top-4 flex flex-col items-center gap-0.5 pointer-events-none">
              <div
                className={`w-16 h-1.5 rounded-full bg-zinc-950/90 border overflow-hidden ${
                  spearCharge.progress >= 0.99
                    ? 'border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                    : 'border-sky-400/70'
                }`}
              >
                <div
                  className={`h-full ${
                    spearCharge.progress >= 0.99
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400'
                      : 'bg-gradient-to-r from-sky-500 via-cyan-400 to-amber-400'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, spearCharge.progress * 100))}%`,
                  }}
                />
              </div>
              <span
                className={`text-[9px] font-mono-num font-bold px-1 rounded bg-zinc-950/80 ${
                  spearCharge.progress >= 0.99 ? 'text-amber-300' : 'text-sky-200'
                }`}
              >
                Замах ×{(1 + Math.min(1, spearCharge.progress)).toFixed(2)}
              </span>
            </div>
          ) : (
            attackCooldown.remaining > 0.005 && (
              <div className="absolute top-4 w-9 h-1 rounded-full bg-zinc-950/85 border border-zinc-700/80 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((attackCooldown.total - attackCooldown.remaining) /
                          Math.max(0.05, attackCooldown.total)) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            )
          )}
        </div>
      )}

      {/* Healing / Bandage / Salve Channeling Bar */}
      {player.healChannelRemaining > 0.01 && player.healChannelTotal > 0 && (
        <div className="fixed left-1/2 top-[60%] -translate-x-1/2 flex flex-col items-center gap-1">
          <div className="text-xs font-semibold text-emerald-200 bg-zinc-950/85 px-2.5 py-0.5 rounded border border-emerald-500/60">
            {player.healChannelLabel} · {player.healChannelRemaining.toFixed(1)}с
          </div>
          <div className="w-44 h-2 rounded-full bg-zinc-950/85 border border-emerald-700/70 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-75"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(
                    100,
                    ((player.healChannelTotal - player.healChannelRemaining) /
                      player.healChannelTotal) *
                      100,
                  ),
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Hold-E Progress Bar (Dynamite throw charge or C4 arm/disarm) */}
      {isLocked && interactHold && interactHold.progress > 0.005 && (
        <div className="fixed left-1/2 top-[65%] -translate-x-1/2 flex flex-col items-center gap-1">
          <div
            className={`text-xs font-semibold bg-zinc-950/90 px-2.5 py-0.5 rounded border ${
              interactHold.tone === 'rose'
                ? 'text-rose-200 border-rose-500/70'
                : interactHold.tone === 'emerald'
                ? 'text-emerald-200 border-emerald-500/70'
                : 'text-amber-200 border-amber-500/70'
            }`}
          >
            {interactHold.label}
          </div>
          <div className="w-48 h-2 rounded-full bg-zinc-950/90 border border-zinc-700 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                interactHold.tone === 'rose'
                  ? 'bg-rose-500'
                  : interactHold.tone === 'emerald'
                  ? 'bg-emerald-400'
                  : 'bg-amber-400'
              }`}
              style={{
                width: `${Math.max(0, Math.min(100, interactHold.progress * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Building Durability % or C4 Target Prompt */}
      {isLocked && target?.c4Target && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 flex flex-col items-center gap-1">
          <div
            className={`text-xs font-semibold bg-zinc-950/90 px-2.5 py-1 rounded border shadow ${
              target.c4Target.armed
                ? 'text-rose-200 border-rose-500/80'
                : 'text-amber-200 border-amber-500/70'
            }`}
          >
            {target.c4Target.armed
              ? `C4 [Взрыв через ${Math.max(0, target.c4Target.countdown).toFixed(1)}с] — Зажмите [${
                  isMobileControls ? 'Взаим.' : 'E'
                }] 3с для отмены`
              : `C4 (Не активирована) — Зажмите [${
                  isMobileControls ? 'Взаим.' : 'E'
                }] 3с для запуска · ЛКМ снять`}
          </div>
        </div>
      )}

      {isLocked && target?.buildingHpPct !== undefined && !target?.c4Target && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 flex flex-col items-center">
          <div
            className={`text-xs font-mono-num font-semibold bg-zinc-950/85 px-2.5 py-0.5 rounded border shadow ${
              target.buildingHpPct > 60
                ? 'text-emerald-300 border-emerald-500/50'
                : target.buildingHpPct > 25
                ? 'text-amber-300 border-amber-500/50'
                : 'text-rose-300 border-rose-500/60'
            }`}
          >
            Прочность: {target.buildingHpPct}%
          </div>
        </div>
      )}

      {/* ONLY Mining Progress Bar for blocks (no text hints), or compact HP bar for mobs */}
      {isLocked && target && target.kind === 'block' && target.isMining && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2">
          <div className="w-44 h-2 rounded-full bg-zinc-950/85 border border-zinc-700 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-75"
              style={{
                width: `${Math.max(0, Math.min(100, target.progress * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {isLocked && target && target.kind === 'mob' && target.mob && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 flex flex-col items-center gap-1">
          <div className="text-xs font-semibold text-zinc-100 bg-zinc-950/80 px-2.5 py-0.5 rounded border border-zinc-700/80">
            {target.mob.name} · {target.mob.hp.toFixed(1)}/{target.mob.maxHp}
          </div>
          <div className="w-44 h-2 rounded-full bg-zinc-950/85 border border-zinc-700 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-75"
              style={{
                width: `${Math.max(0, Math.min(100, target.progress * 100))}%`,
              }}
            />
          </div>
          {target.mob.type === 'prospector_goblin' && !target.mob.aggressive && (
            <div className="text-[11px] font-medium text-amber-300 bg-zinc-950/85 px-2.5 py-0.5 rounded border border-amber-500/50">
              {isMobileControls ? 'Нажмите «Взаим.» — Торговля' : 'E — Торговля и модификация'}
            </div>
          )}
        </div>
      )}

      {/* Bottom Center: 9-slot Hotbar */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-auto max-w-[98vw] ${
          isMobileControls
            ? 'bottom-[max(0.25rem,env(safe-area-inset-bottom))] gap-0.5'
            : 'bottom-2 sm:bottom-4 gap-1 sm:gap-1.5'
        }`}
      >
        {mountedCamelName && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-zinc-950/90 border border-amber-500/60 text-[11px] font-medium text-amber-200 shadow-lg">
            <span>Верхом: {mountedCamelName}</span>
            <button
              type="button"
              onClick={onDismountCamel}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-[10px] font-semibold cursor-pointer"
            >
              {isMobileControls ? 'Спешиться' : 'Shift / E — Спешиться'}
            </button>
          </div>
        )}
        {isHammerHeld && activeBuild ? (
          <div className="px-2 py-0.5 rounded bg-zinc-950/80 border border-amber-500/50 text-[10px] sm:text-xs font-medium text-amber-300 text-center">
            {isMobileControls
              ? `${activeBuild.label} (Удерж. «Блок»)`
              : `Молоток: ${activeBuild.label} (Зажмите ПКМ — выбор · ЛКМ — строить${gameMode === 'creative' ? ' · Бесплатно' : ''})`}
          </div>
        ) : (
          held && (
            <div
              className={`px-2 rounded bg-zinc-950/75 border ${getItemRarityMeta(held.itemId).borderClass} text-center ${
                isMobileControls ? 'py-0' : 'py-0.5'
              }`}
            >
              <div
                className={`${
                  isMobileControls ? 'text-[9.5px] leading-tight' : 'text-xs'
                } font-semibold flex items-center justify-center gap-1 ${getItemRarityMeta(held.itemId).textClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${getItemRarityMeta(held.itemId).dotClass}`}
                />
                <span>
                  {ITEMS[held.itemId].name}
                  {held.waterCapacity !== undefined && (
                    <span className="ml-1.5 text-sky-300 font-mono-num">
                      ({held.waterStored ?? 0}/{held.waterCapacity})
                    </span>
                  )}
                </span>
              </div>
              {(held.mod || held.poisonMod) && (
                <div className="text-[9px] sm:text-[10px] leading-tight text-violet-300 italic flex items-center justify-center gap-1.5">
                  {held.mod && <span>{ITEM_MOD_LABELS[held.mod]}</span>}
                  {held.poisonMod && <span className="text-lime-300 not-italic font-semibold">[Яд 20%]</span>}
                </div>
              )}
            </div>
          )
        )}
        {/* Level, XP Bar & Current Crit Chance */}
        <div
          className={`${
            isMobileControls
              ? 'w-[220px] sm:w-[270px] px-2 py-0.5 bg-zinc-950/65'
              : 'w-[348px] sm:w-[468px] px-2 sm:px-2.5 py-1 bg-zinc-950/80'
          } max-w-[94vw] border border-zinc-800/80 rounded-lg flex flex-col gap-0.5`}
        >
          <div className="flex items-center justify-between text-[9px] sm:text-[11px] leading-none gap-1">
            <span className="font-semibold text-emerald-300 font-mono-num shrink-0">
              Ур. {player.level}
            </span>
            <span className="text-zinc-300 font-mono-num truncate">
              {player.level >= 100
                ? 'Макс. (100)'
                : `${player.xp}/${player.xpToNext}`}
            </span>
            {!isMobileControls && (
              <span className="font-semibold text-amber-300 font-mono-num shrink-0">
                Крит: {Number((player.critChance * 100).toFixed(2))}%
              </span>
            )}
          </div>
          <div className="h-1 sm:h-1.5 rounded-full bg-zinc-900 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-150"
              style={{
                width: `${
                  player.level >= 100
                    ? 100
                    : Math.max(
                        0,
                        Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100),
                      )
                }%`,
              }}
            />
          </div>
        </div>
        <div className="flex flex-col md:flex-row items-center md:items-end gap-1.5 md:gap-2">
          {/* Equipped Armor Durability Strip */}
          {!isMobileControls && (
            <div className="hidden sm:flex items-center gap-1 bg-zinc-950/85 border border-zinc-800 rounded-xl p-1 sm:p-1.5 shadow-xl">
              <Shield className="w-3.5 h-3.5 text-zinc-400 mx-0.5 hidden md:block" />
              {ARMOR_HUD_ORDER.map(({ key, placeholder }) => {
                const piece = armor[key];
                const durPct =
                  piece && piece.durability !== undefined && piece.maxDurability
                    ? Math.max(0, Math.min(100, (piece.durability / piece.maxDurability) * 100))
                    : null;
                const rarity = piece ? getItemRarityMeta(piece.itemId) : null;
                return (
                  <div
                    key={key}
                    title={
                      piece
                        ? `${ITEMS[piece.itemId].name}${
                            piece.durability !== undefined && piece.maxDurability
                              ? ` (${piece.durability}/${piece.maxDurability})`
                              : ''
                          }`
                        : placeholder
                    }
                    className={`relative w-8 h-9 sm:w-10 sm:h-12 rounded-lg border flex items-center justify-center ${
                      piece && rarity
                        ? `${rarity.borderClass} bg-zinc-900/90`
                        : 'border-zinc-800/80 bg-zinc-900/60'
                    }`}
                  >
                    {piece ? (
                      <>
                        <img
                          src={getItemIconUrl(piece.itemId)}
                          alt={ITEMS[piece.itemId].name}
                          className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
                        />
                        {durPct !== null && (
                          <>
                            <div className="absolute bottom-1 left-1 right-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className={`h-full ${
                                  durPct > 50
                                    ? 'bg-emerald-400'
                                    : durPct > 25
                                    ? 'bg-amber-400'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${durPct}%` }}
                              />
                            </div>
                            <span className="absolute top-0.5 right-1 text-[8px] font-mono-num font-semibold text-zinc-200 drop-shadow">
                              {piece.durability}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="text-[10px] font-mono-num text-zinc-600">
                        {placeholder}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {(() => {
            const mSlots = [armor.magic, armor.magic2].filter((s): s is InventorySlot => Boolean(s));
            const hasRing = mSlots.some((s) => s.itemId === ItemId.ReinforcementRing);
            const hasEarrings = mSlots.some((s) => s.itemId === ItemId.SeaEarrings);
            const necklaceAbsorb = mSlots
              .filter((s) => s.itemId === ItemId.PearlNecklace)
              .reduce((sum, s) => sum + Math.max(0, s.absorbedDamage ?? 0), 0);
            const hasNecklace = mSlots.some((s) => s.itemId === ItemId.PearlNecklace);
            if (!hasRing && !hasEarrings && !hasNecklace) return null;
            return (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {hasRing && (
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-xl text-xs font-semibold ${
                      reinforcementCooldown > 0
                        ? 'bg-zinc-950/85 border-zinc-700 text-zinc-300'
                        : 'bg-emerald-950/85 border-emerald-500/70 text-emerald-200'
                    }`}
                  >
                    <Sparkles
                      className={`w-3.5 h-3.5 ${
                        reinforcementCooldown > 0 ? 'text-zinc-400' : 'text-emerald-400'
                      }`}
                    />
                    <span className="font-mono-num">[{ultimateKeyLabel}]</span>
                    <span>
                      {reinforcementCooldown > 0
                        ? `${Math.ceil(reinforcementCooldown)}с`
                        : 'Подкрепление'}
                    </span>
                  </div>
                )}

                {hasEarrings && (
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-xl text-xs font-semibold ${
                      seaEarringsActive > 0
                        ? 'bg-cyan-900/90 border-cyan-300 text-cyan-100 shadow-cyan-500/30 animate-pulse'
                        : seaEarringsCooldown > 0
                        ? 'bg-zinc-950/85 border-zinc-700 text-zinc-300'
                        : 'bg-cyan-950/85 border-cyan-500/70 text-cyan-200'
                    }`}
                  >
                    <Sparkles
                      className={`w-3.5 h-3.5 ${
                        seaEarringsActive > 0
                          ? 'text-cyan-200'
                          : seaEarringsCooldown > 0
                          ? 'text-zinc-400'
                          : 'text-cyan-400'
                      }`}
                    />
                    <span className="font-mono-num">[{ultimateKeyLabel}]</span>
                    <span>
                      {seaEarringsActive > 0
                        ? `Вихрь: ${Math.ceil(seaEarringsActive)}с`
                        : seaEarringsCooldown > 0
                        ? `${Math.ceil(seaEarringsCooldown)}с`
                        : 'Морской вихрь'}
                    </span>
                  </div>
                )}

                {hasNecklace && (
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-xl text-xs font-semibold ${
                      necklaceAbsorb > 0
                        ? 'bg-pink-950/85 border-pink-400/75 text-pink-100'
                        : 'bg-zinc-950/85 border-zinc-700 text-zinc-300'
                    }`}
                  >
                    <Sparkles
                      className={`w-3.5 h-3.5 ${
                        necklaceAbsorb > 0 ? 'text-pink-300' : 'text-zinc-400'
                      }`}
                    />
                    <span className="font-mono-num">[{ultimateKeyLabel}]</span>
                    <span className="font-mono-num">
                      Жемчуг {Math.round(necklaceAbsorb)}/100
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          <div
            className={`flex items-center gap-0.5 sm:gap-1 border border-zinc-800/80 rounded-xl shadow-xl ${
              isMobileControls ? 'p-0.5 bg-zinc-950/70' : 'p-1 sm:p-1.5 bg-zinc-950/85'
            }`}
          >
            {/* Dedicated Offhand (Left Hand) Slot */}
            {(() => {
              const ohDef = offhand ? ITEMS[offhand.itemId] : null;
              const ohRarity = offhand ? getItemRarityMeta(offhand.itemId) : null;
              const ohDurPct =
                offhand && offhand.durability !== undefined && offhand.maxDurability
                  ? Math.max(0, Math.min(100, (offhand.durability / offhand.maxDurability) * 100))
                  : null;
              const ohWaterPct =
                offhand && offhand.waterCapacity
                  ? Math.max(0, Math.min(100, ((offhand.waterStored ?? 0) / offhand.waterCapacity) * 100))
                  : null;
              return (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSwapOffhand?.()}
                  title={
                    offhand
                      ? `Левая рука: ${ohDef?.name || ''} (F — поменять с правой)`
                      : 'Левая рука (пусто · F — поменять с правой)'
                  }
                  className={`relative rounded-lg border flex items-center justify-center transition-all cursor-pointer mr-0.5 sm:mr-1 ${
                    isMobileControls
                      ? 'w-[25px] h-[27px] min-[400px]:w-[28px] min-[400px]:h-[29px] sm:w-[32px] sm:h-[32px]'
                      : 'w-9 h-10 sm:w-12 sm:h-12'
                  } ${
                    offhand?.mod
                      ? 'border-violet-500/70 bg-violet-950/25 hover:border-violet-400'
                      : ohRarity
                      ? `${ohRarity.borderClass} bg-zinc-900/95 hover:brightness-125`
                      : 'border-dashed border-zinc-700/90 bg-zinc-950/80 hover:border-zinc-500'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-cyan-400/80">
                    F
                  </span>
                  {offhand ? (
                    <>
                      {ohRarity && (
                        <span
                          className={`absolute bottom-1.5 left-1 w-1.5 h-1.5 rounded-full ${ohRarity.dotClass}`}
                        />
                      )}
                      <img
                        src={getItemIconUrl(offhand.itemId, (offhand.waterStored ?? 0) > 0)}
                        alt={ohDef?.name || ''}
                        className={`${
                          isMobileControls ? 'w-3.5 h-3.5 min-[400px]:w-4 min-[400px]:h-4 sm:w-5 sm:h-5' : 'w-7 h-7 sm:w-8 sm:h-8'
                        } object-contain`}
                      />
                      {offhand.mod && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-violet-400" />
                      )}
                      {ohDurPct !== null && (
                        <div className="absolute bottom-1 left-1.5 right-1.5 h-1 rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
                          <div
                            className={`h-full ${
                              ohDurPct > 50
                                ? 'bg-emerald-400'
                                : ohDurPct > 25
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${ohDurPct}%` }}
                          />
                        </div>
                      )}
                      {ohWaterPct !== null && (
                        <>
                          <div className="absolute bottom-1 left-1.5 right-1.5 h-1 rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${ohWaterPct}%` }}
                            />
                          </div>
                          <span className="absolute top-0.5 right-1 text-[9px] font-mono-num font-bold text-sky-300 drop-shadow">
                            {offhand.waterStored ?? 0}/{offhand.waterCapacity}
                          </span>
                        </>
                      )}
                      {offhand.count > 1 && (
                        <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-num font-bold text-white drop-shadow">
                          {offhand.count}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[9px] font-mono-num text-zinc-600 select-none">ЛР</span>
                  )}
                </button>
              );
            })()}
            {slots.slice(0, 9).map((slot, idx) => {
              const active = selectedHotbar === idx;
              const def = slot ? ITEMS[slot.itemId] : null;
              const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
              const durPct =
                slot && slot.durability !== undefined && slot.maxDurability
                  ? Math.max(0, Math.min(100, (slot.durability / slot.maxDurability) * 100))
                  : null;
              const waterPct =
                slot && slot.waterCapacity
                  ? Math.max(0, Math.min(100, ((slot.waterStored ?? 0) / slot.waterCapacity) * 100))
                  : null;
              return (
                <button
                  key={idx}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSelectHotbar(idx)}
                  className={`relative rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                    isMobileControls
                      ? 'w-[25px] h-[27px] min-[400px]:w-[28px] min-[400px]:h-[29px] sm:w-[32px] sm:h-[32px]'
                      : 'w-9 h-10 sm:w-12 sm:h-12'
                  } ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 scale-105'
                      : slot?.mod
                      ? 'border-violet-500/60 bg-violet-950/20 hover:border-violet-400'
                      : rarity
                      ? `${rarity.borderClass} bg-zinc-900/90 hover:brightness-125`
                      : 'border-zinc-800 bg-zinc-900/90 hover:border-zinc-600'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-mono-num text-zinc-500">
                    {idx + 1}
                  </span>
                  {slot && (
                    <>
                      {rarity && (
                        <span
                          className={`absolute bottom-1.5 left-1 w-1.5 h-1.5 rounded-full ${rarity.dotClass}`}
                        />
                      )}
                      <img
                        src={getItemIconUrl(slot.itemId, (slot.waterStored ?? 0) > 0)}
                        alt={def?.name || ''}
                        className={`${
                          isMobileControls ? 'w-3.5 h-3.5 min-[400px]:w-4 min-[400px]:h-4 sm:w-5 sm:h-5' : 'w-7 h-7 sm:w-8 sm:h-8'
                        } object-contain`}
                      />
                      {slot.mod && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-violet-400" />
                      )}
                      {durPct !== null && (
                        <div className="absolute bottom-1 left-1.5 right-1.5 h-1 rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
                          <div
                            className={`h-full ${
                              durPct > 50
                                ? 'bg-emerald-400'
                                : durPct > 25
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${durPct}%` }}
                          />
                        </div>
                      )}
                      {waterPct !== null && (
                        <>
                          <div className="absolute bottom-1 left-1.5 right-1.5 h-1 rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${waterPct}%` }}
                            />
                          </div>
                          <span className="absolute top-0.5 right-1 text-[9px] font-mono-num font-bold text-sky-300 drop-shadow">
                            {slot.waterStored ?? 0}/{slot.waterCapacity}
                          </span>
                        </>
                      )}
                      {slot.count > 1 && (
                        <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-num font-bold text-white drop-shadow">
                          {slot.count}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
