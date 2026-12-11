import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { HitecChaseEngine } from './game/engine';
import { GameHudState } from './game/types';

const INITIAL_HUD: GameHudState = {
  phase: 'start',
  score: 0,
  bestScore: 0,
  distance: 0,
  bestDistance: 0,
  speedKmh: 0,
  topSpeedKmh: 0,
  boostCharge: 100,
  isBoosting: false,
  chaseGapMeters: 11.5,
  dangerLevel: 0,
  booksCollected: 0,
  samosasCollected: 0,
  assignmentsCollected: 0,
  laps: 0,
  caughtBy: null,
  newRecord: false,
  bubbles: [],
  toasts: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HitecChaseEngine | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [musicOn, setMusicOn] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new HitecChaseEngine(
      container,
      (nextHud) => setHud(nextHud),
      (lost) => setContextLost(lost),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          e.preventDefault();
          engine.jump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          engine.slide();
          break;
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          engine.dodge(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          engine.dodge(1);
          break;
        case 'Space':
          e.preventDefault();
          engine.triggerBoost();
          break;
        case 'KeyP':
        case 'Escape':
          engine.togglePause();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: performance.now() };
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const engine = engineRef.current;
    touchStartRef.current = null;
    if (!start || !engine || e.changedTouches.length === 0) return;

    const end = e.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 24) {
      return;
    }

    if (absX > absY) {
      engine.dodge(dx < 0 ? -1 : 1);
    } else if (dy < 0) {
      engine.jump();
    } else {
      engine.slide();
    }
  }, []);

  const handleToggleMusic = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !musicOn;
    setMusicOn(next);
    engine.audio.setMusicEnabled(next);
  }, [musicOn]);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handlePauseToggle = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.jump();
  }, []);

  const handleSlide = useCallback(() => {
    engineRef.current?.slide();
  }, []);

  const handleDodge = useCallback((dir: -1 | 1) => {
    engineRef.current?.dodge(dir);
  }, []);

  const handleBoost = useCallback(() => {
    engineRef.current?.triggerBoost();
  }, []);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-sky-200"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Fallback Banner if WebGL Context Drops */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-sky-950/90 p-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/20 bg-slate-900 p-6">
            <h2 className="font-display text-xl font-bold">Graphics Context Paused</h2>
            <p className="mt-2 text-sm text-slate-300">
              Your browser temporarily paused 3D rendering. Reload or wait a moment to resume the
              chase.
            </p>
          </div>
        </div>
      )}

      {/* Semantic DOM HUD Overlay */}
      <GameHud
        hud={hud}
        musicOn={musicOn}
        onToggleMusic={handleToggleMusic}
        onStart={handleStart}
        onPauseToggle={handlePauseToggle}
        onJump={handleJump}
        onSlide={handleSlide}
        onDodge={handleDodge}
        onBoost={handleBoost}
      />
    </main>
  );
}
