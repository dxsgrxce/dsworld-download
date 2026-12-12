import * as THREE from 'three';
import { DEFAULT_PLAYER_APPEARANCE, ItemId, PlayerAppearance, RemotePlayerState } from './types';
import { buildHeldItemModel } from './viewmodels';
import {
  animateAvatarCosmetics,
  attachAvatarCosmetics,
  AvatarCosmeticsRig,
  syncAvatarCosmetics,
} from './playerCosmetics';

function getArmorTierStyle(itemId?: ItemId | null): { color: number; roughness: number; metalness: number } | null {
  if (!itemId) return null;
  if (itemId.includes('metal')) return { color: 0x94a3b8, roughness: 0.35, metalness: 0.72 };
  if (itemId.includes('bear')) return { color: 0x5c3a21, roughness: 0.88, metalness: 0.05 };
  if (itemId.includes('wolf')) return { color: 0x9ca3af, roughness: 0.85, metalness: 0.05 };
  if (itemId.includes('chitin') || itemId.includes('crab')) return { color: 0x991b1b, roughness: 0.52, metalness: 0.25 };
  if (itemId.includes('rags')) return { color: 0x78716c, roughness: 0.95, metalness: 0.0 };
  if (itemId.includes('tiger') || itemId.includes('extreme_warm')) return { color: 0xd97706, roughness: 0.85, metalness: 0.04 };
  if (itemId.includes('miner')) return { color: 0xfacc15, roughness: 0.45, metalness: 0.3 };
  return { color: 0x64748b, roughness: 0.65, metalness: 0.18 };
}

const INFECTED_TINT_COLOR = new THREE.Color(0x7e22ce);
const _tmpTintCol = new THREE.Color();

interface RemoteAvatarRig {
  accountId: string;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  heldAnchor: THREE.Group;
  offhandAnchor: THREE.Group;
  torsoMesh: THREE.Mesh;
  beltMesh: THREE.Mesh;
  leftSleeve: THREE.Mesh;
  rightSleeve: THREE.Mesh;
  leftPants: THREE.Mesh;
  rightPants: THREE.Mesh;
  leftBoot: THREE.Mesh;
  rightBoot: THREE.Mesh;
  headSkin: THREE.Mesh;
  leftHand: THREE.Mesh;
  rightHand: THREE.Mesh;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  hairMat: THREE.MeshStandardMaterial;
  hairGroup: THREE.Group;
  hairShortGroup: THREE.Group;
  hairSpikyGroup: THREE.Group;
  hairLongGroup: THREE.Group;
  hairBobGroup: THREE.Group;
  hairMohawkGroup: THREE.Group;
  headArmorMat: THREE.MeshStandardMaterial;
  headArmorTop: THREE.Mesh;
  headArmorBack: THREE.Mesh;
  chestArmorMat: THREE.MeshStandardMaterial;
  chestArmorMesh: THREE.Mesh;
  pauldronL: THREE.Mesh;
  pauldronR: THREE.Mesh;
  legsArmorMat: THREE.MeshStandardMaterial;
  legArmorL: THREE.Mesh;
  legArmorR: THREE.Mesh;
  feetArmorMat: THREE.MeshStandardMaterial;
  bootArmorL: THREE.Mesh;
  bootArmorR: THREE.Mesh;
  backpackMesh: THREE.Mesh;
  cosmetics: AvatarCosmeticsRig;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  walkPhase: number;
  animTime: number;
  smoothSpeed: number;
  airBlend: number;
  lastHeldId: string | null;
  lastOffhandId: string | null;
  lastLabelSig: string;
  lastAppearanceSig: string;
  swingLatch: number;
  prevSwingTriggered: boolean;
  state: RemotePlayerState;
}

function drawNameplateCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  colorHex: string,
  hp: number,
  maxHp: number,
  isDead: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 4, canvas.width - 12, canvas.height - 8, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(24, 24, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = isDead ? '#a1a1aa' : '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const label = isDead ? `${name} (повержен)` : name;
  ctx.fillText(label.slice(0, 18), 38, 24);

  const barX = 16;
  const barY = 44;
  const barW = canvas.width - 32;
  const barH = 8;
  ctx.fillStyle = '#27272a';
  ctx.fillRect(barX, barY, barW, barH);
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
  ctx.fillRect(barX, barY, barW * ratio, barH);
}

export class RemotePlayerManager {
  public readonly container = new THREE.Group();
  private readonly rigs = new Map<string, RemoteAvatarRig>();
  private readonly rayOrigin = new THREE.Vector3();
  private animationStyle: 'new' | 'old' = 'new';

  public setAnimationStyle(style: 'new' | 'old'): void {
    this.animationStyle = style;
  }

  private createRig(player: RemotePlayerState): RemoteAvatarRig {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();

    const makePart = (w: number, h: number, d: number, color: number, rough = 0.8) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: rough });
      geos.push(geo);
      mats.push(mat);
      return new THREE.Mesh(geo, mat);
    };

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.11, 0.72, 0);
    const leftPants = makePart(0.2, 0.48, 0.22, 0x334155);
    leftPants.position.y = -0.24;
    const leftBoot = makePart(0.21, 0.24, 0.24, 0x452b1c);
    leftBoot.position.y = -0.6;
    leftLegPivot.add(leftPants, leftBoot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.11, 0.72, 0);
    const rightPants = makePart(0.2, 0.48, 0.22, 0x334155);
    rightPants.position.y = -0.24;
    const rightBoot = makePart(0.21, 0.24, 0.24, 0x452b1c);
    rightBoot.position.y = -0.6;
    rightLegPivot.add(rightPants, rightBoot);

    const torsoMesh = makePart(0.48, 0.62, 0.26, 0x3b6e52);
    torsoMesh.position.set(0, 1.03, 0);
    const beltMesh = makePart(0.5, 0.1, 0.28, 0x5c3a1e);
    beltMesh.position.set(0, 0.78, 0);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.53, 0);
    const headSkin = makePart(0.38, 0.38, 0.38, 0xd9a982, 0.75);
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b311c, roughness: 0.88 });
    mats.push(hairMat);
    const makeHair = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      geos.push(geo);
      const m = new THREE.Mesh(geo, hairMat);
      m.position.set(x, y, z);
      return m;
    };
    const hairGroup = new THREE.Group();
    const hairShortGroup = new THREE.Group();
    hairShortGroup.add(makeHair(0.4, 0.12, 0.4, 0, 0.16, 0), makeHair(0.4, 0.28, 0.12, 0, 0.04, 0.15));
    const hairSpikyGroup = new THREE.Group();
    hairSpikyGroup.add(
      makeHair(0.4, 0.1, 0.4, 0, 0.16, 0),
      makeHair(0.1, 0.13, 0.1, -0.1, 0.25, -0.05),
      makeHair(0.11, 0.16, 0.11, 0, 0.27, 0.02),
      makeHair(0.1, 0.13, 0.1, 0.1, 0.25, -0.04),
    );
    const hairLongGroup = new THREE.Group();
    hairLongGroup.add(makeHair(0.41, 0.12, 0.41, 0, 0.16, 0), makeHair(0.42, 0.56, 0.14, 0, -0.08, 0.15));
    const hairBobGroup = new THREE.Group();
    hairBobGroup.add(makeHair(0.42, 0.12, 0.42, 0, 0.16, 0), makeHair(0.42, 0.34, 0.15, 0, 0.01, 0.15));
    const hairMohawkGroup = new THREE.Group();
    hairMohawkGroup.add(makeHair(0.12, 0.18, 0.4, 0, 0.23, 0));
    hairGroup.add(hairShortGroup, hairSpikyGroup, hairLongGroup, hairBobGroup, hairMohawkGroup);

    const eyeL = makePart(0.06, 0.06, 0.03, 0x1e293b, 0.4);
    eyeL.position.set(-0.08, 0.02, -0.19);
    const eyeR = makePart(0.06, 0.06, 0.03, 0x1e293b, 0.4);
    eyeR.position.set(0.08, 0.02, -0.19);
    headGroup.add(headSkin, hairGroup, eyeL, eyeR);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.33, 1.31, 0);
    const leftSleeve = makePart(0.18, 0.32, 0.18, 0x3b6e52);
    leftSleeve.position.y = -0.16;
    const leftHand = makePart(0.16, 0.26, 0.16, 0xd9a982, 0.75);
    leftHand.position.y = -0.45;
    const offhandAnchor = new THREE.Group();
    offhandAnchor.position.set(0, -0.54, -0.14);
    offhandAnchor.scale.setScalar(0.82);
    leftArmPivot.add(leftSleeve, leftHand, offhandAnchor);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.33, 1.31, 0);
    const rightSleeve = makePart(0.18, 0.32, 0.18, 0x3b6e52);
    rightSleeve.position.y = -0.16;
    const rightHand = makePart(0.16, 0.26, 0.16, 0xd9a982, 0.75);
    rightHand.position.y = -0.45;
    const heldAnchor = new THREE.Group();
    heldAnchor.position.set(0, -0.54, -0.14);
    heldAnchor.scale.setScalar(0.82);
    rightArmPivot.add(rightSleeve, rightHand, heldAnchor);

    const makeArmorMat = () => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6, metalness: 0.15 });
      mats.push(mat);
      return mat;
    };
    const makeArmorBox = (w: number, h: number, d: number, mat: THREE.MeshStandardMaterial) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      return m;
    };

    const headArmorMat = makeArmorMat();
    const headArmorTop = makeArmorBox(0.43, 0.22, 0.43, headArmorMat);
    headArmorTop.position.set(0, 0.1, 0);
    const headArmorBack = makeArmorBox(0.43, 0.28, 0.11, headArmorMat);
    headArmorBack.position.set(0, -0.04, 0.165);
    headGroup.add(headArmorTop, headArmorBack);

    const chestArmorMat = makeArmorMat();
    const chestArmorMesh = makeArmorBox(0.53, 0.63, 0.31, chestArmorMat);
    chestArmorMesh.position.set(0, 1.03, 0);
    const pauldronL = makeArmorBox(0.22, 0.26, 0.22, chestArmorMat);
    pauldronL.position.set(0, -0.13, 0);
    const pauldronR = makeArmorBox(0.22, 0.26, 0.22, chestArmorMat);
    pauldronR.position.set(0, -0.13, 0);
    leftArmPivot.add(pauldronL);
    rightArmPivot.add(pauldronR);

    const legsArmorMat = makeArmorMat();
    const legArmorL = makeArmorBox(0.23, 0.46, 0.25, legsArmorMat);
    legArmorL.position.set(0, -0.23, 0);
    const legArmorR = makeArmorBox(0.23, 0.46, 0.25, legsArmorMat);
    legArmorR.position.set(0, -0.23, 0);
    leftLegPivot.add(legArmorL);
    rightLegPivot.add(legArmorR);

    const feetArmorMat = makeArmorMat();
    const bootArmorL = makeArmorBox(0.24, 0.24, 0.27, feetArmorMat);
    bootArmorL.position.set(0, -0.6, -0.01);
    const bootArmorR = makeArmorBox(0.24, 0.24, 0.27, feetArmorMat);
    bootArmorR.position.set(0, -0.6, -0.01);
    leftLegPivot.add(bootArmorL);
    rightLegPivot.add(bootArmorR);

    const backpackMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.9 });
    mats.push(backpackMat);
    const backpackMesh = makeArmorBox(0.38, 0.48, 0.18, backpackMat);
    backpackMesh.position.set(0, 1.05, 0.22);

    const cosmetics = attachAvatarCosmetics(headGroup, bodyPivot, geos, mats);

    // Floating nametag sprite
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 64;
    drawNameplateCanvas(labelCanvas, player.name, player.colorHex, player.hp, player.maxHp, player.isDead);
    const nameTex = new THREE.CanvasTexture(labelCanvas);
    nameTex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false });
    mats.push(spriteMat);
    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.24, 0);
    nameSprite.scale.set(1.65, 0.42, 1);

    bodyPivot.add(
      leftLegPivot,
      rightLegPivot,
      torsoMesh,
      beltMesh,
      chestArmorMesh,
      backpackMesh,
      headGroup,
      leftArmPivot,
      rightArmPivot,
    );

    group.add(bodyPivot, nameSprite);
    group.position.set(player.x, player.y, player.z);
    this.container.add(group);

    const rig: RemoteAvatarRig = {
      accountId: player.accountId,
      group,
      bodyPivot,
      headGroup,
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
      heldAnchor,
      offhandAnchor,
      torsoMesh,
      beltMesh,
      leftSleeve,
      rightSleeve,
      leftPants,
      rightPants,
      leftBoot,
      rightBoot,
      headSkin,
      leftHand,
      rightHand,
      eyeL,
      eyeR,
      hairMat,
      hairGroup,
      hairShortGroup,
      hairSpikyGroup,
      hairLongGroup,
      hairBobGroup,
      hairMohawkGroup,
      headArmorMat,
      headArmorTop,
      headArmorBack,
      chestArmorMat,
      chestArmorMesh,
      pauldronL,
      pauldronR,
      legsArmorMat,
      legArmorL,
      legArmorR,
      feetArmorMat,
      bootArmorL,
      bootArmorR,
      backpackMesh,
      cosmetics,
      nameSprite,
      nameTex,
      geos,
      mats,
      targetPos: new THREE.Vector3(player.x, player.y, player.z),
      targetYaw: player.yaw,
      targetPitch: player.pitch,
      walkPhase: 0,
      animTime: Math.random() * 10,
      smoothSpeed: 0,
      airBlend: 0,
      lastHeldId: null,
      lastOffhandId: null,
      lastLabelSig: `${player.name}|${player.colorHex}|${player.hp}|${player.maxHp}|${player.isDead}`,
      lastAppearanceSig: '',
      swingLatch: player.swingAnim > 0.12 ? 1.0 : 0,
      prevSwingTriggered: player.swingAnim > 0.12,
      state: { ...player },
    };
    this.applyAppearanceAndArmor(rig, player);
    return rig;
  }

  private applyAppearanceAndArmor(rig: RemoteAvatarRig, p: RemotePlayerState): void {
    const app: PlayerAppearance = { ...DEFAULT_PLAYER_APPEARANCE, ...(p.appearance ?? {}) };
    const infBucket = Math.round(Math.max(0, Math.min(100, p.infectionLevel ?? 0)) / 2);
    const sig = JSON.stringify([app, p.armor, infBucket]);
    if (sig === rig.lastAppearanceSig) return;
    rig.lastAppearanceSig = sig;

    const infT = Math.max(0, Math.min(1, (p.infectionLevel ?? 0) / 100)) * 0.82;
    const tint = (hexStr: string, target: THREE.MeshStandardMaterial) => {
      _tmpTintCol.set(hexStr);
      if (infT > 0.005) _tmpTintCol.lerp(INFECTED_TINT_COLOR, infT);
      target.color.copy(_tmpTintCol);
    };

    tint(app.skinColor, rig.headSkin.material as THREE.MeshStandardMaterial);
    tint(app.skinColor, rig.leftHand.material as THREE.MeshStandardMaterial);
    tint(app.skinColor, rig.rightHand.material as THREE.MeshStandardMaterial);
    tint(app.shirtColor, rig.torsoMesh.material as THREE.MeshStandardMaterial);
    tint(app.shirtColor, rig.leftSleeve.material as THREE.MeshStandardMaterial);
    tint(app.shirtColor, rig.rightSleeve.material as THREE.MeshStandardMaterial);
    tint(app.pantsColor, rig.leftPants.material as THREE.MeshStandardMaterial);
    tint(app.pantsColor, rig.rightPants.material as THREE.MeshStandardMaterial);
    tint(app.shoesColor, rig.leftBoot.material as THREE.MeshStandardMaterial);
    tint(app.shoesColor, rig.rightBoot.material as THREE.MeshStandardMaterial);
    tint(app.eyeColor, rig.eyeL.material as THREE.MeshStandardMaterial);
    tint(app.eyeColor, rig.eyeR.material as THREE.MeshStandardMaterial);

    tint(app.hairColor, rig.hairMat);
    rig.hairShortGroup.visible = app.hairStyle === 'short';
    rig.hairSpikyGroup.visible = app.hairStyle === 'spiky';
    rig.hairLongGroup.visible = app.hairStyle === 'long';
    rig.hairBobGroup.visible = app.hairStyle === 'bob';
    rig.hairMohawkGroup.visible = app.hairStyle === 'mohawk';

    const headStyle = getArmorTierStyle(p.armor?.head);
    if (headStyle) {
      rig.headArmorMat.color.setHex(headStyle.color);
      rig.headArmorTop.visible = true;
      rig.headArmorBack.visible = true;
      rig.hairGroup.visible = false;
    } else {
      rig.headArmorTop.visible = false;
      rig.headArmorBack.visible = false;
      rig.hairGroup.visible = true;
    }

    const chestStyle = getArmorTierStyle(p.armor?.chest);
    if (chestStyle) {
      rig.chestArmorMat.color.setHex(chestStyle.color);
      rig.chestArmorMesh.visible = true;
      rig.pauldronL.visible = true;
      rig.pauldronR.visible = true;
    } else {
      rig.chestArmorMesh.visible = false;
      rig.pauldronL.visible = false;
      rig.pauldronR.visible = false;
    }

    const legsStyle = getArmorTierStyle(p.armor?.legs);
    if (legsStyle) {
      rig.legsArmorMat.color.setHex(legsStyle.color);
      rig.legArmorL.visible = true;
      rig.legArmorR.visible = true;
    } else {
      rig.legArmorL.visible = false;
      rig.legArmorR.visible = false;
    }

    const feetStyle = getArmorTierStyle(p.armor?.feet);
    if (feetStyle) {
      rig.feetArmorMat.color.setHex(feetStyle.color);
      rig.bootArmorL.visible = true;
      rig.bootArmorR.visible = true;
    } else {
      rig.bootArmorL.visible = false;
      rig.bootArmorR.visible = false;
    }

    const hasBackpack = Boolean(p.armor?.backpack);
    rig.backpackMesh.visible = hasBackpack;
    syncAvatarCosmetics(rig.cosmetics, app, Boolean(headStyle), hasBackpack);
  }

  public syncPlayers(players: RemotePlayerState[], selfAccountId: string | null): void {
    const seen = new Set<string>();
    for (const p of players) {
      if (selfAccountId && p.accountId === selfAccountId) continue;
      seen.add(p.accountId);
      let rig = this.rigs.get(p.accountId);
      if (!rig) {
        rig = this.createRig(p);
        this.rigs.set(p.accountId, rig);
      } else {
        const incomingSwing = p.swingAnim ?? 0;
        if (incomingSwing > 0.12) {
          if (!rig.prevSwingTriggered || incomingSwing > rig.swingLatch) {
            rig.swingLatch = Math.max(rig.swingLatch, 1.0);
            rig.prevSwingTriggered = true;
          }
        } else if (incomingSwing <= 0.05) {
          rig.prevSwingTriggered = false;
        }
        rig.state = { ...p };
        rig.targetPos.set(p.x, p.y, p.z);
        rig.targetYaw = p.yaw;
        rig.targetPitch = p.pitch;
        this.applyAppearanceAndArmor(rig, p);

        const labelSig = `${p.name}|${p.colorHex}|${Math.round(p.hp * 2)}|${p.maxHp}|${p.isDead}`;
        if (labelSig !== rig.lastLabelSig) {
          rig.lastLabelSig = labelSig;
          const canvas = rig.nameTex.image as HTMLCanvasElement;
          drawNameplateCanvas(canvas, p.name, p.colorHex, p.hp, p.maxHp, p.isDead);
          rig.nameTex.needsUpdate = true;
        }
      }

      if (rig.lastHeldId !== (p.heldItemId ?? null)) {
        rig.lastHeldId = p.heldItemId ?? null;
        rig.heldAnchor.clear();
        if (p.heldItemId) {
          rig.heldAnchor.add(buildHeldItemModel(p.heldItemId));
        }
      }
      if (rig.lastOffhandId !== (p.offhandItemId ?? null)) {
        rig.lastOffhandId = p.offhandItemId ?? null;
        rig.offhandAnchor.clear();
        if (p.offhandItemId) {
          rig.offhandAnchor.add(buildHeldItemModel(p.offhandItemId));
        }
      }
    }

    for (const [id, rig] of this.rigs.entries()) {
      if (!seen.has(id)) {
        this.disposeRig(rig);
        this.rigs.delete(id);
      }
    }
  }

  public update(dt: number): void {
    const lerpAlpha = Math.min(1, dt * 14);
    for (const rig of this.rigs.values()) {
      rig.animTime += dt;
      const dx = rig.targetPos.x - rig.group.position.x;
      const dy = rig.targetPos.y - rig.group.position.y;
      const dz = rig.targetPos.z - rig.group.position.z;
      const horizDist = Math.hypot(dx, dz);
      const instantSpeed = dt > 0.001 ? Math.min(12, horizDist / Math.max(dt, 0.016)) : 0;
      rig.smoothSpeed = THREE.MathUtils.damp(rig.smoothSpeed, instantSpeed, 10, dt);
      const isAirborne = Math.abs(dy) > 0.08;
      rig.airBlend = THREE.MathUtils.damp(rig.airBlend, isAirborne ? 1 : 0, 10, dt);

      rig.group.position.lerp(rig.targetPos, lerpAlpha);

      let dyaw = rig.targetYaw - rig.group.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      rig.group.rotation.y += dyaw * lerpAlpha;

      const speedRatio = Math.min(1, rig.smoothSpeed / 5.2);
      const sprintBlend = Math.max(0, Math.min(1, (speedRatio - 0.55) / 0.45));
      if (speedRatio > 0.05) {
        rig.walkPhase += dt * (4.5 + speedRatio * 7.8);
      }

      const crouchF = rig.state.crouch ? 1 : 0;
      const useOldAnim = this.animationStyle === 'old';
      const breath = useOldAnim ? 0 : Math.sin(rig.animTime * 2.3) * (1 - speedRatio * 0.7);
      const strideBob = useOldAnim
        ? 0
        : Math.abs(Math.sin(rig.walkPhase)) * 0.068 * speedRatio * (1 - rig.airBlend);

      rig.bodyPivot.position.y =
        strideBob - crouchF * 0.14 + breath * 0.012;
      rig.bodyPivot.rotation.x = useOldAnim
        ? crouchF * 0.18
        : crouchF * 0.22 + speedRatio * 0.14 * (1 - rig.airBlend * 0.5);

      rig.swingLatch = Math.max(0, rig.swingLatch - dt * 3.8);
      const effectiveSwing = Math.min(1, Math.max(rig.state.swingAnim ?? 0, rig.swingLatch));
      const swingArc = Math.sin(effectiveSwing * Math.PI);
      const torsoTwist = useOldAnim
        ? 0
        : Math.sin(rig.walkPhase) * 0.09 * speedRatio - swingArc * 0.28;
      rig.bodyPivot.rotation.y = torsoTwist;

      const pitchClamp = Math.max(-0.85, Math.min(0.85, rig.targetPitch));
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(
        rig.headGroup.rotation.x,
        pitchClamp * 0.65 - rig.bodyPivot.rotation.x * 0.5 + breath * 0.025,
        lerpAlpha,
      );
      rig.headGroup.rotation.y = -torsoTwist * 0.55;

      const legAmp = useOldAnim
        ? 0.52 * speedRatio * (1 - crouchF * 0.25)
        : (0.35 + sprintBlend * 0.42) * speedRatio * (1 - crouchF * 0.25);
      const groundLegL = Math.sin(rig.walkPhase) * legAmp + crouchF * 0.22;
      const groundLegR = -Math.sin(rig.walkPhase) * legAmp + crouchF * 0.22;
      const airLegL = useOldAnim ? 0 : dy > 0 ? 0.38 : -0.25;
      const airLegR = useOldAnim ? 0 : dy > 0 ? -0.28 : 0.22;
      rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(groundLegL, airLegL, useOldAnim ? 0 : rig.airBlend);
      rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(groundLegR, airLegR, useOldAnim ? 0 : rig.airBlend);

      const armSwing = Math.sin(rig.walkPhase) * (useOldAnim ? 0.5 : (0.48 + sprintBlend * 0.48)) * speedRatio;
      const idleArmDrift = breath * 0.04;
      const baseArmL = THREE.MathUtils.lerp(-armSwing + idleArmDrift, -0.35, useOldAnim ? 0 : rig.airBlend * 0.7);
      const baseArmR = THREE.MathUtils.lerp(armSwing - idleArmDrift, -0.35, useOldAnim ? 0 : rig.airBlend * 0.7);

      rig.leftArmPivot.rotation.x = baseArmL - crouchF * 0.14 + (useOldAnim ? 0 : swingArc * 0.24);
      rig.leftArmPivot.rotation.z = useOldAnim ? -0.04 : -0.05 - rig.airBlend * 0.24 - breath * 0.02;
      rig.rightArmPivot.rotation.x =
        effectiveSwing > 0.01
          ? -swingArc * 1.55
          : baseArmR - crouchF * 0.14;
      rig.rightArmPivot.rotation.y = effectiveSwing > 0.01 ? swingArc * 0.28 : 0;
      rig.rightArmPivot.rotation.z = useOldAnim
        ? 0.04
        : 0.05 + rig.airBlend * 0.24 + breath * 0.02 + swingArc * 0.26;

      animateAvatarCosmetics(rig.cosmetics, rig.animTime, useOldAnim ? 0 : speedRatio, useOldAnim ? false : isAirborne, crouchF);

      rig.bodyPivot.rotation.z = rig.state.isDead
        ? THREE.MathUtils.damp(rig.bodyPivot.rotation.z, Math.PI * 0.48, 10, dt)
        : THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 10, dt);
    }
  }

  public raycastPlayer(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): { player: RemotePlayerState; distance: number } | null {
    let bestDist = maxDist;
    let best: RemotePlayerState | null = null;
    for (const rig of this.rigs.values()) {
      if (rig.state.isDead) continue;
      const p = rig.group.position;
      this.rayOrigin.set(p.x, p.y + 0.9, p.z);
      const toCenterX = this.rayOrigin.x - origin.x;
      const toCenterY = this.rayOrigin.y - origin.y;
      const toCenterZ = this.rayOrigin.z - origin.z;
      const proj = toCenterX * dir.x + toCenterY * dir.y + toCenterZ * dir.z;
      if (proj < 0 || proj > bestDist) continue;
      const cx = origin.x + dir.x * proj - p.x;
      const cz = origin.z + dir.z * proj - p.z;
      const cy = origin.y + dir.y * proj - (p.y + 0.9);
      if (Math.hypot(cx, cz) <= 0.55 && Math.abs(cy) <= 1.05) {
        bestDist = proj;
        best = rig.state;
      }
    }
    return best ? { player: best, distance: bestDist } : null;
  }

  public checkArrowHit(
    prevPos: THREE.Vector3,
    nextPos: THREE.Vector3,
  ): RemotePlayerState | null {
    const midX = (prevPos.x + nextPos.x) * 0.5;
    const midY = (prevPos.y + nextPos.y) * 0.5;
    const midZ = (prevPos.z + nextPos.z) * 0.5;
    for (const rig of this.rigs.values()) {
      if (rig.state.isDead) continue;
      const p = rig.group.position;
      const dx = midX - p.x;
      const dz = midZ - p.z;
      const dy = midY - (p.y + 0.95);
      if (Math.hypot(dx, dz) <= 0.58 && Math.abs(dy) <= 1.02) {
        return rig.state;
      }
    }
    return null;
  }

  public getPlayersWithinRadius(
    center: THREE.Vector3,
    radius: number,
  ): { accountId: string; pos: THREE.Vector3 }[] {
    const out: { accountId: string; pos: THREE.Vector3 }[] = [];
    const rSq = radius * radius;
    for (const rig of this.rigs.values()) {
      if (rig.state.isDead) continue;
      const p = rig.group.position;
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      const dz = p.z - center.z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        out.push({ accountId: rig.state.accountId, pos: p.clone() });
      }
    }
    return out;
  }

  public getAllPositions(): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (const rig of this.rigs.values()) {
      if (!rig.state.isDead) {
        out.push(rig.group.position);
      }
    }
    return out;
  }

  private disposeRig(rig: RemoteAvatarRig): void {
    this.container.remove(rig.group);
    rig.nameTex.dispose();
    for (const g of rig.geos) g.dispose();
    for (const m of rig.mats) m.dispose();
  }

  public dispose(): void {
    for (const rig of this.rigs.values()) {
      this.disposeRig(rig);
    }
    this.rigs.clear();
  }
}
