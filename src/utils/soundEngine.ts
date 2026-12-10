class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted = false;
  private visibilityBound = false;

  // Nós da turbina contínua do caça (áudio arcade clássico)
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private engineActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.updateEngine(false, 0);
          if (this.ctx.state === 'running') {
            void this.ctx.suspend();
          }
        } else if (!this.isMuted && this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
      });
    }
    return this.ctx;
  }

  private getCtx(): AudioContext | null {
    if (this.isMuted) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  /**
   * Desbloqueia AudioContext sincronamente no clique/toque inicial do jogador.
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.initEngineNodes(ctx);
  }

  private initEngineNodes(ctx: AudioContext): void {
    if (this.engineOsc) return;

    // 1. Zumbido grave de turbina (sawtooth filtrada com lowpass)
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 68;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 175;
    filter.Q.value = 2.2;

    const eGain = ctx.createGain();
    eGain.gain.value = 0;

    osc.connect(filter);
    filter.connect(eGain);
    eGain.connect(ctx.destination);
    osc.start();

    // 2. Fluxo de ar contínuo (buffer loopado em bandpass)
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 280;
    nFilter.Q.value = 0.85;

    const nGain = ctx.createGain();
    nGain.gain.value = 0;

    noiseSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);
    noiseSrc.start();

    this.engineOsc = osc;
    this.engineFilter = filter;
    this.engineGain = eGain;
    this.noiseFilter = nFilter;
    this.noiseGain = nGain;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.updateEngine(false, 0);
    }
  }

  /**
   * Atualiza som contínuo da turbina conforme a velocidade (0 = freando, 1 = pós-combustor).
   */
  public updateEngine(active: boolean, speedRatio = 0.5): void {
    const shouldPlay = active && !this.isMuted && !document.hidden;
    if (!this.ctx || (!this.engineOsc && !shouldPlay)) return;

    if (shouldPlay && !this.engineOsc) {
      this.initEngineNodes(this.ctx);
    }
    if (!this.engineGain || !this.engineOsc || !this.engineFilter || !this.noiseGain || !this.noiseFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, speedRatio));

    if (shouldPlay) {
      this.engineActive = true;
      const targetFreq = 52 + clamped * 44; // 52Hz freando -> 96Hz acelerando
      const targetCutoff = 140 + clamped * 190;
      const targetNoiseFreq = 220 + clamped * 320;
      const targetToneVol = 0.036 + clamped * 0.024;
      const targetAirVol = 0.022 + clamped * 0.028;

      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
      this.noiseFilter.frequency.setTargetAtTime(targetNoiseFreq, now, 0.08);
      this.engineGain.gain.setTargetAtTime(targetToneVol, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(targetAirVol, now, 0.08);
    } else if (this.engineActive) {
      this.engineActive = false;
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public playLaser(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Canhão aéreo encorpado (pulso médio + grave curto)
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.08);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.08);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.085);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExplosion(large = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = large ? 0.65 : 0.32;

    // Camada 1: impacto sub-grave
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(large ? 130 : 165, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur * 0.85);
    subGain.gain.setValueAtTime(large ? 0.36 : 0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.005, now + dur * 0.9);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur);

    // Camada 2: ruído explosivo filtrado
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(large ? 540 : 760, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(large ? 0.34 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playLowFuelBeep(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(660, now + 0.06);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.135);
  }

  public playRefuelTick(fuelRatio: number): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freq = 340 + fuelRatio * 520;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.095, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playSectorClear(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.07);
      gain.gain.setValueAtTime(0.14, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.004, now + idx * 0.07 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  }

  public playPowerup(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.15, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.18);
    });
  }

  /**
   * "Quase!" — um whoosh curto de 90 ms, agudo descendo. Nao e' recompensa: e'
   * aviso de que o jogador raspou. Volume baixo (0.06) para nao competir com o tiro.
   */
  public playNearMiss(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playExtraLife(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      gain.gain.setValueAtTime(0.16, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.004, now + idx * 0.065 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.23);
    });
  }

  /**
   * Impacto de acerto no inimigo (não é morte): pulso curto e abafado, mais
   * grave que o canhão para não confundir com o disparo.
   */
  public playHit(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.06);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /**
   * Projétil inimigo passando perto. Tom curto e seco, diferente do near-miss de
   * margem, para o jogador distinguir "raspou na pedra" de "quase levou tiro".
   */
  public playEnemyShot(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }
}

export const soundEngine = new SoundEngine();
