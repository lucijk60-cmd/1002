import type { GameSettings } from './types';

/**
 * 100% procedural Web Audio API horror soundscape & spatial SFX engine.
 * Zero external audio files — zero 404 errors.
 */
export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ghostGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private droneStarted = false;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVolume = 0.75;
  private musicVolume = 0.6;
  private sfxVolume = 0.85;
  private ghostVolume = 0.9;
  private muted = false;

  private footstepTimer = 0;
  private heartbeatTimer = 0;
  private breathTimer = 0;
  private ambientCreakTimer = 7;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ghostGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.ghostGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
        this.applyVolume();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.droneStarted && this.ctx && this.ambientGain) {
        this.startAmbientDrone();
      }
    } catch {
      // Audio unavailable
    }
  }

  public applySettings(
    settings: Pick<GameSettings, 'masterVolume' | 'sfxVolume' | 'muted'> &
      Partial<Pick<GameSettings, 'musicVolume' | 'ghostVolume'>>
  ): void {
    this.masterVolume = settings.masterVolume;
    this.musicVolume = settings.musicVolume ?? this.musicVolume;
    this.sfxVolume = settings.sfxVolume;
    this.ghostVolume = settings.ghostVolume ?? this.ghostVolume;
    this.muted = settings.muted;
    this.applyVolume();
  }

  public setPaused(paused: boolean): void {
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!paused && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  private applyVolume(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.05);
    if (this.ghostGain) {
      this.ghostGain.gain.setTargetAtTime(this.ghostVolume, now, 0.05);
    }
    this.ambientGain.gain.setTargetAtTime(0.38 * this.musicVolume, now, 0.25);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.ambientGain || this.droneStarted) return;
    this.droneStarted = true;
    const now = this.ctx.currentTime;

    // Sub-bass hospital hum
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(38, now);
    const filter1 = this.ctx.createBiquadFilter();
    filter1.type = 'lowpass';
    filter1.frequency.setValueAtTime(110, now);
    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.22, now);
    osc1.connect(filter1);
    filter1.connect(g1);
    g1.connect(this.ambientGain);
    osc1.start(now);
    this.droneOsc1 = osc1;

    // Detuned eerie metallic overtone
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(57.6, now);
    const filter2 = this.ctx.createBiquadFilter();
    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(190, now);
    filter2.Q.setValueAtTime(4, now);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.11, now);
    osc2.connect(filter2);
    filter2.connect(g2);
    g2.connect(this.ambientGain);
    osc2.start(now);
    this.droneOsc2 = osc2;

    // Ventilation air hiss loop
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.setValueAtTime(1.5, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.06, now);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.ambientGain);
      noise.start(now);
    }
  }

  public update(
    dt: number,
    params: {
      isPlaying: boolean;
      moving: boolean;
      sprinting: boolean;
      crouching: boolean;
      staminaRatio: number;
      fearLevel: number;
      nearestEnemyDist: number;
    }
  ): void {
    if (!this.ctx || !this.sfxGain || !this.ambientGain || this.muted) return;
    if (this.ctx.state !== 'running') return;

    // Subtle drone pitch tension as fear rises
    const now = this.ctx.currentTime;
    if (this.droneOsc1 && this.droneOsc2) {
      this.droneOsc1.frequency.setTargetAtTime(38 + params.fearLevel * 8, now, 0.3);
      this.droneOsc2.frequency.setTargetAtTime(57.6 + params.fearLevel * 18, now, 0.3);
    }

    if (!params.isPlaying) return;

    // Footsteps
    if (params.moving) {
      const interval = params.sprinting ? 0.32 : params.crouching ? 0.64 : 0.46;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = interval;
        this.playFootstep(params.sprinting ? 0.24 : params.crouching ? 0.06 : 0.14);
      }
    } else {
      this.footstepTimer = 0.08;
    }

    // Dynamic Heartbeat based on proximity & fear
    const threat = Math.max(params.fearLevel, Math.max(0, 1 - params.nearestEnemyDist / 16));
    if (threat > 0.22) {
      const bpm = 64 + threat * 88;
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 60 / bpm;
        this.playHeartbeat(0.18 + threat * 0.36);
      }
    }

    // Breathing when tired or terrified
    const breathUrgency = Math.max(threat * 0.8, 1 - params.staminaRatio);
    if (breathUrgency > 0.45) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = Math.max(0.75, 1.8 - breathUrgency * 0.9);
        this.playBreath(0.06 + breathUrgency * 0.09);
      }
    }

    // Distant hospital metal creak / whisper
    this.ambientCreakTimer -= dt;
    if (this.ambientCreakTimer <= 0) {
      this.ambientCreakTimer = 9 + Math.random() * 14;
      this.playDistantCreak();
    }
  }

  private playFootstep(vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(210 + Math.random() * 90, now);
    filter.Q.setValueAtTime(2.0, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.12);
  }

  private playHeartbeat(vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.17].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + offset;
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? vol : vol * 0.65, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  private playBreath(vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.Q.setValueAtTime(1.8, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.55);
  }

  private playDistantCreak(): void {
    const bus = this.ghostGain ?? this.ambientGain;
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startFreq = 120 + Math.random() * 140;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * (0.65 + Math.random() * 0.3), now + 0.9);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.Q.setValueAtTime(9, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(bp);
    bp.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  public playFlashlightClick(on: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1400 : 900, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.035);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playPickup(kind: 'item' | 'core' | 'diamond' | 'key'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs =
      kind === 'diamond'
        ? [523, 659, 784, 1046]
        : kind === 'core'
          ? [392, 587]
          : kind === 'key'
            ? [320, 480, 620]
            : [420, 560];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = kind === 'diamond' ? 'sine' : 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(kind === 'diamond' ? 0.2 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'diamond' ? 0.65 : 0.28));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + (kind === 'diamond' ? 0.7 : 0.3));
    });
  }

  public playDoor(locked = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = locked ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(locked ? 150 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(locked ? 90 : 52, now + (locked ? 0.12 : 0.42));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (locked ? 0.14 : 0.45));
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playAlertSting(): void {
    const bus = this.ghostGain ?? this.sfxGain;
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;
    [220, 233.1, 466].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, now + 0.55);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(640, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(bp);
      bp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.62);
    });
  }

  public playHurt(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playSaltPulse(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playOutcome(outcome: 'extracted' | 'died'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = outcome === 'extracted' ? [261.6, 329.6, 392, 523.2] : [185, 174.6, 130.8, 98];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = outcome === 'extracted' ? 'triangle' : 'sawtooth';
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(f, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(outcome === 'extracted' ? 1600 : 420, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  public playGunshot(category: string, silenced = false): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const volScale = silenced ? 0.42 : 1.0;

    // Noise crack
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = category === 'anti_ghost' ? 'bandpass' : 'lowpass';
    bp.frequency.setValueAtTime(
      category === 'shotgun'
        ? 1100
        : category === 'sniper'
          ? 1800
          : category === 'smg'
            ? 2400
            : category === 'anti_ghost'
              ? 1600
              : 1950,
      now
    );
    const g = this.ctx.createGain();
    const dur = category === 'sniper' ? 0.24 : category === 'shotgun' ? 0.22 : 0.11;
    g.gain.setValueAtTime((category === 'sniper' ? 0.36 : category === 'shotgun' ? 0.32 : 0.22) * volScale, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, dur + 0.02);

    // Low punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = category === 'anti_ghost' ? 'sine' : 'triangle';
    const startF = category === 'anti_ghost' ? 920 : category === 'shotgun' ? 130 : category === 'sniper' ? 165 : 210;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(category === 'anti_ghost' ? 220 : 42, now + dur);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.24 * volScale, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const t = now + offset;
      osc.frequency.setValueAtTime(i === 0 ? 520 : 860, t);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 220 : 420, t + 0.05);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  public playHitMarker(kill = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = kill ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kill ? 1050 : 1450, now);
    osc.frequency.exponentialRampToValueAtTime(kill ? 520 : 880, now + (kill ? 0.14 : 0.05));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(kill ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (kill ? 0.16 : 0.06));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (kill ? 0.17 : 0.07));
  }

  public playExplosion(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(85, now + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0, 0.75);
  }

  public playMonsterDeath(): void {
    const bus = this.ghostGain ?? this.sfxGain;
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(lp);
    lp.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.droneStarted = false;
  }
}
