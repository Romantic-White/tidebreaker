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
    signatureMoves: ['十向折射扇弹', '双联狙击点射', '锋刃突刺群'],
    hp: 1500,
    radius: 48,
    speed: 74,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#ff4791',
    accentRgba: [1.0, 0.28, 0.57, 1.0],
    attackPattern: 'prism_volley',
    visualShape: 'hex_core',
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
    title: '六维壁垒矩阵',
    shortName: '六维矩阵',
    subtitle: '六面旋转盾墙配交错折光射线',
    loreQuote: '「检测到 14 号船坞失联的工程盾阵，它现在冲我们飞过来了。」',
    signatureMoves: ['六面旋转护盾', '双轨交错激光', '重甲壁垒方阵'],
    hp: 3600,
    radius: 56,
    speed: 68,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#ff8a3d',
    accentRgba: [1.0, 0.54, 0.24, 1.0],
    attackPattern: 'hex_bulwark',
    visualShape: 'hex_bulwark',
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
    title: '辉光裂变星核',
    shortName: '辉光星核',
    subtitle: '三轨狙击交叉网与裂变母晶投送',
    loreQuote: '「每砸碎它一块外壳，读数就翻一倍。别让碎片落地。」',
    signatureMoves: ['三轨交叉射线', '四连高速狙弹', '裂变母晶群'],
    hp: 7200,
    radius: 60,
    speed: 82,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#c85bff',
    accentRgba: [0.78, 0.36, 1.0, 1.0],
    attackPattern: 'fission_nova',
    visualShape: 'fission_core',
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
    title: '奇点引力漩涡',
    shortName: '奇点漩涡',
    subtitle: '双旋引力弹涡配四象限坍缩脉冲',
    loreQuote: '「姿态推进器已超载 140%，这东西的重力井在把整个航道往里扯。」',
    signatureMoves: ['四向坍缩激光', '双旋引力弹幕', '脉动环护卫潮'],
    hp: 13200,
    radius: 66,
    speed: 88,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    attackPattern: 'singularity_pulse',
    visualShape: 'singularity_vortex',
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
    title: '棱镜圣渊帝核',
    shortName: '棱镜圣渊',
    subtitle: '六轨圣渊天灾射线与全频混编狂潮',
    loreQuote: '「所有旧日信号都在同一频段沉默了。前方是光潮的源头。」',
    signatureMoves: ['六轨天灾扫射', '十八向全频弹海', '全系精英禁卫'],
    hp: 23500,
    radius: 74,
    speed: 94,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#ffd166',
    accentRgba: [1.0, 0.82, 0.4, 1.0],
    attackPattern: 'abyss_cataclysm',
    visualShape: 'abyss_emperor',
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
    hp: 1580,
    radius: 50,
    speed: 80,
    shieldSegments: 4,
    phaseThresholds: [0.5],
    accentColor: '#5eead4',
    accentRgba: [0.37, 0.92, 0.83, 1.0],
    attackPattern: 'twin_seraph',
    visualShape: 'twin_seraph',
    volley: {
      attackInterval: 2.95,
      orbCount: 10,
      orbSpeed: 305,
      orbRadius: 9,
      orbDamage: 12,
      orbLife: 3.2,
      spiralStepRad: 0.42,
      beamCount: 2,
      beamTelegraphSec: 0.94,
      beamLength: 780,
      beamDamage: 18,
      sniperSalvoCount: 2,
      sniperBoltSpeed: 495,
      phaseTempoBoost: 1.18,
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
    hp: 3850,
    radius: 58,
    speed: 78,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#fb7185',
    accentRgba: [0.98, 0.44, 0.52, 1.0],
    attackPattern: 'gear_emperor',
    visualShape: 'gear_emperor',
    volley: {
      attackInterval: 2.8,
      orbCount: 14,
      orbSpeed: 325,
      orbRadius: 9.5,
      orbDamage: 14,
      orbLife: 3.4,
      spiralStepRad: 0.28,
      beamCount: 2,
      beamTelegraphSec: 0.88,
      beamLength: 840,
      beamDamage: 21,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 520,
      phaseTempoBoost: 1.22,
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
    hp: 7500,
    radius: 54,
    speed: 102,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#34d399',
    accentRgba: [0.2, 0.83, 0.6, 1.0],
    attackPattern: 'prism_serpent',
    visualShape: 'prism_serpent',
    volley: {
      attackInterval: 2.65,
      orbCount: 14,
      orbSpeed: 340,
      orbRadius: 9.5,
      orbDamage: 16,
      orbLife: 3.5,
      spiralStepRad: 0.48,
      beamCount: 3,
      beamTelegraphSec: 0.84,
      beamLength: 890,
      beamDamage: 22,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 540,
      phaseTempoBoost: 1.24,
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
    signatureMoves: ['四维十字光束', '十六向棱镜阵', '圣盾隐翼联防'],
    hp: 13800,
    radius: 66,
    speed: 86,
    shieldSegments: 10,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#818cf8',
    accentRgba: [0.51, 0.55, 0.97, 1.0],
    attackPattern: 'void_tesseract',
    visualShape: 'void_tesseract',
    volley: {
      attackInterval: 2.48,
      orbCount: 16,
      orbSpeed: 360,
      orbRadius: 10,
      orbDamage: 18,
      orbLife: 3.6,
      spiralStepRad: 0.39,
      beamCount: 4,
      beamTelegraphSec: 0.78,
      beamLength: 940,
      beamDamage: 25,
      sniperSalvoCount: 4,
      sniperBoltSpeed: 560,
      phaseTempoBoost: 1.25,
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
    hp: 3950,
    radius: 58,
    speed: 74,
    shieldSegments: 6,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#67e8f9',
    accentRgba: [0.4, 0.91, 0.98, 1.0],
    attackPattern: 'cryo_sovereign',
    visualShape: 'cryo_sovereign',
    volley: {
      attackInterval: 2.75,
      orbCount: 12,
      orbSpeed: 315,
      orbRadius: 9.5,
      orbDamage: 14,
      orbLife: 3.5,
      spiralStepRad: 0.5236, // PI/6 snowflake symmetry
      beamCount: 3,
      beamTelegraphSec: 0.88,
      beamLength: 860,
      beamDamage: 21,
      sniperSalvoCount: 3,
      sniperBoltSpeed: 515,
      phaseTempoBoost: 1.22,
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
    hp: 7800,
    radius: 56,
    speed: 108,
    shieldSegments: 8,
    phaseThresholds: [0.66, 0.33],
    accentColor: '#f472b6',
    accentRgba: [0.96, 0.45, 0.71, 1.0],
    attackPattern: 'photon_valkyrie',
    visualShape: 'photon_valkyrie',
    volley: {
      attackInterval: 2.55,
      orbCount: 14,
      orbSpeed: 345,
      orbRadius: 9.5,
      orbDamage: 16,
      orbLife: 3.4,
      spiralStepRad: 0.36,
      beamCount: 4,
      beamTelegraphSec: 0.8,
      beamLength: 920,
      beamDamage: 23,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 565,
      phaseTempoBoost: 1.25,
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
    hp: 14600,
    radius: 70,
    speed: 86,
    shieldSegments: 12,
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: '#fde047',
    accentRgba: [0.99, 0.88, 0.28, 1.0],
    attackPattern: 'omega_throne',
    visualShape: 'omega_throne',
    volley: {
      attackInterval: 2.4,
      orbCount: 16,
      orbSpeed: 365,
      orbRadius: 10,
      orbDamage: 19,
      orbLife: 3.7,
      spiralStepRad: 0.2618, // PI/12 twelve-ring symmetry
      beamCount: 6,
      beamTelegraphSec: 0.76,
      beamLength: 980,
      beamDamage: 26,
      sniperSalvoCount: 5,
      sniperBoltSpeed: 580,
      phaseTempoBoost: 1.26,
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
    hp: Math.round(lastCampaign.hp * Math.pow(1.44, extra)),
    radius: Math.min(84, template.radius + Math.min(18, extra * 3)),
    speed: Math.min(134, template.speed + extra * 5),
    shieldSegments: Math.min(16, lastCampaign.shieldSegments + Math.floor(extra * 0.8)),
    phaseThresholds: [0.75, 0.5, 0.25],
    accentColor: template.accentColor,
    accentRgba: template.accentRgba,
    attackPattern: template.attackPattern,
    visualShape: template.visualShape,
    volley: {
      attackInterval: Math.max(1.62, Number((baseVolley.attackInterval - extra * 0.09).toFixed(2))),
      orbCount: Math.min(26, baseVolley.orbCount + extra * 2),
      orbSpeed: Math.min(445, baseVolley.orbSpeed + extra * 14),
      orbRadius: baseVolley.orbRadius,
      orbDamage: Math.round(baseVolley.orbDamage + extra * 3),
      orbLife: baseVolley.orbLife,
      spiralStepRad: baseVolley.spiralStepRad,
      beamCount: Math.min(8, Math.max(2, baseVolley.beamCount + Math.floor((extra + 1) * 0.5))),
      beamTelegraphSec: Math.max(0.62, Number((baseVolley.beamTelegraphSec - extra * 0.03).toFixed(2))),
      beamLength: Math.min(1120, baseVolley.beamLength + extra * 25),
      beamDamage: Math.round(baseVolley.beamDamage + extra * 4),
      sniperSalvoCount: Math.min(7, baseVolley.sniperSalvoCount + Math.floor((extra + 1) * 0.5)),
      sniperBoltSpeed: Math.min(645, baseVolley.sniperBoltSpeed + extra * 16),
      phaseTempoBoost: Math.min(1.42, Number((baseVolley.phaseTempoBoost + extra * 0.03).toFixed(2))),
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

  // Smooth progressive scaling across Campaign Waves 1..15 and Endless Waves 16+
  const wIdx = wave - 1;
  const endlessExtra = Math.max(0, wave - CAMPAIGN_FINAL_WAVE);

  const durationSec = bossWave ? 0 : Math.min(52, 38 + Math.floor(wIdx * 1.2));
  const minDurationSec = bossWave ? 0 : Math.min(38, 26 + Math.floor(wIdx * 2.3));
  const killTarget = bossWave
    ? 0
    : Math.round(440 + wIdx * 300 + Math.pow(wIdx, 1.48) * 42);

  const targetCount = Math.min(
    16500,
    Math.round(480 + wIdx * 370 + Math.pow(wIdx, 1.82) * 30 + endlessExtra * 640),
  );
  const spawnPerSec = Math.min(
    1050,
    Math.round(74 + wIdx * 25 + Math.pow(wIdx, 1.42) * 4.4 + endlessExtra * 38),
  );
  const wallInterval = Math.max(3.2, Number((7.4 - wIdx * 0.19 - endlessExtra * 0.08).toFixed(2)));
  const wallCount = Math.min(1300, Math.round(105 + wIdx * 35 + endlessExtra * 55));

  // Smooth approachable start (Wave 1-2) -> steady escalation -> endless ramp
  const enemyHp =
    wave <= CAMPAIGN_FINAL_WAVE
      ? Math.round(13 + wIdx * 4.1 + Math.pow(wIdx, 1.62) * 0.52)
      : Math.round(90 * Math.pow(1.16, endlessExtra));
  const enemySpeed = Math.min(210, Math.round(100 + wIdx * 3.9 + endlessExtra * 3));

  // Core 6 enemies (normalized cleanly so standard swarm always stays healthy)
  const heavyChance = Math.min(0.11, Number((0.045 + wIdx * 0.0045).toFixed(3)));
  const fastChance = Math.min(0.15, Number((0.1 + wIdx * 0.004).toFixed(3)));
  const sniperChance =
    wave <= 1 ? 0.02 : Math.min(0.08, Number((0.028 + (wIdx - 1) * 0.004).toFixed(3)));
  const splitterChance = Math.min(0.095, Number((0.042 + wIdx * 0.0038).toFixed(3)));
  const pulseChance = wave <= 1 ? 0.015 : Math.min(0.08, Number((0.022 + wIdx * 0.0038).toFixed(3)));

  // Smooth progressive unlocking of geometric enemy shapes
  const stealthKiteChance =
    wave < 3 ? 0 : Math.min(0.075, Number((0.032 + (wave - 3) * 0.0045).toFixed(3)));
  const sawChargerChance =
    wave < 3 ? 0 : Math.min(0.07, Number((0.028 + (wave - 3) * 0.004).toFixed(3)));
  const aegisPentagonChance =
    wave < 4 ? 0 : Math.min(0.06, Number((0.024 + (wave - 4) * 0.0035).toFixed(3)));
  const spiralCrossChance =
    wave < 5 ? 0 : Math.min(0.065, Number((0.026 + (wave - 5) * 0.004).toFixed(3)));
  const twinOrbitChance =
    wave < 6 ? 0 : Math.min(0.048, Number((0.02 + (wave - 6) * 0.003).toFixed(3)));
  const octoHiveChance =
    wave < 7 ? 0 : Math.min(0.042, Number((0.016 + (wave - 7) * 0.0026).toFixed(3)));

  // Wave 4..7+ tactical units
  const minelayerChance =
    wave < 4 ? 0 : Math.min(0.052, Number((0.022 + (wave - 4) * 0.0032).toFixed(3)));
  const phaseBlinkerChance =
    wave < 5 ? 0 : Math.min(0.054, Number((0.022 + (wave - 5) * 0.0034).toFixed(3)));
  const gravAnchorChance =
    wave < 6 ? 0 : Math.min(0.044, Number((0.018 + (wave - 6) * 0.0028).toFixed(3)));
  const novaBeaconChance =
    wave < 7 ? 0 : Math.min(0.044, Number((0.018 + (wave - 7) * 0.0028).toFixed(3)));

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
