import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MonitorDown,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
  onDownloadIOS?: () => void;
}

function getPreferredInstallUrl(): string {
  if (typeof window === 'undefined') return 'https://localhost:3000/';
  const cleanOrigin = window.location.origin;
  return `${cleanOrigin}/`;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
  onDownloadIOS,
}) => {
  const {
    isInstallable,
    isStandalone,
    isIOS,
    isAndroid,
    isIOSSafari,
    isInAppBrowser,
    isInIframe,
    install,
  } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isStandalone) return null;

  const handleInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowInstructions(true);
      }
    } else {
      setShowInstructions(true);
    }
  };

  const handleCopySafeUrl = async () => {
    const url = getPreferredInstallUrl();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('clipboard unavailable');
      }
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        return;
      }
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        title={isIOS ? 'Установить DSWorld на iPhone / iPad' : 'Установить DSWorld (PWA)'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition-colors cursor-pointer ${
          compact
            ? 'px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-200 text-xs font-semibold'
            : 'px-3.5 py-2.5 bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-zinc-950 text-xs font-bold'
        } ${className}`}
      >
        {isIOS || isAndroid ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <MonitorDown className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isIOS ? 'На iPhone / iPad' : 'Установить ярлык (PWA)'}</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-zinc-950/85 p-4"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/15 p-5 shadow-2xl flex flex-col gap-3.5 text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {isIOS
                    ? 'Установка DSWorld на iPhone / iPad'
                    : isAndroid
                      ? 'Установка ярлыка DSWorld на Android'
                      : 'Установка DSWorld (PWA)'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isInAppBrowser
                    ? `Во встроенном браузере мессенджера ярлык может не создаваться. Скопируйте ссылку и откройте её в ${isIOS ? 'Safari' : 'Chrome'}.`
                    : isInIframe
                      ? 'В окне предпросмотра браузер ограничивает установку ярлыка. Откройте игру напрямую в отдельной вкладке по HTTPS.'
                      : isIOS
                        ? isIOSSafari
                          ? 'В Safari нажмите «Поделиться» и выберите «На экран “Домой”», или установите готовый iOS WebClip-профиль.'
                          : 'На iPhone и iPad ярлыки и профиль устанавливаются только через стандартный Safari.'
                        : isAndroid
                          ? 'Откройте меню браузера (⋮) и нажмите «Установить приложение» или «Добавить на гл. экран».'
                          : 'Нажмите значок установки приложения в адресной строке браузера.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS && (
              <>
                <ol className="text-xs text-zinc-300 space-y-2 rounded-xl bg-zinc-950/70 border border-white/10 p-3.5 list-decimal pl-7">
                  <li>
                    Откройте эту страницу напрямую в <strong>Safari</strong> (по HTTPS, не во встроенном окне мессенджера).
                  </li>
                  <li className="flex items-center gap-1.5 flex-wrap">
                    <span>Нажмите кнопку</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 border border-white/10 text-sky-300 font-semibold">
                      <Share className="w-3 h-3" /> Поделиться
                    </span>
                    <span>на панели Safari.</span>
                  </li>
                  <li>
                    Выберите пункт <strong>«На экран “Домой”»</strong> и нажмите <strong>«Добавить»</strong> — ярлык запустит игру на весь экран без cookie.
                  </li>
                </ol>
                <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/30 p-3 text-[11px] text-emerald-100/90 leading-relaxed">
                  <strong>Без cookie и с HTTPS:</strong>{' '}
                  если профиль <code>.mobileconfig</code> скачался в «Файлы», нажмите на него и подтвердите установку в «Настройках -&gt; Профиль загружен».
                </div>
              </>
            )}

            {isAndroid && !isIOS && (
              <ol className="text-xs text-zinc-300 space-y-2 rounded-xl bg-zinc-950/70 border border-white/10 p-3.5 list-decimal pl-7">
                <li>
                  Убедитесь, что страница открыта в <strong>Google Chrome</strong>, <strong>Samsung Internet</strong> или <strong>Edge</strong> (не внутри Telegram/VK).
                </li>
                <li>
                  Нажмите на три точки <strong>(⋮)</strong> в углу экрана.
                </li>
                <li>
                  Выберите <strong>«Добавить на гл. экран»</strong> или <strong>«Установить приложение»</strong>.
                </li>
              </ol>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {(isInAppBrowser || isInIframe || isAndroid || (isIOS && !isIOSSafari)) && (
                <button
                  type="button"
                  onClick={() => void handleCopySafeUrl()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-zinc-100 text-xs font-semibold cursor-pointer"
                >
                  {copiedUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-sky-300" />
                  )}
                  <span>{copiedUrl ? 'Ссылка скопирована' : `Скопировать для ${isIOS ? 'Safari' : 'Chrome'}`}</span>
                </button>
              )}
              {(isInIframe || isIOS || isAndroid) && (
                <a
                  href="/download"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowInstructions(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Сайт загрузки (HTTPS)</span>
                </a>
              )}
              {isIOS && isIOSSafari && (
                <a
                  href="/api/ios-profile.mobileconfig"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 text-xs font-semibold"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>iOS WebClip профиль</span>
                </a>
              )}
              {isIOS && onDownloadIOS && (
                <button
                  type="button"
                  onClick={() => {
                    setShowInstructions(false);
                    onDownloadIOS();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Скачать iOS-проект</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
