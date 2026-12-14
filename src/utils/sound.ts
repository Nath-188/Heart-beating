class HeartSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (val) {
      this.ensureContext();
    }
  }

  public playKeyTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(580 + Math.random() * 200, now);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /**
   * Realistic physiological cardiac lub-dub sound (S1 + S2) audible on both
   * headphones and phone/laptop speakers. Tightens naturally when excited > 0.
   */
  public playHeartbeat(excitement = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220 + excitement * 70, ctx.currentTime);
    filter.Q.setValueAtTime(1.2, ctx.currentTime);
    filter.connect(ctx.destination);

    const playPulse = (
      delay: number,
      baseFreq: number,
      bodyFreq: number,
      peak: number,
      duration: number
    ) => {
      const start = ctx.currentTime + delay;

      // Deep myocardial sub-thump
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(baseFreq, start);
      sub.frequency.exponentialRampToValueAtTime(26, start + duration);
      subGain.gain.setValueAtTime(0.001, start);
      subGain.gain.linearRampToValueAtTime(peak, start + 0.014);
      subGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      sub.connect(subGain);
      subGain.connect(filter);
      sub.start(start);
      sub.stop(start + duration + 0.02);

      // Warm valve resonance layer (ensures clarity on smaller speakers)
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(bodyFreq, start);
      body.frequency.exponentialRampToValueAtTime(38, start + duration * 0.65);
      bodyGain.gain.setValueAtTime(0.001, start);
      bodyGain.gain.linearRampToValueAtTime(peak * 0.45, start + 0.009);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.68);
      body.connect(bodyGain);
      bodyGain.connect(filter);
      body.start(start);
      body.stop(start + duration * 0.72);
    };

    const intensity = 1 + excitement * 0.28;
    const dubDelay = Math.max(0.11, 0.19 - excitement * 0.075);

    // S1 ("Lub")
    playPulse(0, 66, 118, 0.24 * intensity, 0.16);
    // S2 ("Dub")
    playPulse(dubDelay, 78, 134, 0.17 * intensity, 0.13);
  }
}

export const soundEngine = new HeartSoundEngine();
