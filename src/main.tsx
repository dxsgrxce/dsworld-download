import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const RECOVERY_STAMP_KEY = 'dsworld_chunk_recover_ts';

async function recoverFromBrokenCache(): Promise<void> {
  try {
    const prev = Number(sessionStorage.getItem(RECOVERY_STAMP_KEY) || '0');
    const now = Date.now();
    if (now - prev < 15_000) return;
    sessionStorage.setItem(RECOVERY_STAMP_KEY, String(now));
  } catch {
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore cleanup failures
  }
  window.location.reload();
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void recoverFromBrokenCache();
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reasonText =
      event.reason instanceof Error
        ? event.reason.message
        : typeof event.reason === 'string'
          ? event.reason
          : '';
    if (
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(
        reasonText,
      )
    ) {
      void recoverFromBrokenCache();
    }
  });

  try {
    registerSW({
      immediate: true,
      onRegisterError: () => {
        // Ignore SW errors in restricted iOS WebView / private browsing contexts
      },
    });
  } catch {
    // Ignore SW errors in restricted iOS WebView / private browsing contexts
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
