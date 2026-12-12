import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  ChatMessage,
  ChestState,
  DirectChatMessage,
  FriendEntry,
  FriendRequestEntry,
  FurnaceState,
  GameMode,
  GrinderState,
  ItemId,
  LobbyPlayerInfo,
  LobbySettings,
  LobbySummary,
  LobbyWorldSyncPayload,
  MobSyncEntry,
  MULTIPLAYER_ARROW_COLORS,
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
import {
  getCachedAccountCode,
  MultiplayerServerEvent,
  setCachedAccountCode,
} from './multiplayer';
import { ITEMS } from './items';

const LOBBY_TTL_MS = 75_000;
const HOST_HEARTBEAT_MS = 22_000;
const POSE_FIRESTORE_INTERVAL_MS = 350;
const PROFILE_HEARTBEAT_MS = 45_000;

interface WifiFriendProfileDoc {
  identityKey: string;
  accountId: string;
  displayName: string;
  appearance: PlayerAppearance;
  online: boolean;
  lobbyId: string | null;
  lobbyName: string | null;
  wifiHash: string;
  playtimeSeconds: number;
  isPrivateAccount: boolean;
  lastSeenMs: number;
}

interface WifiLobbyPlayerDoc extends LobbyPlayerInfo {
  identityKey: string;
  joinedAtMs: number;
}

interface WifiLobbyDoc {
  id: string;
  wifiHash: string;
  hostAccountId: string;
  hostIdentityKey: string;
  hostName: string;
  name: string;
  worldName: string;
  seed: number;
  gameMode: GameMode;
  settings: LobbySettings;
  players: WifiLobbyPlayerDoc[];
  admins: string[];
  bannedAccountIds: string[];
  kickedAccountIds: string[];
  assignedColors: Record<string, number>;
  cycleSeconds: number;
  isRaining: boolean;
  expiresAt: number;
}

function safeDocId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || 'id_default';
}

function accountToDocId(accountId: string): string {
  return safeDocId(accountId.replace(/^#/, 'acc_'));
}

function getPairKey(identityA: string, identityB: string): string {
  const a = safeDocId(identityA);
  const b = safeDocId(identityB);
  return a <= b ? `${a}__${b}` : `${b}__${a}`;
}

function deriveDeterministicAccountCode(identityKey: string): string {
  return getCachedAccountCode(identityKey);
}

function generateRandomSevenDigitDigits(): string {
  let num = 1000000 + Math.floor(Math.random() * 8999999);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    num = 1000000 + (buf[0] % 8999999);
  }
  return String(num).padStart(7, '0');
}

function generateLobbyCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function sha256ShortHex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const arr = Array.from(new Uint8Array(digest));
      return arr
        .slice(0, 8)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function normalizeNetworkSignature(rawIp: string): string | null {
  const ip = rawIp.trim();
  if (!ip) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    return `v4:${ip}`;
  }
  // If only IPv6 is returned, normalize to /48 prefix so phones behind the same Wi-Fi/hotspot share the same hash
  if (ip.includes(':')) {
    const parts = ip.toLowerCase().split(':').filter(Boolean);
    if (parts.length >= 3) {
      return `v6:${parts.slice(0, 3).join(':')}`;
    }
  }
  return null;
}

async function fetchWithTimeout(url: string, timeoutMs = 2600): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'no-store', signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function detectSharedWifiSignature(): Promise<{
  wifiHash: string;
  wifiBadge: string;
  method: 'ipv4' | 'cf-trace' | 'fallback';
}> {
  // 1. Try IPv4-only endpoint first so dual-stack phones on same Wi-Fi/hotspot get identical public IPv4
  try {
    const res = await fetchWithTimeout('https://api.ipify.org?format=json', 2500);
    if (res.ok) {
      const data = (await res.json()) as { ip?: string };
      const sig = data.ip ? normalizeNetworkSignature(data.ip) : null;
      if (sig) {
        const hex = await sha256ShortHex(`dsw_wifi_v1_${sig}`);
        return {
          wifiHash: `w_${hex}`,
          wifiBadge: hex.slice(0, 4).toUpperCase(),
          method: 'ipv4',
        };
      }
    }
  } catch {
    // try next
  }

  // 2. Try same-origin Cloudflare trace (works zero-CORS on *.workers.dev / Cloudflare Pages)
  try {
    const res = await fetchWithTimeout('/cdn-cgi/trace', 2000);
    if (res.ok) {
      const txt = await res.text();
      const match = txt.match(/^ip=(.+)$/m);
      const sig = match?.[1] ? normalizeNetworkSignature(match[1]) : null;
      if (sig) {
        const hex = await sha256ShortHex(`dsw_wifi_v1_${sig}`);
        return {
          wifiHash: `w_${hex}`,
          wifiBadge: hex.slice(0, 4).toUpperCase(),
          method: 'cf-trace',
        };
      }
    }
  } catch {
    // try next
  }

  // 3. Secondary IPv4 provider
  try {
    const res = await fetchWithTimeout('https://v4.ident.me/', 2500);
    if (res.ok) {
      const ipText = await res.text();
      const sig = normalizeNetworkSignature(ipText);
      if (sig) {
        const hex = await sha256ShortHex(`dsw_wifi_v1_${sig}`);
        return {
          wifiHash: `w_${hex}`,
          wifiBadge: hex.slice(0, 4).toUpperCase(),
          method: 'ipv4',
        };
      }
    }
  } catch {
    // fallback
  }

  return {
    wifiHash: 'w_public_fallback',
    wifiBadge: 'OPEN',
    method: 'fallback',
  };
}

interface HostWorldMutableState {
  modifiedBlocks: Map<string, number>;
  buildings: Map<string, PlacedBuildingInfo>;
  buildingTorches: Map<string, PlacedBuildingTorchInfo>;
  stations: Map<string, PlacedStationInfo>;
  chests: Map<string, ChestState>;
  furnaces: Map<string, FurnaceState>;
  grinders: Map<string, GrinderState>;
  totems: Map<string, TotemState>;
  signs: Map<string, PlacedSignInfo>;
  scarecrows: Map<string, PlacedScarecrowInfo>;
  cycleSeconds: number;
  isRaining: boolean;
}

interface PeerConnectionEntry {
  peerAccountId: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  polite: boolean;
  makingOffer: boolean;
  lastRecvMs: number;
  createdAtMs: number;
}

export class WifiMultiplayerClient {
  private identityKey: string;
  private displayName: string;
  private appearance: PlayerAppearance;
  private playtimeSeconds = 0;
  private isPrivate = false;

  public accountId: string;
  public connected = false;
  public wifiHash = 'w_pending';
  public wifiBadge = '----';
  public activeLobbyId: string | null = null;

  private listeners = new Set<(ev: MultiplayerServerEvent) => void>();
  private unsubs: Unsubscribe[] = [];
  private lobbyUnsubs: Unsubscribe[] = [];
  private chatUnsubs = new Map<string, Unsubscribe>();
  private activeChatSeenIds = new Map<string, Set<string>>();

  private friendships: { pairKey: string; friendIdentityKey: string; friendAccountId: string; friendProfile?: WifiFriendProfileDoc }[] = [];
  private incomingRequests: FriendRequestEntry[] = [];
  private outgoingRequests: FriendRequestEntry[] = [];
  private friendProfilesCache = new Map<string, WifiFriendProfileDoc>();
  private profileRefreshUnsubs = new Map<string, Unsubscribe>();
  private cachedLobbies: LobbySummary[] = [];

  private currentLobbyDoc: WifiLobbyDoc | null = null;
  private remotePoses = new Map<string, RemotePlayerState>();
  private seenEventIds = new Set<string>();
  private seenSignalIds = new Set<string>();
  private peers = new Map<string, PeerConnectionEntry>();

  private hostHeartbeatTimer: number | null = null;
  private profileHeartbeatTimer: number | null = null;
  private worldSnapshotFlushTimer: number | null = null;
  private lastPoseFirestoreWriteMs = 0;
  private lobbyJoinedAtMs = 0;
  private destroyed = false;
  private connecting = false;

  private hostWorld: HostWorldMutableState = {
    modifiedBlocks: new Map(),
    buildings: new Map(),
    buildingTorches: new Map(),
    stations: new Map(),
    chests: new Map(),
    furnaces: new Map(),
    grinders: new Map(),
    totems: new Map(),
    signs: new Map(),
    scarecrows: new Map(),
    cycleSeconds: 180,
    isRaining: false,
  };

  constructor(
    identityKey: string,
    displayName: string,
    appearance: PlayerAppearance,
    initialPlaytimeSeconds = 0,
    initialIsPrivate = false,
  ) {
    this.identityKey = identityKey;
    this.displayName = displayName;
    this.appearance = appearance;
    this.playtimeSeconds = Math.max(0, Math.floor(initialPlaytimeSeconds));
    this.isPrivate = Boolean(initialIsPrivate);
    this.accountId = deriveDeterministicAccountCode(identityKey);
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

  public async connect(): Promise<void> {
    if (this.destroyed || this.connecting) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.connected = false;
      this.emit({
        type: 'connection',
        connected: false,
        serverUrl: 'wifi://offline',
        reason: 'unreachable',
      });
      return;
    }

    this.connecting = true;
    try {
      const sig = await detectSharedWifiSignature();
      if (this.destroyed) return;
      this.wifiHash = sig.wifiHash;
      this.wifiBadge = sig.wifiBadge;

      await this.ensureUniqueAccountId();
      if (this.destroyed) return;
      await this.upsertOwnProfile(true);
      this.setupGlobalListeners();

      this.connected = true;
      this.emit({
        type: 'connection',
        connected: true,
        serverUrl: `wifi://${this.wifiHash}`,
        reason: 'ok',
      });
      this.emit({
        type: 'welcome',
        accountId: this.accountId,
        displayName: this.displayName,
        playtimeSeconds: this.playtimeSeconds,
        isPrivateAccount: this.isPrivate,
        friends: this.buildFriendEntries(),
        incomingRequests: this.incomingRequests,
        outgoingRequests: this.outgoingRequests,
        lobbies: this.cachedLobbies,
      });

      if (this.profileHeartbeatTimer !== null) {
        window.clearInterval(this.profileHeartbeatTimer);
      }
      this.profileHeartbeatTimer = window.setInterval(() => {
        if (!this.destroyed) {
          void this.upsertOwnProfile(true);
        }
      }, PROFILE_HEARTBEAT_MS);
    } catch (err) {
      console.warn('[WifiMultiplayer] connect failed:', err);
      this.connected = false;
      this.emit({
        type: 'connection',
        connected: false,
        serverUrl: 'wifi://error',
        reason: 'unreachable',
      });
    } finally {
      this.connecting = false;
    }
  }

  private async ensureUniqueAccountId(): Promise<string> {
    const safeKey = safeDocId(this.identityKey);
    let candidate = this.accountId;
    try {
      const existingSnap = await getDoc(doc(db, 'friendProfiles', safeKey));
      if (existingSnap.exists()) {
        const prev = existingSnap.data() as Partial<WifiFriendProfileDoc>;
        if (
          typeof prev.accountId === 'string' &&
          /^#[0-9]{7}$/.test(prev.accountId) &&
          prev.accountId !== '#0000001'
        ) {
          candidate = prev.accountId;
        }
      }
    } catch {
      // ignore read failure and fall back to local candidate
    }

    if (!/^#[0-9]{7}$/.test(candidate) || candidate === '#0000001') {
      candidate = `#${generateRandomSevenDigitDigits()}`;
    }

    let candidateDigits = candidate.slice(1);
    for (let attempt = 0; attempt < 10; attempt++) {
      if (candidateDigits === '0000001') {
        candidateDigits = generateRandomSevenDigitDigits();
      }
      const regRef = doc(db, 'accountIdRegistry', candidateDigits);
      try {
        const claimed = await runTransaction(db, async (tx) => {
          const regSnap = await tx.get(regRef);
          if (!regSnap.exists()) {
            tx.set(regRef, {
              accountId: `#${candidateDigits}`,
              identityKey: this.identityKey,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            return `#${candidateDigits}`;
          }
          const ownerKey = (regSnap.data() as { identityKey?: string })?.identityKey;
          if (ownerKey === this.identityKey) {
            return `#${candidateDigits}`;
          }
          return null;
        });
        if (claimed) {
          this.accountId = claimed;
          setCachedAccountCode(this.identityKey, claimed);
          return claimed;
        }
      } catch {
        // retry on conflict or transient error
      }
      candidateDigits = generateRandomSevenDigitDigits();
    }

    const fallbackCode = `#${candidateDigits}`;
    this.accountId = fallbackCode;
    setCachedAccountCode(this.identityKey, fallbackCode);
    return fallbackCode;
  }

  private async upsertOwnProfile(online: boolean): Promise<void> {
    const docId = safeDocId(this.identityKey);
    const ref = doc(db, 'friendProfiles', docId);
    const existingAccountId = this.accountId;
    await setDoc(
      ref,
      {
        identityKey: this.identityKey,
        accountId: existingAccountId,
        displayName: this.displayName.trim().slice(0, 40) || 'Игрок',
        appearance: this.appearance,
        online,
        lobbyId: this.activeLobbyId,
        lobbyName: this.currentLobbyDoc?.name ?? null,
        wifiHash: this.wifiHash,
        playtimeSeconds: Math.max(0, Math.floor(this.playtimeSeconds)),
        isPrivateAccount: Boolean(this.isPrivate),
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  private clearGlobalListeners(): void {
    for (const u of this.unsubs) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.unsubs = [];
    for (const u of this.profileRefreshUnsubs.values()) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.profileRefreshUnsubs.clear();
  }

  private setupGlobalListeners(): void {
    this.clearGlobalListeners();

    // 1. Open lobbies on same Wi-Fi / Hotspot
    this.subscribeWifiLobbies();

    // 2. Friendships
    const fsQ = query(
      collection(db, 'friendships'),
      where('identityKeys', 'array-contains', safeDocId(this.identityKey)),
      limit(60),
    );
    this.unsubs.push(
      onSnapshot(
        fsQ,
        (snap) => {
          const next: typeof this.friendships = [];
          const activeIds = new Set<string>();
          snap.forEach((d) => {
            const data = d.data() as {
              pairKey: string;
              identityKeys: string[];
              accountIds: string[];
            };
            if (!Array.isArray(data.identityKeys) || data.identityKeys.length !== 2) return;
            const selfSafe = safeDocId(this.identityKey);
            const otherIdx = data.identityKeys[0] === selfSafe ? 1 : 0;
            const friendIdentityKey = data.identityKeys[otherIdx];
            const friendAccountId = data.accountIds?.[otherIdx] || '#0000001';
            activeIds.add(friendIdentityKey);
            next.push({
              pairKey: data.pairKey || d.id,
              friendIdentityKey,
              friendAccountId,
              friendProfile: this.friendProfilesCache.get(friendIdentityKey),
            });
            if (!this.profileRefreshUnsubs.has(friendIdentityKey)) {
              const pUnsub = onSnapshot(
                doc(db, 'friendProfiles', friendIdentityKey),
                (pSnap) => {
                  if (pSnap.exists()) {
                    this.friendProfilesCache.set(
                      friendIdentityKey,
                      pSnap.data() as WifiFriendProfileDoc,
                    );
                    this.emit({ type: 'friends:list', friends: this.buildFriendEntries() });
                  }
                },
                () => {},
              );
              this.profileRefreshUnsubs.set(friendIdentityKey, pUnsub);
            }
          });
          for (const [k, u] of this.profileRefreshUnsubs.entries()) {
            if (!activeIds.has(k)) {
              u();
              this.profileRefreshUnsubs.delete(k);
            }
          }
          this.friendships = next;
          this.emit({ type: 'friends:list', friends: this.buildFriendEntries() });
        },
        () => {},
      ),
    );

    // 3. Incoming Friend Requests
    const inReqQ = query(
      collection(db, 'friendRequests'),
      where('toAccountId', '==', this.accountId),
      limit(30),
    );
    const seenIncomingReqIds = new Set<string>();
    let initialIncomingLoaded = false;
    this.unsubs.push(
      onSnapshot(
        inReqQ,
        (snap) => {
          const list: FriendRequestEntry[] = [];
          snap.forEach((d) => {
            const r = d.data() as FriendRequestEntry & { id?: string };
            const item: FriendRequestEntry = {
              id: r.id || d.id,
              fromAccountId: r.fromAccountId,
              fromDisplayName: r.fromDisplayName,
              fromAppearance: r.fromAppearance,
              toAccountId: r.toAccountId,
              toDisplayName: r.toDisplayName,
              toAppearance: r.toAppearance,
              createdAt: r.createdAt || Date.now(),
            };
            list.push(item);
            if (initialIncomingLoaded && !seenIncomingReqIds.has(item.id)) {
              this.emit({ type: 'mail:friend_request', request: item });
            }
            seenIncomingReqIds.add(item.id);
          });
          initialIncomingLoaded = true;
          list.sort((a, b) => b.createdAt - a.createdAt);
          this.incomingRequests = list;
          this.emit({
            type: 'friends:requests',
            incoming: this.incomingRequests,
            outgoing: this.outgoingRequests,
          });
        },
        () => {},
      ),
    );

    // 4. Outgoing Friend Requests
    const outReqQ = query(
      collection(db, 'friendRequests'),
      where('fromAccountId', '==', this.accountId),
      limit(30),
    );
    this.unsubs.push(
      onSnapshot(
        outReqQ,
        (snap) => {
          const list: FriendRequestEntry[] = [];
          snap.forEach((d) => {
            const r = d.data() as FriendRequestEntry;
            list.push({ ...r, id: r.id || d.id });
          });
          list.sort((a, b) => b.createdAt - a.createdAt);
          this.outgoingRequests = list;
          this.emit({
            type: 'friends:requests',
            incoming: this.incomingRequests,
            outgoing: this.outgoingRequests,
          });
        },
        () => {},
      ),
    );

    // 5. Lobby Invites
    const invQ = query(
      collection(db, 'lobbyInvites'),
      where('toAccountId', '==', this.accountId),
      limit(15),
    );
    const seenInvites = new Set<string>();
    this.unsubs.push(
      onSnapshot(
        invQ,
        (snap) => {
          snap.forEach((d) => {
            if (seenInvites.has(d.id)) return;
            seenInvites.add(d.id);
            const data = d.data() as {
              lobbyId: string;
              lobbyName: string;
              fromAccountId: string;
              fromName: string;
              expiresAt?: number;
            };
            if (!data.expiresAt || data.expiresAt > Date.now()) {
              this.emit({
                type: 'lobby:invite',
                lobbyId: data.lobbyId,
                lobbyName: data.lobbyName,
                fromAccountId: data.fromAccountId,
                fromName: data.fromName,
              });
            }
            void deleteDoc(d.ref).catch(() => {});
          });
        },
        () => {},
      ),
    );
  }

  private lobbyQueryUnsub: Unsubscribe | null = null;

  private subscribeWifiLobbies(): void {
    if (this.lobbyQueryUnsub) {
      this.lobbyQueryUnsub();
      this.lobbyQueryUnsub = null;
    }
    const lobQ = query(
      collection(db, 'wifiLobbies'),
      where('wifiHash', '==', this.wifiHash),
      limit(20),
    );
    this.lobbyQueryUnsub = onSnapshot(
      lobQ,
      (snap) => {
        const now = Date.now();
        const list: LobbySummary[] = [];
        snap.forEach((d) => {
          const raw = d.data() as WifiLobbyDoc;
          if (!raw || (raw.expiresAt && raw.expiresAt < now)) return;
          if (Array.isArray(raw.players) && raw.players.length > 0) {
            list.push(this.toLobbySummary(raw));
          }
        });
        this.cachedLobbies = list;
        this.emit({ type: 'lobby:list', lobbies: list });
      },
      () => {},
    );
    this.unsubs.push(() => {
      if (this.lobbyQueryUnsub) {
        this.lobbyQueryUnsub();
        this.lobbyQueryUnsub = null;
      }
    });
  }

  private toLobbySummary(docData: WifiLobbyDoc): LobbySummary {
    return {
      id: docData.id,
      name: docData.name,
      worldName: docData.worldName,
      seed: docData.seed,
      gameMode: docData.gameMode,
      hostAccountId: docData.hostAccountId,
      hostName: docData.hostName,
      playerCount: docData.players.length,
      settings: { ...docData.settings },
      players: docData.players.map((p) => ({
        accountId: p.accountId,
        name: p.name,
        colorIndex: p.colorIndex,
        colorHex: p.colorHex,
        isHost: p.isHost,
        isAdmin: p.isAdmin,
        online: true,
        appearance: p.appearance,
      })),
    };
  }

  private buildFriendEntries(): FriendEntry[] {
    const now = Date.now();
    return this.friendships.map((f) => {
      const p = f.friendProfile || this.friendProfilesCache.get(f.friendIdentityKey);
      const isRecentlyActive = Boolean(p?.online && now - (p.lastSeenMs || 0) < 95_000);
      return {
        accountId: p?.accountId || f.friendAccountId,
        displayName: p?.displayName || f.friendAccountId,
        online: isRecentlyActive,
        lobbyId: isRecentlyActive ? p?.lobbyId ?? null : null,
        lobbyName: isRecentlyActive ? p?.lobbyName ?? null : null,
        appearance: p?.appearance,
      };
    });
  }

  public async refreshNetworkAndLobbies(): Promise<void> {
    try {
      const sig = await detectSharedWifiSignature();
      if (sig.wifiHash !== this.wifiHash) {
        this.wifiHash = sig.wifiHash;
        this.wifiBadge = sig.wifiBadge;
        this.subscribeWifiLobbies();
        await this.upsertOwnProfile(true);
      }
    } catch {
      // ignore
    }
    const q = query(
      collection(db, 'wifiLobbies'),
      where('wifiHash', '==', this.wifiHash),
      limit(20),
    );
    const snap = await getDocs(q).catch(() => null);
    if (snap) {
      const now = Date.now();
      const list: LobbySummary[] = [];
      snap.forEach((d) => {
        const raw = d.data() as WifiLobbyDoc;
        if (raw && (!raw.expiresAt || raw.expiresAt > now) && raw.players?.length > 0) {
          list.push(this.toLobbySummary(raw));
        }
      });
      this.cachedLobbies = list;
      this.emit({ type: 'lobby:list', lobbies: list });
    }
  }

  public updateIdentity(
    identityKey: string,
    displayName: string,
    appearance: PlayerAppearance,
    playtimeSeconds?: number,
    isPrivate?: boolean,
  ): void {
    const changedKey = identityKey !== this.identityKey;
    this.identityKey = identityKey;
    this.displayName = displayName;
    this.appearance = appearance;
    if (typeof playtimeSeconds === 'number') {
      this.playtimeSeconds = Math.max(0, Math.floor(playtimeSeconds));
    }
    if (typeof isPrivate === 'boolean') {
      this.isPrivate = isPrivate;
    }
    this.accountId = deriveDeterministicAccountCode(identityKey);
    if (this.connected) {
      if (changedKey) {
        const activeKey = identityKey;
        void (async () => {
          await this.ensureUniqueAccountId();
          if (this.destroyed || this.identityKey !== activeKey) return;
          await this.upsertOwnProfile(true);
          this.setupGlobalListeners();
          this.emit({
            type: 'welcome',
            accountId: this.accountId,
            displayName: this.displayName,
            playtimeSeconds: this.playtimeSeconds,
            isPrivateAccount: this.isPrivate,
            friends: this.buildFriendEntries(),
            incomingRequests: this.incomingRequests,
            outgoingRequests: this.outgoingRequests,
            lobbies: this.cachedLobbies,
          });
        })();
      } else {
        void this.upsertOwnProfile(true);
      }
    }
  }

  public syncPlaytimeDelta(deltaSeconds: number): void {
    const clean = Math.floor(deltaSeconds);
    if (clean <= 0) return;
    this.playtimeSeconds += clean;
    if (this.connected) {
      void this.upsertOwnProfile(true);
    }
  }

  // ==================== FRIENDS & CHAT ====================

  public async searchPlayerById(queryStr: string): Promise<{
    ok: boolean;
    result: PlayerSearchResult | null;
    error?: string;
  }> {
    const clean = queryStr.trim();
    if (!clean) return { ok: false, result: null, error: 'Введите ID (#1234567) или ник игрока' };
    try {
      const normalizedCode = clean.startsWith('#')
        ? clean
        : /^\d{7}$/.test(clean)
        ? `#${clean}`
        : null;

      let matched: WifiFriendProfileDoc | null = null;
      let foundSelf = false;
      if (normalizedCode) {
        const snap = await getDocs(
          query(
            collection(db, 'friendProfiles'),
            where('accountId', '==', normalizedCode),
            limit(5),
          ),
        );
        snap.forEach((d) => {
          const cand = d.data() as WifiFriendProfileDoc;
          if (cand.identityKey === this.identityKey) {
            foundSelf = true;
            return;
          }
          if (!matched) {
            matched = cand;
          }
        });
      } else {
        const snap = await getDocs(
          query(
            collection(db, 'friendProfiles'),
            where('displayName', '==', clean),
            where('isPrivateAccount', '==', false),
            limit(5),
          ),
        );
        snap.forEach((d) => {
          const cand = d.data() as WifiFriendProfileDoc;
          if (cand.identityKey === this.identityKey) {
            foundSelf = true;
            return;
          }
          if (!matched) {
            matched = cand;
          }
        });
      }

      if (!matched) {
        if (foundSelf) {
          return { ok: false, result: null, error: 'Это ваш собственный аккаунт' };
        }
        return { ok: false, result: null, error: 'Игрок не найден' };
      }
      const m: WifiFriendProfileDoc = matched;
      if (m.identityKey === this.identityKey) {
        return { ok: false, result: null, error: 'Это ваш собственный аккаунт' };
      }
      const isFriend = this.friendships.some((f) => f.friendAccountId === m.accountId);
      const pendingOutgoing = this.outgoingRequests.some((r) => r.toAccountId === m.accountId);
      const pendingIncoming = this.incomingRequests.some((r) => r.fromAccountId === m.accountId);
      const online = Boolean(m.online && Date.now() - (m.lastSeenMs || 0) < 95_000);
      return {
        ok: true,
        result: {
          accountId: m.accountId,
          displayName: m.displayName,
          online,
          appearance: m.appearance,
          isFriend,
          pendingOutgoing,
          pendingIncoming,
        },
      };
    } catch {
      return { ok: false, result: null, error: 'Не удалось выполнить поиск' };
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
      const snap = await getDocs(
        query(
          collection(db, 'friendProfiles'),
          where('accountId', '==', targetAccountId),
          limit(1),
        ),
      );
      let target: WifiFriendProfileDoc | null = null;
      snap.forEach((d) => {
        target = d.data() as WifiFriendProfileDoc;
      });
      if (!target) {
        return { ok: false, error: 'Игрок с таким ID не найден' };
      }
      const t: WifiFriendProfileDoc = target;
      if (t.accountId === this.accountId) {
        return { ok: false, error: 'Нельзя добавить самого себя' };
      }
      if (this.friendships.some((f) => f.friendAccountId === t.accountId)) {
        return {
          ok: true,
          status: 'accepted',
          friends: this.buildFriendEntries(),
          target: { accountId: t.accountId, displayName: t.displayName, appearance: t.appearance },
        };
      }

      // If target already sent us a request, auto-accept!
      const existingIncoming = this.incomingRequests.find((r) => r.fromAccountId === t.accountId);
      if (existingIncoming) {
        await this.respondFriendRequest(existingIncoming.id, 'accept');
        return {
          ok: true,
          status: 'accepted',
          friends: this.buildFriendEntries(),
          incomingRequests: this.incomingRequests,
          outgoingRequests: this.outgoingRequests,
          target: { accountId: t.accountId, displayName: t.displayName, appearance: t.appearance },
        };
      }

      const reqId = safeDocId(`fr_${accountToDocId(this.accountId)}_${accountToDocId(t.accountId)}`);
      await setDoc(doc(db, 'friendRequests', reqId), {
        id: reqId,
        fromIdentityKey: safeDocId(this.identityKey),
        fromAccountId: this.accountId,
        fromDisplayName: this.displayName,
        fromAppearance: this.appearance,
        toIdentityKey: safeDocId(t.identityKey),
        toAccountId: t.accountId,
        toDisplayName: t.displayName,
        toAppearance: t.appearance,
        createdAt: Date.now(),
        updatedAt: serverTimestamp(),
      });

      return {
        ok: true,
        status: 'pending',
        friends: this.buildFriendEntries(),
        target: { accountId: t.accountId, displayName: t.displayName, appearance: t.appearance },
      };
    } catch {
      return { ok: false, error: 'Не удалось отправить заявку в друзья' };
    }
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
      const reqRef = doc(db, 'friendRequests', safeDocId(requestId));
      const reqSnap = await getDoc(reqRef);
      if (!reqSnap.exists()) {
        return { ok: false, error: 'Заявка не найдена' };
      }
      const data = reqSnap.data() as {
        fromIdentityKey: string;
        fromAccountId: string;
        toIdentityKey: string;
        toAccountId: string;
      };
      if (action === 'accept') {
        const pairKey = getPairKey(data.fromIdentityKey, data.toIdentityKey);
        const sortedIds =
          safeDocId(data.fromIdentityKey) <= safeDocId(data.toIdentityKey)
            ? [safeDocId(data.fromIdentityKey), safeDocId(data.toIdentityKey)]
            : [safeDocId(data.toIdentityKey), safeDocId(data.fromIdentityKey)];
        const sortedAccs =
          safeDocId(data.fromIdentityKey) <= safeDocId(data.toIdentityKey)
            ? [data.fromAccountId, data.toAccountId]
            : [data.toAccountId, data.fromAccountId];
        await setDoc(doc(db, 'friendships', pairKey), {
          pairKey,
          identityKeys: sortedIds,
          accountIds: sortedAccs,
          createdAt: Date.now(),
          updatedAt: serverTimestamp(),
        });
      }
      await deleteDoc(reqRef);
      return {
        ok: true,
        friends: this.buildFriendEntries(),
        incomingRequests: this.incomingRequests.filter((r) => r.id !== requestId),
        outgoingRequests: this.outgoingRequests,
      };
    } catch {
      return { ok: false, error: 'Не удалось обработать заявку' };
    }
  }

  public async removeFriend(targetAccountId: string): Promise<FriendEntry[] | null> {
    const f = this.friendships.find((entry) => entry.friendAccountId === targetAccountId);
    if (!f) return this.buildFriendEntries();
    try {
      await deleteDoc(doc(db, 'friendships', f.pairKey));
      this.friendships = this.friendships.filter((entry) => entry.pairKey !== f.pairKey);
      return this.buildFriendEntries();
    } catch {
      return null;
    }
  }

  public async fetchFriendChat(
    friendAccountId: string,
  ): Promise<{ ok: boolean; messages: DirectChatMessage[]; error?: string }> {
    const f = this.friendships.find((entry) => entry.friendAccountId === friendAccountId);
    if (!f) return { ok: false, messages: [], error: 'Игрок не в списке друзей' };
    try {
      const q = query(
        collection(db, 'directMessages', f.pairKey, 'messages'),
        orderBy('timestamp', 'asc'),
        limit(100),
      );
      const snap = await getDocs(q);
      const messages: DirectChatMessage[] = [];
      snap.forEach((d) => {
        messages.push(d.data() as DirectChatMessage);
      });

      if (!this.chatUnsubs.has(friendAccountId)) {
        const seen = new Set<string>(messages.map((m) => m.id));
        this.activeChatSeenIds.set(friendAccountId, seen);
        const liveQ = query(
          collection(db, 'directMessages', f.pairKey, 'messages'),
          orderBy('timestamp', 'desc'),
          limit(30),
        );
        const unsub = onSnapshot(
          liveQ,
          (liveSnap) => {
            liveSnap.docChanges().forEach((chg) => {
              if (chg.type !== 'added') return;
              const msg = chg.doc.data() as DirectChatMessage;
              if (seen.has(msg.id)) return;
              seen.add(msg.id);
              this.emit({
                type: 'friends:chat_message',
                friendAccountId,
                message: msg,
              });
            });
          },
          () => {},
        );
        this.chatUnsubs.set(friendAccountId, unsub);
      }

      return { ok: true, messages };
    } catch {
      return { ok: false, messages: [], error: 'Не удалось загрузить чат' };
    }
  }

  public async sendFriendChatMessage(
    friendAccountId: string,
    text: string,
  ): Promise<{ ok: boolean; message?: DirectChatMessage; error?: string }> {
    const f = this.friendships.find((entry) => entry.friendAccountId === friendAccountId);
    if (!f) return { ok: false, error: 'Чат доступен только для друзей' };
    const clean = text.trim().slice(0, 400);
    if (!clean) return { ok: false, error: 'Пустое сообщение' };
    const id = `dm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const msg: DirectChatMessage = {
      id,
      fromAccountId: this.accountId,
      toAccountId: friendAccountId,
      senderName: this.displayName,
      text: clean,
      timestamp: Date.now(),
    };
    try {
      this.activeChatSeenIds.get(friendAccountId)?.add(id);
      await setDoc(doc(db, 'directMessages', f.pairKey, 'messages', id), {
        ...msg,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, message: msg };
    } catch {
      return { ok: false, error: 'Не удалось отправить сообщение' };
    }
  }

  public async inviteFriend(targetAccountId: string): Promise<void> {
    if (!this.currentLobbyDoc) return;
    const invId = safeDocId(`inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);
    await setDoc(doc(db, 'lobbyInvites', invId), {
      id: invId,
      lobbyId: this.currentLobbyDoc.id,
      lobbyName: this.currentLobbyDoc.name,
      fromAccountId: this.accountId,
      fromName: this.displayName,
      toAccountId: targetAccountId,
      expiresAt: Date.now() + 180_000,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  // ==================== LOBBIES & P2P / FIRESTORE RELAY ====================

  public async createLobby(params: {
    lobbyName: string;
    worldName: string;
    seed: number;
    gameMode: GameMode;
    settings: LobbySettings;
    cycleSeconds: number;
    isRaining: boolean;
  }): Promise<void> {
    try {
      if (this.activeLobbyId) {
        await this.leaveLobby();
      }
      const sig = await detectSharedWifiSignature();
      this.wifiHash = sig.wifiHash;
      this.wifiBadge = sig.wifiBadge;

      const lobbyId = generateLobbyCode();
      const hostPlayer: WifiLobbyPlayerDoc = {
        accountId: this.accountId,
        identityKey: this.identityKey,
        name: this.displayName,
        colorIndex: 0,
        colorHex: MULTIPLAYER_ARROW_COLORS[0],
        isHost: true,
        isAdmin: true,
        online: true,
        appearance: this.appearance,
        joinedAtMs: Date.now(),
      };
      const lobbyDoc: WifiLobbyDoc = {
        id: lobbyId,
        wifiHash: this.wifiHash,
        hostAccountId: this.accountId,
        hostIdentityKey: this.identityKey,
        hostName: this.displayName,
        name: params.lobbyName.trim().slice(0, 32) || 'Wi-Fi Мир',
        worldName: params.worldName.trim().slice(0, 32) || 'Wi-Fi Мир',
        seed: Math.max(1, Math.min(9999999, Math.floor(params.seed || 123456))),
        gameMode: params.gameMode,
        settings: {
          maxPlayers: Math.max(2, Math.min(10, params.settings.maxPlayers || 5)),
          friendlyFire: Boolean(params.settings.friendlyFire),
          difficulty: params.settings.difficulty || 'normal',
          adminCommandsEnabled: Boolean(params.settings.adminCommandsEnabled),
          trackersEnabled: Boolean(params.settings.trackersEnabled),
        },
        players: [hostPlayer],
        admins: [this.accountId],
        bannedAccountIds: [],
        kickedAccountIds: [],
        assignedColors: { [this.accountId]: 0 },
        cycleSeconds: params.cycleSeconds ?? 180,
        isRaining: Boolean(params.isRaining),
        expiresAt: Date.now() + LOBBY_TTL_MS,
      };

      this.resetHostWorldState(lobbyDoc.cycleSeconds, lobbyDoc.isRaining);
      await setDoc(doc(db, 'wifiLobbies', lobbyId), {
        ...lobbyDoc,
        updatedAt: serverTimestamp(),
      });
      await this.enterLobbySession(lobbyDoc, hostPlayer, {
        modifiedBlocks: [],
        buildings: [],
        buildingTorches: [],
        stations: [],
        chests: [],
        furnaces: [],
        grinders: [],
        totems: [],
        signs: [],
        scarecrows: [],
        cycleSeconds: lobbyDoc.cycleSeconds,
        isRaining: lobbyDoc.isRaining,
      });
    } catch (err) {
      console.warn('[WifiMultiplayer] createLobby failed:', err);
      this.emit({ type: 'lobby:error', message: 'Не удалось создать Wi-Fi лобби. Проверьте интернет.' });
    }
  }

  public async joinLobby(rawCode: string): Promise<void> {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (!code) {
      this.emit({ type: 'lobby:error', message: 'Укажите код лобби' });
      return;
    }
    try {
      const lobRef = doc(db, 'wifiLobbies', code);
      const snap = await getDoc(lobRef);
      if (!snap.exists()) {
        this.emit({ type: 'lobby:error', message: `Лобби #${code} не найдено или уже закрыто` });
        return;
      }
      const lobbyDoc = snap.data() as WifiLobbyDoc;
      if (lobbyDoc.expiresAt && lobbyDoc.expiresAt < Date.now() - 25_000) {
        this.emit({ type: 'lobby:error', message: `Лобби #${code} уже неактивно` });
        return;
      }
      if (lobbyDoc.bannedAccountIds?.includes(this.accountId)) {
        this.emit({ type: 'lobby:error', message: 'Вы заблокированы в этом лобби.' });
        return;
      }
      if (
        lobbyDoc.players.length >= lobbyDoc.settings.maxPlayers &&
        !lobbyDoc.players.some((p) => p.accountId === this.accountId)
      ) {
        this.emit({ type: 'lobby:error', message: 'В лобби нет свободных мест.' });
        return;
      }

      if (this.activeLobbyId && this.activeLobbyId !== code) {
        await this.leaveLobby();
      }

      const assigned = { ...(lobbyDoc.assignedColors || {}) };
      let colorIndex = assigned[this.accountId];
      if (typeof colorIndex !== 'number') {
        const used = new Set(Object.values(assigned));
        colorIndex = 0;
        for (let i = 0; i < MULTIPLAYER_ARROW_COLORS.length; i++) {
          if (!used.has(i)) {
            colorIndex = i;
            break;
          }
        }
        assigned[this.accountId] = colorIndex;
      }

      const isHost = lobbyDoc.hostAccountId === this.accountId;
      const isAdmin = isHost || (lobbyDoc.admins || []).includes(this.accountId);
      const selfPlayer: WifiLobbyPlayerDoc = {
        accountId: this.accountId,
        identityKey: this.identityKey,
        name: this.displayName,
        colorIndex,
        colorHex: MULTIPLAYER_ARROW_COLORS[colorIndex] || '#ffffff',
        isHost,
        isAdmin,
        online: true,
        appearance: this.appearance,
        joinedAtMs: Date.now(),
      };

      const filteredPlayers = lobbyDoc.players.filter((p) => p.accountId !== this.accountId);
      const nextPlayers = [...filteredPlayers, selfPlayer];
      const nextKicked = (lobbyDoc.kickedAccountIds || []).filter((id) => id !== this.accountId);
      const updatedDoc: WifiLobbyDoc = {
        ...lobbyDoc,
        players: nextPlayers,
        assignedColors: assigned,
        kickedAccountIds: nextKicked,
        expiresAt: Math.max(lobbyDoc.expiresAt || 0, Date.now() + LOBBY_TTL_MS),
      };

      await updateDoc(lobRef, {
        players: nextPlayers,
        assignedColors: assigned,
        kickedAccountIds: nextKicked,
        expiresAt: updatedDoc.expiresAt,
        updatedAt: serverTimestamp(),
      });

      // Hydrate initial world snapshot if saved
      let initialSync: LobbyWorldSyncPayload = {
        modifiedBlocks: [],
        buildings: [],
        buildingTorches: [],
        stations: [],
        chests: [],
        furnaces: [],
        grinders: [],
        totems: [],
        signs: [],
        scarecrows: [],
        cycleSeconds: updatedDoc.cycleSeconds,
        isRaining: updatedDoc.isRaining,
      };
      try {
        const wsSnap = await getDoc(doc(db, 'wifiLobbies', code, 'worldState', 'current'));
        if (wsSnap.exists()) {
          const wsData = wsSnap.data() as Partial<LobbyWorldSyncPayload>;
          initialSync = { ...initialSync, ...wsData };
        }
      } catch {
        // fallback to empty until host sends via WebRTC/events
      }

      await this.enterLobbySession(updatedDoc, selfPlayer, initialSync);
    } catch (err) {
      console.warn('[WifiMultiplayer] joinLobby failed:', err);
      this.emit({ type: 'lobby:error', message: 'Не удалось войти в лобби.' });
    }
  }

  private resetHostWorldState(cycleSeconds: number, isRaining: boolean): void {
    this.hostWorld = {
      modifiedBlocks: new Map(),
      buildings: new Map(),
      buildingTorches: new Map(),
      stations: new Map(),
      chests: new Map(),
      furnaces: new Map(),
      grinders: new Map(),
      totems: new Map(),
      signs: new Map(),
      scarecrows: new Map(),
      cycleSeconds,
      isRaining,
    };
  }

  private serializeHostWorldSync(): LobbyWorldSyncPayload {
    const modifiedBlocks: number[] = [];
    for (const [k, b] of this.hostWorld.modifiedBlocks.entries()) {
      const [x, y, z] = k.split(',').map(Number);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        modifiedBlocks.push(x, y, z, b);
      }
    }
    return {
      modifiedBlocks,
      buildings: Array.from(this.hostWorld.buildings.values()),
      buildingTorches: Array.from(this.hostWorld.buildingTorches.values()),
      stations: Array.from(this.hostWorld.stations.values()),
      chests: Array.from(this.hostWorld.chests.values()),
      furnaces: Array.from(this.hostWorld.furnaces.values()),
      grinders: Array.from(this.hostWorld.grinders.values()),
      totems: Array.from(this.hostWorld.totems.values()),
      signs: Array.from(this.hostWorld.signs.values()),
      scarecrows: Array.from(this.hostWorld.scarecrows.values()),
      cycleSeconds: this.hostWorld.cycleSeconds,
      isRaining: this.hostWorld.isRaining,
    };
  }

  private async enterLobbySession(
    lobbyDoc: WifiLobbyDoc,
    selfPlayer: WifiLobbyPlayerDoc,
    worldSync: LobbyWorldSyncPayload,
  ): Promise<void> {
    this.teardownLobbySessionListeners();
    this.activeLobbyId = lobbyDoc.id;
    this.currentLobbyDoc = lobbyDoc;
    this.lobbyJoinedAtMs = Date.now() - 1500;
    this.seenEventIds.clear();
    this.seenSignalIds.clear();
    this.remotePoses.clear();
    void this.upsertOwnProfile(true);

    const summary = this.toLobbySummary(lobbyDoc);
    const initialRemote: RemotePlayerState[] = lobbyDoc.players
      .filter((p) => p.accountId !== this.accountId)
      .map((p) => ({
        ...p,
        x: 8,
        y: 80,
        z: 8,
        yaw: 0,
        pitch: 0,
        crouch: false,
        swingAnim: 0,
        hp: 100,
        maxHp: 100,
        isDead: false,
        heldItemId: null,
        offhandItemId: null,
        armor: {},
        lastUpdateMs: Date.now(),
      }));
    for (const rp of initialRemote) {
      this.remotePoses.set(rp.accountId, rp);
    }

    this.emit({
      type: 'lobby:joined',
      lobby: summary,
      self: selfPlayer,
      players: initialRemote,
      worldSync,
    });

    this.subscribeLobbyDoc(lobbyDoc.id);
    this.subscribeLobbyPoses(lobbyDoc.id);
    this.subscribeLobbyEvents(lobbyDoc.id);
    this.subscribeLobbySignals(lobbyDoc.id);
    this.syncWebRtcPeers(lobbyDoc.players);

    if (selfPlayer.isHost) {
      this.startHostHeartbeat(lobbyDoc.id);
    } else {
      // Ask host for full live snapshot over WebRTC/events
      this.postLobbyEvent(lobbyDoc.id, {
        type: 'internal:world_sync_request',
        fromAccountId: this.accountId,
      });
    }
  }

  private subscribeLobbyDoc(lobbyId: string): void {
    const lobRef = doc(db, 'wifiLobbies', lobbyId);
    let wasSettingsStr = JSON.stringify(this.currentLobbyDoc?.settings ?? {});
    let wasMode = this.currentLobbyDoc?.gameMode;
    this.lobbyUnsubs.push(
      onSnapshot(
        lobRef,
        (snap) => {
          if (!snap.exists()) {
            if (this.activeLobbyId === lobbyId) {
              this.teardownLobbySessionListeners();
              this.activeLobbyId = null;
              this.currentLobbyDoc = null;
              this.emit({ type: 'lobby:left' });
            }
            return;
          }
          const nextDoc = snap.data() as WifiLobbyDoc;
          const prevPlayers = this.currentLobbyDoc?.players ?? [];
          this.currentLobbyDoc = nextDoc;
          const summary = this.toLobbySummary(nextDoc);

          // Check kick/ban
          if (nextDoc.bannedAccountIds?.includes(this.accountId)) {
            this.teardownLobbySessionListeners();
            this.activeLobbyId = null;
            this.currentLobbyDoc = null;
            this.emit({
              type: 'admin:banned',
              kind: 'ban',
              by: nextDoc.hostName,
              expiresAt: null,
              reason: `Вы заблокированы администратором ${nextDoc.hostName}.`,
            });
            return;
          }
          if (
            nextDoc.kickedAccountIds?.includes(this.accountId) ||
            !nextDoc.players.some((p) => p.accountId === this.accountId)
          ) {
            this.teardownLobbySessionListeners();
            this.activeLobbyId = null;
            this.currentLobbyDoc = null;
            this.emit({
              type: 'admin:kicked',
              by: nextDoc.hostName,
              lobbyName: nextDoc.name,
            });
            return;
          }

          // Detect joins/leaves/updates
          const prevMap = new Map(prevPlayers.map((p) => [p.accountId, p]));
          const nextMap = new Map(nextDoc.players.map((p) => [p.accountId, p]));

          for (const p of nextDoc.players) {
            const old = prevMap.get(p.accountId);
            const remote = this.remotePoses.get(p.accountId) ?? {
              ...p,
              x: 8,
              y: 80,
              z: 8,
              yaw: 0,
              pitch: 0,
              crouch: false,
              swingAnim: 0,
              hp: 100,
              maxHp: 100,
              isDead: false,
              heldItemId: null,
              offhandItemId: null,
              armor: {},
              lastUpdateMs: Date.now(),
            };
            const merged: RemotePlayerState = { ...remote, ...p };
            if (p.accountId !== this.accountId) {
              this.remotePoses.set(p.accountId, merged);
            }
            if (!old && p.accountId !== this.accountId) {
              this.emit({ type: 'lobby:player_joined', player: merged, lobby: summary });
            } else if (
              old &&
              (old.isHost !== p.isHost || old.isAdmin !== p.isAdmin || old.name !== p.name)
            ) {
              this.emit({ type: 'lobby:player_updated', player: merged, lobby: summary });
            }
          }
          for (const old of prevPlayers) {
            if (!nextMap.has(old.accountId) && old.accountId !== this.accountId) {
              this.remotePoses.delete(old.accountId);
              this.closePeer(old.accountId);
              this.emit({
                type: 'lobby:player_left',
                accountId: old.accountId,
                name: old.name,
                lobby: summary,
              });
            }
          }

          const nextSettingsStr = JSON.stringify(nextDoc.settings);
          if (nextSettingsStr !== wasSettingsStr || nextDoc.gameMode !== wasMode) {
            wasSettingsStr = nextSettingsStr;
            wasMode = nextDoc.gameMode;
            this.emit({ type: 'lobby:settings_updated', lobby: summary });
          }

          if (nextDoc.hostAccountId === this.accountId && this.hostHeartbeatTimer === null) {
            this.startHostHeartbeat(lobbyId);
          }

          this.syncWebRtcPeers(nextDoc.players);
        },
        () => {},
      ),
    );
  }

  private subscribeLobbyPoses(lobbyId: string): void {
    const q = query(collection(db, 'wifiLobbies', lobbyId, 'poses'), limit(12));
    this.lobbyUnsubs.push(
      onSnapshot(
        q,
        (snap) => {
          snap.docChanges().forEach((chg) => {
            if (chg.type === 'removed') return;
            const pose = chg.doc.data() as RemotePlayerState;
            if (!pose || pose.accountId === this.accountId) return;
            // Prefer live WebRTC pose stream if packets arrived recently
            const peer = this.peers.get(pose.accountId);
            if (peer?.dc?.readyState === 'open' && Date.now() - peer.lastRecvMs < 2500) return;
            this.applyIncomingPose(pose);
          });
        },
        () => {},
      ),
    );
  }

  private subscribeLobbyEvents(lobbyId: string): void {
    // Query ordered by Firestore server timestamp so cross-device clock skew never drops events
    const q = query(
      collection(db, 'wifiLobbies', lobbyId, 'events'),
      orderBy('updatedAt', 'desc'),
      limit(60),
    );
    let initialSnapshot = true;
    this.lobbyUnsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const addedDocs: (Record<string, unknown> & { id: string; senderAccountId?: string; seqMs?: number })[] = [];
          snap.docChanges().forEach((chg) => {
            if (chg.type !== 'added') return;
            const ev = chg.doc.data() as Record<string, unknown> & {
              id: string;
              senderAccountId?: string;
              seqMs?: number;
            };
            if (!ev || !ev.id || this.seenEventIds.has(ev.id)) return;
            this.seenEventIds.add(ev.id);
            if (initialSnapshot && ev.type !== 'mob:sync') {
              // Historical world edits are already hydrated via worldState/current or internal:world_sync_full
              return;
            }
            addedDocs.push(ev);
          });
          initialSnapshot = false;
          // Deliver oldest-to-newest
          for (let i = addedDocs.length - 1; i >= 0; i--) {
            const ev = addedDocs[i];
            if (ev.senderAccountId === this.accountId && !ev.echoToSelf) continue;
            this.handleRelayMessage(ev);
          }
        },
        () => {},
      ),
    );
  }

  private subscribeLobbySignals(lobbyId: string): void {
    const q = query(
      collection(db, 'wifiLobbies', lobbyId, 'signals'),
      where('toAccountId', '==', this.accountId),
      limit(30),
    );
    this.lobbyUnsubs.push(
      onSnapshot(
        q,
        (snap) => {
          snap.docChanges().forEach((chg) => {
            if (chg.type !== 'added') return;
            const sig = chg.doc.data() as {
              id: string;
              fromAccountId: string;
              toAccountId: string;
              kind: 'offer' | 'answer' | 'ice';
              payload: string;
            };
            if (sig && !this.seenSignalIds.has(sig.id)) {
              this.seenSignalIds.add(sig.id);
              void this.handleIncomingSignal(sig);
            }
            void deleteDoc(chg.doc.ref).catch(() => {});
          });
        },
        () => {},
      ),
    );
  }

  private syncWebRtcPeers(players: WifiLobbyPlayerDoc[]): void {
    if (typeof RTCPeerConnection === 'undefined') return;
    const activeIds = new Set(players.map((p) => p.accountId));
    for (const id of Array.from(this.peers.keys())) {
      if (!activeIds.has(id)) {
        this.closePeer(id);
      }
    }
    const nowMs = Date.now();
    for (const p of players) {
      if (p.accountId === this.accountId) continue;
      const existing = this.peers.get(p.accountId);
      if (existing) {
        const dcOpen = existing.dc?.readyState === 'open';
        const pcFailed =
          existing.pc.connectionState === 'failed' ||
          existing.pc.connectionState === 'closed' ||
          existing.pc.iceConnectionState === 'failed';
        const stalled = !dcOpen && nowMs - existing.createdAtMs > 8500;
        if (pcFailed || stalled) {
          this.closePeer(p.accountId);
          this.createPeerConnection(p.accountId);
        }
      } else {
        this.createPeerConnection(p.accountId);
      }
    }
  }

  private createPeerConnection(peerAccountId: string): PeerConnectionEntry | null {
    if (!this.activeLobbyId || typeof RTCPeerConnection === 'undefined') return null;
    const polite = this.accountId < peerAccountId;
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });
    const entry: PeerConnectionEntry = {
      peerAccountId,
      pc,
      dc: null,
      polite,
      makingOffer: false,
      lastRecvMs: 0,
      createdAtMs: Date.now(),
    };
    this.peers.set(peerAccountId, entry);

    const bindDataChannel = (dc: RTCDataChannel) => {
      entry.dc = dc;
      dc.onopen = () => {
        entry.lastRecvMs = Date.now();
        if (this.currentLobbyDoc?.hostAccountId === this.accountId) {
          try {
            dc.send(
              JSON.stringify({
                type: 'internal:world_sync_full',
                worldSync: this.serializeHostWorldSync(),
              }),
            );
          } catch {
            // ignore
          }
        }
      };
      dc.onmessage = (msgEv) => {
        entry.lastRecvMs = Date.now();
        try {
          const parsed = JSON.parse(String(msgEv.data)) as Record<string, unknown>;
          if (parsed.type === 'player:pose') {
            this.applyIncomingPose(parsed as unknown as RemotePlayerState);
          } else {
            this.handleRelayMessage(parsed);
          }
        } catch {
          // ignore
        }
      };
    };

    if (!polite) {
      const dc = pc.createDataChannel('dsworld', { ordered: false });
      bindDataChannel(dc);
    } else {
      pc.ondatachannel = (ev) => {
        bindDataChannel(ev.channel);
      };
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.activeLobbyId) {
        void this.sendSignal(this.activeLobbyId, peerAccountId, 'ice', JSON.stringify(ev.candidate));
      }
    };

    pc.onnegotiationneeded = async () => {
      if (entry.polite) return;
      try {
        entry.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription && this.activeLobbyId) {
          await this.sendSignal(
            this.activeLobbyId,
            peerAccountId,
            'offer',
            JSON.stringify(pc.localDescription),
          );
        }
      } catch {
        // ignore
      } finally {
        entry.makingOffer = false;
      }
    };

    return entry;
  }

  private async sendSignal(
    lobbyId: string,
    toAccountId: string,
    kind: 'offer' | 'answer' | 'ice',
    payload: string,
  ): Promise<void> {
    const id = safeDocId(`sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);
    await setDoc(doc(db, 'wifiLobbies', lobbyId, 'signals', id), {
      id,
      fromAccountId: this.accountId,
      toAccountId,
      kind,
      payload,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  private async handleIncomingSignal(sig: {
    fromAccountId: string;
    kind: 'offer' | 'answer' | 'ice';
    payload: string;
  }): Promise<void> {
    if (!this.activeLobbyId) return;
    let entry = this.peers.get(sig.fromAccountId);
    if (!entry) {
      entry = this.createPeerConnection(sig.fromAccountId) ?? undefined;
    }
    if (!entry) return;
    const { pc } = entry;
    try {
      const data = JSON.parse(sig.payload);
      if (sig.kind === 'ice') {
        await pc.addIceCandidate(data as RTCIceCandidateInit);
      } else if (sig.kind === 'offer') {
        await pc.setRemoteDescription(data as RTCSessionDescriptionInit);
        await pc.setLocalDescription();
        if (pc.localDescription && this.activeLobbyId) {
          await this.sendSignal(
            this.activeLobbyId,
            sig.fromAccountId,
            'answer',
            JSON.stringify(pc.localDescription),
          );
        }
      } else if (sig.kind === 'answer') {
        await pc.setRemoteDescription(data as RTCSessionDescriptionInit);
      }
    } catch {
      // ignore race
    }
  }

  private closePeer(peerAccountId: string): void {
    const entry = this.peers.get(peerAccountId);
    if (!entry) return;
    try {
      entry.dc?.close();
      entry.pc.close();
    } catch {
      // ignore
    }
    this.peers.delete(peerAccountId);
  }

  private applyIncomingPose(pose: RemotePlayerState): void {
    const member = this.currentLobbyDoc?.players.find((p) => p.accountId === pose.accountId);
    const merged: RemotePlayerState = {
      ...pose,
      colorIndex: member?.colorIndex ?? pose.colorIndex ?? 0,
      colorHex: member?.colorHex ?? pose.colorHex ?? '#ffffff',
      name: member?.name ?? pose.name,
      isHost: member?.isHost ?? pose.isHost,
      isAdmin: member?.isAdmin ?? pose.isAdmin,
      appearance: member?.appearance ?? pose.appearance ?? this.appearance,
    };
    this.remotePoses.set(pose.accountId, merged);
    this.emit({ type: 'player:pose', player: merged });
  }

  private recordHostWorldMutation(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    if (type === 'world:block_set' && Array.isArray(msg.edits)) {
      for (const e of msg.edits as [number, number, number, number][]) {
        if (Array.isArray(e) && e.length >= 4) {
          this.hostWorld.modifiedBlocks.set(`${e[0]},${e[1]},${e[2]}`, e[3]);
        }
      }
    } else if (type === 'world:building_place' || type === 'world:building_update') {
      const b = msg.building as PlacedBuildingInfo | undefined;
      if (b?.id) this.hostWorld.buildings.set(b.id, b);
    } else if (type === 'world:building_remove' && typeof msg.buildingId === 'string') {
      this.hostWorld.buildings.delete(msg.buildingId);
    } else if (type === 'world:torch_place') {
      const t = msg.torch as PlacedBuildingTorchInfo | undefined;
      if (t?.id) this.hostWorld.buildingTorches.set(t.id, t);
    } else if (type === 'world:torch_remove' && typeof msg.torchId === 'string') {
      this.hostWorld.buildingTorches.delete(msg.torchId);
    } else if (type === 'world:station_place') {
      const s = msg.station as PlacedStationInfo | undefined;
      if (s?.id) this.hostWorld.stations.set(s.id, s);
    } else if (type === 'world:station_remove' && typeof msg.stationId === 'string') {
      this.hostWorld.stations.delete(msg.stationId);
    } else if (type === 'world:sign_update') {
      const s = msg.sign as PlacedSignInfo | undefined;
      if (s?.id) this.hostWorld.signs.set(s.id, s);
    } else if (type === 'world:scarecrow_place') {
      const sc = msg.scarecrow as PlacedScarecrowInfo | undefined;
      if (sc?.id) this.hostWorld.scarecrows.set(sc.id, sc);
    } else if (type === 'world:scarecrow_remove' && typeof msg.scarecrowId === 'string') {
      this.hostWorld.scarecrows.delete(msg.scarecrowId);
    } else if (type === 'world:chest_update') {
      const c = msg.chest as ChestState | undefined;
      if (c?.id) this.hostWorld.chests.set(c.id, c);
    } else if (type === 'world:furnace_update') {
      const f = msg.furnace as FurnaceState | undefined;
      if (f?.key) this.hostWorld.furnaces.set(f.key, f);
    } else if (type === 'world:totem_update') {
      const t = msg.totem as TotemState | undefined;
      if (t?.id) this.hostWorld.totems.set(t.id, t);
    } else if (type === 'world:time_set' && typeof msg.cycleSeconds === 'number') {
      this.hostWorld.cycleSeconds = msg.cycleSeconds;
    } else if (type === 'world:weather_set' && typeof msg.isRaining === 'boolean') {
      this.hostWorld.isRaining = msg.isRaining;
    }
    this.scheduleHostWorldSnapshotSave();
  }

  private scheduleHostWorldSnapshotSave(): void {
    if (
      !this.activeLobbyId ||
      this.currentLobbyDoc?.hostAccountId !== this.accountId ||
      this.worldSnapshotFlushTimer !== null
    ) {
      return;
    }
    const lobbyId = this.activeLobbyId;
    this.worldSnapshotFlushTimer = window.setTimeout(() => {
      this.worldSnapshotFlushTimer = null;
      if (this.activeLobbyId !== lobbyId) return;
      const payload = this.serializeHostWorldSync();
      // Cap Firestore fallback snapshot size safely
      const trimmed: LobbyWorldSyncPayload = {
        ...payload,
        modifiedBlocks: payload.modifiedBlocks.slice(-6000),
      };
      void setDoc(doc(db, 'wifiLobbies', lobbyId, 'worldState', 'current'), {
        ...trimmed,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }, 2400);
  }

  private handleRelayMessage(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    if (!type) return;

    if (
      type.startsWith('world:') &&
      this.currentLobbyDoc?.hostAccountId === this.accountId
    ) {
      this.recordHostWorldMutation(msg);
    }

    if (type === 'internal:world_sync_request') {
      if (this.currentLobbyDoc?.hostAccountId === this.accountId && this.activeLobbyId) {
        const payload = {
          type: 'internal:world_sync_full',
          targetAccountId: msg.fromAccountId,
          worldSync: this.serializeHostWorldSync(),
        };
        this.broadcastRtc(payload);
        void this.postLobbyEvent(this.activeLobbyId, payload);
      }
      return;
    }

    if (type === 'internal:world_sync_full') {
      if (msg.targetAccountId && msg.targetAccountId !== this.accountId) return;
      if (this.currentLobbyDoc && msg.worldSync) {
        const ws = msg.worldSync as LobbyWorldSyncPayload;
        const self = this.currentLobbyDoc.players.find((p) => p.accountId === this.accountId);
        if (self) {
          this.emit({
            type: 'lobby:joined',
            lobby: this.toLobbySummary(this.currentLobbyDoc),
            self,
            players: Array.from(this.remotePoses.values()),
            worldSync: ws,
          });
        }
      }
      return;
    }

    if (
      type === 'pvp:damage' ||
      type === 'mob:loot' ||
      type === 'admin:force_kill' ||
      type === 'admin:give_item' ||
      type === 'admin:true_damage' ||
      type === 'admin:force_gamemode'
    ) {
      const targetId = msg.targetAccountId as string | undefined;
      if (targetId && targetId !== this.accountId && targetId !== 'all') return;
    }
    if (type === 'mob:hit' && this.currentLobbyDoc?.hostAccountId !== this.accountId) {
      return;
    }
    if (type === 'mob:sync' && this.currentLobbyDoc?.hostAccountId === this.accountId) {
      return;
    }

    if (type === 'chat:message') {
      const message = (msg.message as ChatMessage | undefined) ?? {
        id: String(msg.id || `m_${Date.now()}`),
        sender: String(msg.sender || 'Игрок'),
        senderColor: typeof msg.senderColor === 'string' ? msg.senderColor : undefined,
        senderAccountId: typeof msg.senderAccountId === 'string' ? msg.senderAccountId : undefined,
        text: String(msg.text || ''),
        kind: 'player',
        timestamp: Number(msg.timestamp) || Date.now(),
      };
      this.emit({ type: 'chat:message', message });
      return;
    }

    this.emit(msg as unknown as MultiplayerServerEvent);
  }

  private broadcastRtc(payload: Record<string, unknown>): boolean {
    let sentAll = this.peers.size > 0;
    const raw = JSON.stringify(payload);
    for (const entry of this.peers.values()) {
      if (entry.dc && entry.dc.readyState === 'open') {
        try {
          entry.dc.send(raw);
        } catch {
          sentAll = false;
        }
      } else {
        sentAll = false;
      }
    }
    return sentAll;
  }

  private postLobbyEvent(lobbyId: string, payload: Record<string, unknown>, echoToSelf = false): void {
    const id = `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    this.seenEventIds.add(id);
    void setDoc(doc(db, 'wifiLobbies', lobbyId, 'events', id), {
      ...payload,
      id,
      senderAccountId: this.accountId,
      seqMs: Date.now(),
      echoToSelf,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  public send(payload: Record<string, unknown>): boolean {
    if (!this.activeLobbyId || !this.currentLobbyDoc) return false;
    const lobbyId = this.activeLobbyId;
    const type = String(payload.type || '');
    const selfPlayer = this.currentLobbyDoc.players.find((p) => p.accountId === this.accountId);
    if (!selfPlayer) return false;

    if (type === 'player:pose') {
      const posePayload: RemotePlayerState = {
        ...selfPlayer,
        x: Number(payload.x) || 0,
        y: Number(payload.y) || 0,
        z: Number(payload.z) || 0,
        yaw: Number(payload.yaw) || 0,
        pitch: Number(payload.pitch) || 0,
        crouch: Boolean(payload.crouch),
        swingAnim: Number(payload.swingAnim) || 0,
        hp: Number(payload.hp) || 100,
        maxHp: Number(payload.maxHp) || 100,
        isDead: Boolean(payload.isDead),
        heldItemId: (payload.heldItemId as ItemId | null) ?? null,
        offhandItemId: (payload.offhandItemId as ItemId | null) ?? null,
        armor: (payload.armor as RemotePlayerState['armor']) || {},
        lastUpdateMs: Date.now(),
      };
      const allRtcOpen = this.broadcastRtc({ type: 'player:pose', ...posePayload });
      const now = Date.now();
      if (!allRtcOpen && now - this.lastPoseFirestoreWriteMs >= POSE_FIRESTORE_INTERVAL_MS) {
        this.lastPoseFirestoreWriteMs = now;
        void setDoc(doc(db, 'wifiLobbies', lobbyId, 'poses', accountToDocId(this.accountId)), {
          ...posePayload,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      return true;
    }

    if (type === 'chat:message') {
      const message: ChatMessage = {
        id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        sender: selfPlayer.name,
        senderColor: selfPlayer.colorHex,
        senderAccountId: selfPlayer.accountId,
        text: String(payload.text || '').slice(0, 300),
        kind: 'player',
        timestamp: Date.now(),
      };
      this.emit({ type: 'chat:message', message });
      const relay = { type: 'chat:message', message };
      this.broadcastRtc(relay);
      this.postLobbyEvent(lobbyId, relay);
      return true;
    }

    if (type === 'pvp:hit') {
      const relay = {
        type: 'pvp:damage',
        targetAccountId: String(payload.targetAccountId || ''),
        attackerAccountId: this.accountId,
        attackerName: this.displayName,
        damage: Number(payload.damage) || 1,
        isCrit: Boolean(payload.isCrit),
        dirX: Number(payload.dirX) || 0,
        dirZ: Number(payload.dirZ) || 0,
      };
      this.broadcastRtc(relay);
      this.postLobbyEvent(lobbyId, relay);
      return true;
    }

    if (type.startsWith('world:')) {
      if (this.currentLobbyDoc.hostAccountId === this.accountId) {
        this.recordHostWorldMutation(payload);
      }
      this.broadcastRtc(payload);
      this.postLobbyEvent(lobbyId, payload);
      return true;
    }

    if (type === 'mob:sync') {
      if (this.currentLobbyDoc.hostAccountId !== this.accountId) return false;
      const allOpen = this.broadcastRtc(payload);
      if (!allOpen) {
        void setDoc(doc(db, 'wifiLobbies', lobbyId, 'events', 'mob_sync_latest'), {
          type: 'mob:sync',
          mobs: (payload.mobs as MobSyncEntry[] | undefined) ?? [],
          id: `mobs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          senderAccountId: this.accountId,
          seqMs: Date.now(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      return true;
    }

    if (type === 'mob:hit') {
      const msgWithAttacker = {
        ...payload,
        attackerAccountId: this.accountId,
        attackerName: this.displayName,
      };
      const allOpen = this.broadcastRtc(msgWithAttacker);
      if (!allOpen) {
        this.postLobbyEvent(lobbyId, msgWithAttacker);
      }
      return true;
    }

    if (type === 'mob:loot') {
      if (this.currentLobbyDoc.hostAccountId !== this.accountId) return false;
      this.broadcastRtc(payload);
      this.postLobbyEvent(lobbyId, payload);
      return true;
    }

    // Admin commands handled locally and relayed over lobby doc / events
    if (type.startsWith('admin:') && selfPlayer.isAdmin) {
      void this.handleAdminCommand(type, payload, selfPlayer);
      return true;
    }

    return false;
  }

  private async handleAdminCommand(
    type: string,
    payload: Record<string, unknown>,
    selfPlayer: WifiLobbyPlayerDoc,
  ): Promise<void> {
    const lobby = this.currentLobbyDoc;
    if (!lobby || !this.activeLobbyId) return;
    const lobRef = doc(db, 'wifiLobbies', lobby.id);
    const targetName = String(payload.targetName || '').trim().toLowerCase();
    const resolveTarget = () =>
      lobby.players.find(
        (p) =>
          p.name.trim().toLowerCase() === targetName ||
          p.accountId.toLowerCase() === targetName,
      );

    if (type === 'admin:grant') {
      const t = resolveTarget();
      if (!t) return;
      const nextAdmins = Array.from(new Set([...(lobby.admins || []), t.accountId]));
      const nextPlayers = lobby.players.map((p) =>
        p.accountId === t.accountId ? { ...p, isAdmin: true } : p,
      );
      await updateDoc(lobRef, { admins: nextAdmins, players: nextPlayers, updatedAt: serverTimestamp() });
      return;
    }

    if (type === 'admin:kick' || type === 'admin:ban' || type === 'admin:banip') {
      const t = resolveTarget();
      if (!t || t.isHost) return;
      const nextPlayers = lobby.players.filter((p) => p.accountId !== t.accountId);
      const nextKicked =
        type === 'admin:kick'
          ? Array.from(new Set([...(lobby.kickedAccountIds || []), t.accountId])).slice(-40)
          : lobby.kickedAccountIds || [];
      const nextBanned =
        type !== 'admin:kick'
          ? Array.from(new Set([...(lobby.bannedAccountIds || []), t.accountId])).slice(-50)
          : lobby.bannedAccountIds || [];
      await updateDoc(lobRef, {
        players: nextPlayers,
        kickedAccountIds: nextKicked,
        bannedAccountIds: nextBanned,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (type === 'admin:unban' || type === 'admin:unbanip') {
      const nextBanned = (lobby.bannedAccountIds || []).filter(
        (id) => id.toLowerCase() !== targetName,
      );
      await updateDoc(lobRef, { bannedAccountIds: nextBanned, updatedAt: serverTimestamp() });
      return;
    }

    if (type === 'admin:complexity') {
      await updateDoc(lobRef, {
        'settings.difficulty': payload.difficulty,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (type === 'admin:gamemode') {
      const gm = payload.gameMode as GameMode;
      const scope = payload.scope === 'all' ? 'all' : 'self';
      if (scope === 'all') {
        await updateDoc(lobRef, { gameMode: gm, updatedAt: serverTimestamp() });
      }
      const ev = {
        type: 'admin:force_gamemode',
        gameMode: gm,
        scope,
        by: selfPlayer.name,
        targetAccountId: scope === 'all' ? 'all' : selfPlayer.accountId,
      };
      this.emit(ev as MultiplayerServerEvent);
      if (scope === 'all') {
        this.broadcastRtc(ev);
        this.postLobbyEvent(lobby.id, ev);
      }
      return;
    }

    if (type === 'admin:give') {
      const itemId = payload.itemId as ItemId;
      const count = Number(payload.count) || 1;
      if (!ITEMS[itemId]) return;
      const scope = (payload.targetScope as 'me' | 'all' | 'player') || 'me';
      const target = scope === 'player' ? resolveTarget() : undefined;
      const targetAccountId =
        scope === 'all' ? 'all' : scope === 'player' ? target?.accountId : selfPlayer.accountId;
      if (!targetAccountId) return;
      const ev = {
        type: 'admin:give_item',
        itemId,
        count,
        by: selfPlayer.name,
        scope,
        targetAccountId,
      };
      if (targetAccountId === 'all' || targetAccountId === selfPlayer.accountId) {
        this.emit(ev as MultiplayerServerEvent);
      }
      if (targetAccountId !== selfPlayer.accountId) {
        this.broadcastRtc(ev);
        this.postLobbyEvent(lobby.id, ev);
      }
      return;
    }

    if (type === 'admin:damage') {
      const scope = (payload.targetScope as 'me' | 'all' | 'player') || 'me';
      const target = scope === 'player' ? resolveTarget() : undefined;
      const targetAccountId =
        scope === 'all' ? 'all' : scope === 'player' ? target?.accountId : selfPlayer.accountId;
      if (!targetAccountId) return;
      const ev = {
        type: 'admin:true_damage',
        amount: Number(payload.amount) || 1,
        by: selfPlayer.name,
        scope,
        targetAccountId,
      };
      if (targetAccountId === 'all' || targetAccountId === selfPlayer.accountId) {
        this.emit(ev as MultiplayerServerEvent);
      }
      if (targetAccountId !== selfPlayer.accountId) {
        this.broadcastRtc(ev);
        this.postLobbyEvent(lobby.id, ev);
      }
      return;
    }

    if (type === 'admin:kill') {
      const scope = String(payload.scope || '');
      const targetAccountId =
        scope === 'all'
          ? 'all'
          : lobby.players.find(
              (p) =>
                p.name.toLowerCase() === scope.toLowerCase() ||
                p.accountId.toLowerCase() === scope.toLowerCase(),
            )?.accountId;
      if (!targetAccountId) return;
      const ev = {
        type: 'admin:force_kill',
        by: selfPlayer.name,
        targetAccountId,
      };
      if (targetAccountId === 'all' || targetAccountId === selfPlayer.accountId) {
        this.emit(ev as MultiplayerServerEvent);
      }
      if (targetAccountId !== selfPlayer.accountId) {
        this.broadcastRtc(ev);
        this.postLobbyEvent(lobby.id, ev);
      }
    }
  }

  public async updateLobbySettings(patch: Partial<LobbySettings>): Promise<void> {
    if (!this.activeLobbyId || !this.currentLobbyDoc) return;
    if (this.currentLobbyDoc.hostAccountId !== this.accountId) return;
    const nextSettings: LobbySettings = {
      ...this.currentLobbyDoc.settings,
      ...patch,
    };
    await updateDoc(doc(db, 'wifiLobbies', this.activeLobbyId), {
      settings: nextSettings,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  public async leaveLobby(): Promise<void> {
    const lobbyId = this.activeLobbyId;
    const docData = this.currentLobbyDoc;
    this.teardownLobbySessionListeners();
    this.activeLobbyId = null;
    this.currentLobbyDoc = null;
    this.emit({ type: 'lobby:left' });
    void this.upsertOwnProfile(true);

    if (!lobbyId) return;
    try {
      const lobRef = doc(db, 'wifiLobbies', lobbyId);
      const snap = await getDoc(lobRef);
      if (snap.exists()) {
        const cur = snap.data() as WifiLobbyDoc;
        const remaining = (cur.players || []).filter((p) => p.accountId !== this.accountId);
        if (remaining.length === 0) {
          await deleteDoc(lobRef);
        } else {
          let nextHostId = cur.hostAccountId;
          let nextHostIdentity = cur.hostIdentityKey;
          let nextHostName = cur.hostName;
          let nextPlayers = remaining;
          let nextAdmins = cur.admins || [];
          if (cur.hostAccountId === this.accountId) {
            const promoted = remaining[0];
            nextHostId = promoted.accountId;
            nextHostIdentity = promoted.identityKey;
            nextHostName = promoted.name;
            nextAdmins = Array.from(new Set([...nextAdmins, promoted.accountId]));
            nextPlayers = remaining.map((p, i) =>
              i === 0 ? { ...p, isHost: true, isAdmin: true } : p,
            );
          }
          await updateDoc(lobRef, {
            hostAccountId: nextHostId,
            hostIdentityKey: nextHostIdentity,
            hostName: nextHostName,
            admins: nextAdmins,
            players: nextPlayers,
            updatedAt: serverTimestamp(),
          });
        }
      }
      void docData;
    } catch {
      // ignore cleanup error
    }
  }

  private startHostHeartbeat(lobbyId: string): void {
    if (this.hostHeartbeatTimer !== null) {
      window.clearInterval(this.hostHeartbeatTimer);
    }
    this.hostHeartbeatTimer = window.setInterval(() => {
      if (
        this.destroyed ||
        this.activeLobbyId !== lobbyId ||
        this.currentLobbyDoc?.hostAccountId !== this.accountId
      ) {
        return;
      }
      void updateDoc(doc(db, 'wifiLobbies', lobbyId), {
        expiresAt: Date.now() + LOBBY_TTL_MS,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }, HOST_HEARTBEAT_MS);
  }

  private teardownLobbySessionListeners(): void {
    if (this.hostHeartbeatTimer !== null) {
      window.clearInterval(this.hostHeartbeatTimer);
      this.hostHeartbeatTimer = null;
    }
    if (this.worldSnapshotFlushTimer !== null) {
      window.clearTimeout(this.worldSnapshotFlushTimer);
      this.worldSnapshotFlushTimer = null;
    }
    for (const u of this.lobbyUnsubs) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.lobbyUnsubs = [];
    for (const id of Array.from(this.peers.keys())) {
      this.closePeer(id);
    }
    this.remotePoses.clear();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.profileHeartbeatTimer !== null) {
      window.clearInterval(this.profileHeartbeatTimer);
      this.profileHeartbeatTimer = null;
    }
    this.teardownLobbySessionListeners();
    this.clearGlobalListeners();
    for (const u of this.chatUnsubs.values()) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.chatUnsubs.clear();
  }
}
