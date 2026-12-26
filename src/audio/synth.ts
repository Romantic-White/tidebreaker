import { ZZFX } from 'zzfx';

type ZzfxParams = readonly (number | undefined)[];

/**
 * 34 pre-baked procedural sci-fi arcade SFX powered by official `zzfx` (`ZZFX.buildSamples`).
 * Zero sample generation allocations at runtime: all AudioBuffers are baked once on unlock()
 * and routed through DynamicsCompressorNode + StereoPannerNode + Master Gain.
 */
const SFX_IDS = [
  // Weapons & Combat (10)
  'shotMain',
  'shotPierce',
  'critSnap',
  'splitBurst',
  'hitTick',
  'enemyShatter',
  'shieldCrack',
  'contagionCrackle',
  'playerHit',
  'shieldBlock',
  // Skills & VFX (14)
  'chainLightning',
  'orbitalLaser',
  'singularity',
  'homingMissile',
  'frostNova',
  'plasmaWake',
  'crescentSlash',
  'droneLaser',
  'boomerangThrow',
  'mortarBoom',
  'mirrorRefract',
  'chronoNova',
  'synergyFusion',
  'starburstPop',
  // Flow & Bosses (10)
  'pickupXp',
  'pickupHeal',
  'levelUp',
  'cardHover',
  'cardSelect',
  'dashBurst',
  'overdriveSurge',
  'waveClear',
  'bossWarning',
  'bossPhaseBreak',
  'bossDefeat',
] as const;

export type SfxId = (typeof SFX_IDS)[number];

interface SfxRecipe {
  readonly params: ZzfxParams;
  readonly gain: number;
  readonly cooldown: number;
  readonly pitchVar: number; // ±fraction (e.g. 0.06 = ±6%)
}

// Note: randomness (index 1) is set to 0 at bake time; micro pitch variance is applied per playback via playbackRate!
const SFX_RECIPES: Record<SfxId, SfxRecipe> = {
  // ---- Weapons & Combat ----
  shotMain: {
    params: [0.65, 0, 820, 0.002, 0.015, 0.045, 0, 1.2, -18, 0, 0, 0, 0, 0.08, 0, 0, 0, 0.72, 0.01],
    gain: 0.24,
    cooldown: 0.055,
    pitchVar: 0.07,
  },
  shotPierce: {
    params: [0.75, 0, 1140, 0.003, 0.025, 0.08, 1, 1.4, -14, -1.5, 180, 0.018, 0, 0.12, 0, 0, 0, 0.8, 0.015],
    gain: 0.3,
    cooldown: 0.06,
    pitchVar: 0.06,
  },
  critSnap: {
    params: [0.85, 0, 1520, 0.002, 0.018, 0.09, 1, 1.7, 6, 0, 540, 0.018, 0, 0.05, 0, 0, 0.02, 0.78, 0.01],
    gain: 0.34,
    cooldown: 0.045,
    pitchVar: 0.06,
  },
  splitBurst: {
    params: [0.65, 0, 1280, 0.002, 0.014, 0.065, 0, 1.5, 12, 0, 320, 0.015, 0, 0.06, 0, 0, 0.01, 0.7, 0.01],
    gain: 0.24,
    cooldown: 0.055,
    pitchVar: 0.07,
  },
  hitTick: {
    params: [0.55, 0, 420, 0.001, 0.008, 0.028, 2, 1.3, -10, 0, 0, 0, 0, 0.22, 0, 0, 0, 0.65, 0.008],
    gain: 0.18,
    cooldown: 0.04,
    pitchVar: 0.07,
  },
  enemyShatter: {
    params: [0.75, 0, 587, 0.003, 0.022, 0.085, 0, 1.1, 4, 0, 110, 0.025, 0, 0.15, 0, 0, 0.015, 0.75, 0.015],
    gain: 0.28,
    cooldown: 0.038,
    pitchVar: 0.05,
  },
  shieldCrack: {
    params: [0.9, 0, 740, 0.004, 0.03, 0.14, 2, 1.8, -11, 0, -220, 0.03, 0, 0.45, 0, 0.12, 0.02, 0.78, 0.02],
    gain: 0.38,
    cooldown: 0.09,
    pitchVar: 0.06,
  },
  contagionCrackle: {
    params: [0.8, 0, 720, 0.004, 0.024, 0.11, 1, 1.6, -8, 1.2, 240, 0.022, 0, 0.28, 0, 0.08, 0.025, 0.75, 0.015],
    gain: 0.32,
    cooldown: 0.05,
    pitchVar: 0.06,
  },
  playerHit: {
    params: [1.0, 0, 165, 0.005, 0.06, 0.24, 2, 1.8, -7, -0.5, -55, 0.04, 0, 0.65, 0, 0.15, 0.02, 0.85, 0.04],
    gain: 0.56,
    cooldown: 0.14,
    pitchVar: 0.05,
  },
  shieldBlock: {
    params: [0.85, 0, 620, 0.003, 0.028, 0.12, 5, 0.45, 5, 0, 280, 0.025, 0, 0.12, 0, 0, 0.02, 0.75, 0.02],
    gain: 0.34,
    cooldown: 0.08,
    pitchVar: 0.06,
  },

  // ---- Skills & VFX ----
  chainLightning: {
    params: [0.75, 0, 1420, 0.002, 0.02, 0.095, 2, 1.9, -22, 4, 380, 0.018, 0.02, 0.42, 0, 0.1, 0.015, 0.72, 0.015],
    gain: 0.28,
    cooldown: 0.065,
    pitchVar: 0.07,
  },
  orbitalLaser: {
    params: [0.82, 0, 290, 0.03, 0.18, 0.26, 2, 1.4, 4.5, -0.8, 0, 0, 0, 0.22, 12, 0, 0.04, 0.8, 0.05],
    gain: 0.36,
    cooldown: 0.35,
    pitchVar: 0.05,
  },
  singularity: {
    params: [0.95, 0, 118, 0.04, 0.22, 0.36, 0, 1.6, -2.6, 0.4, -36, 0.12, 0, 0.18, 16, 0, 0.05, 0.88, 0.06],
    gain: 0.44,
    cooldown: 0.3,
    pitchVar: 0.05,
  },
  homingMissile: {
    params: [0.72, 0, 480, 0.008, 0.04, 0.13, 1, 1.3, 11, -1.2, 0, 0, 0, 0.35, 0, 0, 0.02, 0.72, 0.02],
    gain: 0.26,
    cooldown: 0.11,
    pitchVar: 0.07,
  },
  frostNova: {
    params: [0.85, 0, 1180, 0.006, 0.045, 0.24, 0, 1.5, -6, 0, 420, 0.035, 0.045, 0.16, 0, 0, 0.05, 0.76, 0.03],
    gain: 0.38,
    cooldown: 0.22,
    pitchVar: 0.05,
  },
  plasmaWake: {
    params: [0.55, 0, 310, 0.005, 0.025, 0.09, 4, 1.2, -3, 0, 0, 0, 0, 0.55, 0, 0.08, 0, 0.6, 0.02, 0, 1200],
    gain: 0.2,
    cooldown: 0.16,
    pitchVar: 0.07,
  },
  crescentSlash: {
    params: [0.85, 0, 640, 0.005, 0.035, 0.16, 2, 1.2, -16, 2, 190, 0.02, 0, 0.32, 0, 0, 0.02, 0.78, 0.02],
    gain: 0.35,
    cooldown: 0.12,
    pitchVar: 0.06,
  },
  droneLaser: {
    params: [0.58, 0, 1380, 0.002, 0.012, 0.045, 0, 1.2, -15, 0, 140, 0.012, 0, 0.04, 0, 0, 0, 0.65, 0.01],
    gain: 0.18,
    cooldown: 0.075,
    pitchVar: 0.07,
  },
  boomerangThrow: {
    params: [0.78, 0, 520, 0.006, 0.05, 0.16, 1, 1.3, 8, -2.5, 0, 0, 0.045, 0.15, 22, 0, 0.02, 0.78, 0.02, 0.35],
    gain: 0.32,
    cooldown: 0.14,
    pitchVar: 0.06,
  },
  mortarBoom: {
    params: [1.0, 0, 132, 0.006, 0.09, 0.34, 2, 1.9, -4.5, -0.3, -45, 0.05, 0, 0.78, 0, 0.14, 0.035, 0.88, 0.05],
    gain: 0.48,
    cooldown: 0.16,
    pitchVar: 0.05,
  },
  mirrorRefract: {
    params: [0.76, 0, 1640, 0.003, 0.022, 0.11, 0, 1.6, 9, 0, 480, 0.022, 0, 0.05, 0, 0, 0.03, 0.75, 0.015],
    gain: 0.28,
    cooldown: 0.085,
    pitchVar: 0.06,
  },
  chronoNova: {
    params: [0.9, 0, 460, 0.025, 0.14, 0.36, 0, 1.4, -7.5, 0.6, -160, 0.08, 0.06, 0.08, 18, 0, 0.06, 0.84, 0.05, 0.25],
    gain: 0.44,
    cooldown: 0.32,
    pitchVar: 0.04,
  },
  synergyFusion: {
    params: [1.0, 0, 587.33, 0.02, 0.24, 0.56, 1, 1.5, 2.2, 0, 293.66, 0.09, 0.11, 0.06, 6, 0, 0.08, 0.9, 0.06],
    gain: 0.54,
    cooldown: 0.25,
    pitchVar: 0.02,
  },
  starburstPop: {
    params: [0.72, 0, 980, 0.002, 0.02, 0.11, 1, 1.6, -6, 0, 320, 0.02, 0, 0.16, 0, 0, 0.02, 0.72, 0.015],
    gain: 0.28,
    cooldown: 0.06,
    pitchVar: 0.07,
  },

  // ---- Flow & Bosses ----
  pickupXp: {
    params: [0.65, 0, 880, 0.002, 0.014, 0.055, 0, 1.1, 8, 0, 220, 0.018, 0, 0, 0, 0, 0, 0.72, 0.01],
    gain: 0.2,
    cooldown: 0.042,
    pitchVar: 0.03,
  },
  pickupHeal: {
    params: [0.8, 0, 659.25, 0.008, 0.04, 0.18, 0, 1.2, 3, 0, 330, 0.045, 0, 0, 0, 0, 0.03, 0.8, 0.02],
    gain: 0.34,
    cooldown: 0.12,
    pitchVar: 0.04,
  },
  levelUp: {
    params: [0.92, 0, 523.25, 0.01, 0.08, 0.28, 1, 1.3, 2, 0, 261.63, 0.07, 0.08, 0, 0, 0, 0.05, 0.85, 0.04],
    gain: 0.44,
    cooldown: 0.2,
    pitchVar: 0.02,
  },
  cardHover: {
    params: [0.48, 0, 1040, 0.002, 0.008, 0.035, 0, 1.2, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0.6, 0.008],
    gain: 0.18,
    cooldown: 0.045,
    pitchVar: 0.05,
  },
  cardSelect: {
    params: [0.85, 0, 783.99, 0.005, 0.05, 0.18, 1, 1.3, 4, 0, 392, 0.045, 0, 0.04, 0, 0, 0.035, 0.82, 0.025],
    gain: 0.4,
    cooldown: 0.08,
    pitchVar: 0.03,
  },
  dashBurst: {
    params: [0.88, 0, 260, 0.004, 0.05, 0.16, 2, 1.5, 16, -2, 0, 0, 0, 0.48, 0, 0, 0.02, 0.82, 0.03],
    gain: 0.42,
    cooldown: 0.12,
    pitchVar: 0.05,
  },
  overdriveSurge: {
    params: [0.95, 0, 293.66, 0.025, 0.18, 0.42, 2, 1.5, 7.5, 0.5, 293.66, 0.1, 0.11, 0.14, 8, 0, 0.06, 0.86, 0.05],
    gain: 0.48,
    cooldown: 0.35,
    pitchVar: 0.02,
  },
  waveClear: {
    params: [0.88, 0, 587.33, 0.01, 0.09, 0.3, 1, 1.2, 1.8, 0, 293.66, 0.08, 0.09, 0, 0, 0, 0.05, 0.85, 0.04],
    gain: 0.42,
    cooldown: 0.4,
    pitchVar: 0.02,
  },
  bossWarning: {
    params: [1.0, 0, 110, 0.06, 0.34, 0.48, 2, 1.8, -1.2, 0, -22, 0.18, 0.22, 0.25, 6, 0.08, 0.06, 0.9, 0.08],
    gain: 0.54,
    cooldown: 0.5,
    pitchVar: 0.02,
  },
  bossPhaseBreak: {
    params: [1.0, 0, 180, 0.008, 0.12, 0.36, 2, 1.9, -6, -0.4, -70, 0.07, 0, 0.72, 0, 0.16, 0.04, 0.88, 0.05],
    gain: 0.54,
    cooldown: 0.25,
    pitchVar: 0.04,
  },
  bossDefeat: {
    params: [1.0, 0, 130, 0.01, 0.2, 0.62, 2, 1.9, -4.2, 0, -52, 0.12, 0, 0.85, 0, 0.18, 0.07, 0.92, 0.08],
    gain: 0.58,
    cooldown: 0.5,
    pitchVar: 0.02,
  },
};

// Musical pentatonic pitch ratios for combo streaks & XP pickup cascades
const PENTATONIC_RATIOS = [
  0.75, 0.841, 0.944, 1.0, 1.122, 1.26, 1.414, 1.498, 1.682, 1.888, 2.0,
];

const MAX_ACTIVE_VOICES = 26;

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private readonly buffers = new Map<SfxId, AudioBuffer>();
  private readonly lastPlayed = new Map<SfxId, number>();

  private muted: boolean;
  private activeVoices = 0;
  private listenerCamX = 0;
  private listenerHalfW = 640;
  private popStep = 0;
  private pickupCombo = 0;
  private lastPickupTime = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get sfxCount(): number {
    return SFX_IDS.length;
  }

  setListener(camX: number, viewHalfW: number): void {
    this.listenerCamX = camX;
    this.listenerHalfW = Math.max(240, viewHalfW);
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6.5;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.44;

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.prebakeBuffers(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.44, this.ctx.currentTime, 0.015);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private prebakeBuffers(ctx: AudioContext): void {
    const sampleRate = ZZFX.sampleRate || 44100;
    for (let i = 0; i < SFX_IDS.length; i++) {
      const id = SFX_IDS[i];
      const recipe = SFX_RECIPES[id];
      const samples = ZZFX.buildSamples(...recipe.params);
      if (samples.length === 0) continue;
      const buf = ctx.createBuffer(1, samples.length, sampleRate);
      buf.getChannelData(0).set(samples);
      this.buffers.set(id, buf);
    }
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') {
      return null;
    }
    return this.ctx;
  }

  private computePan(worldX?: number): number {
    if (worldX === undefined) return 0;
    const raw = (worldX - this.listenerCamX) / (this.listenerHalfW * 1.35);
    return raw < -0.62 ? -0.62 : raw > 0.62 ? 0.62 : raw;
  }

  private playBuffer(
    id: SfxId,
    opts?: {
      pitch?: number;
      gainScale?: number;
      worldX?: number;
      delaySec?: number;
      ignoreCooldown?: boolean;
    },
  ): void {
    const ctx = this.ready();
    if (!ctx || !this.compressor) return;
    if (this.activeVoices >= MAX_ACTIVE_VOICES) return;

    const buf = this.buffers.get(id);
    if (!buf) return;

    const recipe = SFX_RECIPES[id];
    const now = ctx.currentTime;
    if (!opts?.ignoreCooldown) {
      const prev = this.lastPlayed.get(id) ?? -99;
      if (now - prev < recipe.cooldown) return;
      this.lastPlayed.set(id, now);
    }

    const source = ctx.createBufferSource();
    source.buffer = buf;

    const basePitch = opts?.pitch ?? 1.0;
    const jitter = recipe.pitchVar > 0 ? 1 + (Math.random() * 2 - 1) * recipe.pitchVar : 1;
    source.playbackRate.value = Math.max(0.35, Math.min(3.2, basePitch * jitter));

    const gainNode = ctx.createGain();
    gainNode.gain.value = recipe.gain * (opts?.gainScale ?? 1.0);

    const pan = this.computePan(opts?.worldX);
    if (Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      source.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(this.compressor);
    } else {
      source.connect(gainNode);
      gainNode.connect(this.compressor);
    }

    this.activeVoices++;
    source.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };

    const startAt = opts?.delaySec ? now + opts.delaySec : now;
    source.start(startAt);
  }

  // ==================== Weapons & Combat ====================

  playShot(piercing: boolean, worldX?: number): void {
    this.playBuffer(piercing ? 'shotPierce' : 'shotMain', { worldX });
  }

  playCritSnap(worldX?: number): void {
    this.playBuffer('critSnap', { worldX });
  }

  playSplitBurst(worldX?: number): void {
    this.playBuffer('splitBurst', { worldX });
  }

  playHitTick(worldX?: number): void {
    this.playBuffer('hitTick', { worldX });
  }

  playChainPop(chainCount: number, worldX?: number): void {
    const idx = Math.min(
      PENTATONIC_RATIOS.length - 1,
      (Math.floor(chainCount / 8) + this.popStep) % PENTATONIC_RATIOS.length,
    );
    this.popStep = (this.popStep + 1) % 6;
    this.playBuffer('enemyShatter', { pitch: PENTATONIC_RATIOS[idx], worldX });
  }

  playShieldCrack(worldX?: number): void {
    this.playBuffer('shieldCrack', { worldX });
  }

  playContagionPop(gen: number, worldX?: number): void {
    const idx = Math.min(PENTATONIC_RATIOS.length - 1, 2 + gen);
    this.playBuffer('contagionCrackle', { pitch: PENTATONIC_RATIOS[idx], worldX });
  }

  playPlayerHit(): void {
    this.playBuffer('playerHit');
  }

  playShieldBlock(worldX?: number): void {
    this.playBuffer('shieldBlock', { worldX });
  }

  // ==================== Skills & VFX ====================

  playLightning(worldX?: number): void {
    this.playBuffer('chainLightning', { worldX });
  }

  playOrbitalLaser(worldX?: number): void {
    this.playBuffer('orbitalLaser', { worldX });
  }

  playSingularity(worldX?: number): void {
    this.playBuffer('singularity', { worldX });
  }

  playMissileLaunch(worldX?: number): void {
    this.playBuffer('homingMissile', { worldX });
  }

  playFrostNova(worldX?: number): void {
    this.playBuffer('frostNova', { worldX });
  }

  playMoltenSizzle(worldX?: number): void {
    this.playBuffer('plasmaWake', { worldX });
  }

  playCrescentSlash(worldX?: number): void {
    this.playBuffer('crescentSlash', { worldX });
  }

  playDroneChirp(worldX?: number): void {
    this.playBuffer('droneLaser', { worldX });
  }

  playBoomerang(worldX?: number): void {
    this.playBuffer('boomerangThrow', { worldX });
  }

  playMortarBoom(worldX?: number): void {
    this.playBuffer('mortarBoom', { worldX });
  }

  playMirrorRefract(worldX?: number): void {
    this.playBuffer('mirrorRefract', { worldX });
  }

  playChronoNova(worldX?: number): void {
    this.playBuffer('chronoNova', { worldX });
  }

  playStarburstPop(worldX?: number): void {
    this.playBuffer('starburstPop', { worldX });
  }

  playSynergyFusion(): void {
    // Layered 3-voice heroic golden chord fanfare!
    this.playBuffer('synergyFusion', { pitch: 1.0, gainScale: 1.0, ignoreCooldown: true });
    this.playBuffer('synergyFusion', { pitch: 1.25, gainScale: 0.78, delaySec: 0.06, ignoreCooldown: true });
    this.playBuffer('synergyFusion', { pitch: 1.5, gainScale: 0.85, delaySec: 0.12, ignoreCooldown: true });
    this.playBuffer('critSnap', { pitch: 1.15, gainScale: 0.9, delaySec: 0.18, ignoreCooldown: true });
  }

  // ==================== Flow & Bosses ====================

  playPickup(worldX?: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastPickupTime < 0.42) {
      this.pickupCombo = Math.min(PENTATONIC_RATIOS.length - 1, this.pickupCombo + 1);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupTime = now;
    this.playBuffer('pickupXp', { pitch: PENTATONIC_RATIOS[this.pickupCombo], worldX });
  }

  playHealPickup(worldX?: number): void {
    this.playBuffer('pickupHeal', { worldX });
  }

  playLevelUp(): void {
    this.playBuffer('levelUp', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: 1.26, gainScale: 0.72, delaySec: 0.08, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: 1.5, gainScale: 0.78, delaySec: 0.16, ignoreCooldown: true });
  }

  playCardHover(): void {
    this.playBuffer('cardHover');
  }

  playCardSelect(): void {
    this.playBuffer('cardSelect');
  }

  playDash(): void {
    this.playBuffer('dashBurst');
  }

  playOverdrive(): void {
    this.playBuffer('overdriveSurge', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('overdriveSurge', { pitch: 1.5, gainScale: 0.65, delaySec: 0.07, ignoreCooldown: true });
  }

  playWaveClear(): void {
    this.playBuffer('waveClear', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('waveClear', { pitch: 1.335, gainScale: 0.75, delaySec: 0.1, ignoreCooldown: true });
  }

  playCoreSpawn(worldX?: number): void {
    this.playBuffer('bossWarning', { pitch: 1.0, worldX, ignoreCooldown: true });
    this.playBuffer('bossWarning', { pitch: 0.75, gainScale: 0.85, delaySec: 0.14, worldX, ignoreCooldown: true });
  }

  playBossPhaseBreak(worldX?: number): void {
    this.playBuffer('bossPhaseBreak', { worldX });
    this.playBuffer('shieldCrack', { pitch: 0.85, delaySec: 0.06, worldX, ignoreCooldown: true });
  }

  playCoreShatter(worldX?: number): void {
    this.playBuffer('bossDefeat', { worldX, ignoreCooldown: true });
    this.playBuffer('mortarBoom', { pitch: 0.78, delaySec: 0.08, worldX, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: 1.12, gainScale: 0.85, delaySec: 0.16, worldX, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: 1.5, gainScale: 0.88, delaySec: 0.26, worldX, ignoreCooldown: true });
  }
}
