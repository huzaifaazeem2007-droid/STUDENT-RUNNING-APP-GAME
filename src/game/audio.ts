export class GameAudio {
  private ctx: AudioContext | null = null;
  private musicEnabled = true;
  private isPlayingMusic = false;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private urgency = 0; // 0..1 speeds up tempo when teachers are close

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled && this.isPlayingMusic) {
      this.scheduleNextBeat();
    } else if (!enabled && this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  getMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setUrgency(val: number): void {
    this.urgency = Math.max(0, Math.min(1, val));
  }

  startMusic(): void {
    this.ensureContext();
    this.isPlayingMusic = true;
    this.stepIdx = 0;
    if (this.musicEnabled) {
      this.scheduleNextBeat();
    }
  }

  stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleNextBeat(): void {
    if (!this.isPlayingMusic || !this.musicEnabled) return;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
    }

    // Playful upbeat cartoon chase groove (140 -> 175 BPM based on danger urgency)
    const bassPattern = [130.81, 0, 164.81, 196.0, 146.83, 0, 174.61, 196.0];
    const leadPattern = [
      523.25, 659.25, 783.99, 659.25,
      880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99,
      659.25, 523.25, 587.33, 392.0,
    ];

    const ctx = this.ctx;
    if (ctx && ctx.state === 'running') {
      const now = ctx.currentTime;
      const bNote = bassPattern[this.stepIdx % bassPattern.length];
      const lNote = leadPattern[this.stepIdx % leadPattern.length];

      if (bNote > 0) {
        this.playTone(bNote, 'triangle', 0.11, 0.08, now);
      }
      if (this.stepIdx % 2 === 0 || this.urgency > 0.5) {
        this.playTone(lNote, 'square', 0.075, 0.035, now);
      }
      // Snare/hat click on off-beats
      if (this.stepIdx % 2 === 1) {
        this.playNoiseTick(0.03, 0.03, now);
      }
    }

    this.stepIdx++;
    const stepMs = 185 - this.urgency * 42;
    this.musicTimer = window.setTimeout(() => this.scheduleNextBeat(), stepMs);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime?: number,
    endFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  private playNoiseTick(duration: number, volume: number, startTime?: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = startTime ?? ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  }

  playJump(): void {
    this.playTone(260, 'sine', 0.16, 0.14, undefined, 590);
  }

  playSlide(): void {
    this.playTone(420, 'triangle', 0.16, 0.1, undefined, 160);
  }

  playDodge(): void {
    this.playTone(320, 'sine', 0.08, 0.08, undefined, 460);
  }

  playBoost(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(330, 'sawtooth', 0.14, 0.08, now, 660);
    this.playTone(495, 'triangle', 0.22, 0.1, now + 0.06, 990);
  }

  playBook(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(587.33, 'sine', 0.08, 0.12, now);
    this.playTone(880, 'sine', 0.14, 0.12, now + 0.06);
  }

  playSamosa(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(440, 'triangle', 0.09, 0.14, now);
    this.playTone(554.37, 'triangle', 0.09, 0.14, now + 0.07);
    this.playTone(659.25, 'triangle', 0.16, 0.15, now + 0.14);
  }

  playAssignment(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(523.25, 'triangle', 0.09, 0.14, now);
    this.playTone(659.25, 'triangle', 0.09, 0.14, now + 0.07);
    this.playTone(783.99, 'triangle', 0.09, 0.14, now + 0.14);
    this.playTone(1046.5, 'sine', 0.24, 0.16, now + 0.21);
  }

  playSplash(): void {
    this.playNoiseTick(0.22, 0.16);
    this.playTone(280, 'sine', 0.16, 0.1, undefined, 110);
  }

  playStumble(): void {
    this.playTone(170, 'sawtooth', 0.2, 0.14, undefined, 75);
    this.playNoiseTick(0.12, 0.12);
  }

  playGameOver(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Funny cartoon wah-wah-wah-waaaah!
    this.playTone(392, 'sawtooth', 0.18, 0.1, now);
    this.playTone(370, 'sawtooth', 0.18, 0.1, now + 0.2);
    this.playTone(349, 'sawtooth', 0.18, 0.1, now + 0.4);
    this.playTone(330, 'sawtooth', 0.55, 0.12, now + 0.6, 220);
  }

  dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
