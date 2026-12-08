const POINTER_LOCK_COOLDOWN_MS = 1350;

let initialized = false;
let wasLocked = false;
let lastUnlockAt = -Infinity;

export function initPointerLockListeners(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;
  wasLocked = Boolean(document.pointerLockElement);

  document.addEventListener('pointerlockchange', () => {
    const isLocked = Boolean(document.pointerLockElement);
    if (wasLocked && !isLocked) {
      lastUnlockAt = performance.now();
    }
    wasLocked = isLocked;
  });

  document.addEventListener('pointerlockerror', (e) => {
    e.preventDefault?.();
    lastUnlockAt = performance.now();
  });
}

export function safeExitPointerLock(): void {
  if (typeof document === 'undefined') return;
  initPointerLockListeners();
  if (document.pointerLockElement) {
    lastUnlockAt = performance.now();
    wasLocked = false;
    try {
      document.exitPointerLock?.();
    } catch {
      // Ignore exit failures
    }
  }
}

export function safeRequestPointerLock(element?: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  initPointerLockListeners();

  const target = element ?? document.querySelector('canvas');
  if (!target) return;
  if (document.pointerLockElement === target) return;

  if (performance.now() - lastUnlockAt < POINTER_LOCK_COOLDOWN_MS) {
    return;
  }

  try {
    const res = target.requestPointerLock?.() as unknown as Promise<void> | undefined;
    if (res && typeof res.catch === 'function') {
      res.catch(() => {
        lastUnlockAt = performance.now();
      });
    }
  } catch {
    lastUnlockAt = performance.now();
  }
}
