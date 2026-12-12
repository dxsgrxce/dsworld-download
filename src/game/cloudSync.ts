import {
  User,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getRedirectResult,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  ArmorSlotType,
  DEFAULT_PLAYER_APPEARANCE,
  InventorySlot,
  PlayerAppearance,
  UserAccountInfo,
  WorldMeta,
  WorldSaveSnapshot,
} from './types';

const LOCAL_SNAPSHOT_PREFIX = 'dsworld_snapshot_v1_';
const LOCAL_APPEARANCE_KEY = 'dsworld_appearance_v1';

export function mapFirebaseUser(user: User | null): UserAccountInfo | null {
  if (!user) return null;
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Игрок',
    email: user.email || '',
    emailVerified: user.emailVerified || isGoogle,
    provider: isGoogle ? 'google' : 'password',
  };
}

export function loadLocalAppearance(): PlayerAppearance {
  try {
    const raw = localStorage.getItem(LOCAL_APPEARANCE_KEY);
    if (!raw) return { ...DEFAULT_PLAYER_APPEARANCE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PLAYER_APPEARANCE,
      ...(parsed ?? {}),
    };
  } catch {
    return { ...DEFAULT_PLAYER_APPEARANCE };
  }
}

export function saveLocalAppearance(appearance: PlayerAppearance): void {
  try {
    localStorage.setItem(LOCAL_APPEARANCE_KEY, JSON.stringify(appearance));
  } catch {
    // ignore storage quota
  }
}

export function saveLocalWorldSnapshot(
  worldId: string,
  snapshot: WorldSaveSnapshot,
): void {
  try {
    localStorage.setItem(`${LOCAL_SNAPSHOT_PREFIX}${worldId}`, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota
  }
}

export function loadLocalWorldSnapshot(worldId: string): WorldSaveSnapshot | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_SNAPSHOT_PREFIX}${worldId}`);
    if (!raw) return null;
    return JSON.parse(raw) as WorldSaveSnapshot;
  } catch {
    return null;
  }
}

export function deleteLocalWorldSnapshot(worldId: string): void {
  try {
    localStorage.removeItem(`${LOCAL_SNAPSHOT_PREFIX}${worldId}`);
  } catch {
    // ignore
  }
}

function sanitizeAppearance(app: PlayerAppearance): PlayerAppearance {
  return {
    skinColor: String(app.skinColor || DEFAULT_PLAYER_APPEARANCE.skinColor).slice(0, 16),
    hairStyle: app.hairStyle || DEFAULT_PLAYER_APPEARANCE.hairStyle,
    hairColor: String(app.hairColor || DEFAULT_PLAYER_APPEARANCE.hairColor).slice(0, 16),
    eyeColor: String(app.eyeColor || DEFAULT_PLAYER_APPEARANCE.eyeColor).slice(0, 16),
    shirtColor: String(app.shirtColor || DEFAULT_PLAYER_APPEARANCE.shirtColor).slice(0, 16),
    pantsColor: String(app.pantsColor || DEFAULT_PLAYER_APPEARANCE.pantsColor).slice(0, 16),
    shoesColor: String(app.shoesColor || DEFAULT_PLAYER_APPEARANCE.shoesColor).slice(0, 16),
    hatStyle: app.hatStyle || 'none',
    hatColor: String(app.hatColor || DEFAULT_PLAYER_APPEARANCE.hatColor).slice(0, 16),
    faceAccessory: app.faceAccessory || 'none',
    faceAccessoryColor: String(
      app.faceAccessoryColor || DEFAULT_PLAYER_APPEARANCE.faceAccessoryColor,
    ).slice(0, 16),
    capeStyle: app.capeStyle || 'none',
    capeColor: String(app.capeColor || DEFAULT_PLAYER_APPEARANCE.capeColor).slice(0, 16),
    facialHairStyle: app.facialHairStyle || 'none',
  };
}

function sanitizeSlot(slot: InventorySlot | null): Record<string, unknown> | null {
  if (!slot) return null;
  const out: Record<string, unknown> = {
    itemId: slot.itemId,
    count: Math.max(1, Math.floor(slot.count)),
  };
  if (typeof slot.durability === 'number') out.durability = Math.floor(slot.durability);
  if (typeof slot.maxDurability === 'number') {
    out.maxDurability = Math.floor(slot.maxDurability);
  }
  if (slot.mod) out.mod = slot.mod;
  if (slot.poisonMod) out.poisonMod = true;
  if (typeof slot.waterStored === 'number') out.waterStored = Math.floor(slot.waterStored);
  if (typeof slot.waterCapacity === 'number') {
    out.waterCapacity = Math.floor(slot.waterCapacity);
  }
  if (typeof slot.absorbedDamage === 'number' && slot.absorbedDamage > 0) {
    out.absorbedDamage = Math.max(0, Math.min(100, Number(slot.absorbedDamage.toFixed(1))));
  }
  if (slot.bookData) {
    out.bookData = {
      title: String(slot.bookData.title || '').slice(0, 80),
      author: String(slot.bookData.author || '').slice(0, 48),
      toc: String(slot.bookData.toc || '').slice(0, 600),
      content: String(slot.bookData.content || '').slice(0, 4000),
      sealed: Boolean(slot.bookData.sealed),
    };
  }
  return out;
}

function sanitizeSnapshotForFirestore(snapshot: WorldSaveSnapshot): Record<string, unknown> {
  const cleanArmor: Record<ArmorSlotType, Record<string, unknown> | null> = {
    head: sanitizeSlot(snapshot.armor.head),
    chest: sanitizeSlot(snapshot.armor.chest),
    legs: sanitizeSlot(snapshot.armor.legs),
    feet: sanitizeSlot(snapshot.armor.feet),
    backpack: sanitizeSlot(snapshot.armor.backpack),
    magic: sanitizeSlot(snapshot.armor.magic ?? null),
    magic2: sanitizeSlot(snapshot.armor.magic2 ?? null),
  };

  return {
    playerPos: [
      Number(snapshot.playerPos[0].toFixed(2)),
      Number(snapshot.playerPos[1].toFixed(2)),
      Number(snapshot.playerPos[2].toFixed(2)),
    ],
    yaw: Number(snapshot.yaw.toFixed(4)),
    pitch: Number(snapshot.pitch.toFixed(4)),
    cycleSeconds: Number(snapshot.cycleSeconds.toFixed(1)),
    hp: Number(Math.max(0, Math.min(100, snapshot.hp)).toFixed(1)),
    hunger: Number(Math.max(0, Math.min(100, snapshot.hunger)).toFixed(1)),
    oxygen: Number(Math.max(0, Math.min(600, snapshot.oxygen)).toFixed(1)),
    level: Math.max(1, Math.min(100, Math.floor(snapshot.level))),
    xp: Math.max(0, Math.floor(snapshot.xp)),
    silver: Math.max(0, Math.floor(snapshot.silver)),
    selectedHotbar: Math.max(0, Math.min(8, Math.floor(snapshot.selectedHotbar))),
    isFlying: Boolean(snapshot.isFlying),
    boundTotemId: String(snapshot.boundTotemId || '').slice(0, 80),
    discoveredItems: snapshot.discoveredItems.slice(0, 360),
    slots: snapshot.slots.slice(0, 36).map((s) => ({
      idx: s.idx,
      ...(sanitizeSlot(s) ?? {}),
    })),
    offhand: sanitizeSlot(snapshot.offhand ?? null),
    armor: cleanArmor,
    modifiedBlocks: snapshot.modifiedBlocks.slice(0, 8000),
    stations: snapshot.stations.slice(0, 200).map((st) => ({
      id: st.id,
      kind: st.kind,
      x: st.x,
      y: st.y,
      z: st.z,
      rotY: st.rotY,
      halfW: st.halfW,
      height: st.height,
      halfD: st.halfD,
      onFoundation: Boolean(st.onFoundation),
      partnerId: st.partnerId ?? null,
    })),
    buildings: snapshot.buildings.slice(0, 400).map((b) => ({
      id: b.id,
      kind: b.kind,
      tier: b.tier,
      gx: b.gx,
      gy: b.gy,
      gz: b.gz,
      rotY: b.rotY,
      ...(typeof b.wx === 'number' ? { wx: Number(b.wx.toFixed(3)) } : {}),
      ...(typeof b.wz === 'number' ? { wz: Number(b.wz.toFixed(3)) } : {}),
      isOpen: Boolean(b.isOpen),
      ...(typeof b.hp === 'number' ? { hp: Math.max(0, Math.min(290, Math.round(b.hp))) } : {}),
      ...(typeof b.maxHp === 'number' ? { maxHp: Math.max(1, Math.min(290, Math.round(b.maxHp))) } : {}),
    })),
    buildingTorches: (snapshot.buildingTorches ?? []).slice(0, 128).map((bt) => ({
      id: bt.id,
      x: Number(bt.x.toFixed(3)),
      y: Number(bt.y.toFixed(3)),
      z: Number(bt.z.toFixed(3)),
      nx: Number(bt.nx.toFixed(3)),
      ny: Number(bt.ny.toFixed(3)),
      nz: Number(bt.nz.toFixed(3)),
    })),
    c4Charges: (snapshot.c4Charges ?? []).slice(0, 64).map((c) => ({
      id: String(c.id).slice(0, 64),
      buildingId: String(c.buildingId).slice(0, 64),
      x: Number(c.x.toFixed(3)),
      y: Number(c.y.toFixed(3)),
      z: Number(c.z.toFixed(3)),
      nx: Number(c.nx.toFixed(3)),
      ny: Number(c.ny.toFixed(3)),
      nz: Number(c.nz.toFixed(3)),
      armed: Boolean(c.armed),
      countdown: Number(Math.max(0, Math.min(15, c.countdown)).toFixed(2)),
    })),
    furnaces: snapshot.furnaces.slice(0, 64).map((f) => ({ ...f })),
    chests: snapshot.chests.slice(0, 64).map((c) => ({
      id: c.id,
      isLarge: Boolean(c.isLarge),
      level: c.level === 2 ? 2 : 1,
      partnerId: c.partnerId ?? null,
      slots: c.slots.map((cs) => sanitizeSlot(cs)),
    })),
    totems: snapshot.totems.slice(0, 32).map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      z: t.z,
      charges: t.charges,
      maxCharges: t.maxCharges,
      registeredPlayers: t.registeredPlayers.slice(0, 3).map((p) => ({
        id: p.id,
        name: p.name.slice(0, 40),
      })),
    })),
    grinders: (snapshot.grinders ?? []).slice(0, 32).map((g) => ({
      id: g.id,
      inputCount: Math.max(0, Math.floor(g.inputCount)),
      outputCount: Math.max(0, Math.floor(g.outputCount)),
      cutterDurability: Math.max(0, Math.floor(g.cutterDurability)),
      cutterMaxDurability: Math.max(1, Math.floor(g.cutterMaxDurability)),
      progress: Number(g.progress.toFixed(2)),
      totalSeconds: g.totalSeconds,
    })),
    signs: (snapshot.signs ?? []).slice(0, 120).map((sg) => ({
      id: sg.id,
      x: Number(sg.x.toFixed(3)),
      y: Number(sg.y.toFixed(3)),
      z: Number(sg.z.toFixed(3)),
      rotY: Number(sg.rotY.toFixed(4)),
      nx: Number((sg.nx ?? 0).toFixed(2)),
      ny: Number((sg.ny ?? 0).toFixed(2)),
      nz: Number((sg.nz ?? 1).toFixed(2)),
      isWall: Boolean(sg.isWall),
      isHanging: Boolean(sg.isHanging),
      text: String(sg.text || '').slice(0, 120),
    })),
    mapMarkers: (snapshot.mapMarkers ?? []).slice(0, 80).map((m) => ({
      id: String(m.id).slice(0, 40),
      label: String(m.label || 'Метка').slice(0, 36),
      x: Math.round(m.x),
      z: Math.round(m.z),
      color: String(m.color || '#f59e0b').slice(0, 16),
      ...(m.kind === 'death' ? { kind: 'death' } : {}),
      ...(typeof m.createdAt === 'number' ? { createdAt: Math.round(m.createdAt) } : {}),
    })),
    admins: (snapshot.admins ?? [])
      .slice(0, 64)
      .map((a) => String(a).trim().slice(0, 40))
      .filter(Boolean),
    workbenchLevel: snapshot.workbenchLevel === 3 ? 3 : snapshot.workbenchLevel === 2 ? 2 : 1,
    workbenchUpgradeRemaining: Math.max(0, Number((snapshot.workbenchUpgradeRemaining ?? 0).toFixed(1))),
    spentAltarKeys: (snapshot.spentAltarKeys ?? []).slice(0, 128),
    coldLevel: Number(Math.max(0, Math.min(100, snapshot.coldLevel ?? 0)).toFixed(1)),
    heatLevel: Number(Math.max(0, Math.min(100, snapshot.heatLevel ?? 0)).toFixed(1)),
    infectionLevel: Number(Math.max(0, Math.min(100, snapshot.infectionLevel ?? 0)).toFixed(1)),
    intoxicationRemaining: Number(Math.max(0, snapshot.intoxicationRemaining ?? 0).toFixed(1)),
    heatProtectionRemaining: Number(Math.max(0, Math.min(600, snapshot.heatProtectionRemaining ?? 0)).toFixed(1)),
    acquiredBuffs: (snapshot.acquiredBuffs ?? []).slice(0, 20).map((b) => String(b).slice(0, 64)),
    pendingBuffOffers: (snapshot.pendingBuffOffers ?? [])
      .slice(0, 10)
      .map((arr) => (Array.isArray(arr) ? arr.slice(0, 3).map((b) => String(b).slice(0, 64)) : [])),
    awardedBuffLevels: (snapshot.awardedBuffLevels ?? [])
      .slice(0, 20)
      .map((n) => Math.floor(Number(n)))
      .filter((n) => Number.isFinite(n) && n > 0),
    tamedCamels: (snapshot.tamedCamels ?? []).slice(0, 24).map((c) => ({
      id: String(c.id).slice(0, 64),
      name: String(c.name || 'Верблюд').slice(0, 32),
      x: Number(c.x.toFixed(2)),
      y: Number(c.y.toFixed(2)),
      z: Number(c.z.toFixed(2)),
      yaw: Number(c.yaw.toFixed(3)),
      hp: Number(Math.max(0, Math.min(c.maxHp || 70, c.hp)).toFixed(1)),
      maxHp: Math.max(1, Math.min(200, Math.round(c.maxHp || 70))),
      hunger: Number(Math.max(0, Math.min(c.maxHunger || 100, c.hunger)).toFixed(1)),
      maxHunger: Math.max(1, Math.min(200, Math.round(c.maxHunger || 100))),
      backpacks: [sanitizeSlot(c.backpacks?.[0] ?? null), sanitizeSlot(c.backpacks?.[1] ?? null)],
      cargo: (c.cargo ?? []).slice(0, 36).map((cs) => sanitizeSlot(cs)),
    })),
  };
}

function shouldPreferRedirectAuth(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIPad =
    /ipad/.test(ua) || (/macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIPad;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIOS || isStandalone;
}

const GOOGLE_REDIRECT_FLAG_KEY = 'dsworld_pending_google_redirect';

function markPendingGoogleRedirect(): void {
  try {
    sessionStorage.setItem(GOOGLE_REDIRECT_FLAG_KEY, '1');
  } catch {
    // ignore storage restriction
  }
}

function consumePendingGoogleRedirectFlag(): boolean {
  try {
    const val = sessionStorage.getItem(GOOGLE_REDIRECT_FLAG_KEY);
    if (val) {
      sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG_KEY);
      return true;
    }
  } catch {
    // ignore storage restriction
  }
  return false;
}

export async function consumeGoogleRedirectResult(): Promise<UserAccountInfo | null> {
  try {
    const hasUrlState =
      typeof window !== 'undefined' &&
      (window.location.search.includes('state=') || window.location.hash.includes('state='));
    if (!consumePendingGoogleRedirectFlag() && !hasUrlState) {
      return null;
    }
    const res = await getRedirectResult(auth, browserPopupRedirectResolver);
    return mapFirebaseUser(res?.user ?? null);
  } catch {
    return null;
  }
}

export async function signInWithGoogleAccount(): Promise<UserAccountInfo> {
  if (shouldPreferRedirectAuth()) {
    markPendingGoogleRedirect();
    await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    throw new Error('Выполняется переход на страницу входа Google...');
  }
  try {
    const res = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    const info = mapFirebaseUser(res.user);
    if (!info) throw new Error('Не удалось получить профиль Google');
    return info;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported'
    ) {
      markPendingGoogleRedirect();
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
      throw new Error('Выполняется переход на страницу входа Google...');
    }
    throw err;
  }
}

export async function registerWithEmailAccount(
  email: string,
  password: string,
  displayName: string,
): Promise<{ user: UserAccountInfo; verificationSent: boolean }> {
  const cleanName = displayName.trim().slice(0, 40) || 'Игрок';
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: cleanName });
  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }
  const info = mapFirebaseUser(cred.user)!;
  info.displayName = cleanName;
  return { user: info, verificationSent };
}

export async function signInWithEmailAccount(
  email: string,
  password: string,
): Promise<UserAccountInfo> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const info = mapFirebaseUser(cred.user);
  if (!info) throw new Error('Не удалось войти в аккаунт');
  return info;
}

export async function resendVerificationEmail(): Promise<void> {
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function reloadCurrentFirebaseUser(): Promise<UserAccountInfo | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return mapFirebaseUser(auth.currentUser);
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateCloudProfile(
  account: UserAccountInfo,
  fallbackAppearance: PlayerAppearance,
): Promise<{
  appearance: PlayerAppearance;
  displayName: string;
  playtimeSeconds?: number;
  isPrivateAccount?: boolean;
} | null> {
  const path = `players/${account.uid}`;
  try {
    const ref = doc(db, 'players', account.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const appearance: PlayerAppearance = {
        ...DEFAULT_PLAYER_APPEARANCE,
        ...(data.appearance ?? {}),
      };
      return {
        appearance,
        displayName:
          typeof data.displayName === 'string' && data.displayName
            ? data.displayName
            : account.displayName,
        playtimeSeconds:
          typeof data.playtimeSeconds === 'number' && Number.isFinite(data.playtimeSeconds)
            ? Math.max(0, Math.floor(data.playtimeSeconds))
            : 0,
        isPrivateAccount: Boolean(data.isPrivateAccount),
      };
    }

    if (!account.emailVerified) {
      return {
        appearance: fallbackAppearance,
        displayName: account.displayName,
        playtimeSeconds: 0,
        isPrivateAccount: false,
      };
    }

    const cleanApp = sanitizeAppearance(fallbackAppearance);
    await setDoc(ref, {
      uid: account.uid,
      displayName: account.displayName.slice(0, 40) || 'Игрок',
      email: (account.email || `${account.uid}@users.local`).slice(0, 120),
      appearance: cleanApp,
      playtimeSeconds: 0,
      isPrivateAccount: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      appearance: cleanApp,
      displayName: account.displayName,
      playtimeSeconds: 0,
      isPrivateAccount: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudAppearance(
  account: UserAccountInfo,
  appearance: PlayerAppearance,
): Promise<boolean> {
  if (!account.emailVerified) return false;
  const path = `players/${account.uid}`;
  const cleanApp = sanitizeAppearance(appearance);
  try {
    const ref = doc(db, 'players', account.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: account.uid,
        displayName: account.displayName.slice(0, 40) || 'Игрок',
        email: (account.email || `${account.uid}@users.local`).slice(0, 120),
        appearance: cleanApp,
        playtimeSeconds: 0,
        isPrivateAccount: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        appearance: cleanApp,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudPlaytime(
  account: UserAccountInfo,
  playtimeSeconds: number,
): Promise<void> {
  if (!account.emailVerified) return;
  const path = `players/${account.uid}`;
  const cleanSec = Math.max(0, Math.min(100_000_000, Math.floor(playtimeSeconds)));
  try {
    const ref = doc(db, 'players', account.uid);
    await updateDoc(ref, {
      playtimeSeconds: cleanSec,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudPrivacy(
  account: UserAccountInfo,
  isPrivateAccount: boolean,
): Promise<void> {
  if (!account.emailVerified) return;
  const path = `players/${account.uid}`;
  try {
    const ref = doc(db, 'players', account.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        isPrivateAccount: Boolean(isPrivateAccount),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudProfileName(
  account: UserAccountInfo,
  displayName: string,
): Promise<string> {
  const cleanName = displayName.trim().slice(0, 40) || 'Игрок';
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: cleanName });
  }
  if (account.emailVerified) {
    const path = `players/${account.uid}`;
    try {
      const ref = doc(db, 'players', account.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return cleanName;
}

export async function updateCloudAccountEmail(
  account: UserAccountInfo,
  newEmail: string,
): Promise<{ verificationSent: boolean; message: string }> {
  const cleanEmail = newEmail.trim().slice(0, 120);
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Введите корректный адрес электронной почты.');
  }
  if (!auth.currentUser) {
    throw new Error('Войдите в Firebase-аккаунт для привязки почты.');
  }
  try {
    await verifyBeforeUpdateEmail(auth.currentUser, cleanEmail);
    if (account.emailVerified) {
      const path = `players/${account.uid}`;
      try {
        const ref = doc(db, 'players', account.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            email: cleanEmail,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return {
      verificationSent: true,
      message: `Письмо для подтверждения смены почты отправлено на ${cleanEmail}.`,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/requires-recent-login') {
      throw new Error('Для смены почты выйдите и войдите в аккаунт заново.');
    }
    if (code === 'auth/invalid-email') {
      throw new Error('Некорректный формат электронной почты.');
    }
    if (code === 'auth/email-already-in-use') {
      throw new Error('Эта почта уже используется другим аккаунтом.');
    }
    throw err instanceof Error ? err : new Error('Не удалось обновить почту.');
  }
}

export interface CloudWorldRecord {
  meta: WorldMeta;
  snapshot: WorldSaveSnapshot | null;
}

export async function fetchCloudWorlds(uid: string): Promise<CloudWorldRecord[]> {
  const path = `players/${uid}/worlds`;
  try {
    const qSnap = await getDocs(collection(db, 'players', uid, 'worlds'));
    const result: CloudWorldRecord[] = [];
    qSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const meta: WorldMeta = {
        id: String(d.id || docSnap.id),
        name: String(d.name || 'Мир'),
        seed: Number(d.seed) || 100001,
        gameMode: d.gameMode === 'creative' ? 'creative' : 'survival',
        createdAt: d.createdAt?.toMillis?.() ?? Number(d.lastPlayedAt) ?? Date.now(),
        lastPlayedAt: Number(d.lastPlayedAt) || Date.now(),
        lastSavedAt: Number(d.lastSavedAt) || 0,
        cloudSynced: true,
        ownerId: uid,
      };
      const snapshot = d.snapshot ? (d.snapshot as WorldSaveSnapshot) : null;
      if (snapshot) {
        saveLocalWorldSnapshot(meta.id, snapshot);
      }
      result.push({ meta, snapshot });
    });
    result.sort((a, b) => b.meta.lastPlayedAt - a.meta.lastPlayedAt);
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWorldToCloud(
  account: UserAccountInfo,
  world: WorldMeta,
  snapshot: WorldSaveSnapshot | null,
): Promise<boolean> {
  if (!account.emailVerified) return false;
  const path = `players/${account.uid}/worlds/${world.id}`;
  try {
    const ref = doc(db, 'players', account.uid, 'worlds', world.id);
    const existing = await getDoc(ref);
    const basePayload: Record<string, unknown> = {
      id: world.id,
      ownerId: account.uid,
      name: world.name.trim().slice(0, 60) || 'Мир',
      seed: Math.max(1, Math.min(9999999, Math.floor(world.seed))),
      gameMode: world.gameMode,
      lastPlayedAt: Math.max(1, Math.floor(world.lastPlayedAt || Date.now())),
      lastSavedAt: Math.max(0, Math.floor(world.lastSavedAt || Date.now())),
      updatedAt: serverTimestamp(),
      hasSaveData: Boolean(snapshot),
    };
    if (snapshot) {
      basePayload.snapshot = sanitizeSnapshotForFirestore(snapshot);
    }

    if (!existing.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: basePayload.name,
        gameMode: basePayload.gameMode,
        lastPlayedAt: basePayload.lastPlayedAt,
        lastSavedAt: basePayload.lastSavedAt,
        updatedAt: serverTimestamp(),
        hasSaveData: basePayload.hasSaveData,
        ...(snapshot ? { snapshot: basePayload.snapshot } : {}),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudWorld(
  account: UserAccountInfo,
  worldId: string,
): Promise<void> {
  if (!account.emailVerified) return;
  const path = `players/${account.uid}/worlds/${worldId}`;
  try {
    await deleteDoc(doc(db, 'players', account.uid, 'worlds', worldId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
