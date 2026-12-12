import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  DoorOpen,
  Eye,
  Feather,
  Hammer,
  Hand,
  Maximize2,
  MessageSquare,
  Minimize2,
  PackageMinus,
  Pause,
  Pickaxe,
  Zap,
} from 'lucide-react';
import { CameraViewMode, GameMode, MobileControlSettings } from '../game/types';
import { MobileTouchInputState } from '../game/controls';

interface TouchControlsOverlayProps {
  visible: boolean;
  gameMode: GameMode;
  cameraMode: CameraViewMode;
  isFlying: boolean;
  hasReinforcementRing?: boolean;
  hasSeaEarrings?: boolean;
  hasPearlNecklace?: boolean;
  pearlNecklaceCharge?: number;
  magicUltimateKind?: 'reinforcement' | 'sea_earrings' | 'pearl_necklace' | null;
  reinforcementCooldown?: number;
  seaEarringsCooldown?: number;
  seaEarringsActive?: number;
  isHammerHeld?: boolean;
  mobileControls: MobileControlSettings;
  mobileInputRef: React.MutableRefObject<MobileTouchInputState>;
  onOpenPause: () => void;
  onOpenInventory: () => void;
  onOpenChat?: () => void;
  onOpenBuildWheel?: () => void;
  onToggleCamera: () => void;
  onDropHeldItem: () => void;
  onTriggerUltimate?: () => void;
}

const JOY_METRICS = {
  compact: { outer: 68, knob: 28, btnLg: 38, btnMd: 32, btnSm: 28 },
  normal: { outer: 80, knob: 34, btnLg: 44, btnMd: 36, btnSm: 31 },
  large: { outer: 92, knob: 38, btnLg: 50, btnMd: 40, btnSm: 34 },
} as const;

function hapticTap(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = React.memo(({
  visible,
  gameMode,
  cameraMode,
  isFlying,
  hasReinforcementRing = false,
  hasSeaEarrings = false,
  hasPearlNecklace = false,
  pearlNecklaceCharge = 0,
  magicUltimateKind = null,
  reinforcementCooldown = 0,
  seaEarringsCooldown = 0,
  seaEarringsActive = 0,
  isHammerHeld = false,
  mobileControls,
  mobileInputRef,
  onOpenPause,
  onOpenInventory,
  onOpenChat,
  onOpenBuildWheel,
  onToggleCamera,
  onDropHeldItem,
  onTriggerUltimate,
}) => {
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const lookPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const actionDragRef = useRef<
    Map<number, { startX: number; startY: number; lastX: number; lastY: number; aiming: boolean }>
  >(new Map());
  const lastJumpTapMsRef = useRef<number>(0);
  const crouchDownAtRef = useRef<number>(0);

  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const [joyActive, setJoyActive] = useState(false);
  const [autoSprintVisual, setAutoSprintVisual] = useState(false);
  const [crouchActive, setCrouchActive] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);
  const [primaryActive, setPrimaryActive] = useState(false);
  const [secondaryActive, setSecondaryActive] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);
  const [descendActive, setDescendActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const metrics = JOY_METRICS[mobileControls.joystickSize] ?? JOY_METRICS.normal;
  const opacityStyle = { opacity: mobileControls.buttonOpacity };

  useEffect(() => {
    const updateOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    const updateFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    updateOrientation();
    updateFs();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', updateFs);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', updateFs);
    };
  }, []);

  const handleToggleFullscreen = () => {
    hapticTap();
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      // ignore fullscreen restrictions
    }
  };

  useEffect(() => {
    if (!visible) {
      joyPointerIdRef.current = null;
      lookPointersRef.current.clear();
      actionDragRef.current.clear();
      if (knobRef.current) {
        knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      setJoyActive(false);
      setAutoSprintVisual(false);
      setPrimaryActive(false);
      setSecondaryActive(false);
      setJumpActive(false);
      setDescendActive(false);
      const inp = mobileInputRef.current;
      inp.moveX = 0;
      inp.moveY = 0;
      inp.jumpHeld = false;
      inp.descendHeld = false;
      inp.primaryHeld = false;
      inp.secondaryHeld = false;
      inp.interactHeld = false;
    }
  }, [visible, mobileInputRef]);

  if (!visible) return null;

  // --- Look Pad (multi-touch safe, clamped instead of dropping fast swipes) ---
  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    lookPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointersRef.current.get(e.pointerId);
    if (!prev) return;
    const rawDx = e.clientX - prev.x;
    const rawDy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    const clampedDx = Math.max(-90, Math.min(90, rawDx));
    const clampedDy = Math.max(-90, Math.min(90, rawDy));
    mobileInputRef.current.lookDeltaX += clampedDx;
    mobileInputRef.current.lookDeltaY += clampedDy;
  };

  const handleLookPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  // --- Virtual Movement Joystick ---
  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = (metrics.outer - metrics.knob * 0.45) * 0.5;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0.001) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
    }

    const normX = dx / maxR;
    const normY = -dy / maxR;
    const mag = Math.hypot(normX, normY);
    if (mag < 0.12) {
      mobileInputRef.current.moveX = 0;
      mobileInputRef.current.moveY = 0;
      if (autoSprintVisual) setAutoSprintVisual(false);
    } else {
      const scaled = (mag - 0.12) / 0.88;
      const factor = Math.min(1, scaled) / mag;
      const mx = normX * factor;
      const my = normY * factor;
      mobileInputRef.current.moveX = mx;
      mobileInputRef.current.moveY = my;
      const autoSpr =
        mobileControls.autoSprint && my > 0.8 && Math.abs(mx) < 0.58;
      if (autoSpr !== autoSprintVisual) {
        setAutoSprintVisual(autoSpr);
      }
    }
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerIdRef.current !== null) return;
    joyPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setJoyActive(true);
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoyPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    mobileInputRef.current.moveX = 0;
    mobileInputRef.current.moveY = 0;
    setJoyActive(false);
    setAutoSprintVisual(false);
  };

  // --- Hold-to-aim helper for Attack / Block buttons ---
  const handleActionDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rec = actionDragRef.current.get(e.pointerId);
    if (!rec) return;
    e.stopPropagation();
    if (!rec.aiming) {
      if (Math.hypot(e.clientX - rec.startX, e.clientY - rec.startY) >= 8) {
        rec.aiming = true;
        rec.lastX = e.clientX;
        rec.lastY = e.clientY;
      }
      return;
    }
    const rawDx = e.clientX - rec.lastX;
    const rawDy = e.clientY - rec.lastY;
    rec.lastX = e.clientX;
    rec.lastY = e.clientY;
    mobileInputRef.current.lookDeltaX += Math.max(-75, Math.min(75, rawDx));
    mobileInputRef.current.lookDeltaY += Math.max(-75, Math.min(75, rawDy));
  };

  // --- Action Button Handlers ---
  const onPrimaryDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    actionDragRef.current.set(e.pointerId, {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      aiming: false,
    });
    setPrimaryActive(true);
    mobileInputRef.current.primaryHeld = true;
    mobileInputRef.current.primaryPulseCount += 1;
    hapticTap(7);
  };

  const onPrimaryUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    actionDragRef.current.delete(e.pointerId);
    setPrimaryActive(false);
    mobileInputRef.current.primaryHeld = false;
  };

  const onSecondaryDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    actionDragRef.current.set(e.pointerId, {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      aiming: false,
    });
    setSecondaryActive(true);
    mobileInputRef.current.secondaryHeld = true;
    mobileInputRef.current.secondaryPulseCount += 1;
    hapticTap(7);
  };

  const onSecondaryUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    actionDragRef.current.delete(e.pointerId);
    setSecondaryActive(false);
    mobileInputRef.current.secondaryHeld = false;
  };

  const onJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setJumpActive(true);
    mobileInputRef.current.jumpHeld = true;
    hapticTap(6);
    if (gameMode === 'creative') {
      const now = performance.now();
      if (now - lastJumpTapMsRef.current < 320) {
        mobileInputRef.current.toggleFlyPulseCount += 1;
        lastJumpTapMsRef.current = 0;
      } else {
        lastJumpTapMsRef.current = now;
      }
    }
  };

  const onJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setJumpActive(false);
    mobileInputRef.current.jumpHeld = false;
  };

  const onCrouchDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    crouchDownAtRef.current = performance.now();
    setDescendActive(true);
    mobileInputRef.current.descendHeld = true;
  };

  const onCrouchUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setDescendActive(false);
    mobileInputRef.current.descendHeld = false;
    if (performance.now() - crouchDownAtRef.current < 260) {
      setCrouchActive((prev) => {
        const next = !prev;
        mobileInputRef.current.crouchToggled = next;
        return next;
      });
    }
  };

  const handleToggleSprint = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setSprintActive((prev) => {
      const next = !prev;
      mobileInputRef.current.sprintToggled = next;
      return next;
    });
  };

  const handleToggleFly = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    mobileInputRef.current.toggleFlyPulseCount += 1;
  };

  const onInteractDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    mobileInputRef.current.interactHeld = true;
    mobileInputRef.current.interactPulseCount += 1;
  };

  const onInteractUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    mobileInputRef.current.interactHeld = false;
  };

  const leftHanded = mobileControls.leftHanded;
  const swapActions = mobileControls.swapActionButtons;
  const bottomClusterClass = isPortrait
    ? 'bottom-[max(3.65rem,calc(env(safe-area-inset-bottom)+3.45rem))]'
    : 'bottom-[max(0.4rem,env(safe-area-inset-bottom))]';
  const cameraShortLabel =
    cameraMode === 'third' ? '3' : cameraMode === 'second' ? '2' : '1';

  const anyUltReady =
    (hasReinforcementRing && reinforcementCooldown <= 0) ||
    (hasSeaEarrings && seaEarringsCooldown <= 0) ||
    (hasPearlNecklace && pearlNecklaceCharge > 0);
  const showUltButton = hasReinforcementRing || hasSeaEarrings || hasPearlNecklace || magicUltimateKind !== null;
  const minCooldown = Math.min(
    hasReinforcementRing ? reinforcementCooldown : Infinity,
    hasSeaEarrings ? seaEarringsCooldown : Infinity,
  );

  const primaryButton = (
    <button
      key="primary"
      type="button"
      onPointerDown={onPrimaryDown}
      onPointerMove={handleActionDragMove}
      onPointerUp={onPrimaryUp}
      onPointerCancel={onPrimaryUp}
      aria-label="Добыча или атака"
      style={{
        width: metrics.btnLg,
        height: metrics.btnLg,
        ...opacityStyle,
      }}
      className={`rounded-full border flex flex-col items-center justify-center shadow-md backdrop-blur-[2px] touch-none select-none transition-transform cursor-pointer ${
        primaryActive
          ? 'bg-rose-500/60 border-rose-300 text-white scale-95'
          : 'bg-zinc-950/35 border-rose-400/55 text-rose-200'
      }`}
    >
      <Pickaxe className="w-3.5 h-3.5" />
      <span className="text-[7px] font-semibold leading-none mt-0.5">Удар</span>
    </button>
  );

  const secondaryButton = (
    <button
      key="secondary"
      type="button"
      onPointerDown={onSecondaryDown}
      onPointerMove={handleActionDragMove}
      onPointerUp={onSecondaryUp}
      onPointerCancel={onSecondaryUp}
      aria-label="Использовать или поставить блок"
      style={{
        width: metrics.btnMd,
        height: metrics.btnMd,
        ...opacityStyle,
      }}
      className={`rounded-full border flex flex-col items-center justify-center shadow-md backdrop-blur-[2px] touch-none select-none transition-transform cursor-pointer ${
        secondaryActive
          ? 'bg-emerald-500/60 border-emerald-300 text-white scale-95'
          : 'bg-zinc-950/35 border-emerald-400/55 text-emerald-200'
      }`}
    >
      <Hand className="w-3.5 h-3.5" />
      <span className="text-[7px] font-semibold leading-none mt-0.5">Блок</span>
    </button>
  );

  return (
    <>
      {/* Fullscreen Touch Camera Look Pad */}
      <div
        onPointerDown={handleLookPointerDown}
        onPointerMove={handleLookPointerMove}
        onPointerUp={handleLookPointerEnd}
        onPointerCancel={handleLookPointerEnd}
        className="fixed inset-0 z-[18] pointer-events-auto touch-none select-none"
      />

      {/* Interactive Touch Overlay Layer */}
      <div className="fixed inset-0 z-[25] pointer-events-none select-none">
        {/* Top-Center Compact Quick Bar (cleanly bounded between left HUD & minimap) */}
        <div
          className={`fixed top-[max(0.35rem,env(safe-area-inset-top))] flex items-center justify-center gap-1 pointer-events-auto ${
            isPortrait
              ? 'left-[104px] min-[400px]:left-[118px] right-[66px] min-[400px]:right-[72px]'
              : 'left-1/2 -translate-x-1/2'
          }`}
          style={{ opacity: Math.min(1, mobileControls.buttonOpacity + 0.18) }}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              hapticTap();
              onOpenPause();
            }}
            aria-label="Меню и пауза"
            className="h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg bg-zinc-950/70 border border-zinc-700/75 text-zinc-100 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pause className="w-3.5 h-3.5 text-zinc-200" />
            <span className="text-[11px] font-semibold hidden md:inline">Меню</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              hapticTap();
              onOpenInventory();
            }}
            aria-label="Инвентарь и крафт"
            className="h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg bg-zinc-950/70 border border-amber-500/50 text-amber-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            <Backpack className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[11px] font-semibold hidden md:inline">Сумка</span>
          </button>

          {onOpenChat && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                hapticTap();
                onOpenChat();
              }}
              aria-label="Открыть чат"
              className="h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg bg-zinc-950/70 border border-emerald-500/45 text-emerald-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-300" />
              <span className="text-[11px] font-semibold hidden md:inline">Чат</span>
            </button>
          )}

          {isHammerHeld && onOpenBuildWheel && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                hapticTap();
                onOpenBuildWheel();
              }}
              aria-label="Выбрать постройку"
              className="h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg bg-amber-950/80 border border-amber-400/70 text-amber-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[11px] font-semibold hidden lg:inline">Стройка</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              hapticTap();
              onToggleCamera();
            }}
            aria-label="Переключить вид камеры"
            className={`h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg border flex items-center justify-center gap-0.5 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0 ${
              cameraMode !== 'first'
                ? 'bg-sky-500/30 border-sky-400/80 text-sky-200'
                : 'bg-zinc-950/70 border-zinc-700/75 text-zinc-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[10px] font-mono-num font-bold leading-none">{cameraShortLabel}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              hapticTap();
              onDropHeldItem();
            }}
            aria-label="Выбросить предмет из руки"
            title="Выбросить ×1"
            className="h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[34px] sm:px-2 rounded-lg bg-zinc-950/70 border border-zinc-700/75 text-zinc-200 hover:border-amber-400/70 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            <PackageMinus className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[11px] font-semibold hidden md:inline">Выбр.</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleToggleFullscreen}
            aria-label="Полный экран"
            className="hidden min-[520px]:flex h-7 min-w-[26px] px-1.5 sm:h-8 sm:min-w-[32px] sm:px-2 rounded-lg bg-zinc-950/70 border border-zinc-700/75 text-zinc-300 items-center justify-center shadow active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Movement Joystick Cluster */}
        <div
          className={`fixed ${bottomClusterClass} flex flex-col items-center gap-1 pointer-events-auto ${
            leftHanded
              ? 'right-[max(0.45rem,env(safe-area-inset-right))]'
              : 'left-[max(0.45rem,env(safe-area-inset-left))]'
          }`}
          style={opacityStyle}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onPointerDown={handleToggleSprint}
              aria-label="Переключить бег"
              style={{ height: 21 }}
              className={`px-1.5 rounded-md border flex items-center justify-center gap-0.5 text-[8.5px] font-semibold touch-none select-none cursor-pointer transition-colors ${
                sprintActive || autoSprintVisual
                  ? 'bg-emerald-500/45 border-emerald-400 text-emerald-100'
                  : 'bg-zinc-950/40 border-zinc-700/75 text-zinc-300'
              }`}
            >
              <Zap className="w-2.5 h-2.5" />
              <span>Бег</span>
            </button>

            {gameMode === 'creative' && (
              <button
                type="button"
                onPointerDown={handleToggleFly}
                aria-label="Режим полёта"
                style={{ width: 23, height: 21 }}
                className={`rounded-md border flex items-center justify-center text-[8.5px] font-semibold touch-none select-none cursor-pointer transition-colors ${
                  isFlying
                    ? 'bg-sky-500/45 border-sky-300 text-sky-100'
                    : 'bg-zinc-950/40 border-zinc-700/75 text-zinc-300'
                }`}
              >
                <Feather className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyPointerDown}
            onPointerMove={handleJoyPointerMove}
            onPointerUp={handleJoyPointerEnd}
            onPointerCancel={handleJoyPointerEnd}
            style={{ width: metrics.outer, height: metrics.outer }}
            className={`relative rounded-full border flex items-center justify-center backdrop-blur-[2px] touch-none select-none transition-colors ${
              autoSprintVisual || sprintActive
                ? 'border-emerald-400/75 bg-zinc-950/30'
                : joyActive
                ? 'border-zinc-300/70 bg-zinc-950/30'
                : 'border-zinc-500/50 bg-zinc-950/20'
            }`}
          >
            <span className="absolute top-1 text-[7px] font-bold text-zinc-400/60 pointer-events-none">
              ▲
            </span>
            <span className="absolute bottom-1 text-[7px] font-bold text-zinc-400/60 pointer-events-none">
              ▼
            </span>
            <span className="absolute left-1.5 text-[7px] font-bold text-zinc-400/60 pointer-events-none">
              ◀
            </span>
            <span className="absolute right-1.5 text-[7px] font-bold text-zinc-400/60 pointer-events-none">
              ▶
            </span>

            <div
              ref={knobRef}
              style={{ width: metrics.knob, height: metrics.knob }}
              className={`rounded-full border shadow pointer-events-none transition-colors ${
                autoSprintVisual
                  ? 'bg-emerald-400/65 border-emerald-200'
                  : joyActive
                  ? 'bg-white/55 border-white'
                  : 'bg-zinc-200/35 border-zinc-300/70'
              }`}
            />
          </div>
        </div>

        {/* Ergonomic Edge-Hugging Combat, Movement & Ultimate Cluster (keeps screen center clear) */}
        <div
          className={`fixed ${bottomClusterClass} flex flex-col gap-1 pointer-events-auto ${
            leftHanded
              ? 'left-[max(0.45rem,env(safe-area-inset-left))] items-start'
              : 'right-[max(0.45rem,env(safe-area-inset-right))] items-end'
          }`}
        >
          {/* Edge stack: Ult / Interact / Crouch vertically tucked above Jump */}
          <div className="flex flex-col items-end gap-1" style={opacityStyle}>
            {showUltButton && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  hapticTap(9);
                  onTriggerUltimate?.();
                }}
                aria-label="Активировать магию (Ульта)"
                style={{ width: metrics.btnSm, height: metrics.btnSm }}
                className={`rounded-full border flex flex-col items-center justify-center shadow backdrop-blur-[2px] touch-none select-none active:scale-95 transition-transform cursor-pointer ${
                  seaEarringsActive > 0
                    ? 'border-cyan-300 bg-cyan-900/75 text-cyan-100 animate-pulse'
                    : anyUltReady
                    ? hasPearlNecklace && !hasReinforcementRing && !hasSeaEarrings
                      ? 'border-pink-400/80 bg-pink-950/55 text-pink-100'
                      : 'border-emerald-400/80 bg-emerald-950/55 text-emerald-100'
                    : 'border-zinc-600/75 bg-zinc-950/45 text-zinc-300'
                }`}
              >
                <span className="text-[7.5px] font-bold leading-none font-mono-num">
                  {seaEarringsActive > 0
                    ? `${Math.ceil(seaEarringsActive)}с`
                    : anyUltReady
                    ? hasPearlNecklace && pearlNecklaceCharge > 0 && !hasReinforcementRing && !hasSeaEarrings
                      ? `${Math.round(pearlNecklaceCharge)}`
                      : 'Ульта'
                    : Number.isFinite(minCooldown) && minCooldown > 0
                    ? `${Math.ceil(minCooldown)}`
                    : '0'}
                </span>
              </button>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onPointerDown={onInteractDown}
                onPointerUp={onInteractUp}
                onPointerCancel={onInteractUp}
                aria-label="Взаимодействие"
                style={{ width: metrics.btnSm, height: metrics.btnSm }}
                className="rounded-full border border-amber-400/60 bg-zinc-950/35 text-amber-200 flex items-center justify-center shadow backdrop-blur-[2px] touch-none select-none active:scale-95 transition-transform cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onPointerDown={onCrouchDown}
                onPointerUp={onCrouchUp}
                onPointerCancel={onCrouchUp}
                aria-label="Присесть или спуститься"
                style={{ width: metrics.btnSm, height: metrics.btnSm }}
                className={`rounded-full border flex items-center justify-center shadow backdrop-blur-[2px] touch-none select-none transition-transform cursor-pointer ${
                  crouchActive || descendActive
                    ? 'bg-amber-500/55 border-amber-300 text-amber-100 scale-95'
                    : 'bg-zinc-950/35 border-zinc-500/60 text-zinc-200'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onPointerDown={onJumpDown}
                onPointerUp={onJumpUp}
                onPointerCancel={onJumpUp}
                aria-label="Прыжок или вверх"
                style={{ width: metrics.btnMd, height: metrics.btnMd }}
                className={`rounded-full border flex items-center justify-center shadow backdrop-blur-[2px] touch-none select-none transition-transform cursor-pointer ${
                  jumpActive
                    ? 'bg-sky-500/55 border-sky-300 text-white scale-95'
                    : 'bg-zinc-950/35 border-sky-400/60 text-sky-200'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-end gap-1.5">
            {swapActions ? (
              <>
                {primaryButton}
                {secondaryButton}
              </>
            ) : (
              <>
                {secondaryButton}
                {primaryButton}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
});
