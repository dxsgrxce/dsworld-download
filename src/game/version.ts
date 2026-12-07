import type { GameUpdateMailItem } from './types';

/**
 * Централизованная версия игры DSWorld.
 * Повышайте версию при каждом обновлении геймплея, ИИ, оптимизации или интерфейса.
 */
export const GAME_VERSION = 'demo 0.31-7.26dc';

export type ClientDeviceTarget = 'windows' | 'android' | 'ios' | 'web';

export interface ClientDeviceUpdateInfo {
  target: ClientDeviceTarget;
  label: string;
  actionLabel: string;
  downloadUrl: string | null;
}

export function detectClientDeviceUpdateInfo(): ClientDeviceUpdateInfo {
  if (typeof navigator === 'undefined') {
    return {
      target: 'web',
      label: 'Браузерная версия',
      actionLabel: 'Обновить веб-версию',
      downloadUrl: null,
    };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isAndroid = /android/.test(ua);
  const isIPad =
    /ipad/.test(ua) ||
    (/macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIPad;
  const isWindows = /windows|win32|win64/.test(ua);
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true);

  if (isAndroid) {
    return {
      target: 'android',
      label: isStandalonePwa ? 'Android (PWA / APK)' : 'Android (APK / Смартфон)',
      actionLabel: 'Обновить на Android (APK)',
      downloadUrl: '/api/download-android',
    };
  }
  if (isWindows && !isStandalonePwa) {
    return {
      target: 'windows',
      label: 'ПК (Windows EXE-лаунчер)',
      actionLabel: 'Обновить версию для ПК',
      downloadUrl: '/api/download-desktop',
    };
  }
  if (isIOS) {
    return {
      target: 'ios',
      label: isStandalonePwa ? 'iOS (PWA-приложение)' : 'iOS (iPhone / iPad)',
      actionLabel: 'Установить / Скачать для iOS',
      downloadUrl: '/api/download-ios',
    };
  }
  return {
    target: 'web',
    label: isStandalonePwa ? 'Установленное приложение (PWA)' : 'ПК / Браузер',
    actionLabel: isStandalonePwa ? 'Обновить приложение' : 'Обновить и скачать сборку',
    downloadUrl: isWindows ? '/api/download-desktop' : null,
  };
}

export const GAME_UPDATE_FEED: GameUpdateMailItem[] = [
  {
    id: 'upd_demo_0_31_7_26dc',
    version: 'demo 0.31-7.26dc',
    title: 'Принудительное HTTPS-шифрование, фикс iOS/Android ярлыка и входа',
    dateLabel: 'Актуальная версия',
    highlights: [
      'Убрано предупреждение «Не защищено» на публичных адресах: включены обязательный HTTPS-редирект, HSTS (Strict-Transport-Security), апгрейд смешанного контента (HTTPS/WSS) и поддержка TLS для LAN-сервера.',
      'Исправлен запуск игры с мобильного ярлыка и при входе на сайт: классический Service Worker без ошибок импорта модулей, принудительная очистка устаревшего кэша и самовосстановление при сбое загрузки чанков.',
      'Исправлен WebClip-профиль iOS (.mobileconfig) для Safari (прямая выдача без блокировки и сохранение полноэкранного режима) и добавлена поддержка всех ориентаций в PWA-манифесте для Android/iOS.',
      'Повышена стабильность старта на телефонах: защита WebGL при перевороте экрана или ограничениях GPU, безопасная инициализация AudioContext и подсказки при открытии из встроенных браузеров мессенджеров.',
      'Обновлены все архивы для скачивания (ПК, Android, iOS, Python) под версию demo 0.31-7.26dc.',
    ],
  },
  {
    id: 'upd_demo_0_31_6_26dc',
    version: 'demo 0.31-6.26DC',
    title: 'Сайт загрузки без cookie, урон кактуса мобам и плавная пустыня',
    dateLabel: 'Предыдущее обновление',
    highlights: [
      'Открыт отдельный сайт загрузки DSWorld (/download) для Windows ПК, Android, iOS и Python — работает полностью без файлов cookie и не блокируется защитой Safari / браузеров.',
      'Кнопки быстрого перехода на сайт загрузки добавлены во все разделы главного меню: Одиночная игра, Сетевая и Настройки.',
      'Исправлена совместимость с iOS Safari и строгими настройками конфиденциальности: клиент больше не зависит от cookie при запуске и загрузке сборок, обновлены архивы для скачивания.',
      'Кактус теперь наносит контактный урон мобам (1 HP каждые 0.6 сек с отталкиванием и реакцией избегания), как и игроку.',
      'Исправлена генерация границ пустыни: убраны резкие вертикальные срезы и обрывы рядом с пустошами, прудами и реками.',
    ],
  },
  {
    id: 'upd_demo_0_31_5_26dc',
    version: 'demo 0.31-5.26dc',
    title: 'Защита iOS, новая модель лисы, замах копьём, снег и команды',
    dateLabel: 'Предыдущее обновление',
    highlights: [
      'Оптимизация под политику безопасности и cookie iOS/Safari (Storage Access API, SameSite=None/Partitioned, фолбэк входа Google через редирект и обновлённый WKWebView для iOS).',
      'Полностью переработанная 3D-модель лисы: рыжая шерсть, чёрные ушки, пушистый хвост с белым кончиком и более короткие лапки.',
      'Новая механика копья: зажмите ПКМ (или доп. кнопку на телефоне) для замаха 2–3 сек в зависимости от материала копья — урон возрастает до 2×.',
      'Слой снега больше не работает как полный блок: не поднимает постройки и заменяется при установке блоков и станков.',
      'Все недостающие блоки добавлены в Креатив, а также новые команды: -give me/all/<ник> <блок>, -damage me/mobs/all/<ник> <урон> и -summon <моб> [кол-во].',
    ],
  },
  {
    id: 'upd_demo_0_31_4_26dc',
    version: 'demo 0.31-4.26dc',
    title: 'iOS-версия, PWA-приглашения, новые звуки и смерть боссов',
    dateLabel: 'Предыдущее обновление',
    highlights: [
      'Добавлена версия для iOS (iPhone / iPad): поддержка Safari PWA, профиль быстрого запуска WebClip (.mobileconfig) и пакет Xcode WKWebView.',
      'Ссылка-приглашение в игру переводит игрока прямо в браузерную PWA-версию с кнопками запуска, установки и скачивания проекта.',
      'Разные звуки ломания и копания блоков: камень и руды, дерево и доски, земля и дёрн, песок и снег, листва и трава, стекло и лёд, металл.',
      'Уникальные голоса, звуки урона и смерти для всех животных и мобов (лисы, бурые медведи, амурские тигры, койоты, верблюды, тушканчики, скорпионы и др.).',
      'Особые 3D-анимации и фирменные звуки атак и смерти боссов: Лич, Король-Краб и Мать Гоблинов.',
    ],
  },
  {
    id: 'upd_demo_0_31_2_26dc',
    version: 'demo 0.31-2.26dc',
    title: 'Обновление меню, почты и анимаций',
    dateLabel: 'Предыдущее обновление',
    highlights: [
      'Новое меню в полупрозрачном стиле с тремя главными вкладками: Одиночная игра, Сетевая и Настройки.',
      'Вкладка Аккаунт с аватаром, часами в игре, почтой (заявки в друзья и обновления) и выдвижным списком друзей.',
      'Улучшенные реалистичные анимации игрока и мобов при ходьбе, беге, прыжках, плавании и атаках.',
      'Новая косметика: шлем викинга, шляпа мага, ушанка, капюшон, повязка на глаз, монокль, шрам, шарф, крылья, колчан и густая борода.',
    ],
  },
  {
    id: 'upd_0_31_1_26dc',
    version: '0.31-1.26dc',
    title: 'Сетевая игра, модерация и порт на смартфон',
    dateLabel: 'Архив',
    highlights: [
      'Локальная сеть, лобби до 10 игроков, ID друзей (#0000001) и маркеры на карте.',
      'Команды модерации (-kick, -ban, -banip с таймером, -unban, -complexity, -gm).',
      'Мобильное сенсорное управление и выгрузка сборок для ПК и Android.',
    ],
  },
];
