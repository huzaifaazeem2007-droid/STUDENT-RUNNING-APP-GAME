import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import {
  CollectibleKind,
  LANE_OFFSET,
  LaneIndex,
  ObstacleKind,
  getTrackPosition,
  trackHeight,
} from './types';

export interface TrackObstacle {
  id: number;
  kind: ObstacleKind;
  theta: number;
  lane: LaneIndex;
  mesh: THREE.Group;
  hitCooldown: number;
}

export interface TrackCollectible {
  id: number;
  kind: CollectibleKind;
  theta: number;
  lane: LaneIndex;
  mesh: THREE.Group;
  collected: boolean;
  respawnTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class ParticlePool {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private geo = new THREE.SphereGeometry(0.14, 6, 6);

  constructor() {
    for (let i = 0; i < 65; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
      });
    }
  }

  emit(pos: THREE.Vector3, colorHex: number, count: number, spread = 2.6, upSpeed = 3.2): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.life = 0.35 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.mesh.visible = true;
        p.mesh.position.copy(pos);
        p.mesh.scale.setScalar(0.8 + Math.random() * 0.8);
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
        p.vel.set(
          (Math.random() - 0.5) * spread,
          upSpeed * (0.4 + Math.random() * 0.8),
          (Math.random() - 0.5) * spread,
        );
        spawned++;
      }
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vel.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const t = Math.max(0, p.life / p.maxLife);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.9;
        p.mesh.scale.setScalar(0.4 + t * 0.9);
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }
  }

  dispose(): void {
    this.geo.dispose();
    this.particles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
  }
}

function buildStoneObstacle(): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, flatShading: true });
  const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95, flatShading: true });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), rockMat);
  mainRock.scale.set(1.3, 0.85, 1.0);
  mainRock.position.y = 0.52;
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;

  const sideRock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), darkRockMat);
  sideRock1.position.set(-0.62, 0.34, 0.18);
  sideRock1.rotation.set(0.4, 0.8, 0.2);
  sideRock1.castShadow = true;

  const sideRock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
  sideRock2.position.set(0.6, 0.3, -0.15);
  sideRock2.rotation.set(0.2, 1.1, 0.5);
  sideRock2.castShadow = true;

  g.add(mainRock, sideRock1, sideRock2);
  return g;
}

function buildBenchObstacle(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });

  // Cast iron side frames
  const legGeo = new THREE.BoxGeometry(0.12, 0.75, 0.76);
  for (const x of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(x, 0.375, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  // Wooden seat slats
  const slatGeo = new THREE.BoxGeometry(2.2, 0.08, 0.22);
  for (let s = -1; s <= 1; s++) {
    const slat = new THREE.Mesh(slatGeo, woodMat);
    slat.position.set(0, 0.58, s * 0.25);
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }

  // Backrest slats
  for (let b = 0; b < 2; b++) {
    const backSlat = new THREE.Mesh(slatGeo, woodMat);
    backSlat.position.set(0, 0.88 + b * 0.26, -0.34);
    backSlat.rotation.x = 0.16;
    backSlat.castShadow = true;
    g.add(backSlat);
  }

  return g;
}

function buildPuddleObstacle(): THREE.Group {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.95 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });

  const mudRim = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.48, 0.06, 18), rimMat);
  mudRim.position.y = 0.04;
  mudRim.receiveShadow = true;

  const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.075, 18), waterMat);
  waterPool.position.y = 0.055;
  waterPool.scale.set(1.12, 1, 0.82);

  g.add(mudRim, waterPool);
  return g;
}

function buildBookCollectible(): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xef4444, 0x3b82f6, 0x10b981];
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.8 });

  for (let i = 0; i < 3; i++) {
    const coverMat = new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.55 });
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.52), coverMat);
    book.position.y = 0.8 + i * 0.17;
    book.rotation.y = (i - 1) * 0.22;
    book.castShadow = true;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.48), pagesMat);
    pages.position.set(0.03, book.position.y, 0);
    pages.rotation.y = book.rotation.y;
    g.add(book, pages);
  }
  return g;
}

function buildSamosaCollectible(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const crustMat = new THREE.MeshStandardMaterial({
    map: textures.samosaMap,
    roughness: 0.65,
    metalness: 0.05,
  });
  const mintMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.45,
    emissive: 0x14532d,
    emissiveIntensity: 0.25,
  });

  // Triangular folded samosa pastry pyramid
  const pyramid = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 3), crustMat);
  pyramid.position.y = 0.95;
  pyramid.scale.set(1.15, 1.0, 0.82);
  pyramid.castShadow = true;

  // Crispy crimped rim base
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.1, 3), crustMat);
  rim.position.y = 0.62;
  rim.scale.set(1.15, 1.0, 0.82);

  // Glowing green chutney swirl ring beneath
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 20), mintMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.45;

  g.add(pyramid, rim, glowRing);
  return g;
}

function buildAssignmentCollectible(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const paperMat = new THREE.MeshStandardMaterial({
    map: textures.assignmentPaperMap,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.8,
    roughness: 0.25,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });

  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.88, 0.04), paperMat);
  sheet.position.y = 1.05;
  sheet.castShadow = true;

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 24), goldMat);
  halo.position.y = 1.05;

  g.add(sheet, halo);
  return g;
}

export function populateTrackEntities(
  sceneGroup: THREE.Group,
  textures: ProceduralTextures,
): { obstacles: TrackObstacle[]; collectibles: TrackCollectible[] } {
  const obstacles: TrackObstacle[] = [];
  const collectibles: TrackCollectible[] = [];
  const tmpPos = new THREE.Vector3();

  // Place 24 obstacles spaced around the circular track (skip theta near 0 start zone)
  const obsCount = 24;
  const obsKinds: ObstacleKind[] = ['stone', 'bench', 'puddle'];
  const lanes: LaneIndex[] = [-1, 0, 1];

  for (let i = 0; i < obsCount; i++) {
    const theta = 0.26 + (i / obsCount) * (Math.PI * 2 - 0.38);
    const kind = obsKinds[i % obsKinds.length];
    const lane = lanes[(i * 7 + (i % 3)) % 3];

    let mesh: THREE.Group;
    if (kind === 'stone') mesh = buildStoneObstacle();
    else if (kind === 'bench') mesh = buildBenchObstacle();
    else mesh = buildPuddleObstacle();

    getTrackPosition(theta, lane * LANE_OFFSET, tmpPos);
    mesh.position.copy(tmpPos);
    mesh.position.y = trackHeight(theta) + 0.04;
    // Align obstacle tangent to circular track
    mesh.rotation.y = -theta;

    sceneGroup.add(mesh);
    obstacles.push({
      id: i,
      kind,
      theta,
      lane,
      mesh,
      hitCooldown: 0,
    });
  }

  // Place 30 collectibles between obstacles (Books, Samosas, Assignments)
  const colCount = 30;
  for (let i = 0; i < colCount; i++) {
    const theta = 0.16 + (i / colCount) * (Math.PI * 2 - 0.22);
    const kind: CollectibleKind =
      i % 6 === 0 ? 'assignment' : i % 4 === 0 ? 'samosa' : 'book';
    const lane = lanes[(i * 5 + 1) % 3];

    let mesh: THREE.Group;
    if (kind === 'book') mesh = buildBookCollectible();
    else if (kind === 'samosa') mesh = buildSamosaCollectible(textures);
    else mesh = buildAssignmentCollectible(textures);

    getTrackPosition(theta, lane * LANE_OFFSET, tmpPos);
    mesh.position.copy(tmpPos);
    mesh.position.y = trackHeight(theta) + 0.08;

    sceneGroup.add(mesh);
    collectibles.push({
      id: i,
      kind,
      theta,
      lane,
      mesh,
      collected: false,
      respawnTimer: 0,
    });
  }

  return { obstacles, collectibles };
}
