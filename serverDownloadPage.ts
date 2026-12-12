import type { GameUpdateMailItem } from './src/game/types';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface DownloadPortalOptions {
  isStaticExport?: boolean;
  apiBaseUrl?: string;
}

export function buildDownloadPortalHtml(
  appVersion: string,
  latestUpdate: GameUpdateMailItem,
  options?: DownloadPortalOptions,
): string {
  const safeVer = escapeHtml(appVersion);
  const verSlug = escapeHtml(appVersion.replace(/\s+/g, '-'));
  const safeTitle = escapeHtml(latestUpdate.title);
  const safeHighlights = latestUpdate.highlights
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('\n');
  const isStatic = Boolean(options?.isStaticExport);
  const apiBase = (options?.apiBaseUrl || '').replace(/\/+$/, '');
  const assetPrefix = isStatic ? './' : '/';
  const gameUrl = isStatic ? './?invite=1' : '/?invite=1';
  const gameRootUrl = isStatic ? './' : '/';
  const selfDownloadUrl = isStatic ? './download.html' : '/download';
  const pyUrl = isStatic ? `./downloads/dsworld-${verSlug}.py` : '/api/download-python';
  const mobileConfigUrl = isStatic
    ? './downloads/DSWorld-iOS.mobileconfig'
    : '/api/ios-profile.mobileconfig';
  const desktopUrl = isStatic && apiBase ? `${apiBase}/api/download-desktop` : '/api/download-desktop';
  const androidUrl = isStatic && apiBase ? `${apiBase}/api/download-android` : '/api/download-android';
  const iosZipUrl = isStatic && apiBase ? `${apiBase}/api/download-ios` : '/api/download-ios';
  const siteZipUrl = isStatic && apiBase ? `${apiBase}/api/download-site` : '/api/download-site';

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <script>
    (function () {
      try {
        var h = (window.location.hostname || '').toLowerCase();
        var isLocal =
          !h ||
          h === 'localhost' ||
          h === '127.0.0.1' ||
          h === '::1' ||
          h.endsWith('.local') ||
          /^10\./.test(h) ||
          /^192\.168\./.test(h) ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(h);
        if (window.location.protocol === 'http:' && !isLocal) {
          window.location.replace(
            'https://' +
              window.location.host +
              window.location.pathname +
              window.location.search +
              window.location.hash
          );
        }
      } catch (_e) {}
    })();
  </script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>DSWorld — Загрузка игры (${safeVer})</title>
  <meta name="description" content="Официальная страница загрузки DSWorld ${safeVer} для Windows, Android, iOS и Python. Защищено HTTPS и работает полностью без cookie." />
  <meta name="theme-color" content="#09090b" />
  <link rel="icon" type="image/png" sizes="64x64" href="${assetPrefix}favicon-64x64.png" />
  <link rel="apple-touch-icon" href="${assetPrefix}apple-touch-icon.png" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #09090b;
      --surface: #111318;
      --surface-2: #171a21;
      --border: rgba(255, 255, 255, 0.1);
      --border-strong: rgba(16, 185, 129, 0.42);
      --text: #f4f4f5;
      --muted: #a1a1aa;
      --accent: #10b981;
      --accent-hover: #34d399;
      --sky: #38bdf8;
      --amber: #f59e0b;
      --violet: #a78bfa;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      min-height: 100dvh;
      background:
        radial-gradient(1000px 520px at 50% -140px, rgba(16, 185, 129, 0.14), transparent 70%),
        var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .container {
      width: 100%;
      max-width: 1080px;
      margin: 0 auto;
      padding: 0 20px;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(9, 9, 11, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 1.2rem;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: #ffffff;
      white-space: nowrap;
    }
    .nav {
      display: flex;
      align-items: center;
      gap: 22px;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--muted);
    }
    .nav a {
      white-space: nowrap;
      transition: color 0.15s ease;
    }
    .nav a:hover { color: #ffffff; }
    .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 12px;
      background: var(--accent);
      color: #052e16;
      font-size: 0.875rem;
      font-weight: 700;
      white-space: nowrap;
      transition: background 0.15s ease, transform 0.15s ease;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 16px;
      border-radius: 12px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 0.84rem;
      font-weight: 600;
      white-space: nowrap;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .btn-secondary:hover {
      border-color: rgba(255, 255, 255, 0.28);
      background: #1e222b;
    }
    .hero {
      padding: 52px 0 34px;
      border-bottom: 1px solid var(--border);
    }
    .hero-meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.82rem;
      color: var(--accent-hover);
      font-weight: 700;
      margin-bottom: 10px;
      letter-spacing: 0.02em;
    }
    h1 {
      margin: 0;
      font-size: clamp(2rem, 4.4vw, 3.1rem);
      line-height: 1.1;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .hero-sub {
      margin: 14px 0 0;
      max-width: 680px;
      font-size: 1rem;
      color: var(--muted);
    }
    .hero-actions {
      margin-top: 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .section {
      padding: 40px 0;
    }
    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 20px;
    }
    .section-title {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      color: #ffffff;
    }
    .section-note {
      font-size: 0.86rem;
      color: var(--muted);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 18px;
    }
    .card.is-recommended {
      border-color: var(--border-strong);
      background: linear-gradient(180deg, rgba(16, 185, 129, 0.08), var(--surface) 45%);
    }
    @media (min-width: 781px) {
      .card-wide {
        grid-column: 1 / -1;
        flex-direction: row;
        align-items: center;
      }
      .card-wide .card-actions {
        flex-shrink: 0;
      }
    }
    .card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .card-kicker {
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .k-pc { color: var(--amber); }
    .k-android { color: var(--violet); }
    .k-ios { color: var(--sky); }
    .k-py { color: var(--accent-hover); }
    .card h2 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      color: #ffffff;
    }
    .card p {
      margin: 8px 0 0;
      font-size: 0.88rem;
      color: var(--muted);
    }
    .card-file {
      margin-top: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.76rem;
      color: #d4d4d8;
    }
    .card-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .card-actions-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .card-actions-row > a { flex: 1; }
    .info-panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 24px;
    }
    .steps {
      margin: 14px 0 0;
      padding-left: 20px;
      color: #d4d4d8;
      font-size: 0.92rem;
    }
    .steps li + li { margin-top: 8px; }
    .changelog-list {
      margin: 14px 0 0;
      padding-left: 20px;
      color: #d4d4d8;
      font-size: 0.92rem;
    }
    .changelog-list li + li { margin-top: 7px; }
    .footer {
      border-top: 1px solid var(--border);
      padding: 24px 0 40px;
      font-size: 0.82rem;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    @media (max-width: 780px) {
      .nav { display: none; }
      .grid { grid-template-columns: 1fr; }
      .hero { padding: 36px 0 28px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="container topbar-inner">
      <a href="${selfDownloadUrl}" class="brand" aria-label="DSWorld — Главная загрузки">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" stroke="#10b981" stroke-width="2" fill="rgba(16,185,129,0.16)" />
          <path d="M12 22V12M12 12L21 7M12 12L3 7" stroke="#34d399" stroke-width="1.6" />
        </svg>
        <span>DSWorld</span>
      </a>

      <nav class="nav" aria-label="Навигация">
        <a href="#platforms">Платформы</a>
        <a href="#ios-safe">iOS без cookie</a>
        <a href="#changelog">Обновление ${safeVer}</a>
      </nav>

      <a href="${gameUrl}" class="btn-primary">Открыть игру</a>
    </div>
  </header>

  <main class="container">
    <section class="hero">
      <div class="hero-meta">DSWORLD · СБОРКА ${safeVer} · HTTPS · ZERO-COOKIE</div>
      <h1>Загрузка DSWorld для всех устройств</h1>
      <p class="hero-sub">
        Отдельный защищённый HTTPS-портал загрузки для Windows, Android, iOS и Python. Страница и скачивание архивов не используют cookie и запускаются на телефонах и ПК без блокировок.
      </p>
      <div class="hero-actions" id="recommended-cta">
        <a href="#platforms" class="btn-primary">Выбрать платформу</a>
        <a href="${gameUrl}" class="btn-secondary">Запустить браузерную версию (PWA)</a>
      </div>
      <div id="mobile-browser-tip" class="info-panel" style="display:none;margin-top:18px;border-color:rgba(245,158,11,0.45);padding:16px 18px"></div>
    </section>

    <section class="section" id="platforms">
      <div class="section-head">
        <h2 class="section-title">Доступные версии для скачивания</h2>
        <span class="section-note">Все архивы собраны из актуального релиза ${safeVer}</span>
      </div>

      <div class="grid">
        <article class="card" id="card-windows">
          <div>
            <div class="card-kicker k-pc">Windows / macOS / Linux</div>
            <h2>Версия для ПК (EXE и LAN-сервер)</h2>
            <p>
              Автономный пакет с лаунчером DSWorld.exe (.NET), сборкой Electron и встроенным сервером для игры по локальной сети без браузера.
            </p>
            <div class="card-file">DSWorld-${verSlug}-PC.zip</div>
          </div>
          <div class="card-actions">
            <a href="${desktopUrl}" class="btn-primary">Скачать ПК-сборку (.zip)</a>
          </div>
        </article>

        <article class="card" id="card-android">
          <div>
            <div class="card-kicker k-android">Android 7.0+</div>
            <h2>Android (.apk и PWA-установка)</h2>
            <p id="android-desc">
              Прямой установочный файл <strong>DSWorld.apk</strong> (без .zip архивов) либо мгновенная установка как отдельное приложение через Chrome. Для ПК доступен Gradle-проект сборки APK.
            </p>
            <div class="card-file" id="android-file">DSWorld-${verSlug}.apk · PWA</div>
          </div>
          <div class="card-actions">
            <a href="${androidUrl}" id="android-primary-btn" class="btn-primary">Установить / Скачать (.apk)</a>
            <a href="${gameUrl}" class="btn-secondary">Установить через Chrome (без .zip)</a>
          </div>
        </article>

        <article class="card" id="card-ios">
          <div>
            <div class="card-kicker k-ios">iPhone и iPad (iOS)</div>
            <h2>Версия для iOS (.ipa и WebClip)</h2>
            <p id="ios-desc">
              Прямая установка для iPhone/iPad без .zip архивов: установочный пакет <strong>DSWorld.ipa</strong> (при наличии) или профиль WebClip (.mobileconfig) + Safari PWA. Для Mac доступен Xcode-проект.
            </p>
            <div class="card-file" id="ios-file">DSWorld-${verSlug}.ipa · DSWorld-iOS.mobileconfig</div>
          </div>
          <div class="card-actions">
            <a href="${mobileConfigUrl}" id="ios-primary-btn" class="btn-primary">Установить на iPhone (.mobileconfig)</a>
            <div class="card-actions-row">
              <a href="${iosZipUrl}" id="ios-secondary-btn" class="btn-secondary">Скачать .ipa / Xcode</a>
              <a href="${gameUrl}" class="btn-secondary">Открыть в Safari (PWA)</a>
            </div>
          </div>
        </article>

        <article class="card" id="card-python">
          <div>
            <div class="card-kicker k-py">Python 3 + Ursina Engine</div>
            <h2>Python-ядро (dsworld.py)</h2>
            <p>
              Автономный Python-скрипт игрового ядра для локального запуска и экспериментов через <code>pip install ursina</code>.
            </p>
            <div class="card-file">dsworld-${verSlug}.py</div>
          </div>
          <div class="card-actions">
            <a href="${pyUrl}" class="btn-secondary">Скачать скрипт (.py)</a>
          </div>
        </article>

        <article class="card card-wide" id="card-site">
          <div>
            <div class="card-kicker" style="color:#34d399">HTML / CSS / JS / Node.js</div>
            <h2>Файлы сайта (хостинг и исходники)</h2>
            <p>
              Готовая статическая сборка сайта (<code>static-site/</code> для GitHub Pages, Netlify, Vercel) и полный исходный код проекта (<code>source/</code>).
            </p>
            <div class="card-file">DSWorld-${verSlug}-Site-Files.zip</div>
          </div>
          <div class="card-actions">
            <a href="${siteZipUrl}" class="btn-primary">Скачать файлы сайта (.zip)</a>
          </div>
        </article>
      </div>
    </section>

    <section class="section" id="ios-safe">
      <div class="info-panel">
        <h2 class="section-title">Работа без cookie на iOS и в защищённых браузерах</h2>
        <p class="section-note" style="margin-top:8px">
          Эта страница загрузки, все API скачивания и профиль iOS WebClip не передают и не проверяют cookie. Если iPhone/iPad блокирует встроенное окно предпросмотра:
        </p>
        <ol class="steps">
          <li>Нажмите <strong>«Установить профиль iOS (.mobileconfig)»</strong> выше и подтвердите установку в Настройках iOS («Профиль загружен»).</li>
          <li>Либо откройте прямую ссылку <strong>«Открыть в Safari (PWA)»</strong> и выберите <strong>«Поделиться» -> «На экран “Домой”»</strong>.</li>
          <li>Для сборки нативного приложения без браузера используйте <strong>Xcode (.zip)</strong> с уже вшитым оффлайн-бандлом <code>WebBundle</code>.</li>
        </ol>
      </div>
    </section>

    <section class="section" id="changelog">
      <div class="info-panel">
        <div class="section-head" style="margin-bottom:8px">
          <h2 class="section-title">Что нового в ${safeVer}</h2>
          <span class="section-note">${safeTitle}</span>
        </div>
        <ul class="changelog-list">
          ${safeHighlights}
        </ul>
      </div>
    </section>
  </main>

  <footer class="container footer">
    <span>DSWorld · ${safeVer} · by disgrace</span>
    <span>HTTPS Zero-Cookie Delivery · <a href="${gameRootUrl}" style="color:#34d399">Перейти в игру</a></span>
  </footer>

  <script>
    (function () {
      var ua = (navigator.userAgent || '').toLowerCase();
      var isIPad = /ipad/.test(ua) || (/macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
      var isIOS = /iphone|ipad|ipod/.test(ua) || isIPad;
      var isAndroid = /android/.test(ua);
      var isWindows = /windows|win32|win64/.test(ua);
      var isInApp = /telegram|whatsapp|instagram|fban|fbav|vkclient|tiktok|musical_ly|micromessenger|; wv\)/i.test(ua);
      var isIOSSafari = isIOS && /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
      var ctaBox = document.getElementById('recommended-cta');
      var androidBtn = document.getElementById('android-primary-btn');
      var androidFile = document.getElementById('android-file');
      var iosBtn = document.getElementById('ios-primary-btn');
      var iosSecBtn = document.getElementById('ios-secondary-btn');
      var iosFile = document.getElementById('ios-file');
      var statusEndpoint = '${isStatic && apiBase ? `${apiBase}/api/download-status` : '/api/download-status'}';
      var targetCard = null;
      var primaryHref = '#platforms';
      var primaryLabel = 'Выбрать платформу';

      function applyRecommendation(hasApk, hasIpa) {
        if (androidBtn) {
          if (hasApk) {
            androidBtn.href = '${androidUrl}';
            androidBtn.textContent = 'Скачать DSWorld.apk';
            if (androidFile) androidFile.textContent = 'DSWorld-${verSlug}.apk';
          } else if (isAndroid) {
            androidBtn.href = '${gameUrl}';
            androidBtn.textContent = 'Установить на телефон (без .zip)';
            if (androidFile) androidFile.textContent = 'Прямая установка PWA в Chrome (без .zip)';
          } else {
            androidBtn.href = '${androidUrl}?format=zip';
            androidBtn.textContent = 'Android-проект (.zip для ПК)';
            if (androidFile) androidFile.textContent = 'DSWorld-${verSlug}-Android-Project.zip';
          }
        }
        if (iosBtn) {
          if (hasIpa) {
            iosBtn.href = '${iosZipUrl}';
            iosBtn.textContent = 'Скачать DSWorld.ipa';
            if (iosFile) iosFile.textContent = 'DSWorld-${verSlug}.ipa · DSWorld-iOS.mobileconfig';
          } else {
            iosBtn.href = '${mobileConfigUrl}';
            iosBtn.textContent = 'Установить на iPhone (.mobileconfig)';
          }
        }
        if (iosSecBtn) {
          iosSecBtn.href = hasIpa ? '${iosZipUrl}' : '${iosZipUrl}' + (isIOS ? '' : '?format=zip');
          iosSecBtn.textContent = hasIpa ? 'Скачать (.ipa)' : isIOS ? 'Профиль iOS' : 'Xcode-проект (.zip)';
        }

        if (isIOS) {
          targetCard = document.getElementById('card-ios');
          primaryHref = hasIpa ? '${iosZipUrl}' : '${mobileConfigUrl}';
          primaryLabel = hasIpa ? 'Скачать DSWorld.ipa' : 'Установить ярлык iOS (.mobileconfig)';
        } else if (isAndroid) {
          targetCard = document.getElementById('card-android');
          primaryHref = hasApk ? '${androidUrl}' : '${gameUrl}';
          primaryLabel = hasApk ? 'Скачать DSWorld.apk' : 'Установить игру на Android (без .zip)';
        } else if (isWindows) {
          targetCard = document.getElementById('card-windows');
          primaryHref = '${desktopUrl}';
          primaryLabel = 'Скачать для Windows (.zip)';
        }
        if (targetCard) targetCard.classList.add('is-recommended');
        if (ctaBox && primaryHref !== '#platforms') {
          ctaBox.innerHTML =
            '<a href="' + primaryHref + '" class="btn-primary">' + primaryLabel + '</a>' +
            '<a href="#platforms" class="btn-secondary">Все платформы</a>' +
            '<a href="${gameRootUrl}" class="btn-secondary">Играть в браузере</a>';
        }
      }

      applyRecommendation(false, false);
      try {
        fetch(statusEndpoint, { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (st) {
            if (st) applyRecommendation(Boolean(st.hasApk), Boolean(st.hasIpa));
          })
          .catch(function () {});
      } catch (_e) {}

      var tipBox = document.getElementById('mobile-browser-tip');
      if (tipBox && (isInApp || (isIOS && !isIOSSafari))) {
        tipBox.style.display = 'block';
        var reason = isInApp
          ? 'Вы открыли ссылку во встроенном браузере мессенджера — в нём установка ярлыка и профилей iOS часто блокируется.'
          : 'На iPhone / iPad ярлык и профиль .mobileconfig устанавливаются только через стандартный браузер Safari.';
        var targetBrowser = isIOS ? 'Safari' : 'Chrome';
        tipBox.innerHTML =
          '<div style="font-size:0.88rem;font-weight:700;color:#fbbf24;margin-bottom:6px">Откройте сайт в ' + targetBrowser + '</div>' +
          '<div style="font-size:0.84rem;color:#d4d4d8;margin-bottom:10px">' + reason + '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
          '<button type="button" id="copy-safe-url-btn" class="btn-secondary" style="cursor:pointer;border:1px solid rgba(56,189,248,0.45);color:#7dd3fc">Скопировать HTTPS-ссылку для ' + targetBrowser + '</button>' +
          '<span id="copy-safe-status" style="font-size:0.8rem;color:#34d399"></span>' +
          '</div>';
        var copyBtn = document.getElementById('copy-safe-url-btn');
        if (copyBtn) {
          copyBtn.addEventListener('click', function () {
            var cleanUrl = window.location.origin + '/';
            var done = function () {
              var st = document.getElementById('copy-safe-status');
              if (st) st.textContent = 'Ссылка скопирована — вставьте её в ' + targetBrowser;
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(cleanUrl).then(done).catch(function () {
                var ta = document.createElement('textarea');
                ta.value = cleanUrl;
                document.body.appendChild(ta);
                ta.select();
                try { document.execCommand('copy'); done(); } catch (_e) {}
                document.body.removeChild(ta);
              });
            }
          });
        }
      }
    })();
  </script>
</body>
</html>`;
}
