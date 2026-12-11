import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { TRACK_RADIUS, TRACK_WIDTH, terrainHeight, trackHeight } from './types';

export interface SpectatorMember {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  head: THREE.Mesh;
  baseY: number;
  phase: number;
  theta: number;
}

export interface CampusWorld {
  root: THREE.Group;
  flagMesh: THREE.Mesh;
  spectators: SpectatorMember[];
  update: (elapsed: number, playerTheta: number) => void;
  dispose: () => void;
}

function buildHitecBuilding(textures: ProceduralTextures): THREE.Group {
  const building = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.78,
    metalness: 0.05,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickMap,
    roughness: 0.85,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x163a5f,
    roughness: 0.55,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.15,
    metalness: 0.75,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.85,
  });

  // Grand stone plinth / steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(34, 1.4, 22), stoneMat);
  plinth.position.y = 0.7;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  building.add(plinth);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 4), stoneMat);
  step1.position.set(0, 0.25, 12.2);
  step1.receiveShadow = true;
  building.add(step1);

  // Main central academic block
  const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(26, 11.5, 16), brickMat);
  mainBlock.position.set(0, 7.15, 0);
  mainBlock.castShadow = true;
  mainBlock.receiveShadow = true;
  building.add(mainBlock);

  // Left & Right academic wings
  const wingGeo = new THREE.BoxGeometry(11, 8.8, 13);
  const leftWing = new THREE.Mesh(wingGeo, stoneMat);
  leftWing.position.set(-16.5, 5.8, -0.8);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  building.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, stoneMat);
  rightWing.position.set(16.5, 5.8, -0.8);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  building.add(rightWing);

  // Wing pitched roofs
  const wingRoofGeo = new THREE.ConeGeometry(8.8, 3.2, 4);
  const leftRoof = new THREE.Mesh(wingRoofGeo, roofMat);
  leftRoof.position.set(-16.5, 11.8, -0.8);
  leftRoof.rotation.y = Math.PI / 4;
  leftRoof.castShadow = true;
  building.add(leftRoof);

  const rightRoof = new THREE.Mesh(wingRoofGeo, roofMat);
  rightRoof.position.set(16.5, 11.8, -0.8);
  rightRoof.rotation.y = Math.PI / 4;
  rightRoof.castShadow = true;
  building.add(rightRoof);

  // Portico columns (front + back sides so visible from all around the circular track)
  const colGeo = new THREE.CylinderGeometry(0.48, 0.56, 9.6, 12);
  for (let side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(i * 3.1, 6.2, side * 9.1);
      col.castShadow = true;
      building.add(col);
    }

    // Portico roof beam
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.5, 2.8), stoneMat);
    lintel.position.set(0, 11.4, side * 9.1);
    lintel.castShadow = true;
    building.add(lintel);

    // Big HITEC UNIVERSITY Signboard on both front & back facades
    const signMat = new THREE.MeshStandardMaterial({
      map: textures.hitecSignMap,
      roughness: 0.4,
      metalness: 0.1,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(13.5, 3.3, 0.45), signMat);
    signBoard.position.set(0, 13.6, side * 8.4);
    if (side === -1) signBoard.rotation.y = Math.PI;
    building.add(signBoard);
  }

  // Windows grid across front & back
  const winGeo = new THREE.BoxGeometry(2.1, 2.4, 0.25);
  for (let side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let col of [-18.5, -14.5, 14.5, 18.5]) {
        const win = new THREE.Mesh(winGeo, glassMat);
        win.position.set(col, 4.4 + row * 3.4, side * 5.8 - (side === 1 ? 0.1 : -0.1));
        building.add(win);
      }
    }
  }

  // Clock tower rising above the central hall
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 7.5, 7.2), stoneMat);
  towerBase.position.set(0, 16.5, 0);
  towerBase.castShadow = true;
  building.add(towerBase);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(5.6, 5.2, 4), roofMat);
  spire.position.set(0, 22.8, 0);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  building.add(spire);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 12), goldMat);
  finial.position.set(0, 25.6, 0);
  building.add(finial);

  // Clock dials on 4 sides of tower
  const dialGeo = new THREE.CylinderGeometry(1.55, 1.55, 0.25, 20);
  const dialMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x0f294a, roughness: 0.4, metalness: 0.6 });
  for (let dir = 0; dir < 4; dir++) {
    const angle = (dir * Math.PI) / 2;
    const dialGroup = new THREE.Group();
    const dial = new THREE.Mesh(dialGeo, dialMat);
    dial.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.16, 8, 24), rimMat);
    rim.position.z = 0.08;
    dialGroup.add(dial, rim);
    dialGroup.position.set(Math.sin(angle) * 3.65, 17.5, Math.cos(angle) * 3.65);
    dialGroup.rotation.y = angle;
    building.add(dialGroup);
  }

  return building;
}

function createSpectator(shirtColor: number, hairColor: number, phase: number, theta: number): SpectatorMember {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c29f, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });

  // Legs (grounded at y = 0)
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.45, 4, 8);
  const legL = new THREE.Mesh(legGeo, pantMat);
  legL.position.set(-0.16, 0.36, 0);
  const legR = new THREE.Mesh(legGeo, pantMat);
  legR.position.set(0.16, 0.36, 0);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.72, 10), shirtMat);
  torso.position.y = 1.02;
  torso.castShadow = true;

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 12), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.y = 1.66;
  head.add(hair);

  // Laughing open mouth
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 }),
  );
  mouth.scale.set(1.2, 0.8, 0.5);
  mouth.position.set(0, -0.07, 0.24);
  head.add(mouth);

  // Arms (pivoted near shoulders for cheering/clapping)
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.44, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.36, 1.25, 0);
  leftArm.rotation.z = 2.4;

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.36, 1.25, 0);
  rightArm.rotation.z = -2.4;

  group.add(legL, legR, torso, head, leftArm, rightArm);

  return {
    group,
    leftArm,
    rightArm,
    head,
    baseY: 0,
    phase,
    theta,
  };
}

export function createCampusWorld(textures: ProceduralTextures): CampusWorld {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Vast Rolling Campus Terrain (inner plaza -> circular hilly track -> outer meadow hills)
  const radialSegs = 60;
  const angSegs = 180;
  const maxRadius = 235;
  const terrainGeo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    // Non-linear radial distribution: denser near track radius
    const t = i / radialSegs;
    const r = t * t * maxRadius;
    for (let j = 0; j <= angSegs; j++) {
      const theta = (j / angSegs) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const y = terrainHeight(x, z);
      positions.push(x, y, z);
      uvs.push(x * 0.04, z * 0.04);
    }
  }

  for (let i = 0; i < radialSegs; i++) {
    for (let j = 0; j < angSegs; j++) {
      const a = i * (angSegs + 1) + j;
      const b = (i + 1) * (angSegs + 1) + j;
      const c = (i + 1) * (angSegs + 1) + (j + 1);
      const d = i * (angSegs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    roughness: 0.92,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 2. Circular Hilly Running Track Ribbon (elevated +0.05 above terrain to prevent Z-fighting)
  const trackSegs = 240;
  const halfW = TRACK_WIDTH / 2;
  const trackGeo = new THREE.BufferGeometry();
  const tPos: number[] = [];
  const tUvs: number[] = [];
  const tIdx: number[] = [];

  for (let i = 0; i <= trackSegs; i++) {
    const frac = i / trackSegs;
    const theta = frac * Math.PI * 2;
    const y = trackHeight(theta) + 0.05;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    const rInner = TRACK_RADIUS - halfW;
    const rOuter = TRACK_RADIUS + halfW;

    tPos.push(cos * rInner, y, sin * rInner);
    tPos.push(cos * rOuter, y, sin * rOuter);
    tUvs.push(0, frac);
    tUvs.push(1, frac);
  }

  for (let i = 0; i < trackSegs; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = i * 2 + 2;
    const d = i * 2 + 3;
    tIdx.push(a, b, c);
    tIdx.push(b, d, c);
  }

  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUvs, 2));
  trackGeo.setIndex(tIdx);
  trackGeo.computeVertexNormals();

  const trackMat = new THREE.MeshStandardMaterial({
    map: textures.trackMap,
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.receiveShadow = true;
  root.add(trackMesh);
  disposables.push(trackGeo, trackMat);

  // 3. Central HITEC University Building + Plaza + Flagpole
  const hitecBuilding = buildHitecBuilding(textures);
  hitecBuilding.position.set(0, 1.5, -2);
  root.add(hitecBuilding);

  // Campus Courtyard Brick Plaza Circle
  const plazaGeo = new THREE.CylinderGeometry(28, 29, 0.35, 36);
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe2d5c3, roughness: 0.88 });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(0, 1.48, 0);
  plaza.receiveShadow = true;
  root.add(plaza);
  disposables.push(plazaGeo, plazaMat);

  // Tall Flagpole with Waving Pakistan/HITEC Flag in front of main building
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 16, 10);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 });
  const flagpole = new THREE.Mesh(poleGeo, poleMat);
  flagpole.position.set(0, 9.5, 20);
  flagpole.castShadow = true;
  root.add(flagpole);

  const flagGeo = new THREE.PlaneGeometry(4.2, 2.4, 10, 4);
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(2.15, 16.0, 20);
  root.add(flagMesh);
  disposables.push(poleGeo, poleMat, flagGeo, flagMat);

  // 4. Instanced Cartoon Trees around outer & inner campus lawns
  const treeCoords: Array<{ x: number; z: number; scale: number; tint: number }> = [];
  // Outer ring trees (multiple depth layers)
  for (let i = 0; i < 64; i++) {
    const theta = (i / 64) * Math.PI * 2 + (i % 2) * 0.04;
    const r = TRACK_RADIUS + 14 + (i % 4) * 10 + Math.sin(i * 3.1) * 3;
    treeCoords.push({
      x: Math.cos(theta) * r,
      z: Math.sin(theta) * r,
      scale: 0.86 + ((i * 37) % 30) / 100,
      tint: (i * 19) % 10,
    });
  }
  // Inner ring trees around the campus quad (avoiding central building footprint)
  for (let i = 0; i < 20; i++) {
    const theta = (i / 20) * Math.PI * 2;
    const r = TRACK_RADIUS - 12.5 - (i % 2) * 5;
    treeCoords.push({
      x: Math.cos(theta) * r,
      z: Math.sin(theta) * r,
      scale: 0.85 + ((i * 23) % 25) / 100,
      tint: (i * 13) % 10,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 8);
  trunkGeo.translate(0, 1.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const crown1Geo = new THREE.DodecahedronGeometry(2.2, 1);
  crown1Geo.translate(0, 4.3, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const crown1Inst = new THREE.InstancedMesh(crown1Geo, crownMat, treeCoords.length);
  crown1Inst.castShadow = true;

  const crown2Geo = new THREE.DodecahedronGeometry(1.55, 1);
  crown2Geo.translate(0.4, 5.8, -0.2);
  const crown2Inst = new THREE.InstancedMesh(crown2Geo, crownMat, treeCoords.length);
  crown2Inst.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const greens = [0x22c55e, 0x16a34a, 0x4ade80, 0x15803d, 0x65a30d];

  treeCoords.forEach((tc, idx) => {
    const y = terrainHeight(tc.x, tc.z);
    dummy.position.set(tc.x, y - 0.1, tc.z);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.setScalar(tc.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crown1Inst.setMatrixAt(idx, dummy.matrix);
    crown2Inst.setMatrixAt(idx, dummy.matrix);

    color.setHex(greens[tc.tint % greens.length]);
    crown1Inst.setColorAt(idx, color);
    color.offsetHSL(0.01, 0, 0.06);
    crown2Inst.setColorAt(idx, color);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  crown1Inst.instanceMatrix.needsUpdate = true;
  crown2Inst.instanceMatrix.needsUpdate = true;
  if (crown1Inst.instanceColor) crown1Inst.instanceColor.needsUpdate = true;
  if (crown2Inst.instanceColor) crown2Inst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crown1Inst.computeBoundingSphere();
  crown2Inst.computeBoundingSphere();

  root.add(trunkInst, crown1Inst, crown2Inst);
  disposables.push(trunkGeo, trunkMat, crown1Geo, crown2Geo, crownMat);

  // 5. Crowd of Students Watching & Laughing along the circular track
  const spectators: SpectatorMember[] = [];
  const shirtPalette = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xec4899, 0x8b5cf6, 0x06b6d4];
  const hairPalette = [0x1e293b, 0x3f2314, 0x0f172a, 0x5c3a21];

  // Create 8 cheering student clusters around the circular track
  const standGeo = new THREE.BoxGeometry(5.6, 0.45, 1.8);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
  disposables.push(standGeo, standMat);

  for (let cluster = 0; cluster < 10; cluster++) {
    const baseTheta = (cluster / 10) * Math.PI * 2 + 0.18;
    const isInner = cluster % 2 === 0;
    const rBase = isInner ? TRACK_RADIUS - 7.6 : TRACK_RADIUS + 7.6;

    // Small wooden bleacher platform
    const sx = Math.cos(baseTheta) * (rBase + (isInner ? -0.4 : 0.4));
    const sz = Math.sin(baseTheta) * (rBase + (isInner ? -0.4 : 0.4));
    const sy = terrainHeight(sx, sz);
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.set(sx, sy + 0.22, sz);
    stand.rotation.y = -baseTheta + Math.PI / 2;
    stand.receiveShadow = true;
    stand.castShadow = true;
    root.add(stand);

    for (let s = -1; s <= 1; s++) {
      const th = baseTheta + s * 0.032;
      const px = Math.cos(th) * rBase;
      const pz = Math.sin(th) * rBase;
      const py = terrainHeight(px, pz);

      const member = createSpectator(
        shirtPalette[(cluster * 3 + s + 10) % shirtPalette.length],
        hairPalette[(cluster + s + 4) % hairPalette.length],
        cluster * 1.4 + s * 0.9,
        th,
      );
      member.baseY = py;
      member.group.position.set(px, py, pz);
      // Face toward the running track
      member.group.lookAt(
        Math.cos(th) * TRACK_RADIUS,
        py + 1.0,
        Math.sin(th) * TRACK_RADIUS,
      );
      root.add(member.group);
      spectators.push(member);
    }
  }

  return {
    root,
    flagMesh,
    spectators,
    update: (elapsed: number, playerTheta: number) => {
      // Animate waving campus flag vertices subtly
      const posAttr = flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const wave = Math.sin(elapsed * 5.2 + vx * 1.4) * (0.14 * ((vx + 2.1) / 4.2));
        posAttr.setZ(i, wave);
      }
      posAttr.needsUpdate = true;

      // Animate laughing & cheering student spectators (faster when Adeel passes near!)
      for (let i = 0; i < spectators.length; i++) {
        const sp = spectators[i];
        const dTheta = Math.abs(Math.atan2(Math.sin(sp.theta - playerTheta), Math.cos(sp.theta - playerTheta)));
        const excitement = dTheta < 0.45 ? 1.8 : 1.0;
        const bounce = Math.abs(Math.sin(elapsed * 5.5 * excitement + sp.phase)) * 0.24 * excitement;
        sp.group.position.y = sp.baseY + bounce;
        sp.leftArm.rotation.z = 2.3 + Math.sin(elapsed * 9 * excitement + sp.phase) * 0.45;
        sp.rightArm.rotation.z = -2.3 - Math.cos(elapsed * 9 * excitement + sp.phase) * 0.45;
        sp.head.rotation.z = Math.sin(elapsed * 6 + sp.phase) * 0.14;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
