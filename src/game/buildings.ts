import * as THREE from 'three';
import {
  BuildingKind,
  BuildingTier,
  PlacedBuildingInfo,
  PlacedBuildingTorchInfo,
  PlacedC4Info,
} from './types';
import { soundEngine } from './audio';

export function getBuildingMaxHp(tier: BuildingTier): number {
  if (tier === 'wood') return 80;
  if (tier === 'metal') return 290;
  return 150;
}

export interface PlacedBuilding extends PlacedBuildingInfo {
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  doorLeaf?: THREE.Group;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
}

export interface PlacedBuildingTorch extends PlacedBuildingTorchInfo {
  mesh: THREE.Group;
  flamePivot: THREE.Group;
  lightPos: THREE.Vector3;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
}

export interface PlacedC4 extends PlacedC4Info {
  mesh: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  worldLightPos: THREE.Vector3;
  blinkOn: boolean;
  beepTimer: number;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
}

const WALL_H = 2.4;
const FOUND_H = 0.4;
const SLOPED_ROOF_H = 2.0;
const SLOPED_EAVE_H = 0.14;

function buildWedgeGeometry(
  triangles: { a: [number, number, number]; b: [number, number, number]; c: [number, number, number] }[],
): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();
  const ref = new THREE.Vector3();
  const uAxis = new THREE.Vector3();
  const vAxis = new THREE.Vector3();

  for (const tri of triangles) {
    pA.set(tri.a[0], tri.a[1], tri.a[2]);
    pB.set(tri.b[0], tri.b[1], tri.b[2]);
    pC.set(tri.c[0], tri.c[1], tri.c[2]);
    ab.subVectors(pB, pA);
    ac.subVectors(pC, pA);
    n.crossVectors(ab, ac).normalize();

    pos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, pC.x, pC.y, pC.z);
    norm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);

    if (Math.abs(n.y) > 0.92) {
      ref.set(0, 0, 1);
    } else {
      ref.set(0, 1, 0);
    }
    uAxis.crossVectors(ref, n).normalize();
    vAxis.crossVectors(n, uAxis).normalize();

    uv.push(
      pA.dot(uAxis) * 0.5 + 0.5,
      pA.dot(vAxis) * 0.5 + 0.5,
      pB.dot(uAxis) * 0.5 + 0.5,
      pB.dot(vAxis) * 0.5 + 0.5,
      pC.dot(uAxis) * 0.5 + 0.5,
      pC.dot(vAxis) * 0.5 + 0.5,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

function makeWorldBoxGeometry(w: number, h: number, d: number, tileMeters = 2.0): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face order: +X(d,h), -X(d,h), +Y(w,d), -Y(w,d), +Z(w,h), -Z(w,h)
  const faceScales: [number, number][] = [
    [d / tileMeters, h / tileMeters],
    [d / tileMeters, h / tileMeters],
    [w / tileMeters, d / tileMeters],
    [w / tileMeters, d / tileMeters],
    [w / tileMeters, h / tileMeters],
    [w / tileMeters, h / tileMeters],
  ];
  for (let f = 0; f < 6; f++) {
    const [sx, sy] = faceScales[f];
    for (let v = 0; v < 4; v++) {
      const idx = f * 4 + v;
      uvAttr.setXY(idx, uvAttr.getX(idx) * sx, uvAttr.getY(idx) * sy);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

function createSlopedRoofGeometry(): THREE.BufferGeometry {
  const e = SLOPED_EAVE_H;
  const h = SLOPED_ROOF_H;
  const Bfl: [number, number, number] = [-1, 0, 1];
  const Bfr: [number, number, number] = [1, 0, 1];
  const Bbr: [number, number, number] = [1, 0, -1];
  const Bbl: [number, number, number] = [-1, 0, -1];
  const Efl: [number, number, number] = [-1, e, 1];
  const Efr: [number, number, number] = [1, e, 1];
  const Tbr: [number, number, number] = [1, h, -1];
  const Tbl: [number, number, number] = [-1, h, -1];

  const quad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
  ) => [
    { a: p0, b: p1, c: p2 },
    { a: p0, b: p2, c: p3 },
  ];

  return buildWedgeGeometry([
    ...quad(Bbl, Bbr, Bfr, Bfl),
    ...quad(Efl, Efr, Tbr, Tbl),
    ...quad(Bbr, Bbl, Tbl, Tbr),
    ...quad(Bfl, Bfr, Efr, Efl),
    ...quad(Bbl, Bfl, Efl, Tbl),
    ...quad(Bfr, Bbr, Tbr, Efr),
  ]);
}

function createSlopedRoofCornerGeometry(): THREE.BufferGeometry {
  const e = SLOPED_EAVE_H;
  const h = SLOPED_ROOF_H;
  const Bfl: [number, number, number] = [-1, 0, 1];
  const Bfr: [number, number, number] = [1, 0, 1];
  const Bbr: [number, number, number] = [1, 0, -1];
  const Bbl: [number, number, number] = [-1, 0, -1];
  const Efl: [number, number, number] = [-1, e, 1];
  const Efr: [number, number, number] = [1, e, 1];
  const Ebr: [number, number, number] = [1, e, -1];
  const T: [number, number, number] = [-1, h, -1];

  const quad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
  ) => [
    { a: p0, b: p1, c: p2 },
    { a: p0, b: p2, c: p3 },
  ];

  return buildWedgeGeometry([
    ...quad(Bbl, Bbr, Bfr, Bfl),
    { a: T, b: Efl, c: Efr },
    { a: T, b: Efr, c: Ebr },
    ...quad(Bbr, Bbl, T, Ebr),
    ...quad(Bbl, Bfl, Efl, T),
    ...quad(Bfl, Bfr, Efr, Efl),
    ...quad(Bfr, Bbr, Ebr, Efr),
  ]);
}

function finalizeBuildingTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function createWoodBuildingTexture(isRoof = false): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (isRoof) {
    // Staggered cedar roof shingles
    ctx.fillStyle = '#6c4827';
    ctx.fillRect(0, 0, 128, 128);
    const rows = 8;
    const rh = 128 / rows;
    const cols = 4;
    const cw = 128 / cols;
    const tones = ['#946335', '#87582e', '#9e6b3b', '#7d5129'];
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        ctx.fillStyle = tones[(r * 5 + Math.abs(col) * 3) % tones.length];
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        // Shingle grain
        ctx.fillStyle = 'rgba(255,220,175,0.14)';
        ctx.fillRect(x + 2, y + 2, cw - 4, 2);
        ctx.fillStyle = 'rgba(28,14,4,0.38)';
        ctx.fillRect(x, y + rh - 2, cw, 2);
        ctx.fillRect(x + cw - 2, y, 2, rh);
      }
    }
    return finalizeBuildingTexture(c);
  }

  // Timber planks with wood grain, bevels, knots & iron nails
  ctx.fillStyle = '#704a26';
  ctx.fillRect(0, 0, 128, 128);
  const plankCount = 4;
  const ph = 128 / plankCount;
  const plankBase = ['#b47f47', '#a9743f', '#be8a50', '#9f6c39'];
  for (let p = 0; p < plankCount; p++) {
    const py = p * ph;
    ctx.fillStyle = plankBase[p % plankBase.length];
    ctx.fillRect(0, py + 1, 128, ph - 2);
    // Horizontal grain bands
    for (let gy = 2; gy < ph - 2; gy += 2) {
      const shade = seededNoise(p, gy, 11);
      ctx.fillStyle = shade > 0.55 ? 'rgba(65,38,14,0.18)' : 'rgba(255,228,184,0.12)';
      ctx.fillRect(0, py + gy, 128, 1);
    }
    // Top highlight & bottom groove
    ctx.fillStyle = 'rgba(255,232,194,0.24)';
    ctx.fillRect(0, py + 1, 128, 2);
    ctx.fillStyle = '#4f3116';
    ctx.fillRect(0, py + ph - 2, 128, 2);
    // Staggered vertical plank joint + nails
    const jointX = ((p * 47 + 28) % 96) + 16;
    ctx.fillRect(jointX, py, 2, ph);
    ctx.fillStyle = '#332924';
    ctx.fillRect(jointX - 5, py + 6, 3, 3);
    ctx.fillRect(jointX - 5, py + ph - 9, 3, 3);
    ctx.fillRect(jointX + 4, py + 6, 3, 3);
    ctx.fillRect(jointX + 4, py + ph - 9, 3, 3);
  }
  return finalizeBuildingTexture(c);
}

function createConcreteBuildingTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(128, 128);
  const data = img.data;
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const n = seededNoise(x, y, 23);
      let r = 156;
      let g = 163;
      let b = 175;
      if (n > 0.72) {
        r = 167;
        g = 173;
        b = 184;
      } else if (n < 0.25) {
        r = 141;
        g = 148;
        b = 161;
      }
      for (let dy = 0; dy < 2; dy++) {
        const row = (y + dy) * 128;
        for (let dx = 0; dx < 2; dx++) {
          const p = (row + x + dx) * 4;
          data[p] = r;
          data[p + 1] = g;
          data[p + 2] = b;
          data[p + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  // Slab joints & form tie holes
  ctx.fillStyle = 'rgba(51,65,85,0.45)';
  ctx.fillRect(0, 63, 128, 2);
  ctx.fillRect(63, 0, 2, 64);
  ctx.fillRect(126, 64, 2, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 65, 128, 1);
  for (const [hx, hy] of [
    [10, 10], [54, 10], [10, 54], [54, 54],
    [74, 10], [118, 10], [74, 54], [118, 54],
    [10, 74], [118, 74], [10, 118], [118, 118],
  ]) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(hx, hy, 3, 3);
  }
  return finalizeBuildingTexture(c);
}

function createStoneBuildingTexture(isRoof = false): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4b5058'; // dark mortar
  ctx.fillRect(0, 0, 128, 128);
  const rows = isRoof ? 6 : 4;
  const rh = 128 / rows;
  const shades = ['#7c828b', '#70767f', '#878d96', '#676c75'];
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const cols = isRoof ? 4 : 3;
    const cw = 128 / cols;
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      ctx.fillStyle = shades[(r * 3 + Math.abs(col) * 2) % shades.length];
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      // Stone bevel & chiseling
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(x + 2, y + 2, cw - 4, 2);
      ctx.fillRect(x + 2, y + 2, 2, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, y + rh - 4, cw - 4, 2);
      for (let s = 0; s < 4; s++) {
        const sx = x + 6 + Math.floor(seededNoise(r * 7 + col, s, 41) * Math.max(4, cw - 12));
        const sy = y + 5 + Math.floor(seededNoise(col * 5 + r, s, 43) * Math.max(4, rh - 10));
        ctx.fillStyle = s % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.1)';
        ctx.fillRect(sx, sy, 3, 2);
      }
    }
  }
  return finalizeBuildingTexture(c);
}

function createBrickBuildingTexture(isRoof = false): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (isRoof) {
    // Classic overlapping clay roof tiles (черепица)
    ctx.fillStyle = '#5c2017';
    ctx.fillRect(0, 0, 128, 128);
    const rows = 8;
    const cols = 6;
    const rh = 128 / rows;
    const cw = 128 / cols;
    const tileTones = ['#b94734', '#aa3f2d', '#c7523d', '#9e3827'];
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        ctx.fillStyle = tileTones[(r * 5 + Math.abs(col)) % tileTones.length];
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        // Curved tile ridge highlight + deep shadow lip
        ctx.fillStyle = 'rgba(255,205,170,0.22)';
        ctx.fillRect(x + 3, y + 2, cw - 8, rh - 5);
        ctx.fillStyle = 'rgba(40,10,6,0.45)';
        ctx.fillRect(x, y + rh - 3, cw, 3);
        ctx.fillRect(x + cw - 2, y, 2, rh);
      }
    }
    return finalizeBuildingTexture(c);
  }

  ctx.fillStyle = '#c5beb4'; // mortar
  ctx.fillRect(0, 0, 128, 128);
  const shades = ['#9f3d2f', '#b44837', '#8f3528', '#a84132', '#be513f'];
  const rows = 8;
  const rh = 128 / rows;
  const cw = 32;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 5; col++) {
      const x = col * cw + offset;
      ctx.fillStyle = shades[(row * 3 + Math.abs(col) * 2) % shades.length];
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 3);
      ctx.fillStyle = 'rgba(255,215,195,0.16)';
      ctx.fillRect(x + 2, y + 2, cw - 4, 2);
      ctx.fillStyle = 'rgba(45,14,10,0.22)';
      ctx.fillRect(x + 2, y + rh - 3, cw - 4, 2);
    }
  }
  return finalizeBuildingTexture(c);
}

function createMetalBuildingTexture(isRoof = false): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isRoof ? '#64748b' : '#718096';
  ctx.fillRect(0, 0, 128, 128);

  if (isRoof) {
    // Standing-seam ribbed steel roof sheets
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 1, 0, 3, 128);
      ctx.fillStyle = 'rgba(15,23,42,0.34)';
      ctx.fillRect(x + 13, 0, 3, 128);
    }
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(0, 63, 128, 2);
    return finalizeBuildingTexture(c);
  }

  // Brushed steel plates with rivets & diagonal sheen
  for (let i = -128; i < 256; i += 24) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 10, 0);
    ctx.lineTo(i - 40, 128);
    ctx.lineTo(i - 50, 128);
    ctx.closePath();
    ctx.fill();
  }
  for (let py = 0; py < 128; py += 64) {
    for (let px = 0; px < 128; px += 64) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(px + 2, py + 2, 60, 2);
      ctx.fillRect(px + 2, py + 2, 2, 60);
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.fillRect(px, py + 62, 64, 2);
      ctx.fillRect(px + 62, py, 2, 64);
      // Corner rivets
      ctx.fillStyle = '#cbd5e1';
      for (const [rx, ry] of [[6, 6], [55, 6], [6, 55], [55, 55]]) {
        ctx.fillRect(px + rx, py + ry, 3, 3);
      }
    }
  }
  return finalizeBuildingTexture(c);
}

export class BuildingManager {
  public readonly container = new THREE.Group();
  public readonly pieces: PlacedBuilding[] = [];
  public readonly torches: PlacedBuildingTorch[] = [];
  public readonly c4Charges: PlacedC4[] = [];
  public readonly ghostGroup = new THREE.Group();

  private materials: Record<BuildingTier, THREE.Material>;
  private roofMaterials: Record<BuildingTier, THREE.Material>;
  private buildingTextures: THREE.CanvasTexture[] = [];
  private glassClearMat: THREE.MeshLambertMaterial;
  private glassTintedMat: THREE.MeshStandardMaterial;
  private ghostValidMat: THREE.MeshBasicMaterial;
  private ghostInvalidMat: THREE.MeshBasicMaterial;
  private ghostCurrentKind: BuildingKind | null = null;
  private ghostMesh: THREE.Mesh | null = null;
  private slopedRoofGeo = createSlopedRoofGeometry();
  private slopedCornerGeo = createSlopedRoofCornerGeometry();
  private torchWoodMat: THREE.MeshLambertMaterial;
  private torchBracketMat: THREE.MeshLambertMaterial;
  private torchFlameMat: THREE.MeshBasicMaterial;
  private torchCoreMat: THREE.MeshBasicMaterial;
  private torchStickGeo = new THREE.BoxGeometry(0.095, 0.50, 0.095);
  private torchBracketGeo = new THREE.BoxGeometry(0.14, 0.12, 0.07);
  private torchFlameGeo = new THREE.BoxGeometry(0.135, 0.18, 0.135);
  private torchCoreGeo = new THREE.BoxGeometry(0.08, 0.1, 0.08);
  private c4BodyMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.72, metalness: 0.25 });
  private c4StrapMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  private c4PadMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.4 });
  private c4PackGeo = new THREE.BoxGeometry(0.32, 0.22, 0.1);
  private c4StrapGeo = new THREE.BoxGeometry(0.04, 0.23, 0.11);
  private c4PadGeo = new THREE.BoxGeometry(0.11, 0.11, 0.025);
  private c4LedGeo = new THREE.BoxGeometry(0.05, 0.05, 0.032);
  private c4HaloGeo = new THREE.SphereGeometry(0.17, 10, 8);

  constructor() {
    const regTex = (t?: THREE.CanvasTexture) => {
      if (t) this.buildingTextures.push(t);
      return t;
    };

    this.materials = {
      wood: new THREE.MeshLambertMaterial({ map: regTex(createWoodBuildingTexture(false)), color: 0xffffff }),
      concrete: new THREE.MeshLambertMaterial({ map: regTex(createConcreteBuildingTexture()), color: 0xffffff }),
      stone: new THREE.MeshLambertMaterial({ map: regTex(createStoneBuildingTexture(false)), color: 0xffffff }),
      brick: new THREE.MeshLambertMaterial({ map: regTex(createBrickBuildingTexture(false)), color: 0xffffff }),
      metal: new THREE.MeshStandardMaterial({
        map: regTex(createMetalBuildingTexture(false)),
        color: 0xffffff,
        roughness: 0.36,
        metalness: 0.65,
      }),
    };

    this.roofMaterials = {
      wood: new THREE.MeshLambertMaterial({ map: regTex(createWoodBuildingTexture(true)), color: 0xffffff }),
      concrete: new THREE.MeshLambertMaterial({ map: regTex(createConcreteBuildingTexture()), color: 0xffffff }),
      stone: new THREE.MeshLambertMaterial({ map: regTex(createStoneBuildingTexture(true)), color: 0xffffff }),
      brick: new THREE.MeshLambertMaterial({ map: regTex(createBrickBuildingTexture(true)), color: 0xffffff }),
      metal: new THREE.MeshStandardMaterial({
        map: regTex(createMetalBuildingTexture(true)),
        color: 0xffffff,
        roughness: 0.34,
        metalness: 0.68,
      }),
    };

    this.glassClearMat = new THREE.MeshLambertMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
    });

    this.glassTintedMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.78,
    });

    this.ghostValidMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    this.ghostInvalidMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    this.torchWoodMat = new THREE.MeshLambertMaterial({ color: 0x785027 });
    this.torchBracketMat = new THREE.MeshLambertMaterial({ color: 0x3f3f46 });
    this.torchFlameMat = new THREE.MeshBasicMaterial({ color: 0xffa62b });
    this.torchCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff5bd });

    this.ghostGroup.visible = false;
    this.container.add(this.ghostGroup);
  }

  private disposePieceGroup(group: THREE.Object3D) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const g = obj.geometry;
        if (
          g !== this.slopedRoofGeo &&
          g !== this.slopedCornerGeo &&
          g !== this.torchStickGeo &&
          g !== this.torchBracketGeo &&
          g !== this.torchFlameGeo &&
          g !== this.torchCoreGeo &&
          g !== this.c4PackGeo &&
          g !== this.c4StrapGeo &&
          g !== this.c4PadGeo &&
          g !== this.c4LedGeo &&
          g !== this.c4HaloGeo
        ) {
          g.dispose();
        }
      }
    });
  }

  public hasFoundationAt(gx: number, gy: number, gz: number): boolean {
    return this.pieces.some(
      (p) => p.kind === 'foundation' && p.gx === gx && p.gy === gy && p.gz === gz,
    );
  }

  public findNearestFoundation(
    x: number,
    y: number,
    z: number,
  ): PlacedBuilding | null {
    let best: PlacedBuilding | null = null;
    let bestD = 5.0;
    for (const p of this.pieces) {
      if (p.kind !== 'foundation') continue;
      const cx = p.gx + 1;
      const cz = p.gz + 1;
      const d = Math.hypot(cx - x, cz - z) + Math.abs(p.gy - y) * 0.5;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private buildPieceMesh(
    kind: BuildingKind,
    tier: BuildingTier,
    isOpen: boolean,
  ): {
    group: THREE.Group;
    doorLeaf?: THREE.Group;
    localMin: THREE.Vector3;
    localMax: THREE.Vector3;
  } {
    const group = new THREE.Group();
    const mat = this.materials[tier];
    const roofMat = this.roofMaterials[tier];

    if (kind === 'foundation') {
      const m = new THREE.Mesh(makeWorldBoxGeometry(2, FOUND_H, 2), mat);
      m.position.set(0, FOUND_H / 2, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -1),
        localMax: new THREE.Vector3(1, FOUND_H, 1),
      };
    }

    if (kind === 'roof') {
      const m = new THREE.Mesh(makeWorldBoxGeometry(2, 0.28, 2), roofMat);
      m.position.set(0, 0.14, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -1),
        localMax: new THREE.Vector3(1, 0.28, 1),
      };
    }

    if (kind === 'sloped_roof') {
      const m = new THREE.Mesh(this.slopedRoofGeo, roofMat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -1),
        localMax: new THREE.Vector3(1, SLOPED_ROOF_H, 1),
      };
    }

    if (kind === 'sloped_roof_corner') {
      const m = new THREE.Mesh(this.slopedCornerGeo, roofMat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -1),
        localMax: new THREE.Vector3(1, SLOPED_ROOF_H, 1),
      };
    }

    if (kind === 'wall') {
      const m = new THREE.Mesh(makeWorldBoxGeometry(2, WALL_H, 0.22), mat);
      m.position.set(0, WALL_H / 2, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      group.add(m);
      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -0.11),
        localMax: new THREE.Vector3(1, WALL_H, 0.11),
      };
    }

    if (kind === 'window') {
      const bottom = new THREE.Mesh(makeWorldBoxGeometry(2, 0.85, 0.22), mat);
      bottom.position.set(0, 0.425, 0);
      const top = new THREE.Mesh(makeWorldBoxGeometry(2, 0.5, 0.22), mat);
      top.position.set(0, WALL_H - 0.25, 0);
      const left = new THREE.Mesh(makeWorldBoxGeometry(0.45, 1.05, 0.22), mat);
      left.position.set(-0.775, 1.375, 0);
      const right = new THREE.Mesh(makeWorldBoxGeometry(0.45, 1.05, 0.22), mat);
      right.position.set(0.775, 1.375, 0);

      const glassMat =
        tier === 'metal' ? this.glassTintedMat : this.glassClearMat;
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.05, 0.08),
        glassMat,
      );
      pane.position.set(0, 1.375, 0);
      pane.matrixAutoUpdate = false;
      pane.updateMatrix();

      [bottom, top, left, right].forEach((part) => {
        part.castShadow = true;
        part.receiveShadow = true;
        part.matrixAutoUpdate = false;
        part.updateMatrix();
        group.add(part);
      });
      group.add(pane);

      return {
        group,
        localMin: new THREE.Vector3(-1, 0, -0.11),
        localMax: new THREE.Vector3(1, WALL_H, 0.11),
      };
    }

    // Door (frame + hinged leaf)
    const leftPost = new THREE.Mesh(makeWorldBoxGeometry(0.42, WALL_H, 0.22), mat);
    leftPost.position.set(-0.79, WALL_H / 2, 0);
    const rightPost = new THREE.Mesh(makeWorldBoxGeometry(0.42, WALL_H, 0.22), mat);
    rightPost.position.set(0.79, WALL_H / 2, 0);
    const lintel = new THREE.Mesh(makeWorldBoxGeometry(1.16, 0.4, 0.22), mat);
    lintel.position.set(0, WALL_H - 0.2, 0);
    [leftPost, rightPost, lintel].forEach((part) => {
      part.castShadow = true;
      part.receiveShadow = true;
      part.matrixAutoUpdate = false;
      part.updateMatrix();
      group.add(part);
    });

    const doorLeaf = new THREE.Group();
    doorLeaf.position.set(-0.58, 0, 0);
    const leafMesh = new THREE.Mesh(
      makeWorldBoxGeometry(1.16, WALL_H - 0.4, 0.14),
      mat,
    );
    leafMesh.position.set(0.58, (WALL_H - 0.4) / 2, 0);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    leafMesh.matrixAutoUpdate = false;
    leafMesh.updateMatrix();
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.18, 0.2),
      this.materials.metal,
    );
    handle.position.set(1.0, 1.0, 0);
    handle.matrixAutoUpdate = false;
    handle.updateMatrix();
    doorLeaf.add(leafMesh, handle);
    doorLeaf.rotation.y = isOpen ? Math.PI * 0.48 : 0;
    group.add(doorLeaf);

    return {
      group,
      doorLeaf,
      localMin: new THREE.Vector3(-1, 0, -0.11),
      localMax: new THREE.Vector3(1, WALL_H, 0.11),
    };
  }

  public computePlacement(
    kind: BuildingKind,
    hitPoint: THREE.Vector3,
    playerYaw: number,
  ): {
    valid: boolean;
    gx: number;
    gy: number;
    gz: number;
    worldPos: THREE.Vector3;
    rotY: number;
  } {
    if (kind === 'foundation') {
      const gx = Math.floor(hitPoint.x / 2) * 2;
      const gz = Math.floor(hitPoint.z / 2) * 2;
      const gy = Math.round(hitPoint.y);
      const exists = this.hasFoundationAt(gx, gy, gz);
      return {
        valid: !exists,
        gx,
        gy,
        gz,
        worldPos: new THREE.Vector3(gx + 1, gy, gz + 1),
        rotY: 0,
      };
    }

    // Walls, Doors, Windows, Roofs MUST sit on an existing foundation!
    const found = this.findNearestFoundation(hitPoint.x, hitPoint.y, hitPoint.z);
    if (!found) {
      return {
        valid: false,
        gx: Math.floor(hitPoint.x / 2) * 2,
        gy: Math.round(hitPoint.y),
        gz: Math.floor(hitPoint.z / 2) * 2,
        worldPos: new THREE.Vector3(
          Math.floor(hitPoint.x / 2) * 2 + 1,
          Math.round(hitPoint.y),
          Math.floor(hitPoint.z / 2) * 2 + 1,
        ),
        rotY: 0,
      };
    }

    const baseY = found.gy + FOUND_H;

    if (kind === 'roof' || kind === 'sloped_roof' || kind === 'sloped_roof_corner') {
      const roofY = baseY + WALL_H;
      const occupied = this.pieces.some(
        (p) =>
          (p.kind === 'roof' || p.kind === 'sloped_roof' || p.kind === 'sloped_roof_corner') &&
          p.gx === found.gx &&
          p.gz === found.gz &&
          Math.abs(p.gy - roofY) < 0.2,
      );
      const snapRotY =
        kind === 'roof'
          ? 0
          : Math.round(playerYaw / (Math.PI / 2)) * (Math.PI / 2);
      return {
        valid: !occupied,
        gx: found.gx,
        gy: roofY,
        gz: found.gz,
        worldPos: new THREE.Vector3(found.gx + 1, roofY, found.gz + 1),
        rotY: snapRotY,
      };
    }

    // Wall / Door / Window snaps to closest edge of foundation
    const cx = found.gx + 1;
    const cz = found.gz + 1;
    const dx = hitPoint.x - cx;
    const dz = hitPoint.z - cz;
    let ox = 0;
    let oz = 0;
    let rotY = 0;

    if (Math.abs(dx) > Math.abs(dz)) {
      ox = dx > 0 ? 0.89 : -0.89;
      rotY = Math.PI / 2;
    } else {
      oz = dz > 0 ? 0.89 : -0.89;
      rotY = 0;
    }

    const wx = cx + ox;
    const wz = cz + oz;
    const occupied = this.pieces.some(
      (p) =>
        (p.kind === 'wall' || p.kind === 'door' || p.kind === 'window') &&
        Math.hypot(p.mesh.position.x - wx, p.mesh.position.z - wz) < 0.45 &&
        Math.abs(p.gy - baseY) < 0.3,
    );

    // unused param guard
    void playerYaw;

    return {
      valid: !occupied,
      gx: found.gx,
      gy: baseY,
      gz: found.gz,
      worldPos: new THREE.Vector3(wx, baseY, wz),
      rotY,
    };
  }

  public updateGhost(
    visible: boolean,
    kind: BuildingKind,
    hitPoint: THREE.Vector3 | null,
    playerYaw: number,
    canAfford: boolean,
  ) {
    if (!visible || !hitPoint) {
      this.ghostGroup.visible = false;
      return;
    }

    if (this.ghostCurrentKind !== kind || !this.ghostMesh) {
      this.disposePieceGroup(this.ghostGroup);
      this.ghostGroup.clear();
      this.ghostCurrentKind = kind;
      let geo: THREE.BufferGeometry;
      if (kind === 'foundation') geo = new THREE.BoxGeometry(2, FOUND_H, 2);
      else if (kind === 'roof') geo = new THREE.BoxGeometry(2, 0.28, 2);
      else if (kind === 'sloped_roof') geo = this.slopedRoofGeo;
      else if (kind === 'sloped_roof_corner') geo = this.slopedCornerGeo;
      else geo = new THREE.BoxGeometry(2, WALL_H, 0.22);

      this.ghostMesh = new THREE.Mesh(geo, this.ghostValidMat);
      this.ghostMesh.position.y =
        kind === 'foundation'
          ? FOUND_H / 2
          : kind === 'roof'
          ? 0.14
          : kind === 'sloped_roof' || kind === 'sloped_roof_corner'
          ? 0
          : WALL_H / 2;
      this.ghostGroup.add(this.ghostMesh);
    }

    const placement = this.computePlacement(kind, hitPoint, playerYaw);
    this.ghostGroup.visible = true;
    this.ghostGroup.position.copy(placement.worldPos);
    this.ghostGroup.rotation.y = placement.rotY;
    this.ghostMesh.material =
      placement.valid && canAfford ? this.ghostValidMat : this.ghostInvalidMat;
  }

  public placeBuilding(
    kind: BuildingKind,
    tier: BuildingTier,
    hitPoint: THREE.Vector3,
    playerYaw: number,
  ): PlacedBuilding | null {
    const placement = this.computePlacement(kind, hitPoint, playerYaw);
    if (!placement.valid) return null;

    const { group, doorLeaf, localMin, localMax } = this.buildPieceMesh(
      kind,
      tier,
      false,
    );
    group.position.copy(placement.worldPos);
    group.rotation.y = placement.rotY;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    this.container.add(group);

    const { boxMin, boxMax } = this.computeWorldBox(
      placement.worldPos,
      placement.rotY,
      localMin,
      localMax,
    );
    const maxHp = getBuildingMaxHp(tier);

    const piece: PlacedBuilding = {
      id: `bld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      tier,
      gx: placement.gx,
      gy: placement.gy,
      gz: placement.gz,
      rotY: placement.rotY,
      wx: placement.worldPos.x,
      wz: placement.worldPos.z,
      isOpen: false,
      hp: maxHp,
      maxHp,
      mesh: group,
      doorLeaf,
      boxMin,
      boxMax,
    };
    this.pieces.push(piece);
    return piece;
  }

  public upgradeBuilding(id: string, newTier: BuildingTier): boolean {
    const idx = this.pieces.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    const old = this.pieces[idx];
    const pos = old.mesh.position.clone();
    const rotY = old.rotY;
    this.container.remove(old.mesh);
    this.disposePieceGroup(old.mesh);

    const { group, doorLeaf, localMin, localMax } = this.buildPieceMesh(
      old.kind,
      newTier,
      Boolean(old.isOpen),
    );
    group.position.copy(pos);
    group.rotation.y = rotY;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    this.container.add(group);

    const { boxMin, boxMax } = this.computeWorldBox(pos, rotY, localMin, localMax);
    const maxHp = getBuildingMaxHp(newTier);
    this.pieces[idx] = {
      ...old,
      tier: newTier,
      hp: maxHp,
      maxHp,
      mesh: group,
      doorLeaf,
      boxMin,
      boxMax,
    };
    return true;
  }

  public getById(id: string): PlacedBuilding | undefined {
    return this.pieces.find((x) => x.id === id);
  }

  public toggleDoor(id: string): PlacedBuilding | undefined {
    const p = this.pieces.find((x) => x.id === id && x.kind === 'door');
    if (!p || !p.doorLeaf) return undefined;
    p.isOpen = !p.isOpen;
    p.doorLeaf.rotation.y = p.isOpen ? Math.PI * 0.48 : 0;
    return p;
  }

  public addRemoteBuilding(info: PlacedBuildingInfo): boolean {
    if (this.pieces.some((p) => p.id === info.id)) return false;
    const { group, doorLeaf, localMin, localMax } = this.buildPieceMesh(
      info.kind,
      info.tier,
      Boolean(info.isOpen),
    );
    const wx = typeof info.wx === 'number' ? info.wx : info.gx + 1;
    const wz = typeof info.wz === 'number' ? info.wz : info.gz + 1;
    const worldPos = new THREE.Vector3(wx, info.gy, wz);
    group.position.copy(worldPos);
    group.rotation.y = info.rotY;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    this.container.add(group);
    const { boxMin, boxMax } = this.computeWorldBox(worldPos, info.rotY, localMin, localMax);
    const maxHp = getBuildingMaxHp(info.tier);
    const hp =
      typeof info.hp === 'number' && Number.isFinite(info.hp)
        ? Math.max(1, Math.min(maxHp, info.hp))
        : maxHp;
    this.pieces.push({
      ...info,
      wx,
      wz,
      isOpen: Boolean(info.isOpen),
      hp,
      maxHp,
      mesh: group,
      doorLeaf,
      boxMin,
      boxMax,
    });
    return true;
  }

  public updateRemoteBuilding(info: PlacedBuildingInfo): void {
    const existing = this.pieces.find((p) => p.id === info.id);
    if (!existing) {
      this.addRemoteBuilding(info);
      return;
    }
    if (existing.tier !== info.tier) {
      this.upgradeBuilding(info.id, info.tier);
    }
    const updated = this.pieces.find((p) => p.id === info.id);
    if (!updated) return;
    if (updated.kind === 'door' && updated.doorLeaf) {
      const nextOpen = Boolean(info.isOpen);
      if (Boolean(updated.isOpen) !== nextOpen) {
        updated.isOpen = nextOpen;
        updated.doorLeaf.rotation.y = nextOpen ? Math.PI * 0.48 : 0;
      }
    }
    if (typeof info.hp === 'number' && Number.isFinite(info.hp)) {
      updated.hp = Math.max(1, Math.min(updated.maxHp, info.hp));
    }
  }

  public addRemoteBuildingTorch(info: PlacedBuildingTorchInfo): boolean {
    if (this.torches.some((t) => t.id === info.id)) return false;
    this.torches.push(this.createBuildingTorchEntry(info));
    return true;
  }

  private computeWorldBox(
    worldPos: THREE.Vector3,
    rotY: number,
    localMin: THREE.Vector3,
    localMax: THREE.Vector3,
  ): { boxMin: THREE.Vector3; boxMax: THREE.Vector3 } {
    const rotated = Math.abs(Math.sin(rotY)) > 0.5;
    const hx = rotated ? Math.max(Math.abs(localMin.z), Math.abs(localMax.z)) : Math.max(Math.abs(localMin.x), Math.abs(localMax.x));
    const hz = rotated ? Math.max(Math.abs(localMin.x), Math.abs(localMax.x)) : Math.max(Math.abs(localMin.z), Math.abs(localMax.z));
    return {
      boxMin: new THREE.Vector3(worldPos.x - hx, worldPos.y + localMin.y, worldPos.z - hz),
      boxMax: new THREE.Vector3(worldPos.x + hx, worldPos.y + localMax.y, worldPos.z + hz),
    };
  }

  public collidesPlayer(px: number, py: number, pz: number, hw = 0.28, height = 1.72): boolean {
    return this.collidesMob(px, py, pz, hw, height).blocked;
  }

  public collidesMob(
    px: number,
    py: number,
    pz: number,
    hw = 0.35,
    height = 1.72,
  ): { blocked: boolean; hitTallStructure: boolean } {
    const pMinX = px - hw;
    const pMaxX = px + hw;
    const pMinY = py;
    const pMaxY = py + height;
    const pMinZ = pz - hw;
    const pMaxZ = pz + hw;

    let blocked = false;
    let hitTallStructure = false;

    for (const b of this.pieces) {
      if (
        pMaxX <= b.boxMin.x ||
        pMinX >= b.boxMax.x ||
        pMaxY <= b.boxMin.y ||
        pMinY >= b.boxMax.y ||
        pMaxZ <= b.boxMin.z ||
        pMinZ >= b.boxMax.z
      ) {
        continue;
      }

      if (b.kind === 'door' && b.isOpen) {
        // Even when a door is open, its side posts (±0.58..±1.0) and upper lintel remain solid!
        const rotated = Math.abs(Math.sin(b.rotY)) > 0.5;
        const hitsLintel = pMaxY > b.boxMin.y + 2.0;
        let hitsPosts = false;
        if (rotated) {
          const cz = b.mesh.position.z;
          hitsPosts = pMinZ < cz - 0.56 || pMaxZ > cz + 0.56;
        } else {
          const cx = b.mesh.position.x;
          hitsPosts = pMinX < cx - 0.56 || pMaxX > cx + 0.56;
        }
        if (!hitsPosts && !hitsLintel) continue;
        return { blocked: true, hitTallStructure: true };
      }

      if (b.kind === 'sloped_roof' || b.kind === 'sloped_roof_corner') {
        const slopeTop = this.getSlopedSurfaceHeightAt(b, px, pz);
        if (slopeTop !== null && pMinY >= slopeTop - 0.35) continue;
        // Also allow walking onto low edge seamlessly
        if (slopeTop !== null && slopeTop - pMinY <= 0.55) continue;
      }

      blocked = true;
      if (b.kind !== 'foundation') {
        hitTallStructure = true;
        return { blocked: true, hitTallStructure: true };
      }
    }
    return { blocked, hitTallStructure };
  }

  private getSlopedSurfaceHeightAt(b: PlacedBuilding, px: number, pz: number): number | null {
    const cx = b.wx ?? b.gx + 1;
    const cz = b.wz ?? b.gz + 1;
    const dx = px - cx;
    const dz = pz - cz;
    const cos = Math.cos(-b.rotY);
    const sin = Math.sin(-b.rotY);
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    if (lx < -1.05 || lx > 1.05 || lz < -1.05 || lz > 1.05) return null;
    if (b.kind === 'sloped_roof') {
      const t = Math.max(0, Math.min(1, (1 - lz) * 0.5));
      return b.gy + SLOPED_EAVE_H + t * (SLOPED_ROOF_H - SLOPED_EAVE_H);
    }
    const u = Math.max(0, Math.min(1, (lx + 1) * 0.5));
    const v = Math.max(0, Math.min(1, (lz + 1) * 0.5));
    const t = 1 - Math.max(u, v);
    return b.gy + SLOPED_EAVE_H + t * (SLOPED_ROOF_H - SLOPED_EAVE_H);
  }

  public resolveMobPushOut(
    pos: THREE.Vector3,
    hw: number,
    height: number,
  ) {
    const pMinY = pos.y + 0.1;
    const pMaxY = pos.y + height;

    for (const b of this.pieces) {
      if (
        b.kind === 'foundation' ||
        b.kind === 'roof' ||
        b.kind === 'sloped_roof' ||
        b.kind === 'sloped_roof_corner'
      ) {
        continue;
      }
      if (b.kind === 'door' && b.isOpen) continue;

      const pMinX = pos.x - hw;
      const pMaxX = pos.x + hw;
      const pMinZ = pos.z - hw;
      const pMaxZ = pos.z + hw;

      if (
        pMaxX > b.boxMin.x &&
        pMinX < b.boxMax.x &&
        pMaxY > b.boxMin.y &&
        pMinY < b.boxMax.y &&
        pMaxZ > b.boxMin.z &&
        pMinZ < b.boxMax.z
      ) {
        const pushLeft = pMaxX - b.boxMin.x;
        const pushRight = b.boxMax.x - pMinX;
        const pushBack = pMaxZ - b.boxMin.z;
        const pushFwd = b.boxMax.z - pMinZ;

        const minXPen = pushLeft < pushRight ? -pushLeft : pushRight;
        const minZPen = pushBack < pushFwd ? -pushBack : pushFwd;

        if (Math.abs(minXPen) < Math.abs(minZPen)) {
          pos.x += minXPen + (minXPen > 0 ? 0.02 : -0.02);
        } else {
          pos.z += minZPen + (minZPen > 0 ? 0.02 : -0.02);
        }
      }
    }
  }

  public getFloorTopAt(px: number, py: number, pz: number, hw = 0.28): number | null {
    let highest: number | null = null;
    for (const b of this.pieces) {
      if (b.kind === 'sloped_roof' || b.kind === 'sloped_roof_corner') {
        if (
          px + hw > b.boxMin.x &&
          px - hw < b.boxMax.x &&
          pz + hw > b.boxMin.z &&
          pz - hw < b.boxMax.z
        ) {
          const topY = this.getSlopedSurfaceHeightAt(b, px, pz);
          if (topY !== null && py >= topY - 0.65 && py <= topY + 0.55) {
            if (highest === null || topY > highest) highest = topY;
          }
        }
        continue;
      }
      if (b.kind !== 'foundation' && b.kind !== 'roof') continue;
      if (
        px + hw > b.boxMin.x &&
        px - hw < b.boxMax.x &&
        pz + hw > b.boxMin.z &&
        pz - hw < b.boxMax.z &&
        py >= b.boxMax.y - 0.55 &&
        py <= b.boxMax.y + 0.35
      ) {
        if (highest === null || b.boxMax.y > highest) highest = b.boxMax.y;
      }
    }
    return highest;
  }

  public raycastBuilding(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 6.0,
  ): { piece: PlacedBuilding; distance: number; point: THREE.Vector3; normal: THREE.Vector3 } | null {
    let best: PlacedBuilding | null = null;
    let bestT = maxDist;
    const bestNormal = new THREE.Vector3();

    for (const b of this.pieces) {
      const t1 = (b.boxMin.x - origin.x) / (dir.x || 1e-8);
      const t2 = (b.boxMax.x - origin.x) / (dir.x || 1e-8);
      const t3 = (b.boxMin.y - origin.y) / (dir.y || 1e-8);
      const t4 = (b.boxMax.y - origin.y) / (dir.y || 1e-8);
      const t5 = (b.boxMin.z - origin.z) / (dir.z || 1e-8);
      const t6 = (b.boxMax.z - origin.z) / (dir.z || 1e-8);

      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);

      const tmin = Math.max(tminX, tminY, tminZ);
      const tmax = Math.min(tmaxX, tmaxY, tmaxZ);

      if (tmax >= 0 && tmin <= tmax && tmin < bestT && tmin >= 0) {
        bestT = tmin;
        best = b;
        bestNormal.set(0, 0, 0);
        if (tmin === tminX) bestNormal.x = dir.x > 0 ? -1 : 1;
        else if (tmin === tminY) bestNormal.y = dir.y > 0 ? -1 : 1;
        else bestNormal.z = dir.z > 0 ? -1 : 1;
      }
    }
    if (!best) return null;
    const point = origin.clone().addScaledVector(dir, bestT);
    return { piece: best, distance: bestT, point, normal: bestNormal };
  }

  private createBuildingTorchEntry(info: PlacedBuildingTorchInfo): PlacedBuildingTorch {
    const group = new THREE.Group();
    const isWall = Math.abs(info.ny) < 0.5;
    group.position.set(info.x, info.y, info.z);

    const yawHolder = new THREE.Group();
    const flamePivot = new THREE.Group();

    if (isWall) {
      yawHolder.rotation.y = Math.atan2(info.nx, info.nz);

      const bracket = new THREE.Mesh(this.torchBracketGeo, this.torchBracketMat);
      bracket.position.set(0, 0.03, 0.035);
      yawHolder.add(bracket);

      const tilt = 0.38;
      const stickPivot = new THREE.Group();
      stickPivot.position.set(0, 0.01, 0.075);
      stickPivot.rotation.x = tilt;

      const stick = new THREE.Mesh(this.torchStickGeo, this.torchWoodMat);
      stick.position.y = 0.24;
      stick.castShadow = false;
      stickPivot.add(stick);
      yawHolder.add(stickPivot);

      // Flame stays strictly upright in world +Y directly above the stick tip
      flamePivot.position.set(
        0,
        0.01 + Math.cos(tilt) * 0.485,
        0.075 + Math.sin(tilt) * 0.485,
      );
    } else {
      const stick = new THREE.Mesh(this.torchStickGeo, this.torchWoodMat);
      stick.position.y = 0.25;
      stick.castShadow = false;
      yawHolder.add(stick);
      flamePivot.position.set(0, 0.505, 0);
    }

    const flameOuter = new THREE.Mesh(this.torchFlameGeo, this.torchFlameMat);
    flameOuter.position.y = 0.07;
    const flameCore = new THREE.Mesh(this.torchCoreGeo, this.torchCoreMat);
    flameCore.position.y = 0.085;
    flamePivot.add(flameOuter, flameCore);
    yawHolder.add(flamePivot);

    group.add(yawHolder);
    this.container.add(group);

    // Compute world space flame light position
    group.updateMatrixWorld(true);
    const lightPos = new THREE.Vector3(0, 0.08, 0);
    flamePivot.localToWorld(lightPos);

    const minY = isWall ? info.y - 0.05 : info.y;
    const maxY = isWall ? info.y + 0.65 : info.y + 0.72;
    const cx = info.x + info.nx * (isWall ? 0.16 : 0);
    const cz = info.z + info.nz * (isWall ? 0.16 : 0);

    return {
      ...info,
      mesh: group,
      flamePivot,
      lightPos,
      boxMin: new THREE.Vector3(cx - 0.16, minY, cz - 0.16),
      boxMax: new THREE.Vector3(cx + 0.16, maxY, cz + 0.16),
    };
  }

  public placeBuildingTorch(
    point: THREE.Vector3,
    normal: THREE.Vector3,
  ): PlacedBuildingTorch | null {
    if (normal.y < -0.45) return null; // Not on ceilings
    const isWall = Math.abs(normal.y) < 0.5;
    const px = point.x + normal.x * (isWall ? 0.008 : 0);
    const py = isWall
      ? point.y
      : Math.round(point.y * 20) / 20;
    const pz = point.z + normal.z * (isWall ? 0.008 : 0);

    for (const t of this.torches) {
      if (
        Math.hypot(t.x - px, t.z - pz) < 0.42 &&
        Math.abs(t.y - py) < 0.55
      ) {
        return null;
      }
    }

    const entry = this.createBuildingTorchEntry({
      id: `btorch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: px,
      y: py,
      z: pz,
      nx: normal.x,
      ny: normal.y,
      nz: normal.z,
    });
    this.torches.push(entry);
    return entry;
  }

  public removeBuildingTorch(id: string): PlacedBuildingTorch | null {
    const idx = this.torches.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const [removed] = this.torches.splice(idx, 1);
    this.container.remove(removed.mesh);
    return removed;
  }

  public raycastBuildingTorch(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 6.0,
  ): { torch: PlacedBuildingTorch; distance: number; point: THREE.Vector3; normal: THREE.Vector3 } | null {
    let best: PlacedBuildingTorch | null = null;
    let bestT = maxDist;
    const bestNormal = new THREE.Vector3();

    for (const t of this.torches) {
      const t1 = (t.boxMin.x - origin.x) / (dir.x || 1e-8);
      const t2 = (t.boxMax.x - origin.x) / (dir.x || 1e-8);
      const t3 = (t.boxMin.y - origin.y) / (dir.y || 1e-8);
      const t4 = (t.boxMax.y - origin.y) / (dir.y || 1e-8);
      const t5 = (t.boxMin.z - origin.z) / (dir.z || 1e-8);
      const t6 = (t.boxMax.z - origin.z) / (dir.z || 1e-8);

      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);

      const tmin = Math.max(tminX, tminY, tminZ);
      const tmax = Math.min(tmaxX, tmaxY, tmaxZ);

      if (tmax >= 0 && tmin <= tmax && tmin < bestT && tmin >= 0) {
        bestT = tmin;
        best = t;
        bestNormal.set(0, 0, 0);
        if (tmin === tminX) bestNormal.x = dir.x > 0 ? -1 : 1;
        else if (tmin === tminY) bestNormal.y = dir.y > 0 ? -1 : 1;
        else bestNormal.z = dir.z > 0 ? -1 : 1;
      }
    }
    if (!best) return null;
    const point = origin.clone().addScaledVector(dir, bestT);
    return { torch: best, distance: bestT, point, normal: bestNormal };
  }

  public tickTorches(elapsed: number, playerPos: THREE.Vector3, _playerVel?: THREE.Vector3): void {
    if (this.torches.length === 0) return;
    for (const t of this.torches) {
      const distSq =
        (t.lightPos.x - playerPos.x) ** 2 +
        (t.lightPos.y - (playerPos.y + 0.9)) ** 2 +
        (t.lightPos.z - playerPos.z) ** 2;
      if (distSq > 900) continue;

      const phase = elapsed * 10.5 + t.x * 5.7 + t.z * 6.3;
      const flickerX = Math.sin(phase) * 0.055;
      const flickerZ = Math.cos(phase * 0.92) * 0.055;

      t.flamePivot.rotation.set(flickerX, 0, flickerZ);
      const pulse = 0.94 + Math.sin(elapsed * 14 + t.x * 7 + t.z * 6) * 0.13;
      t.flamePivot.scale.set(0.95 + (pulse - 1) * 0.35, pulse, 0.95 + (pulse - 1) * 0.35);
    }
  }

  public removeBuilding(
    id: string,
  ): { building: PlacedBuildingInfo; removedTorchCount: number } | null {
    const idx = this.pieces.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const [removed] = this.pieces.splice(idx, 1);
    this.container.remove(removed.mesh);
    this.disposePieceGroup(removed.mesh);

    let removedTorchCount = 0;
    for (let i = this.torches.length - 1; i >= 0; i--) {
      const t = this.torches[i];
      if (
        t.x >= removed.boxMin.x - 0.18 &&
        t.x <= removed.boxMax.x + 0.18 &&
        t.y >= removed.boxMin.y - 0.18 &&
        t.y <= removed.boxMax.y + 0.25 &&
        t.z >= removed.boxMin.z - 0.18 &&
        t.z <= removed.boxMax.z + 0.18
      ) {
        this.container.remove(t.mesh);
        this.torches.splice(i, 1);
        removedTorchCount++;
      }
    }

    for (let i = this.c4Charges.length - 1; i >= 0; i--) {
      const c4 = this.c4Charges[i];
      if (
        c4.buildingId === id ||
        (c4.x >= removed.boxMin.x - 0.2 &&
          c4.x <= removed.boxMax.x + 0.2 &&
          c4.y >= removed.boxMin.y - 0.2 &&
          c4.y <= removed.boxMax.y + 0.2 &&
          c4.z >= removed.boxMin.z - 0.2 &&
          c4.z <= removed.boxMax.z + 0.2)
      ) {
        this.container.remove(c4.mesh);
        c4.ledMat.dispose();
        c4.haloMat.dispose();
        this.c4Charges.splice(i, 1);
      }
    }

    return {
      building: {
        id: removed.id,
        kind: removed.kind,
        tier: removed.tier,
        gx: removed.gx,
        gy: removed.gy,
        gz: removed.gz,
        rotY: removed.rotY,
        wx: removed.mesh.position.x,
        wz: removed.mesh.position.z,
        isOpen: Boolean(removed.isOpen),
        hp: removed.hp,
        maxHp: removed.maxHp,
      },
      removedTorchCount,
    };
  }

  public damageBuildingsInRadius(
    center: THREE.Vector3,
    radius: number,
    minDmg: number,
    maxDmg: number,
  ): { damagedCount: number; destroyedCount: number } {
    let damagedCount = 0;
    let destroyedCount = 0;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const b = this.pieces[i];
      const cx = Math.max(b.boxMin.x, Math.min(b.boxMax.x, center.x));
      const cy = Math.max(b.boxMin.y, Math.min(b.boxMax.y, center.y));
      const cz = Math.max(b.boxMin.z, Math.min(b.boxMax.z, center.z));
      const dist = Math.hypot(center.x - cx, center.y - cy, center.z - cz);
      if (dist > radius) continue;
      const t = 1 - Math.max(0, Math.min(1, dist / Math.max(0.01, radius)));
      const dmg = Math.round(minDmg + (maxDmg - minDmg) * t);
      b.hp = Math.max(0, b.hp - dmg);
      damagedCount++;
      if (b.hp <= 0) {
        this.removeBuilding(b.id);
        destroyedCount++;
      }
    }
    return { damagedCount, destroyedCount };
  }

  private createC4Entry(info: PlacedC4Info): PlacedC4 {
    const group = new THREE.Group();
    group.position.set(info.x, info.y, info.z);

    const n = new THREE.Vector3(info.nx, info.ny, info.nz);
    if (n.lengthSq() > 0.001) n.normalize();
    else n.set(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    group.quaternion.copy(quat);

    const pack = new THREE.Mesh(this.c4PackGeo, this.c4BodyMat);
    pack.position.z = 0.05;
    const strapL = new THREE.Mesh(this.c4StrapGeo, this.c4StrapMat);
    strapL.position.set(-0.09, 0, 0.05);
    const strapR = new THREE.Mesh(this.c4StrapGeo, this.c4StrapMat);
    strapR.position.set(0.09, 0, 0.05);
    const pad = new THREE.Mesh(this.c4PadGeo, this.c4PadMat);
    pad.position.set(-0.03, 0, 0.105);
    const ledMat = new THREE.MeshStandardMaterial({
      color: info.armed ? 0xff3b3b : 0x7f1d1d,
      emissive: info.armed ? 0xff1e1e : 0x000000,
      emissiveIntensity: info.armed ? 2.8 : 0,
    });
    const led = new THREE.Mesh(this.c4LedGeo, ledMat);
    led.position.set(0.075, 0.045, 0.108);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff2626,
      transparent: true,
      opacity: info.armed ? 0.55 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(this.c4HaloGeo, haloMat);
    halo.position.set(0.075, 0.045, 0.125);

    group.add(pack, strapL, strapR, pad, led, halo);
    for (const child of group.children) {
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    }
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    this.container.add(group);

    const cx = info.x + n.x * 0.06;
    const cy = info.y + n.y * 0.06;
    const cz = info.z + n.z * 0.06;
    return {
      ...info,
      mesh: group,
      ledMat,
      haloMat,
      worldLightPos: new THREE.Vector3(info.x + n.x * 0.22, info.y + n.y * 0.22, info.z + n.z * 0.22),
      blinkOn: Boolean(info.armed),
      beepTimer: 0.5,
      boxMin: new THREE.Vector3(cx - 0.2, cy - 0.2, cz - 0.2),
      boxMax: new THREE.Vector3(cx + 0.2, cy + 0.2, cz + 0.2),
    };
  }

  public placeC4(
    buildingId: string,
    point: THREE.Vector3,
    normal: THREE.Vector3,
  ): PlacedC4 | null {
    const px = point.x + normal.x * 0.005;
    const py = point.y + normal.y * 0.005;
    const pz = point.z + normal.z * 0.005;
    for (const c of this.c4Charges) {
      if (Math.hypot(c.x - px, c.y - py, c.z - pz) < 0.38) return null;
    }
    const entry = this.createC4Entry({
      id: `c4_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      buildingId,
      x: px,
      y: py,
      z: pz,
      nx: normal.x,
      ny: normal.y,
      nz: normal.z,
      armed: false,
      countdown: 15.0,
    });
    this.c4Charges.push(entry);
    return entry;
  }

  public setC4Armed(c4Id: string, armed: boolean): PlacedC4 | null {
    const c4 = this.c4Charges.find((c) => c.id === c4Id);
    if (!c4) return null;
    c4.armed = armed;
    c4.countdown = 15.0;
    c4.beepTimer = 0.05;
    c4.blinkOn = armed;
    if (!armed) {
      c4.ledMat.color.setHex(0x7f1d1d);
      c4.ledMat.emissive.setHex(0x000000);
      c4.ledMat.emissiveIntensity = 0;
      c4.haloMat.opacity = 0;
    } else {
      c4.ledMat.color.setHex(0xff3b3b);
      c4.ledMat.emissive.setHex(0xff1e1e);
      c4.ledMat.emissiveIntensity = 3.4;
      c4.haloMat.opacity = 0.72;
    }
    soundEngine.playC4Armed(armed);
    return c4;
  }

  public removeC4(c4Id: string): PlacedC4 | null {
    const idx = this.c4Charges.findIndex((c) => c.id === c4Id);
    if (idx === -1) return null;
    const [removed] = this.c4Charges.splice(idx, 1);
    this.container.remove(removed.mesh);
    removed.ledMat.dispose();
    removed.haloMat.dispose();
    return removed;
  }

  public raycastC4(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.5,
  ): { c4: PlacedC4; distance: number } | null {
    let best: PlacedC4 | null = null;
    let bestT = maxDist;
    for (const c of this.c4Charges) {
      const t1 = (c.boxMin.x - origin.x) / (dir.x || 1e-8);
      const t2 = (c.boxMax.x - origin.x) / (dir.x || 1e-8);
      const t3 = (c.boxMin.y - origin.y) / (dir.y || 1e-8);
      const t4 = (c.boxMax.y - origin.y) / (dir.y || 1e-8);
      const t5 = (c.boxMin.z - origin.z) / (dir.z || 1e-8);
      const t6 = (c.boxMax.z - origin.z) / (dir.z || 1e-8);
      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
      if (tmax >= 0 && tmin <= tmax && tmin < bestT && tmin >= 0) {
        bestT = tmin;
        best = c;
      }
    }
    return best ? { c4: best, distance: bestT } : null;
  }

  public tickC4(dt: number, elapsed: number, playerPos: THREE.Vector3): THREE.Vector3[] {
    const detonations: THREE.Vector3[] = [];
    for (let i = this.c4Charges.length - 1; i >= 0; i--) {
      const c4 = this.c4Charges[i];
      if (!c4.armed) continue;
      c4.countdown -= dt;
      const blinkFreq = c4.countdown < 2.5 ? 14 : c4.countdown < 6 ? 8 : 4;
      const blinkOn = Math.sin(elapsed * blinkFreq * Math.PI) > 0;
      c4.blinkOn = blinkOn;
      c4.ledMat.emissive.setHex(blinkOn ? 0xff1e1e : 0x3b0808);
      c4.ledMat.emissiveIntensity = blinkOn ? 3.6 : 0.25;
      c4.ledMat.color.setHex(blinkOn ? 0xff4d4d : 0x7f1d1d);
      c4.haloMat.opacity = blinkOn ? 0.78 : 0.08;

      c4.beepTimer -= dt;
      if (c4.beepTimer <= 0) {
        c4.beepTimer = c4.countdown < 2.5 ? 0.25 : c4.countdown < 6 ? 0.5 : 1.0;
        const dSq =
          (c4.x - playerPos.x) ** 2 +
          (c4.y - playerPos.y) ** 2 +
          (c4.z - playerPos.z) ** 2;
        if (dSq < 42 * 42) {
          soundEngine.playC4Beep(c4.countdown < 3.0);
        }
      }

      if (c4.countdown <= 0) {
        detonations.push(new THREE.Vector3(c4.x, c4.y, c4.z));
        this.container.remove(c4.mesh);
        c4.ledMat.dispose();
        c4.haloMat.dispose();
        this.c4Charges.splice(i, 1);
      }
    }
    return detonations;
  }

  public fillNearestArmedC4Lights(
    playerPos: THREE.Vector3,
    maxCount: number,
    out: THREE.Vector3[],
  ): void {
    out.length = 0;
    if (this.c4Charges.length === 0 || maxCount <= 0) return;
    for (const c4 of this.c4Charges) {
      if (!c4.armed || !c4.blinkOn) continue;
      if (c4.worldLightPos.distanceToSquared(playerPos) <= 44 * 44) {
        out.push(c4.worldLightPos);
      }
    }
    if (out.length > maxCount) {
      out.sort((a, b) => a.distanceToSquared(playerPos) - b.distanceToSquared(playerPos));
      out.length = maxCount;
    }
  }

  public exportBuildings(): PlacedBuildingInfo[] {
    return this.pieces.map((b) => ({
      id: b.id,
      kind: b.kind,
      tier: b.tier,
      gx: b.gx,
      gy: b.gy,
      gz: b.gz,
      rotY: b.rotY,
      wx: b.mesh.position.x,
      wz: b.mesh.position.z,
      isOpen: Boolean(b.isOpen),
      hp: b.hp,
      maxHp: b.maxHp,
    }));
  }

  public importBuildings(list: PlacedBuildingInfo[]): void {
    for (const p of this.pieces) {
      this.container.remove(p.mesh);
      this.disposePieceGroup(p.mesh);
    }
    this.pieces.length = 0;
    for (const info of list) {
      const { group, doorLeaf, localMin, localMax } = this.buildPieceMesh(
        info.kind,
        info.tier,
        Boolean(info.isOpen),
      );
      const wx = typeof info.wx === 'number' ? info.wx : info.gx + 1;
      const wz = typeof info.wz === 'number' ? info.wz : info.gz + 1;
      const worldPos = new THREE.Vector3(wx, info.gy, wz);
      group.position.copy(worldPos);
      group.rotation.y = info.rotY;
      group.matrixAutoUpdate = false;
      group.updateMatrix();
      this.container.add(group);
      const { boxMin, boxMax } = this.computeWorldBox(worldPos, info.rotY, localMin, localMax);
      const maxHp = getBuildingMaxHp(info.tier);
      const hp =
        typeof info.hp === 'number' && Number.isFinite(info.hp)
          ? Math.max(1, Math.min(maxHp, info.hp))
          : maxHp;
      this.pieces.push({
        ...info,
        wx,
        wz,
        hp,
        maxHp,
        mesh: group,
        doorLeaf,
        boxMin,
        boxMax,
      });
    }
  }

  public exportBuildingTorches(): PlacedBuildingTorchInfo[] {
    return this.torches.map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      z: t.z,
      nx: t.nx,
      ny: t.ny,
      nz: t.nz,
    }));
  }

  public importBuildingTorches(list: PlacedBuildingTorchInfo[]): void {
    for (const t of this.torches) {
      this.container.remove(t.mesh);
    }
    this.torches.length = 0;
    for (const info of list) {
      this.torches.push(this.createBuildingTorchEntry(info));
    }
  }

  public exportC4Charges(): PlacedC4Info[] {
    return this.c4Charges.map((c) => ({
      id: c.id,
      buildingId: c.buildingId,
      x: c.x,
      y: c.y,
      z: c.z,
      nx: c.nx,
      ny: c.ny,
      nz: c.nz,
      armed: c.armed,
      countdown: Number(c.countdown.toFixed(2)),
    }));
  }

  public importC4Charges(list: PlacedC4Info[]): void {
    for (const c of this.c4Charges) {
      this.container.remove(c.mesh);
      c.ledMat.dispose();
      c.haloMat.dispose();
    }
    this.c4Charges.length = 0;
    for (const info of list) {
      this.c4Charges.push(this.createC4Entry(info));
    }
  }

  public dispose(): void {
    for (const p of this.pieces) {
      this.container.remove(p.mesh);
      this.disposePieceGroup(p.mesh);
    }
    this.pieces.length = 0;
    for (const t of this.torches) {
      this.container.remove(t.mesh);
    }
    this.torches.length = 0;
    for (const c of this.c4Charges) {
      this.container.remove(c.mesh);
      c.ledMat.dispose();
      c.haloMat.dispose();
    }
    this.c4Charges.length = 0;
    this.disposePieceGroup(this.ghostGroup);
    this.ghostGroup.clear();
    this.slopedRoofGeo.dispose();
    this.slopedCornerGeo.dispose();
    this.torchStickGeo.dispose();
    this.torchBracketGeo.dispose();
    this.torchFlameGeo.dispose();
    this.torchCoreGeo.dispose();
    this.c4PackGeo.dispose();
    this.c4StrapGeo.dispose();
    this.c4PadGeo.dispose();
    this.c4LedGeo.dispose();
    this.c4HaloGeo.dispose();
    this.c4BodyMat.dispose();
    this.c4StrapMat.dispose();
    this.c4PadMat.dispose();
    this.torchWoodMat.dispose();
    this.torchBracketMat.dispose();
    this.torchFlameMat.dispose();
    this.torchCoreMat.dispose();
    this.glassClearMat.dispose();
    this.glassTintedMat.dispose();
    this.ghostValidMat.dispose();
    this.ghostInvalidMat.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
    for (const m of Object.values(this.roofMaterials)) m.dispose();
    for (const tex of this.buildingTextures) tex.dispose();
    this.buildingTextures.length = 0;
  }
}
