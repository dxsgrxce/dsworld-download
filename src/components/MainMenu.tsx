import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Plus,
  Shuffle,
  Trash2,
  Globe,
  Sliders,
  Volume2,
  VolumeX,
  Download,
  MonitorDown,
  Check,
  ExternalLink,
  X,
  Sparkles,
  Keyboard,
  Smartphone,
  RotateCcw,
  User,
  Palette,
  Save,
  Cloud,
  LogIn,
  LogOut,
  Clock,
  Mail,
  Music,
  SkipForward,
  Users,
  UserPlus,
  Copy,
  Wifi,
  Swords,
  Shield,
  Compass,
  Crown,
  Send,
  RefreshCw,
  AlertCircle,
  Search,
  ArrowLeft,
  PanelRightOpen,
  CheckCircle2,
  ArrowDownToLine,
  MessageCircle,
  Link2,
  Lock,
  Hand,
} from 'lucide-react';
import {
  AnimationStyle,
  AutoSaveIntervalMinutes,
  ControlSchemeMode,
  DIFFICULTY_META,
  DirectChatMessage,
  DominantHand,
  FriendEntry,
  FriendRequestEntry,
  GameMode,
  GameSettings,
  GraphicsQuality,
  KeybindAction,
  LobbySettings,
  LobbySummary,
  MobileControlScale,
  MULTIPLAYER_COLOR_NAMES,
  MusicSwitchMinutes,
  PlayerAppearance,
  PlayerSearchResult,
  RenderScaleMode,
  ShadowQuality,
  UserAccountInfo,
  WorldDifficulty,
  WorldMeta,
} from '../game/types';
import {
  LanConnectionStatusReason,
  LanInfoResponse,
  normalizeServerHttpUrl,
} from '../game/multiplayer';
import {
  DEFAULT_MOBILE_CONTROLS,
  DEFAULT_PC_CONTROLS,
  detectIsTouchDevice,
  formatKeyCodeLabel,
  KEYBIND_ACTION_META,
} from '../game/controls';
import { soundEngine } from '../game/audio';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  detectClientDeviceUpdateInfo,
  GAME_UPDATE_FEED,
  GAME_VERSION,
} from '../game/version';
import { CharacterEditorModal } from './CharacterEditorModal';
import { OfflineIndicator } from './OfflineIndicator';
import { PlayerHeadAvatar } from './PlayerHeadAvatar';
import { PWAInstallButton } from './PWAInstallButton';

type MenuTab = 'singleplayer' | 'multiplayer' | 'settings';
type SingleplayerSubTab = 'my_worlds' | 'create_world';
type MultiplayerSubTab = 'connect' | 'lobby';
type SettingsSubTab = 'general' | 'graphics' | 'audio' | 'controls' | 'appearance' | 'downloads' | 'account_settings';
type ControlsDeviceTab = 'pc' | 'mobile';
type AccountPanelTab = 'profile' | 'mail';

interface MainMenuProps {
  hasStarted: boolean;
  worlds: WorldMeta[];
  activeWorldId: string;
  gameMode: GameMode;
  settings: GameSettings;
  account: UserAccountInfo | null;
  displayName: string;
  profileEmail: string;
  playtimeSeconds: number;
  appearance: PlayerAppearance;
  authBusy: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<boolean>;
  onEmailRegister: (email: string, password: string, displayName: string) => Promise<boolean>;
  onSignOut: () => void;
  onResendVerification: () => void;
  onRefreshVerification: () => void;
  onSaveAppearance: (next: PlayerAppearance) => void;
  onUpdateAccountDetails: (displayName: string, email: string) => Promise<{ ok: boolean; message: string }>;
  onSaveWorld: (worldId: string) => void;
  onResumeGame: () => void;
  onSelectWorld: (worldId: string) => void;
  onCreateWorld: (name: string, seed: number, mode: GameMode, difficulty: WorldDifficulty) => void;
  onDeleteWorld: (worldId: string) => void;
  onToggleGameMode: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onApplyQualityPreset: (preset: GraphicsQuality) => void;
  onDownloadPython: () => void;
  accountCode?: string;
  lanConnected?: boolean;
  wifiConnected?: boolean;
  wifiBadge?: string;
  mpTransportMode?: 'lan' | 'wifi' | 'offline';
  lanStatusReason?: LanConnectionStatusReason;
  lanServerUrl?: string;
  lanInfo?: LanInfoResponse | null;
  friends?: FriendEntry[];
  incomingRequests?: FriendRequestEntry[];
  outgoingRequests?: FriendRequestEntry[];
  appliedUpdateVersions?: string[];
  lobbies?: LobbySummary[];
  activeLobby?: LobbySummary | null;
  pendingInvite?: { lobbyId: string; lobbyName: string; fromAccountId: string; fromName: string } | null;
  mpModerationNotice?: { kind: 'kicked' | 'ban' | 'banip'; text: string } | null;
  isOnline?: boolean;
  desktopDownloadBusy?: boolean;
  androidDownloadBusy?: boolean;
  iosDownloadBusy?: boolean;
  inviteLandingInfo?: { active: boolean; fromName?: string; lobbyCode?: string } | null;
  onDismissInviteLanding?: () => void;
  onConnectLanServer?: (url: string) => void;
  onReconnectLan?: () => void;
  onDismissMpNotice?: () => void;
  onRefreshLobbies?: () => void;
  onSearchPlayerById?: (
    query: string,
  ) => Promise<{ ok: boolean; result: PlayerSearchResult | null; error?: string }>;
  onSendFriendRequest?: (
    targetAccountId: string,
  ) => Promise<{ ok: boolean; status?: 'pending' | 'accepted'; error?: string }>;
  onRespondFriendRequest?: (
    requestId: string,
    action: 'accept' | 'decline',
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddFriend?: (
    targetAccountId: string,
  ) => Promise<{ ok: boolean; status?: 'pending' | 'accepted'; error?: string }>;
  onRemoveFriend?: (targetAccountId: string) => void;
  onInviteFriend?: (targetAccountId: string) => void;
  onCreateLobby?: (params: {
    lobbyName: string;
    worldName: string;
    seed: number;
    gameMode: GameMode;
    settings: LobbySettings;
  }) => void;
  onJoinLobby?: (lobbyId: string) => void;
  onLeaveLobby?: () => void;
  onUpdateLobbySettings?: (patch: Partial<LobbySettings>) => void;
  onEnterMultiplayerWorld?: () => void;
  onAcceptInvite?: (lobbyId: string) => void;
  onDismissInvite?: () => void;
  onDownloadDesktop?: () => void;
  onDownloadAndroid?: () => void;
  onDownloadIOS?: () => void;
  onApplyGameUpdate?: (version: string) => Promise<void> | void;
  friendChats?: Record<string, DirectChatMessage[]>;
  unreadFriendChats?: Record<string, number>;
  activeFriendChatId?: string | null;
  onOpenFriendChat?: (friendAccountId: string) => void | Promise<void>;
  onCloseFriendChat?: () => void;
  onSendFriendChat?: (friendAccountId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
}

function generateRandomSeed(): number {
  return Math.floor(100000 + Math.random() * 899999);
}

function formatWorldTimestamp(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

function formatPlaytimeHours(totalSeconds: number): { hoursText: string; detailText: string } {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = safe / 3600;
  const totalMinutes = Math.floor(safe / 60);
  const hPart = Math.floor(safe / 3600);
  const mPart = Math.floor((safe % 3600) / 60);
  const hoursText = `${hours.toFixed(1)} ч`;
  const detailText = hPart > 0 ? `${hPart} ч ${mPart} мин` : `${totalMinutes} мин`;
  return { hoursText, detailText };
}

export const MainMenu: React.FC<MainMenuProps> = React.memo(({
  hasStarted,
  worlds,
  activeWorldId,
  gameMode,
  settings,
  account,
  displayName,
  profileEmail,
  playtimeSeconds,
  appearance,
  authBusy,
  authError,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailRegister,
  onSignOut,
  onResendVerification,
  onRefreshVerification,
  onSaveAppearance,
  onUpdateAccountDetails,
  onSaveWorld,
  onResumeGame,
  onSelectWorld,
  onCreateWorld,
  onDeleteWorld,
  onToggleGameMode,
  onUpdateSettings,
  onApplyQualityPreset,
  onDownloadPython,
  accountCode = '#-------',
  lanConnected = false,
  wifiConnected = false,
  wifiBadge = '----',
  mpTransportMode = 'offline',
  lanStatusReason = 'connecting',
  lanServerUrl = '',
  lanInfo = null,
  friends = [],
  incomingRequests = [],
  outgoingRequests = [],
  appliedUpdateVersions = [],
  lobbies = [],
  activeLobby = null,
  pendingInvite = null,
  mpModerationNotice = null,
  desktopDownloadBusy = false,
  androidDownloadBusy = false,
  iosDownloadBusy = false,
  inviteLandingInfo = null,
  onDismissInviteLanding,
  onConnectLanServer,
  onReconnectLan,
  onDismissMpNotice,
  onRefreshLobbies,
  onSearchPlayerById,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onInviteFriend,
  onCreateLobby,
  onJoinLobby,
  onLeaveLobby,
  onUpdateLobbySettings,
  onEnterMultiplayerWorld,
  onAcceptInvite,
  onDismissInvite,
  onDownloadDesktop,
  onDownloadAndroid,
  onDownloadIOS,
  onApplyGameUpdate,
  friendChats = {},
  unreadFriendChats = {},
  activeFriendChatId = null,
  onOpenFriendChat,
  onCloseFriendChat,
  onSendFriendChat,
}) => {
  const [activeTab, setActiveTab] = useState<MenuTab>('singleplayer');
  const [spSubTab, setSpSubTab] = useState<SingleplayerSubTab>('my_worlds');
  const [mpSubTab, setMpSubTab] = useState<MultiplayerSubTab>(() =>
    activeLobby ? 'lobby' : 'connect',
  );
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('general');
  const [controlsDeviceTab, setControlsDeviceTab] = useState<ControlsDeviceTab>(() =>
    detectIsTouchDevice() ? 'mobile' : 'pc',
  );

  // Dedicated Account view & slide-out Friends drawer
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountPanelTab>('profile');
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);
  const [friendContextMenu, setFriendContextMenu] = useState<{
    friend: FriendEntry;
    x: number;
    y: number;
  } | null>(null);
  const [dmInput, setDmInput] = useState('');
  const [dmBusy, setDmBusy] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);
  const dmScrollRef = useRef<HTMLDivElement | null>(null);

  // Keybindings & create world state
  const [listeningAction, setListeningAction] = useState<KeybindAction | null>(null);
  const [newWorldName, setNewWorldName] = useState('');
  const [newWorldSeed, setNewWorldSeed] = useState<string>(() =>
    String(generateRandomSeed()),
  );
  const [newWorldMode, setNewWorldMode] = useState<GameMode>('survival');
  const [newWorldDifficulty, setNewWorldDifficulty] = useState<WorldDifficulty>('normal');

  // Auth & PWA modals
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [, setTrackRefresh] = useState(0);

  // Settings -> Account profile editing state
  const [editNickname, setEditNickname] = useState(displayName);
  const [editEmail, setEditEmail] = useState(profileEmail);
  const [profileSaveBusy, setProfileSaveBusy] = useState(false);
  const [profileSaveResult, setProfileSaveResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setEditNickname(displayName);
  }, [displayName]);

  useEffect(() => {
    setEditEmail(profileEmail);
  }, [profileEmail]);

  // Friend search & requests state
  const [searchIdInput, setSearchIdInput] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResult, setSearchResult] = useState<PlayerSearchResult | null>(null);
  const [searchFeedback, setSearchFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [requestActionBusyId, setRequestActionBusyId] = useState<string | null>(null);

  // LAN Multiplayer local form state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lanAddressInput, setLanAddressInput] = useState<string>(lanServerUrl);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [lobbyNameInput, setLobbyNameInput] = useState('LAN Мир DSWorld');
  const [lobbySeedInput, setLobbySeedInput] = useState<string>(() => String(generateRandomSeed()));
  const [lobbyGameMode, setLobbyGameMode] = useState<GameMode>('survival');
  const [lobbyMaxPlayers, setLobbyMaxPlayers] = useState<number>(5);
  const [lobbyFriendlyFire, setLobbyFriendlyFire] = useState<boolean>(false);
  const [lobbyDifficulty, setLobbyDifficulty] = useState<WorldDifficulty>('normal');
  const [lobbyAdminCmds, setLobbyAdminCmds] = useState<boolean>(true);
  const [lobbyTrackers, setLobbyTrackers] = useState<boolean>(true);
  const [updateBusyVersion, setUpdateBusyVersion] = useState<string | null>(null);

  useEffect(() => {
    setLanAddressInput(lanServerUrl);
  }, [lanServerUrl]);

  useEffect(() => {
    if (activeLobby) {
      setMpSubTab('lobby');
    }
  }, [activeLobby?.id]);

  const pwa = usePWAInstall();
  const isTouchDevice = detectIsTouchDevice();
  const [downloadStatus, setDownloadStatus] = useState<{ hasApk: boolean; hasIpa: boolean }>({
    hasApk: false,
    hasIpa: false,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/download-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hasApk?: boolean; hasIpa?: boolean } | null) => {
        if (!active || !d) return;
        setDownloadStatus({ hasApk: Boolean(d.hasApk), hasIpa: Boolean(d.hasIpa) });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSmartAndroidAction = () => {
    if (!downloadStatus.hasApk && pwa.isAndroid && pwa.isInstallable) {
      void pwa.install();
      return;
    }
    onDownloadAndroid?.();
  };

  const deviceUpdateInfo = useMemo(() => detectClientDeviceUpdateInfo(), []);
  const activeWorld = worlds.find((w) => w.id === activeWorldId) ?? worlds[0];
  const isSelfLobbyHost = Boolean(activeLobby && activeLobby.hostAccountId === accountCode);

  const hasUnreadLatestUpdate = !appliedUpdateVersions.includes(GAME_VERSION);
  const unreadMailCount = incomingRequests.length + (hasUnreadLatestUpdate ? 1 : 0);
  const totalUnreadDmCount = useMemo(
    () => Object.values(unreadFriendChats).reduce((acc, n) => acc + Math.max(0, Number(n) || 0), 0),
    [unreadFriendChats],
  );
  const activeChatFriend = useMemo(
    () => (activeFriendChatId ? friends.find((f) => f.accountId === activeFriendChatId) ?? null : null),
    [activeFriendChatId, friends],
  );
  const activeChatMessages = useMemo(
    () => (activeFriendChatId ? friendChats[activeFriendChatId] ?? [] : []),
    [activeFriendChatId, friendChats],
  );
  const playtime = formatPlaytimeHours(playtimeSeconds);

  useEffect(() => {
    if (!friendContextMenu) return;
    const handleClose = () => setFriendContextMenu(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFriendContextMenu(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKey);
    };
  }, [friendContextMenu]);

  useEffect(() => {
    if (!activeChatFriend || !dmScrollRef.current) return;
    dmScrollRef.current.scrollTop = dmScrollRef.current.scrollHeight;
  }, [activeChatFriend, activeChatMessages.length]);

  const openDirectChatWithFriend = (friendAccountId: string) => {
    setFriendContextMenu(null);
    setDmError(null);
    setIsAccountOpen(true);
    setFriendsDrawerOpen(true);
    void onOpenFriendChat?.(friendAccountId);
  };

  const handleSendDirectChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatFriend || !onSendFriendChat || dmBusy) return;
    const clean = dmInput.trim();
    if (!clean) return;
    setDmBusy(true);
    setDmError(null);
    try {
      const res = await onSendFriendChat(activeChatFriend.accountId, clean);
      if (res.ok) {
        setDmInput('');
      } else {
        setDmError(res.error || 'Не удалось отправить сообщение.');
      }
    } finally {
      setDmBusy(false);
    }
  };

  const copyText = (value: string, tag: string) => {
    try {
      void navigator.clipboard?.writeText(value);
      setCopiedId(tag);
      window.setTimeout(() => setCopiedId((cur) => (cur === tag ? null : cur)), 1500);
    } catch {
      // ignore clipboard restriction
    }
  };

  useEffect(() => {
    if (!listeningAction) return;
    const onCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      if (!e.code) return;
      const curBindings = settings.pcControls.keybindings;
      const nextBindings = { ...curBindings };
      const prevKeyForTarget = curBindings[listeningAction];
      const conflictAction = (Object.keys(curBindings) as KeybindAction[]).find(
        (act) => act !== listeningAction && curBindings[act] === e.code,
      );
      if (conflictAction) {
        nextBindings[conflictAction] = prevKeyForTarget;
      }
      nextBindings[listeningAction] = e.code;
      onUpdateSettings({
        pcControls: {
          ...settings.pcControls,
          keybindings: nextBindings,
        },
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onCaptureKey, true);
    return () => window.removeEventListener('keydown', onCaptureKey, true);
  }, [listeningAction, settings.pcControls, onUpdateSettings]);

  const handleShortcutClick = async () => {
    if (pwa.isStandalone) return;
    if (pwa.isInstallable) {
      const outcome = await pwa.install();
      if (outcome === 'unavailable') {
        setShowShortcutHelp(true);
      }
    } else {
      setShowShortcutHelp(true);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(newWorldSeed.trim(), 10);
    const finalSeed =
      Number.isFinite(parsed) && parsed !== 0 ? Math.abs(parsed) % 10000000 : generateRandomSeed();
    const trimmed = newWorldName.trim() || `Мир #${finalSeed % 1000}`;
    onCreateWorld(trimmed, finalSeed, newWorldMode, newWorldDifficulty);
    setNewWorldName('');
    setNewWorldSeed(String(generateRandomSeed()));
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSearchPlayerById || searchBusy) return;
    const clean = searchIdInput.trim();
    if (!clean) return;
    setSearchBusy(true);
    setSearchFeedback(null);
    const res = await onSearchPlayerById(clean);
    setSearchBusy(false);
    if (res.ok && res.result) {
      setSearchResult(res.result);
    } else {
      setSearchResult(null);
      setSearchFeedback({
        ok: false,
        text: res.error || 'Игрок с таким ID не найден',
      });
    }
  };

  const handleSendRequestFromSearch = async (targetAccountId: string) => {
    if (!onSendFriendRequest || searchBusy) return;
    setSearchBusy(true);
    const res = await onSendFriendRequest(targetAccountId);
    setSearchBusy(false);
    if (res.ok) {
      setSearchResult((prev) =>
        prev
          ? {
              ...prev,
              isFriend: res.status === 'accepted',
              pendingOutgoing: res.status === 'pending',
              pendingIncoming: false,
            }
          : prev,
      );
      setSearchFeedback({
        ok: true,
        text:
          res.status === 'accepted'
            ? 'Игрок добавлен в друзья!'
            : 'Заявка отправлена в почту игрока.',
      });
    } else {
      setSearchFeedback({
        ok: false,
        text: res.error || 'Не удалось отправить заявку',
      });
    }
  };

  const handleRespondRequest = async (requestId: string, action: 'accept' | 'decline') => {
    if (!onRespondFriendRequest || requestActionBusyId) return;
    setRequestActionBusyId(requestId);
    await onRespondFriendRequest(requestId, action);
    setRequestActionBusyId(null);
  };

  const handleSaveProfileForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileSaveBusy) return;
    setProfileSaveBusy(true);
    setProfileSaveResult(null);
    const res = await onUpdateAccountDetails(editNickname, editEmail);
    setProfileSaveBusy(false);
    setProfileSaveResult({ ok: res.ok, text: res.message });
  };

  const handleMailUpdateGame = async (version: string) => {
    if (!onApplyGameUpdate || updateBusyVersion) return;
    setUpdateBusyVersion(version);
    try {
      await onApplyGameUpdate(version);
    } finally {
      setUpdateBusyVersion(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/24 p-2.5 sm:p-6 overflow-hidden">
      {/* Subtle radial edge vignette keeping the live 3D voxel world crisp behind the card */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(9,9,11,0.08) 38%, rgba(9,9,11,0.72) 100%)',
        }}
      />

      {/* Top-Left Compact Bar: Player ID + Account Tab + Invite + PWA + Sound */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-5 z-30 flex items-center flex-wrap gap-1.5 sm:gap-2 max-w-[calc(100vw-165px)]">
        <button
          type="button"
          onClick={() => copyText(accountCode, 'top_id')}
          title="Скопировать ваш ID игрока"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-950/75 backdrop-blur-md border border-white/15 text-xs text-zinc-200 hover:border-emerald-400/50 transition-colors cursor-pointer shrink-0"
        >
          <span className="text-zinc-400 text-[11px]">ID</span>
          <span className="font-mono-num font-bold text-emerald-300">{accountCode}</span>
          {copiedId === 'top_id' ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3 text-zinc-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            setIsAccountOpen((prev) => !prev);
            setFriendsDrawerOpen(false);
          }}
          className={`flex items-center gap-2 px-2.5 py-1 rounded-xl backdrop-blur-md border transition-colors cursor-pointer shrink-0 ${
            isAccountOpen
              ? 'bg-emerald-500/20 border-emerald-400/65 text-white'
              : 'bg-zinc-950/75 border-white/15 text-zinc-100 hover:border-white/30'
          }`}
        >
          <PlayerHeadAvatar appearance={appearance} size={26} className="rounded-lg" />
          <div className="flex flex-col items-start leading-tight max-w-[120px]">
            <span className="text-xs font-semibold truncate max-w-full">{displayName}</span>
            <span className="sm:hidden font-mono-num text-[10px] text-emerald-300">{accountCode}</span>
          </div>
          <span className="hidden md:inline text-[11px] font-semibold text-zinc-300 border-l border-white/15 pl-2">
            Аккаунт
          </span>
          {(unreadMailCount + totalUnreadDmCount) > 0 && (
            <span
              title="Непрочитанные уведомления и сообщения"
              className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-zinc-950 font-mono-num text-[10px] font-bold leading-none"
            >
              {unreadMailCount + totalUnreadDmCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            const base =
              lanInfo?.urls?.[0] && window.location.hostname === 'localhost'
                ? lanInfo.urls[0]
                : window.location.origin;
            copyText(
              `${base}/?invite=1&from=${encodeURIComponent(displayName)}`,
              'invite_game',
            );
          }}
          title="Скопировать ссылку-приглашение в игру (PWA)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-950/75 backdrop-blur-md border border-white/15 hover:border-emerald-400/50 text-xs text-zinc-200 transition-colors cursor-pointer shrink-0"
        >
          {copiedId === 'invite_game' ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Link2 className="w-3.5 h-3.5 text-emerald-300" />
          )}
          <span className="hidden md:inline">
            {copiedId === 'invite_game' ? 'Ссылка скопирована' : 'Пригласить'}
          </span>
        </button>

        <PWAInstallButton compact onDownloadIOS={onDownloadIOS} />

        <OfflineIndicator compact />

        <button
          type="button"
          onClick={() => onUpdateSettings({ muted: !settings.muted })}
          title={settings.muted ? 'Включить звук' : 'Выключить звук'}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-950/75 backdrop-blur-md border border-white/15 hover:border-white/30 text-zinc-200 transition-colors cursor-pointer shrink-0"
        >
          {settings.muted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          )}
        </button>
      </div>

      {/* Top-Right Corner Branding & Version matching reference style */}
      <div className="fixed top-3 right-3.5 sm:top-4 sm:right-6 z-30 pointer-events-none select-none text-right">
        <div className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          {GAME_VERSION}
        </div>
        <div className="text-[11px] sm:text-xs font-semibold text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          by disgrace
        </div>
      </div>

      {/* Center Menu Frame + Straddling Chunky Stone Wordmark */}
      <div className="relative z-10 w-full max-w-[920px] mt-10 sm:mt-12 flex flex-col items-center">
        {/* Chunky 3D Stone Title straddling the top border */}
        <div className="relative z-20 -mb-5 sm:-mb-7 select-none pointer-events-none">
          <h1 className="font-display font-black uppercase tracking-[0.04em] text-[2.4rem] sm:text-[3.6rem] leading-none dsworld-title-3d">
            DSWorld
          </h1>
        </div>

        {/* Main Translucent Charcoal Glass Container */}
        <div className="relative w-full h-[78dvh] sm:h-[78dvh] max-h-[670px] rounded-[28px] bg-zinc-950/74 backdrop-blur-md border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.68)] text-zinc-100 flex flex-col overflow-hidden pt-6 sm:pt-8">
          {/* Moderation Kick/Ban Notice Banner */}
          {mpModerationNotice && (
            <div className="mx-4 sm:mx-6 mt-2 px-4 py-2 rounded-xl bg-rose-950/80 border border-rose-600/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-rose-100">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{mpModerationNotice.text}</span>
              </div>
              <div className="flex items-center gap-2">
                {mpModerationNotice.kind === 'kicked' && onReconnectLan && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismissMpNotice?.();
                      onReconnectLan();
                      setIsAccountOpen(false);
                      setActiveTab('multiplayer');
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold cursor-pointer"
                  >
                    Подключиться заново
                  </button>
                )}
                {onDismissMpNotice && (
                  <button
                    type="button"
                    onClick={onDismissMpNotice}
                    className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium cursor-pointer"
                  >
                    Закрыть
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Pending LAN Lobby Invite Banner */}
          {pendingInvite && (
            <div className="mx-4 sm:mx-6 mt-2 px-4 py-2 rounded-xl bg-emerald-950/75 border border-emerald-600/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-100">
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Игрок <strong>{pendingInvite.fromName}</strong> ({pendingInvite.fromAccountId}) приглашает в лобби{' '}
                  <strong>«{pendingInvite.lobbyName}»</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAcceptInvite?.(pendingInvite.lobbyId);
                    setIsAccountOpen(false);
                    setActiveTab('multiplayer');
                  }}
                  className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  Присоединиться
                </button>
                <button
                  type="button"
                  onClick={onDismissInvite}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium cursor-pointer"
                >
                  Скрыть
                </button>
              </div>
            </div>
          )}

          {/* Email Verification Banner */}
          {account && !account.emailVerified && (
            <div className="mx-4 sm:mx-6 mt-2 px-4 py-2 rounded-xl bg-amber-950/60 border border-amber-700/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-200">
                <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Подтвердите почту <strong>{account.email}</strong> для облачных сохранений.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResendVerification}
                  disabled={authBusy}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-200 text-[11px] font-semibold cursor-pointer"
                >
                  Отправить снова
                </button>
                <button
                  type="button"
                  onClick={onRefreshVerification}
                  disabled={authBusy}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-semibold cursor-pointer"
                >
                  Проверить
                </button>
              </div>
            </div>
          )}

          {isAccountOpen ? (
            /* ================= ACCOUNT PANEL (PROFILE + MAIL + SLIDE-OUT FRIENDS) ================= */
            <div className="relative flex-1 flex flex-col overflow-hidden">
              {/* Account Header Bar */}
              <div className="px-4 sm:px-6 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-zinc-950/35">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountOpen(false);
                      setFriendsDrawerOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>В меню</span>
                  </button>

                  <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900/80 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setAccountTab('profile')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        accountTab === 'profile'
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Профиль
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountTab('mail')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        accountTab === 'mail'
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Почта</span>
                      {unreadMailCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold leading-none ${
                            accountTab === 'mail'
                              ? 'bg-zinc-950 text-emerald-400'
                              : 'bg-emerald-500 text-zinc-950'
                          }`}
                        >
                          {unreadMailCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Slide-out Friends Drawer Toggle */}
                <button
                  type="button"
                  onClick={() => setFriendsDrawerOpen((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    friendsDrawerOpen
                      ? 'bg-sky-500 text-zinc-950 border-sky-400'
                      : 'bg-zinc-900/90 hover:bg-zinc-800 border-white/15 text-sky-300'
                  }`}
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>Друзья</span>
                  <span className="font-mono-num opacity-85">({friends.length})</span>
                  {totalUnreadDmCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-zinc-950 font-mono-num text-[10px] font-bold leading-none">
                      {totalUnreadDmCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Account Content Body */}
              <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-6">
                {accountTab === 'profile' && (
                  <div className="max-w-2xl mx-auto flex flex-col gap-5">
                    {/* Hero Identity Card */}
                    <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row items-center sm:items-start gap-5">
                      <PlayerHeadAvatar
                        appearance={appearance}
                        size={96}
                        className="rounded-2xl shadow-xl border-white/20"
                      />
                      <div className="flex-1 min-w-0 text-center sm:text-left">
                        <div className="text-xs text-zinc-400 font-medium">Профиль игрока</div>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate mt-0.5">
                          {displayName}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-zinc-300">
                          <button
                            type="button"
                            onClick={() => copyText(accountCode, 'profile_id')}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950/80 border border-white/10 hover:border-emerald-400/50 cursor-pointer"
                          >
                            <span className="text-zinc-400">ID:</span>
                            <span className="font-mono-num font-bold text-emerald-300">{accountCode}</span>
                            {copiedId === 'profile_id' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-400" />
                            )}
                          </button>
                          <span className="text-zinc-500">·</span>
                          <span className="truncate max-w-[240px] text-zinc-300">
                            {profileEmail || 'Почта не привязана'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Core Profile Metrics: Hours Played & Friends Count */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-zinc-900/60 border border-white/10 p-4 flex flex-col gap-1">
                        <span className="text-xs text-zinc-400">Наиграно времени</span>
                        <span className="font-mono-num text-2xl font-bold text-white">
                          {playtime.hoursText}
                        </span>
                        <span className="text-[11px] text-zinc-400 font-mono-num">
                          Всего: {playtime.detailText}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-zinc-900/60 border border-white/10 p-4 flex flex-col gap-1">
                        <span className="text-xs text-zinc-400">Друзей в списке</span>
                        <span className="font-mono-num text-2xl font-bold text-sky-300">
                          {friends.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFriendsDrawerOpen(true)}
                          className="text-left text-[11px] text-sky-400 hover:text-sky-300 font-semibold cursor-pointer mt-0.5"
                        >
                          Открыть список и поиск →
                        </button>
                      </div>

                      <div className="rounded-2xl bg-zinc-900/60 border border-white/10 p-4 flex flex-col gap-1">
                        <span className="text-xs text-zinc-400">Входящая почта</span>
                        <span className="font-mono-num text-2xl font-bold text-emerald-300">
                          {unreadMailCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAccountTab('mail')}
                          className="text-left text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer mt-0.5"
                        >
                          {incomingRequests.length > 0
                            ? `Заявок: ${incomingRequests.length} · Открыть →`
                            : 'Обновления и заявки →'}
                        </button>
                      </div>
                    </div>

                    {/* Quick links to Settings -> Account & Appearance */}
                    <div className="rounded-2xl bg-zinc-900/50 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-zinc-300">
                        Смена никнейма, почты и настройка внешности находятся в разделе «Настройки».
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountOpen(false);
                            setActiveTab('settings');
                            setSettingsSubTab('appearance');
                          }}
                          className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold cursor-pointer"
                        >
                          Внешность
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountOpen(false);
                            setActiveTab('settings');
                            setSettingsSubTab('account_settings');
                          }}
                          className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold cursor-pointer"
                        >
                          Настройки аккаунта
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {accountTab === 'mail' && (
                  <div className="max-w-2xl mx-auto flex flex-col gap-5">
                    {/* Incoming & Outgoing Friend Requests */}
                    <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-sky-400" />
                          <span>Заявки в друзья</span>
                        </h3>
                        <span className="font-mono-num text-xs text-zinc-400">
                          {incomingRequests.length} вх. · {outgoingRequests.length} исх.
                        </span>
                      </div>

                      {incomingRequests.length === 0 && outgoingRequests.length === 0 ? (
                        <div className="text-xs text-zinc-400 py-3 text-center">
                          Новых заявок в друзья пока нет.
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {incomingRequests.map((req) => (
                            <div
                              key={req.id}
                              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-sky-500/35"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <PlayerHeadAvatar appearance={req.fromAppearance} size={40} />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {req.fromDisplayName}
                                  </div>
                                  <div className="text-[11px] text-zinc-400 font-mono-num">
                                    {req.fromAccountId} · хочет добавить вас в друзья
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={requestActionBusyId === req.id}
                                  onClick={() => void handleRespondRequest(req.id, 'accept')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer"
                                >
                                  Принять
                                </button>
                                <button
                                  type="button"
                                  disabled={requestActionBusyId === req.id}
                                  onClick={() => void handleRespondRequest(req.id, 'decline')}
                                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600/80 disabled:opacity-50 text-zinc-200 hover:text-white text-xs font-semibold cursor-pointer"
                                >
                                  Отклонить
                                </button>
                              </div>
                            </div>
                          ))}

                          {outgoingRequests.map((req) => (
                            <div
                              key={req.id}
                              className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-950/50 border border-white/10"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PlayerHeadAvatar appearance={req.toAppearance} size={34} />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-zinc-200 truncate">
                                    {req.toDisplayName}{' '}
                                    <span className="font-mono-num text-[11px] text-zinc-400">
                                      {req.toAccountId}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-zinc-400">
                                    Исходящая заявка · ожидает ответа
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={requestActionBusyId === req.id}
                                onClick={() => void handleRespondRequest(req.id, 'decline')}
                                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-semibold cursor-pointer shrink-0"
                              >
                                Отменить
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Automatic Game Update Mail Notifications */}
                    <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-400" />
                          <span>Уведомления об обновлениях игры</span>
                        </h3>
                        <span className="text-[11px] text-zinc-400">
                          Устройство: <strong className="text-zinc-200">{deviceUpdateInfo.label}</strong>
                        </span>
                      </div>

                      <div className="flex flex-col gap-3">
                        {GAME_UPDATE_FEED.map((item, idx) => {
                          const isLatest = idx === 0;
                          const isApplied = appliedUpdateVersions.includes(item.version);
                          const isUpdatingThis = updateBusyVersion === item.version;
                          return (
                            <div
                              key={item.id}
                              className={`p-3.5 rounded-xl border flex flex-col gap-2.5 ${
                                isLatest && !isApplied
                                  ? 'bg-emerald-950/35 border-emerald-500/45'
                                  : 'bg-zinc-950/60 border-white/10'
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-mono-num font-bold text-emerald-300">
                                      {item.version}
                                    </span>
                                    <span className="text-zinc-500">·</span>
                                    <span className="text-zinc-400">{item.dateLabel}</span>
                                    {isLatest && !isApplied && (
                                      <span className="text-emerald-400 font-semibold">
                                        · Новое письмо
                                      </span>
                                    )}
                                  </div>
                                  <h4 className="font-display text-sm font-bold text-white mt-0.5">
                                    {item.title}
                                  </h4>
                                </div>

                                {isLatest && (
                                  <button
                                    type="button"
                                    disabled={Boolean(updateBusyVersion)}
                                    onClick={() => void handleMailUpdateGame(item.version)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                                      isApplied
                                        ? 'bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border border-emerald-500/35'
                                        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                                    }`}
                                  >
                                    {isApplied ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                      <ArrowDownToLine className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {isUpdatingThis
                                        ? 'Обновление...'
                                        : isApplied
                                        ? `Проверено (${deviceUpdateInfo.target.toUpperCase()})`
                                        : `Обновить игру (${deviceUpdateInfo.actionLabel})`}
                                    </span>
                                  </button>
                                )}
                              </div>

                              <ul className="flex flex-col gap-1 text-xs text-zinc-300 list-disc pl-4">
                                {item.highlights.map((line, hIdx) => (
                                  <li key={hIdx}>{line}</li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Slide-Out Friends Drawer inside Account View */}
              {friendsDrawerOpen && (
                <div
                  onClick={() => {
                    setFriendContextMenu(null);
                    setFriendsDrawerOpen(false);
                  }}
                  className="absolute inset-0 z-20 bg-black/45 transition-opacity"
                />
              )}
              <aside
                aria-hidden={!friendsDrawerOpen}
                className={`absolute top-0 right-0 bottom-0 z-30 w-full max-w-[350px] bg-zinc-950/95 backdrop-blur-xl border-l border-white/15 shadow-2xl flex flex-col transition-transform duration-200 ${
                  friendsDrawerOpen ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'
                }`}
              >
                {activeChatFriend ? (
                  /* Direct Friend Chat Panel */
                  <>
                    <div className="px-3.5 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => onCloseFriendChat?.()}
                          title="Назад к списку друзей"
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 cursor-pointer shrink-0"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div className="relative shrink-0">
                          <PlayerHeadAvatar appearance={activeChatFriend.appearance} size={32} />
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-zinc-950 ${
                              activeChatFriend.online ? 'bg-emerald-400' : 'bg-zinc-600'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {activeChatFriend.displayName}
                          </div>
                          <div className="text-[10px] text-zinc-400 font-mono-num truncate">
                            {activeChatFriend.accountId} ·{' '}
                            {activeChatFriend.online ? 'В сети' : 'Оффлайн'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onCloseFriendChat?.();
                          setFriendsDrawerOpen(false);
                        }}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div
                      ref={dmScrollRef}
                      className="flex-1 overflow-y-auto thin-scroll p-3.5 flex flex-col gap-2"
                    >
                      {activeChatMessages.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-3 gap-2">
                          <MessageCircle className="w-7 h-7 text-zinc-600" />
                          <p className="text-xs font-medium text-zinc-300">
                            Начните диалог с {activeChatFriend.displayName}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Сообщения сохраняются в локальной сети.
                          </p>
                        </div>
                      ) : (
                        activeChatMessages.map((msg) => {
                          const isOwn = msg.fromAccountId === accountCode;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col max-w-[85%] ${
                                isOwn ? 'self-end items-end' : 'self-start items-start'
                              }`}
                            >
                              <div
                                className={`px-3 py-2 rounded-xl text-xs break-words whitespace-pre-wrap ${
                                  isOwn
                                    ? 'bg-emerald-500 text-zinc-950 font-medium'
                                    : 'bg-zinc-800/90 text-zinc-100 border border-white/10'
                                }`}
                              >
                                {msg.text}
                              </div>
                              <span className="text-[9px] text-zinc-500 font-mono-num mt-0.5 px-1">
                                {formatWorldTimestamp(msg.timestamp)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {dmError && (
                      <div className="mx-3.5 mb-2 px-2.5 py-1.5 rounded-lg bg-rose-950/70 border border-rose-600/40 text-rose-200 text-[11px]">
                        {dmError}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => void handleSendDirectChat(e)}
                      className="p-3 border-t border-white/10 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={400}
                        value={dmInput}
                        onChange={(e) => setDmInput(e.target.value)}
                        placeholder="Сообщение другу..."
                        className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-white/15 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                      />
                      <button
                        type="submit"
                        disabled={dmBusy || !dmInput.trim()}
                        className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 cursor-pointer shrink-0"
                        title="Отправить"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                ) : (
                  /* Search + Friends List */
                  <>
                    <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-sky-400" />
                        <span className="font-display text-sm font-bold text-white">
                          Друзья ({friends.length})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFriendsDrawerOpen(false)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Search Player by Account ID */}
                    <div className="p-3.5 border-b border-white/10 flex flex-col gap-2.5">
                      <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={searchIdInput}
                          onChange={(e) => setSearchIdInput(e.target.value)}
                          placeholder="Поиск по ID (#0000002)"
                          className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-white/15 text-xs font-mono-num text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400"
                        />
                        <button
                          type="submit"
                          disabled={searchBusy}
                          className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Найти</span>
                        </button>
                      </form>

                      {!lanConnected && (
                        <div className="rounded-xl bg-amber-950/45 border border-amber-500/35 p-2.5 text-[11px] text-amber-200 flex flex-col gap-1.5">
                          <div className="font-semibold">
                            {lanStatusReason === 'mixed_content'
                              ? 'Браузер блокирует HTTP-адрес с HTTPS-сайта'
                              : lanStatusReason === 'static_host'
                              ? 'Этот адрес размещает только клиент без сервера друзей'
                              : 'Нет подключения к серверу друзей и лобби'}
                          </div>
                          <div className="text-[10.5px] text-amber-200/85 leading-snug">
                            Откройте вкладку «Сетевая» и подключитесь к HTTPS-серверу (или откройте адрес ПК по Wi-Fi напрямую).
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setFriendsDrawerOpen(false);
                              setActiveTab('multiplayer');
                              setMpSubTab('connect');
                            }}
                            className="self-start px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-[10.5px] font-semibold cursor-pointer"
                          >
                            Настроить подключение
                          </button>
                        </div>
                      )}

                      {searchFeedback && (
                        <div
                          className={`text-[11px] px-2.5 py-1.5 rounded-lg ${
                            searchFeedback.ok
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-600/40'
                              : 'bg-rose-950/60 text-rose-300 border border-rose-600/40'
                          }`}
                        >
                          {searchFeedback.text}
                        </div>
                      )}

                      {searchResult && (
                        <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-sky-500/40 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerHeadAvatar appearance={searchResult.appearance} size={38} />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {searchResult.displayName}
                              </div>
                              <div className="text-[10px] text-zinc-400 font-mono-num">
                                {searchResult.accountId} · {searchResult.online ? 'В сети' : 'Не в сети'}
                              </div>
                            </div>
                          </div>

                          {searchResult.isFriend ? (
                            <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                              В друзьях
                            </span>
                          ) : searchResult.pendingOutgoing ? (
                            <span className="text-[11px] font-semibold text-amber-300 shrink-0">
                              Заявка отпр.
                            </span>
                          ) : searchResult.pendingIncoming ? (
                            <button
                              type="button"
                              onClick={() => {
                                setFriendsDrawerOpen(false);
                                setAccountTab('mail');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-[11px] font-semibold cursor-pointer shrink-0"
                            >
                              В почту
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={searchBusy}
                              onClick={() => void handleSendRequestFromSearch(searchResult.accountId)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>В друзья</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Friends List */}
                    <div className="flex-1 overflow-y-auto thin-scroll p-3.5 flex flex-col gap-2">
                      {friends.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-3 gap-2">
                          <Users className="w-8 h-8 text-zinc-600" />
                          <p className="text-xs font-medium text-zinc-300">
                            У вас пока нет друзей(
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Найдите игрока по ID выше — заявка придёт ему в почту.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="text-[10px] text-zinc-500 px-0.5">
                            ПКМ по профилю друга — открыть чат или удалить
                          </div>
                          {friends.map((f) => {
                            const unreadCount = unreadFriendChats[f.accountId] ?? 0;
                            return (
                              <div
                                key={f.accountId}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setFriendContextMenu({
                                    friend: f,
                                    x: e.clientX,
                                    y: e.clientY,
                                  });
                                }}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-900 border border-white/10 transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative shrink-0">
                                    <PlayerHeadAvatar appearance={f.appearance} size={38} />
                                    <span
                                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-zinc-950 ${
                                        f.online ? 'bg-emerald-400' : 'bg-zinc-600'
                                      }`}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-white truncate">
                                      {f.displayName}
                                    </div>
                                    <div className="text-[10px] text-zinc-400 font-mono-num truncate">
                                      {f.accountId} ·{' '}
                                      {f.online
                                        ? f.lobbyName
                                          ? f.lobbyName
                                          : 'В сети'
                                        : 'Оффлайн'}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    title="Чат с другом"
                                    onClick={() => openDirectChatWithFriend(f.accountId)}
                                    className="relative p-1.5 rounded-lg bg-zinc-800 hover:bg-sky-500/25 text-sky-300 cursor-pointer"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    {unreadCount > 0 && (
                                      <span className="absolute -top-1 -right-1 px-1 rounded bg-emerald-400 text-zinc-950 font-mono-num text-[9px] font-bold leading-tight">
                                        {unreadCount}
                                      </span>
                                    )}
                                  </button>
                                  {activeLobby && f.online && (
                                    <button
                                      type="button"
                                      title="Пригласить в лобби"
                                      onClick={() => onInviteFriend?.(f.accountId)}
                                      className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                                    >
                                      <Send className="w-2.5 h-2.5" />
                                      <span>Звать</span>
                                    </button>
                                  )}
                                  {f.lobbyId && f.lobbyId !== activeLobby?.id && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onJoinLobby?.(f.lobbyId!);
                                        setIsAccountOpen(false);
                                        setActiveTab('multiplayer');
                                      }}
                                      className="px-2 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-[10px] font-semibold cursor-pointer"
                                    >
                                      Войти
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    title="Удалить из друзей"
                                    onClick={() => onRemoveFriend?.(f.accountId)}
                                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600/80 text-zinc-400 hover:text-white cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </>
                )}
              </aside>
            </div>
          ) : (
            /* ================= MAIN MENU: 3 PRIMARY TABS ================= */
            <>
              {/* 3 Main Navigation Tabs: Одиночная игра | Сетевая | Настройки */}
              <div className="px-4 sm:px-6 pt-2 border-b border-white/10 flex items-center justify-center gap-2 sm:gap-4 overflow-x-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setListeningAction(null);
                    setActiveTab('singleplayer');
                  }}
                  className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    activeTab === 'singleplayer'
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Play className="w-4 h-4" />
                  <span>Одиночная игра</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setListeningAction(null);
                    setActiveTab('multiplayer');
                  }}
                  className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    activeTab === 'multiplayer'
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Сетевая</span>
                  {activeLobby && (
                    <span className="font-mono-num text-[11px] text-emerald-300">
                      ({activeLobby.playerCount}/{activeLobby.settings.maxPlayers})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    activeTab === 'settings'
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                  <span>Настройки</span>
                </button>
              </div>

              {/* Body Area */}
              <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-6">
                {/* ---------- TAB 1: ОДИНОЧНАЯ ИГРА ---------- */}
                {activeTab === 'singleplayer' && (
                  <div className="flex flex-col gap-4">
                    {/* Sub-tabs: Мои миры | Создать новый мир */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 max-w-md mx-auto w-full">
                      <button
                        type="button"
                        onClick={() => setSpSubTab('my_worlds')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          spSubTab === 'my_worlds'
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Мои миры ({worlds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpSubTab('create_world')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          spSubTab === 'create_world'
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Создать новый мир</span>
                      </button>
                    </div>

                    {spSubTab === 'my_worlds' && (
                      <div className="flex flex-col gap-4">
                        {activeWorld && (
                          <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <div className="text-[11px] text-zinc-400 font-medium">
                                {hasStarted ? 'Текущий мир на паузе' : 'Выбранный мир'}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="font-display text-lg font-bold text-white">
                                  {activeWorld.name}
                                </span>
                                <span className="font-mono-num text-xs text-zinc-400">
                                  · Сид {activeWorld.seed}
                                </span>
                                {activeWorld.cloudSynced && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-sky-300">
                                    <Cloud className="w-3 h-3" />
                                    Облако
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-zinc-400 mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
                                <span>
                                  {gameMode === 'creative' ? 'Креатив' : 'Выживание'}
                                </span>
                                <span>·</span>
                                <span
                                  className="font-semibold"
                                  style={{
                                    color:
                                      DIFFICULTY_META[activeWorld.difficulty ?? 'normal'].badgeColor,
                                  }}
                                >
                                  {DIFFICULTY_META[activeWorld.difficulty ?? 'normal'].name}
                                </span>
                                <span>·</span>
                                <span className="font-mono-num">
                                  Заход {formatWorldTimestamp(activeWorld.lastPlayedAt)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {hasStarted && (
                                <button
                                  type="button"
                                  onClick={() => onSaveWorld(activeWorld.id)}
                                  className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border border-white/10 transition-colors cursor-pointer flex items-center gap-1.5"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Сохранить</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={onToggleGameMode}
                                className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                                  gameMode === 'creative'
                                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                                    : 'bg-zinc-800/80 border-white/10 text-zinc-200 hover:bg-zinc-800'
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>{gameMode === 'creative' ? 'Креатив' : 'Выживание'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={onResumeGame}
                                className="flex items-center gap-2 py-2.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current" />
                                <span>{hasStarted ? 'Продолжить' : 'Играть'}</span>
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col gap-2">
                          {worlds.map((w) => {
                            const isCurrent = w.id === activeWorldId;
                            return (
                              <div
                                key={w.id}
                                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border transition-colors ${
                                  isCurrent
                                    ? 'bg-emerald-950/35 border-emerald-500/50'
                                    : 'bg-zinc-900/60 border-white/10 hover:border-white/20'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-white truncate">
                                      {w.name}
                                    </span>
                                    {w.cloudSynced && <Cloud className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                                  </div>
                                  <div className="text-[11px] text-zinc-400 font-mono-num flex flex-wrap items-center gap-x-2 mt-0.5">
                                    <span>Сид {w.seed}</span>
                                    <span>·</span>
                                    <span>{w.gameMode === 'creative' ? 'Креатив' : 'Выживание'}</span>
                                    <span>·</span>
                                    <span
                                      className="font-sans font-semibold"
                                      style={{
                                        color: DIFFICULTY_META[w.difficulty ?? 'normal'].badgeColor,
                                      }}
                                    >
                                      {DIFFICULTY_META[w.difficulty ?? 'normal'].name}
                                    </span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {formatWorldTimestamp(w.lastPlayedAt)}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onSaveWorld(w.id)}
                                    title="Сохранить мир"
                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-500/20 border border-white/10 text-xs font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Сохранить</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSelectWorld(w.id)}
                                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                                  >
                                    {isCurrent && hasStarted ? 'Открыть' : 'Войти'}
                                  </button>
                                  {worlds.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteWorld(w.id)}
                                      title="Удалить мир"
                                      className="p-2 rounded-lg bg-zinc-800 hover:bg-rose-600/80 text-zinc-400 hover:text-white cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="rounded-xl bg-zinc-900/55 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-zinc-300">
                            Отдельный сайт загрузки для ПК, Android и iOS (без cookie)
                          </span>
                          <a
                            href="/download"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Сайт загрузки DSWorld</span>
                            <ExternalLink className="w-3 h-3 opacity-80" />
                          </a>
                        </div>
                      </div>
                    )}

                    {spSubTab === 'create_world' && (
                      <form
                        onSubmit={handleCreateSubmit}
                        className="max-w-xl mx-auto w-full rounded-2xl bg-zinc-900/65 border border-white/10 p-5 flex flex-col gap-4"
                      >
                        <div className="flex flex-col gap-1">
                          <label className="text-xs text-zinc-300 font-medium">Название мира</label>
                          <input
                            type="text"
                            maxLength={28}
                            value={newWorldName}
                            onChange={(e) => setNewWorldName(e.target.value)}
                            placeholder="Например: Дикий Север"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs text-zinc-300 font-medium">Сид генерации</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={newWorldSeed}
                              onChange={(e) => setNewWorldSeed(e.target.value)}
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-white/15 text-sm font-mono-num text-white focus:outline-none focus:border-emerald-400"
                            />
                            <button
                              type="button"
                              onClick={() => setNewWorldSeed(String(generateRandomSeed()))}
                              title="Случайный сид"
                              className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-emerald-400 cursor-pointer shrink-0"
                            >
                              <Shuffle className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 bg-zinc-950/75 border border-white/10 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => setNewWorldMode('survival')}
                            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              newWorldMode === 'survival'
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            Выживание
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewWorldMode('creative')}
                            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              newWorldMode === 'creative'
                                ? 'bg-sky-400 text-zinc-950'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            Креатив
                          </button>
                        </div>

                        <div className="flex flex-col gap-2">
                          <label className="text-xs text-zinc-300 font-medium">Сложность</label>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                            {(
                              ['adventure', 'easy', 'normal', 'hardcore', 'nightmare'] as WorldDifficulty[]
                            ).map((diffId) => {
                              const meta = DIFFICULTY_META[diffId];
                              const selected = newWorldDifficulty === diffId;
                              return (
                                <button
                                  key={diffId}
                                  type="button"
                                  onClick={() => setNewWorldDifficulty(diffId)}
                                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                                    selected
                                      ? 'bg-zinc-800 border-white/60 text-white'
                                      : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-zinc-200'
                                  }`}
                                >
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: meta.badgeColor }}
                                  />
                                  <span className="truncate">{meta.name}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="text-xs text-zinc-300 bg-zinc-950/60 border border-white/10 rounded-xl px-3 py-2">
                            {DIFFICULTY_META[newWorldDifficulty].shortDesc}
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Создать и запустить мир</span>
                        </button>
                      </form>
                    )}

                    {spSubTab === 'create_world' && (
                      <div className="max-w-xl mx-auto w-full rounded-xl bg-zinc-900/55 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-zinc-300">
                          Скачать игру для ПК, Android или iOS (без cookie)
                        </span>
                        <a
                          href="/download"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Сайт загрузки DSWorld</span>
                          <ExternalLink className="w-3 h-3 opacity-80" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* ---------- TAB 2: СЕТЕВАЯ ---------- */}
                {activeTab === 'multiplayer' && (
                  <div className="flex flex-col gap-4">
                    {/* Sub-tabs: Подключиться | Создать лобби */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 max-w-md mx-auto w-full">
                      <button
                        type="button"
                        onClick={() => setMpSubTab('connect')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          mpSubTab === 'connect'
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Подключиться к серверу / лобби
                      </button>
                      <button
                        type="button"
                        onClick={() => setMpSubTab('lobby')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          mpSubTab === 'lobby'
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        {activeLobby ? `Лобби: ${activeLobby.id}` : 'Создать лобби'}
                      </button>
                    </div>

                    {mpSubTab === 'connect' && (
                      <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
                        {/* Network / Wi-Fi / LAN Connection Box */}
                        <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                lanConnected ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              <Wifi className="w-4 h-4" />
                              {mpTransportMode === 'lan'
                                ? 'LAN-сервер подключён'
                                : mpTransportMode === 'wifi' || wifiConnected
                                ? 'Wi-Fi / Точка доступа активны'
                                : 'Нет подключения к сети'}
                            </span>
                            <div className="flex items-center gap-2">
                              {mpTransportMode === 'wifi' && (
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono-num text-emerald-300">
                                  Сеть: {wifiBadge}
                                </span>
                              )}
                              {onReconnectLan && (
                                <button
                                  type="button"
                                  onClick={onReconnectLan}
                                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
                                >
                                  Обновить сеть
                                </button>
                              )}
                            </div>
                          </div>

                          {mpTransportMode === 'wifi' && (
                            <p className="text-[11px] text-zinc-300 leading-relaxed">
                              Сервер на ПК не нужен: игроки на одном Wi-Fi видят лобби автоматически, а при раздаче интернета с телефона (включая раздающего) можно войти в 1 клик по 6-значному коду лобби или через список друзей.
                            </p>
                          )}

                          <details className="group">
                            <summary className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer select-none">
                              Подключить отдельный ПК LAN-сервер (необязательно)
                            </summary>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                onConnectLanServer?.(lanAddressInput);
                              }}
                              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-2"
                            >
                              <input
                                type="text"
                                value={lanAddressInput}
                                onChange={(e) => setLanAddressInput(e.target.value)}
                                placeholder="IP:порт хоста (например 192.168.1.15:3000) или https-туннель"
                                className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950/80 border border-white/15 text-xs font-mono-num text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
                              >
                                Подключиться
                              </button>
                            </form>
                          </details>

                          {!lanConnected && (
                            <div className="rounded-xl bg-zinc-950/80 border border-amber-500/35 p-3 text-[11px] text-zinc-200 flex flex-col gap-1.5 leading-relaxed">
                              <div className="font-semibold text-amber-300">
                                {lanStatusReason === 'mixed_content'
                                  ? 'Блокировка локального IP (Mixed Content)'
                                  : 'Нет связи с сервером или интернетом'}
                              </div>
                              <p className="text-zinc-300">
                                Проверьте подключение к Wi-Fi или мобильной сети и нажмите «Обновить сеть».
                              </p>
                            </div>
                          )}

                          {lanInfo && lanInfo.urls.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400 pt-2 border-t border-white/10">
                              <span>Ваш адрес в локальной сети:</span>
                              {lanInfo.urls.map((u) => (
                                <button
                                  key={u}
                                  type="button"
                                  onClick={() => copyText(u, u)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-950/80 hover:bg-zinc-800 border border-white/10 text-sky-300 font-mono-num cursor-pointer"
                                >
                                  <span>{u}</span>
                                  {copiedId === u ? (
                                    <Check className="w-3 h-3 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-zinc-400" />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Join by Lobby Code + Open Lobbies */}
                        <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-display text-sm font-bold text-white">
                              {mpTransportMode === 'wifi'
                                ? 'Открытые лобби по Wi-Fi / Рядом'
                                : 'Открытые лобби в локальной сети'}
                            </h3>
                            <button
                              type="button"
                              onClick={onRefreshLobbies}
                              title="Обновить список лобби"
                              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const raw = joinCodeInput.trim();
                              if (raw) {
                                onJoinLobby?.(raw);
                                setJoinCodeInput('');
                              }
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              maxLength={220}
                              value={joinCodeInput}
                              onChange={(e) => setJoinCodeInput(e.target.value)}
                              placeholder="Код лобби или ссылка-приглашение..."
                              className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950/80 border border-white/15 text-xs font-mono-num text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                            />
                            <button
                              type="submit"
                              disabled={!lanConnected}
                              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-xs cursor-pointer shrink-0"
                            >
                              Войти
                            </button>
                          </form>

                          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto thin-scroll pr-1">
                            {lobbies.length === 0 ? (
                              <div className="text-xs text-zinc-400 py-5 text-center">
                                Активных лобби в сети пока нет. Перейдите во вкладку «Создать лобби».
                              </div>
                            ) : (
                              lobbies.map((lb) => {
                                const isInThis = activeLobby?.id === lb.id;
                                const isFull = lb.playerCount >= lb.settings.maxPlayers;
                                return (
                                  <div
                                    key={lb.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-950/65 border border-white/10 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-white truncate">
                                          {lb.name}
                                        </span>
                                        <span className="font-mono-num text-[11px] text-amber-300">
                                          #{lb.id}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-zinc-400 flex flex-wrap gap-x-1.5 mt-0.5">
                                        <span>Хост: {lb.hostName}</span>
                                        <span>·</span>
                                        <span>{DIFFICULTY_META[lb.settings.difficulty].name}</span>
                                        <span>·</span>
                                        <span className="font-mono-num">
                                          {lb.playerCount}/{lb.settings.maxPlayers}
                                        </span>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      disabled={isInThis || (isFull && !isInThis)}
                                      onClick={() => onJoinLobby?.(lb.id)}
                                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                                        isInThis
                                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/50 cursor-default'
                                          : isFull
                                          ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                          : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer'
                                      }`}
                                    >
                                      {isInThis ? 'Вы здесь' : isFull ? 'Мест нет' : 'Войти'}
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {mpSubTab === 'lobby' && (
                      <div className="max-w-2xl mx-auto w-full">
                        {activeLobby ? (
                          <div className="rounded-2xl bg-zinc-900/70 border border-emerald-500/40 p-4 sm:p-5 flex flex-col gap-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="text-[11px] font-semibold text-emerald-400">
                                  Активное LAN-лобби
                                </div>
                                <h3 className="font-display text-lg font-bold text-white">
                                  {activeLobby.name}
                                </h3>
                                <div className="text-xs text-zinc-400 font-mono-num flex flex-wrap items-center gap-2 mt-0.5">
                                  <span>Сид {activeLobby.seed}</span>
                                  <span>·</span>
                                  <span>
                                    {activeLobby.gameMode === 'creative' ? 'Креатив' : 'Выживание'}
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {activeLobby.playerCount}/{activeLobby.settings.maxPlayers} игроков
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => copyText(activeLobby.id, 'lobby_code')}
                                  title="Скопировать код лобби"
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-900 border border-white/15 font-mono-num text-xs font-bold text-amber-300 cursor-pointer"
                                >
                                  <span>{activeLobby.id}</span>
                                  {copiedId === 'lobby_code' ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const base =
                                      lanInfo?.urls?.[0] && window.location.hostname === 'localhost'
                                        ? lanInfo.urls[0]
                                        : window.location.origin;
                                    copyText(
                                      `${base}/?invite=1&lobby=${activeLobby.id}&from=${encodeURIComponent(displayName)}`,
                                      'lobby_link',
                                    );
                                  }}
                                  title="Скопировать пригласительную ссылку в лобби (PWA)"
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  <span>
                                    {copiedId === 'lobby_link' ? 'Ссылка скопирована' : 'Ссылка-приглашение'}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {/* Players list with assigned colors */}
                            <div className="flex flex-col gap-1.5">
                              <div className="text-xs font-semibold text-zinc-300">
                                Игроки в лобби
                              </div>
                              <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto thin-scroll pr-1">
                                {activeLobby.players.map((p) => (
                                  <div
                                    key={p.accountId}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-950/65 border border-white/10 text-xs"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                                        style={{ backgroundColor: p.colorHex }}
                                      />
                                      <span className="font-semibold text-white truncate">
                                        {p.name}
                                      </span>
                                      <span className="font-mono-num text-[11px] text-zinc-400">
                                        {p.accountId}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 text-[11px]">
                                      <span style={{ color: p.colorHex }}>
                                        {MULTIPLAYER_COLOR_NAMES[p.colorIndex] ?? `#${p.colorIndex + 1}`}
                                      </span>
                                      {p.isHost ? (
                                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                                          <Crown className="w-3 h-3" />
                                          Хост
                                        </span>
                                      ) : p.isAdmin ? (
                                        <span className="text-emerald-300 font-semibold">Админ</span>
                                      ) : (
                                        <span className="text-zinc-400">Игрок</span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Quick Invite Online Friends */}
                            {friends.some((f) => f.online) && (
                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                                <span className="text-xs text-zinc-400">Пригласить друзей:</span>
                                {friends
                                  .filter((f) => f.online)
                                  .map((f) => (
                                    <button
                                      key={f.accountId}
                                      type="button"
                                      onClick={() => onInviteFriend?.(f.accountId)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>{f.displayName}</span>
                                    </button>
                                  ))}
                              </div>
                            )}

                            {/* Lobby Settings */}
                            <div className="rounded-xl bg-zinc-950/60 border border-white/10 p-3.5 flex flex-col gap-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-white">Настройки лобби</span>
                                {!isSelfLobbyHost && (
                                  <span className="text-[11px] text-zinc-400">
                                    Только хост может менять
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300">Макс. игроков (2–10)</span>
                                {isSelfLobbyHost ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateLobbySettings?.({
                                          maxPlayers: Math.max(
                                            activeLobby.playerCount,
                                            Math.max(2, activeLobby.settings.maxPlayers - 1),
                                          ),
                                        })
                                      }
                                      className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-bold cursor-pointer"
                                    >
                                      −
                                    </button>
                                    <span className="font-mono-num w-6 text-center font-semibold">
                                      {activeLobby.settings.maxPlayers}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateLobbySettings?.({
                                          maxPlayers: Math.min(10, activeLobby.settings.maxPlayers + 1),
                                        })
                                      }
                                      className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-bold cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                ) : (
                                  <span className="font-mono-num font-semibold">
                                    {activeLobby.settings.maxPlayers}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300">Сложность</span>
                                {isSelfLobbyHost ? (
                                  <select
                                    value={activeLobby.settings.difficulty}
                                    onChange={(e) =>
                                      onUpdateLobbySettings?.({
                                        difficulty: e.target.value as WorldDifficulty,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white"
                                  >
                                    {(
                                      ['adventure', 'easy', 'normal', 'hardcore', 'nightmare'] as WorldDifficulty[]
                                    ).map((d) => (
                                      <option key={d} value={d}>
                                        {DIFFICULTY_META[d].name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span
                                    className="font-semibold"
                                    style={{
                                      color: DIFFICULTY_META[activeLobby.settings.difficulty].badgeColor,
                                    }}
                                  >
                                    {DIFFICULTY_META[activeLobby.settings.difficulty].name}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300 flex items-center gap-1.5">
                                  <Swords className="w-3.5 h-3.5 text-rose-400" />
                                  Огонь по своим (PvP)
                                </span>
                                <button
                                  type="button"
                                  disabled={!isSelfLobbyHost}
                                  onClick={() =>
                                    onUpdateLobbySettings?.({
                                      friendlyFire: !activeLobby.settings.friendlyFire,
                                    })
                                  }
                                  className={`px-3 py-1 rounded-lg font-semibold text-[11px] ${
                                    activeLobby.settings.friendlyFire
                                      ? 'bg-rose-500 text-white'
                                      : 'bg-zinc-800 text-zinc-400'
                                  } ${isSelfLobbyHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                                >
                                  {activeLobby.settings.friendlyFire ? 'Вкл' : 'Выкл'}
                                </button>
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300 flex items-center gap-1.5">
                                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                                  Админские команды
                                </span>
                                <button
                                  type="button"
                                  disabled={!isSelfLobbyHost}
                                  onClick={() =>
                                    onUpdateLobbySettings?.({
                                      adminCommandsEnabled:
                                        !activeLobby.settings.adminCommandsEnabled,
                                    })
                                  }
                                  className={`px-3 py-1 rounded-lg font-semibold text-[11px] ${
                                    activeLobby.settings.adminCommandsEnabled
                                      ? 'bg-emerald-500 text-zinc-950'
                                      : 'bg-zinc-800 text-zinc-400'
                                  } ${isSelfLobbyHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                                >
                                  {activeLobby.settings.adminCommandsEnabled ? 'Вкл' : 'Выкл'}
                                </button>
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300 flex items-center gap-1.5">
                                  <Compass className="w-3.5 h-3.5 text-sky-400" />
                                  Трекеры на миникарте
                                </span>
                                <button
                                  type="button"
                                  disabled={!isSelfLobbyHost}
                                  onClick={() =>
                                    onUpdateLobbySettings?.({
                                      trackersEnabled: !activeLobby.settings.trackersEnabled,
                                    })
                                  }
                                  className={`px-3 py-1 rounded-lg font-semibold text-[11px] ${
                                    activeLobby.settings.trackersEnabled
                                      ? 'bg-sky-500 text-zinc-950'
                                      : 'bg-zinc-800 text-zinc-400'
                                  } ${isSelfLobbyHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                                >
                                  {activeLobby.settings.trackersEnabled ? 'Вкл' : 'Выкл'}
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={onEnterMultiplayerWorld}
                                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current" />
                                <span>Войти в мир лобби</span>
                              </button>
                              <button
                                type="button"
                                onClick={onLeaveLobby}
                                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-rose-600/80 text-zinc-200 hover:text-white text-xs font-semibold cursor-pointer"
                              >
                                Выйти
                              </button>
                            </div>
                          </div>
                        ) : (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const parsed = parseInt(lobbySeedInput.trim(), 10);
                              const finalSeed =
                                Number.isFinite(parsed) && parsed !== 0
                                  ? Math.abs(parsed) % 10000000
                                  : generateRandomSeed();
                              const name = lobbyNameInput.trim() || `LAN Мир #${finalSeed % 1000}`;
                              onCreateLobby?.({
                                lobbyName: name,
                                worldName: name,
                                seed: finalSeed,
                                gameMode: lobbyGameMode,
                                settings: {
                                  maxPlayers: Math.max(2, Math.min(10, lobbyMaxPlayers)),
                                  friendlyFire: lobbyFriendlyFire,
                                  difficulty: lobbyDifficulty,
                                  adminCommandsEnabled: lobbyAdminCmds,
                                  trackersEnabled: lobbyTrackers,
                                },
                              });
                            }}
                            className="rounded-2xl bg-zinc-900/65 border border-white/10 p-5 flex flex-col gap-3.5"
                          >
                            <div className="flex items-center justify-between">
                              <h3 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                                <Plus className="w-4 h-4 text-emerald-400" />
                                <span>{mpTransportMode === 'wifi' ? 'Создать лобби (Wi-Fi / Точка доступа)' : 'Создать LAN-лобби'}</span>
                              </h3>
                              {!lanConnected && (
                                <span className="text-[11px] text-rose-300">
                                  Нет связи с сетью
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-xs text-zinc-300">Название лобби / мира</label>
                                <input
                                  type="text"
                                  maxLength={32}
                                  value={lobbyNameInput}
                                  onChange={(e) => setLobbyNameInput(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-xs text-zinc-300">Сид мира</label>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    value={lobbySeedInput}
                                    onChange={(e) => setLobbySeedInput(e.target.value)}
                                    className="flex-1 px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/15 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-400"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setLobbySeedInput(String(generateRandomSeed()))}
                                    className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 cursor-pointer"
                                  >
                                    <Shuffle className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 bg-zinc-950/75 border border-white/10 rounded-xl p-1">
                              <button
                                type="button"
                                onClick={() => setLobbyGameMode('survival')}
                                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  lobbyGameMode === 'survival'
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                Выживание
                              </button>
                              <button
                                type="button"
                                onClick={() => setLobbyGameMode('creative')}
                                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  lobbyGameMode === 'creative'
                                    ? 'bg-sky-400 text-zinc-950'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                Креатив
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div className="flex flex-col gap-1">
                                <label className="text-zinc-300">
                                  Макс. игроков: <strong className="text-white">{lobbyMaxPlayers}</strong> (до 10)
                                </label>
                                <input
                                  type="range"
                                  min={2}
                                  max={10}
                                  value={lobbyMaxPlayers}
                                  onChange={(e) => setLobbyMaxPlayers(Number(e.target.value))}
                                  className="accent-emerald-400 cursor-pointer"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-zinc-300">Сложность</label>
                                <select
                                  value={lobbyDifficulty}
                                  onChange={(e) => setLobbyDifficulty(e.target.value as WorldDifficulty)}
                                  className="px-3 py-1.5 rounded-xl bg-zinc-950/80 border border-white/15 text-xs text-white"
                                >
                                  {(
                                    ['adventure', 'easy', 'normal', 'hardcore', 'nightmare'] as WorldDifficulty[]
                                  ).map((d) => (
                                    <option key={d} value={d}>
                                      {DIFFICULTY_META[d].name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => setLobbyFriendlyFire((v) => !v)}
                                className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer flex items-center justify-between ${
                                  lobbyFriendlyFire
                                    ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                                    : 'bg-zinc-950/60 border-white/10 text-zinc-400'
                                }`}
                              >
                                <span>PvP</span>
                                <span>{lobbyFriendlyFire ? 'Вкл' : 'Выкл'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setLobbyAdminCmds((v) => !v)}
                                className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer flex items-center justify-between ${
                                  lobbyAdminCmds
                                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                                    : 'bg-zinc-950/60 border-white/10 text-zinc-400'
                                }`}
                              >
                                <span>Команды</span>
                                <span>{lobbyAdminCmds ? 'Вкл' : 'Выкл'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setLobbyTrackers((v) => !v)}
                                className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer flex items-center justify-between ${
                                  lobbyTrackers
                                    ? 'bg-sky-500/20 border-sky-500/50 text-sky-200'
                                    : 'bg-zinc-950/60 border-white/10 text-zinc-400'
                                }`}
                              >
                                <span>Трекеры</span>
                                <span>{lobbyTrackers ? 'Вкл' : 'Выкл'}</span>
                              </button>
                            </div>

                            <button
                              type="submit"
                              disabled={!lanConnected}
                              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm cursor-pointer flex items-center justify-center gap-2"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Создать лобби</span>
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    <div className="max-w-2xl mx-auto w-full rounded-xl bg-zinc-900/55 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-zinc-300">
                        Поделитесь сайтом загрузки с друзьями для LAN и мобильной игры (без cookie)
                      </span>
                      <a
                        href="/download"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Сайт загрузки DSWorld</span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    </div>
                  </div>
                )}

                {/* ---------- TAB 3: НАСТРОЙКИ ---------- */}
                {activeTab === 'settings' && (
                  <div className="flex flex-col gap-4">
                    {/* Settings Sub-Tabs (General first per specification) */}
                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 overflow-x-auto">
                      {(
                        [
                          { id: 'general', label: 'Общие настройки', icon: Sliders },
                          { id: 'graphics', label: 'Графика', icon: Sparkles },
                          { id: 'audio', label: 'Звук', icon: Music },
                          { id: 'controls', label: 'Управление', icon: Keyboard },
                          { id: 'appearance', label: 'Внешность', icon: Palette },
                          { id: 'downloads', label: 'Загрузка игры', icon: Download },
                          { id: 'account_settings', label: 'Аккаунт', icon: User },
                        ] as { id: SettingsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
                      ).map((tab) => {
                        const Icon = tab.icon;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setListeningAction(null);
                              setSettingsSubTab(tab.id);
                            }}
                            className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              settingsSubTab === tab.id
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'text-zinc-300 hover:bg-zinc-800/80'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Settings -> General (First Tab) */}
                    {settingsSubTab === 'general' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* Auto-save / Backup */}
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Save className="w-4 h-4 text-emerald-400 shrink-0" />
                              <div>
                                <div className="text-xs font-semibold text-zinc-200">
                                  Резервное копирование
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  Автоматическое сохранение активного мира
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({ autoSaveEnabled: !settings.autoSaveEnabled })
                              }
                              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer shrink-0 ${
                                settings.autoSaveEnabled
                                  ? 'bg-emerald-500 text-zinc-950'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {settings.autoSaveEnabled ? 'Вкл' : 'Выкл'}
                            </button>
                          </div>

                          <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                            <span className="text-[11px] text-zinc-400">Частота резервного копирования</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {([2, 5, 10] as AutoSaveIntervalMinutes[]).map((mins) => (
                                <button
                                  key={mins}
                                  type="button"
                                  disabled={!settings.autoSaveEnabled}
                                  onClick={() => onUpdateSettings({ autoSaveIntervalMinutes: mins })}
                                  className={`py-1.5 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer disabled:opacity-45 ${
                                    settings.autoSaveIntervalMinutes === mins
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                  }`}
                                >
                                  {mins} мин
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Dominant Hand */}
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Hand className="w-4 h-4 text-sky-400 shrink-0" />
                            <div>
                              <div className="text-xs font-semibold text-zinc-200">
                                Ведущая рука
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                Расположение инструмента и взмаха от 1-го лица
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'right', label: 'Правая' },
                                { id: 'left', label: 'Левая' },
                              ] as { id: DominantHand; label: string }[]
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onUpdateSettings({ dominantHand: opt.id })}
                                className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                                  settings.dominantHand === opt.id
                                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                    : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Private Account */}
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                              <div>
                                <div className="text-xs font-semibold text-zinc-200">
                                  Приватный аккаунт
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  Скрывает профиль из поиска по ID и блокирует заявки в друзья
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({ isPrivateAccount: !settings.isPrivateAccount })
                              }
                              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer shrink-0 ${
                                settings.isPrivateAccount
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-zinc-800 text-zinc-300'
                              }`}
                            >
                              {settings.isPrivateAccount ? 'Вкл' : 'Выкл'}
                            </button>
                          </div>
                        </div>

                        {/* Animation Style */}
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                            <div>
                              <div className="text-xs font-semibold text-zinc-200">
                                Анимации персонажей и мобов
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                Плавные новые движения или классическая походка
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'new', label: 'Новые' },
                                { id: 'old', label: 'Старые' },
                              ] as { id: AnimationStyle; label: string }[]
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onUpdateSettings({ animationStyle: opt.id })}
                                className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                                  settings.animationStyle === opt.id
                                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                    : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Auto-Jump */}
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3 sm:col-span-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ArrowDownToLine className="w-4 h-4 text-emerald-400 rotate-180 shrink-0" />
                              <div>
                                <div className="text-xs font-semibold text-zinc-200">
                                  Автопрыжок
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  Автоматический прыжок на препятствие высотой в 1 блок при движении
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({ autoJump: !settings.autoJump })
                              }
                              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer shrink-0 ${
                                settings.autoJump
                                  ? 'bg-emerald-500 text-zinc-950'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {settings.autoJump ? 'Вкл' : 'Выкл'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Settings -> Graphics */}
                    {settingsSubTab === 'graphics' && (
                      <div className="flex flex-col gap-3.5">
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-200">
                              Профиль графики и FPS
                            </span>
                            <span className="text-[11px] text-zinc-400">Применяется сразу</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                { id: 'low', label: 'Низкие (Макс. FPS)' },
                                { id: 'medium', label: 'Средние' },
                                { id: 'high', label: 'Высокие' },
                              ] as { id: GraphicsQuality; label: string }[]
                            ).map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onApplyQualityPreset(p.id)}
                                className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  settings.graphicsQuality === p.id
                                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                    : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200">Дальность прорисовки</span>
                              <span className="font-mono-num text-emerald-400 font-semibold">
                                {settings.renderDistance} чанков
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {[4, 6, 8, 10].map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => onUpdateSettings({ renderDistance: val })}
                                  className={`py-1.5 rounded-lg text-xs font-mono-num font-semibold cursor-pointer border ${
                                    settings.renderDistance === val
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                  }`}
                                >
                                  {val}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200">Качество теней</span>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: 'off', label: 'Выкл' },
                                  { id: 'low', label: 'Низкие' },
                                  { id: 'high', label: 'Высокие' },
                                ] as { id: ShadowQuality; label: string }[]
                              ).map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => onUpdateSettings({ shadowQuality: s.id })}
                                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                                    settings.shadowQuality === s.id
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                  }`}
                                >
                                  {s.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200">Разрешение рендера</span>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: '0.75', label: '0.75× FPS' },
                                  { id: '1.0', label: '1.0×' },
                                  { id: 'auto', label: 'Авто HD' },
                                ] as { id: RenderScaleMode; label: string }[]
                              ).map((r) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => onUpdateSettings({ renderScale: r.id })}
                                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                                    settings.renderScale === r.id
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                  }`}
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200">Огни факелов</span>
                              <div className="flex items-center gap-1">
                                {[2, 4, 6].map((cnt) => (
                                  <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => onUpdateSettings({ torchLightLimit: cnt })}
                                    className={`px-2.5 py-1 rounded-md text-xs font-mono-num font-semibold cursor-pointer border ${
                                      settings.torchLightLimit === cnt
                                        ? 'bg-amber-400 text-zinc-950 border-amber-300'
                                        : 'bg-zinc-950/60 text-zinc-300 border-white/10'
                                    }`}
                                  >
                                    {cnt}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
                              <span className="text-zinc-300 font-medium">Облака, звёзды и осадки</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSettings({ weatherEffects: !settings.weatherEffects })
                                }
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.weatherEffects
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {settings.weatherEffects ? 'Вкл' : 'Выкл'}
                              </button>
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2 sm:col-span-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200">Угол обзора (FOV)</span>
                              <span className="font-mono-num text-emerald-400 font-semibold">
                                {settings.fov}°
                              </span>
                            </div>
                            <input
                              type="range"
                              min={60}
                              max={95}
                              step={1}
                              value={settings.fov}
                              onChange={(e) => onUpdateSettings({ fov: Number(e.target.value) })}
                              className="w-full accent-emerald-500 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Settings -> Audio & Music */}
                    {settingsSubTab === 'audio' && (
                      <div className="flex flex-col gap-3.5">
                        <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            {settings.muted ? (
                              <VolumeX className="w-4 h-4 text-rose-400" />
                            ) : (
                              <Volume2 className="w-4 h-4 text-emerald-400" />
                            )}
                            <div>
                              <div className="text-xs font-semibold text-zinc-200">Общий звук</div>
                              <div className="text-[11px] text-zinc-400">
                                Все звуковые эффекты, окружение и музыка
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiClick();
                                onUpdateSettings({ muted: !settings.muted });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                !settings.muted
                                  ? 'bg-emerald-500 text-zinc-950'
                                  : 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
                              }`}
                            >
                              {settings.muted ? 'Без звука' : 'Включён'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiClick();
                                onUpdateSettings({
                                  muted: false,
                                  sfxVolume: 0.85,
                                  musicEnabled: true,
                                  musicVolume: 0.55,
                                  menuMusicEnabled: true,
                                  musicSwitchMinutes: 2,
                                  ambientEnabled: true,
                                  ambientVolume: 0.65,
                                });
                              }}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Сбросить</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                                <Music className="w-3.5 h-3.5 text-emerald-400" />
                                Музыка в мире
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  onUpdateSettings({ musicEnabled: !settings.musicEnabled });
                                }}
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.musicEnabled
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {settings.musicEnabled ? 'Вкл' : 'Выкл'}
                              </button>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-zinc-300">Громкость музыки</span>
                                <span className="font-mono-num text-emerald-400 font-semibold">
                                  {Math.round(settings.musicVolume * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={settings.musicVolume}
                                onChange={(e) =>
                                  onUpdateSettings({ musicVolume: Number(e.target.value) })
                                }
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>

                            <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10">
                              <span className="text-zinc-300">Музыка в меню</span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  onUpdateSettings({
                                    menuMusicEnabled: !settings.menuMusicEnabled,
                                  });
                                }}
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.menuMusicEnabled
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {settings.menuMusicEnabled ? 'Вкл' : 'Выкл'}
                              </button>
                            </div>

                            <div className="flex flex-col gap-1.5 pt-1.5 border-t border-white/10">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-zinc-300">Переключение музыки в игре</span>
                                <span className="text-[10px] text-zinc-400">пауза 2 мин</span>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {([1, 2, 5] as MusicSwitchMinutes[]).map((mins) => (
                                  <button
                                    key={mins}
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playUiClick();
                                      onUpdateSettings({ musicSwitchMinutes: mins });
                                    }}
                                    className={`py-1.5 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer ${
                                      settings.musicSwitchMinutes === mins
                                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                        : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                    }`}
                                  >
                                    {mins} мин
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                              <span className="text-[11px] text-zinc-400 truncate">
                                Трек: {soundEngine.getCurrentTrackName()}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  soundEngine.skipTrack();
                                  setTrackRefresh((n) => n + 1);
                                }}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold cursor-pointer shrink-0"
                              >
                                <SkipForward className="w-3 h-3" />
                                <span>Следующий</span>
                              </button>
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-3">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-zinc-200">
                                  Громкость эффектов
                                </span>
                                <span className="font-mono-num text-emerald-400 font-semibold">
                                  {Math.round(settings.sfxVolume * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={settings.sfxVolume}
                                onChange={(e) =>
                                  onUpdateSettings({ sfxVolume: Number(e.target.value) })
                                }
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>

                            <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                              <span className="font-semibold text-zinc-200">
                                Звуки биомов
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  onUpdateSettings({ ambientEnabled: !settings.ambientEnabled });
                                }}
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.ambientEnabled
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {settings.ambientEnabled ? 'Вкл' : 'Выкл'}
                              </button>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-zinc-300">Громкость атмосферы</span>
                                <span className="font-mono-num text-emerald-400 font-semibold">
                                  {Math.round(settings.ambientVolume * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={settings.ambientVolume}
                                onChange={(e) =>
                                  onUpdateSettings({ ambientVolume: Number(e.target.value) })
                                }
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Settings -> Controls (PC / Smartphone) */}
                    {settingsSubTab === 'controls' && (
                      <div className="flex flex-col gap-4">
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 max-w-xs">
                          <button
                            type="button"
                            onClick={() => setControlsDeviceTab('pc')}
                            className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                              controlsDeviceTab === 'pc'
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'text-zinc-300 hover:text-white'
                            }`}
                          >
                            <Keyboard className="w-3.5 h-3.5" />
                            <span>ПК</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setListeningAction(null);
                              setControlsDeviceTab('mobile');
                            }}
                            className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                              controlsDeviceTab === 'mobile'
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'text-zinc-300 hover:text-white'
                            }`}
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>Смартфон</span>
                          </button>
                        </div>

                        {controlsDeviceTab === 'pc' ? (
                          <div className="flex flex-col gap-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-zinc-200">
                                    Чувствительность мыши
                                  </span>
                                  <span className="font-mono-num text-emerald-400 font-semibold">
                                    {settings.mouseSensitivity.toFixed(1)}×
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0.4}
                                  max={2.2}
                                  step={0.1}
                                  value={settings.mouseSensitivity}
                                  onChange={(e) =>
                                    onUpdateSettings({
                                      mouseSensitivity: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-emerald-500 cursor-pointer"
                                />
                              </div>

                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-zinc-200">Инверсия Y</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateSettings({
                                        pcControls: {
                                          ...settings.pcControls,
                                          invertMouseY: !settings.pcControls.invertMouseY,
                                        },
                                      })
                                    }
                                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                      settings.pcControls.invertMouseY
                                        ? 'bg-emerald-500 text-zinc-950'
                                        : 'bg-zinc-800 text-zinc-400'
                                    }`}
                                  >
                                    {settings.pcControls.invertMouseY ? 'Вкл' : 'Выкл'}
                                  </button>
                                </div>

                                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10">
                                  <span className="text-zinc-300">Приседание</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSettings({
                                          pcControls: { ...settings.pcControls, toggleCrouch: false },
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                        !settings.pcControls.toggleCrouch
                                          ? 'bg-emerald-500 text-zinc-950'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      Удерж.
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSettings({
                                          pcControls: { ...settings.pcControls, toggleCrouch: true },
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                        settings.pcControls.toggleCrouch
                                          ? 'bg-emerald-500 text-zinc-950'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      Перекл.
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10">
                                  <span className="text-zinc-300">Бег (спринт)</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSettings({
                                          pcControls: { ...settings.pcControls, toggleSprint: false },
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                        !settings.pcControls.toggleSprint
                                          ? 'bg-emerald-500 text-zinc-950'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      Удерж.
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSettings({
                                          pcControls: { ...settings.pcControls, toggleSprint: true },
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                        settings.pcControls.toggleSprint
                                          ? 'bg-emerald-500 text-zinc-950'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      Перекл.
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-zinc-200">
                                    Назначение клавиш
                                  </div>
                                  <div className="text-[11px] text-zinc-400">
                                    Нажмите на кнопку справа для переназначения (Esc — отмена)
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setListeningAction(null);
                                    onUpdateSettings({
                                      mouseSensitivity: 1.0,
                                      pcControls: {
                                        ...DEFAULT_PC_CONTROLS,
                                        keybindings: { ...DEFAULT_PC_CONTROLS.keybindings },
                                      },
                                    });
                                  }}
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Сбросить ПК</span>
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {KEYBIND_ACTION_META.map((item) => {
                                  const isListening = listeningAction === item.action;
                                  const curCode = settings.pcControls.keybindings[item.action];
                                  return (
                                    <div
                                      key={item.action}
                                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-950/65 border border-white/10"
                                    >
                                      <span className="text-xs text-zinc-200 truncate">
                                        {item.label}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setListeningAction(isListening ? null : item.action)
                                        }
                                        className={`min-w-[84px] px-2.5 py-1 rounded-md text-xs font-mono-num font-semibold border cursor-pointer shrink-0 ${
                                          isListening
                                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                            : 'bg-zinc-900 border-white/15 text-emerald-300 hover:border-emerald-400'
                                        }`}
                                      >
                                        {isListening ? 'Клавиша...' : formatKeyCodeLabel(curCode)}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3.5">
                            <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col gap-2.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-zinc-200">
                                  Режим сенсорного управления
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  {isTouchDevice ? 'Тачскрин найден' : 'Обычный экран'}
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                {(
                                  [
                                    { id: 'auto', label: 'Авто' },
                                    { id: 'mobile', label: 'Смартфон' },
                                    { id: 'desktop', label: 'Только ПК' },
                                  ] as { id: ControlSchemeMode; label: string }[]
                                ).map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() =>
                                      onUpdateSettings({
                                        mobileControls: {
                                          ...settings.mobileControls,
                                          controlMode: m.id,
                                        },
                                      })
                                    }
                                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                      settings.mobileControls.controlMode === m.id
                                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                        : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:bg-zinc-800'
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-zinc-200">
                                    Чувствительность обзора
                                  </span>
                                  <span className="font-mono-num text-emerald-400 font-semibold">
                                    {settings.mobileControls.touchSensitivity.toFixed(1)}×
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0.4}
                                  max={2.5}
                                  step={0.1}
                                  value={settings.mobileControls.touchSensitivity}
                                  onChange={(e) =>
                                    onUpdateSettings({
                                      mobileControls: {
                                        ...settings.mobileControls,
                                        touchSensitivity: Number(e.target.value),
                                      },
                                    })
                                  }
                                  className="w-full accent-emerald-500 cursor-pointer"
                                />
                              </div>

                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-zinc-200">
                                    Прозрачность кнопок
                                  </span>
                                  <span className="font-mono-num text-emerald-400 font-semibold">
                                    {Math.round(settings.mobileControls.buttonOpacity * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0.35}
                                  max={1.0}
                                  step={0.05}
                                  value={settings.mobileControls.buttonOpacity}
                                  onChange={(e) =>
                                    onUpdateSettings({
                                      mobileControls: {
                                        ...settings.mobileControls,
                                        buttonOpacity: Number(e.target.value),
                                      },
                                    })
                                  }
                                  className="w-full accent-emerald-500 cursor-pointer"
                                />
                              </div>

                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="text-xs font-semibold text-zinc-200">
                                  Размер элементов
                                </div>
                                <div className="grid grid-cols-3 gap-1.5">
                                  {(
                                    [
                                      { id: 'compact', label: 'Компакт' },
                                      { id: 'normal', label: 'Средний' },
                                      { id: 'large', label: 'Крупный' },
                                    ] as { id: MobileControlScale; label: string }[]
                                  ).map((sz) => (
                                    <button
                                      key={sz.id}
                                      type="button"
                                      onClick={() =>
                                        onUpdateSettings({
                                          mobileControls: {
                                            ...settings.mobileControls,
                                            joystickSize: sz.id,
                                          },
                                        })
                                      }
                                      className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                        settings.mobileControls.joystickSize === sz.id
                                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                          : 'bg-zinc-950/60 text-zinc-300 border-white/10'
                                      }`}
                                    >
                                      {sz.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-zinc-200">Автобег стиком</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateSettings({
                                        mobileControls: {
                                          ...settings.mobileControls,
                                          autoSprint: !settings.mobileControls.autoSprint,
                                        },
                                      })
                                    }
                                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                      settings.mobileControls.autoSprint
                                        ? 'bg-emerald-500 text-zinc-950'
                                        : 'bg-zinc-800 text-zinc-400'
                                    }`}
                                  >
                                    {settings.mobileControls.autoSprint ? 'Вкл' : 'Выкл'}
                                  </button>
                                </div>
                                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10">
                                  <span className="text-zinc-200">Инверсия обзора Y</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateSettings({
                                        mobileControls: {
                                          ...settings.mobileControls,
                                          invertLookY: !settings.mobileControls.invertLookY,
                                        },
                                      })
                                    }
                                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                      settings.mobileControls.invertLookY
                                        ? 'bg-emerald-500 text-zinc-950'
                                        : 'bg-zinc-800 text-zinc-400'
                                    }`}
                                  >
                                    {settings.mobileControls.invertLookY ? 'Вкл' : 'Выкл'}
                                  </button>
                                </div>
                              </div>

                              <div className="rounded-xl bg-zinc-900/65 border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSettings({
                                      mobileControls: {
                                        ...settings.mobileControls,
                                        leftHanded: !settings.mobileControls.leftHanded,
                                      },
                                    })
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                    settings.mobileControls.leftHanded
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10'
                                  }`}
                                >
                                  Режим левши: {settings.mobileControls.leftHanded ? 'Вкл' : 'Выкл'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSettings({
                                      mobileControls: {
                                        ...settings.mobileControls,
                                        swapActionButtons:
                                          !settings.mobileControls.swapActionButtons,
                                      },
                                    })
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                    settings.mobileControls.swapActionButtons
                                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                                      : 'bg-zinc-950/60 text-zinc-300 border-white/10'
                                  }`}
                                >
                                  Поменять «Удар» и «Блок»:{' '}
                                  {settings.mobileControls.swapActionButtons ? 'Да' : 'Нет'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSettings({
                                      mobileControls: { ...DEFAULT_MOBILE_CONTROLS },
                                    })
                                  }
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Сбросить</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Settings -> Appearance (Embedded CharacterEditorModal) */}
                    {settingsSubTab === 'appearance' && (
                      <CharacterEditorModal
                        embedded
                        appearance={appearance}
                        onSave={onSaveAppearance}
                      />
                    )}

                    {/* Settings -> Downloads (iOS, ПК .exe, Android APK, PWA, Приглашение, Python) */}
                    {settingsSubTab === 'downloads' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {onDownloadIOS && (
                          <div className="rounded-2xl bg-zinc-900/65 border border-sky-400/25 p-4 flex flex-col justify-between gap-3">
                            <div>
                              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                                <Smartphone className="w-4 h-4 text-sky-300" />
                                <span>Версия для iOS (iPhone / iPad)</span>
                              </h3>
                              <p className="text-xs text-zinc-400 mt-1">
                                {downloadStatus.hasIpa
                                  ? 'Готовый установочный файл DSWorld.ipa для iPhone/iPad (AltStore / Sideloadly / TestFlight) без .zip архивов.'
                                  : 'Прямая установка профиля WebClip (.mobileconfig) в iOS без .zip и исходник Xcode для сборки .ipa на Mac.'}
                              </p>
                            </div>
                            <div className="flex flex-col gap-2">
                              <button
                                type="button"
                                onClick={onDownloadIOS}
                                disabled={iosDownloadBusy}
                                className="w-full py-2.5 px-4 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {iosDownloadBusy
                                  ? 'Подготовка iOS...'
                                  : downloadStatus.hasIpa
                                  ? 'Скачать iOS (.ipa)'
                                  : pwa.isIOS
                                  ? 'Установить на iPhone (без .zip)'
                                  : 'Скачать iOS (.ipa / Xcode для Mac)'}
                              </button>
                              <a
                                href="/api/ios-profile.mobileconfig"
                                className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-[11px] font-semibold text-center"
                              >
                                Прямой ярлык iOS (.mobileconfig)
                              </a>
                              <a
                                href="/download"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[11px] font-semibold text-center"
                              >
                                Открыть сайт загрузки (без cookie)
                              </a>
                            </div>
                          </div>
                        )}

                        {onDownloadDesktop && (
                          <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                            <div>
                              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                                <Download className="w-4 h-4 text-amber-300" />
                                <span>Версия для ПК (EXE)</span>
                              </h3>
                              <p className="text-xs text-zinc-400 mt-1">
                                Автономный пакет с лаунчером DSWorld.exe, сборщиком Electron и локальным сервером без браузера.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={onDownloadDesktop}
                              disabled={desktopDownloadBusy}
                              className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {desktopDownloadBusy ? 'Подготовка архива...' : 'Скачать ПК (.exe)'}
                            </button>
                          </div>
                        )}

                        {onDownloadAndroid && (
                          <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                            <div>
                              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                                <Smartphone className="w-4 h-4 text-violet-300" />
                                <span>Android (.apk и приложение)</span>
                              </h3>
                              <p className="text-xs text-zinc-400 mt-1">
                                {downloadStatus.hasApk
                                  ? 'Прямой установщик DSWorld.apk для Android без .zip архивов.'
                                  : 'Установка сразу на Android через Chrome (без .zip) либо готовый Gradle-проект для сборки .apk.'}
                              </p>
                            </div>
                            <div className="flex flex-col gap-2">
                              <button
                                type="button"
                                onClick={handleSmartAndroidAction}
                                disabled={androidDownloadBusy}
                                className="w-full py-2.5 px-4 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/45 text-violet-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {androidDownloadBusy
                                  ? 'Подготовка...'
                                  : downloadStatus.hasApk
                                  ? 'Скачать Android (.apk)'
                                  : pwa.isAndroid && pwa.isInstallable
                                  ? 'Установить на Android (без .zip)'
                                  : 'Скачать Android (APK-проект)'}
                              </button>
                              {!downloadStatus.hasApk && pwa.isAndroid && pwa.isInstallable && (
                                <button
                                  type="button"
                                  onClick={onDownloadAndroid}
                                  disabled={androidDownloadBusy}
                                  className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                                >
                                  Скачать исходники APK-проекта (.zip)
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                              <MonitorDown className="w-4 h-4 text-emerald-300" />
                              <span>Установить приложение (PWA)</span>
                            </h3>
                            <p className="text-xs text-zinc-400 mt-1">
                              Добавьте ярлык DSWorld на экран «Домой» (iOS / Android) или рабочий стол ПК для игры с оффлайн-кэшем.
                            </p>
                          </div>
                          {pwa.isStandalone ? (
                            <div className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-center border bg-emerald-950/60 border-emerald-700/60 text-emerald-300">
                              Приложение установлено
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2">
                              <PWAInstallButton onDownloadIOS={onDownloadIOS} className="w-full" />
                              <button
                                type="button"
                                onClick={handleShortcutClick}
                                className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {isTouchDevice ? 'Инструкция для телефона' : 'Как создать ярлык'}
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl bg-zinc-900/65 border border-emerald-400/20 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                              <Link2 className="w-4 h-4 text-emerald-300" />
                              <span>Ссылка-приглашение (PWA)</span>
                            </h3>
                            <p className="text-xs text-zinc-400 mt-1">
                              Переход по ссылке открывает браузерную PWA-версию игры, где можно сразу играть или скачать проект.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const base =
                                lanInfo?.urls?.[0] && window.location.hostname === 'localhost'
                                  ? lanInfo.urls[0]
                                  : window.location.origin;
                              copyText(
                                `${base}/?invite=1&from=${encodeURIComponent(displayName)}`,
                                'downloads_invite',
                              );
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-200 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            {copiedId === 'downloads_invite' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {copiedId === 'downloads_invite'
                                ? 'Ссылка скопирована'
                                : 'Скопировать ссылку в игру'}
                            </span>
                          </button>
                        </div>

                        <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                              <Download className="w-4 h-4 text-zinc-300" />
                              <span>Python-скрипт (.py)</span>
                            </h3>
                            <p className="text-xs text-zinc-400 mt-1">
                              Экспорт скрипта игрового ядра в формате Python для локального запуска.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={onDownloadPython}
                            className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-xs font-semibold cursor-pointer"
                          >
                            Скачать Python (.py)
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Settings -> Account Settings (Nickname, Email, Auth) */}
                    {settingsSubTab === 'account_settings' && (
                      <div className="max-w-xl mx-auto w-full flex flex-col gap-4">
                        <form
                          onSubmit={handleSaveProfileForm}
                          className="rounded-2xl bg-zinc-900/65 border border-white/10 p-5 flex flex-col gap-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="font-display text-sm font-bold text-white">
                              Никнейм и электронная почта
                            </h3>
                            <span className="font-mono-num text-xs text-emerald-300">
                              {accountCode}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-xs text-zinc-300">Никнейм</label>
                            <input
                              type="text"
                              required
                              maxLength={32}
                              value={editNickname}
                              onChange={(e) => setEditNickname(e.target.value)}
                              placeholder="Ваш никнейм"
                              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-xs text-zinc-300">Электронная почта</label>
                            <input
                              type="email"
                              maxLength={120}
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              placeholder="player@example.com"
                              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                            />
                          </div>

                          {profileSaveResult && (
                            <div
                              className={`text-xs px-3 py-2 rounded-xl border ${
                                profileSaveResult.ok
                                  ? 'bg-emerald-950/50 border-emerald-600/40 text-emerald-300'
                                  : 'bg-rose-950/50 border-rose-600/40 text-rose-300'
                              }`}
                            >
                              {profileSaveResult.text}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={profileSaveBusy}
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-xs cursor-pointer"
                          >
                            {profileSaveBusy ? 'Сохранение...' : 'Сохранить изменения'}
                          </button>
                        </form>

                        {/* Cloud Account Auth */}
                        <div className="rounded-2xl bg-zinc-900/65 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                          {account ? (
                            <>
                              <div>
                                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                                  <Cloud className="w-4 h-4 text-sky-400" />
                                  <span>Облачный аккаунт подключён</span>
                                </div>
                                <div className="text-[11px] text-zinc-400 mt-0.5">
                                  {account.email} ·{' '}
                                  {account.emailVerified ? 'Почта подтверждена' : 'Ожидает подтверждения'}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={onSignOut}
                                disabled={authBusy}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-rose-600/80 text-zinc-200 hover:text-white text-xs font-semibold cursor-pointer"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Выйти</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <div>
                                <div className="text-xs font-semibold text-white">
                                  Облачная синхронизация
                                </div>
                                <div className="text-[11px] text-zinc-400 mt-0.5">
                                  Войдите через почту или Google для синхронизации миров и скина.
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setShowAuthModal(true)}
                                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-semibold cursor-pointer"
                                >
                                  <LogIn className="w-3.5 h-3.5" />
                                  <span>Вход / Регистрация</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={onGoogleSignIn}
                                  disabled={authBusy}
                                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-100 text-xs font-semibold cursor-pointer"
                                >
                                  Google
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl bg-zinc-900/55 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-zinc-300">
                        Портал скачивания версий для ПК, Android и iOS (без cookie)
                      </span>
                      <a
                        href="/download"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Сайт загрузки DSWorld</span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* PWA Shortcut Help Modal */}
          {showShortcutHelp && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/85 p-5">
              <div className="w-full max-w-md bg-zinc-900 border border-white/15 rounded-2xl p-5 shadow-2xl flex flex-col gap-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Установка ярлыка DSWorld
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      {pwa.isInAppBrowser
                        ? `Вы открыли игру во встроенном браузере — в нём ярлыки могут блокироваться. Скопируйте ссылку и откройте в ${pwa.isIOS ? 'Safari' : 'Chrome'}.`
                        : pwa.isInIframe
                          ? 'В окне предпросмотра браузер ограничивает создание ярлыка. Откройте сайт загрузки или саму игру по прямой HTTPS-ссылке.'
                          : pwa.isIOS
                            ? 'На iPhone/iPad откройте сайт в Safari -> Поделиться -> «На экран “Домой”» или установите профиль WebClip (.mobileconfig).'
                            : pwa.isAndroid
                              ? 'В Chrome / Samsung Internet нажмите меню (⋮) -> «Добавить на гл. экран» или «Установить приложение».'
                              : 'Нажмите значок установки приложения в адресной строке браузера.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowShortcutHelp(false)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const cleanUrl = `${window.location.origin}/`;
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(cleanUrl).catch(() => {});
                      }
                      setShowShortcutHelp(false);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-300" />
                    <span>Скопировать HTTPS-ссылку</span>
                  </button>
                  {pwa.isIOS && (
                    <a
                      href="/api/ios-profile.mobileconfig"
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 text-xs font-semibold"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>iOS WebClip (.mobileconfig)</span>
                    </a>
                  )}
                  {(pwa.isInIframe || pwa.isIOS || pwa.isAndroid) && (
                    <a
                      href="/download"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowShortcutHelp(false)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Сайт загрузки (HTTPS)</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowShortcutHelp(false)}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                  >
                    Понятно
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Account Sign-In & Registration Modal */}
          {showAuthModal && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-950/85 p-4">
              <div className="w-full max-w-md bg-zinc-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden text-zinc-100">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-zinc-950/75">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-sky-400" />
                    <h3 className="font-display text-base font-bold text-white">
                      Аккаунт DSWorld
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 border border-white/10 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setAuthTab('login')}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        authTab === 'login'
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Вход
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab('register')}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        authTab === 'register'
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Регистрация
                    </button>
                  </div>

                  {authError && (
                    <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-700/70 text-rose-200 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok =
                        authTab === 'register'
                          ? await onEmailRegister(authEmail, authPassword, authDisplayName)
                          : await onEmailSignIn(authEmail, authPassword);
                      if (ok) {
                        setShowAuthModal(false);
                        setAuthPassword('');
                      }
                    }}
                    className="flex flex-col gap-3"
                  >
                    {authTab === 'register' && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-zinc-400 font-medium">Имя игрока</label>
                        <input
                          type="text"
                          required
                          maxLength={32}
                          value={authDisplayName}
                          onChange={(e) => setAuthDisplayName(e.target.value)}
                          placeholder="Например: Следопыт"
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-zinc-400 font-medium">
                        Электронная почта
                      </label>
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="player@example.com"
                        className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-zinc-400 font-medium">
                        Пароль (минимум 6 символов)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-xs cursor-pointer"
                    >
                      {authBusy
                        ? 'Подождите...'
                        : authTab === 'register'
                        ? 'Создать аккаунт'
                        : 'Войти по почте'}
                    </button>
                  </form>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-white/10" />
                    <span className="mx-3 text-[11px] text-zinc-500">или</span>
                    <div className="flex-grow border-t border-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      onGoogleSignIn();
                      setShowAuthModal(false);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-100 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Globe className="w-4 h-4 text-sky-400" />
                    <span>Войти через Google</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Friend Right-Click Context Menu */}
          {friendContextMenu && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                left: Math.min(friendContextMenu.x, Math.max(12, window.innerWidth - 220)),
                top: Math.min(friendContextMenu.y, Math.max(12, window.innerHeight - 190)),
              }}
              className="fixed z-[75] w-52 rounded-xl bg-zinc-900/95 backdrop-blur-xl border border-white/15 shadow-2xl py-1.5 text-xs text-zinc-100"
            >
              <div className="px-3 py-1.5 border-b border-white/10">
                <div className="font-semibold text-white truncate">
                  {friendContextMenu.friend.displayName}
                </div>
                <div className="text-[10px] font-mono-num text-zinc-400">
                  {friendContextMenu.friend.accountId}
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDirectChatWithFriend(friendContextMenu.friend.accountId)}
                className="w-full px-3 py-2 text-left hover:bg-zinc-800 flex items-center gap-2 text-sky-300 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Чат с другом</span>
              </button>

              {activeLobby && friendContextMenu.friend.online && (
                <button
                  type="button"
                  onClick={() => {
                    onInviteFriend?.(friendContextMenu.friend.accountId);
                    setFriendContextMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-zinc-800 flex items-center gap-2 text-emerald-300 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Пригласить в лобби</span>
                </button>
              )}

              {friendContextMenu.friend.lobbyId &&
                friendContextMenu.friend.lobbyId !== activeLobby?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      onJoinLobby?.(friendContextMenu.friend.lobbyId!);
                      setFriendContextMenu(null);
                      setIsAccountOpen(false);
                      setActiveTab('multiplayer');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-zinc-800 flex items-center gap-2 text-emerald-300 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Войти в лобби</span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => {
                  onRemoveFriend?.(friendContextMenu.friend.accountId);
                  setFriendContextMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-rose-950/70 flex items-center gap-2 text-rose-300 border-t border-white/10 mt-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Удалить из друзей</span>
              </button>
            </div>
          )}

          {/* Invite Link Landing Modal (Browser PWA + Project Downloads) */}
          {inviteLandingInfo?.active && (
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/85 backdrop-blur-md p-4"
              onClick={() => onDismissInviteLanding?.()}
            >
              <div
                className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-emerald-400/35 shadow-2xl overflow-hidden text-zinc-100"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 bg-zinc-950/80">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold uppercase tracking-wide">
                        Браузерная PWA · {GAME_VERSION}
                      </span>
                      {inviteLandingInfo.lobbyCode && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono-num text-[10px] font-bold">
                          Лобби {inviteLandingInfo.lobbyCode}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-1.5">
                      {inviteLandingInfo.fromName
                        ? `${inviteLandingInfo.fromName} приглашает вас в DSWorld`
                        : 'Приглашение в DSWorld'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismissInviteLanding?.()}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-4">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Вы открыли браузерную PWA-версию DSWorld. Можно играть прямо сейчас без установки, добавить игру на экран устройства или скачать автономную версию проекта.
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        onDismissInviteLanding?.();
                        if (inviteLandingInfo.lobbyCode) {
                          setIsAccountOpen(false);
                          setActiveTab('multiplayer');
                          setMpSubTab(activeLobby ? 'lobby' : 'connect');
                          if (activeLobby && onEnterMultiplayerWorld) {
                            onEnterMultiplayerWorld();
                          }
                        } else {
                          onResumeGame();
                        }
                      }}
                      className="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-display text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>
                        {inviteLandingInfo.lobbyCode
                          ? activeLobby
                            ? 'Войти в игру (Лобби)'
                            : 'Перейти в лобби'
                          : 'Играть в браузере'}
                      </span>
                    </button>

                    <PWAInstallButton onDownloadIOS={onDownloadIOS} />
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                    <div className="text-[11px] font-semibold text-zinc-400">
                      Скачать проект на устройство
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onDownloadIOS && (
                        <button
                          type="button"
                          onClick={onDownloadIOS}
                          disabled={iosDownloadBusy}
                          className="py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>
                            {iosDownloadBusy
                              ? 'Подготовка...'
                              : downloadStatus.hasIpa
                              ? 'iOS (.ipa)'
                              : pwa.isIOS
                              ? 'На iPhone (без .zip)'
                              : 'iOS (.ipa / Xcode)'}
                          </span>
                        </button>
                      )}
                      {onDownloadDesktop && (
                        <button
                          type="button"
                          onClick={onDownloadDesktop}
                          disabled={desktopDownloadBusy}
                          className="py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{desktopDownloadBusy ? 'Подготовка...' : 'ПК (.exe)'}</span>
                        </button>
                      )}
                      {onDownloadAndroid && (
                        <button
                          type="button"
                          onClick={handleSmartAndroidAction}
                          disabled={androidDownloadBusy}
                          className="py-2 px-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/40 text-violet-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>
                            {androidDownloadBusy
                              ? 'Подготовка...'
                              : downloadStatus.hasApk
                              ? 'Android (.apk)'
                              : pwa.isAndroid
                              ? 'На Android (без .zip)'
                              : 'Android (APK / ПК)'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onDownloadPython}
                        className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Python (.py)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
