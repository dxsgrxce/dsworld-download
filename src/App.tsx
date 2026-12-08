import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import {
  ArmorSlotType,
  BlockId,
  BookData,
  BossHudInfo,
  CameraViewMode,
  ChatMessage,
  ChestState,
  CraftQueueItem,
  DebugInfo,
  DirectChatMessage,
  FriendEntry,
  FriendRequestEntry,
  FurnaceState,
  GameMode,
  GameSettings,
  GraphicsQuality,
  GrinderState,
  HitMarkerInfo,
  InventorySlot,
  ItemId,
  ITEM_MOD_LABELS,
  LobbyPlayerInfo,
  LobbySettings,
  LobbySummary,
  LobbyWorldSyncPayload,
  MapMarker,
  MobType,
  PlacedBuildingInfo,
  PlacedStationInfo,
  PlayerAppearance,
  PlayerState,
  ProspectorTraderState,
  Recipe,
  RecipeIngredient,
  RemotePlayerState,
  TamedCamelState,
  TargetInfo,
  ToastNotification,
  TotemState,
  UserAccountInfo,
  WorldDifficulty,
  WorldMeta,
  WorldSaveSnapshot,
} from './game/types';
import {
  getCachedAccountCode,
  getOrCreateDeviceIdentityKey,
  getSavedLanServerUrl,
  LanConnectionStatusReason,
  LanInfoResponse,
  LanMultiplayerClient,
  MultiplayerServerEvent,
  normalizeServerHttpUrl,
  saveLanServerUrl,
} from './game/multiplayer';
import { WifiMultiplayerClient } from './game/wifiMultiplayer';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  BUILDING_OPTIONS,
  ITEMS,
  SmithingRecipe,
  createItemSlot,
  getArmorThermalBounds,
  getModRequirementForItem,
  matchesRecipeIngredient,
} from './game/items';
import { soundEngine } from './game/audio';
import { MOB_TEMPERAMENT } from './game/mobs';
import { downloadPythonScript } from './game/pythonExport';
import { detectClientDeviceUpdateInfo, GAME_VERSION } from './game/version';
import {
  safeExitPointerLock,
  safeRequestPointerLock,
} from './game/pointerLock';
import {
  deleteCloudWorld,
  deleteLocalWorldSnapshot,
  fetchCloudWorlds,
  loadLocalAppearance,
  loadLocalWorldSnapshot,
  loadOrCreateCloudProfile,
  mapFirebaseUser,
  registerWithEmailAccount,
  reloadCurrentFirebaseUser,
  resendVerificationEmail,
  saveCloudAppearance,
  saveCloudPlaytime,
  saveCloudPrivacy,
  saveLocalAppearance,
  saveLocalWorldSnapshot,
  saveWorldToCloud,
  signInWithEmailAccount,
  signInWithGoogleAccount,
  consumeGoogleRedirectResult,
  signOutAccount,
  updateCloudAccountEmail,
  updateCloudProfileName,
} from './game/cloudSync';
import {
  BuildingSyncBridge,
  CamelSyncBridge,
  ChestSyncBridge,
  DropBridge,
  GameCanvas,
  GameEngineCallbacks,
  MultiplayerSyncBridge,
  SignSyncBridge,
  TotemVisualBridge,
  TraderSyncBridge,
  WorldControlBridge,
  WorldSaveBridge,
} from './components/GameCanvas';
import { HudOverlay } from './components/HudOverlay';
import { ChatOverlay } from './components/ChatOverlay';
import { CraftingMenu } from './components/CraftingMenu';
import { FurnaceModal } from './components/FurnaceModal';
import { ChestModal } from './components/ChestModal';
import { GrinderModal } from './components/GrinderModal';
import { SignModal } from './components/SignModal';
import { BookModal } from './components/BookModal';
import { RepairArmorTarget, SmithingModal } from './components/SmithingModal';
import { TraderModal } from './components/TraderModal';
import { AltarModal } from './components/AltarModal';
import { TotemModal } from './components/TotemModal';
import { CamelModal } from './components/CamelModal';
import {
  BuildWheelOverlay,
  UpgradeBuildingModal,
} from './components/BuildWheelOverlay';
import { MainMenu } from './components/MainMenu';
import { WorldMapModal } from './components/WorldMapModal';
import { TouchControlsOverlay } from './components/TouchControlsOverlay';
import {
  DEFAULT_MOBILE_CONTROLS,
  DEFAULT_PC_CONTROLS,
  DEFAULT_PC_KEYBINDINGS,
  MobileTouchInputState,
  createEmptyMobileTouchInput,
  formatKeyCodeLabel,
  resetMobileTouchInput,
  resolveIsMobileControls,
} from './game/controls';

const BASE_INVENTORY_SIZE = 18;
const MAX_INVENTORY_SIZE = 36;
const MAX_LEVEL = 100;
const SETTINGS_STORAGE_KEY = 'dsworld_settings_v1';
const WORLDS_STORAGE_KEY = 'dsworld_worlds_v1';
const PROFILE_PREFS_STORAGE_KEY = 'dsworld_profile_prefs_v1';
const PLAYTIME_STORAGE_KEY = 'dsworld_playtime_v1';
const APPLIED_UPDATES_STORAGE_KEY = 'dsworld_applied_updates_v1';

interface ProfilePrefs {
  displayName: string;
  email: string;
}

function loadProfilePrefs(): ProfilePrefs {
  try {
    const raw = localStorage.getItem(PROFILE_PREFS_STORAGE_KEY);
    if (!raw) return { displayName: 'Игрок', email: '' };
    const parsed = JSON.parse(raw) as Partial<ProfilePrefs>;
    return {
      displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim() ? parsed.displayName.trim().slice(0, 32) : 'Игрок',
      email: typeof parsed.email === 'string' ? parsed.email.trim().slice(0, 120) : '',
    };
  } catch {
    return { displayName: 'Игрок', email: '' };
  }
}

function loadPlaytimeSeconds(): number {
  try {
    const raw = localStorage.getItem(PLAYTIME_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

const ITEM_ENGLISH_ALIASES: Record<string, ItemId> = {
  snow: ItemId.SnowBlock,
  snow_sheet: ItemId.SnowLayer,
  coal_ore: ItemId.CoalOreBlock,
  coalore: ItemId.CoalOreBlock,
  sulfur_ore: ItemId.SulfurOreBlock,
  sulfurore: ItemId.SulfurOreBlock,
  brick: ItemId.DriedBrick,
  bricks: ItemId.DriedBrick,
  brick_block: ItemId.BrickWall,
  wood: ItemId.WoodLog,
  log: ItemId.WoodLog,
  stick: ItemId.Sticks,
  plank: ItemId.Planks,
  berry: ItemId.WildBerries,
  berries: ItemId.WildBerries,
  moss: ItemId.CaveMoss,
  claw: ItemId.CrabAltarClaw,
  skull: ItemId.BedSkull,
  earrings: ItemId.SeaEarrings,
  tentacle: ItemId.OctopusTentacle,
};

function resolveItemIdByEnglishName(rawQuery: string): ItemId | null {
  const snake = rawQuery
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  if (!snake) return null;
  const compact = snake.replace(/_/g, '');

  if (snake in ITEM_ENGLISH_ALIASES) return ITEM_ENGLISH_ALIASES[snake];
  if (compact in ITEM_ENGLISH_ALIASES) return ITEM_ENGLISH_ALIASES[compact];

  for (const [enumKey, val] of Object.entries(ItemId)) {
    const valLow = val.toLowerCase();
    const keyLow = enumKey.toLowerCase();
    if (snake === valLow || snake === keyLow || compact === valLow.replace(/_/g, '')) {
      return val;
    }
  }

  for (const [blockKey, blockVal] of Object.entries(BlockId)) {
    if (typeof blockVal !== 'number') continue;
    const bKeyLow = blockKey.toLowerCase();
    if (compact === bKeyLow) {
      for (const def of Object.values(ITEMS)) {
        if (def.placeBlock === blockVal) return def.id;
      }
    }
  }
  return null;
}

const MOB_ALIASES: Record<string, MobType> = {
  tiger: 'amur_tiger',
  scorpion: 'black_scorpion',
  crab_boss: 'king_crab',
  mother: 'goblin_mother',
  skeleton: 'skeleton_guard',
  archer: 'skeleton_archer',
  spider: 'cave_spider',
  angler: 'anglerfish',
  goblin: 'goblin_peasant',
  prospector: 'prospector_goblin',
  clam: 'giant_clam',
  mollusk: 'giant_clam',
  octopus: 'giant_octopus',
  octopus_boss: 'giant_octopus',
  baby: 'baby_octopus',
  knight: 'knight_octopus',
};

function resolveMobTypeByName(rawQuery: string): MobType | null {
  const snake = rawQuery
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  if (!snake) return null;
  const compact = snake.replace(/_/g, '');

  if (snake in MOB_TEMPERAMENT) return snake as MobType;
  if (snake in MOB_ALIASES) return MOB_ALIASES[snake];
  if (compact in MOB_ALIASES) return MOB_ALIASES[compact];

  for (const mobKey of Object.keys(MOB_TEMPERAMENT)) {
    if (compact === mobKey.replace(/_/g, '')) {
      return mobKey as MobType;
    }
  }
  return null;
}


function loadAppliedUpdateVersions(): string[] {
  try {
    const raw = localStorage.getItem(APPLIED_UPDATES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function getXpForNextLevel(level: number): number {
  return level >= MAX_LEVEL ? 0 : level * 10;
}

function getCritChanceForLevel(level: number): number {
  return Number((0.05 + Math.max(0, level - 1) * 0.0025).toFixed(4));
}

const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'medium',
  renderDistance: 5,
  shadowQuality: 'low',
  renderScale: 'auto',
  weatherEffects: true,
  torchLightLimit: 3,
  fov: 72,
  mouseSensitivity: 1.0,
  muted: false,
  sfxVolume: 0.85,
  musicEnabled: true,
  musicVolume: 0.55,
  menuMusicEnabled: true,
  musicSwitchMinutes: 2,
  ambientEnabled: true,
  ambientVolume: 0.65,
  autoSaveEnabled: true,
  autoSaveIntervalMinutes: 5,
  dominantHand: 'right',
  isPrivateAccount: false,
  animationStyle: 'new',
  pcControls: {
    ...DEFAULT_PC_CONTROLS,
    keybindings: { ...DEFAULT_PC_KEYBINDINGS },
  },
  mobileControls: { ...DEFAULT_MOBILE_CONTROLS },
};

function extractLobbyCodeAndOrigin(raw: string): { code: string; serverOrigin: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { code: '', serverOrigin: null };
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('lobby=')) {
    try {
      const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
      const codeParam = parsed.searchParams.get('lobby');
      if (codeParam) {
        const cleanCode = codeParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        const serverOrigin = /^https?:\/\//i.test(trimmed) ? parsed.origin : null;
        return { code: cleanCode, serverOrigin };
      }
    } catch {
      // fallback below
    }
    const match = /[?&]lobby=([a-zA-Z0-9]{4,10})/i.exec(trimmed);
    if (match) {
      return { code: match[1].toUpperCase(), serverOrigin: null };
    }
  }
  return {
    code: trimmed.replace(/^#/, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
    serverOrigin: null,
  };
}

function createQualityPreset(preset: GraphicsQuality): Partial<GameSettings> {
  if (preset === 'low') {
    return {
      graphicsQuality: 'low',
      renderDistance: 4,
      shadowQuality: 'off',
      renderScale: '0.75',
      weatherEffects: false,
      torchLightLimit: 2,
    };
  }
  if (preset === 'high') {
    return {
      graphicsQuality: 'high',
      renderDistance: 7,
      shadowQuality: 'high',
      renderScale: 'auto',
      weatherEffects: true,
      torchLightLimit: 5,
    };
  }
  return {
    graphicsQuality: 'medium',
    renderDistance: 5,
    shadowQuality: 'low',
    renderScale: 'auto',
    weatherEffects: true,
    torchLightLimit: 3,
  };
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const savedKb = { ...(parsed?.pcControls?.keybindings ?? {}) };
    const hasSavedInteract = typeof savedKb.interact === 'string' && savedKb.interact.length > 0;
    const migratedInventory =
      !hasSavedInteract && savedKb.inventory === 'KeyE'
        ? DEFAULT_PC_KEYBINDINGS.inventory
        : savedKb.inventory;
    if (!parsed?.pcControls?.keybindsMigratedV2) {
      if (savedKb.crouch === 'KeyC') savedKb.crouch = 'ControlLeft';
      if (savedKb.fly === 'KeyV') savedKb.fly = 'KeyG';
      if (savedKb.swapOffhand === 'KeyX') savedKb.swapOffhand = 'KeyF';
    }
    const musicSwitchMinutes =
      parsed?.musicSwitchMinutes === 1 || parsed?.musicSwitchMinutes === 2 || parsed?.musicSwitchMinutes === 5
        ? parsed.musicSwitchMinutes
        : 2;
    const autoSaveIntervalMinutes =
      parsed?.autoSaveIntervalMinutes === 2 ||
      parsed?.autoSaveIntervalMinutes === 5 ||
      parsed?.autoSaveIntervalMinutes === 10
        ? parsed.autoSaveIntervalMinutes
        : 5;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      musicSwitchMinutes,
      autoSaveEnabled: typeof parsed?.autoSaveEnabled === 'boolean' ? parsed.autoSaveEnabled : true,
      autoSaveIntervalMinutes,
      dominantHand: parsed?.dominantHand === 'left' ? 'left' : 'right',
      isPrivateAccount: Boolean(parsed?.isPrivateAccount),
      animationStyle: parsed?.animationStyle === 'old' ? 'old' : 'new',
      pcControls: {
        ...DEFAULT_PC_CONTROLS,
        ...(parsed?.pcControls ?? {}),
        keybindsMigratedV2: true,
        keybindings: {
          ...DEFAULT_PC_KEYBINDINGS,
          ...savedKb,
          ...(migratedInventory ? { inventory: migratedInventory } : {}),
        },
      },
      mobileControls: {
        ...DEFAULT_MOBILE_CONTROLS,
        ...(parsed?.mobileControls ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function createDefaultWorld(): WorldMeta {
  const seed = Math.floor(100000 + Math.random() * 899999);
  const now = Date.now();
  return {
    id: `w_${now}_${seed}`,
    name: 'Лесной край',
    seed,
    gameMode: 'survival',
    difficulty: 'normal',
    createdAt: now,
    lastPlayedAt: now,
  };
}

function loadWorlds(): WorldMeta[] {
  try {
    const raw = localStorage.getItem(WORLDS_STORAGE_KEY);
    if (!raw) return [createDefaultWorld()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return [createDefaultWorld()];
  } catch {
    return [createDefaultWorld()];
  }
}

function createInitialInventory(): (InventorySlot | null)[] {
  const arr: (InventorySlot | null)[] = Array.from(
    { length: MAX_INVENTORY_SIZE },
    () => null,
  );
  arr[0] = createItemSlot(ItemId.PointedStick, 1);
  return arr;
}

function translateFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Неверный email или пароль.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Аккаунт с таким email уже существует.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Пароль слишком простой (минимум 6 символов).';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Некорректный формат электронной почты.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Слишком много попыток. Попробуйте позже.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Окно входа Google было закрыто.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Вход по email/паролю не включён в настройках Firebase Console.';
  }
  return 'Ошибка авторизации. Попробуйте ещё раз.';
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [worlds, setWorlds] = useState<WorldMeta[]>(() => loadWorlds());
  const [activeWorldId, setActiveWorldId] = useState<string>(() => worlds[0].id);
  const [worldSessionNonce, setWorldSessionNonce] = useState(1);

  const isOnline = useOnlineStatus();
  const [account, setAccount] = useState<UserAccountInfo | null>(null);
  const [profilePrefs, setProfilePrefs] = useState<ProfilePrefs>(() => loadProfilePrefs());
  const profilePrefsRef = useRef(profilePrefs);
  profilePrefsRef.current = profilePrefs;
  const [playtimeSeconds, setPlaytimeSeconds] = useState<number>(() => loadPlaytimeSeconds());
  const playtimeSecondsRef = useRef(playtimeSeconds);
  playtimeSecondsRef.current = playtimeSeconds;
  const [appliedUpdateVersions, setAppliedUpdateVersions] = useState<string[]>(() =>
    loadAppliedUpdateVersions(),
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [appearance, setAppearance] = useState<PlayerAppearance>(() => loadLocalAppearance());
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;

  // LAN Multiplayer & Desktop Download state
  const identityKey = useMemo(
    () => account?.uid || getOrCreateDeviceIdentityKey(),
    [account?.uid],
  );
  const [accountCode, setAccountCode] = useState<string>(() => getCachedAccountCode(identityKey));
  const accountCodeRef = useRef(accountCode);
  accountCodeRef.current = accountCode;
  const [lanWsConnected, setLanWsConnected] = useState(false);
  const lanWsConnectedRef = useRef(lanWsConnected);
  lanWsConnectedRef.current = lanWsConnected;
  const [wifiConnected, setWifiConnected] = useState(false);
  const wifiConnectedRef = useRef(wifiConnected);
  wifiConnectedRef.current = wifiConnected;
  const [wifiBadge, setWifiBadge] = useState<string>('----');
  const lanConnected = lanWsConnected || wifiConnected;
  const [lanStatusReason, setLanStatusReason] = useState<LanConnectionStatusReason>('connecting');
  const [lanServerUrl, setLanServerUrl] = useState<string>(() => getSavedLanServerUrl());
  const [lanInfo, setLanInfo] = useState<LanInfoResponse | null>(null);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestEntry[]>([]);
  const [friendChats, setFriendChats] = useState<Record<string, DirectChatMessage[]>>({});
  const [unreadFriendChats, setUnreadFriendChats] = useState<Record<string, number>>({});
  const [activeFriendChatId, setActiveFriendChatId] = useState<string | null>(null);
  const activeFriendChatIdRef = useRef<string | null>(activeFriendChatId);
  activeFriendChatIdRef.current = activeFriendChatId;
  const [pendingUrlLobbyCode, setPendingUrlLobbyCode] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('lobby');
      if (raw) {
        const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        return clean || null;
      }
    } catch {
      // ignore URL parse error
    }
    return null;
  });
  const [inviteLandingInfo, setInviteLandingInfo] = useState<{
    active: boolean;
    fromName?: string;
    lobbyCode?: string;
  } | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hasInvite = params.has('invite');
      const rawLobby = params.get('lobby');
      const cleanLobby = rawLobby
        ? rawLobby.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
        : '';
      const rawFrom = params.get('from');
      const cleanFrom = rawFrom ? rawFrom.trim().slice(0, 32) : '';
      if (hasInvite || cleanLobby) {
        return {
          active: true,
          fromName: cleanFrom || undefined,
          lobbyCode: cleanLobby || undefined,
        };
      }
    } catch {
      // ignore URL parse error
    }
    return null;
  });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [lobbies, setLobbies] = useState<LobbySummary[]>([]);
  const [activeLobby, setActiveLobby] = useState<LobbySummary | null>(null);
  const activeLobbyRef = useRef<LobbySummary | null>(activeLobby);
  activeLobbyRef.current = activeLobby;
  const mpTransportMode: 'lan' | 'wifi' | 'offline' =
    lanWsConnected ? 'lan' : wifiConnected ? 'wifi' : 'offline';
  const [selfLobbyPlayer, setSelfLobbyPlayer] = useState<LobbyPlayerInfo | null>(null);
  const selfLobbyPlayerRef = useRef<LobbyPlayerInfo | null>(selfLobbyPlayer);
  selfLobbyPlayerRef.current = selfLobbyPlayer;
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const remotePlayersRef = useRef<RemotePlayerState[]>(remotePlayers);
  remotePlayersRef.current = remotePlayers;
  const [pendingInvite, setPendingInvite] = useState<{
    lobbyId: string;
    lobbyName: string;
    fromAccountId: string;
    fromName: string;
  } | null>(null);
  const [mpSessionWorld, setMpSessionWorld] = useState<WorldMeta | null>(null);
  const [mpModerationNotice, setMpModerationNotice] = useState<{
    kind: 'kicked' | 'ban' | 'banip';
    text: string;
  } | null>(null);
  const [desktopDownloadBusy, setDesktopDownloadBusy] = useState(false);
  const [androidDownloadBusy, setAndroidDownloadBusy] = useState(false);
  const [iosDownloadBusy, setIosDownloadBusy] = useState(false);
  const lanClientRef = useRef<LanMultiplayerClient | null>(null);
  const wifiClientRef = useRef<WifiMultiplayerClient | null>(null);
  const multiplayerBridgeRef = useRef<MultiplayerSyncBridge | null>(null);
  const pendingWorldSyncRef = useRef<LobbyWorldSyncPayload | null>(null);
  const lastRemoteStateCommitRef = useRef(0);

  const sendMp = useCallback((payload: Record<string, unknown>): boolean => {
    const wifi = wifiClientRef.current;
    const lan = lanClientRef.current;
    if (wifi?.activeLobbyId) {
      return wifi.send(payload);
    }
    if (lanWsConnectedRef.current && lan?.connected) {
      return lan.send(payload);
    }
    if (wifi?.connected) {
      return wifi.send(payload);
    }
    return lan?.send(payload) ?? false;
  }, []);

  const activeWorld = useMemo(
    () => worlds.find((w) => w.id === activeWorldId) ?? worlds[0],
    [worlds, activeWorldId],
  );
  const effectiveWorld = mpSessionWorld ?? activeWorld;
  const difficulty: WorldDifficulty = activeLobby
    ? activeLobby.settings.difficulty
    : effectiveWorld.difficulty ?? 'normal';
  const difficultyRef = useRef<WorldDifficulty>(difficulty);
  difficultyRef.current = difficulty;

  const [savedWorldSnapshot, setSavedWorldSnapshot] = useState<WorldSaveSnapshot | null>(() =>
    loadLocalWorldSnapshot(worlds[0].id),
  );

  const [hasStarted, setHasStarted] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>(() => effectiveWorld.gameMode);
  const [nightmareRespawnsLeft, setNightmareRespawnsLeft] = useState<number>(1);
  const nightmareRespawnsLeftRef = useRef<number>(nightmareRespawnsLeft);
  nightmareRespawnsLeftRef.current = nightmareRespawnsLeft;
  const [deadMenuReturn, setDeadMenuReturn] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('first');
  const [isRaining, setIsRaining] = useState(false);
  const [isTundraWeather, setIsTundraWeather] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isCraftingOpen, setIsCraftingOpen] = useState(false);
  const [isSmithingOpen, setIsSmithingOpen] = useState(false);
  const [activeCamel, setActiveCamel] = useState<TamedCamelState | null>(null);
  const [mountedCamel, setMountedCamel] = useState<{ id: string; name: string } | null>(null);
  const [activeTrader, setActiveTrader] = useState<ProspectorTraderState | null>(null);
  const [activeAltarKey, setActiveAltarKey] = useState<string | null>(null);
  const [activeRitualKeys, setActiveRitualKeys] = useState<Set<string>>(() => new Set());
  const [spentAltarKeys, setSpentAltarKeys] = useState<string[]>([]);
  const spentAltarKeysRef = useRef<string[]>(spentAltarKeys);
  spentAltarKeysRef.current = spentAltarKeys;
  const [bossHud, setBossHud] = useState<BossHudInfo | null>(null);
  const [activeFurnaceKey, setActiveFurnaceKey] = useState<string | null>(null);
  const [respawnNonce, setRespawnNonce] = useState(0);
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null);
  const [mapVersion, setMapVersion] = useState(0);
  const [cameraToggleNonce, setCameraToggleNonce] = useState(0);
  const [isMobileControls, setIsMobileControls] = useState<boolean>(() =>
    resolveIsMobileControls(settings),
  );
  const mobileInputRef = useRef<MobileTouchInputState>(createEmptyMobileTouchInput());
  const playerPoseRef = useRef<{ x: number; z: number; yaw: number }>({
    x: 128.5,
    z: 128.5,
    yaw: 0,
  });
  const exploredChunksRef = useRef<Map<number, Uint32Array>>(new Map());

  useEffect(() => {
    soundEngine.applySettings({
      muted: settings.muted,
      sfxVolume: settings.sfxVolume ?? 0.85,
      musicEnabled: settings.musicEnabled ?? true,
      musicVolume: settings.musicVolume ?? 0.55,
      menuMusicEnabled: settings.menuMusicEnabled ?? true,
      musicSwitchMinutes: settings.musicSwitchMinutes ?? 2,
      ambientEnabled: settings.ambientEnabled ?? true,
      ambientVolume: settings.ambientVolume ?? 0.65,
    });
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota
    }
  }, [settings]);

  useEffect(() => {
    const updateMode = () => {
      const next = resolveIsMobileControls(settings);
      setIsMobileControls(next);
      if (next) safeExitPointerLock();
    };
    updateMode();
    window.addEventListener('resize', updateMode);
    return () => window.removeEventListener('resize', updateMode);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(WORLDS_STORAGE_KEY, JSON.stringify(worlds));
    } catch {
      // ignore storage quota
    }
  }, [worlds]);

  const [slots, setSlots] = useState<(InventorySlot | null)[]>(() =>
    createInitialInventory(),
  );
  const [offhand, setOffhand] = useState<InventorySlot | null>(null);
  const offhandRef = useRef<InventorySlot | null>(offhand);
  offhandRef.current = offhand;
  const [armor, setArmor] = useState<Record<ArmorSlotType, InventorySlot | null>>({
    head: null,
    chest: null,
    legs: null,
    feet: null,
    backpack: null,
    magic: null,
    magic2: null,
  });
  const [selectedHotbar, setSelectedHotbar] = useState(0);
  const [discoveredResources, setDiscoveredResources] = useState<Set<ItemId>>(
    () => new Set([ItemId.PointedStick]),
  );
  const [craftQueue, setCraftQueue] = useState<CraftQueueItem[]>([]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [target, setTarget] = useState<TargetInfo | null>(null);
  const [damageFlash, setDamageFlash] = useState(0);
  const [cycleSeconds, setCycleSeconds] = useState(180);

  // Building Hammer UI state
  const [isBuildWheelOpen, setIsBuildWheelOpen] = useState(false);
  const [selectedBuildId, setSelectedBuildId] = useState(BUILDING_OPTIONS[0].id);
  const [hoveredBuildId, setHoveredBuildId] = useState<string | null>(null);
  const [upgradeTarget, setUpgradeTarget] = useState<PlacedBuildingInfo | null>(null);
  const [upgradeRequest, setUpgradeRequest] = useState<{
    id: string;
    tier: PlacedBuildingInfo['tier'];
    nonce: number;
  } | null>(null);

  const furnacesRef = useRef<Map<string, FurnaceState>>(new Map());
  const [activeFurnaceSnapshot, setActiveFurnaceSnapshot] =
    useState<FurnaceState | null>(null);
  const chestsRef = useRef<Map<string, ChestState>>(new Map());
  const [activeChestId, setActiveChestId] = useState<string | null>(null);
  const [activeChestSnapshot, setActiveChestSnapshot] =
    useState<ChestState | null>(null);
  const [canCombineChest, setCanCombineChest] = useState(false);

  const grindersRef = useRef<Map<string, GrinderState>>(new Map());
  const [activeGrinderId, setActiveGrinderId] = useState<string | null>(null);
  const [activeGrinderSnapshot, setActiveGrinderSnapshot] =
    useState<GrinderState | null>(null);

  const [activeSign, setActiveSign] = useState<{ id: string; text: string } | null>(null);
  const [activeBookSlotIdx, setActiveBookSlotIdx] = useState<number | null>(null);

  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const mapMarkersRef = useRef<MapMarker[]>(mapMarkers);
  mapMarkersRef.current = mapMarkers;
  const [worldAdmins, setWorldAdmins] = useState<string[]>([]);
  const worldAdminsRef = useRef<string[]>(worldAdmins);
  worldAdminsRef.current = worldAdmins;
  const [teleportRequest, setTeleportRequest] = useState<{
    x: number;
    z: number;
    nonce: number;
  } | null>(null);

  const [workbenchLevel, setWorkbenchLevel] = useState<1 | 2 | 3>(1);
  const workbenchLevelRef = useRef<1 | 2 | 3>(workbenchLevel);
  workbenchLevelRef.current = workbenchLevel;
  const [workbenchUpgradeRemaining, setWorkbenchUpgradeRemaining] = useState(0);
  const workbenchUpgradeRemainingRef = useRef(workbenchUpgradeRemaining);
  workbenchUpgradeRemainingRef.current = workbenchUpgradeRemaining;

  const totemsRef = useRef<Map<string, TotemState>>(new Map());
  const [activeTotemId, setActiveTotemId] = useState<string | null>(null);
  const [activeTotemSnapshot, setActiveTotemSnapshot] = useState<TotemState | null>(null);
  const [boundTotemId, setBoundTotemId] = useState<string>('');
  const boundTotemIdRef = useRef(boundTotemId);
  boundTotemIdRef.current = boundTotemId;
  const [totemVersion, setTotemVersion] = useState(0);

  const chestBridgeRef = useRef<ChestSyncBridge | null>(null);
  const signBridgeRef = useRef<SignSyncBridge | null>(null);
  const buildingBridgeRef = useRef<BuildingSyncBridge | null>(null);
  const altarBridgeRef = useRef<{ startRitual: (altarKey: string) => void } | null>(null);
  const lichHealBridgeRef = useRef<((attackerMobId?: string) => void) | null>(null);
  const traderBridgeRef = useRef<TraderSyncBridge | null>(null);
  const dropBridgeRef = useRef<DropBridge | null>(null);
  const worldSaveBridgeRef = useRef<WorldSaveBridge | null>(null);
  const worldControlBridgeRef = useRef<WorldControlBridge | null>(null);
  const totemBridgeRef = useRef<TotemVisualBridge | null>(null);
  const ultimateBridgeRef = useRef<(() => void) | null>(null);
  const camelBridgeRef = useRef<CamelSyncBridge | null>(null);
  const [reinforcementCooldown, setReinforcementCooldown] = useState(0);
  const reinforcementCooldownRef = useRef(0);
  const [seaEarringsCooldown, setSeaEarringsCooldown] = useState(0);
  const seaEarringsCooldownRef = useRef(0);
  const [seaEarringsActive, setSeaEarringsActive] = useState(0);
  const seaEarringsActiveRef = useRef(0);
  const seaEarringsEndsAtRef = useRef(0);
  const [octopusBlackoutOpacity, setOctopusBlackoutOpacity] = useState(0);
  const blackoutTimerRef = useRef<number | null>(null);
  const lastHurtAtMsRef = useRef(0);
  const [playerInjured, setPlayerInjured] = useState(false);
  const activityLevelRef = useRef<'idle' | 'walk' | 'exertion'>('idle');
  const thornsReflectRef = useRef<((mobId: string, reflectDmg: number) => void) | null>(null);
  const [attackCooldown, setAttackCooldown] = useState<{ remaining: number; total: number }>({
    remaining: 0,
    total: 0.45,
  });
  const [bowCharge, setBowCharge] = useState(0);
  const [spearCharge, setSpearCharge] = useState<{ progress: number; maxSeconds: number } | null>(null);
  const [interactHold, setInteractHold] = useState<{
    label: string;
    progress: number;
    tone?: 'amber' | 'rose' | 'emerald';
  } | null>(null);
  const [hitMarker, setHitMarker] = useState<HitMarkerInfo | null>(null);
  const hitMarkerTimerRef = useRef<number | null>(null);

  const [player, setPlayer] = useState<PlayerState>({
    hp: 20,
    maxHp: 20,
    hunger: 20,
    maxHunger: 20,
    oxygen: 10,
    maxOxygen: 10,
    isUnderwater: false,
    isInfectedUnderwater: false,
    poisonRemaining: 0,
    poisonDamagePending: 0,
    saturationRemaining: 0,
    inkBlotRemaining: 0,
    healChannelRemaining: 0,
    healChannelTotal: 0,
    healChannelLabel: '',
    bandageHotRemaining: 0,
    bandageStacks: 0,
    nearWorkbench: false,
    nearFurnace: false,
    level: 1,
    xp: 0,
    xpToNext: 10,
    critChance: 0.05,
    silver: 0,
    ambientTempC: 16,
    coldLevel: 0,
    heatLevel: 0,
    intoxicationRemaining: 0,
    stunRemaining: 0,
    mountedCamelId: null,
  });
  const playerRef = useRef(player);
  playerRef.current = player;
  const discoveredRef = useRef(discoveredResources);
  discoveredRef.current = discoveredResources;
  const cycleSecondsRef = useRef(cycleSeconds);
  cycleSecondsRef.current = cycleSeconds;
  const isFlyingRef = useRef(isFlying);
  isFlyingRef.current = isFlying;

  const effectiveDisplayName = (account?.displayName || profilePrefs.displayName || 'Игрок').trim() || 'Игрок';
  const effectiveEmail = (account?.email || profilePrefs.email || '').trim();
  const totemPlayerId = account?.uid || 'local_player';
  const totemPlayerName = effectiveDisplayName;
  const isWorldOwner =
    !activeWorld.ownerId || !account?.uid || activeWorld.ownerId === account.uid;
  const isCurrentPlayerAdmin = activeLobby
    ? Boolean(
        activeLobby.settings.adminCommandsEnabled &&
          (selfLobbyPlayer?.isHost || selfLobbyPlayer?.isAdmin),
      )
    : isWorldOwner ||
      worldAdmins.some(
        (a) => a.trim().toLowerCase() === totemPlayerName.trim().toLowerCase(),
      );
  const isCurrentPlayerAdminRef = useRef(isCurrentPlayerAdmin);
  isCurrentPlayerAdminRef.current = isCurrentPlayerAdmin;

  const activeBoundTotem = useMemo(() => {
    void totemVersion;
    if (!boundTotemId) return null;
    return totemsRef.current.get(boundTotemId) ?? null;
  }, [boundTotemId, totemVersion]);

  const isDead = player.hp <= 0;
  const isModalOpen =
    isChatOpen ||
    isCraftingOpen ||
    isSmithingOpen ||
    isMapOpen ||
    activeTrader !== null ||
    activeAltarKey !== null ||
    activeFurnaceKey !== null ||
    activeChestId !== null ||
    activeGrinderId !== null ||
    activeSign !== null ||
    activeBookSlotIdx !== null ||
    activeTotemId !== null ||
    activeCamel !== null ||
    upgradeTarget !== null;

  const isMobileControlsRef = useRef(isMobileControls);
  isMobileControlsRef.current = isMobileControls;

  const requestLockIfDesktop = useCallback(() => {
    if (!isMobileControlsRef.current) {
      safeRequestPointerLock();
    }
  }, []);

  const dayDurationMusic = difficulty === 'hardcore' || difficulty === 'nightmare' ? 900 : 1200;
  const isNightMusic = cycleSeconds >= dayDurationMusic && cycleSeconds < 1800;
  const hasBossFightMusic = bossHud !== null || activeRitualKeys.size > 0;
  useEffect(() => {
    const mode = isDead
      ? 'silent'
      : !hasStarted || isPaused
      ? 'menu'
      : hasBossFightMusic
      ? 'boss'
      : 'game';
    soundEngine.setMusicMode(mode, isNightMusic, false, bossHud?.bossType ?? 'lich');
  }, [isDead, hasStarted, isPaused, hasBossFightMusic, isNightMusic, bossHud?.bossType]);

  useEffect(() => {
    if (isPaused || isModalOpen || isDead) {
      resetMobileTouchInput(mobileInputRef.current);
    }
  }, [isPaused, isModalOpen, isDead]);

  const hasBackpack = armor.backpack?.itemId === ItemId.Backpack;
  const activeSlotLimit = hasBackpack ? MAX_INVENTORY_SIZE : BASE_INVENTORY_SIZE;
  const activeSlotLimitRef = useRef(activeSlotLimit);
  activeSlotLimitRef.current = activeSlotLimit;

  const pushToast = useCallback(
    (
      title: string,
      detail: string,
      kind: 'craft' | 'info' | 'warning' = 'info',
      itemId?: ItemId,
    ) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, kind, itemId }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const handleGainXp = useCallback(
    (gained: number) => {
      if (gained <= 0) return;
      setPlayer((p) => {
        if (p.level >= MAX_LEVEL) return p;
        let lvl = p.level;
        let xp = p.xp + gained;
        let xpNext = getXpForNextLevel(lvl);
        let leveledUp = false;

        while (lvl < MAX_LEVEL && xp >= xpNext) {
          xp -= xpNext;
          lvl += 1;
          xpNext = getXpForNextLevel(lvl);
          leveledUp = true;
        }
        if (lvl >= MAX_LEVEL) {
          lvl = MAX_LEVEL;
          xp = 0;
          xpNext = 0;
        }
        const nextCrit = getCritChanceForLevel(lvl);
        if (leveledUp) {
          window.setTimeout(() => {
            soundEngine.playLevelUp();
            const critText = `${Number((nextCrit * 100).toFixed(2))}%`;
            pushToast(
              `Новый уровень: ${lvl}!`,
              `Шанс крита: ${critText}${
                lvl < MAX_LEVEL ? ` · До ${lvl + 1} ур.: ${xpNext} опыта` : ' · Максимум!'
              }`,
              'craft',
            );
          }, 0);
        }
        return {
          ...p,
          level: lvl,
          xp,
          xpToNext: xpNext,
          critChance: nextCrit,
        };
      });
    },
    [pushToast],
  );

  const handleGainSilver = useCallback((amount: number) => {
    if (amount <= 0) return;
    setPlayer((p) => ({ ...p, silver: p.silver + amount }));
  }, []);

  const addItemToInventory = useCallback(
    (itemId: ItemId, count: number): boolean => {
      if (count <= 0) return true;
      setDiscoveredResources((prev) => {
        if (prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });

      const limit = activeSlotLimitRef.current;
      let added = false;
      setSlots((prev) => {
        const next = [...prev];
        let remaining = count;
        const maxStack = ITEMS[itemId].stackSize;

        for (let i = 0; i < limit && remaining > 0; i++) {
          const s = next[i];
          if (s && s.itemId === itemId && s.count < maxStack) {
            const space = maxStack - s.count;
            const addAmt = Math.min(space, remaining);
            next[i] = { itemId, count: s.count + addAmt };
            remaining -= addAmt;
          }
        }
        for (let i = 0; i < limit && remaining > 0; i++) {
          if (!next[i]) {
            const addAmt = Math.min(maxStack, remaining);
            next[i] = createItemSlot(itemId, addAmt);
            remaining -= addAmt;
          }
        }
        added = remaining < count;
        return next;
      });
      return added;
    },
    [],
  );

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const addExactSlotToInventory = useCallback((slot: InventorySlot): boolean => {
    const limit = activeSlotLimitRef.current;
    const maxStack = ITEMS[slot.itemId].stackSize;
    const stackable =
      maxStack > 1 && slot.maxDurability === undefined && !slot.mod;

    const current = slotsRef.current;
    let remaining = slot.count;
    const next = [...current];

    if (stackable) {
      for (let i = 0; i < limit && remaining > 0; i++) {
        const s = next[i];
        if (
          s &&
          s.itemId === slot.itemId &&
          s.maxDurability === undefined &&
          !s.mod &&
          s.count < maxStack
        ) {
          const addAmt = Math.min(maxStack - s.count, remaining);
          next[i] = { ...s, count: s.count + addAmt };
          remaining -= addAmt;
        }
      }
    }
    for (let i = 0; i < limit && remaining > 0; i++) {
      if (!next[i]) {
        const addAmt = Math.min(maxStack, remaining);
        next[i] = { ...slot, count: addAmt };
        remaining -= addAmt;
      }
    }

    if (remaining >= slot.count) {
      return false;
    }

    slotsRef.current = next;
    setSlots(next);
    setDiscoveredResources((prev) => {
      if (prev.has(slot.itemId)) return prev;
      const dNext = new Set(prev);
      dNext.add(slot.itemId);
      return dNext;
    });
    return true;
  }, []);

  const handleDropSlotItem = useCallback((slotIdx: number, count: number): InventorySlot | null => {
    if (count <= 0) return null;
    if (slotIdx === -1) {
      const target = offhandRef.current;
      if (!target) return null;
      const dropCount = Math.min(target.count, Math.max(1, Math.floor(count)));
      const dropped: InventorySlot = { ...target, count: dropCount };
      const nextOff =
        target.count <= dropCount ? null : { ...target, count: target.count - dropCount };
      offhandRef.current = nextOff;
      setOffhand(nextOff);
      return dropped;
    }
    const curSlots = slotsRef.current;
    const target = curSlots[slotIdx];
    if (!target) return null;
    const dropCount = Math.min(target.count, Math.max(1, Math.floor(count)));
    const dropped: InventorySlot = { ...target, count: dropCount };
    const next = [...curSlots];
    next[slotIdx] = target.count <= dropCount ? null : { ...target, count: target.count - dropCount };
    slotsRef.current = next;
    setSlots(next);
    return dropped;
  }, []);

  const handleHasArrow = useCallback((): boolean => {
    const off = offhandRef.current;
    if (off && (off.itemId === ItemId.Arrow || off.itemId === ItemId.MetalArrow) && off.count > 0) {
      return true;
    }
    return slotsRef.current.some(
      (s) => s !== null && (s.itemId === ItemId.Arrow || s.itemId === ItemId.MetalArrow) && s.count > 0,
    );
  }, []);

  const handleConsumeArrow = useCallback((): 'bone' | 'metal' | boolean => {
    const off = offhandRef.current;
    if (off && (off.itemId === ItemId.MetalArrow || off.itemId === ItemId.Arrow) && off.count > 0) {
      const kind = off.itemId === ItemId.MetalArrow ? 'metal' : 'bone';
      const nextOff = off.count <= 1 ? null : { ...off, count: off.count - 1 };
      offhandRef.current = nextOff;
      setOffhand(nextOff);
      return kind;
    }
    const cur = slotsRef.current;
    for (let i = 0; i < cur.length; i++) {
      const s = cur[i];
      if (s && (s.itemId === ItemId.MetalArrow || s.itemId === ItemId.Arrow) && s.count > 0) {
        const kind = s.itemId === ItemId.MetalArrow ? 'metal' : 'bone';
        const next = [...cur];
        next[i] = s.count <= 1 ? null : { ...s, count: s.count - 1 };
        slotsRef.current = next;
        setSlots(next);
        return kind;
      }
    }
    return false;
  }, []);

  const consumeResourcesSync = useCallback(
    (requirements: RecipeIngredient[]): boolean => {
      const current = slotsRef.current;
      for (const req of requirements) {
        let avail = 0;
        for (const s of current) {
          if (s && matchesRecipeIngredient(s.itemId, req.itemId)) {
            avail += s.count;
          }
        }
        if (avail < req.count) return false;
      }

      setSlots((prev) => {
        const next = [...prev];
        for (const req of requirements) {
          let left = req.count;
          for (let i = next.length - 1; i >= 0 && left > 0; i--) {
            const s = next[i];
            if (s && matchesRecipeIngredient(s.itemId, req.itemId)) {
              if (s.count <= left) {
                left -= s.count;
                next[i] = null;
              } else {
                next[i] = { ...s, count: s.count - left };
                left = 0;
              }
            }
          }
        }
        return next;
      });
      return true;
    },
    [],
  );

  const armorRef = useRef(armor);
  armorRef.current = armor;

  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;

  const handleEquipFromSlot = useCallback(
    (slotIdx: number) => {
      const s = slotIdx === -1 ? offhandRef.current : slotsRef.current[slotIdx];
      if (!s) return;
      const def = ITEMS[s.itemId];
      if (!def.armorSlot) return;
      let slotKey: ArmorSlotType = def.armorSlot;
      if (slotKey === 'magic' || slotKey === 'magic2') {
        const lvl = playerRef.current.level;
        const isCrea = gameModeRef.current === 'creative';
        if (!isCrea && lvl < 25) {
          pushToast(
            'Слот магии закрыт',
            'Магические артефакты открываются с 25 уровня',
            'warning',
            s.itemId,
          );
          return;
        }
        const canUseMagic2 = isCrea || lvl >= 50;
        if (!armorRef.current.magic) {
          slotKey = 'magic';
        } else if (canUseMagic2 && !armorRef.current.magic2) {
          slotKey = 'magic2';
        } else {
          slotKey = 'magic';
        }
      }
      const oldEquipped = armorRef.current[slotKey];

      setArmor((prevArmor) => ({ ...prevArmor, [slotKey]: s }));
      if (slotIdx === -1) {
        offhandRef.current = oldEquipped;
        setOffhand(oldEquipped);
      } else {
        setSlots((prevSlots) => {
          const next = [...prevSlots];
          next[slotIdx] = oldEquipped;
          return next;
        });
      }
      soundEngine.playEquipArmor();
    },
    [pushToast],
  );

  const handleUnequipArmor = useCallback(
    (armorSlot: ArmorSlotType) => {
      if (
        armorSlot === 'backpack' &&
        slotsRef.current.slice(BASE_INVENTORY_SIZE, MAX_INVENTORY_SIZE).some(Boolean)
      ) {
        pushToast(
          'Рюкзак нельзя снять',
          'Освободите дополнительные 18 слотов, чтобы снять рюкзак',
          'warning',
        );
        return;
      }
      const eq = armorRef.current[armorSlot];
      if (!eq) return;
      const limit = activeSlotLimitRef.current;
      const freeIdx = slotsRef.current.findIndex((s, i) => i < limit && !s);
      if (freeIdx === -1) {
        pushToast('Инвентарь переполнен', 'Освободите место, чтобы снять вещь', 'warning');
        return;
      }
      setSlots((prevSlots) => {
        const idx = prevSlots.findIndex((s, i) => i < limit && !s);
        if (idx === -1) return prevSlots;
        const next = [...prevSlots];
        next[idx] = eq;
        return next;
      });
      setArmor((prevArmor) => ({ ...prevArmor, [armorSlot]: null }));
      soundEngine.playEquipArmor();
    },
    [pushToast],
  );

  const eatSlotItem = useCallback(
    (slotIdx: number) => {
      const s = slotIdx === -1 ? offhandRef.current : slotsRef.current[slotIdx];
      if (!s) return;
      const def = ITEMS[s.itemId];
      if (!def.edible) return;

      if (slotIdx === -1) {
        const curOff = offhandRef.current;
        if (curOff && curOff.itemId === s.itemId) {
          const nextOff = curOff.count <= 1 ? null : { ...curOff, count: curOff.count - 1 };
          offhandRef.current = nextOff;
          setOffhand(nextOff);
        }
      } else {
        setSlots((prev) => {
          const cur = prev[slotIdx];
          if (!cur || cur.itemId !== s.itemId) return prev;
          const next = [...prev];
          if (cur.count <= 1) next[slotIdx] = null;
          else next[slotIdx] = { ...cur, count: cur.count - 1 };
          return next;
        });
      }

      const edible = def.edible;
      if (edible.poisonous) {
        soundEngine.playEat(true);
        setPlayer((p) => {
          const halfCurrentHp = p.hp * 0.5;
          return {
            ...p,
            hunger: Math.min(p.maxHunger, p.hunger + edible.hunger),
            poisonRemaining: 8.0,
            poisonDamagePending: p.poisonDamagePending + halfCurrentHp,
          };
        });
        pushToast(
          'Отравление грибом!',
          'Вы постепенно потеряете 50% текущего здоровья',
          'warning',
          s.itemId,
        );
      } else {
        if (edible.heal < 0) {
          soundEngine.playHurt();
          setDamageFlash(0.45);
          pushToast(
            'Сырое мясо орка',
            `Повреждение желудка: ${edible.heal} ХП`,
            'warning',
            s.itemId,
          );
        } else {
          soundEngine.playEat(false);
        }
        if (s.itemId === ItemId.CactusFruit) {
          pushToast(
            'Интоксикация!',
            'Сырой плод кактуса ускоряет голод (+50% на 25с). Прожарьте в печи!',
            'warning',
            ItemId.CactusFruit,
          );
        }
        setPlayer((p) => {
          const curDiff = difficultyRef.current;
          const noSaturation = curDiff === 'hardcore' || curDiff === 'nightmare';
          const rawHunger = p.hunger + edible.hunger;
          const overate =
            !noSaturation &&
            Boolean(
              edible.saturationSeconds &&
                (p.hunger >= p.maxHunger - 0.05 || rawHunger > p.maxHunger),
            );
          const nextHp = Math.max(
            0,
            Math.min(p.maxHp, Number((p.hp + edible.heal).toFixed(1))),
          );
          const nextSat = noSaturation
            ? 0
            : overate && edible.saturationSeconds
            ? Math.max(p.saturationRemaining, edible.saturationSeconds)
            : p.saturationRemaining;
          const nextIntox =
            s.itemId === ItemId.CactusFruit
              ? Math.max(p.intoxicationRemaining, 25)
              : p.intoxicationRemaining;
          if (overate && edible.saturationSeconds) {
            window.setTimeout(() => {
              pushToast(
                'Эффект: Насыщение',
                `Вы дольше остаётесь сытым (${edible.saturationSeconds}с)`,
                'info',
                s.itemId,
              );
            }, 0);
          }
          return {
            ...p,
            hp: nextHp,
            hunger: Math.min(p.maxHunger, rawHunger),
            saturationRemaining: nextSat,
            intoxicationRemaining: nextIntox,
          };
        });
      }
    },
    [pushToast],
  );

  // Crafting Queue Timer
  const craftTickCounterRef = useRef(0);
  useEffect(() => {
    if (isPaused || isDead || craftQueue.length === 0) return;

    const timer = window.setInterval(() => {
      setCraftQueue((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const head = { ...next[0] };
        head.remainingSeconds = Math.max(0, head.remainingSeconds - 0.1);
        craftTickCounterRef.current += 1;

        if (craftTickCounterRef.current % 6 === 0 && head.remainingSeconds > 0.1) {
          soundEngine.playCraftTick();
        }

        if (head.remainingSeconds <= 0) {
          next.shift();
          window.setTimeout(() => {
            addItemToInventory(head.outputItem, head.outputCount);
            soundEngine.playCraftComplete();
            pushToast(
              'Предмет готов!',
              `${ITEMS[head.outputItem].name} ×${head.outputCount}`,
              'craft',
              head.outputItem,
            );
          }, 0);
        } else {
          next[0] = head;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [isPaused, isDead, craftQueue.length, addItemToInventory, pushToast]);

  // Poison, Hunger, Oxygen/Drowning, Temperature, Intoxication, Stun, Bandage HoT, Ink Blot, Miner Helmet, Workbench Upgrade, and Damage Flash Loop
  const drownTickRef = useRef(0);
  const minerTickRef = useRef(0);
  const coldDmgTickRef = useRef(0);
  const heatDmgTickRef = useRef(0);
  useEffect(() => {
    if (isPaused || isDead) return;
    const interval = window.setInterval(() => {
      setDamageFlash((f) => Math.max(0, f - 0.08));

      if (reinforcementCooldownRef.current > 0) {
        const nextCd = Math.max(0, Number((reinforcementCooldownRef.current - 0.2).toFixed(1)));
        reinforcementCooldownRef.current = nextCd;
        setReinforcementCooldown(nextCd);
      }

      if (seaEarringsCooldownRef.current > 0) {
        const nextSeaCd = Math.max(0, Number((seaEarringsCooldownRef.current - 0.2).toFixed(1)));
        seaEarringsCooldownRef.current = nextSeaCd;
        setSeaEarringsCooldown(nextSeaCd);
      }

      if (seaEarringsActiveRef.current > 0) {
        const hasEarringsNow =
          armorRef.current.magic?.itemId === ItemId.SeaEarrings ||
          armorRef.current.magic2?.itemId === ItemId.SeaEarrings;
        if (!hasEarringsNow) {
          seaEarringsActiveRef.current = 0;
          seaEarringsEndsAtRef.current = 0;
          setSeaEarringsActive(0);
        } else {
          const nextAct = Math.max(0, Number((seaEarringsActiveRef.current - 0.2).toFixed(1)));
          seaEarringsActiveRef.current = nextAct;
          setSeaEarringsActive(nextAct);
        }
      }

      const isCurrentlyInjured =
        lastHurtAtMsRef.current > 0 && Date.now() - lastHurtAtMsRef.current < 14000;
      setPlayerInjured((prev) => (prev === isCurrentlyInjured ? prev : isCurrentlyInjured));

      // Workbench Upgade Countdown (Level 1 -> Level 2)
      if (workbenchUpgradeRemainingRef.current > 0) {
        const nextRem = Math.max(
          0,
          Number((workbenchUpgradeRemainingRef.current - 0.2).toFixed(1)),
        );
        workbenchUpgradeRemainingRef.current = nextRem;
        setWorkbenchUpgradeRemaining(nextRem);
        if (nextRem <= 0) {
          workbenchLevelRef.current = 2;
          setWorkbenchLevel(2);
          soundEngine.playLevelUp();
          pushToast(
            'Рабочий стол улучшен до Ур. 2!',
            'Открыты рецепты второго уровня',
            'craft',
            ItemId.Workbench,
          );
        }
      }

      const targetMaxOxygen =
        armorRef.current.magic?.itemId === ItemId.BreathAmulet ||
        armorRef.current.magic2?.itemId === ItemId.BreathAmulet
          ? 60
          : 10;

      if (gameModeRef.current === 'creative') {
        minerTickRef.current = 0;
        coldDmgTickRef.current = 0;
        heatDmgTickRef.current = 0;
        setPlayer((p) =>
          p.hp === p.maxHp &&
          p.hunger === p.maxHunger &&
          p.oxygen === targetMaxOxygen &&
          p.maxOxygen === targetMaxOxygen &&
          p.poisonRemaining === 0 &&
          p.saturationRemaining === 0 &&
          p.inkBlotRemaining === 0 &&
          p.bandageHotRemaining === 0 &&
          p.bandageStacks === 0 &&
          p.coldLevel === 0 &&
          p.heatLevel === 0 &&
          p.intoxicationRemaining === 0 &&
          p.stunRemaining === 0
            ? p
            : {
                ...p,
                hp: p.maxHp,
                hunger: p.maxHunger,
                oxygen: targetMaxOxygen,
                maxOxygen: targetMaxOxygen,
                poisonRemaining: 0,
                poisonDamagePending: 0,
                saturationRemaining: 0,
                inkBlotRemaining: 0,
                bandageHotRemaining: 0,
                bandageStacks: 0,
                coldLevel: 0,
                heatLevel: 0,
                intoxicationRemaining: 0,
                stunRemaining: 0,
              },
        );
        return;
      }

      // Miner Helmet durability drain (1 durability / 60s when worn)
      const headPiece = armorRef.current.head;
      if (headPiece?.itemId === ItemId.MinerHelmet && headPiece.durability !== undefined) {
        minerTickRef.current += 0.2;
        if (minerTickRef.current >= 60) {
          minerTickRef.current = 0;
          setArmor((prev) => {
            const cur = prev.head;
            if (!cur || cur.itemId !== ItemId.MinerHelmet || cur.durability === undefined) {
              return prev;
            }
            const nextDur = cur.durability - 1;
            if (nextDur <= 0) {
              window.setTimeout(() => {
                soundEngine.playToolBreak();
                pushToast(
                  'Фонарь каски разрядился!',
                  'Шахтёрская каска сломалась',
                  'warning',
                  ItemId.MinerHelmet,
                );
              }, 0);
              return { ...prev, head: null };
            }
            return { ...prev, head: { ...cur, durability: nextDur } };
          });
        }
      } else {
        minerTickRef.current = 0;
      }

      setPlayer((p) => {
        const curDiff = difficultyRef.current;
        const noHunger = curDiff === 'adventure';
        const noSaturation = curDiff === 'hardcore' || curDiff === 'nightmare';
        const hungerDrainMult = noHunger ? 0 : curDiff === 'easy' ? 0.5 : 1.0;

        let hp = p.hp;
        const baseDrainStep =
          activityLevelRef.current === 'exertion'
            ? 0.036
            : activityLevelRef.current === 'walk'
            ? 0.015
            : 0.005;
        const satMult = !noSaturation && p.saturationRemaining > 0.05 ? 0.25 : 1.0;
        const intoxMult = p.intoxicationRemaining > 0.05 ? 1.5 : 1.0;
        const hunger = noHunger
          ? p.maxHunger
          : Math.max(0, p.hunger - baseDrainStep * hungerDrainMult * satMult * intoxMult);
        const saturationRemaining = noSaturation || noHunger
          ? 0
          : Math.max(0, Number((p.saturationRemaining - 0.2).toFixed(2)));
        const inkBlotRemaining = Math.max(
          0,
          Number((p.inkBlotRemaining - 0.2).toFixed(2)),
        );
        const intoxicationRemaining = Math.max(
          0,
          Number((p.intoxicationRemaining - 0.2).toFixed(2)),
        );
        const stunRemaining = Math.max(
          0,
          Number((p.stunRemaining - 0.2).toFixed(2)),
        );
        let oxygen = Math.min(targetMaxOxygen, p.oxygen);
        let poisonRemaining = p.poisonRemaining;
        let poisonDamagePending = p.poisonDamagePending;
        let bandageHotRemaining = p.bandageHotRemaining;
        let bandageStacks = p.bandageStacks;

        // Cold / Heat thermal protection & temperature accumulation
        const { coldResist, heatResist, coldMinC, heatMaxC } = getArmorThermalBounds(armorRef.current);

        let coldLevel = p.coldLevel;
        let heatLevel = p.heatLevel;
        const tempC = p.ambientTempC;
        if (tempC < coldMinC) {
          const severity = Math.max(0.25, (coldMinC - tempC) / 10);
          coldLevel = Math.min(100, coldLevel + 3.2 * severity * (1 - coldResist) * 0.2);
          heatLevel = Math.max(0, heatLevel - 2.5 * 0.2);
        } else if (tempC > heatMaxC) {
          const severity = Math.max(0.25, (tempC - heatMaxC) / 10);
          heatLevel = Math.min(100, heatLevel + 3.2 * severity * (1 - heatResist) * 0.2);
          coldLevel = Math.max(0, coldLevel - 2.5 * 0.2);
        } else {
          coldLevel = Math.max(0, coldLevel - 2.5 * 0.2);
          heatLevel = Math.max(0, heatLevel - 2.5 * 0.2);
        }
        coldLevel = Number(coldLevel.toFixed(2));
        heatLevel = Number(heatLevel.toFixed(2));

        if (coldLevel >= 100) {
          coldDmgTickRef.current += 0.2;
          if (coldDmgTickRef.current >= 1.0) {
            coldDmgTickRef.current = 0;
            hp = Math.max(0, hp - 1.0);
            soundEngine.playHurt();
            setDamageFlash(0.35);
          }
        } else {
          coldDmgTickRef.current = 0;
        }

        if (heatLevel >= 100) {
          heatDmgTickRef.current += 0.2;
          if (heatDmgTickRef.current >= 1.0) {
            heatDmgTickRef.current = 0;
            hp = Math.max(0, hp - 1.0);
            soundEngine.playHurt();
            setDamageFlash(0.35);
          }
        } else {
          heatDmgTickRef.current = 0;
        }

        if (bandageHotRemaining > 0 && bandageStacks > 0) {
          hp = Math.min(p.maxHp, hp + 0.1 * bandageStacks);
          bandageHotRemaining = Math.max(0, Number((bandageHotRemaining - 0.2).toFixed(2)));
          if (bandageHotRemaining <= 0) bandageStacks = 0;
        }

        if (p.isUnderwater) {
          oxygen = Math.max(0, oxygen - 0.2);
          if (oxygen <= 0) {
            drownTickRef.current += 0.2;
            if (drownTickRef.current >= 1.0) {
              drownTickRef.current = 0;
              hp = Math.max(0, hp - 2.0);
              soundEngine.playHurt();
              setDamageFlash(0.45);
            }
          }
        } else {
          oxygen = Math.min(targetMaxOxygen, oxygen + 0.6);
          drownTickRef.current = 0;
        }

        if (poisonRemaining > 0 && poisonDamagePending > 0) {
          const step = Math.min(0.2, poisonRemaining);
          const dmgStep = poisonDamagePending * (step / poisonRemaining);
          hp = Math.max(0, hp - dmgStep);
          poisonRemaining = Math.max(0, poisonRemaining - step);
          poisonDamagePending = Math.max(0, poisonDamagePending - dmgStep);
          if (Math.random() < 0.35) setDamageFlash(0.25);
        } else if (hunger >= 17 && hp < p.maxHp && oxygen > 0) {
          // Player cannot regenerate HP when hungry (requires >= 17/20 fullness)
          hp = Math.min(p.maxHp, hp + 0.05);
        } else if (hunger <= 0) {
          hp = Math.max(0, hp - 0.08);
        }

        const nextHp = Number(hp.toFixed(2));
        if (nextHp < p.hp - 0.05) {
          lastHurtAtMsRef.current = Date.now();
        }
        const nextHunger = Number(hunger.toFixed(2));
        const nextOxygen = Number(oxygen.toFixed(1));
        if (
          nextHp === p.hp &&
          nextHunger === p.hunger &&
          nextOxygen === p.oxygen &&
          targetMaxOxygen === p.maxOxygen &&
          poisonRemaining === p.poisonRemaining &&
          poisonDamagePending === p.poisonDamagePending &&
          saturationRemaining === p.saturationRemaining &&
          inkBlotRemaining === p.inkBlotRemaining &&
          intoxicationRemaining === p.intoxicationRemaining &&
          stunRemaining === p.stunRemaining &&
          coldLevel === p.coldLevel &&
          heatLevel === p.heatLevel &&
          bandageHotRemaining === p.bandageHotRemaining &&
          bandageStacks === p.bandageStacks
        ) {
          return p;
        }

        return {
          ...p,
          hp: nextHp,
          hunger: nextHunger,
          oxygen: nextOxygen,
          maxOxygen: targetMaxOxygen,
          poisonRemaining,
          poisonDamagePending,
          saturationRemaining,
          inkBlotRemaining,
          intoxicationRemaining,
          stunRemaining,
          coldLevel,
          heatLevel,
          bandageHotRemaining,
          bandageStacks,
        };
      });
    }, 200);

    return () => window.clearInterval(interval);
  }, [isPaused, isDead, pushToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const kb = settings.pcControls.keybindings;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === kb.debug) {
        e.preventDefault();
        setIsDebugOpen((o) => !o);
        return;
      }

      if (e.code === kb.map) {
        e.preventDefault();
        if (
          isDead ||
          isPaused ||
          !hasStarted ||
          isChatOpen ||
          isCraftingOpen ||
          isSmithingOpen ||
          activeTrader !== null ||
          activeAltarKey !== null ||
          activeFurnaceKey !== null ||
          activeChestId !== null ||
          activeGrinderId !== null ||
          activeSign !== null ||
          activeBookSlotIdx !== null ||
          activeTotemId !== null ||
          activeCamel !== null ||
          upgradeTarget !== null
        ) {
          return;
        }
        setIsMapOpen((open) => {
          const next = !open;
          if (next) safeExitPointerLock();
          else requestLockIfDesktop();
          return next;
        });
        return;
      }

      if (e.code === kb.interact) {
        if (activeBookSlotIdx !== null) {
          e.preventDefault();
          setActiveBookSlotIdx(null);
          return;
        }
        if (activeSign !== null) {
          e.preventDefault();
          setActiveSign(null);
          return;
        }
        if (activeGrinderId !== null) {
          e.preventDefault();
          setActiveGrinderId(null);
          setActiveGrinderSnapshot(null);
          return;
        }
        if (isSmithingOpen) {
          e.preventDefault();
          setIsSmithingOpen(false);
          return;
        }
        if (activeTrader !== null) {
          e.preventDefault();
          setActiveTrader(null);
          return;
        }
        if (activeAltarKey !== null) {
          e.preventDefault();
          setActiveAltarKey(null);
          return;
        }
        if (activeFurnaceKey !== null) {
          e.preventDefault();
          setActiveFurnaceKey(null);
          setActiveFurnaceSnapshot(null);
          return;
        }
        if (activeChestId !== null) {
          e.preventDefault();
          soundEngine.playChestOpen(false);
          setActiveChestId(null);
          setActiveChestSnapshot(null);
          return;
        }
        if (activeTotemId !== null) {
          e.preventDefault();
          setActiveTotemId(null);
          setActiveTotemSnapshot(null);
          return;
        }
        if (activeCamel !== null) {
          e.preventDefault();
          setActiveCamel(null);
          return;
        }
        if (upgradeTarget !== null) {
          e.preventDefault();
          setUpgradeTarget(null);
          return;
        }
      }

      if (e.code === kb.inventory) {
        e.preventDefault();
        if (isDead) return;
        if (activeBookSlotIdx !== null) {
          setActiveBookSlotIdx(null);
          return;
        }
        if (activeSign !== null) {
          setActiveSign(null);
          return;
        }
        if (activeGrinderId !== null) {
          setActiveGrinderId(null);
          setActiveGrinderSnapshot(null);
          return;
        }
        if (isMapOpen) {
          setIsMapOpen(false);
          return;
        }
        if (isSmithingOpen) {
          setIsSmithingOpen(false);
          return;
        }
        if (activeTrader !== null) {
          setActiveTrader(null);
          return;
        }
        if (activeAltarKey !== null) {
          setActiveAltarKey(null);
          return;
        }
        if (activeFurnaceKey !== null) {
          setActiveFurnaceKey(null);
          setActiveFurnaceSnapshot(null);
          return;
        }
        if (activeChestId !== null) {
          soundEngine.playChestOpen(false);
          setActiveChestId(null);
          setActiveChestSnapshot(null);
          return;
        }
        if (activeTotemId !== null) {
          setActiveTotemId(null);
          setActiveTotemSnapshot(null);
          return;
        }
        if (activeCamel !== null) {
          setActiveCamel(null);
          return;
        }
        if (upgradeTarget !== null) {
          setUpgradeTarget(null);
          return;
        }
        setIsCraftingOpen((open) => {
          const nextOpen = !open;
          if (nextOpen) {
            safeExitPointerLock();
            soundEngine.playContainerOpen('inventory');
          }
          return nextOpen;
        });
      } else if (e.code === 'Escape') {
        if (isChatOpen) {
          setIsChatOpen(false);
          requestLockIfDesktop();
        } else if (activeBookSlotIdx !== null) {
          setActiveBookSlotIdx(null);
        } else if (activeSign !== null) {
          setActiveSign(null);
        } else if (activeGrinderId !== null) {
          setActiveGrinderId(null);
          setActiveGrinderSnapshot(null);
        } else if (isMapOpen) {
          setIsMapOpen(false);
        } else if (isCraftingOpen) setIsCraftingOpen(false);
        else if (isSmithingOpen) setIsSmithingOpen(false);
        else if (activeTrader !== null) setActiveTrader(null);
        else if (activeAltarKey !== null) setActiveAltarKey(null);
        else if (activeFurnaceKey !== null) {
          setActiveFurnaceKey(null);
          setActiveFurnaceSnapshot(null);
        } else if (activeChestId !== null) {
          soundEngine.playChestOpen(false);
          setActiveChestId(null);
          setActiveChestSnapshot(null);
        } else if (activeTotemId !== null) {
          setActiveTotemId(null);
          setActiveTotemSnapshot(null);
        } else if (activeCamel !== null) {
          setActiveCamel(null);
        } else if (upgradeTarget !== null) {
          setUpgradeTarget(null);
        } else if (hasStarted && !isDead) {
          setIsPaused((p) => !p);
        }
      } else if (e.code.startsWith('Digit')) {
        const num = parseInt(e.code.replace('Digit', ''), 10);
        if (num >= 1 && num <= 9) setSelectedHotbar(num - 1);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (
        isChatOpen ||
        isCraftingOpen ||
        isSmithingOpen ||
        isMapOpen ||
        activeTrader !== null ||
        activeAltarKey !== null ||
        activeFurnaceKey !== null ||
        activeChestId !== null ||
        activeGrinderId !== null ||
        activeSign !== null ||
        activeBookSlotIdx !== null ||
        activeTotemId !== null ||
        activeCamel !== null ||
        upgradeTarget !== null ||
        isPaused
      )
        return;
      setSelectedHotbar((prev) => (e.deltaY > 0 ? (prev + 1) % 9 : (prev + 8) % 9));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [
    hasStarted,
    isDead,
    isChatOpen,
    isCraftingOpen,
    isSmithingOpen,
    isMapOpen,
    activeTrader,
    activeAltarKey,
    activeFurnaceKey,
    activeChestId,
    activeGrinderId,
    activeSign,
    activeBookSlotIdx,
    activeTotemId,
    activeCamel,
    upgradeTarget,
    isPaused,
    settings.pcControls.keybindings,
    requestLockIfDesktop,
  ]);

  const handleStartCraft = useCallback(
    (recipe: Recipe, amount: number) => {
      const waterCost = (recipe.waterNeeded ?? 0) * amount;
      if (waterCost > 0) {
        const availWater =
          slotsRef.current.reduce((sum, s) => sum + (s?.waterStored ?? 0), 0) +
          (offhandRef.current?.waterStored ?? 0);
        if (availWater < waterCost) {
          pushToast(
            'Не хватает воды в ведре',
            `Нужно воды: ${waterCost} ед. (ведро остаётся)`,
            'warning',
          );
          return;
        }
      }
      const scaledReqs = recipe.ingredients.map((ing) => ({
        itemId: ing.itemId,
        count: ing.count * amount,
      }));
      if (!consumeResourcesSync(scaledReqs)) return;
      if (waterCost > 0) {
        let remWater = waterCost;
        const nextSlots = [...slotsRef.current];
        for (let i = 0; i < nextSlots.length && remWater > 0; i++) {
          const s = nextSlots[i];
          if (s && s.waterStored && s.waterStored > 0) {
            const take = Math.min(s.waterStored, remWater);
            nextSlots[i] = { ...s, waterStored: s.waterStored - take };
            remWater -= take;
          }
        }
        slotsRef.current = nextSlots;
        setSlots(nextSlots);
        if (remWater > 0 && offhandRef.current?.waterStored && offhandRef.current.waterStored > 0) {
          const take = Math.min(offhandRef.current.waterStored, remWater);
          const nextOff = {
            ...offhandRef.current,
            waterStored: offhandRef.current.waterStored - take,
          };
          offhandRef.current = nextOff;
          setOffhand(nextOff);
        }
      }
      soundEngine.playCraftStart();

      const itemsToQueue: CraftQueueItem[] = [];
      for (let i = 0; i < amount; i++) {
        itemsToQueue.push({
          uid: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          recipeId: recipe.id,
          outputItem: recipe.outputItem,
          outputCount: recipe.outputCount,
          totalSeconds: recipe.craftSeconds,
          remainingSeconds: recipe.craftSeconds,
          ingredients: recipe.ingredients,
          waterRefund: recipe.waterNeeded ?? 0,
        });
      }
      setCraftQueue((prev) => [...prev, ...itemsToQueue]);
    },
    [consumeResourcesSync, pushToast],
  );

  const handleCancelCraft = useCallback(
    (uid: string) => {
      setCraftQueue((prev) => {
        const item = prev.find((q) => q.uid === uid);
        if (!item) return prev;
        soundEngine.playCraftCancel();
        window.setTimeout(() => {
          for (const ing of item.ingredients) {
            addItemToInventory(ing.itemId, ing.count);
          }
          if (item.waterRefund && item.waterRefund > 0) {
            let rem = item.waterRefund;
            const nextSlots = [...slotsRef.current];
            for (let i = 0; i < nextSlots.length && rem > 0; i++) {
              const s = nextSlots[i];
              if (s && s.waterCapacity !== undefined) {
                const cur = s.waterStored ?? 0;
                if (cur < s.waterCapacity) {
                  const add = Math.min(s.waterCapacity - cur, rem);
                  nextSlots[i] = { ...s, waterStored: cur + add };
                  rem -= add;
                }
              }
            }
            slotsRef.current = nextSlots;
            setSlots(nextSlots);
            if (rem > 0 && offhandRef.current && offhandRef.current.waterCapacity !== undefined) {
              const cur = offhandRef.current.waterStored ?? 0;
              if (cur < offhandRef.current.waterCapacity) {
                const add = Math.min(offhandRef.current.waterCapacity - cur, rem);
                const nextOff = { ...offhandRef.current, waterStored: cur + add };
                offhandRef.current = nextOff;
                setOffhand(nextOff);
              }
            }
          }
          pushToast(
            'Крафт отменён',
            `Ресурсы возвращены за ${ITEMS[item.outputItem].name}`,
            'info',
          );
        }, 0);
        return prev.filter((q) => q.uid !== uid);
      });
    },
    [addItemToInventory, pushToast],
  );

  const handleSwapSlots = useCallback((fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;

    const canStackPair = (src: InventorySlot | null, dst: InventorySlot | null): boolean => {
      if (!src || !dst) return false;
      const maxStack = ITEMS[src.itemId].stackSize;
      return (
        src.itemId === dst.itemId &&
        maxStack > 1 &&
        src.maxDurability === undefined &&
        dst.maxDurability === undefined &&
        !src.mod &&
        !dst.mod &&
        src.waterCapacity === undefined &&
        dst.waterCapacity === undefined &&
        !src.bookData &&
        !dst.bookData &&
        dst.count < maxStack
      );
    };

    if (fromIdx === -1 || toIdx === -1) {
      const bagIdx = fromIdx === -1 ? toIdx : fromIdx;
      const curBag = slotsRef.current[bagIdx] ?? null;
      const curOff = offhandRef.current;
      const src = fromIdx === -1 ? curOff : curBag;
      const dst = toIdx === -1 ? curOff : curBag;
      const nextSlots = [...slotsRef.current];

      if (canStackPair(src, dst) && src && dst) {
        const maxStack = ITEMS[src.itemId].stackSize;
        const moveAmt = Math.min(maxStack - dst.count, src.count);
        const rem = src.count - moveAmt;
        const nextDst: InventorySlot = { ...dst, count: dst.count + moveAmt };
        const nextSrc: InventorySlot | null = rem > 0 ? { ...src, count: rem } : null;
        if (fromIdx === -1) {
          offhandRef.current = nextSrc;
          setOffhand(nextSrc);
          nextSlots[bagIdx] = nextDst;
        } else {
          nextSlots[bagIdx] = nextSrc;
          offhandRef.current = nextDst;
          setOffhand(nextDst);
        }
        slotsRef.current = nextSlots;
        setSlots(nextSlots);
        soundEngine.playUiClick();
        return;
      }

      nextSlots[bagIdx] = curOff;
      slotsRef.current = nextSlots;
      setSlots(nextSlots);
      offhandRef.current = curBag;
      setOffhand(curBag);
      soundEngine.playUiClick();
      return;
    }

    setSlots((prev) => {
      const next = [...prev];
      const src = next[fromIdx];
      const dst = next[toIdx];
      if (canStackPair(src, dst) && src && dst) {
        const maxStack = ITEMS[src.itemId].stackSize;
        const moveAmt = Math.min(maxStack - dst.count, src.count);
        next[toIdx] = { ...dst, count: dst.count + moveAmt };
        const rem = src.count - moveAmt;
        next[fromIdx] = rem > 0 ? { ...src, count: rem } : null;
        return next;
      }
      next[fromIdx] = dst;
      next[toIdx] = src;
      return next;
    });
    soundEngine.playUiClick();
  }, []);

  const handleHalfSplitSlot = useCallback(
    (slotIdx: number) => {
      const src = slotIdx === -1 ? offhandRef.current : slotsRef.current[slotIdx];
      if (!src || src.count <= 1) return;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable =
        maxStack > 1 &&
        src.maxDurability === undefined &&
        !src.mod &&
        src.waterCapacity === undefined &&
        !src.bookData;
      if (!stackable) return;

      const splitAmt = Math.floor(src.count / 2);
      if (splitAmt <= 0) return;
      const remAmt = src.count - splitAmt;
      const limit = activeSlotLimitRef.current;
      const next = [...slotsRef.current];
      const emptyIdx = next.findIndex((s, i) => i < limit && i !== slotIdx && !s);
      if (emptyIdx === -1) {
        pushToast('Нет свободного слота', 'Освободите слот для разделения стака', 'warning');
        return;
      }
      next[emptyIdx] = { ...src, count: splitAmt };
      if (slotIdx === -1) {
        const nextOff: InventorySlot = { ...src, count: remAmt };
        offhandRef.current = nextOff;
        setOffhand(nextOff);
      } else {
        next[slotIdx] = { ...src, count: remAmt };
      }
      slotsRef.current = next;
      setSlots(next);
      soundEngine.playUiClick();
    },
    [pushToast],
  );

  const handleMoveOneSlot = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx) return;
      const src = fromIdx === -1 ? offhandRef.current : slotsRef.current[fromIdx];
      if (!src) return;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable =
        maxStack > 1 &&
        src.maxDurability === undefined &&
        !src.mod &&
        src.waterCapacity === undefined &&
        !src.bookData;
      if (!stackable || src.count <= 1) {
        handleSwapSlots(fromIdx, toIdx);
        return;
      }

      const dst = toIdx === -1 ? offhandRef.current : slotsRef.current[toIdx];
      const canPlaceIntoDst =
        !dst ||
        (dst.itemId === src.itemId &&
          dst.maxDurability === undefined &&
          !dst.mod &&
          dst.waterCapacity === undefined &&
          !dst.bookData &&
          dst.count < maxStack);
      if (!canPlaceIntoDst) return;

      const nextSrc: InventorySlot = { ...src, count: src.count - 1 };
      const nextDst: InventorySlot = dst ? { ...dst, count: dst.count + 1 } : { ...src, count: 1 };
      const next = [...slotsRef.current];

      if (fromIdx === -1) {
        offhandRef.current = nextSrc;
        setOffhand(nextSrc);
      } else {
        next[fromIdx] = nextSrc;
      }

      if (toIdx === -1) {
        offhandRef.current = nextDst;
        setOffhand(nextDst);
      } else {
        next[toIdx] = nextDst;
      }

      slotsRef.current = next;
      setSlots(next);
      soundEngine.playUiClick();
    },
    [handleSwapSlots],
  );

  const handleQuickMoveSlot = useCallback((slotIdx: number) => {
    const limit = activeSlotLimitRef.current;
    const isStackable = (s: InventorySlot): boolean => {
      const maxStack = ITEMS[s.itemId].stackSize;
      return (
        maxStack > 1 &&
        s.maxDurability === undefined &&
        !s.mod &&
        s.waterCapacity === undefined &&
        !s.bookData
      );
    };

    if (slotIdx === -1) {
      const src = offhandRef.current;
      if (!src) return;
      const next = [...slotsRef.current];
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable = isStackable(src);
      let remaining = src.count;

      if (stackable) {
        for (let i = 0; i < limit && remaining > 0; i++) {
          const dst = next[i];
          if (dst && dst.itemId === src.itemId && isStackable(dst) && dst.count < maxStack) {
            const addAmt = Math.min(maxStack - dst.count, remaining);
            next[i] = { ...dst, count: dst.count + addAmt };
            remaining -= addAmt;
          }
        }
      }
      for (let i = 0; i < limit && remaining > 0; i++) {
        if (!next[i]) {
          const addAmt = Math.min(maxStack, remaining);
          next[i] = { ...src, count: addAmt };
          remaining -= addAmt;
        }
      }
      if (remaining < src.count) {
        slotsRef.current = next;
        setSlots(next);
        const remOff = remaining > 0 ? { ...src, count: remaining } : null;
        offhandRef.current = remOff;
        setOffhand(remOff);
        soundEngine.playUiClick();
      }
      return;
    }

    const src = slotsRef.current[slotIdx];
    if (!src) return;
    if (limit <= 9 && slotIdx >= 9) return;
    const fromHotbar = slotIdx >= 0 && slotIdx < 9;
    const startIdx = fromHotbar ? 9 : 0;
    const endIdx = fromHotbar ? limit : Math.min(9, limit);
    if (startIdx >= endIdx) return;

    const next = [...slotsRef.current];
    const maxStack = ITEMS[src.itemId].stackSize;
    const stackable = isStackable(src);
    let remaining = src.count;

    if (stackable) {
      for (let i = startIdx; i < endIdx && remaining > 0; i++) {
        const dst = next[i];
        if (dst && dst.itemId === src.itemId && isStackable(dst) && dst.count < maxStack) {
          const addAmt = Math.min(maxStack - dst.count, remaining);
          next[i] = { ...dst, count: dst.count + addAmt };
          remaining -= addAmt;
        }
      }
    }
    for (let i = startIdx; i < endIdx && remaining > 0; i++) {
      if (!next[i]) {
        const addAmt = Math.min(maxStack, remaining);
        next[i] = { ...src, count: addAmt };
        remaining -= addAmt;
      }
    }

    if (remaining < src.count) {
      next[slotIdx] = remaining > 0 ? { ...src, count: remaining } : null;
      slotsRef.current = next;
      setSlots(next);
      soundEngine.playUiClick();
    }
  }, []);

  const selectedHotbarRef = useRef(selectedHotbar);
  selectedHotbarRef.current = selectedHotbar;

  const handleSwapMainAndOffhand = useCallback(() => {
    handleSwapSlots(selectedHotbarRef.current, -1);
  }, [handleSwapSlots]);

  const consumeSlotItem = useCallback((slotIdx: number) => {
    if (slotIdx === -1) {
      const cur = offhandRef.current;
      if (!cur) return;
      const nextOff = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
      offhandRef.current = nextOff;
      setOffhand(nextOff);
      return;
    }
    setSlots((prev) => {
      const s = prev[slotIdx];
      if (!s) return prev;
      const next = [...prev];
      if (s.count <= 1) next[slotIdx] = null;
      else next[slotIdx] = { ...s, count: s.count - 1 };
      return next;
    });
  }, []);

  const handleUseActiveTool = useCallback(
    (cost = 1, slotIdx?: number) => {
      if (gameModeRef.current === 'creative') return;
      const stepCost = Math.max(1, Math.round(cost));
      const targetIdx = slotIdx ?? selectedHotbarRef.current;
      if (targetIdx === -1) {
        const s = offhandRef.current;
        if (!s || s.durability === undefined) return;
        const nextDur = s.durability - stepCost;
        if (nextDur <= 0) {
          soundEngine.playToolBreak();
          offhandRef.current = null;
          setOffhand(null);
          pushToast('Сломалось!', `${ITEMS[s.itemId].name} пришёл в негодность`, 'warning', s.itemId);
        } else {
          const nextOff = { ...s, durability: nextDur };
          offhandRef.current = nextOff;
          setOffhand(nextOff);
        }
        return;
      }
      const s = slotsRef.current[targetIdx];
      if (!s || s.durability === undefined) return;
      const nextDur = s.durability - stepCost;
      if (nextDur <= 0) {
        soundEngine.playToolBreak();
        setSlots((prev) => {
          const next = [...prev];
          next[targetIdx] = null;
          return next;
        });
        pushToast('Сломалось!', `${ITEMS[s.itemId].name} пришёл в негодность`, 'warning', s.itemId);
      } else {
        setSlots((prev) => {
          const cur = prev[targetIdx];
          if (!cur || cur.durability === undefined) return prev;
          const next = [...prev];
          const rem = cur.durability - stepCost;
          next[targetIdx] = rem <= 0 ? null : { ...cur, durability: rem };
          return next;
        });
      }
    },
    [pushToast],
  );

  const handleModifyHeldItem = useCallback(() => {
    const hb = selectedHotbarRef.current;
    const slot = slotsRef.current[hb];
    if (!slot) {
      pushToast('Возьмите предмет в руку', 'Выберите в хотбаре оружие, инструмент или броню', 'warning');
      return;
    }
    if (slot.mod) {
      pushToast('Уже модифицировано', 'Предмет уже имеет улучшение', 'warning', slot.itemId);
      return;
    }
    const req = getModRequirementForItem(slot.itemId);
    if (!req) {
      pushToast('Нельзя улучшить', 'Этот предмет не поддерживает модификацию', 'warning', slot.itemId);
      return;
    }
    if (
      gameModeRef.current === 'survival' &&
      !consumeResourcesSync([{ itemId: req.ingredient, count: req.count }])
    ) {
      pushToast(
        'Не хватает трофеев',
        `Нужно: ${ITEMS[req.ingredient].name} ×${req.count}`,
        'warning',
      );
      return;
    }

    const baseMax = slot.maxDurability ?? ITEMS[slot.itemId].maxDurability ?? 50;
    const curDur = slot.durability ?? baseMax;
    const modifiedSlot: InventorySlot = {
      ...slot,
      mod: req.mod,
      maxDurability: baseMax + 50,
      durability: curDur + 50,
    };

    setSlots((prev) => {
      const next = [...prev];
      next[hb] = modifiedSlot;
      return next;
    });
    soundEngine.playSmithingHammer();
    pushToast(
      `${ITEMS[slot.itemId].name}`,
      `Добавлено: ${ITEM_MOD_LABELS[req.mod]} (+50 прочности)`,
      'craft',
      slot.itemId,
    );
  }, [consumeResourcesSync, pushToast]);

  const handleTradeBarter = useCallback(
    (giveSilver: number, takeItem: ItemId, takeCount: number) => {
      if (gameModeRef.current === 'survival') {
        if (playerRef.current.silver < giveSilver) {
          pushToast(
            'Недостаточно серебра',
            `Нужно: ${giveSilver} серебра`,
            'warning',
          );
          return;
        }
        setPlayer((p) => ({
          ...p,
          silver: Math.max(0, p.silver - giveSilver),
        }));
      }
      addItemToInventory(takeItem, takeCount);
      if (activeTrader) {
        const updated = traderBridgeRef.current?.recordTrade(activeTrader.mobId);
        if (updated) {
          setActiveTrader(updated);
          if (updated.tradesCompleted === 2) {
            pushToast(
              'Доверие старателя!',
              'Открыты ещё 2 особых предложения обмена',
              'craft',
            );
          }
        }
      }
      soundEngine.playCoinTrade();
      pushToast(
        'Покупка завершена!',
        `Получено: ${ITEMS[takeItem].name} ×${takeCount}`,
        'craft',
        takeItem,
      );
    },
    [activeTrader, addItemToInventory, pushToast],
  );

  const handleOpenResourceSack = useCallback(
    (slotIdx: number) => {
      const slot = slotIdx === -1 ? offhandRef.current : slotsRef.current[slotIdx];
      if (!slot || slot.itemId !== ItemId.ResourceSack) return;

      if (slotIdx === -1) {
        const cur = offhandRef.current;
        if (cur && cur.itemId === ItemId.ResourceSack) {
          const nextOff = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
          offhandRef.current = nextOff;
          setOffhand(nextOff);
        }
      } else {
        setSlots((prev) => {
          const cur = prev[slotIdx];
          if (!cur || cur.itemId !== ItemId.ResourceSack) return prev;
          const next = [...prev];
          next[slotIdx] = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
          return next;
        });
      }

      const silverGain = 2 + Math.floor(Math.random() * 3); // 2..4
      const rolledLoot: { itemId: ItemId; count: number }[] = [
        { itemId: ItemId.IronIngot, count: Math.floor(Math.random() * 3) }, // 0..2
        { itemId: ItemId.Hide, count: 2 + Math.floor(Math.random() * 3) }, // 2..4
        { itemId: ItemId.Sinew, count: 1 + Math.floor(Math.random() * 3) }, // 1..3
        { itemId: ItemId.Coal, count: 1 + Math.floor(Math.random() * 2) }, // 1..2
        { itemId: ItemId.RawMeat, count: 3 + Math.floor(Math.random() * 3) }, // 3..5
      ];

      handleGainSilver(silverGain);
      const summaryParts = [`Серебро +${silverGain}`];
      for (const entry of rolledLoot) {
        if (entry.count > 0) {
          addItemToInventory(entry.itemId, entry.count);
          summaryParts.push(`${ITEMS[entry.itemId].name} ×${entry.count}`);
        }
      }
      soundEngine.playCraftComplete();
      pushToast('Мешок с ресурсами открыт!', summaryParts.join(', '), 'craft', ItemId.ResourceSack);
    },
    [addItemToInventory, handleGainSilver, pushToast],
  );

  const engineCallbacks = useMemo<GameEngineCallbacks>(
    () => ({
      onTargetUpdate: (info) => setTarget(info),
      onAddItem: addItemToInventory,
      onConsumeHeldItem: () => consumeSlotItem(selectedHotbarRef.current),
      onConsumeSlotItem: consumeSlotItem,
      onConsumeResources: consumeResourcesSync,
      onEatHeldItem: () => eatSlotItem(selectedHotbarRef.current),
      onEatSlotItem: eatSlotItem,
      onSwapOffhand: handleSwapMainAndOffhand,
      onUseActiveTool: handleUseActiveTool,
      onPlayerDamage: (rawAmount, source, attackerMobId, poison) => {
        if (gameModeRef.current === 'creative') return;
        const curDiff = difficultyRef.current;
        const isMobDamage =
          Boolean(attackerMobId) ||
          (source !== 'Падение' &&
            source !== 'Взрыв динамита' &&
            source !== 'Взрыв C4' &&
            source !== 'Колючие водоросли' &&
            source !== 'Колючие заросли');
        if (curDiff === 'adventure' && isMobDamage) return;

        let scaledRaw = rawAmount;
        if (isMobDamage) {
          if (curDiff === 'easy') scaledRaw = rawAmount * 0.5;
          else if (curDiff === 'hardcore' || curDiff === 'nightmare') scaledRaw = rawAmount * 1.25;
        }

        // Compute live armor reduction & thorns from armorRef
        const curArmor = armorRef.current;
        let defenseSum = 0;
        let hasThorns = false;
        const brokenPieces: ItemId[] = [];
        const nextArmor = { ...curArmor };
        let armorChanged = false;
        const drainArmor =
          source !== 'Колючие заросли' &&
          source !== 'Кактус' &&
          source !== 'Переохлаждение' &&
          source !== 'Тепловой удар';

        for (const k of ['head', 'chest', 'legs', 'feet'] as ArmorSlotType[]) {
          const piece = curArmor[k];
          if (!piece) continue;
          const def = ITEMS[piece.itemId];
          if (def.armorDefense) defenseSum += def.armorDefense;
          if (piece.mod === 'thorns') hasThorns = true;
          if (drainArmor && piece.durability !== undefined) {
            armorChanged = true;
            const nextDur = piece.durability - 1;
            if (nextDur <= 0) {
              nextArmor[k] = null;
              brokenPieces.push(piece.itemId);
            } else {
              nextArmor[k] = { ...piece, durability: nextDur };
            }
          }
        }

        // Passive offhand shield mitigation (10% regular, 25% reinforced = +15% better)
        const offSlot = offhandRef.current;
        const shieldDef = offSlot ? ITEMS[offSlot.itemId] : null;
        const shieldReduction = shieldDef?.shieldDefense ?? 0;
        if (drainArmor && shieldReduction > 0 && offSlot && offSlot.durability !== undefined) {
          const nextShieldDur = offSlot.durability - 1;
          if (nextShieldDur <= 0) {
            offhandRef.current = null;
            setOffhand(null);
            soundEngine.playToolBreak();
            pushToast('Щит сломался!', ITEMS[offSlot.itemId].name, 'warning', offSlot.itemId);
          } else {
            const nextOff: InventorySlot = { ...offSlot, durability: nextShieldDur };
            offhandRef.current = nextOff;
            setOffhand(nextOff);
          }
        }

        // Reflect 25% damage back to attacking mob if tough armor has 'шипы'
        if (hasThorns && attackerMobId) {
          const reflectDmg = Number((scaledRaw * 0.25).toFixed(2));
          thornsReflectRef.current?.(attackerMobId, reflectDmg);
        }

        const maxDefCap = defenseSum > 1.05 ? 0.86 : 0.8;
        const clampedDef = Math.min(maxDefCap, defenseSum);
        let reduced = Number((scaledRaw * (1 - clampedDef)).toFixed(1));
        if (shieldReduction > 0) {
          reduced = Number((reduced * (1 - shieldReduction)).toFixed(1));
        }
        const hasSeaEarringsNow =
          curArmor.magic?.itemId === ItemId.SeaEarrings ||
          curArmor.magic2?.itemId === ItemId.SeaEarrings;
        if (seaEarringsEndsAtRef.current > performance.now() && hasSeaEarringsNow) {
          reduced = Number((reduced * 0.1).toFixed(1));
        }

        // Pearl Necklace absorption (up to 100 damage across equipped magic/magic2 necklace slots)
        for (const mk of ['magic', 'magic2'] as const) {
          if (reduced <= 0) break;
          const mSlot = nextArmor[mk];
          if (!mSlot || mSlot.itemId !== ItemId.PearlNecklace) continue;
          const curAbs = Math.max(0, Math.min(100, mSlot.absorbedDamage ?? 0));
          const capLeft = Math.max(0, 100 - curAbs);
          if (capLeft <= 0) continue;
          const absorb = Math.min(reduced, capLeft);
          if (absorb > 0) {
            const nextAbs = Number(Math.min(100, curAbs + absorb).toFixed(1));
            nextArmor[mk] = { ...mSlot, absorbedDamage: nextAbs };
            armorChanged = true;
            reduced = Number(Math.max(0, reduced - absorb).toFixed(1));
            if (curAbs < 100 && nextAbs >= 100) {
              pushToast(
                'Ожерелье заряжено (100/100)',
                'Нажмите [R] для разряда в ближайшего моба',
                'craft',
                ItemId.PearlNecklace,
              );
            }
          }
        }

        if (armorChanged) {
          setArmor(nextArmor);
          for (const brokenId of brokenPieces) {
            pushToast('Броня сломалась!', ITEMS[brokenId].name, 'warning', brokenId);
          }
        }
        lastHurtAtMsRef.current = Date.now();
        setPlayerInjured(true);
        soundEngine.playHurt();
        setDamageFlash(0.68);
        (
          window as unknown as { __triggerGameShake?: (v: number) => void }
        ).__triggerGameShake?.(0.35);
        setPlayer((p) => {
          const nextHp = Math.max(0, Number((p.hp - reduced).toFixed(1)));
          if (nextHp <= 0 && p.hp > 0 && attackerMobId) {
            window.setTimeout(() => {
              lichHealBridgeRef.current?.(attackerMobId);
            }, 0);
          }
          const extraPoisonRemaining =
            poison && poison.poisonSecs > 0
              ? Math.max(p.poisonRemaining, poison.poisonSecs)
              : p.poisonRemaining;
          const extraPoisonPending =
            poison && poison.poisonSecs > 0
              ? p.poisonDamagePending + poison.poisonSecs * poison.poisonDps
              : p.poisonDamagePending;
          const nextStunRemaining = poison?.stunSecs
            ? Math.max(p.stunRemaining, poison.stunSecs)
            : p.stunRemaining;
          return {
            ...p,
            hp: nextHp,
            poisonRemaining: extraPoisonRemaining,
            poisonDamagePending: extraPoisonPending,
            stunRemaining: nextStunRemaining,
          };
        });
        if (poison?.stunSecs && poison.stunSecs > 0) {
          pushToast('Оглушение!', `${source} оглушил вас на ${poison.stunSecs}с`, 'warning');
        } else if (poison && poison.poisonSecs > 0) {
          pushToast('Заражение!', `${source} наложил яд (${poison.poisonSecs}с)`, 'warning');
        } else if (reduced >= 1.5) {
          pushToast(`Урон: -${reduced} ХП`, `Источник: ${source}`, 'warning');
        }
      },
      onBucketUpdate: (slotIdx, waterStored) => {
        if (slotIdx === -1) {
          const cur = offhandRef.current;
          if (!cur || cur.waterCapacity === undefined) return;
          const nextOff: InventorySlot = {
            ...cur,
            waterStored: Math.max(0, Math.min(cur.waterCapacity, waterStored)),
          };
          offhandRef.current = nextOff;
          setOffhand(nextOff);
          return;
        }
        setSlots((prev) => {
          const cur = prev[slotIdx];
          if (!cur || cur.waterCapacity === undefined) return prev;
          const next = [...prev];
          next[slotIdx] = {
            ...cur,
            waterStored: Math.max(0, Math.min(cur.waterCapacity, waterStored)),
          };
          return next;
        });
      },
      onBossHudUpdate: (boss) => setBossHud(boss),
      onAltarRitualComplete: (altarKey) => {
        setActiveRitualKeys((prev) => {
          if (!prev.has(altarKey)) return prev;
          const next = new Set(prev);
          next.delete(altarKey);
          return next;
        });
        setSpentAltarKeys((prev) =>
          prev.includes(altarKey) ? prev : [...prev, altarKey],
        );
      },
      onProximityChange: (nearWorkbench, nearFurnace) => {
        setPlayer((p) =>
          p.nearWorkbench === nearWorkbench && p.nearFurnace === nearFurnace
            ? p
            : { ...p, nearWorkbench, nearFurnace },
        );
      },
      onUnderwaterChange: (isUnderwater, isInfectedUnderwater = false) => {
        setPlayer((p) =>
          p.isUnderwater === isUnderwater &&
          Boolean(p.isInfectedUnderwater) === isInfectedUnderwater
            ? p
            : { ...p, isUnderwater, isInfectedUnderwater },
        );
      },
      onCycleTimeUpdate: (sec) => setCycleSeconds(sec),
      onFlyingChange: (flying) => setIsFlying(flying),
      onCameraModeChange: (mode) => setCameraMode(mode),
      onWeatherChange: (raining) => {
        setIsRaining(raining);
        if (raining) {
          pushToast('Начался дождь', 'В лесу стало пасмурнее на ближайшие 5 минут', 'info');
        }
      },
      onActivityUpdate: (rate) => {
        activityLevelRef.current = rate;
      },
      onHungerSpend: (amount) => {
        if (gameModeRef.current === 'creative') return;
        const curDiff = difficultyRef.current;
        if (curDiff === 'adventure') return;
        const diffMult = curDiff === 'easy' ? 0.5 : 1.0;
        const noSat = curDiff === 'hardcore' || curDiff === 'nightmare';
        setPlayer((p) => {
          const satMult = !noSat && p.saturationRemaining > 0.05 ? 0.25 : 1.0;
          const intoxMult = p.intoxicationRemaining > 0.05 ? 1.5 : 1.0;
          return {
            ...p,
            hunger: Math.max(
              0,
              Number((p.hunger - amount * diffMult * satMult * intoxMult).toFixed(2)),
            ),
          };
        });
      },
      onOpenWorkbench: () => setIsCraftingOpen(true),
      onOpenSmithing: () => setIsSmithingOpen(true),
      onOpenTrader: (trader) => setActiveTrader(trader),
      onOpenAltar: (altarKey) => setActiveAltarKey(altarKey),
      onOpenFurnace: (furnace) => {
        setActiveFurnaceKey(furnace.key);
        setActiveFurnaceSnapshot({ ...furnace });
      },
      onFurnaceTickUpdate: (furnace) => setActiveFurnaceSnapshot(furnace),
      onOpenChest: (chestId) => {
        let c = chestsRef.current.get(chestId);
        if (!c) {
          c = {
            id: chestId,
            isLarge: false,
            slots: Array.from({ length: 18 }, () => null),
            partnerId: null,
          };
          chestsRef.current.set(chestId, c);
        }
        const adjId = !c.isLarge
          ? chestBridgeRef.current?.findAdjacentSingleId(chestId) ?? null
          : null;
        setCanCombineChest(Boolean(adjId));
        setActiveChestId(chestId);
        setActiveChestSnapshot({ ...c, slots: [...c.slots] });
      },
      onOpenSlumChest: (chestId, lootSeed) => {
        let c = chestsRef.current.get(chestId);
        if (!c) {
          let s = (lootSeed >>> 0) || 1;
          const nextRand = () => {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
          };
          const slumSlots: (InventorySlot | null)[] = Array.from({ length: 18 }, () => null);
          let idx = 0;
          slumSlots[idx++] = createItemSlot(ItemId.Wheat, 2 + Math.floor(nextRand() * 3));
          slumSlots[idx++] = createItemSlot(ItemId.WheatSeeds, 1 + Math.floor(nextRand() * 4));
          const coalCnt = Math.floor(nextRand() * 2);
          if (coalCnt > 0) {
            slumSlots[idx++] = createItemSlot(ItemId.Coal, coalCnt);
          }
          if (nextRand() < 0.25) {
            slumSlots[idx++] = createItemSlot(ItemId.ResourceSack, 1);
          }
          c = {
            id: chestId,
            isLarge: false,
            level: 1,
            slots: slumSlots,
            partnerId: null,
          };
          chestsRef.current.set(chestId, c);
        }
        setCanCombineChest(false);
        setActiveChestId(chestId);
        setActiveChestSnapshot({ ...c, slots: [...c.slots] });
      },
      onOpenShipChest: (chestId, lootSeed) => {
        let c = chestsRef.current.get(chestId);
        if (!c) {
          let s = (lootSeed >>> 0) || 1;
          const nextRand = () => {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
          };
          const shipSlots: (InventorySlot | null)[] = Array.from({ length: 18 }, () => null);
          let idx = 0;
          shipSlots[idx++] = createItemSlot(ItemId.Coal, 2 + Math.floor(nextRand() * 4));
          shipSlots[idx++] = createItemSlot(ItemId.IronIngot, 1 + Math.floor(nextRand() * 2));
          if (nextRand() < 0.1) {
            shipSlots[idx++] = createItemSlot(ItemId.ResourceSack, 1);
          }
          if (nextRand() < 0.2) {
            shipSlots[idx++] = createItemSlot(ItemId.Pearl, 1);
          }
          if (nextRand() < 0.5) {
            shipSlots[idx++] = createItemSlot(ItemId.ClamShell, 1);
          }
          shipSlots[idx++] = createItemSlot(ItemId.Bread, 1 + Math.floor(nextRand() * 4));
          shipSlots[idx++] = createItemSlot(ItemId.Thread, 4 + Math.floor(nextRand() * 5));
          shipSlots[idx++] = createItemSlot(ItemId.Sinew, 2 + Math.floor(nextRand() * 2));
          c = {
            id: chestId,
            isLarge: false,
            level: 1,
            slots: shipSlots,
            partnerId: null,
          };
          chestsRef.current.set(chestId, c);
        }
        setCanCombineChest(false);
        setActiveChestId(chestId);
        setActiveChestSnapshot({ ...c, slots: [...c.slots] });
      },
      onBreakShipChest: (chestId, lootSeed) => {
        const existing = chestsRef.current.get(chestId);
        if (existing) {
          chestsRef.current.delete(chestId);
          for (const sl of existing.slots) {
            if (sl) addExactSlotToInventory(sl);
          }
        } else {
          let s = (lootSeed >>> 0) || 1;
          const nextRand = () => {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
          };
          addItemToInventory(ItemId.Coal, 2 + Math.floor(nextRand() * 4));
          addItemToInventory(ItemId.IronIngot, 1 + Math.floor(nextRand() * 2));
          if (nextRand() < 0.1) addItemToInventory(ItemId.ResourceSack, 1);
          if (nextRand() < 0.2) addItemToInventory(ItemId.Pearl, 1);
          if (nextRand() < 0.5) addItemToInventory(ItemId.ClamShell, 1);
          addItemToInventory(ItemId.Bread, 1 + Math.floor(nextRand() * 4));
          addItemToInventory(ItemId.Thread, 4 + Math.floor(nextRand() * 5));
          addItemToInventory(ItemId.Sinew, 2 + Math.floor(nextRand() * 2));
        }
        setActiveChestId((cur) => {
          if (cur === chestId) {
            setActiveChestSnapshot(null);
            return null;
          }
          return cur;
        });
      },
      onChestPlace: (stationId, adjacentSingleId) => {
        const newChest: ChestState = {
          id: stationId,
          isLarge: false,
          level: 1,
          slots: Array.from({ length: 18 }, () => null),
          partnerId: null,
        };
        if (adjacentSingleId) {
          const adjChest = chestsRef.current.get(adjacentSingleId) ?? {
            id: adjacentSingleId,
            isLarge: false,
            level: 1,
            slots: Array.from({ length: 18 }, () => null),
            partnerId: null,
          };
          const mergedLevel: 1 | 2 = adjChest.level === 2 ? 2 : 1;
          const halfLen = mergedLevel === 2 ? 24 : 18;
          const leftSlots = [
            ...adjChest.slots,
            ...Array.from({ length: Math.max(0, halfLen - adjChest.slots.length) }, () => null),
          ].slice(0, halfLen);
          const rightSlots = Array.from({ length: halfLen }, () => null);
          const merged: ChestState = {
            id: adjacentSingleId,
            isLarge: true,
            level: mergedLevel,
            slots: [...leftSlots, ...rightSlots],
            partnerId: stationId,
          };
          chestsRef.current.set(adjacentSingleId, merged);
          chestsRef.current.set(stationId, merged);
          if (mergedLevel === 2) {
            chestBridgeRef.current?.setChestLevel(adjacentSingleId, 2);
          }
          if (activeLobbyRef.current) {
            sendMp({ type: 'world:chest_update', chest: merged });
          }
          pushToast(
            'Большой сундук',
            `Два сундука объединились в хранилище на ${halfLen * 2} слотов`,
            'craft',
            ItemId.Chest,
          );
        } else {
          chestsRef.current.set(stationId, newChest);
          if (activeLobbyRef.current) {
            sendMp({ type: 'world:chest_update', chest: newChest });
          }
        }
      },
      onChestBreak: (stationId) => {
        const c = chestsRef.current.get(stationId);
        if (!c) return;
        if (c.isLarge && c.partnerId) {
          const survivorId = stationId === c.id ? c.partnerId : c.id;
          const halfLen = c.level === 2 ? 24 : 18;
          const keptSlots = c.slots.slice(0, halfLen);
          const droppedSlots = c.slots.slice(halfLen, halfLen * 2);
          const survivorChest: ChestState = {
            id: survivorId,
            isLarge: false,
            level: c.level ?? 1,
            slots: keptSlots,
            partnerId: null,
          };
          chestsRef.current.delete(stationId);
          chestsRef.current.set(survivorId, survivorChest);
          for (const s of droppedSlots) {
            if (s) addExactSlotToInventory(s);
          }
        } else {
          chestsRef.current.delete(stationId);
          for (const s of c.slots) {
            if (s) addExactSlotToInventory(s);
          }
        }
        setActiveChestId((cur) => {
          if (cur === stationId) {
            setActiveChestSnapshot(null);
            return null;
          }
          return cur;
        });
      },
      onOpenGrinder: (grinder) => {
        grindersRef.current.set(grinder.id, { ...grinder });
        setActiveGrinderId(grinder.id);
        setActiveGrinderSnapshot({ ...grinder });
      },
      onGrinderTickUpdate: (grinder) => {
        setActiveGrinderSnapshot({ ...grinder });
      },
      onGrinderBreak: (stationId) => {
        const g = grindersRef.current.get(stationId);
        if (g) {
          grindersRef.current.delete(stationId);
          if (g.inputCount > 0) addItemToInventory(ItemId.Planks, g.inputCount);
          if (g.outputCount > 0) addItemToInventory(ItemId.Cellulose, g.outputCount);
        }
        setActiveGrinderId((cur) => {
          if (cur === stationId) {
            setActiveGrinderSnapshot(null);
            return null;
          }
          return cur;
        });
      },
      onOpenSign: (signId, text) => {
        setActiveSign({ id: signId, text });
      },
      onSignBreak: (signId) => {
        setActiveSign((cur) => (cur?.id === signId ? null : cur));
      },
      onOpenBook: (slotIdx) => {
        safeExitPointerLock();
        setActiveBookSlotIdx(slotIdx);
      },
      onActivateUltimate: () => {
        const m1 = armorRef.current.magic;
        const m2 = armorRef.current.magic2;
        const equipped = [m1, m2].filter((s): s is InventorySlot => Boolean(s));
        const hasRing = equipped.some((s) => s.itemId === ItemId.ReinforcementRing);
        const hasEarrings = equipped.some((s) => s.itemId === ItemId.SeaEarrings);
        const hasNecklace = equipped.some((s) => s.itemId === ItemId.PearlNecklace);
        if (!hasRing && !hasEarrings && !hasNecklace) {
          return null;
        }
        let activateRing = false;
        let activateEarrings = false;
        let dischargePearlDmg = 0;

        if (hasRing && reinforcementCooldownRef.current <= 0) {
          const cd = gameModeRef.current === 'creative' ? 5 : 60;
          reinforcementCooldownRef.current = cd;
          setReinforcementCooldown(cd);
          activateRing = true;
        }
        if (hasEarrings && seaEarringsCooldownRef.current <= 0) {
          const cd = gameModeRef.current === 'creative' ? 5 : 30;
          seaEarringsCooldownRef.current = cd;
          setSeaEarringsCooldown(cd);
          seaEarringsActiveRef.current = 7.0;
          seaEarringsEndsAtRef.current = performance.now() + 7000;
          setSeaEarringsActive(7.0);
          activateEarrings = true;
        }
        if (hasNecklace) {
          dischargePearlDmg = equipped
            .filter((s) => s.itemId === ItemId.PearlNecklace)
            .reduce((sum, s) => sum + Math.max(0, s.absorbedDamage ?? 0), 0);
        }

        if (!activateRing && !activateEarrings && dischargePearlDmg <= 0) {
          if (hasEarrings && seaEarringsCooldownRef.current > 0) {
            pushToast(
              'Морские серьги перезаряжаются',
              `Подождите ${Math.ceil(seaEarringsCooldownRef.current)}с`,
              'warning',
              ItemId.SeaEarrings,
            );
          } else if (hasRing && reinforcementCooldownRef.current > 0) {
            pushToast(
              'Кольцо перезаряжается',
              `Подождите ${Math.ceil(reinforcementCooldownRef.current)}с`,
              'warning',
              ItemId.ReinforcementRing,
            );
          } else if (hasNecklace) {
            pushToast(
              'Ожерелье не заряжено (0/100)',
              'Получите урон, чтобы накопить заряд для разряда',
              'warning',
              ItemId.PearlNecklace,
            );
          }
          return null;
        }

        return { activateRing, activateEarrings, dischargePearlDmg };
      },
      onConfirmPearlDischarged: () => {
        setArmor((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const mk of ['magic', 'magic2'] as const) {
            const slot = next[mk];
            if (slot && slot.itemId === ItemId.PearlNecklace && (slot.absorbedDamage ?? 0) > 0) {
              next[mk] = { ...slot, absorbedDamage: 0 };
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      onOctopusBlackout: () => {
        if (blackoutTimerRef.current !== null) {
          window.clearInterval(blackoutTimerRef.current);
          blackoutTimerRef.current = null;
        }
        setOctopusBlackoutOpacity(1);
        const startAt = performance.now();
        blackoutTimerRef.current = window.setInterval(() => {
          const elapsedMs = performance.now() - startAt;
          if (elapsedMs < 420) return;
          const fade = 1 - (elapsedMs - 420) / 280;
          if (fade <= 0) {
            setOctopusBlackoutOpacity(0);
            if (blackoutTimerRef.current !== null) {
              window.clearInterval(blackoutTimerRef.current);
              blackoutTimerRef.current = null;
            }
          } else {
            setOctopusBlackoutOpacity(fade);
          }
        }, 30);
      },
      onHealChannelChange: (remaining, total, label) => {
        setPlayer((p) =>
          p.healChannelRemaining === remaining &&
          p.healChannelTotal === total &&
          p.healChannelLabel === label
            ? p
            : {
                ...p,
                healChannelRemaining: remaining,
                healChannelTotal: total,
                healChannelLabel: label,
              },
        );
      },
      onCompleteHealChannel: (slotIdx, itemId) => {
        if (gameModeRef.current === 'survival') {
          if (slotIdx === -1) {
            const cur = offhandRef.current;
            if (cur && cur.itemId === itemId) {
              const nextOff = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
              offhandRef.current = nextOff;
              setOffhand(nextOff);
            }
          } else {
            setSlots((prev) => {
              const cur = prev[slotIdx];
              if (!cur || cur.itemId !== itemId) return prev;
              const next = [...prev];
              next[slotIdx] = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
              return next;
            });
          }
        }
        soundEngine.playCraftComplete();
        if (itemId === ItemId.Bandage) {
          setPlayer((p) => {
            const nextStacks = Math.min(5, p.bandageStacks + 1);
            return {
              ...p,
              healChannelRemaining: 0,
              healChannelTotal: 0,
              healChannelLabel: '',
              bandageHotRemaining: 6,
              bandageStacks: nextStacks,
            };
          });
          pushToast(
            'Повязка наложена',
            '+3 ХП за 6 сек (эффект суммируется)',
            'craft',
            ItemId.Bandage,
          );
        } else if (itemId === ItemId.HealingSalve) {
          setPlayer((p) => ({
            ...p,
            hp: Math.min(p.maxHp, Number((p.hp + 5).toFixed(1))),
            healChannelRemaining: 0,
            healChannelTotal: 0,
            healChannelLabel: '',
          }));
          pushToast(
            'Мазь применена!',
            'Мгновенно восстановлено +5 ХП',
            'craft',
            ItemId.HealingSalve,
          );
        }
      },
      onPlayerInked: (seconds) => {
        if (gameModeRef.current === 'creative') return;
        setPlayer((p) => ({
          ...p,
          inkBlotRemaining: Math.max(p.inkBlotRemaining, seconds),
        }));
      },
      onOpenTotem: (totemId) => {
        let t = totemsRef.current.get(totemId);
        if (!t) {
          t = {
            id: totemId,
            x: 128,
            y: 12,
            z: 128,
            charges: 3,
            maxCharges: 30,
            registeredPlayers: [],
          };
          totemsRef.current.set(totemId, t);
        }
        setActiveTotemId(totemId);
        setActiveTotemSnapshot({
          ...t,
          registeredPlayers: [...t.registeredPlayers],
        });
      },
      onTotemPlace: (station: PlacedStationInfo) => {
        const created: TotemState = {
          id: station.id,
          x: station.x,
          y: station.y,
          z: station.z,
          charges: 3,
          maxCharges: 30,
          registeredPlayers: [],
        };
        totemsRef.current.set(station.id, created);
        totemBridgeRef.current?.setTotemLit(station.id, true);
        if (activeLobbyRef.current) {
          sendMp({ type: 'world:totem_update', totem: created });
        }
        setTotemVersion((v) => v + 1);
      },
      onTotemBreak: (stationId) => {
        totemsRef.current.delete(stationId);
        if (boundTotemIdRef.current === stationId) {
          setBoundTotemId('');
          pushToast(
            'Тотем разрушен!',
            'Точка возрождения сброшена на прежнюю',
            'warning',
          );
        }
        setActiveTotemId((cur) => {
          if (cur === stationId) {
            setActiveTotemSnapshot(null);
            return null;
          }
          return cur;
        });
        setTotemVersion((v) => v + 1);
      },
      onConsumeTotemCharge: (totemId) => {
        const t = totemsRef.current.get(totemId);
        if (!t) return;
        const nextCharges = Math.max(0, t.charges - 1);
        const updated: TotemState = {
          ...t,
          charges: nextCharges,
          registeredPlayers: [...t.registeredPlayers],
        };
        totemsRef.current.set(totemId, updated);
        totemBridgeRef.current?.setTotemLit(totemId, nextCharges > 0);
        if (activeLobbyRef.current) {
          sendMp({ type: 'world:totem_update', totem: updated });
        }
        setTotemVersion((v) => v + 1);
        if (nextCharges === 0) {
          pushToast(
            'Тотем разрядился!',
            'Подпитайте тотем склянкой с заразой для следующего возрождения',
            'warning',
            ItemId.InfectedFlask,
          );
        }
      },
      onDropSlotItem: handleDropSlotItem,
      onPickupDroppedItem: addExactSlotToInventory,
      onBuildWheelOpenChange: (open) => {
        setIsBuildWheelOpen(open);
        if (!open && hoveredBuildId) {
          setSelectedBuildId(hoveredBuildId);
          setHoveredBuildId(null);
        }
      },
      onOpenUpgradeModal: (piece) => setUpgradeTarget(piece),
      onGainXp: handleGainXp,
      onGainSilver: handleGainSilver,
      onAttackCooldownChange: (remaining, total) => setAttackCooldown({ remaining, total }),
      onBowChargeChange: (charge) => setBowCharge(charge),
      onSpearChargeChange: (progress, maxSeconds) =>
        setSpearCharge(progress > 0.01 && maxSeconds > 0 ? { progress, maxSeconds } : null),
      onInteractHoldChange: (hold) => setInteractHold(hold),
      onHasArrow: handleHasArrow,
      onConsumeArrow: handleConsumeArrow,
      onOpenChat: () => setIsChatOpen(true),
      onHitMarker: (info) => {
        setHitMarker(info);
        if (hitMarkerTimerRef.current !== null) {
          window.clearTimeout(hitMarkerTimerRef.current);
        }
        hitMarkerTimerRef.current = window.setTimeout(() => {
          setHitMarker(null);
          hitMarkerTimerRef.current = null;
        }, 480);
      },
      onDebugInfoUpdate: (info) => setDebugInfo(info),
      onMapExplore: () => setMapVersion((v) => v + 1),
      onAmbientTempUpdate: (tempC, inTundra) => {
        setIsTundraWeather((prev) => (prev === inTundra ? prev : inTundra));
        setPlayer((p) => (p.ambientTempC === tempC ? p : { ...p, ambientTempC: tempC }));
      },
      onOpenCamel: (camel) => {
        safeExitPointerLock();
        setActiveCamel(camel);
      },
      onMountedCamelChange: (camelId, camelName) => {
        setMountedCamel(camelId ? { id: camelId, name: camelName || 'Верблюд' } : null);
        setPlayer((p) => (p.mountedCamelId === camelId ? p : { ...p, mountedCamelId: camelId }));
      },
      onToast: pushToast,
      onLockChange: () => {},
      onLocalPoseUpdate: (pose) => {
        if (!activeLobbyRef.current) return;
        const curArmor = armorRef.current;
        const curP = playerRef.current;
        sendMp({
          type: 'player:pose',
          ...pose,
          hp: curP.hp,
          maxHp: curP.maxHp,
          isDead: curP.hp <= 0,
          armor: {
            head: curArmor.head?.itemId ?? null,
            chest: curArmor.chest?.itemId ?? null,
            legs: curArmor.legs?.itemId ?? null,
            feet: curArmor.feet?.itemId ?? null,
            backpack: curArmor.backpack?.itemId ?? null,
          },
        });
      },
      onLocalBlockEdits: (edits) => {
        if (!activeLobbyRef.current || edits.length === 0) return;
        sendMp({ type: 'world:block_set', edits });
      },
      onLocalBuildingPlace: (building) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:building_place', building });
      },
      onLocalBuildingUpdate: (building) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:building_update', building });
      },
      onLocalBuildingRemove: (buildingId) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:building_remove', buildingId });
      },
      onLocalTorchPlace: (torch) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:torch_place', torch });
      },
      onLocalTorchRemove: (torchId) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:torch_remove', torchId });
      },
      onLocalStationPlace: (station) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:station_place', station });
      },
      onLocalStationRemove: (stationId) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:station_remove', stationId });
      },
      onLocalSignUpdate: (sign) => {
        if (!activeLobbyRef.current) return;
        sendMp({ type: 'world:sign_update', sign });
      },
      onPvpHit: (targetAccountId, damage, isCrit, dirX, dirZ) => {
        if (!activeLobbyRef.current?.settings.friendlyFire) return;
        sendMp({
          type: 'pvp:hit',
          targetAccountId,
          damage,
          isCrit,
          dirX,
          dirZ,
        });
      },
    }),
    [
      addExactSlotToInventory,
      addItemToInventory,
      consumeResourcesSync,
      consumeSlotItem,
      eatSlotItem,
      handleConsumeArrow,
      handleDropSlotItem,
      handleGainSilver,
      handleGainXp,
      handleHasArrow,
      handleSwapMainAndOffhand,
      handleUseActiveTool,
      hoveredBuildId,
      pushToast,
    ],
  );

  const insertIntoFurnace = (kind: 'input' | 'fuel', itemId: ItemId, insertAll = false) => {
    if (!activeFurnaceKey) return;
    const f = furnacesRef.current.get(activeFurnaceKey);
    if (!f) return;

    const available = slotsRef.current.reduce(
      (sum, s) => (s && s.itemId === itemId ? sum + s.count : sum),
      0,
    );
    const amount = insertAll
      ? gameModeRef.current === 'creative'
        ? Math.max(available, 64)
        : available
      : 1;
    if (amount <= 0) return;

    if (kind === 'input') {
      if (f.inputItem && f.inputItem !== itemId) return;
      if (gameModeRef.current === 'survival' && !consumeResourcesSync([{ itemId, count: amount }])) {
        return;
      }
      f.inputItem = itemId;
      f.inputCount += amount;
    } else {
      if (f.fuelItem && f.fuelItem !== itemId) return;
      if (gameModeRef.current === 'survival' && !consumeResourcesSync([{ itemId, count: amount }])) {
        return;
      }
      f.fuelItem = itemId;
      f.fuelCount += amount;
    }
    soundEngine.playUiClick();
    setActiveFurnaceSnapshot({ ...f });
    if (activeLobbyRef.current) {
      sendMp({ type: 'world:furnace_update', furnace: { ...f } });
    }
  };

  const takeFromFurnace = (kind: 'input' | 'fuel' | 'output') => {
    if (!activeFurnaceKey) return;
    const f = furnacesRef.current.get(activeFurnaceKey);
    if (!f) return;
    if (kind === 'input' && f.inputItem && f.inputCount > 0) {
      addItemToInventory(f.inputItem, f.inputCount);
      f.inputItem = null;
      f.inputCount = 0;
    } else if (kind === 'fuel' && f.fuelItem && f.fuelCount > 0) {
      addItemToInventory(f.fuelItem, f.fuelCount);
      f.fuelItem = null;
      f.fuelCount = 0;
    } else if (kind === 'output' && f.outputItem && f.outputCount > 0) {
      addItemToInventory(f.outputItem, f.outputCount);
      f.outputItem = null;
      f.outputCount = 0;
    }
    setActiveFurnaceSnapshot({ ...f });
    if (activeLobbyRef.current) {
      sendMp({ type: 'world:furnace_update', furnace: { ...f } });
    }
  };

  const refreshActiveChest = (c: ChestState) => {
    const copy: ChestState = { ...c, slots: [...c.slots] };
    setActiveChestSnapshot(copy);
    if (activeLobbyRef.current) {
      sendMp({ type: 'world:chest_update', chest: copy });
    }
    const adjId = !c.isLarge
      ? chestBridgeRef.current?.findAdjacentSingleId(c.id) ?? null
      : null;
    setCanCombineChest(Boolean(adjId));
  };

  const transferChestToPlayer = (chestIdx: number, count?: number, transferAllSame = false) => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c) return;
    const baseSrc = c.slots[chestIdx];
    if (!baseSrc) return;

    const targetItemId = baseSrc.itemId;
    const limit = activeSlotLimitRef.current;
    const nextPlayer = [...slotsRef.current];
    const indices = transferAllSame
      ? c.slots
          .map((s, idx) => (s && s.itemId === targetItemId ? idx : -1))
          .filter((idx) => idx >= 0)
      : [chestIdx];

    let totalMoved = 0;
    for (const idx of indices) {
      const src = c.slots[idx];
      if (!src) continue;
      const moveTotal = count && !transferAllSame ? Math.min(count, src.count) : src.count;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable =
        maxStack > 1 &&
        src.maxDurability === undefined &&
        !src.mod &&
        src.waterCapacity === undefined &&
        !src.bookData;

      let remaining = moveTotal;
      if (stackable) {
        for (let i = 0; i < limit && remaining > 0; i++) {
          const dst = nextPlayer[i];
          if (
            dst &&
            dst.itemId === src.itemId &&
            dst.maxDurability === undefined &&
            !dst.mod &&
            dst.waterCapacity === undefined &&
            !dst.bookData &&
            dst.count < maxStack
          ) {
            const addAmt = Math.min(maxStack - dst.count, remaining);
            nextPlayer[i] = { ...dst, count: dst.count + addAmt };
            remaining -= addAmt;
          }
        }
      }
      for (let i = 0; i < limit && remaining > 0; i++) {
        if (!nextPlayer[i]) {
          const addAmt = Math.min(maxStack, remaining);
          nextPlayer[i] = { ...src, count: addAmt };
          remaining -= addAmt;
        }
      }

      const moved = moveTotal - remaining;
      if (moved > 0) {
        totalMoved += moved;
        if (moved >= src.count) {
          c.slots[idx] = null;
        } else {
          c.slots[idx] = { ...src, count: src.count - moved };
        }
      }
    }

    if (totalMoved <= 0) {
      pushToast('Инвентарь переполнен', 'Освободите место в сумке', 'warning');
      return;
    }

    slotsRef.current = nextPlayer;
    setSlots(nextPlayer);
    soundEngine.playUiClick();
    refreshActiveChest(c);
  };

  const transferPlayerToChest = (playerIdx: number, count?: number, transferAllSame = false) => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c) return;
    const baseSrc = slotsRef.current[playerIdx];
    if (!baseSrc) return;

    const targetItemId = baseSrc.itemId;
    const limit = activeSlotLimitRef.current;
    const nextPlayer = [...slotsRef.current];
    const indices = transferAllSame
      ? nextPlayer
          .slice(0, limit)
          .map((s, idx) => (s && s.itemId === targetItemId ? idx : -1))
          .filter((idx) => idx >= 0)
      : [playerIdx];

    let totalMoved = 0;
    for (const idx of indices) {
      const src = nextPlayer[idx];
      if (!src) continue;
      const moveTotal = count && !transferAllSame ? Math.min(count, src.count) : src.count;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable =
        maxStack > 1 &&
        src.maxDurability === undefined &&
        !src.mod &&
        src.waterCapacity === undefined &&
        !src.bookData;

      let remaining = moveTotal;
      if (stackable) {
        for (let i = 0; i < c.slots.length && remaining > 0; i++) {
          const dst = c.slots[i];
          if (
            dst &&
            dst.itemId === src.itemId &&
            dst.maxDurability === undefined &&
            !dst.mod &&
            dst.waterCapacity === undefined &&
            !dst.bookData &&
            dst.count < maxStack
          ) {
            const addAmt = Math.min(maxStack - dst.count, remaining);
            c.slots[i] = { ...dst, count: dst.count + addAmt };
            remaining -= addAmt;
          }
        }
      }
      for (let i = 0; i < c.slots.length && remaining > 0; i++) {
        if (!c.slots[i]) {
          const addAmt = Math.min(maxStack, remaining);
          c.slots[i] = { ...src, count: addAmt };
          remaining -= addAmt;
        }
      }

      const moved = moveTotal - remaining;
      if (moved > 0) {
        totalMoved += moved;
        if (moved >= src.count) {
          nextPlayer[idx] = null;
        } else {
          nextPlayer[idx] = { ...src, count: src.count - moved };
        }
      }
    }

    if (totalMoved <= 0) {
      pushToast('Сундук переполнен', 'В сундуке больше нет свободных слотов', 'warning');
      return;
    }

    slotsRef.current = nextPlayer;
    setSlots(nextPlayer);
    soundEngine.playUiClick();
    refreshActiveChest(c);
  };

  const handleDepositAllToChest = () => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c) return;
    const limit = activeSlotLimitRef.current;
    const nextPlayer = [...slotsRef.current];
    let anyMoved = false;

    for (let pIdx = 0; pIdx < limit; pIdx++) {
      const src = nextPlayer[pIdx];
      if (!src) continue;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable = maxStack > 1 && src.maxDurability === undefined && !src.mod;
      let remaining = src.count;

      if (stackable) {
        for (let i = 0; i < c.slots.length && remaining > 0; i++) {
          const dst = c.slots[i];
          if (
            dst &&
            dst.itemId === src.itemId &&
            dst.maxDurability === undefined &&
            !dst.mod &&
            dst.count < maxStack
          ) {
            const addAmt = Math.min(maxStack - dst.count, remaining);
            c.slots[i] = { ...dst, count: dst.count + addAmt };
            remaining -= addAmt;
          }
        }
      }
      for (let i = 0; i < c.slots.length && remaining > 0; i++) {
        if (!c.slots[i]) {
          const addAmt = Math.min(maxStack, remaining);
          c.slots[i] = { ...src, count: addAmt };
          remaining -= addAmt;
        }
      }
      const moved = src.count - remaining;
      if (moved > 0) {
        anyMoved = true;
        nextPlayer[pIdx] = remaining <= 0 ? null : { ...src, count: remaining };
      }
    }

    if (anyMoved) {
      setSlots(nextPlayer);
      refreshActiveChest(c);
    }
  };

  const handleTakeAllFromChest = () => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c) return;
    const limit = activeSlotLimitRef.current;
    const nextPlayer = [...slotsRef.current];
    let anyMoved = false;

    for (let cIdx = 0; cIdx < c.slots.length; cIdx++) {
      const src = c.slots[cIdx];
      if (!src) continue;
      const maxStack = ITEMS[src.itemId].stackSize;
      const stackable = maxStack > 1 && src.maxDurability === undefined && !src.mod;
      let remaining = src.count;

      if (stackable) {
        for (let i = 0; i < limit && remaining > 0; i++) {
          const dst = nextPlayer[i];
          if (
            dst &&
            dst.itemId === src.itemId &&
            dst.maxDurability === undefined &&
            !dst.mod &&
            dst.count < maxStack
          ) {
            const addAmt = Math.min(maxStack - dst.count, remaining);
            nextPlayer[i] = { ...dst, count: dst.count + addAmt };
            remaining -= addAmt;
          }
        }
      }
      for (let i = 0; i < limit && remaining > 0; i++) {
        if (!nextPlayer[i]) {
          const addAmt = Math.min(maxStack, remaining);
          nextPlayer[i] = { ...src, count: addAmt };
          remaining -= addAmt;
        }
      }
      const moved = src.count - remaining;
      if (moved > 0) {
        anyMoved = true;
        c.slots[cIdx] = remaining <= 0 ? null : { ...src, count: remaining };
      }
    }

    if (anyMoved) {
      setSlots(nextPlayer);
      refreshActiveChest(c);
    }
  };

  const handleCombineAdjacentChest = () => {
    if (!activeChestId) return;
    const adjId = chestBridgeRef.current?.findAdjacentSingleId(activeChestId);
    if (!adjId) return;
    if (!chestBridgeRef.current?.pairChests(activeChestId, adjId)) return;

    const cCur = chestsRef.current.get(activeChestId) ?? {
      id: activeChestId,
      isLarge: false,
      level: 1,
      slots: Array.from({ length: 18 }, () => null),
      partnerId: null,
    };
    const cAdj = chestsRef.current.get(adjId) ?? {
      id: adjId,
      isLarge: false,
      level: 1,
      slots: Array.from({ length: 18 }, () => null),
      partnerId: null,
    };

    const mergedLevel: 1 | 2 = cCur.level === 2 || cAdj.level === 2 ? 2 : 1;
    const halfLen = mergedLevel === 2 ? 24 : 18;
    const leftSlots = [
      ...cCur.slots,
      ...Array.from({ length: Math.max(0, halfLen - cCur.slots.length) }, () => null),
    ].slice(0, halfLen);
    const rightSlots = [
      ...cAdj.slots,
      ...Array.from({ length: Math.max(0, halfLen - cAdj.slots.length) }, () => null),
    ].slice(0, halfLen);

    const merged: ChestState = {
      id: activeChestId,
      isLarge: true,
      level: mergedLevel,
      slots: [...leftSlots, ...rightSlots],
      partnerId: adjId,
    };
    chestsRef.current.set(activeChestId, merged);
    chestsRef.current.set(adjId, merged);
    if (mergedLevel === 2) {
      chestBridgeRef.current?.setChestLevel(activeChestId, 2);
      chestBridgeRef.current?.setChestLevel(adjId, 2);
    }
    soundEngine.playCraftComplete();
    pushToast(
      'Сундуки объединены',
      `Теперь это большой сундук на ${halfLen * 2} слотов`,
      'craft',
      ItemId.Chest,
    );
    refreshActiveChest(merged);
  };

  const handleSplitLargeChest = () => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c || !c.isLarge || !c.partnerId) return;

    const idA = c.id;
    const idB = c.partnerId;
    chestBridgeRef.current?.unpairChest(idA);

    const halfLen = c.level === 2 ? 24 : 18;
    const chestLevel: 1 | 2 = c.level === 2 ? 2 : 1;
    const chestA: ChestState = {
      id: idA,
      isLarge: false,
      level: chestLevel,
      slots: c.slots.slice(0, halfLen),
      partnerId: null,
    };
    const chestB: ChestState = {
      id: idB,
      isLarge: false,
      level: chestLevel,
      slots: c.slots.slice(halfLen, halfLen * 2),
      partnerId: null,
    };
    chestsRef.current.set(idA, chestA);
    chestsRef.current.set(idB, chestB);

    const activeSingle = activeChestId === idA ? chestA : chestB;
    soundEngine.playBlockPlace();
    pushToast('Сундуки разъединены', 'Содержимое разделено на два сундука', 'info', ItemId.Chest);
    refreshActiveChest(activeSingle);
  };

  const handleUpgradeChest = () => {
    if (!activeChestId) return;
    const c = chestsRef.current.get(activeChestId);
    if (!c || (c.level ?? 1) >= 2) return;
    if (
      gameModeRef.current === 'survival' &&
      !consumeResourcesSync([{ itemId: ItemId.ChitinCloth, count: 1 }])
    ) {
      pushToast(
        'Не хватает хитиновой ткани',
        'Для улучшения сундука до Ур. 2 нужна 1 Хитиновая ткань',
        'warning',
      );
      return;
    }
    const extraPerSection = 6;
    const extraSlots = c.isLarge ? extraPerSection * 2 : extraPerSection;
    c.level = 2;
    c.slots = [...c.slots, ...Array.from({ length: extraSlots }, () => null)];
    chestBridgeRef.current?.setChestLevel(c.id, 2);
    if (c.partnerId) {
      chestBridgeRef.current?.setChestLevel(c.partnerId, 2);
    }
    soundEngine.playCraftComplete();
    pushToast(
      'Сундук улучшен до Ур. 2!',
      `Добавлено +${extraSlots} слотов хранения`,
      'craft',
      ItemId.ChitinCloth,
    );
    refreshActiveChest(c);
  };

  const handleGrinderAddPlanks = (requestedAmount: number) => {
    if (!activeGrinderId || requestedAmount <= 0) return;
    const g = grindersRef.current.get(activeGrinderId);
    if (!g) return;
    let added = requestedAmount;
    if (gameModeRef.current === 'survival') {
      const avail = slotsRef.current.reduce(
        (sum, s) => (s && s.itemId === ItemId.Planks ? sum + s.count : sum),
        0,
      );
      added = Math.min(requestedAmount, avail);
      if (added <= 0) return;
      if (!consumeResourcesSync([{ itemId: ItemId.Planks, count: added }])) return;
    }
    g.inputCount += added;
    soundEngine.playUiClick();
    setActiveGrinderSnapshot({ ...g });
  };

  const handleGrinderTakePlanks = () => {
    if (!activeGrinderId) return;
    const g = grindersRef.current.get(activeGrinderId);
    if (!g || g.inputCount <= 0) return;
    addItemToInventory(ItemId.Planks, g.inputCount);
    g.inputCount = 0;
    g.progress = 0;
    soundEngine.playUiClick();
    setActiveGrinderSnapshot({ ...g });
  };

  const handleGrinderTakeCellulose = () => {
    if (!activeGrinderId) return;
    const g = grindersRef.current.get(activeGrinderId);
    if (!g || g.outputCount <= 0) return;
    addItemToInventory(ItemId.Cellulose, g.outputCount);
    g.outputCount = 0;
    soundEngine.playCraftComplete();
    setActiveGrinderSnapshot({ ...g });
  };

  const handleGrinderRefillCutter = () => {
    if (!activeGrinderId) return;
    const g = grindersRef.current.get(activeGrinderId);
    if (!g) return;
    if (gameModeRef.current === 'creative') {
      g.cutterMaxDurability = 150;
      g.cutterDurability = 150;
      soundEngine.playEquipArmor();
      setActiveGrinderSnapshot({ ...g });
      return;
    }
    const cutterIdx = slotsRef.current.findIndex((s) => s?.itemId === ItemId.Cutter);
    if (cutterIdx === -1) {
      pushToast('Нет резака', 'Скрафтите резак и положите его в инвентарь', 'warning');
      return;
    }
    const cutterSlot = slotsRef.current[cutterIdx];
    if (!cutterSlot) return;
    const maxDur = cutterSlot.maxDurability ?? ITEMS[ItemId.Cutter].maxDurability ?? 150;
    const curDur = cutterSlot.durability ?? maxDur;
    setSlots((prev) => {
      const next = [...prev];
      const cur = next[cutterIdx];
      if (!cur || cur.itemId !== ItemId.Cutter) return prev;
      next[cutterIdx] = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
      return next;
    });
    g.cutterMaxDurability = maxDur;
    g.cutterDurability = curDur;
    soundEngine.playEquipArmor();
    pushToast('Резак установлен', `Прочность: ${curDur}/${maxDur}`, 'craft', ItemId.Cutter);
    setActiveGrinderSnapshot({ ...g });
  };

  const handleSaveSign = useCallback(
    (text: string) => {
      if (!activeSign) return;
      signBridgeRef.current?.updateSignText(activeSign.id, text);
      soundEngine.playUiClick();
    },
    [activeSign],
  );

  const handleOpenBookFromSlot = useCallback((slotIdx: number) => {
    const s = slotIdx === -1 ? offhandRef.current : slotsRef.current[slotIdx];
    if (!s || s.itemId !== ItemId.Book) return;
    safeExitPointerLock();
    setActiveBookSlotIdx(slotIdx);
  }, []);

  const handleSaveBook = useCallback(
    (updated: BookData) => {
      if (activeBookSlotIdx === null) return;
      if (activeBookSlotIdx === -1) {
        const cur = offhandRef.current;
        if (!cur || cur.itemId !== ItemId.Book) return;
        const nextOff = { ...cur, bookData: updated };
        offhandRef.current = nextOff;
        setOffhand(nextOff);
      } else {
        setSlots((prev) => {
          const cur = prev[activeBookSlotIdx];
          if (!cur || cur.itemId !== ItemId.Book) return prev;
          const next = [...prev];
          next[activeBookSlotIdx] = { ...cur, bookData: updated };
          return next;
        });
      }
      pushToast(
        updated.sealed ? 'Книга запечатана!' : 'Книга сохранена',
        updated.title || 'Безымянная книга',
        updated.sealed ? 'craft' : 'info',
        ItemId.Book,
      );
    },
    [activeBookSlotIdx, pushToast],
  );

  const handleRepairArmor = useCallback(
    (repairTarget: RepairArmorTarget) => {
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync([{ itemId: ItemId.ChitinCloth, count: 1 }])
      ) {
        pushToast(
          'Не хватает хитиновой ткани',
          'Для починки брони нужна 1 Хитиновая ткань',
          'warning',
        );
        return;
      }
      if (repairTarget.kind === 'equipped') {
        const piece = armorRef.current[repairTarget.slot];
        if (!piece || piece.durability === undefined || !piece.maxDurability) return;
        const addDur = Math.max(1, Math.round(piece.maxDurability * 0.2));
        const nextDur = Math.min(piece.maxDurability, piece.durability + addDur);
        setArmor((prev) => {
          const cur = prev[repairTarget.slot];
          if (!cur || cur.durability === undefined || !cur.maxDurability) return prev;
          return { ...prev, [repairTarget.slot]: { ...cur, durability: nextDur } };
        });
        soundEngine.playCraftComplete();
        pushToast(
          'Броня починена',
          `${ITEMS[piece.itemId].name}: ${nextDur}/${piece.maxDurability}`,
          'craft',
          ItemId.ChitinCloth,
        );
      } else {
        const piece = slotsRef.current[repairTarget.index];
        if (!piece || piece.durability === undefined || !piece.maxDurability) return;
        const addDur = Math.max(1, Math.round(piece.maxDurability * 0.2));
        const nextDur = Math.min(piece.maxDurability, piece.durability + addDur);
        setSlots((prev) => {
          const cur = prev[repairTarget.index];
          if (!cur || cur.durability === undefined || !cur.maxDurability) return prev;
          const next = [...prev];
          next[repairTarget.index] = { ...cur, durability: nextDur };
          return next;
        });
        soundEngine.playCraftComplete();
        pushToast(
          'Броня починена',
          `${ITEMS[piece.itemId].name}: ${nextDur}/${piece.maxDurability}`,
          'craft',
          ItemId.ChitinCloth,
        );
      }
    },
    [consumeResourcesSync, pushToast],
  );

  const handlePoisonCoatItem = useCallback(
    (slotIdx: number) => {
      const targetSlot = slotsRef.current[slotIdx];
      if (!targetSlot) return;
      const def = ITEMS[targetSlot.itemId];
      if (
        (def.toolKind !== 'weapon' &&
          targetSlot.itemId !== ItemId.Bow &&
          targetSlot.itemId !== ItemId.OctopusBow) ||
        targetSlot.poisonMod
      ) {
        return;
      }
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync([{ itemId: ItemId.ScorpionStinger, count: 4 }])
      ) {
        pushToast(
          'Не хватает жал скорпиона',
          'Нужно 4 × Жало скорпиона для нанесения яда',
          'warning',
        );
        return;
      }
      setSlots((prev) => {
        const cur = prev[slotIdx];
        if (!cur || cur.itemId !== targetSlot.itemId || cur.poisonMod) return prev;
        const next = [...prev];
        next[slotIdx] = { ...cur, poisonMod: true };
        return next;
      });
      soundEngine.playSmithingHammer();
      pushToast(
        'Оружие смазано ядом!',
        `${def.name}: 20% шанс отравить цель на 5с`,
        'craft',
        ItemId.ScorpionStinger,
      );
    },
    [consumeResourcesSync, pushToast],
  );

  const syncCamelState = useCallback((updated: TamedCamelState) => {
    setActiveCamel(updated);
    camelBridgeRef.current?.updateCamelState(updated);
    setMountedCamel((prev) =>
      prev && prev.id === updated.id ? { id: updated.id, name: updated.name } : prev,
    );
  }, []);

  const handleUpdateCamelName = useCallback(
    (rawName: string) => {
      setActiveCamel((prev) => {
        if (!prev) return prev;
        const next: TamedCamelState = { ...prev, name: rawName };
        camelBridgeRef.current?.updateCamelState(next);
        setMountedCamel((m) =>
          m && m.id === next.id ? { id: next.id, name: rawName.trim() || 'Верблюд' } : m,
        );
        return next;
      });
    },
    [],
  );

  const handleFeedCamel = useCallback(
    (foodItemId: ItemId) => {
      if (!activeCamel) return;
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync([{ itemId: foodItemId, count: 1 }])
      ) {
        pushToast('Нет еды', `Не найден предмет: ${ITEMS[foodItemId].name}`, 'warning');
        return;
      }
      const hungerGain = foodItemId === ItemId.CookedCactusFruit ? 30 : 20;
      const updated: TamedCamelState = {
        ...activeCamel,
        hunger: Math.min(activeCamel.maxHunger, activeCamel.hunger + hungerGain),
        hp: Math.min(activeCamel.maxHp, activeCamel.hp + 10),
      };
      syncCamelState(updated);
      soundEngine.playEat(false);
      pushToast(
        `${updated.name} покормлен`,
        `Сытость: ${Math.round(updated.hunger)}/${updated.maxHunger} · ХП: ${updated.hp.toFixed(1)}/${updated.maxHp}`,
        'craft',
        foodItemId,
      );
    },
    [activeCamel, consumeResourcesSync, pushToast, syncCamelState],
  );

  const handleToggleCamelMount = useCallback(() => {
    if (!activeCamel) return;
    if (mountedCamel?.id === activeCamel.id) {
      camelBridgeRef.current?.setMounted(null);
      soundEngine.playUiClick();
    } else {
      camelBridgeRef.current?.setMounted(activeCamel.id);
      setActiveCamel(null);
      soundEngine.playEquipArmor();
      requestLockIfDesktop();
    }
  }, [activeCamel, mountedCamel, requestLockIfDesktop]);

  const handleSwapCamelBackpack = useCallback(
    (bpIdx: 0 | 1, playerSlotIdx: number | null) => {
      if (!activeCamel) return;
      const curBp = activeCamel.backpacks[bpIdx];
      const nextBackpacks: [InventorySlot | null, InventorySlot | null] = [
        activeCamel.backpacks[0] ? { ...activeCamel.backpacks[0] } : null,
        activeCamel.backpacks[1] ? { ...activeCamel.backpacks[1] } : null,
      ];

      if (playerSlotIdx === null) {
        if (!curBp) return;
        nextBackpacks[bpIdx] = null;
        const nextCapacity = (nextBackpacks[0] ? 18 : 0) + (nextBackpacks[1] ? 18 : 0);
        if (activeCamel.cargo.slice(nextCapacity).some(Boolean)) {
          pushToast(
            'Слоты груза заняты',
            'Сначала освободите дополнительные слоты груза верблюда',
            'warning',
          );
          return;
        }
        if (!addExactSlotToInventory(curBp)) {
          pushToast('Инвентарь переполнен', 'Освободите место, чтобы снять рюкзак с верблюда', 'warning');
          return;
        }
        const updated: TamedCamelState = {
          ...activeCamel,
          backpacks: nextBackpacks,
          cargo: activeCamel.cargo.slice(0, nextCapacity),
        };
        syncCamelState(updated);
        soundEngine.playEquipArmor();
        return;
      }

      const pSlot = slotsRef.current[playerSlotIdx];
      if (!pSlot || pSlot.itemId !== ItemId.Backpack || curBp) return;

      setSlots((prev) => {
        const cur = prev[playerSlotIdx];
        if (!cur || cur.itemId !== ItemId.Backpack) return prev;
        const next = [...prev];
        next[playerSlotIdx] = cur.count <= 1 ? null : { ...cur, count: cur.count - 1 };
        return next;
      });
      nextBackpacks[bpIdx] = { ...pSlot, count: 1 };
      const nextCapacity = (nextBackpacks[0] ? 18 : 0) + (nextBackpacks[1] ? 18 : 0);
      const paddedCargo = [...activeCamel.cargo];
      while (paddedCargo.length < nextCapacity) paddedCargo.push(null);
      syncCamelState({
        ...activeCamel,
        backpacks: nextBackpacks,
        cargo: paddedCargo,
      });
      soundEngine.playEquipArmor();
    },
    [activeCamel, addExactSlotToInventory, pushToast, syncCamelState],
  );

  const handleTransferCamelCargo = useCallback(
    (cargoIdx: number, toPlayer: boolean, playerSlotIdx?: number) => {
      if (!activeCamel) return;
      const unlocked =
        (activeCamel.backpacks[0] ? 18 : 0) + (activeCamel.backpacks[1] ? 18 : 0);
      if (cargoIdx < 0 || cargoIdx >= unlocked) return;

      const nextCargo = [...activeCamel.cargo];
      while (nextCargo.length < unlocked) nextCargo.push(null);

      if (toPlayer) {
        const item = nextCargo[cargoIdx];
        if (!item) return;
        if (!addExactSlotToInventory(item)) {
          pushToast('Инвентарь переполнен', 'Освободите место в сумке', 'warning');
          return;
        }
        nextCargo[cargoIdx] = null;
        syncCamelState({ ...activeCamel, cargo: nextCargo });
        soundEngine.playUiClick();
        return;
      }

      if (playerSlotIdx === undefined) return;
      const pSlot = slotsRef.current[playerSlotIdx];
      if (!pSlot || nextCargo[cargoIdx]) return;
      nextCargo[cargoIdx] = { ...pSlot };
      setSlots((prev) => {
        const next = [...prev];
        next[playerSlotIdx] = null;
        return next;
      });
      syncCamelState({ ...activeCamel, cargo: nextCargo });
      soundEngine.playUiClick();
    },
    [activeCamel, addExactSlotToInventory, pushToast, syncCamelState],
  );

  const handleStartWorkbenchUpgrade = useCallback(
    (targetLevel: 2 | 3) => {
      if (targetLevel === 2) {
        if (workbenchLevelRef.current !== 1 || workbenchUpgradeRemainingRef.current > 0) return;
        if (playerRef.current.level < 20) {
          pushToast('Нужен 20 уровень', 'Достигните 20 ур. игрока для улучшения верстака', 'warning');
          return;
        }
        if (!consumeResourcesSync([{ itemId: ItemId.ChitinCloth, count: 2 }])) {
          pushToast('Не хватает материалов', 'Нужны: Хитиновая ткань ×2', 'warning');
          return;
        }
        workbenchUpgradeRemainingRef.current = 120;
        setWorkbenchUpgradeRemaining(120);
        soundEngine.playCraftStart();
        pushToast(
          'Улучшение верстака начато!',
          'Рабочий стол достигнет Ур. 2 через 2 минуты',
          'info',
          ItemId.Workbench,
        );
      } else {
        if (workbenchLevelRef.current !== 2) return;
        if (
          !consumeResourcesSync([
            { itemId: ItemId.Aquamarine, count: 1 },
            { itemId: ItemId.ChitinCloth, count: 2 },
          ])
        ) {
          pushToast(
            'Не хватает материалов',
            'Нужны: Аквамарин ×1 и Хитиновая ткань ×2',
            'warning',
          );
          return;
        }
        workbenchLevelRef.current = 3;
        setWorkbenchLevel(3);
        soundEngine.playLevelUp();
        pushToast(
          'Рабочий стол улучшен до Ур. 3!',
          'Открыты все древние и магические рецепты',
          'craft',
          ItemId.Aquamarine,
        );
      }
    },
    [consumeResourcesSync, pushToast],
  );

  const handleCreativeSetWorkbenchLevel = useCallback(
    (lvl: 1 | 2 | 3) => {
      if (gameModeRef.current !== 'creative') return;
      workbenchUpgradeRemainingRef.current = 0;
      setWorkbenchUpgradeRemaining(0);
      workbenchLevelRef.current = lvl;
      setWorkbenchLevel(lvl);
      soundEngine.playLevelUp();
      pushToast(
        `Рабочий стол: Ур. ${lvl}`,
        'Уровень верстака переключён в креативе',
        'craft',
        ItemId.Workbench,
      );
    },
    [pushToast],
  );

  const handleAddOrUpdateMarker = useCallback((marker: MapMarker) => {
    setMapMarkers((prev) => {
      const exists = prev.some((m) => m.id === marker.id);
      if (exists) return prev.map((m) => (m.id === marker.id ? marker : m));
      return [...prev.slice(-79), marker];
    });
    soundEngine.playUiClick();
  }, []);

  const handleDeleteMarker = useCallback((id: string) => {
    setMapMarkers((prev) => prev.filter((m) => m.id !== id));
    soundEngine.playUiClick();
  }, []);

  const handleMapTeleport = useCallback(
    (wx: number, wz: number) => {
      if (gameModeRef.current !== 'creative') return;
      setTeleportRequest({ x: wx, z: wz, nonce: Date.now() });
      setIsMapOpen(false);
      requestLockIfDesktop();
      pushToast(
        'Телепортация',
        `Перемещение в (${Math.round(wx)}, ${Math.round(wz)})`,
        'info',
      );
    },
    [pushToast, requestLockIfDesktop],
  );

  const handleUpgradeBuilding = (
    buildingId: string,
    targetTier: PlacedBuildingInfo['tier'],
    cost: RecipeIngredient[],
  ) => {
    if (gameModeRef.current === 'survival' && !consumeResourcesSync(cost)) return;
    setUpgradeRequest({ id: buildingId, tier: targetTier, nonce: Date.now() });
    setUpgradeTarget(null);
    pushToast(
      'Постройка улучшена!',
      gameModeRef.current === 'creative' ? 'Режим креатива' : 'Материалы успешно использованы',
      'craft',
    );
    requestLockIfDesktop();
  };

  const handleDeconstructBuilding = useCallback(
    (building: PlacedBuildingInfo) => {
      const removed = buildingBridgeRef.current?.removeBuilding(building.id);
      setUpgradeTarget(null);
      if (removed) {
        if (gameModeRef.current === 'survival') {
          const opt = BUILDING_OPTIONS.find(
            (o) =>
              o.kind === removed.building.kind &&
              o.tier === removed.building.tier,
          );
          if (opt) {
            for (const c of opt.cost) {
              addItemToInventory(c.itemId, c.count);
            }
          }
          if (removed.removedTorchCount > 0) {
            addItemToInventory(ItemId.Torch, removed.removedTorchCount);
          }
        }
        if (activeLobbyRef.current) {
          sendMp({ type: 'world:building_remove', buildingId: building.id });
        }
        soundEngine.playBlockBreak(
          removed.building.tier === 'metal'
            ? 'metal'
            : removed.building.tier === 'brick' || removed.building.tier === 'concrete'
            ? 'stone'
            : 'wood',
        );
        pushToast(
          'Элемент разобран',
          gameModeRef.current === 'creative'
            ? 'Постройка удалена'
            : 'Материалы возвращены в инвентарь',
          'info',
        );
      }
      requestLockIfDesktop();
    },
    [addItemToInventory, pushToast, requestLockIfDesktop],
  );

  const applySnapshotToReactState = useCallback((snap: WorldSaveSnapshot | null, fallbackMode: GameMode) => {
    setGameMode(fallbackMode);
    setCameraMode('first');
    setIsRaining(false);
    setIsTundraWeather(false);
    setActiveCamel(null);
    setMountedCamel(null);
    setCraftQueue([]);
    setTarget(null);
    setDamageFlash(0);
    setActiveFurnaceKey(null);
    setActiveFurnaceSnapshot(null);
    setActiveChestId(null);
    setActiveChestSnapshot(null);
    setActiveGrinderId(null);
    setActiveGrinderSnapshot(null);
    setActiveSign(null);
    setActiveBookSlotIdx(null);
    setActiveTotemId(null);
    setActiveTotemSnapshot(null);
    setIsCraftingOpen(false);
    setIsSmithingOpen(false);
    setIsMapOpen(false);
    setIsChatOpen(false);
    setChatMessages([]);
    setDeadMenuReturn(false);
    exploredChunksRef.current.clear();
    setMapVersion((v) => v + 1);
    setActiveTrader(null);
    setActiveAltarKey(null);
    setActiveRitualKeys(new Set());
    setSpentAltarKeys([]);
    setBossHud(null);
    setUpgradeTarget(null);
    setAttackCooldown({ remaining: 0, total: 0.45 });
    setBowCharge(0);
    setInteractHold(null);
    setHitMarker(null);
    reinforcementCooldownRef.current = 0;
    setReinforcementCooldown(0);
    seaEarringsCooldownRef.current = 0;
    setSeaEarringsCooldown(0);
    seaEarringsActiveRef.current = 0;
    seaEarringsEndsAtRef.current = 0;
    setSeaEarringsActive(0);
    setOctopusBlackoutOpacity(0);
    lastHurtAtMsRef.current = 0;
    setPlayerInjured(false);

    if (!snap) {
      setNightmareRespawnsLeft(1);
      nightmareRespawnsLeftRef.current = 1;
      setIsFlying(false);
      setSlots(createInitialInventory());
      setOffhand(null);
      offhandRef.current = null;
      setArmor({
        head: null,
        chest: null,
        legs: null,
        feet: null,
        backpack: null,
        magic: null,
        magic2: null,
      });
      setSelectedHotbar(0);
      setDiscoveredResources(new Set([ItemId.PointedStick]));
      setCycleSeconds(180);
      setBoundTotemId('');
      setMapMarkers([]);
      setWorkbenchLevel(1);
      workbenchLevelRef.current = 1;
      setWorkbenchUpgradeRemaining(0);
      workbenchUpgradeRemainingRef.current = 0;
      furnacesRef.current.clear();
      chestsRef.current.clear();
      grindersRef.current.clear();
      totemsRef.current.clear();
      setTotemVersion((v) => v + 1);
      setPlayer({
        hp: 20,
        maxHp: 20,
        hunger: 20,
        maxHunger: 20,
        oxygen: 10,
        maxOxygen: 10,
        isUnderwater: false,
        isInfectedUnderwater: false,
        poisonRemaining: 0,
        poisonDamagePending: 0,
        saturationRemaining: 0,
        inkBlotRemaining: 0,
        healChannelRemaining: 0,
        healChannelTotal: 0,
        healChannelLabel: '',
        bandageHotRemaining: 0,
        bandageStacks: 0,
        nearWorkbench: false,
        nearFurnace: false,
        level: 1,
        xp: 0,
        xpToNext: 10,
        critChance: 0.05,
        silver: 0,
        ambientTempC: 16,
        coldLevel: 0,
        heatLevel: 0,
        intoxicationRemaining: 0,
        stunRemaining: 0,
        mountedCamelId: null,
      });
      setWorldAdmins([]);
      return;
    }

    const sanitizeRestoredSlot = (raw: InventorySlot | null | undefined): InventorySlot | null => {
      if (!raw || !ITEMS[raw.itemId]) return null;
      const clean: InventorySlot = { itemId: raw.itemId, count: Math.max(1, raw.count) };
      if (raw.durability !== undefined) clean.durability = raw.durability;
      if (raw.maxDurability !== undefined) clean.maxDurability = raw.maxDurability;
      if (raw.mod) clean.mod = raw.mod;
      if (raw.poisonMod) clean.poisonMod = true;
      if (raw.waterStored !== undefined) clean.waterStored = raw.waterStored;
      if (raw.waterCapacity !== undefined) clean.waterCapacity = raw.waterCapacity;
      if (raw.absorbedDamage !== undefined) {
        clean.absorbedDamage = Math.max(0, Math.min(100, raw.absorbedDamage));
      }
      if (raw.bookData) clean.bookData = raw.bookData;
      return clean;
    };

    const restoredSlots: (InventorySlot | null)[] = Array.from(
      { length: MAX_INVENTORY_SIZE },
      () => null,
    );
    for (const s of snap.slots || []) {
      if (s && s.idx >= 0 && s.idx < MAX_INVENTORY_SIZE && ITEMS[s.itemId]) {
        restoredSlots[s.idx] = sanitizeRestoredSlot(s);
      }
    }
    setSlots(restoredSlots);
    const restoredOffhand = sanitizeRestoredSlot(snap.offhand);
    setOffhand(restoredOffhand);
    offhandRef.current = restoredOffhand;
    const restoredMagic = sanitizeRestoredSlot(snap.armor?.magic);
    const restoredMagic2 = sanitizeRestoredSlot(snap.armor?.magic2);
    setArmor({
      head: sanitizeRestoredSlot(snap.armor?.head),
      chest: sanitizeRestoredSlot(snap.armor?.chest),
      legs: sanitizeRestoredSlot(snap.armor?.legs),
      feet: sanitizeRestoredSlot(snap.armor?.feet),
      backpack: sanitizeRestoredSlot(snap.armor?.backpack),
      magic: restoredMagic,
      magic2: restoredMagic2,
    });
    setSelectedHotbar(Math.max(0, Math.min(8, snap.selectedHotbar ?? 0)));
    setDiscoveredResources(
      new Set(
        snap.discoveredItems && snap.discoveredItems.length > 0
          ? snap.discoveredItems
          : [ItemId.PointedStick],
      ),
    );
    setIsFlying(Boolean(snap.isFlying));
    setCycleSeconds(typeof snap.cycleSeconds === 'number' ? snap.cycleSeconds : 180);
    setBoundTotemId(snap.boundTotemId || '');
    setSpentAltarKeys(Array.isArray(snap.spentAltarKeys) ? [...snap.spentAltarKeys] : []);
    setMapMarkers(Array.isArray(snap.mapMarkers) ? [...snap.mapMarkers] : []);
    setWorldAdmins(Array.isArray(snap.admins) ? [...snap.admins] : []);
    const wbLevel: 1 | 2 | 3 =
      snap.workbenchLevel === 3 ? 3 : snap.workbenchLevel === 2 ? 2 : 1;
    setWorkbenchLevel(wbLevel);
    workbenchLevelRef.current = wbLevel;
    const wbRem =
      typeof snap.workbenchUpgradeRemaining === 'number'
        ? Math.max(0, snap.workbenchUpgradeRemaining)
        : 0;
    setWorkbenchUpgradeRemaining(wbRem);
    workbenchUpgradeRemainingRef.current = wbRem;

    furnacesRef.current.clear();
    for (const f of snap.furnaces || []) {
      furnacesRef.current.set(f.key, { ...f });
    }
    chestsRef.current.clear();
    for (const c of snap.chests || []) {
      const restoredChest: ChestState = {
        id: c.id,
        isLarge: Boolean(c.isLarge),
        level: c.level === 2 ? 2 : 1,
        partnerId: c.partnerId ?? null,
        slots: [...c.slots],
      };
      chestsRef.current.set(c.id, restoredChest);
      if (c.partnerId) chestsRef.current.set(c.partnerId, restoredChest);
    }
    grindersRef.current.clear();
    for (const g of snap.grinders || []) {
      grindersRef.current.set(g.id, { ...g });
    }
    totemsRef.current.clear();
    for (const t of snap.totems || []) {
      totemsRef.current.set(t.id, {
        ...t,
        registeredPlayers: [...(t.registeredPlayers || [])],
      });
    }
    setTotemVersion((v) => v + 1);
    const nmLeft =
      typeof snap.nightmareRespawnsLeft === 'number'
        ? Math.max(0, Math.floor(snap.nightmareRespawnsLeft))
        : 1;
    setNightmareRespawnsLeft(nmLeft);
    nightmareRespawnsLeftRef.current = nmLeft;

    const lvl = Math.max(1, Math.min(MAX_LEVEL, Math.floor(snap.level || 1)));
    const restoredMaxOxygen =
      restoredMagic?.itemId === ItemId.BreathAmulet ||
      restoredMagic2?.itemId === ItemId.BreathAmulet
        ? 60
        : 10;
    const restoredHp =
      nmLeft <= 0 && (snap.hp ?? 20) <= 0 ? 0 : Math.max(1, Math.min(20, snap.hp ?? 20));
    setPlayer({
      hp: restoredHp,
      maxHp: 20,
      hunger: Math.max(0, Math.min(20, snap.hunger ?? 20)),
      maxHunger: 20,
      oxygen: Math.max(0, Math.min(restoredMaxOxygen, snap.oxygen ?? restoredMaxOxygen)),
      maxOxygen: restoredMaxOxygen,
      isUnderwater: false,
      isInfectedUnderwater: false,
      poisonRemaining: 0,
      poisonDamagePending: 0,
      saturationRemaining: 0,
      inkBlotRemaining: 0,
      healChannelRemaining: 0,
      healChannelTotal: 0,
      healChannelLabel: '',
      bandageHotRemaining: 0,
      bandageStacks: 0,
      nearWorkbench: false,
      nearFurnace: false,
      level: lvl,
      xp: Math.max(0, snap.xp ?? 0),
      xpToNext: getXpForNextLevel(lvl),
      critChance: getCritChanceForLevel(lvl),
      silver: Math.max(0, snap.silver ?? 0),
      ambientTempC: 16,
      coldLevel: 0,
      heatLevel: 0,
      intoxicationRemaining: 0,
      stunRemaining: 0,
      mountedCamelId: null,
    });
  }, []);

  // Restore initial active world snapshot once on mount if present
  const didInitialRestoreRef = useRef(false);
  useEffect(() => {
    if (didInitialRestoreRef.current) return;
    didInitialRestoreRef.current = true;
    if (savedWorldSnapshot) {
      applySnapshotToReactState(savedWorldSnapshot, activeWorld.gameMode);
    }
  }, [savedWorldSnapshot, activeWorld.gameMode, applySnapshotToReactState]);

  const buildLiveSnapshot = useCallback((): WorldSaveSnapshot | null => {
    const eng = worldSaveBridgeRef.current?.exportSnapshot();
    if (!eng) return null;
    const compactSlots: Array<{ idx: number } & InventorySlot> = [];
    slotsRef.current.forEach((s, idx) => {
      if (s) compactSlots.push({ idx, ...s });
    });

    const uniqueChests = new Map<string, ChestState>();
    chestsRef.current.forEach((c) => {
      uniqueChests.set(c.id, {
        id: c.id,
        isLarge: c.isLarge,
        level: c.level ?? 1,
        partnerId: c.partnerId,
        slots: [...c.slots],
      });
    });

    return {
      ...eng,
      hp: playerRef.current.hp,
      hunger: playerRef.current.hunger,
      oxygen: playerRef.current.oxygen,
      level: playerRef.current.level,
      xp: playerRef.current.xp,
      silver: playerRef.current.silver,
      selectedHotbar: selectedHotbarRef.current,
      boundTotemId: boundTotemIdRef.current,
      discoveredItems: Array.from(discoveredRef.current),
      slots: compactSlots,
      offhand: offhandRef.current ? { ...offhandRef.current } : null,
      armor: { ...armorRef.current },
      furnaces: Array.from(furnacesRef.current.values()).map((f) => ({ ...f })),
      chests: Array.from(uniqueChests.values()),
      totems: Array.from(totemsRef.current.values()).map((t) => ({
        ...t,
        registeredPlayers: [...t.registeredPlayers],
      })),
      grinders: Array.from(grindersRef.current.values()).map((g) => ({ ...g })),
      mapMarkers: [...mapMarkersRef.current],
      admins: [...worldAdminsRef.current],
      workbenchLevel: workbenchLevelRef.current,
      workbenchUpgradeRemaining: workbenchUpgradeRemainingRef.current,
      spentAltarKeys: [...spentAltarKeysRef.current],
      nightmareRespawnsLeft: nightmareRespawnsLeftRef.current,
    };
  }, []);

  const accountRef = useRef(account);
  accountRef.current = account;
  const worldsRef = useRef(worlds);
  worldsRef.current = worlds;
  const activeWorldIdRef = useRef(activeWorldId);
  activeWorldIdRef.current = activeWorldId;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;

  const handleSaveWorld = useCallback(
    async (worldId: string, isAutoSave = false) => {
      const targetMeta = worldsRef.current.find((w) => w.id === worldId);
      if (!targetMeta) return;
      const now = Date.now();
      let snapToSave: WorldSaveSnapshot | null = null;
      if (worldId === activeWorldIdRef.current && hasStartedRef.current) {
        snapToSave = buildLiveSnapshot();
        if (snapToSave) {
          saveLocalWorldSnapshot(worldId, snapToSave);
          setSavedWorldSnapshot(snapToSave);
        }
      } else {
        snapToSave = loadLocalWorldSnapshot(worldId);
      }

      const acc = accountRef.current;
      let synced = Boolean(targetMeta.cloudSynced);
      const updatedMeta: WorldMeta = {
        ...targetMeta,
        gameMode: worldId === activeWorldIdRef.current ? gameModeRef.current : targetMeta.gameMode,
        lastSavedAt: now,
        ownerId: acc?.uid ?? targetMeta.ownerId,
        admins:
          worldId === activeWorldIdRef.current
            ? [...worldAdminsRef.current]
            : targetMeta.admins,
      };

      if (acc && acc.emailVerified) {
        try {
          synced = await saveWorldToCloud(acc, updatedMeta, snapToSave);
        } catch {
          synced = false;
        }
      }
      updatedMeta.cloudSynced = synced;

      setWorlds((prev) => prev.map((w) => (w.id === worldId ? updatedMeta : w)));
      pushToast(
        isAutoSave ? 'Автосохранение мира' : 'Мир сохранён',
        synced
          ? `«${targetMeta.name}» сохранён локально и в облаке`
          : `«${targetMeta.name}» сохранён локально`,
        'craft',
      );
    },
    [buildLiveSnapshot, pushToast],
  );

  // Firebase Auth listener + cloud profile/worlds hydration (with iOS redirect auth completion)
  useEffect(() => {
    void consumeGoogleRedirectResult();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const info = mapFirebaseUser(fbUser);
      setAccount(info);
      if (!info) return;

      try {
        const profile = await loadOrCreateCloudProfile(info, appearanceRef.current);
        if (profile) {
          setAppearance(profile.appearance);
          saveLocalAppearance(profile.appearance);
          if (typeof profile.playtimeSeconds === 'number' && profile.playtimeSeconds > playtimeSecondsRef.current) {
            setPlaytimeSeconds(profile.playtimeSeconds);
            try {
              localStorage.setItem(PLAYTIME_STORAGE_KEY, String(profile.playtimeSeconds));
            } catch {
              // ignore
            }
          }
          if (typeof profile.isPrivateAccount === 'boolean') {
            setSettings((prev) =>
              prev.isPrivateAccount === profile.isPrivateAccount
                ? prev
                : { ...prev, isPrivateAccount: profile.isPrivateAccount! },
            );
          }
        }
      } catch {
        // fallback to local appearance
      }

      try {
        const cloudWorlds = await fetchCloudWorlds(info.uid);
        if (cloudWorlds.length > 0) {
          setWorlds((prev) => {
            const mergedMap = new Map<string, WorldMeta>();
            for (const w of prev) mergedMap.set(w.id, w);
            for (const cw of cloudWorlds) {
              const existing = mergedMap.get(cw.meta.id);
              if (
                !existing ||
                (cw.meta.lastSavedAt ?? 0) >= (existing.lastSavedAt ?? 0)
              ) {
                mergedMap.set(cw.meta.id, cw.meta);
                if (cw.snapshot) {
                  saveLocalWorldSnapshot(cw.meta.id, cw.snapshot);
                }
              }
            }
            return Array.from(mergedMap.values()).sort(
              (a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0),
            );
          });
        }
      } catch {
        // offline or unverified permissions
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleEmailSignIn = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithEmailAccount(email, password);
      return true;
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleEmailRegister = useCallback(
    async (email: string, password: string, displayName: string): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await registerWithEmailAccount(email, password, displayName);
        setAccount(res.user);
        if (res.verificationSent) {
          pushToast(
            'Подтвердите почту',
            `Письмо отправлено на ${res.user.email}`,
            'info',
          );
        }
        return true;
      } catch (err) {
        setAuthError(translateFirebaseAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [pushToast],
  );

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutAccount();
      setAccount(null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleResendVerification = useCallback(async () => {
    setAuthBusy(true);
    try {
      await resendVerificationEmail();
      pushToast('Письмо отправлено', 'Проверьте входящие и папку «Спам»', 'info');
    } catch {
      pushToast('Не удалось отправить письмо', 'Попробуйте чуть позже', 'warning');
    } finally {
      setAuthBusy(false);
    }
  }, [pushToast]);

  const handleRefreshVerification = useCallback(async () => {
    setAuthBusy(true);
    try {
      const updated = await reloadCurrentFirebaseUser();
      setAccount(updated);
      if (updated?.emailVerified) {
        pushToast('Почта подтверждена!', 'Облачные сохранения включены', 'craft');
        await loadOrCreateCloudProfile(updated, appearanceRef.current);
      } else {
        pushToast('Почта пока не подтверждена', 'Перейдите по ссылке из письма', 'warning');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [pushToast]);

  const handleSaveAppearance = useCallback(
    async (next: PlayerAppearance) => {
      setAppearance(next);
      saveLocalAppearance(next);
      const acc = accountRef.current;
      if (acc && acc.emailVerified) {
        try {
          await saveCloudAppearance(acc, next);
        } catch {
          // saved locally
        }
      }
      pushToast('Внешность сохранена', 'Образ персонажа обновлён', 'craft');
    },
    [pushToast],
  );

  const wasDeadRef = useRef(false);
  useEffect(() => {
    if (isDead && !wasDeadRef.current) {
      wasDeadRef.current = true;
      setIsChatOpen(false);
      setActiveCamel(null);
      setMountedCamel(null);
      camelBridgeRef.current?.setMounted(null);
      const dx = Math.round(playerPoseRef.current.x);
      const dz = Math.round(playerPoseRef.current.z);
      const deathTs = Date.now();
      setMapMarkers((prev) => {
        const customs = prev.filter((m) => m.kind !== 'death');
        const prevDeaths = prev
          .filter((m) => m.kind === 'death')
          .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
        const keptPrev = prevDeaths.length > 0 ? prevDeaths[prevDeaths.length - 1] : null;
        const agedList: MapMarker[] = keptPrev
          ? [
              {
                ...keptPrev,
                color: '#9ca3af',
                label: keptPrev.label.includes('(старая)')
                  ? keptPrev.label
                  : `${keptPrev.label} (старая)`,
              },
            ]
          : [];
        const newest: MapMarker = {
          id: `death_${deathTs}_${Math.random().toString(36).slice(2, 5)}`,
          label: `Смерть (${dx}, ${dz})`,
          x: dx,
          z: dz,
          color: '#f8fafc',
          kind: 'death',
          createdAt: deathTs,
        };
        return [...customs.slice(-78), ...agedList, newest];
      });
      const curDiff = difficultyRef.current;
      if (
        gameModeRef.current === 'survival' &&
        (curDiff === 'normal' || curDiff === 'hardcore' || curDiff === 'nightmare')
      ) {
        const collected: InventorySlot[] = [];
        slotsRef.current.forEach((s) => {
          if (s) collected.push({ ...s });
        });
        if (offhandRef.current) collected.push({ ...offhandRef.current });
        (['head', 'chest', 'legs', 'feet', 'backpack', 'magic', 'magic2'] as ArmorSlotType[]).forEach(
          (k) => {
            const piece = armorRef.current[k];
            if (piece) collected.push({ ...piece });
          },
        );

        if (collected.length > 0) {
          let finalLoot = collected;
          if (curDiff === 'hardcore' || curDiff === 'nightmare') {
            const totalUnits = collected.reduce((sum, it) => sum + it.count, 0);
            let toLose = Math.max(1, Math.round(totalUnits * 0.1));
            const pool = collected.map((it) => ({ ...it }));
            while (toLose > 0 && pool.length > 0) {
              const idx = Math.floor(Math.random() * pool.length);
              pool[idx].count -= 1;
              toLose -= 1;
              if (pool[idx].count <= 0) pool.splice(idx, 1);
            }
            finalLoot = pool;
          }

          const emptySlots = Array.from({ length: MAX_INVENTORY_SIZE }, () => null);
          slotsRef.current = emptySlots;
          setSlots(emptySlots);
          offhandRef.current = null;
          setOffhand(null);
          setArmor({
            head: null,
            chest: null,
            legs: null,
            feet: null,
            backpack: null,
            magic: null,
            magic2: null,
          });

          if (finalLoot.length > 0) {
            worldControlBridgeRef.current?.spawnGravestone(finalLoot);
            pushToast(
              'Установлена могилка',
              curDiff === 'hardcore' || curDiff === 'nightmare'
                ? 'Вещи в могилке (-10% лута), уровень сохранён'
                : 'Все вещи перенесены в могилку, уровень сохранён',
              'warning',
            );
          }
        }
      }
    } else if (!isDead) {
      wasDeadRef.current = false;
    }
  }, [isDead, pushToast]);

  const handlePlay = () => {
    if (!mpSessionWorld) {
      const now = Date.now();
      setWorlds((prev) =>
        prev.map((w) => (w.id === activeWorldId ? { ...w, lastPlayedAt: now } : w)),
      );
    }
    setDeadMenuReturn(false);
    setHasStarted(true);
    setIsPaused(false);
    requestLockIfDesktop();
  };

  const handleCreateWorld = useCallback(
    (name: string, seed: number, mode: GameMode, worldDifficulty: WorldDifficulty = 'normal') => {
      if (activeLobbyRef.current) {
        if (wifiClientRef.current?.activeLobbyId) {
          void wifiClientRef.current.leaveLobby();
        } else {
          lanClientRef.current?.leaveLobby();
        }
      }
      setMpSessionWorld(null);
      if (hasStartedRef.current && !activeLobbyRef.current) {
        const curSnap = buildLiveSnapshot();
        if (curSnap) saveLocalWorldSnapshot(activeWorldIdRef.current, curSnap);
      }
      const normalizedSeed =
        Number.isFinite(seed) && seed !== 0
          ? Math.abs(Math.floor(seed)) % 10000000 ||
            Math.floor(100000 + Math.random() * 899999)
          : Math.floor(100000 + Math.random() * 899999);
      const now = Date.now();
      const created: WorldMeta = {
        id: `w_${now}_${normalizedSeed}`,
        name,
        seed: normalizedSeed,
        gameMode: mode,
        difficulty: worldDifficulty,
        createdAt: now,
        lastPlayedAt: now,
        ownerId: accountRef.current?.uid,
        admins: [totemPlayerName],
      };
      setWorlds((prev) => [created, ...prev]);
      setActiveWorldId(created.id);
      setSavedWorldSnapshot(null);
      applySnapshotToReactState(null, mode);
      setWorldAdmins([totemPlayerName]);
      setWorldSessionNonce((n) => n + 1);
      setDeadMenuReturn(false);
      setHasStarted(true);
      setIsPaused(false);
      requestLockIfDesktop();
    },
    [applySnapshotToReactState, buildLiveSnapshot, requestLockIfDesktop, totemPlayerName],
  );

  const handleSelectWorld = useCallback(
    (worldId: string) => {
      if (activeLobbyRef.current) {
        if (wifiClientRef.current?.activeLobbyId) {
          void wifiClientRef.current.leaveLobby();
        } else {
          lanClientRef.current?.leaveLobby();
        }
      }
      setMpSessionWorld(null);
      const now = Date.now();
      if (worldId === activeWorldId && hasStarted && !activeLobbyRef.current) {
        setWorlds((prev) =>
          prev.map((w) => (w.id === worldId ? { ...w, lastPlayedAt: now } : w)),
        );
        setDeadMenuReturn(false);
        setIsPaused(false);
        requestLockIfDesktop();
        return;
      }
      if (hasStartedRef.current && !activeLobbyRef.current) {
        const curSnap = buildLiveSnapshot();
        if (curSnap) saveLocalWorldSnapshot(activeWorldIdRef.current, curSnap);
      }
      const targetWorld = worlds.find((w) => w.id === worldId);
      if (!targetWorld) return;
      const snap = loadLocalWorldSnapshot(worldId);
      setWorlds((prev) =>
        prev.map((w) => (w.id === worldId ? { ...w, lastPlayedAt: now } : w)),
      );
      setActiveWorldId(worldId);
      setSavedWorldSnapshot(snap);
      applySnapshotToReactState(snap, targetWorld.gameMode);
      if (!snap?.admins && targetWorld.admins) {
        setWorldAdmins([...targetWorld.admins]);
      }
      setWorldSessionNonce((n) => n + 1);
      setDeadMenuReturn(false);
      setHasStarted(true);
      setIsPaused(false);
      requestLockIfDesktop();
    },
    [activeWorldId, hasStarted, applySnapshotToReactState, buildLiveSnapshot, worlds, requestLockIfDesktop],
  );

  const handleDeleteWorld = useCallback(
    (worldId: string) => {
      deleteLocalWorldSnapshot(worldId);
      if (accountRef.current?.emailVerified) {
        void deleteCloudWorld(accountRef.current, worldId);
      }
      setWorlds((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((w) => w.id !== worldId);
        if (worldId === activeWorldId && next[0]) {
          const nextSnap = loadLocalWorldSnapshot(next[0].id);
          setActiveWorldId(next[0].id);
          setSavedWorldSnapshot(nextSnap);
          applySnapshotToReactState(nextSnap, next[0].gameMode);
          setWorldSessionNonce((n) => n + 1);
          setHasStarted(false);
        }
        return next;
      });
    },
    [activeWorldId, applySnapshotToReactState],
  );

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (typeof patch.isPrivateAccount === 'boolean' && accountRef.current?.emailVerified) {
      void saveCloudPrivacy(accountRef.current, patch.isPrivateAccount).catch(() => {});
    }
  }, []);

  const handleApplyQualityPreset = useCallback((preset: GraphicsQuality) => {
    setSettings((prev) => ({ ...prev, ...createQualityPreset(preset) }));
  }, []);

  const handleRespawn = () => {
    if (difficultyRef.current === 'nightmare') {
      if (nightmareRespawnsLeftRef.current <= 0) return;
      const nextRem = Math.max(0, nightmareRespawnsLeftRef.current - 1);
      nightmareRespawnsLeftRef.current = nextRem;
      setNightmareRespawnsLeft(nextRem);
      pushToast(
        'Единственное возрождение использовано',
        'В режиме «Кошмар» следующая смерть будет окончательной!',
        'warning',
      );
    }
    const maxOxy =
      armorRef.current.magic?.itemId === ItemId.BreathAmulet ||
      armorRef.current.magic2?.itemId === ItemId.BreathAmulet
        ? 60
        : 10;
    setPlayer((p) => ({
      ...p,
      hp: 20,
      maxHp: 20,
      hunger: 20,
      maxHunger: 20,
      oxygen: maxOxy,
      maxOxygen: maxOxy,
      isUnderwater: false,
      isInfectedUnderwater: false,
      poisonRemaining: 0,
      poisonDamagePending: 0,
      saturationRemaining: 0,
      inkBlotRemaining: 0,
      healChannelRemaining: 0,
      healChannelTotal: 0,
      healChannelLabel: '',
      bandageHotRemaining: 0,
      bandageStacks: 0,
      nearWorkbench: false,
      nearFurnace: false,
      coldLevel: 0,
      heatLevel: 0,
      intoxicationRemaining: 0,
      stunRemaining: 0,
      mountedCamelId: null,
    }));
    setActiveCamel(null);
    setMountedCamel(null);
    camelBridgeRef.current?.setMounted(null);
    setDamageFlash(0);
    setRespawnNonce((n) => n + 1);
    setIsPaused(false);
    requestLockIfDesktop();
  };

  const handleNightmareGenerateNewWorld = useCallback(() => {
    const newSeed = Math.floor(100000 + Math.random() * 899999);
    handleCreateWorld(`Кошмар #${newSeed % 1000}`, newSeed, gameModeRef.current, 'nightmare');
  }, [handleCreateWorld]);

  const handleSendChatMessage = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;
      const now = Date.now();
      const pushMsg = (
        sender: string,
        text: string,
        kind: ChatMessage['kind'],
        teleportTarget?: ChatMessage['teleportTarget'],
      ) => {
        setChatMessages((prev) => [
          ...prev.slice(-49),
          {
            id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
            sender,
            senderColor: kind === 'player' ? selfLobbyPlayerRef.current?.colorHex : undefined,
            text,
            kind,
            timestamp: now,
            teleportTarget,
          },
        ]);
      };

      const inLobby = activeLobbyRef.current;

      if (trimmed.startsWith('-')) {
        if (inLobby && !inLobby.settings.adminCommandsEnabled) {
          pushMsg(
            'Система',
            'Админские команды отключены в настройках лобби. Доступен только обычный чат.',
            'error',
          );
          return;
        }
        if (!isCurrentPlayerAdminRef.current) {
          pushMsg(
            'Система',
            inLobby
              ? 'У вас нет прав администратора в этом лобби (в сетевой игре команды доступны только админам).'
              : 'У вас нет статуса администратора. Создатель мира может выдать его командой: -give admin <nickname>.',
            'error',
          );
          return;
        }

        const rawBody = trimmed.slice(1).trim();
        const rawParts = rawBody.split(/\s+/);
        const cmd = (rawParts[0] || '').toLowerCase();
        const arg1 = (rawParts[1] || '').toLowerCase();
        const argRest = rawParts.slice(2).join(' ').trim();

        if (cmd === 'time' && (arg1 === 'day' || arg1 === 'night')) {
          worldControlBridgeRef.current?.setTimeOfDay(arg1);
          if (inLobby) {
            sendMp({
              type: 'world:time_set',
              cycleSeconds: arg1 === 'day' ? 180 : 1260,
            });
          }
          pushMsg(
            'Система',
            arg1 === 'day' ? 'Время суток установлено: День' : 'Время суток установлено: Ночь',
            'system',
          );
        } else if (cmd === 'weather' && (arg1 === 'rain' || arg1 === 'clear')) {
          worldControlBridgeRef.current?.setWeather(arg1);
          if (inLobby) {
            sendMp({
              type: 'world:weather_set',
              isRaining: arg1 === 'rain',
            });
          }
          pushMsg(
            'Система',
            arg1 === 'rain' ? 'Погода изменена: Дождь' : 'Погода изменена: Ясно',
            'system',
          );
        } else if (cmd === 'give') {
          if (arg1 === 'admin') {
            if (!argRest) {
              pushMsg('Система', 'Укажите ник игрока: -give admin <nickname>', 'error');
              return;
            }
            if (inLobby) {
              sendMp({ type: 'admin:grant', targetName: argRest });
              return;
            }
            setWorldAdmins((prev) => {
              if (prev.some((a) => a.trim().toLowerCase() === argRest.toLowerCase())) {
                return prev;
              }
              const next = [...prev, argRest];
              setWorlds((ws) =>
                ws.map((w) => (w.id === activeWorldIdRef.current ? { ...w, admins: next } : w)),
              );
              return next;
            });
            pushMsg('Система', `Игроку «${argRest}» выдан статус администратора.`, 'system');
            return;
          }

          if (rawParts.length < 3) {
            pushMsg(
              'Система',
              'Использование: -give me <english_name> [count] | -give all <english_name> [count] | -give <nickname> <english_name> [count] | -give admin <nickname>',
              'error',
            );
            return;
          }

          const scope: 'me' | 'all' | 'player' =
            arg1 === 'me' || arg1 === 'я' || arg1 === 'себе'
              ? 'me'
              : arg1 === 'all' || arg1 === 'все' || arg1 === 'всем'
              ? 'all'
              : 'player';
          const targetNick = scope === 'player' ? rawParts[1].trim() : '';
          const itemTokens = rawParts.slice(2);
          let giveCount = 1;
          if (itemTokens.length >= 2 && /^\d+$/.test(itemTokens[itemTokens.length - 1])) {
            giveCount = Math.max(1, Math.min(999, Number(itemTokens.pop())));
          }
          const itemQuery = itemTokens.join(' ').trim();
          const resolvedItemId = resolveItemIdByEnglishName(itemQuery);
          if (!resolvedItemId) {
            pushMsg(
              'Система',
              `Предмет или блок «${itemQuery}» не найден. Укажите название на английском (например: stone, snow_layer, cobblestone, iron_spear).`,
              'error',
            );
            return;
          }

          if (inLobby) {
            sendMp({
              type: 'admin:give',
              targetScope: scope,
              targetName: targetNick,
              itemId: resolvedItemId,
              count: giveCount,
            });
          } else {
            if (
              scope === 'player' &&
              targetNick.toLowerCase() !== totemPlayerName.trim().toLowerCase() &&
              !(
                accountRef.current?.displayName &&
                targetNick.toLowerCase() === accountRef.current.displayName.trim().toLowerCase()
              )
            ) {
              pushMsg('Система', `Игрок «${targetNick}» не найден в мире.`, 'error');
              return;
            }
            addItemToInventory(resolvedItemId, giveCount);
            soundEngine.playXpPickup();
            pushMsg(
              'Система',
              `Выдано: ${ITEMS[resolvedItemId].name} (${resolvedItemId}) ×${giveCount}.`,
              'system',
            );
          }
        } else if (cmd === 'locate') {
          if (arg1 === 'biome') {
            if (!argRest) {
              pushMsg(
                'Система',
                'Укажите биом на английском (например: -locate biome infected_forest или -locate biome coast).',
                'error',
              );
              return;
            }
            const res = worldControlBridgeRef.current?.locateBiome(argRest) ?? null;
            if (!res) {
              pushMsg(
                'Система',
                'Биом не найден. Доступно: infected_forest, wasteland, taiga, tundra, desert, coast, ocean, warm_ocean, archipelago, river, pond, rocky_hills, hilly_forest, forest_plains.',
                'error',
              );
              return;
            }
            pushMsg(
              'Система',
              `Ближайший биом «${res.biomeRu}» (${res.biomeId}): нажмите на координаты для телепорта →`,
              'system',
              { x: res.x, y: res.y, z: res.z, label: res.biomeRu },
            );
          } else if (arg1 === 'structure') {
            if (!argRest) {
              pushMsg(
                'Система',
                'Укажите структуру на английском (например: -locate structure goblin_village).',
                'error',
              );
              return;
            }
            const res = worldControlBridgeRef.current?.locateStructure(argRest) ?? null;
            if (!res) {
              pushMsg(
                'Система',
                'Структура не найдена. Доступно: goblin_village, goblin_camp, infected_altar, crab_altar, tiger_cave, sunken_ship, octopus_altar.',
                'error',
              );
              return;
            }
            pushMsg(
              'Система',
              `Ближайшая структура «${res.structureRu}» (${res.structureId}): нажмите на координаты для телепорта →`,
              'system',
              { x: res.x, y: res.y, z: res.z, label: res.structureRu },
            );
          } else {
            pushMsg(
              'Система',
              'Используйте: -locate biome <name> или -locate structure <name>',
              'error',
            );
          }
        } else if (cmd === 'kill') {
          const targetArg = rawParts.slice(1).join(' ').trim();
          if (!targetArg) {
            pushMsg(
              'Система',
              'Укажите цель: -kill all | -kill mobs [peaceful|neutral|aggressive] | -kill <mob_type> | -kill <nickname>',
              'error',
            );
            return;
          }
          const killPlayerNow = () => {
            setPlayer((p) => ({
              ...p,
              hp: 0,
              healChannelRemaining: 0,
              poisonRemaining: 0,
            }));
          };

          if (targetArg.toLowerCase() === 'all') {
            const mobRes = worldControlBridgeRef.current?.killMobs('all') ?? {
              killed: 0,
              label: 'всех мобов',
              ok: true,
            };
            if (inLobby) {
              sendMp({ type: 'admin:kill', scope: 'all' });
            } else {
              killPlayerNow();
            }
            pushMsg(
              'Система',
              `Убиты все мобы (${mobRes.killed}) и игроки. Лут и опыт не выпали.`,
              'system',
            );
          } else if (arg1 === 'mobs') {
            const subFilter = rawParts[2] ? rawParts.slice(2).join('_') : 'all';
            const mobRes = worldControlBridgeRef.current?.killMobs(subFilter);
            if (!mobRes || !mobRes.ok) {
              pushMsg(
                'Система',
                'Неизвестная категория мобов. Доступно: peaceful, neutral, aggressive или тип моба (например: goblin_hunter).',
                'error',
              );
              return;
            }
            pushMsg(
              'Система',
              `Убито (${mobRes.label}): ${mobRes.killed}. Дроп и опыт не выпали.`,
              'system',
            );
          } else if (
            inLobby &&
            inLobby.players.some(
              (p) =>
                p.name.trim().toLowerCase() === targetArg.toLowerCase() ||
                p.accountId.toLowerCase() === targetArg.toLowerCase(),
            )
          ) {
            sendMp({ type: 'admin:kill', scope: targetArg });
            pushMsg('Система', `Команда убийства отправлена игроку ${targetArg}.`, 'system');
          } else if (
            targetArg.toLowerCase() === totemPlayerName.trim().toLowerCase() ||
            (accountRef.current?.displayName &&
              targetArg.toLowerCase() === accountRef.current.displayName.trim().toLowerCase())
          ) {
            killPlayerNow();
            pushMsg('Система', `Игрок ${totemPlayerName} убит командой.`, 'system');
          } else {
            const mobRes = worldControlBridgeRef.current?.killMobs(
              targetArg.replace(/\s+/g, '_'),
            );
            if (mobRes && mobRes.ok) {
              pushMsg(
                'Система',
                `Убито мобов «${mobRes.label}»: ${mobRes.killed}. Дроп и опыт не выпали.`,
                'system',
              );
            } else {
              pushMsg(
                'Система',
                `Не найдена цель «${targetArg}». Укажите ник игрока или тип моба (например: goblin_hunter).`,
                'error',
              );
            }
          }
        } else if (cmd === 'kick' || cmd === 'пинать' || cmd === 'кик') {
          if (!inLobby) {
            pushMsg('Система', 'Команда -kick доступна только в сетевой игре.', 'error');
            return;
          }
          const tokens = rawParts.slice(1);
          if (tokens.length === 0) {
            pushMsg('Система', 'Укажите ник игрока: -kick <nickname>', 'error');
            return;
          }
          if (tokens.length >= 2 && /^\d+(h|m|ч|м)$/i.test(tokens[tokens.length - 1])) {
            pushMsg('Система', 'Команда -kick не принимает длительность — укажите только ник: -kick <nickname>', 'error');
            return;
          }
          sendMp({ type: 'admin:kick', targetName: tokens.join(' ').trim() });
        } else if (
          cmd === 'ban' ||
          cmd === 'бан' ||
          cmd === 'банить' ||
          cmd === 'banip' ||
          cmd === 'банип'
        ) {
          if (!inLobby) {
            pushMsg('Система', 'Команды бана доступны только в сетевой игре.', 'error');
            return;
          }
          const tokens = rawParts.slice(1);
          if (tokens.length === 0) {
            const nameCmd = cmd.includes('ip') || cmd === 'банип' ? '-banip' : '-ban';
            pushMsg('Система', `Использование: ${nameCmd} <nickname> [2h | 120m]`, 'error');
            return;
          }
          let duration: string | undefined;
          if (tokens.length >= 2 && /^\d+(h|m|ч|м)$/i.test(tokens[tokens.length - 1])) {
            duration = tokens.pop();
            if (tokens.length >= 2 && tokens[tokens.length - 1].toLowerCase() === 'на') {
              tokens.pop();
            }
          }
          const targetName = tokens.join(' ').trim();
          if (!targetName) {
            pushMsg('Система', 'Укажите ник игрока перед временем блокировки.', 'error');
            return;
          }
          sendMp({
            type: cmd === 'banip' || cmd === 'банип' ? 'admin:banip' : 'admin:ban',
            targetName,
            duration,
          });
        } else if (cmd === 'unban' || cmd === 'разбан' || cmd === 'разбанить') {
          if (!inLobby) {
            pushMsg('Система', 'Команда -unban доступна только в сетевой игре.', 'error');
            return;
          }
          const targetName = rawParts.slice(1).join(' ').trim();
          if (!targetName) {
            pushMsg('Система', 'Укажите ник игрока: -unban <nickname>', 'error');
            return;
          }
          sendMp({ type: 'admin:unban', targetName });
        } else if (cmd === 'unbanip' || cmd === 'разбанип') {
          if (!inLobby) {
            pushMsg('Система', 'Команда -unbanip доступна только в сетевой игре.', 'error');
            return;
          }
          const targetName = rawParts.slice(1).join(' ').trim();
          if (!targetName) {
            pushMsg('Система', 'Укажите ник игрока: -unbanip <nickname>', 'error');
            return;
          }
          sendMp({ type: 'admin:unbanip', targetName });
        } else if (cmd === 'complexity' || cmd === 'сложность') {
          const rawDiff = rawParts.slice(1).join(' ').trim().toLowerCase();
          const diffMap: Record<string, WorldDifficulty> = {
            adventure: 'adventure',
            приключение: 'adventure',
            beginner: 'easy',
            easy: 'easy',
            новичок: 'easy',
            легкий: 'easy',
            лёгкий: 'easy',
            standard: 'normal',
            normal: 'normal',
            стандарт: 'normal',
            нормальный: 'normal',
            hardcore: 'hardcore',
            хардкор: 'hardcore',
            nightmare: 'nightmare',
            кошмар: 'nightmare',
          };
          const mapped = diffMap[rawDiff];
          if (!mapped) {
            pushMsg(
              'Система',
              'Укажите сложность: -complexity adventure | beginner | standard | hardcore | nightmare',
              'error',
            );
            return;
          }
          if (inLobby) {
            sendMp({ type: 'admin:complexity', difficulty: mapped });
          } else {
            const labelMap: Record<WorldDifficulty, string> = {
              adventure: 'Приключение',
              easy: 'Новичок',
              normal: 'Стандарт',
              hardcore: 'Хардкор',
              nightmare: 'Кошмар',
            };
            setWorlds((ws) =>
              ws.map((w) => (w.id === activeWorld.id ? { ...w, difficulty: mapped } : w)),
            );
            pushMsg('Система', `Сложность мира изменена на «${labelMap[mapped]}».`, 'system');
          }
        } else if (cmd === 'gm' || cmd === 'гм') {
          const modeToken = (rawParts[1] || '').trim().toLowerCase();
          const scopeToken = (rawParts[2] || '').trim().toLowerCase();
          const targetGm: GameMode | null =
            modeToken === '0' ? 'survival' : modeToken === '1' ? 'creative' : null;
          const isAll = scopeToken === 'all' || scopeToken === 'все' || scopeToken === 'всем';
          if (!targetGm || (scopeToken && !isAll)) {
            pushMsg(
              'Система',
              'Использование: -gm 0 | -gm 0 all | -gm 1 | -gm 1 all',
              'error',
            );
            return;
          }
          if (inLobby) {
            sendMp({
              type: 'admin:gamemode',
              gameMode: targetGm,
              scope: isAll ? 'all' : 'self',
            });
          } else {
            setGameMode(targetGm);
            if (targetGm === 'creative') {
              setPlayer((p) => ({
                ...p,
                hp: p.maxHp,
                hunger: p.maxHunger,
                oxygen: p.maxOxygen,
                poisonRemaining: 0,
                poisonDamagePending: 0,
                intoxicationRemaining: 0,
                stunRemaining: 0,
              }));
            } else {
              setIsFlying(false);
            }
            setWorlds((ws) =>
              ws.map((w) => (w.id === activeWorld.id ? { ...w, gameMode: targetGm } : w)),
            );
            pushMsg(
              'Система',
              `Режим игры переключён на «${targetGm === 'creative' ? 'Креатив' : 'Выживание'}».`,
              'system',
            );
          }
        } else if (cmd === 'damage' || cmd === 'урон') {
          if (rawParts.length < 3) {
            pushMsg(
              'Система',
              'Использование: -damage me <урон> | -damage mobs <урон> | -damage all <урон> | -damage <nickname> <урон>',
              'error',
            );
            return;
          }
          const amtToken = rawParts[rawParts.length - 1].replace(',', '.');
          const rawAmt = Number(amtToken);
          if (!Number.isFinite(rawAmt) || rawAmt <= 0 || rawAmt > 10000) {
            pushMsg(
              'Система',
              'Укажите корректное количество урона (от 0.1 до 10000).',
              'error',
            );
            return;
          }
          const dmgAmount = Number(rawAmt.toFixed(1));
          const targetRaw = rawParts.slice(1, rawParts.length - 1).join(' ').trim();
          const targetLow = targetRaw.toLowerCase();

          const applyTrueDamageSelf = () => {
            soundEngine.playHurt();
            setDamageFlash(0.68);
            setPlayer((p) => ({
              ...p,
              hp: Math.max(0, Number((p.hp - dmgAmount).toFixed(1))),
            }));
          };

          if (targetLow === 'me' || targetLow === 'я' || targetLow === 'себе') {
            if (inLobby) {
              sendMp({
                type: 'admin:damage',
                targetScope: 'me',
                amount: dmgAmount,
              });
            } else {
              applyTrueDamageSelf();
              pushMsg(
                'Система',
                `Вы получили ${dmgAmount} чистого урона (игнорируя броню).`,
                'system',
              );
            }
          } else if (targetLow === 'mobs' || targetLow === 'мобы' || targetLow === 'мобам') {
            const mobRes = worldControlBridgeRef.current?.damageMobs(dmgAmount) ?? {
              damaged: 0,
              killed: 0,
            };
            pushMsg(
              'Система',
              `Нанесено ${dmgAmount} урона мобам (задето: ${mobRes.damaged}, убито: ${mobRes.killed}).`,
              'system',
            );
          } else if (targetLow === 'all' || targetLow === 'все' || targetLow === 'всем') {
            const mobRes = worldControlBridgeRef.current?.damageMobs(dmgAmount) ?? {
              damaged: 0,
              killed: 0,
            };
            if (inLobby) {
              sendMp({
                type: 'admin:damage',
                targetScope: 'all',
                amount: dmgAmount,
              });
            } else {
              applyTrueDamageSelf();
            }
            pushMsg(
              'Система',
              `Нанесено ${dmgAmount} чистого урона всем (игнорируя броню). Задето мобов: ${mobRes.damaged}, убито: ${mobRes.killed}.`,
              'system',
            );
          } else if (
            inLobby &&
            inLobby.players.some(
              (p) =>
                p.name.trim().toLowerCase() === targetLow ||
                p.accountId.toLowerCase() === targetLow,
            )
          ) {
            sendMp({
              type: 'admin:damage',
              targetScope: 'player',
              targetName: targetRaw,
              amount: dmgAmount,
            });
          } else if (
            targetLow === totemPlayerName.trim().toLowerCase() ||
            (accountRef.current?.displayName &&
              targetLow === accountRef.current.displayName.trim().toLowerCase())
          ) {
            applyTrueDamageSelf();
            pushMsg(
              'Система',
              `Игроку ${totemPlayerName} нанесено ${dmgAmount} чистого урона (игнорируя броню).`,
              'system',
            );
          } else {
            pushMsg('Система', `Игрок «${targetRaw}» не найден.`, 'error');
          }
        } else if (cmd === 'summon' || cmd === 'призвать') {
          const tokens = rawParts.slice(1);
          if (tokens.length === 0) {
            pushMsg(
              'Система',
              'Использование: -summon <mob_name> [count] (например: -summon fox 3)',
              'error',
            );
            return;
          }
          let summonCount = 1;
          if (tokens.length >= 2 && /^\d+$/.test(tokens[tokens.length - 1])) {
            summonCount = Math.max(1, Math.min(25, Number(tokens.pop())));
          }
          const mobQuery = tokens.join(' ').trim();
          const mobType = resolveMobTypeByName(mobQuery);
          if (!mobType) {
            pushMsg(
              'Система',
              `Неизвестный моб «${mobQuery}». Доступно: ${Object.keys(MOB_TEMPERAMENT).join(', ')}.`,
              'error',
            );
            return;
          }
          const res = worldControlBridgeRef.current?.summonMobs(mobType, summonCount);
          pushMsg(
            'Система',
            `Призван моб ${mobType} ×${res?.spawned ?? summonCount} в точку прицела (${res?.x ?? 0}, ${res?.y ?? 0}, ${res?.z ?? 0}).`,
            'system',
          );
        } else {
          pushMsg(
            'Система',
            'Неизвестная команда. Доступно: -time, -weather, -locate, -kill, -give, -damage, -summon, -kick, -ban, -unban, -banip, -unbanip, -complexity, -gm',
            'error',
          );
        }
        return;
      }

      if (inLobby) {
        sendMp({ type: 'chat:message', text: trimmed });
        return;
      }
      pushMsg(totemPlayerName, trimmed, 'player');
    },
    [totemPlayerName, activeWorld.id],
  );

  const handleChatTeleport = useCallback(
    (target: { x: number; y?: number; z: number; label: string }) => {
      if (!isCurrentPlayerAdminRef.current) {
        pushToast('Нет прав', 'Телепортация по команде доступна только администратору', 'warning');
        return;
      }
      const landed = worldControlBridgeRef.current?.teleportTo(target.x, target.z);
      if (!landed) {
        setTeleportRequest({ x: target.x, z: target.z, nonce: Date.now() });
      }
      setIsChatOpen(false);
      requestLockIfDesktop();
      pushToast(
        'Телепортация',
        `${target.label}: (${landed?.x ?? target.x}, ${landed?.y ?? target.y ?? '~'}, ${landed?.z ?? target.z})`,
        'info',
      );
    },
    [pushToast, requestLockIfDesktop],
  );

  const handleSmithCraft = useCallback(
    (recipe: SmithingRecipe) => {
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync(recipe.ingredients)
      ) {
        pushToast(
          'Не хватает материалов',
          ITEMS[recipe.outputItem].name,
          'warning',
        );
        return;
      }
      addItemToInventory(recipe.outputItem, recipe.outputCount);
      soundEngine.playSmithingHammer();
      pushToast(
        'Ковка завершена!',
        `${ITEMS[recipe.outputItem].name} ×${recipe.outputCount}`,
        'craft',
        recipe.outputItem,
      );
    },
    [addItemToInventory, consumeResourcesSync, pushToast],
  );

  const handleStartAltarRitual = useCallback(
    (altarKey: string) => {
      if (activeRitualKeys.has(altarKey)) return;
      if (spentAltarKeysRef.current.includes(altarKey)) {
        pushToast(
          'Алтарь иссяк',
          'На одном алтаре можно призвать только одного Лича',
          'warning',
        );
        return;
      }
      const reqs: RecipeIngredient[] = [
        { itemId: ItemId.RawOrcMeat, count: 1 },
        { itemId: ItemId.InfectedFlask, count: 1 },
      ];
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync(reqs)
      ) {
        pushToast(
          'Не хватает подношений',
          'Нужны: Сырое мясо орка ×1 и Склянка с заразой ×1',
          'warning',
        );
        return;
      }
      setActiveRitualKeys((prev) => {
        const next = new Set(prev);
        next.add(altarKey);
        return next;
      });
      setActiveAltarKey(null);
      altarBridgeRef.current?.startRitual(altarKey);
      pushToast(
        'Ритуал призыва начат!',
        'Босс Лич пробудится через 5 секунд...',
        'warning',
        ItemId.InfectedFlask,
      );
      requestLockIfDesktop();
    },
    [activeRitualKeys, consumeResourcesSync, pushToast, requestLockIfDesktop],
  );

  const toggleGameMode = useCallback(() => {
    setGameMode((prev) => {
      const next: GameMode = prev === 'survival' ? 'creative' : 'survival';
      if (next === 'creative') {
        setPlayer((p) => ({
          ...p,
          hp: p.maxHp,
          hunger: p.maxHunger,
          oxygen: p.maxOxygen,
          poisonRemaining: 0,
          poisonDamagePending: 0,
          saturationRemaining: 0,
          inkBlotRemaining: 0,
          healChannelRemaining: 0,
          healChannelTotal: 0,
          healChannelLabel: '',
          bandageHotRemaining: 0,
          bandageStacks: 0,
          coldLevel: 0,
          heatLevel: 0,
          intoxicationRemaining: 0,
          stunRemaining: 0,
        }));
      } else {
        setIsFlying(false);
      }
      pushToast(
        next === 'creative' ? 'Включён Креатив' : 'Включено Выживание',
        next === 'creative'
          ? 'Неуязвимость, безлимитные предметы, сферы призыва и полёт (Space×2 / F)'
          : 'Возврат к обычному выживанию',
        'info',
      );
      return next;
    });
  }, [pushToast]);

  const handleGiveCreativeItem = useCallback(
    (itemId: ItemId, count: number, waterStored?: number) => {
      if (count <= 0) return;
      setDiscoveredResources((prev) => {
        if (prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });
      const limit = activeSlotLimitRef.current;
      const maxStack = ITEMS[itemId].stackSize;
      const makeSlot = (amt: number): InventorySlot => {
        const s = createItemSlot(itemId, amt);
        if (waterStored !== undefined && s.waterCapacity !== undefined) {
          s.waterStored = Math.max(0, Math.min(s.waterCapacity, waterStored));
        }
        return s;
      };
      setSlots((prev) => {
        const next = [...prev];
        let remaining = count;

        if (maxStack > 1) {
          for (let i = 0; i < limit && remaining > 0; i++) {
            const s = next[i];
            if (s && s.itemId === itemId && s.count < maxStack) {
              const addAmt = Math.min(maxStack - s.count, remaining);
              next[i] = { itemId, count: s.count + addAmt };
              remaining -= addAmt;
            }
          }
        }
        for (let i = 0; i < limit && remaining > 0; i++) {
          if (!next[i]) {
            const addAmt = Math.min(maxStack, remaining);
            next[i] = makeSlot(addAmt);
            remaining -= addAmt;
          }
        }
        // If bag is completely full, put directly into selected hotbar slot
        if (remaining === count) {
          next[selectedHotbar] = makeSlot(Math.min(maxStack, count));
        }
        return next;
      });
      soundEngine.playCraftComplete();
    },
    [selectedHotbar],
  );

  const handlePlaceInActiveHotbar = useCallback(
    (itemId: ItemId, count: number, waterStored?: number) => {
      setDiscoveredResources((prev) => {
        if (prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });
      setSlots((prev) => {
        const next = [...prev];
        const s = createItemSlot(itemId, Math.min(ITEMS[itemId].stackSize, count));
        if (waterStored !== undefined && s.waterCapacity !== undefined) {
          s.waterStored = Math.max(0, Math.min(s.waterCapacity, waterStored));
        }
        next[selectedHotbar] = s;
        return next;
      });
      soundEngine.playCraftComplete();
    },
    [selectedHotbar],
  );

  const handleClearSlot = useCallback((slotIdx: number) => {
    if (slotIdx === -1) {
      offhandRef.current = null;
      setOffhand(null);
      return;
    }
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
  }, []);

  const handleOpenMap = useCallback(() => {
    safeExitPointerLock();
    setIsMapOpen(true);
  }, []);

  const handleCloseMap = useCallback(() => {
    setIsMapOpen(false);
    requestLockIfDesktop();
  }, [requestLockIfDesktop]);

  const handleSelectBuildWheel = useCallback((id: string) => {
    setSelectedBuildId(id);
    setIsBuildWheelOpen(false);
    requestLockIfDesktop();
  }, [requestLockIfDesktop]);

  const handleCloseUpgradeModal = useCallback(() => {
    setUpgradeTarget(null);
    requestLockIfDesktop();
  }, [requestLockIfDesktop]);

  const handleBindTotem = useCallback(
    (totemId: string) => {
      const t = totemsRef.current.get(totemId);
      if (!t) return;
      if (
        !t.registeredPlayers.some((p) => p.id === totemPlayerId) &&
        t.registeredPlayers.length >= 3
      ) {
        pushToast('Тотем переполнен', 'В одном тотеме может быть до 3 игроков', 'warning');
        return;
      }
      if (boundTotemIdRef.current && boundTotemIdRef.current !== totemId) {
        const oldT = totemsRef.current.get(boundTotemIdRef.current);
        if (oldT) {
          oldT.registeredPlayers = oldT.registeredPlayers.filter(
            (p) => p.id !== totemPlayerId,
          );
        }
      }
      if (!t.registeredPlayers.some((p) => p.id === totemPlayerId)) {
        t.registeredPlayers = [
          ...t.registeredPlayers,
          { id: totemPlayerId, name: totemPlayerName },
        ];
      }
      setBoundTotemId(totemId);
      setActiveTotemSnapshot({
        ...t,
        registeredPlayers: [...t.registeredPlayers],
      });
      if (activeLobbyRef.current) {
        sendMp({
          type: 'world:totem_update',
          totem: { ...t, registeredPlayers: [...t.registeredPlayers] },
        });
      }
      setTotemVersion((v) => v + 1);
      soundEngine.playTotemAction('bind');
      pushToast(
        'Точка возрождения задана!',
        `Зарядов в тотеме: ${t.charges}/${t.maxCharges}`,
        'craft',
        ItemId.Totem,
      );
    },
    [pushToast, totemPlayerId, totemPlayerName],
  );

  const handleUnbindTotem = useCallback(
    (totemId: string) => {
      const t = totemsRef.current.get(totemId);
      if (t) {
        t.registeredPlayers = t.registeredPlayers.filter(
          (p) => p.id !== totemPlayerId,
        );
        setActiveTotemSnapshot({
          ...t,
          registeredPlayers: [...t.registeredPlayers],
        });
        if (activeLobbyRef.current) {
          sendMp({
            type: 'world:totem_update',
            totem: { ...t, registeredPlayers: [...t.registeredPlayers] },
          });
        }
      }
      if (boundTotemIdRef.current === totemId) {
        setBoundTotemId('');
      }
      setTotemVersion((v) => v + 1);
      soundEngine.playUiClick();
      pushToast('Тотем отвязан', 'Точка возрождения возвращена на исходную', 'info');
    },
    [pushToast, totemPlayerId],
  );

  const handleRefuelTotem = useCallback(
    (totemId: string) => {
      const t = totemsRef.current.get(totemId);
      if (!t) return;
      if (t.charges >= t.maxCharges) {
        pushToast('Тотем полон', 'Максимум 30 зарядов (10 склянок)', 'info');
        return;
      }
      if (
        gameModeRef.current === 'survival' &&
        !consumeResourcesSync([{ itemId: ItemId.InfectedFlask, count: 1 }])
      ) {
        pushToast(
          'Нет склянки с заразой',
          'Нужна Склянка с заразой для подпитки тотема',
          'warning',
        );
        return;
      }
      t.charges = Math.min(t.maxCharges, t.charges + 3);
      totemBridgeRef.current?.setTotemLit(totemId, t.charges > 0);
      setActiveTotemSnapshot({
        ...t,
        registeredPlayers: [...t.registeredPlayers],
      });
      if (activeLobbyRef.current) {
        sendMp({
          type: 'world:totem_update',
          totem: { ...t, registeredPlayers: [...t.registeredPlayers] },
        });
      }
      setTotemVersion((v) => v + 1);
      soundEngine.playTotemAction('refuel');
      pushToast(
        'Тотем подпитан!',
        `Заряд: ${t.charges}/${t.maxCharges} возрождений`,
        'craft',
        ItemId.InfectedFlask,
      );
    },
    [consumeResourcesSync, pushToast],
  );

  // Unified LAN + Serverless Wi-Fi/Hotspot Multiplayer lifecycle
  const handleServerMpEvent = useCallback(
    (ev: MultiplayerServerEvent) => {
      if (ev.type === 'welcome') {
        setAccountCode(ev.accountId);
        setFriends(ev.friends);
        setIncomingRequests(ev.incomingRequests ?? []);
        setOutgoingRequests(ev.outgoingRequests ?? []);
        setLobbies(ev.lobbies);
        if (typeof ev.playtimeSeconds === 'number' && ev.playtimeSeconds > playtimeSecondsRef.current) {
          setPlaytimeSeconds(ev.playtimeSeconds);
          try {
            localStorage.setItem(PLAYTIME_STORAGE_KEY, String(ev.playtimeSeconds));
          } catch {
            // ignore
          }
        }
        if (ev.email && !profilePrefsRef.current.email) {
          setProfilePrefs((prev) => {
            const next = { ...prev, email: ev.email || prev.email };
            try {
              localStorage.setItem(PROFILE_PREFS_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
        setMpModerationNotice(null);
      } else if (ev.type === 'friends:list') {
        setFriends(ev.friends);
      } else if (ev.type === 'friends:requests') {
        setIncomingRequests(ev.incoming ?? []);
        setOutgoingRequests(ev.outgoing ?? []);
      } else if (ev.type === 'friends:chat_history') {
        setFriendChats((prev) => ({
          ...prev,
          [ev.friendAccountId]: ev.messages,
        }));
      } else if (ev.type === 'friends:chat_message') {
        setFriendChats((prev) => {
          const existing = prev[ev.friendAccountId] ?? [];
          if (existing.some((m) => m.id === ev.message.id)) return prev;
          return {
            ...prev,
            [ev.friendAccountId]: [...existing.slice(-199), ev.message],
          };
        });
        if (
          activeFriendChatIdRef.current !== ev.friendAccountId &&
          ev.message.fromAccountId !== accountCodeRef.current
        ) {
          setUnreadFriendChats((prev) => ({
            ...prev,
            [ev.friendAccountId]: (prev[ev.friendAccountId] ?? 0) + 1,
          }));
        }
      } else if (ev.type === 'mail:friend_request') {
        setIncomingRequests((prev) =>
          prev.some((r) => r.id === ev.request.id) ? prev : [ev.request, ...prev],
        );
        pushToast(
          'Заявка в друзья',
          `${ev.request.fromDisplayName} (${ev.request.fromAccountId}) — проверьте почту`,
          'info',
        );
      } else if (ev.type === 'account:stats') {
        if (ev.playtimeSeconds > playtimeSecondsRef.current) {
          setPlaytimeSeconds(ev.playtimeSeconds);
          try {
            localStorage.setItem(PLAYTIME_STORAGE_KEY, String(ev.playtimeSeconds));
          } catch {
            // ignore
          }
        }
      } else if (ev.type === 'lobby:list') {
        setLobbies(ev.lobbies);
      } else if (ev.type === 'lobby:invite') {
        setPendingInvite({
          lobbyId: ev.lobbyId,
          lobbyName: ev.lobbyName,
          fromAccountId: ev.fromAccountId,
          fromName: ev.fromName,
        });
        pushToast(
          'Приглашение в лобби',
          `${ev.fromName} приглашает в «${ev.lobbyName}»`,
          'info',
        );
      } else if (ev.type === 'lobby:error') {
        pushToast('Сетевая игра', ev.message, 'warning');
      } else if (ev.type === 'toast') {
        pushToast(ev.title, ev.detail, ev.kind);
      } else if (ev.type === 'lobby:left') {
        setActiveLobby(null);
        setSelfLobbyPlayer(null);
        setRemotePlayers([]);
        setMpSessionWorld(null);
        pendingWorldSyncRef.current = null;
        multiplayerBridgeRef.current?.syncPlayers([], null);
      } else if (ev.type === 'lobby:joined') {
        setMpModerationNotice(null);
        setActiveLobby(ev.lobby);
        setSelfLobbyPlayer(ev.self);
        setRemotePlayers(ev.players);
        setGameMode(ev.lobby.gameMode);

        // Hydrate station stores from lobby worldSync
        chestsRef.current.clear();
        for (const c of ev.worldSync.chests || []) {
          chestsRef.current.set(c.id, { ...c, slots: [...c.slots] });
          if (c.partnerId) chestsRef.current.set(c.partnerId, { ...c, slots: [...c.slots] });
        }
        furnacesRef.current.clear();
        for (const f of ev.worldSync.furnaces || []) {
          furnacesRef.current.set(f.key, { ...f });
        }
        totemsRef.current.clear();
        for (const t of ev.worldSync.totems || []) {
          totemsRef.current.set(t.id, { ...t, registeredPlayers: [...t.registeredPlayers] });
        }
        setTotemVersion((v) => v + 1);

        pendingWorldSyncRef.current = ev.worldSync;
        const mpWorld: WorldMeta = {
          id: `mp_${ev.lobby.id}`,
          name: ev.lobby.worldName,
          seed: ev.lobby.seed,
          gameMode: ev.lobby.gameMode,
          difficulty: ev.lobby.settings.difficulty,
          createdAt: Date.now(),
          lastPlayedAt: Date.now(),
          ownerId: ev.lobby.hostAccountId,
        };
        setMpSessionWorld((prev) => {
          const sameWorld = prev && prev.id === mpWorld.id && prev.seed === mpWorld.seed;
          if (!sameWorld) {
            setSavedWorldSnapshot(null);
            applySnapshotToReactState(null, ev.lobby.gameMode);
            setCycleSeconds(ev.worldSync.cycleSeconds);
            setIsRaining(ev.worldSync.isRaining);
            setWorldSessionNonce((n) => n + 1);
          } else {
            multiplayerBridgeRef.current?.syncPlayers(ev.players, ev.self.accountId);
            multiplayerBridgeRef.current?.applyWorldSync(ev.worldSync);
            pendingWorldSyncRef.current = null;
          }
          return mpWorld;
        });
      } else if (ev.type === 'lobby:player_joined') {
        setActiveLobby(ev.lobby);
        const others = remotePlayersRef.current.filter(
          (p) => p.accountId !== ev.player.accountId,
        );
        const next = [...others, ev.player];
        remotePlayersRef.current = next;
        setRemotePlayers(next);
        multiplayerBridgeRef.current?.syncPlayers(
          next,
          selfLobbyPlayerRef.current?.accountId ?? accountCodeRef.current,
        );
      } else if (ev.type === 'lobby:player_left') {
        setActiveLobby(ev.lobby);
        const selfAcc = accountCodeRef.current;
        const me = ev.lobby.players.find((p) => p.accountId === selfAcc);
        if (me) setSelfLobbyPlayer(me);
        const next = remotePlayersRef.current.filter((p) => p.accountId !== ev.accountId);
        remotePlayersRef.current = next;
        setRemotePlayers(next);
        multiplayerBridgeRef.current?.syncPlayers(next, selfAcc);
      } else if (ev.type === 'lobby:player_updated') {
        setActiveLobby(ev.lobby);
        if (ev.player.accountId === accountCodeRef.current) {
          setSelfLobbyPlayer(ev.player);
        }
        const next = remotePlayersRef.current.map((p) =>
          p.accountId === ev.player.accountId ? ev.player : p,
        );
        remotePlayersRef.current = next;
        setRemotePlayers(next);
        multiplayerBridgeRef.current?.syncPlayers(next, accountCodeRef.current);
      } else if (ev.type === 'lobby:settings_updated') {
        setActiveLobby(ev.lobby);
        setMpSessionWorld((prev) =>
          prev
            ? {
                ...prev,
                difficulty: ev.lobby.settings.difficulty,
                gameMode: ev.lobby.gameMode,
              }
            : prev,
        );
      } else if (ev.type === 'player:pose') {
        const idx = remotePlayersRef.current.findIndex(
          (p) => p.accountId === ev.player.accountId,
        );
        const next =
          idx >= 0
            ? remotePlayersRef.current.map((p, i) => (i === idx ? ev.player : p))
            : [...remotePlayersRef.current, ev.player];
        remotePlayersRef.current = next;
        multiplayerBridgeRef.current?.syncPlayers(next, accountCodeRef.current);
        const now = Date.now();
        if (now - lastRemoteStateCommitRef.current >= 160) {
          lastRemoteStateCommitRef.current = now;
          setRemotePlayers(next);
        }
      } else if (ev.type === 'chat:message') {
        setChatMessages((prev) => [...prev.slice(-49), ev.message]);
      } else if (ev.type === 'pvp:damage') {
        if (gameModeRef.current === 'creative') return;
        const curArmor = armorRef.current;
        let defSum = 0;
        for (const k of ['head', 'chest', 'legs', 'feet'] as ArmorSlotType[]) {
          const piece = curArmor[k];
          if (piece && ITEMS[piece.itemId].armorDefense) {
            defSum += ITEMS[piece.itemId].armorDefense!;
          }
        }
        const clampedDef = Math.min(defSum > 1.05 ? 0.86 : 0.8, defSum);
        const reduced = Math.max(0.5, Number((ev.damage * (1 - clampedDef)).toFixed(1)));
        soundEngine.playHurt();
        setDamageFlash(0.68);
        multiplayerBridgeRef.current?.applyKnockback(ev.dirX, ev.dirZ);
        setPlayer((p) => ({
          ...p,
          hp: Math.max(0, Number((p.hp - reduced).toFixed(1))),
        }));
        pushToast(
          `${ev.isCrit ? 'Крит от игрока!' : 'Атака игрока'} -${reduced} ХП`,
          `Нападавший: ${ev.attackerName}`,
          'warning',
        );
      } else if (ev.type === 'admin:force_kill') {
        setPlayer((p) => ({
          ...p,
          hp: 0,
          healChannelRemaining: 0,
          poisonRemaining: 0,
        }));
        pushToast('Убит командой', `Администратор: ${ev.by}`, 'warning');
      } else if (ev.type === 'admin:give_item') {
        if (ITEMS[ev.itemId]) {
          addItemToInventory(ev.itemId, ev.count);
          soundEngine.playXpPickup();
          pushToast(
            `Выдано: ${ITEMS[ev.itemId].name} ×${ev.count}`,
            `От администратора ${ev.by}`,
            'info',
            ev.itemId,
          );
        }
      } else if (ev.type === 'admin:true_damage') {
        soundEngine.playHurt();
        setDamageFlash(0.68);
        setPlayer((p) => ({
          ...p,
          hp: Math.max(0, Number((p.hp - ev.amount).toFixed(1))),
        }));
        pushToast(
          `Чистый урон -${ev.amount} ХП`,
          `Команда администратора ${ev.by} (игнорирует броню)`,
          'warning',
        );
      } else if (ev.type === 'admin:force_gamemode') {
        setGameMode(ev.gameMode);
        if (ev.gameMode === 'creative') {
          setPlayer((p) => ({
            ...p,
            hp: p.maxHp,
            hunger: p.maxHunger,
            oxygen: p.maxOxygen,
            poisonRemaining: 0,
            poisonDamagePending: 0,
            intoxicationRemaining: 0,
            stunRemaining: 0,
          }));
        } else {
          setIsFlying(false);
        }
        pushToast(
          ev.gameMode === 'creative' ? 'Режим: Креатив' : 'Режим: Выживание',
          ev.scope === 'all' ? `Администратор ${ev.by} сменил режим всем` : `Сменил: ${ev.by}`,
          'info',
        );
      } else if (ev.type === 'admin:kicked') {
        const text = `Вас кикнул администратор ${ev.by}. Вы можете зайти обратно по приглашению или коду лобби.`;
        setActiveLobby(null);
        setSelfLobbyPlayer(null);
        setRemotePlayers([]);
        setMpSessionWorld(null);
        pendingWorldSyncRef.current = null;
        multiplayerBridgeRef.current?.syncPlayers([], null);
        setIsChatOpen(false);
        setDeadMenuReturn(false);
        setHasStarted(false);
        setIsPaused(true);
        safeExitPointerLock();
        setMpModerationNotice({ kind: 'kicked', text });
        pushToast('Вы кикнуты', text, 'warning');
      } else if (ev.type === 'admin:banned') {
        const expText = ev.expiresAt
          ? `до ${new Date(ev.expiresAt).toLocaleString('ru-RU')}`
          : 'навсегда';
        const text =
          ev.reason ||
          (ev.kind === 'banip'
            ? `Ваш IP заблокирован администратором ${ev.by} (${expText}).`
            : `Вы забанены администратором ${ev.by} (${expText}).`);
        setActiveLobby(null);
        setSelfLobbyPlayer(null);
        setRemotePlayers([]);
        setMpSessionWorld(null);
        pendingWorldSyncRef.current = null;
        multiplayerBridgeRef.current?.syncPlayers([], null);
        setIsChatOpen(false);
        setDeadMenuReturn(false);
        setHasStarted(false);
        setIsPaused(true);
        safeExitPointerLock();
        setMpModerationNotice({ kind: ev.kind, text });
        pushToast(ev.kind === 'banip' ? 'Бан по IP' : 'Вы забанены', text, 'warning');
      } else if (ev.type === 'world:block_set') {
        multiplayerBridgeRef.current?.applyBlockEdits(ev.edits.flat());
      } else if (ev.type === 'world:building_place') {
        multiplayerBridgeRef.current?.applyBuildingPlace(ev.building);
      } else if (ev.type === 'world:building_update') {
        multiplayerBridgeRef.current?.applyBuildingUpdate(ev.building);
      } else if (ev.type === 'world:building_remove') {
        multiplayerBridgeRef.current?.applyBuildingRemove(ev.buildingId);
      } else if (ev.type === 'world:torch_place') {
        multiplayerBridgeRef.current?.applyTorchPlace(ev.torch);
      } else if (ev.type === 'world:torch_remove') {
        multiplayerBridgeRef.current?.applyTorchRemove(ev.torchId);
      } else if (ev.type === 'world:station_place') {
        multiplayerBridgeRef.current?.applyStationPlace(ev.station);
      } else if (ev.type === 'world:station_remove') {
        multiplayerBridgeRef.current?.applyStationRemove(ev.stationId);
      } else if (ev.type === 'world:sign_update') {
        multiplayerBridgeRef.current?.applySignUpdate(ev.sign);
      } else if (ev.type === 'world:chest_update') {
        const copy: ChestState = { ...ev.chest, slots: [...ev.chest.slots] };
        chestsRef.current.set(copy.id, copy);
        if (copy.partnerId) chestsRef.current.set(copy.partnerId, copy);
        setActiveChestId((cur) => {
          if (cur === copy.id || cur === copy.partnerId) {
            setActiveChestSnapshot(copy);
          }
          return cur;
        });
      } else if (ev.type === 'world:furnace_update') {
        furnacesRef.current.set(ev.furnace.key, { ...ev.furnace });
        setActiveFurnaceKey((cur) => {
          if (cur === ev.furnace.key) {
            setActiveFurnaceSnapshot({ ...ev.furnace });
          }
          return cur;
        });
      } else if (ev.type === 'world:totem_update') {
        const tt: TotemState = {
          ...ev.totem,
          registeredPlayers: [...ev.totem.registeredPlayers],
        };
        totemsRef.current.set(tt.id, tt);
        totemBridgeRef.current?.setTotemLit(tt.id, tt.charges > 0);
        setTotemVersion((v) => v + 1);
        setActiveTotemId((cur) => {
          if (cur === tt.id) setActiveTotemSnapshot(tt);
          return cur;
        });
      } else if (ev.type === 'world:time_set') {
        multiplayerBridgeRef.current?.applyTime(ev.cycleSeconds);
        setCycleSeconds(ev.cycleSeconds);
      } else if (ev.type === 'world:weather_set') {
        multiplayerBridgeRef.current?.applyWeather(ev.isRaining);
        setIsRaining(ev.isRaining);
      }
    },
    [addItemToInventory, applySnapshotToReactState, pushToast],
  );

  // Serverless Wi-Fi / Mobile Hotspot Multiplayer lifecycle
  useEffect(() => {
    const wifiClient = new WifiMultiplayerClient(
      identityKey,
      account?.displayName || profilePrefsRef.current.displayName || 'Игрок',
      appearanceRef.current,
      playtimeSecondsRef.current,
      settingsRef.current.isPrivateAccount,
    );
    wifiClientRef.current = wifiClient;

    const unsub = wifiClient.onEvent((ev) => {
      if (ev.type === 'connection') {
        setWifiConnected(ev.connected);
        setWifiBadge(wifiClient.wifiBadge);
        return;
      }
      setWifiBadge(wifiClient.wifiBadge);
      if (lanWsConnectedRef.current && !wifiClient.activeLobbyId) {
        return;
      }
      handleServerMpEvent(ev);
    });

    void wifiClient.connect();

    return () => {
      unsub();
      wifiClient.destroy();
      if (wifiClientRef.current === wifiClient) {
        wifiClientRef.current = null;
      }
    };
  }, [identityKey, handleServerMpEvent]);

  // LAN WebSocket & account lifecycle
  useEffect(() => {
    const client = new LanMultiplayerClient(
      identityKey,
      account?.displayName || profilePrefsRef.current.displayName || 'Игрок',
      appearanceRef.current,
      lanServerUrl,
      account?.email || profilePrefsRef.current.email || '',
      playtimeSecondsRef.current,
      settingsRef.current.isPrivateAccount,
    );
    lanClientRef.current = client;

    const refreshLanInfo = async () => {
      const info = await client.fetchLanInfo();
      if (info) setLanInfo(info);
    };

    const unsub = client.onEvent((ev) => {
      if (ev.type === 'connection') {
        setLanWsConnected(ev.connected);
        setLanStatusReason(ev.connected ? 'ok' : (ev.reason ?? 'unreachable'));
        if (ev.connected) {
          void refreshLanInfo();
        }
        return;
      }
      if (wifiClientRef.current?.activeLobbyId) return;
      handleServerMpEvent(ev);
    });

    client.connect();
    void refreshLanInfo();

    return () => {
      unsub();
      client.destroy();
      if (lanClientRef.current === client) {
        lanClientRef.current = null;
      }
    };
  }, [identityKey, lanServerUrl, handleServerMpEvent]);

  // Keep server & Wi-Fi profiles in sync when displayName, email, appearance or privacy changes
  useEffect(() => {
    lanClientRef.current?.updateIdentity(
      identityKey,
      effectiveDisplayName,
      appearance,
      effectiveEmail,
      playtimeSecondsRef.current,
      settings.isPrivateAccount,
    );
    wifiClientRef.current?.updateIdentity(
      identityKey,
      effectiveDisplayName,
      appearance,
      playtimeSecondsRef.current,
      settings.isPrivateAccount,
    );
  }, [identityKey, effectiveDisplayName, effectiveEmail, appearance, settings.isPrivateAccount]);

  // Clean ?invite= / ?from= URL parameters after landing capture
  useEffect(() => {
    if (!inviteLandingInfo?.active) return;
    try {
      const cleanUrl = new URL(window.location.href);
      if (cleanUrl.searchParams.has('invite') || cleanUrl.searchParams.has('from')) {
        cleanUrl.searchParams.delete('invite');
        cleanUrl.searchParams.delete('from');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      }
    } catch {
      // ignore history error
    }
  }, [inviteLandingInfo]);

  // Auto-join lobby from ?lobby=<CODE> invite link once LAN WS or Wi-Fi/Hotspot connects
  useEffect(() => {
    if (!pendingUrlLobbyCode || !lanConnected) return;
    const code = pendingUrlLobbyCode;
    setPendingUrlLobbyCode(null);
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('lobby');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch {
      // ignore history error
    }
    const timer = window.setTimeout(() => {
      if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
        lanClientRef.current.joinLobby(code);
      } else {
        void wifiClientRef.current?.joinLobby(code);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [pendingUrlLobbyCode, lanConnected]);

  // Automatic singleplayer world backup (default every 5 minutes)
  useEffect(() => {
    if (!hasStarted || activeLobby || !settings.autoSaveEnabled || isPaused || isDead) return;
    const intervalMs = Math.max(2, settings.autoSaveIntervalMinutes || 5) * 60_000;
    const timer = window.setInterval(() => {
      if (hasStartedRef.current && !activeLobbyRef.current) {
        void handleSaveWorld(activeWorldIdRef.current, true);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    hasStarted,
    activeLobby,
    settings.autoSaveEnabled,
    settings.autoSaveIntervalMinutes,
    isPaused,
    isDead,
    handleSaveWorld,
  ]);

  // Track active playtime hours while in world
  useEffect(() => {
    if (!hasStarted || isPaused || isDead) return;
    let tickCount = 0;
    const timer = window.setInterval(() => {
      tickCount += 1;
      const nextTotal = playtimeSecondsRef.current + 5;
      playtimeSecondsRef.current = nextTotal;
      setPlaytimeSeconds(nextTotal);
      try {
        localStorage.setItem(PLAYTIME_STORAGE_KEY, String(nextTotal));
      } catch {
        // ignore
      }
      if (tickCount % 3 === 0) {
        if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
          lanClientRef.current.syncPlaytimeDelta(15);
        } else {
          wifiClientRef.current?.syncPlaytimeDelta(15);
        }
      }
      if (tickCount % 12 === 0 && accountRef.current?.emailVerified) {
        void saveCloudPlaytime(accountRef.current, nextTotal).catch(() => {});
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hasStarted, isPaused, isDead]);

  // Apply deferred worldSync once GameCanvas mounts for the multiplayer world
  useEffect(() => {
    const sync = pendingWorldSyncRef.current;
    if (!sync || !activeLobby) return;
    const timer = window.setTimeout(() => {
      if (multiplayerBridgeRef.current) {
        multiplayerBridgeRef.current.syncPlayers(
          remotePlayersRef.current,
          selfLobbyPlayerRef.current?.accountId ?? accountCodeRef.current,
        );
        multiplayerBridgeRef.current.applyWorldSync(sync);
        pendingWorldSyncRef.current = null;
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [worldSessionNonce, activeLobby]);

  // Periodic host day/night sync in LAN / Wi-Fi multiplayer
  useEffect(() => {
    if (!activeLobby || !selfLobbyPlayer?.isHost || !hasStarted || isPaused) return;
    const timer = window.setInterval(() => {
      const sec = multiplayerBridgeRef.current?.getCurrentCycleSeconds();
      if (typeof sec === 'number') {
        sendMp({
          type: 'world:time_set',
          clockSync: true,
          cycleSeconds: sec,
        });
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeLobby, selfLobbyPlayer?.isHost, hasStarted, isPaused, sendMp]);

  const handleConnectLanServer = useCallback((rawUrl: string) => {
    const cleaned = rawUrl.trim() ? normalizeServerHttpUrl(rawUrl) : '';
    saveLanServerUrl(cleaned);
    setLanServerUrl(cleaned);
  }, []);

  const handleSearchPlayerById = useCallback(async (query: string) => {
    if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
      await lanClientRef.current.ensureAccountRest();
      return lanClientRef.current.searchPlayerById(query);
    }
    const wifi = wifiClientRef.current;
    if (!wifi || !wifi.connected) {
      return { ok: false, result: null, error: 'Сетевое подключение ещё устанавливается' };
    }
    return wifi.searchPlayerById(query);
  }, []);

  const handleSendFriendRequest = useCallback(
    async (targetAccountId: string) => {
      let res;
      if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
        await lanClientRef.current.ensureAccountRest();
        res = await lanClientRef.current.sendFriendRequest(targetAccountId);
      } else if (wifiClientRef.current?.connected) {
        res = await wifiClientRef.current.sendFriendRequest(targetAccountId);
      } else {
        return { ok: false, error: 'Нет подключения к сети' };
      }
      if (res.friends) setFriends(res.friends);
      if (res.incomingRequests) setIncomingRequests(res.incomingRequests);
      if (res.outgoingRequests) setOutgoingRequests(res.outgoingRequests);
      if (res.ok) {
        if (res.status === 'accepted') {
          pushToast('Друг добавлен', `${res.target?.displayName || targetAccountId} теперь в друзьях`, 'craft');
        } else {
          pushToast('Заявка отправлена', `Ожидаем подтверждения от ${res.target?.displayName || targetAccountId} в почте`, 'info');
        }
      }
      return { ok: res.ok, status: res.status, error: res.error };
    },
    [pushToast],
  );

  const handleRespondFriendRequest = useCallback(
    async (requestId: string, action: 'accept' | 'decline') => {
      let res;
      if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
        res = await lanClientRef.current.respondFriendRequest(requestId, action);
      } else if (wifiClientRef.current?.connected) {
        res = await wifiClientRef.current.respondFriendRequest(requestId, action);
      } else {
        return { ok: false, error: 'Нет подключения к сети' };
      }
      if (res.friends) setFriends(res.friends);
      if (res.incomingRequests) setIncomingRequests(res.incomingRequests);
      if (res.outgoingRequests) setOutgoingRequests(res.outgoingRequests);
      if (res.ok && action === 'accept') {
        pushToast('Заявка принята', 'Игрок добавлен в список друзей', 'craft');
      }
      return { ok: res.ok, error: res.error };
    },
    [pushToast],
  );

  const handleAddFriend = useCallback(
    async (targetAccountId: string) => {
      return handleSendFriendRequest(targetAccountId);
    },
    [handleSendFriendRequest],
  );

  const handleRemoveFriend = useCallback(async (targetAccountId: string) => {
    const next =
      lanWsConnectedRef.current && lanClientRef.current?.connected
        ? await lanClientRef.current.removeFriend(targetAccountId)
        : await wifiClientRef.current?.removeFriend(targetAccountId);
    if (next) setFriends(next);
    if (activeFriendChatIdRef.current === targetAccountId) {
      setActiveFriendChatId(null);
    }
  }, []);

  const handleOpenFriendChat = useCallback(async (friendAccountId: string) => {
    setActiveFriendChatId(friendAccountId);
    setUnreadFriendChats((prev) => {
      if (!prev[friendAccountId]) return prev;
      const copy = { ...prev };
      delete copy[friendAccountId];
      return copy;
    });
    const res =
      lanWsConnectedRef.current && lanClientRef.current?.connected
        ? await lanClientRef.current.fetchFriendChat(friendAccountId)
        : await wifiClientRef.current?.fetchFriendChat(friendAccountId);
    if (res?.ok) {
      setFriendChats((prev) => ({
        ...prev,
        [friendAccountId]: res.messages,
      }));
    }
  }, []);

  const handleCloseFriendChat = useCallback(() => {
    setActiveFriendChatId(null);
  }, []);

  const handleSendFriendChat = useCallback(
    async (friendAccountId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      const res =
        lanWsConnectedRef.current && lanClientRef.current?.connected
          ? await lanClientRef.current.sendFriendChatMessage(friendAccountId, text)
          : await wifiClientRef.current?.sendFriendChatMessage(friendAccountId, text);
      if (!res) return { ok: false, error: 'Нет подключения к сети' };
      if (res.ok && res.message) {
        setFriendChats((prev) => {
          const existing = prev[friendAccountId] ?? [];
          if (existing.some((m) => m.id === res.message!.id)) return prev;
          return {
            ...prev,
            [friendAccountId]: [...existing.slice(-199), res.message!],
          };
        });
      }
      return { ok: res.ok, error: res.error };
    },
    [],
  );

  const handleInviteFriend = useCallback((targetAccountId: string) => {
    if (wifiClientRef.current?.activeLobbyId) {
      void wifiClientRef.current.inviteFriend(targetAccountId);
      pushToast('Приглашение отправлено', 'Друг получит уведомление в игре', 'info');
      return;
    }
    lanClientRef.current?.inviteFriend(targetAccountId);
  }, [pushToast]);

  const handleUpdateAccountDetails = useCallback(
    async (nextDisplayName: string, nextEmail: string): Promise<{ ok: boolean; message: string }> => {
      const cleanName = nextDisplayName.trim().slice(0, 32) || 'Игрок';
      const cleanEmail = nextEmail.trim().slice(0, 120);
      const nextPrefs: ProfilePrefs = { displayName: cleanName, email: cleanEmail };
      setProfilePrefs(nextPrefs);
      try {
        localStorage.setItem(PROFILE_PREFS_STORAGE_KEY, JSON.stringify(nextPrefs));
      } catch {
        // ignore
      }

      const acc = accountRef.current;
      let feedback = 'Данные профиля сохранены.';

      if (acc) {
        try {
          if (cleanName !== acc.displayName) {
            await updateCloudProfileName(acc, cleanName);
            setAccount((prev) => (prev ? { ...prev, displayName: cleanName } : prev));
          }
          if (cleanEmail && cleanEmail !== acc.email) {
            const emailRes = await updateCloudAccountEmail(acc, cleanEmail);
            feedback = emailRes.message;
          }
        } catch (err) {
          return {
            ok: false,
            message: err instanceof Error ? err.message : 'Не удалось обновить данные аккаунта.',
          };
        }
      }

      if (lanWsConnectedRef.current && lanClientRef.current) {
        await lanClientRef.current.ensureAccountRest();
        const serverRes = await lanClientRef.current.updateAccountProfile({
          displayName: cleanName,
          email: cleanEmail,
        });
        if (!serverRes.ok && !acc) {
          feedback = 'Сохранено локально (сервер LAN сейчас недоступен).';
        }
      }
      pushToast('Профиль обновлён', feedback, 'craft');
      return { ok: true, message: feedback };
    },
    [pushToast],
  );

  const handleCreateLobby = useCallback(
    (params: {
      lobbyName: string;
      worldName: string;
      seed: number;
      gameMode: GameMode;
      settings: LobbySettings;
    }) => {
      if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
        lanClientRef.current.createLobby({
          ...params,
          cycleSeconds: 180,
          isRaining: false,
        });
      } else {
        void wifiClientRef.current?.createLobby({
          ...params,
          cycleSeconds: 180,
          isRaining: false,
        });
      }
    },
    [],
  );

  const handleJoinLobby = useCallback((rawCodeOrUrl: string) => {
    const { code, serverOrigin } = extractLobbyCodeAndOrigin(rawCodeOrUrl);
    if (!code) return;
    if (
      serverOrigin &&
      typeof window !== 'undefined' &&
      normalizeServerHttpUrl(serverOrigin) !== normalizeServerHttpUrl(lanClientRef.current?.getHttpBaseUrl() || window.location.origin)
    ) {
      const cleaned = normalizeServerHttpUrl(serverOrigin);
      saveLanServerUrl(cleaned);
      setLanServerUrl(cleaned);
      setPendingUrlLobbyCode(code);
      return;
    }
    if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
      lanClientRef.current.joinLobby(code);
    } else {
      void wifiClientRef.current?.joinLobby(code);
    }
  }, []);

  const handleLeaveLobby = useCallback(() => {
    if (wifiClientRef.current?.activeLobbyId) {
      void wifiClientRef.current.leaveLobby();
    } else {
      lanClientRef.current?.leaveLobby();
    }
  }, []);

  const handleUpdateLobbySettings = useCallback((patch: Partial<LobbySettings>) => {
    if (wifiClientRef.current?.activeLobbyId) {
      void wifiClientRef.current.updateLobbySettings(patch);
    } else {
      lanClientRef.current?.updateLobbySettings(patch);
    }
  }, []);

  const handleEnterMultiplayerWorld = useCallback(() => {
    if (!activeLobbyRef.current) return;
    setDeadMenuReturn(false);
    setHasStarted(true);
    setIsPaused(false);
    requestLockIfDesktop();
    if (pendingWorldSyncRef.current && multiplayerBridgeRef.current) {
      multiplayerBridgeRef.current.syncPlayers(
        remotePlayersRef.current,
        selfLobbyPlayerRef.current?.accountId ?? accountCodeRef.current,
      );
      multiplayerBridgeRef.current.applyWorldSync(pendingWorldSyncRef.current);
      pendingWorldSyncRef.current = null;
    }
  }, [requestLockIfDesktop]);

  const handleDownloadDesktop = useCallback(async () => {
    if (desktopDownloadBusy) return;
    setDesktopDownloadBusy(true);
    try {
      const base = lanClientRef.current?.getHttpBaseUrl() || window.location.origin;
      const resp = await fetch(`${base}/api/download-desktop`);
      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        pushToast(
          'Ошибка скачивания ПК-версии',
          errData.error || `Код ответа: ${resp.status}`,
          'warning',
        );
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DSWorld-${GAME_VERSION.replace(/\s+/g, '-')}-PC.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      pushToast(
        'ПК-версия скачана',
        'Запустите DSWorld-Create-EXE.bat (создаст DSWorld.exe) или DSWorld-Start-Windows.bat',
        'craft',
      );
    } catch {
      pushToast('Ошибка скачивания', 'Не удалось загрузить архив ПК-версии', 'warning');
    } finally {
      setDesktopDownloadBusy(false);
    }
  }, [desktopDownloadBusy, pushToast]);

  const handleDownloadAndroid = useCallback(async () => {
    if (androidDownloadBusy) return;
    setAndroidDownloadBusy(true);
    try {
      const base = lanClientRef.current?.getHttpBaseUrl() || window.location.origin;
      const resp = await fetch(`${base}/api/download-android`);
      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        pushToast(
          'Ошибка скачивания Android-проекта',
          errData.error || `Код ответа: ${resp.status}`,
          'warning',
        );
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DSWorld-${GAME_VERSION.replace(/\s+/g, '-')}-Android-Project.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      pushToast(
        'Android-проект скачан',
        'Откройте его в Android Studio (Build APK) или установите игру как PWA прямо на телефон',
        'craft',
      );
    } catch {
      pushToast('Ошибка скачивания', 'Не удалось загрузить Android APK-проект', 'warning');
    } finally {
      setAndroidDownloadBusy(false);
    }
  }, [androidDownloadBusy, pushToast]);

  const handleDownloadIOS = useCallback(async () => {
    if (iosDownloadBusy) return;
    setIosDownloadBusy(true);
    try {
      const base = lanClientRef.current?.getHttpBaseUrl() || window.location.origin;
      const resp = await fetch(`${base}/api/download-ios`);
      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        pushToast(
          'Ошибка скачивания iOS-версии',
          errData.error || `Код ответа: ${resp.status}`,
          'warning',
        );
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DSWorld-${GAME_VERSION.replace(/\s+/g, '-')}-iOS.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      pushToast(
        'iOS-версия скачана',
        'Внутри архива: DSWorld-iOS.mobileconfig для iPhone/iPad и Xcode WKWebView-проект',
        'craft',
      );
    } catch {
      pushToast('Ошибка скачивания', 'Не удалось загрузить iOS-версию', 'warning');
    } finally {
      setIosDownloadBusy(false);
    }
  }, [iosDownloadBusy, pushToast]);

  const handleApplyGameUpdate = useCallback(
    async (version: string) => {
      setAppliedUpdateVersions((prev) => {
        if (prev.includes(version)) return prev;
        const next = [...prev, version];
        try {
          localStorage.setItem(APPLIED_UPDATES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      const deviceInfo = detectClientDeviceUpdateInfo();
      if (deviceInfo.target === 'windows') {
        await handleDownloadDesktop();
        return;
      }
      if (deviceInfo.target === 'android') {
        await handleDownloadAndroid();
        return;
      }
      if (deviceInfo.target === 'ios') {
        await handleDownloadIOS();
        return;
      }

      if (hasStartedRef.current && !activeLobbyRef.current) {
        await handleSaveWorld(activeWorldIdRef.current);
      }

      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.update();
          }
        }
      } catch {
        // ignore SW update error
      }

      pushToast(
        `Обновлено до ${version}`,
        `Установлена актуальная сборка (${deviceInfo.label})`,
        'craft',
      );
    },
    [handleDownloadDesktop, handleDownloadAndroid, handleDownloadIOS, handleSaveWorld, pushToast],
  );

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-zinc-950 select-none">
      <GameCanvas
        worldSeed={effectiveWorld.seed}
        worldSessionId={`${effectiveWorld.id}_${worldSessionNonce}`}
        settings={settings}
        gameMode={gameMode}
        difficulty={difficulty}
        isPaused={isPaused}
        isModalOpen={isModalOpen}
        isDead={isDead}
        isBuildWheelOpen={isBuildWheelOpen}
        selectedBuildId={selectedBuildId}
        slots={slots}
        offhand={offhand}
        selectedHotbar={selectedHotbar}
        armor={armor}
        appearance={appearance}
        playerHpRatio={Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)))}
        workbenchLevel={workbenchLevel}
        furnaces={furnacesRef.current}
        activeFurnaceKey={activeFurnaceKey}
        chests={chestsRef.current}
        grindersMap={grindersRef.current}
        activeGrinderId={activeGrinderId}
        totemsMap={totemsRef.current}
        activeBoundTotem={activeBoundTotem}
        savedWorldSnapshot={savedWorldSnapshot}
        spentAltarKeys={spentAltarKeys}
        respawnNonce={respawnNonce}
        playerCritChance={player.critChance}
        upgradeRequest={upgradeRequest}
        teleportRequest={teleportRequest}
        playerPoseRef={playerPoseRef}
        exploredChunksRef={exploredChunksRef}
        thornsReflectRef={thornsReflectRef}
        chestBridgeRef={chestBridgeRef}
        signBridgeRef={signBridgeRef}
        buildingBridgeRef={buildingBridgeRef}
        altarBridgeRef={altarBridgeRef}
        lichHealBridgeRef={lichHealBridgeRef}
        traderBridgeRef={traderBridgeRef}
        dropBridgeRef={dropBridgeRef}
        worldSaveBridgeRef={worldSaveBridgeRef}
        worldControlBridgeRef={worldControlBridgeRef}
        totemBridgeRef={totemBridgeRef}
        ultimateBridgeRef={ultimateBridgeRef}
        camelBridgeRef={camelBridgeRef}
        isStunned={player.stunRemaining > 0}
        playerInjured={playerInjured}
        isDebugOpen={isDebugOpen}
        isMobileControls={isMobileControls}
        mobileInputRef={mobileInputRef}
        cameraToggleNonce={cameraToggleNonce}
        isMultiplayer={Boolean(activeLobby)}
        friendlyFire={Boolean(activeLobby?.settings.friendlyFire)}
        selfAccountId={selfLobbyPlayer?.accountId ?? accountCode}
        multiplayerBridgeRef={multiplayerBridgeRef}
        callbacks={engineCallbacks}
      />

      {hasStarted && !isDead && (
        <HudOverlay
          gameMode={gameMode}
          difficulty={difficulty}
          nightmareRespawnsLeft={nightmareRespawnsLeft}
          isFlying={isFlying}
          cameraMode={cameraMode}
          isRaining={isRaining}
          isTundra={isTundraWeather}
          ambientTempC={player.ambientTempC}
          mountedCamelName={mountedCamel?.name ?? null}
          onDismountCamel={() => camelBridgeRef.current?.setMounted(null)}
          player={player}
          armor={armor}
          bossHud={bossHud}
          boundTotem={activeBoundTotem}
          slots={slots}
          offhand={offhand}
          selectedHotbar={selectedHotbar}
          target={target}
          attackCooldown={attackCooldown}
          bowCharge={bowCharge}
          spearCharge={spearCharge}
          interactHold={interactHold}
          hitMarker={hitMarker}
          craftQueue={craftQueue}
          toasts={toasts}
          damageFlash={damageFlash}
          isLocked={!isPaused && !isModalOpen}
          cycleSeconds={cycleSeconds}
          selectedBuildId={selectedBuildId}
          debugInfo={debugInfo}
          isDebugOpen={isDebugOpen}
          isMobileControls={isMobileControls}
          reinforcementCooldown={reinforcementCooldown}
          seaEarringsCooldown={seaEarringsCooldown}
          seaEarringsActive={seaEarringsActive}
          octopusBlackoutOpacity={octopusBlackoutOpacity}
          ultimateKeyLabel={formatKeyCodeLabel(settings.pcControls.keybindings.ultimate)}
          exploredChunksRef={exploredChunksRef}
          playerPoseRef={playerPoseRef}
          mapMarkers={mapMarkers}
          remotePlayers={remotePlayers}
          selfAccountId={selfLobbyPlayer?.accountId ?? accountCode}
          selfColorHex={selfLobbyPlayer?.colorHex ?? '#ffffff'}
          trackersEnabled={Boolean(activeLobby?.settings.trackersEnabled)}
          isOnline={isOnline}
          onOpenMap={handleOpenMap}
          onOpenChat={() => {
            safeExitPointerLock();
            setIsChatOpen(true);
          }}
          onCancelCraft={handleCancelCraft}
          onSelectHotbar={setSelectedHotbar}
          onSwapOffhand={handleSwapMainAndOffhand}
        />
      )}

      {hasStarted && !isPaused && !isDead && (
        <ChatOverlay
          isOpen={isChatOpen}
          messages={chatMessages}
          chatKeyLabel={formatKeyCodeLabel(settings.pcControls.keybindings.chat)}
          isAdmin={isCurrentPlayerAdmin}
          adminCommandsEnabled={activeLobby ? activeLobby.settings.adminCommandsEnabled : true}
          isMobileControls={isMobileControls}
          playerNames={
            activeLobby
              ? activeLobby.players.map((p) => p.name)
              : [totemPlayerName]
          }
          onSendMessage={handleSendChatMessage}
          onTeleportTo={handleChatTeleport}
          onClose={() => {
            setIsChatOpen(false);
            requestLockIfDesktop();
          }}
        />
      )}

      <TouchControlsOverlay
        visible={hasStarted && !isPaused && !isModalOpen && !isDead && !isBuildWheelOpen && isMobileControls}
        gameMode={gameMode}
        cameraMode={cameraMode}
        isFlying={isFlying}
        hasReinforcementRing={
          armor.magic?.itemId === ItemId.ReinforcementRing ||
          armor.magic2?.itemId === ItemId.ReinforcementRing
        }
        hasSeaEarrings={
          armor.magic?.itemId === ItemId.SeaEarrings ||
          armor.magic2?.itemId === ItemId.SeaEarrings
        }
        hasPearlNecklace={
          armor.magic?.itemId === ItemId.PearlNecklace ||
          armor.magic2?.itemId === ItemId.PearlNecklace
        }
        pearlNecklaceCharge={
          (armor.magic?.itemId === ItemId.PearlNecklace ? (armor.magic.absorbedDamage ?? 0) : 0) +
          (armor.magic2?.itemId === ItemId.PearlNecklace ? (armor.magic2.absorbedDamage ?? 0) : 0)
        }
        magicUltimateKind={
          armor.magic?.itemId === ItemId.ReinforcementRing || armor.magic2?.itemId === ItemId.ReinforcementRing
            ? 'reinforcement'
            : armor.magic?.itemId === ItemId.SeaEarrings || armor.magic2?.itemId === ItemId.SeaEarrings
            ? 'sea_earrings'
            : armor.magic?.itemId === ItemId.PearlNecklace || armor.magic2?.itemId === ItemId.PearlNecklace
            ? 'pearl_necklace'
            : null
        }
        reinforcementCooldown={reinforcementCooldown}
        seaEarringsCooldown={seaEarringsCooldown}
        seaEarringsActive={seaEarringsActive}
        isHammerHeld={slots[selectedHotbar]?.itemId === ItemId.BuildingHammer}
        mobileControls={settings.mobileControls}
        mobileInputRef={mobileInputRef}
        onOpenPause={() => {
          soundEngine.playUiClick();
          setIsPaused(true);
        }}
        onOpenInventory={() => {
          soundEngine.playContainerOpen('inventory');
          setIsCraftingOpen(true);
        }}
        onOpenChat={() => {
          soundEngine.playUiClick();
          setIsChatOpen(true);
        }}
        onOpenBuildWheel={() => {
          soundEngine.playUiClick();
          setIsBuildWheelOpen(true);
        }}
        onToggleCamera={() => setCameraToggleNonce((n) => n + 1)}
        onDropHeldItem={() => dropBridgeRef.current?.dropItem(selectedHotbar, false)}
        onTriggerUltimate={() => ultimateBridgeRef.current?.()}
      />

      <WorldMapModal
        isOpen={isMapOpen && !isDead}
        worldName={effectiveWorld.name}
        gameMode={gameMode}
        isMobileControls={isMobileControls}
        exploredChunksRef={exploredChunksRef}
        playerPoseRef={playerPoseRef}
        mapVersion={mapVersion}
        markers={mapMarkers}
        remotePlayers={remotePlayers}
        selfColorHex={selfLobbyPlayer?.colorHex ?? '#ffffff'}
        selfAccountId={selfLobbyPlayer?.accountId ?? accountCode}
        selfName={selfLobbyPlayer?.name ?? totemPlayerName}
        onAddOrUpdateMarker={handleAddOrUpdateMarker}
        onDeleteMarker={handleDeleteMarker}
        onTeleport={handleMapTeleport}
        onClose={handleCloseMap}
      />

      <BuildWheelOverlay
        visible={isBuildWheelOpen && !isPaused && !isModalOpen && !isDead}
        gameMode={gameMode}
        isMobileControls={isMobileControls}
        selectedOptionId={selectedBuildId}
        hoveredOptionId={hoveredBuildId}
        slots={slots}
        onHoverOption={setHoveredBuildId}
        onSelectOption={handleSelectBuildWheel}
        onClose={() => setIsBuildWheelOpen(false)}
      />

      <UpgradeBuildingModal
        building={upgradeTarget}
        gameMode={gameMode}
        slots={slots}
        onUpgrade={handleUpgradeBuilding}
        onDeconstruct={handleDeconstructBuilding}
        onClose={handleCloseUpgradeModal}
      />

      {isCraftingOpen && !isDead && (
        <CraftingMenu
          gameMode={gameMode}
          playerLevel={player.level}
          playerStats={player}
          appearance={appearance}
          workbenchLevel={workbenchLevel}
          workbenchUpgradeRemaining={workbenchUpgradeRemaining}
          slots={slots}
          offhand={offhand}
          armor={armor}
          hasBackpack={hasBackpack}
          selectedHotbar={selectedHotbar}
          silver={player.silver}
          discoveredResources={discoveredResources}
          craftQueue={craftQueue}
          nearWorkbench={player.nearWorkbench}
          isMobileControls={isMobileControls}
          onToggleGameMode={toggleGameMode}
          onStartWorkbenchUpgrade={handleStartWorkbenchUpgrade}
          onCreativeSetWorkbenchLevel={handleCreativeSetWorkbenchLevel}
          onGiveCreativeItem={handleGiveCreativeItem}
          onPlaceInActiveHotbar={handlePlaceInActiveHotbar}
          onClearSlot={handleClearSlot}
          onSelectHotbar={setSelectedHotbar}
          onSwapSlots={handleSwapSlots}
          onHalfSplitSlot={handleHalfSplitSlot}
          onMoveOneSlot={handleMoveOneSlot}
          onQuickMoveSlot={handleQuickMoveSlot}
          onSwapOffhand={handleSwapMainAndOffhand}
          onEquipFromSlot={handleEquipFromSlot}
          onUnequipArmor={handleUnequipArmor}
          onEatSlot={eatSlotItem}
          onOpenResourceSack={handleOpenResourceSack}
          onOpenBook={handleOpenBookFromSlot}
          onDropSlot={(slotIdx, dropAll) => dropBridgeRef.current?.dropItem(slotIdx, dropAll)}
          onStartCraft={handleStartCraft}
          onCancelCraft={handleCancelCraft}
          onClose={() => setIsCraftingOpen(false)}
        />
      )}

      {isSmithingOpen && !isDead && (
        <SmithingModal
          gameMode={gameMode}
          slots={slots}
          armor={armor}
          onCraftSmithing={handleSmithCraft}
          onRepairArmor={handleRepairArmor}
          onPoisonCoatItem={handlePoisonCoatItem}
          onClose={() => setIsSmithingOpen(false)}
        />
      )}

      {activeCamel && !isDead && (
        <CamelModal
          camel={activeCamel}
          playerSlots={slots}
          hasBackpack={hasBackpack}
          isMounted={mountedCamel?.id === activeCamel.id}
          onUpdateCamelName={handleUpdateCamelName}
          onFeedCamel={handleFeedCamel}
          onToggleMount={handleToggleCamelMount}
          onSwapBackpackSlot={handleSwapCamelBackpack}
          onTransferCargo={handleTransferCamelCargo}
          onClose={() => {
            setActiveCamel(null);
            requestLockIfDesktop();
          }}
        />
      )}

      {activeTrader && !isDead && (
        <TraderModal
          gameMode={gameMode}
          traderState={activeTrader}
          slots={slots}
          selectedHotbar={selectedHotbar}
          silver={player.silver}
          onTradeBarter={handleTradeBarter}
          onModifyHeldItem={handleModifyHeldItem}
          onClose={() => setActiveTrader(null)}
        />
      )}

      {activeAltarKey && !isDead && (
        <AltarModal
          altarKey={activeAltarKey}
          gameMode={gameMode}
          slots={slots}
          isRitualActive={activeRitualKeys.has(activeAltarKey)}
          isExhausted={spentAltarKeys.includes(activeAltarKey)}
          onStartRitual={handleStartAltarRitual}
          onClose={() => setActiveAltarKey(null)}
        />
      )}

      {activeTotemSnapshot && !isDead && (
        <TotemModal
          totem={activeTotemSnapshot}
          gameMode={gameMode}
          slots={slots}
          boundTotemId={boundTotemId}
          playerId={totemPlayerId}
          playerName={totemPlayerName}
          onBind={handleBindTotem}
          onUnbind={handleUnbindTotem}
          onRefuel={handleRefuelTotem}
          onClose={() => {
            setActiveTotemId(null);
            setActiveTotemSnapshot(null);
          }}
        />
      )}

      {activeFurnaceSnapshot && !isDead && (
        <FurnaceModal
          furnace={activeFurnaceSnapshot}
          slots={slots}
          onInsertInput={(id, insertAll) => insertIntoFurnace('input', id, insertAll)}
          onInsertFuel={(id, insertAll) => insertIntoFurnace('fuel', id, insertAll)}
          onTakeInput={() => takeFromFurnace('input')}
          onTakeFuel={() => takeFromFurnace('fuel')}
          onTakeOutput={() => takeFromFurnace('output')}
          onClose={() => {
            setActiveFurnaceKey(null);
            setActiveFurnaceSnapshot(null);
          }}
        />
      )}

      {activeChestSnapshot && !isDead && (
        <ChestModal
          chest={activeChestSnapshot}
          playerSlots={slots}
          hasBackpack={hasBackpack}
          canCombineAdjacent={canCombineChest}
          isCreative={gameMode === 'creative'}
          onTransferToPlayer={transferChestToPlayer}
          onTransferToChest={transferPlayerToChest}
          onDepositAll={handleDepositAllToChest}
          onTakeAll={handleTakeAllFromChest}
          onCombineAdjacent={handleCombineAdjacentChest}
          onSplitChest={handleSplitLargeChest}
          onUpgradeChest={handleUpgradeChest}
          onClose={() => {
            soundEngine.playChestOpen(false);
            setActiveChestId(null);
            setActiveChestSnapshot(null);
          }}
        />
      )}

      {activeGrinderSnapshot && !isDead && (
        <GrinderModal
          grinder={activeGrinderSnapshot}
          planksCount={
            gameMode === 'creative'
              ? 64
              : slots.reduce((sum, s) => (s && s.itemId === ItemId.Planks ? sum + s.count : sum), 0)
          }
          hasCutterInBag={
            gameMode === 'creative' || slots.some((s) => s?.itemId === ItemId.Cutter)
          }
          onAddPlanks={handleGrinderAddPlanks}
          onTakePlanks={handleGrinderTakePlanks}
          onTakeCellulose={handleGrinderTakeCellulose}
          onRefillCutter={handleGrinderRefillCutter}
          onClose={() => {
            setActiveGrinderId(null);
            setActiveGrinderSnapshot(null);
          }}
        />
      )}

      {activeSign && !isDead && (
        <SignModal
          initialText={activeSign.text}
          onSave={handleSaveSign}
          onClose={() => setActiveSign(null)}
        />
      )}

      {activeBookSlotIdx !== null &&
        (activeBookSlotIdx === -1 ? offhand : slots[activeBookSlotIdx])?.itemId === ItemId.Book &&
        !isDead && (
          <BookModal
            book={
              (activeBookSlotIdx === -1 ? offhand : slots[activeBookSlotIdx])?.bookData ?? {
                title: '',
                toc: '',
                content: '',
                author: totemPlayerName,
                sealed: false,
              }
            }
            playerName={totemPlayerName}
            onSave={handleSaveBook}
            onClose={() => setActiveBookSlotIdx(null)}
          />
        )}

      {((isPaused && !isDead) || deadMenuReturn) && (
        <MainMenu
          hasStarted={hasStarted && !isDead}
          worlds={worlds}
          activeWorldId={activeWorld.id}
          gameMode={gameMode}
          settings={settings}
          account={account}
          displayName={effectiveDisplayName}
          profileEmail={effectiveEmail}
          playtimeSeconds={playtimeSeconds}
          appearance={appearance}
          authBusy={authBusy}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailRegister={handleEmailRegister}
          onSignOut={handleSignOut}
          onResendVerification={handleResendVerification}
          onRefreshVerification={handleRefreshVerification}
          onSaveAppearance={handleSaveAppearance}
          onUpdateAccountDetails={handleUpdateAccountDetails}
          onSaveWorld={handleSaveWorld}
          onResumeGame={handlePlay}
          onSelectWorld={handleSelectWorld}
          onCreateWorld={handleCreateWorld}
          onDeleteWorld={handleDeleteWorld}
          onToggleGameMode={toggleGameMode}
          onUpdateSettings={handleUpdateSettings}
          onApplyQualityPreset={handleApplyQualityPreset}
          onDownloadPython={downloadPythonScript}
          accountCode={accountCode}
          lanConnected={lanConnected}
          wifiConnected={wifiConnected}
          wifiBadge={wifiBadge}
          mpTransportMode={mpTransportMode}
          lanStatusReason={lanStatusReason}
          lanServerUrl={lanServerUrl}
          lanInfo={lanInfo}
          friends={friends}
          incomingRequests={incomingRequests}
          outgoingRequests={outgoingRequests}
          friendChats={friendChats}
          unreadFriendChats={unreadFriendChats}
          activeFriendChatId={activeFriendChatId}
          appliedUpdateVersions={appliedUpdateVersions}
          lobbies={lobbies}
          activeLobby={activeLobby}
          pendingInvite={pendingInvite}
          mpModerationNotice={mpModerationNotice}
          isOnline={isOnline}
          desktopDownloadBusy={desktopDownloadBusy}
          androidDownloadBusy={androidDownloadBusy}
          iosDownloadBusy={iosDownloadBusy}
          inviteLandingInfo={inviteLandingInfo}
          onDismissInviteLanding={() => setInviteLandingInfo(null)}
          onConnectLanServer={handleConnectLanServer}
          onReconnectLan={() => {
            lanClientRef.current?.connect();
            void wifiClientRef.current?.refreshNetworkAndLobbies();
          }}
          onDismissMpNotice={() => setMpModerationNotice(null)}
          onRefreshLobbies={() => {
            if (lanWsConnectedRef.current && lanClientRef.current?.connected) {
              lanClientRef.current.refreshLobbies();
            } else {
              void wifiClientRef.current?.refreshNetworkAndLobbies();
            }
          }}
          onSearchPlayerById={handleSearchPlayerById}
          onSendFriendRequest={handleSendFriendRequest}
          onRespondFriendRequest={handleRespondFriendRequest}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onOpenFriendChat={handleOpenFriendChat}
          onCloseFriendChat={handleCloseFriendChat}
          onSendFriendChat={handleSendFriendChat}
          onInviteFriend={handleInviteFriend}
          onCreateLobby={handleCreateLobby}
          onJoinLobby={handleJoinLobby}
          onLeaveLobby={handleLeaveLobby}
          onUpdateLobbySettings={handleUpdateLobbySettings}
          onEnterMultiplayerWorld={handleEnterMultiplayerWorld}
          onAcceptInvite={(lobbyId) => {
            setPendingInvite(null);
            handleJoinLobby(lobbyId);
          }}
          onDismissInvite={() => setPendingInvite(null)}
          onDownloadDesktop={handleDownloadDesktop}
          onDownloadAndroid={handleDownloadAndroid}
          onDownloadIOS={handleDownloadIOS}
          onApplyGameUpdate={handleApplyGameUpdate}
        />
      )}

      {isDead && !deadMenuReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/80 p-6">
          <div className="w-full max-w-sm bg-zinc-900 border border-rose-800 rounded-2xl p-6 text-center shadow-2xl flex flex-col items-center gap-4">
            <h2 className="font-display text-2xl font-bold text-rose-300">
              {difficulty === 'nightmare' && nightmareRespawnsLeft <= 0
                ? 'Мир Кошмара окончен'
                : 'Вы погибли'}
            </h2>
            <p className="text-xs text-zinc-300">
              {difficulty === 'nightmare' && nightmareRespawnsLeft <= 0
                ? 'В режиме «Кошмар» использовано единственное возрождение. Вы можете начать новый мир или выйти в меню.'
                : difficulty === 'adventure' || difficulty === 'easy'
                ? 'Все предметы и уровень сохранились при вас.'
                : difficulty === 'hardcore' || difficulty === 'nightmare'
                ? 'На месте смерти осталась могилка (потеряно 10% лута), уровень сохранён.'
                : activeBoundTotem && activeBoundTotem.charges > 0
                ? `На месте смерти осталась могилка. Тотем вернёт вас к жизни (останется ${Math.max(0, activeBoundTotem.charges - 1)}/${activeBoundTotem.maxCharges} зар.).`
                : 'На месте смерти осталась могилка со всеми вещами, а уровень сохранён.'}
            </p>
            {difficulty === 'nightmare' && nightmareRespawnsLeft <= 0 ? (
              <div className="w-full flex flex-col gap-2">
                <button
                  onClick={handleNightmareGenerateNewWorld}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Сгенерировать новый мир</span>
                </button>
                <button
                  onClick={() => {
                    setDeadMenuReturn(true);
                    setIsPaused(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span>Вернуться в главное меню</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleRespawn}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {activeBoundTotem && activeBoundTotem.charges > 0
                    ? 'Возродиться у тотема'
                    : 'Возродиться в лесу'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
