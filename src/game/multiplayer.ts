import {
  ChatMessage,
  ChestState,
  DirectChatMessage,
  FriendEntry,
  FriendRequestEntry,
  FurnaceState,
  GameMode,
  ItemId,
  LobbyPlayerInfo,
  LobbySettings,
  LobbySummary,
  LobbyWorldSyncPayload,
  MobSyncEntry,
  PlacedBuildingInfo,
  PlacedBuildingTorchInfo,
  PlacedScarecrowInfo,
  PlacedSignInfo,
  PlacedStationInfo,
  PlayerAppearance,
  PlayerSearchResult,
  RemotePlayerState,
  TotemState,
} from './types';
import type { MobDrop } from './mobs';

const DEVICE_IDENTITY_KEY = 'dsworld_device_identity_v1';
const ACCOUNT_CODE_PREFIX = 'dsworld_account_code_v1_';
const LAN_SERVER_STORAGE_KEY = 'dsworld_lan_server_url_v1';

export function getOrCreateDeviceIdentityKey(): string {
  try {
    const existing = localStorage.getItem(DEVICE_IDENTITY_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_IDENTITY_KEY, created);
    return created;
  } catch {
    return `loc_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function getCachedAccountCode(identityKey: string): string {
  try {
    const stored = localStorage.getItem(`${ACCOUNT_CODE_PREFIX}${identityKey}`);
    if (stored && /^#[0-9]{7}$/.test(stored) && stored !== '#0000001') {
      return stored;
    }
    let randNum = 1000000 + Math.floor(Math.random() * 8999999);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      randNum = 1000000 + (buf[0] % 8999999);
    }
    const generated = `#${String(randNum).padStart(7, '0')}`;
    localStorage.setItem(`${ACCOUNT_CODE_PREFIX}${identityKey}`, generated);
    return generated;
  } catch {
    let h = 2166136261;
    for (let i = 0; i < identityKey.length; i++) {
      h ^= identityKey.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const num = 1000000 + (Math.abs(h) % 8999999);
    return `#${String(num).padStart(7, '0')}`;
  }
}

export function setCachedAccountCode(identityKey: string, code: string): void {
  try {
    localStorage.setItem(`${ACCOUNT_CODE_PREFIX}${identityKey}`, code);
  } catch {
    // ignore storage quota
  }
}

const DEFAULT_ENV_API_BASE_URL = (
  (typeof import.meta !== 'undefined'
    ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL
    : '') || ''
).trim();

function extractHostWithoutPort(hostPort: string): string {
  const clean = hostPort.trim().toLowerCase();
  if (clean.startsWith('[')) {
    const end = clean.indexOf(']');
    return end >= 0 ? clean.slice(1, end) : clean;
  }
  const idx = clean.indexOf(':');
  return idx >= 0 ? clean.slice(0, idx) : clean;
}

function isPrivateOrLocalClientHost(hostname: string): boolean {
  const h = extractHostWithoutPort(hostname);
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.endsWith('.local') ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return true;
  }
  return false;
}

function upgradeToHttpsIfNeeded(url: string): string {
  if (typeof window === 'undefined' || window.location.protocol !== 'https:') {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === 'http:' &&
      (!isPrivateOrLocalClientHost(parsed.hostname) || parsed.hostname === window.location.hostname)
    ) {
      parsed.protocol = 'https:';
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // ignore malformed URL
  }
  return url;
}

export function normalizeServerHttpUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    if (DEFAULT_ENV_API_BASE_URL) {
      return normalizeServerHttpUrl(DEFAULT_ENV_API_BASE_URL);
    }
    return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return upgradeToHttpsIfNeeded(trimmed.replace(/\/+$/, ''));
  }
  if (/^wss?:\/\//i.test(trimmed)) {
    return upgradeToHttpsIfNeeded(
      trimmed.replace(/^ws/i, 'http').replace(/\/ws\/?$/i, '').replace(/\/+$/, ''),
    );
  }
  const cleanHostPath = trimmed.replace(/\/ws\/?$/i, '').replace(/\/+$/, '');
  const hasPort = /:\d+$/.test(cleanHostPath);
  const isLocalTarget = isPrivateOrLocalClientHost(cleanHostPath);
  const proto = isLocalTarget
    ? 'http://'
    : typeof window !== 'undefined' && window.location.protocol === 'https:'
    ? 'https://'
    : 'http://';
  return upgradeToHttpsIfNeeded(`${proto}${cleanHostPath}${hasPort ? '' : isLocalTarget ? ':3000' : ''}`);
}

export function toWebSocketUrl(httpBaseUrl: string): string {
  const clean = upgradeToHttpsIfNeeded(httpBaseUrl.replace(/\/+$/, ''));
  if (clean.startsWith('https://')) {
    return `wss://${clean.slice(8)}/ws`;
  }
  if (clean.startsWith('http://')) {
    return `ws://${clean.slice(7)}/ws`;
  }
  const wsProto =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  return `${wsProto}${clean}/ws`;
}

export function getSavedLanServerUrl(): string {
  try {
    return localStorage.getItem(LAN_SERVER_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLanServerUrl(url: string): void {
  try {
    localStorage.setItem(LAN_SERVER_STORAGE_KEY, url);
  } catch {
    // ignore
  }
}

export interface LanInfoResponse {
  port: number;
  addresses: string[];
  urls: string[];
  lobbyCount: number;
  version?: string;
}

export type LanConnectionStatusReason =
  | 'ok'
  | 'connecting'
  | 'mixed_content'
  | 'static_host'
  | 'unreachable';

export type MultiplayerServerEvent =
  | {
      type: 'connection';
      connected: boolean;
      serverUrl: string;
      reason?: LanConnectionStatusReason;
    }
  | {
      type: 'welcome';
      accountId: string;
      displayName?: string;
      email?: string;
      playtimeSeconds?: number;
      isPrivateAccount?: boolean;
      friends: FriendEntry[];
      incomingRequests: FriendRequestEntry[];
      outgoingRequests: FriendRequestEntry[];
      lobbies: LobbySummary[];
      serverVersion?: string;
    }
  | { type: 'friends:list'; friends: FriendEntry[] }
  | { type: 'friends:requests'; incoming: FriendRequestEntry[]; outgoing: FriendRequestEntry[] }
  | { type: 'friends:chat_history'; friendAccountId: string; messages: DirectChatMessage[] }
  | { type: 'friends:chat_message'; friendAccountId: string; message: DirectChatMessage }
  | { type: 'mail:friend_request'; request: FriendRequestEntry }
  | { type: 'account:stats'; playtimeSeconds: number; displayName?: string; email?: string; isPrivateAccount?: boolean }
  | { type: 'lobby:list'; lobbies: LobbySummary[] }
  | {
      type: 'lobby:joined';
      lobby: LobbySummary;
      self: LobbyPlayerInfo;
      players: RemotePlayerState[];
      worldSync: LobbyWorldSyncPayload;
    }
  | { type: 'lobby:left' }
  | { type: 'lobby:error'; message: string }
  | { type: 'lobby:player_joined'; player: RemotePlayerState; lobby: LobbySummary }
  | { type: 'lobby:player_left'; accountId: string; name: string; lobby: LobbySummary }
  | { type: 'lobby:player_updated'; player: RemotePlayerState; lobby: LobbySummary }
  | { type: 'lobby:settings_updated'; lobby: LobbySummary }
  | { type: 'lobby:invite'; lobbyId: string; lobbyName: string; fromAccountId: string; fromName: string }
  | { type: 'player:pose'; player: RemotePlayerState }
  | { type: 'chat:message'; message: ChatMessage }
  | {
      type: 'pvp:damage';
      attackerAccountId: string;
      attackerName: string;
      damage: number;
      isCrit: boolean;
      dirX: number;
      dirZ: number;
    }
  | { type: 'admin:force_kill'; by: string }
  | { type: 'admin:give_item'; itemId: ItemId; count: number; by: string; scope: 'me' | 'all' | 'player' }
  | { type: 'admin:true_damage'; amount: number; by: string; scope: 'me' | 'all' | 'player' }
  | { type: 'admin:kicked'; by: string; lobbyName?: string }
  | { type: 'admin:banned'; kind: 'ban' | 'banip'; by: string; expiresAt: number | null; reason?: string }
  | { type: 'admin:force_gamemode'; gameMode: GameMode; scope: 'self' | 'all'; by: string }
  | { type: 'world:block_set'; edits: [number, number, number, number][] }
  | { type: 'world:building_place'; building: PlacedBuildingInfo }
  | { type: 'world:building_update'; building: PlacedBuildingInfo }
  | { type: 'world:building_remove'; buildingId: string }
  | { type: 'world:torch_place'; torch: PlacedBuildingTorchInfo }
  | { type: 'world:torch_remove'; torchId: string }
  | { type: 'world:station_place'; station: PlacedStationInfo }
  | { type: 'world:station_remove'; stationId: string }
  | { type: 'world:sign_update'; sign: PlacedSignInfo }
  | { type: 'world:scarecrow_place'; scarecrow: PlacedScarecrowInfo }
  | { type: 'world:scarecrow_remove'; scarecrowId: string }
  | { type: 'world:scarecrow_hit'; scarecrowId: string; dirX: number; dirZ: number }
  | {
      type: 'world:tree_fall';
      bx: number;
      by: number;
      bz: number;
      brokenId: number;
      dirX: number;
      dirZ: number;
      logs: [number, number, number][];
      leaves: [number, number, number][];
      coconuts: [number, number, number][];
    }
  | { type: 'world:chest_update'; chest: ChestState }
  | { type: 'world:furnace_update'; furnace: FurnaceState }
  | { type: 'world:totem_update'; totem: TotemState }
  | { type: 'world:time_set'; cycleSeconds: number }
  | { type: 'world:weather_set'; isRaining: boolean }
  | { type: 'world:xp_drop'; syncId: string; x: number; y: number; z: number; amount: number }
  | { type: 'world:xp_collect'; syncId: string }
  | { type: 'mob:sync'; mobs: MobSyncEntry[] }
  | {
      type: 'mob:hit';
      mobId: string;
      damage: number;
      isCrit: boolean;
      dirX: number;
      dirZ: number;
      attackerAccountId: string;
      attackerName?: string;
      weaponHasPoison?: boolean;
      deathProc?: boolean;
    }
  | {
      type: 'mob:loot';
      targetAccountId: string;
      mobName: string;
      drops: MobDrop[];
      xp: number;
      silver: number;
      killed: boolean;
    }
  | { type: 'toast'; title: string; detail: string; kind: 'craft' | 'info' | 'warning' };

export class LanMultiplayerClient {
  private ws: WebSocket | null = null;
  private httpBaseUrl: string;
  private identityKey: string;
  private displayName: string;
  private appearance: PlayerAppearance;
  private email = '';
  private playtimeSeconds = 0;
  private isPrivate = false;
  private listeners = new Set<(ev: MultiplayerServerEvent) => void>();
  private reconnectTimer: number | null = null;
  private destroyed = false;
  private manualDisconnect = false;
  private lastReason: LanConnectionStatusReason = 'connecting';

  public connected = false;
  public accountId = '#0000001';

  constructor(
    identityKey: string,
    displayName: string,
    appearance: PlayerAppearance,
    initialServerUrl = '',
    initialEmail = '',
    initialPlaytimeSeconds = 0,
    initialIsPrivate = false,
  ) {
    this.identityKey = identityKey;
    this.displayName = displayName;
    this.appearance = appearance;
    this.email = initialEmail;
    this.playtimeSeconds = Math.max(0, Math.floor(initialPlaytimeSeconds));
    this.isPrivate = Boolean(initialIsPrivate);
    this.accountId = getCachedAccountCode(identityKey);
    this.httpBaseUrl = normalizeServerHttpUrl(initialServerUrl);
  }

  public getHttpBaseUrl(): string {
    return this.httpBaseUrl;
  }

  public onEvent(listener: (ev: MultiplayerServerEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(ev: MultiplayerServerEvent): void {
    for (const l of this.listeners) {
      l(ev);
    }
  }

  public connect(customServerUrl?: string): void {
    if (customServerUrl !== undefined) {
      this.httpBaseUrl = normalizeServerHttpUrl(customServerUrl);
    }
    this.manualDisconnect = false;
    this.destroyed = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const wsUrl = toWebSocketUrl(this.httpBaseUrl);
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      wsUrl.startsWith('ws://')
    ) {
      // Avoid mixed-content SecurityError when an HTTPS origin tries to connect to an insecure ws:// LAN IP
      this.connected = false;
      this.lastReason = 'mixed_content';
      this.emit({
        type: 'connection',
        connected: false,
        serverUrl: this.httpBaseUrl,
        reason: 'mixed_content',
      });
      return;
    }
    this.lastReason = 'connecting';
    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      this.connected = false;
      this.lastReason = 'unreachable';
      this.emit({
        type: 'connection',
        connected: false,
        serverUrl: this.httpBaseUrl,
        reason: 'unreachable',
      });
      this.scheduleReconnect(5000);
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.connected = true;
      this.lastReason = 'ok';
      this.emit({
        type: 'connection',
        connected: true,
        serverUrl: this.httpBaseUrl,
        reason: 'ok',
      });
      this.send({
        type: 'hello',
        identityKey: this.identityKey,
        displayName: this.displayName,
        appearance: this.appearance,
        email: this.email,
        playtimeSeconds: this.playtimeSeconds,
        isPrivate: this.isPrivate,
      });
    };

    socket.onmessage = (e) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(e.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'welcome') {
        const accId = String(msg.accountId || this.accountId);
        this.accountId = accId;
        setCachedAccountCode(this.identityKey, accId);
        this.emit({
          type: 'welcome',
          accountId: accId,
          displayName: typeof msg.displayName === 'string' ? msg.displayName : undefined,
          email: typeof msg.email === 'string' ? msg.email : undefined,
          playtimeSeconds: typeof msg.playtimeSeconds === 'number' ? msg.playtimeSeconds : undefined,
          isPrivateAccount: typeof msg.isPrivateAccount === 'boolean' ? msg.isPrivateAccount : undefined,
          friends: Array.isArray(msg.friends) ? (msg.friends as FriendEntry[]) : [],
          incomingRequests: Array.isArray(msg.incomingRequests) ? (msg.incomingRequests as FriendRequestEntry[]) : [],
          outgoingRequests: Array.isArray(msg.outgoingRequests) ? (msg.outgoingRequests as FriendRequestEntry[]) : [],
          lobbies: Array.isArray(msg.lobbies) ? (msg.lobbies as LobbySummary[]) : [],
          serverVersion: typeof msg.serverVersion === 'string' ? msg.serverVersion : undefined,
        });
        return;
      }

      if (msg.type === 'chat:message') {
        this.emit({
          type: 'chat:message',
          message: {
            id: String(msg.id || `m_${Date.now()}`),
            sender: String(msg.sender || 'Игрок'),
            senderColor: typeof msg.senderColor === 'string' ? msg.senderColor : undefined,
            senderAccountId: typeof msg.senderAccountId === 'string' ? msg.senderAccountId : undefined,
            text: String(msg.text || ''),
            kind: msg.kind === 'system' || msg.kind === 'error' ? msg.kind : 'player',
            timestamp: Number(msg.timestamp) || Date.now(),
          },
        });
        return;
      }

      this.emit(msg as unknown as MultiplayerServerEvent);
    };

    socket.onclose = (ev) => {
      if (this.ws !== socket) return;
      const wasConnected = this.connected;
      this.connected = false;
      if (ev.code === 4001 || ev.code === 4003) {
        this.manualDisconnect = true;
      }
      if (!wasConnected && !this.manualDisconnect && !this.destroyed) {
        void this.probeHealthAndClassify(socket);
        return;
      }
      this.lastReason = 'unreachable';
      this.emit({
        type: 'connection',
        connected: false,
        serverUrl: this.httpBaseUrl,
        reason: 'unreachable',
      });
      if (!this.manualDisconnect && !this.destroyed) {
        this.scheduleReconnect(3500);
      }
    };

    socket.onerror = () => {
      // handled in onclose
    };
  }

  private async probeHealthAndClassify(closedSocket: WebSocket): Promise<void> {
    let reason: LanConnectionStatusReason = 'unreachable';
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/ios-health`, { cache: 'no-store' });
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (r.ok && ct.includes('application/json')) {
        const data = (await r.json()) as { ok?: boolean };
        reason = data?.ok ? 'unreachable' : 'static_host';
      } else {
        // Static CDNs (Cloudflare Workers / Pages / GitHub Pages) return 404 or SPA index.html
        reason = 'static_host';
      }
    } catch {
      reason = 'unreachable';
    }
    if (this.ws !== closedSocket || this.destroyed || this.manualDisconnect) return;
    this.lastReason = reason;
    this.emit({
      type: 'connection',
      connected: false,
      serverUrl: this.httpBaseUrl,
      reason,
    });
    // Back off heavily when the current origin is a static frontend without a WS backend
    this.scheduleReconnect(reason === 'static_host' ? 20000 : 4500);
  }

  private scheduleReconnect(delayMs = 3500): void {
    if (this.reconnectTimer !== null || this.destroyed || this.manualDisconnect) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.destroyed && !this.manualDisconnect) {
        this.connect();
      }
    }, delayMs);
  }

  public updateIdentity(
    identityKey: string,
    displayName: string,
    appearance: PlayerAppearance,
    email?: string,
    playtimeSeconds?: number,
    isPrivate?: boolean,
  ): void {
    const keyChanged = identityKey !== this.identityKey;
    this.identityKey = identityKey;
    this.displayName = displayName;
    this.appearance = appearance;
    if (typeof email === 'string') this.email = email;
    if (typeof playtimeSeconds === 'number') this.playtimeSeconds = Math.max(0, Math.floor(playtimeSeconds));
    if (typeof isPrivate === 'boolean') this.isPrivate = isPrivate;
    if (keyChanged) {
      this.accountId = getCachedAccountCode(identityKey);
      if (this.connected) {
        this.send({
          type: 'hello',
          identityKey: this.identityKey,
          displayName: this.displayName,
          appearance: this.appearance,
          email: this.email,
          playtimeSeconds: this.playtimeSeconds,
          isPrivate: this.isPrivate,
        });
      }
    } else if (this.connected) {
      this.send({
        type: 'profile:update',
        displayName: this.displayName,
        appearance: this.appearance,
        email: this.email,
        playtimeSeconds: this.playtimeSeconds,
        isPrivate: this.isPrivate,
      });
    }
  }

  public send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  private getOfflineErrorMessage(): string {
    if (this.lastReason === 'mixed_content') {
      return 'Браузер блокирует HTTP IP с HTTPS-сайта. Откройте http://<IP_ПК>:3000 напрямую или введите HTTPS-туннель.';
    }
    if (this.lastReason === 'static_host') {
      return 'На этом адресе размещён только сайт без сервера друзей/лобби. Укажите сервер в разделе «Сетевая».';
    }
    return 'Сервер сетевой игры недоступен';
  }

  public async fetchLanInfo(): Promise<LanInfoResponse | null> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/lan-info`, { cache: 'no-store' });
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok || !ct.includes('application/json')) return null;
      return (await r.json()) as LanInfoResponse;
    } catch {
      return null;
    }
  }

  public async ensureAccountRest(): Promise<{
    accountId: string;
    displayName?: string;
    email?: string;
    playtimeSeconds?: number;
    isPrivateAccount?: boolean;
    friends: FriendEntry[];
    incomingRequests?: FriendRequestEntry[];
    outgoingRequests?: FriendRequestEntry[];
  } | null> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/accounts/ensure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          displayName: this.displayName,
          appearance: this.appearance,
          email: this.email,
          playtimeSeconds: this.playtimeSeconds,
          isPrivate: this.isPrivate,
        }),
      });
      if (!r.ok) return null;
      const data = (await r.json()) as {
        accountId: string;
        displayName?: string;
        email?: string;
        playtimeSeconds?: number;
        isPrivateAccount?: boolean;
        friends: FriendEntry[];
        incomingRequests?: FriendRequestEntry[];
        outgoingRequests?: FriendRequestEntry[];
      };
      if (data.accountId) {
        this.accountId = data.accountId;
        setCachedAccountCode(this.identityKey, data.accountId);
      }
      return data;
    } catch {
      return null;
    }
  }

  public async updateAccountProfile(patch: {
    displayName?: string;
    email?: string;
    appearance?: PlayerAppearance;
    playtimeSeconds?: number;
    playtimeDelta?: number;
    isPrivate?: boolean;
    isPrivateAccount?: boolean;
  }): Promise<{
    ok: boolean;
    displayName?: string;
    email?: string;
    playtimeSeconds?: number;
    isPrivateAccount?: boolean;
    friends?: FriendEntry[];
    error?: string;
  }> {
    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      this.displayName = patch.displayName.trim();
    }
    if (typeof patch.email === 'string') {
      this.email = patch.email.trim();
    }
    if (patch.appearance) {
      this.appearance = patch.appearance;
    }
    if (typeof patch.isPrivate === 'boolean') {
      this.isPrivate = patch.isPrivate;
    } else if (typeof patch.isPrivateAccount === 'boolean') {
      this.isPrivate = patch.isPrivateAccount;
    }
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/accounts/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          ...patch,
        }),
      });
      const data = (await r.json()) as {
        ok?: boolean;
        displayName?: string;
        email?: string;
        playtimeSeconds?: number;
        isPrivateAccount?: boolean;
        friends?: FriendEntry[];
        error?: string;
      };
      if (!r.ok) {
        return { ok: false, error: data.error || 'Не удалось обновить профиль' };
      }
      return {
        ok: true,
        displayName: data.displayName,
        email: data.email,
        playtimeSeconds: data.playtimeSeconds,
        isPrivateAccount: data.isPrivateAccount,
        friends: data.friends,
      };
    } catch {
      return { ok: false, error: this.getOfflineErrorMessage() };
    }
  }

  public async searchPlayerById(query: string): Promise<{
    ok: boolean;
    result: PlayerSearchResult | null;
    error?: string;
  }> {
    try {
      const params = new URLSearchParams({
        identityKey: this.identityKey,
        query: query.trim(),
      });
      const r = await fetch(`${this.httpBaseUrl}/api/friends/search?${params.toString()}`);
      const data = (await r.json()) as { result?: PlayerSearchResult | null; error?: string };
      if (!r.ok) {
        return { ok: false, result: null, error: data.error || 'Игрок не найден' };
      }
      return { ok: true, result: data.result ?? null };
    } catch {
      return { ok: false, result: null, error: this.getOfflineErrorMessage() };
    }
  }

  public async sendFriendRequest(targetAccountId: string): Promise<{
    ok: boolean;
    status?: 'pending' | 'accepted';
    friends?: FriendEntry[];
    incomingRequests?: FriendRequestEntry[];
    outgoingRequests?: FriendRequestEntry[];
    target?: { accountId: string; displayName: string; appearance?: PlayerAppearance };
    error?: string;
  }> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/friends/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          targetAccountId,
        }),
      });
      const data = (await r.json()) as {
        status?: 'pending' | 'accepted';
        friends?: FriendEntry[];
        incomingRequests?: FriendRequestEntry[];
        outgoingRequests?: FriendRequestEntry[];
        target?: { accountId: string; displayName: string; appearance?: PlayerAppearance };
        error?: string;
      };
      if (!r.ok) {
        return { ok: false, error: data.error || 'Не удалось отправить заявку в друзья' };
      }
      return {
        ok: true,
        status: data.status ?? 'pending',
        friends: data.friends ?? [],
        incomingRequests: data.incomingRequests,
        outgoingRequests: data.outgoingRequests,
        target: data.target,
      };
    } catch {
      return { ok: false, error: this.getOfflineErrorMessage() };
    }
  }

  public async addFriend(targetAccountId: string): Promise<{
    ok: boolean;
    status?: 'pending' | 'accepted';
    friends?: FriendEntry[];
    incomingRequests?: FriendRequestEntry[];
    outgoingRequests?: FriendRequestEntry[];
    target?: { accountId: string; displayName: string; appearance?: PlayerAppearance };
    error?: string;
  }> {
    return this.sendFriendRequest(targetAccountId);
  }

  public async respondFriendRequest(
    requestId: string,
    action: 'accept' | 'decline',
  ): Promise<{
    ok: boolean;
    friends?: FriendEntry[];
    incomingRequests?: FriendRequestEntry[];
    outgoingRequests?: FriendRequestEntry[];
    error?: string;
  }> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/friends/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          requestId,
          action,
        }),
      });
      const data = (await r.json()) as {
        friends?: FriendEntry[];
        incomingRequests?: FriendRequestEntry[];
        outgoingRequests?: FriendRequestEntry[];
        error?: string;
      };
      if (!r.ok) {
        return { ok: false, error: data.error || 'Не удалось обработать заявку' };
      }
      return {
        ok: true,
        friends: data.friends ?? [],
        incomingRequests: data.incomingRequests ?? [],
        outgoingRequests: data.outgoingRequests ?? [],
      };
    } catch {
      return { ok: false, error: this.getOfflineErrorMessage() };
    }
  }

  public async removeFriend(targetAccountId: string): Promise<FriendEntry[] | null> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/friends/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          targetAccountId,
        }),
      });
      if (!r.ok) return null;
      const data = (await r.json()) as { friends?: FriendEntry[] };
      return data.friends ?? [];
    } catch {
      return null;
    }
  }

  public async fetchFriendChat(
    friendAccountId: string,
  ): Promise<{ ok: boolean; messages: DirectChatMessage[]; error?: string }> {
    try {
      const params = new URLSearchParams({
        identityKey: this.identityKey,
        friendAccountId,
      });
      const r = await fetch(`${this.httpBaseUrl}/api/friends/chat?${params.toString()}`);
      const data = (await r.json()) as { messages?: DirectChatMessage[]; error?: string };
      if (!r.ok) {
        return { ok: false, messages: [], error: data.error || 'Не удалось загрузить чат' };
      }
      return { ok: true, messages: Array.isArray(data.messages) ? data.messages : [] };
    } catch {
      return { ok: false, messages: [], error: this.getOfflineErrorMessage() };
    }
  }

  public async sendFriendChatMessage(
    friendAccountId: string,
    text: string,
  ): Promise<{ ok: boolean; message?: DirectChatMessage; error?: string }> {
    try {
      const r = await fetch(`${this.httpBaseUrl}/api/friends/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityKey: this.identityKey,
          friendAccountId,
          text,
        }),
      });
      const data = (await r.json()) as { ok?: boolean; message?: DirectChatMessage; error?: string };
      if (!r.ok) {
        return { ok: false, error: data.error || 'Не удалось отправить сообщение' };
      }
      return { ok: true, message: data.message };
    } catch {
      return { ok: false, error: this.getOfflineErrorMessage() };
    }
  }

  public syncPlaytimeDelta(deltaSeconds: number): boolean {
    const clean = Math.floor(deltaSeconds);
    if (clean <= 0) return false;
    this.playtimeSeconds += clean;
    return this.send({ type: 'playtime:add', deltaSeconds: clean });
  }

  public createLobby(params: {
    lobbyName: string;
    worldName: string;
    seed: number;
    gameMode: GameMode;
    settings: LobbySettings;
    cycleSeconds: number;
    isRaining: boolean;
    initialWorld?: Record<string, unknown>;
  }): boolean {
    return this.send({
      type: 'lobby:create',
      ...params,
    });
  }

  public joinLobby(lobbyId: string): boolean {
    return this.send({ type: 'lobby:join', lobbyId });
  }

  public leaveLobby(): boolean {
    return this.send({ type: 'lobby:leave' });
  }

  public updateLobbySettings(settings: Partial<LobbySettings>): boolean {
    return this.send({ type: 'lobby:update_settings', settings });
  }

  public refreshLobbies(): boolean {
    return this.send({ type: 'lobby:list' });
  }

  public refreshFriends(): boolean {
    return this.send({ type: 'friends:list' });
  }

  public refreshFriendRequests(): boolean {
    return this.send({ type: 'friends:requests' });
  }

  public inviteFriend(targetAccountId: string): boolean {
    return this.send({ type: 'friends:invite', targetAccountId });
  }

  public destroy(): void {
    this.destroyed = true;
    this.manualDisconnect = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
