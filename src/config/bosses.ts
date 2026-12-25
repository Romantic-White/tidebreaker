import type { RGBA } from './themes.ts';

export type BossAttackPattern =
  | 'prism_volley'
  | 'hex_bulwark'
  | 'fission_nova'
  | 'singularity_pulse'
  | 'abyss_cataclysm';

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
  readonly splitterChance: number;
  readonly pulseChance: number;
  readonly boss: BossDef | null;
}

export const BOSS_WAVE_INTERVAL = 3;
export const CAMPAIGN_FINAL_WAVE = 15;

const CHAPTER_NAMES: readonly string[] = ['初潮', '涌潮', '怒潮', '渊潮', '终潮'];

export const CAMPAIGN_BOSSES: readonly BossDef[] = [
  {
    id: 'boss_w3_prism',
    wave: 3,
    tier: 1,
    title: '初潮领主 · 折光巨核',
    shortName: '折光巨核',
    subtitle: '棱镜折射扇弹 · 初潮护盾阵',
    hp: 1500,
    radius: 48,
    speed: 74,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#ff4791',
    accentRgba: [1.0, 0.28, 0.57, 1.0],
    attackPattern: 'prism_volley',
    shardReward: 38,
    isEndless: false,
  },
  {
    id: 'boss_w6_bulwark',
    wave: 6,
    tier: 2,
    title: '涌潮堡垒 · 六棱壁垒',
    shortName: '六棱壁垒',
    subtitle: '旋转六角装甲 · 震荡潮墙冲击',
    hp: 3600,
    radius: 56,
    speed: 68,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#ff8a3d',
    accentRgba: [1.0, 0.54, 0.24, 1.0],
    attackPattern: 'hex_bulwark',
    shardReward: 55,
    isEndless: false,
  },
  {
    id: 'boss_w9_fission',
    wave: 9,
    tier: 3,
    title: '怒潮主宰 · 裂变星核',
    shortName: '裂变星核',
    subtitle: '星爆裂片齐射 · 高频分裂潮群',
    hp: 7200,
    radius: 60,
    speed: 82,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#c85bff',
    accentRgba: [0.78, 0.36, 1.0, 1.0],
    attackPattern: 'fission_nova',
    shardReward: 75,
    isEndless: false,
  },
  {
    id: 'boss_w12_singularity',
    wave: 12,
    tier: 4,
    title: '渊潮暴君 · 脉动奇点',
    shortName: '脉动奇点',
    subtitle: '引力坍缩脉冲 · 深渊螺旋弹幕',
    hp: 13200,
    radius: 66,
    speed: 88,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    attackPattern: 'singularity_pulse',
    shardReward: 100,
    isEndless: false,
  },
  {
    id: 'boss_w15_abyss',
    wave: 15,
    tier: 5,
    title: '终潮帝核 · 归墟星渊',
    shortName: '归墟星渊',
    subtitle: '归墟全频天灾 · 终极潮汐核心',
    hp: 23500,
    radius: 74,
    speed: 94,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#ffd166',
    accentRgba: [1.0, 0.82, 0.4, 1.0],
    attackPattern: 'abyss_cataclysm',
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

  return {
    id: `boss_w${w}_endless_${extra}`,
    wave: w,
    tier: CAMPAIGN_BOSSES.length + extra,
    title: `归墟再临 · ${template.shortName} ${toRoman(cycle)}`,
    shortName: `${template.shortName} ${toRoman(cycle)}`,
    subtitle: `无尽深潜第 ${w} 波 · ${template.subtitle}`,
    hp: Math.round(lastCampaign.hp * Math.pow(1.46, extra)),
    radius: Math.min(84, template.radius + Math.min(18, extra * 3)),
    speed: Math.min(130, template.speed + extra * 5),
    shieldSegments: Math.min(16, lastCampaign.shieldSegments + Math.floor(extra * 0.8)),
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: template.accentColor,
    accentRgba: template.accentRgba,
    attackPattern: template.attackPattern,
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
      : `无尽深潜 ${chapterIndex - CHAPTER_NAMES.length + 1}`;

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
  const fastChance = Math.min(0.26, Number((0.12 + wIdx * 0.0085).toFixed(3)));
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
    splitterChance,
    pulseChance,
    boss,
  };
}
