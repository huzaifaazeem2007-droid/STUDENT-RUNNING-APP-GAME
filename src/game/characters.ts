import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export interface CharacterRig {
  root: THREE.Group; // grounded at y=0
  bodyPivot: THREE.Group; // rotates/tilts for slide, jump, lean
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  backpack?: THREE.Group;
  propGroup?: THREE.Group;
  shadowPlane: THREE.Mesh;
  headTopAnchor: THREE.Object3D; // 3D anchor for speech bubble projection
}

function makeShadowPlane(textures: ProceduralTextures, radius = 0.85): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.6,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

function makeLimb(
  upperColor: number,
  lowerColor: number,
  isLeg: boolean,
  length = 0.56,
): THREE.Group {
  const pivot = new THREE.Group();
  const upperMat = new THREE.MeshStandardMaterial({ color: upperColor, roughness: 0.78 });
  const lowerMat = new THREE.MeshStandardMaterial({
    color: lowerColor,
    roughness: isLeg ? 0.55 : 0.7,
  });

  if (isLeg) {
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, length * 0.65, 4, 8), upperMat);
    legMesh.position.y = -length * 0.45;
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.38), lowerMat);
    shoe.position.set(0, -length * 0.88, 0.08);
    shoe.castShadow = true;
    pivot.add(shoe);
  } else {
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, length * 0.65, 4, 8), upperMat);
    armMesh.position.y = -length * 0.42;
    armMesh.castShadow = true;
    pivot.add(armMesh);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), lowerMat);
    hand.position.y = -length * 0.86;
    hand.castShadow = true;
    pivot.add(hand);
  }
  return pivot;
}

export function createAdeel(textures: ProceduralTextures): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = makeShadowPlane(textures, 0.9);
  root.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c39e, roughness: 0.7 });
  const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
  const packTrimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });

  // Torso (blue varsity hoodie)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.78, 12), hoodieMat);
  torso.position.y = 1.05;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // White hoodie collar / hood lump
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.075, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
  );
  collar.rotation.x = Math.PI / 2 + 0.25;
  collar.position.set(0, 1.42, -0.04);
  bodyPivot.add(collar);

  // Bulging Yellow-Orange Backpack on his back (-Z is backward since character faces +Z in local space)
  const backpack = new THREE.Group();
  backpack.position.set(0, 1.06, -0.34);

  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.64, 0.28), packMat);
  packMain.castShadow = true;
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.12), packTrimMat);
  packPocket.position.set(0, -0.1, -0.16);
  const packTopHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.025, 6, 12, Math.PI),
    packTrimMat,
  );
  packTopHandle.position.set(0, 0.34, 0);
  // Shoulder straps wrapping around chest
  const strapGeo = new THREE.BoxGeometry(0.08, 0.56, 0.44);
  const strapL = new THREE.Mesh(strapGeo, packTrimMat);
  strapL.position.set(-0.2, 0.02, 0.24);
  const strapR = new THREE.Mesh(strapGeo, packTrimMat);
  strapR.position.set(0.2, 0.02, 0.24);

  backpack.add(packMain, packPocket, packTopHandle, strapL, strapR);
  bodyPivot.add(backpack);

  // Head with Scared & Funny Expression
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.72, 0);
  bodyPivot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), skinMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Messy cartoon spiky hair tufts
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.335, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCap.position.y = 0.03;
  hairCap.rotation.x = -0.15;
  headGroup.add(hairCap);

  const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), hairMat);
  tuft1.position.set(0.05, 0.34, 0.12);
  tuft1.rotation.x = 0.4;
  const tuft2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 6), hairMat);
  tuft2.position.set(-0.1, 0.32, 0.08);
  tuft2.rotation.set(0.3, 0, 0.4);
  headGroup.add(tuft1, tuft2);

  // Wide-eyed scared cartoon eyes
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), scleraMat);
    eyeWhite.scale.set(1, 1.15, 0.55);
    eyeWhite.position.set(side * 0.115, 0.05, 0.27);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), pupilMat);
    pupil.position.set(side * 0.115, 0.045, 0.315);
    headGroup.add(eyeWhite, pupil);

    // Worried angled eyebrows
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.04), hairMat);
    brow.position.set(side * 0.12, 0.17, 0.29);
    brow.rotation.z = side * 0.35;
    headGroup.add(brow);
  }

  // Funny open "O" panicked mouth
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 }),
  );
  mouth.scale.set(0.95, 1.3, 0.45);
  mouth.position.set(0, -0.11, 0.28);
  headGroup.add(mouth);

  // Cartoon sweat drop on temple
  const sweatMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.1,
  });
  const sweatDrop = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), sweatMat);
  sweatDrop.position.set(0.31, 0.14, 0.12);
  sweatDrop.rotation.z = -0.3;
  headGroup.add(sweatDrop);

  // Limbs
  const leftLeg = makeLimb(0x1e3a8a, 0xef4444, true, 0.65);
  leftLeg.position.set(-0.15, 0.68, 0);
  const rightLeg = makeLimb(0x1e3a8a, 0xef4444, true, 0.65);
  rightLeg.position.set(0.15, 0.68, 0);

  const leftArm = makeLimb(0x0284c7, 0xf4c39e, false, 0.56);
  leftArm.position.set(-0.37, 1.36, 0);
  const rightArm = makeLimb(0x0284c7, 0xf4c39e, false, 0.56);
  rightArm.position.set(0.37, 1.36, 0);

  bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

  const headTopAnchor = new THREE.Object3D();
  headTopAnchor.position.set(0, 2.38, 0);
  bodyPivot.add(headTopAnchor);

  return {
    root,
    bodyPivot,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    backpack,
    shadowPlane,
    headTopAnchor,
  };
}

export function createSirTaj(textures: ProceduralTextures): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = makeShadowPlane(textures, 0.95);
  root.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b48e, roughness: 0.72 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });

  // Slightly taller, authoritative teacher silhouette
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, 0.88, 12), vestMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Shirt front triangle & tie
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.08), shirtMat);
  shirtFront.position.set(0, 1.28, 0.27);
  bodyPivot.add(shirtFront);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.88, 0);
  bodyPivot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), skinMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Combed hair + mustache
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    hairMat,
  );
  hair.position.y = 0.04;
  headGroup.add(hair);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.06), hairMat);
  mustache.position.set(0, -0.05, 0.31);
  headGroup.add(mustache);

  // Iconic Glasses (metallic frames + dark lenses)
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.55 });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 8, 16), frameMat);
    rim.position.set(side * 0.115, 0.04, 0.31);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.078, 12), lensMat);
    lens.position.set(side * 0.115, 0.04, 0.308);
    headGroup.add(rim, lens);

    // Furrowed stern brows
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), hairMat);
    brow.position.set(side * 0.115, 0.15, 0.3);
    brow.rotation.z = -side * 0.28;
    headGroup.add(brow);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), frameMat);
  bridge.position.set(0, 0.05, 0.315);
  headGroup.add(bridge);

  // Limbs
  const leftLeg = makeLimb(0x1f2937, 0x451a03, true, 0.72);
  leftLeg.position.set(-0.16, 0.74, 0);
  const rightLeg = makeLimb(0x1f2937, 0x451a03, true, 0.72);
  rightLeg.position.set(0.16, 0.74, 0);

  const leftArm = makeLimb(0xfef3c7, 0xe8b48e, false, 0.62);
  leftArm.position.set(-0.4, 1.48, 0);
  const rightArm = makeLimb(0xfef3c7, 0xe8b48e, false, 0.62);
  rightArm.position.set(0.4, 1.48, 0);

  // Attendance Register held tightly in Sir Taj's right hand!
  const propGroup = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 });
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.3 });

  const registerCover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.62), coverMat);
  registerCover.castShadow = true;
  const registerPages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.58), pagesMat);
  registerPages.position.x = 0.025;
  const registerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 0.625), goldMat);
  registerStrip.position.x = -0.18;
  propGroup.add(registerCover, registerPages, registerStrip);
  propGroup.position.set(0, -0.56, 0.24);
  propGroup.rotation.set(0.35, 0.2, 0.1);
  rightArm.add(propGroup);

  bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

  const headTopAnchor = new THREE.Object3D();
  headTopAnchor.position.set(0, 2.55, 0);
  bodyPivot.add(headTopAnchor);

  return {
    root,
    bodyPivot,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    propGroup,
    shadowPlane,
    headTopAnchor,
  };
}

export function createSirHaseeb(textures: ProceduralTextures): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = makeShadowPlane(textures, 0.95);
  root.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xedc09a, roughness: 0.7 });
  const blazerMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.68 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  // Torso (smart navy blazer)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.29, 0.86, 12), blazerMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Red tie accent
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.06), tieMat);
  tie.position.set(0, 1.24, 0.3);
  bodyPivot.add(tie);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.86, 0);
  bodyPivot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14), skinMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat,
  );
  hair.position.y = 0.03;
  headGroup.add(hair);

  // Neat trimmed beard
  const beard = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 12, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
    hairMat,
  );
  beard.position.set(0, -0.04, 0.05);
  headGroup.add(beard);

  // Expressive determined eyes & brows
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeMat);
    eye.position.set(side * 0.11, 0.04, 0.29);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), hairMat);
    brow.position.set(side * 0.11, 0.14, 0.29);
    brow.rotation.z = -side * 0.25;
    headGroup.add(eye, brow);
  }

  // Limbs
  const leftLeg = makeLimb(0x334155, 0x0f172a, true, 0.71);
  leftLeg.position.set(-0.16, 0.73, 0);
  const rightLeg = makeLimb(0x334155, 0x0f172a, true, 0.71);
  rightLeg.position.set(0.16, 0.73, 0);

  const leftArm = makeLimb(0x1e3a5f, 0xedc09a, false, 0.61);
  leftArm.position.set(-0.39, 1.46, 0);
  const rightArm = makeLimb(0x1e3a5f, 0xedc09a, false, 0.61);
  rightArm.position.set(0.39, 1.46, 0);

  // Fanned Stack of Assignment Papers in Sir Haseeb's hand!
  const propGroup = new THREE.Group();
  const sheetMat = new THREE.MeshStandardMaterial({
    map: textures.assignmentPaperMap,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const plainSheetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  for (let p = 0; p < 4; p++) {
    const page = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.015, 0.54),
      p === 3 ? sheetMat : plainSheetMat,
    );
    page.position.set(p * 0.02, p * 0.028, p * 0.02);
    page.rotation.y = (p - 1.5) * 0.14;
    page.castShadow = true;
    propGroup.add(page);
  }
  propGroup.position.set(0, -0.54, 0.25);
  propGroup.rotation.set(0.45, -0.15, -0.1);
  leftArm.add(propGroup);

  bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

  const headTopAnchor = new THREE.Object3D();
  headTopAnchor.position.set(0, 2.52, 0);
  bodyPivot.add(headTopAnchor);

  return {
    root,
    bodyPivot,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    propGroup,
    shadowPlane,
    headTopAnchor,
  };
}

export interface AdeelAnimParams {
  runPhase: number;
  jumpOffsetY: number;
  isSliding: boolean;
  isBoosting: boolean;
  stumbleTimer: number;
  leanAngle: number;
  dangerLevel: number;
}

export function animateAdeel(rig: CharacterRig, params: AdeelAnimParams, elapsed: number): void {
  const { runPhase, jumpOffsetY, isSliding, isBoosting, stumbleTimer, leanAngle, dangerLevel } = params;

  rig.bodyPivot.position.y = jumpOffsetY;
  rig.shadowPlane.scale.setScalar(Math.max(0.45, 1 - jumpOffsetY * 0.16));
  (rig.shadowPlane.material as THREE.MeshBasicMaterial).opacity = Math.max(0.2, 0.6 - jumpOffsetY * 0.12);

  if (isSliding) {
    // Low baseball slide pose
    rig.bodyPivot.rotation.x = -1.15;
    rig.bodyPivot.position.y = 0.28;
    rig.bodyPivot.rotation.z = leanAngle * 0.5;
    rig.leftLeg.rotation.x = -0.35;
    rig.rightLeg.rotation.x = 0.25;
    rig.leftArm.rotation.x = 0.8;
    rig.rightArm.rotation.x = -0.7;
    rig.headGroup.rotation.x = 0.75;
    return;
  }

  const strideAmp = jumpOffsetY > 0.15 ? 0.35 : isBoosting ? 1.15 : 0.92;
  const s = Math.sin(runPhase);

  rig.leftLeg.rotation.x = s * strideAmp;
  rig.rightLeg.rotation.x = -s * strideAmp;
  rig.leftArm.rotation.x = -s * strideAmp * 0.95;
  rig.rightArm.rotation.x = s * strideAmp * 0.95;

  // Forward sprint lean + lane dodge bank
  const boostLean = isBoosting ? 0.34 : 0.16;
  const stumbleWobble = stumbleTimer > 0 ? Math.sin(elapsed * 28) * 0.25 : 0;
  rig.bodyPivot.rotation.x = boostLean + stumbleWobble;
  rig.bodyPivot.rotation.z = leanAngle;

  // Backpack bounce
  if (rig.backpack) {
    rig.backpack.position.y = 1.06 + Math.abs(Math.cos(runPhase)) * 0.06;
    rig.backpack.rotation.x = -0.08 - Math.abs(s) * 0.08;
  }

  // Head nervous glance-back when teachers are close!
  const glanceBack = dangerLevel > 0.45 ? Math.sin(elapsed * 3.5) * 0.55 * dangerLevel : 0;
  rig.headGroup.rotation.set(-0.08, glanceBack, Math.sin(runPhase * 2) * 0.05);
}

export function animateTeacher(
  rig: CharacterRig,
  runPhase: number,
  elapsed: number,
  waveOffset: number,
): void {
  const s = Math.sin(runPhase);
  rig.leftLeg.rotation.x = s * 0.95;
  rig.rightLeg.rotation.x = -s * 0.95;
  rig.leftArm.rotation.x = -s * 0.85 - 0.35;
  rig.rightArm.rotation.x = s * 0.85 - 0.35;

  rig.bodyPivot.rotation.x = 0.22;
  rig.bodyPivot.position.y = Math.abs(Math.sin(runPhase)) * 0.09;
  rig.headGroup.rotation.z = Math.sin(elapsed * 7 + waveOffset) * 0.08;

  if (rig.propGroup) {
    rig.propGroup.rotation.z = Math.sin(elapsed * 10 + waveOffset) * 0.22;
  }
}
