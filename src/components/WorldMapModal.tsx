import React, { useEffect, useRef, useState } from 'react';
import { Compass, Crosshair, MapPin, Minus, Navigation, Plus, Trash2, X } from 'lucide-react';
import { CHUNK_SIZE } from '../game/world';
import { GameMode, MapMarker, MULTIPLAYER_ARROW_COLORS, RemotePlayerState } from '../game/types';

export function packMapChunkKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

interface WorldMapModalProps {
  isOpen: boolean;
  worldName: string;
  gameMode: GameMode;
  isMobileControls?: boolean;
  exploredChunksRef: React.MutableRefObject<Map<number, Uint32Array>>;
  playerPoseRef: React.MutableRefObject<{ x: number; z: number; yaw: number }>;
  mapVersion: number;
  markers: MapMarker[];
  remotePlayers?: RemotePlayerState[];
  selfColorHex?: string;
  selfAccountId?: string | null;
  selfName?: string;
  onAddOrUpdateMarker: (marker: MapMarker) => void;
  onDeleteMarker: (id: string) => void;
  onTeleport?: (wx: number, wz: number) => void;
  onClose: () => void;
}

const MARKER_COLORS = [
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#ffffff',
] as const;

const LEGEND_ITEMS = [
  { label: 'Равнина', color: '#4e943a' },
  { label: 'Лес', color: '#34762c' },
  { label: 'Тайга', color: '#2e6c4e' },
  { label: 'Тундра', color: '#eaf2f8' },
  { label: 'Пустыня', color: '#e4ce8e' },
  { label: 'Вода', color: '#2a76e0' },
  { label: 'Тёплый океан', color: '#48c6e0' },
  { label: 'Горы', color: '#807e7c' },
  { label: 'Заражение', color: '#3a1a54' },
  { label: 'Зараж. вода', color: '#6c2294' },
  { label: 'Неизведано', color: '#050507' },
] as const;

export const WorldMapModal: React.FC<WorldMapModalProps> = React.memo(({
  isOpen,
  worldName,
  gameMode,
  isMobileControls = false,
  exploredChunksRef,
  playerPoseRef,
  mapVersion,
  markers,
  remotePlayers = [],
  selfColorHex = '#ffffff',
  selfAccountId = null,
  selfName = 'Вы',
  onAddOrUpdateMarker,
  onDeleteMarker,
  onTeleport,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<{ w: number; h: number; imgData: ImageData; u32: Uint32Array } | null>(null);
  const [zoom, setZoom] = useState(4.5); // pixels per world block
  const [center, setCenter] = useState<{ x: number; z: number }>(() => ({
    x: playerPoseRef.current.x,
    z: playerPoseRef.current.z,
  }));
  const [cursorWorld, setCursorWorld] = useState<{ x: number; z: number } | null>(null);
  const [hoveredPlayer, setHoveredPlayer] = useState<{
    name: string;
    colorHex: string;
    isSelf: boolean;
    dist: number;
    screenX: number;
    screenY: number;
  } | null>(null);
  const [markerEditor, setMarkerEditor] = useState<{
    id: string | null;
    wx: number;
    wz: number;
    screenX: number;
    screenY: number;
    label: string;
    color: string;
    kind?: 'custom' | 'death';
    createdAt?: number;
  } | null>(null);

  const tPressedRef = useRef(false);
  const dragRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    startX: number;
    startY: number;
    moved: boolean;
    longPressFired: boolean;
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    startX: 0,
    startY: 0,
    moved: false,
    longPressFired: false,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCenter({
        x: playerPoseRef.current.x,
        z: playerPoseRef.current.z,
      });
      setMarkerEditor(null);
      setHoveredPlayer(null);
    } else {
      clearLongPressTimer();
      activePointersRef.current.clear();
      pinchDistRef.current = null;
    }
    return () => clearLongPressTimer();
  }, [isOpen, playerPoseRef]);

  useEffect(() => {
    if (!isOpen) {
      tPressedRef.current = false;
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') tPressedRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') tPressedRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      tPressedRef.current = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width * dpr));
    const h = Math.max(240, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    // Fill unexplored void with deep black fog
    ctx.fillStyle = '#030305';
    ctx.fillRect(0, 0, w, h);

    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const offCanvas = offscreenRef.current;

    const effZoom = zoom * dpr;
    const halfWorldW = w / (2 * effZoom);
    const halfWorldH = h / (2 * effZoom);
    const minCx = Math.floor((center.x - halfWorldW) / CHUNK_SIZE) - 1;
    const maxCx = Math.floor((center.x + halfWorldW) / CHUNK_SIZE) + 1;
    const minCz = Math.floor((center.z - halfWorldH) / CHUNK_SIZE) - 1;
    const maxCz = Math.floor((center.z + halfWorldH) / CHUNK_SIZE) + 1;

    ctx.imageSmoothingEnabled = false;
    const mapChunks = exploredChunksRef.current;

    // Collect actual explored chunk bounds within the viewport so we composite
    // the entire terrain into a single ImageData and call putImageData/drawImage
    // exactly once (avoids iOS WebKit Metal canvas texture-reuse corruption).
    let eMinCx = Infinity;
    let eMaxCx = -Infinity;
    let eMinCz = Infinity;
    let eMaxCz = -Infinity;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        if (mapChunks.has(packMapChunkKey(cx, cz))) {
          if (cx < eMinCx) eMinCx = cx;
          if (cx > eMaxCx) eMaxCx = cx;
          if (cz < eMinCz) eMinCz = cz;
          if (cz > eMaxCz) eMaxCz = cz;
        }
      }
    }

    if (eMinCx <= eMaxCx && eMinCz <= eMaxCz) {
      // Guard ultra-wide bounds by intersecting with visible viewport chunks
      const cMinCx = Math.max(minCx, eMinCx);
      const cMaxCx = Math.min(maxCx, eMaxCx);
      const cMinCz = Math.max(minCz, eMinCz);
      const cMaxCz = Math.min(maxCz, eMaxCz);
      const gridW = Math.max(CHUNK_SIZE, (cMaxCx - cMinCx + 1) * CHUNK_SIZE);
      const gridH = Math.max(CHUNK_SIZE, (cMaxCz - cMinCz + 1) * CHUNK_SIZE);

      if (offCanvas.width !== gridW || offCanvas.height !== gridH) {
        offCanvas.width = gridW;
        offCanvas.height = gridH;
      }
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        if (
          !imgDataRef.current ||
          imgDataRef.current.w !== gridW ||
          imgDataRef.current.h !== gridH
        ) {
          const imgData = offCtx.createImageData(gridW, gridH);
          imgDataRef.current = {
            w: gridW,
            h: gridH,
            imgData,
            u32: new Uint32Array(imgData.data.buffer),
          };
        }
        const { imgData, u32: u32View } = imgDataRef.current;
        u32View.fill(0);

        for (let cx = cMinCx; cx <= cMaxCx; cx++) {
          for (let cz = cMinCz; cz <= cMaxCz; cz++) {
            const arr = mapChunks.get(packMapChunkKey(cx, cz));
            if (!arr) continue;
            const dstX = (cx - cMinCx) * CHUNK_SIZE;
            const dstYBase = (cz - cMinCz) * CHUNK_SIZE;
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
              const srcOff = lz * CHUNK_SIZE;
              const dstOff = (dstYBase + lz) * gridW + dstX;
              u32View.set(arr.subarray(srcOff, srcOff + CHUNK_SIZE), dstOff);
            }
          }
        }

        offCtx.putImageData(imgData, 0, 0);
        const destX = (cMinCx * CHUNK_SIZE - center.x) * effZoom + w * 0.5;
        const destY = (cMinCz * CHUNK_SIZE - center.z) * effZoom + h * 0.5;
        ctx.drawImage(
          offCanvas,
          0,
          0,
          gridW,
          gridH,
          destX,
          destY,
          gridW * effZoom,
          gridH * effZoom,
        );
      }
    }

    // Subtle chunk coordinate grid at high zoom
    if (effZoom >= 4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let cx = minCx; cx <= maxCx + 1; cx++) {
        const sx = Math.floor((cx * CHUNK_SIZE - center.x) * effZoom + w * 0.5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      for (let cz = minCz; cz <= maxCz + 1; cz++) {
        const sy = Math.floor((cz * CHUNK_SIZE - center.z) * effZoom + h * 0.5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
    }

    // Draw custom player markers and death skull markers
    for (const m of markers) {
      const mx = (m.x - center.x) * effZoom + w * 0.5;
      const my = (m.z - center.z) * effZoom + h * 0.5;
      if (mx < -60 || mx > w + 60 || my < -60 || my > h + 60) continue;

      const r = Math.max(5.5, 6.5 * dpr);
      ctx.save();

      if (m.kind === 'death') {
        const isOldDeath = m.color === '#9ca3af';
        const skullFill = isOldDeath ? '#9ca3af' : (m.color || '#f8fafc');
        const strokeCol = isOldDeath ? '#27272a' : '#09090b';
        const eyeCol = isOldDeath ? '#3f3f46' : '#dc2626';
        const s = Math.max(7.5, 9 * dpr);

        // Cranium dome
        ctx.beginPath();
        ctx.arc(mx, my - s * 0.14, s * 0.72, Math.PI * 0.15, Math.PI * 0.85, true);
        // Jaw
        ctx.lineTo(mx - s * 0.42, my + s * 0.66);
        ctx.lineTo(mx + s * 0.42, my + s * 0.66);
        ctx.closePath();
        ctx.fillStyle = skullFill;
        ctx.fill();
        ctx.lineWidth = 1.8 * dpr;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();

        // Eye sockets
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.arc(mx - s * 0.25, my - s * 0.12, s * 0.17, 0, Math.PI * 2);
        ctx.arc(mx + s * 0.25, my - s * 0.12, s * 0.17, 0, Math.PI * 2);
        ctx.fill();

        // Nose slit
        ctx.beginPath();
        ctx.moveTo(mx, my + s * 0.05);
        ctx.lineTo(mx - s * 0.1, my + s * 0.25);
        ctx.lineTo(mx + s * 0.1, my + s * 0.25);
        ctx.closePath();
        ctx.fill();

        // Teeth dividers
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = Math.max(1, 1.2 * dpr);
        ctx.beginPath();
        ctx.moveTo(mx - s * 0.16, my + s * 0.42);
        ctx.lineTo(mx - s * 0.16, my + s * 0.65);
        ctx.moveTo(mx, my + s * 0.42);
        ctx.lineTo(mx, my + s * 0.65);
        ctx.moveTo(mx + s * 0.16, my + s * 0.42);
        ctx.lineTo(mx + s * 0.16, my + s * 0.65);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fillStyle = m.color || '#ef4444';
        ctx.fill();
        ctx.lineWidth = 2 * dpr;
        ctx.strokeStyle = '#09090b';
        ctx.stroke();
      }

      if (m.label) {
        ctx.font = `bold ${Math.round(11 * dpr)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const tw = ctx.measureText(m.label).width;
        const labelOffset = m.kind === 'death' ? r + 4 * dpr : r;
        ctx.fillStyle = 'rgba(9, 9, 11, 0.82)';
        ctx.fillRect(
          mx - tw * 0.5 - 5 * dpr,
          my - labelOffset - 18 * dpr,
          tw + 10 * dpr,
          15 * dpr,
        );
        ctx.fillStyle = m.kind === 'death' && m.color === '#9ca3af' ? '#a1a1aa' : '#f4f4f5';
        ctx.fillText(m.label, mx, my - labelOffset - 5 * dpr);
      }
      ctx.restore();
    }

    // Draw remote multiplayer players in their assigned colors
    const arrowScale = Math.max(7, Math.min(13, 8.5 * dpr));
    for (const rp of remotePlayers) {
      if (selfAccountId && rp.accountId === selfAccountId) continue;
      const rx = (rp.x - center.x) * effZoom + w * 0.5;
      const ry = (rp.z - center.z) * effZoom + h * 0.5;
      if (rx < -40 || rx > w + 40 || ry < -40 || ry > h + 40) continue;

      ctx.save();
      ctx.translate(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, arrowScale * 1.15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9, 9, 11, 0.45)';
      ctx.fill();
      ctx.rotate(-rp.yaw);
      ctx.beginPath();
      ctx.moveTo(0, -arrowScale * 1.2);
      ctx.lineTo(arrowScale * 0.76, arrowScale * 0.85);
      ctx.lineTo(0, arrowScale * 0.4);
      ctx.lineTo(-arrowScale * 0.76, arrowScale * 0.85);
      ctx.closePath();
      ctx.fillStyle = rp.colorHex || '#ef4444';
      ctx.fill();
      ctx.lineWidth = 1.6 * dpr;
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
      ctx.restore();
    }

    // Draw directional local player arrow
    const pose = playerPoseRef.current;
    const px = (pose.x - center.x) * effZoom + w * 0.5;
    const py = (pose.z - center.z) * effZoom + h * 0.5;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-pose.yaw);
    const s = arrowScale;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.25);
    ctx.lineTo(s * 0.78, s * 0.9);
    ctx.lineTo(0, s * 0.42);
    ctx.lineTo(-s * 0.78, s * 0.9);
    ctx.closePath();
    ctx.fillStyle = selfColorHex || '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.6 * dpr;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();
    ctx.restore();
  }, [isOpen, zoom, center, mapVersion, markers, exploredChunksRef, playerPoseRef, remotePlayers, selfColorHex, selfAccountId]);

  if (!isOpen) return null;

  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wz: 0, localX: 0, localY: 0 };
    const rect = canvas.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width * 0.5);
    const dy = clientY - (rect.top + rect.height * 0.5);
    return {
      wx: Math.round(center.x + dx / zoom),
      wz: Math.round(center.z + dy / zoom),
      localX: Math.max(12, Math.min(rect.width - 245, clientX - rect.left)),
      localY: Math.max(12, Math.min(rect.height - 195, clientY - rect.top)),
    };
  };

  const openMarkerEditorAt = (clientX: number, clientY: number) => {
    const { wx, wz, localX, localY } = clientToWorld(clientX, clientY);

    // Creative Teleport: ПКМ + T
    if (gameMode === 'creative' && tPressedRef.current && onTeleport) {
      onTeleport(wx, wz);
      onClose();
      return;
    }

    const hitRadiusWorld = Math.max(2.5, 14 / zoom);
    const existing = markers.find(
      (m) => Math.hypot(m.x - wx, m.z - wz) <= hitRadiusWorld,
    );

    if (existing) {
      setMarkerEditor({
        id: existing.id,
        wx: existing.x,
        wz: existing.z,
        screenX: localX,
        screenY: localY,
        label: existing.label,
        color: existing.color,
        kind: existing.kind,
        createdAt: existing.createdAt,
      });
    } else {
      setMarkerEditor({
        id: null,
        wx,
        wz,
        screenX: localX,
        screenY: localY,
        label: `Метка (${wx}, ${wz})`,
        color: MARKER_COLORS[0],
        kind: 'custom',
      });
    }
  };

  const inspectPlayerNearScreen = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pointerLocalX = clientX - rect.left;
    const pointerLocalY = clientY - rect.top;
    const pose = playerPoseRef.current;
    let found: {
      name: string;
      colorHex: string;
      isSelf: boolean;
      dist: number;
      screenX: number;
      screenY: number;
    } | null = null;
    let bestD = isMobileControls ? 24 : 16;

    for (const rp of remotePlayers) {
      if (selfAccountId && rp.accountId === selfAccountId) continue;
      const sx = (rp.x - center.x) * zoom + rect.width * 0.5;
      const sy = (rp.z - center.z) * zoom + rect.height * 0.5;
      const d = Math.hypot(pointerLocalX - sx, pointerLocalY - sy);
      if (d <= bestD) {
        bestD = d;
        found = {
          name: rp.name,
          colorHex: rp.colorHex || '#ef4444',
          isSelf: false,
          dist: Math.round(Math.hypot(rp.x - pose.x, rp.z - pose.z)),
          screenX: sx,
          screenY: sy,
        };
      }
    }

    if (remotePlayers.length > 0 || selfAccountId) {
      const selfSx = (pose.x - center.x) * zoom + rect.width * 0.5;
      const selfSy = (pose.z - center.z) * zoom + rect.height * 0.5;
      const selfD = Math.hypot(pointerLocalX - selfSx, pointerLocalY - selfSy);
      if (selfD <= bestD) {
        found = {
          name: selfName,
          colorHex: selfColorHex || '#ffffff',
          isSelf: true,
          dist: 0,
          screenX: selfSx,
          screenY: selfSy,
        };
      }
    }
    setHoveredPlayer(found);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(1.2, Math.min(16, Number((z * factor).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    setMarkerEditor(null);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (activePointersRef.current.size === 2) {
      clearLongPressTimer();
      dragRef.current.active = false;
      const pts = Array.from(activePointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return;
    }

    dragRef.current = {
      active: true,
      lastX: e.clientX,
      lastY: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      longPressFired: false,
    };

    if (e.pointerType !== 'mouse') {
      clearLongPressTimer();
      const cx = e.clientX;
      const cy = e.clientY;
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        if (!dragRef.current.moved && activePointersRef.current.size === 1) {
          dragRef.current.longPressFired = true;
          dragRef.current.active = false;
          openMarkerEditorAt(cx, cy);
        }
      }, 540);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);
    setCursorWorld({ x: wx, z: wz });

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom
    if (activePointersRef.current.size >= 2) {
      clearLongPressTimer();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDistRef.current && pinchDistRef.current > 8 && dist > 8) {
        const ratio = dist / pinchDistRef.current;
        if (Math.abs(ratio - 1) > 0.015) {
          setZoom((z) => Math.max(1.2, Math.min(16, Number((z * ratio).toFixed(2)))));
          pinchDistRef.current = dist;
        }
      } else {
        pinchDistRef.current = dist;
      }
      return;
    }

    if (!dragRef.current.active) {
      inspectPlayerNearScreen(e.clientX, e.clientY);
      return;
    }

    if (
      !dragRef.current.moved &&
      Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 8
    ) {
      dragRef.current.moved = true;
      clearLongPressTimer();
    }

    setHoveredPlayer(null);
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    setCenter((c) => ({
      x: c.x - dx / zoom,
      z: c.z - dy / zoom,
    }));
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    clearLongPressTimer();
    if (e) {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchDistRef.current = null;
      }
      if (
        e.pointerType !== 'mouse' &&
        !dragRef.current.moved &&
        !dragRef.current.longPressFired &&
        activePointersRef.current.size === 0
      ) {
        inspectPlayerNearScreen(e.clientX, e.clientY);
      }
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    } else {
      activePointersRef.current.clear();
      pinchDistRef.current = null;
    }
    dragRef.current.active = false;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    openMarkerEditorAt(e.clientX, e.clientY);
  };

  const poseNow = playerPoseRef.current;

  return (
    <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-5">
      <div className="w-full max-w-5xl h-[min(780px,95dvh)] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-1.5 bg-zinc-900/70">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="font-display text-xs sm:text-base font-bold text-zinc-100 leading-tight">
                Карта мира — {worldName}
              </h2>
              <p className="text-[10px] sm:text-[11px] text-zinc-400 font-mono-num">
                Игрок: X {Math.round(poseNow.x)}, Z {Math.round(poseNow.z)} · Меток: {markers.length} · Чанков:{' '}
                {exploredChunksRef.current.size}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                const canvas = canvasRef.current;
                const wx = Math.round(center.x);
                const wz = Math.round(center.z);
                const rect = canvas?.getBoundingClientRect();
                setMarkerEditor({
                  id: null,
                  wx,
                  wz,
                  screenX: rect ? Math.max(12, Math.min(rect.width - 245, rect.width * 0.5 - 120)) : 24,
                  screenY: rect ? Math.max(12, Math.min(rect.height - 195, rect.height * 0.5 - 90)) : 24,
                  label: `Метка (${wx}, ${wz})`,
                  color: MARKER_COLORS[0],
                  kind: 'custom',
                });
              }}
              title="Поставить метку в центре карты"
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Метка</span>
            </button>
            <button
              onClick={() =>
                setCenter({ x: playerPoseRef.current.x, z: playerPoseRef.current.z })
              }
              title="Центрировать на игроке"
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">На себя</span>
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(1.2, Number((z / 1.25).toFixed(2))))}
              title="Отдалить"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-num text-zinc-300 w-10 text-center">
              {zoom.toFixed(1)}×
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(16, Number((z * 1.25).toFixed(2))))}
              title="Приблизить"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              title="Закрыть карту (M / Esc)"
              className="ml-1 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-rose-600/80 text-zinc-300 hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Map Canvas */}
        <div className="relative flex-1 bg-black overflow-hidden">
          <canvas
            ref={canvasRef}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onContextMenu={handleContextMenu}
            onPointerLeave={() => {
              handlePointerUp();
              setCursorWorld(null);
              setHoveredPlayer(null);
            }}
            className="w-full h-full cursor-grab active:cursor-grabbing block touch-none"
          />

          {/* Compass Cardinal Marker */}
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800 text-[11px] font-mono-num text-zinc-300 pointer-events-none">
            С (−Z) ↑
          </div>

          {/* Cursor World Coords */}
          {cursorWorld && (
            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800 text-[11px] font-mono-num text-zinc-200 pointer-events-none">
              Курсор: X {cursorWorld.x} · Z {cursorWorld.z}
            </div>
          )}

          {/* Hovered Player Tooltip */}
          {hoveredPlayer && (
            <div
              className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full -mt-3 px-2.5 py-1 rounded-lg bg-zinc-950/95 border border-zinc-700 shadow-xl flex items-center gap-1.5 whitespace-nowrap"
              style={{ left: hoveredPlayer.screenX, top: hoveredPlayer.screenY }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: hoveredPlayer.colorHex }}
              />
              <span className="text-xs font-semibold text-zinc-100">
                {hoveredPlayer.name}
                {hoveredPlayer.isSelf ? ' (Вы)' : ''}
              </span>
              {!hoveredPlayer.isSelf && (
                <span className="text-[10px] font-mono-num text-zinc-400">
                  · {hoveredPlayer.dist}м
                </span>
              )}
            </div>
          )}

          {/* RMB Marker Popover */}
          {markerEditor && (
            <div
              className="absolute z-20 w-60 rounded-xl bg-zinc-900 border border-zinc-700 shadow-2xl p-3 flex flex-col gap-2.5 text-zinc-100"
              style={{ left: markerEditor.screenX, top: markerEditor.screenY }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-300">
                  <MapPin className="w-3.5 h-3.5" />
                  {markerEditor.id ? 'Редактировать метку' : 'Новая метка'}
                </span>
                <button
                  type="button"
                  onClick={() => setMarkerEditor(null)}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[10px] font-mono-num text-zinc-400">
                X {markerEditor.wx} · Z {markerEditor.wz}
              </div>
              <input
                type="text"
                maxLength={24}
                value={markerEditor.label}
                onChange={(e) =>
                  setMarkerEditor((prev) => (prev ? { ...prev, label: e.target.value } : null))
                }
                placeholder="Название метки..."
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-400"
              />
              <div className="flex flex-wrap gap-1.5">
                {MARKER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      setMarkerEditor((prev) => (prev ? { ...prev, color: hex } : null))
                    }
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      markerEditor.color === hex
                        ? 'border-white scale-110 ring-1 ring-emerald-400'
                        : 'border-zinc-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onAddOrUpdateMarker({
                      id:
                        markerEditor.id ||
                        `mk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      label: markerEditor.label.trim() || 'Метка',
                      x: markerEditor.wx,
                      z: markerEditor.wz,
                      color: markerEditor.color,
                      kind: markerEditor.kind ?? 'custom',
                      createdAt: markerEditor.createdAt,
                    });
                    setMarkerEditor(null);
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Сохранить
                </button>
                {gameMode === 'creative' && onTeleport && (
                  <button
                    type="button"
                    title="Телепортироваться сюда"
                    onClick={() => {
                      onTeleport(markerEditor.wx, markerEditor.wz);
                      setMarkerEditor(null);
                      onClose();
                    }}
                    className="p-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                  </button>
                )}
                {markerEditor.id && (
                  <button
                    type="button"
                    title="Удалить метку"
                    onClick={() => {
                      onDeleteMarker(markerEditor.id!);
                      setMarkerEditor(null);
                    }}
                    className="p-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-700 text-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Reserved Multiplayer Arrow Palette indicator */}
          <div
            className="hidden"
            data-mp-colors={MULTIPLAYER_ARROW_COLORS.length}
          />
        </div>

        {/* Legend Footer */}
        <div className="px-3 sm:px-4 py-1.5 sm:py-2.5 border-t border-zinc-800 bg-zinc-900/70 flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-zinc-300 max-h-20 sm:max-h-none overflow-y-auto">
          <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 sm:gap-y-1">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.label} className="flex items-center gap-1">
                <span
                  className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm border border-white/20 shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
          <span className="text-zinc-400 hidden sm:inline">
            {isMobileControls
              ? 'Свайп — обзор · Щипок — масштаб · Удержание — метка · Тап по игроку — ник'
              : `ЛКМ — обзор · Колёсико — масштаб · ПКМ — метка${
                  gameMode === 'creative' ? ' · ПКМ + T — телепорт' : ''
                }`}
          </span>
        </div>
      </div>
    </div>
  );
});
