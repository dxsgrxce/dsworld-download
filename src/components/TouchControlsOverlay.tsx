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
  reinforcementCooldown?: number;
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
  compact: { outer: 84, knob: 36, btnLg: 46, btnMd: 42, btnSm: 38 },
  normal: { outer: 98, knob: 42, btnLg: 54, btnMd: 46, btnSm: 42 },
  large: { outer: 112, knob: 48, btnLg: 60, btnMd: 50, btnSm: 44 },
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
  reinforcementCooldown = 0,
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

  // --- Look Pad (multi-touch safe) ---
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
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
      mobileInputRef.current.lookDeltaX += dx;
      mobileInputRef.current.lookDeltaY += dy;
    }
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

  // --- Action Button Handlers ---
  const onPrimaryDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setPrimaryActive(true);
    mobileInputRef.current.primaryHeld = true;
    mobileInputRef.current.primaryPulseCount += 1;
    hapticTap(7);
  };

  const onPrimaryUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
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
    setSecondaryActive(true);
    mobileInputRef.current.secondaryHeld = true;
    mobileInputRef.current.secondaryPulseCount += 1;
    hapticTap(7);
  };

  const onSecondaryUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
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
    ? 'bottom-[max(4.5rem,calc(env(safe-area-inset-bottom)+3.9rem))]'
    : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]';
  const cameraShortLabel =
    cameraMode === 'third' ? '3-е' : cameraMode === 'second' ? '2-е' : '1-е';

  const primaryButton = (
    <button
      key="primary"
      type="button"
      onPointerDown={onPrimaryDown}
      onPointerUp={onPrimaryUp}
      onPointerCancel={onPrimaryUp}
      aria-label="Добыча или атака"
      style={{
        width: metrics.btnLg,
        height: metrics.btnLg,
        ...opacityStyle,
      }}
      className={`rounded-full border flex flex-col items-center justify-center shadow-lg backdrop-blur-sm touch-none select-none transition-transform cursor-pointer ${
        primaryActive
          ? 'bg-rose-500/60 border-rose-300 text-white scale-95'
          : 'bg-zinc-950/60 border-rose-400/65 text-rose-200'
      }`}
    >
      <Pickaxe className="w-4 h-4" />
      <span className="text-[8px] font-semibold leading-none mt-0.5">Удар</span>
    </button>
  );

  const secondaryButton = (
    <button
      key="secondary"
      type="button"
      onPointerDown={onSecondaryDown}
      onPointerUp={onSecondaryUp}
      onPointerCancel={onSecondaryUp}
      aria-label="Использовать или поставить блок"
      style={{
        width: metrics.btnMd,
        height: metrics.btnMd,
        ...opacityStyle,
      }}
      className={`rounded-full border flex flex-col items-center justify-center shadow-lg backdrop-blur-sm touch-none select-none transition-transform cursor-pointer ${
        secondaryActive
          ? 'bg-emerald-500/60 border-emerald-300 text-white scale-95'
          : 'bg-zinc-950/60 border-emerald-400/65 text-emerald-200'
      }`}
    >
      <Hand className="w-3.5 h-3.5" />
      <span className="text-[8px] font-semibold leading-none mt-0.5">Блок</span>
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
        {/* Top-Center Compact Landscape-First Quick Bar */}
        <div
          className="fixed top-[max(0.35rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex items-center gap-1 pointer-events-auto"
          style={opacityStyle}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              hapticTap();
              onOpenPause();
            }}
            aria-label="Меню и пауза"
            className="h-9 min-w-[38px] px-2 rounded-lg bg-zinc-950/80 border border-zinc-700/80 text-zinc-100 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <Pause className="w-4 h-4 text-zinc-200" />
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
            className="h-9 min-w-[38px] px-2 rounded-lg bg-zinc-950/80 border border-amber-500/55 text-amber-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <Backpack className="w-4 h-4 text-amber-300" />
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
              className="h-9 min-w-[38px] px-2 rounded-lg bg-zinc-950/80 border border-emerald-500/50 text-emerald-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-emerald-300" />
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
              className="h-9 min-w-[38px] px-2 rounded-lg bg-amber-950/85 border border-amber-400/75 text-amber-200 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
            >
              <Hammer className="w-4 h-4 text-amber-300" />
              <span className="text-[11px] font-semibold hidden sm:inline">Стройка</span>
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
            className={`h-9 min-w-[38px] px-2 rounded-lg border flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer ${
              cameraMode !== 'first'
                ? 'bg-sky-500/30 border-sky-400/80 text-sky-200'
                : 'bg-zinc-950/80 border-zinc-700/80 text-zinc-200'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span className="text-[11px] font-semibold">{cameraShortLabel}</span>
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
            className="h-9 min-w-[38px] px-2 rounded-lg bg-zinc-950/80 border border-zinc-700/80 text-zinc-200 hover:border-amber-400/70 flex items-center justify-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <PackageMinus className="w-4 h-4 text-amber-300" />
            <span className="text-[11px] font-semibold hidden md:inline">Выбр.</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleToggleFullscreen}
            aria-label="Полный экран"
            className="h-9 min-w-[36px] px-2 rounded-lg bg-zinc-950/80 border border-zinc-700/80 text-zinc-300 flex items-center justify-center shadow active:scale-95 transition-transform cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Movement Joystick Cluster */}
        <div
          className={`fixed ${bottomClusterClass} flex flex-col items-center gap-1.5 pointer-events-auto ${
            leftHanded
              ? 'right-[max(0.65rem,env(safe-area-inset-right))]'
              : 'left-[max(0.65rem,env(safe-area-inset-left))]'
          }`}
          style={opacityStyle}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={handleToggleSprint}
              aria-label="Переключить бег"
              style={{ width: metrics.btnSm, height: 26 }}
              className={`rounded-md border flex items-center justify-center gap-0.5 text-[9px] font-semibold touch-none select-none cursor-pointer transition-colors ${
                sprintActive || autoSprintVisual
                  ? 'bg-emerald-500/45 border-emerald-400 text-emerald-100'
                  : 'bg-zinc-950/65 border-zinc-700/80 text-zinc-300'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>Бег</span>
            </button>

            {gameMode === 'creative' && (
              <button
                type="button"
                onPointerDown={handleToggleFly}
                aria-label="Режим полёта"
                style={{ width: 28, height: 26 }}
                className={`rounded-md border flex items-center justify-center text-[9px] font-semibold touch-none select-none cursor-pointer transition-colors ${
                  isFlying
                    ? 'bg-sky-500/45 border-sky-300 text-sky-100'
                    : 'bg-zinc-950/65 border-zinc-700/80 text-zinc-300'
                }`}
              >
                <Feather className="w-3 h-3" />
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
            className={`relative rounded-full border-2 flex items-center justify-center backdrop-blur-sm touch-none select-none transition-colors ${
              autoSprintVisual || sprintActive
                ? 'border-emerald-400/80 bg-zinc-950/50'
                : joyActive
                ? 'border-zinc-300/75 bg-zinc-950/50'
                : 'border-zinc-600/65 bg-zinc-950/40'
            }`}
          >
            <span className="absolute top-1 text-[8px] font-bold text-zinc-400/65 pointer-events-none">
              ▲
            </span>
            <span className="absolute bottom-1 text-[8px] font-bold text-zinc-400/65 pointer-events-none">
              ▼
            </span>
            <span className="absolute left-1.5 text-[8px] font-bold text-zinc-400/65 pointer-events-none">
              ◀
            </span>
            <span className="absolute right-1.5 text-[8px] font-bold text-zinc-400/65 pointer-events-none">
              ▶
            </span>

            <div
              ref={knobRef}
              style={{ width: metrics.knob, height: metrics.knob }}
              className={`rounded-full border-2 shadow pointer-events-none transition-colors ${
                autoSprintVisual
                  ? 'bg-emerald-400/70 border-emerald-200'
                  : joyActive
                  ? 'bg-white/60 border-white'
                  : 'bg-zinc-200/45 border-zinc-300/80'
              }`}
            />
          </div>
        </div>

        {/* Right-Thumb (or Left if Left-Handed) Combat, Building & Jump Cluster */}
        <div
          className={`fixed ${bottomClusterClass} flex flex-col gap-1.5 pointer-events-auto ${
            leftHanded
              ? 'left-[max(0.65rem,env(safe-area-inset-left))] items-start'
              : 'right-[max(0.65rem,env(safe-area-inset-right))] items-end'
          }`}
        >
          <div className="flex items-center gap-1.5" style={opacityStyle}>
            {hasReinforcementRing && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onTriggerUltimate?.();
                }}
                aria-label="Ульта: подкрепление"
                style={{ width: metrics.btnSm, height: metrics.btnSm }}
                className={`rounded-full border flex flex-col items-center justify-center shadow backdrop-blur-sm touch-none select-none active:scale-95 transition-transform cursor-pointer ${
                  reinforcementCooldown > 0
                    ? 'border-zinc-600/80 bg-zinc-950/75 text-zinc-300'
                    : 'border-emerald-400/85 bg-emerald-950/75 text-emerald-200'
                }`}
              >
                <span className="text-[9px] font-bold leading-none">
                  {reinforcementCooldown > 0 ? `${Math.ceil(reinforcementCooldown)}` : 'Ульта'}
                </span>
              </button>
            )}

            <button
              type="button"
              onPointerDown={onInteractDown}
              onPointerUp={onInteractUp}
              onPointerCancel={onInteractUp}
              aria-label="Взаимодействие"
              style={{ width: metrics.btnSm, height: metrics.btnSm }}
              className="rounded-full border border-amber-400/75 bg-zinc-950/65 text-amber-200 flex flex-col items-center justify-center shadow backdrop-blur-sm touch-none select-none active:scale-95 transition-transform cursor-pointer"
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
              className={`rounded-full border flex items-center justify-center shadow backdrop-blur-sm touch-none select-none transition-transform cursor-pointer ${
                crouchActive || descendActive
                  ? 'bg-amber-500/55 border-amber-300 text-amber-100 scale-95'
                  : 'bg-zinc-950/60 border-zinc-500/75 text-zinc-200'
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
              className={`rounded-full border flex items-center justify-center shadow backdrop-blur-sm touch-none select-none transition-transform cursor-pointer ${
                jumpActive
                  ? 'bg-sky-500/55 border-sky-300 text-white scale-95'
                  : 'bg-zinc-950/60 border-sky-400/70 text-sky-200'
              }`}
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-end gap-2">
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
