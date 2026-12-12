import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Search,
  Hammer,
  Clock,
  X,
  Check,
  Lock,
  Utensils,
  Package,
  Shield,
  Sparkles,
  Plus,
  Coins,
  PackageMinus,
  Droplets,
  Info,
  User,
  Swords,
  Thermometer,
  Heart,
} from 'lucide-react';
import {
  ArmorSlotType,
  CraftingCategory,
  CraftQueueItem,
  DEFAULT_PLAYER_APPEARANCE,
  GameMode,
  InventorySlot,
  ItemDef,
  ItemId,
  ITEM_MOD_LABELS,
  PlayerAppearance,
  PlayerState,
  Recipe,
} from '../game/types';
import {
  ITEMS,
  MOB_TOOLTIP_STATS,
  RECIPES,
  getArmorThermalBounds,
  getEffectiveAttackDamage,
  getItemIconUrl,
  getItemRarityMeta,
  matchesRecipeIngredient,
} from '../game/items';

interface CraftingMenuProps {
  gameMode: GameMode;
  playerLevel: number;
  playerStats?: PlayerState;
  appearance?: PlayerAppearance;
  workbenchLevel: 1 | 2 | 3;
  workbenchUpgradeRemaining: number;
  slots: (InventorySlot | null)[];
  offhand?: InventorySlot | null;
  armor: Record<ArmorSlotType, InventorySlot | null>;
  hasBackpack: boolean;
  selectedHotbar: number;
  silver: number;
  discoveredResources: Set<ItemId>;
  craftQueue: CraftQueueItem[];
  nearWorkbench: boolean;
  isMobileControls?: boolean;
  onToggleGameMode: () => void;
  onStartWorkbenchUpgrade: (targetLevel: 2 | 3) => void;
  onCreativeSetWorkbenchLevel?: (level: 1 | 2 | 3) => void;
  onGiveCreativeItem: (itemId: ItemId, count: number, waterStored?: number) => void;
  onPlaceInActiveHotbar: (itemId: ItemId, count: number, waterStored?: number) => void;
  onClearSlot: (slotIdx: number) => void;
  onSelectHotbar: (idx: number) => void;
  onSwapSlots: (fromIdx: number, toIdx: number) => void;
  onHalfSplitSlot?: (slotIdx: number) => void;
  onMoveOneSlot?: (fromIdx: number, toIdx: number) => void;
  onQuickMoveSlot?: (slotIdx: number) => void;
  onSwapOffhand?: () => void;
  onEquipFromSlot: (slotIdx: number) => void;
  onUnequipArmor: (armorSlot: ArmorSlotType) => void;
  onEatSlot: (slotIdx: number) => void;
  onOpenResourceSack: (slotIdx: number) => void;
  onOpenBook: (slotIdx: number) => void;
  onDropSlot: (slotIdx: number, dropAll: boolean) => void;
  onStartCraft: (recipe: Recipe, amount: number) => void;
  onCancelCraft: (uid: string) => void;
  onClose: () => void;
}

const CATEGORIES: { id: CraftingCategory; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'combat', label: 'Бой' },
  { id: 'tools', label: 'Инструменты' },
  { id: 'healing', label: 'Лечение' },
  { id: 'armor', label: 'Одежда' },
  { id: 'blocks', label: 'Блоки' },
  { id: 'building', label: 'Строительство' },
  { id: 'materials', label: 'Материалы' },
  { id: 'food', label: 'Еда' },
  { id: 'magic', label: 'Магия' },
  { id: 'rare', label: 'Редкое' },
  { id: 'raid', label: 'Рейд' },
  { id: 'misc', label: 'Разное' },
  { id: 'eggs', label: 'Сферы призыва' },
];

const ARMOR_SLOTS: { key: ArmorSlotType; label: string }[] = [
  { key: 'head', label: 'Шапка' },
  { key: 'chest', label: 'Грудь' },
  { key: 'legs', label: 'Штаны' },
  { key: 'feet', label: 'Обувь' },
  { key: 'backpack', label: 'Рюкзак' },
  { key: 'magic', label: 'Магия' },
  { key: 'magic2', label: 'Магия II' },
];

function getCreativeCategory(def: ItemDef): Exclude<CraftingCategory, 'all'> {
  if (def.spawnMobType) return 'eggs';
  if (def.id === ItemId.C4) return 'raid';
  if (def.id === ItemId.ResourceSack || def.id === ItemId.Book) return 'misc';
  if (def.id === ItemId.Bandage || def.id === ItemId.HealingSalve) return 'healing';
  if (
    def.id === ItemId.Dynamite ||
    def.id === ItemId.Arrow ||
    def.id === ItemId.MetalArrow ||
    def.id === ItemId.PoisonFlask ||
    def.toolKind === 'weapon' ||
    def.toolKind === 'bow'
  ) {
    return 'combat';
  }
  if (
    def.id === ItemId.InkFlask ||
    def.id === ItemId.AnglerLantern ||
    def.id === ItemId.AloeResin ||
    def.id === ItemId.ThornyBushSeeds ||
    def.id === ItemId.Sulfur ||
    def.id === ItemId.WheatSeeds ||
    def.id === ItemId.Wheat
  ) {
    return 'materials';
  }
  if (
    def.id === ItemId.InfectedSkull ||
    def.id === ItemId.Aquamarine ||
    def.id === ItemId.DeathAmethyst ||
    def.id === ItemId.GluttonyEmerald ||
    def.id === ItemId.SeaSapphire ||
    def.id === ItemId.Pearl
  ) {
    return 'rare';
  }
  if (def.armorSlot === 'magic' || def.armorSlot === 'magic2') return 'magic';
  if (def.armorSlot || def.shieldDefense) return 'armor';
  if (
    def.id === ItemId.InfectedFlask ||
    def.id === ItemId.ReinforcementRing
  ) {
    return 'magic';
  }
  if (def.id === ItemId.Scarecrow) return 'building';
  if (def.toolKind || def.id === ItemId.Cutter) return 'tools';
  if (
    def.edible ||
    def.id === ItemId.PoisonMushroom ||
    def.id === ItemId.Bread
  ) {
    return 'food';
  }
  if (
    def.id === ItemId.Workbench ||
    def.id === ItemId.Furnace ||
    def.id === ItemId.ImprovedFurnace ||
    def.id === ItemId.SmithingTable ||
    def.id === ItemId.Chest ||
    def.id === ItemId.Totem ||
    def.id === ItemId.Grinder
  ) {
    return 'building';
  }
  if (
    def.id === ItemId.Torch ||
    def.id === ItemId.OilLamp ||
    def.id === ItemId.Altar ||
    def.id === ItemId.Sign ||
    def.placeBlock !== undefined
  ) {
    return 'blocks';
  }
  return 'materials';
}

function renderSlotDurability(slot: InventorySlot) {
  if (slot.waterCapacity !== undefined) {
    const pct = Math.max(
      0,
      Math.min(100, ((slot.waterStored ?? 0) / slot.waterCapacity) * 100),
    );
    return (
      <>
        <span className="absolute top-0.5 right-1 text-[9px] font-mono-num font-bold text-sky-300 drop-shadow pointer-events-none">
          {slot.waterStored ?? 0}/{slot.waterCapacity}
        </span>
        <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-zinc-900/90 overflow-hidden pointer-events-none">
          <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
        </div>
      </>
    );
  }
  if (slot.itemId === ItemId.PearlNecklace) {
    const abs = Math.max(0, Math.min(100, slot.absorbedDamage ?? 0));
    const pct = abs;
    return (
      <>
        <span className="absolute top-0.5 right-1 text-[8px] font-mono-num font-bold text-pink-200 drop-shadow pointer-events-none">
          {Math.round(abs)}
        </span>
        <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-zinc-900/90 overflow-hidden pointer-events-none">
          <div className="h-full bg-pink-400" style={{ width: `${pct}%` }} />
        </div>
      </>
    );
  }
  if (slot.durability === undefined || !slot.maxDurability) return null;
  const pct = Math.max(0, Math.min(100, (slot.durability / slot.maxDurability) * 100));
  const color =
    pct > 50 ? 'bg-emerald-400' : pct > 25 ? 'bg-amber-400' : 'bg-rose-500';
  return (
    <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-zinc-900/90 overflow-hidden pointer-events-none">
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function getPreviewArmorStyle(itemId: ItemId | undefined): {
  color: number;
  roughness: number;
  metalness: number;
} | null {
  if (!itemId) return null;
  if (
    itemId === ItemId.ClothHat ||
    itemId === ItemId.RagsChest ||
    itemId === ItemId.SackPants ||
    itemId === ItemId.FeltBoots
  ) {
    return { color: 0xb89b72, roughness: 0.94, metalness: 0.0 };
  }
  if (
    itemId === ItemId.InsulatedHat ||
    itemId === ItemId.WinterShirt ||
    itemId === ItemId.ThickPants ||
    itemId === ItemId.LeatherBoots
  ) {
    return { color: 0x7a4b2a, roughness: 0.84, metalness: 0.06 };
  }
  if (
    itemId === ItemId.MetalCoif ||
    itemId === ItemId.MetalArmor ||
    itemId === ItemId.MetalGreaves ||
    itemId === ItemId.MetalBoots
  ) {
    return { color: 0x94a3b8, roughness: 0.36, metalness: 0.68 };
  }
  if (
    itemId === ItemId.ChitinHelmet ||
    itemId === ItemId.ChitinChestplate ||
    itemId === ItemId.ChitinLeggings ||
    itemId === ItemId.ChitinBoots
  ) {
    return { color: 0x9a3412, roughness: 0.45, metalness: 0.22 };
  }
  if (itemId === ItemId.MinerHelmet) {
    return { color: 0xca8a04, roughness: 0.42, metalness: 0.35 };
  }
  if (
    itemId === ItemId.ExtremeWarmHat ||
    itemId === ItemId.ExtremeWarmChest ||
    itemId === ItemId.ExtremeWarmPants ||
    itemId === ItemId.ExtremeWarmBoots
  ) {
    return { color: 0xea580c, roughness: 0.78, metalness: 0.05 };
  }
  return null;
}

const PlayerStatsPreviewCanvas: React.FC<{
  appearance: PlayerAppearance;
  armor: Record<ArmorSlotType, InventorySlot | null>;
  hasBackpack: boolean;
}> = ({ appearance, armor, hasBackpack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotYRef = useRef<number>(Math.PI - 0.35);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    const width = 232;
    const height = 286;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.05, 3.05);
    camera.lookAt(0, 0.94, 0);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
    keyLight.position.set(2.4, 3.6, 3.2);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.48);
    rimLight.position.set(-2.5, 1.9, -2.2);
    scene.add(rimLight);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const trackBox = (
      w: number,
      h: number,
      d: number,
      color: string | number,
      rough = 0.8,
      metal = 0.0,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      geos.push(geo);
      mats.push(mat);
      return new THREE.Mesh(geo, mat);
    };

    const avatar = new THREE.Group();
    const app = { ...DEFAULT_PLAYER_APPEARANCE, ...appearance };

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.11, 0.72, 0);
    const lPants = trackBox(0.2, 0.48, 0.22, app.pantsColor);
    lPants.position.y = -0.24;
    const lBoot = trackBox(0.21, 0.24, 0.24, app.shoesColor);
    lBoot.position.y = -0.6;
    leftLeg.add(lPants, lBoot);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.11, 0.72, 0);
    const rPants = trackBox(0.2, 0.48, 0.22, app.pantsColor);
    rPants.position.y = -0.24;
    const rBoot = trackBox(0.21, 0.24, 0.24, app.shoesColor);
    rBoot.position.y = -0.6;
    rightLeg.add(rPants, rBoot);

    const torso = trackBox(0.48, 0.62, 0.26, app.shirtColor);
    torso.position.set(0, 1.03, 0);
    const belt = trackBox(0.5, 0.1, 0.28, 0x5c3a1e);
    belt.position.set(0, 0.78, 0);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.53, 0);
    const headSkin = trackBox(0.38, 0.38, 0.38, app.skinColor, 0.75);
    const eyeL = trackBox(0.06, 0.06, 0.03, app.eyeColor, 0.4);
    eyeL.position.set(-0.08, 0.02, -0.19);
    const eyeR = trackBox(0.06, 0.06, 0.03, app.eyeColor, 0.4);
    eyeR.position.set(0.08, 0.02, -0.19);
    headGroup.add(headSkin, eyeL, eyeR);

    const headStyle = getPreviewArmorStyle(armor.head?.itemId);
    if (headStyle) {
      const hTop = trackBox(0.43, 0.22, 0.43, headStyle.color, headStyle.roughness, headStyle.metalness);
      hTop.position.set(0, 0.1, 0);
      const hBack = trackBox(0.43, 0.28, 0.11, headStyle.color, headStyle.roughness, headStyle.metalness);
      hBack.position.set(0, -0.04, 0.165);
      headGroup.add(hTop, hBack);
      if (armor.head?.itemId === ItemId.MinerHelmet) {
        const lamp = trackBox(0.11, 0.09, 0.06, 0xfef08a, 0.2, 0.1);
        lamp.position.set(0, 0.12, -0.22);
        headGroup.add(lamp);
      }
    } else if (app.hairStyle !== 'bald') {
      const addHair = (w: number, h: number, d: number, x: number, y: number, z: number) => {
        const m = trackBox(w, h, d, app.hairColor, 0.88);
        m.position.set(x, y, z);
        headGroup.add(m);
      };
      if (app.hairStyle === 'short') {
        addHair(0.4, 0.12, 0.4, 0, 0.16, 0);
        addHair(0.4, 0.28, 0.12, 0, 0.04, 0.15);
      } else if (app.hairStyle === 'spiky') {
        addHair(0.4, 0.1, 0.4, 0, 0.16, 0);
        addHair(0.1, 0.13, 0.1, -0.1, 0.25, -0.05);
        addHair(0.11, 0.16, 0.11, 0, 0.27, 0.02);
        addHair(0.1, 0.13, 0.1, 0.1, 0.25, -0.04);
      } else if (app.hairStyle === 'long') {
        addHair(0.41, 0.12, 0.41, 0, 0.16, 0);
        addHair(0.42, 0.56, 0.14, 0, -0.08, 0.15);
        addHair(0.08, 0.36, 0.14, -0.18, -0.01, -0.02);
        addHair(0.08, 0.36, 0.14, 0.18, -0.01, -0.02);
      } else if (app.hairStyle === 'bob') {
        addHair(0.42, 0.12, 0.42, 0, 0.16, 0);
        addHair(0.42, 0.34, 0.15, 0, 0.01, 0.15);
        addHair(0.08, 0.26, 0.24, -0.19, 0.03, 0.04);
        addHair(0.08, 0.26, 0.24, 0.19, 0.03, 0.04);
      } else if (app.hairStyle === 'mohawk') {
        addHair(0.12, 0.18, 0.4, 0, 0.23, 0);
        addHair(0.12, 0.32, 0.11, 0, 0.04, 0.16);
      }
    }

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.33, 1.31, 0);
    const lSleeve = trackBox(0.18, 0.32, 0.18, app.shirtColor);
    lSleeve.position.y = -0.16;
    const lHand = trackBox(0.16, 0.26, 0.16, app.skinColor, 0.75);
    lHand.position.y = -0.45;
    leftArm.add(lSleeve, lHand);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.33, 1.31, 0);
    const rSleeve = trackBox(0.18, 0.32, 0.18, app.shirtColor);
    rSleeve.position.y = -0.16;
    const rHand = trackBox(0.16, 0.26, 0.16, app.skinColor, 0.75);
    rHand.position.y = -0.45;
    rightArm.add(rSleeve, rHand);

    const chestStyle = getPreviewArmorStyle(armor.chest?.itemId);
    if (chestStyle) {
      const cMesh = trackBox(0.53, 0.63, 0.31, chestStyle.color, chestStyle.roughness, chestStyle.metalness);
      cMesh.position.set(0, 1.03, 0);
      avatar.add(cMesh);
      const pL = trackBox(0.22, 0.26, 0.22, chestStyle.color, chestStyle.roughness, chestStyle.metalness);
      pL.position.y = -0.13;
      const pR = trackBox(0.22, 0.26, 0.22, chestStyle.color, chestStyle.roughness, chestStyle.metalness);
      pR.position.y = -0.13;
      leftArm.add(pL);
      rightArm.add(pR);
    }

    const legsStyle = getPreviewArmorStyle(armor.legs?.itemId);
    if (legsStyle) {
      const lArmL = trackBox(0.23, 0.46, 0.25, legsStyle.color, legsStyle.roughness, legsStyle.metalness);
      lArmL.position.y = -0.23;
      const lArmR = trackBox(0.23, 0.46, 0.25, legsStyle.color, legsStyle.roughness, legsStyle.metalness);
      lArmR.position.y = -0.23;
      leftLeg.add(lArmL);
      rightLeg.add(lArmR);
    }

    const feetStyle = getPreviewArmorStyle(armor.feet?.itemId);
    if (feetStyle) {
      const bArmL = trackBox(0.24, 0.24, 0.27, feetStyle.color, feetStyle.roughness, feetStyle.metalness);
      bArmL.position.set(0, -0.6, -0.01);
      const bArmR = trackBox(0.24, 0.24, 0.27, feetStyle.color, feetStyle.roughness, feetStyle.metalness);
      bArmR.position.set(0, -0.6, -0.01);
      leftLeg.add(bArmL);
      rightLeg.add(bArmR);
    }

    if (hasBackpack || armor.backpack) {
      const bp = trackBox(0.38, 0.48, 0.18, 0x7c4a21, 0.9);
      bp.position.set(0, 1.05, 0.22);
      avatar.add(bp);
    }

    const previewMagicSlots = [
      { slot: armor.magic, radius: 0.54, y: 0.05 },
      { slot: armor.magic2, radius: 0.64, y: 0.09 },
    ];
    for (const pm of previewMagicSlots) {
      if (!pm.slot) continue;
      const ringGeo = new THREE.TorusGeometry(pm.radius, 0.025, 8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color:
          pm.slot.itemId === ItemId.DeathBracelet
            ? 0xa855f7
            : pm.slot.itemId === ItemId.ReinforcementRing
            ? 0xfacc15
            : pm.slot.itemId === ItemId.SeaEarrings
            ? 0x06b6d4
            : pm.slot.itemId === ItemId.PearlNecklace
            ? 0xf472b6
            : 0x38bdf8,
        transparent: true,
        opacity: 0.72,
      });
      geos.push(ringGeo);
      mats.push(ringMat);
      const magicRing = new THREE.Mesh(ringGeo, ringMat);
      magicRing.rotation.x = Math.PI / 2;
      magicRing.position.y = pm.y;
      avatar.add(magicRing);
    }

    const plinthGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.08, 24);
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75, metalness: 0.2 });
    geos.push(plinthGeo);
    mats.push(plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.04;
    scene.add(plinth);

    avatar.add(leftLeg, rightLeg, torso, belt, headGroup, leftArm, rightArm);
    scene.add(avatar);

    const onDown = (e: PointerEvent) => {
      draggingRef.current = { active: true, lastX: e.clientX };
    };
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current.active) return;
      const dx = e.clientX - draggingRef.current.lastX;
      draggingRef.current.lastX = e.clientX;
      rotYRef.current += dx * 0.014;
    };
    const onUp = () => {
      draggingRef.current.active = false;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf = 0;
    let lastTime = performance.now();
    const renderLoop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!draggingRef.current.active) {
        rotYRef.current += dt * 0.45;
      }
      avatar.rotation.y = rotYRef.current;
      const t = now * 0.002;
      leftArm.rotation.x = Math.sin(t) * 0.05;
      rightArm.rotation.x = -Math.sin(t) * 0.05;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      renderer.dispose();
    };
  }, [appearance, armor, hasBackpack]);

  return (
    <canvas
      ref={canvasRef}
      width={232}
      height={286}
      className="w-[232px] h-[286px] mx-auto cursor-grab active:cursor-grabbing select-none"
    />
  );
};

function getExtendedInfoRows(def: ItemDef): { label: string; value: string; tone?: string }[] {
  const rows: { label: string; value: string; tone?: string }[] = [
    { label: 'ID', value: def.id, tone: 'text-zinc-300 font-mono-num' },
  ];
  if (def.armorDefense) {
    rows.push({
      label: 'Защита',
      value: `+${Math.round(def.armorDefense * 100)}%`,
      tone: 'text-sky-300 font-mono-num',
    });
  }
  if (def.shieldDefense) {
    rows.push({
      label: 'Блок щита (ЛР)',
      value: `-${Math.round(def.shieldDefense * 100)}% урона`,
      tone: 'text-cyan-300 font-mono-num',
    });
  }
  if (def.coldResist) {
    rows.push({
      label: 'Холод',
      value:
        def.coldResist >= 0.9
          ? `+${Math.round(def.coldResist * 100)}% (макс. защита до −50°C)`
          : `+${Math.round(def.coldResist * 100)}% (порог −${(def.coldResist * 28).toFixed(1)}°C)`,
      tone: 'text-cyan-300 font-mono-num',
    });
  }
  if (def.heatResist) {
    rows.push({
      label: 'Жара',
      value: `+${Math.round(def.heatResist * 100)}% (порог +${(def.heatResist * 26).toFixed(1)}°C)`,
      tone: 'text-amber-300 font-mono-num',
    });
  }
  if (def.fuelSeconds) {
    rows.push({
      label: 'Топливо',
      value: `${def.fuelSeconds}с${def.fuelSpeedMult && def.fuelSpeedMult > 1 ? ` · плавка ×${def.fuelSpeedMult}` : ''}`,
      tone: 'text-orange-300 font-mono-num',
    });
  }
  if (def.attackDamage) {
    rows.push({
      label: 'Урон',
      value: `${def.attackDamage}`,
      tone: 'text-rose-300 font-mono-num',
    });
  }
  if (def.miningSpeed && def.miningSpeed > 1) {
    rows.push({
      label: 'Скорость добычи',
      value: `×${def.miningSpeed}`,
      tone: 'text-emerald-300 font-mono-num',
    });
  }
  if (def.spawnMobType) {
    const stat = MOB_TOOLTIP_STATS[def.spawnMobType];
    if (stat) {
      rows.push({
        label: 'HP моба',
        value: `${stat.hp}${stat.isBoss ? ' (БОСС)' : ''}`,
        tone: stat.isBoss ? 'text-amber-300 font-mono-num font-bold' : 'text-emerald-300 font-mono-num',
      });
      rows.push({
        label: 'Урон моба',
        value: `${stat.damage}`,
        tone: 'text-rose-300 font-mono-num',
      });
      rows.push({
        label: 'Скорость',
        value: `${stat.speedNorm} (кролик = 7)`,
        tone: 'text-sky-300 font-mono-num',
      });
      rows.push({
        label: 'Особенности',
        value: stat.traits,
        tone: 'text-zinc-300',
      });
    }
  }
  return rows;
}

function formatSlotTooltip(slot: InventorySlot, extra?: string, extendedInfo = false): string {
  const def = ITEMS[slot.itemId];
  const rarity = getItemRarityMeta(slot.itemId);
  const parts = [`${def.name} (${rarity.label})`];
  if (slot.mod) parts.push(`[${ITEM_MOD_LABELS[slot.mod]}]`);
  if (slot.poisonMod) parts.push('[Яд 20%]');
  if (slot.waterCapacity !== undefined) {
    parts.push(`Вода: ${slot.waterStored ?? 0}/${slot.waterCapacity}`);
  }
  if (slot.itemId === ItemId.PearlNecklace) {
    parts.push(`Поглощено урона: ${Math.round(slot.absorbedDamage ?? 0)}/100`);
  }
  if (def.shieldDefense) {
    parts.push(`Щит (ЛР): -${Math.round(def.shieldDefense * 100)}% урона`);
  }
  if (slot.durability !== undefined && slot.maxDurability) {
    parts.push(`${slot.durability}/${slot.maxDurability}`);
  }
  if (extendedInfo) {
    for (const r of getExtendedInfoRows(def)) {
      parts.push(`${r.label}: ${r.value}`);
    }
  }
  if (slot.itemId === ItemId.ResourceSack) {
    parts.push('ЛКМ — открыть');
  }
  if (slot.itemId === ItemId.Book) {
    const t = slot.bookData?.title || 'Записная книга';
    parts.push(`«${t}»${slot.bookData?.sealed ? ' [Запечатана]' : ''}`);
    parts.push('ЛКМ — читать/писать');
  }
  if (extra) parts.push(extra);
  return parts.join(' · ');
}

export const CraftingMenu: React.FC<CraftingMenuProps> = ({
  gameMode,
  playerLevel,
  playerStats,
  appearance = DEFAULT_PLAYER_APPEARANCE,
  workbenchLevel,
  workbenchUpgradeRemaining,
  slots,
  offhand = null,
  armor,
  hasBackpack,
  selectedHotbar,
  silver,
  discoveredResources,
  craftQueue,
  nearWorkbench,
  isMobileControls = false,
  onToggleGameMode,
  onStartWorkbenchUpgrade,
  onCreativeSetWorkbenchLevel,
  onGiveCreativeItem,
  onPlaceInActiveHotbar,
  onClearSlot,
  onSelectHotbar,
  onSwapSlots,
  onHalfSplitSlot,
  onMoveOneSlot,
  onQuickMoveSlot,
  onSwapOffhand,
  onEquipFromSlot,
  onUnequipArmor,
  onEatSlot,
  onOpenResourceSack,
  onOpenBook,
  onDropSlot,
  onStartCraft,
  onCancelCraft,
  onClose,
}) => {
  const [activeView, setActiveView] = useState<'craft' | 'stats'>('craft');
  const [mobileTab, setMobileTab] = useState<'inv' | 'craft' | 'detail'>('inv');
  const [extendedInfo, setExtendedInfo] = useState(false);
  const [category, setCategory] = useState<CraftingCategory>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'hand' | 'wb1' | 'wb2' | 'wb3'>('all');
  const [search, setSearch] = useState('');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selectedCreativeKey, setSelectedCreativeKey] = useState<string>(ItemId.SpawnRabbit);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [selectedDropSlot, setSelectedDropSlot] = useState<number | null>(null);
  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);
  const [pointerDrag, setPointerDrag] = useState<{
    fromIdx: number;
    button: 0 | 2;
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    outsideWindow: boolean;
    hoverTargetIdx: number | null;
  } | null>(null);
  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressContextMenuRef = useRef(false);

  const isCreative = gameMode === 'creative';
  const getSlotAt = (idx: number): InventorySlot | null =>
    idx === -1 ? offhand : slots[idx] ?? null;

  const visibleCategories = useMemo(
    () =>
      isCreative
        ? CATEGORIES
        : CATEGORIES.filter(
            (c) =>
              c.id !== 'eggs' &&
              (c.id === 'all' || RECIPES.some((r) => r.category === c.id)),
          ),
    [isCreative],
  );

  const itemCounts = useMemo(() => {
    const map = new Map<ItemId, number>();
    for (const s of slots) {
      if (!s) continue;
      map.set(s.itemId, (map.get(s.itemId) || 0) + s.count);
    }
    return map;
  }, [slots]);

  const getEffectiveIngredientCount = (reqItemId: ItemId): number => {
    let total = 0;
    for (const [id, cnt] of itemCounts.entries()) {
      if (matchesRecipeIngredient(id, reqItemId)) total += cnt;
    }
    return total;
  };

  const totalBucketWater = useMemo(() => {
    let total = 0;
    for (const s of slots) {
      if (s && ITEMS[s.itemId]?.toolKind === 'bucket') {
        total += s.waterStored ?? 0;
      }
    }
    if (offhand && ITEMS[offhand.itemId]?.toolKind === 'bucket') {
      total += offhand.waterStored ?? 0;
    }
    return total;
  }, [slots, offhand]);

  const totalArmorPct = useMemo(() => {
    let sum = 0;
    for (const k of ['head', 'chest', 'legs', 'feet'] as ArmorSlotType[]) {
      const piece = armor[k];
      if (piece && ITEMS[piece.itemId].armorDefense) {
        sum += ITEMS[piece.itemId].armorDefense!;
      }
    }
    return Math.round(sum * 100);
  }, [armor]);

  const unlockedRecipeIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of RECIPES) {
      if (r.unlockResources.some((res) => discoveredResources.has(res))) {
        set.add(r.id);
      }
    }
    return set;
  }, [discoveredResources]);

  const unlockedRecipes = useMemo(
    () => RECIPES.filter((r) => unlockedRecipeIds.has(r.id)),
    [unlockedRecipeIds],
  );

  const lockedCount = RECIPES.length - unlockedRecipes.length;

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchTier = (r: Recipe): boolean => {
      if (tierFilter === 'all') return true;
      if (tierFilter === 'hand') return r.station === 'inventory';
      if (tierFilter === 'wb1') return r.station === 'workbench' && (r.workbenchLevel ?? 1) === 1;
      if (tierFilter === 'wb2') return r.station === 'workbench' && (r.workbenchLevel ?? 1) === 2;
      return r.station === 'workbench' && (r.workbenchLevel ?? 1) === 3;
    };
    // When specifically browsing Стол 2 or Стол 3, show locked high-tier recipes too so players always see what Level 2/3 unlocks
    const source =
      tierFilter === 'wb2' || tierFilter === 'wb3' ? RECIPES : unlockedRecipes;
    return source.filter((r) => {
      if (!matchTier(r)) return false;
      if (category !== 'all' && r.category !== category) return false;
      if (!q) return true;
      return ITEMS[r.outputItem].name.toLowerCase().includes(q);
    });
  }, [unlockedRecipes, category, tierFilter, search]);

  const creativeCatalog = useMemo(() => {
    const entries: {
      key: string;
      def: ItemDef;
      displayName: string;
      description: string;
      waterStored?: number;
    }[] = [];
    for (const def of Object.values(ITEMS)) {
      entries.push({
        key: def.id,
        def,
        displayName: def.name,
        description: def.description,
      });
      if (def.id === ItemId.WoodenBucket) {
        entries.push({
          key: 'wooden_bucket_full',
          def,
          displayName: 'Деревянное ведро воды (1/1)',
          description: 'Наполненное деревянное ведро с водой (1 блок). ПКМ — вылить источник воды.',
          waterStored: 1,
        });
      } else if (def.id === ItemId.IronBucket) {
        entries.push({
          key: 'iron_bucket_full',
          def,
          displayName: 'Металлическое ведро воды (2/2)',
          description: 'Наполненное металлическое ведро с водой (2 блока). ПКМ — вылить источник воды.',
          waterStored: 2,
        });
      }
    }
    return entries;
  }, []);

  const creativeItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return creativeCatalog.filter((entry) => {
      if (category !== 'all' && getCreativeCategory(entry.def) !== category) return false;
      if (!q) return true;
      return entry.displayName.toLowerCase().includes(q) || entry.def.name.toLowerCase().includes(q);
    });
  }, [creativeCatalog, category, search]);

  const activeRecipe = useMemo(() => {
    if (selectedRecipeId) {
      const found = RECIPES.find((r) => r.id === selectedRecipeId);
      if (found && (unlockedRecipeIds.has(found.id) || tierFilter === 'wb2' || tierFilter === 'wb3')) {
        return found;
      }
    }
    return filteredRecipes[0] || unlockedRecipes[0] || null;
  }, [selectedRecipeId, unlockedRecipeIds, tierFilter, filteredRecipes, unlockedRecipes]);

  const activeCreativeEntry =
    creativeCatalog.find((e) => e.key === selectedCreativeKey) ||
    creativeItems[0] ||
    creativeCatalog[0];
  const activeCreativeDef = activeCreativeEntry.def;

  const canCraftRecipe = (recipe: Recipe, mult = 1): boolean => {
    if (!unlockedRecipeIds.has(recipe.id)) return false;
    if (recipe.station === 'workbench') {
      if (!nearWorkbench) return false;
      if ((recipe.workbenchLevel ?? 1) > workbenchLevel) return false;
    }
    if (recipe.waterNeeded && totalBucketWater < recipe.waterNeeded * mult) {
      return false;
    }
    return recipe.ingredients.every(
      (ing) => getEffectiveIngredientCount(ing.itemId) >= ing.count * mult,
    );
  };

  useEffect(() => {
    if (!pointerDrag) return;

    const findSlotIndexAtPoint = (clientX: number, clientY: number): number | null => {
      const el = document.elementFromPoint(clientX, clientY);
      const slotEl = el?.closest?.('[data-inv-slot]') as HTMLElement | null;
      if (!slotEl) return null;
      const parsed = Number(slotEl.dataset.invSlot);
      return Number.isFinite(parsed) ? parsed : null;
    };

    const isOutsideModal = (clientX: number, clientY: number): boolean => {
      const box = modalBoxRef.current;
      if (!box) return false;
      const rect = box.getBoundingClientRect();
      return (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      );
    };

    const onMove = (e: PointerEvent) => {
      setPointerDrag((prev) => {
        if (!prev) return null;
        const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
        const active = prev.active || dist >= 6;
        if (!active) {
          return { ...prev, x: e.clientX, y: e.clientY };
        }
        return {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          active: true,
          outsideWindow: isOutsideModal(e.clientX, e.clientY),
          hoverTargetIdx: findSlotIndexAtPoint(e.clientX, e.clientY),
        };
      });
    };

    const onUp = (e: PointerEvent) => {
      setPointerDrag((prev) => {
        if (!prev) return null;
        if (prev.active) {
          if (prev.button === 2) {
            suppressContextMenuRef.current = true;
          } else {
            suppressNextClickRef.current = true;
          }
          const outside = isOutsideModal(e.clientX, e.clientY);
          const targetIdx = findSlotIndexAtPoint(e.clientX, e.clientY);
          if (outside) {
            onDropSlot(prev.fromIdx, prev.button === 0);
            setDragFrom(null);
          } else if (targetIdx !== null && targetIdx !== prev.fromIdx) {
            const srcSlot = prev.fromIdx === -1 ? offhand : slots[prev.fromIdx] ?? null;
            if (prev.button === 2 && srcSlot && srcSlot.count > 1 && onMoveOneSlot) {
              onMoveOneSlot(prev.fromIdx, targetIdx);
            } else {
              onSwapSlots(prev.fromIdx, targetIdx);
            }
            setSelectedDropSlot(targetIdx);
            setDragFrom(null);
          }
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [pointerDrag !== null, onDropSlot, onSwapSlots, onMoveOneSlot, slots, offhand]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyQ') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const targetIdx =
        hoveredSlotIdx !== null && (hoveredSlotIdx === -1 ? offhand : slots[hoveredSlotIdx])
          ? hoveredSlotIdx
          : dragFrom !== null && (dragFrom === -1 ? offhand : slots[dragFrom])
          ? dragFrom
          : selectedDropSlot !== null && (selectedDropSlot === -1 ? offhand : slots[selectedDropSlot])
          ? selectedDropSlot
          : slots[selectedHotbar]
          ? selectedHotbar
          : null;
      if (targetIdx === null) return;
      e.preventDefault();
      e.stopPropagation();
      onDropSlot(targetIdx, e.ctrlKey || e.metaKey || e.shiftKey);
      setDragFrom(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [hoveredSlotIdx, dragFrom, selectedDropSlot, selectedHotbar, slots, offhand, onDropSlot]);

  const handleSlotPointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.button !== 2) return;
    if (e.ctrlKey || e.metaKey) return;
    if (!getSlotAt(idx)) return;
    setPointerDrag({
      fromIdx: idx,
      button: e.button as 0 | 2,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      outsideWindow: false,
      hoverTargetIdx: idx,
    });
  };

  const handleSlotClick = (idx: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (e && (e.ctrlKey || e.metaKey)) {
      setDragFrom(null);
      if (getSlotAt(idx)) {
        onQuickMoveSlot?.(idx);
      }
      return;
    }
    const clicked = getSlotAt(idx);
    if (clicked) setSelectedDropSlot(idx);
    if (dragFrom === null) {
      if (clicked && clicked.itemId === ItemId.ResourceSack) {
        onOpenResourceSack(idx);
        return;
      }
      if (clicked && clicked.itemId === ItemId.Book) {
        onOpenBook(idx);
        return;
      }
      if (clicked && ITEMS[clicked.itemId].armorSlot && idx >= 0) {
        onEquipFromSlot(idx);
        return;
      }
      if (clicked) setDragFrom(idx);
      if (idx >= 0 && idx < 9) onSelectHotbar(idx);
    } else {
      if (dragFrom !== idx) {
        onSwapSlots(dragFrom, idx);
        setSelectedDropSlot(idx);
      }
      setDragFrom(null);
    }
  };

  const activeDropIdx =
    dragFrom !== null
      ? dragFrom
      : selectedDropSlot !== null && getSlotAt(selectedDropSlot)
      ? selectedDropSlot
      : selectedHotbar;
  const activeDropSlot = getSlotAt(activeDropIdx);
  const draggedSlot =
    pointerDrag?.active ? getSlotAt(pointerDrag.fromIdx) : null;

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 transition-colors ${
        pointerDrag?.active && pointerDrag.outsideWindow
          ? 'bg-amber-950/55 ring-4 ring-inset ring-amber-400/70'
          : 'bg-zinc-950/75'
      }`}
    >
      {draggedSlot && pointerDrag && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
          style={{ left: pointerDrag.x, top: pointerDrag.y }}
        >
          <div
            className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center shadow-2xl ${
              pointerDrag.outsideWindow
                ? 'border-amber-400 bg-amber-950/90 scale-105'
                : 'border-sky-400 bg-zinc-900/95'
            }`}
          >
            <img
              src={getItemIconUrl(draggedSlot.itemId, (draggedSlot.waterStored ?? 0) > 0)}
              alt=""
              className="w-8 h-8 object-contain"
            />
            {draggedSlot.count > 1 && (
              <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                {pointerDrag.button === 0 ? draggedSlot.count : 1}
              </span>
            )}
          </div>
          {pointerDrag.outsideWindow ? (
            <span className="px-2 py-0.5 rounded bg-amber-950/95 border border-amber-400/70 text-[10px] font-semibold text-amber-200 whitespace-nowrap shadow">
              {pointerDrag.button === 0 ? 'Отпустите, чтобы выбросить стек' : 'Отпустите, чтобы выбросить ×1'}
            </span>
          ) : draggedSlot.count > 1 ? (
            <span className="px-2 py-0.5 rounded bg-zinc-950/95 border border-sky-400/60 text-[10px] font-semibold text-sky-200 whitespace-nowrap shadow">
              {pointerDrag.button === 0 ? `Перенос стека (×${draggedSlot.count})` : 'Перенос ×1'}
            </span>
          ) : null}
        </div>
      )}
      <div
        ref={modalBoxRef}
        className="w-full max-w-6xl h-[min(750px,94dvh)] bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-100"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-zinc-100">
              {activeView === 'stats'
                ? 'Характеристики персонажа'
                : isCreative
                ? 'Креатив: Предметы и Призыв'
                : 'Инвентарь и Крафт'}
            </h2>
            <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setActiveView('craft')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeView === 'craft'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {isCreative ? 'Предметы' : 'Крафт'}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('stats')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeView === 'stats'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Характеристики</span>
              </button>
            </div>
            {activeView === 'craft' && (
              <span className="text-[11px] sm:text-xs text-zinc-400">
                {isCreative
                  ? 'Безлимитные ресурсы · Полёт · Неуязвимость'
                  : nearWorkbench
                  ? 'Рабочий стол рядом · Доступны станочные рецепты'
                  : 'Ручной крафт · Подойдите к рабочему столу для печки и молотка'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setExtendedInfo((v) => !v)}
              title="Показывать ID предметов, термостойкость брони и характеристики мобов"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                extendedInfo
                  ? 'bg-violet-500/25 text-violet-200 border-violet-400/70'
                  : 'bg-zinc-800/90 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Расширенная информация</span>
              <span className="sm:hidden">Инфо</span>
            </button>
            <button
              onClick={onToggleGameMode}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCreative
                  ? 'bg-sky-500 text-zinc-950 hover:bg-sky-400'
                  : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isCreative ? 'Режим: Креатив' : 'Режим: Выживание'}</span>
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Закрыть (Tab)</span>
              <span className="sm:hidden">Закрыть</span>
            </button>
          </div>
          {activeView === 'craft' && (
            <div className="md:hidden w-full grid grid-cols-3 gap-1 pt-1">
              <button
                type="button"
                onClick={() => setMobileTab('inv')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer border ${
                  mobileTab === 'inv'
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                }`}
              >
                Сумка и броня
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('craft')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer border ${
                  mobileTab === 'craft'
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                }`}
              >
                {isCreative ? 'Каталог' : 'Рецепты'}
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('detail')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer border ${
                  mobileTab === 'detail'
                    ? 'bg-sky-500 text-zinc-950 border-sky-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                }`}
              >
                {craftQueue.length > 0 ? `Детали (${craftQueue.length})` : 'Детали'}
              </button>
            </div>
          )}
        </div>

        {/* Characteristics View OR Main 3-Column Body */}
        {activeView === 'stats' ? (() => {
          const thermal = getArmorThermalBounds(armor);
          const allWeaponSlots = [offhand, ...slots].filter((s): s is InventorySlot => Boolean(s));
          let bestMeleeDmg = 1.2;
          let bestMeleeName = 'Кулак';
          let bestMeleePoison = false;
          let hasBowInInv = false;
          let hasMetalArrow = false;
          let hasBoneArrow = false;
          for (const s of allWeaponSlots) {
            const def = ITEMS[s.itemId];
            if (s.itemId === ItemId.Bow || s.itemId === ItemId.OctopusBow) hasBowInInv = true;
            if (s.itemId === ItemId.MetalArrow) hasMetalArrow = true;
            if (s.itemId === ItemId.Arrow) hasBoneArrow = true;
            if (def.attackDamage) {
              const eff = getEffectiveAttackDamage(s);
              if (eff > bestMeleeDmg) {
                bestMeleeDmg = eff;
                bestMeleeName = def.name;
                bestMeleePoison = Boolean(s.poisonMod);
              }
            }
          }
          const heldSlot = slots[selectedHotbar];
          const heldDmg = getEffectiveAttackDamage(heldSlot);
          const critPct = playerStats ? (playerStats.critChance * 100).toFixed(2) : '5.00';
          const hp = playerStats?.hp ?? 20;
          const maxHp = playerStats?.maxHp ?? 20;
          const xp = playerStats?.xp ?? 0;
          const xpToNext = playerStats?.xpToNext ?? playerLevel * 10;
          const xpPct = xpToNext > 0 ? Math.min(100, (xp / xpToNext) * 100) : 100;
          const activeStatuses: { label: string; detail: string; tone: string }[] = [];
          if (playerStats?.saturationRemaining && playerStats.saturationRemaining > 0) {
            activeStatuses.push({
              label: 'Сытость',
              detail: `${playerStats.saturationRemaining.toFixed(0)}с`,
              tone: 'border-emerald-700/70 bg-emerald-950/35 text-emerald-200',
            });
          }
          if (playerStats?.bandageHotRemaining && playerStats.bandageHotRemaining > 0) {
            activeStatuses.push({
              label: `Бинт ×${Math.max(1, playerStats.bandageStacks)}`,
              detail: `${playerStats.bandageHotRemaining.toFixed(1)}с`,
              tone: 'border-teal-700/70 bg-teal-950/35 text-teal-200',
            });
          }
          if (playerStats?.poisonRemaining && playerStats.poisonRemaining > 0) {
            activeStatuses.push({
              label: 'Отравление',
              detail: `${playerStats.poisonRemaining.toFixed(1)}с`,
              tone: 'border-lime-700/70 bg-lime-950/35 text-lime-200',
            });
          }
          if (playerStats?.intoxicationRemaining && playerStats.intoxicationRemaining > 0) {
            activeStatuses.push({
              label: 'Интоксикация',
              detail: `${playerStats.intoxicationRemaining.toFixed(1)}с`,
              tone: 'border-purple-700/70 bg-purple-950/35 text-purple-200',
            });
          }
          if (playerStats?.stunRemaining && playerStats.stunRemaining > 0) {
            activeStatuses.push({
              label: 'Оглушение',
              detail: `${playerStats.stunRemaining.toFixed(1)}с`,
              tone: 'border-amber-700/70 bg-amber-950/35 text-amber-200',
            });
          }
          if (playerStats?.inkBlotRemaining && playerStats.inkBlotRemaining > 0) {
            activeStatuses.push({
              label: 'Чернильная пелена',
              detail: `${playerStats.inkBlotRemaining.toFixed(1)}с`,
              tone: 'border-zinc-600 bg-zinc-900 text-zinc-300',
            });
          }
          return (
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-y-auto md:overflow-hidden">
              {/* Left: 3D Character + Equipped Armor Preview */}
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-zinc-800 p-4 flex flex-col items-center justify-between gap-3 bg-zinc-950/45">
                <div className="w-full flex flex-col items-center">
                  <div className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 p-3 flex flex-col items-center">
                    <PlayerStatsPreviewCanvas
                      appearance={appearance}
                      armor={armor}
                      hasBackpack={hasBackpack}
                    />
                    <span className="text-[11px] text-zinc-500 mt-1">
                      Зажмите ЛКМ и тяните, чтобы повернуть
                    </span>
                  </div>
                </div>
                <div className="w-full grid grid-cols-3 gap-1.5">
                  {ARMOR_SLOTS.map((a) => {
                    const eq = armor[a.key];
                    const r = eq ? getItemRarityMeta(eq.itemId) : null;
                    return (
                      <div
                        key={a.key}
                        className={`rounded-md border px-2 py-1.5 flex items-center gap-1.5 min-w-0 ${
                          eq
                            ? `${r?.borderClass || 'border-sky-500/60'} bg-zinc-950/80`
                            : 'border-zinc-800 bg-zinc-900/50'
                        }`}
                      >
                        {eq ? (
                          <img
                            src={getItemIconUrl(eq.itemId)}
                            alt={ITEMS[eq.itemId].name}
                            className="w-5 h-5 object-contain shrink-0"
                          />
                        ) : (
                          <Shield className="w-4 h-4 text-zinc-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[9px] text-zinc-500 leading-none">{a.label}</div>
                          <div className="text-[10px] text-zinc-200 truncate font-medium mt-0.5">
                            {eq ? ITEMS[eq.itemId].name : 'Пусто'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Full Stats Breakdown */}
              <div className="md:col-span-8 p-4 sm:p-5 overflow-y-auto thin-scroll grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
                {/* Survival & Level */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Heart className="w-4 h-4" />
                    <span>Выживание и Уровень</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Здоровье</span>
                    <span className="font-mono-num font-bold text-rose-300">
                      {hp.toFixed(1)} / {maxHp}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Сытость / Кислород</span>
                    <span className="font-mono-num text-zinc-200">
                      {(playerStats?.hunger ?? 20).toFixed(1)}/{playerStats?.maxHunger ?? 20} ·{' '}
                      {(playerStats?.oxygen ?? 100).toFixed(0)}/{playerStats?.maxOxygen ?? 100}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pt-1 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Уровень {playerLevel}</span>
                      <span className="font-mono-num text-amber-300">
                        {xpToNext > 0 ? `${xp} / ${xpToNext} XP` : 'MAX'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
                      <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                    </div>
                  </div>
                </div>

                {/* Combat & Armor */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                    <Swords className="w-4 h-4" />
                    <span>Бой и Снаряжение</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Макс. урон в инвентаре</span>
                    <span className="font-mono-num font-bold text-rose-300">
                      {bestMeleeDmg.toFixed(1)} ({bestMeleeName}
                      {bestMeleePoison ? ' + Яд' : ''})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Урон в активной руке</span>
                    <span className="font-mono-num text-zinc-200">
                      {heldSlot ? `${heldDmg.toFixed(1)} (${ITEMS[heldSlot.itemId].name})` : '1.2 (Кулак)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Дальний бой (Лук)</span>
                    <span className="font-mono-num text-zinc-200">
                      {hasBowInInv
                        ? hasMetalArrow
                          ? 'до 21 (Мет. стрелы)'
                          : hasBoneArrow
                          ? 'до 14 (Кост. стрелы)'
                          : 'Лук есть, нет стрел'
                        : 'Нет лука'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800/80">
                    <span className="text-zinc-400">Шанс крита · Защита брони</span>
                    <span className="font-mono-num font-semibold text-sky-300">
                      {critPct}% · {totalArmorPct}%
                    </span>
                  </div>
                </div>

                {/* Thermal & Climate */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <Thermometer className="w-4 h-4" />
                    <span>Температура и Термозащита</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Комфорт брони</span>
                    <span className="font-mono-num font-bold text-cyan-200">
                      {thermal.coldMinC.toFixed(1)}°C .. +{thermal.heatMaxC.toFixed(1)}°C
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Защита от холода / жары</span>
                    <span className="font-mono-num text-zinc-200">
                      {Math.round(thermal.coldResist * 100)}% / {Math.round(thermal.heatResist * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Температура вокруг</span>
                    <span className="font-mono-num text-amber-200">
                      {(playerStats?.ambientTempC ?? 18).toFixed(1)}°C
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800/80">
                    <span className="text-zinc-400">Переохлаждение / Перегрев</span>
                    <span className="font-mono-num text-zinc-200">
                      {Math.round(playerStats?.coldLevel ?? 0)}% / {Math.round(playerStats?.heatLevel ?? 0)}%
                    </span>
                  </div>
                </div>

                {/* Magic & Active Effects */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-pink-300">
                    <Sparkles className="w-4 h-4" />
                    <span>Магия и Активные эффекты</span>
                  </div>
                  <div className="flex flex-col gap-2 text-xs text-zinc-300">
                    {armor.magic ? (
                      <div className="rounded-lg border border-pink-700/60 bg-pink-950/25 px-2.5 py-2">
                        <div className="font-semibold text-pink-200 flex items-center justify-between gap-2">
                          <span>1. {ITEMS[armor.magic.itemId].name}</span>
                          {armor.magic.itemId === ItemId.PearlNecklace && (
                            <span className="text-[11px] font-mono-num text-pink-300">
                              {Math.round(armor.magic.absorbedDamage ?? 0)}/100
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {ITEMS[armor.magic.itemId].description}
                        </div>
                      </div>
                    ) : (
                      <div className="text-zinc-500">
                        Слот магии I пуст {playerLevel < 25 && !isCreative ? '(откроется на 25 ур.)' : ''}
                      </div>
                    )}
                    {armor.magic2 ? (
                      <div className="rounded-lg border border-fuchsia-700/60 bg-fuchsia-950/25 px-2.5 py-2">
                        <div className="font-semibold text-fuchsia-200 flex items-center justify-between gap-2">
                          <span>2. {ITEMS[armor.magic2.itemId].name}</span>
                          {armor.magic2.itemId === ItemId.PearlNecklace && (
                            <span className="text-[11px] font-mono-num text-fuchsia-300">
                              {Math.round(armor.magic2.absorbedDamage ?? 0)}/100
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {ITEMS[armor.magic2.itemId].description}
                        </div>
                      </div>
                    ) : (
                      <div className="text-zinc-500">
                        Слот магии II пуст {playerLevel < 50 && !isCreative ? '(откроется на 50 ур.)' : ''}
                      </div>
                    )}
                  </div>
                  <div className="pt-1 border-t border-zinc-800/80 flex flex-wrap gap-1.5">
                    {activeStatuses.length === 0 ? (
                      <span className="text-xs text-zinc-500">Нет активных эффектов</span>
                    ) : (
                      activeStatuses.map((st) => (
                        <span
                          key={st.label}
                          className={`px-2 py-0.5 rounded border text-[11px] font-medium font-mono-num ${st.tone}`}
                        >
                          {st.label}: {st.detail}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })() : (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left: Armor + Inventory + Hotbar + Quick Eat */}
          <div
            className={`${
              mobileTab === 'inv' ? 'flex' : 'hidden md:flex'
            } md:col-span-4 border-b md:border-b-0 md:border-r border-zinc-800 p-3 sm:p-4 flex-col gap-3.5 overflow-y-auto thin-scroll min-h-0`}
          >
            {/* Armor Equipment Slots */}
            <div className="bg-zinc-950/60 border border-zinc-800 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  Снаряжение (Защита {totalArmorPct}%)
                </span>
                <span className="text-[10px] text-zinc-500">
                  Клик — надеть / снять
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {ARMOR_SLOTS.map((a) => {
                  const equipped = armor[a.key];
                  const eqRarity = equipped ? getItemRarityMeta(equipped.itemId) : null;
                  const magicLocked =
                    (a.key === 'magic' && !isCreative && playerLevel < 25) ||
                    (a.key === 'magic2' && !isCreative && playerLevel < 50);
                  const magicReqLevel = a.key === 'magic2' ? 50 : 25;
                  return (
                    <button
                      key={a.key}
                      onClick={() => equipped && onUnequipArmor(a.key)}
                      title={
                        magicLocked
                          ? `Слот магии открывается на ${magicReqLevel} уровне`
                          : equipped
                          ? formatSlotTooltip(equipped, undefined, extendedInfo)
                          : a.label
                      }
                      className={`relative h-14 rounded-md border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                        magicLocked
                          ? 'border-zinc-800 bg-zinc-950/80 opacity-65'
                          : equipped
                          ? equipped.mod
                            ? 'border-violet-400/80 bg-violet-950/35 hover:bg-violet-900/40'
                            : `${eqRarity?.borderClass || 'border-sky-500/70'} bg-zinc-950/75 hover:bg-zinc-900`
                          : a.key === 'magic' || a.key === 'magic2'
                          ? 'border-pink-800/60 bg-pink-950/20'
                          : 'border-zinc-800 bg-zinc-900/70'
                      }`}
                    >
                      {magicLocked ? (
                        <>
                          <Lock className="w-3.5 h-3.5 text-zinc-500" />
                          <span className="text-[9px] font-mono-num text-zinc-500">{magicReqLevel} ур.</span>
                        </>
                      ) : equipped ? (
                        <>
                          {eqRarity && (
                            <span
                              className={`absolute top-1 left-1 w-1.5 h-1.5 rounded-full ${eqRarity.dotClass}`}
                            />
                          )}
                          <img
                            src={getItemIconUrl(equipped.itemId)}
                            alt={ITEMS[equipped.itemId].name}
                            className="w-7 h-7 object-contain"
                          />
                          {equipped.mod && (
                            <span className="text-[9px] leading-none text-violet-300 italic">
                              {ITEM_MOD_LABELS[equipped.mod]}
                            </span>
                          )}
                          {renderSlotDurability(equipped)}
                        </>
                      ) : (
                        <span className="text-[9px] text-zinc-500">{a.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Offhand (Left Hand) Slot */}
            <div className="bg-zinc-950/60 border border-cyan-900/50 rounded-lg p-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {(() => {
                  const ohRarity = offhand ? getItemRarityMeta(offhand.itemId) : null;
                  const isDraggingOh =
                    dragFrom === -1 || (pointerDrag?.active && pointerDrag.fromIdx === -1);
                  const isDragTargetOh =
                    pointerDrag?.active && pointerDrag.hoverTargetIdx === -1 && pointerDrag.fromIdx !== -1;
                  return (
                    <button
                      type="button"
                      data-inv-slot={-1}
                      onPointerDown={(e) => handleSlotPointerDown(-1, e)}
                      onPointerEnter={() => setHoveredSlotIdx(-1)}
                      onPointerLeave={() => setHoveredSlotIdx((prev) => (prev === -1 ? null : prev))}
                      onClick={(e) => handleSlotClick(-1, e)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (suppressContextMenuRef.current) {
                          suppressContextMenuRef.current = false;
                          return;
                        }
                        if ((e.ctrlKey || e.metaKey) && offhand && offhand.count > 1) {
                          setDragFrom(null);
                          onHalfSplitSlot?.(-1);
                          return;
                        }
                        if (isCreative && offhand) {
                          if (dragFrom === -1) setDragFrom(null);
                          onClearSlot(-1);
                        }
                      }}
                      title={
                        offhand
                          ? formatSlotTooltip(offhand, 'Левая рука · Ctrl+ПКМ — разделить · F — поменять', extendedInfo)
                          : 'Левая рука (пусто — не отображается в руке, пока пуста)'
                      }
                      className={`relative w-11 h-11 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer select-none ${
                        isDragTargetOh
                          ? 'border-sky-400 bg-sky-500/20'
                          : isDraggingOh
                          ? 'border-amber-400 bg-amber-500/20 opacity-60'
                          : offhand?.mod
                          ? 'border-violet-500/70 bg-violet-950/25 hover:border-violet-400'
                          : ohRarity
                          ? `${ohRarity.borderClass} bg-zinc-950/90 hover:brightness-125`
                          : 'border-dashed border-cyan-800/70 bg-zinc-900/70 hover:border-cyan-500'
                      }`}
                    >
                      {offhand ? (
                        <>
                          {ohRarity && (
                            <span
                              className={`absolute top-1 left-1 w-1.5 h-1.5 rounded-full ${ohRarity.dotClass}`}
                            />
                          )}
                          <img
                            src={getItemIconUrl(offhand.itemId, (offhand.waterStored ?? 0) > 0)}
                            alt={ITEMS[offhand.itemId].name}
                            className="w-7 h-7 object-contain pointer-events-none"
                          />
                          {offhand.poisonMod && (
                            <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-lime-400 shadow" />
                          )}
                          {renderSlotDurability(offhand)}
                          {offhand.count > 1 && (
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                              {offhand.count}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[10px] font-mono-num text-cyan-500/70">ЛР</span>
                      )}
                    </button>
                  );
                })()}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <span>Левая рука [F]</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-snug">
                    {offhand
                      ? ITEMS[offhand.itemId].name
                      : 'Факел, блоки, еда. Правая рука всегда в приоритете, драться левой нельзя.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwapOffhand?.()}
                className="px-2 py-1 rounded bg-zinc-800 hover:bg-cyan-500/20 border border-zinc-700 hover:border-cyan-400/60 text-[10px] font-semibold text-zinc-200 shrink-0 cursor-pointer"
              >
                Поменять (F)
              </button>
            </div>

            {/* Workbench Level & Upgrade — Always Visible */}
            <div className="bg-zinc-950/65 border border-emerald-800/50 rounded-lg p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-300">
                  Рабочий стол: Ур. {workbenchLevel} / 3
                </span>
                <span className="text-[10px] text-zinc-400 font-mono-num">
                  Игрок: Ур. {playerLevel}
                </span>
              </div>
              {isCreative ? (
                <div className="flex flex-col gap-1.5">
                  <div className="text-[10px] text-zinc-400">
                    Переключить уровень верстака (Креатив):
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onCreativeSetWorkbenchLevel?.(lvl)}
                        className={`py-1 rounded text-[11px] font-semibold cursor-pointer border transition-colors ${
                          workbenchLevel === lvl
                            ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                            : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                        }`}
                      >
                        Ур. {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ) : workbenchUpgradeRemaining > 0 ? (() => {
                const targetLvl = workbenchLevel === 1 ? 2 : 3;
                const totalUpgradeSec = targetLvl === 2 ? 300 : 600;
                return (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px] text-amber-300">
                      <span>Улучшение до Ур. {targetLvl}...</span>
                      <span className="font-mono-num">
                        {Math.floor(workbenchUpgradeRemaining / 60)}:
                        {Math.ceil(workbenchUpgradeRemaining % 60)
                          .toString()
                          .padStart(2, '0')}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-200"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, ((totalUpgradeSec - workbenchUpgradeRemaining) / totalUpgradeSec) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })() : workbenchLevel === 1 ? (
                <>
                  <button
                    type="button"
                    disabled={
                      !nearWorkbench ||
                      silver < 20 ||
                      (itemCounts.get(ItemId.IronIngot) || 0) < 20
                    }
                    onClick={() => onStartWorkbenchUpgrade(2)}
                    className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      nearWorkbench &&
                      silver >= 20 &&
                      (itemCounts.get(ItemId.IronIngot) || 0) >= 20
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    {!nearWorkbench
                      ? 'Подойдите к Рабочему столу для Ур. 2'
                      : 'Улучшить до Ур. 2 (20 Серебра + 20 Металла · 5 мин)'}
                  </button>
                  <div className="text-[10px] text-zinc-400 leading-snug">
                    Ур. 2 открывает: Масляную лампу, Биотопливо, Резак, Измельчитель, Книгу, Бинты, Каску шахтёра, Амулет дыхания.
                  </div>
                </>
              ) : workbenchLevel === 2 ? (
                <>
                  <button
                    type="button"
                    disabled={
                      !nearWorkbench ||
                      silver < 30 ||
                      (itemCounts.get(ItemId.InfectedIronIngot) || 0) < 10
                    }
                    onClick={() => onStartWorkbenchUpgrade(3)}
                    className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      nearWorkbench &&
                      silver >= 30 &&
                      (itemCounts.get(ItemId.InfectedIronIngot) || 0) >= 10
                        ? 'bg-pink-500 hover:bg-pink-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    {!nearWorkbench
                      ? 'Подойдите к столу для Ур. 3'
                      : 'Улучшить до Ур. 3 (30 Серебра + 10 Зараж. металла · 10 мин)'}
                  </button>
                  <div className="text-[10px] text-zinc-400 leading-snug">
                    Ур. 3 открывает: Экстремально тёплую броню, Ковёр из тигра, Тёплую одежду, Кровать, C4.
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-cyan-300 font-medium">
                  Максимальный Ур. 3 · Все станочные рецепты доступны
                </div>
              )}
            </div>

            {/* Silver Currency Bar */}
            <div className="bg-zinc-950/60 border border-slate-600/50 rounded-lg px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-slate-800 border border-slate-500/60 flex items-center justify-center">
                  <Coins className="w-3.5 h-3.5 text-slate-200" />
                </div>
                <span className="text-xs font-semibold text-slate-200">Серебро</span>
              </div>
              <span className="font-mono-num text-sm font-bold text-slate-100">
                {silver}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-400" />
                  {hasBackpack ? 'Сумка и Рюкзак (36 слотов)' : 'Сумка (18 слотов)'}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {dragFrom !== null
                    ? 'Выберите цель'
                    : 'ЛКМ-удержание — стек · ПКМ-удержание — ×1 · Ctrl+ПКМ — 1/2 стека · Ctrl+ЛКМ — быстрый перенос'}
                </span>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1">
                {slots.slice(9, hasBackpack ? 36 : 18).map((slot, i) => {
                  const realIdx = i + 9;
                  const def = slot ? ITEMS[slot.itemId] : null;
                  const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
                  const isDragging =
                    dragFrom === realIdx ||
                    (pointerDrag?.active && pointerDrag.fromIdx === realIdx);
                  const isDragTarget =
                    pointerDrag?.active && pointerDrag.hoverTargetIdx === realIdx && pointerDrag.fromIdx !== realIdx;
                  return (
                    <button
                      key={realIdx}
                      data-inv-slot={realIdx}
                      onPointerDown={(e) => handleSlotPointerDown(realIdx, e)}
                      onPointerEnter={() => setHoveredSlotIdx(realIdx)}
                      onPointerLeave={() =>
                        setHoveredSlotIdx((prev) => (prev === realIdx ? null : prev))
                      }
                      onClick={(e) => handleSlotClick(realIdx, e)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (suppressContextMenuRef.current) {
                          suppressContextMenuRef.current = false;
                          return;
                        }
                        if ((e.ctrlKey || e.metaKey) && slot && slot.count > 1) {
                          setDragFrom(null);
                          onHalfSplitSlot?.(realIdx);
                          return;
                        }
                        if (isCreative && slot) {
                          if (dragFrom === realIdx) setDragFrom(null);
                          onClearSlot(realIdx);
                        }
                      }}
                      title={
                        slot
                          ? formatSlotTooltip(
                              slot,
                              isCreative
                                ? 'ЛКМ-тянуть — стек · ПКМ-тянуть — ×1 · Ctrl+ПКМ — 1/2 стека · ПКМ — удалить'
                                : 'ЛКМ-тянуть — стек · ПКМ-тянуть — ×1 · Ctrl+ПКМ — 1/2 стека · Q — выбросить',
                              extendedInfo,
                            )
                          : 'Пустой слот'
                      }
                      className={`relative aspect-square rounded-md border flex items-center justify-center transition-colors cursor-pointer select-none ${
                        isDragTarget
                          ? 'border-sky-400 bg-sky-500/20'
                          : isDragging
                          ? 'border-amber-400 bg-amber-500/20 opacity-60'
                          : slot?.mod
                          ? 'border-violet-500/70 bg-violet-950/25 hover:border-violet-400'
                          : rarity
                          ? `${rarity.borderClass} bg-zinc-950/75 hover:brightness-125`
                          : 'border-zinc-700/80 bg-zinc-950/70 hover:border-zinc-500'
                      }`}
                    >
                      {slot && (
                        <>
                          {rarity && (
                            <span
                              className={`absolute top-1 left-1 w-1.5 h-1.5 rounded-full ${rarity.dotClass}`}
                            />
                          )}
                          <img
                            src={getItemIconUrl(slot.itemId, (slot.waterStored ?? 0) > 0)}
                            alt={def?.name || ''}
                            className="w-7 h-7 object-contain pointer-events-none"
                          />
                          {(slot.mod || slot.poisonMod) && (
                            <span
                              className={`absolute top-0.5 right-1 w-1.5 h-1.5 rounded-full shadow ${
                                slot.poisonMod ? 'bg-lime-400' : 'bg-violet-400'
                              }`}
                            />
                          )}
                          {renderSlotDurability(slot)}
                          {slot.count > 1 && (
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                              {slot.count}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              {!hasBackpack && (
                <div className="mt-1.5 text-[11px] text-zinc-400 bg-zinc-950/60 border border-zinc-800/80 rounded-md px-2.5 py-1.5">
                  Наденьте Рюкзак (30 нитей, 8 шкур), чтобы открыть ещё +18 слотов.
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold text-zinc-300 mb-1.5">
                Быстрый доступ (1–9)
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1">
                {slots.slice(0, 9).map((slot, idx) => {
                  const def = slot ? ITEMS[slot.itemId] : null;
                  const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
                  const isDragging =
                    dragFrom === idx ||
                    (pointerDrag?.active && pointerDrag.fromIdx === idx);
                  const isDragTarget =
                    pointerDrag?.active && pointerDrag.hoverTargetIdx === idx && pointerDrag.fromIdx !== idx;
                  const isActive = selectedHotbar === idx;
                  return (
                    <button
                      key={idx}
                      data-inv-slot={idx}
                      onPointerDown={(e) => handleSlotPointerDown(idx, e)}
                      onPointerEnter={() => setHoveredSlotIdx(idx)}
                      onPointerLeave={() =>
                        setHoveredSlotIdx((prev) => (prev === idx ? null : prev))
                      }
                      onClick={(e) => handleSlotClick(idx, e)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (suppressContextMenuRef.current) {
                          suppressContextMenuRef.current = false;
                          return;
                        }
                        if ((e.ctrlKey || e.metaKey) && slot && slot.count > 1) {
                          setDragFrom(null);
                          onHalfSplitSlot?.(idx);
                          return;
                        }
                        if (isCreative && slot) {
                          if (dragFrom === idx) setDragFrom(null);
                          onClearSlot(idx);
                        }
                      }}
                      title={
                        slot
                          ? formatSlotTooltip(
                              slot,
                              isCreative
                                ? 'ЛКМ-тянуть — стек · ПКМ-тянуть — ×1 · Ctrl+ПКМ — 1/2 стека · ПКМ — удалить'
                                : 'ЛКМ-тянуть — стек · ПКМ-тянуть — ×1 · Ctrl+ПКМ — 1/2 стека · Q — выбросить',
                              extendedInfo,
                            )
                          : `Слот ${idx + 1}`
                      }
                      className={`relative aspect-square rounded-md border flex items-center justify-center transition-colors cursor-pointer select-none ${
                        isDragTarget
                          ? 'border-sky-400 bg-sky-500/20'
                          : isDragging
                          ? 'border-amber-400 bg-amber-500/20 opacity-60'
                          : isActive
                          ? 'border-emerald-400 bg-emerald-500/10'
                          : slot?.mod
                          ? 'border-violet-500/70 bg-violet-950/25 hover:border-violet-400'
                          : rarity
                          ? `${rarity.borderClass} bg-zinc-950/90 hover:brightness-125`
                          : 'border-zinc-700 bg-zinc-950/90 hover:border-zinc-500'
                      }`}
                    >
                      <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-zinc-500">
                        {idx + 1}
                      </span>
                      {slot && (
                        <>
                          {rarity && (
                            <span
                              className={`absolute bottom-2 left-1 w-1.5 h-1.5 rounded-full ${rarity.dotClass}`}
                            />
                          )}
                          <img
                            src={getItemIconUrl(slot.itemId, (slot.waterStored ?? 0) > 0)}
                            alt={def?.name || ''}
                            className="w-7 h-7 object-contain pointer-events-none"
                          />
                          {(slot.mod || slot.poisonMod) && (
                            <span
                              className={`absolute top-0.5 right-1 w-1.5 h-1.5 rounded-full shadow ${
                                slot.poisonMod ? 'bg-lime-400' : 'bg-violet-400'
                              }`}
                            />
                          )}
                          {renderSlotDurability(slot)}
                          {slot.count > 1 && (
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                              {slot.count}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected / Held Slot Touch & Drop Action Bar */}
            {activeDropSlot && (
              <div className="bg-zinc-950/75 border border-zinc-800 rounded-lg p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={getItemIconUrl(activeDropSlot.itemId, (activeDropSlot.waterStored ?? 0) > 0)}
                      alt=""
                      className="w-5 h-5 object-contain shrink-0"
                    />
                    <span
                      className={`text-xs font-medium truncate ${getItemRarityMeta(activeDropSlot.itemId).textClass}`}
                    >
                      {ITEMS[activeDropSlot.itemId].name} ×{activeDropSlot.count}
                    </span>
                  </div>
                  {(isMobileControls || dragFrom !== null) && (
                    <span className="text-[10px] text-amber-300 shrink-0">
                      {dragFrom === activeDropIdx ? 'Тапните по целевому слоту' : `Слот ${activeDropIdx === -1 ? 'ЛР' : activeDropIdx + 1}`}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDragFrom((cur) => (cur === activeDropIdx ? null : activeDropIdx))
                    }
                    className={`px-2.5 py-1.5 rounded border text-[11px] font-semibold cursor-pointer ${
                      dragFrom === activeDropIdx
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                    }`}
                  >
                    {dragFrom === activeDropIdx ? 'Отменить перенос' : 'Переместить'}
                  </button>
                  {activeDropSlot.count > 1 && onHalfSplitSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        onHalfSplitSlot(activeDropIdx);
                        setDragFrom(null);
                      }}
                      className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-sky-500/20 border border-zinc-700 hover:border-sky-400/60 text-[11px] font-semibold text-sky-200 cursor-pointer"
                    >
                      ½ стека
                    </button>
                  )}
                  {activeDropIdx >= 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwapSlots(activeDropIdx, -1);
                        setDragFrom(null);
                      }}
                      className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-cyan-500/20 border border-zinc-700 hover:border-cyan-400/60 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                    >
                      В левую руку
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onDropSlot(activeDropIdx, false);
                      setDragFrom(null);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-amber-500/20 border border-zinc-700 hover:border-amber-400/60 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                  >
                    <PackageMinus className="w-3 h-3 text-amber-300" />
                    <span>Выбр. ×1</span>
                  </button>
                  {activeDropSlot.count > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDropSlot(activeDropIdx, true);
                        setDragFrom(null);
                      }}
                      className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-rose-500/20 border border-zinc-700 hover:border-rose-400/60 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                    >
                      Всё
                    </button>
                  )}
                  {isCreative && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearSlot(activeDropIdx);
                        setDragFrom(null);
                      }}
                      className="px-2.5 py-1.5 rounded bg-rose-950/70 hover:bg-rose-800 border border-rose-700/70 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      Удалить
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="border-t border-zinc-800 pt-2.5">
              <div className="text-xs font-semibold text-zinc-300 mb-1.5 flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-emerald-400" />
                Съесть пищу
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[{ slot: offhand, idx: -1 }, ...slots.map((slot, idx) => ({ slot, idx }))].map(({ slot, idx }) => {
                  if (!slot) return null;
                  const def = ITEMS[slot.itemId];
                  if (!def.edible) return null;
                  const rarity = getItemRarityMeta(slot.itemId);
                  return (
                    <button
                      key={`eat_${idx}`}
                      onClick={() => onEatSlot(idx)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                        def.edible.poisonous
                          ? 'border-rose-800/70 bg-rose-950/40 hover:bg-rose-900/50'
                          : `${rarity.borderClass} bg-zinc-800/70 hover:bg-zinc-700`
                      }`}
                    >
                      <img src={getItemIconUrl(slot.itemId)} alt="" className="w-4 h-4" />
                      <span className={`font-medium ${rarity.textClass}`}>
                        {def.name}{idx === -1 ? ' (ЛР)' : ''}
                      </span>
                      <span className="font-mono-num text-zinc-400">×{slot.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Center: Search + Categories + Creative Catalog OR Unlocked Recipes */}
          <div
            className={`${
              mobileTab === 'craft' ? 'flex' : 'hidden md:flex'
            } md:col-span-5 border-b md:border-b-0 md:border-r border-zinc-800 p-3 sm:p-4 flex-col gap-3 min-h-0 overflow-hidden`}
          >
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isCreative
                    ? 'Поиск предметов, блоков и сфер призыва...'
                    : 'Поиск открытых рецептов...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700/80 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {visibleCategories.map((c) => {
                const isActive = category === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? isCreative
                          ? 'bg-sky-500 text-zinc-950 font-semibold'
                          : 'bg-amber-500 text-zinc-950 font-semibold'
                        : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            {!isCreative && (
              <div className="flex flex-wrap items-center gap-1">
                {([
                  { id: 'all', label: 'Все уровни' },
                  { id: 'hand', label: 'Вручную' },
                  { id: 'wb1', label: 'Стол 1' },
                  { id: 'wb2', label: 'Стол 2' },
                  { id: 'wb3', label: 'Стол 3' },
                ] as const).map((t) => {
                  const active = tierFilter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTierFilter(t.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer border ${
                        active
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/70'
                          : 'bg-zinc-900/80 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 overflow-y-auto thin-scroll pr-1">
              {isCreative ? (
                creativeItems.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400">
                    <Sparkles className="w-7 h-7 mb-2 text-sky-400" />
                    <p className="text-sm font-medium text-zinc-300">
                      Ничего не найдено
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {creativeItems.map((entry) => {
                      const def = entry.def;
                      const selected = activeCreativeEntry.key === entry.key;
                      const rarity = getItemRarityMeta(def.id);
                      const isFilledBucket = (entry.waterStored ?? 0) > 0;
                      return (
                        <button
                          key={entry.key}
                          title={
                            extendedInfo
                              ? getExtendedInfoRows(def)
                                  .map((r) => `${r.label}: ${r.value}`)
                                  .join(' · ')
                              : entry.displayName
                          }
                          onClick={(e) => {
                            setSelectedCreativeKey(entry.key);
                            onGiveCreativeItem(
                              def.id,
                              e.shiftKey ? def.stackSize : 1,
                              entry.waterStored,
                            );
                          }}
                          className={`relative p-2 rounded-lg border flex flex-col items-center text-center gap-1.5 transition-all cursor-pointer ${
                            selected
                              ? 'border-sky-400 bg-sky-500/20'
                              : `${rarity.borderClass} bg-zinc-950/80 hover:brightness-125`
                          }`}
                        >
                          <span
                            className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${rarity.dotClass}`}
                          />
                          <img
                            src={getItemIconUrl(def.id, isFilledBucket)}
                            alt={entry.displayName}
                            className="w-9 h-9 object-contain"
                          />
                          <span className={`text-[11px] leading-tight font-medium line-clamp-2 ${rarity.textClass}`}>
                            {entry.displayName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : filteredRecipes.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400">
                  <Lock className="w-7 h-7 mb-2 text-zinc-600" />
                  <p className="text-sm font-medium text-zinc-300">
                    Рецепты открываются при получении ресурсов
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                    Добудьте дерево, землю, камень или выберите фильтр «Стол 2 / Стол 3», чтобы увидеть рецепты высокого уровня.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {filteredRecipes.map((recipe) => {
                    const outDef = ITEMS[recipe.outputItem];
                    const rarity = getItemRarityMeta(recipe.outputItem);
                    const selected = activeRecipe?.id === recipe.id;
                    const isUnlocked = unlockedRecipeIds.has(recipe.id);
                    const craftable = canCraftRecipe(recipe, 1);
                    return (
                      <button
                        key={recipe.id}
                        title={
                          extendedInfo
                            ? getExtendedInfoRows(outDef)
                                .map((r) => `${r.label}: ${r.value}`)
                                .join(' · ')
                            : outDef.name
                        }
                        onClick={() => setSelectedRecipeId(recipe.id)}
                        className={`relative p-2 rounded-lg border flex flex-col items-center text-center gap-1.5 transition-all cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-500/15'
                            : !isUnlocked
                            ? 'border-zinc-800/80 bg-zinc-950/30 opacity-65 hover:border-zinc-600'
                            : craftable
                            ? 'border-emerald-700/70 bg-zinc-950/80 hover:border-emerald-500'
                            : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-600 opacity-80'
                        }`}
                      >
                        {(recipe.workbenchLevel ?? 1) > 1 && (
                          <span className="absolute top-1 left-1 px-1 rounded bg-zinc-900/90 border border-zinc-700 text-[9px] font-mono-num text-cyan-300">
                            Ур.{recipe.workbenchLevel}
                          </span>
                        )}
                        {!isUnlocked ? (
                          <Lock className="w-3 h-3 text-zinc-400 absolute top-1.5 right-1.5" />
                        ) : (
                          <span
                            className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${rarity.dotClass}`}
                          />
                        )}
                        <div className="relative">
                          <img
                            src={getItemIconUrl(recipe.outputItem)}
                            alt={outDef.name}
                            className="w-9 h-9 object-contain"
                          />
                          {recipe.outputCount > 1 && (
                            <span className="absolute -bottom-1 -right-2 px-1 rounded bg-zinc-900 text-[10px] font-mono-num font-bold text-amber-300">
                              ×{recipe.outputCount}
                            </span>
                          )}
                        </div>
                        <span className={`text-[11px] leading-tight font-medium line-clamp-2 ${rarity.textClass}`}>
                          {outDef.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isCreative ? (
              <div className="text-[11px] text-sky-300/90 flex items-center justify-between border-t border-zinc-800/80 pt-2">
                <span>Доступно предметов: {creativeItems.length}</span>
                <span>Клик — взять ×1 · Shift+Клик — взять стек</span>
              </div>
            ) : (
              lockedCount > 0 && (
                <div className="text-[11px] text-zinc-500 flex items-center justify-between border-t border-zinc-800/80 pt-2">
                  <span>Открыто: {unlockedRecipes.length} / {RECIPES.length}</span>
                  <span>Скрыто до находки ресурсов: {lockedCount}</span>
                </div>
              )
            )}
          </div>

          {/* Right: Creative Item Details OR Recipe Details + Queue */}
          <div
            className={`${
              mobileTab === 'detail' ? 'flex' : 'hidden md:flex'
            } md:col-span-3 p-3 sm:p-4 flex-col justify-between gap-4 bg-zinc-950/35 min-h-0 overflow-y-auto thin-scroll`}
          >
            {isCreative ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-14 h-14 rounded-lg bg-zinc-900 border ${getItemRarityMeta(activeCreativeDef.id).borderClass} flex items-center justify-center shrink-0`}
                  >
                    <img
                      src={getItemIconUrl(activeCreativeDef.id, (activeCreativeEntry.waterStored ?? 0) > 0)}
                      alt={activeCreativeEntry.displayName}
                      className="w-10 h-10 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`font-display text-base font-semibold leading-snug ${getItemRarityMeta(activeCreativeDef.id).textClass}`}
                    >
                      {activeCreativeEntry.displayName}
                    </h3>
                    <div className="mt-1">
                      <span
                        className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded border ${getItemRarityMeta(activeCreativeDef.id).badgeClass}`}
                      >
                        {getItemRarityMeta(activeCreativeDef.id).label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-sky-300 mt-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Стек до ×{activeCreativeDef.stackSize}</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  {activeCreativeEntry.description}
                </p>

                {extendedInfo && (
                  <div className="rounded-lg border border-violet-700/50 bg-violet-950/20 p-2.5 flex flex-col gap-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                      Расширенная информация
                    </div>
                    {getExtendedInfoRows(activeCreativeDef).map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-2 text-[11px]">
                        <span className="text-zinc-400 shrink-0">{row.label}:</span>
                        <span className={`text-right ${row.tone || 'text-zinc-200'}`}>{row.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800">
                  <button
                    onClick={() =>
                      onGiveCreativeItem(activeCreativeDef.id, 1, activeCreativeEntry.waterStored)
                    }
                    className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-zinc-950 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Выдать ×1</span>
                  </button>
                  <button
                    onClick={() =>
                      onGiveCreativeItem(
                        activeCreativeDef.id,
                        activeCreativeDef.stackSize,
                        activeCreativeEntry.waterStored,
                      )
                    }
                    className="flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 transition-colors cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-sky-400" />
                    <span>Взять стек (×{activeCreativeDef.stackSize})</span>
                  </button>
                  <button
                    onClick={() =>
                      onPlaceInActiveHotbar(
                        activeCreativeDef.id,
                        activeCreativeDef.stackSize,
                        activeCreativeEntry.waterStored,
                      )
                    }
                    className="flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold bg-emerald-600/90 hover:bg-emerald-500 text-zinc-950 transition-colors cursor-pointer"
                  >
                    <span>В активный слот ({selectedHotbar + 1})</span>
                  </button>
                </div>

                {activeCreativeDef.spawnMobType && (
                  <div className="text-xs text-amber-200 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
                    Возьмите сферу призыва в руку и нажмите ПКМ по земле или блоку, чтобы призвать моба.
                  </div>
                )}
              </div>
            ) : activeRecipe ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-14 h-14 rounded-lg bg-zinc-900 border ${getItemRarityMeta(activeRecipe.outputItem).borderClass} flex items-center justify-center shrink-0`}
                  >
                    <img
                      src={getItemIconUrl(activeRecipe.outputItem)}
                      alt={ITEMS[activeRecipe.outputItem].name}
                      className="w-10 h-10 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`font-display text-base font-semibold leading-snug ${getItemRarityMeta(activeRecipe.outputItem).textClass}`}
                    >
                      {ITEMS[activeRecipe.outputItem].name}
                      {activeRecipe.outputCount > 1
                        ? ` (×${activeRecipe.outputCount})`
                        : ''}
                    </h3>
                    <div className="mt-1">
                      <span
                        className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded border ${getItemRarityMeta(activeRecipe.outputItem).badgeClass}`}
                      >
                        {getItemRarityMeta(activeRecipe.outputItem).label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-mono-num">
                        {activeRecipe.craftSeconds.toFixed(1)} сек
                      </span>
                      <span>·</span>
                      <span>
                        {activeRecipe.station === 'workbench'
                          ? `Рабочий стол${(activeRecipe.workbenchLevel ?? 1) > 1 ? ` Ур. ${activeRecipe.workbenchLevel}` : ''}`
                          : 'Вручную'}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  {ITEMS[activeRecipe.outputItem].description}
                </p>

                {extendedInfo && (
                  <div className="rounded-lg border border-violet-700/50 bg-violet-950/20 p-2.5 flex flex-col gap-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                      Расширенная информация
                    </div>
                    {getExtendedInfoRows(ITEMS[activeRecipe.outputItem]).map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-2 text-[11px]">
                        <span className="text-zinc-400 shrink-0">{row.label}:</span>
                        <span className={`text-right ${row.tone || 'text-zinc-200'}`}>{row.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {!unlockedRecipeIds.has(activeRecipe.id) && (
                  <div className="text-xs text-amber-300 bg-amber-950/50 border border-amber-800/60 rounded-lg px-3 py-2 flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>
                      Рецепт заблокирован. Для открытия найдите:{' '}
                      {activeRecipe.unlockResources.map((r) => ITEMS[r].name).join(' или ')}.
                    </span>
                  </div>
                )}

                {activeRecipe.station === 'workbench' && !nearWorkbench && (
                  <div className="text-xs text-amber-300 bg-amber-950/50 border border-amber-800/60 rounded-lg px-3 py-2">
                    Подойдите к установленному Рабочему столу (≤ 4.5 блока).
                  </div>
                )}

                {activeRecipe.station === 'workbench' &&
                  nearWorkbench &&
                  (activeRecipe.workbenchLevel ?? 1) > workbenchLevel && (
                    <div className="text-xs text-cyan-300 bg-cyan-950/50 border border-cyan-800/60 rounded-lg px-3 py-2">
                      Требуется Рабочий стол Ур. {activeRecipe.workbenchLevel} (у вас Ур. {workbenchLevel}).
                    </div>
                  )}

                <div className="border-t border-zinc-800 pt-3">
                  <div className="text-xs font-semibold text-zinc-300 mb-2">
                    Требуемые материалы
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {activeRecipe.ingredients.map((ing) => {
                      const have = getEffectiveIngredientCount(ing.itemId);
                      const ok = have >= ing.count;
                      return (
                        <div
                          key={ing.itemId}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs ${
                            ok
                              ? 'border-emerald-800/60 bg-emerald-950/25 text-zinc-100'
                              : 'border-rose-900/60 bg-rose-950/25 text-rose-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={getItemIconUrl(ing.itemId)}
                              alt={ITEMS[ing.itemId].name}
                              className="w-4 h-4 shrink-0"
                            />
                            <span
                              className={`truncate font-medium ${getItemRarityMeta(ing.itemId).textClass}`}
                            >
                              {ITEMS[ing.itemId].name}
                              {ing.itemId === ItemId.WildBerries ? ' (или Ежевика)' : ''}
                            </span>
                          </div>
                          <span className="font-mono-num font-semibold shrink-0 ml-2 flex items-center gap-1">
                            {have}/{ing.count}
                            {ok && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          </span>
                        </div>
                      );
                    })}
                    {activeRecipe.waterNeeded && activeRecipe.waterNeeded > 0 && (() => {
                      const reqWater = activeRecipe.waterNeeded;
                      const okWater = totalBucketWater >= reqWater;
                      return (
                        <div
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs ${
                            okWater
                              ? 'border-sky-800/60 bg-sky-950/25 text-zinc-100'
                              : 'border-rose-900/60 bg-rose-950/25 text-rose-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
                            <span className="truncate font-medium text-sky-200">
                              Вода в ведре (ведро остаётся)
                            </span>
                          </div>
                          <span className="font-mono-num font-semibold shrink-0 ml-2 flex items-center gap-1">
                            {totalBucketWater}/{reqWater}
                            {okWater && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    disabled={!canCraftRecipe(activeRecipe, 1)}
                    onClick={() => onStartCraft(activeRecipe, 1)}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      canCraftRecipe(activeRecipe, 1)
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-lg shadow-emerald-500/20'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <Hammer className="w-4 h-4" />
                    <span>Создать</span>
                  </button>
                  <button
                    disabled={!canCraftRecipe(activeRecipe, 5)}
                    onClick={() => onStartCraft(activeRecipe, 5)}
                    className={`px-3 py-2.5 rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                      canCraftRecipe(activeRecipe, 5)
                        ? 'bg-zinc-700 hover:bg-zinc-600 text-zinc-100'
                        : 'bg-zinc-800/70 text-zinc-600 cursor-not-allowed'
                    }`}
                  >
                    ×5
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-zinc-500">
                Выберите открытый рецепт слева.
              </div>
            )}

            <div className="border-t border-zinc-800 pt-3 flex flex-col gap-2 min-h-0">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
                <span>Очередь крафта ({craftQueue.length})</span>
                {craftQueue.length > 0 && (
                  <span className="font-mono-num text-amber-400">
                    {craftQueue[0].remainingSeconds.toFixed(1)}с
                  </span>
                )}
              </div>
              <div className="max-h-36 overflow-y-auto thin-scroll flex flex-col gap-1.5">
                {craftQueue.length === 0 ? (
                  <div className="text-xs text-zinc-500 py-2">Очередь пуста</div>
                ) : (
                  craftQueue.map((q, idx) => {
                    const pct =
                      idx === 0
                        ? Math.max(
                            0,
                            Math.min(
                              100,
                              ((q.totalSeconds - q.remainingSeconds) /
                                q.totalSeconds) *
                                100,
                            ),
                          )
                        : 0;
                    return (
                      <div
                        key={q.uid}
                        className="relative overflow-hidden rounded-md border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        {idx === 0 && (
                          <div
                            className="absolute inset-y-0 left-0 bg-emerald-500/20 transition-all duration-100"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center gap-2 min-w-0">
                          <img
                            src={getItemIconUrl(q.outputItem)}
                            alt=""
                            className="w-4 h-4 shrink-0"
                          />
                          <span
                            className={`text-xs truncate font-medium ${getItemRarityMeta(q.outputItem).textClass}`}
                          >
                            {ITEMS[q.outputItem].name}
                            {q.outputCount > 1 ? ` ×${q.outputCount}` : ''}
                          </span>
                        </div>
                        <div className="relative flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-mono-num text-zinc-400">
                            {q.remainingSeconds.toFixed(1)}с
                          </span>
                          <button
                            onClick={() => onCancelCraft(q.uid)}
                            className="px-1.5 py-0.5 rounded bg-rose-900/60 hover:bg-rose-700 text-[10px] font-medium text-rose-100 cursor-pointer"
                          >
                            Отменить
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
