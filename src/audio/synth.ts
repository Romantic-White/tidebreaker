import { ZZFX } from 'zzfx';
import { AdaptiveBgmEngine, type BgmState } from './bgm';

export { AdaptiveBgmEngine };
export type { BgmState };

type ZzfxParams = readonly (number | undefined)[];
type VoicePriority = 0 | 1 | 2; // 0 = P0 critical (never dropped), 1 = normal, 2 = high-frequency spam

/**
 * 55 pre-baked procedural sci-fi arcade SFX powered by official `zzfx` (`ZZFX.buildSamples`)
 * paired with the adaptive procedural BGM engine (`AdaptiveBgmEngine`).
 *
 * Mixing graph:
 *   SFX → sfxToneFilter (highshelf -3.5dB @ 4500Hz) → sfxGain ──┐
 *                                                                ├→ DynamicsCompressor → masterGain → destination
 *   BGM (AdaptiveBgmEngine) → bgmDuckGain → bgmGain ────────────┘
 */
const SFX_IDS = [
  // Weapons & Combat (11)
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
  'grazeTick',
  // Skills & VFX (15)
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
  'pulseCharge',
  // Flow, Progression & Bosses (19)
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
  'bossBeamFire',
  'relicPickup',
  'curseDeal',
  'beaconCapture',
  'riftDestroy',
  'shopBuy',
  'rerollClick',
  'achievementUnlock',
  // Polarity, Evolution, Peak Action & Sector Systems (10)
  'polarityShift',
  'polarityAbsorb',
  'counterLance',
  'evolutionUnlock',
  'contractComplete',
  'encounterChoice',
  'sectorWarp',
  'perfectDash',
  'polaritySurge',
  'bossStagger',
] as const;

export type SfxId = (typeof SFX_IDS)[number];

interface SfxRecipe {
  readonly params: ZzfxParams;
  readonly gain: number;
  readonly cooldown: number;
  readonly pitchVar: number; // ±fraction (e.g. 0.06 = ±6%)
  readonly priority: VoicePriority;
}

// Note: randomness (index 1) is 0 at bake time; micro pitch variance is applied per playback via playbackRate.
const SFX_RECIPES: Record<SfxId, SfxRecipe> = {
  // ---- Weapons & Combat ----
  shotMain: {
    params: [0.65, 0, 820, 0.002, 0.015, 0.045, 0, 1.2, -18, 0, 0, 0, 0, 0.08, 0, 0, 0, 0.72, 0.01],
    gain: 0.24,
    cooldown: 0.055,
    pitchVar: 0.07,
    priority: 2,
  },
  shotPierce: {
    params: [0.75, 0, 1140, 0.003, 0.025, 0.08, 1, 1.4, -14, -1.5, 180, 0.018, 0, 0.12, 0, 0, 0, 0.8, 0.015],
    gain: 0.3,
    cooldown: 0.06,
    pitchVar: 0.06,
    priority: 2,
  },
  critSnap: {
    params: [0.85, 0, 1520, 0.002, 0.018, 0.09, 1, 1.7, 6, 0, 540, 0.018, 0, 0.05, 0, 0, 0.02, 0.78, 0.01],
    gain: 0.34,
    cooldown: 0.045,
    pitchVar: 0.06,
    priority: 1,
  },
  splitBurst: {
    params: [0.65, 0, 1280, 0.002, 0.014, 0.065, 0, 1.5, 12, 0, 320, 0.015, 0, 0.06, 0, 0, 0.01, 0.7, 0.01],
    gain: 0.24,
    cooldown: 0.055,
    pitchVar: 0.07,
    priority: 2,
  },
  hitTick: {
    params: [0.55, 0, 420, 0.001, 0.008, 0.028, 2, 1.3, -10, 0, 0, 0, 0, 0.22, 0, 0, 0, 0.65, 0.008],
    gain: 0.18,
    cooldown: 0.04,
    pitchVar: 0.07,
    priority: 2,
  },
  enemyShatter: {
    // Baked at D4 (293.66Hz) so D minor pentatonic ratios [1.0..4.0] span D4..D6 cleanly
    params: [0.75, 0, 293.66, 0.003, 0.022, 0.085, 0, 1.1, 4, 0, 73.42, 0.025, 0, 0.15, 0, 0, 0.015, 0.75, 0.015],
    gain: 0.28,
    cooldown: 0.038,
    pitchVar: 0.035,
    priority: 2,
  },
  shieldCrack: {
    params: [0.9, 0, 740, 0.004, 0.03, 0.14, 2, 1.8, -11, 0, -220, 0.03, 0, 0.45, 0, 0.12, 0.02, 0.78, 0.02],
    gain: 0.38,
    cooldown: 0.09,
    pitchVar: 0.06,
    priority: 1,
  },
  contagionCrackle: {
    // Baked at D4 (293.66Hz) to harmonize with D minor pentatonic cascade
    params: [0.8, 0, 293.66, 0.004, 0.024, 0.11, 1, 1.6, -5, 0.8, 146.83, 0.022, 0, 0.24, 0, 0.06, 0.025, 0.75, 0.015],
    gain: 0.32,
    cooldown: 0.05,
    pitchVar: 0.035,
    priority: 2,
  },
  playerHit: {
    params: [1.0, 0, 165, 0.005, 0.06, 0.24, 2, 1.8, -7, -0.5, -55, 0.04, 0, 0.65, 0, 0.15, 0.02, 0.85, 0.04],
    gain: 0.56,
    cooldown: 0.14,
    pitchVar: 0.05,
    priority: 0,
  },
  shieldBlock: {
    // Symmetric triangle wave (shape 1) tuned to D5 -> A5 deflection; eliminates asymmetric square DC offset
    params: [0.85, 0, 587.33, 0.003, 0.028, 0.13, 1, 1.35, 5, 0, 293.66, 0.025, 0, 0.1, 0, 0, 0.02, 0.76, 0.02],
    gain: 0.34,
    cooldown: 0.08,
    pitchVar: 0.05,
    priority: 1,
  },
  grazeTick: {
    params: [0.7, 0, 1174.66, 0.001, 0.008, 0.042, 0, 1.3, 18, 0, 240, 0.012, 0, 0.08, 0, 0, 0.01, 0.72, 0.008],
    gain: 0.25,
    cooldown: 0.038,
    pitchVar: 0.025,
    priority: 2,
  },

  // ---- Skills & VFX ----
  chainLightning: {
    params: [0.75, 0, 1420, 0.002, 0.02, 0.095, 2, 1.9, -22, 4, 380, 0.018, 0.02, 0.42, 0, 0.1, 0.015, 0.72, 0.015],
    gain: 0.28,
    cooldown: 0.065,
    pitchVar: 0.07,
    priority: 1,
  },
  orbitalLaser: {
    params: [0.82, 0, 290, 0.03, 0.18, 0.26, 2, 1.4, 4.5, -0.8, 0, 0, 0, 0.22, 12, 0, 0.04, 0.8, 0.05],
    gain: 0.36,
    cooldown: 0.35,
    pitchVar: 0.05,
    priority: 1,
  },
  singularity: {
    params: [0.95, 0, 118, 0.04, 0.22, 0.36, 0, 1.6, -2.6, 0.4, -36, 0.12, 0, 0.18, 16, 0, 0.05, 0.88, 0.06],
    gain: 0.44,
    cooldown: 0.3,
    pitchVar: 0.05,
    priority: 1,
  },
  homingMissile: {
    params: [0.72, 0, 480, 0.008, 0.04, 0.13, 1, 1.3, 11, -1.2, 0, 0, 0, 0.35, 0, 0, 0.02, 0.72, 0.02],
    gain: 0.26,
    cooldown: 0.11,
    pitchVar: 0.07,
    priority: 2,
  },
  frostNova: {
    params: [0.85, 0, 1180, 0.006, 0.045, 0.24, 0, 1.5, -6, 0, 420, 0.035, 0.045, 0.16, 0, 0, 0.05, 0.76, 0.03],
    gain: 0.38,
    cooldown: 0.22,
    pitchVar: 0.05,
    priority: 1,
  },
  plasmaWake: {
    params: [0.55, 0, 310, 0.005, 0.025, 0.09, 4, 1.2, -3, 0, 0, 0, 0, 0.55, 0, 0.08, 0, 0.6, 0.02, 0, 1200],
    gain: 0.2,
    cooldown: 0.16,
    pitchVar: 0.07,
    priority: 2,
  },
  crescentSlash: {
    params: [0.85, 0, 640, 0.005, 0.035, 0.16, 2, 1.2, -16, 2, 190, 0.02, 0, 0.32, 0, 0, 0.02, 0.78, 0.02],
    gain: 0.35,
    cooldown: 0.12,
    pitchVar: 0.06,
    priority: 1,
  },
  droneLaser: {
    params: [0.58, 0, 1380, 0.002, 0.012, 0.045, 0, 1.2, -15, 0, 140, 0.012, 0, 0.04, 0, 0, 0, 0.65, 0.01],
    gain: 0.18,
    cooldown: 0.075,
    pitchVar: 0.07,
    priority: 2,
  },
  boomerangThrow: {
    params: [0.78, 0, 520, 0.006, 0.05, 0.16, 1, 1.3, 8, -2.5, 0, 0, 0.045, 0.15, 22, 0, 0.02, 0.78, 0.02, 0.35],
    gain: 0.32,
    cooldown: 0.14,
    pitchVar: 0.06,
    priority: 1,
  },
  mortarBoom: {
    params: [1.0, 0, 132, 0.006, 0.09, 0.34, 2, 1.9, -4.5, -0.3, -45, 0.05, 0, 0.78, 0, 0.14, 0.035, 0.88, 0.05],
    gain: 0.48,
    cooldown: 0.16,
    pitchVar: 0.05,
    priority: 1,
  },
  mirrorRefract: {
    params: [0.76, 0, 1640, 0.003, 0.022, 0.11, 0, 1.6, 9, 0, 480, 0.022, 0, 0.05, 0, 0, 0.03, 0.75, 0.015],
    gain: 0.28,
    cooldown: 0.085,
    pitchVar: 0.06,
    priority: 1,
  },
  chronoNova: {
    params: [0.9, 0, 460, 0.025, 0.14, 0.36, 0, 1.4, -7.5, 0.6, -160, 0.08, 0.06, 0.08, 18, 0, 0.06, 0.84, 0.05, 0.25],
    gain: 0.44,
    cooldown: 0.32,
    pitchVar: 0.04,
    priority: 1,
  },
  synergyFusion: {
    params: [1.0, 0, 587.33, 0.02, 0.24, 0.56, 1, 1.5, 2.2, 0, 293.66, 0.09, 0.11, 0.06, 6, 0, 0.08, 0.9, 0.06],
    gain: 0.54,
    cooldown: 0.25,
    pitchVar: 0.02,
    priority: 0,
  },
  starburstPop: {
    params: [0.72, 0, 980, 0.002, 0.02, 0.11, 1, 1.6, -6, 0, 320, 0.02, 0, 0.16, 0, 0, 0.02, 0.72, 0.015],
    gain: 0.28,
    cooldown: 0.06,
    pitchVar: 0.07,
    priority: 2,
  },
  pulseCharge: {
    params: [0.92, 0, 330, 0.012, 0.06, 0.24, 2, 1.55, 14, -2.8, -170, 0.065, 0, 0.34, 10, 0.04, 0.03, 0.84, 0.03],
    gain: 0.46,
    cooldown: 0.18,
    pitchVar: 0.04,
    priority: 0,
  },

  // ---- Flow, Progression & Bosses ----
  pickupXp: {
    // Baked at D5 (587.33Hz) so D minor pentatonic ratios climb D5..D7 cleanly
    params: [0.65, 0, 587.33, 0.002, 0.014, 0.055, 0, 1.1, 6, 0, 146.83, 0.018, 0, 0, 0, 0, 0, 0.72, 0.01],
    gain: 0.2,
    cooldown: 0.042,
    pitchVar: 0.02,
    priority: 2,
  },
  pickupHeal: {
    params: [0.8, 0, 659.25, 0.008, 0.04, 0.18, 0, 1.2, 3, 0, 330, 0.045, 0, 0, 0, 0, 0.03, 0.8, 0.02],
    gain: 0.34,
    cooldown: 0.12,
    pitchVar: 0.04,
    priority: 1,
  },
  levelUp: {
    params: [0.92, 0, 587.33, 0.01, 0.08, 0.28, 1, 1.3, 2, 0, 293.66, 0.07, 0.08, 0, 0, 0, 0.05, 0.85, 0.04],
    gain: 0.44,
    cooldown: 0.2,
    pitchVar: 0.02,
    priority: 0,
  },
  cardHover: {
    params: [0.48, 0, 1040, 0.002, 0.008, 0.035, 0, 1.2, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0.6, 0.008],
    gain: 0.18,
    cooldown: 0.045,
    pitchVar: 0.05,
    priority: 1,
  },
  cardSelect: {
    params: [0.85, 0, 783.99, 0.005, 0.05, 0.18, 1, 1.3, 4, 0, 392, 0.045, 0, 0.04, 0, 0, 0.035, 0.82, 0.025],
    gain: 0.4,
    cooldown: 0.08,
    pitchVar: 0.03,
    priority: 1,
  },
  dashBurst: {
    params: [0.88, 0, 260, 0.004, 0.05, 0.16, 2, 1.5, 16, -2, 0, 0, 0, 0.48, 0, 0, 0.02, 0.82, 0.03],
    gain: 0.42,
    cooldown: 0.12,
    pitchVar: 0.05,
    priority: 1,
  },
  overdriveSurge: {
    params: [0.95, 0, 293.66, 0.025, 0.18, 0.42, 2, 1.5, 7.5, 0.5, 293.66, 0.1, 0.11, 0.14, 8, 0, 0.06, 0.86, 0.05],
    gain: 0.48,
    cooldown: 0.35,
    pitchVar: 0.02,
    priority: 0,
  },
  waveClear: {
    params: [0.88, 0, 587.33, 0.01, 0.09, 0.3, 1, 1.2, 1.8, 0, 293.66, 0.08, 0.09, 0, 0, 0, 0.05, 0.85, 0.04],
    gain: 0.42,
    cooldown: 0.4,
    pitchVar: 0.02,
    priority: 0,
  },
  bossWarning: {
    params: [1.0, 0, 110, 0.06, 0.34, 0.48, 2, 1.8, -1.2, 0, -22, 0.18, 0.22, 0.25, 6, 0.08, 0.06, 0.9, 0.08],
    gain: 0.54,
    cooldown: 0.5,
    pitchVar: 0.02,
    priority: 0,
  },
  bossPhaseBreak: {
    params: [1.0, 0, 180, 0.008, 0.12, 0.36, 2, 1.9, -6, -0.4, -70, 0.07, 0, 0.72, 0, 0.16, 0.04, 0.88, 0.05],
    gain: 0.54,
    cooldown: 0.25,
    pitchVar: 0.04,
    priority: 0,
  },
  bossDefeat: {
    params: [1.0, 0, 130, 0.01, 0.2, 0.62, 2, 1.9, -4.2, 0, -52, 0.12, 0, 0.85, 0, 0.18, 0.07, 0.92, 0.08],
    gain: 0.58,
    cooldown: 0.5,
    pitchVar: 0.02,
    priority: 0,
  },
  bossBeamFire: {
    params: [1.0, 0, 108, 0.015, 0.24, 0.42, 2, 1.75, -3.2, 0.2, -24, 0.12, 0, 0.48, 14, 0.06, 0.045, 0.9, 0.06],
    gain: 0.54,
    cooldown: 0.24,
    pitchVar: 0.03,
    priority: 0,
  },
  relicPickup: {
    params: [0.88, 0, 587.33, 0.008, 0.08, 0.34, 0, 1.25, 1.4, 0, 293.66, 0.065, 0, 0.04, 0, 0, 0.055, 0.84, 0.03],
    gain: 0.42,
    cooldown: 0.16,
    pitchVar: 0.015,
    priority: 0,
  },
  curseDeal: {
    params: [0.95, 0, 155.56, 0.025, 0.16, 0.38, 2, 1.65, -4.5, 0, -39, 0.095, 0, 0.2, 11, 0.05, 0.05, 0.86, 0.05],
    gain: 0.48,
    cooldown: 0.2,
    pitchVar: 0.02,
    priority: 0,
  },
  beaconCapture: {
    params: [0.86, 0, 587.33, 0.006, 0.065, 0.24, 1, 1.2, 2.2, 0, 293.66, 0.055, 0, 0.04, 0, 0, 0.04, 0.84, 0.025],
    gain: 0.42,
    cooldown: 0.18,
    pitchVar: 0.02,
    priority: 0,
  },
  riftDestroy: {
    params: [0.98, 0, 260, 0.035, 0.095, 0.36, 2, 1.75, -12, 1.8, -140, 0.08, 0, 0.52, 18, 0.08, 0.045, 0.88, 0.05],
    gain: 0.5,
    cooldown: 0.22,
    pitchVar: 0.03,
    priority: 0,
  },
  shopBuy: {
    params: [0.8, 0, 880, 0.002, 0.025, 0.14, 1, 1.12, 2, 0, 294.66, 0.042, 0, 0.02, 0, 0, 0.02, 0.8, 0.015],
    gain: 0.38,
    cooldown: 0.08,
    pitchVar: 0.025,
    priority: 1,
  },
  rerollClick: {
    params: [0.7, 0, 640, 0.001, 0.012, 0.048, 1, 1.45, -18, 0, 0, 0, 0, 0.3, 0, 0.04, 0, 0.72, 0.01],
    gain: 0.32,
    cooldown: 0.03,
    pitchVar: 0.04,
    priority: 1,
  },
  achievementUnlock: {
    params: [0.92, 0, 587.33, 0.008, 0.075, 0.28, 1, 1.2, 1.2, 0, 0, 0, 0, 0.02, 0, 0, 0.045, 0.86, 0.03],
    gain: 0.44,
    cooldown: 0.25,
    pitchVar: 0.01,
    priority: 0,
  },

  // ---- Polarity, Evolution & Sector Systems ----
  polarityShift: {
    // Baked at D5 (587.33Hz) symmetric triangle with metallic shimmer for Solar/Astral phase voicings
    params: [0.86, 0, 587.33, 0.003, 0.026, 0.135, 1, 1.35, 0, 0, 0, 0, 0, 0.04, 16, 0, 0.022, 0.78, 0.016],
    gain: 0.38,
    cooldown: 0.07,
    pitchVar: 0.025,
    priority: 0,
  },
  polarityAbsorb: {
    // Baked at D4 (293.66Hz) with crisp suction glide + octave chime jump for D minor pentatonic climb
    params: [0.84, 0, 293.66, 0.002, 0.02, 0.095, 0, 1.28, 4.5, 0, 293.66, 0.018, 0, 0.03, 0, 0, 0.018, 0.78, 0.012],
    gain: 0.34,
    cooldown: 0.032,
    pitchVar: 0.02,
    priority: 1,
  },
  counterLance: {
    // High-velocity homing laser lance shriek: ignition spike + curved plasma sweep
    params: [0.88, 0, 1174.66, 0.002, 0.032, 0.125, 2, 1.4, -13, 28, 350, 0.012, 0, 0.14, 24, 0, 0.022, 0.8, 0.016],
    gain: 0.36,
    cooldown: 0.055,
    pitchVar: 0.05,
    priority: 1,
  },
  evolutionUnlock: {
    // Pure zero-slide D4 (293.66Hz) brassy-metallic forge resonance for stacked heroic chord
    params: [0.98, 0, 293.66, 0.01, 0.16, 0.46, 1, 1.55, 0, 0, 0, 0, 0, 0.06, 4, 0, 0.06, 0.86, 0.045],
    gain: 0.46,
    cooldown: 0.3,
    pitchVar: 0.01,
    priority: 0,
  },
  contractComplete: {
    // Crisp zero-slide D5 (587.33Hz) tactical confirmation chime for 3-note ascending fanfare
    params: [0.88, 0, 587.33, 0.004, 0.045, 0.19, 1, 1.15, 0, 0, 0, 0, 0, 0.02, 0, 0, 0.032, 0.82, 0.02],
    gain: 0.42,
    cooldown: 0.2,
    pitchVar: 0.015,
    priority: 0,
  },
  encounterChoice: {
    // Deep-space black-box console lock-in: A4 -> D5 telemetry confirmation blip
    params: [0.84, 0, 440, 0.003, 0.032, 0.13, 0, 1.35, 0, 0, 147.33, 0.032, 0, 0.03, 0, 0, 0.028, 0.8, 0.015],
    gain: 0.38,
    cooldown: 0.1,
    pitchVar: 0.015,
    priority: 0,
  },
  sectorWarp: {
    // Low-end D2 (73.42Hz) warp-drive propulsion sweep sculpted by warm 1100Hz low-pass filter
    params: [1.0, 0, 73.42, 0.05, 0.24, 0.36, 2, 1.65, 0.6, 1.2, 0, 0, 0, 0.22, 11, 0, 0.06, 0.88, 0.04, 0, -550],
    gain: 0.54,
    cooldown: 0.4,
    pitchVar: 0.02,
    priority: 0,
  },
  perfectDash: {
    // Crisp zero-drift D5 (587.33Hz) -> D6 starlight crystal flash with glassy echo shimmer
    params: [0.92, 0, 587.33, 0.002, 0.022, 0.155, 1, 1.18, 1.2, 0, 587.33, 0.022, 0, 0.05, 14, 0, 0.026, 0.8, 0.012],
    gain: 0.44,
    cooldown: 0.14,
    pitchVar: 0.02,
    priority: 0,
  },
  polaritySurge: {
    // Pure zero-slide D4 (293.66Hz) prism storm chord voice for dazzling D minor pentatonic triad bloom
    params: [0.98, 0, 293.66, 0.008, 0.14, 0.42, 1, 1.42, 0, 0, 0, 0, 0, 0.05, 7, 0, 0.048, 0.84, 0.035],
    gain: 0.46,
    cooldown: 0.22,
    pitchVar: 0.015,
    priority: 0,
  },
  bossStagger: {
    // Heavy armor-shatter core-exposure rupture (F3 saw crunch + plate fracture pitch drop + shrapnel)
    params: [1.0, 0, 174.61, 0.005, 0.11, 0.34, 2, 1.85, -5.5, -0.4, -68, 0.065, 0, 0.68, 0, 0.14, 0.038, 0.88, 0.045],
    gain: 0.56,
    cooldown: 0.3,
    pitchVar: 0.015,
    priority: 0,
  },
};

// High-frequency combat SFX that share a 100ms sliding-window density attenuator
const DENSE_SFX_SET: ReadonlySet<SfxId> = new Set<SfxId>([
  'hitTick',
  'shotMain',
  'shotPierce',
  'chainLightning',
  'pickupXp',
]);
const DENSITY_WINDOW_SEC = 0.1;
const DENSITY_RING_SIZE = 16; // Power of 2 for zero-branch bitmask wrapping
const DENSITY_MIN_GAIN = 0.54;
const DENSITY_SLOPE = 0.14;

// Strict D Minor Pentatonic intervals (D, F, G, A, C across 2 octaves)
const D_MINOR_PENTATONIC_SEMITONES = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24] as const;
const PENTATONIC_RATIOS: readonly number[] = D_MINOR_PENTATONIC_SEMITONES.map((st) =>
  Math.pow(2, st / 12),
);
// High-register pentatonic climax motif once combo reaches top octave (avoids octave-drop reset)
const CHAIN_CLIMAX_MOTIF = [6, 7, 8, 10, 8, 9, 10, 7] as const;

const SOFT_VOICE_LIMIT_LOW = 18;
const SOFT_VOICE_LIMIT_NORMAL = 26;
const SUB_IMPACT_COOLDOWN_SEC = 0.1;
const MASTER_HEADROOM_GAIN = 0.56;
const DEFAULT_SFX_VOLUME = 0.85;
const DEFAULT_BGM_VOLUME = 0.65;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxToneFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmDuckGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;

  private readonly bgm = new AdaptiveBgmEngine();
  private readonly buffers = new Map<SfxId, AudioBuffer>();
  private readonly lastPlayed = new Map<SfxId, number>();
  private readonly denseTriggerTimes = new Float64Array(DENSITY_RING_SIZE).fill(-99);
  private denseTriggerCursor = 0;

  private muted: boolean;
  private sfxVolume = DEFAULT_SFX_VOLUME;
  private bgmVolume = DEFAULT_BGM_VOLUME;
  private activeVoices = 0;
  private listenerCamX = 0;
  private listenerHalfW = 640;
  private popStep = 0;
  private pickupCombo = 0;
  private lastPickupTime = 0;
  private lastSubImpactTime = -99;
  private tabHidden = false;
  private visibilityBound = false;

  private readonly handleVisibilityChange = (): void => {
    const hidden = typeof document !== 'undefined' && document.hidden;
    this.tabHidden = hidden;
    if (!this.ctx) return;

    if (hidden) {
      this.bgm.pause();
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
      return;
    }

    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      void this.ctx.resume().then(() => {
        if (!this.tabHidden && !this.muted && this.bgmVolume > 0) {
          this.bgm.resume();
        }
      });
    } else if (!this.muted && this.bgmVolume > 0) {
      this.bgm.resume();
    }
  };

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    this.tabHidden = typeof document !== 'undefined' && document.hidden;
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
        const ctx = new AudioCtx();
        this.ctx = ctx;

        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6.5;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : MASTER_HEADROOM_GAIN;

        // SFX bus: gentle highshelf attenuation eliminates long-session treble fatigue
        this.sfxToneFilter = ctx.createBiquadFilter();
        this.sfxToneFilter.type = 'highshelf';
        this.sfxToneFilter.frequency.value = 4500;
        this.sfxToneFilter.gain.value = -3.5;

        this.sfxGain = ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume <= 0 ? 0 : this.sfxVolume * this.sfxVolume;

        this.sfxToneFilter.connect(this.sfxGain);
        this.sfxGain.connect(this.compressor);

        // BGM bus: dedicated ducking gain before user BGM slider gain
        this.bgmDuckGain = ctx.createGain();
        this.bgmDuckGain.gain.value = 1.0;

        this.bgmGain = ctx.createGain();
        this.bgmGain.gain.value = this.bgmVolume <= 0 ? 0 : this.bgmVolume * this.bgmVolume;

        this.bgmDuckGain.connect(this.bgmGain);
        this.bgmGain.connect(this.compressor);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(ctx.destination);

        this.prebakeBuffers(ctx);
        this.bgm.setVolume(1.0);
        if (this.muted || this.tabHidden || this.bgmVolume <= 0) {
          this.bgm.pause();
        }
        this.bgm.init(ctx, this.bgmDuckGain);
        this.bindVisibilityListener();
      } catch {
        this.ctx = null;
        return;
      }
    }

    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      void this.ctx.resume().then(() => {
        if (!this.tabHidden && !this.muted && this.bgmVolume > 0) {
          this.bgm.resume();
        }
      });
    } else if (!this.tabHidden && !this.muted && this.bgmVolume > 0) {
      this.bgm.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : MASTER_HEADROOM_GAIN,
        this.ctx.currentTime,
        0.015,
      );
    }
    if (muted) {
      this.bgm.pause();
    } else if (!this.tabHidden && this.bgmVolume > 0 && this.ctx) {
      const state = this.ctx.state as string;
      if (state === 'running') {
        this.bgm.resume();
      } else if (state === 'suspended' || state === 'interrupted') {
        void this.ctx.resume().then(() => {
          if (!this.tabHidden && !this.muted && this.bgmVolume > 0) {
            this.bgm.resume();
          }
        });
      }
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setSfxVolume(vol01: number): void {
    const v = clamp01(vol01);
    this.sfxVolume = v;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(v <= 0 ? 0 : v * v, this.ctx.currentTime, 0.018);
    }
  }

  setBgmVolume(vol01: number): void {
    const v = clamp01(vol01);
    this.bgmVolume = v;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(v <= 0 ? 0 : v * v, this.ctx.currentTime, 0.02);
    }
    if (v <= 0) {
      this.bgm.pause();
    } else if (!this.muted && !this.tabHidden && this.ctx?.state === 'running') {
      this.bgm.resume();
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  setMusicState(state: BgmState): void {
    this.bgm.setState(state);
  }

  setMusicIntensity(intensity01: number, overdrive: boolean): void {
    this.bgm.setIntensity(intensity01, overdrive);
  }

  setMusicMuffled(muffled: boolean): void {
    this.bgm.setMuffled(muffled);
  }

  getBeatPhase(): number {
    return this.bgm.getBeatPhase();
  }

  /**
   * Pure sine sub-bass impact layer dropping into 40..48Hz with a 100ms cooldown
   * to add tactile weight to heavy impacts without muddying the low end.
   */
  playSubImpact(startHz: number, endHz: number, duration: number, gain: number, force = false): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxToneFilter || this.sfxVolume <= 0) return;

    const now = ctx.currentTime;
    if (!force && now - this.lastSubImpactTime < SUB_IMPACT_COOLDOWN_SEC) return;
    this.lastSubImpactTime = now;

    const safeStart = Math.max(48, startHz);
    const safeEnd = Math.max(36, Math.min(safeStart, endHz));
    const safeDur = Math.max(0.05, duration);
    const safeGain = Math.max(0.001, Math.min(0.85, gain));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeStart, now);
    osc.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDur * 0.85);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(safeGain, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);

    osc.connect(env);
    env.connect(this.sfxToneFilter);

    osc.start(now);
    osc.stop(now + safeDur + 0.015);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  dispose(): void {
    if (this.visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    this.bgm.dispose();
    this.sfxToneFilter?.disconnect();
    this.sfxGain?.disconnect();
    this.bgmDuckGain?.disconnect();
    this.bgmGain?.disconnect();
    this.compressor?.disconnect();
    this.masterGain?.disconnect();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
    this.sfxToneFilter = null;
    this.sfxGain = null;
    this.bgmDuckGain = null;
    this.bgmGain = null;
    this.compressor = null;
    this.masterGain = null;
    this.buffers.clear();
    this.lastPlayed.clear();
    this.denseTriggerTimes.fill(-99);
    this.denseTriggerCursor = 0;
    this.activeVoices = 0;
  }

  private bindVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityBound = true;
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
    if (this.muted || this.tabHidden || !this.ctx || !this.sfxToneFilter || this.ctx.state !== 'running') {
      return null;
    }
    return this.ctx;
  }

  private triggerBgmDuck(depth = 0.35, releaseSec = 0.32, holdSec = 0.05): void {
    if (!this.ctx || !this.bgmDuckGain || this.muted || this.bgmVolume <= 0) return;
    const now = this.ctx.currentTime;
    const gainParam = this.bgmDuckGain.gain;
    const duckedLevel = Math.max(0.2, 1 - depth);
    const attackSec = 0.025;
    const holdEnd = now + attackSec + Math.max(0, holdSec);

    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(Math.max(0.05, gainParam.value), now);
    gainParam.linearRampToValueAtTime(duckedLevel, now + attackSec);
    gainParam.setValueAtTime(duckedLevel, holdEnd);
    // Exponential ramp in linear gain gives a smooth, non-pumping linear-dB recovery
    gainParam.exponentialRampToValueAtTime(1.0, holdEnd + Math.max(0.05, releaseSec));
  }

  private playSuctionSweep(
    startHz: number,
    endHz: number,
    duration: number,
    gain: number,
    worldX?: number,
  ): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxToneFilter || this.sfxVolume <= 0) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(Math.max(80, startHz), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(48, endHz), now + duration * 0.9);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.4, now);
    filter.frequency.setValueAtTime(Math.min(ctx.sampleRate * 0.45, startHz * 3.2), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, endHz * 1.8), now + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    let panner: StereoPannerNode | null = null;
    const pan = this.computePan(worldX);
    osc.connect(filter);
    filter.connect(env);
    if (Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      env.connect(panner);
      panner.connect(this.sfxToneFilter);
    } else {
      env.connect(this.sfxToneFilter);
    }

    osc.start(now);
    osc.stop(now + duration + 0.015);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
      panner?.disconnect();
    };
  }

  private computeDensityAttenuation(id: SfxId, triggerTime: number): number {
    if (!DENSE_SFX_SET.has(id)) return 1.0;

    let recentCount = 0;
    for (let i = 0; i < DENSITY_RING_SIZE; i++) {
      const dt = triggerTime - this.denseTriggerTimes[i];
      if (dt >= 0 && dt <= DENSITY_WINDOW_SEC) {
        recentCount++;
      }
    }

    this.denseTriggerTimes[this.denseTriggerCursor] = triggerTime;
    this.denseTriggerCursor = (this.denseTriggerCursor + 1) & (DENSITY_RING_SIZE - 1);

    if (recentCount <= 1) return 1.0;
    const attenuated = 1 / (1 + (recentCount - 1) * DENSITY_SLOPE);
    return attenuated < DENSITY_MIN_GAIN ? DENSITY_MIN_GAIN : attenuated;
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
  ): boolean {
    const ctx = this.ready();
    if (!ctx || !this.sfxToneFilter || this.sfxVolume <= 0) return false;

    const recipe = SFX_RECIPES[id];
    // Priority voice gate: P0 critical events always pass; lower priorities respect soft caps
    if (recipe.priority === 2 && this.activeVoices >= SOFT_VOICE_LIMIT_LOW) return false;
    if (recipe.priority === 1 && this.activeVoices >= SOFT_VOICE_LIMIT_NORMAL) return false;

    const buf = this.buffers.get(id);
    if (!buf) return false;

    const now = ctx.currentTime;
    if (!opts?.ignoreCooldown) {
      const prev = this.lastPlayed.get(id) ?? -99;
      if (now - prev < recipe.cooldown) return false;
      this.lastPlayed.set(id, now);
    }

    const source = ctx.createBufferSource();
    source.buffer = buf;

    const basePitch = opts?.pitch ?? 1.0;
    const jitter = recipe.pitchVar > 0 ? 1 + (Math.random() * 2 - 1) * recipe.pitchVar : 1;
    // Ceiling 4.35 preserves full 2-octave pentatonic ratio (4.0x) plus micro-jitter without detuning
    source.playbackRate.value = Math.max(0.35, Math.min(4.35, basePitch * jitter));

    const startAt = opts?.delaySec ? now + opts.delaySec : now;
    const densityAttenuation = this.computeDensityAttenuation(id, startAt);

    const gainNode = ctx.createGain();
    gainNode.gain.value = recipe.gain * (opts?.gainScale ?? 1.0) * densityAttenuation;

    let panner: StereoPannerNode | null = null;
    const pan = this.computePan(opts?.worldX);
    if (Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      source.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(this.sfxToneFilter);
    } else {
      source.connect(gainNode);
      gainNode.connect(this.sfxToneFilter);
    }

    this.activeVoices++;
    source.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      source.disconnect();
      gainNode.disconnect();
      panner?.disconnect();
    };

    source.start(startAt);
    return true;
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

  playChainPop(chainCount: number, worldX?: number, killsThisFrame?: number): void {
    const tier = Math.floor(Math.max(0, chainCount) / 6);
    let idx: number;
    if (tier >= 6) {
      idx = CHAIN_CLIMAX_MOTIF[this.popStep % CHAIN_CLIMAX_MOTIF.length];
    } else {
      idx = Math.min(PENTATONIC_RATIOS.length - 1, tier + (this.popStep % 3));
    }
    this.popStep = (this.popStep + 1) % CHAIN_CLIMAX_MOTIF.length;
    this.playBuffer('enemyShatter', { pitch: PENTATONIC_RATIOS[idx], worldX });

    if (killsThisFrame !== undefined && killsThisFrame >= 6) {
      const subGain = Math.min(0.45, 0.25 + (killsThisFrame - 6) * 0.02);
      this.playSubImpact(98, 44, 0.18, subGain);
    }
  }

  playShieldCrack(worldX?: number): void {
    this.playBuffer('shieldCrack', { worldX });
  }

  playContagionPop(gen: number, worldX?: number): void {
    const idx = Math.max(0, Math.min(PENTATONIC_RATIOS.length - 1, 2 + gen));
    this.playBuffer('contagionCrackle', { pitch: PENTATONIC_RATIOS[idx], worldX });
  }

  playPlayerHit(): void {
    this.playBuffer('playerHit');
    this.playSubImpact(115, 42, 0.22, 0.44);
  }

  playShieldBlock(worldX?: number): void {
    this.playBuffer('shieldBlock', { worldX });
  }

  playGraze(streak: number, worldX?: number): void {
    const clampedStreak = Math.max(0, Math.min(12, Math.floor(streak)));
    const pitch = Math.pow(2, clampedStreak / 18); // subtle crisp upward glide (~1.59x max)
    this.playBuffer('grazeTick', { pitch, worldX });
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
    this.playSubImpact(105, 40, 0.26, 0.42);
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
    this.triggerBgmDuck(0.35, 0.32);
    this.playBuffer('synergyFusion', { pitch: 1.0, gainScale: 1.0, ignoreCooldown: true });
    this.playBuffer('synergyFusion', { pitch: 1.25, gainScale: 0.78, delaySec: 0.06, ignoreCooldown: true });
    this.playBuffer('synergyFusion', { pitch: 1.5, gainScale: 0.85, delaySec: 0.12, ignoreCooldown: true });
    this.playBuffer('critSnap', { pitch: 1.15, gainScale: 0.9, delaySec: 0.18, ignoreCooldown: true });
  }

  playTacticalPulse(worldX?: number): void {
    this.playBuffer('pulseCharge', { worldX });
    this.playSubImpact(125, 44, 0.22, 0.42);
  }

  // ==================== Flow, Progression & Bosses ====================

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
    this.triggerBgmDuck(0.35, 0.32);
    this.playBuffer('levelUp', { pitch: PENTATONIC_RATIOS[0], ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: PENTATONIC_RATIOS[2], gainScale: 0.74, delaySec: 0.08, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: PENTATONIC_RATIOS[3], gainScale: 0.8, delaySec: 0.16, ignoreCooldown: true });
  }

  playCardHover(): void {
    this.playBuffer('cardHover');
  }

  playCardSelect(): void {
    this.playBuffer('cardSelect');
  }

  playDash(): void {
    this.playBuffer('dashBurst');
    this.playSubImpact(110, 46, 0.13, 0.28);
  }

  playOverdrive(): void {
    this.playBuffer('overdriveSurge', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('overdriveSurge', { pitch: 1.5, gainScale: 0.65, delaySec: 0.07, ignoreCooldown: true });
    this.playSubImpact(125, 44, 0.28, 0.38);
  }

  playWaveClear(): void {
    this.playBuffer('waveClear', { pitch: PENTATONIC_RATIOS[0], ignoreCooldown: true });
    this.playBuffer('waveClear', { pitch: PENTATONIC_RATIOS[3], gainScale: 0.78, delaySec: 0.1, ignoreCooldown: true });
  }

  playCoreSpawn(worldX?: number): void {
    this.triggerBgmDuck(0.35, 0.32);
    this.playBuffer('bossWarning', { pitch: 1.0, worldX, ignoreCooldown: true });
    this.playBuffer('bossWarning', { pitch: 0.75, gainScale: 0.85, delaySec: 0.14, worldX, ignoreCooldown: true });
  }

  playBossPhaseBreak(worldX?: number): void {
    this.triggerBgmDuck(0.35, 0.32);
    this.playBuffer('bossPhaseBreak', { worldX });
    this.playBuffer('shieldCrack', { pitch: 0.85, delaySec: 0.06, worldX, ignoreCooldown: true });
    this.playSubImpact(130, 42, 0.28, 0.46);
  }

  playCoreShatter(worldX?: number): void {
    this.triggerBgmDuck(0.35, 0.32);
    this.playBuffer('bossDefeat', { worldX, ignoreCooldown: true });
    this.playBuffer('mortarBoom', { pitch: 0.78, delaySec: 0.08, worldX, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: PENTATONIC_RATIOS[2], gainScale: 0.85, delaySec: 0.16, worldX, ignoreCooldown: true });
    this.playBuffer('levelUp', { pitch: PENTATONIC_RATIOS[5], gainScale: 0.88, delaySec: 0.26, worldX, ignoreCooldown: true });
    this.playSubImpact(140, 40, 0.38, 0.52);
  }

  playBossBeam(worldX?: number): void {
    this.playBuffer('bossBeamFire', { worldX });
    this.playSubImpact(120, 40, 0.32, 0.48);
  }

  playRelicAcquire(): void {
    this.playBuffer('relicPickup', { pitch: PENTATONIC_RATIOS[0], ignoreCooldown: true });
    this.playBuffer('relicPickup', { pitch: PENTATONIC_RATIOS[1], gainScale: 0.78, delaySec: 0.055, ignoreCooldown: true });
    this.playBuffer('relicPickup', { pitch: PENTATONIC_RATIOS[3], gainScale: 0.82, delaySec: 0.11, ignoreCooldown: true });
    this.playBuffer('relicPickup', { pitch: PENTATONIC_RATIOS[5], gainScale: 0.86, delaySec: 0.165, ignoreCooldown: true });
  }

  playCurseAccept(): void {
    this.playBuffer('curseDeal', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('curseDeal', { pitch: 0.707, gainScale: 0.78, delaySec: 0.085, ignoreCooldown: true });
    this.playSubImpact(88, 40, 0.28, 0.36);
  }

  playBeaconCapture(worldX?: number): void {
    this.playBuffer('beaconCapture', { pitch: PENTATONIC_RATIOS[0], worldX, ignoreCooldown: true });
    this.playBuffer('beaconCapture', { pitch: PENTATONIC_RATIOS[3], gainScale: 0.82, delaySec: 0.07, worldX, ignoreCooldown: true });
    this.playBuffer('beaconCapture', { pitch: PENTATONIC_RATIOS[5], gainScale: 0.9, delaySec: 0.14, worldX, ignoreCooldown: true });
  }

  playRiftDestroy(worldX?: number): void {
    this.playBuffer('riftDestroy', { worldX, ignoreCooldown: true });
    this.playBuffer('mirrorRefract', { pitch: 0.75, gainScale: 0.85, delaySec: 0.11, worldX, ignoreCooldown: true });
    this.playSubImpact(135, 40, 0.32, 0.46);
  }

  playShopPurchase(): void {
    this.playBuffer('shopBuy', { ignoreCooldown: true });
  }

  playReroll(): void {
    this.playBuffer('rerollClick', { pitch: 0.92, gainScale: 0.85, ignoreCooldown: true });
    this.playBuffer('rerollClick', { pitch: 1.08, gainScale: 0.92, delaySec: 0.038, ignoreCooldown: true });
    this.playBuffer('rerollClick', { pitch: 1.26, gainScale: 1.0, delaySec: 0.076, ignoreCooldown: true });
  }

  playAchievement(): void {
    this.triggerBgmDuck(0.28, 0.32);
    // Glorious 4-note ascending D major Picardy fanfare (D5 -> F#5 -> A5 -> D6)
    this.playBuffer('achievementUnlock', { pitch: 1.0, ignoreCooldown: true });
    this.playBuffer('achievementUnlock', { pitch: 1.2599, gainScale: 0.84, delaySec: 0.075, ignoreCooldown: true });
    this.playBuffer('achievementUnlock', { pitch: 1.4983, gainScale: 0.88, delaySec: 0.15, ignoreCooldown: true });
    this.playBuffer('achievementUnlock', { pitch: 2.0, gainScale: 0.95, delaySec: 0.225, ignoreCooldown: true });
    this.playBuffer('critSnap', { pitch: 1.335, gainScale: 0.55, delaySec: 0.24, ignoreCooldown: true });
  }

  // ==================== Polarity, Evolution & Sector Systems ====================

  playPolarityShift(polarity: 1 | 2): void {
    if (polarity === 1) {
      // Solar (阳极·炽光相): warm ascending metallic refraction A4 -> D5 -> A5 + fiery sub ignition
      if (!this.playBuffer('polarityShift', { pitch: 0.7492, gainScale: 0.96 })) return;
      this.playBuffer('polarityShift', { pitch: 1.0, gainScale: 0.84, delaySec: 0.028, ignoreCooldown: true });
      this.playBuffer('polarityShift', { pitch: 1.4983, gainScale: 0.76, delaySec: 0.058, ignoreCooldown: true });
      this.playSubImpact(124, 54, 0.12, 0.28);
      return;
    }

    // Astral (阴极·寒晶相): crisp descending crystal chime C6 -> G5 -> D5 + icy glass overtone & cool sub
    if (!this.playBuffer('polarityShift', { pitch: 1.7818, gainScale: 0.78 })) return;
    this.playBuffer('polarityShift', { pitch: 1.3348, gainScale: 0.84, delaySec: 0.032, ignoreCooldown: true });
    this.playBuffer('polarityShift', { pitch: 1.0, gainScale: 0.94, delaySec: 0.064, ignoreCooldown: true });
    this.playBuffer('mirrorRefract', { pitch: 0.89, gainScale: 0.42, delaySec: 0.012, ignoreCooldown: true });
    this.playSubImpact(92, 42, 0.15, 0.24);
  }

  playPolarityAbsorb(streak: number, worldX?: number): void {
    const s = Math.max(0, Math.floor(streak));
    const idx =
      s < PENTATONIC_RATIOS.length
        ? s
        : CHAIN_CLIMAX_MOTIF[(s - PENTATONIC_RATIOS.length) % CHAIN_CLIMAX_MOTIF.length];
    if (!this.playBuffer('polarityAbsorb', { pitch: PENTATONIC_RATIOS[idx], worldX })) return;

    if (s >= 4 && s % 3 === 0) {
      this.playSubImpact(96, 48, 0.09, 0.22);
    }
  }

  playCounterLance(worldX?: number): void {
    if (!this.playBuffer('counterLance', { worldX })) return;
    this.playSubImpact(112, 48, 0.1, 0.24);
  }

  playEvolutionUnlock(): void {
    this.triggerBgmDuck(0.32, 0.44);
    this.playSubImpact(138, 40, 0.38, 0.52);
    // Epic forged D-major heroic chord bloom (D4 -> A4 -> D5 -> F#5 -> A5) with metallic anvil snap
    this.playBuffer('evolutionUnlock', { pitch: 1.0, gainScale: 0.96, ignoreCooldown: true });
    this.playBuffer('evolutionUnlock', { pitch: 1.4983, gainScale: 0.82, delaySec: 0.045, ignoreCooldown: true });
    this.playBuffer('evolutionUnlock', { pitch: 2.0, gainScale: 0.86, delaySec: 0.09, ignoreCooldown: true });
    this.playBuffer('evolutionUnlock', { pitch: 2.5198, gainScale: 0.72, delaySec: 0.145, ignoreCooldown: true });
    this.playBuffer('evolutionUnlock', { pitch: 2.9966, gainScale: 0.64, delaySec: 0.2, ignoreCooldown: true });
    this.playBuffer('critSnap', { pitch: 1.0, gainScale: 0.78, delaySec: 0.01, ignoreCooldown: true });
  }

  playContractComplete(): void {
    // Crisp 3-note ascending confirmation fanfare (D5 -> A5 -> D6)
    this.playBuffer('contractComplete', { pitch: PENTATONIC_RATIOS[0], gainScale: 0.9, ignoreCooldown: true });
    this.playBuffer('contractComplete', { pitch: PENTATONIC_RATIOS[3], gainScale: 0.94, delaySec: 0.075, ignoreCooldown: true });
    this.playBuffer('contractComplete', { pitch: PENTATONIC_RATIOS[5], gainScale: 1.0, delaySec: 0.15, ignoreCooldown: true });
    this.playSubImpact(108, 48, 0.14, 0.24);
  }

  playEncounterChoice(): void {
    this.playBuffer('encounterChoice', { pitch: 1.0, gainScale: 0.95, ignoreCooldown: true });
    this.playBuffer('encounterChoice', { pitch: 1.3348, gainScale: 0.62, delaySec: 0.072, ignoreCooldown: true });
    this.playSubImpact(96, 46, 0.11, 0.2);
  }

  playSectorWarp(): void {
    this.triggerBgmDuck(0.32, 0.45);
    this.playBuffer('sectorWarp', { pitch: 1.0, gainScale: 1.0, ignoreCooldown: true });
    this.playBuffer('sectorWarp', { pitch: 1.4983, gainScale: 0.52, delaySec: 0.09, ignoreCooldown: true });
    this.playSubImpact(128, 38, 0.42, 0.52);
  }

  /**
   * Peak clutch-dodge audio: P0 protected + brief 220ms light music ducking,
   * bullet-time suction down-sweep, crystalline starlight chime, and tight low-end pushback.
   */
  playPerfectDash(worldX?: number): void {
    if (!this.playBuffer('perfectDash', { pitch: 1.0, gainScale: 0.96, worldX, delaySec: 0.018 })) {
      return;
    }
    this.triggerBgmDuck(0.26, 0.175, 0.02); // 25ms attack + 20ms hold + 175ms release = 220ms
    this.playSuctionSweep(460, 92, 0.085, 0.22, worldX);
    this.playBuffer('perfectDash', {
      pitch: 1.4983,
      gainScale: 0.72,
      worldX,
      delaySec: 0.044,
      ignoreCooldown: true,
    });
    this.playBuffer('perfectDash', {
      pitch: 2.0,
      gainScale: 0.44,
      worldX,
      delaySec: 0.072,
      ignoreCooldown: true,
    });
    this.playSubImpact(132, 46, 0.14, 0.38, true);
  }

  /**
   * Dual-polarity storm detonation after absorbing 5 polarity orbs: P0 protected + music ducking,
   * radiant D minor pentatonic triad bloom (D4-F4-A4-D5-A5) and deep surging sub-bass dive.
   */
  playPolaritySurge(worldX?: number): void {
    if (!this.playBuffer('polaritySurge', { pitch: PENTATONIC_RATIOS[0], gainScale: 0.94, worldX })) {
      return;
    }
    this.triggerBgmDuck(0.36, 0.36);
    this.playBuffer('polaritySurge', {
      pitch: PENTATONIC_RATIOS[1],
      gainScale: 0.84,
      worldX,
      delaySec: 0.014,
      ignoreCooldown: true,
    });
    this.playBuffer('polaritySurge', {
      pitch: PENTATONIC_RATIOS[3],
      gainScale: 0.86,
      worldX,
      delaySec: 0.028,
      ignoreCooldown: true,
    });
    this.playBuffer('polaritySurge', {
      pitch: PENTATONIC_RATIOS[5],
      gainScale: 0.78,
      worldX,
      delaySec: 0.046,
      ignoreCooldown: true,
    });
    this.playBuffer('polaritySurge', {
      pitch: PENTATONIC_RATIOS[8],
      gainScale: 0.56,
      worldX,
      delaySec: 0.068,
      ignoreCooldown: true,
    });
    this.playBuffer('mirrorRefract', {
      pitch: 1.0,
      gainScale: 0.54,
      worldX,
      delaySec: 0.02,
      ignoreCooldown: true,
    });
    this.playSubImpact(148, 38, 0.42, 0.56, true);
  }

  /**
   * Boss shield-break into 3.5s exposed core stagger window: P0 protected + music ducking,
   * heavy armor rupture crunch + bright heroic assault horn cue (A4 -> D5/A5 power fifth).
   */
  playBossStagger(worldX?: number): void {
    if (!this.playBuffer('bossStagger', { pitch: 1.0, gainScale: 1.0, worldX })) {
      return;
    }
    this.triggerBgmDuck(0.42, 0.42);
    this.playSubImpact(142, 38, 0.4, 0.56, true);
    // Secondary high armor-plate splinter
    this.playBuffer('bossStagger', {
      pitch: 1.42,
      gainScale: 0.54,
      worldX,
      delaySec: 0.045,
      ignoreCooldown: true,
    });
    // Bright heroic assault horn rally (A4 -> D5 + A5 fifth stack) using P0 brassy resonance
    this.playBuffer('evolutionUnlock', {
      pitch: 1.4983,
      gainScale: 0.76,
      worldX,
      delaySec: 0.095,
      ignoreCooldown: true,
    });
    this.playBuffer('evolutionUnlock', {
      pitch: 2.0,
      gainScale: 0.9,
      worldX,
      delaySec: 0.175,
      ignoreCooldown: true,
    });
    this.playBuffer('evolutionUnlock', {
      pitch: 2.9966,
      gainScale: 0.66,
      worldX,
      delaySec: 0.185,
      ignoreCooldown: true,
    });
  }
}
