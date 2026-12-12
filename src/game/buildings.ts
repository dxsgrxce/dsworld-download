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

export interface BuildingRaycastHit {
  piece: PlacedBuilding;
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

function makeAlignedBoxGeometry(
  w: number,
  h: number,
  d: number,
  cxLocal = 0,
  cyLocal = 0,
  czLocal = 0,
  tileMeters = 2.0,
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i) + cxLocal;
    const py = posAttr.getY(i) + cyLocal;
    const pz = posAttr.getZ(i) + czLocal;
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    let u = 0;
    let v = 0;
    if (Math.abs(nx) > 0.5) {
      u = (nx > 0 ? 1 - pz : pz + 1) / tileMeters;
      v = py / tileMeters;
    } else if (Math.abs(ny) > 0.5) {
      u = (px + 1) / tileMeters;
      v = (ny > 0 ? 1 - pz : pz + 1) / tileMeters;
    } else {
      u = (nz > 0 ? px + 1 : 1 - px) / tileMeters;
      v = py / tileMeters;
    }
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

function createSlopedRoofGeometry(): THREE.BufferGeometry {
  const inset = 0.0015;
  const e = SLOPED_EAVE_H;
  const h = SLOPED_ROOF_H - 0.0015;
  const x0 = -1 + inset;
  const x1 = 1 - inset;
  const z0 = -1 + inset;
  const z1 = 1 - inset;
  const y0 = 0.0015;
  const Bfl: [number, number, number] = [x0, y0, z1];
  const Bfr: [number, number, number] = [x1, y0, z1];
  const Bbr: [number, number, number] = [x1, y0, z0];
  const Bbl: [number, number, number] = [x0, y0, z0];
  const Efl: [number, number, number] = [x0, e, z1];
  const Efr: [number, number, number] = [x1, e, z1];
  const Tbr: [number, number, number] = [x1, h, z0];
  const Tbl: [number, number, number] = [x0, h, z0];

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
  const inset = 0.0015;
  const e = SLOPED_EAVE_H;
  const h = SLOPED_ROOF_H - 0.0015;
  const x0 = -1 + inset;
  const x1 = 1 - inset;
  const z0 = -1 + inset;
  const z1 = 1 - inset;
  const y0 = 0.0015;
  const Bfl: [number, number, number] = [x0, y0, z1];
  const Bfr: [number, number, number] = [x1, y0, z1];
  const Bbr: [number, number, number] = [x1, y0, z0];
  const Bbl: [number, number, number] = [x0, y0, z0];
  const Efl: [number, number, number] = [x0, e, z1];
  const Efr: [number, number, number] = [x1, e, z1];
  const Ebr: [number, number, number] = [x1, e, z0];
  const T: [number, number, number] = [x0, h, z0];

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
    // Warm overlapping wooden roof planks with rich grain, bevel grooves, knots & timber battens
    ctx.fillStyle = '#5c3818';
    ctx.fillRect(0, 0, 128, 128);
    const boardCount = 5;
    const bh = 128 / boardCount;
    const roofPlanks = ['#bd864b', '#c99357', '#ae783f', '#b67e43', '#c28c50'];
    for (let p = 0; p < boardCount; p++) {
      const py = p * bh;
      ctx.fillStyle = roofPlanks[p % roofPlanks.length];
      ctx.fillRect(0, py + 1, 128, bh - 2);
      // Longitudinal timber grain fibers
      for (let gy = 2; gy < bh - 3; gy += 2) {
        const shade = seededNoise(p * 3, gy, 19);
        ctx.fillStyle = shade > 0.52 ? 'rgba(62,33,10,0.2)' : 'rgba(255,232,190,0.16)';
        ctx.fillRect(0, py + gy, 128, 1);
      }
      // Natural wood knot detail
      const kx = ((p * 53 + 29) % 92) + 18;
      const ky = py + bh * 0.52;
      ctx.fillStyle = '#6f421d';
      ctx.fillRect(kx - 4, ky - 2, 8, 4);
      ctx.fillStyle = '#47280e';
      ctx.fillRect(kx - 2, ky - 1, 4, 2);
      // Sunlit upper plank bevel & deep overlap shadow seam
      ctx.fillStyle = 'rgba(255,236,198,0.28)';
      ctx.fillRect(0, py + 1, 128, 2);
      ctx.fillStyle = '#43270f';
      ctx.fillRect(0, py + bh - 3, 128, 3);
      // Staggered vertical board seam + wooden pegs/nails
      const seamX = ((p * 61 + 22) % 96) + 16;
      ctx.fillStyle = '#4b2d12';
      ctx.fillRect(seamX, py, 2, bh);
      ctx.fillStyle = '#2d1b0c';
      ctx.fillRect(seamX - 5, py + 5, 3, 3);
      ctx.fillRect(seamX - 5, py + bh - 8, 3, 3);
      ctx.fillRect(seamX + 4, py + 5, 3, 3);
      ctx.fillRect(seamX + 4, py + bh - 8, 3, 3);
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

function createDoorFrameTexture(tier: BuildingTier): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const palette: Record<BuildingTier, { base: string; grain: string; edge: string }> = {
    wood: { base: '#875529', grain: '#663d19', edge: '#a66d39' },
    concrete: { base: '#6e7887', grain: '#535d6b', edge: '#8a94a3' },
    stone: { base: '#5f656e', grain: '#484d55', edge: '#7a808a' },
    brick: { base: '#833728', grain: '#602418', edge: '#a14836' },
    metal: { base: '#475569', grain: '#334155', edge: '#64748b' },
  };
  const pal = palette[tier];
  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? pal.grain : pal.edge;
    ctx.fillRect(i, 0, 2, 64);
  }
  ctx.strokeStyle = pal.grain;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 61, 61);
  return finalizeBuildingTexture(c);
}

function createDoorLeafTexture(tier: BuildingTier): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const palette: Record<
    BuildingTier,
    { stile: string; panel: string; inset: string; trim: string; metal: string }
  > = {
    wood: { stile: '#9a6534', panel: '#b47c44', inset: '#75481f', trim: '#ce975b', metal: '#2c2926' },
    concrete: { stile: '#7b8493', panel: '#949eab', inset: '#5b6472', trim: '#b4bcc8', metal: '#273242' },
    stone: { stile: '#6a7079', panel: '#818791', inset: '#4e545c', trim: '#9ca2ac', metal: '#23272e' },
    brick: { stile: '#913e2e', panel: '#ab4e3c', inset: '#69291c', trim: '#c46652', metal: '#272a30' },
    metal: { stile: '#55657a', panel: '#6f8096', inset: '#3c4a5e', trim: '#98a7ba', metal: '#f59e0b' },
  };
  const pal = palette[tier];

  // Solid outer stile & rail perimeter
  ctx.fillStyle = pal.stile;
  ctx.fillRect(0, 0, 128, 128);

  // Vertical wood/steel grain streaks
  for (let x = 2; x < 126; x += 3) {
    const n = seededNoise(x, 7, 53);
    ctx.fillStyle = n > 0.55 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 1, 128);
  }

  // Distinct upper & lower recessed door panels so it immediately stands apart from horizontal wall courses
  const drawPanel = (px: number, py: number, pw: number, ph: number) => {
    ctx.fillStyle = pal.inset;
    ctx.fillRect(px - 3, py - 3, pw + 6, ph + 6);
    ctx.fillStyle = pal.panel;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(px, py, pw, 3);
    ctx.fillRect(px, py, 3, ph);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(px, py + ph - 3, pw, 3);
    ctx.fillRect(px + pw - 3, py, 3, ph);
  };

  drawPanel(18, 12, 92, 42);
  drawPanel(18, 68, 92, 46);

  // Cross-brace / viewing slit accent
  ctx.fillStyle = pal.metal;
  ctx.fillRect(42, 24, 44, 12);
  ctx.fillStyle = tier === 'metal' ? '#38bdf8' : '#18181b';
  ctx.fillRect(46, 27, 36, 6);

  // Outer perimeter bevel
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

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
  private doorFrameMaterials: Record<BuildingTier, THREE.Material>;
  private doorLeafMaterials: Record<BuildingTier, THREE.Material>;
  private doorIronMat: THREE.MeshStandardMaterial;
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
  private lampBrassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.72, roughness: 0.32 });
  private lampDarkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, metalness: 0.65, roughness: 0.45 });
  private lampGlassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.46, roughness: 0.14 });
  private lampBaseGeo = new THREE.BoxGeometry(0.24, 0.055, 0.24);
  private lampCapGeo = new THREE.BoxGeometry(0.22, 0.045, 0.22);
  private lampCrownGeo = new THREE.BoxGeometry(0.12, 0.04, 0.12);
  private lampStrutGeo = new THREE.BoxGeometry(0.03, 0.2, 0.03);
  private lampGlassGeo = new THREE.BoxGeometry(0.17, 0.19, 0.17);
  private lampChainGeo = new THREE.BoxGeometry(0.045, 0.18, 0.045);
  private lampWallArmGeo = new THREE.BoxGeometry(0.08, 0.055, 0.22);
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

    this.doorFrameMaterials = {
      wood: new THREE.MeshLambertMaterial({ map: regTex(createDoorFrameTexture('wood')), color: 0xffffff }),
      concrete: new THREE.MeshLambertMaterial({ map: regTex(createDoorFrameTexture('concrete')), color: 0xffffff }),
      stone: new THREE.MeshLambertMaterial({ map: regTex(createDoorFrameTexture('stone')), color: 0xffffff }),
      brick: new THREE.MeshLambertMaterial({ map: regTex(createDoorFrameTexture('brick')), color: 0xffffff }),
      metal: new THREE.MeshStandardMaterial({
        map: regTex(createDoorFrameTexture('metal')),
        color: 0xffffff,
        roughness: 0.38,
        metalness: 0.65,
      }),
    };

    this.doorLeafMaterials = {
      wood: new THREE.MeshLambertMaterial({ map: regTex(createDoorLeafTexture('wood')), color: 0xffffff }),
      concrete: new THREE.MeshLambertMaterial({ map: regTex(createDoorLeafTexture('concrete')), color: 0xffffff }),
      stone: new THREE.MeshLambertMaterial({ map: regTex(createDoorLeafTexture('stone')), color: 0xffffff }),
      brick: new THREE.MeshLambertMaterial({ map: regTex(createDoorLeafTexture('brick')), color: 0xffffff }),
      metal: new THREE.MeshStandardMaterial({
        map: regTex(createDoorLeafTexture('metal')),
        color: 0xffffff,
        roughness: 0.32,
        metalness: 0.72,
      }),
    };

    this.doorIronMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.75,
    });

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
          g !== this.lampBaseGeo &&
          g !== this.lampCapGeo &&
          g !== this.lampCrownGeo &&
          g !== this.lampStrutGeo &&
          g !== this.lampGlassGeo &&
          g !== this.lampChainGeo &&
          g !== this.lampWallArmGeo &&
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

  private isWallLike(kind: BuildingKind): boolean {
    return kind === 'wall' || kind === 'door' || kind === 'window';
  }

  private isRoofLike(kind: BuildingKind): boolean {
    return kind === 'roof' || kind === 'sloped_roof' || kind === 'sloped_roof_corner';
  }

  private applyPieceTransform(
    obj: THREE.Object3D,
    kind: BuildingKind,
    worldPos: THREE.Vector3,
    rotY: number,
  ): void {
    obj.position.copy(worldPos);
    obj.rotation.y = rotY;
    // Eliminate coplanar Z-fighting at 90-deg corners between E/W and N/S walls
    if (this.isWallLike(kind) && Math.abs(Math.sin(rotY)) > 0.5) {
      obj.scale.set(0.996, 0.9985, 0.986);
    } else {
      obj.scale.set(1, 1, 1);
    }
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
      const m = new THREE.Mesh(
        makeAlignedBoxGeometry(1.998, FOUND_H - 0.002, 1.998, 0, FOUND_H / 2 - 0.001, 0),
        mat,
      );
      m.position.set(0, FOUND_H / 2 - 0.001, 0);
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
      const m = new THREE.Mesh(
        makeAlignedBoxGeometry(1.998, 0.274, 1.998, 0, 0.14, 0),
        roofMat,
      );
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

    const wallDrawH = WALL_H - 0.004;
    const wallDrawW = 2.002;
    const wallDrawD = 0.224;

    if (kind === 'wall') {
      const m = new THREE.Mesh(
        makeAlignedBoxGeometry(wallDrawW, wallDrawH, wallDrawD, 0, WALL_H / 2, 0),
        mat,
      );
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
      const botH = 0.85 - 0.002;
      const topH = 0.5 - 0.002;
      const midH = WALL_H - 0.85 - 0.5;
      const sideW = 0.451;

      const bottom = new THREE.Mesh(
        makeAlignedBoxGeometry(wallDrawW, botH, wallDrawD, 0, 0.002 + botH / 2, 0),
        mat,
      );
      bottom.position.set(0, 0.002 + botH / 2, 0);

      const top = new THREE.Mesh(
        makeAlignedBoxGeometry(wallDrawW, topH, wallDrawD, 0, WALL_H - 0.002 - topH / 2, 0),
        mat,
      );
      top.position.set(0, WALL_H - 0.002 - topH / 2, 0);

      const left = new THREE.Mesh(
        makeAlignedBoxGeometry(sideW, midH, wallDrawD, -0.7755, 1.375, 0),
        mat,
      );
      left.position.set(-0.7755, 1.375, 0);

      const right = new THREE.Mesh(
        makeAlignedBoxGeometry(sideW, midH, wallDrawD, 0.7755, 1.375, 0),
        mat,
      );
      right.position.set(0.7755, 1.375, 0);

      const glassMat =
        tier === 'metal' ? this.glassTintedMat : this.glassClearMat;
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(1.096, 1.046, 0.08),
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

    // Door (wall-matched outer piers & lintel + harmonized frame + recessed paneled hinged leaf + iron hardware)
    const frameMat = this.doorFrameMaterials[tier];
    const leafMat = this.doorLeafMaterials[tier];
    const postW = 0.421;
    const lintelH = 0.4 - 0.002;
    const lintelY = WALL_H - 0.002 - lintelH / 2;

    const leftPost = new THREE.Mesh(
      makeAlignedBoxGeometry(postW, wallDrawH, wallDrawD, -0.7905, WALL_H / 2, 0),
      mat,
    );
    leftPost.position.set(-0.7905, WALL_H / 2, 0);

    const rightPost = new THREE.Mesh(
      makeAlignedBoxGeometry(postW, wallDrawH, wallDrawD, 0.7905, WALL_H / 2, 0),
      mat,
    );
    rightPost.position.set(0.7905, WALL_H / 2, 0);

    const lintel = new THREE.Mesh(
      makeAlignedBoxGeometry(1.16, lintelH, wallDrawD, 0, lintelY, 0),
      mat,
    );
    lintel.position.set(0, lintelY, 0);

    const jambL = new THREE.Mesh(
      makeAlignedBoxGeometry(0.08, WALL_H - 0.34, 0.258, -0.6, (WALL_H - 0.34) / 2, 0),
      frameMat,
    );
    jambL.position.set(-0.6, (WALL_H - 0.34) / 2, 0);

    const jambR = new THREE.Mesh(
      makeAlignedBoxGeometry(0.08, WALL_H - 0.34, 0.258, 0.6, (WALL_H - 0.34) / 2, 0),
      frameMat,
    );
    jambR.position.set(0.6, (WALL_H - 0.34) / 2, 0);

    const topTrim = new THREE.Mesh(
      makeAlignedBoxGeometry(1.28, 0.09, 0.264, 0, WALL_H - 0.4, 0),
      frameMat,
    );
    topTrim.position.set(0, WALL_H - 0.4, 0);

    const sill = new THREE.Mesh(
      makeAlignedBoxGeometry(1.22, 0.056, 0.254, 0, 0.03, 0),
      this.doorIronMat,
    );
    sill.position.set(0, 0.03, 0);

    [leftPost, rightPost, lintel, jambL, jambR, topTrim, sill].forEach((part) => {
      part.castShadow = true;
      part.receiveShadow = true;
      part.matrixAutoUpdate = false;
      part.updateMatrix();
      group.add(part);
    });

    const doorLeaf = new THREE.Group();
    doorLeaf.position.set(-0.58, 0, 0);
    const leafGeo = new THREE.BoxGeometry(1.14, WALL_H - 0.43, 0.14);
    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.position.set(0.58, (WALL_H - 0.42) / 2 + 0.025, 0);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    leafMesh.matrixAutoUpdate = false;
    leafMesh.updateMatrix();

    const hingeTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.165), this.doorIronMat);
    hingeTop.position.set(0.14, WALL_H - 0.72, 0);
    hingeTop.matrixAutoUpdate = false;
    hingeTop.updateMatrix();

    const hingeBot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.165), this.doorIronMat);
    hingeBot.position.set(0.14, 0.38, 0);
    hingeBot.matrixAutoUpdate = false;
    hingeBot.updateMatrix();

    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.165), this.doorIronMat);
    lockPlate.position.set(0.99, 1.0, 0);
    lockPlate.matrixAutoUpdate = false;
    lockPlate.updateMatrix();

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.23),
      this.materials.metal,
    );
    handle.position.set(0.97, 1.02, 0);
    handle.matrixAutoUpdate = false;
    handle.updateMatrix();

    doorLeaf.add(leafMesh, hingeTop, hingeBot, lockPlate, handle);
    doorLeaf.rotation.y = isOpen ? Math.PI * 0.48 : 0;
    group.add(doorLeaf);

    return {
      group,
      doorLeaf,
      localMin: new THREE.Vector3(-1, 0, -0.14),
      localMax: new THREE.Vector3(1, WALL_H, 0.14),
    };
  }

  private hasRoofAt(gx: number, gy: number, gz: number): boolean {
    return this.pieces.some(
      (p) =>
        this.isRoofLike(p.kind) &&
        p.gx === gx &&
        p.gz === gz &&
        Math.abs(p.gy - gy) < 0.22,
    );
  }

  private hasWallAt(wx: number, baseY: number, wz: number): boolean {
    return this.pieces.some(
      (p) =>
        this.isWallLike(p.kind) &&
        Math.hypot((p.wx ?? p.mesh.position.x) - wx, (p.wz ?? p.mesh.position.z) - wz) < 0.45 &&
        Math.abs(p.gy - baseY) < 0.32,
    );
  }

  private findBorderingFlatRoofTop(wx: number, wz: number, expectedBottomY: number): number | null {
    for (const p of this.pieces) {
      if (p.kind !== 'roof') continue;
      if (Math.abs(p.gy - expectedBottomY) > 0.22) continue;
      const cx = p.gx + 1;
      const cz = p.gz + 1;
      if (Math.abs(wx - cx) <= 1.05 && Math.abs(wz - cz) <= 1.05) {
        return p.gy + 0.28;
      }
    }
    return null;
  }

  private countAdjacentSlopedRoofsAt(gx: number, gy: number, gz: number): number {
    let count = 0;
    for (const [dx, dz] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      const hit = this.pieces.some(
        (p) =>
          (p.kind === 'sloped_roof' || p.kind === 'sloped_roof_corner') &&
          p.gx === gx + dx &&
          p.gz === gz + dz &&
          Math.abs(p.gy - gy) < 0.22,
      );
      if (hit) count++;
    }
    return count;
  }

  private inferCellSupportScore(gx: number, floorTopY: number, gz: number): number {
    let score = 0;
    const cx = gx + 1;
    const cz = gz + 1;
    for (const p of this.pieces) {
      if (p.kind === 'foundation' || p.kind === 'roof') {
        const top = p.gy + (p.kind === 'foundation' ? FOUND_H : 0.28);
        if (p.gx === gx && p.gz === gz && top <= floorTopY + 0.1) score += 2;
      } else if (this.isWallLike(p.kind) && Math.abs(p.gy + WALL_H - floorTopY) < 0.25) {
        const wx = p.wx ?? p.mesh.position.x;
        const wz = p.wz ?? p.mesh.position.z;
        if (Math.abs(wx - cx) <= 1.05 && Math.abs(wz - cz) <= 1.05) score += 3;
      } else if (this.isRoofLike(p.kind) && Math.abs(p.gy - floorTopY) < 0.22) {
        if (Math.abs(p.gx - gx) + Math.abs(p.gz - gz) === 2) score += 1;
      }
    }
    return score;
  }

  private findNearestFloorSupport(
    x: number,
    y: number,
    z: number,
  ): { piece: PlacedBuilding; topY: number } | null {
    let best: { piece: PlacedBuilding; topY: number } | null = null;
    let bestD = 3.2;
    for (const p of this.pieces) {
      if (p.kind !== 'foundation' && p.kind !== 'roof') continue;
      const cx = p.gx + 1;
      const cz = p.gz + 1;
      const topY = p.gy + (p.kind === 'foundation' ? FOUND_H : 0.28);
      const d = Math.hypot(cx - x, cz - z) + Math.abs(topY - y) * 0.65;
      if (d < bestD) {
        bestD = d;
        best = { piece: p, topY };
      }
    }
    return best;
  }

  public computePlacement(
    kind: BuildingKind,
    hitPoint: THREE.Vector3,
    playerYaw: number,
    hitBuilding?: BuildingRaycastHit | null,
  ): {
    valid: boolean;
    gx: number;
    gy: number;
    gz: number;
    worldPos: THREE.Vector3;
    rotY: number;
  } {
    if (kind === 'foundation') {
      let gx = Math.floor(hitPoint.x / 2) * 2;
      let gz = Math.floor(hitPoint.z / 2) * 2;
      let gy = Math.round(hitPoint.y);
      if (
        hitBuilding?.piece.kind === 'foundation' &&
        Math.abs(hitBuilding.normal.y) < 0.5
      ) {
        gx = hitBuilding.piece.gx + Math.round(hitBuilding.normal.x) * 2;
        gz = hitBuilding.piece.gz + Math.round(hitBuilding.normal.z) * 2;
        gy = hitBuilding.piece.gy;
      }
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

    const snapRotY =
      kind === 'roof'
        ? 0
        : Math.round(playerYaw / (Math.PI / 2)) * (Math.PI / 2);

    // Roofs: flat roofs, sloped roofs, sloped roof corners (multi-floor + ridge closing + extension)
    if (this.isRoofLike(kind)) {
      if (hitBuilding) {
        const hp = hitBuilding.piece;
        const hn = hitBuilding.normal;

        // 1) Aiming at a sloped roof or corner -> step horizontally or up to close the ridge opening!
        if (hp.kind === 'sloped_roof' || hp.kind === 'sloped_roof_corner') {
          const cx = hp.gx + 1;
          const cz = hp.gz + 1;
          const relX = hitBuilding.point.x - cx;
          const relZ = hitBuilding.point.z - cz;
          const cos = Math.cos(-hp.rotY);
          const sin = Math.sin(-hp.rotY);
          const lx = relX * cos + relZ * sin;
          const lz = -relX * sin + relZ * cos;

          let stepWorldX = 0;
          let stepWorldZ = 0;
          if (Math.abs(hn.y) < 0.45 && (Math.abs(hn.x) > 0.35 || Math.abs(hn.z) > 0.35)) {
            if (Math.abs(hn.x) >= Math.abs(hn.z)) stepWorldX = hn.x > 0 ? 2 : -2;
            else stepWorldZ = hn.z > 0 ? 2 : -2;
          } else {
            let lStepX = 0;
            let lStepZ = 0;
            if (hp.kind === 'sloped_roof') {
              if (kind === 'roof' && hitBuilding.point.y >= hp.gy + SLOPED_ROOF_H * 0.52) {
                // Closing center hole off the high ridge edge
                lStepZ = -2;
              } else if (Math.abs(lx) > Math.abs(lz)) {
                lStepX = lx > 0 ? 2 : -2;
              } else {
                lStepZ = lz > 0 ? 2 : -2;
              }
            } else {
              // Corner slope: ridge vertex is at local (-1, -1)
              if (kind === 'roof' && hitBuilding.point.y >= hp.gy + SLOPED_ROOF_H * 0.5) {
                if (lx <= lz) lStepX = -2;
                else lStepZ = -2;
              } else if (Math.abs(lx) > Math.abs(lz)) {
                lStepX = lx > 0 ? 2 : -2;
              } else {
                lStepZ = lz > 0 ? 2 : -2;
              }
            }
            const rCos = Math.cos(hp.rotY);
            const rSin = Math.sin(hp.rotY);
            stepWorldX = Math.round((lStepX * rCos - lStepZ * rSin) / 2) * 2;
            stepWorldZ = Math.round((lStepX * rSin + lStepZ * rCos) / 2) * 2;
          }

          // Check whether the stepped direction leaves the high ridge or the eave/side
          const sCos = Math.cos(-hp.rotY);
          const sSin = Math.sin(-hp.rotY);
          const stepLocalX = stepWorldX * sCos + stepWorldZ * sSin;
          const stepLocalZ = -stepWorldX * sSin + stepWorldZ * sCos;
          const isRidgeStep =
            hp.kind === 'sloped_roof'
              ? stepLocalZ < -0.5
              : stepLocalX < -0.5 || stepLocalZ < -0.5;
          const ridgeY = hp.gy + SLOPED_ROOF_H;
          const tryRidgeFirst =
            isRidgeStep &&
            (hitBuilding.point.y >= hp.gy + SLOPED_ROOF_H * 0.52 ||
              this.hasRoofAt(hp.gx + stepWorldX, hp.gy, hp.gz + stepWorldZ));

          const targetGx = hp.gx + stepWorldX;
          const targetGz = hp.gz + stepWorldZ;
          const targetGy = tryRidgeFirst ? ridgeY : hp.gy;
          const occupied = this.hasRoofAt(targetGx, targetGy, targetGz);
          return {
            valid: !occupied,
            gx: targetGx,
            gy: targetGy,
            gz: targetGz,
            worldPos: new THREE.Vector3(targetGx + 1, targetGy, targetGz + 1),
            rotY: snapRotY,
          };
        }

        // 2) Aiming at a flat roof -> extend to neighboring cell OR cap enclosed sloped ridge above it
        if (hp.kind === 'roof') {
          const cx = hp.gx + 1;
          const cz = hp.gz + 1;
          const dx = hitBuilding.point.x - cx;
          const dz = hitBuilding.point.z - cz;
          const slopedNeighbors = this.countAdjacentSlopedRoofsAt(hp.gx, hp.gy, hp.gz);

          if (
            kind === 'roof' &&
            slopedNeighbors >= 2 &&
            Math.abs(dx) < 0.6 &&
            Math.abs(dz) < 0.6 &&
            !this.hasRoofAt(hp.gx, hp.gy + SLOPED_ROOF_H, hp.gz)
          ) {
            const capY = hp.gy + SLOPED_ROOF_H;
            return {
              valid: true,
              gx: hp.gx,
              gy: capY,
              gz: hp.gz,
              worldPos: new THREE.Vector3(cx, capY, cz),
              rotY: 0,
            };
          }

          let stepX = 0;
          let stepZ = 0;
          if (Math.abs(hn.y) < 0.45 && (Math.abs(hn.x) > 0.35 || Math.abs(hn.z) > 0.35)) {
            if (Math.abs(hn.x) >= Math.abs(hn.z)) stepX = hn.x > 0 ? 2 : -2;
            else stepZ = hn.z > 0 ? 2 : -2;
          } else if (Math.abs(dx) > Math.abs(dz)) {
            stepX = dx > 0 ? 2 : -2;
          } else {
            stepZ = dz > 0 ? 2 : -2;
          }
          const nx = hp.gx + stepX;
          const nz = hp.gz + stepZ;
          const occupied = this.hasRoofAt(nx, hp.gy, nz);
          return {
            valid: !occupied,
            gx: nx,
            gy: hp.gy,
            gz: nz,
            worldPos: new THREE.Vector3(nx + 1, hp.gy, nz + 1),
            rotY: snapRotY,
          };
        }

        // 3) Aiming at any wall / door / window -> snap roof right onto top of that wall!
        if (this.isWallLike(hp.kind)) {
          const roofY = hp.gy + WALL_H;
          const wx = hp.wx ?? hp.mesh.position.x;
          const wz = hp.wz ?? hp.mesh.position.z;
          const rotated = Math.abs(Math.sin(hp.rotY)) > 0.5;
          let candA: [number, number];
          let candB: [number, number];
          if (rotated) {
            // E/W wall: sits along Z, spans two X cells
            const gz = hp.gz;
            candA = [Math.round((wx - 0.89 - 1) / 2) * 2, gz];
            candB = [Math.round((wx + 0.89 - 1) / 2) * 2, gz];
          } else {
            // N/S wall: sits along X, spans two Z cells
            const gx = hp.gx;
            candA = [gx, Math.round((wz - 0.89 - 1) / 2) * 2];
            candB = [gx, Math.round((wz + 0.89 - 1) / 2) * 2];
          }
          const occA = this.hasRoofAt(candA[0], roofY, candA[1]);
          const occB = this.hasRoofAt(candB[0], roofY, candB[1]);
          let chosen = candA;
          if (occA && !occB) chosen = candB;
          else if (!occA && occB) chosen = candA;
          else {
            const sA = this.inferCellSupportScore(candA[0], roofY, candA[1]);
            const sB = this.inferCellSupportScore(candB[0], roofY, candB[1]);
            if (sB > sA) chosen = candB;
            else if (sA === sB) {
              const dA = Math.hypot(candA[0] + 1 - hitPoint.x, candA[1] + 1 - hitPoint.z);
              const dB = Math.hypot(candB[0] + 1 - hitPoint.x, candB[1] + 1 - hitPoint.z);
              if (dB < dA) chosen = candB;
            }
          }
          const occupied = this.hasRoofAt(chosen[0], roofY, chosen[1]);
          return {
            valid: !occupied,
            gx: chosen[0],
            gy: roofY,
            gz: chosen[1],
            worldPos: new THREE.Vector3(chosen[0] + 1, roofY, chosen[1] + 1),
            rotY: snapRotY,
          };
        }
      }

      // 4) Fallback: aiming at foundation (e.g., looking down through roof opening or ceiling a room)
      const support = this.findNearestFloorSupport(hitPoint.x, hitPoint.y, hitPoint.z);
      if (!support) {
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
          rotY: snapRotY,
        };
      }
      const sp = support.piece;
      let roofY = support.topY + WALL_H;
      if (kind === 'roof') {
        const slopedAtCeil = this.countAdjacentSlopedRoofsAt(sp.gx, roofY, sp.gz);
        if (slopedAtCeil >= 2 && !this.hasRoofAt(sp.gx, roofY + SLOPED_ROOF_H, sp.gz)) {
          roofY += SLOPED_ROOF_H;
        }
      }
      const occupied = this.hasRoofAt(sp.gx, roofY, sp.gz);
      return {
        valid: !occupied,
        gx: sp.gx,
        gy: roofY,
        gz: sp.gz,
        worldPos: new THREE.Vector3(sp.gx + 1, roofY, sp.gz + 1),
        rotY: snapRotY,
      };
    }

    // Walls / Doors / Windows:
    // Allowed on Foundations, on Flat Roofs ONLY (NEVER sloped roofs), or stacked on Walls/Doors/Windows!
    if (hitBuilding) {
      const hp = hitBuilding.piece;
      const hn = hitBuilding.normal;

      // Strictly disallow placing walls/doors/windows onto sloped roofs
      if (hp.kind === 'sloped_roof' || hp.kind === 'sloped_roof_corner') {
        return {
          valid: false,
          gx: hp.gx,
          gy: hp.gy + SLOPED_ROOF_H,
          gz: hp.gz,
          worldPos: new THREE.Vector3(hp.gx + 1, hp.gy + SLOPED_ROOF_H, hp.gz + 1),
          rotY: 0,
        };
      }

      // Stack Wall / Door / Window directly on top of another Wall / Door / Window
      if (
        this.isWallLike(hp.kind) &&
        (hn.y > 0.45 || hitBuilding.point.y >= hp.gy + WALL_H * 0.48)
      ) {
        const wx = hp.wx ?? hp.mesh.position.x;
        const wz = hp.wz ?? hp.mesh.position.z;
        const roofTop = this.findBorderingFlatRoofTop(wx, wz, hp.gy + WALL_H);
        const targetY = roofTop ?? hp.gy + WALL_H;
        const occupied = this.hasWallAt(wx, targetY, wz);
        return {
          valid: !occupied,
          gx: hp.gx,
          gy: targetY,
          gz: hp.gz,
          worldPos: new THREE.Vector3(wx, targetY, wz),
          rotY: hp.rotY,
        };
      }

      // Place Wall / Door / Window on top of a Flat Roof ONLY
      if (hp.kind === 'roof' && hn.y >= -0.4) {
        const baseY = hp.gy + 0.28;
        const cx = hp.gx + 1;
        const cz = hp.gz + 1;
        const dx = hitBuilding.point.x - cx;
        const dz = hitBuilding.point.z - cz;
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
        const occupied = this.hasWallAt(wx, baseY, wz);
        return {
          valid: !occupied,
          gx: hp.gx,
          gy: baseY,
          gz: hp.gz,
          worldPos: new THREE.Vector3(wx, baseY, wz),
          rotY,
        };
      }
    }

    // Fallback: snap to edge of nearest foundation or flat roof
    const support = this.findNearestFloorSupport(hitPoint.x, hitPoint.y, hitPoint.z);
    if (!support) {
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

    const sp = support.piece;
    const baseY = support.topY;
    const cx = sp.gx + 1;
    const cz = sp.gz + 1;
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
    const occupied = this.hasWallAt(wx, baseY, wz);

    return {
      valid: !occupied,
      gx: sp.gx,
      gy: baseY,
      gz: sp.gz,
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
    hitBuilding?: BuildingRaycastHit | null,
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

    const placement = this.computePlacement(kind, hitPoint, playerYaw, hitBuilding);
    this.ghostGroup.visible = true;
    this.applyPieceTransform(this.ghostGroup, kind, placement.worldPos, placement.rotY);
    this.ghostMesh.material =
      placement.valid && canAfford ? this.ghostValidMat : this.ghostInvalidMat;
  }

  public placeBuilding(
    kind: BuildingKind,
    tier: BuildingTier,
    hitPoint: THREE.Vector3,
    playerYaw: number,
    hitBuilding?: BuildingRaycastHit | null,
  ): PlacedBuilding | null {
    const placement = this.computePlacement(kind, hitPoint, playerYaw, hitBuilding);
    if (!placement.valid) return null;

    const { group, doorLeaf, localMin, localMax } = this.buildPieceMesh(
      kind,
      tier,
      false,
    );
    this.applyPieceTransform(group, kind, placement.worldPos, placement.rotY);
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
    this.applyPieceTransform(group, old.kind, pos, rotY);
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
    this.applyPieceTransform(group, info.kind, worldPos, info.rotY);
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

  private intersectGeometryTriangles(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    b: PlacedBuilding,
    geo: THREE.BufferGeometry,
    maxDist: number,
  ): { distance: number; normal: THREE.Vector3 } | null {
    const cx = b.wx ?? b.gx + 1;
    const cz = b.wz ?? b.gz + 1;
    const ox = origin.x - cx;
    const oy = origin.y - b.gy;
    const oz = origin.z - cz;
    const cos = Math.cos(-b.rotY);
    const sin = Math.sin(-b.rotY);
    const loX = ox * cos + oz * sin;
    const loZ = -ox * sin + oz * cos;
    const ldX = dir.x * cos + dir.z * sin;
    const ldZ = -dir.x * sin + dir.z * cos;

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute;
    let bestT = maxDist;
    let hitNx = 0;
    let hitNy = 0;
    let hitNz = 0;
    let found = false;

    for (let i = 0; i < posAttr.count; i += 3) {
      const ax = posAttr.getX(i);
      const ay = posAttr.getY(i);
      const az = posAttr.getZ(i);
      const e1x = posAttr.getX(i + 1) - ax;
      const e1y = posAttr.getY(i + 1) - ay;
      const e1z = posAttr.getZ(i + 1) - az;
      const e2x = posAttr.getX(i + 2) - ax;
      const e2y = posAttr.getY(i + 2) - ay;
      const e2z = posAttr.getZ(i + 2) - az;

      const px = dir.y * e2z - ldZ * e2y;
      const py = ldZ * e2x - ldX * e2z;
      const pz = ldX * e2y - dir.y * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-7) continue;
      const invDet = 1 / det;

      const tx = loX - ax;
      const ty = oy - ay;
      const tz = loZ - az;
      const u = (tx * px + ty * py + tz * pz) * invDet;
      if (u < -1e-4 || u > 1.0001) continue;

      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (ldX * qx + dir.y * qy + ldZ * qz) * invDet;
      if (v < -1e-4 || u + v > 1.0002) continue;

      const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
      if (t >= 0 && t < bestT) {
        bestT = t;
        hitNx = normAttr.getX(i);
        hitNy = normAttr.getY(i);
        hitNz = normAttr.getZ(i);
        found = true;
      }
    }

    if (!found) return null;
    const rCos = Math.cos(b.rotY);
    const rSin = Math.sin(b.rotY);
    const wnX = hitNx * rCos + hitNz * rSin;
    const wnZ = -hitNx * rSin + hitNz * rCos;
    return {
      distance: bestT,
      normal: new THREE.Vector3(wnX, hitNy, wnZ).normalize(),
    };
  }

  public raycastBuilding(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 6.0,
  ): BuildingRaycastHit | null {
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
        if (b.kind === 'sloped_roof' || b.kind === 'sloped_roof_corner') {
          const triHit = this.intersectGeometryTriangles(
            origin,
            dir,
            b,
            b.kind === 'sloped_roof' ? this.slopedRoofGeo : this.slopedCornerGeo,
            bestT,
          );
          if (triHit) {
            bestT = triHit.distance;
            best = b;
            bestNormal.copy(triHit.normal);
          }
          continue;
        }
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
    const isOilLamp = Boolean(info.isOilLamp);
    const isLit = isOilLamp ? info.isLit ?? true : true;
    const isCeiling = info.ny < -0.35;
    const isWall = !isCeiling && Math.abs(info.ny) < 0.5;
    group.position.set(info.x, info.y, info.z);

    const yawHolder = new THREE.Group();
    const flamePivot = new THREE.Group();

    if (isOilLamp) {
      let bodyY = 0.16;
      let bodyZ = 0;
      if (isCeiling) {
        bodyY = -0.34;
        const chain = new THREE.Mesh(this.lampChainGeo, this.lampDarkMat);
        chain.position.set(0, -0.09, 0);
        const mountCap = new THREE.Mesh(this.lampCrownGeo, this.lampBrassMat);
        mountCap.position.set(0, -0.02, 0);
        yawHolder.add(chain, mountCap);
      } else if (isWall) {
        yawHolder.rotation.y = Math.atan2(info.nx, info.nz);
        const bracket = new THREE.Mesh(this.torchBracketGeo, this.lampDarkMat);
        bracket.position.set(0, 0.12, 0.035);
        const arm = new THREE.Mesh(this.lampWallArmGeo, this.lampDarkMat);
        arm.position.set(0, 0.12, 0.14);
        yawHolder.add(bracket, arm);
        bodyY = -0.08;
        bodyZ = 0.22;
      } else {
        const pedestal = new THREE.Mesh(this.lampBaseGeo, this.lampDarkMat);
        pedestal.position.set(0, 0.025, 0);
        yawHolder.add(pedestal);
        bodyY = 0.16;
      }

      const base = new THREE.Mesh(this.lampBaseGeo, this.lampBrassMat);
      base.position.set(0, bodyY - 0.11, bodyZ);
      const glass = new THREE.Mesh(this.lampGlassGeo, this.lampGlassMat);
      glass.position.set(0, bodyY, bodyZ);
      const cap = new THREE.Mesh(this.lampCapGeo, this.lampBrassMat);
      cap.position.set(0, bodyY + 0.11, bodyZ);
      const crown = new THREE.Mesh(this.lampCrownGeo, this.lampDarkMat);
      crown.position.set(0, bodyY + 0.145, bodyZ);
      yawHolder.add(base, glass, cap, crown);
      for (const [sx, sz] of [
        [-0.095, -0.095],
        [0.095, -0.095],
        [-0.095, 0.095],
        [0.095, 0.095],
      ]) {
        const strut = new THREE.Mesh(this.lampStrutGeo, this.lampDarkMat);
        strut.position.set(sx, bodyY, bodyZ + sz);
        yawHolder.add(strut);
      }
      flamePivot.position.set(0, bodyY - 0.075, bodyZ);
      flamePivot.visible = isLit;
    } else if (isWall) {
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

    const minY = isOilLamp
      ? isCeiling
        ? info.y - 0.5
        : isWall
        ? info.y - 0.24
        : info.y
      : isWall
      ? info.y - 0.05
      : info.y;
    const maxY = isOilLamp
      ? isCeiling
        ? info.y
        : isWall
        ? info.y + 0.18
        : info.y + 0.35
      : isWall
      ? info.y + 0.65
      : info.y + 0.72;
    const cx = info.x + info.nx * (isWall ? (isOilLamp ? 0.22 : 0.16) : 0);
    const cz = info.z + info.nz * (isWall ? (isOilLamp ? 0.22 : 0.16) : 0);

    return {
      ...info,
      isOilLamp,
      isLit,
      mesh: group,
      flamePivot,
      lightPos,
      boxMin: new THREE.Vector3(cx - 0.17, minY, cz - 0.17),
      boxMax: new THREE.Vector3(cx + 0.17, maxY, cz + 0.17),
    };
  }

  public placeBuildingTorch(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    isOilLamp = false,
  ): PlacedBuildingTorch | null {
    if (!isOilLamp && normal.y < -0.35) return null; // Torches not on ceilings; oil lamps allowed
    const isCeiling = normal.y < -0.35;
    const isWall = !isCeiling && Math.abs(normal.y) < 0.5;
    const px = point.x + normal.x * (isWall ? 0.008 : 0);
    const py = isWall || isCeiling
      ? point.y + normal.y * (isCeiling ? 0.008 : 0)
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
      id: `${isOilLamp ? 'blamp' : 'btorch'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: px,
      y: py,
      z: pz,
      nx: normal.x,
      ny: normal.y,
      nz: normal.z,
      ...(isOilLamp ? { isOilLamp: true, isLit: true } : {}),
    });
    this.torches.push(entry);
    return entry;
  }

  public toggleBuildingOilLamp(id: string): boolean | null {
    const t = this.torches.find((entry) => entry.id === id && entry.isOilLamp);
    if (!t) return null;
    const nextLit = !(t.isLit ?? true);
    t.isLit = nextLit;
    t.flamePivot.visible = nextLit;
    return nextLit;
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
      if (t.isOilLamp && t.isLit === false) continue;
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
  ): { building: PlacedBuildingInfo; removedTorchCount: number; removedOilLampCount: number } | null {
    const idx = this.pieces.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const [removed] = this.pieces.splice(idx, 1);
    this.container.remove(removed.mesh);
    this.disposePieceGroup(removed.mesh);

    let removedTorchCount = 0;
    let removedOilLampCount = 0;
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
        if (t.isOilLamp) removedOilLampCount++;
        else removedTorchCount++;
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
      removedOilLampCount,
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
      this.applyPieceTransform(group, info.kind, worldPos, info.rotY);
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
      ...(t.isOilLamp ? { isOilLamp: true, isLit: t.isLit ?? true } : {}),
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

  public cullByDistance(playerPos: THREE.Vector3, maxDistSq: number): void {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      const dx = (p.wx ?? p.mesh.position.x) - px;
      const dz = (p.wz ?? p.mesh.position.z) - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (p.mesh.visible !== vis) p.mesh.visible = vis;
    }
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const dx = t.x - px;
      const dz = t.z - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (t.mesh.visible !== vis) t.mesh.visible = vis;
    }
    for (let i = 0; i < this.c4Charges.length; i++) {
      const c = this.c4Charges[i];
      const dx = c.x - px;
      const dz = c.z - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (c.mesh.visible !== vis) c.mesh.visible = vis;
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
    this.lampBaseGeo.dispose();
    this.lampCapGeo.dispose();
    this.lampCrownGeo.dispose();
    this.lampStrutGeo.dispose();
    this.lampGlassGeo.dispose();
    this.lampChainGeo.dispose();
    this.lampWallArmGeo.dispose();
    this.lampBrassMat.dispose();
    this.lampDarkMat.dispose();
    this.lampGlassMat.dispose();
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
    for (const m of Object.values(this.doorFrameMaterials)) m.dispose();
    for (const m of Object.values(this.doorLeafMaterials)) m.dispose();
    this.doorIronMat.dispose();
    for (const tex of this.buildingTextures) tex.dispose();
    this.buildingTextures.length = 0;
  }
}
