import type { RGBA } from './themes.ts';

export type BossAttackPattern =
  | 'prism_volley'
  | 'hex_bulwark'
  | 'fission_nova'
  | 'singularity_pulse'
  | 'abyss_cataclysm'
  | 'twin_seraph'
  | 'prism_serpent'
  | 'gear_emperor'
  | 'void_tesseract'
  | 'cryo_sovereign'
  | 'photon_valkyrie'
  | 'omega_throne';

export type BossVisualShape =
  | 'hex_core'
  | 'hex_bulwark'
  | 'fission_core'
  | 'singularity_vortex'
  | 'abyss_emperor'
  | 'twin_seraph'
  | 'prism_serpent'
  | 'gear_emperor'
  | 'void_tesseract'
  | 'cryo_sovereign'
  | 'photon_valkyrie'
  | 'omega_throne';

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
  /** Intercepted signal line or characterful entrance quote. */
  readonly loreQuote: string;
  /** Signature boss combat actions shown in HUD intro banners and Codex cards. */
  readonly signatureMoves: readonly string[];
  readonly hp: number;
  readonly radius: number;
  readonly speed: number;
  readonly shieldSegments: number;
  readonly phaseThresholds: readonly number[];
  readonly accentColor: string;
  readonly accentRgba: RGBA;
  readonly attackPattern: BossAttackPattern;
  readonly visualShape: BossVisualShape;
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
  // Core 6 enemy chances
  readonly heavyChance: number;
  readonly fastChance: number;
  readonly sniperChance: number;
  readonly splitterChance: number;
  readonly pulseChance: number;
  // 6 geometric enemy chances (progressively unlocked across waves)
  readonly stealthKiteChance: number;
  readonly aegisPentagonChance: number;
  readonly spiralCrossChance: number;
  readonly octoHiveChance: number;
  readonly sawChargerChance: number;
  readonly twinOrbitChance: number;
  // +4 geometric enemy chances (Wave 4..7+ unlock)
  readonly minelayerChance: number;
  readonly phaseBlinkerChance: number;
  readonly gravAnchorChance: number;
  readonly novaBeaconChance: number;
  readonly boss: BossDef | null;
}

export const BOSS_WAVE_INTERVAL = 3;
export const CAMPAIGN_FINAL_WAVE = 15;

const CHAPTER_NAMES: readonly string[] = ['初棱', '折光', '裂辉', '奇点', '圣渊'];

/**
 * Full roster of 12 distinct Multi-Shape Bosses across the 5 Starport sectors.
 */
export const ALL_BOSS_TEMPLATES: readonly BossDef[] = [
  // ---- Wave 3 Pool ----
  {
    id: 'boss_w3_prism',
    wave: 3,
    tier: 1,
    title: '折光巨核',
    shortName: '折光巨核',
    subtitle: '扇面折射齐射与锋刃突刺阵列',
    loreQuote: '「外环警戒网失效。棱镜核心正在重写本扇区折射率。」',
    signatureMoves: ['十二向折射扇弹', '三联狙击点射', '锋刃突刺群'],
    hp: 2480,
    radius: 48,
    speed: 82,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#ff4791',
    accentRgba: [1.0, 0.28, 0.57, 1.0],
    attackPattern: 'prism_volley',
    visualShape: 'hex_core',
    volley: {
      attackInterval: 2.62,
      orbCount: 12,
      orbSpeed: 315,
      orbRadius: 9,
      orbDamage: 14,
      orbLife: 3.3,
      spiralStepRad: 0.26,
      beamCount: 0,
      beamTelegraphSec: 0.86,
      beamLength: 780,
      beamDamage: 20,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 510,
      phaseTempoBoost: 1.2,
    },
    shardReward: 38,
    isEndless: false,
  },
  {
    id: 'boss_w6_bulwark',
    wave: 6,
    tier: 2,
    title: '六维壁垒矩阵',
    shortName: '六维矩阵',
    subtitle: '六面旋转盾墙配交错折光射线',
    loreQuote: '「检测到 14 号船坞失联的工程盾阵，它现在冲我们飞过来了。」',
    signatureMoves: ['六面旋转护盾', '双轨交错激光', '重甲壁垒方阵'],
    hp: 6120,
    radius: 56,
    speed: 75,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#ff8a3d',
    accentRgba: [1.0, 0.54, 0.24, 1.0],
    attackPattern: 'hex_bulwark',
    visualShape: 'hex_bulwark',
    volley: {
      attackInterval: 2.5,
      orbCount: 14,
      orbSpeed: 340,
      orbRadius: 10,
      orbDamage: 16,
      orbLife: 3.5,
      spiralStepRad: 0.52,
      beamCount: 2,
      beamTelegraphSec: 0.88,
      beamLength: 840,
      beamDamage: 24,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 535,
      phaseTempoBoost: 1.22,
    },
    shardReward: 55,
    isEndless: false,
  },
  {
    id: 'boss_w9_fission',
    wave: 9,
    tier: 3,
    title: '辉光裂变星核',
    shortName: '辉光星核',
    subtitle: '三轨狙击交叉网与裂变母晶投送',
    loreQuote: '「每砸碎它一块外壳，读数就翻一倍。别让碎片落地。」',
    signatureMoves: ['三轨交叉射线', '四连高速狙弹', '裂变母晶群'],
    hp: 12600,
    radius: 60,
    speed: 90,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#c85bff',
    accentRgba: [0.78, 0.36, 1.0, 1.0],
    attackPattern: 'fission_nova',
    visualShape: 'fission_core',
    volley: {
      attackInterval: 2.32,
      orbCount: 16,
      orbSpeed: 365,
      orbRadius: 9.5,
      orbDamage: 19,
      orbLife: 3.5,
      spiralStepRad: 0.38,
      beamCount: 3,
      beamTelegraphSec: 0.82,
      beamLength: 900,
      beamDamage: 26,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 565,
      phaseTempoBoost: 1.24,
    },
    shardReward: 75,
    isEndless: false,
  },
  {
    id: 'boss_w12_singularity',
    wave: 12,
    tier: 4,
    title: '奇点引力漩涡',
    shortName: '奇点漩涡',
    subtitle: '双旋引力弹涡配四象限坍缩脉冲',
    loreQuote: '「姿态推进器已超载 140%，这东西的重力井在把整个航道往里扯。」',
    signatureMoves: ['四向坍缩激光', '双旋引力弹幕', '脉动环护卫潮'],
    hp: 23500,
    radius: 66,
    speed: 96,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    attackPattern: 'singularity_pulse',
    visualShape: 'singularity_vortex',
    volley: {
      attackInterval: 2.16,
      orbCount: 18,
      orbSpeed: 390,
      orbRadius: 10,
      orbDamage: 22,
      orbLife: 3.7,
      spiralStepRad: 0.44,
      beamCount: 4,
      beamTelegraphSec: 0.76,
      beamLength: 940,
      beamDamage: 29,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 585,
      phaseTempoBoost: 1.26,
    },
    shardReward: 100,
    isEndless: false,
  },
  {
    id: 'boss_w15_abyss',
    wave: 15,
    tier: 5,
    title: '棱镜圣渊帝核',
    shortName: '棱镜圣渊',
    subtitle: '六轨圣渊天灾射线与全频混编狂潮',
    loreQuote: '「所有旧日信号都在同一频段沉默了。前方是光潮的源头。」',
    signatureMoves: ['六轨天灾扫射', '二十向全频弹海', '全系精英禁卫'],
    hp: 42300,
    radius: 74,
    speed: 102,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#ffd166',
    accentRgba: [1.0, 0.82, 0.4, 1.0],
    attackPattern: 'abyss_cataclysm',
    visualShape: 'abyss_emperor',
    volley: {
      attackInterval: 1.98,
      orbCount: 20,
      orbSpeed: 410,
      orbRadius: 10.5,
      orbDamage: 24,
      orbLife: 3.9,
      spiralStepRad: 0.34,
      beamCount: 6,
      beamTelegraphSec: 0.74,
      beamLength: 1000,
      beamDamage: 34,
      sniperSalvoCount: 6,
      sniperBoltSpeed: 610,
      phaseTempoBoost: 1.28,
    },
    shardReward: 150,
    isEndless: false,
  },

  // ---- Alternate Multi-Shape Bosses ----
  {
    id: 'twin_seraph',
    wave: 3,
    tier: 1,
    title: '双子镜像圣核',
    shortName: '双子圣核',
    subtitle: '双菱同步镜像齐射与连体双星夹击',
    loreQuote: '「雷达回波分裂成两份，相位完全镜像。先拆掉带连线的护卫。」',
    signatureMoves: ['双菱镜像齐射', '同步预警射线', '双星连线夹击'],
    hp: 2620,
    radius: 50,
    speed: 88,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#5eead4',
    accentRgba: [0.37, 0.92, 0.83, 1.0],
    attackPattern: 'twin_seraph',
    visualShape: 'twin_seraph',
    volley: {
      attackInterval: 2.5,
      orbCount: 12,
      orbSpeed: 330,
      orbRadius: 9,
      orbDamage: 14,
      orbLife: 3.3,
      spiralStepRad: 0.42,
      beamCount: 2,
      beamTelegraphSec: 0.9,
      beamLength: 800,
      beamDamage: 21,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 525,
      phaseTempoBoost: 1.2,
    },
    shardReward: 42,
    isEndless: false,
  },
  {
    id: 'gear_emperor',
    wave: 6,
    tier: 2,
    title: '八翼星轮巨锯',
    shortName: '星轮巨锯',
    subtitle: '高速旋锯弹涡与锯齿爆楔冲锋阵',
    loreQuote: '「听见外壳共振了吗？那是工业拆解轮在全速空转。」',
    signatureMoves: ['八翼旋锯弹涡', '双轨切割激光', '爆楔自爆冲锋'],
    hp: 6550,
    radius: 58,
    speed: 86,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#fb7185',
    accentRgba: [0.98, 0.44, 0.52, 1.0],
    attackPattern: 'gear_emperor',
    visualShape: 'gear_emperor',
    volley: {
      attackInterval: 2.38,
      orbCount: 16,
      orbSpeed: 355,
      orbRadius: 9.5,
      orbDamage: 17,
      orbLife: 3.5,
      spiralStepRad: 0.28,
      beamCount: 2,
      beamTelegraphSec: 0.84,
      beamLength: 860,
      beamDamage: 25,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 550,
      phaseTempoBoost: 1.24,
    },
    shardReward: 60,
    isEndless: false,
  },
  {
    id: 'prism_serpent',
    wave: 9,
    tier: 3,
    title: '九节折光棱蛇',
    shortName: '九节棱蛇',
    subtitle: '高机动九节龙躯配螺旋星梭封锁',
    loreQuote: '「它把整条折光输能管道拼成了脊柱，转弯半径比截击艇还小。」',
    signatureMoves: ['九节高速游弋', '三向折光扫射', '涡轮星梭阵'],
    hp: 13100,
    radius: 54,
    speed: 112,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#34d399',
    accentRgba: [0.2, 0.83, 0.6, 1.0],
    attackPattern: 'prism_serpent',
    visualShape: 'prism_serpent',
    volley: {
      attackInterval: 2.24,
      orbCount: 16,
      orbSpeed: 370,
      orbRadius: 9.5,
      orbDamage: 19,
      orbLife: 3.6,
      spiralStepRad: 0.48,
      beamCount: 3,
      beamTelegraphSec: 0.8,
      beamLength: 910,
      beamDamage: 26,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 575,
      phaseTempoBoost: 1.26,
    },
    shardReward: 82,
    isEndless: false,
  },
  {
    id: 'void_tesseract',
    wave: 12,
    tier: 4,
    title: '虚空超立方',
    shortName: '虚空超立方',
    subtitle: '双重嵌套十字光束与圣盾隐翼禁卫',
    loreQuote: '「测距仪显示它在四百米外，但光学传感说它就在舱盖正前方。」',
    signatureMoves: ['四维十字光束', '十八向棱镜阵', '圣盾隐翼联防'],
    hp: 24500,
    radius: 66,
    speed: 94,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#818cf8',
    accentRgba: [0.51, 0.55, 0.97, 1.0],
    attackPattern: 'void_tesseract',
    visualShape: 'void_tesseract',
    volley: {
      attackInterval: 2.1,
      orbCount: 18,
      orbSpeed: 395,
      orbRadius: 10,
      orbDamage: 22,
      orbLife: 3.7,
      spiralStepRad: 0.39,
      beamCount: 4,
      beamTelegraphSec: 0.74,
      beamLength: 960,
      beamDamage: 30,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 595,
      phaseTempoBoost: 1.27,
    },
    shardReward: 112,
    isEndless: false,
  },
  {
    id: 'cryo_sovereign',
    wave: 6,
    tier: 2,
    title: '霜蚀六芒晶皇',
    shortName: '霜蚀晶皇',
    subtitle: '旋转寒霜射线配双层雪花晶碎环',
    loreQuote: '「舱外温差骤降 210 开尔文，冷却管结霜前必须打穿它的冰棱罩。」',
    signatureMoves: ['三轨旋转寒霜射线', '六芒晶碎双环', '圣盾重甲护域'],
    hp: 6720,
    radius: 58,
    speed: 82,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#67e8f9',
    accentRgba: [0.4, 0.91, 0.98, 1.0],
    attackPattern: 'cryo_sovereign',
    visualShape: 'cryo_sovereign',
    volley: {
      attackInterval: 2.34,
      orbCount: 12,
      orbSpeed: 345,
      orbRadius: 9.5,
      orbDamage: 17,
      orbLife: 3.6,
      spiralStepRad: 0.5236, // PI/6 snowflake symmetry
      beamCount: 3,
      beamTelegraphSec: 0.84,
      beamLength: 880,
      beamDamage: 25,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 545,
      phaseTempoBoost: 1.24,
    },
    shardReward: 64,
    isEndless: false,
  },
  {
    id: 'photon_valkyrie',
    wave: 9,
    tier: 3,
    title: '光澜翼矛女武神',
    shortName: '光澜女武神',
    subtitle: '高速侧翼突袭配纵横光矛狙击网',
    loreQuote: '「识别码属于第七护航舰队原型机，火控回路已被光潮接管。」',
    signatureMoves: ['纵横光矛走廊', '五连高速狙弹', '相移跃迁夹击'],
    hp: 13650,
    radius: 56,
    speed: 118,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#f472b6',
    accentRgba: [0.96, 0.45, 0.71, 1.0],
    attackPattern: 'photon_valkyrie',
    visualShape: 'photon_valkyrie',
    volley: {
      attackInterval: 2.16,
      orbCount: 16,
      orbSpeed: 378,
      orbRadius: 9.5,
      orbDamage: 19,
      orbLife: 3.5,
      spiralStepRad: 0.36,
      beamCount: 4,
      beamTelegraphSec: 0.76,
      beamLength: 940,
      beamDamage: 27,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 600,
      phaseTempoBoost: 1.27,
    },
    shardReward: 88,
    isEndless: false,
  },
  {
    id: 'omega_throne',
    wave: 12,
    tier: 4,
    title: '十二环棱镜神座',
    shortName: '棱镜神座',
    subtitle: '六轨光牢封锁与引力信标联合作战',
    loreQuote: '「十二道同心环同时起振。别让锚核和聚能信标撑到读秒结束。」',
    signatureMoves: ['六轨十二环光牢', '逆向双旋弹幕', '锚核信标联合阵'],
    hp: 26000,
    radius: 70,
    speed: 94,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#fde047',
    accentRgba: [0.99, 0.88, 0.28, 1.0],
    attackPattern: 'omega_throne',
    visualShape: 'omega_throne',
    volley: {
      attackInterval: 2.02,
      orbCount: 18,
      orbSpeed: 400,
      orbRadius: 10,
      orbDamage: 23,
      orbLife: 3.8,
      spiralStepRad: 0.2618, // PI/12 twelve-ring symmetry
      beamCount: 6,
      beamTelegraphSec: 0.72,
      beamLength: 1000,
      beamDamage: 31,
      sniperSalvoCount: 6,
      sniperBoltSpeed: 615,
      phaseTempoBoost: 1.28,
    },
    shardReward: 126,
    isEndless: false,
  },
];

// Keep CAMPAIGN_BOSSES exported for compatibility
export const CAMPAIGN_BOSSES: readonly BossDef[] = ALL_BOSS_TEMPLATES.slice(0, 5);

const BOSS_BY_ID: Record<string, BossDef> = Object.fromEntries(
  ALL_BOSS_TEMPLATES.map((b) => [b.id, b]),
);

// Tier-appropriate dynamic boss pools for Campaign Waves 3 / 6 / 9 / 12 / 15 (12 total Bosses)
const TIER_BOSS_POOLS: readonly (readonly string[])[] = [
  ['boss_w3_prism', 'twin_seraph'], // Wave 3
  ['boss_w6_bulwark', 'gear_emperor', 'cryo_sovereign'], // Wave 6
  ['boss_w9_fission', 'prism_serpent', 'photon_valkyrie'], // Wave 9
  ['boss_w12_singularity', 'void_tesseract', 'omega_throne'], // Wave 12
  ['boss_w15_abyss'], // Wave 15 Finale
];

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function toRoman(n: number): string {
  if (n >= 1 && n <= ROMAN_NUMERALS.length) {
    return ROMAN_NUMERALS[n - 1];
  }
  return String(n);
}

function hashSeed(seed: number, salt: number): number {
  let h = (seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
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

export function getBossDefForWave(waveNumber: number, runSeed = 0): BossDef | null {
  const w = Math.floor(waveNumber);
  if (!isBossWave(w)) return null;

  const bossIndex = Math.floor(w / BOSS_WAVE_INTERVAL) - 1;
  if (bossIndex < TIER_BOSS_POOLS.length) {
    const pool = TIER_BOSS_POOLS[bossIndex];
    const pickIdx = pool.length === 1 ? 0 : hashSeed(runSeed, w * 31 + bossIndex) % pool.length;
    const base = BOSS_BY_ID[pool[pickIdx]] ?? ALL_BOSS_TEMPLATES[0];
    return {
      ...base,
      wave: w,
    };
  }

  // Wave 18+ Endless: draw varied Bosses across the full 12-Boss pool (no back-to-back repeat)
  const extra = bossIndex - (TIER_BOSS_POOLS.length - 1); // 1 for Wave 18, 2 for Wave 21...
  const totalTemplates = ALL_BOSS_TEMPLATES.length;
  const startOffset = hashSeed(runSeed, 7919) % totalTemplates;
  // Coprime stride (5 is coprime to 12) guarantees all 12 bosses appear before cycling
  const templateIdx = (startOffset + (extra - 1) * 5) % totalTemplates;
  const template = ALL_BOSS_TEMPLATES[templateIdx];
  const cycle = Math.floor((extra - 1) / totalTemplates) + 2;
  const lastCampaign = BOSS_BY_ID['boss_w15_abyss'];
  const baseVolley = template.volley;

  return {
    id: `boss_w${w}_${template.id}_${extra}`,
    wave: w,
    tier: TIER_BOSS_POOLS.length + extra,
    title: `${template.shortName} ${toRoman(cycle)}（圣渊重构）`,
    shortName: `${template.shortName} ${toRoman(cycle)}`,
    subtitle: `无尽第 ${w} 波强化构型，${template.subtitle}`,
    loreQuote: template.loreQuote,
    signatureMoves: template.signatureMoves,
    hp: Math.round(lastCampaign.hp * Math.pow(1.52, extra)),
    radius: Math.min(84, template.radius + Math.min(18, extra * 3)),
    speed: Math.min(144, template.speed + extra * 5),
    shieldSegments: Math.min(16, lastCampaign.shieldSegments + Math.floor(extra * 0.8)),
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: template.accentColor,
    accentRgba: template.accentRgba,
    attackPattern: template.attackPattern,
    visualShape: template.visualShape,
    volley: {
      attackInterval: Math.max(1.45, Number((baseVolley.attackInterval - extra * 0.08).toFixed(2))),
      orbCount: Math.min(28, baseVolley.orbCount + extra * 2),
      orbSpeed: Math.min(475, baseVolley.orbSpeed + extra * 14),
      orbRadius: baseVolley.orbRadius,
      orbDamage: Math.round(baseVolley.orbDamage + extra * 3),
      orbLife: baseVolley.orbLife,
      spiralStepRad: baseVolley.spiralStepRad,
      beamCount: Math.min(8, Math.max(2, baseVolley.beamCount + Math.floor((extra + 1) * 0.5))),
      beamTelegraphSec: Math.max(0.58, Number((baseVolley.beamTelegraphSec - extra * 0.03).toFixed(2))),
      beamLength: Math.min(1150, baseVolley.beamLength + extra * 25),
      beamDamage: Math.round(baseVolley.beamDamage + extra * 4),
      sniperSalvoCount: Math.min(7, baseVolley.sniperSalvoCount + Math.floor((extra + 1) * 0.5)),
      sniperBoltSpeed: Math.min(680, baseVolley.sniperBoltSpeed + extra * 16),
      phaseTempoBoost: Math.min(1.46, Number((baseVolley.phaseTempoBoost + extra * 0.03).toFixed(2))),
    },
    shardReward: lastCampaign.shardReward + extra * 48,
    isEndless: true,
  };
}

export function getWaveConfig(waveNumber: number, runSeed = 0): WaveConfig {
  const wave = Math.max(1, Math.floor(waveNumber));
  const boss = getBossDefForWave(wave, runSeed);
  const bossWave = boss !== null;
  const chapterIndex = Math.floor((wave - 1) / BOSS_WAVE_INTERVAL);
  const chapterName =
    chapterIndex < CHAPTER_NAMES.length
      ? CHAPTER_NAMES[chapterIndex]
      : `无尽深空 ${chapterIndex - CHAPTER_NAMES.length + 1}`;

  // Tight, high-tempo wave cadence (20~32s max, 11~17s fast-clear floor)
  const wIdx = wave - 1;
  const endlessExtra = Math.max(0, wave - CAMPAIGN_FINAL_WAVE);

  const durationSec = bossWave
    ? 0
    : Math.min(32, Math.round(20 + Math.pow(wIdx, 0.82) * 1.55));
  const minDurationSec = bossWave
    ? 0
    : Math.min(17, Math.round(11 + Math.pow(wIdx, 0.82) * 0.75));
  const killTarget = bossWave
    ? 0
    : Math.round(180 + wIdx * 135 + Math.pow(wIdx, 1.48) * 32);

  const targetCount = Math.min(
    16500,
    Math.round(520 + wIdx * 390 + Math.pow(wIdx, 1.82) * 32 + endlessExtra * 660),
  );
  const spawnPerSec = Math.min(
    1150,
    Math.round(82 + wIdx * 28 + Math.pow(wIdx, 1.42) * 4.6 + endlessExtra * 24),
  );
  const wallInterval = Math.max(2.8, Number((5.8 - wIdx * 0.16 - endlessExtra * 0.08).toFixed(2)));
  const wallCount = Math.min(1350, Math.round(115 + wIdx * 38 + endlessExtra * 55));

  // Steep exponential HP scaling matching Relic/Synergy/Evolution power curve:
  // W1: 25 (survives 2+ shots from base PRISM-01), W3: ~2.5x, W6: ~6.9x, W9: ~15.7x, W12: ~32.8x, W15: 65x, Endless: x1.25/wave
  const campaignFinalHp = 25 * (1 + 0.42 * (CAMPAIGN_FINAL_WAVE - 1)) * Math.pow(1.174, CAMPAIGN_FINAL_WAVE - 1);
  const enemyHp =
    wave <= CAMPAIGN_FINAL_WAVE
      ? Math.round(25 * (1 + 0.42 * wIdx) * Math.pow(1.174, wIdx))
      : Math.round(campaignFinalHp * Math.pow(1.25, endlessExtra));
  const enemySpeed = Math.min(255, Math.round(112 + wIdx * 5.8 + endlessExtra * 1.2));

  // Progressive specialty enemy mix (sum stays <= 0.79 normal / <= 0.95 under eliteSwarm x1.25):
  // Wave 1: Dart Strikers (fast) + Prism Snipers + Pulse Vortexes pressuring right away
  // Wave 2: Hex Bastions (heavy) + Aegis Pentagons + Splitters + Stealth Kites
  // Wave 3: Saw Chargers + Prism Minelayers + Twin Orbits
  // Wave 4: Spiral Crosses + Phase Blinkers
  // Wave 5+: Grav Anchors + Nova Beacons + Octo Hives
  const fastChance = Math.max(
    0.095,
    Math.min(0.15, Number((0.15 - Math.max(0, wIdx - 2) * 0.0045).toFixed(3))),
  );
  const sniperChance = Math.min(0.062, Number((0.052 + wIdx * 0.0012).toFixed(3)));
  const pulseChance = Math.min(0.056, Number((0.042 + wIdx * 0.0015).toFixed(3)));
  const heavyChance =
    wave < 2 ? 0 : Math.min(0.072, Number((0.052 + (wave - 2) * 0.002).toFixed(3)));
  const splitterChance =
    wave < 2 ? 0 : Math.min(0.062, Number((0.044 + (wave - 2) * 0.0018).toFixed(3)));

  const stealthKiteChance =
    wave < 2 ? 0 : Math.min(0.052, Number((0.036 + (wave - 2) * 0.0016).toFixed(3)));
  const aegisPentagonChance =
    wave < 2 ? 0 : Math.min(0.048, Number((0.032 + (wave - 2) * 0.0016).toFixed(3)));
  const sawChargerChance =
    wave < 3 ? 0 : Math.min(0.048, Number((0.032 + (wave - 3) * 0.0016).toFixed(3)));
  const minelayerChance =
    wave < 3 ? 0 : Math.min(0.044, Number((0.028 + (wave - 3) * 0.0016).toFixed(3)));
  const twinOrbitChance =
    wave < 3 ? 0 : Math.min(0.04, Number((0.024 + (wave - 3) * 0.0016).toFixed(3)));
  const spiralCrossChance =
    wave < 4 ? 0 : Math.min(0.048, Number((0.03 + (wave - 4) * 0.0018).toFixed(3)));
  const phaseBlinkerChance =
    wave < 4 ? 0 : Math.min(0.046, Number((0.028 + (wave - 4) * 0.0018).toFixed(3)));
  const gravAnchorChance =
    wave < 5 ? 0 : Math.min(0.038, Number((0.024 + (wave - 5) * 0.0014).toFixed(3)));
  const novaBeaconChance =
    wave < 5 ? 0 : Math.min(0.038, Number((0.024 + (wave - 5) * 0.0014).toFixed(3)));
  const octoHiveChance =
    wave < 5 ? 0 : Math.min(0.034, Number((0.02 + (wave - 5) * 0.0014).toFixed(3)));

  return {
    wave,
    chapterIndex,
    chapterName,
    label: `第 ${wave} 波 ${chapterName}`,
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
    stealthKiteChance,
    aegisPentagonChance,
    spiralCrossChance,
    octoHiveChance,
    sawChargerChance,
    twinOrbitChance,
    minelayerChance,
    phaseBlinkerChance,
    gravAnchorChance,
    novaBeaconChance,
    boss,
  };
}
