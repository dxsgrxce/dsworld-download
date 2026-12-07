import {
  GameSettings,
  KeybindAction,
  MobileControlSettings,
  PcControlSettings,
  PcKeybindings,
} from './types';

export const DEFAULT_PC_KEYBINDINGS: PcKeybindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  inventory: 'Tab',
  interact: 'KeyE',
  drop: 'KeyQ',
  map: 'KeyM',
  camera: 'KeyV',
  fly: 'KeyG',
  swapOffhand: 'KeyF',
  ultimate: 'KeyR',
  chat: 'KeyT',
  debug: 'F3',
};

export const DEFAULT_PC_CONTROLS: PcControlSettings = {
  keybindings: { ...DEFAULT_PC_KEYBINDINGS },
  invertMouseY: false,
  toggleCrouch: false,
  toggleSprint: false,
};

export const DEFAULT_MOBILE_CONTROLS: MobileControlSettings = {
  controlMode: 'auto',
  touchSensitivity: 1.2,
  invertLookY: false,
  joystickSize: 'normal',
  buttonOpacity: 0.78,
  autoSprint: true,
  leftHanded: false,
  swapActionButtons: false,
};

export const KEYBIND_ACTION_META: {
  action: KeybindAction;
  label: string;
  group: 'movement' | 'actions';
}[] = [
  { action: 'forward', label: 'Движение вперёд', group: 'movement' },
  { action: 'backward', label: 'Движение назад', group: 'movement' },
  { action: 'left', label: 'Шаг влево', group: 'movement' },
  { action: 'right', label: 'Шаг вправо', group: 'movement' },
  { action: 'jump', label: 'Прыжок / Вверх', group: 'movement' },
  { action: 'sprint', label: 'Бег (спринт)', group: 'movement' },
  { action: 'crouch', label: 'Приседание', group: 'movement' },
  { action: 'inventory', label: 'Инвентарь и крафт', group: 'actions' },
  { action: 'interact', label: 'Взаимодействие (столы, двери, сундуки)', group: 'actions' },
  { action: 'drop', label: 'Выбросить предмет', group: 'actions' },
  { action: 'map', label: 'Карта мира', group: 'actions' },
  { action: 'camera', label: 'Вид камеры (1 / 3 / 2-е лицо)', group: 'actions' },
  { action: 'fly', label: 'Полёт (Креатив)', group: 'actions' },
  { action: 'swapOffhand', label: 'Обменять правую и левую руку', group: 'actions' },
  { action: 'ultimate', label: 'Ульта (кольцо подкрепления)', group: 'actions' },
  { action: 'chat', label: 'Чат и команды', group: 'actions' },
  { action: 'debug', label: 'Экран отладки (FPS)', group: 'actions' },
];

const KEY_CODE_LABELS: Record<string, string> = {
  Space: 'Пробел',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt',
  AltRight: 'R-Alt',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Enter: 'Enter',
  Backspace: 'Backspace',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
};

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '—';
  if (KEY_CODE_LABELS[code]) return KEY_CODE_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

export function detectIsTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)')?.matches ?? false;
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIPadOs = /Macintosh/i.test(ua) && maxTouch > 1;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua) || isIPadOs;
  return coarsePointer || (noHover && maxTouch > 0) || mobileUa;
}

export function resolveIsMobileControls(settings: GameSettings): boolean {
  const mode = settings.mobileControls?.controlMode ?? 'auto';
  if (mode === 'mobile') return true;
  if (mode === 'desktop') return false;
  return detectIsTouchDevice();
}

export interface MobileTouchInputState {
  moveX: number; // -1..1 (strafe)
  moveY: number; // -1..1 (forward/backward)
  lookDeltaX: number;
  lookDeltaY: number;
  jumpHeld: boolean;
  descendHeld: boolean;
  crouchToggled: boolean;
  sprintToggled: boolean;
  primaryHeld: boolean;
  primaryPulseCount: number;
  secondaryHeld: boolean;
  secondaryPulseCount: number;
  interactHeld: boolean;
  interactPulseCount: number;
  toggleFlyPulseCount: number;
  ultimatePulseCount: number;
}

export function createEmptyMobileTouchInput(): MobileTouchInputState {
  return {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    jumpHeld: false,
    descendHeld: false,
    crouchToggled: false,
    sprintToggled: false,
    primaryHeld: false,
    primaryPulseCount: 0,
    secondaryHeld: false,
    secondaryPulseCount: 0,
    interactHeld: false,
    interactPulseCount: 0,
    toggleFlyPulseCount: 0,
    ultimatePulseCount: 0,
  };
}

export function resetMobileTouchInput(input: MobileTouchInputState): void {
  input.moveX = 0;
  input.moveY = 0;
  input.lookDeltaX = 0;
  input.lookDeltaY = 0;
  input.jumpHeld = false;
  input.descendHeld = false;
  input.primaryHeld = false;
  input.secondaryHeld = false;
  input.interactHeld = false;
}
