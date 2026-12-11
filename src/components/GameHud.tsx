import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GameHudState } from '../game/types';

interface GameHudProps {
  hud: GameHudState;
  musicOn: boolean;
  onToggleMusic: () => void;
  onStart: () => void;
  onPauseToggle: () => void;
  onJump: () => void;
  onSlide: () => void;
  onDodge: (dir: -1 | 1) => void;
  onBoost: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  musicOn,
  onToggleMusic,
  onStart,
  onPauseToggle,
  onJump,
  onSlide,
  onDodge,
  onBoost,
}) => {
  const speedPct = Math.min(100, Math.max(8, ((hud.speedKmh - 20) / 70) * 100));
  const gapPct = Math.min(100, Math.max(4, (hud.chaseGapMeters / 17.5) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Projected 3D Speech Bubbles */}
      {hud.bubbles.map((b) => {
        const borderAccent =
          b.accent === 'amber'
            ? 'border-amber-500 bg-amber-50 text-slate-900'
            : b.accent === 'rose'
              ? 'border-rose-500 bg-rose-50 text-slate-900'
              : 'border-sky-500 bg-white text-slate-900';

        const speakerColor =
          b.accent === 'amber'
            ? 'text-amber-700'
            : b.accent === 'rose'
              ? 'text-rose-700'
              : 'text-sky-700';

        return (
          <div
            key={b.id}
            style={{ left: `${b.x}px`, top: `${b.y}px` }}
            className={`speech-bubble-anim pointer-events-none absolute max-w-[230px] rounded-xl border-2 px-3 py-2 shadow-lg sm:max-w-[270px] ${borderAccent}`}
          >
            <div className={`text-[11px] font-bold tracking-tight ${speakerColor}`}>
              {b.speaker}
            </div>
            <div className="mt-0.5 text-xs font-semibold leading-snug sm:text-sm">
              "{b.text}"
            </div>
            <div
              className={`absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 ${borderAccent}`}
            />
          </div>
        );
      })}

      {/* Floating Pickup Toasts */}
      {hud.toasts.map((t) => (
        <div
          key={t.id}
          style={{ left: `${t.x}px`, top: `${t.y}px`, color: t.color }}
          className="pickup-toast-anim pointer-events-none absolute whitespace-nowrap rounded-lg bg-white/95 px-2.5 py-1 font-display text-sm font-extrabold shadow-md"
        >
          {t.label}
        </div>
      ))}

      {/* TOP HUD BAR (Playing / Paused) */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <header className="pointer-events-auto flex w-full items-start justify-between gap-3 p-3 sm:p-4">
          {/* Score & Distance Cluster */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-800/15 bg-slate-900/90 px-4 py-2.5 text-white shadow-lg">
            <div>
              <div className="text-[11px] font-semibold text-amber-300">Score</div>
              <div className="font-mono-num text-xl font-bold leading-tight sm:text-2xl">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-8 w-px bg-white/15" />
            <div>
              <div className="text-[11px] font-semibold text-sky-300">Distance</div>
              <div className="font-mono-num text-xl font-bold leading-tight sm:text-2xl">
                {hud.distance}m
              </div>
            </div>
            <div className="hidden h-8 w-px bg-white/15 sm:block" />
            <div className="hidden sm:block">
              <div className="text-[11px] font-semibold text-emerald-300">Laps</div>
              <div className="font-mono-num text-xl font-bold leading-tight">
                {hud.laps}
              </div>
            </div>
          </div>

          {/* Center Teacher Proximity Warning Bar */}
          <div className="hidden max-w-xs flex-1 flex-col rounded-2xl border border-slate-800/15 bg-slate-900/90 px-4 py-2 text-white shadow-lg md:flex">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className={hud.dangerLevel > 0.65 ? 'text-rose-400' : 'text-slate-200'}>
                {hud.dangerLevel > 0.65 ? 'Sir Taj & Sir Haseeb right behind!' : 'Teachers Chase Gap'}
              </span>
              <span className="font-mono-num text-amber-300">{hud.chaseGapMeters}m</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.dangerLevel > 0.65
                    ? 'bg-rose-500'
                    : hud.dangerLevel > 0.35
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
                style={{ width: `${gapPct}%` }}
              />
            </div>
          </div>

          {/* Speedometer + Audio + Pause Controls */}
          <div className="flex items-center gap-2">
            <div className="rounded-2xl border border-slate-800/15 bg-slate-900/90 px-3.5 py-2 text-white shadow-lg">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-num text-xl font-bold text-amber-300 sm:text-2xl">
                  {hud.speedKmh}
                </span>
                <span className="text-xs font-semibold text-slate-300">km/h</span>
              </div>
              <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-700">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.isBoosting ? 'bg-amber-400' : 'bg-sky-400'
                  }`}
                  style={{ width: `${speedPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800/15 bg-slate-900/90 text-white shadow-lg transition-transform active:scale-95 hover:bg-slate-800"
            >
              {musicOn ? <Volume2 className="h-5 w-5 text-emerald-400" /> : <VolumeX className="h-5 w-5 text-slate-400" />}
            </button>

            <button
              type="button"
              onClick={onPauseToggle}
              aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800/15 bg-slate-900/90 text-white shadow-lg transition-transform active:scale-95 hover:bg-slate-800"
            >
              {hud.phase === 'paused' ? <Play className="h-5 w-5 text-amber-400" /> : <Pause className="h-5 w-5" />}
            </button>
          </div>
        </header>
      )}

      {/* START SCREEN OVERLAY */}
      {hud.phase === 'start' && (
        <div className="pointer-events-auto flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl border-2 border-slate-900 bg-white/95 p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold tracking-wide text-amber-700">
                  HITEC University Campus Chase
                </div>
                <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                  HITEC Circle Chase
                </h1>
              </div>

              <button
                type="button"
                onClick={onToggleMusic}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-200"
              >
                {musicOn ? (
                  <>
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                    <span>Music ON</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-slate-500" />
                    <span>Music OFF</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Sprint around HITEC University's hilly circular track! Dodge stones, park benches, and
              puddles while outrunning <strong className="text-slate-900">Sir Taj</strong> (attendance
              register in hand) and <strong className="text-slate-900">Sir Haseeb</strong> (waving
              your missing assignments).
            </p>

            {/* Cast & Collectibles Quick Guide */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3">
                <div className="font-display text-sm font-bold text-sky-900">Adeel (You)</div>
                <p className="mt-0.5 text-xs text-sky-800">
                  Blue hoodie + backpack. Keep running & don't get caught!
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
                <div className="font-display text-sm font-bold text-amber-900">Sir Taj</div>
                <p className="mt-0.5 text-xs text-amber-800">
                  Glasses + attendance register. Fast & relentless!
                </p>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                <div className="font-display text-sm font-bold text-rose-900">Sir Haseeb</div>
                <p className="mt-0.5 text-xs text-rose-800">
                  Assignment papers flying. Zero mercy for late work!
                </p>
              </div>
            </div>

            {/* Collectibles + Controls Strip */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
              <div className="flex flex-wrap items-center gap-3">
                <span>Books = +10 pts</span>
                <span aria-hidden="true">·</span>
                <span>Samosa = +Speed</span>
                <span aria-hidden="true">·</span>
                <span>Assignment = +50 pts</span>
              </div>
              <div className="text-slate-500">
                Best: <span className="font-mono-num font-bold text-slate-900">{hud.bestScore}</span> pts /{' '}
                <span className="font-mono-num font-bold text-slate-900">{hud.bestDistance}m</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="text-xs font-medium text-slate-500">
                Controls: <strong className="text-slate-800">UP</strong> Jump ·{' '}
                <strong className="text-slate-800">DOWN</strong> Slide ·{' '}
                <strong className="text-slate-800">LEFT/RIGHT</strong> Dodge ·{' '}
                <strong className="text-slate-800">SPACE</strong> Boost
              </div>
              <button
                type="button"
                onClick={onStart}
                className="w-full shrink-0 rounded-2xl bg-amber-500 px-8 py-3.5 font-display text-lg font-extrabold text-slate-950 shadow-lg transition-transform active:scale-95 hover:bg-amber-400 sm:w-auto"
              >
                Start Chase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED OVERLAY */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-slate-900 bg-white/95 p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-slate-900">Game Paused</h2>
            <p className="mt-1 text-sm text-slate-600">
              Catch your breath before Sir Taj catches you!
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className="rounded-xl bg-amber-500 px-6 py-3 font-display text-base font-bold text-slate-950 hover:bg-amber-400"
              >
                Resume Chase
              </button>
              <button
                type="button"
                onClick={onStart}
                className="rounded-xl border border-slate-300 bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-200"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SCREEN ("Pakre Gaye!") */}
      {hud.phase === 'gameover' && (
        <div className="pointer-events-auto flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border-2 border-slate-900 bg-white/95 p-6 text-center shadow-2xl sm:p-8">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Caught by {hud.caughtBy ?? 'Sir Taj'}
            </div>
            <h2 className="font-display mt-1 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Pakre Gaye!
            </h2>
            <p className="mt-2 text-sm font-medium text-slate-600">
              {hud.caughtBy === 'Sir Haseeb'
                ? 'Sir Haseeb grabbed your collar with the whole assignment stack!'
                : 'Sir Taj opened the attendance register and marked you absent!'}
            </p>

            {hud.newRecord && (
              <div className="mt-3 inline-block rounded-lg bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                New Campus Record!
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <div className="text-xs font-semibold text-slate-500">Final Score</div>
                <div className="font-mono-num mt-0.5 text-2xl font-bold text-slate-900">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">Distance</div>
                <div className="font-mono-num mt-0.5 text-2xl font-bold text-slate-900">
                  {hud.distance}m
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">Top Speed</div>
                <div className="font-mono-num mt-0.5 text-2xl font-bold text-slate-900">
                  {hud.topSpeedKmh}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-4 text-xs font-semibold text-slate-600">
              <span>Books: {hud.booksCollected}</span>
              <span aria-hidden="true">·</span>
              <span>Samosas: {hud.samosasCollected}</span>
              <span aria-hidden="true">·</span>
              <span>Assignments: {hud.assignmentsCollected}</span>
            </div>

            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onStart}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-8 py-3.5 font-display text-lg font-extrabold text-slate-950 shadow-lg transition-transform active:scale-95 hover:bg-amber-400 sm:w-auto"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Play Again</span>
              </button>

              <button
                type="button"
                onClick={onToggleMusic}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-5 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-200 sm:w-auto"
              >
                {musicOn ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
                <span>{musicOn ? 'Music ON' : 'Music OFF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CONTROLS & BOOST BAR (Playing) */}
      {hud.phase === 'playing' && (
        <footer className="pointer-events-auto flex w-full items-end justify-between gap-2 p-3 sm:p-4">
          {/* Mobile Touch Dodge Buttons (left) */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onDodge(-1);
              }}
              aria-label="Dodge Left"
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-slate-900/85 text-white shadow-lg active:scale-95"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onDodge(1);
              }}
              aria-label="Dodge Right"
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-slate-900/85 text-white shadow-lg active:scale-95"
            >
              <ArrowRight className="h-6 w-6" />
            </button>
          </div>

          {/* Center Compact Boost Meter + Desktop Key Hints */}
          <div className="mx-auto flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={onBoost}
              disabled={hud.boostCharge < 28}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold shadow-lg transition-transform active:scale-95 ${
                hud.isBoosting
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : hud.boostCharge >= 28
                    ? 'border-amber-400/50 bg-slate-900/90 text-amber-300 hover:bg-slate-800'
                    : 'border-slate-700 bg-slate-900/75 text-slate-400 opacity-75'
              }`}
            >
              <Zap className="h-4 w-4" />
              <span>{hud.isBoosting ? 'BOOSTING!' : 'Space · Speed Boost'}</span>
              <span className="font-mono-num">{hud.boostCharge}%</span>
            </button>
            <div className="hidden rounded-lg bg-slate-900/80 px-3 py-1 text-[11px] font-medium text-slate-200 md:block">
              ← → Dodge · ↑ Jump · ↓ Slide · Space Boost · P Pause
            </div>
          </div>

          {/* Mobile Touch Jump & Slide Buttons (right) */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onSlide();
              }}
              aria-label="Slide"
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-slate-900/85 text-white shadow-lg active:scale-95"
            >
              <ArrowDown className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onJump();
              }}
              aria-label="Jump"
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300 bg-amber-500 text-slate-950 shadow-lg active:scale-95"
            >
              <ArrowUp className="h-6 w-6" />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
