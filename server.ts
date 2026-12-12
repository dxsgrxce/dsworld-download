import express from 'express';
import fs from 'fs';
import http from 'http';
import https from 'https';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import JSZip from 'jszip';
import { WebSocketServer, WebSocket } from 'ws';
import { GAME_UPDATE_FEED, GAME_VERSION } from './src/game/version';
import { PYTHON_URSINA_SOURCE } from './src/game/pythonExport';
import { buildDownloadPortalHtml } from './serverDownloadPage';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD_BUILD = process.env.DSWORLD_PROD === 'true' || process.env.NODE_ENV === 'production';
const APP_VERSION = GAME_VERSION;
const APP_VERSION_SLUG = APP_VERSION.replace(/\s+/g, '-');

function extractHostname(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end >= 0 ? trimmed.slice(1, end) : trimmed;
  }
  const colonIdx = trimmed.indexOf(':');
  return colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  if (!hostname) return true;
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.local')
  ) {
    return true;
  }
  if (/^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^127\./.test(hostname)) {
    return true;
  }
  const m172 = /^172\.(\d{1,3})\./.exec(hostname);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function isRequestHttps(req: express.Request): boolean {
  if (req.secure) return true;
  const xfProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (xfProto === 'https') return true;
  const xfSsl = String(req.headers['x-forwarded-ssl'] || '')
    .trim()
    .toLowerCase();
  if (xfSsl === 'on' || xfSsl === 'true') return true;
  const cfVisitor = String(req.headers['cf-visitor'] || '');
  if (cfVisitor.includes('"https"')) return true;
  const forwarded = String(req.headers.forwarded || '').toLowerCase();
  if (forwarded.includes('proto=https')) return true;
  return false;
}

function loadStandaloneTlsCredentials(): { key: Buffer; cert: Buffer } | null {
  const rootDir = process.cwd();
  const keyPath = process.env.DSWORLD_TLS_KEY
    ? path.resolve(process.env.DSWORLD_TLS_KEY)
    : path.resolve(rootDir, 'certs', 'key.pem');
  const certPath = process.env.DSWORLD_TLS_CERT
    ? path.resolve(process.env.DSWORLD_TLS_CERT)
    : path.resolve(rootDir, 'certs', 'cert.pem');
  try {
    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      return {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
    }
  } catch {
    // ignore missing or unreadable cert files
  }
  return null;
}

const MULTIPLAYER_ARROW_COLORS = [
  '#ef4444', // 1. красный
  '#3b82f6', // 2. синий
  '#22c55e', // 3. зелёный
  '#eab308', // 4. жёлтый
  '#ec4899', // 5. розовый
  '#06b6d4', // 6. голубой
  '#84cc16', // 7. салатовый
  '#f97316', // 8. оранжевый
  '#a855f7', // 9. фиолетовый
  '#9ca3af', // 10. серый
] as const;

const VALID_DIFFICULTIES = new Set(['adventure', 'easy', 'normal', 'hardcore', 'nightmare']);
const VALID_GAME_MODES = new Set(['survival', 'creative']);

interface AccountRecord {
  identityKey: string;
  accountId: string; // #0000001
  numericId: number;
  displayName: string;
  email?: string;
  playtimeSeconds?: number;
  isPrivate?: boolean;
  appearance: Record<string, unknown>;
  friendIds: string[];
  createdAt: number;
  lastIp?: string;
}

interface DirectChatRecord {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

interface FriendRequestRecord {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  createdAt: number;
}

interface BanRecord {
  id: string;
  accountId?: string;
  identityKey?: string;
  name: string;
  nameLower: string;
  ip?: string;
  bannedBy: string;
  createdAt: number;
  expiresAt: number | null;
  kind: 'ban' | 'banip';
}

interface PersistedStore {
  nextAccountNumber: number;
  accountsByKey: Record<string, AccountRecord>;
  keyByAccountId: Record<string, string>;
  friendRequests: FriendRequestRecord[];
  directMessages: Record<string, DirectChatRecord[]>;
  accountBans: Record<string, BanRecord>;
  ipBans: Record<string, BanRecord>;
}

const STORE_PATH = path.resolve(process.cwd(), '.dsworld-lan-store.json');

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      return {
        nextAccountNumber:
          typeof parsed.nextAccountNumber === 'number' && parsed.nextAccountNumber >= 1
            ? Math.floor(parsed.nextAccountNumber)
            : 1,
        accountsByKey: parsed.accountsByKey && typeof parsed.accountsByKey === 'object' ? parsed.accountsByKey : {},
        keyByAccountId: parsed.keyByAccountId && typeof parsed.keyByAccountId === 'object' ? parsed.keyByAccountId : {},
        friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
        directMessages:
          parsed.directMessages && typeof parsed.directMessages === 'object' ? parsed.directMessages : {},
        accountBans: parsed.accountBans && typeof parsed.accountBans === 'object' ? parsed.accountBans : {},
        ipBans: parsed.ipBans && typeof parsed.ipBans === 'object' ? parsed.ipBans : {},
      };
    }
  } catch {
    // fallback to fresh store
  }
  return {
    nextAccountNumber: 1,
    accountsByKey: {},
    keyByAccountId: {},
    friendRequests: [],
    directMessages: {},
    accountBans: {},
    ipBans: {},
  };
}

let store: PersistedStore = loadStore();
let saveScheduled = false;

function persistStore(): void {
  if (saveScheduled) return;
  saveScheduled = true;
  setTimeout(() => {
    saveScheduled = false;
    try {
      fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
    } catch {
      // ignore disk write errors in read-only environments
    }
  }, 150);
}

function formatAccountId(num: number): string {
  const safe = Math.max(1, Math.floor(num));
  return `#${String(safe).padStart(7, '0')}`;
}

function normalizeAccountIdInput(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const digits = String(raw).trim().replace(/^#/, '').replace(/\D/g, '');
  if (!digits || digits.length > 9) return null;
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num) || num < 1) return null;
  return formatAccountId(num);
}

function sanitizeIdentityKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
  if (clean.length < 3 || clean.length > 128) return null;
  return clean;
}

function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Игрок';
  const clean = raw.trim().slice(0, 32);
  return clean || 'Игрок';
}

function sanitizeEmail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().slice(0, 120);
  if (!clean) return '';
  return clean;
}

function sanitizePlaytime(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100_000_000, Math.floor(n));
}

function sanitizeAppearance(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const strKeys = [
    'skinColor',
    'hairStyle',
    'hairColor',
    'eyeColor',
    'shirtColor',
    'pantsColor',
    'shoesColor',
    'hatStyle',
    'hatColor',
    'faceAccessory',
    'faceAccessoryColor',
    'capeStyle',
    'capeColor',
    'facialHairStyle',
  ];
  for (const k of strKeys) {
    if (typeof src[k] === 'string') {
      out[k] = String(src[k]).slice(0, 24);
    }
  }
  return out;
}

function normalizeIp(raw: unknown): string {
  if (typeof raw !== 'string') return '127.0.0.1';
  let ip = raw.trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip || '127.0.0.1';
}

function isLoopbackIp(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
}

function pruneExpiredBans(): boolean {
  const now = Date.now();
  let removed = false;
  for (const [k, ban] of Object.entries(store.accountBans)) {
    if (ban.expiresAt !== null && now >= ban.expiresAt) {
      delete store.accountBans[k];
      removed = true;
    }
  }
  for (const [k, ban] of Object.entries(store.ipBans)) {
    if (ban.expiresAt !== null && now >= ban.expiresAt) {
      delete store.ipBans[k];
      removed = true;
    }
  }
  if (removed) persistStore();
  return removed;
}

function findActiveAccountBan(accountId?: string | null, nameLower?: string | null): BanRecord | null {
  pruneExpiredBans();
  if (accountId && store.accountBans[accountId]) {
    return store.accountBans[accountId];
  }
  const qName = (nameLower || '').trim().toLowerCase();
  if (qName) {
    for (const ban of Object.values(store.accountBans)) {
      if (ban.nameLower && ban.nameLower === qName) {
        return ban;
      }
    }
  }
  return null;
}

function findActiveIpBan(ip: string, identityKey?: string | null, accountId?: string | null): BanRecord | null {
  pruneExpiredBans();
  const cleanIp = normalizeIp(ip);
  for (const ban of Object.values(store.ipBans)) {
    if (!ban.ip || ban.ip !== cleanIp) continue;
    if (isLoopbackIp(cleanIp)) {
      // On localhost, scope ban-by-IP to the banned client's identity/account so host testing stays accessible
      if ((identityKey && ban.identityKey === identityKey) || (accountId && ban.accountId === accountId)) {
        return ban;
      }
    } else {
      return ban;
    }
  }
  return null;
}

function formatBanExpiryText(expiresAt: number | null): string {
  if (expiresAt === null) return 'навсегда';
  const mins = Math.max(1, Math.ceil((expiresAt - Date.now()) / 60000));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const remM = mins % 60;
    return remM > 0 ? `на ${h} ч ${remM} м` : `на ${h} ч`;
  }
  return `на ${mins} мин`;
}

function parseDurationMs(raw?: unknown): { ok: boolean; ms: number | null } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { ok: true, ms: null };
  }
  const s = String(raw).trim().toLowerCase();
  const m = /^(\d{1,5})(h|m|ч|м)$/i.exec(s);
  if (!m) return { ok: false, ms: null };
  const val = parseInt(m[1], 10);
  if (!Number.isFinite(val) || val < 1) return { ok: false, ms: null };
  const unit = m[2].toLowerCase();
  const ms = unit === 'h' || unit === 'ч' ? val * 3600_000 : val * 60_000;
  const maxMs = 365 * 24 * 3600_000;
  if (ms > maxMs) return { ok: false, ms: null };
  return { ok: true, ms };
}

function generateUniqueRandomNumericAccountId(): number {
  for (let i = 0; i < 64; i++) {
    const cand = 1000000 + Math.floor(Math.random() * 8999999);
    if (!store.keyByAccountId[formatAccountId(cand)]) {
      return cand;
    }
  }
  let fallback = Math.max(1000000, store.nextAccountNumber);
  while (store.keyByAccountId[formatAccountId(fallback)]) {
    fallback += 1;
  }
  return fallback;
}

function ensureAccount(
  identityKey: string,
  displayName?: string,
  appearance?: Record<string, unknown>,
  preferredNumericHint?: number,
  ip?: string,
  email?: string,
  playtimeSeconds?: number,
  isPrivate?: boolean,
): AccountRecord {
  const existing = store.accountsByKey[identityKey];
  if (existing) {
    let changed = false;
    if (existing.accountId === '#0000001') {
      const oldAccId = existing.accountId;
      const newNum = generateUniqueRandomNumericAccountId();
      const newAccId = formatAccountId(newNum);
      if (store.keyByAccountId[oldAccId] === identityKey) {
        delete store.keyByAccountId[oldAccId];
      }
      existing.numericId = newNum;
      existing.accountId = newAccId;
      store.keyByAccountId[newAccId] = identityKey;
      changed = true;
    }
    if (displayName && displayName !== existing.displayName) {
      existing.displayName = displayName;
      changed = true;
    }
    if (appearance && Object.keys(appearance).length > 0) {
      existing.appearance = appearance;
      changed = true;
    }
    if (typeof email === 'string' && email !== (existing.email ?? '')) {
      existing.email = email;
      changed = true;
    }
    if (typeof playtimeSeconds === 'number' && playtimeSeconds > (existing.playtimeSeconds ?? 0)) {
      existing.playtimeSeconds = sanitizePlaytime(playtimeSeconds);
      changed = true;
    }
    if (typeof isPrivate === 'boolean' && isPrivate !== Boolean(existing.isPrivate)) {
      existing.isPrivate = isPrivate;
      changed = true;
    }
    if (ip && ip !== existing.lastIp) {
      existing.lastIp = ip;
      changed = true;
    }
    if (changed) persistStore();
    return existing;
  }

  let numericId: number;
  if (
    typeof preferredNumericHint === 'number' &&
    preferredNumericHint >= 1000000 &&
    preferredNumericHint <= 9999999 &&
    !store.keyByAccountId[formatAccountId(preferredNumericHint)]
  ) {
    numericId = Math.floor(preferredNumericHint);
  } else {
    numericId = generateUniqueRandomNumericAccountId();
  }
  store.nextAccountNumber = Math.max(store.nextAccountNumber, numericId + 1);

  const accountId = formatAccountId(numericId);
  const rec: AccountRecord = {
    identityKey,
    accountId,
    numericId,
    displayName: displayName || 'Игрок',
    email: typeof email === 'string' ? email : '',
    playtimeSeconds: typeof playtimeSeconds === 'number' ? sanitizePlaytime(playtimeSeconds) : 0,
    isPrivate: Boolean(isPrivate),
    appearance: appearance || {},
    friendIds: [],
    createdAt: Date.now(),
    lastIp: ip,
  };
  store.accountsByKey[identityKey] = rec;
  store.keyByAccountId[accountId] = identityKey;
  persistStore();
  return rec;
}

interface LobbySettings {
  maxPlayers: number;
  friendlyFire: boolean;
  difficulty: 'adventure' | 'easy' | 'normal' | 'hardcore' | 'nightmare';
  adminCommandsEnabled: boolean;
  trackersEnabled: boolean;
}

interface ConnectedPlayer {
  ws: WebSocket;
  accountId: string;
  identityKey: string;
  ip: string;
  name: string;
  lobbyId: string | null;
  colorIndex: number;
  colorHex: string;
  isHost: boolean;
  isAdmin: boolean;
  appearance: Record<string, unknown>;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  swingAnim: number;
  hp: number;
  maxHp: number;
  isDead: boolean;
  heldItemId: string | null;
  offhandItemId: string | null;
  armor: Record<string, string | null>;
  lastUpdateMs: number;
}

interface ServerLobby {
  id: string;
  name: string;
  worldName: string;
  seed: number;
  gameMode: 'survival' | 'creative';
  hostAccountId: string;
  hostName: string;
  settings: LobbySettings;
  assignedColorsByAccountId: Map<string, number>;
  admins: Set<string>; // accountIds
  players: Map<string, ConnectedPlayer>; // accountId -> player
  modifiedBlocks: Map<string, number>; // "x,y,z" -> blockId
  buildings: Map<string, Record<string, unknown>>;
  buildingTorches: Map<string, Record<string, unknown>>;
  stations: Map<string, Record<string, unknown>>;
  chests: Map<string, Record<string, unknown>>;
  furnaces: Map<string, Record<string, unknown>>;
  grinders: Map<string, Record<string, unknown>>;
  totems: Map<string, Record<string, unknown>>;
  signs: Map<string, Record<string, unknown>>;
  scarecrows: Map<string, Record<string, unknown>>;
  cycleSeconds: number;
  isRaining: boolean;
  createdAt: number;
}

const clientsByWs = new Map<WebSocket, ConnectedPlayer>();
const onlineByAccountId = new Map<string, ConnectedPlayer>();
const lobbies = new Map<string, ServerLobby>();

function generateLobbyCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return lobbies.has(code) ? generateLobbyCode() : code;
}

function sendWs(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastLobby(lobby: ServerLobby, payload: unknown, exceptAccountId?: string): void {
  const raw = JSON.stringify(payload);
  for (const p of lobby.players.values()) {
    if (exceptAccountId && p.accountId === exceptAccountId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function serializeLobbySummary(lobby: ServerLobby) {
  return {
    id: lobby.id,
    name: lobby.name,
    worldName: lobby.worldName,
    seed: lobby.seed,
    gameMode: lobby.gameMode,
    hostAccountId: lobby.hostAccountId,
    hostName: lobby.hostName,
    playerCount: lobby.players.size,
    settings: { ...lobby.settings },
    players: Array.from(lobby.players.values()).map((p) => ({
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

function serializeRemotePlayer(p: ConnectedPlayer) {
  return {
    accountId: p.accountId,
    name: p.name,
    colorIndex: p.colorIndex,
    colorHex: p.colorHex,
    isHost: p.isHost,
    isAdmin: p.isAdmin,
    online: true,
    appearance: p.appearance,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
    crouch: p.crouch,
    swingAnim: p.swingAnim,
    hp: p.hp,
    maxHp: p.maxHp,
    isDead: p.isDead,
    heldItemId: p.heldItemId,
    offhandItemId: p.offhandItemId,
    armor: p.armor,
    lastUpdateMs: p.lastUpdateMs,
  };
}

function broadcastLobbiesList(): void {
  const list = Array.from(lobbies.values()).map(serializeLobbySummary);
  const raw = JSON.stringify({ type: 'lobby:list', lobbies: list });
  for (const c of clientsByWs.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function findAccountById(accountId: string): AccountRecord | null {
  const key = store.keyByAccountId[accountId];
  return key ? store.accountsByKey[key] ?? null : null;
}

function buildFriendsForAccount(acc: AccountRecord) {
  return acc.friendIds
    .map((fid) => {
      const fRec = findAccountById(fid);
      if (!fRec) return null;
      const live = onlineByAccountId.get(fid);
      const liveLobby = live?.lobbyId ? lobbies.get(live.lobbyId) : null;
      return {
        accountId: fRec.accountId,
        displayName: live?.name || fRec.displayName,
        online: Boolean(live),
        lobbyId: liveLobby?.id ?? null,
        lobbyName: liveLobby?.name ?? null,
        appearance: live?.appearance && Object.keys(live.appearance).length > 0 ? live.appearance : fRec.appearance ?? {},
      };
    })
    .filter(Boolean);
}

function serializeFriendRequest(req: FriendRequestRecord) {
  const fromRec = findAccountById(req.fromAccountId);
  const toRec = findAccountById(req.toAccountId);
  const fromLive = onlineByAccountId.get(req.fromAccountId);
  const toLive = onlineByAccountId.get(req.toAccountId);
  return {
    id: req.id,
    fromAccountId: req.fromAccountId,
    fromDisplayName: fromLive?.name || fromRec?.displayName || req.fromAccountId,
    fromAppearance:
      fromLive?.appearance && Object.keys(fromLive.appearance).length > 0
        ? fromLive.appearance
        : fromRec?.appearance ?? {},
    toAccountId: req.toAccountId,
    toDisplayName: toLive?.name || toRec?.displayName || req.toAccountId,
    toAppearance:
      toLive?.appearance && Object.keys(toLive.appearance).length > 0 ? toLive.appearance : toRec?.appearance ?? {},
    createdAt: req.createdAt,
  };
}

function buildFriendRequestsForAccount(accountId: string) {
  const incoming = store.friendRequests
    .filter((r) => r.toAccountId === accountId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(serializeFriendRequest);
  const outgoing = store.friendRequests
    .filter((r) => r.fromAccountId === accountId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(serializeFriendRequest);
  return { incoming, outgoing };
}

function sendFriendRequestsToOnlineAccount(accountId: string): void {
  const live = onlineByAccountId.get(accountId);
  if (!live) return;
  const { incoming, outgoing } = buildFriendRequestsForAccount(accountId);
  sendWs(live.ws, {
    type: 'friends:requests',
    incoming,
    outgoing,
  });
}

function notifyFriendUpdatesFor(accountId: string): void {
  for (const c of onlineByAccountId.values()) {
    const rec = store.accountsByKey[c.identityKey];
    if (rec && rec.friendIds.includes(accountId)) {
      sendWs(c.ws, {
        type: 'friends:list',
        friends: buildFriendsForAccount(rec),
      });
    }
  }
}

function getDirectChatPairKey(accountIdA: string, accountIdB: string): string {
  return accountIdA <= accountIdB ? `${accountIdA}_${accountIdB}` : `${accountIdB}_${accountIdA}`;
}

function areMutualFriends(accA: AccountRecord, accB: AccountRecord): boolean {
  return accA.friendIds.includes(accB.accountId) && accB.friendIds.includes(accA.accountId);
}

function getDirectChatMessagesForPair(accountIdA: string, accountIdB: string): DirectChatRecord[] {
  const key = getDirectChatPairKey(accountIdA, accountIdB);
  const list = store.directMessages[key];
  return Array.isArray(list) ? list : [];
}

function appendDirectChatMessage(
  sender: AccountRecord,
  recipient: AccountRecord,
  rawText: unknown,
): { ok: true; message: DirectChatRecord } | { ok: false; status: number; error: string } {
  if (sender.accountId === recipient.accountId) {
    return { ok: false, status: 400, error: 'Нельзя отправлять личные сообщения самому себе.' };
  }
  if (!areMutualFriends(sender, recipient)) {
    return { ok: false, status: 403, error: 'Личный чат доступен только для друзей.' };
  }
  const cleanText = typeof rawText === 'string' ? rawText.trim().slice(0, 400) : '';
  if (!cleanText) {
    return { ok: false, status: 400, error: 'Сообщение не может быть пустым.' };
  }
  const msgRecord: DirectChatRecord = {
    id: `dm_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    fromAccountId: sender.accountId,
    toAccountId: recipient.accountId,
    senderName: onlineByAccountId.get(sender.accountId)?.name || sender.displayName,
    text: cleanText,
    timestamp: Date.now(),
  };
  const key = getDirectChatPairKey(sender.accountId, recipient.accountId);
  const existing = Array.isArray(store.directMessages[key]) ? store.directMessages[key] : [];
  store.directMessages[key] = [...existing.slice(-199), msgRecord];
  persistStore();

  const senderLive = onlineByAccountId.get(sender.accountId);
  if (senderLive) {
    sendWs(senderLive.ws, {
      type: 'friends:chat_message',
      friendAccountId: recipient.accountId,
      message: msgRecord,
    });
  }
  const recipientLive = onlineByAccountId.get(recipient.accountId);
  if (recipientLive) {
    sendWs(recipientLive.ws, {
      type: 'friends:chat_message',
      friendAccountId: sender.accountId,
      message: msgRecord,
    });
    sendWs(recipientLive.ws, {
      type: 'toast',
      title: `Сообщение от ${msgRecord.senderName}`,
      detail: cleanText.slice(0, 72),
      kind: 'info',
    });
  }
  return { ok: true, message: msgRecord };
}

function assignPlayerLobbyColor(lobby: ServerLobby, accountId: string): { colorIndex: number; colorHex: string } {
  const existing = lobby.assignedColorsByAccountId.get(accountId);
  if (typeof existing === 'number' && existing >= 0 && existing < MULTIPLAYER_ARROW_COLORS.length) {
    return { colorIndex: existing, colorHex: MULTIPLAYER_ARROW_COLORS[existing] };
  }
  const used = new Set(lobby.assignedColorsByAccountId.values());
  let chosen = 0;
  for (let i = 0; i < MULTIPLAYER_ARROW_COLORS.length; i++) {
    if (!used.has(i)) {
      chosen = i;
      break;
    }
  }
  lobby.assignedColorsByAccountId.set(accountId, chosen);
  return { colorIndex: chosen, colorHex: MULTIPLAYER_ARROW_COLORS[chosen] };
}

function leaveCurrentLobby(player: ConnectedPlayer): void {
  if (!player.lobbyId) return;
  const lobby = lobbies.get(player.lobbyId);
  player.lobbyId = null;
  player.isHost = false;
  player.isAdmin = false;
  if (!lobby) return;

  lobby.players.delete(player.accountId);
  if (lobby.players.size === 0) {
    lobbies.delete(lobby.id);
  } else {
    if (lobby.hostAccountId === player.accountId) {
      const nextHost = lobby.players.values().next().value as ConnectedPlayer | undefined;
      if (nextHost) {
        lobby.hostAccountId = nextHost.accountId;
        lobby.hostName = nextHost.name;
        nextHost.isHost = true;
        nextHost.isAdmin = true;
        lobby.admins.add(nextHost.accountId);
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `${nextHost.name} стал новым хостом лобби.`,
          kind: 'system',
          timestamp: Date.now(),
        });
      }
    }
    broadcastLobby(lobby, {
      type: 'lobby:player_left',
      accountId: player.accountId,
      name: player.name,
      lobby: serializeLobbySummary(lobby),
    });
  }
  broadcastLobbiesList();
  notifyFriendUpdatesFor(player.accountId);
}

function buildWorldSyncPayload(lobby: ServerLobby) {
  const modifiedBlocks: number[] = [];
  for (const [key, blockId] of lobby.modifiedBlocks.entries()) {
    const parts = key.split(',');
    if (parts.length !== 3) continue;
    modifiedBlocks.push(Number(parts[0]), Number(parts[1]), Number(parts[2]), blockId);
  }
  return {
    modifiedBlocks,
    buildings: Array.from(lobby.buildings.values()),
    buildingTorches: Array.from(lobby.buildingTorches.values()),
    stations: Array.from(lobby.stations.values()),
    chests: Array.from(lobby.chests.values()),
    furnaces: Array.from(lobby.furnaces.values()),
    grinders: Array.from(lobby.grinders.values()),
    totems: Array.from(lobby.totems.values()),
    signs: Array.from(lobby.signs.values()),
    scarecrows: Array.from(lobby.scarecrows.values()),
    cycleSeconds: lobby.cycleSeconds,
    isRaining: lobby.isRaining,
  };
}

function getLanAddresses(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(ifaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return Array.from(new Set(ips));
}

function collectFilesRecursively(rootDir: string, currentDir: string, out: string[]): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.resolve(currentDir, entry.name);
    if (!fullPath.startsWith(rootDir + path.sep) && fullPath !== rootDir) continue;
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      collectFilesRecursively(rootDir, fullPath, out);
    } else if (entry.isFile()) {
      out.push(fullPath);
    }
  }
}

function addProjectSourceToZip(zip: JSZip, rootDir: string, prefix = ''): void {
  const normPrefix = prefix ? (prefix.endsWith('/') ? prefix : `${prefix}/`) : '';
  const rootAllowlist = [
    'index.html',
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'eslint.config.js',
    'metadata.json',
    'firebase-applet-config.json',
    'firebase-blueprint.json',
    'firestore.rules',
    'server.ts',
    'serverDownloadPage.ts',
    'server.js',
    '.nvmrc',
    '.env.example',
  ];
  for (const fileName of rootAllowlist) {
    const abs = path.resolve(rootDir, fileName);
    if (abs.startsWith(rootDir + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      zip.file(`${normPrefix}${fileName}`, fs.readFileSync(abs));
    }
  }

  for (const dirName of ['src', 'public']) {
    const absDir = path.resolve(rootDir, dirName);
    if (fs.existsSync(absDir) && fs.statSync(absDir).isDirectory()) {
      const dirFiles: string[] = [];
      collectFilesRecursively(absDir, absDir, dirFiles);
      for (const filePath of dirFiles) {
        const rel = path.relative(rootDir, filePath).split(path.sep).join('/');
        zip.file(`${normPrefix}${rel}`, fs.readFileSync(filePath));
      }
    }
  }

  const workflowPath = path.resolve(rootDir, '.github', 'workflows', 'build-mobile.yml');
  if (fs.existsSync(workflowPath) && fs.statSync(workflowPath).isFile()) {
    zip.file(`${normPrefix}.github/workflows/build-mobile.yml`, fs.readFileSync(workflowPath));
  }
}

async function startServer(): Promise<void> {
  const tlsCredentials = loadStandaloneTlsCredentials();
  const isTlsEnabled = tlsCredentials !== null;

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  // Enforce HTTPS on public hosts, HSTS/CSP encryption headers, and zero-cookie delivery
  app.use((req, res, next) => {
    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = ((name: string, value: number | string | readonly string[]) => {
      if (name.toLowerCase() === 'set-cookie') {
        // Drop Set-Cookie headers so browser/iOS cookie blockers never block DSWorld pages or downloads
        return res;
      }
      return origSetHeader(name, value);
    }) as typeof res.setHeader;

    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
      .split(',')[0]
      .trim();
    const safeHost = /^[a-zA-Z0-9.:\-[\]]+$/.test(rawHost) ? rawHost : '';
    const hostname = extractHostname(safeHost);
    const isLocalHost = isPrivateOrLocalHostname(hostname);
    const isHttps = isTlsEnabled || isRequestHttps(req);

    // Redirect plain HTTP requests on public domains (e.g. *.run.app) to HTTPS immediately
    if (!isLocalHost && !isHttps && safeHost && (req.method === 'GET' || req.method === 'HEAD')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.redirect(301, `https://${safeHost}${req.originalUrl || '/'}`);
      return;
    }

    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    res.setHeader('Permissions-Policy', 'fullscreen=*, gamepad=*');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (isHttps || !isLocalHost) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('Content-Security-Policy', 'upgrade-insecure-requests');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/ios-health', (req, res) => {
    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
    const isHttps = isTlsEnabled || isRequestHttps(req) || !isPrivateOrLocalHostname(extractHostname(rawHost));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      version: APP_VERSION,
      iosCompatible: true,
      zeroCookie: true,
      httpsEnforced: isHttps,
    });
  });

  // Standalone Zero-Cookie Multi-Platform Download Website
  app.get(['/download', '/download/', '/downloads', '/downloads/', '/download.html'], (_req, res) => {
    res.removeHeader('Set-Cookie');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(buildDownloadPortalHtml(APP_VERSION, GAME_UPDATE_FEED[0]));
  });

  app.get('/api/download-python', (_req, res) => {
    res.removeHeader('Set-Cookie');
    res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="dsworld-${APP_VERSION_SLUG}.py"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(PYTHON_URSINA_SOURCE);
  });

  app.get('/api/download-site', async (req, res) => {
    try {
      const rootDir = process.cwd();
      const distDir = path.resolve(rootDir, 'dist');
      const zip = new JSZip();
      const liveRootUrl = resolveSafeOriginUrl(req, '/').replace(/\/+$/, '');

      const rewriteStaticRelativePaths = (raw: string, ext: string): string => {
        if (ext === '.html') {
          return raw
            .replace(/(href|src)="\/(assets\/|favicon-64x64\.png|icon\.svg|apple-touch-icon\.png|pwa-|manifest\.webmanifest)/g, '$1="./$2');
        }
        if (ext === '.webmanifest') {
          return raw
            .replace(/"start_url":"\/"/g, '"start_url":"./"')
            .replace(/"scope":"\/"/g, '"scope":"./"')
            .replace(/"id":"\/"/g, '"id":"./"')
            .replace(/"src":"\/(pwa-|icon\.svg|apple-touch-icon\.png|favicon-64x64\.png)/g, '"src":"./$1');
        }
        return raw;
      };

      // 1. Ready-to-host static website build (GitHub Pages / Cloudflare Pages / Netlify / Nginx)
      if (fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'))) {
        const distFiles: string[] = [];
        collectFilesRecursively(distDir, distDir, distFiles);
        for (const filePath of distFiles) {
          const rel = path.relative(distDir, filePath).split(path.sep).join('/');
          const ext = path.extname(rel).toLowerCase();
          if (ext === '.html' || ext === '.webmanifest') {
            const rewritten = rewriteStaticRelativePaths(fs.readFileSync(filePath, 'utf8'), ext);
            zip.file(`static-site/${rel}`, rewritten);
            if (rel === 'index.html') {
              zip.file('static-site/404.html', rewritten);
            }
          } else {
            zip.file(`static-site/${rel}`, fs.readFileSync(filePath));
          }
        }
      }
      zip.file('static-site/.nojekyll', '');
      zip.file(
        'static-site/download.html',
        buildDownloadPortalHtml(APP_VERSION, GAME_UPDATE_FEED[0], {
          isStaticExport: true,
          apiBaseUrl: liveRootUrl,
        }),
      );
      zip.file(`static-site/downloads/dsworld-${APP_VERSION_SLUG}.py`, PYTHON_URSINA_SOURCE);
      zip.file(
        'static-site/downloads/DSWorld-iOS.mobileconfig',
        buildIosWebClipMobileConfig(`${liveRootUrl}/`),
      );

      // 2. Full-stack project source files (allowlisted; excludes .env, local store, certs, node_modules)
      addProjectSourceToZip(zip, rootDir, 'source/');

      zip.file(
        'source/.github/workflows/deploy-pages.yml',
        [
          'name: Deploy DSWorld to GitHub Pages',
          'on:',
          '  push:',
          '    branches: [main, master]',
          '  workflow_dispatch:',
          'permissions:',
          '  contents: read',
          '  pages: write',
          '  id-token: write',
          'jobs:',
          '  build:',
          '    runs-on: ubuntu-latest',
          '    steps:',
          '      - uses: actions/checkout@v4',
          '      - uses: actions/setup-node@v4',
          '        with: { node-version: "20" }',
          '      - run: npm install --legacy-peer-deps',
          '      - run: npx vite build --base=./',
          '      - run: cp dist/index.html dist/404.html && touch dist/.nojekyll',
          '      - uses: actions/upload-pages-artifact@v3',
          '        with: { path: dist }',
          '  deploy:',
          '    needs: build',
          '    runs-on: ubuntu-latest',
          '    environment:',
          '      name: github-pages',
          '      url: ${{ steps.deployment.outputs.page_url }}',
          '    steps:',
          '      - id: deployment',
          '        uses: actions/deploy-pages@v4',
        ].join('\n'),
      );

      zip.file(
        'README-SITE.txt',
        [
          `DSWorld ${APP_VERSION} — Файлы сайта для GitHub Pages и хостинга`,
          '==============================================================',
          '',
          'Способ А (самый быстрый — без сборки, через GitHub Pages):',
          '1. Загрузите ВСЁ содержимое папки static-site/ в корень нового репозитория GitHub',
          '   (включая .nojekyll, index.html, download.html, 404.html, manifest.webmanifest и папки assets/, downloads/).',
          '2. Откройте в репозитории: Settings -> Pages -> Build and deployment:',
          '   - Source: Deploy from a branch',
          '   - Branch: main -> / (root) -> Save',
          '3. Через 1-2 минуты сайт откроется по HTTPS-адресу https://<ваш-ник>.github.io/<репозиторий>/',
          '   - Сама игра: https://<ваш-ник>.github.io/<репозиторий>/',
          '   - Сайт загрузки: https://<ваш-ник>.github.io/<репозиторий>/download.html',
          '',
          'Способ Б (если загружаете папку source/ для автосборки):',
          '1. Загрузите содержимое папки source/ в корень репозитория (включая .github/workflows/deploy-pages.yml).',
          '2. В настройках репозитория: Settings -> Pages -> Source: GitHub Actions.',
          '3. При каждом обновлении файлов GitHub сам соберёт и опубликует сайт.',
        ].join('\r\n'),
      );

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.removeHeader('Set-Cookie');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="DSWorld-${APP_VERSION_SLUG}-Site-Files.zip"`,
      );
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Site archive error' });
    }
  });

  app.get('/api/lan-info', (_req, res) => {
    const addresses = getLanAddresses();
    const proto = isTlsEnabled ? 'https' : 'http';
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      port: PORT,
      protocol: proto,
      httpsEnabled: isTlsEnabled,
      addresses,
      urls: addresses.map((ip) => `${proto}://${ip}:${PORT}`),
      lobbyCount: lobbies.size,
      version: APP_VERSION,
    });
  });

  app.post('/api/accounts/ensure', (req, res) => {
    const reqIp = normalizeIp(req.socket.remoteAddress);
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    if (!identityKey) {
      res.status(400).json({ error: 'Invalid identityKey' });
      return;
    }
    const existingAcc = store.accountsByKey[identityKey];
    const displayName = sanitizeDisplayName(req.body?.displayName ?? existingAcc?.displayName);
    const ipBan = findActiveIpBan(reqIp, identityKey, existingAcc?.accountId ?? null);
    if (ipBan) {
      res.status(403).json({
        error: `Ваш IP заблокирован в сетевой игре (${formatBanExpiryText(ipBan.expiresAt)}).`,
        kind: 'banip',
        expiresAt: ipBan.expiresAt,
      });
      return;
    }
    const accBan = findActiveAccountBan(existingAcc?.accountId ?? null, displayName.toLowerCase());
    if (accBan) {
      res.status(403).json({
        error: `Аккаунт заблокирован (${formatBanExpiryText(accBan.expiresAt)}).`,
        kind: 'ban',
        expiresAt: accBan.expiresAt,
      });
      return;
    }
    const appearance = sanitizeAppearance(req.body?.appearance);
    const email = sanitizeEmail(req.body?.email);
    const playtimeSeconds =
      req.body?.playtimeSeconds !== undefined ? sanitizePlaytime(req.body.playtimeSeconds) : undefined;
    const isPrivate =
      typeof req.body?.isPrivate === 'boolean'
        ? req.body.isPrivate
        : typeof req.body?.isPrivateAccount === 'boolean'
          ? req.body.isPrivateAccount
          : undefined;
    const acc = ensureAccount(
      identityKey,
      displayName,
      appearance,
      undefined,
      reqIp,
      email,
      playtimeSeconds,
      isPrivate,
    );
    const reqs = buildFriendRequestsForAccount(acc.accountId);
    res.json({
      accountId: acc.accountId,
      displayName: acc.displayName,
      email: acc.email ?? '',
      playtimeSeconds: acc.playtimeSeconds ?? 0,
      isPrivateAccount: Boolean(acc.isPrivate),
      friends: buildFriendsForAccount(acc),
      incomingRequests: reqs.incoming,
      outgoingRequests: reqs.outgoing,
      serverVersion: APP_VERSION,
    });
  });

  app.post('/api/accounts/profile', (req, res) => {
    const reqIp = normalizeIp(req.socket.remoteAddress);
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    if (!identityKey) {
      res.status(400).json({ error: 'Invalid identityKey' });
      return;
    }
    const acc =
      store.accountsByKey[identityKey] ??
      ensureAccount(identityKey, sanitizeDisplayName(req.body?.displayName), sanitizeAppearance(req.body?.appearance), undefined, reqIp);

    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      acc.displayName = sanitizeDisplayName(req.body.displayName);
    }
    if (typeof req.body?.email === 'string') {
      acc.email = sanitizeEmail(req.body.email) ?? '';
    }
    if (typeof req.body?.isPrivate === 'boolean') {
      acc.isPrivate = req.body.isPrivate;
    } else if (typeof req.body?.isPrivateAccount === 'boolean') {
      acc.isPrivate = req.body.isPrivateAccount;
    }
    if (req.body?.appearance && typeof req.body.appearance === 'object') {
      acc.appearance = sanitizeAppearance(req.body.appearance);
    }
    if (typeof req.body?.playtimeDelta === 'number' && Number.isFinite(req.body.playtimeDelta) && req.body.playtimeDelta > 0) {
      acc.playtimeSeconds = Math.min(100_000_000, (acc.playtimeSeconds ?? 0) + Math.min(3600, Math.floor(req.body.playtimeDelta)));
    } else if (typeof req.body?.playtimeSeconds === 'number') {
      acc.playtimeSeconds = Math.max(acc.playtimeSeconds ?? 0, sanitizePlaytime(req.body.playtimeSeconds));
    }
    persistStore();

    const live = onlineByAccountId.get(acc.accountId);
    if (live) {
      live.name = acc.displayName;
      live.appearance = acc.appearance;
      if (live.lobbyId) {
        const lobby = lobbies.get(live.lobbyId);
        if (lobby) {
          broadcastLobby(lobby, {
            type: 'lobby:player_updated',
            player: serializeRemotePlayer(live),
            lobby: serializeLobbySummary(lobby),
          });
        }
      }
      sendWs(live.ws, {
        type: 'account:stats',
        playtimeSeconds: acc.playtimeSeconds ?? 0,
        displayName: acc.displayName,
        email: acc.email ?? '',
        isPrivateAccount: Boolean(acc.isPrivate),
      });
    }
    notifyFriendUpdatesFor(acc.accountId);
    res.json({
      ok: true,
      accountId: acc.accountId,
      displayName: acc.displayName,
      email: acc.email ?? '',
      playtimeSeconds: acc.playtimeSeconds ?? 0,
      isPrivateAccount: Boolean(acc.isPrivate),
      appearance: acc.appearance,
      friends: buildFriendsForAccount(acc),
    });
  });

  app.get('/api/friends/list', (req, res) => {
    const identityKey = sanitizeIdentityKey(req.query.identityKey);
    if (!identityKey) {
      res.status(400).json({ error: 'Invalid identityKey' });
      return;
    }
    const acc = store.accountsByKey[identityKey];
    if (!acc) {
      res.json({ friends: [], incomingRequests: [], outgoingRequests: [] });
      return;
    }
    const reqs = buildFriendRequestsForAccount(acc.accountId);
    res.json({
      friends: buildFriendsForAccount(acc),
      incomingRequests: reqs.incoming,
      outgoingRequests: reqs.outgoing,
    });
  });

  app.get('/api/friends/search', (req, res) => {
    const identityKey = sanitizeIdentityKey(req.query.identityKey);
    const targetAccountId = normalizeAccountIdInput(req.query.query ?? req.query.targetAccountId);
    if (!identityKey) {
      res.status(400).json({ error: 'Invalid identityKey' });
      return;
    }
    if (!targetAccountId) {
      res.status(400).json({ error: 'Введите корректный ID игрока (например #1234567).' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    const target = findAccountById(targetAccountId);
    if (!target) {
      res.json({ result: null });
      return;
    }
    const isSelf = Boolean(me && me.accountId === target.accountId);
    const isFriend = Boolean(me && me.friendIds.includes(target.accountId));
    if (target.isPrivate && !isSelf && !isFriend) {
      res.json({ result: null });
      return;
    }
    const live = onlineByAccountId.get(target.accountId);
    const pendingOutgoing = Boolean(
      me && store.friendRequests.some((r) => r.fromAccountId === me.accountId && r.toAccountId === target.accountId),
    );
    const pendingIncoming = Boolean(
      me && store.friendRequests.some((r) => r.fromAccountId === target.accountId && r.toAccountId === me.accountId),
    );
    res.json({
      result: {
        accountId: target.accountId,
        displayName: live?.name || target.displayName,
        online: Boolean(live),
        appearance: live?.appearance && Object.keys(live.appearance).length > 0 ? live.appearance : target.appearance ?? {},
        isFriend,
        pendingOutgoing,
        pendingIncoming,
      },
    });
  });

  const handleFriendRequestEndpoint = (req: express.Request, res: express.Response) => {
    const reqIp = normalizeIp(req.socket.remoteAddress);
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    const targetAccountId = normalizeAccountIdInput(req.body?.targetAccountId);
    if (!identityKey || !targetAccountId) {
      res.status(400).json({ error: 'Укажите корректный ID игрока (например #1234567).' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    if (findActiveIpBan(reqIp, identityKey, me?.accountId ?? null)) {
      res.status(403).json({ error: 'Ваш IP заблокирован в сетевой игре.' });
      return;
    }
    if (!me) {
      res.status(404).json({ error: 'Ваш аккаунт ещё не инициализирован.' });
      return;
    }
    if (me.accountId === targetAccountId) {
      res.status(400).json({ error: 'Нельзя добавить самого себя в друзья.' });
      return;
    }
    const target = findAccountById(targetAccountId);
    if (!target || (target.isPrivate && !me.friendIds.includes(target.accountId))) {
      res.status(404).json({ error: `Игрок с ID ${targetAccountId} не найден или скрыт настройками приватности.` });
      return;
    }
    if (me.friendIds.includes(targetAccountId)) {
      const reqs = buildFriendRequestsForAccount(me.accountId);
      res.json({
        status: 'accepted',
        friends: buildFriendsForAccount(me),
        incomingRequests: reqs.incoming,
        outgoingRequests: reqs.outgoing,
        target: {
          accountId: target.accountId,
          displayName: target.displayName,
          appearance: target.appearance ?? {},
        },
      });
      return;
    }

    // If the target already sent us a request, accept mutually right away
    const reverseReq = store.friendRequests.find(
      (r) => r.fromAccountId === target.accountId && r.toAccountId === me.accountId,
    );
    if (reverseReq) {
      if (!me.friendIds.includes(target.accountId)) me.friendIds.push(target.accountId);
      if (!target.friendIds.includes(me.accountId)) target.friendIds.push(me.accountId);
      store.friendRequests = store.friendRequests.filter(
        (r) =>
          !(
            (r.fromAccountId === me.accountId && r.toAccountId === target.accountId) ||
            (r.fromAccountId === target.accountId && r.toAccountId === me.accountId)
          ),
      );
      persistStore();

      const targetLive = onlineByAccountId.get(target.accountId);
      if (targetLive) {
        sendWs(targetLive.ws, {
          type: 'friends:list',
          friends: buildFriendsForAccount(target),
        });
        sendFriendRequestsToOnlineAccount(target.accountId);
        sendWs(targetLive.ws, {
          type: 'toast',
          title: 'Новый друг',
          detail: `${me.displayName} (${me.accountId}) теперь в списке друзей`,
          kind: 'info',
        });
      }
      sendFriendRequestsToOnlineAccount(me.accountId);
      const reqs = buildFriendRequestsForAccount(me.accountId);
      res.json({
        status: 'accepted',
        friends: buildFriendsForAccount(me),
        incomingRequests: reqs.incoming,
        outgoingRequests: reqs.outgoing,
        target: {
          accountId: target.accountId,
          displayName: target.displayName,
          appearance: target.appearance ?? {},
        },
      });
      return;
    }

    const alreadyPending = store.friendRequests.find(
      (r) => r.fromAccountId === me.accountId && r.toAccountId === target.accountId,
    );
    if (alreadyPending) {
      const reqs = buildFriendRequestsForAccount(me.accountId);
      res.json({
        status: 'pending',
        friends: buildFriendsForAccount(me),
        incomingRequests: reqs.incoming,
        outgoingRequests: reqs.outgoing,
        target: {
          accountId: target.accountId,
          displayName: target.displayName,
          appearance: target.appearance ?? {},
        },
      });
      return;
    }

    const newReq: FriendRequestRecord = {
      id: `freq_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      fromAccountId: me.accountId,
      toAccountId: target.accountId,
      createdAt: Date.now(),
    };
    store.friendRequests.push(newReq);
    persistStore();

    const serialized = serializeFriendRequest(newReq);
    const targetLive = onlineByAccountId.get(target.accountId);
    if (targetLive) {
      sendFriendRequestsToOnlineAccount(target.accountId);
      sendWs(targetLive.ws, {
        type: 'mail:friend_request',
        request: serialized,
      });
      sendWs(targetLive.ws, {
        type: 'toast',
        title: 'Заявка в друзья',
        detail: `${me.displayName} (${me.accountId}) — проверьте почту`,
        kind: 'info',
      });
    }
    sendFriendRequestsToOnlineAccount(me.accountId);
    const reqs = buildFriendRequestsForAccount(me.accountId);
    res.json({
      status: 'pending',
      friends: buildFriendsForAccount(me),
      incomingRequests: reqs.incoming,
      outgoingRequests: reqs.outgoing,
      target: {
        accountId: target.accountId,
        displayName: target.displayName,
        appearance: target.appearance ?? {},
      },
    });
  };

  app.post('/api/friends/request', handleFriendRequestEndpoint);
  app.post('/api/friends/add', handleFriendRequestEndpoint);

  app.post('/api/friends/respond', (req, res) => {
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
    const action = req.body?.action === 'accept' ? 'accept' : req.body?.action === 'decline' ? 'decline' : null;
    if (!identityKey || !requestId || !action) {
      res.status(400).json({ error: 'Invalid input' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    if (!me) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    const found = store.friendRequests.find(
      (r) => r.id === requestId && (r.toAccountId === me.accountId || (action === 'decline' && r.fromAccountId === me.accountId)),
    );
    if (!found) {
      res.status(404).json({ error: 'Заявка уже недействительна.' });
      return;
    }

    const otherId = found.toAccountId === me.accountId ? found.fromAccountId : found.toAccountId;
    const otherAcc = findAccountById(otherId);

    if (action === 'accept') {
      if (found.toAccountId !== me.accountId) {
        res.status(403).json({ error: 'Нельзя принять собственную исходящую заявку.' });
        return;
      }
      if (!me.friendIds.includes(otherId)) me.friendIds.push(otherId);
      if (otherAcc && !otherAcc.friendIds.includes(me.accountId)) {
        otherAcc.friendIds.push(me.accountId);
      }
      store.friendRequests = store.friendRequests.filter(
        (r) =>
          !(
            (r.fromAccountId === me.accountId && r.toAccountId === otherId) ||
            (r.fromAccountId === otherId && r.toAccountId === me.accountId)
          ),
      );
      persistStore();

      const otherLive = onlineByAccountId.get(otherId);
      if (otherLive && otherAcc) {
        sendWs(otherLive.ws, {
          type: 'friends:list',
          friends: buildFriendsForAccount(otherAcc),
        });
        sendFriendRequestsToOnlineAccount(otherId);
        sendWs(otherLive.ws, {
          type: 'toast',
          title: 'Заявка принята',
          detail: `${me.displayName} (${me.accountId}) принял вашу заявку в друзья`,
          kind: 'info',
        });
      }
      sendFriendRequestsToOnlineAccount(me.accountId);
      const myLive = onlineByAccountId.get(me.accountId);
      if (myLive) {
        sendWs(myLive.ws, {
          type: 'friends:list',
          friends: buildFriendsForAccount(me),
        });
      }
      const reqs = buildFriendRequestsForAccount(me.accountId);
      res.json({
        ok: true,
        friends: buildFriendsForAccount(me),
        incomingRequests: reqs.incoming,
        outgoingRequests: reqs.outgoing,
      });
      return;
    }

    store.friendRequests = store.friendRequests.filter((r) => r.id !== requestId);
    persistStore();
    sendFriendRequestsToOnlineAccount(me.accountId);
    sendFriendRequestsToOnlineAccount(otherId);
    const reqs = buildFriendRequestsForAccount(me.accountId);
    res.json({
      ok: true,
      friends: buildFriendsForAccount(me),
      incomingRequests: reqs.incoming,
      outgoingRequests: reqs.outgoing,
    });
  });

  app.post('/api/friends/remove', (req, res) => {
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    const targetAccountId = normalizeAccountIdInput(req.body?.targetAccountId);
    if (!identityKey || !targetAccountId) {
      res.status(400).json({ error: 'Invalid input' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    if (!me) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    me.friendIds = me.friendIds.filter((id) => id !== targetAccountId);
    const target = findAccountById(targetAccountId);
    if (target) {
      target.friendIds = target.friendIds.filter((id) => id !== me.accountId);
      const targetLive = onlineByAccountId.get(targetAccountId);
      if (targetLive) {
        sendWs(targetLive.ws, {
          type: 'friends:list',
          friends: buildFriendsForAccount(target),
        });
      }
    }
    persistStore();
    res.json({ friends: buildFriendsForAccount(me) });
  });

  app.get('/api/friends/chat', (req, res) => {
    const identityKey = sanitizeIdentityKey(req.query.identityKey);
    const friendAccountId = normalizeAccountIdInput(req.query.friendAccountId);
    if (!identityKey || !friendAccountId) {
      res.status(400).json({ error: 'Некорректные параметры чата.' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    const friend = findAccountById(friendAccountId);
    if (!me || !friend) {
      res.status(404).json({ error: 'Пользователь не найден.' });
      return;
    }
    if (!areMutualFriends(me, friend)) {
      res.status(403).json({ error: 'Чат доступен только для друзей.' });
      return;
    }
    res.json({ messages: getDirectChatMessagesForPair(me.accountId, friend.accountId) });
  });

  app.post('/api/friends/chat', (req, res) => {
    const reqIp = normalizeIp(req.socket.remoteAddress);
    const identityKey = sanitizeIdentityKey(req.body?.identityKey);
    const friendAccountId = normalizeAccountIdInput(req.body?.friendAccountId);
    if (!identityKey || !friendAccountId) {
      res.status(400).json({ error: 'Некорректные параметры сообщения.' });
      return;
    }
    const me = store.accountsByKey[identityKey];
    if (findActiveIpBan(reqIp, identityKey, me?.accountId ?? null)) {
      res.status(403).json({ error: 'Ваш IP заблокирован в сетевой игре.' });
      return;
    }
    if (me && findActiveAccountBan(me.accountId, me.displayName.toLowerCase())) {
      res.status(403).json({ error: 'Ваш аккаунт заблокирован.' });
      return;
    }
    const friend = findAccountById(friendAccountId);
    if (!me || !friend) {
      res.status(404).json({ error: 'Пользователь не найден.' });
      return;
    }
    const result = appendDirectChatMessage(me, friend, req.body?.text);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, message: result.message });
  });

  // Download standalone PC package + 1-click native Windows .exe & Electron .exe builders
  app.get('/api/download-desktop', async (_req, res) => {
    try {
      const rootDir = process.cwd();
      const distDir = path.resolve(rootDir, 'dist');
      const serverJsPath = path.resolve(rootDir, 'server.js');
      const hasPrebuiltDist = fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'));

      const zip = new JSZip();
      if (hasPrebuiltDist) {
        const distFiles: string[] = [];
        collectFilesRecursively(distDir, distDir, distFiles);
        for (const filePath of distFiles) {
          const rel = path.relative(distDir, filePath).split(path.sep).join('/');
          zip.file(`dist/${rel}`, fs.readFileSync(filePath));
        }

        if (fs.existsSync(serverJsPath)) {
          zip.file('server.js', fs.readFileSync(serverJsPath));
        }

        zip.file(
          'package.json',
          JSON.stringify(
            {
              name: 'dsworld-standalone',
              private: true,
              version: '0.32.9',
              type: 'module',
              scripts: { start: 'node server.js' },
            },
            null,
            2,
          ),
        );
      } else {
        addProjectSourceToZip(zip, rootDir, '');
      }

      const winBat = [
        '@echo off',
        'chcp 65001 >nul',
        `title DSWorld ${APP_VERSION} — Автономный запуск`,
        'cd /d "%~dp0"',
        'where node >nul 2>nul',
        'if errorlevel 1 (',
        '  echo [!] Для запуска автономного сервера и игры по локальной сети требуется Node.js 18+.',
        '  echo Скачайте LTS версию с https://nodejs.org и запустите этот файл снова.',
        '  pause',
        '  exit /b 1',
        ')',
        'if not exist "dist\\index.html" (',
        '  echo Подготовка и сборка DSWorld (первый запуск)...',
        '  if not exist "node_modules" call npm install --legacy-peer-deps',
        '  call npm run build',
        ')',
        'echo Запуск локального сервера DSWorld (порт 3000)...',
        'start "" /min cmd /c "node server.js"',
        'timeout /t 2 /nobreak >nul',
        'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
        '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=http://localhost:3000 --window-size=1280,800',
        '  exit /b 0',
        ')',
        'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
        '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=http://localhost:3000 --window-size=1280,800',
        '  exit /b 0',
        ')',
        'start "" http://localhost:3000',
      ].join('\r\n');

      const launcherCs = [
        'using System;',
        'using System.Diagnostics;',
        'using System.IO;',
        'using System.Net.Sockets;',
        'using System.Threading;',
        'using System.Windows.Forms;',
        'class DSWorldLauncher {',
        '  [STAThread]',
        '  static void Main() {',
        '    string dir = AppDomain.CurrentDomain.BaseDirectory;',
        '    string serverPath = Path.Combine(dir, "server.js");',
        '    if (!File.Exists(serverPath)) {',
        '      MessageBox.Show("Не найден файл server.js рядом с DSWorld.exe", "DSWorld", MessageBoxButtons.OK, MessageBoxIcon.Error);',
        '      return;',
        '    }',
        '    Process nodeProc = null;',
        '    try {',
        '      var psi = new ProcessStartInfo("node", "server.js") {',
        '        WorkingDirectory = dir,',
        '        UseShellExecute = false,',
        '        CreateNoWindow = true,',
        '        WindowStyle = ProcessWindowStyle.Hidden',
        '      };',
        '      nodeProc = Process.Start(psi);',
        '    } catch {',
        '      MessageBox.Show("Установите Node.js 18+ (https://nodejs.org) для запуска DSWorld.", "DSWorld", MessageBoxButtons.OK, MessageBoxIcon.Warning);',
        '      return;',
        '    }',
        '    for (int i = 0; i < 25; i++) {',
        '      try { using (var c = new TcpClient("127.0.0.1", 3000)) break; } catch { Thread.Sleep(200); }',
        '    }',
        '    string url = "http://localhost:3000";',
        '    string[] candidates = new[] {',
        '      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),',
        '      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),',
        '      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe")',
        '    };',
        '    Process uiProc = null;',
        '    foreach (var exe in candidates) {',
        '      if (File.Exists(exe)) {',
        '        uiProc = Process.Start(new ProcessStartInfo(exe, "--app=" + url + " --window-size=1280,800 --user-data-dir=" + Path.Combine(dir, ".dsworld-profile")) { UseShellExecute = false });',
        '        break;',
        '      }',
        '    }',
        '    if (uiProc == null) { uiProc = Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }',
        '    try { if (uiProc != null) uiProc.WaitForExit(); } catch {}',
        '    try { if (nodeProc != null && !nodeProc.HasExited) nodeProc.Kill(); } catch {}',
        '  }',
        '}',
      ].join('\r\n');

      const createExeBat = [
        '@echo off',
        'chcp 65001 >nul',
        'cd /d "%~dp0"',
        'set CSC=%SystemRoot%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',
        'if not exist "%CSC%" set CSC=%SystemRoot%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe',
        'if not exist "%CSC%" (',
        '  echo [!] Не найден встроенный компилятор .NET Framework csc.exe.',
        '  pause',
        '  exit /b 1',
        ')',
        'echo Сборка DSWorld.exe...',
        '"%CSC%" /nologo /target:winexe /out:DSWorld.exe /reference:System.Windows.Forms.dll /reference:System.dll DSWorld-Launcher.cs',
        'if errorlevel 1 (',
        '  echo Ошибка сборки DSWorld.exe',
        '  pause',
        '  exit /b 1',
        ')',
        'echo Готово! Создан файл DSWorld.exe — запускайте его напрямую.',
        'pause',
      ].join('\r\n');

      const electronPkg = JSON.stringify(
        {
          name: 'dsworld-desktop',
          version: '0.31.8',
          description: `DSWorld ${APP_VERSION} Standalone Desktop App`,
          main: 'main.cjs',
          scripts: {
            start: 'electron .',
            pack: 'electron-packager .. DSWorld --platform=win32 --arch=x64 --overwrite',
          },
          devDependencies: {
            electron: '^33.2.0',
            'electron-packager': '^17.1.2',
          },
        },
        null,
        2,
      );

      const electronMain = [
        'const { app, BrowserWindow } = require("electron");',
        'const path = require("path");',
        'const { spawn } = require("child_process");',
        'let serverProc = null;',
        'function createWindow() {',
        '  const win = new BrowserWindow({',
        '    width: 1280,',
        '    height: 800,',
        '    minWidth: 960,',
        '    minHeight: 600,',
        `    title: "DSWorld ${APP_VERSION}",`,
        '    autoHideMenuBar: true,',
        '    webPreferences: { contextIsolation: true, nodeIntegration: false },',
        '  });',
        '  const load = () => win.loadURL("http://127.0.0.1:3000").catch(() => setTimeout(load, 400));',
        '  setTimeout(load, 500);',
        '}',
        'app.whenReady().then(() => {',
        '  const rootDir = path.resolve(__dirname, "..");',
        '  serverProc = spawn(process.execPath, [path.join(rootDir, "server.js")], {',
        '    cwd: rootDir,',
        '    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", DSWORLD_PROD: "true" },',
        '    stdio: "ignore",',
        '  });',
        '  createWindow();',
        '});',
        'app.on("window-all-closed", () => {',
        '  if (serverProc && !serverProc.killed) { try { serverProc.kill(); } catch {} }',
        '  app.quit();',
        '});',
      ].join('\n');

      const buildStandaloneExeBat = [
        '@echo off',
        'chcp 65001 >nul',
        'cd /d "%~dp0electron"',
        'where npm >nul 2>nul',
        'if errorlevel 1 (',
        '  echo [!] Требуется Node.js 18+ (https://nodejs.org) для сборки автономного Electron .exe.',
        '  pause',
        '  exit /b 1',
        ')',
        'echo Установка Electron и упаковка полностью автономного DSWorld.exe...',
        'call npm install && call npx electron-packager . DSWorld --platform=win32 --arch=x64 --overwrite --extra-resource=../dist --extra-resource=../server.js',
        'pause',
      ].join('\r\n');

      const unixSh = [
        '#!/usr/bin/env bash',
        'set -e',
        'cd "$(dirname "$0")"',
        'if ! command -v node >/dev/null 2>&1; then',
        '  echo "Требуется Node.js 18+ (https://nodejs.org)"',
        '  exit 1',
        'fi',
        'if [ ! -f "dist/index.html" ]; then',
        '  echo "Первичная сборка DSWorld..."',
        '  [ -d "node_modules" ] || npm install --legacy-peer-deps',
        '  npm run build',
        'fi',
        'node server.js &',
        'SERVER_PID=$!',
        'trap "kill $SERVER_PID 2>/dev/null || true" EXIT',
        'sleep 1.5',
        'URL="http://localhost:3000"',
        'if command -v google-chrome >/dev/null 2>&1; then',
        '  google-chrome --app="$URL" >/dev/null 2>&1 &',
        'elif command -v chromium >/dev/null 2>&1; then',
        '  chromium --app="$URL" >/dev/null 2>&1 &',
        'elif command -v open >/dev/null 2>&1; then',
        '  if [ -d "/Applications/Google Chrome.app" ]; then',
        '    open -a "Google Chrome" --args --app="$URL"',
        '  elif [ -d "/Applications/Microsoft Edge.app" ]; then',
        '    open -a "Microsoft Edge" --args --app="$URL"',
        '  else',
        '    open "$URL"',
        '  fi',
        'elif command -v xdg-open >/dev/null 2>&1; then',
        '  xdg-open "$URL" >/dev/null 2>&1 &',
        'fi',
        'wait $SERVER_PID',
      ].join('\n');

      const enableHttpsSh = [
        '#!/usr/bin/env bash',
        'set -e',
        'cd "$(dirname "$0")"',
        'mkdir -p certs',
        'openssl req -x509 -newkey rsa:2048 -nodes -keyout certs/key.pem -out certs/cert.pem -days 3650 -subj "/CN=DSWorld-LAN"',
        'echo "Готово! Созданы certs/cert.pem и certs/key.pem — сервер DSWorld автоматически переключится на HTTPS."',
      ].join('\n');

      const readme = [
        `DSWorld ${APP_VERSION} — Автономная ПК-версия (.exe) и сервер локальной сети (LAN)`,
        '================================================================================',
        '',
        '1. Быстрый запуск вне браузера:',
        '   - Windows: дважды нажмите DSWorld-Start-Windows.bat',
        '   - Создать нативный DSWorld.exe на Windows (без скачивания библиотек):',
        '     нажмите DSWorld-Create-EXE.bat — создаст DSWorld.exe через встроенный .NET Framework.',
        '   - Собрать полностью автономный Electron .exe (не требующий установленного браузера):',
        '     запустите Build-Standalone-EXE.bat',
        '   - macOS / Linux: выполните chmod +x DSWorld-Start-Mac-Linux.sh && ./DSWorld-Start-Mac-Linux.sh',
        '',
        '2. Игра по локальной сети (LAN) и включение HTTPS:',
        '   - Откройте вкладку «Сетевая» -> «Создать лобби».',
        '   - Друзья в одной Wi-Fi / локальной сети могут открыть http://<ВАШ_IP>:3000 (или https:// при наличии сертификата).',
        '   - Чтобы включить HTTPS-шифрование в локальной сети (для iOS / PWA по LAN):',
        '     положите cert.pem и key.pem в папку certs/ рядом с server.js (или запустите DSWorld-Enable-HTTPS.sh).',
        '',
        '3. Примечание: облачный сервер работает на Linux и не компилирует подписанный .exe напрямую,',
        '   поэтому в архив включён мгновенный 1-клик сборщик DSWorld.exe и Electron-проект.',
      ].join('\r\n');

      zip.file('DSWorld-Start-Windows.bat', winBat);
      zip.file('DSWorld-Launcher.cs', launcherCs);
      zip.file('DSWorld-Create-EXE.bat', createExeBat);
      zip.file('electron/package.json', electronPkg);
      zip.file('electron/main.cjs', electronMain);
      zip.file('Build-Standalone-EXE.bat', buildStandaloneExeBat);
      zip.file('DSWorld-Start-Mac-Linux.sh', unixSh, { unixPermissions: '755' });
      zip.file('DSWorld-Enable-HTTPS.sh', enableHttpsSh, { unixPermissions: '755' });
      zip.file('README-DSWorld.txt', readme);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="DSWorld-${APP_VERSION_SLUG}-PC.zip"`);
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Download error' });
    }
  });

  const resolveCompiledMobileBinary = (ext: 'apk' | 'ipa'): string | null => {
    const rootDir = process.cwd();
    const fileName = ext === 'apk' ? 'DSWorld.apk' : 'DSWorld.ipa';
    const candidates = [
      path.resolve(rootDir, 'public', 'downloads', fileName),
      path.resolve(rootDir, 'dist', 'downloads', fileName),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    }
    return null;
  };

  app.get('/api/download-status', (_req, res) => {
    const apkPath = resolveCompiledMobileBinary('apk');
    const ipaPath = resolveCompiledMobileBinary('ipa');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      hasApk: Boolean(apkPath),
      hasIpa: Boolean(ipaPath),
      apkFile: apkPath ? `DSWorld-${APP_VERSION_SLUG}.apk` : null,
      ipaFile: ipaPath ? `DSWorld-${APP_VERSION_SLUG}.ipa` : null,
      version: APP_VERSION,
    });
  });

  // Direct Android APK binary (when built) or Gradle APK project (desktop / ?format=zip)
  app.get('/api/download-android', async (req, res) => {
    try {
      const apkPath = resolveCompiledMobileBinary('apk');
      if (apkPath) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="DSWorld-${APP_VERSION_SLUG}.apk"`,
        );
        res.sendFile(apkPath);
        return;
      }

      const rootDir = process.cwd();
      const distDir = path.resolve(rootDir, 'dist');
      const hasPrebuiltDist = fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'));

      const zip = new JSZip();
      if (hasPrebuiltDist) {
        const distFiles: string[] = [];
        collectFilesRecursively(distDir, distDir, distFiles);
        for (const filePath of distFiles) {
          const rel = path.relative(distDir, filePath).split(path.sep).join('/');
          zip.file(`app/src/main/assets/public/${rel}`, fs.readFileSync(filePath));
        }
      } else {
        addProjectSourceToZip(zip, rootDir, 'web-src/');
      }

      zip.file('settings.gradle', 'rootProject.name = "DSWorld"\ninclude ":app"\n');
      zip.file(
        'build.gradle',
        [
          'buildscript {',
          '    repositories { google(); mavenCentral() }',
          '    dependencies { classpath "com.android.tools.build:gradle:8.5.2" }',
          '}',
          'allprojects { repositories { google(); mavenCentral() } }',
        ].join('\n'),
      );
      zip.file(
        'gradle.properties',
        'org.gradle.jvmargs=-Xmx2048m\nandroid.useAndroidX=true\nandroid.enableJetifier=true\n',
      );
      zip.file(
        'app/build.gradle',
        [
          'plugins { id "com.android.application" }',
          'android {',
          '    namespace "com.dsworld.game"',
          '    compileSdk 34',
          '    defaultConfig {',
          '        applicationId "com.dsworld.game"',
          '        minSdk 24',
          '        targetSdk 34',
          '        versionCode 329',
          `        versionName "${APP_VERSION}"`,
          '    }',
          '    buildTypes {',
          '        release { minifyEnabled false }',
          '    }',
          '    compileOptions {',
          '        sourceCompatibility JavaVersion.VERSION_17',
          '        targetCompatibility JavaVersion.VERSION_17',
          '    }',
          '}',
          'dependencies {',
          '    implementation "androidx.appcompat:appcompat:1.7.0"',
          '    implementation "androidx.webkit:webkit:1.11.0"',
          '}',
        ].join('\n'),
      );
      zip.file(
        'app/src/main/AndroidManifest.xml',
        [
          '<?xml version="1.0" encoding="utf-8"?>',
          '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
          '    <uses-permission android:name="android.permission.INTERNET" />',
          '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
          '    <uses-permission android:name="android.permission.VIBRATE" />',
          '    <application',
          '        android:allowBackup="true"',
          '        android:hardwareAccelerated="true"',
          '        android:icon="@drawable/ic_launcher"',
          '        android:label="@string/app_name"',
          '        android:networkSecurityConfig="@xml/network_security_config"',
          '        android:usesCleartextTraffic="true"',
          '        android:theme="@style/Theme.AppCompat.NoActionBar">',
          '        <activity',
          '            android:name=".MainActivity"',
          '            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"',
          '            android:exported="true"',
          '            android:screenOrientation="sensorLandscape">',
          '            <intent-filter>',
          '                <action android:name="android.intent.action.MAIN" />',
          '                <category android:name="android.intent.category.LAUNCHER" />',
          '            </intent-filter>',
          '        </activity>',
          '    </application>',
          '</manifest>',
        ].join('\n'),
      );
      zip.file(
        'app/src/main/res/drawable/ic_launcher.xml',
        [
          '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
          '    android:width="108dp" android:height="108dp"',
          '    android:viewportWidth="108" android:viewportHeight="108">',
          '    <path android:fillColor="#0F172A" android:pathData="M0,0h108v108h-108z"/>',
          '    <path android:fillColor="#16A34A" android:pathData="M24,24h60v22h-60z"/>',
          '    <path android:fillColor="#78350F" android:pathData="M24,46h60v38h-60z"/>',
          '</vector>',
        ].join('\n'),
      );
      zip.file(
        'app/src/main/res/xml/network_security_config.xml',
        [
          '<?xml version="1.0" encoding="utf-8"?>',
          '<network-security-config>',
          '    <base-config cleartextTrafficPermitted="true">',
          '        <trust-anchors><certificates src="system" /></trust-anchors>',
          '    </base-config>',
          '</network-security-config>',
        ].join('\n'),
      );
      zip.file(
        'app/src/main/res/values/strings.xml',
        '<resources><string name="app_name">DSWorld</string></resources>\n',
      );
      zip.file(
        'app/src/main/java/com/dsworld/game/MainActivity.java',
        [
          'package com.dsworld.game;',
          '',
          'import android.annotation.SuppressLint;',
          'import android.net.Uri;',
          'import android.os.Bundle;',
          'import android.view.View;',
          'import android.view.WindowManager;',
          'import android.webkit.WebResourceRequest;',
          'import android.webkit.WebResourceResponse;',
          'import android.webkit.WebSettings;',
          'import android.webkit.WebView;',
          'import android.webkit.WebViewClient;',
          'import androidx.annotation.Nullable;',
          'import androidx.appcompat.app.AppCompatActivity;',
          'import androidx.webkit.WebViewAssetLoader;',
          '',
          'public class MainActivity extends AppCompatActivity {',
          '    private WebView webView;',
          '',
          '    @SuppressLint("SetJavaScriptEnabled")',
          '    @Override',
          '    protected void onCreate(Bundle savedInstanceState) {',
          '        super.onCreate(savedInstanceState);',
          '        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);',
          '        webView = new WebView(this);',
          '        setContentView(webView);',
          '',
          '        WebSettings s = webView.getSettings();',
          '        s.setJavaScriptEnabled(true);',
          '        s.setDomStorageEnabled(true);',
          '        s.setDatabaseEnabled(true);',
          '        s.setAllowFileAccess(true);',
          '        s.setMediaPlaybackRequiresUserGesture(false);',
          '        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);',
          '',
          '        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()',
          '            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))',
          '            .build();',
          '',
          '        webView.setWebViewClient(new WebViewClient() {',
          '            @Nullable',
          '            @Override',
          '            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {',
          '                Uri uri = req.getUrl();',
          '                WebResourceResponse asset = assetLoader.shouldInterceptRequest(uri);',
          '                if (asset != null) return asset;',
          '                return super.shouldInterceptRequest(view, req);',
          '            }',
          '        });',
          '',
          '        webView.loadUrl("https://appassets.androidplatform.net/assets/public/index.html");',
          '    }',
          '',
          '    @Override',
          '    public void onWindowFocusChanged(boolean hasFocus) {',
          '        super.onWindowFocusChanged(hasFocus);',
          '        if (hasFocus) {',
          '            getWindow().getDecorView().setSystemUiVisibility(',
          '                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY',
          '                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE',
          '                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION',
          '                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN',
          '                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION',
          '                | View.SYSTEM_UI_FLAG_FULLSCREEN);',
          '        }',
          '    }',
          '',
          '    @Override',
          '    public void onBackPressed() {',
          '        if (webView != null && webView.canGoBack()) { webView.goBack(); }',
          '        else { super.onBackPressed(); }',
          '    }',
          '}',
        ].join('\n'),
      );
      zip.file(
        '.github/workflows/build-apk.yml',
        [
          'name: Build DSWorld APK',
          'on: [workflow_dispatch, push]',
          'jobs:',
          '  apk:',
          '    runs-on: ubuntu-latest',
          '    steps:',
          '      - uses: actions/checkout@v4',
          '      - uses: actions/setup-node@v4',
          '        with: { node-version: "20" }',
          '      - uses: actions/setup-java@v4',
          '        with: { distribution: temurin, java-version: "17" }',
          '      - uses: android-actions/setup-android@v3',
          '      - uses: gradle/actions/setup-gradle@v4',
          '        with: { gradle-version: "8.9" }',
          '      - run: |',
          '          if [ ! -f app/src/main/assets/public/index.html ] && [ -d web-src ]; then',
          '            cd web-src && npm install --legacy-peer-deps && npm run build && cd ..',
          '            mkdir -p app/src/main/assets/public && cp -r web-src/dist/* app/src/main/assets/public/',
          '          fi',
          '      - run: gradle assembleDebug',
          '      - uses: actions/upload-artifact@v4',
          '        with: { name: DSWorld-apk, path: app/build/outputs/apk/debug/*.apk }',
        ].join('\n'),
      );
      zip.file(
        'Build-APK-Windows.bat',
        [
          '@echo off',
          'chcp 65001 >nul',
          'cd /d "%~dp0"',
          'if not exist "app\\src\\main\\assets\\public\\index.html" if exist "web-src\\package.json" (',
          '  echo Сборка веб-бандла игры в app\\src\\main\\assets\\public...',
          '  pushd web-src',
          '  if not exist "node_modules" call npm install --legacy-peer-deps',
          '  call npm run build',
          '  popd',
          '  if not exist "app\\src\\main\\assets\\public" mkdir "app\\src\\main\\assets\\public"',
          '  xcopy /E /Y /I "web-src\\dist\\*" "app\\src\\main\\assets\\public\\" >nul',
          ')',
          'where gradle >nul 2>nul',
          'if errorlevel 1 (',
          '  echo Откройте эту папку в Android Studio: Build -> Build APK^(s^),',
          '  echo либо установите Gradle 8.9 + JDK 17 и запустите: gradle assembleDebug',
          '  pause',
          '  exit /b 1',
          ')',
          'gradle assembleDebug',
          'pause',
        ].join('\r\n'),
      );
      zip.file(
        'README-Android.txt',
        [
          `DSWorld ${APP_VERSION} — Готовый Android-проект для сборки APK`,
          '===========================================================',
          'Все собранные ресурсы игры уже вложены в app/src/main/assets/public/.',
          '',
          'Способ 1 (Android Studio): Откройте эту папку -> Build -> Build App Bundle(s) / APK(s) -> Build APK(s).',
          'Способ 2 (Командная строка с JDK 17 + Android SDK + Gradle): gradle assembleDebug',
          'Способ 3 (Без Android SDK на ПК): Загрузите папку в GitHub-репозиторий — Actions автоматически соберёт APK.',
          'Способ 4 (Без сборки APK прямо на телефоне): откройте игру в Chrome на Android и нажмите «Установить на телефон» (PWA).',
        ].join('\r\n'),
      );

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="DSWorld-${APP_VERSION_SLUG}-Android-Project.zip"`,
      );
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Android package error' });
    }
  });

  const escapeXml = (raw: string): string =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const resolveSafeOriginUrl = (req: express.Request, targetPath = '/'): string => {
    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
      .split(',')[0]
      .trim();
    const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost)
      ? rawHost
      : `localhost:${PORT}`;
    const isLocalHost = isPrivateOrLocalHostname(extractHostname(safeHost));
    const proto = !isLocalHost || isTlsEnabled || isRequestHttps(req) ? 'https' : 'http';
    const cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    return `${proto}://${safeHost}${cleanPath}`;
  };

  const buildIosWebClipMobileConfig = (targetUrl: string): string => {
    const rootDir = process.cwd();
    const iconCandidates = [
      path.resolve(rootDir, 'public', 'apple-touch-icon.png'),
      path.resolve(rootDir, 'dist', 'apple-touch-icon.png'),
    ];
    let iconBase64 = '';
    for (const p of iconCandidates) {
      if (fs.existsSync(p)) {
        iconBase64 = fs.readFileSync(p).toString('base64');
        break;
      }
    }
    const escapedUrl = escapeXml(targetUrl);
    const escapedVer = escapeXml(APP_VERSION);
    const iconSection = iconBase64
      ? [
          '            <key>Icon</key>',
          `            <data>${iconBase64}</data>`,
        ].join('\n')
      : '';

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<plist version="1.0">',
      '<dict>',
      '    <key>PayloadContent</key>',
      '    <array>',
      '        <dict>',
      '            <key>FullScreen</key>',
      '            <true/>',
      iconSection,
      '            <key>IgnoreManifestScope</key>',
      '            <true/>',
      '            <key>IsRemovable</key>',
      '            <true/>',
      '            <key>Label</key>',
      '            <string>DSWorld</string>',
      '            <key>PayloadDescription</key>',
      `            <string>Веб-приложение DSWorld (${escapedVer}) для iPhone и iPad</string>`,
      '            <key>PayloadDisplayName</key>',
      '            <string>DSWorld WebClip</string>',
      '            <key>PayloadIdentifier</key>',
      '            <string>com.dsworld.game.webclip</string>',
      '            <key>PayloadType</key>',
      '            <string>com.apple.webClip.managed</string>',
      '            <key>PayloadUUID</key>',
      '            <string>8D9A7D1E-42B4-4F91-8A4C-202603140001</string>',
      '            <key>PayloadVersion</key>',
      '            <integer>1</integer>',
      '            <key>Precomposed</key>',
      '            <true/>',
      '            <key>URL</key>',
      `            <string>${escapedUrl}</string>`,
      '        </dict>',
      '    </array>',
      '    <key>PayloadDescription</key>',
      `    <string>Установка полноэкранного ярлыка DSWorld (${escapedVer}) на рабочий стол iOS</string>`,
      '    <key>PayloadDisplayName</key>',
      '    <string>DSWorld (iOS)</string>',
      '    <key>PayloadIdentifier</key>',
      '    <string>com.dsworld.game.profile</string>',
      '    <key>PayloadOrganization</key>',
      '    <string>DSWorld</string>',
      '    <key>PayloadRemovalDisallowed</key>',
      '    <false/>',
      '    <key>PayloadType</key>',
      '    <string>Configuration</string>',
      '    <key>PayloadUUID</key>',
      '    <string>8D9A7D1E-42B4-4F91-8A4C-202603140002</string>',
      '    <key>PayloadVersion</key>',
      '    <integer>1</integer>',
      '</dict>',
      '</plist>',
    ]
      .filter(Boolean)
      .join('\n');
  };

  app.get('/api/ios-profile.mobileconfig', (req, res) => {
    try {
      const originUrl = resolveSafeOriginUrl(req, '/');
      const xml = buildIosWebClipMobileConfig(originUrl);
      res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline; filename="DSWorld-iOS.mobileconfig"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(xml);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'iOS profile error' });
    }
  });

  app.get('/api/download-ios', async (req, res) => {
    try {
      const ipaPath = resolveCompiledMobileBinary('ipa');
      if (ipaPath) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="DSWorld-${APP_VERSION_SLUG}.ipa"`,
        );
        res.sendFile(ipaPath);
        return;
      }

      const originUrl = resolveSafeOriginUrl(req, '/');
      const ua = String(req.headers['user-agent'] || '');
      const isIosUa = /iphone|ipad|ipod/i.test(ua);
      if (isIosUa && req.query.format !== 'zip') {
        const xml = buildIosWebClipMobileConfig(originUrl);
        res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
        res.setHeader('Content-Disposition', 'inline; filename="DSWorld-iOS.mobileconfig"');
        res.setHeader('Cache-Control', 'no-store');
        res.send(xml);
        return;
      }

      const rootDir = process.cwd();
      const distDir = path.resolve(rootDir, 'dist');
      const zip = new JSZip();

      zip.file('DSWorld-iOS.mobileconfig', buildIosWebClipMobileConfig(originUrl));

      if (fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'))) {
        const distFiles: string[] = [];
        collectFilesRecursively(distDir, distDir, distFiles);
        for (const filePath of distFiles) {
          const rel = path.relative(distDir, filePath).split(path.sep).join('/');
          zip.file(`ios-app/WebBundle/${rel}`, fs.readFileSync(filePath));
        }
      } else {
        addProjectSourceToZip(zip, rootDir, 'web-src/');
      }

      zip.file(
        'ios-app/DSWorld/AppDelegate.swift',
        [
          'import UIKit',
          '',
          '@main',
          'class AppDelegate: UIResponder, UIApplicationDelegate {',
          '    var window: UIWindow?',
          '',
          '    func application(',
          '        _ application: UIApplication,',
          '        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?',
          '    ) -> Bool {',
          '        window = UIWindow(frame: UIScreen.main.bounds)',
          '        window?.rootViewController = GameViewController()',
          '        window?.makeKeyAndVisible()',
          '        return true',
          '    }',
          '}',
        ].join('\n'),
      );

      zip.file(
        'ios-app/DSWorld/GameViewController.swift',
        [
          'import UIKit',
          'import WebKit',
          '',
          'final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {',
          '    private var webView: WKWebView!',
          '    private var popupWebView: WKWebView?',
          '',
          '    override var prefersStatusBarHidden: Bool { true }',
          '    override var prefersHomeIndicatorAutoHidden: Bool { true }',
          '    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }',
          '',
          '    override func viewDidLoad() {',
          '        super.viewDidLoad()',
          '        view.backgroundColor = .black',
          '        HTTPCookieStorage.shared.cookieAcceptPolicy = .always',
          '',
          '        let dataStore = WKWebsiteDataStore.default()',
          '        let config = WKWebViewConfiguration()',
          '        config.websiteDataStore = dataStore',
          '        config.allowsInlineMediaPlayback = true',
          '        config.mediaTypesRequiringUserActionForPlayback = []',
          '        config.preferences.javaScriptCanOpenWindowsAutomatically = true',
          '        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")',
          '',
          '        webView = WKWebView(frame: view.bounds, configuration: config)',
          '        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]',
          '        webView.navigationDelegate = self',
          '        webView.uiDelegate = self',
          '        webView.scrollView.isScrollEnabled = false',
          '        webView.scrollView.bounces = false',
          '        webView.scrollView.contentInsetAdjustmentBehavior = .never',
          '        webView.isOpaque = false',
          '        webView.backgroundColor = .black',
          '        view.addSubview(webView)',
          '',
          '        if let bundleIndex = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "WebBundle") {',
          '            webView.loadFileURL(bundleIndex, allowingReadAccessTo: bundleIndex.deletingLastPathComponent())',
          `        } else if let remoteUrl = URL(string: "${originUrl}") {`,
          '            webView.load(URLRequest(url: remoteUrl))',
          '        }',
          '    }',
          '',
          '    func webView(',
          '        _ webView: WKWebView,',
          '        createWebViewWith configuration: WKWebViewConfiguration,',
          '        for navigationAction: WKNavigationAction,',
          '        windowFeatures: WKWindowFeatures',
          '    ) -> WKWebView? {',
          '        configuration.websiteDataStore = self.webView.configuration.websiteDataStore',
          '        let popup = WKWebView(frame: view.bounds, configuration: configuration)',
          '        popup.autoresizingMask = [.flexibleWidth, .flexibleHeight]',
          '        popup.navigationDelegate = self',
          '        popup.uiDelegate = self',
          '        view.addSubview(popup)',
          '        popupWebView = popup',
          '        return popup',
          '    }',
          '',
          '    func webViewDidClose(_ webView: WKWebView) {',
          '        if webView === popupWebView {',
          '            webView.removeFromSuperview()',
          '            popupWebView = nil',
          '            self.webView.reload()',
          '        }',
          '    }',
          '}',
        ].join('\n'),
      );

      zip.file(
        'ios-app/DSWorld/Info.plist',
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
          '<plist version="1.0">',
          '<dict>',
          '    <key>CFBundleDevelopmentRegion</key>',
          '    <string>ru</string>',
          '    <key>CFBundleDisplayName</key>',
          '    <string>DSWorld</string>',
          '    <key>CFBundleIdentifier</key>',
          '    <string>com.dsworld.game</string>',
          '    <key>CFBundleName</key>',
          '    <string>DSWorld</string>',
          '    <key>CFBundleShortVersionString</key>',
          '    <string>0.32.9</string>',
          '    <key>CFBundleVersion</key>',
          '    <string>329</string>',
          '    <key>UIRequiresFullScreen</key>',
          '    <true/>',
          '    <key>UIStatusBarHidden</key>',
          '    <true/>',
          '    <key>UISupportedInterfaceOrientations</key>',
          '    <array>',
          '        <string>UIInterfaceOrientationLandscapeLeft</string>',
          '        <string>UIInterfaceOrientationLandscapeRight</string>',
          '    </array>',
          '    <key>NSAppTransportSecurity</key>',
          '    <dict>',
          '        <key>NSAllowsArbitraryLoads</key>',
          '        <true/>',
          '    </dict>',
          '</dict>',
          '</plist>',
        ].join('\n'),
      );

      zip.file(
        'README-iOS.txt',
        [
          `DSWorld ${APP_VERSION} — Версия для iOS (iPhone и iPad)`,
          '====================================================',
          '',
          'Способ 1 (Самый быстрый, прямо на iPhone / iPad без ПК и Xcode):',
          `1. Откройте в Safari: ${originUrl}`,
          '2. Нажмите кнопку «Поделиться» -> «На экран “Домой”» -> «Добавить».',
          '   Игра установится как автономное полноэкранное PWA-приложение без cookie.',
          '',
          'Способ 2 (Установка профиля iOS WebClip):',
          '1. Откройте файл DSWorld-iOS.mobileconfig на iPhone / iPad.',
          '2. Перейдите в Настройки -> Профиль загружен -> Установить.',
          '',
          'Способ 3 (Нативное приложение IPA через Xcode на Mac):',
          '1. Создайте App-проект в Xcode и замените файлы из папки ios-app/DSWorld/',
          '   (добавив папку WebBundle в Copy Bundle Resources).',
          '2. Выберите iPhone/iPad (или TestFlight / Ad-Hoc) и нажмите Run / Archive.',
        ].join('\r\n'),
      );

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="DSWorld-${APP_VERSION_SLUG}-iOS.zip"`);
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'iOS package error' });
    }
  });

  if (!IS_PROD_BUILD) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath).toLowerCase();
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js'.toLowerCase() ||
            base === 'manifest.webmanifest'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.use((req, res) => {
      if (
        req.method !== 'GET' ||
        /\.(?:js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest|json|zip|mobileconfig)$/i.test(
          req.path,
        )
      ) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = tlsCredentials
    ? https.createServer(tlsCredentials, app)
    : http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4 * 1024 * 1024 });

  setInterval(() => {
    pruneExpiredBans();
  }, 15_000).unref();

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const reqIp = normalizeIp(req.socket.remoteAddress);

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      // Auth / hello handshake
      if (msg.type === 'hello') {
        const identityKey = sanitizeIdentityKey(msg.identityKey);
        if (!identityKey) {
          sendWs(ws, { type: 'error', message: 'Некорректный ключ аккаунта' });
          return;
        }
        const displayName = sanitizeDisplayName(msg.displayName);
        const appearance = sanitizeAppearance(msg.appearance);
        const existingAcc = store.accountsByKey[identityKey];

        const ipBan = findActiveIpBan(reqIp, identityKey, existingAcc?.accountId ?? null);
        if (ipBan) {
          sendWs(ws, {
            type: 'admin:banned',
            kind: 'banip',
            by: ipBan.bannedBy,
            expiresAt: ipBan.expiresAt,
            reason: `Ваш IP заблокирован администратором ${ipBan.bannedBy} (${formatBanExpiryText(ipBan.expiresAt)}).`,
          });
          try {
            ws.close(4003, 'IP Banned');
          } catch {
            // ignore
          }
          return;
        }

        const accBan = findActiveAccountBan(existingAcc?.accountId ?? null, displayName.toLowerCase());
        if (accBan) {
          sendWs(ws, {
            type: 'admin:banned',
            kind: 'ban',
            by: accBan.bannedBy,
            expiresAt: accBan.expiresAt,
            reason: `Аккаунт заблокирован администратором ${accBan.bannedBy} (${formatBanExpiryText(accBan.expiresAt)}).`,
          });
          try {
            ws.close(4003, 'Banned');
          } catch {
            // ignore
          }
          return;
        }

        const isPrivate =
          typeof msg.isPrivate === 'boolean'
            ? msg.isPrivate
            : typeof msg.isPrivateAccount === 'boolean'
              ? msg.isPrivateAccount
              : undefined;
        const acc = ensureAccount(
          identityKey,
          displayName,
          appearance,
          undefined,
          reqIp,
          sanitizeEmail(msg.email),
          msg.playtimeSeconds !== undefined ? sanitizePlaytime(msg.playtimeSeconds) : undefined,
          isPrivate,
        );

        const prevOnline = onlineByAccountId.get(acc.accountId);
        if (prevOnline && prevOnline.ws !== ws) {
          leaveCurrentLobby(prevOnline);
          clientsByWs.delete(prevOnline.ws);
          try {
            prevOnline.ws.close(1000, 'Logged in from another window');
          } catch {
            // ignore
          }
        }

        const player: ConnectedPlayer = {
          ws,
          accountId: acc.accountId,
          identityKey: acc.identityKey,
          ip: reqIp,
          name: displayName,
          lobbyId: null,
          colorIndex: 0,
          colorHex: MULTIPLAYER_ARROW_COLORS[0],
          isHost: false,
          isAdmin: false,
          appearance: acc.appearance,
          x: 128.5,
          y: 25,
          z: 128.5,
          yaw: 0,
          pitch: 0,
          crouch: false,
          swingAnim: 0,
          hp: 20,
          maxHp: 20,
          isDead: false,
          heldItemId: null,
          offhandItemId: null,
          armor: {},
          lastUpdateMs: Date.now(),
        };
        clientsByWs.set(ws, player);
        onlineByAccountId.set(acc.accountId, player);

        const reqs = buildFriendRequestsForAccount(acc.accountId);
        sendWs(ws, {
          type: 'welcome',
          accountId: acc.accountId,
          displayName: acc.displayName,
          email: acc.email ?? '',
          playtimeSeconds: acc.playtimeSeconds ?? 0,
          isPrivateAccount: Boolean(acc.isPrivate),
          friends: buildFriendsForAccount(acc),
          incomingRequests: reqs.incoming,
          outgoingRequests: reqs.outgoing,
          lobbies: Array.from(lobbies.values()).map(serializeLobbySummary),
          serverVersion: APP_VERSION,
        });
        notifyFriendUpdatesFor(acc.accountId);
        return;
      }

      const client = clientsByWs.get(ws);
      if (!client) return;

      if (msg.type === 'profile:update') {
        client.name = sanitizeDisplayName(msg.displayName ?? client.name);
        client.appearance = sanitizeAppearance(msg.appearance ?? client.appearance);
        const rec = store.accountsByKey[client.identityKey];
        if (rec) {
          rec.displayName = client.name;
          rec.appearance = client.appearance;
          if (typeof msg.email === 'string') {
            rec.email = sanitizeEmail(msg.email) ?? '';
          }
          if (typeof msg.isPrivate === 'boolean') {
            rec.isPrivate = msg.isPrivate;
          } else if (typeof msg.isPrivateAccount === 'boolean') {
            rec.isPrivate = msg.isPrivateAccount;
          }
          if (typeof msg.playtimeSeconds === 'number') {
            rec.playtimeSeconds = Math.max(rec.playtimeSeconds ?? 0, sanitizePlaytime(msg.playtimeSeconds));
          }
          persistStore();
        }
        if (client.lobbyId) {
          const lobby = lobbies.get(client.lobbyId);
          if (lobby) {
            broadcastLobby(lobby, {
              type: 'lobby:player_updated',
              player: serializeRemotePlayer(client),
              lobby: serializeLobbySummary(lobby),
            });
          }
        }
        notifyFriendUpdatesFor(client.accountId);
        return;
      }

      if (msg.type === 'playtime:add') {
        const delta = Number(msg.deltaSeconds);
        const rec = store.accountsByKey[client.identityKey];
        if (rec && Number.isFinite(delta) && delta > 0) {
          rec.playtimeSeconds = Math.min(100_000_000, (rec.playtimeSeconds ?? 0) + Math.min(3600, Math.floor(delta)));
          persistStore();
          sendWs(ws, {
            type: 'account:stats',
            playtimeSeconds: rec.playtimeSeconds,
            displayName: rec.displayName,
            email: rec.email ?? '',
          });
        }
        return;
      }

      if (msg.type === 'lobby:list') {
        sendWs(ws, {
          type: 'lobby:list',
          lobbies: Array.from(lobbies.values()).map(serializeLobbySummary),
        });
        return;
      }

      if (msg.type === 'friends:list') {
        const rec = store.accountsByKey[client.identityKey];
        if (rec) {
          sendWs(ws, {
            type: 'friends:list',
            friends: buildFriendsForAccount(rec),
          });
        }
        return;
      }

      if (msg.type === 'friends:requests') {
        const reqs = buildFriendRequestsForAccount(client.accountId);
        sendWs(ws, {
          type: 'friends:requests',
          incoming: reqs.incoming,
          outgoing: reqs.outgoing,
        });
        return;
      }

      if (msg.type === 'friends:chat_history') {
        const friendId = normalizeAccountIdInput(msg.friendAccountId);
        const meRec = store.accountsByKey[client.identityKey];
        const friendRec = friendId ? findAccountById(friendId) : null;
        if (!meRec || !friendRec || !areMutualFriends(meRec, friendRec)) {
          sendWs(ws, { type: 'lobby:error', message: 'Чат доступен только для друзей.' });
          return;
        }
        sendWs(ws, {
          type: 'friends:chat_history',
          friendAccountId: friendRec.accountId,
          messages: getDirectChatMessagesForPair(meRec.accountId, friendRec.accountId),
        });
        return;
      }

      if (msg.type === 'friends:chat_send') {
        const friendId = normalizeAccountIdInput(msg.friendAccountId);
        const meRec = store.accountsByKey[client.identityKey];
        const friendRec = friendId ? findAccountById(friendId) : null;
        if (!meRec || !friendRec) return;
        const result = appendDirectChatMessage(meRec, friendRec, msg.text);
        if (!result.ok) {
          sendWs(ws, { type: 'lobby:error', message: result.error });
        }
        return;
      }

      if (msg.type === 'friends:invite') {
        const targetId = normalizeAccountIdInput(msg.targetAccountId);
        const lobby = client.lobbyId ? lobbies.get(client.lobbyId) : null;
        if (!targetId || !lobby) return;
        const target = onlineByAccountId.get(targetId);
        if (!target) {
          sendWs(ws, { type: 'toast', title: 'Игрок оффлайн', detail: `${targetId} сейчас не в сети`, kind: 'warning' });
          return;
        }
        sendWs(target.ws, {
          type: 'lobby:invite',
          lobbyId: lobby.id,
          lobbyName: lobby.name,
          fromAccountId: client.accountId,
          fromName: client.name,
        });
        sendWs(ws, { type: 'toast', title: 'Приглашение отправлено', detail: `${target.name} (${targetId})`, kind: 'info' });
        return;
      }

      if (msg.type === 'lobby:create') {
        leaveCurrentLobby(client);

        const rawSettings = (msg.settings && typeof msg.settings === 'object' ? msg.settings : {}) as Record<string, unknown>;
        const rawMax = Number(rawSettings.maxPlayers);
        const maxPlayers = Number.isFinite(rawMax) ? Math.max(2, Math.min(10, Math.floor(rawMax))) : 5;
        const diff = VALID_DIFFICULTIES.has(String(rawSettings.difficulty))
          ? (String(rawSettings.difficulty) as LobbySettings['difficulty'])
          : 'normal';
        const gm = VALID_GAME_MODES.has(String(msg.gameMode))
          ? (String(msg.gameMode) as 'survival' | 'creative')
          : 'survival';
        const seedNum = Number(msg.seed);
        const seed = Number.isFinite(seedNum) && seedNum > 0
          ? Math.floor(seedNum) % 10000000
          : Math.floor(100000 + Math.random() * 899999);

        const lobbyId = generateLobbyCode();
        const worldName = typeof msg.worldName === 'string' && msg.worldName.trim()
          ? msg.worldName.trim().slice(0, 36)
          : `Мир #${seed % 1000}`;
        const lobbyName = typeof msg.lobbyName === 'string' && msg.lobbyName.trim()
          ? msg.lobbyName.trim().slice(0, 36)
          : `${worldName}`;

        const lobby: ServerLobby = {
          id: lobbyId,
          name: lobbyName,
          worldName,
          seed,
          gameMode: gm,
          hostAccountId: client.accountId,
          hostName: client.name,
          settings: {
            maxPlayers,
            friendlyFire: Boolean(rawSettings.friendlyFire),
            difficulty: diff,
            adminCommandsEnabled:
              rawSettings.adminCommandsEnabled === undefined ? true : Boolean(rawSettings.adminCommandsEnabled),
            trackersEnabled:
              rawSettings.trackersEnabled === undefined ? true : Boolean(rawSettings.trackersEnabled),
          },
          assignedColorsByAccountId: new Map(),
          admins: new Set([client.accountId]),
          players: new Map(),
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
          cycleSeconds: typeof msg.cycleSeconds === 'number' ? msg.cycleSeconds : 180,
          isRaining: Boolean(msg.isRaining),
          createdAt: Date.now(),
        };

        // Hydrate initial world snapshot deltas from host if provided
        const initWorld = (msg.initialWorld && typeof msg.initialWorld === 'object' ? msg.initialWorld : null) as Record<string, unknown> | null;
        if (initWorld) {
          if (Array.isArray(initWorld.modifiedBlocks)) {
            const arr = initWorld.modifiedBlocks;
            for (let i = 0; i + 3 < arr.length && i < 32000; i += 4) {
              const bx = Math.floor(Number(arr[i]));
              const by = Math.floor(Number(arr[i + 1]));
              const bz = Math.floor(Number(arr[i + 2]));
              const bid = Math.floor(Number(arr[i + 3]));
              if (Number.isFinite(bx) && Number.isFinite(by) && Number.isFinite(bz) && Number.isFinite(bid)) {
                lobby.modifiedBlocks.set(`${bx},${by},${bz}`, bid);
              }
            }
          }
          const loadMap = (arr: unknown, target: Map<string, Record<string, unknown>>, keyField = 'id') => {
            if (!Array.isArray(arr)) return;
            for (const entry of arr.slice(0, 500)) {
              if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>)[keyField] === 'string') {
                target.set(String((entry as Record<string, unknown>)[keyField]), entry as Record<string, unknown>);
              }
            }
          };
          loadMap(initWorld.buildings, lobby.buildings);
          loadMap(initWorld.buildingTorches, lobby.buildingTorches);
          loadMap(initWorld.stations, lobby.stations);
          loadMap(initWorld.chests, lobby.chests);
          loadMap(initWorld.furnaces, lobby.furnaces, 'key');
          loadMap(initWorld.grinders, lobby.grinders);
          loadMap(initWorld.totems, lobby.totems);
          loadMap(initWorld.signs, lobby.signs);
          loadMap(initWorld.scarecrows, lobby.scarecrows);
        }

        const color = assignPlayerLobbyColor(lobby, client.accountId);
        client.lobbyId = lobby.id;
        client.colorIndex = color.colorIndex;
        client.colorHex = color.colorHex;
        client.isHost = true;
        client.isAdmin = true;
        lobby.players.set(client.accountId, client);
        lobbies.set(lobby.id, lobby);

        sendWs(ws, {
          type: 'lobby:joined',
          lobby: serializeLobbySummary(lobby),
          self: serializeRemotePlayer(client),
          players: Array.from(lobby.players.values()).map(serializeRemotePlayer),
          worldSync: buildWorldSyncPayload(lobby),
        });
        broadcastLobbiesList();
        notifyFriendUpdatesFor(client.accountId);
        return;
      }

      if (msg.type === 'lobby:join') {
        const activeIpBan = findActiveIpBan(client.ip, client.identityKey, client.accountId);
        if (activeIpBan) {
          sendWs(ws, {
            type: 'admin:banned',
            kind: 'banip',
            by: activeIpBan.bannedBy,
            expiresAt: activeIpBan.expiresAt,
            reason: `Ваш IP заблокирован (${formatBanExpiryText(activeIpBan.expiresAt)}).`,
          });
          ws.close(4003, 'IP Banned');
          return;
        }
        const activeAccBan = findActiveAccountBan(client.accountId, client.name.toLowerCase());
        if (activeAccBan) {
          sendWs(ws, {
            type: 'admin:banned',
            kind: 'ban',
            by: activeAccBan.bannedBy,
            expiresAt: activeAccBan.expiresAt,
            reason: `Аккаунт заблокирован (${formatBanExpiryText(activeAccBan.expiresAt)}).`,
          });
          ws.close(4003, 'Banned');
          return;
        }

        const targetId = typeof msg.lobbyId === 'string' ? msg.lobbyId.trim().toUpperCase() : '';
        const lobby = lobbies.get(targetId);
        if (!lobby) {
          sendWs(ws, { type: 'lobby:error', message: `Лобби «${targetId}» не найдено.` });
          return;
        }
        if (lobby.players.size >= lobby.settings.maxPlayers && !lobby.players.has(client.accountId)) {
          sendWs(ws, {
            type: 'lobby:error',
            message: `Лобби заполнено (${lobby.players.size}/${lobby.settings.maxPlayers}).`,
          });
          return;
        }

        if (client.lobbyId !== lobby.id) {
          leaveCurrentLobby(client);
        }

        const color = assignPlayerLobbyColor(lobby, client.accountId);
        client.lobbyId = lobby.id;
        client.colorIndex = color.colorIndex;
        client.colorHex = color.colorHex;
        client.isHost = lobby.hostAccountId === client.accountId;
        // Joining players do NOT have admin rights by default unless host or explicitly granted
        client.isAdmin = client.isHost || lobby.admins.has(client.accountId);
        lobby.players.set(client.accountId, client);

        sendWs(ws, {
          type: 'lobby:joined',
          lobby: serializeLobbySummary(lobby),
          self: serializeRemotePlayer(client),
          players: Array.from(lobby.players.values()).map(serializeRemotePlayer),
          worldSync: buildWorldSyncPayload(lobby),
        });

        broadcastLobby(
          lobby,
          {
            type: 'lobby:player_joined',
            player: serializeRemotePlayer(client),
            lobby: serializeLobbySummary(lobby),
          },
          client.accountId,
        );
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender: 'Система',
          text: `${client.name} (${client.accountId}) присоединился к игре.`,
          kind: 'system',
          timestamp: Date.now(),
        });
        broadcastLobbiesList();
        notifyFriendUpdatesFor(client.accountId);
        return;
      }

      if (msg.type === 'lobby:leave') {
        leaveCurrentLobby(client);
        sendWs(ws, { type: 'lobby:left' });
        return;
      }

      const lobby = client.lobbyId ? lobbies.get(client.lobbyId) : null;
      if (!lobby) return;

      if (msg.type === 'lobby:update_settings') {
        if (lobby.hostAccountId !== client.accountId) {
          sendWs(ws, { type: 'lobby:error', message: 'Только хост может менять настройки лобби.' });
          return;
        }
        const patch = (msg.settings && typeof msg.settings === 'object' ? msg.settings : {}) as Record<string, unknown>;
        if (patch.maxPlayers !== undefined) {
          const n = Number(patch.maxPlayers);
          if (Number.isFinite(n)) {
            lobby.settings.maxPlayers = Math.max(lobby.players.size, Math.max(2, Math.min(10, Math.floor(n))));
          }
        }
        if (typeof patch.friendlyFire === 'boolean') {
          lobby.settings.friendlyFire = patch.friendlyFire;
        }
        if (typeof patch.difficulty === 'string' && VALID_DIFFICULTIES.has(patch.difficulty)) {
          lobby.settings.difficulty = patch.difficulty as LobbySettings['difficulty'];
        }
        if (typeof patch.adminCommandsEnabled === 'boolean') {
          lobby.settings.adminCommandsEnabled = patch.adminCommandsEnabled;
        }
        if (typeof patch.trackersEnabled === 'boolean') {
          lobby.settings.trackersEnabled = patch.trackersEnabled;
        }
        broadcastLobby(lobby, {
          type: 'lobby:settings_updated',
          lobby: serializeLobbySummary(lobby),
        });
        broadcastLobbiesList();
        return;
      }

      if (msg.type === 'player:pose') {
        const x = Number(msg.x);
        const y = Number(msg.y);
        const z = Number(msg.z);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
        client.x = x;
        client.y = y;
        client.z = z;
        client.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : client.yaw;
        client.pitch = Number.isFinite(Number(msg.pitch)) ? Number(msg.pitch) : client.pitch;
        client.crouch = Boolean(msg.crouch);
        client.swingAnim = Number.isFinite(Number(msg.swingAnim)) ? Math.max(0, Math.min(1, Number(msg.swingAnim))) : 0;
        client.hp = Number.isFinite(Number(msg.hp)) ? Math.max(0, Math.min(200, Number(msg.hp))) : client.hp;
        client.maxHp = Number.isFinite(Number(msg.maxHp)) ? Math.max(1, Math.min(200, Number(msg.maxHp))) : client.maxHp;
        client.isDead = Boolean(msg.isDead);
        client.heldItemId = typeof msg.heldItemId === 'string' ? msg.heldItemId.slice(0, 48) : null;
        client.offhandItemId = typeof msg.offhandItemId === 'string' ? msg.offhandItemId.slice(0, 48) : null;
        if (msg.armor && typeof msg.armor === 'object') {
          const a = msg.armor as Record<string, unknown>;
          client.armor = {
            head: typeof a.head === 'string' ? a.head.slice(0, 48) : null,
            chest: typeof a.chest === 'string' ? a.chest.slice(0, 48) : null,
            legs: typeof a.legs === 'string' ? a.legs.slice(0, 48) : null,
            feet: typeof a.feet === 'string' ? a.feet.slice(0, 48) : null,
            backpack: typeof a.backpack === 'string' ? a.backpack.slice(0, 48) : null,
          };
        }
        client.lastUpdateMs = Date.now();

        broadcastLobby(
          lobby,
          {
            type: 'player:pose',
            player: serializeRemotePlayer(client),
          },
          client.accountId,
        );
        return;
      }

      if (msg.type === 'chat:message') {
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 160) : '';
        if (!text) return;
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender: client.name,
          senderAccountId: client.accountId,
          senderColor: client.colorHex,
          text,
          kind: 'player',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:grant') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const nick = typeof msg.targetName === 'string' ? msg.targetName.trim().toLowerCase() : '';
        const target = Array.from(lobby.players.values()).find(
          (p) => p.name.trim().toLowerCase() === nick || p.accountId.toLowerCase() === nick,
        );
        if (!target) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `Игрок «${String(msg.targetName || '')}» не найден в лобби.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        target.isAdmin = true;
        lobby.admins.add(target.accountId);
        broadcastLobby(lobby, {
          type: 'lobby:player_updated',
          player: serializeRemotePlayer(target),
          lobby: serializeLobbySummary(lobby),
        });
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `Игроку «${target.name}» выдан статус администратора.`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:kill') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const scope = typeof msg.scope === 'string' ? msg.scope.trim().toLowerCase() : '';
        if (scope === 'all') {
          broadcastLobby(lobby, {
            type: 'admin:force_kill',
            by: client.name,
          });
        } else {
          const target = Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === scope || p.accountId.toLowerCase() === scope,
          );
          if (target) {
            sendWs(target.ws, { type: 'admin:force_kill', by: client.name });
          }
        }
        return;
      }

      if (msg.type === 'admin:give') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const rawItemId = typeof msg.itemId === 'string' ? msg.itemId.trim().toLowerCase() : '';
        if (!rawItemId || !/^[a-z0-9_]{1,64}$/.test(rawItemId)) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Некорректный идентификатор предмета.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const rawCount = Number(msg.count);
        const safeCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(999, Math.floor(rawCount))) : 1;
        const scopeRaw = msg.targetScope === 'all' ? 'all' : msg.targetScope === 'player' ? 'player' : 'me';
        if (scopeRaw === 'me') {
          sendWs(ws, {
            type: 'admin:give_item',
            itemId: rawItemId,
            count: safeCount,
            by: client.name,
            scope: 'me',
          });
        } else if (scopeRaw === 'all') {
          broadcastLobby(lobby, {
            type: 'admin:give_item',
            itemId: rawItemId,
            count: safeCount,
            by: client.name,
            scope: 'all',
          });
        } else {
          const nick = typeof msg.targetName === 'string' ? msg.targetName.trim().toLowerCase() : '';
          const target = Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === nick || p.accountId.toLowerCase() === nick,
          );
          if (!target) {
            sendWs(ws, {
              type: 'chat:message',
              id: `err_${Date.now()}`,
              sender: 'Система',
              text: `Игрок «${String(msg.targetName || '')}» не найден в лобби.`,
              kind: 'error',
              timestamp: Date.now(),
            });
            return;
          }
          sendWs(target.ws, {
            type: 'admin:give_item',
            itemId: rawItemId,
            count: safeCount,
            by: client.name,
            scope: 'player',
          });
          if (target.ws !== ws) {
            sendWs(ws, {
              type: 'chat:message',
              id: `sys_${Date.now()}`,
              sender: 'Система',
              text: `Выдано ${rawItemId} ×${safeCount} игроку «${target.name}».`,
              kind: 'system',
              timestamp: Date.now(),
            });
          }
        }
        return;
      }

      if (msg.type === 'admin:damage') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const rawAmt = Number(msg.amount);
        if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Урон должен быть положительным числом.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const safeAmt = Math.min(10000, Number(rawAmt.toFixed(1)));
        const scopeRaw = msg.targetScope === 'all' ? 'all' : msg.targetScope === 'player' ? 'player' : 'me';
        if (scopeRaw === 'me') {
          sendWs(ws, {
            type: 'admin:true_damage',
            amount: safeAmt,
            by: client.name,
            scope: 'me',
          });
        } else if (scopeRaw === 'all') {
          broadcastLobby(lobby, {
            type: 'admin:true_damage',
            amount: safeAmt,
            by: client.name,
            scope: 'all',
          });
        } else {
          const nick = typeof msg.targetName === 'string' ? msg.targetName.trim().toLowerCase() : '';
          const target = Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === nick || p.accountId.toLowerCase() === nick,
          );
          if (!target) {
            sendWs(ws, {
              type: 'chat:message',
              id: `err_${Date.now()}`,
              sender: 'Система',
              text: `Игрок «${String(msg.targetName || '')}» не найден в лобби.`,
              kind: 'error',
              timestamp: Date.now(),
            });
            return;
          }
          sendWs(target.ws, {
            type: 'admin:true_damage',
            amount: safeAmt,
            by: client.name,
            scope: 'player',
          });
          if (target.ws !== ws) {
            sendWs(ws, {
              type: 'chat:message',
              id: `sys_${Date.now()}`,
              sender: 'Система',
              text: `Нанесён чистый урон ${safeAmt} игроку «${target.name}» (игнорируя броню).`,
              kind: 'system',
              timestamp: Date.now(),
            });
          }
        }
        return;
      }

      if (msg.type === 'admin:kick') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const qRaw = typeof msg.targetName === 'string' ? msg.targetName.trim() : '';
        const q = qRaw.toLowerCase();
        const target =
          Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          ) ||
          Array.from(onlineByAccountId.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          );
        if (!target) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `Игрок «${qRaw}» не найден в сети.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        if (target.accountId === client.accountId || target.accountId === lobby.hostAccountId) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Нельзя кикнуть самого себя или хоста лобби.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const kickedName = target.name;
        sendWs(target.ws, {
          type: 'admin:kicked',
          by: client.name,
          lobbyName: lobby.name,
        });
        leaveCurrentLobby(target);
        clientsByWs.delete(target.ws);
        if (onlineByAccountId.get(target.accountId)?.ws === target.ws) {
          onlineByAccountId.delete(target.accountId);
        }
        try {
          target.ws.close(4001, 'Kicked');
        } catch {
          // ignore
        }
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `${kickedName} кикнут из лобби и с сервера администратором ${client.name}. Может вернуться по коду или приглашению.`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:ban') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const qRaw = typeof msg.targetName === 'string' ? msg.targetName.trim() : '';
        const q = qRaw.toLowerCase();
        const dur = parseDurationMs(msg.duration);
        if (!dur.ok) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Неверный формат времени. Используйте например 2h (2ч) или 120m (120м).',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const liveTarget =
          Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          ) ||
          Array.from(onlineByAccountId.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          );
        const storedAcc = !liveTarget
          ? Object.values(store.accountsByKey).find(
              (a) => a.displayName.trim().toLowerCase() === q || a.accountId.toLowerCase() === q,
            )
          : store.accountsByKey[liveTarget.identityKey];
        const targetAccountId = liveTarget?.accountId || storedAcc?.accountId;
        const targetName = liveTarget?.name || storedAcc?.displayName || qRaw;
        if (!targetAccountId) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `Игрок «${qRaw}» не найден.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        if (targetAccountId === client.accountId || targetAccountId === lobby.hostAccountId) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Нельзя забанить самого себя или хоста лобби.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const expiresAt = dur.ms !== null ? Date.now() + dur.ms : null;
        const record: BanRecord = {
          id: `ban_${targetAccountId}`,
          accountId: targetAccountId,
          identityKey: liveTarget?.identityKey || storedAcc?.identityKey,
          name: targetName,
          nameLower: targetName.trim().toLowerCase(),
          bannedBy: client.name,
          createdAt: Date.now(),
          expiresAt,
          kind: 'ban',
        };
        store.accountBans[targetAccountId] = record;
        persistStore();

        if (liveTarget) {
          sendWs(liveTarget.ws, {
            type: 'admin:banned',
            kind: 'ban',
            by: client.name,
            expiresAt,
            reason: `Вы забанены администратором ${client.name} (${formatBanExpiryText(expiresAt)}).`,
          });
          leaveCurrentLobby(liveTarget);
          clientsByWs.delete(liveTarget.ws);
          if (onlineByAccountId.get(liveTarget.accountId)?.ws === liveTarget.ws) {
            onlineByAccountId.delete(liveTarget.accountId);
          }
          try {
            liveTarget.ws.close(4003, 'Banned');
          } catch {
            // ignore
          }
        }
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `${targetName} (${targetAccountId}) забанен администратором ${client.name} (${formatBanExpiryText(expiresAt)}).`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:unban') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        pruneExpiredBans();
        const qRaw = typeof msg.targetName === 'string' ? msg.targetName.trim() : '';
        const q = qRaw.toLowerCase();
        const qNoHash = q.replace(/^#/, '');
        let unbannedName: string | null = null;
        for (const [k, ban] of Object.entries(store.accountBans)) {
          if (
            ban.nameLower === q ||
            (ban.accountId && (ban.accountId.toLowerCase() === q || ban.accountId.toLowerCase().replace(/^#/, '') === qNoHash))
          ) {
            unbannedName = ban.name;
            delete store.accountBans[k];
          }
        }
        if (!unbannedName) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `Активный бан для «${qRaw}» не найден.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        persistStore();
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `Игрок «${unbannedName}» разбанен администратором ${client.name}.`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:banip') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const qRaw = typeof msg.targetName === 'string' ? msg.targetName.trim() : '';
        const q = qRaw.toLowerCase();
        const dur = parseDurationMs(msg.duration);
        if (!dur.ok) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Неверный формат времени. Используйте например 2h (2ч) или 120m (120м).',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        const liveTarget =
          Array.from(lobby.players.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          ) ||
          Array.from(onlineByAccountId.values()).find(
            (p) => p.name.trim().toLowerCase() === q || p.accountId.toLowerCase() === q,
          );
        const storedAcc = !liveTarget
          ? Object.values(store.accountsByKey).find(
              (a) => a.displayName.trim().toLowerCase() === q || a.accountId.toLowerCase() === q,
            )
          : store.accountsByKey[liveTarget.identityKey];
        const targetIp = liveTarget?.ip || storedAcc?.lastIp;
        const targetAccountId = liveTarget?.accountId || storedAcc?.accountId;
        const targetName = liveTarget?.name || storedAcc?.displayName || qRaw;

        if (!targetIp) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `Игрок «${qRaw}» или его IP-адрес не найден.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        if (targetAccountId === client.accountId || targetAccountId === lobby.hostAccountId) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Нельзя заблокировать IP самого себя или хоста лобби.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }

        const expiresAt = dur.ms !== null ? Date.now() + dur.ms : null;
        const banKey = isLoopbackIp(targetIp) && targetAccountId ? `${targetIp}:${targetAccountId}` : targetIp;
        store.ipBans[banKey] = {
          id: `banip_${banKey}`,
          accountId: targetAccountId,
          identityKey: liveTarget?.identityKey || storedAcc?.identityKey,
          name: targetName,
          nameLower: targetName.trim().toLowerCase(),
          ip: targetIp,
          bannedBy: client.name,
          createdAt: Date.now(),
          expiresAt,
          kind: 'banip',
        };
        persistStore();

        const toDisconnect: ConnectedPlayer[] = [];
        for (const p of clientsByWs.values()) {
          if (p.accountId === client.accountId || p.accountId === lobby.hostAccountId) continue;
          if (isLoopbackIp(targetIp)) {
            if (p.accountId === targetAccountId || p.identityKey === (liveTarget?.identityKey || storedAcc?.identityKey)) {
              toDisconnect.push(p);
            }
          } else if (p.ip === targetIp || p.accountId === targetAccountId) {
            toDisconnect.push(p);
          }
        }
        for (const victim of toDisconnect) {
          sendWs(victim.ws, {
            type: 'admin:banned',
            kind: 'banip',
            by: client.name,
            expiresAt,
            reason: `Ваш IP заблокирован администратором ${client.name} (${formatBanExpiryText(expiresAt)}).`,
          });
          leaveCurrentLobby(victim);
          clientsByWs.delete(victim.ws);
          if (onlineByAccountId.get(victim.accountId)?.ws === victim.ws) {
            onlineByAccountId.delete(victim.accountId);
          }
          try {
            victim.ws.close(4003, 'IP Banned');
          } catch {
            // ignore
          }
        }

        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `${targetName} заблокирован по IP администратором ${client.name} (${formatBanExpiryText(expiresAt)}).`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:unbanip') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        pruneExpiredBans();
        const qRaw = typeof msg.targetName === 'string' ? msg.targetName.trim() : '';
        const q = qRaw.toLowerCase();
        const qNoHash = q.replace(/^#/, '');
        let unbannedLabel: string | null = null;
        for (const [k, ban] of Object.entries(store.ipBans)) {
          if (
            ban.nameLower === q ||
            ban.ip === qRaw ||
            (ban.accountId && (ban.accountId.toLowerCase() === q || ban.accountId.toLowerCase().replace(/^#/, '') === qNoHash))
          ) {
            unbannedLabel = ban.name || ban.ip || qRaw;
            delete store.ipBans[k];
          }
        }
        if (!unbannedLabel) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: `IP-бан для «${qRaw}» не найден.`,
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        persistStore();
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `Снята IP-блокировка для «${unbannedLabel}» (${client.name}).`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:complexity') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const rawDiff = typeof msg.difficulty === 'string' ? msg.difficulty.trim().toLowerCase() : '';
        const diffMap: Record<string, LobbySettings['difficulty']> = {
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
        if (!mapped || !VALID_DIFFICULTIES.has(mapped)) {
          sendWs(ws, {
            type: 'chat:message',
            id: `err_${Date.now()}`,
            sender: 'Система',
            text: 'Укажите сложность: adventure / beginner / standard / hardcore / nightmare.',
            kind: 'error',
            timestamp: Date.now(),
          });
          return;
        }
        lobby.settings.difficulty = mapped;
        broadcastLobby(lobby, {
          type: 'lobby:settings_updated',
          lobby: serializeLobbySummary(lobby),
        });
        broadcastLobbiesList();
        const labelMap: Record<LobbySettings['difficulty'], string> = {
          adventure: 'Приключение',
          easy: 'Новичок',
          normal: 'Стандарт',
          hardcore: 'Хардкор',
          nightmare: 'Кошмар',
        };
        broadcastLobby(lobby, {
          type: 'chat:message',
          id: `sys_${Date.now()}`,
          sender: 'Система',
          text: `Сложность мира изменена на «${labelMap[mapped]}» (${client.name}).`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'admin:gamemode') {
        if (!lobby.settings.adminCommandsEnabled || !client.isAdmin) {
          sendWs(ws, { type: 'lobby:error', message: 'Команды администратора отключены или у вас нет прав.' });
          return;
        }
        const rawMode = String(msg.gameMode ?? '').trim().toLowerCase();
        const gm: 'survival' | 'creative' | null =
          rawMode === '0' || rawMode === 'survival'
            ? 'survival'
            : rawMode === '1' || rawMode === 'creative'
              ? 'creative'
              : null;
        if (!gm) return;
        const scope = msg.scope === 'all' ? 'all' : 'self';
        const gmLabel = gm === 'creative' ? 'Креатив' : 'Выживание';
        if (scope === 'all') {
          lobby.gameMode = gm;
          broadcastLobby(lobby, {
            type: 'lobby:settings_updated',
            lobby: serializeLobbySummary(lobby),
          });
          broadcastLobby(lobby, {
            type: 'admin:force_gamemode',
            gameMode: gm,
            scope: 'all',
            by: client.name,
          });
          broadcastLobbiesList();
          broadcastLobby(lobby, {
            type: 'chat:message',
            id: `sys_${Date.now()}`,
            sender: 'Система',
            text: `${client.name} переключил режим всех игроков на «${gmLabel}».`,
            kind: 'system',
            timestamp: Date.now(),
          });
        } else {
          sendWs(ws, {
            type: 'admin:force_gamemode',
            gameMode: gm,
            scope: 'self',
            by: client.name,
          });
          sendWs(ws, {
            type: 'chat:message',
            id: `sys_${Date.now()}`,
            sender: 'Система',
            text: `Ваш режим игры переключён на «${gmLabel}».`,
            kind: 'system',
            timestamp: Date.now(),
          });
        }
        return;
      }

      if (msg.type === 'pvp:hit') {
        if (!lobby.settings.friendlyFire) return;
        const targetAccountId = typeof msg.targetAccountId === 'string' ? msg.targetAccountId : '';
        const target = lobby.players.get(targetAccountId);
        if (!target || target.accountId === client.accountId || target.isDead) return;
        const rawDmg = Number(msg.damage);
        if (!Number.isFinite(rawDmg) || rawDmg <= 0) return;
        const clampedDmg = Math.min(80, Number(rawDmg.toFixed(1)));
        const dirX = Number.isFinite(Number(msg.dirX)) ? Number(msg.dirX) : 0;
        const dirZ = Number.isFinite(Number(msg.dirZ)) ? Number(msg.dirZ) : 0;
        sendWs(target.ws, {
          type: 'pvp:damage',
          attackerAccountId: client.accountId,
          attackerName: client.name,
          damage: clampedDmg,
          isCrit: Boolean(msg.isCrit),
          dirX,
          dirZ,
        });
        return;
      }

      if (msg.type === 'world:block_set') {
        const edits = Array.isArray(msg.edits) ? msg.edits : [];
        const cleanEdits: [number, number, number, number][] = [];
        for (const e of edits.slice(0, 1024)) {
          if (!Array.isArray(e) || e.length < 4) continue;
          const bx = Math.floor(Number(e[0]));
          const by = Math.floor(Number(e[1]));
          const bz = Math.floor(Number(e[2]));
          const bid = Math.floor(Number(e[3]));
          if (!Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz) || !Number.isFinite(bid)) continue;
          lobby.modifiedBlocks.set(`${bx},${by},${bz}`, bid);
          cleanEdits.push([bx, by, bz, bid]);
        }
        if (cleanEdits.length > 0) {
          broadcastLobby(lobby, { type: 'world:block_set', edits: cleanEdits }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:building_place' && msg.building && typeof msg.building === 'object') {
        const b = msg.building as Record<string, unknown>;
        if (typeof b.id === 'string') {
          lobby.buildings.set(b.id, b);
          broadcastLobby(lobby, { type: 'world:building_place', building: b }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:building_update' && msg.building && typeof msg.building === 'object') {
        const b = msg.building as Record<string, unknown>;
        if (typeof b.id === 'string') {
          lobby.buildings.set(b.id, b);
          broadcastLobby(lobby, { type: 'world:building_update', building: b }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:building_remove' && typeof msg.buildingId === 'string') {
        lobby.buildings.delete(msg.buildingId);
        broadcastLobby(lobby, { type: 'world:building_remove', buildingId: msg.buildingId }, client.accountId);
        return;
      }

      if (msg.type === 'world:torch_place' && msg.torch && typeof msg.torch === 'object') {
        const t = msg.torch as Record<string, unknown>;
        if (typeof t.id === 'string') {
          lobby.buildingTorches.set(t.id, t);
          broadcastLobby(lobby, { type: 'world:torch_place', torch: t }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:torch_remove' && typeof msg.torchId === 'string') {
        lobby.buildingTorches.delete(msg.torchId);
        broadcastLobby(lobby, { type: 'world:torch_remove', torchId: msg.torchId }, client.accountId);
        return;
      }

      if (msg.type === 'world:station_place' && msg.station && typeof msg.station === 'object') {
        const st = msg.station as Record<string, unknown>;
        if (typeof st.id === 'string') {
          lobby.stations.set(st.id, st);
          broadcastLobby(lobby, { type: 'world:station_place', station: st }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:station_remove' && typeof msg.stationId === 'string') {
        lobby.stations.delete(msg.stationId);
        lobby.chests.delete(msg.stationId);
        lobby.grinders.delete(msg.stationId);
        lobby.totems.delete(msg.stationId);
        lobby.signs.delete(msg.stationId);
        broadcastLobby(lobby, { type: 'world:station_remove', stationId: msg.stationId }, client.accountId);
        return;
      }

      if (msg.type === 'world:sign_update' && msg.sign && typeof msg.sign === 'object') {
        const sg = msg.sign as Record<string, unknown>;
        if (typeof sg.id === 'string') {
          lobby.signs.set(sg.id, sg);
          broadcastLobby(lobby, { type: 'world:sign_update', sign: sg }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:scarecrow_place' && msg.scarecrow && typeof msg.scarecrow === 'object') {
        const sc = msg.scarecrow as Record<string, unknown>;
        if (typeof sc.id === 'string') {
          lobby.scarecrows.set(sc.id, sc);
          broadcastLobby(lobby, { type: 'world:scarecrow_place', scarecrow: sc }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:scarecrow_remove' && typeof msg.scarecrowId === 'string') {
        lobby.scarecrows.delete(msg.scarecrowId);
        broadcastLobby(lobby, { type: 'world:scarecrow_remove', scarecrowId: msg.scarecrowId }, client.accountId);
        return;
      }

      if (msg.type === 'world:scarecrow_hit' && typeof msg.scarecrowId === 'string') {
        broadcastLobby(
          lobby,
          {
            type: 'world:scarecrow_hit',
            scarecrowId: msg.scarecrowId,
            dirX: Number(msg.dirX) || 0,
            dirZ: Number(msg.dirZ) || 0,
          },
          client.accountId,
        );
        return;
      }

      if (msg.type === 'world:tree_fall') {
        broadcastLobby(
          lobby,
          {
            type: 'world:tree_fall',
            bx: Number(msg.bx) || 0,
            by: Number(msg.by) || 0,
            bz: Number(msg.bz) || 0,
            brokenId: Number(msg.brokenId) || 0,
            dirX: Number(msg.dirX) || 1,
            dirZ: Number(msg.dirZ) || 0,
            logs: Array.isArray(msg.logs) ? msg.logs.slice(0, 256) : [],
            leaves: Array.isArray(msg.leaves) ? msg.leaves.slice(0, 512) : [],
            coconuts: Array.isArray(msg.coconuts) ? msg.coconuts.slice(0, 64) : [],
          },
          client.accountId,
        );
        return;
      }

      if (msg.type === 'mob:sync') {
        if (!client.isHost || !Array.isArray(msg.mobs)) return;
        broadcastLobby(
          lobby,
          {
            type: 'mob:sync',
            mobs: msg.mobs.slice(0, 128),
          },
          client.accountId,
        );
        return;
      }

      if (msg.type === 'mob:hit' && typeof msg.mobId === 'string') {
        const hostPlayer = lobby.players.get(lobby.hostAccountId);
        if (hostPlayer && hostPlayer.accountId !== client.accountId) {
          sendWs(hostPlayer.ws, {
            type: 'mob:hit',
            mobId: msg.mobId,
            damage: Number(msg.damage) || 0,
            isCrit: Boolean(msg.isCrit),
            dirX: Number(msg.dirX) || 0,
            dirZ: Number(msg.dirZ) || 0,
            attackerAccountId: client.accountId,
            attackerName: client.name,
            weaponHasPoison: Boolean(msg.weaponHasPoison),
            deathProc: Boolean(msg.deathProc),
          });
        }
        return;
      }

      if (msg.type === 'mob:loot' && typeof msg.targetAccountId === 'string') {
        if (!client.isHost) return;
        const targetPlayer = lobby.players.get(msg.targetAccountId);
        if (targetPlayer) {
          sendWs(targetPlayer.ws, {
            type: 'mob:loot',
            targetAccountId: msg.targetAccountId,
            mobName: String(msg.mobName || 'Моб'),
            drops: Array.isArray(msg.drops) ? msg.drops.slice(0, 24) : [],
            xp: Number(msg.xp) || 0,
            silver: Number(msg.silver) || 0,
            killed: Boolean(msg.killed),
          });
        }
        return;
      }

      if (msg.type === 'world:chest_update' && msg.chest && typeof msg.chest === 'object') {
        const ch = msg.chest as Record<string, unknown>;
        if (typeof ch.id === 'string') {
          lobby.chests.set(ch.id, ch);
          broadcastLobby(lobby, { type: 'world:chest_update', chest: ch }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:furnace_update' && msg.furnace && typeof msg.furnace === 'object') {
        const fn = msg.furnace as Record<string, unknown>;
        if (typeof fn.key === 'string') {
          lobby.furnaces.set(fn.key, fn);
          broadcastLobby(lobby, { type: 'world:furnace_update', furnace: fn }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:totem_update' && msg.totem && typeof msg.totem === 'object') {
        const tt = msg.totem as Record<string, unknown>;
        if (typeof tt.id === 'string') {
          lobby.totems.set(tt.id, tt);
          broadcastLobby(lobby, { type: 'world:totem_update', totem: tt }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:time_set') {
        const isClockSync = Boolean(msg.clockSync) && client.isHost;
        if (!isClockSync && !(lobby.settings.adminCommandsEnabled && client.isAdmin)) return;
        const sec = Number(msg.cycleSeconds);
        if (Number.isFinite(sec)) {
          lobby.cycleSeconds = Math.max(0, Math.min(1800, sec));
          broadcastLobby(lobby, { type: 'world:time_set', cycleSeconds: lobby.cycleSeconds }, client.accountId);
        }
        return;
      }

      if (msg.type === 'world:weather_set') {
        const isClockSync = Boolean(msg.clockSync) && client.isHost;
        if (!isClockSync && !(lobby.settings.adminCommandsEnabled && client.isAdmin)) return;
        lobby.isRaining = Boolean(msg.isRaining);
        broadcastLobby(lobby, { type: 'world:weather_set', isRaining: lobby.isRaining }, client.accountId);
        return;
      }

      if (msg.type === 'world:xp_drop' && typeof msg.syncId === 'string') {
        const x = Number(msg.x);
        const y = Number(msg.y);
        const z = Number(msg.z);
        const amount = Math.round(Number(msg.amount));
        if (
          msg.syncId.length > 0 &&
          msg.syncId.length <= 80 &&
          Number.isFinite(x) &&
          Number.isFinite(y) &&
          Number.isFinite(z) &&
          Number.isFinite(amount) &&
          amount > 0
        ) {
          broadcastLobby(
            lobby,
            {
              type: 'world:xp_drop',
              syncId: msg.syncId,
              x,
              y,
              z,
              amount: Math.min(1_000_000, amount),
            },
            client.accountId,
          );
        }
        return;
      }

      if (msg.type === 'world:xp_collect' && typeof msg.syncId === 'string') {
        if (msg.syncId.length > 0 && msg.syncId.length <= 80) {
          broadcastLobby(
            lobby,
            {
              type: 'world:xp_collect',
              syncId: msg.syncId,
            },
            client.accountId,
          );
        }
      }
    });

    ws.on('close', () => {
      const client = clientsByWs.get(ws);
      if (!client) return;
      clientsByWs.delete(ws);
      if (onlineByAccountId.get(client.accountId)?.ws === ws) {
        onlineByAccountId.delete(client.accountId);
      }
      leaveCurrentLobby(client);
      notifyFriendUpdatesFor(client.accountId);
    });
  });

  server.listen(PORT, HOST, () => {
    const proto = isTlsEnabled ? 'https' : 'http';
    const ips = getLanAddresses();
    console.log(`DSWorld server running on ${proto}://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`LAN URL: ${ips.map((ip) => `${proto}://${ip}:${PORT}`).join(', ')}`);
    }
  });
}

void startServer();
