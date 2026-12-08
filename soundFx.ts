/**
 * Ultra-gentle, organic acoustic-inspired Web Audio sound effects.
 * Uses soft pink-noise textures and warm felt-harp / wooden marimba notes
 * through a velvet 1350Hz lowpass filter so every sound feels calm and pleasing.
 */
class GentleSoundEngine {
  private ctx: AudioContext | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private setupGraph(ctx: AudioContext) {
    if (!this.masterFilter || !this.masterGain) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1350;
      filter.Q.value = 0.35;

      const gain = ctx.createGain();
      gain.gain.value = 0.52;

      filter.connect(gain);
      gain.connect(ctx.destination);
      this.masterFilter = filter;
      this.masterGain = gain;
    }

    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.025;
        b1 = 0.985 * b1 + white * 0.028;
        b2 = 0.950 * b2 + white * 0.040;
        data[i] = (b0 + b1 + b2 + white * 0.03) * 0.45;
      }
      this.noiseBuffer = buf;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    this.setupGraph(this.ctx);
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running' ? this.ctx : null;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    this.setupGraph(this.ctx);
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(value: boolean) {
    this.muted = value;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Velvet felt-piano / acoustic harp pluck with slow attack (40ms)
   * and warm descending lowpass filter — zero metallic or robotic harshness.
   */
  private playVelvetNote(
    freq: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterFilter) return;

    const start = ctx.currentTime + delaySec;

    const oscFund = ctx.createOscillator();
    oscFund.type = 'sine';
    oscFund.frequency.setValueAtTime(freq, start);

    // Subtle soft second harmonic (felt warmth, fades early)
    const oscOver = ctx.createOscillator();
    oscOver.type = 'sine';
    oscOver.frequency.setValueAtTime(freq * 2, start);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.08, start);
    overGain.gain.exponentialRampToValueAtTime(0.005, start + durationSec * 0.35);

    const noteFilter = ctx.createBiquadFilter();
    noteFilter.type = 'lowpass';
    noteFilter.frequency.setValueAtTime(Math.min(1450, freq * 2.4), start);
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(220, freq * 1.05),
      start + durationSec
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + 0.042);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    oscFund.connect(noteFilter);
    oscOver.connect(overGain);
    overGain.connect(noteFilter);
    noteFilter.connect(env);
    env.connect(this.masterFilter);

    oscFund.start(start);
    oscOver.start(start);
    oscFund.stop(start + durationSec + 0.04);
    oscOver.stop(start + durationSec + 0.04);
  }

  /**
   * Soft natural air/fabric/footstep brush from filtered pink noise.
   */
  private playSoftBrush(
    centerHzStart: number,
    centerHzEnd: number,
    durationSec: number,
    peakGain: number,
    filterType: BiquadFilterType = 'lowpass',
    delaySec = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterFilter || !this.noiseBuffer) return;

    const start = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(centerHzStart, start);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(45, centerHzEnd),
      start + durationSec
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.025, durationSec * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterFilter);

    src.start(start);
    src.stop(start + durationSec + 0.02);
  }

  /** Barely-there, soft cushioned shoe step while Aldar walks */
  playStep() {
    const v = 0.9 + Math.random() * 0.2;
    this.playSoftBrush(190 * v, 85 * v, 0.052, 0.02, 'lowpass');
  }

  /** Warm, soothing two-note felt-harp greeting when Aldar waves hello */
  playWaveHello() {
    this.playVelvetNote(329.63, 0.48, 0.024, 0);     // E4
    this.playVelvetNote(392.0, 0.62, 0.026, 0.16);   // G4
  }

  /** Gentle paper-breeze swish when changing slides */
  playSlideChange() {
    this.playSoftBrush(420, 680, 0.12, 0.011, 'bandpass');
    this.playVelvetNote(349.23, 0.28, 0.010, 0.015); // whisper-soft F4
  }

  /** Soft cloth rustle + warm acoustic harp chord when 3D backpack opens */
  playBagOpen() {
    this.playSoftBrush(300, 640, 0.18, 0.014, 'bandpass', 0);
    this.playVelvetNote(329.63, 0.42, 0.022, 0.08);  // E4
    this.playVelvetNote(392.0, 0.48, 0.022, 0.22);   // G4
    this.playVelvetNote(493.88, 0.56, 0.024, 0.36);  // B4
  }

  /** Calm wooden marimba drop when a new item pops up */
  playPop() {
    this.playVelvetNote(392.0, 0.22, 0.018, 0);
  }

  /** Peaceful warm chord on right answer */
  playCorrect() {
    this.playVelvetNote(392.0, 0.38, 0.022, 0);      // G4
    this.playVelvetNote(493.88, 0.52, 0.024, 0.11);  // B4
  }

  /** Soft muted wooden tap on wrong option */
  playWrong() {
    this.playSoftBrush(180, 110, 0.08, 0.018, 'lowpass', 0);
    this.playVelvetNote(174.61, 0.18, 0.014, 0);     // soft low F3
  }

  /** Gentle acoustic windchime arpeggio on completing a challenge */
  playVictory() {
    const notes = [329.63, 392.0, 493.88, 659.25]; // E4, G4, B4, E5
    notes.forEach((freq, i) => {
      this.playVelvetNote(freq, 0.65, 0.022, i * 0.13);
    });
  }

  /** Warm cinematic farewell harp cadence for the ending outro */
  playOutro() {
    const notes = [293.66, 392.0, 493.88, 587.33, 783.99]; // D4, G4, B4, D5, G5
    notes.forEach((freq, i) => {
      this.playVelvetNote(freq, 0.85, 0.024, i * 0.16);
    });
  }
}

export const soundFx = new GentleSoundEngine();
