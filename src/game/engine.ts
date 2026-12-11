import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  CharacterRig,
  animateAdeel,
  animateTeacher,
  createAdeel,
  createSirHaseeb,
  createSirTaj,
} from './characters';
import {
  ParticlePool,
  TrackCollectible,
  TrackObstacle,
  populateTrackEntities,
} from './entities';
import { ProceduralTextures, createProceduralTextures } from './textures';
import { CampusWorld, createCampusWorld } from './track';
import {
  GameHudState,
  GamePhase,
  LANE_OFFSET,
  LaneIndex,
  PickupToast,
  SpeechBubbleData,
  TRACK_RADIUS,
  getTrackPosition,
  trackHeight,
} from './types';

const STORAGE_BEST_SCORE = 'hitec_circle_chase_best_score';
const STORAGE_BEST_DIST = 'hitec_circle_chase_best_dist';

// Reusable scratch objects (zero GC in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface ActiveDialogue {
  speaker: 'Sir Taj' | 'Sir Haseeb' | 'Adeel';
  text: string;
  accent: 'amber' | 'rose' | 'sky';
  remaining: number;
}

export class HitecChaseEngine {
  private container: HTMLElement;
  private onHudUpdate: (state: GameHudState) => void;
  private onContextLostCallback?: (lost: boolean) => void;
  readonly audio = new GameAudio();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private world: CampusWorld;
  private particles: ParticlePool;
  private isSoftwareGl: boolean;

  private adeel: CharacterRig;
  private sirTaj: CharacterRig;
  private sirHaseeb: CharacterRig;

  private obstacles: TrackObstacle[] = [];
  private collectibles: TrackCollectible[] = [];

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudThrottle = 0;
  private disposed = false;

  // Gameplay state
  private phase: GamePhase = 'start';
  private playerTheta = 0;
  private startTheta = 0;
  private targetLane: LaneIndex = 0;
  private currentLateral = 0; // actual lateral offset on track
  private baseSpeedMps = 13.5; // meters per second
  private currentSpeedMps = 13.5;
  private topSpeedKmh = 0;
  private chaseGap = 11.5; // meters behind Adeel
  private chaseDifficulty = 1.0;

  private jumpY = 0;
  private jumpVel = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private boostTimer = 0;
  private boostCharge = 100;
  private stumbleTimer = 0;
  private runPhase = 0;

  private score = 0;
  private bestScore = 0;
  private distance = 0;
  private bestDistance = 0;
  private booksCollected = 0;
  private samosasCollected = 0;
  private assignmentsCollected = 0;
  private caughtBy: 'Sir Taj' | 'Sir Haseeb' | null = null;
  private newRecord = false;

  // Funny dialogues & pickup toasts
  private dialogueTimer = 2.0;
  private dialogueIndex = 0;
  private activeDialogue: ActiveDialogue | null = null;
  private toasts: Array<PickupToast & { life: number; worldPos: THREE.Vector3 }> = [];
  private nextToastId = 1;

  // Camera damping state
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInitialized = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (state: GameHudState) => void,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostCallback = onContextLost;

    try {
      this.bestScore = Number(localStorage.getItem(STORAGE_BEST_SCORE) || '0') || 0;
      this.bestDistance = Number(localStorage.getItem(STORAGE_BEST_DIST) || '0') || 0;
    } catch {
      this.bestScore = 0;
      this.bestDistance = 0;
    }

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcceeff);
    this.scene.fog = new THREE.FogExp2(0xcceeff, 0.0044);

    // Mandatory studio environment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 420);

    // Warm/cool 3-point outdoor daylight rig
    const hemi = new THREE.HemisphereLight(0xbbe6ff, 0x3f6212, 0.78);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.85);
    this.sunLight.position.set(40, 52, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    rimLight.position.set(-45, 25, -40);
    this.scene.add(rimLight);

    // Build textures, world, characters, entities, particles
    this.textures = createProceduralTextures(this.renderer);
    this.world = createCampusWorld(this.textures);
    this.scene.add(this.world.root);

    const entityGroup = new THREE.Group();
    const populated = populateTrackEntities(entityGroup, this.textures);
    this.obstacles = populated.obstacles;
    this.collectibles = populated.collectibles;
    this.scene.add(entityGroup);

    this.particles = new ParticlePool();
    this.scene.add(this.particles.group);

    this.adeel = createAdeel(this.textures);
    this.sirTaj = createSirTaj(this.textures);
    this.sirHaseeb = createSirHaseeb(this.textures);
    this.scene.add(this.adeel.root, this.sirTaj.root, this.sirHaseeb.root);

    this.positionCharactersOnTrack(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLostCallback?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLostCallback?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  startGame(): void {
    this.audio.unlock();
    this.phase = 'playing';
    this.playerTheta = 0;
    this.startTheta = 0;
    this.targetLane = 0;
    this.currentLateral = 0;
    this.baseSpeedMps = 13.8;
    this.currentSpeedMps = 13.8;
    this.topSpeedKmh = 49;
    this.chaseGap = 11.5;
    this.chaseDifficulty = 1.0;

    this.jumpY = 0;
    this.jumpVel = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.boostTimer = 0;
    this.boostCharge = 100;
    this.stumbleTimer = 0;
    this.runPhase = 0;

    this.score = 0;
    this.distance = 0;
    this.booksCollected = 0;
    this.samosasCollected = 0;
    this.assignmentsCollected = 0;
    this.caughtBy = null;
    this.newRecord = false;
    this.toasts = [];
    this.dialogueTimer = 1.4;
    this.dialogueIndex = 0;
    this.activeDialogue = {
      speaker: 'Sir Taj',
      text: 'Adeel ruk jao, assignment kahan hai!',
      accent: 'amber',
      remaining: 2.8,
    };

    for (const obs of this.obstacles) {
      obs.hitCooldown = 0;
    }
    for (const col of this.collectibles) {
      col.collected = false;
      col.respawnTimer = 0;
      col.mesh.visible = true;
    }

    this.camInitialized = false;
    this.audio.startMusic();
    this.emitHud();
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.stopMusic();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.audio.startMusic();
      this.emitHud();
    }
  }

  // Player actions
  jump(): void {
    if (this.phase !== 'playing') return;
    if (this.isGrounded) {
      this.jumpVel = 11.8;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.audio.playJump();
      this.particles.emit(this.adeel.root.position, 0xe2e8f0, 6, 2.2, 2.2);
    }
  }

  slide(): void {
    if (this.phase !== 'playing') return;
    if (!this.isGrounded) {
      // Fast-fall straight into a slide!
      this.jumpVel = Math.min(this.jumpVel, -18);
    }
    this.slideTimer = 0.72;
    this.audio.playSlide();
  }

  dodge(dir: -1 | 1): void {
    if (this.phase !== 'playing') return;
    const next = Math.max(-1, Math.min(1, this.targetLane + dir)) as LaneIndex;
    if (next !== this.targetLane) {
      this.targetLane = next;
      this.audio.playDodge();
    }
  }

  triggerBoost(): void {
    if (this.phase !== 'playing') return;
    if (this.boostCharge >= 28 && this.boostTimer <= 0.15) {
      this.boostCharge = Math.max(0, this.boostCharge - 35);
      this.boostTimer = 1.85;
      this.audio.playBoost();
      this.particles.emit(this.adeel.root.position, 0xfbbf24, 12, 3.2, 3.5);
      this.addToast('TURBO BOOST!', '#f59e0b', this.adeel.root.position);
    }
  }

  private addToast(label: string, color: string, worldPos: THREE.Vector3): void {
    this.toasts.push({
      id: this.nextToastId++,
      label,
      color,
      x: 0,
      y: 0,
      life: 0.85,
      worldPos: worldPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
    });
  }

  private triggerGameOver(catcher: 'Sir Taj' | 'Sir Haseeb'): void {
    this.phase = 'gameover';
    this.caughtBy = catcher;
    this.audio.stopMusic();
    this.audio.playGameOver();

    this.activeDialogue = {
      speaker: catcher,
      text:
        catcher === 'Sir Taj'
          ? 'Adeel ruk jao, assignment kahan hai!'
          : 'Adeel beta, attendance kahan hai tumhari!',
      accent: catcher === 'Sir Taj' ? 'amber' : 'rose',
      remaining: 999,
    };

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.newRecord = true;
      try {
        localStorage.setItem(STORAGE_BEST_SCORE, String(finalScore));
      } catch {
        // ignore storage restrictions
      }
    }
    if (finalDist > this.bestDistance) {
      this.bestDistance = finalDist;
      try {
        localStorage.setItem(STORAGE_BEST_DIST, String(finalDist));
      } catch {
        // ignore
      }
    }
    this.emitHud();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.phase !== 'paused') {
      this.elapsed += dt;
    }

    if (this.phase === 'start') {
      this.updateStartShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt);
    } else if (this.phase === 'gameover') {
      this.updateGameOverCamera(dt);
    }

    this.world.update(this.elapsed, this.playerTheta);
    this.particles.update(dt);

    // Keep sun shadow frustum centered near Adeel around the circular track
    const adeelPos = this.adeel.root.position;
    this.sunLight.position.set(adeelPos.x + 28, adeelPos.y + 42, adeelPos.z + 20);
    this.sunLight.target.position.copy(adeelPos);
    this.sunLight.target.updateMatrixWorld();

    this.renderer.render(this.scene, this.camera);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateStartShowcase(dt: number): void {
    // Live animated chase demo rolling smoothly around HITEC University in the background!
    const demoAngularSpeed = 12.5 / TRACK_RADIUS;
    this.playerTheta += demoAngularSpeed * dt;
    this.runPhase += dt * 14;
    this.positionCharactersOnTrack(dt);

    animateAdeel(
      this.adeel,
      {
        runPhase: this.runPhase,
        jumpOffsetY: 0,
        isSliding: false,
        isBoosting: false,
        stumbleTimer: 0,
        leanAngle: 0,
        dangerLevel: 0.7,
      },
      this.elapsed,
    );
    animateTeacher(this.sirTaj, this.runPhase * 1.05, this.elapsed, 0);
    animateTeacher(this.sirHaseeb, this.runPhase * 1.05 + 0.8, this.elapsed, 1.7);

    // Sweeping scenic camera showing Adeel, teachers, track, and HITEC University building
    const camTheta = this.playerTheta - 0.14;
    getTrackPosition(camTheta, -8.5, _vecA);
    _vecA.y += 5.4;
    this.camera.position.lerp(_vecA, 1 - Math.exp(-4 * dt));
    getTrackPosition(this.playerTheta - 0.03, 0, _vecB);
    _vecB.y += 2.0;
    this.camera.lookAt(_vecB);
  }

  private updateGameplay(dt: number): void {
    // 1. Speed & Boost progression
    this.chaseDifficulty = Math.min(1.65, 1.0 + this.distance / 750);
    const desiredBase = 13.5 + Math.min(7.5, this.distance / 150);
    this.baseSpeedMps = THREE.MathUtils.damp(this.baseSpeedMps, desiredBase, 3, dt);

    if (this.boostTimer > 0) {
      this.boostTimer -= dt;
    } else {
      this.boostCharge = Math.min(100, this.boostCharge + dt * 9.5);
    }

    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
    }

    const boostBonus = this.boostTimer > 0 ? 9.5 : 0;
    const stumblePenalty = this.stumbleTimer > 0 ? -5.8 : 0;
    const targetSpeed = Math.max(7.2, this.baseSpeedMps + boostBonus + stumblePenalty);
    this.currentSpeedMps = THREE.MathUtils.damp(this.currentSpeedMps, targetSpeed, 6, dt);

    const speedKmh = Math.round(this.currentSpeedMps * 3.6);
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

    // 2. Advance Adeel around the circular track
    const dMeters = this.currentSpeedMps * dt;
    this.distance += dMeters;
    this.score += dMeters * 0.65;
    this.playerTheta += dMeters / TRACK_RADIUS;

    // 3. Teacher chase gap physics (Sir Taj & Sir Haseeb pursue relentlessly)
    const teacherSpeed = (13.3 + Math.min(7.35, this.distance / 152)) * (this.stumbleTimer > 0 ? 1.12 : 1.0);
    const gapDelta = (this.currentSpeedMps - teacherSpeed) * dt;
    this.chaseGap = THREE.MathUtils.clamp(this.chaseGap + gapDelta, 0.6, 17.5);

    const dangerLevel = THREE.MathUtils.clamp(1 - (this.chaseGap - 1.3) / 10.5, 0, 1);
    this.audio.setUrgency(dangerLevel);

    if (this.chaseGap <= 1.25) {
      this.triggerGameOver(Math.random() > 0.5 ? 'Sir Taj' : 'Sir Haseeb');
      return;
    }

    // 4. Lateral lane dodging (note: left lane = -1 => +LANE_OFFSET outward = screen LEFT)
    const targetLateral = -this.targetLane * LANE_OFFSET;
    const prevLat = this.currentLateral;
    this.currentLateral = THREE.MathUtils.damp(this.currentLateral, targetLateral, 14, dt);
    const leanAngle = THREE.MathUtils.clamp((this.currentLateral - prevLat) * 2.1, -0.32, 0.32);

    // 5. Jump & Slide physics
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
    }
    if (!this.isGrounded) {
      this.jumpVel -= 32 * dt;
      this.jumpY += this.jumpVel * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVel = 0;
        this.isGrounded = true;
        this.particles.emit(this.adeel.root.position, 0xd6d3d1, 5, 2.0, 1.8);
      }
    }

    const isSliding = this.slideTimer > 0 && this.isGrounded;
    const isBoosting = this.boostTimer > 0;

    // Running dust & speed boost streaks
    this.runPhase += dt * (this.currentSpeedMps * 1.15);
    if (isBoosting && Math.random() < 0.55) {
      this.particles.emit(this.adeel.root.position, 0xfbbf24, 1, 1.4, 1.4);
    } else if (isSliding && Math.random() < 0.5) {
      this.particles.emit(this.adeel.root.position, 0xe2e8f0, 1, 1.6, 1.6);
    }

    // 6. Position characters & animate
    this.positionCharactersOnTrack(dt);
    animateAdeel(
      this.adeel,
      {
        runPhase: this.runPhase,
        jumpOffsetY: this.jumpY,
        isSliding,
        isBoosting,
        stumbleTimer: this.stumbleTimer,
        leanAngle,
        dangerLevel,
      },
      this.elapsed,
    );
    animateTeacher(this.sirTaj, this.runPhase * 1.06, this.elapsed, 0);
    animateTeacher(this.sirHaseeb, this.runPhase * 1.06 + 0.9, this.elapsed, 1.9);

    // 7. Collisions with Obstacles & Collectibles around circular track
    this.checkCollisions(dt, isSliding);

    // 8. Funny Dialogue Rotation
    this.updateDialogues(dt, dangerLevel);

    // 9. Update floating pickup toasts
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      this.toasts[i].worldPos.y += dt * 1.8;
      if (this.toasts[i].life <= 0) {
        this.toasts.splice(i, 1);
      }
    }

    // 10. Dynamic Third-Person Chase Camera
    this.updateChaseCamera(dt, isBoosting);
  }

  private positionCharactersOnTrack(dt: number): void {
    // Adeel
    getTrackPosition(this.playerTheta, this.currentLateral, _vecA);
    this.adeel.root.position.copy(_vecA);
    getTrackPosition(this.playerTheta + 0.05, this.currentLateral, _vecB);
    this.adeel.root.lookAt(_vecB);

    // Sir Taj (chasing slightly left/behind) & Sir Haseeb (chasing slightly right/behind)
    const gapTheta = this.chaseGap / TRACK_RADIUS;
    const tajTheta = this.playerTheta - gapTheta;
    const haseebTheta = this.playerTheta - gapTheta - 0.012;

    const tajLat = THREE.MathUtils.lerp(this.currentLateral, 1.15, 0.35);
    const haseebLat = THREE.MathUtils.lerp(this.currentLateral, -1.15, 0.35);

    getTrackPosition(tajTheta, tajLat, _vecA);
    this.sirTaj.root.position.copy(_vecA);
    getTrackPosition(tajTheta + 0.05, tajLat, _vecB);
    this.sirTaj.root.lookAt(_vecB);

    getTrackPosition(haseebTheta, haseebLat, _vecA);
    this.sirHaseeb.root.position.copy(_vecA);
    getTrackPosition(haseebTheta + 0.05, haseebLat, _vecB);
    this.sirHaseeb.root.lookAt(_vecB);

    void dt;
  }

  private checkCollisions(dt: number, isSliding: boolean): void {
    const adeelThetaMod = ((this.playerTheta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    // Obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (obs.hitCooldown > 0) {
        obs.hitCooldown -= dt;
        continue;
      }

      const dTheta = Math.atan2(
        Math.sin(adeelThetaMod - obs.theta),
        Math.cos(adeelThetaMod - obs.theta),
      );
      const arcDist = Math.abs(dTheta) * TRACK_RADIUS;
      if (arcDist < 1.15) {
        const obsLateral = -obs.lane * LANE_OFFSET;
        const latDist = Math.abs(this.currentLateral - obsLateral);
        if (latDist < 1.38) {
          if (obs.kind === 'puddle') {
            // Can jump over OR slide cleanly across water puddle!
            if (this.jumpY < 0.45 && !isSliding) {
              obs.hitCooldown = 1.6;
              this.stumbleTimer = 0.65;
              this.chaseGap = Math.max(1.0, this.chaseGap - 1.9);
              this.audio.playSplash();
              this.particles.emit(this.adeel.root.position, 0x38bdf8, 12, 3.4, 3.8);
              this.addToast('SPLASH! -Speed', '#0284c7', this.adeel.root.position);
            } else if (isSliding) {
              obs.hitCooldown = 1.6;
              this.particles.emit(this.adeel.root.position, 0x7dd3fc, 7, 2.8, 2.5);
            }
          } else {
            // Stone or Bench: Jump >= 0.88m clears it cleanly
            const clearance = obs.kind === 'bench' ? 1.05 : 0.85;
            if (this.jumpY < clearance) {
              obs.hitCooldown = 1.8;
              this.stumbleTimer = 0.82;
              this.chaseGap = Math.max(1.0, this.chaseGap - 2.6);
              this.audio.playStumble();
              this.particles.emit(this.adeel.root.position, 0x94a3b8, 10, 3.0, 3.2);
              this.addToast('OUCH! Watch out!', '#ef4444', this.adeel.root.position);
            }
          }
        }
      }
    }

    // Collectibles
    for (let i = 0; i < this.collectibles.length; i++) {
      const col = this.collectibles[i];
      if (col.collected) {
        col.respawnTimer -= dt;
        if (col.respawnTimer <= 0) {
          col.collected = false;
          col.mesh.visible = true;
        }
        continue;
      }

      // Spin & float collectible gently
      col.mesh.rotation.y += dt * 2.4;
      col.mesh.position.y = trackHeight(col.theta) + 0.1 + Math.sin(this.elapsed * 3.5 + col.id) * 0.16;

      const dTheta = Math.atan2(
        Math.sin(adeelThetaMod - col.theta),
        Math.cos(adeelThetaMod - col.theta),
      );
      const arcDist = Math.abs(dTheta) * TRACK_RADIUS;
      if (arcDist < 1.35) {
        const colLateral = -col.lane * LANE_OFFSET;
        const latDist = Math.abs(this.currentLateral - colLateral);
        if (latDist < 1.5 && this.jumpY < 2.4) {
          col.collected = true;
          col.respawnTimer = 10;
          col.mesh.visible = false;

          if (col.kind === 'book') {
            this.score += 10;
            this.booksCollected++;
            this.boostCharge = Math.min(100, this.boostCharge + 10);
            this.audio.playBook();
            this.particles.emit(col.mesh.position, 0x3b82f6, 8, 2.5, 3.0);
            this.addToast('+10 Book!', '#2563eb', col.mesh.position);
          } else if (col.kind === 'samosa') {
            this.score += 20;
            this.samosasCollected++;
            this.boostTimer = Math.max(this.boostTimer, 2.1);
            this.boostCharge = Math.min(100, this.boostCharge + 35);
            this.chaseGap = Math.min(17.5, this.chaseGap + 1.8);
            this.audio.playSamosa();
            this.particles.emit(col.mesh.position, 0xf59e0b, 14, 3.4, 3.8);
            this.addToast('SAMOSA +SPEED!', '#d97706', col.mesh.position);
          } else {
            this.score += 50;
            this.assignmentsCollected++;
            this.boostCharge = Math.min(100, this.boostCharge + 25);
            this.audio.playAssignment();
            this.particles.emit(col.mesh.position, 0x10b981, 14, 3.6, 4.2);
            this.addToast('+50 Assignment!', '#059669', col.mesh.position);
          }
        }
      }
    }
  }

  private updateDialogues(dt: number, dangerLevel: number): void {
    if (this.activeDialogue) {
      this.activeDialogue.remaining -= dt;
      if (this.activeDialogue.remaining <= 0) {
        this.activeDialogue = null;
      }
    }

    this.dialogueTimer -= dt * (1 + dangerLevel * 0.6);
    if (this.dialogueTimer <= 0) {
      const script: Array<Omit<ActiveDialogue, 'remaining'>> = [
        {
          speaker: 'Sir Taj',
          text: 'Adeel ruk jao, assignment kahan hai!',
          accent: 'amber',
        },
        {
          speaker: 'Adeel',
          text: 'Sir please, ek chance de dein!',
          accent: 'sky',
        },
        {
          speaker: 'Sir Haseeb',
          text: 'Adeel beta, attendance kahan hai tumhari!',
          accent: 'rose',
        },
      ];
      const next = script[this.dialogueIndex % script.length];
      this.dialogueIndex++;
      this.activeDialogue = { ...next, remaining: 2.7 };
      this.dialogueTimer = 3.8;
    }
  }

  private updateChaseCamera(dt: number, isBoosting: boolean): void {
    const camDistTheta = 8.4 / TRACK_RADIUS;
    const camTheta = this.playerTheta - camDistTheta;
    getTrackPosition(camTheta, this.currentLateral * 0.65, _vecA);
    _vecA.y += 4.35;

    getTrackPosition(this.playerTheta + 0.08, this.currentLateral * 0.5, _vecB);
    _vecB.y += 1.85 + this.jumpY * 0.35;

    if (!this.camInitialized) {
      this.camPos.copy(_vecA);
      this.camLook.copy(_vecB);
      this.camInitialized = true;
    } else {
      const k = 1 - Math.exp(-8.5 * dt);
      this.camPos.lerp(_vecA, k);
      this.camLook.lerp(_vecB, k);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Subtle FOV widening during speed boost / samosa surge
    const targetFov = isBoosting ? 73 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateGameOverCamera(dt: number): void {
    // Dramatic comic turnaround camera showing Sir Taj & Sir Haseeb surrounding cornered Adeel
    const orbit = this.elapsed * 0.45;
    _vecC.copy(this.adeel.root.position);
    _vecA.set(
      _vecC.x + Math.cos(orbit) * 6.2,
      _vecC.y + 3.1,
      _vecC.z + Math.sin(orbit) * 6.2,
    );
    this.camera.position.lerp(_vecA, 1 - Math.exp(-4.5 * dt));
    _vecB.set(_vecC.x, _vecC.y + 1.4, _vecC.z);
    this.camera.lookAt(_vecB);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 5, dt);
    this.camera.updateProjectionMatrix();
  }

  private projectToScreen(anchor: THREE.Object3D): { x: number; y: number; visible: boolean } {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    anchor.getWorldPosition(_projVec);
    _projVec.project(this.camera);

    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    const rawX = (_projVec.x * 0.5 + 0.5) * w;
    const rawY = (-_projVec.y * 0.5 + 0.5) * h;

    // Clamp cleanly inside HUD safe zone so speech bubbles never get clipped
    const x = THREE.MathUtils.clamp(rawX, 115, w - 115);
    const y = THREE.MathUtils.clamp(rawY, 92, h - 135);
    return { x, y, visible };
  }

  private emitHud(): void {
    const bubbles: SpeechBubbleData[] = [];
    if (this.activeDialogue && (this.phase === 'playing' || this.phase === 'gameover')) {
      const rig =
        this.activeDialogue.speaker === 'Adeel'
          ? this.adeel
          : this.activeDialogue.speaker === 'Sir Taj'
            ? this.sirTaj
            : this.sirHaseeb;

      const proj = this.projectToScreen(rig.headTopAnchor);
      if (proj.visible) {
        bubbles.push({
          id: `${this.activeDialogue.speaker}-${this.dialogueIndex}`,
          speaker: this.activeDialogue.speaker,
          text: this.activeDialogue.text,
          x: proj.x,
          y: proj.y,
          visible: true,
          accent: this.activeDialogue.accent,
        });
      }
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const screenToasts: PickupToast[] = this.toasts.map((t) => {
      _projVec.copy(t.worldPos).project(this.camera);
      return {
        id: t.id,
        label: t.label,
        color: t.color,
        x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * w, 80, w - 80),
        y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * h, 80, h - 80),
      };
    });

    const dangerLevel = THREE.MathUtils.clamp(1 - (this.chaseGap - 1.3) / 10.5, 0, 1);

    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      distance: Math.floor(this.distance),
      bestDistance: Math.max(this.bestDistance, Math.floor(this.distance)),
      speedKmh: Math.round(this.currentSpeedMps * 3.6),
      topSpeedKmh: this.topSpeedKmh,
      boostCharge: Math.round(this.boostCharge),
      isBoosting: this.boostTimer > 0,
      chaseGapMeters: Number(this.chaseGap.toFixed(1)),
      dangerLevel,
      booksCollected: this.booksCollected,
      samosasCollected: this.samosasCollected,
      assignmentsCollected: this.assignmentsCollected,
      laps: Math.floor(this.playerTheta / (Math.PI * 2)),
      caughtBy: this.caughtBy,
      newRecord: this.newRecord,
      bubbles,
      toasts: screenToasts,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.world.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
