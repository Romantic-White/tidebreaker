import type { RGBA } from './themes.ts';

export type BossAttackPattern =
  | 'prism_volley'
  | 'hex_bulwark'
  | 'fission_nova'
  | 'singularity_pulse'
  | 'abyss_cataclysm';

/**
 * Enemy projectile & telegraph laser volley tuning for each Boss pattern.
 */
export interface BossVolleyConfig {
  readonly attackInterval: number;
  readonly orbCount: number;
  readonly orbSpeed: number;
  readonly orbRadius: number;
  readonly orbDamage: number;
  readonly orbLife: number;
  readonly spiralStepRad: number;
  readonly beamCount: number;
  readonly beamTelegraphSec: number;
  readonly beamLength: number;
  readonly beamDamage: number;
  readonly sniperSalvoCount: number;
  readonly sniperBoltSpeed: number;
  readonly phaseTempoBoost: number;
}

export interface BossDef {
  readonly id: string;
  readonly wave: number;
  readonly tier: number;
  readonly title: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly hp: number;
  readonly radius: number;
  readonly speed: number;
  readonly shieldSegments: number;
  readonly phaseThresholds: readonly number[];
  readonly accentColor: string;
  readonly accentRgba: RGBA;
  readonly attackPattern: BossAttackPattern;
  readonly volley: BossVolleyConfig;
  readonly shardReward: number;
  readonly isEndless: boolean;
}

export interface WaveConfig {
  readonly wave: number;
  readonly chapterIndex: number;
  readonly chapterName: string;
  readonly label: string;
  readonly isBossWave: boolean;
  readonly wavesUntilBoss: number;
  readonly durationSec: number;
  readonly minDurationSec: number;
  readonly killTarget: number;
  readonly targetCount: number;
  readonly spawnPerSec: number;
  readonly wallInterval: number;
  readonly wallCount: number;
  readonly enemyHp: number;
  readonly enemySpeed: number;
  readonly heavyChance: number;
  readonly fastChance: number;
  readonly sniperChance: number;
  readonly splitterChance: number;
  readonly pulseChance: number;
  readonly boss: BossDef | null;
}

export const BOSS_WAVE_INTERVAL = 3;
export const CAMPAIGN_FINAL_WAVE = 15;

const CHAPTER_NAMES: readonly string[] = ['初棱', '折光', '裂辉', '奇点', '圣渊'];

export const CAMPAIGN_BOSSES: readonly BossDef[] = [
  {
    id: 'boss_w3_prism',
    wave: 3,
    tier: 1,
    title: '初潮领主 · 折光巨核',
    shortName: '折光巨核',
    subtitle: '折射扇弹齐射 · 掠袭锋刃阵列',
    hp: 1500,
    radius: 48,
    speed: 74,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#ff4791',
    accentRgba: [1.0, 0.28, 0.57, 1.0],
    attackPattern: 'prism_volley',
    volley: {
      attackInterval: 3.1,
      orbCount: 10,
      orbSpeed: 290,
      orbRadius: 9,
      orbDamage: 12,
      orbLife: 3.2,
      spiralStepRad: 0.26,
      beamCount: 0,
      beamTelegraphSec: 0.9,
      beamLength: 760,
      beamDamage: 18,
      sniperSalvoCount: 2,
      sniperBoltSpeed: 480,
      phaseTempoBoost: 1.18,
    },
    shardReward: 38,
    isEndless: false,
  },
  {
    id: 'boss_w6_bulwark',
    wave: 6,
    tier: 2,
    title: '棱甲壁垒 · 六维矩阵',
    shortName: '六维矩阵',
    subtitle: '六维旋转护盾 · 交错折光弹墙',
    hp: 3600,
    radius: 56,
    speed: 68,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#ff8a3d',
    accentRgba: [1.0, 0.54, 0.24, 1.0],
    attackPattern: 'hex_bulwark',
    volley: {
      attackInterval: 2.95,
      orbCount: 12,
      orbSpeed: 310,
      orbRadius: 10,
      orbDamage: 14,
      orbLife: 3.4,
      spiralStepRad: 0.52,
      beamCount: 2,
      beamTelegraphSec: 0.92,
      beamLength: 820,
      beamDamage: 20,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 500,
      phaseTempoBoost: 1.2,
    },
    shardReward: 55,
    isEndless: false,
  },
  {
    id: 'boss_w9_fission',
    wave: 9,
    tier: 3,
    title: '裂变主宰 · 辉光星核',
    shortName: '辉光星核',
    subtitle: '裂变母晶齐发 · 交叉狙击射线',
    hp: 7200,
    radius: 60,
    speed: 82,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#c85bff',
    accentRgba: [0.78, 0.36, 1.0, 1.0],
    attackPattern: 'fission_nova',
    volley: {
      attackInterval: 2.75,
      orbCount: 14,
      orbSpeed: 335,
      orbRadius: 9.5,
      orbDamage: 16,
      orbLife: 3.4,
      spiralStepRad: 0.38,
      beamCount: 3,
      beamTelegraphSec: 0.85,
      beamLength: 880,
      beamDamage: 22,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 530,
      phaseTempoBoost: 1.22,
    },
    shardReward: 75,
    isEndless: false,
  },
  {
    id: 'boss_w12_singularity',
    wave: 12,
    tier: 4,
    title: '引力暴君 · 奇点漩涡',
    shortName: '奇点漩涡',
    subtitle: '引力坍缩脉冲 · 双旋棱镜弹幕',
    hp: 13200,
    radius: 66,
    speed: 88,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    attackPattern: 'singularity_pulse',
    volley: {
      attackInterval: 2.55,
      orbCount: 16,
      orbSpeed: 355,
      orbRadius: 10,
      orbDamage: 18,
      orbLife: 3.6,
      spiralStepRad: 0.44,
      beamCount: 4,
      beamTelegraphSec: 0.8,
      beamLength: 920,
      beamDamage: 24,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 550,
      phaseTempoBoost: 1.24,
    },
    shardReward: 100,
    isEndless: false,
  },
  {
    id: 'boss_w15_abyss',
    wave: 15,
    tier: 5,
    title: '终焉帝核 · 棱镜圣渊',
    shortName: '棱镜圣渊',
    subtitle: '圣渊天灾射线 · 全频棱镜狂潮',
    hp: 23500,
    radius: 74,
    speed: 94,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#ffd166',
    accentRgba: [1.0, 0.82, 0.4, 1.0],
    attackPattern: 'abyss_cataclysm',
    volley: {
      attackInterval: 2.35,
      orbCount: 18,
      orbSpeed: 375,
      orbRadius: 10.5,
      orbDamage: 20,
      orbLife: 3.8,
      spiralStepRad: 0.34,
      beamCount: 6,
      beamTelegraphSec: 0.78,
      beamLength: 980,
      beamDamage: 28,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 575,
      phaseTempoBoost: 1.26,
    },
    shardReward: 150,
    isEndless: false,
  },
];

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function toRoman(n: number): string {
  if (n >= 1 && n <= ROMAN_NUMERALS.length) {
    return ROMAN_NUMERALS[n - 1];
  }
  return String(n);
}

export function isBossWave(waveNumber: number): boolean {
  const w = Math.floor(waveNumber);
  return w >= BOSS_WAVE_INTERVAL && w % BOSS_WAVE_INTERVAL === 0;
}

export function getWavesUntilBoss(waveNumber: number): number {
  const w = Math.max(1, Math.floor(waveNumber));
  if (isBossWave(w)) return 0;
  return BOSS_WAVE_INTERVAL - (w % BOSS_WAVE_INTERVAL);
}

export function getBossDefForWave(waveNumber: number): BossDef | null {
  const w = Math.floor(waveNumber);
  if (!isBossWave(w)) return null;

  const bossIndex = Math.floor(w / BOSS_WAVE_INTERVAL) - 1;
  if (bossIndex < CAMPAIGN_BOSSES.length) {
    return CAMPAIGN_BOSSES[bossIndex];
  }

  const extra = bossIndex - (CAMPAIGN_BOSSES.length - 1); // 1 for Wave 18, 2 for Wave 21, ...
  const template = CAMPAIGN_BOSSES[(extra - 1) % CAMPAIGN_BOSSES.length];
  const cycle = Math.floor((extra - 1) / CAMPAIGN_BOSSES.length) + 2;
  const lastCampaign = CAMPAIGN_BOSSES[CAMPAIGN_BOSSES.length - 1];
  const baseVolley = template.volley;

  return {
    id: `boss_w${w}_endless_${extra}`,
    wave: w,
    tier: CAMPAIGN_BOSSES.length + extra,
    title: `圣渊再临 · ${template.shortName} ${toRoman(cycle)}`,
    shortName: `${template.shortName} ${toRoman(cycle)}`,
    subtitle: `无尽狂潮第 ${w} 波 · ${template.subtitle}`,
    hp: Math.round(lastCampaign.hp * Math.pow(1.46, extra)),
    radius: Math.min(84, template.radius + Math.min(18, extra * 3)),
    speed: Math.min(130, template.speed + extra * 5),
    shieldSegments: Math.min(16, lastCampaign.shieldSegments + Math.floor(extra * 0.8)),
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: template.accentColor,
    accentRgba: template.accentRgba,
    attackPattern: template.attackPattern,
    volley: {
      attackInterval: Math.max(1.65, Number((baseVolley.attackInterval - extra * 0.1).toFixed(2))),
      orbCount: Math.min(26, baseVolley.orbCount + extra * 2),
      orbSpeed: Math.min(440, baseVolley.orbSpeed + extra * 14),
      orbRadius: baseVolley.orbRadius,
      orbDamage: Math.round(baseVolley.orbDamage + extra * 3),
      orbLife: baseVolley.orbLife,
      spiralStepRad: baseVolley.spiralStepRad,
      beamCount: Math.min(8, Math.max(2, baseVolley.beamCount + Math.floor((extra + 1) * 0.5))),
      beamTelegraphSec: Math.max(0.62, Number((baseVolley.beamTelegraphSec - extra * 0.03).toFixed(2))),
      beamLength: Math.min(1100, baseVolley.beamLength + extra * 25),
      beamDamage: Math.round(baseVolley.beamDamage + extra * 4),
      sniperSalvoCount: Math.min(7, baseVolley.sniperSalvoCount + Math.floor((extra + 1) * 0.5)),
      sniperBoltSpeed: Math.min(640, baseVolley.sniperBoltSpeed + extra * 16),
      phaseTempoBoost: Math.min(1.42, Number((baseVolley.phaseTempoBoost + extra * 0.03).toFixed(2))),
    },
    shardReward: lastCampaign.shardReward + extra * 45,
    isEndless: true,
  };
}

export function getWaveConfig(waveNumber: number): WaveConfig {
  const wave = Math.max(1, Math.floor(waveNumber));
  const boss = getBossDefForWave(wave);
  const bossWave = boss !== null;
  const chapterIndex = Math.floor((wave - 1) / BOSS_WAVE_INTERVAL);
  const chapterName =
    chapterIndex < CHAPTER_NAMES.length
      ? CHAPTER_NAMES[chapterIndex]
      : `无尽狂潮 ${chapterIndex - CHAPTER_NAMES.length + 1}`;

  // Smooth scaling across Campaign Waves 1..15 and Endless Waves 16+
  const wIdx = wave - 1;
  const endlessExtra = Math.max(0, wave - CAMPAIGN_FINAL_WAVE);

  const durationSec = bossWave ? 0 : Math.min(52, 40 + Math.floor(wIdx * 1.2));
  const minDurationSec = bossWave ? 0 : Math.min(38, 28 + Math.floor(wIdx * 2.5));
  const killTarget = bossWave
    ? 0
    : Math.round(480 + wIdx * 310 + Math.pow(wIdx, 1.5) * 45);

  const targetCount = Math.min(
    16500,
    Math.round(520 + wIdx * 380 + Math.pow(wIdx, 1.85) * 32 + endlessExtra * 650),
  );
  const spawnPerSec = Math.min(
    1050,
    Math.round(78 + wIdx * 26 + Math.pow(wIdx, 1.45) * 4.5 + endlessExtra * 40),
  );
  const wallInterval = Math.max(3.2, Number((7.2 - wIdx * 0.19 - endlessExtra * 0.08).toFixed(2)));
  const wallCount = Math.min(1300, Math.round(110 + wIdx * 36 + endlessExtra * 55));

  const enemyHp =
    wave <= CAMPAIGN_FINAL_WAVE
      ? Math.round(14 + wIdx * 4.2 + Math.pow(wIdx, 1.65) * 0.55)
      : Math.round(92 * Math.pow(1.16, endlessExtra));
  const enemySpeed = Math.min(208, Math.round(102 + wIdx * 4.0 + endlessExtra * 3));

  const heavyChance = Math.min(0.19, Number((0.05 + wIdx * 0.0075).toFixed(3)));
  const fastChance = Math.min(0.24, Number((0.11 + wIdx * 0.0075).toFixed(3)));
  const sniperChance =
    wave <= 1 ? 0.025 : Math.min(0.12, Number((0.035 + (wIdx - 1) * 0.0065).toFixed(3)));
  const splitterChance = Math.min(0.15, Number((0.05 + wIdx * 0.0055).toFixed(3)));
  const pulseChance = Math.min(0.13, Number((0.03 + wIdx * 0.0055).toFixed(3)));

  return {
    wave,
    chapterIndex,
    chapterName,
    label: `第 ${wave} 波 · ${chapterName}`,
    isBossWave: bossWave,
    wavesUntilBoss: getWavesUntilBoss(wave),
    durationSec,
    minDurationSec,
    killTarget,
    targetCount,
    spawnPerSec,
    wallInterval,
    wallCount,
    enemyHp,
    enemySpeed,
    heavyChance,
    fastChance,
    sniperChance,
    splitterChance,
    pulseChance,
    boss,
  };
}
