import * as THREE from 'three';
import { BlockId, ItemDef, ItemId } from './types';
import { ITEMS } from './items';
import { getBlockTile, getPixelTileTexture, TileId } from './textures';

type PixelPattern = 'wood' | 'stone' | 'metal' | 'crystal' | 'organic' | 'cloth' | 'glass' | 'ember';

const pixelSurfaceCache = new Map<string, THREE.CanvasTexture>();

function pxHash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function getPixelSurfaceTexture(
  baseHex: number,
  pattern: PixelPattern,
  accentHex?: number,
): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const key = `${baseHex}_${pattern}_${accentHex ?? -1}`;
  const cached = pixelSurfaceCache.get(key);
  if (cached) return cached;

  const size = 16;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return undefined;

  const r0 = (baseHex >> 16) & 0xff;
  const g0 = (baseHex >> 8) & 0xff;
  const b0 = baseHex & 0xff;

  const hasAcc = accentHex !== undefined && accentHex >= 0;
  const ar = hasAcc ? (accentHex >> 16) & 0xff : clampByte(r0 * 1.18 + 14);
  const ag = hasAcc ? (accentHex >> 8) & 0xff : clampByte(g0 * 1.18 + 14);
  const ab = hasAcc ? accentHex & 0xff : clampByte(b0 * 1.18 + 14);

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const seed = (baseHex & 0xfff) + pattern.length * 31;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = pxHash(x, y, seed);
      let mult = 1.0;
      let useAccent = false;

      if (pattern === 'wood') {
        const stripe = pxHash(Math.floor(x / 3), 0, seed) * 0.14 - 0.07;
        const streak = pxHash(x, Math.floor(y / 2), seed + 5) * 0.22 - 0.11;
        mult = 1.0 + stripe + streak;
        if (x === 0 || x === 15) mult -= 0.16;
      } else if (pattern === 'metal') {
        const diag = ((x + y) % 7 === 0 || (x + y) % 7 === 1) ? 0.14 : 0;
        const micro = (n - 0.5) * 0.14;
        mult = 0.96 + diag + micro;
        if ((x === 1 || x === 14) && (y === 1 || y === 14)) mult -= 0.24;
        if (x === 0 || y === 0) mult += 0.12;
        if (x === 15 || y === 15) mult -= 0.18;
      } else if (pattern === 'crystal' || pattern === 'ember') {
        const facet = ((x ^ y) & 3) === 0 ? 0.18 : -0.06;
        mult = 0.94 + facet + (n - 0.5) * 0.18;
        if (n > 0.86) useAccent = true;
      } else if (pattern === 'cloth') {
        const weave = ((x + y) & 1) === 0 ? 0.08 : -0.09;
        mult = 1.0 + weave + (n - 0.5) * 0.1;
      } else if (pattern === 'glass') {
        const isEdge = x === 0 || y === 0 || x === 15 || y === 15;
        const shine = x + y >= 6 && x + y <= 9 && x >= 3 && x <= 7;
        mult = isEdge || shine ? 1.24 : 0.92 + (n - 0.5) * 0.08;
      } else if (pattern === 'organic') {
        const cell = pxHash(x >> 1, y >> 1, seed + 13);
        mult = 0.88 + cell * 0.24 + (n - 0.5) * 0.1;
        if (hasAcc && n > 0.84) useAccent = true;
      } else {
        // stone
        const speck = pxHash(x, y, seed + 7);
        mult = speck > 0.78 ? 1.15 : speck < 0.22 ? 0.82 : 0.97 + (n - 0.5) * 0.1;
        if (x === 0 || y === 0) mult += 0.07;
        if (x === 15 || y === 15) mult -= 0.12;
      }

      const p = (y * size + x) * 4;
      if (useAccent) {
        data[p] = ar;
        data[p + 1] = ag;
        data[p + 2] = ab;
      } else {
        data[p] = clampByte(r0 * mult);
        data[p + 1] = clampByte(g0 * mult);
        data[p + 2] = clampByte(b0 * mult);
      }
      data[p + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  pixelSurfaceCache.set(key, tex);
  return tex;
}

function classifyMaterialPixelPattern(
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial,
  def: ItemDef,
): PixelPattern {
  const hex = mat.color.getHex();
  if (mat instanceof THREE.MeshStandardMaterial) {
    if (mat.emissive && mat.emissive.getHex() !== 0 && mat.emissiveIntensity >= 1.1) {
      return 'ember';
    }
    if (mat.transparent && mat.opacity < 0.92) return 'glass';
    if (mat.metalness >= 0.45) return 'metal';
    if (mat.emissive && mat.emissive.getHex() !== 0) return 'crystal';
    if (hex === 0x7c5329 || hex === 0x4b2f16 || hex === 0x8b5a2b || hex === 0x9c6738 || hex === 0x5c3a1e || hex === 0x6b3e26 || hex === 0x78350f || hex === 0x6b4723 || hex === 0xc29258) {
      return 'wood';
    }
    if (hex === 0xd6d3d1 || hex === 0xf8fafc || hex === 0xe7e5e4) {
      return 'cloth';
    }
    if (def.toolKind === 'pickaxe' || def.toolKind === 'axe' || def.toolKind === 'shovel' || def.toolKind === 'hoe' || def.toolKind === 'weapon' || def.toolKind === 'hammer' || def.toolKind === 'bow') {
      if ((def.toolTier ?? 0) === 4) return 'crystal';
      if ((def.toolTier ?? 0) >= 3) return 'metal';
      return 'stone';
    }
    if (mat.roughness >= 0.85 || Boolean(def.edible) || Boolean(def.fuelSeconds)) {
      return 'organic';
    }
    return 'stone';
  }
  return 'stone';
}

function pixelizeGroupTextures(root: THREE.Group, def: ItemDef): THREE.Group {
  const accentHex = Number.parseInt(def.iconAccent.replace('#', ''), 16);
  const validAccent = Number.isFinite(accentHex) ? accentHex : undefined;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial)) continue;
      if (mat.map) {
        mat.map.magFilter = THREE.NearestFilter;
        mat.map.minFilter = THREE.NearestFilter;
        mat.map.generateMipmaps = false;
        continue;
      }
      const baseHex = mat.color.getHex();
      const pattern = classifyMaterialPixelPattern(mat, def);
      const tex = getPixelSurfaceTexture(baseHex, pattern, pattern === 'crystal' || pattern === 'ember' ? validAccent : undefined);
      if (tex) {
        mat.map = tex;
        mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      }
    }
  });
  return root;
}

/**
 * Builds composite 3D procedural meshes for tools/items held in the player's hand
 * and dropped in the world: detailed tools, bow with string/arrow, summoning spheres,
 * detailed blocks, stations, flasks, and food — all rendered with crisp pixel-art textures.
 */
export function buildHeldItemModel(itemId: ItemId | null, waterStored = 0): THREE.Group {
  if (!itemId) return new THREE.Group();
  const root = buildHeldItemModelInternal(itemId, waterStored);
  return pixelizeGroupTextures(root, ITEMS[itemId]);
}

function buildHeldItemModelInternal(itemId: ItemId, waterStored = 0): THREE.Group {
  const root = new THREE.Group();

  const def = ITEMS[itemId];
  const handleMat = new THREE.MeshStandardMaterial({
    color: def.toolTier === 4 ? 0x2e1065 : 0x7c5329,
    roughness: 0.84,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: def.toolTier === 4 ? 0x581c87 : 0x4b2f16,
    roughness: 0.92,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: def.iconColor,
    roughness: def.toolTier === 3 || def.toolTier === 4 ? 0.25 : def.toolTier === 1 ? 0.8 : 0.65,
    metalness: def.toolTier === 3 || def.toolTier === 4 ? 0.78 : 0.08,
    emissive: def.toolTier === 4 ? 0x4c1d95 : 0x000000,
    emissiveIntensity: def.toolTier === 4 ? 0.45 : 0,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: def.toolTier === 4 ? 0xe9d5ff : def.toolTier === 3 ? 0xf8fafc : def.iconAccent,
    roughness: (def.toolTier ?? 0) >= 3 ? 0.18 : 0.6,
    metalness: (def.toolTier ?? 0) >= 3 ? 0.85 : 0.15,
    emissive: def.toolTier === 4 ? 0xa855f7 : 0x000000,
    emissiveIntensity: def.toolTier === 4 ? 0.4 : 0,
  });
  const wrapMat = new THREE.MeshStandardMaterial({
    color: def.toolTier === 4 ? 0xc084fc : 0xd6d3d1,
    roughness: 0.88,
  });

  if (def.toolKind === 'pickaxe') {
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.045, 0.072), gripMat);
    pommel.position.set(0, -0.17, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.54, 0.052), handleMat);
    handle.position.set(0, 0.08, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.16, 0.062), gripMat);
    grip.position.set(0, -0.05, 0);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.085, 0.095), wrapMat);
    collar.position.set(0, 0.31, 0);
    const headCenter = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.24), headMat);
    headCenter.position.set(0, 0.34, 0);
    const tipFront = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.058, 0.15), headMat);
    tipFront.position.set(0, 0.305, -0.17);
    tipFront.rotation.x = 0.42;
    const pointFront = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.04, 0.075), edgeMat);
    pointFront.position.set(0, 0.27, -0.25);
    pointFront.rotation.x = 0.56;
    const tipBack = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.058, 0.14), headMat);
    tipBack.position.set(0, 0.305, 0.17);
    tipBack.rotation.x = -0.42;
    const pointBack = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.04, 0.07), edgeMat);
    pointBack.position.set(0, 0.27, 0.24);
    pointBack.rotation.x = -0.55;
    root.add(pommel, handle, grip, collar, headCenter, tipFront, pointFront, tipBack, pointBack);
    root.rotation.set(0.25, -0.25, 0.12);
    return root;
  }

  if (def.toolKind === 'axe') {
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.045, 0.074), gripMat);
    pommel.position.set(0, -0.17, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.54, 0.054), handleMat);
    handle.position.set(0, 0.08, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.16, 0.064), gripMat);
    grip.position.set(0, -0.05, 0);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.085, 0.085), wrapMat);
    collar.position.set(0, 0.29, 0);
    const poll = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.1, 0.07), headMat);
    poll.position.set(0, 0.31, 0.04);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.18), headMat);
    blade.position.set(0, 0.30, -0.09);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.065), edgeMat);
    edge.position.set(0, 0.30, -0.19);
    root.add(pommel, handle, grip, collar, poll, blade, edge);
    root.rotation.set(0.22, -0.2, 0.1);
    return root;
  }

  if (def.toolKind === 'shovel') {
    const dGrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.048), gripMat);
    dGrip.position.set(0, -0.21, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.048), handleMat);
    handle.position.set(0, 0.06, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.075), wrapMat);
    neck.position.set(0, 0.33, 0);
    const spade = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.19, 0.036), headMat);
    spade.position.set(0, 0.43, 0);
    const spadeTip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.024), edgeMat);
    spadeTip.position.set(0, 0.535, 0);
    root.add(dGrip, handle, neck, spade, spadeTip);
    root.rotation.set(0.35, -0.2, 0.1);
    return root;
  }

  if (def.toolKind === 'hoe') {
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.045, 0.072), gripMat);
    pommel.position.set(0, -0.17, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.56, 0.052), handleMat);
    handle.position.set(0, 0.08, 0);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.08), wrapMat);
    collar.position.set(0, 0.31, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.06, 0.2), headMat);
    blade.position.set(0, 0.34, -0.08);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.085, 0.046), edgeMat);
    tip.position.set(0, 0.30, -0.17);
    tip.rotation.x = 0.25;
    root.add(pommel, handle, collar, blade, tip);
    root.rotation.set(0.24, -0.2, 0.1);
    return root;
  }

  if (def.toolKind === 'shears') {
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.2,
    });
    const pivotMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.75,
      roughness: 0.35,
    });
    const loopL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.025), gripMat);
    loopL.position.set(-0.04, 0.02, 0);
    const loopR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.025), gripMat);
    loopR.position.set(0.04, 0.02, 0);
    const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.036), pivotMat);
    pivot.position.set(0, 0.1, 0);
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.016), bladeMat);
    bladeL.position.set(-0.025, 0.21, -0.008);
    bladeL.rotation.z = 0.16;
    const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.016), bladeMat);
    bladeR.position.set(0.025, 0.21, 0.008);
    bladeR.rotation.z = -0.16;
    root.add(loopL, loopR, pivot, bladeL, bladeR);
    root.rotation.set(0.28, -0.2, 0.1);
    return root;
  }

  if (def.toolKind === 'bow') {
    const isOctoBow = itemId === ItemId.OctopusBow;
    const bowWoodMat = new THREE.MeshStandardMaterial({
      color: isOctoBow ? 0x1e293b : 0x8b5a2b,
      emissive: isOctoBow ? 0x0e7490 : 0x000000,
      emissiveIntensity: isOctoBow ? 0.25 : 0,
      roughness: isOctoBow ? 0.45 : 0.78,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: isOctoBow ? 0x67e8f9 : 0xe7e5e4,
      emissive: isOctoBow ? 0x06b6d4 : 0x000000,
      emissiveIntensity: isOctoBow ? 0.45 : 0,
      roughness: 0.42,
    });
    const stringMat = new THREE.MeshStandardMaterial({
      color: isOctoBow ? 0xa5f3fc : 0xf8fafc,
      emissive: isOctoBow ? 0x22d3ee : 0x000000,
      emissiveIntensity: isOctoBow ? 0.3 : 0,
      roughness: 0.4,
    });

    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.18, 0.056), gripMat);
    riser.position.set(0, 0.14, -0.05);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.038), bowWoodMat);
    upperArm.position.set(0, 0.32, -0.005);
    upperArm.rotation.x = 0.42;
    const upperTip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), hornMat);
    upperTip.position.set(0, 0.44, 0.068);
    upperTip.rotation.x = 0.62;

    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.038), bowWoodMat);
    lowerArm.position.set(0, -0.04, -0.005);
    lowerArm.rotation.x = -0.42;
    const lowerTip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), hornMat);
    lowerTip.position.set(0, -0.16, 0.068);
    lowerTip.rotation.x = -0.62;

    if (isOctoBow) {
      const eyeMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.18,
      });
      const eyeOrbA = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
      eyeOrbA.position.set(0.026, 0.19, -0.052);
      const eyeOrbB = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
      eyeOrbB.position.set(-0.026, 0.09, -0.052);
      root.add(eyeOrbA, eyeOrbB);
    }

    const bowString = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.58, 0.008), stringMat);
    bowString.name = 'bow_string';
    bowString.position.set(0, 0.14, 0.095);

    const arrowGroup = new THREE.Group();
    arrowGroup.name = 'bow_arrow';
    arrowGroup.position.set(0, 0.14, 0.02);
    const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.44), handleMat);
    arrowShaft.position.set(0, 0, -0.12);
    const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 4), edgeMat);
    arrowHead.rotation.x = -Math.PI / 2;
    arrowHead.position.set(0, 0, -0.36);
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.06), hornMat);
    fletch.position.set(0, 0, 0.075);
    arrowGroup.add(arrowShaft, arrowHead, fletch);

    root.add(riser, upperArm, upperTip, lowerArm, lowerTip, bowString, arrowGroup);
    root.rotation.set(0.08, -0.12, 0.06);
    return root;
  }

  if (itemId === ItemId.PointedStick) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.58, 0.048), handleMat);
    shaft.position.set(0, 0.12, 0);
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.055, 0.062), wrapMat);
    notch.position.set(0, 0.35, 0);
    const spearTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.044, 0.2, 5),
      new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.7 }),
    );
    spearTip.position.set(0, 0.48, 0);
    root.add(shaft, notch, spearTip);
    root.rotation.set(0.45, -0.18, 0.08);
    return root;
  }

  if (
    itemId === ItemId.StoneSpear ||
    itemId === ItemId.IronSpear ||
    itemId === ItemId.InfectedSpear
  ) {
    const buttCap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), wrapMat);
    buttCap.position.set(0, -0.19, 0);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.68, 0.046), handleMat);
    shaft.position.set(0, 0.14, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.056), gripMat);
    grip.position.set(0, 0.06, 0);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.075, 0.076), wrapMat);
    wrap.position.set(0, 0.44, 0);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.05, 0.09), headMat);
    collar.position.set(0, 0.48, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.24, 4), edgeMat);
    tip.position.set(0, 0.58, 0);
    root.add(buttCap, shaft, grip, wrap, collar, tip);
    root.rotation.set(0.45, -0.18, 0.08);
    return root;
  }

  if (def.toolKind === 'weapon') {
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.055, 0.072), wrapMat);
    pommel.position.set(0, -0.14, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.2, 0.048), gripMat);
    grip.position.set(0, -0.02, 0);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.048, 0.18), wrapMat);
    guard.position.set(0, 0.095, 0);
    const bladeLen = itemId === ItemId.BoneBlade ? 0.34 : 0.46;
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.042, bladeLen * 0.88, 0.036), headMat);
    fuller.position.set(0, 0.11 + bladeLen * 0.44, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, bladeLen, 0.088), edgeMat);
    blade.position.set(0, 0.11 + bladeLen / 2, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.12, 4), edgeMat);
    tip.position.set(0, 0.11 + bladeLen + 0.055, 0);
    root.add(pommel, grip, guard, fuller, blade, tip);
    root.rotation.set(0.42, -0.18, 0.08);
    return root;
  }

  if (def.toolKind === 'hammer') {
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), gripMat);
    pommel.position.set(0, -0.18, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.5, 0.054), handleMat);
    handle.position.set(0, 0.06, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.16, 0.064), gripMat);
    grip.position.set(0, -0.06, 0);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), wrapMat);
    collar.position.set(0, 0.25, 0);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.22), headMat);
    block.position.set(0, 0.31, 0);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.145, 0.055), edgeMat);
    face.position.set(0, 0.31, -0.13);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.11), edgeMat);
    claw.position.set(0, 0.33, 0.14);
    claw.rotation.x = -0.35;
    root.add(pommel, handle, grip, collar, block, face, claw);
    root.rotation.set(0.25, -0.2, 0.1);
    return root;
  }

  if (itemId === ItemId.Torch) {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), handleMat);
    stick.position.set(0, 0.1, 0);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.04, 0.078), gripMat);
    ring.position.set(0, 0.24, 0);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.085, 0.082), wrapMat);
    wrap.position.set(0, 0.315, 0);

    const flameGroup = new THREE.Group();
    flameGroup.name = 'torch_flame';
    flameGroup.position.set(0, 0.36, 0);

    const outerFlameMat = new THREE.MeshStandardMaterial({
      color: 0xff8a1f,
      emissive: 0xff5a00,
      emissiveIntensity: 3.4,
      roughness: 0.18,
      transparent: true,
      opacity: 0.9,
    });
    const outerFlame = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.125, 0.095), outerFlameMat);
    outerFlame.position.set(0, 0.06, 0);
    const tipFlame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.06), outerFlameMat);
    tipFlame.position.set(0, 0.135, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfff8cc,
      emissive: 0xfef08a,
      emissiveIntensity: 4.8,
      roughness: 0.12,
    });
    const coreFlame = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.085, 0.056), coreMat);
    coreFlame.position.set(0, 0.045, 0);
    flameGroup.add(outerFlame, tipFlame, coreFlame);

    const emberGeo = new THREE.BoxGeometry(0.018, 0.018, 0.018);
    for (let i = 0; i < 3; i++) {
      const ember = new THREE.Mesh(emberGeo, coreMat);
      ember.name = `torch_ember_${i}`;
      ember.position.set((i - 1) * 0.024, 0.12 + i * 0.04, 0);
      flameGroup.add(ember);
    }

    root.add(stick, ring, wrap, flameGroup);
    root.rotation.set(0.18, -0.15, 0.05);
    return root;
  }

  if (itemId === ItemId.OilLamp) {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.72,
      roughness: 0.32,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      metalness: 0.65,
      roughness: 0.45,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.46,
      roughness: 0.12,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), brassMat);
    base.position.set(0, 0.035, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.13), glassMat);
    glass.position.set(0, 0.145, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.17), brassMat);
    cap.position.set(0, 0.245, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.1), darkMetalMat);
    crown.position.set(0, 0.28, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12), darkMetalMat);
    ring.position.set(0, 0.325, 0);
    for (const [px, pz] of [
      [-0.072, -0.072],
      [0.072, -0.072],
      [-0.072, 0.072],
      [0.072, 0.072],
    ]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.02), darkMetalMat);
      strut.position.set(px, 0.145, pz);
      root.add(strut);
    }

    const flameGroup = new THREE.Group();
    flameGroup.name = 'torch_flame';
    flameGroup.position.set(0, 0.08, 0);
    const outerFlameMat = new THREE.MeshStandardMaterial({
      color: 0xffa02e,
      emissive: 0xff6a00,
      emissiveIntensity: 3.8,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 5.2,
      roughness: 0.1,
    });
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.075), outerFlameMat);
    outer.position.set(0, 0.05, 0);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.045), coreMat);
    core.position.set(0, 0.045, 0);
    flameGroup.add(outer, core);

    root.add(base, glass, cap, crown, ring, flameGroup);
    root.rotation.set(0.14, -0.18, 0.05);
    return root;
  }

  if (def.spawnMobType) {
    // Detailed glowing summoning sphere with orbiting energy band and metal pole caps
    const sphereMat = new THREE.MeshStandardMaterial({
      color: def.iconColor,
      emissive: def.iconAccent,
      emissiveIntensity: 0.52,
      roughness: 0.22,
      metalness: 0.28,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: def.iconAccent,
      emissive: def.iconAccent,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.6,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.35,
      metalness: 0.8,
    });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), sphereMat);
    orb.position.set(0, 0.12, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.014, 6, 18), ringMat);
    ring.position.set(0, 0.12, 0);
    ring.rotation.set(0.65, 0.3, 0.25);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.025, 8), capMat);
    capTop.position.set(0, 0.23, 0);
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.025, 8), capMat);
    capBot.position.set(0, 0.01, 0);
    root.add(orb, ring, capTop, capBot);
    return root;
  }

  if (itemId === ItemId.WildBerries) {
    const bMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.42 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x367c2d, roughness: 0.8 });
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), bMat);
    b1.position.set(-0.042, 0.08, 0);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), bMat);
    b2.position.set(0.042, 0.11, 0.02);
    const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), bMat);
    b3.position.set(0, 0.055, -0.042);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.07, 0.022), handleMat);
    stem.position.set(0, 0.145, 0);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.075), leafMat);
    leaf.position.set(0.03, 0.165, 0);
    leaf.rotation.z = -0.25;
    root.add(b1, b2, b3, stem, leaf);
    return root;
  }

  if (itemId === ItemId.Coconut) {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x5c381f, roughness: 0.88 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2d180a, roughness: 0.9 });
    const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 0), shellMat);
    nut.scale.set(0.95, 1.08, 0.95);
    nut.position.set(0, 0.11, 0);
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), eyeMat);
    e1.position.set(-0.035, 0.145, -0.095);
    const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), eyeMat);
    e2.position.set(0.035, 0.145, -0.095);
    root.add(nut, e1, e2);
    return root;
  }

  if (
    itemId === ItemId.EdibleMushroom ||
    itemId === ItemId.CookedMushroom ||
    itemId === ItemId.PoisonMushroom ||
    itemId === ItemId.InfectedMushroom
  ) {
    const stemMat = new THREE.MeshStandardMaterial({
      color: itemId === ItemId.InfectedMushroom ? 0x4a1d3d : itemId === ItemId.CookedMushroom ? 0xd97706 : 0xf5f0e1,
      roughness: 0.82,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.72 });
    const spotMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.65 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.13, 6), stemMat);
    stem.position.set(0, 0.065, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.12, 0.08, 7), capMat);
    cap.position.set(0, 0.155, 0);
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.035), spotMat);
    spot.position.set(0.04, 0.19, -0.03);
    root.add(stem, cap, spot);
    return root;
  }

  if (
    itemId === ItemId.RawMeat ||
    itemId === ItemId.CookedMeat ||
    itemId === ItemId.RawCrabMeat ||
    itemId === ItemId.CookedCrabMeat ||
    itemId === ItemId.RawOrcMeat ||
    itemId === ItemId.CookedOrcMeat
  ) {
    const cooked =
      itemId === ItemId.CookedMeat ||
      itemId === ItemId.CookedCrabMeat ||
      itemId === ItemId.CookedOrcMeat;
    const isOrc = itemId === ItemId.RawOrcMeat || itemId === ItemId.CookedOrcMeat;
    const isCrab = itemId === ItemId.RawCrabMeat || itemId === ItemId.CookedCrabMeat;
    const meatMat = new THREE.MeshStandardMaterial({
      color: isOrc
        ? cooked ? 0x3f6212 : 0x65a30d
        : isCrab
        ? cooked ? 0xea580c : 0xfb7185
        : cooked ? 0x8c3412 : 0xd4364d,
      roughness: 0.68,
    });
    const fatMat = new THREE.MeshStandardMaterial({
      color: isOrc
        ? cooked ? 0xfcd34d : 0x991b1b
        : isCrab
        ? cooked ? 0xfef3c7 : 0xfff1f2
        : cooked ? 0xfdba74 : 0xfecdd3,
      roughness: 0.72,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.16), meatMat);
    slab.position.set(0, 0.08, 0);
    const marbling = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.06), fatMat);
    marbling.position.set(-0.02, 0.085, 0.01);
    const bone = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.12), wrapMat);
    bone.position.set(0.11, 0.08, -0.02);
    root.add(slab, marbling, bone);
    root.rotation.set(0.2, -0.35, 0.12);
    return root;
  }

  if (itemId === ItemId.PoisonFlask || itemId === ItemId.InfectedFlask) {
    const isInfected = itemId === ItemId.InfectedFlask;
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.48,
      roughness: 0.12,
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: isInfected ? 0xa21caf : 0x84cc16,
      emissive: isInfected ? 0xe879f9 : 0x6b21a8,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.17, 7), glassMat);
    flask.position.set(0, 0.085, 0);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.115, 7), liquidMat);
    liquid.position.set(0, 0.062, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.075, 7), glassMat);
    neck.position.set(0, 0.2, 0);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.045, 7), handleMat);
    cork.position.set(0, 0.25, 0);
    root.add(flask, liquid, neck, cork);
    return root;
  }

  if (itemId === ItemId.WoodenBucket || itemId === ItemId.IronBucket) {
    const isIron = itemId === ItemId.IronBucket;
    const wallMat = new THREE.MeshStandardMaterial({
      color: isIron ? 0xd4d4d8 : 0x9c6738,
      roughness: isIron ? 0.35 : 0.85,
      metalness: isIron ? 0.75 : 0.05,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: isIron ? 0x52525b : 0x5c3a1e,
      roughness: 0.6,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), wallMat);
    base.position.set(0, 0.02, 0);
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.03), wallMat);
    w1.position.set(0, 0.12, -0.095);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.03), wallMat);
    w2.position.set(0, 0.12, 0.095);
    const w3 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.18), wallMat);
    w3.position.set(-0.095, 0.12, 0);
    const w4 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.18), wallMat);
    w4.position.set(0.095, 0.12, 0);
    const hoop = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.23), rimMat);
    hoop.position.set(0, 0.17, 0);
    root.add(base, w1, w2, w3, w4, hoop);
    if (waterStored > 0) {
      const cap = isIron ? 2 : 1;
      const fillH = waterStored >= cap ? 0.17 : 0.1;
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.82,
        roughness: 0.15,
      });
      const water = new THREE.Mesh(new THREE.BoxGeometry(0.16, fillH, 0.16), waterMat);
      water.position.set(0, 0.04 + fillH / 2, 0);
      root.add(water);
    }
    root.rotation.set(0.15, -0.25, 0.08);
    return root;
  }

  if (itemId === ItemId.InfectedSkull) {
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.35,
      roughness: 0.6,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xd946ef,
      emissiveIntensity: 1.6,
    });
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), boneMat);
    cranium.position.set(0, 0.12, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.14), boneMat);
    jaw.position.set(0, 0.01, -0.02);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeMat);
    eyeL.position.set(-0.05, 0.13, -0.105);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeMat);
    eyeR.position.set(0.05, 0.13, -0.105);
    root.add(cranium, jaw, eyeL, eyeR);
    root.rotation.set(0.1, -0.2, 0.05);
    return root;
  }

  if (itemId === ItemId.Chest) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9c6738, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x4b2f18, roughness: 0.85 });
    const claspMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.22), bodyMat);
    body.position.set(0, 0.1, 0);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.03, 0.23), trimMat);
    band.position.set(0, 0.12, 0);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.205, 0.23), trimMat);
    strapL.position.set(-0.08, 0.1, 0);
    const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.205, 0.23), trimMat);
    strapR.position.set(0.08, 0.1, 0);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.04), claspMat);
    clasp.position.set(0, 0.11, -0.115);
    root.add(body, band, strapL, strapR, clasp);
    root.rotation.set(0.1, -0.25, 0.05);
    return root;
  }

  if (itemId === ItemId.Totem) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.88 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xa855f7,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), stoneMat);
    base.position.set(0, 0.04, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), woodMat);
    body.position.set(0, 0.2, 0);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), stoneMat);
    wings.position.set(0, 0.24, 0);
    const gem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), glowMat);
    gem.position.set(0, 0.38, 0);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), glowMat);
    eyeL.position.set(-0.035, 0.3, -0.075);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), glowMat);
    eyeR.position.set(0.035, 0.3, -0.075);
    root.add(base, body, wings, gem, eyeL, eyeR);
    root.rotation.set(0.12, -0.2, 0.05);
    return root;
  }

  if (itemId === ItemId.Altar) {
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.5 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.24), obsMat);
    plinth.position.set(0, 0.03, 0);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.16), obsMat);
    pillar.position.set(0, 0.13, 0);
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.26), trimMat);
    topSlab.position.set(0, 0.21, 0);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), crystalMat);
    crystal.position.set(0, 0.3, 0);
    root.add(plinth, pillar, topSlab, crystal);
    root.rotation.set(0.1, -0.25, 0.05);
    return root;
  }

  if (itemId === ItemId.Arrow || itemId === ItemId.MetalArrow) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.02), handleMat);
    shaft.position.set(0, 0.14, 0);
    const tipMat =
      itemId === ItemId.MetalArrow
        ? new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.22 })
        : edgeMat;
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), tipMat);
    point.position.set(0, 0.35, 0);
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.014), wrapMat);
    fletch.position.set(0, -0.02, 0);
    root.add(shaft, point, fletch);
    root.rotation.set(0.35, -0.2, 0.12);
    return root;
  }

  if (itemId === ItemId.ChitinPlate) {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.48, metalness: 0.18 });
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.42, metalness: 0.24 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.22), shellMat);
    plate.position.set(0, 0.1, 0);
    for (let i = -1; i <= 1; i++) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.045), ridgeMat);
      ridge.position.set(0, 0.132, i * 0.065);
      root.add(ridge);
    }
    root.add(plate);
    root.rotation.set(0.28, -0.22, 0.1);
    return root;
  }

  if (itemId === ItemId.Dynamite) {
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.9 });
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.6,
    });
    for (let i = -1; i <= 1; i++) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 8), stickMat);
      stick.position.set(i * 0.045, 0.14, (i % 2) * 0.02);
      root.add(stick);
    }
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.09), bandMat);
    band1.position.set(0, 0.09, 0.005);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.09), bandMat);
    band2.position.set(0, 0.2, 0.005);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), fuseMat);
    fuse.position.set(0, 0.31, 0);
    fuse.rotation.z = 0.22;
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.026), sparkMat);
    spark.position.set(-0.015, 0.35, 0);
    root.add(band1, band2, fuse, spark);
    root.rotation.set(0.24, -0.25, 0.1);
    return root;
  }

  if (itemId === ItemId.C4) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.72, metalness: 0.25 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.45, metalness: 0.5 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.8,
    });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), bodyMat);
    pack.position.set(0, 0.13, 0);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.11), strapMat);
    strapL.position.set(-0.07, 0.13, 0);
    const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.11), strapMat);
    strapR.position.set(0.07, 0.13, 0);
    const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.025), padMat);
    keypad.position.set(-0.02, 0.13, -0.055);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.025), ledMat);
    led.position.set(0.055, 0.16, -0.055);
    root.add(pack, strapL, strapR, keypad, led);
    root.rotation.set(0.16, -0.25, 0.06);
    return root;
  }

  if (
    itemId === ItemId.Coal ||
    itemId === ItemId.IronOre ||
    itemId === ItemId.Sulfur ||
    itemId === ItemId.IronIngot ||
    itemId === ItemId.InfectedIronIngot
  ) {
    if (itemId === ItemId.IronIngot || itemId === ItemId.InfectedIronIngot) {
      const ingotMat = new THREE.MeshStandardMaterial({
        color: def.iconColor,
        metalness: 0.78,
        roughness: 0.25,
        emissive: itemId === ItemId.InfectedIronIngot ? 0x6b21a8 : 0x000000,
        emissiveIntensity: itemId === ItemId.InfectedIronIngot ? 0.55 : 0,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.13), ingotMat);
      base.position.set(0, 0.08, 0);
      const bevel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.095), ingotMat);
      bevel.position.set(0, 0.13, 0);
      root.add(base, bevel);
      root.rotation.set(0.15, -0.3, 0.08);
      return root;
    }
    const chunkMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.85 });
    const veinMat = new THREE.MeshStandardMaterial({
      color: def.iconAccent,
      roughness: 0.45,
      metalness: itemId === ItemId.Sulfur ? 0.15 : 0.55,
      emissive: itemId === ItemId.Sulfur ? 0x713f12 : 0x000000,
      emissiveIntensity: itemId === ItemId.Sulfur ? 0.25 : 0,
    });
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), chunkMat);
    chunk.position.set(0, 0.11, 0);
    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.13), veinMat);
    vein.position.set(0.02, 0.12, -0.02);
    vein.rotation.set(0.4, 0.6, 0.2);
    root.add(chunk, vein);
    return root;
  }

  if (itemId === ItemId.Workbench || itemId === ItemId.Furnace || itemId === ItemId.ImprovedFurnace || itemId === ItemId.SmithingTable || itemId === ItemId.Grinder) {
    const sideTile =
      itemId === ItemId.Workbench
        ? TileId.WorkbenchSide
        : itemId === ItemId.Furnace
        ? TileId.FurnaceFront
        : itemId === ItemId.ImprovedFurnace
        ? TileId.ImprovedFurnaceFront
        : itemId === ItemId.SmithingTable
        ? TileId.SmithingSide
        : TileId.GrinderSide;
    const topTile =
      itemId === ItemId.Workbench
        ? TileId.WorkbenchTop
        : itemId === ItemId.Furnace
        ? TileId.FurnaceSide
        : itemId === ItemId.ImprovedFurnace
        ? TileId.BrickWall
        : itemId === ItemId.SmithingTable
        ? TileId.SmithingTop
        : TileId.GrinderTop;
    const mainMat = new THREE.MeshStandardMaterial({
      map: getPixelTileTexture(sideTile),
      color: 0xffffff,
      roughness: 0.78,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      map: getPixelTileTexture(topTile),
      color: 0xffffff,
      roughness: 0.65,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), mainMat);
    body.position.set(0, 0.11, 0);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.04, 0.255), accentMat);
    topCap.position.set(0, 0.23, 0);
    const detail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.03), accentMat);
    detail.position.set(0, 0.09, -0.125);
    root.add(body, topCap, detail);
    root.rotation.set(0.1, -0.25, 0.05);
    return root;
  }

  if (itemId === ItemId.Sign) {
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xc29258, roughness: 0.8 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4723, roughness: 0.85 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), postMat);
    post.position.set(0, 0.08, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.04), boardMat);
    board.position.set(0, 0.24, 0);
    root.add(post, board);
    root.rotation.set(0.08, -0.24, 0.04);
    return root;
  }

  if (itemId === ItemId.Cutter) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.5 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.2 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.05), bodyMat);
    grip.position.set(0, 0.1, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.08), bladeMat);
    blade.position.set(0, 0.25, -0.02);
    root.add(grip, blade);
    root.rotation.set(0.28, -0.2, 0.1);
    return root;
  }

  if (itemId === ItemId.Book) {
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.28), coverMat);
    cover.position.set(0, 0.1, 0);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.036, 0.25), pageMat);
    pages.position.set(0.01, 0.1, 0);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.06), goldMat);
    clasp.position.set(0.11, 0.1, 0);
    root.add(cover, pages, clasp);
    root.rotation.set(0.35, -0.25, 0.12);
    return root;
  }

  if (itemId === ItemId.InkFlask) {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.52,
      roughness: 0.15,
    });
    const inkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.25 });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0x785027, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), glassMat);
    body.position.set(0, 0.12, 0);
    const liquid = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), inkMat);
    liquid.position.set(0, 0.105, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), glassMat);
    neck.position.set(0, 0.24, 0);
    const cork = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), corkMat);
    cork.position.set(0, 0.28, 0);
    root.add(body, liquid, neck, cork);
    return root;
  }

  if (itemId === ItemId.Bandage || itemId === ItemId.HealingSalve) {
    const mainMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.72 });
    const accMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.55 });
    if (itemId === ItemId.Bandage) {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), mainMat);
      roll.rotation.z = Math.PI * 0.5;
      roll.position.set(0, 0.11, 0);
      const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.02), accMat);
      crossA.position.set(0, 0.11, -0.08);
      const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.02), accMat);
      crossB.position.set(0, 0.11, -0.08);
      root.add(roll, crossA, crossB);
    } else {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.13, 12), mainMat);
      jar.position.set(0, 0.11, 0);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 12), accMat);
      lid.position.set(0, 0.19, 0);
      root.add(jar, lid);
    }
    return root;
  }

  if (
    itemId === ItemId.AnglerLantern ||
    itemId === ItemId.Aquamarine ||
    itemId === ItemId.DeathAmethyst ||
    itemId === ItemId.GluttonyEmerald ||
    itemId === ItemId.SeaSapphire
  ) {
    const gemMat = new THREE.MeshStandardMaterial({
      color: def.iconColor,
      emissive: def.iconAccent,
      emissiveIntensity: itemId === ItemId.AnglerLantern ? 1.5 : 0.78,
      roughness: 0.2,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gemMat);
    gem.position.set(0, 0.14, 0);
    root.add(gem);
    return root;
  }

  if (itemId === ItemId.SeaEarrings) {
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.72,
      roughness: 0.24,
    });
    const sapphireMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75,
      roughness: 0.18,
    });
    for (const side of [-1, 1]) {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 6, 12, Math.PI * 1.3), silverMat);
      hook.position.set(side * 0.065, 0.21, 0);
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), sapphireMat);
      drop.position.set(side * 0.065, 0.115, 0);
      drop.scale.set(0.85, 1.35, 0.75);
      root.add(hook, drop);
    }
    return root;
  }

  if (itemId === ItemId.Pearl) {
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfefefe,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.18,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), pearlMat);
    orb.position.set(0, 0.13, 0);
    root.add(orb);
    return root;
  }

  if (itemId === ItemId.ClamShell) {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xe2d4e0, roughness: 0.58 });
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xa892a8, roughness: 0.65 });
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.045, 7), shellMat);
    valve.rotation.x = Math.PI * 0.35;
    valve.position.set(0, 0.12, 0);
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.06), ridgeMat);
    hinge.position.set(0, 0.06, 0.04);
    root.add(valve, hinge);
    return root;
  }

  if (itemId === ItemId.OctopusTentacle) {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x3b2d5e, roughness: 0.68 });
    const suckerMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.52 });
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.16, 8), skinMat);
    seg1.position.set(-0.02, 0.08, 0);
    seg1.rotation.z = -0.25;
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.15, 8), skinMat);
    seg2.position.set(0.03, 0.21, 0);
    seg2.rotation.z = 0.45;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 7), skinMat);
    tip.position.set(-0.01, 0.32, 0);
    tip.rotation.z = 0.85;
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.015, 6), suckerMat);
      s.position.set(-0.01 + i * 0.012, 0.06 + i * 0.055, 0.045);
      s.rotation.x = Math.PI / 2;
      root.add(s);
    }
    root.add(seg1, seg2, tip);
    return root;
  }

  if (itemId === ItemId.OctopusEye) {
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), scleraMat);
    orb.position.set(0, 0.13, 0);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), irisMat);
    iris.position.set(0, 0.13, 0.042);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.025, 0.02), pupilMat);
    pupil.position.set(0, 0.13, 0.105);
    root.add(orb, iris, pupil);
    return root;
  }

  if (
    itemId === ItemId.CoralPink ||
    itemId === ItemId.CoralCyan ||
    itemId === ItemId.CoralYellow ||
    itemId === ItemId.CoralPurple ||
    itemId === ItemId.CoralOrange
  ) {
    const cMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.72 });
    const hiMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.65 });
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), cMat);
    trunk.position.set(0, 0.1, 0);
    const brL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.045), hiMat);
    brL.position.set(-0.055, 0.17, 0.01);
    brL.rotation.z = 0.4;
    const brR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.15, 0.045), cMat);
    brR.position.set(0.055, 0.18, -0.01);
    brR.rotation.z = -0.35;
    root.add(trunk, brL, brR);
    root.rotation.set(0.08, -0.2, 0.04);
    return root;
  }

  if (itemId === ItemId.OctopusEgg) {
    const eggMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const spotMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), eggMat);
    body.scale.set(0.92, 1.35, 0.92);
    body.position.set(0, 0.14, 0);
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.03), spotMat);
    spot.position.set(0.05, 0.15, 0.085);
    root.add(body, spot);
    return root;
  }

  if (itemId === ItemId.Shield || itemId === ItemId.ReinforcedShield) {
    const isReinf = itemId === ItemId.ReinforcedShield;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isReinf ? 0xcbd5e1 : 0x8b5a2b,
      roughness: isReinf ? 0.32 : 0.78,
      metalness: isReinf ? 0.72 : 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isReinf ? 0xd8b4fe : 0x57534e,
      roughness: isReinf ? 0.35 : 0.65,
      metalness: isReinf ? 0.5 : 0.35,
    });
    const bossMat = new THREE.MeshStandardMaterial({
      color: isReinf ? 0xfacc15 : 0x94a3b8,
      roughness: 0.3,
      metalness: 0.75,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.045), bodyMat);
    board.position.set(0, 0.14, 0);
    const rimV = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.055), trimMat);
    rimV.position.set(0, 0.3, 0);
    const rimB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), trimMat);
    rimB.position.set(0, -0.04, 0);
    const boss = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.03), bossMat);
    boss.position.set(0, 0.14, 0.03);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), trimMat);
    grip.position.set(0, 0.14, -0.04);
    root.add(board, rimV, rimB, boss, grip);
    return root;
  }

  if (itemId === ItemId.PearlNecklace) {
    const cordMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.7,
      roughness: 0.25,
    });
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.15,
    });
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 8, 18), cordMat);
    cord.position.set(0, 0.16, 0);
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI * 0.8 + (i / 4) * Math.PI * 0.6;
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(i === 2 ? 0.038 : 0.026, 10, 10),
        pearlMat,
      );
      p.position.set(Math.cos(ang) * 0.1, 0.16 + Math.sin(ang) * 0.1, 0);
      root.add(p);
    }
    root.add(cord);
    return root;
  }

  if (itemId === ItemId.BreathAmulet || itemId === ItemId.DeathBracelet || itemId === ItemId.ReinforcementRing) {
    const mat = new THREE.MeshStandardMaterial({
      color: def.iconColor,
      emissive: def.iconAccent,
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 16), mat);
    ring.position.set(0, 0.13, 0);
    const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mat);
    stone.position.set(0, 0.22, 0);
    root.add(ring, stone);
    return root;
  }

  if (itemId === ItemId.WheatSeeds) {
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.78 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xd9f99d, roughness: 0.72 });
    const offsets: [number, number, number][] = [
      [-0.045, 0.07, 0.02],
      [0.045, 0.09, -0.02],
      [0.0, 0.06, -0.05],
      [0.01, 0.1, 0.045],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy, oz] = offsets[i];
      const seed = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.028), i % 2 === 0 ? seedMat : tipMat);
      seed.position.set(ox, oy, oz);
      seed.rotation.set(0.3 * i, 0.5 * i, 0.25);
      root.add(seed);
    }
    return root;
  }

  if (itemId === ItemId.Wheat) {
    const stalkMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
    const headGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });
    for (let i = -1; i <= 1; i++) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.28, 0.026), stalkMat);
      stalk.position.set(i * 0.04, 0.12, Math.abs(i) * 0.015);
      stalk.rotation.z = i * 0.12;
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.15, 0.045), headGoldMat);
      ear.position.set(i * 0.055, 0.26, Math.abs(i) * 0.015);
      ear.rotation.z = i * 0.12;
      root.add(stalk, ear);
    }
    root.rotation.set(0.18, -0.25, 0.1);
    return root;
  }

  if (itemId === ItemId.Bread) {
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.78 });
    const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.16), crustMat);
    loaf.position.set(0, 0.09, 0);
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.13), topMat);
    dome.position.set(0, 0.155, 0);
    root.add(loaf, dome);
    root.rotation.set(0.12, -0.25, 0.08);
    return root;
  }

  if (itemId === ItemId.Scarecrow) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.88 });
    const headStrawMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.86 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), woodMat);
    post.position.set(0, 0.16, 0);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.045), woodMat);
    cross.position.set(0, 0.22, 0);
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.1), tunicMat);
    coat.position.set(0, 0.2, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), headStrawMat);
    head.position.set(0, 0.32, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.2), hatMat);
    brim.position.set(0, 0.37, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.11), hatMat);
    crown.position.set(0, 0.41, 0);
    root.add(post, cross, coat, head, brim, crown);
    root.rotation.set(0.08, -0.25, 0.04);
    return root;
  }

  if (itemId === ItemId.MinerHelmet) {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.55 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x38bdf8, emissiveIntensity: 1.5 });
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), shellMat);
    dome.position.set(0, 0.12, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), lampMat);
    lamp.position.set(0, 0.14, -0.13);
    root.add(dome, lamp);
    return root;
  }

  if (itemId === ItemId.TallGrass || itemId === ItemId.LongGrass) {
    const bladeMatA = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.85 });
    const bladeMatB = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.85 });
    const h = itemId === ItemId.LongGrass ? 0.34 : 0.22;
    const positions: [number, number, number, number][] = [
      [-0.05, 0, -0.02, 0.18],
      [0.05, 0, 0.03, -0.22],
      [0, 0, -0.05, 0.14],
      [-0.02, 0, 0.05, -0.15],
    ];
    positions.forEach(([x, y, z, tilt], i) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, h, 0.018),
        i % 2 === 0 ? bladeMatA : bladeMatB,
      );
      m.position.set(x, y + h * 0.5, z);
      m.rotation.z = tilt;
      m.rotation.x = tilt * 0.6;
      root.add(m);
    });
    return root;
  }

  if (itemId === ItemId.WildFlower) {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x367c2d, roughness: 0.85 });
    const petalMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.72 });
    const centerMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.65 });
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.2, 0.028), stemMat);
    stem.position.set(0, 0.1, 0);
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.075), centerMat);
    center.position.set(0, 0.21, 0);
    for (const [ox, oz] of [
      [0.06, 0],
      [-0.06, 0],
      [0, 0.06],
      [0, -0.06],
    ]) {
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 0.055), petalMat);
      petal.position.set(ox, 0.205, oz);
      root.add(petal);
    }
    root.add(stem, center);
    return root;
  }

  if (
    itemId === ItemId.InfectedOrchid ||
    itemId === ItemId.SporeLily ||
    itemId === ItemId.FrostBell ||
    itemId === ItemId.ArcticCotton ||
    itemId === ItemId.TaigaFireweed ||
    itemId === ItemId.BorealSnowdrop
  ) {
    const isInfected = itemId === ItemId.InfectedOrchid || itemId === ItemId.SporeLily;
    const stemHex =
      itemId === ItemId.InfectedOrchid
        ? 0x4c1d95
        : itemId === ItemId.SporeLily
        ? 0x3b0764
        : itemId === ItemId.FrostBell || itemId === ItemId.BorealSnowdrop
        ? 0x2b6e68
        : itemId === ItemId.ArcticCotton
        ? 0x526b5c
        : 0x2f6833;
    const stemMat = new THREE.MeshStandardMaterial({ color: stemHex, roughness: 0.85 });
    const mainMat = new THREE.MeshStandardMaterial({
      color: def.iconColor,
      roughness: isInfected ? 0.45 : 0.68,
      emissive: isInfected ? new THREE.Color(def.iconColor) : new THREE.Color(0x000000),
      emissiveIntensity: isInfected ? 0.55 : 0,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: def.iconAccent,
      roughness: isInfected ? 0.35 : 0.62,
      emissive: isInfected ? new THREE.Color(def.iconAccent) : new THREE.Color(0x000000),
      emissiveIntensity: isInfected ? 0.85 : 0,
    });

    if (itemId === ItemId.InfectedOrchid) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.21, 0.028), stemMat);
      stem.position.set(0, 0.105, 0);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), accentMat);
      core.position.set(0, 0.22, 0);
      root.add(stem, core);
      for (const [ox, oy, oz] of [
        [-0.06, 0.23, 0],
        [0.06, 0.23, 0],
        [0, 0.25, -0.05],
        [0, 0.18, 0.055],
      ]) {
        const petal = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.036), mainMat);
        petal.position.set(ox, oy, oz);
        root.add(petal);
      }
    } else if (itemId === ItemId.SporeLily) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.028), stemMat);
      stem.position.set(0, 0.095, 0);
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.11), mainMat);
      cup.position.set(0, 0.19, 0);
      const glowBud = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, 0.05), accentMat);
      glowBud.position.set(0, 0.235, 0);
      root.add(stem, cup, glowBud);
    } else if (itemId === ItemId.FrostBell) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.026), stemMat);
      stem.position.set(-0.015, 0.11, 0);
      stem.rotation.z = -0.18;
      const bell = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.08), mainMat);
      bell.position.set(0.03, 0.195, 0);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.025, 0.095), accentMat);
      rim.position.set(0.03, 0.16, 0);
      root.add(stem, bell, rim);
    } else if (itemId === ItemId.ArcticCotton) {
      const stemA = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.18, 0.024), stemMat);
      stemA.position.set(-0.03, 0.09, 0.01);
      stemA.rotation.z = 0.14;
      const stemB = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.024), stemMat);
      stemB.position.set(0.035, 0.11, -0.01);
      stemB.rotation.z = -0.12;
      const puffA = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.078), mainMat);
      puffA.position.set(-0.042, 0.19, 0.01);
      const puffB = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.085), accentMat);
      puffB.position.set(0.045, 0.23, -0.01);
      root.add(stemA, stemB, puffA, puffB);
    } else if (itemId === ItemId.TaigaFireweed) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.25, 0.028), stemMat);
      stem.position.set(0, 0.125, 0);
      root.add(stem);
      for (let i = 0; i < 4; i++) {
        const w = 0.082 - i * 0.012;
        const floret = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.038, w),
          i % 2 === 0 ? mainMat : accentMat,
        );
        floret.position.set(0, 0.15 + i * 0.036, 0);
        root.add(floret);
      }
    } else {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.2, 0.024), stemMat);
      stem.position.set(0, 0.1, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.048), accentMat);
      cap.position.set(0.02, 0.2, 0);
      const petalL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.062, 0.042), mainMat);
      petalL.position.set(0.005, 0.175, 0.02);
      petalL.rotation.z = 0.25;
      const petalR = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.062, 0.042), mainMat);
      petalR.position.set(0.035, 0.175, -0.02);
      petalR.rotation.z = -0.25;
      root.add(stem, cap, petalL, petalR);
    }
    return root;
  }

  if (itemId === ItemId.AloeBush) {
    const aloeMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.72 });
    const tipMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.72 });
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), aloeMat);
    center.position.set(0, 0.12, 0);
    root.add(center);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.2, 0.035),
        i % 2 === 0 ? aloeMat : tipMat,
      );
      leaf.position.set(Math.cos(ang) * 0.07, 0.1, Math.sin(ang) * 0.07);
      leaf.rotation.z = -Math.cos(ang) * 0.45;
      leaf.rotation.x = Math.sin(ang) * 0.45;
      root.add(leaf);
    }
    return root;
  }

  if (itemId === ItemId.ThornyBush) {
    const branchMat = new THREE.MeshStandardMaterial({ color: 0x564433, roughness: 0.92 });
    const thornMat = new THREE.MeshStandardMaterial({ color: 0xa8967a, roughness: 0.75 });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const branch = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.032), branchMat);
      branch.position.set(Math.cos(ang) * 0.05, 0.12, Math.sin(ang) * 0.05);
      branch.rotation.z = -Math.cos(ang) * 0.42;
      branch.rotation.x = Math.sin(ang) * 0.42;
      root.add(branch);
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.07, 0.016), thornMat);
      spike.position.set(Math.cos(ang) * 0.09, 0.19, Math.sin(ang) * 0.09);
      spike.rotation.z = -Math.cos(ang) * 0.9;
      spike.rotation.x = Math.sin(ang) * 0.9;
      root.add(spike);
    }
    return root;
  }

  if (itemId === ItemId.ThornyBushSeeds) {
    const seedMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.85 });
    const tipMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.78 });
    for (const [ox, oy, oz] of [
      [-0.05, 0.04, 0.02],
      [0.04, 0.06, -0.04],
      [0.01, 0.03, 0.06],
    ]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.035), seedMat);
      s.position.set(ox, oy, oz);
      s.rotation.set(0.3, ox * 8, 0.25);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.02), tipMat);
      t.position.set(ox, oy + 0.035, oz);
      root.add(s, t);
    }
    return root;
  }

  if (itemId === ItemId.DryGrass) {
    const bladeMatA = new THREE.MeshStandardMaterial({ color: 0x8a7954, roughness: 0.92 });
    const bladeMatB = new THREE.MeshStandardMaterial({ color: 0xa49269, roughness: 0.9 });
    const positions: [number, number, number, number][] = [
      [-0.055, 0, -0.02, 0.22],
      [0.055, 0, 0.03, -0.26],
      [0, 0, -0.05, 0.16],
      [-0.02, 0, 0.05, -0.18],
    ];
    positions.forEach(([x, y, z, tilt], i) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.23, 0.016),
        i % 2 === 0 ? bladeMatA : bladeMatB,
      );
      m.position.set(x, y + 0.115, z);
      m.rotation.z = tilt;
      m.rotation.x = tilt * 0.7;
      root.add(m);
    });
    return root;
  }

  if (itemId === ItemId.BerryBush) {
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6e27, roughness: 0.86 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e4a19, roughness: 0.88 });
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.48 });
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.22), foliageMat);
    bush.position.set(0, 0.105, 0);
    const baseRim = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.075, 0.235), leafDarkMat);
    baseRim.position.set(0, 0.045, 0);
    root.add(bush, baseRim);
    for (const [bx, by, bz] of [
      [-0.07, 0.16, 0.11],
      [0.07, 0.12, -0.11],
      [0.11, 0.17, 0.04],
      [-0.11, 0.11, -0.04],
      [0.02, 0.2, 0.05],
    ]) {
      const berry = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), berryMat);
      berry.position.set(bx, by, bz);
      root.add(berry);
    }
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  if (itemId === ItemId.BlackberryBush) {
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x204d2a, roughness: 0.86 });
    const thornMat = new THREE.MeshStandardMaterial({ color: 0x6b5a42, roughness: 0.8 });
    const berryMat = new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.55 });
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.22), foliageMat);
    bush.position.set(0, 0.1, 0);
    root.add(bush);
    for (const [bx, by, bz] of [
      [-0.07, 0.16, 0.11],
      [0.07, 0.12, -0.11],
      [0.11, 0.17, 0.04],
      [-0.11, 0.11, -0.04],
    ]) {
      const berry = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), berryMat);
      berry.position.set(bx, by, bz);
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), thornMat);
      spike.position.set(bx * 0.9, by + 0.045, bz * 0.9);
      root.add(berry, spike);
    }
    return root;
  }

  if (itemId === ItemId.Ice || itemId === ItemId.FragileIce) {
    const isFragile = itemId === ItemId.FragileIce;
    const iceMat = new THREE.MeshStandardMaterial({
      color: isFragile ? 0xbae6fd : 0x7dd3fc,
      roughness: isFragile ? 0.24 : 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: isFragile ? 0.72 : 0.82,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: isFragile ? 0xe0f2fe : 0x38bdf8,
      roughness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.23, 0.23), iceMat);
    outer.position.set(0, 0.115, 0);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), coreMat);
    inner.position.set(0, 0.115, 0);
    root.add(outer, inner);
    if (isFragile) {
      const crackMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.018, 0.022), crackMat);
      crack.position.set(0, 0.14, 0.04);
      crack.rotation.z = 0.48;
      root.add(crack);
    }
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  if (itemId === ItemId.SnowLayer) {
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.8 });
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.24), snowMat);
    sheet.position.set(0, 0.04, 0);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.22), edgeMat);
    rim.position.set(0, 0.02, 0);
    root.add(sheet, rim);
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  if (itemId === ItemId.Biofuel) {
    const canMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.45, metalness: 0.4 });
    const glowFuelMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35, metalness: 0.3 });
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.2, 0.14), canMat);
    tank.position.set(0, 0.11, 0);
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.15), glowFuelMat);
    windowStrip.position.set(0, 0.11, 0);
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), capMat);
    nozzle.position.set(0, 0.23, 0);
    root.add(tank, windowStrip, nozzle);
    root.rotation.set(0.12, -0.22, 0.06);
    return root;
  }

  if (itemId === ItemId.TigerRug) {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.9 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 });
    const pelt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.24), furMat);
    pelt.position.set(0, 0.08, 0);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.18), bellyMat);
    belly.position.set(0, 0.082, 0);
    for (const sz of [-0.07, 0, 0.07]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.042, 0.025), stripeMat);
      s.position.set(0, 0.084, sz);
      root.add(s);
    }
    root.add(pelt, belly);
    root.rotation.set(0.22, -0.25, 0.08);
    return root;
  }

  if (itemId === ItemId.CookedSeaweed) {
    const crispMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.72 });
    const edgeHiMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.65 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.08), crispMat);
    s1.position.set(0, 0.08, -0.02);
    s1.rotation.y = 0.18;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.028, 0.08), edgeHiMat);
    s2.position.set(0.01, 0.105, 0.02);
    s2.rotation.y = -0.22;
    root.add(s1, s2);
    root.rotation.set(0.16, -0.22, 0.08);
    return root;
  }

  if (itemId === ItemId.Seaweed || itemId === ItemId.ThornySeaweed) {
    const baseMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.78 });
    const tipMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.72 });
    const stalkA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), baseMat);
    stalkA.position.set(-0.04, 0.12, 0.01);
    stalkA.rotation.z = 0.12;
    const stalkB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), tipMat);
    stalkB.position.set(0.02, 0.14, -0.02);
    stalkB.rotation.z = -0.09;
    const stalkC = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, 0.035), baseMat);
    stalkC.position.set(0.06, 0.1, 0.03);
    stalkC.rotation.x = 0.12;
    root.add(stalkA, stalkB, stalkC);
    root.rotation.set(0.06, -0.2, 0.04);
    return root;
  }

  if (itemId === ItemId.Dripstone) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: def.iconColor, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.16), stoneMat);
    base.position.set(0, 0.06, 0);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), stoneMat);
    mid.position.set(0, 0.16, 0);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.055), stoneMat);
    tip.position.set(0, 0.25, 0);
    root.add(base, mid, tip);
    root.rotation.set(0.08, -0.2, 0.04);
    return root;
  }

  if (itemId === ItemId.BedSkull) {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.18), boneMat);
    cranium.position.set(0, 0.12, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.14), boneMat);
    jaw.position.set(0, 0.04, 0.02);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eyeMat);
    eyeL.position.set(-0.042, 0.11, 0.092);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eyeMat);
    eyeR.position.set(0.042, 0.11, 0.092);
    root.add(cranium, jaw, eyeL, eyeR);
    root.rotation.set(0.06, -0.22, 0.04);
    return root;
  }

  if (itemId === ItemId.PineLog) {
    const barkMat = new THREE.MeshStandardMaterial({
      map: getPixelTileTexture(TileId.PineWoodSide),
      color: 0xffffff,
      roughness: 0.88,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      map: getPixelTileTexture(TileId.PineWoodTop),
      color: 0xffffff,
      roughness: 0.78,
    });
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.24, 0.21), barkMat);
    trunk.position.set(0, 0.12, 0);
    const topRing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.246, 0.16), ringMat);
    topRing.position.set(0, 0.12, 0);
    root.add(trunk, topRing);
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  if (itemId === ItemId.Leaves || itemId === ItemId.PineLeaves) {
    const isPine = itemId === ItemId.PineLeaves;
    const tileTex = getPixelTileTexture(isPine ? TileId.PineLeaves : TileId.Leaves);
    const leafDark = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xdddddd, roughness: 0.88 });
    const leafMid = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xffffff, roughness: 0.85 });
    const leafHi = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xffffff, roughness: 0.82 });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.21, 0.21), leafDark);
    core.position.set(0, 0.11, 0);
    const tuftA = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.16), leafMid);
    tuftA.position.set(0, 0.13, 0);
    const tuftB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.23), leafHi);
    tuftB.position.set(0, 0.15, 0);
    root.add(core, tuftA, tuftB);
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  if (
    itemId === ItemId.CoalOreBlock ||
    itemId === ItemId.IronOreBlock ||
    itemId === ItemId.SulfurOreBlock
  ) {
    const oreTile =
      itemId === ItemId.CoalOreBlock
        ? TileId.CoalOre
        : itemId === ItemId.IronOreBlock
        ? TileId.IronOre
        : TileId.SulfurOre;
    const rockMat = new THREE.MeshStandardMaterial({
      map: getPixelTileTexture(oreTile),
      color: 0xffffff,
      roughness: 0.88,
    });
    const veinMat = new THREE.MeshStandardMaterial({ color: def.iconAccent, roughness: 0.55 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), rockMat);
    block.position.set(0, 0.11, 0);
    root.add(block);
    const specks: [number, number, number][] = [
      [0.06, 0.14, 0.105],
      [-0.06, 0.08, -0.105],
      [0.105, 0.15, -0.04],
      [-0.105, 0.09, 0.05],
      [0.04, 0.215, 0.03],
    ];
    for (const [sx, sy, sz] of specks) {
      const nugget = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), veinMat);
      nugget.position.set(sx, sy, sz);
      root.add(nugget);
    }
    root.rotation.set(0.08, -0.22, 0.04);
    return root;
  }

  // Detailed multi-layered voxel block/material shape with crisp block atlas pixel textures when placeable
  const sideTex =
    def.placeBlock !== undefined
      ? getPixelTileTexture(getBlockTile(def.placeBlock, 'side'))
      : undefined;
  const topTex =
    def.placeBlock !== undefined
      ? getPixelTileTexture(getBlockTile(def.placeBlock, 'top'))
      : undefined;
  const isGlass = def.placeBlock === BlockId.Glass || itemId === ItemId.Glass;
  const coreMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    color: sideTex ? 0xffffff : def.iconColor,
    roughness: isGlass ? 0.12 : 0.78,
    metalness: isGlass ? 0.15 : 0.05,
    transparent: isGlass,
    opacity: isGlass ? 0.55 : 1.0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    map: topTex,
    color: topTex ? 0xffffff : def.iconAccent,
    roughness: 0.84,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), coreMat);
  box.position.set(0, 0.09, 0);
  const topLayer = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.055, 0.228), accentMat);
  topLayer.position.set(0, 0.195, 0);
  const innerInset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.236, 0.14), coreMat);
  innerInset.position.set(0, 0.115, 0);
  root.add(box, topLayer, innerInset);
  root.rotation.set(0.08, -0.22, 0.04);
  return root;
}
