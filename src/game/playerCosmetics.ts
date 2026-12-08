import * as THREE from 'three';
import { DEFAULT_PLAYER_APPEARANCE, PlayerAppearance } from './types';

export interface AvatarCosmeticsRig {
  hatMat: THREE.MeshStandardMaterial;
  faceAccMat: THREE.MeshStandardMaterial;
  capeMat: THREE.MeshStandardMaterial;
  facialHairMat: THREE.MeshStandardMaterial;

  hatCapGroup: THREE.Group;
  hatBeanieGroup: THREE.Group;
  hatBandanaGroup: THREE.Group;
  hatStrawGroup: THREE.Group;
  hatCrownGroup: THREE.Group;
  hatVikingGroup: THREE.Group;
  hatWizardGroup: THREE.Group;
  hatUshankaGroup: THREE.Group;
  hatHoodGroup: THREE.Group;

  accGlassesGroup: THREE.Group;
  accShadesGroup: THREE.Group;
  accVisorGroup: THREE.Group;
  accMaskGroup: THREE.Group;
  accEyepatchGroup: THREE.Group;
  accMonocleGroup: THREE.Group;
  accScarGroup: THREE.Group;

  facialMustacheGroup: THREE.Group;
  facialGoateeGroup: THREE.Group;
  facialBeardGroup: THREE.Group;
  facialStubbleGroup: THREE.Group;
  facialVikingGroup: THREE.Group;

  backCapeShort: THREE.Mesh;
  backCapeRoyal: THREE.Mesh;
  backCapeTattered: THREE.Group;
  backScarfGroup: THREE.Group;
  backWingL: THREE.Group;
  backWingR: THREE.Group;
  backQuiverGroup: THREE.Group;
}

export function attachAvatarCosmetics(
  headGroup: THREE.Group,
  torsoPivot: THREE.Group | THREE.Object3D,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): AvatarCosmeticsRig {
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const faceAccMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.25 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85, side: THREE.DoubleSide });
  const facialHairMat = new THREE.MeshStandardMaterial({ color: 0x4b311c, roughness: 0.9 });

  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.65 });
  const rubyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.3 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.42, metalness: 0.68 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.3, emissive: 0x0284c7, emissiveIntensity: 0.35 });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.92 });
  const scarMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });
  const stubbleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.95, transparent: true, opacity: 0.45 });

  mats.push(
    hatMat,
    faceAccMat,
    capeMat,
    facialHairMat,
    darkTrimMat,
    whiteMat,
    goldMat,
    rubyMat,
    ironMat,
    visorMat,
    furMat,
    scarMat,
    stubbleMat,
  );

  const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    return m;
  };

  // --- Hats ---
  const hatCapGroup = new THREE.Group();
  hatCapGroup.add(
    box(0.42, 0.13, 0.42, hatMat, 0, 0.16, 0),
    box(0.42, 0.04, 0.16, darkTrimMat, 0, 0.1, -0.25),
  );

  const hatBeanieGroup = new THREE.Group();
  hatBeanieGroup.add(
    box(0.42, 0.17, 0.42, hatMat, 0, 0.15, 0),
    box(0.11, 0.08, 0.11, whiteMat, 0, 0.26, 0),
  );

  const hatBandanaGroup = new THREE.Group();
  hatBandanaGroup.add(
    box(0.41, 0.1, 0.41, hatMat, 0, 0.11, 0),
    box(0.08, 0.16, 0.05, hatMat, 0.04, 0.04, 0.22),
  );

  const hatStrawGroup = new THREE.Group();
  hatStrawGroup.add(
    box(0.62, 0.05, 0.62, hatMat, 0, 0.12, 0),
    box(0.41, 0.13, 0.41, hatMat, 0, 0.2, 0),
    box(0.42, 0.04, 0.42, rubyMat, 0, 0.15, 0),
  );

  const hatCrownGroup = new THREE.Group();
  hatCrownGroup.add(
    box(0.41, 0.07, 0.41, goldMat, 0, 0.21, 0),
    box(0.07, 0.09, 0.07, goldMat, -0.15, 0.27, -0.15),
    box(0.08, 0.11, 0.07, goldMat, 0, 0.28, -0.17),
    box(0.07, 0.09, 0.07, goldMat, 0.15, 0.27, -0.15),
    box(0.07, 0.09, 0.07, goldMat, -0.15, 0.27, 0.15),
    box(0.07, 0.09, 0.07, goldMat, 0.15, 0.27, 0.15),
    box(0.05, 0.05, 0.03, rubyMat, 0, 0.22, -0.21),
  );

  const hatVikingGroup = new THREE.Group();
  const hornL = box(0.07, 0.16, 0.07, whiteMat, -0.25, 0.22, 0);
  hornL.rotation.z = 0.48;
  const hornR = box(0.07, 0.16, 0.07, whiteMat, 0.25, 0.22, 0);
  hornR.rotation.z = -0.48;
  hatVikingGroup.add(
    box(0.43, 0.16, 0.43, ironMat, 0, 0.15, 0),
    box(0.08, 0.18, 0.44, darkTrimMat, 0, 0.16, 0),
    hornL,
    hornR,
  );

  const hatWizardGroup = new THREE.Group();
  hatWizardGroup.add(
    box(0.62, 0.05, 0.62, hatMat, 0, 0.14, 0),
    box(0.36, 0.12, 0.36, hatMat, 0, 0.21, 0),
    box(0.37, 0.04, 0.37, goldMat, 0, 0.17, 0),
    box(0.24, 0.14, 0.24, hatMat, 0, 0.32, 0.02),
    box(0.13, 0.13, 0.13, hatMat, 0, 0.44, 0.05),
  );

  const hatUshankaGroup = new THREE.Group();
  hatUshankaGroup.add(
    box(0.43, 0.16, 0.43, hatMat, 0, 0.16, 0),
    box(0.34, 0.12, 0.06, furMat, 0, 0.15, -0.2),
    box(0.07, 0.22, 0.18, furMat, -0.22, 0.02, 0.02),
    box(0.07, 0.22, 0.18, furMat, 0.22, 0.02, 0.02),
  );

  const hatHoodGroup = new THREE.Group();
  hatHoodGroup.add(
    box(0.45, 0.11, 0.45, hatMat, 0, 0.18, 0.02),
    box(0.45, 0.4, 0.1, hatMat, 0, 0, 0.19),
    box(0.08, 0.38, 0.34, hatMat, -0.21, 0, 0.05),
    box(0.08, 0.38, 0.34, hatMat, 0.21, 0, 0.05),
  );

  headGroup.add(
    hatCapGroup,
    hatBeanieGroup,
    hatBandanaGroup,
    hatStrawGroup,
    hatCrownGroup,
    hatVikingGroup,
    hatWizardGroup,
    hatUshankaGroup,
    hatHoodGroup,
  );

  // --- Face Accessories ---
  const accGlassesGroup = new THREE.Group();
  accGlassesGroup.add(
    box(0.12, 0.09, 0.03, faceAccMat, -0.09, 0.02, -0.2),
    box(0.12, 0.09, 0.03, faceAccMat, 0.09, 0.02, -0.2),
    box(0.06, 0.03, 0.03, faceAccMat, 0, 0.03, -0.2),
  );

  const accShadesGroup = new THREE.Group();
  accShadesGroup.add(
    box(0.13, 0.09, 0.04, faceAccMat, -0.09, 0.02, -0.2),
    box(0.13, 0.09, 0.04, faceAccMat, 0.09, 0.02, -0.2),
    box(0.39, 0.03, 0.32, faceAccMat, 0, 0.04, -0.04),
  );

  const accVisorGroup = new THREE.Group();
  accVisorGroup.add(box(0.36, 0.09, 0.06, visorMat, 0, 0.03, -0.2));

  const accMaskGroup = new THREE.Group();
  accMaskGroup.add(box(0.4, 0.15, 0.39, faceAccMat, 0, -0.1, -0.01));

  const accEyepatchGroup = new THREE.Group();
  const strap = box(0.41, 0.03, 0.41, darkTrimMat, 0, 0.04, 0);
  strap.rotation.z = 0.22;
  accEyepatchGroup.add(strap, box(0.12, 0.1, 0.04, faceAccMat, -0.09, 0.02, -0.2));

  const accMonocleGroup = new THREE.Group();
  accMonocleGroup.add(
    box(0.11, 0.1, 0.03, goldMat, 0.09, 0.02, -0.2),
    box(0.02, 0.14, 0.02, goldMat, 0.15, -0.08, -0.19),
  );

  const accScarGroup = new THREE.Group();
  const scarMesh = box(0.03, 0.16, 0.02, scarMat, 0.08, 0.01, -0.195);
  scarMesh.rotation.z = -0.3;
  accScarGroup.add(scarMesh);

  headGroup.add(
    accGlassesGroup,
    accShadesGroup,
    accVisorGroup,
    accMaskGroup,
    accEyepatchGroup,
    accMonocleGroup,
    accScarGroup,
  );

  // --- Facial Hair ---
  const facialMustacheGroup = new THREE.Group();
  facialMustacheGroup.add(box(0.18, 0.04, 0.04, facialHairMat, 0, -0.07, -0.195));

  const facialGoateeGroup = new THREE.Group();
  facialGoateeGroup.add(
    box(0.16, 0.04, 0.04, facialHairMat, 0, -0.07, -0.195),
    box(0.1, 0.09, 0.04, facialHairMat, 0, -0.14, -0.195),
  );

  const facialBeardGroup = new THREE.Group();
  facialBeardGroup.add(box(0.28, 0.16, 0.07, facialHairMat, 0, -0.12, -0.19));

  const facialStubbleGroup = new THREE.Group();
  facialStubbleGroup.add(box(0.39, 0.14, 0.39, stubbleMat, 0, -0.12, -0.005));

  const facialVikingGroup = new THREE.Group();
  facialVikingGroup.add(
    box(0.3, 0.17, 0.08, facialHairMat, 0, -0.12, -0.19),
    box(0.13, 0.14, 0.07, facialHairMat, 0, -0.25, -0.18),
  );

  headGroup.add(
    facialMustacheGroup,
    facialGoateeGroup,
    facialBeardGroup,
    facialStubbleGroup,
    facialVikingGroup,
  );

  // --- Back / Cape Cosmetics (pivoted at shoulder y=1.32, z=0.14) ---
  const backCapeShort = box(0.46, 0.56, 0.04, capeMat, 0, -0.28, 0.02);
  backCapeShort.position.set(0, 1.32, 0.15);

  const backCapeRoyal = box(0.5, 0.96, 0.04, capeMat, 0, -0.48, 0.02);
  backCapeRoyal.position.set(0, 1.32, 0.15);

  const backCapeTattered = new THREE.Group();
  backCapeTattered.position.set(0, 1.32, 0.15);
  backCapeTattered.add(
    box(0.48, 0.62, 0.04, capeMat, 0, -0.31, 0),
    box(0.14, 0.18, 0.04, capeMat, -0.16, -0.68, 0),
    box(0.12, 0.14, 0.04, capeMat, 0.02, -0.66, 0),
    box(0.14, 0.2, 0.04, capeMat, 0.17, -0.7, 0),
  );

  const backScarfGroup = new THREE.Group();
  backScarfGroup.position.set(0, 1.34, 0);
  backScarfGroup.add(
    box(0.52, 0.11, 0.34, capeMat, 0, 0, 0),
    box(0.13, 0.28, 0.05, capeMat, -0.14, -0.16, -0.17),
    box(0.13, 0.34, 0.06, capeMat, 0.09, -0.2, 0.17),
  );

  const backWingL = new THREE.Group();
  backWingL.position.set(-0.08, 1.24, 0.16);
  backWingL.add(
    box(0.46, 0.28, 0.05, capeMat, -0.25, 0.04, 0.04),
    box(0.32, 0.38, 0.04, capeMat, -0.38, -0.18, 0.06),
  );

  const backWingR = new THREE.Group();
  backWingR.position.set(0.08, 1.24, 0.16);
  backWingR.add(
    box(0.46, 0.28, 0.05, capeMat, 0.25, 0.04, 0.04),
    box(0.32, 0.38, 0.04, capeMat, 0.38, -0.18, 0.06),
  );

  const backQuiverGroup = new THREE.Group();
  backQuiverGroup.position.set(0.06, 1.12, 0.18);
  backQuiverGroup.rotation.z = -0.34;
  backQuiverGroup.add(
    box(0.14, 0.44, 0.12, capeMat, 0, 0, 0),
    box(0.03, 0.14, 0.03, whiteMat, -0.03, 0.25, 0),
    box(0.03, 0.16, 0.03, furMat, 0.03, 0.26, -0.02),
    box(0.03, 0.13, 0.03, rubyMat, 0.0, 0.24, 0.03),
  );

  torsoPivot.add(
    backCapeShort,
    backCapeRoyal,
    backCapeTattered,
    backScarfGroup,
    backWingL,
    backWingR,
    backQuiverGroup,
  );

  return {
    hatMat,
    faceAccMat,
    capeMat,
    facialHairMat,
    hatCapGroup,
    hatBeanieGroup,
    hatBandanaGroup,
    hatStrawGroup,
    hatCrownGroup,
    hatVikingGroup,
    hatWizardGroup,
    hatUshankaGroup,
    hatHoodGroup,
    accGlassesGroup,
    accShadesGroup,
    accVisorGroup,
    accMaskGroup,
    accEyepatchGroup,
    accMonocleGroup,
    accScarGroup,
    facialMustacheGroup,
    facialGoateeGroup,
    facialBeardGroup,
    facialStubbleGroup,
    facialVikingGroup,
    backCapeShort,
    backCapeRoyal,
    backCapeTattered,
    backScarfGroup,
    backWingL,
    backWingR,
    backQuiverGroup,
  };
}

export function syncAvatarCosmetics(
  rig: AvatarCosmeticsRig,
  appearance: PlayerAppearance,
  hasHelmet: boolean,
  hasBackpack: boolean,
): void {
  const app = { ...DEFAULT_PLAYER_APPEARANCE, ...appearance };
  rig.hatMat.color.set(app.hatColor || '#92400e');
  rig.faceAccMat.color.set(app.faceAccessoryColor || '#18181b');
  rig.capeMat.color.set(app.capeColor || '#991b1b');
  rig.facialHairMat.color.set(app.hairColor);

  const hat = hasHelmet ? 'none' : (app.hatStyle || 'none');
  rig.hatCapGroup.visible = hat === 'cap';
  rig.hatBeanieGroup.visible = hat === 'beanie';
  rig.hatBandanaGroup.visible = hat === 'bandana';
  rig.hatStrawGroup.visible = hat === 'straw';
  rig.hatCrownGroup.visible = hat === 'crown';
  rig.hatVikingGroup.visible = hat === 'viking';
  rig.hatWizardGroup.visible = hat === 'wizard';
  rig.hatUshankaGroup.visible = hat === 'ushanka';
  rig.hatHoodGroup.visible = hat === 'hood';

  const acc = app.faceAccessory || 'none';
  rig.accGlassesGroup.visible = acc === 'glasses';
  rig.accShadesGroup.visible = acc === 'shades';
  rig.accVisorGroup.visible = acc === 'visor';
  rig.accMaskGroup.visible = acc === 'mask';
  rig.accEyepatchGroup.visible = acc === 'eyepatch';
  rig.accMonocleGroup.visible = acc === 'monocle';
  rig.accScarGroup.visible = acc === 'scar';

  const fh = app.facialHairStyle || 'none';
  rig.facialMustacheGroup.visible = fh === 'mustache';
  rig.facialGoateeGroup.visible = fh === 'goatee';
  rig.facialBeardGroup.visible = fh === 'beard';
  rig.facialStubbleGroup.visible = fh === 'stubble';
  rig.facialVikingGroup.visible = fh === 'viking';

  const cape = app.capeStyle || 'none';
  rig.backCapeShort.visible = !hasBackpack && cape === 'short';
  rig.backCapeRoyal.visible = !hasBackpack && cape === 'royal';
  rig.backCapeTattered.visible = !hasBackpack && cape === 'tattered';
  rig.backScarfGroup.visible = cape === 'scarf';
  rig.backWingL.visible = cape === 'wings';
  rig.backWingR.visible = cape === 'wings';
  rig.backQuiverGroup.visible = !hasBackpack && cape === 'quiver';
}

export function animateAvatarCosmetics(
  rig: AvatarCosmeticsRig,
  timeSec: number,
  speedRatio: number,
  airborne: boolean,
  crouchFactor: number,
): void {
  const flutter =
    (0.06 + speedRatio * 0.42 + (airborne ? 0.25 : 0)) +
    Math.sin(timeSec * (5.2 + speedRatio * 7.5)) * (0.04 + speedRatio * 0.14);
  const crouchPitch = crouchFactor * 0.32;

  if (rig.backCapeShort.visible) rig.backCapeShort.rotation.x = flutter + crouchPitch;
  if (rig.backCapeRoyal.visible) rig.backCapeRoyal.rotation.x = flutter * 1.05 + crouchPitch;
  if (rig.backCapeTattered.visible) rig.backCapeTattered.rotation.x = flutter * 1.15 + crouchPitch;

  if (rig.backWingL.visible) {
    const flap = Math.sin(timeSec * (airborne ? 13 : 3.4 + speedRatio * 4.5)) * (airborne ? 0.42 : 0.12 + speedRatio * 0.16);
    rig.backWingL.rotation.y = 0.28 + flap;
    rig.backWingR.rotation.y = -0.28 - flap;
  }
}
