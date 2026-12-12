import * as THREE from 'three';
import { BuildingManager } from './buildings';
import {
  BlockId,
  PlacedScarecrowInfo,
  PlacedSignInfo,
  PlacedStationInfo,
  StationKind,
} from './types';
import { VoxelWorld } from './world';
import { BLOCKS } from './items';

export interface PlacedStation extends PlacedStationInfo {
  mesh: THREE.Group;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
}

export interface StationRayHit {
  station: PlacedStation;
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface StationPlacement {
  valid: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  halfW: number;
  height: number;
  halfD: number;
  onFoundation: boolean;
}

const STATION_HEIGHTS: Record<StationKind, number> = {
  workbench: 0.88,
  furnace: 0.92,
  improved_furnace: 0.96,
  chest: 0.78,
  smithing_table: 0.9,
  totem: 1.45,
  grinder: 0.94,
};

function createStationTextures() {
  if (typeof document === 'undefined') {
    return {} as Record<string, THREE.CanvasTexture | undefined>;
  }

  const makeTex = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    return tex;
  };

  const benchTop = makeTex((ctx) => {
    ctx.fillStyle = '#c99357';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = '#6d4421';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 30, 30);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, 15, 32, 2);
    ctx.fillRect(15, 0, 2, 32);
    // Saw / Hammer tools detail
    ctx.fillStyle = '#64748b';
    ctx.fillRect(5, 5, 8, 4);
    ctx.fillStyle = '#785027';
    ctx.fillRect(19, 19, 8, 3);
  });

  const furnaceFront = makeTex((ctx) => {
    ctx.fillStyle = '#686d75';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#52565e';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(0, y, 32, 1);
    // Hearth opening
    ctx.fillStyle = '#18181b';
    ctx.fillRect(7, 13, 18, 15);
    // Glowing embers
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(9, 21, 14, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(12, 22, 8, 3);
    // Top vent
    ctx.fillStyle = '#27272a';
    ctx.fillRect(9, 4, 14, 5);
  });

  const improvedFurnaceFront = makeTex((ctx) => {
    ctx.fillStyle = '#9b3c2d';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#cfc7bc';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(0, y, 32, 1);
    ctx.fillStyle = '#334155';
    ctx.fillRect(5, 3, 22, 26);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(8, 12, 16, 15);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(10, 19, 12, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(12, 20, 8, 4);
  });

  const chestWood = makeTex((ctx) => {
    ctx.fillStyle = '#9c6738';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#7a4d26';
    for (let y = 0; y < 32; y += 8) {
      ctx.fillRect(0, y, 32, 1);
    }
    ctx.strokeStyle = '#472b14';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 29, 29);
  });

  const smithingTop = makeTex((ctx) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(3, 3, 26, 26);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(8, 9, 16, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(5, 22, 7, 4);
  });

  return { benchTop, furnaceFront, improvedFurnaceFront, chestWood, smithingTop };
}

export class StationManager {
  public readonly container = new THREE.Group();
  public readonly stations: PlacedStation[] = [];
  public readonly ghostGroup = new THREE.Group();

  private ghostMesh: THREE.Mesh | null = null;
  private ghostCurrentKey = '';
  private ghostValidMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  private ghostInvalidMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  private textures: ReturnType<typeof createStationTextures>;
  private woodMat: THREE.MeshLambertMaterial;
  private benchTopMat: THREE.MeshLambertMaterial;
  private darkWoodMat: THREE.MeshLambertMaterial;
  private stoneMat: THREE.MeshLambertMaterial;
  private furnaceFrontMat: THREE.MeshLambertMaterial;
  private brickMat: THREE.MeshLambertMaterial;
  private improvedFrontMat: THREE.MeshLambertMaterial;
  private chestWoodMat: THREE.MeshLambertMaterial;
  private goldMat: THREE.MeshStandardMaterial;
  private ironMat: THREE.MeshStandardMaterial;
  private smithingTopMat: THREE.MeshStandardMaterial;
  private slateMat: THREE.MeshLambertMaterial;
  private chitinTrimMat: THREE.MeshStandardMaterial;
  private workbenchLevel = 1;
  private readonly chestLevels = new Map<string, number>();

  constructor() {
    this.textures = createStationTextures();
    this.woodMat = new THREE.MeshLambertMaterial({ color: 0x9c6c3c });
    this.benchTopMat = new THREE.MeshLambertMaterial({
      map: this.textures.benchTop,
    });
    this.darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x4b2f18 });
    this.stoneMat = new THREE.MeshLambertMaterial({ color: 0x6b6f76 });
    this.furnaceFrontMat = new THREE.MeshLambertMaterial({
      map: this.textures.furnaceFront,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.25,
    });
    this.brickMat = new THREE.MeshLambertMaterial({ color: 0x9f3d2f });
    this.improvedFrontMat = new THREE.MeshLambertMaterial({
      map: this.textures.improvedFurnaceFront,
      emissive: 0x9a3412,
      emissiveIntensity: 0.35,
    });
    this.chestWoodMat = new THREE.MeshLambertMaterial({
      map: this.textures.chestWood,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.32,
      metalness: 0.72,
    });
    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.42,
      metalness: 0.65,
    });

    this.smithingTopMat = new THREE.MeshStandardMaterial({
      map: this.textures.smithingTop,
      roughness: 0.42,
      metalness: 0.55,
    });
    this.slateMat = new THREE.MeshLambertMaterial({
      color: 0x1e293b,
    });
    this.chitinTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c44,
      emissive: 0x164e63,
      emissiveIntensity: 0.18,
      roughness: 0.35,
      metalness: 0.45,
    });

    this.ghostGroup.visible = false;
    this.container.add(this.ghostGroup);
  }

  public getById(id: string): PlacedStation | undefined {
    return this.stations.find((s) => s.id === id);
  }

  public setWorkbenchLevel(level: number): void {
    const next = Math.max(1, Math.min(3, Math.floor(level)));
    if (next === this.workbenchLevel) return;
    this.workbenchLevel = next;
    for (const s of this.stations) {
      if (s.kind === 'workbench') {
        this.rebuildStationMesh(s);
      }
    }
  }

  public setChestLevel(chestId: string, level: number): void {
    const next = Math.max(1, Math.min(2, Math.floor(level)));
    if ((this.chestLevels.get(chestId) ?? 1) === next) return;
    this.chestLevels.set(chestId, next);
    const s = this.getById(chestId);
    if (s && s.kind === 'chest') {
      this.rebuildStationMesh(s);
      if (s.partnerId) {
        const p = this.getById(s.partnerId);
        if (p) this.rebuildStationMesh(p);
      }
    }
  }

  public tickAnimations(dt: number, activeGrinderIds: Set<string>): void {
    for (const s of this.stations) {
      if (s.kind !== 'grinder') continue;
      if (!activeGrinderIds.has(s.id)) continue;
      const roller = s.mesh.getObjectByName('grinderRoller');
      if (roller) {
        roller.rotation.x += dt * 7.5;
      }
      const crank = s.mesh.getObjectByName('grinderCrank');
      if (crank) {
        crank.rotation.x += dt * 7.5;
      }
    }
  }

  private buildStationMesh(station: PlacedStationInfo, partner?: PlacedStationInfo): THREE.Group {
    const group = new THREE.Group();
    const w = station.halfW * 2;
    const d = station.halfD * 2;
    const h = station.height;

    if (station.kind === 'workbench') {
      const topH = 0.18;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(w, topH, d),
        [this.woodMat, this.woodMat, this.benchTopMat, this.darkWoodMat, this.woodMat, this.woodMat],
      );
      top.position.set(0, h - topH / 2, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

      const legW = w * 0.18;
      const legH = h - topH;
      const ox = w * 0.34;
      const oz = d * 0.34;
      for (const [lx, lz] of [
        [-ox, -oz],
        [ox, -oz],
        [-ox, oz],
        [ox, oz],
      ]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legW), this.darkWoodMat);
        leg.position.set(lx, legH / 2, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        group.add(leg);
      }

      const shelf = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.06, d * 0.78), this.woodMat);
      shelf.position.set(0, legH * 0.35, 0);
      shelf.receiveShadow = true;
      group.add(shelf);

      if (this.workbenchLevel >= 2) {
        const trimMat = this.workbenchLevel >= 3 ? this.goldMat : this.chitinTrimMat;
        for (const [cx, cz] of [
          [-w * 0.46, -d * 0.46],
          [w * 0.46, -d * 0.46],
          [-w * 0.46, d * 0.46],
          [w * 0.46, d * 0.46],
        ]) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), trimMat);
          cap.position.set(cx, h - topH * 0.4, cz);
          group.add(cap);
        }
        const vice = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), this.ironMat);
        vice.position.set(w * 0.3, h + 0.04, d * 0.36);
        group.add(vice);
      }
      if (this.workbenchLevel >= 3) {
        const gem = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.06, 0.14),
          new THREE.MeshStandardMaterial({
            color: 0xf472b6,
            emissive: 0xc026d3,
            emissiveIntensity: 0.8,
          }),
        );
        gem.position.set(0, h + 0.025, 0);
        group.add(gem);
      }
      return group;
    }

    if (station.kind === 'grinder') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, h * 0.56, d * 0.9), this.darkWoodMat);
      base.position.set(0, (h * 0.56) / 2, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const chute = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.16, d * 0.24), this.ironMat);
      chute.position.set(0, 0.22, d * 0.42);
      chute.rotation.x = 0.28;
      group.add(chute);

      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, h * 0.42, d * 0.86), this.ironMat);
      frameL.position.set(-w * 0.38, h * 0.72, 0);
      frameL.castShadow = true;
      group.add(frameL);
      const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.1, h * 0.42, d * 0.86), this.ironMat);
      frameR.position.set(w * 0.38, h * 0.72, 0);
      frameR.castShadow = true;
      group.add(frameR);

      const hopperRim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.1, d * 0.84), this.slateMat);
      hopperRim.position.set(0, h - 0.05, 0);
      group.add(hopperRim);

      // Toothed rotating steel roller inside grinder cavity
      const rollerGroup = new THREE.Group();
      rollerGroup.name = 'grinderRoller';
      rollerGroup.position.set(0, h * 0.74, 0);
      const axle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.14, 0.14), this.ironMat);
      rollerGroup.add(axle);
      for (let ti = -2; ti <= 2; ti++) {
        const toothRing = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.3, 0.3),
          this.goldMat,
        );
        toothRing.position.set(ti * 0.11, 0, 0);
        toothRing.rotation.x = ti * 0.45;
        rollerGroup.add(toothRing);
      }
      group.add(rollerGroup);

      // Side hand crank
      const crankGroup = new THREE.Group();
      crankGroup.name = 'grinderCrank';
      crankGroup.position.set(w * 0.48, h * 0.74, 0);
      const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), this.ironMat);
      crankArm.position.set(0.03, 0.1, 0);
      crankGroup.add(crankArm);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), this.woodMat);
      handle.position.set(0.09, 0.21, 0);
      crankGroup.add(handle);
      group.add(crankGroup);

      return group;
    }

    if (station.kind === 'furnace' || station.kind === 'improved_furnace') {
      const isImp = station.kind === 'improved_furnace';
      const sideMat = isImp ? this.brickMat : this.stoneMat;
      const frontMat = isImp ? this.improvedFrontMat : this.furnaceFrontMat;
      const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.88, d), mats);
      body.position.set(0, (h * 0.88) / 2, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const capMat = isImp ? this.ironMat : sideMat;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, h * 0.14, d * 0.84), capMat);
      cap.position.set(0, h - (h * 0.14) / 2, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      group.add(cap);

      return group;
    }

    if (station.kind === 'smithing_table') {
      const topH = 0.2;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(w, topH, d),
        [
          this.slateMat,
          this.slateMat,
          this.smithingTopMat,
          this.darkWoodMat,
          this.slateMat,
          this.slateMat,
        ],
      );
      top.position.set(0, h - topH / 2, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

      const anvilBase = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.42, 0.14, d * 0.28),
        this.ironMat,
      );
      anvilBase.position.set(0, h + 0.06, 0);
      anvilBase.castShadow = true;
      group.add(anvilBase);

      const legW = w * 0.18;
      const legH = h - topH;
      const ox = w * 0.34;
      const oz = d * 0.34;
      for (const [lx, lz] of [
        [-ox, -oz],
        [ox, -oz],
        [-ox, oz],
        [ox, oz],
      ]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legW), this.darkWoodMat);
        leg.position.set(lx, legH / 2, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        group.add(leg);
      }
      return group;
    }

    if (station.kind === 'totem') {
      const baseStone = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.92, 0.24, d * 0.92),
        this.stoneMat,
      );
      baseStone.position.set(0, 0.12, 0);
      baseStone.castShadow = true;
      baseStone.receiveShadow = true;
      group.add(baseStone);

      const stepStone = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.14, d * 0.72),
        this.slateMat,
      );
      stepStone.position.set(0, 0.31, 0);
      stepStone.castShadow = true;
      stepStone.receiveShadow = true;
      group.add(stepStone);

      const trunk = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.44, 0.86, d * 0.44),
        this.darkWoodMat,
      );
      trunk.position.set(0, 0.81, 0);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.56, 0.36, d * 0.52),
        this.woodMat,
      );
      head.position.set(0, 1.18, 0);
      head.castShadow = true;
      head.receiveShadow = true;
      group.add(head);

      const wings = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.88, 0.14, d * 0.2),
        this.ironMat,
      );
      wings.position.set(0, 1.0, 0);
      wings.castShadow = true;
      group.add(wings);

      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xd946ef,
        emissive: 0xa855f7,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      });

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), glowMat);
      core.name = 'totemGlow';
      core.position.set(0, 0.8, d * 0.18);
      group.add(core);

      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.06), glowMat);
      eyeL.name = 'totemGlow';
      eyeL.position.set(-0.1, 1.2, d * 0.26);
      group.add(eyeL);

      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.06), glowMat);
      eyeR.name = 'totemGlow';
      eyeR.position.set(0.1, 1.2, d * 0.26);
      group.add(eyeR);

      const capGem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glowMat);
      capGem.name = 'totemGlow';
      capGem.position.set(0, 1.42, 0);
      group.add(capGem);

      return group;
    }

    // Chest (single or paired visual)
    const chestLv = Math.max(
      this.chestLevels.get(station.id) ?? 1,
      partner ? this.chestLevels.get(partner.id) ?? 1 : 1,
    );
    const chestTrimMat = chestLv >= 2 ? this.chitinTrimMat : this.darkWoodMat;
    const claspMat = chestLv >= 2
      ? new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0f766e,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.65,
        })
      : this.goldMat;
    const baseH = h * 0.62;
    const lidH = h * 0.36;

    if (partner) {
      // Render ONE unified double chest mesh on the lower-id chest; partner stays invisible with active collider/raycast bounds
      if (station.id > partner.id) {
        return group;
      }
      const dxWorld = partner.x - station.x;
      const dzWorld = partner.z - station.z;
      const cosR = Math.cos(station.rotY);
      const sinR = Math.sin(station.rotY);
      const localDx = dxWorld * cosR - dzWorld * sinR;
      const localDz = dxWorld * sinR + dzWorld * cosR;
      const dist = Math.hypot(localDx, localDz);

      if (dist > 0.1) {
        const alongX = Math.abs(localDx) >= Math.abs(localDz);
        const spanW = alongX ? dist + w : w;
        const spanD = alongX ? d : dist + d;
        const cx = localDx * 0.5;
        const cz = localDz * 0.5;

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(spanW, baseH, spanD),
          this.chestWoodMat,
        );
        base.position.set(cx, baseH / 2, cz);
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        const lid = new THREE.Mesh(
          new THREE.BoxGeometry(spanW * 1.015, lidH, spanD * 1.015),
          this.chestWoodMat,
        );
        lid.position.set(cx, baseH + lidH / 2, cz);
        lid.castShadow = true;
        lid.receiveShadow = true;
        group.add(lid);

        const band = new THREE.Mesh(
          new THREE.BoxGeometry(spanW * 1.022, 0.05, spanD * 1.022),
          chestTrimMat,
        );
        band.position.set(cx, baseH, cz);
        group.add(band);

        // Two subtle iron/chitin reinforcement bands on left/right halves
        for (const offsetFrac of [-0.26, 0.26]) {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(
              alongX ? 0.06 : spanW * 1.025,
              h * 0.99,
              alongX ? spanD * 1.025 : 0.06,
            ),
            chestLv >= 2 ? this.chitinTrimMat : this.ironMat,
          );
          strap.position.set(
            cx + (alongX ? spanW * offsetFrac : 0),
            (baseH + lidH) * 0.5,
            cz + (alongX ? 0 : spanD * offsetFrac),
          );
          group.add(strap);
        }

        // Centered clasp on front face
        const clasp = new THREE.Mesh(
          new THREE.BoxGeometry(alongX ? 0.12 : 0.06, 0.15, alongX ? 0.06 : 0.12),
          claspMat,
        );
        clasp.position.set(
          cx + (alongX ? 0 : spanW / 2 + 0.02),
          baseH - 0.01,
          cz + (alongX ? spanD / 2 + 0.02 : 0),
        );
        group.add(clasp);

        return group;
      }
    }

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), this.chestWoodMat);
    base.position.set(0, baseH / 2, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, lidH, d * 1.02), this.chestWoodMat);
    lid.position.set(0, baseH + lidH / 2, 0);
    lid.castShadow = true;
    lid.receiveShadow = true;
    group.add(lid);

    const band = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, 0.05, d * 1.03), chestTrimMat);
    band.position.set(0, baseH, 0);
    group.add(band);

    if (chestLv >= 2) {
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 1.035, h * 0.98, 0.07), this.chitinTrimMat);
      sideTrim.position.set(0, h * 0.5, 0);
      group.add(sideTrim);
    }

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.05), claspMat);
    clasp.position.set(0, baseH - 0.01, d / 2 + 0.02);
    group.add(clasp);

    return group;
  }

  private rebuildStationMesh(station: PlacedStation) {
    this.container.remove(station.mesh);
    const partner = station.partnerId ? this.getById(station.partnerId) : undefined;
    const mesh = this.buildStationMesh(station, partner);
    mesh.position.set(station.x, station.y, station.z);
    mesh.rotation.y = station.rotY;
    station.mesh = mesh;
    this.container.add(mesh);
  }

  private snapCardinalYaw(playerYaw: number): number {
    // Orient front (+Z in local coords) back toward the player
    const facePlayer = playerYaw;
    return Math.round(facePlayer / (Math.PI / 2)) * (Math.PI / 2);
  }

  public computePlacement(
    kind: StationKind,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    world: VoxelWorld,
    buildings: BuildingManager,
    playerPos: THREE.Vector3,
    playerYaw: number,
  ): StationPlacement | null {
    const maxDist = 5.4;
    const bHit = buildings.raycastBuilding(origin, dir, maxDist);
    const sHit = this.raycastStation(origin, dir, maxDist);
    const wHit = world.raycast(origin, dir, maxDist);

    const bDist = bHit ? bHit.distance : Infinity;
    const sDist = sHit ? sHit.distance : Infinity;
    const wDist = wHit ? wHit.distance : Infinity;
    const minDist = Math.min(bDist, sDist, wDist);
    if (!Number.isFinite(minDist)) return null;

    const rotY = this.snapCardinalYaw(playerYaw);
    const height = STATION_HEIGHTS[kind];

    let x = 0;
    let y = 0;
    let z = 0;
    let halfW = 0.43;
    let halfD = 0.43;
    let onFoundation = false;

    if (sDist <= bDist && sDist <= wDist && sHit) {
      const ref = sHit.station;
      onFoundation = ref.onFoundation;
      halfW = ref.onFoundation ? 0.37 : 0.43;
      halfD = ref.onFoundation ? 0.37 : 0.43;
      if (Math.abs(sHit.normal.y) > 0.7) {
        x = ref.x;
        z = ref.z;
        y = sHit.normal.y > 0 ? ref.y + ref.height : ref.y - height;
      } else {
        const step = onFoundation ? 0.78 : 1.0;
        x = ref.x + Math.round(sHit.normal.x) * step;
        z = ref.z + Math.round(sHit.normal.z) * step;
        y = ref.y;
      }
    } else if (bDist <= wDist && bHit) {
      const piece = bHit.piece;
      if (piece.kind === 'foundation' || piece.kind === 'roof') {
        // Snap cleanly inside one of the 4 interior wall-safe quadrants of the 2x2 tile
        const cx = piece.gx + 1;
        const cz = piece.gz + 1;
        const offsetX = bHit.point.x >= cx ? 0.39 : -0.39;
        const offsetZ = bHit.point.z >= cz ? 0.39 : -0.39;
        x = cx + offsetX;
        z = cz + offsetZ;
        y = piece.boxMax.y;
        halfW = 0.37;
        halfD = 0.37;
        onFoundation = true;
      } else {
        // Hit a wall/door/window — check if there is a foundation right beside hitPoint inside
        const pt = bHit.point.clone().addScaledVector(bHit.normal, 0.45);
        const nearFound = buildings.findNearestFoundation(pt.x, pt.y, pt.z);
        if (nearFound) {
          const cx = nearFound.gx + 1;
          const cz = nearFound.gz + 1;
          x = cx + (pt.x >= cx ? 0.39 : -0.39);
          z = cz + (pt.z >= cz ? 0.39 : -0.39);
          y = nearFound.boxMax.y;
          halfW = 0.37;
          halfD = 0.37;
          onFoundation = true;
        } else {
          x = Math.floor(pt.x) + 0.5;
          z = Math.floor(pt.z) + 0.5;
          y = Math.floor(pt.y);
        }
      }
    } else if (wHit) {
      const hitOnSnow =
        world.getBlock(wHit.blockPos[0], wHit.blockPos[1], wHit.blockPos[2]) === BlockId.SnowLayer;
      const px = hitOnSnow ? wHit.blockPos[0] : wHit.placePos[0];
      const py = hitOnSnow ? wHit.blockPos[1] : wHit.placePos[1];
      const pz = hitOnSnow ? wHit.blockPos[2] : wHit.placePos[2];
      // Check if that spot actually sits on top of a foundation!
      const nearFound = buildings.pieces.find(
        (p) =>
          (p.kind === 'foundation' || p.kind === 'roof') &&
          px + 0.5 >= p.boxMin.x &&
          px + 0.5 <= p.boxMax.x &&
          pz + 0.5 >= p.boxMin.z &&
          pz + 0.5 <= p.boxMax.z &&
          Math.abs(py - Math.floor(p.boxMax.y)) <= 1,
      );
      if (nearFound) {
        const cx = nearFound.gx + 1;
        const cz = nearFound.gz + 1;
        const hitX = origin.x + dir.x * wHit.distance;
        const hitZ = origin.z + dir.z * wHit.distance;
        x = cx + (hitX >= cx ? 0.39 : -0.39);
        z = cz + (hitZ >= cz ? 0.39 : -0.39);
        y = nearFound.boxMax.y;
        halfW = 0.37;
        halfD = 0.37;
        onFoundation = true;
      } else {
        x = px + 0.5;
        y = py;
        z = pz + 0.5;
      }
    }

    // Validate against player capsule, existing stations, building walls/roofs, and solid terrain
    const boxMin = new THREE.Vector3(x - halfW, y + 0.02, z - halfD);
    const boxMax = new THREE.Vector3(x + halfW, y + height - 0.02, z + halfD);

    const overlapsPlayer =
      playerPos.x + 0.29 > boxMin.x &&
      playerPos.x - 0.29 < boxMax.x &&
      playerPos.z + 0.29 > boxMin.z &&
      playerPos.z - 0.29 < boxMax.z &&
      playerPos.y + 1.72 > boxMin.y &&
      playerPos.y < boxMax.y;

    let valid = !overlapsPlayer;

    if (valid) {
      for (const s of this.stations) {
        if (
          boxMax.x > s.boxMin.x + 0.01 &&
          boxMin.x < s.boxMax.x - 0.01 &&
          boxMax.z > s.boxMin.z + 0.01 &&
          boxMin.z < s.boxMax.z - 0.01 &&
          boxMax.y > s.boxMin.y + 0.01 &&
          boxMin.y < s.boxMax.y - 0.01
        ) {
          valid = false;
          break;
        }
      }
    }

    if (valid) {
      for (const p of buildings.pieces) {
        if (
          boxMax.x > p.boxMin.x + 0.01 &&
          boxMin.x < p.boxMax.x - 0.01 &&
          boxMax.z > p.boxMin.z + 0.01 &&
          boxMin.z < p.boxMax.z - 0.01 &&
          boxMax.y > p.boxMin.y + 0.02 &&
          boxMin.y < p.boxMax.y - 0.02
        ) {
          valid = false;
          break;
        }
      }
    }

    if (valid) {
      const minBx = Math.floor(boxMin.x + 0.01);
      const maxBx = Math.floor(boxMax.x - 0.01);
      const minBy = Math.floor(boxMin.y + 0.02);
      const maxBy = Math.floor(boxMax.y - 0.02);
      const minBz = Math.floor(boxMin.z + 0.01);
      const maxBz = Math.floor(boxMax.z - 0.01);
      for (let bx = minBx; bx <= maxBx && valid; bx++) {
        for (let by = minBy; by <= maxBy && valid; by++) {
          for (let bz = minBz; bz <= maxBz && valid; bz++) {
            const bid = world.getBlock(bx, by, bz) as BlockId;
            if (bid !== BlockId.Air && bid !== BlockId.SnowLayer) {
              valid = false;
            }
          }
        }
      }
    }

    return { valid, x, y, z, rotY, halfW, height, halfD, onFoundation };
  }

  public overlapsBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    pad = 0.02,
  ): boolean {
    for (const s of this.stations) {
      if (
        maxX > s.boxMin.x + pad &&
        minX < s.boxMax.x - pad &&
        maxZ > s.boxMin.z + pad &&
        minZ < s.boxMax.z - pad &&
        maxY > s.boxMin.y + pad &&
        minY < s.boxMax.y - pad
      ) {
        return true;
      }
    }
    return false;
  }

  public updateGhost(
    visible: boolean,
    kind: StationKind | null,
    placement: StationPlacement | null,
  ) {
    if (!visible || !kind || !placement) {
      this.ghostGroup.visible = false;
      return;
    }

    const key = `${kind}_${placement.halfW.toFixed(2)}`;
    if (this.ghostCurrentKey !== key || !this.ghostMesh) {
      this.ghostGroup.clear();
      this.ghostCurrentKey = key;
      const geo = new THREE.BoxGeometry(
        placement.halfW * 2,
        placement.height,
        placement.halfD * 2,
      );
      this.ghostMesh = new THREE.Mesh(geo, this.ghostValidMat);
      this.ghostMesh.position.y = placement.height / 2;
      this.ghostGroup.add(this.ghostMesh);
    }

    this.ghostGroup.visible = true;
    this.ghostGroup.position.set(placement.x, placement.y, placement.z);
    this.ghostGroup.rotation.y = placement.rotY;
    this.ghostMesh.material = placement.valid ? this.ghostValidMat : this.ghostInvalidMat;
  }

  public placeStation(
    kind: StationKind,
    placement: StationPlacement,
  ): PlacedStation {
    const info: PlacedStationInfo = {
      id: `stn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      x: placement.x,
      y: placement.y,
      z: placement.z,
      rotY: placement.rotY,
      halfW: placement.halfW,
      height: placement.height,
      halfD: placement.halfD,
      onFoundation: placement.onFoundation,
      partnerId: null,
    };

    const mesh = this.buildStationMesh(info);
    mesh.position.set(info.x, info.y, info.z);
    mesh.rotation.y = info.rotY;
    this.container.add(mesh);

    const station: PlacedStation = {
      ...info,
      mesh,
      boxMin: new THREE.Vector3(info.x - info.halfW, info.y, info.z - info.halfD),
      boxMax: new THREE.Vector3(
        info.x + info.halfW,
        info.y + info.height,
        info.z + info.halfD,
      ),
    };
    this.stations.push(station);
    return station;
  }

  public addRemoteStation(info: PlacedStationInfo): void {
    if (this.stations.some((s) => s.id === info.id)) return;
    const partner = info.partnerId ? this.getById(info.partnerId) : undefined;
    const mesh = this.buildStationMesh(info, partner);
    mesh.position.set(info.x, info.y, info.z);
    mesh.rotation.y = info.rotY;
    this.container.add(mesh);
    const station: PlacedStation = {
      ...info,
      mesh,
      boxMin: new THREE.Vector3(info.x - info.halfW, info.y, info.z - info.halfD),
      boxMax: new THREE.Vector3(
        info.x + info.halfW,
        info.y + info.height,
        info.z + info.halfD,
      ),
    };
    this.stations.push(station);
    if (partner && partner.kind === 'chest' && partner.partnerId !== info.id) {
      partner.partnerId = info.id;
      this.rebuildStationMesh(partner);
      this.rebuildStationMesh(station);
    }
  }

  public findAdjacentSingleChest(chest: PlacedStation): PlacedStation | null {
    for (const s of this.stations) {
      if (s.id === chest.id || s.kind !== 'chest' || s.partnerId !== null) continue;
      if (Math.abs(s.y - chest.y) > 0.04) continue;
      if (Boolean(s.onFoundation) !== Boolean(chest.onFoundation)) continue;
      const dx = Math.abs(s.x - chest.x);
      const dz = Math.abs(s.z - chest.z);
      // Supports same-foundation side-by-side (0.78m), terrain side-by-side (1.0m), and cross-foundation (1.22m)
      const alignedX = dx >= 0.65 && dx <= 1.28 && dz <= 0.22;
      const alignedZ = dz >= 0.65 && dz <= 1.28 && dx <= 0.22;
      if (alignedX || alignedZ) {
        return s;
      }
    }
    return null;
  }

  public pairChests(idA: string, idB: string): boolean {
    const a = this.getById(idA);
    const b = this.getById(idB);
    if (!a || !b || a.kind !== 'chest' || b.kind !== 'chest') return false;

    // Align facing rotation so both halves share the same front direction
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    if (Math.abs(dx) >= Math.abs(dz)) {
      // Paired along X -> face +Z or -Z
      const facing = Math.cos(a.rotY) >= 0 ? 0 : Math.PI;
      a.rotY = facing;
      b.rotY = facing;
    } else {
      // Paired along Z -> face +X or -X
      const facing = Math.sin(a.rotY) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      a.rotY = facing;
      b.rotY = facing;
    }

    a.partnerId = b.id;
    b.partnerId = a.id;
    this.rebuildStationMesh(a);
    this.rebuildStationMesh(b);
    return true;
  }

  public unpairChest(id: string): string | null {
    const a = this.getById(id);
    if (!a || !a.partnerId) return null;
    const partnerId = a.partnerId;
    const b = this.getById(partnerId);
    a.partnerId = null;
    this.rebuildStationMesh(a);
    if (b) {
      b.partnerId = null;
      this.rebuildStationMesh(b);
    }
    return partnerId;
  }

  public removeStation(id: string): PlacedStation | null {
    const idx = this.stations.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const [removed] = this.stations.splice(idx, 1);
    this.container.remove(removed.mesh);
    if (removed.partnerId) {
      const partner = this.getById(removed.partnerId);
      if (partner) {
        partner.partnerId = null;
        this.rebuildStationMesh(partner);
      }
    }
    return removed;
  }

  public raycastStation(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.5,
  ): StationRayHit | null {
    let best: StationRayHit | null = null;
    const invDirX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invDirY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invDirZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (const s of this.stations) {
      const t1 = (s.boxMin.x - origin.x) * invDirX;
      const t2 = (s.boxMax.x - origin.x) * invDirX;
      const t3 = (s.boxMin.y - origin.y) * invDirY;
      const t4 = (s.boxMax.y - origin.y) * invDirY;
      const t5 = (s.boxMin.z - origin.z) * invDirZ;
      const t6 = (s.boxMax.z - origin.z) * invDirZ;

      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);

      const tmin = Math.max(tminX, tminY, tminZ);
      const tmax = Math.min(tmaxX, tmaxY, tmaxZ);
      if (tmax < 0 || tmin > tmax || tmin > maxDist || tmin < 0) continue;
      if (best && tmin >= best.distance) continue;

      const normal = new THREE.Vector3(0, 0, 0);
      if (tmin === tminX) normal.x = dir.x > 0 ? -1 : 1;
      else if (tmin === tminY) normal.y = dir.y > 0 ? -1 : 1;
      else normal.z = dir.z > 0 ? -1 : 1;

      const point = origin.clone().addScaledVector(dir, tmin);
      best = { station: s, distance: tmin, point, normal };
    }

    return best;
  }

  public collidesBox(
    x: number,
    y: number,
    z: number,
    halfW: number,
    height: number,
  ): boolean {
    const pMinX = x - halfW;
    const pMaxX = x + halfW;
    const pMinY = y;
    const pMaxY = y + height;
    const pMinZ = z - halfW;
    const pMaxZ = z + halfW;

    for (const s of this.stations) {
      if (
        pMaxX > s.boxMin.x &&
        pMinX < s.boxMax.x &&
        pMaxZ > s.boxMin.z &&
        pMinZ < s.boxMax.z &&
        pMaxY > s.boxMin.y &&
        pMinY < s.boxMax.y
      ) {
        return true;
      }
    }
    return false;
  }

  public getTopAt(
    x: number,
    y: number,
    z: number,
    halfW: number,
  ): number | null {
    let bestTop: number | null = null;
    for (const s of this.stations) {
      if (
        x + halfW > s.boxMin.x &&
        x - halfW < s.boxMax.x &&
        z + halfW > s.boxMin.z &&
        z - halfW < s.boxMax.z
      ) {
        const top = s.boxMax.y;
        if (y >= top - 0.35 && y <= top + 0.15) {
          if (bestTop === null || top > bestTop) bestTop = top;
        }
      }
    }
    return bestTop;
  }

  public hasStationNear(
    pos: THREE.Vector3,
    radius: number,
    kinds: StationKind[],
  ): boolean {
    for (const s of this.stations) {
      if (!kinds.includes(s.kind)) continue;
      if (
        Math.hypot(s.x - pos.x, s.z - pos.z) <= radius &&
        Math.abs(s.y - pos.y) <= 3.5
      ) {
        return true;
      }
    }
    return false;
  }

  public setTotemLit(id: string, lit: boolean): void {
    const s = this.getById(id);
    if (!s || s.kind !== 'totem') return;
    s.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.name === 'totemGlow') {
        const mat = obj.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = lit ? 1.4 : 0.08;
        mat.color.setHex(lit ? 0xd946ef : 0x52525b);
        mat.emissive.setHex(lit ? 0xa855f7 : 0x18181b);
      }
    });
  }

  public exportStations(): PlacedStationInfo[] {
    return this.stations.map((s) => ({
      id: s.id,
      kind: s.kind,
      x: s.x,
      y: s.y,
      z: s.z,
      rotY: s.rotY,
      halfW: s.halfW,
      height: s.height,
      halfD: s.halfD,
      onFoundation: s.onFoundation,
      partnerId: s.partnerId,
    }));
  }

  public importStations(list: PlacedStationInfo[]): void {
    for (const s of this.stations) {
      this.container.remove(s.mesh);
    }
    this.stations.length = 0;
    const byId = new Map<string, PlacedStation>();
    for (const info of list) {
      const dummyGroup = new THREE.Group();
      const station: PlacedStation = {
        ...info,
        mesh: dummyGroup,
        boxMin: new THREE.Vector3(info.x - info.halfW, info.y, info.z - info.halfD),
        boxMax: new THREE.Vector3(info.x + info.halfW, info.y + info.height, info.z + info.halfD),
      };
      this.stations.push(station);
      byId.set(info.id, station);
    }
    for (const st of this.stations) {
      const partner = st.partnerId ? byId.get(st.partnerId) : undefined;
      const mesh = this.buildStationMesh(st, partner);
      mesh.position.set(st.x, st.y, st.z);
      mesh.rotation.y = st.rotY;
      st.mesh = mesh;
      this.container.add(mesh);
    }
  }

  public cullByDistance(playerPos: THREE.Vector3, maxDistSq: number): void {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (let i = 0; i < this.stations.length; i++) {
      const s = this.stations[i];
      const dx = s.x - px;
      const dz = s.z - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (s.mesh.visible !== vis) s.mesh.visible = vis;
    }
  }
}

export interface PlacedSign extends PlacedSignInfo {
  mesh: THREE.Group;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
  tex: THREE.CanvasTexture | null;
  canvas: HTMLCanvasElement | null;
}

export interface SignRayHit {
  sign: PlacedSign;
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface SignPlacement {
  valid: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  isWall: boolean;
  isHanging: boolean;
}

function drawSignPlaqueCanvas(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  // Rich plank backdrop
  ctx.fillStyle = '#c59254';
  ctx.fillRect(0, 0, w, h);
  // Subtle wood grain strips
  ctx.fillStyle = '#b47f42';
  for (let y = 16; y < h; y += 26) {
    ctx.fillRect(4, y, w - 8, 3);
  }
  // Carved dark frame border
  ctx.strokeStyle = '#5a3619';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Render up to 4 wrapped lines
  const rawLines = (text || '').split('\n');
  const lines: string[] = [];
  ctx.font = 'bold 24px "Segoe UI", sans-serif';
  for (const raw of rawLines) {
    const words = raw.split(/\s+/);
    let current = '';
    for (const word of words) {
      const probe = current ? `${current} ${word}` : word;
      if (ctx.measureText(probe).width > w - 34 && current) {
        lines.push(current);
        current = word;
      } else {
        current = probe;
      }
      if (lines.length >= 4) break;
    }
    if (current && lines.length < 4) lines.push(current);
    if (lines.length >= 4) break;
  }

  ctx.fillStyle = '#1f1208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = 26;
  const startY = h / 2 - ((Math.max(1, lines.length) - 1) * lineH) / 2;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i].slice(0, 26), w / 2, startY + i * lineH);
  }
}

export class SignManager {
  public readonly container = new THREE.Group();
  public readonly signs: PlacedSign[] = [];
  public readonly ghostGroup = new THREE.Group();

  private ghostMesh: THREE.Mesh | null = null;
  private ghostWallKey = '';
  private ghostValidMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  private ghostInvalidMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  private postMat = new THREE.MeshLambertMaterial({ color: 0x6b4320 });
  private frameMat = new THREE.MeshLambertMaterial({ color: 0x8d5b30 });
  private chainMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    roughness: 0.42,
    metalness: 0.72,
  });

  constructor() {
    this.ghostGroup.visible = false;
    this.container.add(this.ghostGroup);
  }

  public getById(id: string): PlacedSign | undefined {
    return this.signs.find((s) => s.id === id);
  }

  private buildSignMesh(info: PlacedSignInfo): {
    mesh: THREE.Group;
    tex: THREE.CanvasTexture | null;
    canvas: HTMLCanvasElement | null;
    boxMin: THREE.Vector3;
    boxMax: THREE.Vector3;
  } {
    const group = new THREE.Group();
    let tex: THREE.CanvasTexture | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let faceMat: THREE.MeshLambertMaterial = this.frameMat;

    if (typeof document !== 'undefined') {
      canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      drawSignPlaqueCanvas(canvas, info.text);
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      faceMat = new THREE.MeshLambertMaterial({ map: tex });
    }

    const boardMats = [
      this.frameMat,
      this.frameMat,
      this.frameMat,
      this.frameMat,
      faceMat,
      this.frameMat,
    ];

    if (info.isWall) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.08), boardMats);
      board.position.set(0, 0, 0.04);
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);

      const cosR = Math.abs(Math.cos(info.rotY));
      const sinR = Math.abs(Math.sin(info.rotY));
      const hx = Math.max(0.18, 0.44 * cosR + 0.1 * sinR);
      const hz = Math.max(0.18, 0.44 * sinR + 0.1 * cosR);
      return {
        mesh: group,
        tex,
        canvas,
        boxMin: new THREE.Vector3(info.x - hx, info.y - 0.25, info.z - hz),
        boxMax: new THREE.Vector3(info.x + hx, info.y + 0.25, info.z + hz),
      };
    } else if (info.isHanging) {
      // Twin iron chains hanging downward from the ceiling surface at local y = 0
      const ringGeo = new THREE.BoxGeometry(0.068, 0.055, 0.068);
      const rodGeo = new THREE.BoxGeometry(0.036, 0.36, 0.036);
      for (const cx of [-0.31, 0.31]) {
        const rod = new THREE.Mesh(rodGeo, this.chainMat);
        rod.position.set(cx, -0.18, 0);
        rod.castShadow = true;
        group.add(rod);
        for (const ly of [-0.04, -0.15, -0.26]) {
          const link = new THREE.Mesh(ringGeo, this.chainMat);
          link.position.set(cx, ly, 0);
          link.rotation.y = ly * 10;
          link.castShadow = true;
          group.add(link);
        }
      }

      const hangingMats = [
        this.frameMat,
        this.frameMat,
        this.frameMat,
        this.frameMat,
        faceMat,
        faceMat,
      ];
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.46, 0.08), hangingMats);
      board.position.set(0, -0.57, 0);
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);

      const cosR = Math.abs(Math.cos(info.rotY));
      const sinR = Math.abs(Math.sin(info.rotY));
      const hx = Math.max(0.22, 0.45 * cosR + 0.1 * sinR);
      const hz = Math.max(0.22, 0.45 * sinR + 0.1 * cosR);
      return {
        mesh: group,
        tex,
        canvas,
        boxMin: new THREE.Vector3(info.x - hx, info.y - 0.82, info.z - hz),
        boxMax: new THREE.Vector3(info.x + hx, info.y, info.z + hz),
      };
    } else {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.64, 0.12), this.postMat);
      post.position.set(0, 0.32, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const board = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.46, 0.09), boardMats);
      board.position.set(0, 0.78, 0);
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);

      const cosR = Math.abs(Math.cos(info.rotY));
      const sinR = Math.abs(Math.sin(info.rotY));
      const hx = Math.max(0.22, 0.45 * cosR + 0.1 * sinR);
      const hz = Math.max(0.22, 0.45 * sinR + 0.1 * cosR);
      return {
        mesh: group,
        tex,
        canvas,
        boxMin: new THREE.Vector3(info.x - hx, info.y, info.z - hz),
        boxMax: new THREE.Vector3(info.x + hx, info.y + 1.04, info.z + hz),
      };
    }
  }

  public computePlacement(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    world: VoxelWorld,
    buildings: BuildingManager,
    playerYaw: number,
  ): SignPlacement | null {
    const maxDist = 5.4;
    const bHit = buildings.raycastBuilding(origin, dir, maxDist);
    const wHit = world.raycast(origin, dir, maxDist);
    const bDist = bHit ? bHit.distance : Infinity;
    const wDist = wHit ? wHit.distance : Infinity;
    const minDist = Math.min(bDist, wDist);
    if (!Number.isFinite(minDist)) return null;

    if (bDist <= wDist && bHit) {
      const p = bHit.piece;
      if (p.kind === 'foundation' || p.kind === 'roof') {
        if (bHit.normal.y < -0.5) {
          return {
            valid: true,
            x: bHit.point.x,
            y: p.boxMin.y,
            z: bHit.point.z,
            rotY: playerYaw,
            isWall: false,
            isHanging: true,
          };
        }
        return {
          valid: true,
          x: bHit.point.x,
          y: p.boxMax.y,
          z: bHit.point.z,
          rotY: playerYaw,
          isWall: false,
          isHanging: false,
        };
      }
      // Vertical building wall -> attach flat on hit surface facing outward
      const n = bHit.normal;
      if (Math.abs(n.y) < 0.5) {
        const rotY = Math.atan2(n.x, n.z);
        return {
          valid: true,
          x: bHit.point.x + n.x * 0.015,
          y: bHit.point.y,
          z: bHit.point.z + n.z * 0.015,
          rotY,
          isWall: true,
          isHanging: false,
        };
      }
    }

    if (wHit) {
      const [bx, by, bz] = wHit.blockPos;
      const [px, py, pz] = wHit.placePos;
      if (world.getBlock(bx, by, bz) === BlockId.SnowLayer && world.isSolid(bx, by - 1, bz)) {
        return {
          valid: true,
          x: bx + 0.5,
          y: by,
          z: bz + 0.5,
          rotY: Math.round(playerYaw / (Math.PI / 4)) * (Math.PI / 4),
          isWall: false,
          isHanging: false,
        };
      }
      const dx = px - bx;
      const dy = py - by;
      const dz = pz - bz;
      if (dy > 0) {
        return {
          valid: true,
          x: px + 0.5,
          y: py,
          z: pz + 0.5,
          rotY: Math.round(playerYaw / (Math.PI / 4)) * (Math.PI / 4),
          isWall: false,
          isHanging: false,
        };
      }
      if (dy < 0 && !world.isSolid(px, py, pz)) {
        return {
          valid: true,
          x: px + 0.5,
          y: by,
          z: pz + 0.5,
          rotY: Math.round(playerYaw / (Math.PI / 4)) * (Math.PI / 4),
          isWall: false,
          isHanging: true,
        };
      }
      if (dy === 0 && (dx !== 0 || dz !== 0)) {
        const rotY = Math.atan2(dx, dz);
        return {
          valid: true,
          x: bx + 0.5 + dx * 0.505,
          y: by + 0.55,
          z: bz + 0.5 + dz * 0.505,
          rotY,
          isWall: true,
          isHanging: false,
        };
      }
    }
    return null;
  }

  public updateGhost(visible: boolean, placement: SignPlacement | null) {
    if (!visible || !placement) {
      this.ghostGroup.visible = false;
      return;
    }
    const key = placement.isWall ? 'wall' : placement.isHanging ? 'hanging' : 'post';
    if (this.ghostWallKey !== key || !this.ghostMesh) {
      this.ghostGroup.clear();
      this.ghostWallKey = key;
      const geo = placement.isWall
        ? new THREE.BoxGeometry(0.86, 0.44, 0.08)
        : placement.isHanging
        ? new THREE.BoxGeometry(0.88, 0.82, 0.14)
        : new THREE.BoxGeometry(0.88, 0.96, 0.14);
      this.ghostMesh = new THREE.Mesh(geo, this.ghostValidMat);
      this.ghostMesh.position.y = placement.isWall ? 0 : placement.isHanging ? -0.41 : 0.48;
      this.ghostGroup.add(this.ghostMesh);
    }
    this.ghostGroup.visible = true;
    this.ghostGroup.position.set(placement.x, placement.y, placement.z);
    this.ghostGroup.rotation.y = placement.rotY;
    this.ghostMesh.material = placement.valid ? this.ghostValidMat : this.ghostInvalidMat;
  }

  public placeSign(placement: SignPlacement, text = 'Табличка'): PlacedSign {
    const info: PlacedSignInfo = {
      id: `sign_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: placement.x,
      y: placement.y,
      z: placement.z,
      rotY: placement.rotY,
      isWall: placement.isWall,
      isHanging: placement.isHanging,
      text,
    };
    const built = this.buildSignMesh(info);
    built.mesh.position.set(info.x, info.y, info.z);
    built.mesh.rotation.y = info.rotY;
    this.container.add(built.mesh);
    const sign: PlacedSign = {
      ...info,
      mesh: built.mesh,
      tex: built.tex,
      canvas: built.canvas,
      boxMin: built.boxMin,
      boxMax: built.boxMax,
    };
    this.signs.push(sign);
    return sign;
  }

  public updateSignText(id: string, text: string): boolean {
    const s = this.getById(id);
    if (!s) return false;
    s.text = text.slice(0, 120);
    if (s.canvas && s.tex) {
      drawSignPlaqueCanvas(s.canvas, s.text);
      s.tex.needsUpdate = true;
    }
    return true;
  }

  public upsertRemoteSign(info: PlacedSignInfo): void {
    const existing = this.getById(info.id);
    if (existing) {
      this.updateSignText(info.id, info.text);
      return;
    }
    const built = this.buildSignMesh(info);
    built.mesh.position.set(info.x, info.y, info.z);
    built.mesh.rotation.y = info.rotY;
    this.container.add(built.mesh);
    this.signs.push({
      ...info,
      mesh: built.mesh,
      tex: built.tex,
      canvas: built.canvas,
      boxMin: built.boxMin,
      boxMax: built.boxMax,
    });
  }

  public removeSign(id: string): PlacedSign | null {
    const idx = this.signs.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const [removed] = this.signs.splice(idx, 1);
    this.container.remove(removed.mesh);
    if (removed.tex) removed.tex.dispose();
    return removed;
  }

  public raycastSign(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.5,
  ): SignRayHit | null {
    let best: SignRayHit | null = null;
    const invDirX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invDirY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invDirZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (const s of this.signs) {
      const t1 = (s.boxMin.x - origin.x) * invDirX;
      const t2 = (s.boxMax.x - origin.x) * invDirX;
      const t3 = (s.boxMin.y - origin.y) * invDirY;
      const t4 = (s.boxMax.y - origin.y) * invDirY;
      const t5 = (s.boxMin.z - origin.z) * invDirZ;
      const t6 = (s.boxMax.z - origin.z) * invDirZ;

      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);

      const tmin = Math.max(tminX, tminY, tminZ);
      const tmax = Math.min(tmaxX, tmaxY, tmaxZ);
      if (tmax < 0 || tmin > tmax || tmin > maxDist || tmin < 0) continue;
      if (best && tmin >= best.distance) continue;

      const normal = new THREE.Vector3(0, 0, 0);
      if (tmin === tminX) normal.x = dir.x > 0 ? -1 : 1;
      else if (tmin === tminY) normal.y = dir.y > 0 ? -1 : 1;
      else normal.z = dir.z > 0 ? -1 : 1;

      const point = origin.clone().addScaledVector(dir, tmin);
      best = { sign: s, distance: tmin, point, normal };
    }
    return best;
  }

  public overlapsBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    pad = 0.02,
  ): boolean {
    for (const s of this.signs) {
      if (
        maxX > s.boxMin.x + pad &&
        minX < s.boxMax.x - pad &&
        maxZ > s.boxMin.z + pad &&
        minZ < s.boxMax.z - pad &&
        maxY > s.boxMin.y + pad &&
        minY < s.boxMax.y - pad
      ) {
        return true;
      }
    }
    return false;
  }

  public exportSigns(): PlacedSignInfo[] {
    return this.signs.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      z: s.z,
      rotY: s.rotY,
      isWall: s.isWall,
      isHanging: Boolean(s.isHanging),
      text: s.text,
    }));
  }

  public importSigns(list: PlacedSignInfo[]): void {
    for (const s of this.signs) {
      this.container.remove(s.mesh);
      if (s.tex) s.tex.dispose();
    }
    this.signs.length = 0;
    for (const info of list) {
      const built = this.buildSignMesh(info);
      built.mesh.position.set(info.x, info.y, info.z);
      built.mesh.rotation.y = info.rotY;
      this.container.add(built.mesh);
      this.signs.push({
        ...info,
        mesh: built.mesh,
        tex: built.tex,
        canvas: built.canvas,
        boxMin: built.boxMin,
        boxMax: built.boxMax,
      });
    }
  }

  public cullByDistance(playerPos: THREE.Vector3, maxDistSq: number): void {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (let i = 0; i < this.signs.length; i++) {
      const s = this.signs[i];
      const dx = s.x - px;
      const dz = s.z - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (s.mesh.visible !== vis) s.mesh.visible = vis;
    }
  }
}

export interface PlacedScarecrow extends PlacedScarecrowInfo {
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
  hitShakeTimer: number;
  hitDirX: number;
  hitDirZ: number;
}

export interface ScarecrowRayHit {
  scarecrow: PlacedScarecrow;
  distance: number;
  point: THREE.Vector3;
}

export class ScarecrowManager {
  public readonly container = new THREE.Group();
  public readonly scarecrows: PlacedScarecrow[] = [];
  private readonly ghostGroup = new THREE.Group();

  private readonly unitBox = new THREE.BoxGeometry(1, 1, 1);
  private readonly woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
  private readonly strawMat = new THREE.MeshLambertMaterial({ color: 0xd4b254 });
  private readonly burlapMat = new THREE.MeshLambertMaterial({ color: 0x9c7b52 });
  private readonly shirtMat = new THREE.MeshLambertMaterial({ color: 0x7a4b32 });
  private readonly hatMat = new THREE.MeshLambertMaterial({ color: 0x4b3621 });
  private readonly eyeMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
  private readonly ghostValidMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  private readonly ghostInvalidMat = new THREE.MeshBasicMaterial({
    color: 0xf87171,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  constructor(
    private readonly world: VoxelWorld,
    private readonly buildings: BuildingManager,
  ) {
    this.buildGhost();
    this.ghostGroup.visible = false;
    this.container.add(this.ghostGroup);
  }

  private addBox(
    parent: THREE.Object3D,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    if (rx !== 0 || ry !== 0 || rz !== 0) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  private buildGhost() {
    this.addBox(this.ghostGroup, this.ghostValidMat, 0.14, 1.85, 0.14, 0, 0.92, 0);
    this.addBox(this.ghostGroup, this.ghostValidMat, 1.25, 0.12, 0.12, 0, 1.32, 0);
    this.addBox(this.ghostGroup, this.ghostValidMat, 0.48, 0.72, 0.34, 0, 1.15, 0);
    this.addBox(this.ghostGroup, this.ghostValidMat, 0.42, 0.42, 0.42, 0, 1.72, 0);
  }

  private buildScarecrowMesh(): { root: THREE.Group; bodyPivot: THREE.Group } {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    // Wooden post anchored in ground
    this.addBox(bodyPivot, this.woodMat, 0.14, 1.88, 0.14, 0, 0.94, 0);
    // Crossbar arms
    this.addBox(bodyPivot, this.woodMat, 1.32, 0.11, 0.11, 0, 1.34, 0);
    // Burlap/shirt torso stuffed with straw
    this.addBox(bodyPivot, this.shirtMat, 0.54, 0.72, 0.36, 0, 1.18, 0);
    this.addBox(bodyPivot, this.strawMat, 0.44, 0.18, 0.32, 0, 0.78, 0);
    // Sleeve puffs + straw cuffs
    this.addBox(bodyPivot, this.shirtMat, 0.38, 0.24, 0.24, -0.44, 1.34, 0);
    this.addBox(bodyPivot, this.shirtMat, 0.38, 0.24, 0.24, 0.44, 1.34, 0);
    this.addBox(bodyPivot, this.strawMat, 0.16, 0.16, 0.16, -0.68, 1.34, 0);
    this.addBox(bodyPivot, this.strawMat, 0.16, 0.16, 0.16, 0.68, 1.34, 0);
    // Pumpkin/sack head
    this.addBox(bodyPivot, this.burlapMat, 0.42, 0.42, 0.42, 0, 1.74, 0);
    this.addBox(bodyPivot, this.eyeMat, 0.08, 0.08, 0.04, -0.09, 1.77, 0.21);
    this.addBox(bodyPivot, this.eyeMat, 0.08, 0.08, 0.04, 0.09, 1.77, 0.21);
    // Pointed wide-brim hat
    this.addBox(bodyPivot, this.hatMat, 0.68, 0.07, 0.68, 0, 1.96, 0, 0.06, 0.2, -0.05);
    this.addBox(bodyPivot, this.hatMat, 0.38, 0.28, 0.38, 0, 2.11, 0, 0.08, 0.2, -0.05);
    root.add(bodyPivot);
    return { root, bodyPivot };
  }

  public computePlacement(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    playerRotY: number,
    playerPos: THREE.Vector3,
  ): StationPlacement | null {
    const bHit = this.buildings.raycastBuilding(origin, dir, 5.8);
    const wHit = this.world.raycast(origin, dir, 5.8, false);
    let x = 0;
    let y = 0;
    let z = 0;
    let hasPoint = false;
    let onFoundation = false;

    if (bHit && (!wHit || bHit.distance <= wHit.distance)) {
      if (bHit.normal.y < 0.6) return null;
      x = Math.round(bHit.point.x * 2) / 2;
      y = bHit.point.y;
      z = Math.round(bHit.point.z * 2) / 2;
      hasPoint = true;
      onFoundation = true;
    } else if (wHit) {
      const nX = wHit.placePos[0] - wHit.blockPos[0];
      const nY = wHit.placePos[1] - wHit.blockPos[1];
      const nZ = wHit.placePos[2] - wHit.blockPos[2];
      if (nY <= 0 && nX === 0 && nZ === 0) return null;
      const gx = wHit.blockPos[0];
      const gz = wHit.blockPos[2];
      const gy = wHit.blockPos[1];
      const bId = this.world.getBlock(gx, gy, gz);
      if (bId === BlockId.SnowLayer) {
        const belowId = this.world.getBlock(gx, gy - 1, gz);
        if (!BLOCKS[belowId]?.solid) return null;
        x = gx + 0.5;
        y = gy;
        z = gz + 0.5;
        hasPoint = true;
      } else {
        if (!BLOCKS[bId]?.solid) return null;
        x = gx + 0.5;
        y = gy + 1.0;
        z = gz + 0.5;
        hasPoint = true;
      }
    }
    if (!hasPoint) return null;

    const halfW = 0.42;
    const height = 2.1;
    const halfD = 0.42;
    const rotY = Math.round(playerRotY / (Math.PI / 2)) * (Math.PI / 2);

    const pDistSq =
      (playerPos.x - x) * (playerPos.x - x) + (playerPos.z - z) * (playerPos.z - z);
    let valid = pDistSq > 0.72 * 0.72;

    if (valid && !onFoundation) {
      const sup = this.world.getBlock(Math.floor(x), Math.floor(y - 0.1), Math.floor(z));
      if (!BLOCKS[sup]?.solid) valid = false;
    }
    if (valid) {
      const bMinX = x - halfW;
      const bMaxX = x + halfW;
      const bMinY = y + 0.02;
      const bMaxY = y + height - 0.02;
      const bMinZ = z - halfD;
      const bMaxZ = z + halfD;
      const minBx = Math.floor(bMinX + 0.01);
      const maxBx = Math.floor(bMaxX - 0.01);
      const minBy = Math.floor(bMinY);
      const maxBy = Math.floor(bMaxY);
      const minBz = Math.floor(bMinZ + 0.01);
      const maxBz = Math.floor(bMaxZ - 0.01);
      for (let bx = minBx; bx <= maxBx && valid; bx++) {
        for (let by = minBy; by <= maxBy && valid; by++) {
          for (let bz = minBz; bz <= maxBz && valid; bz++) {
            const bid = this.world.getBlock(bx, by, bz) as BlockId;
            if (bid !== BlockId.Air && bid !== BlockId.SnowLayer) {
              valid = false;
            }
          }
        }
      }
      if (valid) {
        for (const p of this.buildings.pieces) {
          if (
            bMaxX > p.boxMin.x + 0.02 &&
            bMinX < p.boxMax.x - 0.02 &&
            bMaxZ > p.boxMin.z + 0.02 &&
            bMinZ < p.boxMax.z - 0.02 &&
            bMaxY > p.boxMin.y + 0.02 &&
            bMinY < p.boxMax.y - 0.02
          ) {
            valid = false;
            break;
          }
        }
      }
    }
    if (valid) {
      for (const s of this.scarecrows) {
        if (
          Math.abs(s.x - x) < 0.85 &&
          Math.abs(s.z - z) < 0.85 &&
          Math.abs(s.y - y) < 2.05
        ) {
          valid = false;
          break;
        }
      }
    }

    return { valid, x, y, z, rotY, halfW, height, halfD, onFoundation };
  }

  public updateGhost(placement: StationPlacement | null) {
    if (!placement) {
      this.ghostGroup.visible = false;
      return;
    }
    this.ghostGroup.visible = true;
    this.ghostGroup.position.set(placement.x, placement.y, placement.z);
    this.ghostGroup.rotation.y = placement.rotY;
    const mat = placement.valid ? this.ghostValidMat : this.ghostInvalidMat;
    this.ghostGroup.traverse((c) => {
      if (c instanceof THREE.Mesh) c.material = mat;
    });
  }

  public placeScarecrow(placement: StationPlacement): PlacedScarecrow {
    const id = `sc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const { root, bodyPivot } = this.buildScarecrowMesh();
    root.position.set(placement.x, placement.y, placement.z);
    root.rotation.y = placement.rotY;
    this.container.add(root);

    const sc: PlacedScarecrow = {
      id,
      x: placement.x,
      y: placement.y,
      z: placement.z,
      rotY: placement.rotY,
      durability: 90,
      maxDurability: 90,
      mesh: root,
      bodyPivot,
      boxMin: new THREE.Vector3(placement.x - 0.44, placement.y, placement.z - 0.44),
      boxMax: new THREE.Vector3(placement.x + 0.44, placement.y + 2.15, placement.z + 0.44),
      hitShakeTimer: 0,
      hitDirX: 0,
      hitDirZ: 1,
    };
    this.scarecrows.push(sc);
    return sc;
  }

  public addRemoteScarecrow(info: PlacedScarecrowInfo): void {
    if (this.scarecrows.some((s) => s.id === info.id)) return;
    if ((info.durability ?? 0) <= 0) return;
    const { root, bodyPivot } = this.buildScarecrowMesh();
    root.position.set(info.x, info.y, info.z);
    root.rotation.y = info.rotY;
    this.container.add(root);
    this.scarecrows.push({
      ...info,
      mesh: root,
      bodyPivot,
      boxMin: new THREE.Vector3(info.x - 0.44, info.y, info.z - 0.44),
      boxMax: new THREE.Vector3(info.x + 0.44, info.y + 2.15, info.z + 0.44),
      hitShakeTimer: 0,
      hitDirX: 0,
      hitDirZ: 1,
    });
  }

  public removeScarecrow(id: string): PlacedScarecrow | null {
    const idx = this.scarecrows.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const [removed] = this.scarecrows.splice(idx, 1);
    this.container.remove(removed.mesh);
    return removed;
  }

  public triggerHit(id: string, fromDirX: number, fromDirZ: number): PlacedScarecrow | null {
    const sc = this.scarecrows.find((s) => s.id === id);
    if (!sc) return null;
    sc.hitShakeTimer = 0.55;
    const len = Math.hypot(fromDirX, fromDirZ) || 1;
    sc.hitDirX = fromDirX / len;
    sc.hitDirZ = fromDirZ / len;
    return sc;
  }

  public raycastScarecrow(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.5,
  ): ScarecrowRayHit | null {
    let best: ScarecrowRayHit | null = null;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (const sc of this.scarecrows) {
      const t1 = (sc.boxMin.x - origin.x) * invX;
      const t2 = (sc.boxMax.x - origin.x) * invX;
      const t3 = (sc.boxMin.y - origin.y) * invY;
      const t4 = (sc.boxMax.y - origin.y) * invY;
      const t5 = (sc.boxMin.z - origin.z) * invZ;
      const t6 = (sc.boxMax.z - origin.z) * invZ;
      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);
      const tmin = Math.max(tminX, tminY, tminZ);
      const tmax = Math.min(tmaxX, tmaxY, tmaxZ);
      if (tmax < 0 || tmin > tmax || tmin > maxDist || tmin < 0) continue;
      if (best && tmin >= best.distance) continue;
      best = { scarecrow: sc, distance: tmin, point: origin.clone().addScaledVector(dir, tmin) };
    }
    return best;
  }

  public collidesBox(x: number, y: number, z: number, hw: number, height: number): boolean {
    for (const sc of this.scarecrows) {
      if (
        x + hw > sc.boxMin.x &&
        x - hw < sc.boxMax.x &&
        z + hw > sc.boxMin.z &&
        z - hw < sc.boxMax.z &&
        y + height > sc.boxMin.y + 0.05 &&
        y < sc.boxMax.y
      ) {
        return true;
      }
    }
    return false;
  }

  public overlapsBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    pad = 0.02,
  ): boolean {
    for (const sc of this.scarecrows) {
      if (
        maxX > sc.boxMin.x + pad &&
        minX < sc.boxMax.x - pad &&
        maxZ > sc.boxMin.z + pad &&
        minZ < sc.boxMax.z - pad &&
        maxY > sc.boxMin.y + pad &&
        minY < sc.boxMax.y - pad
      ) {
        return true;
      }
    }
    return false;
  }

  public tick(dt: number): PlacedScarecrow[] {
    const expired: PlacedScarecrow[] = [];
    for (let i = this.scarecrows.length - 1; i >= 0; i--) {
      const sc = this.scarecrows[i];
      // Animate training-dummy impact wobble
      if (sc.hitShakeTimer > 0) {
        sc.hitShakeTimer = Math.max(0, sc.hitShakeTimer - dt);
        const t = sc.hitShakeTimer / 0.55;
        const amp = Math.sin((1 - t) * Math.PI * 5.0) * 0.28 * t;
        const cosR = Math.cos(-sc.rotY);
        const sinR = Math.sin(-sc.rotY);
        const lx = sc.hitDirX * cosR - sc.hitDirZ * sinR;
        const lz = sc.hitDirX * sinR + sc.hitDirZ * cosR;
        sc.bodyPivot.rotation.z = -lx * amp;
        sc.bodyPivot.rotation.x = lz * amp;
      } else {
        sc.bodyPivot.rotation.x = 0;
        sc.bodyPivot.rotation.z = 0;
      }

      // Lose 1 durability per 60 seconds while standing
      sc.durability -= dt / 60;
      if (sc.durability <= 0) {
        this.scarecrows.splice(i, 1);
        this.container.remove(sc.mesh);
        expired.push(sc);
      }
    }
    return expired;
  }

  public exportScarecrows(): PlacedScarecrowInfo[] {
    return this.scarecrows.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      z: s.z,
      rotY: s.rotY,
      durability: Math.max(0, s.durability),
      maxDurability: s.maxDurability,
    }));
  }

  public importScarecrows(list: PlacedScarecrowInfo[]): void {
    for (const s of this.scarecrows) {
      this.container.remove(s.mesh);
    }
    this.scarecrows.length = 0;
    for (const info of list) {
      if ((info.durability ?? 0) <= 0) continue;
      const { root, bodyPivot } = this.buildScarecrowMesh();
      root.position.set(info.x, info.y, info.z);
      root.rotation.y = info.rotY;
      this.container.add(root);
      this.scarecrows.push({
        ...info,
        mesh: root,
        bodyPivot,
        boxMin: new THREE.Vector3(info.x - 0.44, info.y, info.z - 0.44),
        boxMax: new THREE.Vector3(info.x + 0.44, info.y + 2.15, info.z + 0.44),
        hitShakeTimer: 0,
        hitDirX: 0,
        hitDirZ: 1,
      });
    }
  }

  public cullByDistance(playerPos: THREE.Vector3, maxDistSq: number): void {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (let i = 0; i < this.scarecrows.length; i++) {
      const s = this.scarecrows[i];
      const dx = s.x - px;
      const dz = s.z - pz;
      const vis = dx * dx + dz * dz <= maxDistSq;
      if (s.mesh.visible !== vis) s.mesh.visible = vis;
    }
  }

  public dispose() {
    this.container.clear();
    this.scarecrows.length = 0;
    this.unitBox.dispose();
    this.woodMat.dispose();
    this.strawMat.dispose();
    this.burlapMat.dispose();
    this.shirtMat.dispose();
    this.hatMat.dispose();
    this.eyeMat.dispose();
    this.ghostValidMat.dispose();
    this.ghostInvalidMat.dispose();
  }
}
