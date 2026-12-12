import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const isStandalone =
    typeof window !== 'undefined' &&
    Boolean(
      window.matchMedia?.('(display-mode: standalone)').matches ||
        window.matchMedia?.('(display-mode: fullscreen)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true,
    );

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  const isIPad =
    typeof navigator !== 'undefined' &&
    (/iPad/.test(ua) ||
      (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1));

  const isIOS =
    typeof window !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(ua) || isIPad) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(ua);

  const isIOSSafari =
    isIOS &&
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);

  const isInAppBrowser =
    typeof navigator !== 'undefined' &&
    /Telegram|WhatsApp|Instagram|FBAN|FBAV|VKClient|TikTok|Musical_ly|MicroMessenger|; wv\)/i.test(
      ua,
    );

  const isInIframe = (() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      return true;
    }
  })();

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsInstalled(true);
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt) && !isStandalone && !isInstalled,
    isStandalone: isStandalone || isInstalled,
    isIOS,
    isAndroid,
    isIPad,
    isIOSSafari,
    isInAppBrowser,
    isInIframe,
    install,
  };
}
