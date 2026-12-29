/**
 * Challenge Protocols (10 项极限挑战协议), Wave Anomalies (8 种战场异象事件),
 * Primary Weapon Mods (3 套出击前主炮核心模组), and Unlockable Interceptor Hulls (11 架差异化战舰 + 每日免费轮换试飞).
 *
 * Pure data + deterministic helpers + localStorage persistence.
 */

export type ChallengeId =
  | 'doubleSwarm'
  | 'glassCannon'
  | 'bulletStorm'
  | 'bossRush'
  | 'anomalySurge'
  | 'hyperTempo'
  | 'eliteSwarm'
  | 'fragileHull'
  | 'riftSurge'
  | 'ironDraft';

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
  // New protocol modifiers (v0.6)
  readonly eliteSpawnMult: number;
  readonly incomingDamageMult: number;
  readonly hitInvulnMult: number;
  readonly overdriveDamageReduceBonus: number;
  readonly riftPortalCount: number;
  readonly upgradeChoiceDelta: number;
  readonly levelUpHealRatio: number;
  readonly xpBonusMult: number;
  // Aggregates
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
      '战区敌群密度提高 {+55%}，出怪速率提高 {+30%}',
      '更密集的阵型利于触发 [传染] 与连环清场，结算 [潮晶] {+20%}',
    ],
    flavor: '边界闸门全开，敌群按满编压进视界。',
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
      '拆除附加装甲：[生命上限] 降至 {60%}',
      '解除武器功率限制：[全伤害] 与 [暴击伤害] 同步 {+45%}，[潮晶] {+25%}',
    ],
    flavor: '卸掉厚甲换主炮过载，失误一次就会拉响船体警报。',
  },
  {
    id: 'bulletStorm',
    name: '弹幕炼狱',
    enName: 'BULLET STORM',
    glyph: '✦',
    accentColor: '#c85bff',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '敌弹速度 {+22%}、密度 {+35%}，擦弹与清弹充能 {×1.8}，[潮晶] 收益 {+25%}',
    effectLines: [
      '敌方弹幕弹速提高 {+22%}，齐射密度提高 {+35%}',
      '贴身擦弹与击毁敌弹获得 {×1.8} [过载] 充能，[潮晶] {+25%}',
    ],
    flavor: '密集弹墙几乎封死直航线，反手靠擦弹能把过载槽拉满。',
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
      '首领间隔压缩至每 {2} 波一次，出场附加 {+1} 段 [护盾]',
      '击破首领掉落 [潮晶] 提升 {×1.5}，整局 [潮晶] 结算 {+35%}',
    ],
    flavor: '清理杂兵的空窗被砍掉一半，巨核领主轮番进场。',
  },
  {
    id: 'anomalySurge',
    name: '异象频发',
    enName: 'ANOMALY SURGE',
    glyph: '◎',
    accentColor: '#38e8ff',
    shardBonus: 0.2,
    badgeText: '潮晶 +20%',
    summary: '每波必激活随机战场异象，异象奖励 {+30%}，[潮晶] 收益 {+20%}',
    effectLines: [
      '每波开场强制触发 1 项空间异象，打法需要随波次临场切换',
      '异象掉落与增益倍率提高 {+30%}，[潮晶] 结算 {+20%}',
    ],
    flavor: '本星域折射场彻底失稳，没有哪一波按常规剧本推进。',
  },
  {
    id: 'hyperTempo',
    name: '极速坍缩',
    enName: 'HYPER TEMPO',
    glyph: '»',
    accentColor: '#36f2b4',
    shardBonus: 0.2,
    badgeText: '潮晶 +20%',
    summary: '敌我 [移速] 与攻速同步 {+25%}，快节奏交火，[潮晶] 收益 {+20%}',
    effectLines: [
      '全场时间流速上调：敌我 [移速] 与 [射速] 同时提高 {+25%}',
      '交火窗口大幅缩短，[潮晶] 结算 {+20%}',
    ],
    flavor: '时钟校准偏移，所有突刺、射击与闪避都在加倍运转。',
  },
  {
    id: 'eliteSwarm',
    name: '精英高压',
    enName: 'ELITE PRESSURE',
    glyph: '⬡',
    accentColor: '#fb7185',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '高危几何体与精英刷出比例 {+65%}，[经验] 获取 {+15%}，[潮晶] 收益 {+25%}',
    effectLines: [
      '狙击、圣盾、布雷与跃迁等高危单位刷新率提升 {+65%}',
      '击破精英获得更多星尘与 {+15%} [经验]，[潮晶] 结算 {+25%}',
    ],
    flavor: '先锋方阵退居二线，特种几何构体直接接管前排。',
  },
  {
    id: 'fragileHull',
    name: '脆甲协议',
    enName: 'FRAGILE HULL',
    glyph: '◈',
    accentColor: '#f43f5e',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '所受伤害 {+40%} 且受击无敌缩短 {25%}，[过载] 期间减伤 {+20%}，[潮晶] 收益 {+25%}',
    effectLines: [
      '船体承受全部碰撞与弹幕伤害提升 {+40%}，受击无敌窗口 {-25%}',
      '激活 [过载] 期间获得额外 {+20%} 减伤，[潮晶] 结算 {+25%}',
    ],
    flavor: '外装甲微裂未修，挨擦伤就会触发连锁破损。',
  },
  {
    id: 'riftSurge',
    name: '裂隙涌动',
    enName: 'RIFT SURGE',
    glyph: '◉',
    accentColor: '#a855f7',
    shardBonus: 0.3,
    badgeText: '潮晶 +30%',
    summary: '每波开启 {2 处} 空间裂隙持续涌怪并喷射弹环，摧毁裂隙掉 [潮晶]，总收益 {+30%}',
    effectLines: [
      '每波战场外环生成 {2 座} 空间裂隙，定时释放快攻潮与环形弹幕',
      '主动转火拆毁裂隙可截断增援并额外收获 [潮晶]，总结算 {+30%}',
    ],
    flavor: '空间撕口不肯闭合，拖得越久，侧面涌出的敌机就越厚。',
  },
  {
    id: 'ironDraft',
    name: '精简构筑',
    enName: 'IRON DRAFT',
    glyph: '⊟',
    accentColor: '#60a5fa',
    shardBonus: 0.25,
    badgeText: '潮晶 +25%',
    summary: '升级可选 [协议] {-1}（最低 {2} 选 1），升级附加 {10%} [生命回复]，[潮晶] 收益 {+25%}',
    effectLines: [
      '补给链路受限，每次升级候选 [协议] 数量减少 {1 项}',
      '作为补偿，每次升级额外回复 {10%} 最大生命并提高 [潮晶] 结算 {+25%}',
    ],
    flavor: '战地仓位紧缩，手里抓到什么配件就得靠什么打穿。',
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
  let eliteSpawnMult = 1;
  let incomingDamageMult = 1;
  let hitInvulnMult = 1;
  let overdriveDamageReduceBonus = 0;
  let riftPortalCount = 0;
  let upgradeChoiceDelta = 0;
  let levelUpHealRatio = 0;
  let xpBonusMult = 1;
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
  if (unique.has('eliteSwarm')) {
    eliteSpawnMult = 1.65;
    xpBonusMult = Number((xpBonusMult * 1.15).toFixed(4));
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.eliteSwarm.shardBonus;
  }
  if (unique.has('fragileHull')) {
    incomingDamageMult = 1.4;
    hitInvulnMult = 0.75;
    overdriveDamageReduceBonus = 0.2;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.fragileHull.shardBonus;
  }
  if (unique.has('riftSurge')) {
    riftPortalCount = 2;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.riftSurge.shardBonus;
  }
  if (unique.has('ironDraft')) {
    upgradeChoiceDelta = -1;
    levelUpHealRatio = 0.1;
    shardBonusSum += CHALLENGE_PROTOCOL_MAP.ironDraft.shardBonus;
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
    eliteSpawnMult,
    incomingDamageMult,
    hitInvulnMult,
    overdriveDamageReduceBonus,
    riftPortalCount,
    upgradeChoiceDelta,
    levelUpHealRatio,
    xpBonusMult,
    shardBonusMult: Number((1 + shardBonusSum).toFixed(2)),
    activeCount,
    difficultyTierKey,
    difficultyTierLabel,
  };
}

/* ==================== Wave Anomalies (8 种战场异象事件) ==================== */

export type AnomalyId =
  | 'magStorm'
  | 'gravWarp'
  | 'prismRefract'
  | 'treasureCrystal'
  | 'hyperRush'
  | 'prismMaze'
  | 'crimsonFrenzy'
  | 'orbitalDrop';

/** Alias kept for ergonomics in downstream modules. */
export type WaveAnomalyId = AnomalyId;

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
  // New anomaly mechanics (v0.6)
  readonly spawnPrismPillars: boolean;
  readonly prismPillarCount: number;
  readonly prismWallRefractDmgBonus: number;
  readonly enemyFrenzySpeedMult: number;
  readonly enemyFrenzySpawnMult: number;
  readonly playerDamageMult: number;
  readonly bonusCritChance: number;
  readonly xpAndDustMult: number;
  readonly orbitalDropIntervalSec: number;
  readonly extraBeacons: number;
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
  readonly counterTip: string;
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
  spawnPrismPillars: false,
  prismPillarCount: 0,
  prismWallRefractDmgBonus: 0,
  enemyFrenzySpeedMult: 1,
  enemyFrenzySpawnMult: 1,
  playerDamageMult: 1,
  bonusCritChance: 0,
  xpAndDustMult: 1,
  orbitalDropIntervalSec: 0,
  extraBeacons: 0,
};

export const WAVE_ANOMALIES: readonly WaveAnomalyDef[] = [
  {
    id: 'magStorm',
    name: '磁暴过载',
    enName: 'MAG-STORM OVERDRIVE',
    glyph: '⚡',
    accentColor: '#38e8ff',
    accentRgba: [0.22, 0.91, 1.0, 1.0],
    bannerTitle: '战场异象：磁暴过载',
    summary: '[过载] 充能速率 {×1.8}，[电弧] [连锁] 弹跳额外 {+2}',
    plainSummary: '过载充能 ×1.8，电弧弹跳 +2',
    counterTip: '大胆贴身擦弹与连击，过载能量会比常规波次快近一倍蓄满。',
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
    bannerTitle: '战场异象：引力畸变',
    summary: '空间涟漪频发，[引力] 牵引半径与 [爆破] [范围] {+30%}',
    plainSummary: '空间涟漪频发，聚怪牵引与爆破范围 +30%',
    counterTip: '拉扯成团后集中引爆黑洞、重炮或牵引雷，清场效率极高。',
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
    bannerTitle: '战场异象：棱镜折光',
    summary: '主炮弹道额外分裂 [折射]，[暴击率] [爆星] 触发率 {+25%}',
    plainSummary: '主炮额外折射分裂，暴击爆星触发率 +25%',
    counterTip: '瞄准前排大型目标打出折射散片，可以顺带刮死后排狙击手。',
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
    bannerTitle: '战场异象：秘宝巨晶',
    summary: '战区降临金色秘宝巨晶，限时击破收获大量 [潮晶] 与 {×1.6} [经验] 爆发',
    plainSummary: '击破金色秘宝巨晶，赢取额外潮晶与 ×1.6 经验爆发',
    counterTip: '发现金色标靶立刻转火压血，留一次过载可在它逃逸前收掉。',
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
    bannerTitle: '战场异象：时间跃迁',
    summary: '波次推进速度 {×1.65}，战舰 [移速] 与 [射速] 同步提高 {+45%}',
    plainSummary: '波次推进 ×1.65，战舰移速与射速 +45%',
    counterTip: '利用机动红利绕外圈拉满连击，快速滚起本波经验雪球。',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      waveTempoMult: 1.65,
      playerTempoMult: 1.45,
    },
  },
  {
    id: 'prismMaze',
    name: '棱柱迷阵',
    enName: 'PRISM LABYRINTH',
    glyph: '⬨',
    accentColor: '#7dd3fc',
    accentRgba: [0.49, 0.83, 0.99, 1.0],
    bannerTitle: '战场异象：棱柱迷阵',
    summary: '场内升起 {4 座} 折光棱柱，遮挡敌方直线弹幕并令我方穿柱弹道 [折射] 增伤 {+25%}',
    plainSummary: '场内升起 4 座折光棱柱，遮挡敌弹并折射增伤我方主炮 +25%',
    counterTip: '卡在棱柱斜后方对射，既能挡掉狙击线，又能白嫖折射分裂伤害。',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      spawnPrismPillars: true,
      prismPillarCount: 4,
      prismWallRefractDmgBonus: 0.25,
      splitProjectileBonus: 1,
    },
  },
  {
    id: 'crimsonFrenzy',
    name: '赤潮狂热',
    enName: 'CRIMSON FRENZY',
    glyph: '✹',
    accentColor: '#ff4757',
    accentRgba: [1.0, 0.28, 0.34, 1.0],
    bannerTitle: '战场异象：赤潮狂热',
    summary: '敌群移速与刷怪 {+28%}，战舰获 [全伤害] {+35%}、[暴击率] {+15%} 与 {+40%} [经验] 碎屑',
    plainSummary: '敌潮移速与刷新 +28%，我方全伤 +35%、暴击 +15%、经验碎屑 +40%',
    counterTip: '高风险高回报波次，切忌站桩对换，保持外圈风筝把伤害红利吃满。',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      enemyFrenzySpeedMult: 1.28,
      enemyFrenzySpawnMult: 1.28,
      playerDamageMult: 1.35,
      bonusCritChance: 0.15,
      xpAndDustMult: 1.4,
    },
  },
  {
    id: 'orbitalDrop',
    name: '轨道空投雨',
    enName: 'ORBITAL SUPPLY RAIN',
    glyph: '▼',
    accentColor: '#4ade80',
    accentRgba: [0.29, 0.87, 0.5, 1.0],
    bannerTitle: '战场异象：轨道空投雨',
    summary: '星港每 {9 秒} 空投补给舱与战术信标，额外提供 {+2 座} 战区信标与 {+25%} 碎屑收益',
    plainSummary: '每 9 秒空投补给舱，额外刷出 2 座战术信标与 +25% 星尘碎屑',
    counterTip: '顺着绿色落点指引抢占信标与拆补给舱，是残血翻盘和屯星尘的绝佳波次。',
    effects: {
      ...DEFAULT_ANOMALY_EFFECTS,
      orbitalDropIntervalSec: 9,
      extraBeacons: 2,
      xpAndDustMult: 1.25,
    },
  },
];

export const ALL_ANOMALY_IDS: readonly AnomalyId[] = WAVE_ANOMALIES.map((a) => a.id);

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

/* ==================== Primary Weapon Core Mods (3 套出击前主炮模组) ==================== */

export type WeaponModId = 'calibrated' | 'scatter' | 'rail';

export interface WeaponModStats {
  readonly damageMult: number;
  readonly fireRateMult: number;
  readonly bulletSpeedMult: number;
  readonly extraProjectiles: number;
  readonly spreadRadBonus: number;
  readonly pierceBonus: number;
  readonly critChanceBonus: number;
}

export interface WeaponModDef {
  readonly id: WeaponModId;
  readonly name: string;
  readonly code: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly summary: string;
  readonly effectLines: readonly string[];
  readonly stats: WeaponModStats;
}

export const WEAPON_MODS: readonly WeaponModDef[] = [
  {
    id: 'calibrated',
    name: '标准校准',
    code: 'MOD-STD',
    glyph: '◈',
    accentColor: '#38e8ff',
    summary: '[射速] {+5%}，[弹速] {+8%}，[暴击率] {+5%}，无任何惩罚',
    effectLines: [
      '军规稳压输出：[射速] {+5%}、[弹速] {+8%}、[暴击率] {+5%}',
      '弹道收束干净，适配所有机体与长短程构筑',
    ],
    stats: {
      damageMult: 1,
      fireRateMult: 1.05,
      bulletSpeedMult: 1.08,
      extraProjectiles: 0,
      spreadRadBonus: 0,
      pierceBonus: 0,
      critChanceBonus: 0.05,
    },
  },
  {
    id: 'scatter',
    name: '棱镜散射阵列',
    code: 'MOD-SCT',
    glyph: '⫸',
    accentColor: '#ff9f43',
    summary: '主炮 [齐射] {+2 束}、[射速] {+8%}，单发 [伤害] {-22%} 且扇面更广',
    effectLines: [
      '膛口加装分束棱镜：主炮齐射 {+2 束}，[射速] {+8%}',
      '单发 [伤害] 调整为 {78%}，近中距清潮与触发命中特效极快',
    ],
    stats: {
      damageMult: 0.78,
      fireRateMult: 1.08,
      bulletSpeedMult: 0.95,
      extraProjectiles: 2,
      spreadRadBonus: 0.24,
      pierceBonus: 0,
      critChanceBonus: 0,
    },
  },
  {
    id: 'rail',
    name: '穿透超载膛线',
    code: 'MOD-RAIL',
    glyph: '↣',
    accentColor: '#c084fc',
    summary: '[贯穿] {+3}、单发 [伤害] {+38%}、[弹速] {+45%}，[射速] {-24%}',
    effectLines: [
      '超导加速轨改装：主炮 [贯穿] {+3}、[伤害] {+38%}、[弹速] {+45%}、[暴击率] {+8%}',
      '充能循环拉长导致 [射速] {-24%}，专克重甲纵列与首领盾层',
    ],
    stats: {
      damageMult: 1.38,
      fireRateMult: 0.76,
      bulletSpeedMult: 1.45,
      extraProjectiles: 0,
      spreadRadBonus: -0.06,
      pierceBonus: 3,
      critChanceBonus: 0.08,
    },
  },
];

export const ALL_WEAPON_MOD_IDS: readonly WeaponModId[] = WEAPON_MODS.map((m) => m.id);

export const WEAPON_MOD_MAP: Record<WeaponModId, WeaponModDef> = Object.fromEntries(
  WEAPON_MODS.map((m) => [m.id, m]),
) as Record<WeaponModId, WeaponModDef>;

const VALID_WEAPON_MOD_SET = new Set<string>(ALL_WEAPON_MOD_IDS);

export function isWeaponModId(value: unknown): value is WeaponModId {
  return typeof value === 'string' && VALID_WEAPON_MOD_SET.has(value);
}

export function getWeaponModDef(id: WeaponModId): WeaponModDef {
  return WEAPON_MOD_MAP[id] ?? WEAPON_MOD_MAP.calibrated;
}

/* ==================== Unlockable Interceptor Hulls (11 款战舰机体 + 每日免费试飞) ==================== */

export type HullId =
  | 'prism01'
  | 'auroraX'
  | 'heliosV'
  | 'tempestR'
  | 'valkyrieS'
  | 'bastionM'
  | 'reaperV'
  | 'chronosK'
  | 'mirageN'
  | 'hyperOmega'
  | 'novaX';

export type PrimaryWeaponKind =
  | 'needle'
  | 'shotgun'
  | 'cannon'
  | 'beam'
  | 'carrier'
  | 'chakram'
  | 'scythe'
  | 'arcRail'
  | 'fortress'
  | 'prismTwin'
  | 'singularityGun';

export type HullMilestoneKind = 'kills' | 'wave' | 'bosses' | 'chain';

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
  // Extended differentiation stats (v0.6)
  readonly fireRateMult: number;
  readonly critChanceBonus: number;
  readonly baseDroneCount: number;
  readonly droneDamageMult: number;
  readonly chakramReturnDamageMult: number;
  readonly dashReflectBullets: boolean;
  readonly lowHpBerserkMaxBonus: number;
  readonly executeShieldGain: number;
  readonly weaponRangeMult: number;
  // V3 Wave A new hull signature mechanics (4 new hulls)
  /** Tempest-R: chain-lightning jumps automatically triggered on primary hit. */
  readonly arcChainOnHit?: number;
  /** Tempest-R: dashing unleashes a localized lightning-strike storm. */
  readonly dashLightningStorm?: boolean;
  /** Bastion-M: bonus firepower multiplier when moving slowly or stationary (1.0 => +100% / 2x). */
  readonly stationaryFirepowerBonus?: number;
  /** Bastion-M: periodic regenerating phase shield interval in seconds. */
  readonly phaseShieldRegenSec?: number;
  /** Mirage-N: dashing deploys a physical refracting mirage turret at the departure point. */
  readonly dashSpawnsMirageTurret?: boolean;
  /** Mirage-N: duration of each deployed mirage turret in seconds. */
  readonly mirageTurretDurationSec?: number;
  /** Nova-X: primary shots create a micro-gravity pull + delayed collapse detonation on impact. */
  readonly gravityCollapseShot?: boolean;
  /** Nova-X: bipolar polarity absorption spawns an additional micro-blackhole. */
  readonly polarityAbsorbMicroBlackhole?: boolean;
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
  readonly weaponArchetype: PrimaryWeaponKind;
  readonly weaponName: string;
  readonly signatureTag: string;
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
  readonly bestChain?: number;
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
  fireRateMult: 1,
  critChanceBonus: 0,
  baseDroneCount: 0,
  droneDamageMult: 1,
  chakramReturnDamageMult: 1,
  dashReflectBullets: false,
  lowHpBerserkMaxBonus: 0,
  executeShieldGain: 0,
  weaponRangeMult: 1,
  arcChainOnHit: 0,
  dashLightningStorm: false,
  stationaryFirepowerBonus: 0,
  phaseShieldRegenSec: 0,
  dashSpawnsMirageTurret: false,
  mirageTurretDurationSec: 0,
  gravityCollapseShot: false,
  polarityAbsorbMicroBlackhole: false,
};

function buildUnlockHint(milestone: HullMilestoneSpec | null, shardCost: number): string {
  if (!milestone && shardCost <= 0) return '初始默认解锁';
  if (!milestone) return `消耗 ${shardCost} 潮晶解锁`;
  return `${milestone.label}，或消耗 ${shardCost} 潮晶`;
}

function defineHull(def: Omit<InterceptorHullDef, 'unlockHint'>): InterceptorHullDef {
  return {
    ...def,
    unlockHint: buildUnlockHint(def.milestone, def.shardCost),
  };
}

export const INTERCEPTOR_HULLS: readonly InterceptorHullDef[] = [
  defineHull({
    id: 'prism01',
    name: '棱镜截击艇',
    code: 'PRISM-01',
    displayName: '棱镜截击艇 PRISM-01',
    roleTag: '全能均衡',
    weaponArchetype: 'needle',
    weaponName: '双联折光针炮',
    signatureTag: '稳定直航与均衡泛用',
    glyph: '◈',
    accentColor: '#20e3d0',
    secondaryColor: '#d8ff3c',
    defaultUnlocked: true,
    shardCost: 0,
    milestone: null,
    summary: '搭载双联折光针炮，火力、机动与护甲均衡无短板，适配任意构筑路线',
    traitLines: [
      '标准折光针炮点射稳定，[射速] 与弹道收束表现均衡',
      '可无缝切入全部 7 大流派，适合熟悉波次与冲刺节奏',
    ],
    flavor: '星港主力制式艇，零件在任何前哨船坞都能现场拼装。',
    stats: { ...BASE_HULL_STATS },
    ratings: {
      firepower: 72,
      mobility: 76,
      armor: 72,
      resonance: 72,
    },
  }),
  defineHull({
    id: 'auroraX',
    name: '极光幽影',
    code: 'AURORA-X',
    displayName: '极光幽影 AURORA-X',
    roleTag: '高速霰射',
    weaponArchetype: 'shotgun',
    weaponName: '棱镜霰射光针',
    signatureTag: '冲刺残影与近距爆发',
    glyph: '»',
    accentColor: '#38e8ff',
    secondaryColor: '#b96bff',
    defaultUnlocked: false,
    shardCost: 60,
    milestone: {
      kind: 'kills',
      target: 150,
      label: '累计击破 150 敌机',
    },
    summary: '装备近距扇形霰射针炮，[移速] {+18%}，[冲刺冷却] {-30%}，[冲刺] 释放极光残影震波',
    traitLines: [
      '主炮改配高频棱镜霰射阵列，贴脸一轮即可扫穿脆皮前排',
      '[移速] {+18%}、[冲刺冷却] {-30%}，每次 [冲刺] 留下极光残影震碎路径敌群',
    ],
    flavor: '侦察中队的拆甲特化改型，靠冲刺窗卡进敌群盲区贴脸开火。',
    stats: {
      ...BASE_HULL_STATS,
      moveSpeedMult: 1.18,
      dashCooldownMult: 0.7,
      fireRateMult: 1.08,
      critChanceBonus: 0.06,
      weaponRangeMult: 0.86,
      dashAuroraRipple: true,
    },
    ratings: {
      firepower: 78,
      mobility: 98,
      armor: 62,
      resonance: 82,
    },
  }),
  defineHull({
    id: 'heliosV',
    name: '炽阳重炮',
    code: 'HELIOS-V',
    displayName: '炽阳重炮 HELIOS-V',
    roleTag: '重甲炮击',
    weaponArchetype: 'cannon',
    weaponName: '恒星重脉冲炮',
    signatureTag: '高伤贯穿与范围扩张',
    glyph: '✹',
    accentColor: '#ff8a3d',
    secondaryColor: '#ffd166',
    defaultUnlocked: false,
    shardCost: 110,
    milestone: {
      kind: 'wave',
      target: 4,
      label: '抵达第 4 波',
    },
    summary: '搭载重型脉冲主炮，[生命上限] {+35}，[伤害] {+25%}、[贯穿] {+1}，[爆破] 与光束 [范围] {+20%}',
    traitLines: [
      '主炮改为慢速高伤恒星炮弹，命中附带小型震爆并 [贯穿] {+1} 名目标',
      '[生命上限] {+35}，全 [激光] 与 [爆破] [范围] 扩大 {+20%}',
    ],
    flavor: '把护卫舰主炮硬塞进突击艇龙骨，牺牲转向换正面碾压。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 35,
      moveSpeedMult: 0.94,
      damageMult: 1.25,
      fireRateMult: 0.88,
      pierceBonus: 1,
      aoeRadiusMult: 1.2,
      weaponRangeMult: 1.15,
    },
    ratings: {
      firepower: 96,
      mobility: 60,
      armor: 96,
      resonance: 78,
    },
  }),
  defineHull({
    id: 'tempestR',
    name: '雷霆风暴艇',
    code: 'TEMPEST-R',
    displayName: '雷霆风暴艇 TEMPEST-R',
    roleTag: '链雷突袭',
    weaponArchetype: 'arcRail',
    weaponName: '链式电弧磁轨炮',
    signatureTag: '3 跳高压电链与冲刺落雷风暴',
    glyph: '⚡',
    accentColor: '#38bdf8',
    secondaryColor: '#fde047',
    defaultUnlocked: false,
    shardCost: 150,
    milestone: {
      kind: 'kills',
      target: 500,
      label: '累计击破 500 敌机',
    },
    summary: '搭载链式电弧磁轨炮，命中自动拉起 {3 跳} 高压 [电弧]；高 [移速] 且 [冲刺] 释放落雷风暴',
    traitLines: [
      '每发磁轨主炮命中都会自动向周边弹跳 {3 次} 高压 [电弧]，自带 {+8%} [暴击率]',
      '[移速] {+16%}、[冲刺冷却] {-22%}，每次 [冲刺] 沿轨迹召落多道雷暴清场',
    ],
    flavor: '风暴测绘队把特斯拉线圈焊进了舰尾推进槽，全速变向时整片空域都在放电。',
    stats: {
      ...BASE_HULL_STATS,
      moveSpeedMult: 1.16,
      dashCooldownMult: 0.78,
      damageMult: 0.96,
      fireRateMult: 1.04,
      critChanceBonus: 0.08,
      arcChainOnHit: 3,
      dashLightningStorm: true,
    },
    ratings: {
      firepower: 86,
      mobility: 96,
      armor: 64,
      resonance: 88,
    },
  }),
  defineHull({
    id: 'valkyrieS',
    name: '苍穹母舰',
    code: 'VALKYRIE-S',
    displayName: '苍穹母舰 VALKYRIE-S',
    roleTag: '无人蜂群',
    weaponArchetype: 'carrier',
    weaponName: '蜂群指令发射架',
    signatureTag: '自带 3 架截击机与召唤增幅',
    glyph: '⛨',
    accentColor: '#5eead4',
    secondaryColor: '#38bdf8',
    defaultUnlocked: false,
    shardCost: 200,
    milestone: {
      kind: 'bosses',
      target: 2,
      label: '击败 2 位首领',
    },
    summary: '出击自带 {3 架} 自主截击无人机，[浮游机] 与哨塔伤害 {+35%}，主炮标记引导集火',
    traitLines: [
      '舰载机库常驻 {3 架} 伴飞无人机，无需拾取协议即可形成全向压制网',
      '所有无人机、[浮游机] 与哨塔伤害提升 {+35%}，[生命上限] {+20}',
    ],
    flavor: '外环护航编队的轻型指挥艇，机师只负责走位与下达集火坐标。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 20,
      damageMult: 0.9,
      skillTriggerRateMult: 1.12,
      baseDroneCount: 3,
      droneDamageMult: 1.35,
    },
    ratings: {
      firepower: 84,
      mobility: 74,
      armor: 84,
      resonance: 92,
    },
  }),
  defineHull({
    id: 'bastionM',
    name: '堡垒要塞舰',
    code: 'BASTION-M',
    displayName: '堡垒要塞舰 BASTION-M',
    roleTag: '重装要塞',
    weaponArchetype: 'fortress',
    weaponName: '四联浮游要塞阵列',
    signatureTag: '再生相位盾与驻停双倍火力',
    glyph: '⬡',
    accentColor: '#fbbf24',
    secondaryColor: '#34d399',
    defaultUnlocked: false,
    shardCost: 240,
    milestone: {
      kind: 'wave',
      target: 7,
      label: '抵达第 7 波',
    },
    summary: '重装四联装浮游炮台要塞：[生命上限] {+55}、自带周期再生 [护盾]，慢速或驻停展开双翼火力 {×2}',
    traitLines: [
      '超高舰体装甲（[生命上限] {+55}）并每 {12 秒} 自动再生相位 [护盾]，配属伴飞炮台压制周遭',
      '减速微调或驻停时自动展开双翼重火炮阵列，主炮与翼炮火力最高翻倍（{+100%}）',
    ],
    flavor: '轨道防卫炮台直接装上推进环升空，站稳阵脚后正面弹幕根本啃不动它的双翼盾。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 55,
      moveSpeedMult: 0.86,
      dashCooldownMult: 1.1,
      damageMult: 1.1,
      fireRateMult: 0.96,
      aoeRadiusMult: 1.15,
      baseDroneCount: 2,
      droneDamageMult: 1.15,
      stationaryFirepowerBonus: 1.0,
      phaseShieldRegenSec: 12,
    },
    ratings: {
      firepower: 92,
      mobility: 54,
      armor: 100,
      resonance: 80,
    },
  }),
  defineHull({
    id: 'reaperV',
    name: '绯红收割者',
    code: 'REAPER-V',
    displayName: '绯红收割者 REAPER-V',
    roleTag: '近战狂战',
    weaponArchetype: 'scythe',
    weaponName: '绯红裂解刃波',
    signatureTag: '低血增伤与处决回盾',
    glyph: '☤',
    accentColor: '#fb7185',
    secondaryColor: '#facc15',
    defaultUnlocked: false,
    shardCost: 280,
    milestone: {
      kind: 'chain',
      target: 120,
      label: '单局连锁突破 120',
    },
    summary: '挥出近距大扇面裂解刃波，损失生命最高获 {+65%} [全伤害]，近距处决立刻回复 [护盾]',
    traitLines: [
      '近距弧形裂解刃波无视小体碰撞，自带 {+10%} [暴击率] 与大范围横扫',
      '血量越低火力越凶（最高 {+65%} 增伤），近距击破敌机回复 {4 点} 临时 [护盾]',
    ],
    flavor: '废船厂黑市流出的近接猎杀机，只有顶着弹幕贴脸砍进阵心才能回盾续命。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: -10,
      moveSpeedMult: 1.14,
      damageMult: 1.12,
      critChanceBonus: 0.1,
      lowHpBerserkMaxBonus: 0.65,
      executeShieldGain: 4,
      weaponRangeMult: 0.72,
    },
    ratings: {
      firepower: 98,
      mobility: 90,
      armor: 66,
      resonance: 80,
    },
  }),
  defineHull({
    id: 'chronosK',
    name: '溯时织者',
    code: 'CHRONOS-K',
    displayName: '溯时织者 CHRONOS-K',
    roleTag: '回旋反制',
    weaponArchetype: 'chakram',
    weaponName: '回旋光轮投射器',
    signatureTag: '往返光轮与冲刺弹反',
    glyph: '◔',
    accentColor: '#818cf8',
    secondaryColor: '#67e8f9',
    defaultUnlocked: false,
    shardCost: 340,
    milestone: {
      kind: 'bosses',
      target: 5,
      label: '击败 5 位首领',
    },
    summary: '主炮投掷往返切割的回旋光轮，返程 [伤害] {+45%}；[冲刺] 残影反伤并弹反近身敌弹',
    traitLines: [
      '回旋光轮沿弧线穿透并回收，返程切割附带 {+45%} 伤害与 {+2} [贯穿]',
      '[冲刺冷却] {-20%}，[冲刺] 留滞时空残影将接触到的敌方光弹反射回敌阵',
    ],
    flavor: '搭载微型相移陀螺仪，每次闪避都会在原地切下一秒钟的残影。',
    stats: {
      ...BASE_HULL_STATS,
      moveSpeedMult: 1.12,
      dashCooldownMult: 0.8,
      pierceBonus: 2,
      chakramReturnDamageMult: 1.45,
      dashReflectBullets: true,
    },
    ratings: {
      firepower: 86,
      mobility: 94,
      armor: 68,
      resonance: 90,
    },
  }),
  defineHull({
    id: 'mirageN',
    name: '幻影折射体',
    code: 'MIRAGE-N',
    displayName: '幻影折射体 MIRAGE-N',
    roleTag: '折光分身',
    weaponArchetype: 'prismTwin',
    weaponName: '双螺旋交叉折光炮',
    signatureTag: '双螺旋折光与冲刺分身炮台',
    glyph: '⟐',
    accentColor: '#e879f9',
    secondaryColor: '#38e8ff',
    defaultUnlocked: false,
    shardCost: 400,
    milestone: {
      kind: 'wave',
      target: 10,
      label: '抵达第 10 波',
    },
    summary: '主炮齐射双螺旋交叉 [折射] 光束；[冲刺] 在原地部署持续 {4.5 秒} 自动协同开火的实体分身炮台',
    traitLines: [
      '双螺旋交叉折光主炮天然附带额外 {+1} 次 [折射] 与 {+6%} [暴击率]，交汇点打出双倍穿刺',
      '每次 [冲刺] 在出发点留下持续 {4.5 秒} 的实体折射分身炮台，同步朝准星协同开火',
    ],
    flavor: '光学迷彩原型机把全息投影做成了带激光膛管的实体硬光体，边闪避就能边铺出交叉火力网。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 5,
      moveSpeedMult: 1.1,
      dashCooldownMult: 0.82,
      damageMult: 0.95,
      fireRateMult: 1.06,
      critChanceBonus: 0.06,
      splitProjectileBonus: 1,
      dashSpawnsMirageTurret: true,
      mirageTurretDurationSec: 4.5,
    },
    ratings: {
      firepower: 88,
      mobility: 92,
      armor: 70,
      resonance: 94,
    },
  }),
  defineHull({
    id: 'hyperOmega',
    name: '超维星核',
    code: 'HYPER-Ω',
    displayName: '超维星核 HYPER-Ω',
    roleTag: '聚焦射线',
    weaponArchetype: 'beam',
    weaponName: '共振聚焦射线',
    signatureTag: '高频触发与折射波场',
    glyph: '✦',
    accentColor: '#ff52c8',
    secondaryColor: '#38e8ff',
    defaultUnlocked: false,
    shardCost: 460,
    milestone: {
      kind: 'bosses',
      target: 8,
      label: '击败 8 位首领',
    },
    summary: '主炮发射瞬发共振射线，[技能威力] 触发频率 {+22%}，[过载] 持续 {+35%}，自带折射与光波动',
    traitLines: [
      '零弹道延迟共振射线直接贯通前排，主炮天然附带额外 {+1} 次 [折射]',
      '全周期特技冷却加速 {+22%}，[过载] 持续延长 {+35%} 并释放内置光波动',
    ],
    flavor: '拆自坠毁奇点监测站的实验舰，能量回路始终处于半谐振态。',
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
      armor: 74,
      resonance: 100,
    },
  }),
  defineHull({
    id: 'novaX',
    name: '终焉奇点舰',
    code: 'NOVA-X',
    displayName: '终焉奇点舰 NOVA-X',
    roleTag: '奇点旗舰',
    weaponArchetype: 'singularityGun',
    weaponName: '重力坍缩奇点炮',
    signatureTag: '微引力二次爆裂与吸收黑洞',
    glyph: '◉',
    accentColor: '#a855f7',
    secondaryColor: '#ff5d8f',
    defaultUnlocked: false,
    shardCost: 560,
    milestone: {
      kind: 'wave',
      target: 14,
      label: '抵达第 14 波',
    },
    summary: '终局旗舰：重力坍缩主炮在落点产生微 [引力] 牵引并蓄能二次 [爆破]；双极吸收极性弹额外触发微型 [黑洞]',
    traitLines: [
      '奇点主炮命中即拉拽周边散兵并引发蓄能二次坍缩 [爆破]，自带 [伤害] {+18%}、[范围] {+25%}',
      '每次同极吸收极性敌弹额外在敌阵生成吞噬微型 [黑洞]，[生命上限] {+25}、[过载] 时长 {+20%}',
    ],
    flavor: '以回收的圣渊帝核残片铸成的终局旗舰，每一次扣动扳机都在场内折出短暂的微型视界。',
    stats: {
      ...BASE_HULL_STATS,
      maxHpBonus: 25,
      moveSpeedMult: 1.02,
      damageMult: 1.18,
      fireRateMult: 0.92,
      pierceBonus: 1,
      aoeRadiusMult: 1.25,
      skillTriggerRateMult: 1.15,
      overdriveDurationMult: 1.2,
      gravityCollapseShot: true,
      polarityAbsorbMicroBlackhole: true,
    },
    ratings: {
      firepower: 100,
      mobility: 80,
      armor: 88,
      resonance: 100,
    },
  }),
];

export const ALL_HULL_IDS: readonly HullId[] = INTERCEPTOR_HULLS.map((h) => h.id);

export const DAILY_TRIAL_HULL_POOL: readonly HullId[] = INTERCEPTOR_HULLS.filter(
  (h) => !h.defaultUnlocked,
).map((h) => h.id);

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

function formatUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hashDateKeyFnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministically picks 1 of the 10 non-starter interceptor hulls for daily free trial
 * based on the UTC date key (`YYYY-MM-DD`). Uses a coprime stride over UTC day index
 * so consecutive days never repeat the same trial hull across a full 10-day cycle.
 */
export function getDailyTrialHullId(dateKey?: string): HullId {
  const pool = DAILY_TRIAL_HULL_POOL;
  const len = pool.length;
  if (len === 0) return 'prism01';

  const normalized = typeof dateKey === 'string' && dateKey.trim().length > 0
    ? dateKey.trim()
    : formatUtcDateKey();

  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const utcMs = Date.UTC(year, month - 1, day);
    if (Number.isFinite(utcMs)) {
      const dayIndex = Math.floor(utcMs / 86_400_000);
      // Stride 3 is coprime with 10, visiting all 10 non-starter hulls without consecutive repeats
      const idx = (((dayIndex * 3) % len) + len) % len;
      return pool[idx];
    }
  }

  const hash = hashDateKeyFnv1a(`prism-surge-daily-trial::${normalized}`);
  return pool[hash % len];
}

/**
 * Returns true if the player can currently sortie with `hullId` — either it is the starter hull,
 * permanently unlocked, or matches today's free daily trial hull.
 */
export function isHullPlayable(
  hullId: HullId,
  unlockedHulls: readonly HullId[],
  trialHullId: HullId | null = getDailyTrialHullId(),
): boolean {
  if (!isHullId(hullId)) return false;
  if (hullId === 'prism01') return true;
  if (unlockedHulls.includes(hullId)) return true;
  return trialHullId !== null && hullId === trialHullId;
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
    case 'chain':
      return Math.max(0, Math.floor(progress.bestChain ?? 0));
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
    case 'chain':
      return `单局连锁 ${clamped} / ${hull.milestone.target}`;
  }
}

/* ==================== LocalStorage Persistence ==================== */

const STORAGE_KEY_ACTIVE_CHALLENGES = 'tidebreaker_v05_active_challenges';
const STORAGE_KEY_SELECTED_HULL = 'tidebreaker_v05_selected_hull';
const STORAGE_KEY_UNLOCKED_HULLS = 'tidebreaker_v05_unlocked_hulls';
const STORAGE_KEY_SELECTED_WEAPON_MOD = 'tidebreaker_v06_selected_weapon_mod';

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
    return isHullPlayable(raw, unlocked, getDailyTrialHullId()) ? raw : 'prism01';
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

export function loadSelectedWeaponMod(): WeaponModId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SELECTED_WEAPON_MOD);
    if (!raw || !isWeaponModId(raw)) return 'calibrated';
    return raw;
  } catch {
    return 'calibrated';
  }
}

export function saveSelectedWeaponMod(id: WeaponModId): void {
  const safeId: WeaponModId = isWeaponModId(id) ? id : 'calibrated';
  try {
    window.localStorage.setItem(STORAGE_KEY_SELECTED_WEAPON_MOD, safeId);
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
