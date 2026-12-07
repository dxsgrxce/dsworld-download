import * as THREE from 'three';
import { InventorySlot, PlacedGravestoneInfo } from './types';

export interface ActiveGravestone extends PlacedGravestoneInfo {
  mesh: THREE.Group;
  boxMin: THREE.Vector3;
  boxMax: THREE.Vector3;
}

export class GravestoneManager {
  public readonly container = new THREE.Group();
  public readonly gravestones: ActiveGravestone[] = [];

  private readonly stoneMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    metalness: 0.06,
  });
  private readonly darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.92,
    metalness: 0.05,
  });
  private readonly mossMat = new THREE.MeshStandardMaterial({
    color: 0x3f6212,
    roughness: 0.94,
  });
  private readonly dirtMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d24,
    roughness: 0.96,
  });
  private readonly trimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.7,
    metalness: 0.12,
  });

  private readonly moundGeo = new THREE.BoxGeometry(0.86, 0.14, 1.18);
  private readonly baseGeo = new THREE.BoxGeometry(0.76, 0.16, 0.42);
  private readonly slabGeo = new THREE.BoxGeometry(0.62, 0.78, 0.22);
  private readonly capGeo = new THREE.BoxGeometry(0.46, 0.14, 0.22);
  private readonly crossVGeo = new THREE.BoxGeometry(0.1, 0.38, 0.06);
  private readonly crossHGeo = new THREE.BoxGeometry(0.28, 0.09, 0.06);
  private readonly mossPatchGeo = new THREE.BoxGeometry(0.24, 0.1, 0.14);

  private buildMesh(x: number, y: number, z: number, rotY: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const mound = new THREE.Mesh(this.moundGeo, this.dirtMat);
    mound.position.set(0, 0.07, 0.34);
    mound.receiveShadow = true;

    const base = new THREE.Mesh(this.baseGeo, this.darkStoneMat);
    base.position.set(0, 0.08, -0.22);
    base.castShadow = true;
    base.receiveShadow = true;

    const slab = new THREE.Mesh(this.slabGeo, this.stoneMat);
    slab.position.set(0, 0.54, -0.22);
    slab.castShadow = true;
    slab.receiveShadow = true;

    const cap = new THREE.Mesh(this.capGeo, this.stoneMat);
    cap.position.set(0, 0.98, -0.22);
    cap.castShadow = true;

    const crossV = new THREE.Mesh(this.crossVGeo, this.trimMat);
    crossV.position.set(0, 0.62, -0.09);

    const crossH = new THREE.Mesh(this.crossHGeo, this.trimMat);
    crossH.position.set(0, 0.68, -0.09);

    const moss = new THREE.Mesh(this.mossPatchGeo, this.mossMat);
    moss.position.set(-0.22, 0.17, -0.1);

    g.add(mound, base, slab, cap, crossV, crossH, moss);
    return g;
  }

  public addGravestone(info: PlacedGravestoneInfo): ActiveGravestone {
    const mesh = this.buildMesh(info.x, info.y, info.z, info.rotY);
    this.container.add(mesh);
    const active: ActiveGravestone = {
      ...info,
      items: info.items.map((it) => ({ ...it })),
      mesh,
      boxMin: new THREE.Vector3(info.x - 0.52, info.y, info.z - 0.52),
      boxMax: new THREE.Vector3(info.x + 0.52, info.y + 1.08, info.z + 0.52),
    };
    this.gravestones.push(active);
    return active;
  }

  public removeGravestone(id: string): ActiveGravestone | null {
    const idx = this.gravestones.findIndex((g) => g.id === id);
    if (idx === -1) return null;
    const [removed] = this.gravestones.splice(idx, 1);
    this.container.remove(removed.mesh);
    return removed;
  }

  public raycastGravestone(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): { gravestone: ActiveGravestone; distance: number } | null {
    let best: { gravestone: ActiveGravestone; distance: number } | null = null;
    for (const gs of this.gravestones) {
      const dist = this.intersectBox(origin, dir, gs.boxMin, gs.boxMax);
      if (dist !== null && dist <= maxDist && (!best || dist < best.distance)) {
        best = { gravestone: gs, distance: dist };
      }
    }
    return best;
  }

  private intersectBox(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    min: THREE.Vector3,
    max: THREE.Vector3,
  ): number | null {
    let tmin = -Infinity;
    let tmax = Infinity;
    const axes: ['x', 'y', 'z'] = ['x', 'y', 'z'];
    for (const a of axes) {
      const d = dir[a];
      const o = origin[a];
      if (Math.abs(d) < 1e-6) {
        if (o < min[a] || o > max[a]) return null;
      } else {
        let t1 = (min[a] - o) / d;
        let t2 = (max[a] - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    if (tmax < 0) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  public importGravestones(list: PlacedGravestoneInfo[]): void {
    this.container.clear();
    this.gravestones.length = 0;
    for (const item of list) {
      this.addGravestone(item);
    }
  }

  public exportGravestones(): PlacedGravestoneInfo[] {
    return this.gravestones.map((g) => ({
      id: g.id,
      x: Number(g.x.toFixed(2)),
      y: Number(g.y.toFixed(2)),
      z: Number(g.z.toFixed(2)),
      rotY: Number(g.rotY.toFixed(3)),
      items: g.items.map((it) => ({ ...it })),
    }));
  }

  public dispose(): void {
    this.container.clear();
    this.gravestones.length = 0;
    this.stoneMat.dispose();
    this.darkStoneMat.dispose();
    this.mossMat.dispose();
    this.dirtMat.dispose();
    this.trimMat.dispose();
    this.moundGeo.dispose();
    this.baseGeo.dispose();
    this.slabGeo.dispose();
    this.capGeo.dispose();
    this.crossVGeo.dispose();
    this.crossHGeo.dispose();
    this.mossPatchGeo.dispose();
  }
}
