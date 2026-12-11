import * as THREE from 'three';

export const TRACK_RADIUS = 62;
export const TRACK_WIDTH = 10.8;
export const LANE_OFFSET = 3.15; // -1: -3.15, 0: 0, +1: +3.15

export type LaneIndex = -1 | 0 | 1;
export type GamePhase = 'start' | 'playing' | 'paused' | 'gameover';

export type ObstacleKind = 'stone' | 'bench' | 'puddle';
export type CollectibleKind = 'book' | 'samosa' | 'assignment';

export interface SpeechBubbleData {
  id: string;
  speaker: 'Sir Taj' | 'Sir Haseeb' | 'Adeel';
  text: string;
  x: number; // screen px
  y: number; // screen px
  visible: boolean;
  accent: 'amber' | 'rose' | 'sky';
}

export interface PickupToast {
  id: number;
  label: string;
  color: string;
  x: number;
  y: number;
}

export interface GameHudState {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  bestDistance: number;
  speedKmh: number;
  topSpeedKmh: number;
  boostCharge: number; // 0..100
  isBoosting: boolean;
  chaseGapMeters: number; // distance teachers are behind Adeel
  dangerLevel: number; // 0 (safe) .. 1 (about to be caught)
  booksCollected: number;
  samosasCollected: number;
  assignmentsCollected: number;
  laps: number;
  caughtBy: 'Sir Taj' | 'Sir Haseeb' | null;
  newRecord: boolean;
  bubbles: SpeechBubbleData[];
  toasts: PickupToast[];
}

/**
 * Smooth periodic hill elevation around the circular track.
 * Guarantees seamless C-infinity continuity at theta = 0 / 2*PI.
 */
export function trackHeight(theta: number): number {
  return (
    Math.sin(theta * 2) * 2.4 +
    Math.cos(theta * 3 + 0.6) * 1.35 +
    Math.sin(theta * 5 - 0.4) * 0.55 +
    2.6
  );
}

/**
 * Derivative dy/dtheta of trackHeight for pitch alignment along hills.
 */
export function trackSlope(theta: number): number {
  return (
    Math.cos(theta * 2) * 2 * 2.4 -
    Math.sin(theta * 3 + 0.6) * 3 * 1.35 +
    Math.cos(theta * 5 - 0.4) * 5 * 0.55
  );
}

/**
 * Returns world (x, y, z) on the circular track for a given angle theta and lateral lane offset.
 * Positive laneOffset moves outward from the circle center.
 */
export function getTrackPosition(
  theta: number,
  lateralOffset: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const r = TRACK_RADIUS + lateralOffset;
  const x = Math.cos(theta) * r;
  const z = Math.sin(theta) * r;
  const y = trackHeight(theta);
  return out.set(x, y, z);
}

/**
 * Continuous terrain height across the entire HITEC campus map (inner quad, track, outer rolling hills).
 */
export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const theta = Math.atan2(z, x);
  const tH = trackHeight(theta);

  // Inner campus courtyard flattens smoothly toward central HITEC building plaza (y = 1.6)
  if (r < TRACK_RADIUS - TRACK_WIDTH * 0.52) {
    const innerDist = Math.max(0, r - 28) / (TRACK_RADIUS - TRACK_WIDTH * 0.52 - 28);
    const blend = THREE.MathUtils.smoothstep(innerDist, 0, 1);
    return THREE.MathUtils.lerp(1.5, tH, blend);
  }

  // On the track corridor itself
  if (r <= TRACK_RADIUS + TRACK_WIDTH * 0.52) {
    return tH;
  }

  // Outer campus lawns & rolling background hills
  const outerDist = r - (TRACK_RADIUS + TRACK_WIDTH * 0.52);
  const hillBlend = THREE.MathUtils.smoothstep(outerDist, 0, 38);
  const rollingHills =
    Math.sin(x * 0.045) * Math.cos(z * 0.045) * 4.5 +
    Math.sin(r * 0.04) * 2.2 +
    Math.max(0, (r - 118) * 0.14);

  return THREE.MathUtils.lerp(tH, tH + rollingHills, hillBlend);
}
