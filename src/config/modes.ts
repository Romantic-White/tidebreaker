import {
  ALL_CHALLENGE_IDS,
  ALL_HULL_IDS,
  ALL_WEAPON_MOD_IDS,
  type AnomalyId,
  type ChallengeId,
  type HullId,
  WAVE_ANOMALIES,
  type WeaponModId,
} from './challenges.ts';
import { RELIC_BY_RARITY, type RelicId } from './relics.ts';

/* ==================== 5 Permanent Game Modes (5 大常驻模式) ==================== */

export type GameModeId = 'campaign' | 'endless' | 'bossRush' | 'daily' | 'sandbox';

export interface GameModeRules {
  readonly startLevel: number;
  readonly starterDraftPicks: number;
  readonly starterRelicCount: number;
  /** Wave index that triggers victory screen (`null` means endless survival). */
  readonly victoryWave: number | null;
  readonly allowContinueAfterVictory: boolean;
  /** Default wave cadence for Boss encounters (before challenge overrides). */
  readonly bossEveryNWaves: number;
  /** Multiplier for non-boss wave duration & kill targets. */
  readonly waveDurationMult: number;
  readonly enemyHpMult: number;
  readonly enemyDensityMult: number;
  readonly shardRewardMult: number;
  /** Astral Shop opens every N cleared waves (0 disables shop). */
  readonly shopEveryNWaves: number;
  readonly forcedSeed: boolean;
  readonly forcedLoadout: boolean;
  readonly allowsCustomHull: boolean;
  readonly allowsCustomChallenges: boolean;
  readonly countsForLeaderboard: boolean;
  readonly countsForAchievements: boolean;
  readonly isSandbox: boolean;
}

export interface GameModeDef {
  readonly id: GameModeId;
  readonly name: string;
  readonly shortName: string;
  readonly enName: string;
  readonly subtitle: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly description: string;
  readonly ruleBullets: readonly string[];
  readonly rules: GameModeRules;
}

export const GAME_MODES: readonly GameModeDef[] = [
  {
    id: 'campaign',
    name: '标准战役',
    shortName: '战役',
    enName: 'STANDARD CAMPAIGN',
    subtitle: '突破五大扇区，在第 15 波斩断圣渊帝核',
    glyph: '◈',
    accentColor: '#20e3d0',
    description: '从初棱外环推进至第 15 波棱镜圣渊，每 3 波迎战巨核领主并在休整站整备构筑。',
    ruleBullets: [
      '共 {15} 波完整战役（每 {3} 波降临首领），通关后可无缝转入无尽深潜',
      '每 {3} 波开放星界商站与熔炉，自由搭配机体、主炮模组与极限协议',
      '基础 [潮晶] 收益 {×1.0}，叠加极限协议与首领悬赏',
    ],
    rules: {
      startLevel: 1,
      starterDraftPicks: 0,
      starterRelicCount: 0,
      victoryWave: 15,
      allowContinueAfterVictory: true,
      bossEveryNWaves: 3,
      waveDurationMult: 1.0,
      enemyHpMult: 1.0,
      enemyDensityMult: 1.0,
      shardRewardMult: 1.0,
      shopEveryNWaves: 3,
      forcedSeed: false,
      forcedLoadout: false,
      allowsCustomHull: true,
      allowsCustomChallenges: true,
      countsForLeaderboard: true,
      countsForAchievements: true,
      isSandbox: false,
    },
  },
  {
    id: 'endless',
    name: '无尽狂潮',
    shortName: '无尽',
    enName: 'ENDLESS SURGE',
    subtitle: '无终点深空拉锯，测试极限构筑上限',
    glyph: '∞',
    accentColor: '#c084fc',
    description: '无胜利封顶的纯粹极限生存，开局附赠 1 件随机常规奇物，波次节奏更紧凑。',
    ruleBullets: [
      '波次永无止境，第 16 波起 12 位首领轮番重构强化登场',
      '开局附赠 {1 件} 常规奇物，常规波次耗时缩短 {-8%}、敌潮密度 {+12%}',
      '全程 [潮晶] 结算 {×1.15}，适合冲击最高波次与历史击破榜',
    ],
    rules: {
      startLevel: 1,
      starterDraftPicks: 0,
      starterRelicCount: 1,
      victoryWave: null,
      allowContinueAfterVictory: true,
      bossEveryNWaves: 3,
      waveDurationMult: 0.92,
      enemyHpMult: 1.06,
      enemyDensityMult: 1.12,
      shardRewardMult: 1.15,
      shopEveryNWaves: 3,
      forcedSeed: false,
      forcedLoadout: false,
      allowsCustomHull: true,
      allowsCustomChallenges: true,
      countsForLeaderboard: true,
      countsForAchievements: true,
      isSandbox: false,
    },
  },
  {
    id: 'bossRush',
    name: '首领连战',
    shortName: '首领战',
    enName: 'BOSS GAUNTLET',
    subtitle: '连续迎战 12 位巨核领主，跳过漫长发育期',
    glyph: '♛',
    accentColor: '#ffd166',
    description: '直接以满编起手压进首领试炼场：每波降临一位不同首领，快速成型高阶融合。',
    ruleBullets: [
      '开局直接 {Lv.5} 起步，附赠 {4 次} [免费自选] 与 {2 件} 随机奇物',
      '连续 {12} 场不重样首领对决，每 {2} 战开启一次星界商站补给',
      '首领血量按递进重构，全程 [潮晶] 收益 {×1.35}',
    ],
    rules: {
      startLevel: 5,
      starterDraftPicks: 4,
      starterRelicCount: 2,
      victoryWave: 12,
      allowContinueAfterVictory: false,
      bossEveryNWaves: 1,
      waveDurationMult: 0.35,
      enemyHpMult: 1.08,
      enemyDensityMult: 0.72,
      shardRewardMult: 1.35,
      shopEveryNWaves: 2,
      forcedSeed: false,
      forcedLoadout: false,
      allowsCustomHull: true,
      allowsCustomChallenges: true,
      countsForLeaderboard: true,
      countsForAchievements: true,
      isSandbox: false,
    },
  },
  {
    id: 'daily',
    name: '每日校标赛',
    shortName: '每日赛',
    enName: 'DAILY CALIBRATION',
    subtitle: '全球同卷种子，每日 UTC 零点轮换固定配置',
    glyph: '⌖',
    accentColor: '#ff5d8f',
    description: '所有机师使用完全一致的当日随机种子、指定战舰、2 项固定协议与起始奇物冲分。',
    ruleBullets: [
      '每日 UTC 00:00 自动生成全球同卷种子，波次异象、首领与商站货架全员同步',
      '统一配发当日指定战舰、主炮模组、{2 项} 极限协议与 {1 件} 起始奇物',
      '目标突破第 {15} 波，结算享有 {×1.4} [潮晶] 额外补贴',
    ],
    rules: {
      startLevel: 2,
      starterDraftPicks: 1,
      starterRelicCount: 1,
      victoryWave: 15,
      allowContinueAfterVictory: false,
      bossEveryNWaves: 3,
      waveDurationMult: 1.0,
      enemyHpMult: 1.0,
      enemyDensityMult: 1.0,
      shardRewardMult: 1.4,
      shopEveryNWaves: 3,
      forcedSeed: true,
      forcedLoadout: true,
      allowsCustomHull: false,
      allowsCustomChallenges: false,
      countsForLeaderboard: true,
      countsForAchievements: true,
      isSandbox: false,
    },
  },
  {
    id: 'sandbox',
    name: '棱镜演武场',
    shortName: '演武场',
    enName: 'SANDBOX // 棱镜演武场',
    subtitle: '自由沙盒试炼，实装全神装、融合技、双极弹幕与指定首领',
    glyph: '⊞',
    accentColor: '#36f2b4',
    description: '独立于排行榜与成就体系的零负担演武靶场。随时拉满全套协议、铸造融合、召唤任意首领、开启无限过载并演练双极弹幕。',
    ruleBullets: [
      '开放沙盒控制台：自由拉满全部 [协议]、[融合]、[奇物] 与主炮分支进化',
      '支持一键召唤指定巨核首领、切换无限 [过载] 与双极弹幕压测演示',
      '不计入排行榜与成就进度（[潮晶] 结算 {×0}），零压力测试极限流派',
    ],
    rules: {
      startLevel: 5,
      starterDraftPicks: 0,
      starterRelicCount: 0,
      victoryWave: null,
      allowContinueAfterVictory: true,
      // Sandbox spawns bosses manually from the arena panel; keep safe positive fallback.
      bossEveryNWaves: 999,
      waveDurationMult: 1.0,
      enemyHpMult: 1.0,
      enemyDensityMult: 0.65,
      shardRewardMult: 0,
      shopEveryNWaves: 1,
      forcedSeed: false,
      forcedLoadout: false,
      allowsCustomHull: true,
      allowsCustomChallenges: true,
      countsForLeaderboard: false,
      countsForAchievements: false,
      isSandbox: true,
    },
  },
];

export const ALL_GAME_MODE_IDS: readonly GameModeId[] = GAME_MODES.map((m) => m.id);

export const GAME_MODE_MAP: Record<GameModeId, GameModeDef> = Object.fromEntries(
  GAME_MODES.map((m) => [m.id, m]),
) as Record<GameModeId, GameModeDef>;

const VALID_MODE_SET = new Set<string>(ALL_GAME_MODE_IDS);

export function isGameModeId(value: unknown): value is GameModeId {
  return typeof value === 'string' && VALID_MODE_SET.has(value);
}

export function getGameModeDef(id: GameModeId): GameModeDef {
  return GAME_MODE_MAP[id] ?? GAME_MODE_MAP.campaign;
}

/* ==================== Deterministic Mulberry32 PRNG ==================== */

/**
 * FNV-1a 32-bit string hash for converting date keys or readable codes into uint32 seeds.
 */
export function hashStringToSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h >>> 0;
}

/**
 * Zero-dependency deterministic Mulberry32 PRNG suitable for daily runs,
 * reproducible wave anomalies, relic drops, and shop stock.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number | string) {
    if (typeof seed === 'string') {
      this.state = hashStringToSeed(seed);
    } else {
      const n = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0x9e3779b9;
      this.state = n === 0 ? 0x9e3779b9 : n;
    }
  }

  /** Returns the current internal uint32 state (useful for save/replay snapshots). */
  getState(): number {
    return this.state >>> 0;
  }

  /** Advances the generator and returns a uniform uint32 in [0, 0xFFFFFFFF]. */
  nextUint32(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Returns a uniform float in [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Returns a uniform integer in [min, maxInclusive]. */
  nextInt(min: number, maxInclusive: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(maxInclusive);
    if (hi <= lo) return lo;
    const span = hi - lo + 1;
    return lo + (this.nextUint32() % span);
  }

  /** Returns a uniform float in [min, max). */
  nextFloat(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns true with the given probability in [0, 1]. */
  chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  /** Picks one element from a non-empty readonly array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('SeededRng.pick called with empty array');
    }
    return items[this.nextUint32() % items.length];
  }

  /** Picks up to `count` distinct elements without mutating the source array. */
  pickManyUnique<T>(items: readonly T[], count: number): T[] {
    const copy = items.slice();
    this.shuffle(copy);
    return copy.slice(0, Math.max(0, Math.min(count, copy.length)));
  }

  /** Fisher-Yates in-place deterministic shuffle. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.nextUint32() % (i + 1);
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  /** Derives an independent child RNG stream salted by `salt` without advancing this stream. */
  fork(salt: string | number): SeededRng {
    const saltHash = typeof salt === 'string' ? hashStringToSeed(salt) : (salt | 0) >>> 0;
    const mixed = (Math.imul(this.state ^ saltHash, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0;
    return new SeededRng(mixed);
  }
}

/* ==================== Daily Calibration Challenge ==================== */

export interface DailyChallengeConfig {
  readonly dateKey: string;
  readonly code: string;
  readonly seed: number;
  readonly hullId: HullId;
  readonly weaponModId: WeaponModId;
  readonly challengeIds: readonly [ChallengeId, ChallengeId];
  readonly starterRelicId: RelicId;
  readonly featuredAnomalyId: AnomalyId;
  readonly targetWave: number;
  readonly shardBonusMult: number;
}

/**
 * Returns the canonical UTC daily key formatted as `YYYY-MM-DD`.
 */
export function getDailyDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Builds the deterministic global daily loadout & seed for `dateKey` (`YYYY-MM-DD` UTC).
 */
export function buildDailyConfig(dateKey: string = getDailyDateKey()): DailyChallengeConfig {
  const normalizedKey = dateKey.trim() || getDailyDateKey();
  const seed = hashStringToSeed(`prism-surge-daily::${normalizedKey}`);
  const rng = new SeededRng(seed);

  const hullId = rng.pick(ALL_HULL_IDS);
  const weaponModId = rng.pick(ALL_WEAPON_MOD_IDS);
  const pickedChallenges = rng.pickManyUnique(ALL_CHALLENGE_IDS, 2);
  const challengeIds: readonly [ChallengeId, ChallengeId] = [
    pickedChallenges[0] ?? 'doubleSwarm',
    pickedChallenges[1] ?? 'anomalySurge',
  ];

  // Starter relic drawn deterministically from Common + Rare pools (65% common, 35% rare)
  const relicPool = rng.chance(0.35) ? RELIC_BY_RARITY.rare : RELIC_BY_RARITY.common;
  const starterRelicId = rng.pick(relicPool).id;
  const featuredAnomalyId = rng.pick(WAVE_ANOMALIES).id;

  const compactDate = normalizedKey.replace(/-/g, '');

  return {
    dateKey: normalizedKey,
    code: `PRISM-${compactDate}`,
    seed,
    hullId,
    weaponModId,
    challengeIds,
    starterRelicId,
    featuredAnomalyId,
    targetWave: 15,
    shardBonusMult: GAME_MODE_MAP.daily.rules.shardRewardMult,
  };
}
