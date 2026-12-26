/**
 * Challenge Protocols (极限挑战协议), Wave Anomalies (战场异象事件),
 * and Unlockable Interceptor Hulls (4 款战舰机体) for 《棱镜狂潮 · Prism Surge》.
 *
 * Pure data + deterministic helpers + localStorage persistence.
 */

export type ChallengeId =
  | 'doubleSwarm'
  | 'glassCannon'
  | 'bulletStorm'
  | 'bossRush'
  | 'anomalySurge'
  | 'hyperTempo';

export type DifficultyTierKey = 'normal' | 'high' | 'extreme' | 'inferno';
export type DifficultyTierLabel = '常规' | '高危' | '绝境' | '超维炼狱';

export interface ChallengeProtocolDef {
  readonly id: ChallengeId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  /** Additive shard reward multiplier bonus (e.g. 0.35 => +35% 潮晶收益). */
  readonly shardBonus: number;
  readonly badgeText: string;
  /** Rich-text summary using `[关键词]` and `{数值}` markup. */
  readonly summary: string;
  /** Detailed rich-text effect bullets. */
  readonly effectLines: readonly string[];
  readonly flavor: string;
}

export interface ChallengeModifiers {
  readonly spawnRateMult: number;
  readonly densityMult: number;
  readonly playerHpMult: number;
  readonly playerDamageMult: number;
  readonly playerCritDamageBonus: number;
  readonly enemyBulletSpeedMult: number;
  readonly enemyBulletDensityMult: number;
  readonly grazeChargeMult: number;
  readonly bossEveryNWaves: number;
  readonly bossExtraShields: number;
  readonly bossShardDropMult: number;
  readonly tempoMult: number;
  readonly alwaysAnomaly: boolean;
  readonly anomalyRewardMult: number;
  readonly shardBonusMult: number;
  readonly activeCount: number;
  readonly difficultyTierKey: DifficultyTierKey;
  readonly difficultyTierLabel: DifficultyTierLabel;
}

export const CHALLENGE_PROTOCOLS: readonly ChallengeProtocolDef[] = [
  {
    id: 'doubleSwarm',
    name: '双倍狂潮',
    enName: 'DOUBLE SWARM',
    glyph: '❖',
    accentColor: '#ff5d8f',
    shardBonus: 0.2,
    badgeText: '潮晶 +20%',
    summary: '敌群密度 {+55%}，刷新加速 {+30%}，[潮晶] 收益 {+20%}',
    effectLines: [
      '战区敌群目标密度提升 {+55%}，刷怪速率提升 {+30%}',
      '高密度敌潮更易触发 [连锁] 与范围清场，[潮晶] 结算 {+20%}',
    ],
    flavor: '全频警报拉满，几何敌潮如海啸般涌入视界。',
  },
  {
    id: 'glassCannon',
    name: '脆壳超载',
    enName: 'GLASS CANNON',
    glyph: '⚡',
    accentColor: '#ff9642',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '[生命上限] {-40%}，[全伤害] 与 [暴击伤害] {+45%}，[潮晶] 收益 {+25%}',
    effectLines: [
      '卸载冗余护板：[生命上限] 降至 {60%}',
      '极限武器解限：[全伤害] 与 [暴击伤害] 同步 {+45%}，[潮晶] {+25%}',
    ],
    flavor: '以刀尖起舞换取毁灭级火力，容错压缩到极致。',
  },
  {
    id: 'bulletStorm',
    name: '弹幕炼狱',
    enName: 'BULLET STORM',
    glyph: '✦',
    accentColor: '#c85bff',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '敌弹速度 {+22%}、密度 {+35%}，擦弹与击破弹幕充能 {×1.8}，[潮晶] 收益 {+25%}',
    effectLines: [
      '敌方弹幕飞行速度 {+22%}、齐射密度 {+35%}',
      '贴身擦弹与击破弹幕获得 {×1.8} [过载] 充能，[潮晶] {+25%}',
    ],
    flavor: '弹雨织成光网，唯有精准走位与高频过载方能破局。',
  },
  {
    id: 'bossRush',
    name: '首领连战',
    enName: 'BOSS RUSH',
    glyph: '♛',
    accentColor: '#ffd166',
    shardBonus: 0.35,
    badgeText: '潮晶 +35%',
    summary: '每 {2} 波降临首领且 [护盾] {+1} 段，首领 [潮晶] 掉落 {×1.5}，总收益 {+35%}',
    effectLines: [
      '首领降临周期缩短至每 {2} 波一次，额外附加 {+1} 段 [护盾]',
      '击破首领掉落 [潮晶] 提升 {×1.5}，整局 [潮晶] 结算 {+35%}',
    ],
    flavor: '巨核领主接踵而至，专为猎杀巨构而设的巅峰协议。',
  },
  {
    id: 'anomalySurge',
    name: '异象频发',
    enName: 'ANOMALY SURGE',
    glyph: '◎',
    accentColor: '#38e8ff',
    shardBonus: 0.2,
    badgeText: '潮晶 +20%',
    summary: '每波必触发随机战场异象，异象奖励 {+30%}，[潮晶] 收益 {+20%}',
    effectLines: [
      '每波开场必定激活 1 项随机战场异象，战局瞬息万变',
      '异象额外掉落与增益奖励 {+30%}，[潮晶] 结算 {+20%}',
    ],
    flavor: '空间折射率失控，磁暴、引力与秘宝巨晶轮番降临。',
  },
  {
    id: 'hyperTempo',
    name: '极速坍缩',
    enName: 'HYPER TEMPO',
    glyph: '»',
    accentColor: '#36f2b4',
    shardBonus: 0.2,
    badgeText: '潮晶 +20%',
    summary: '敌我 [移速] 与攻速同步 {+25%}，超高速节奏，[潮晶] 收益 {+20%}',
    effectLines: [
      '全域时间流速加速：敌我 [移速] 与 [射速] 同步 {+25%}',
      '肾上腺素狂飙的超频节奏，[潮晶] 结算 {+20%}',
    ],
    flavor: '时空压缩至临界点，一切交火在电光火石间决出胜负。',
  },
];

export const ALL_CHALLENGE_IDS: readonly ChallengeId[] = CHALLENGE_PROTOCOLS.map((p) => p.id);

export const CHALLENGE_PROTOCOL_MAP: Record<ChallengeId, ChallengeProtocolDef> =
  Object.fromEntries(CHALLENGE_PROTOCOLS.map((p) => [p.id, p])) as Record<
    ChallengeId,
    ChallengeProtocolDef
  >;

const VALID_CHALLENGE_SET = new Set<string>(ALL_CHALLENGE_IDS);

export function isChallengeId(value: unknown): value is ChallengeId {
  return typeof value === 'string' && VALID_CHALLENGE_SET.has(value);
}

export function computeChallengeModifiers(
  activeIds: readonly ChallengeId[],
): ChallengeModifiers {
  const unique = new Set<ChallengeId>();
  for (const id of activeIds) {
    if (isChallengeId(id)) {
      unique.add(id);
    }
  }

  let spawnRateMult = 1;
  let densityMult = 1;
  let playerHpMult = 1;
  let playerDamageMult = 1;
  let playerCritDamageBonus = 0;
  let enemyBulletSpeedMult = 1;
  let enemyBulletDensityMult = 1;
  let grazeChargeMult = 1;
  let bossEveryNWaves = 3;
  let bossExtraShields = 0;
  let bossShardDropMult = 1;
  let tempoMult = 1;
  let alwaysAnomaly = false;
  let anomalyRewardMult = 1;
  let shardBonusSum = 0;

  if (unique.has('doubleSwarm')) {
    densityMult = 1.55;
    spawnRateMult = 1.3;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.doubleSwarm.shardBonus;
  }
  if (unique.has('glassCannon')) {
    playerHpMult = 0.6;
    playerDamageMult = 1.45;
    playerCritDamageBonus = 0.45;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.glassCannon.shardBonus;
  }
  if (unique.has('bulletStorm')) {
    enemyBulletSpeedMult = 1.22;
    enemyBulletDensityMult = 1.35;
    grazeChargeMult = 1.8;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.bulletStorm.shardBonus;
  }
  if (unique.has('bossRush')) {
    bossEveryNWaves = 2;
    bossExtraShields = 1;
    bossShardDropMult = 1.5;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.bossRush.shardBonus;
  }
  if (unique.has('anomalySurge')) {
    alwaysAnomaly = true;
    anomalyRewardMult = 1.3;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.anomalySurge.shardBonus;
  }
  if (unique.has('hyperTempo')) {
    tempoMult = 1.25;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.hyperTempo.shardBonus;
  }

  const activeCount = unique.size;
  let difficultyTierKey: DifficultyTierKey = 'normal';
  let difficultyTierLabel: DifficultyTierLabel = '常规';

  if (activeCount >= 5) {
    difficultyTierKey = 'inferno';
    difficultyTierLabel = '超维炼狱';
  } else if (activeCount >= 3) {
    difficultyTierKey = 'extreme';
    difficultyTierLabel = '绝境';
  } else if (activeCount >= 1) {
    difficultyTierKey = 'high';
    difficultyTierLabel = '高危';
  }

  return {
    spawnRateMult,
    densityMult,
    playerHpMult,
    playerDamageMult,
    playerCritDamageBonus,
    enemyBulletSpeedMult,
    enemyBulletDensityMult,
    grazeChargeMult,
    bossEveryNWaves,
    bossExtraShields,
    bossShardDropMult,
    tempoMult,
    alwaysAnomaly,
    anomalyRewardMult,
    shardBonusMult: Number((1 + shardBonusSum).toFixed(2)),
    activeCount,
    difficultyTierKey,
    difficultyTierLabel,
  };
}

/* ==================== Wave Anomalies (战场异象事件) ==================== */

export type AnomalyId =
  | 'magStorm'
  | 'gravWarp'
  | 'prismRefract'
  | 'treasureCrystal'
  | 'hyperRush';

export interface WaveAnomalyEffects {
  readonly overdriveChargeMult: number;
  readonly arcChainBonus: number;
  readonly rippleFreqMult: number;
  readonly pullRadiusMult: number;
  readonly aoeRadiusMult: number;
  readonly splitProjectileBonus: number;
  readonly critNovaBonusChance: number;
  readonly spawnTreasureCrystal: boolean;
  readonly crystalShardReward: number;
  readonly crystalXpBurstMult: number;
  readonly waveTempoMult: number;
  readonly playerTempoMult: number;
}

export interface WaveAnomalyDef {
  readonly id: AnomalyId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly accentRgba: readonly [number, number, number, number];
  readonly bannerTitle: string;
  /** Rich-text description using `[关键词]` and `{数值}` markup. */
  readonly summary: string;
  /** Plain-text description suitable for in-game HUD banners. */
  readonly plainSummary: string;
  readonly effects: WaveAnomalyEffects;
}

const DEFAULT_ANOMALY_EFFECTS: WaveAnomalyEffects = {
  overdriveChargeMult: 1,
  arcChainBonus: 0,
  rippleFreqMult: 1,
  pullRadiusMult: 1,
  aoeRadiusMult: 1,
  splitProjectileBonus: 0,
  critNovaBonusChance: 0,
  spawnTreasureCrystal: false,
  crystalShardReward: 0,
  crystalXpBurstMult: 1,
  waveTempoMult: 1,
  playerTempoMult: 1,
};

export const WAVE_ANOMALIES: readonly WaveAnomalyDef[] = [
  {
    id: 'magStorm',
    name: '磁暴过载',
    enName: 'MAG-STORM OVERDRIVE',
    glyph: '⚡',
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    bannerTitle: '战场异象 · 磁暴过载',
    summary: '[过载] 充能速率 {×1.8}，[电弧] [连锁] 弹跳额外 {+2}',
    plainSummary: '过载充能速率 ×1.8 · 电弧链跳额外 +2',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      overdriveChargeMult: 1.8,
      arcChainBonus: 2,
    },
  },
  {
    id: 'gravWarp',
    name: '引力畸变',
    enName: 'GRAVITY WARP',
    glyph: '◎',
    accentColor: '#b96bff',
    accentRgba: [0.73, 0.42, 1.0, 1.0],
    bannerTitle: '战场异象 · 引力畸变',
    summary: '空间涟漪频发，[引力] 聚怪牵引与 [爆破] [范围] {+30%}',
    plainSummary: '空间涟漪频发 · 聚怪牵引与范围爆炸半径 +30%',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      rippleFreqMult: 1.85,
      pullRadiusMult: 1.3,
      aoeRadiusMult: 1.3,
    },
  },
  {
    id: 'prismRefract',
    name: '棱镜折光',
    enName: 'PRISM REFRACTION',
    glyph: '◈',
    accentColor: '#ff52c8',
    accentRgba: [1.0, 0.32, 0.78, 1.0],
    bannerTitle: '战场异象 · 棱镜折光',
    summary: '玩家弹道额外分裂 [折射]，[暴击率] [爆星] 触发率 {+25%}',
    plainSummary: '主炮弹道额外分裂折射 · 暴击星爆触发率 +25%',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      splitProjectileBonus: 1,
      critNovaBonusChance: 0.25,
    },
  },
  {
    id: 'treasureCrystal',
    name: '秘宝巨晶',
    enName: 'TREASURE MONOLITH',
    glyph: '❖',
    accentColor: '#ffd166',
    accentRgba: [1.0, 0.82, 0.4, 1.0],
    bannerTitle: '战场异象 · 秘宝巨晶降临',
    summary: '降临金色「棱镜秘宝巨晶」，限时击破掉落大量 [潮晶] 与 [经验] 爆发',
    plainSummary: '击破金色棱镜秘宝巨晶 · 赢取大量潮晶与额外经验爆发',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      spawnTreasureCrystal: true,
      crystalShardReward: 14,
      crystalXpBurstMult: 1.6,
    },
  },
  {
    id: 'hyperRush',
    name: '时间跃迁',
    enName: 'HYPER RUSH',
    glyph: '»',
    accentColor: '#36f2b4',
    accentRgba: [0.21, 0.95, 0.71, 1.0],
    bannerTitle: '战场异象 · 时间跃迁',
    summary: '波次推进与 [移速] / [射速] 同步大幅提速，极限光潮割草',
    plainSummary: '波次推进与移动/攻速双倍提速 · 体验极限光潮割草',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      waveTempoMult: 1.65,
      playerTempoMult: 1.45,
    },
  },
];

export const WAVE_ANOMALY_MAP: Record<AnomalyId, WaveAnomalyDef> = Object.fromEntries(
  WAVE_ANOMALIES.map((a) => [a.id, a]),
) as Record<AnomalyId, WaveAnomalyDef>;

function hashInt(seed: number, salt: number): number {
  let h = ((seed | 0) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Deterministically picks a Wave Anomaly for `(wave, seed)`,
 * avoiding immediate back-to-back repeats across consecutive waves.
 */
export function pickWaveAnomaly(wave: number, seed: number): WaveAnomalyDef {
  const count = WAVE_ANOMALIES.length;
  const w = Math.max(1, Math.floor(wave));
  const s = Number.isFinite(seed) ? Math.floor(seed) : 0;

  const rawIdx = (waveNum: number): number => hashInt(s, waveNum * 97 + 17) % count;

  let idx = rawIdx(w);
  if (w > 1) {
    const prevIdx = rawIdx(w - 1);
    if (idx === prevIdx) {
      const step = 1 + (hashInt(s, w * 53 + 7) % (count - 1));
      idx = (idx + step) % count;
    }
  }
  return WAVE_ANOMALIES[idx];
}

/* ==================== Unlockable Interceptor Hulls (4 款战舰机体) ==================== */

export type HullId = 'prism01' | 'auroraX' | 'heliosV' | 'hyperOmega';

export type HullMilestoneKind = 'kills' | 'wave' | 'bosses';

export interface HullMilestoneSpec {
  readonly kind: HullMilestoneKind;
  readonly target: number;
  readonly label: string;
}

export interface HullCombatStats {
  readonly maxHpBonus: number;
  readonly moveSpeedMult: number;
  readonly dashCooldownMult: number;
  readonly damageMult: number;
  readonly pierceBonus: number;
  readonly aoeRadiusMult: number;
  readonly skillTriggerRateMult: number;
  readonly overdriveDurationMult: number;
  readonly splitProjectileBonus: number;
  readonly dashAuroraRipple: boolean;
  readonly innatePrismWave: boolean;
}

export interface HullRatingBars {
  readonly firepower: number; // 0..100
  readonly mobility: number; // 0..100
  readonly armor: number; // 0..100
  readonly resonance: number; // 0..100
}

export interface InterceptorHullDef {
  readonly id: HullId;
  readonly name: string;
  readonly code: string;
  readonly displayName: string;
  readonly roleTag: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly secondaryColor: string;
  readonly defaultUnlocked: boolean;
  readonly shardCost: number;
  readonly milestone: HullMilestoneSpec | null;
  readonly unlockHint: string;
  /** Rich-text core perk summary. */
  readonly summary: string;
  /** Detailed rich-text trait bullets. */
  readonly traitLines: readonly string[];
  readonly flavor: string;
  readonly stats: HullCombatStats;
  readonly ratings: HullRatingBars;
}

export interface HullMilestoneProgress {
  readonly totalKills?: number;
  readonly bestKills?: number;
  readonly bestWave?: number;
  readonly totalBosses?: number;
  readonly bestBosses?: number;
}

const BASE_HULL_STATS: HullCombatStats = {
  maxHpBonus: 0,
  moveSpeedMult: 1,
  dashCooldownMult: 1,
  damageMult: 1,
  pierceBonus: 0,
  aoeRadiusMult: 1,
  skillTriggerRateMult: 1,
  overdriveDurationMult: 1,
  splitProjectileBonus: 0,
  dashAuroraRipple: false,
  innatePrismWave: false,
};

export const INTERCEPTOR_HULLS: readonly InterceptorHullDef[] = [
  {
    id: 'prism01',
    name: '棱镜截击艇',
    code: 'PRISM-01',
    displayName: '棱镜截击艇 · PRISM-01',
    roleTag: '全能均衡',
    glyph: '◈',
    accentColor: '#20e3d0',
    secondaryColor: '#d8ff3c',
    defaultUnlocked: true,
    shardCost: 0,
    milestone: null,
    unlockHint: '初始默认解锁',
    summary: '全属性均衡（主炮 / 机动 / 护盾均衡），适配任意构筑流派',
    traitLines: [
      '标准折光主炮与均衡机动推进，零短板稳定突围',
      '适配全部 [协议] 构筑路线，新手与冲榜皆宜',
    ],
    flavor: '星港量产型主力棱镜截击艇，响应敏捷、泛用性极佳。',
    stats: { ...BASE_HULL_STATS },
    ratings: {
      firepower: 72,
      mobility: 76,
      armor: 72,
      resonance: 72,
    },
  },
  {
    id: 'auroraX',
    name: '极光幽影',
    code: 'AURORA-X',
    displayName: '极光幽影 · AURORA-X',
    roleTag: '极速残影',
    glyph: '»',
    accentColor: '#38e8ff',
    secondaryColor: '#b96bff',
    defaultUnlocked: false,
    shardCost: 120,
    milestone: {
      kind: 'kills',
      target: 300,
      label: '累计击破 ≥ 300 敌机',
    },
    unlockHint: '累计击破 ≥ 300 敌机 或 消耗 80 潮晶',
    summary: '[移速] {+18%}，[冲刺冷却] {-30%}，[冲刺] 释放极光残影与空间涟漪',
    traitLines: [
      '[移速] {+18%} · [冲刺冷却] {-30%}，穿梭弹雨如履平地',
      '每次 [冲刺] 留下极光残影并扩散空间涟漪，击碎沿途敌群',
    ],
    flavor: '双翼折光刃切裂空间，在敌潮缝隙间织出幽蓝航迹。',
    stats: {
      ...BASE_HULL_STATS,
      moveSpeedMult: 1.18,
      dashCooldownMult: 0.7,
      dashAuroraRipple: true,
    },
    ratings: {
      firepower: 74,
      mobility: 98,
      armor: 64,
      resonance: 82,
    },
  },
  {
    id: 'heliosV',
    name: '炽阳重炮',
    code: 'HELIOS-V',
    displayName: '炽阳重炮 · HELIOS-V',
    roleTag: '重甲轰击',
    glyph: '✹',
    accentColor: '#ff8a3d',
    secondaryColor: '#ffd166',
    defaultUnlocked: false,
    shardCost: 240,
    milestone: {
      kind: 'wave',
      target: 6,
      label: '抵达第 6 波',
    },
    unlockHint: '抵达第 6 波 或 消耗 140 潮晶',
    summary: '[生命上限] {+35}，主炮 [伤害] {+25%}、[贯穿] {+1}，光束与 [爆破] [范围] {+20%}',
    traitLines: [
      '[生命上限] {+35} · [重炮] 强化主炮 [伤害] {+25%} 与 [贯穿] {+1}',
      '全 [激光] 光束与 [爆破] 爆炸 [范围] 扩大 {+20%}',
    ],
    flavor: '搭载恒星熔核炮台的突击舰，以绝对火力正面碾碎潮壁。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 35,
      damageMult: 1.25,
      pierceBonus: 1,
      aoeRadiusMult: 1.2,
    },
    ratings: {
      firepower: 96,
      mobility: 62,
      armor: 96,
      resonance: 78,
    },
  },
  {
    id: 'hyperOmega',
    name: '超维星核',
    code: 'HYPER-Ω',
    displayName: '超维星核 · HYPER-Ω',
    roleTag: '高频共振',
    glyph: '✦',
    accentColor: '#ff52c8',
    secondaryColor: '#38e8ff',
    defaultUnlocked: false,
    shardCost: 380,
    milestone: {
      kind: 'bosses',
      target: 3,
      label: '击败 3 位首领',
    },
    unlockHint: '击败 3 位首领 或 消耗 220 潮晶',
    summary: '[技能威力] 触发频率 {+22%}，[过载] 持续 {+35%}，自带高频光波动与棱镜 [折射]',
    traitLines: [
      '全技能触发频率 {+22%} · [过载] 持续时间延长 {+35%}',
      '内置高频光波动与额外棱镜 [折射]，满屏特技持续引爆',
    ],
    flavor: '源自奇点裂隙的实验体战舰，将所有能量折射为璀璨星暴。',
    stats: {
      ...BASE_HULL_STATS,
      skillTriggerRateMult: 1.22,
      overdriveDurationMult: 1.35,
      splitProjectileBonus: 1,
      innatePrismWave: true,
    },
    ratings: {
      firepower: 88,
      mobility: 84,
      armor: 76,
      resonance: 100,
    },
  },
];

export const ALL_HULL_IDS: readonly HullId[] = INTERCEPTOR_HULLS.map((h) => h.id);

export const INTERCEPTOR_HULL_MAP: Record<HullId, InterceptorHullDef> = Object.fromEntries(
  INTERCEPTOR_HULLS.map((h) => [h.id, h]),
) as Record<HullId, InterceptorHullDef>;

const VALID_HULL_SET = new Set<string>(ALL_HULL_IDS);

export function isHullId(value: unknown): value is HullId {
  return typeof value === 'string' && VALID_HULL_SET.has(value);
}

export function getHullDef(id: HullId): InterceptorHullDef {
  return INTERCEPTOR_HULL_MAP[id] ?? INTERCEPTOR_HULL_MAP.prism01;
}

export function getHullMilestoneCurrent(
  hull: InterceptorHullDef,
  progress?: HullMilestoneProgress | null,
): number {
  if (!hull.milestone || !progress) return 0;
  switch (hull.milestone.kind) {
    case 'kills':
      return Math.max(0, Math.floor(Math.max(progress.totalKills ?? 0, progress.bestKills ?? 0)));
    case 'wave':
      return Math.max(0, Math.floor(progress.bestWave ?? 0));
    case 'bosses':
      return Math.max(0, Math.floor(Math.max(progress.totalBosses ?? 0, progress.bestBosses ?? 0)));
  }
}

export function isHullMilestoneMet(
  hull: InterceptorHullDef,
  progress?: HullMilestoneProgress | null,
): boolean {
  if (hull.defaultUnlocked || !hull.milestone) return true;
  return getHullMilestoneCurrent(hull, progress) >= hull.milestone.target;
}

export function formatHullMilestoneProgress(
  hull: InterceptorHullDef,
  progress?: HullMilestoneProgress | null,
): string {
  if (hull.defaultUnlocked || !hull.milestone) {
    return '默认解锁';
  }
  const current = getHullMilestoneCurrent(hull, progress);
  const clamped = Math.min(current, hull.milestone.target);
  switch (hull.milestone.kind) {
    case 'kills':
      return `击破敌机 ${clamped} / ${hull.milestone.target}`;
    case 'wave':
      return `最高波次 ${clamped} / ${hull.milestone.target} 波`;
    case 'bosses':
      return `击败首领 ${clamped} / ${hull.milestone.target} 位`;
  }
}

/* ==================== LocalStorage Persistence ==================== */

const STORAGE_KEY_ACTIVE_CHALLENGES = 'tidebreaker_v05_active_challenges';
const STORAGE_KEY_SELECTED_HULL = 'tidebreaker_v05_selected_hull';
const STORAGE_KEY_UNLOCKED_HULLS = 'tidebreaker_v05_unlocked_hulls';

function normalizeChallengeList(ids: readonly unknown[]): ChallengeId[] {
  const seen = new Set<ChallengeId>();
  const out: ChallengeId[] = [];
  for (const raw of ids) {
    if (isChallengeId(raw) && !seen.has(raw)) {
      seen.add(raw);
      out.push(raw);
    }
  }
  return out;
}

function normalizeUnlockedHullList(ids: readonly unknown[]): HullId[] {
  const seen = new Set<HullId>(['prism01']);
  const out: HullId[] = ['prism01'];
  for (const raw of ids) {
    if (isHullId(raw) && !seen.has(raw)) {
      seen.add(raw);
      out.push(raw);
    }
  }
  return out;
}

export function loadActiveChallenges(): ChallengeId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ACTIVE_CHALLENGES);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeChallengeList(parsed);
  } catch {
    return [];
  }
}

export function saveActiveChallenges(ids: readonly ChallengeId[]): void {
  const normalized = normalizeChallengeList(ids);
  try {
    window.localStorage.setItem(STORAGE_KEY_ACTIVE_CHALLENGES, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadUnlockedHulls(): HullId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_UNLOCKED_HULLS);
    if (!raw) return ['prism01'];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['prism01'];
    return normalizeUnlockedHullList(parsed);
  } catch {
    return ['prism01'];
  }
}

export function saveUnlockedHulls(ids: readonly HullId[]): void {
  const normalized = normalizeUnlockedHullList(ids);
  try {
    window.localStorage.setItem(STORAGE_KEY_UNLOCKED_HULLS, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadSelectedHull(): HullId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SELECTED_HULL);
    if (!raw || !isHullId(raw)) return 'prism01';
    const unlocked = loadUnlockedHulls();
    return unlocked.includes(raw) ? raw : 'prism01';
  } catch {
    return 'prism01';
  }
}

export function saveSelectedHull(id: HullId): void {
  const safeId: HullId = isHullId(id) ? id : 'prism01';
  try {
    window.localStorage.setItem(STORAGE_KEY_SELECTED_HULL, safeId);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Checks milestone progress and auto-unlocks any qualifying interceptor hulls,
 * persisting the updated list to localStorage and returning newly unlocked IDs.
 */
export function syncMilestoneUnlockedHulls(
  progress?: HullMilestoneProgress | null,
): { readonly unlocked: HullId[]; readonly newlyUnlocked: HullId[] } {
  const current = loadUnlockedHulls();
  const set = new Set<HullId>(current);
  const newlyUnlocked: HullId[] = [];

  for (const hull of INTERCEPTOR_HULLS) {
    if (!set.has(hull.id) && isHullMilestoneMet(hull, progress)) {
      set.add(hull.id);
      newlyUnlocked.push(hull.id);
    }
  }

  const unlocked = normalizeUnlockedHullList([...set]);
  if (newlyUnlocked.length > 0) {
    saveUnlockedHulls(unlocked);
  }
  return { unlocked, newlyUnlocked };
}
