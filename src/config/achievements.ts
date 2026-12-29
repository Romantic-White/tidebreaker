/* ==================== 36 Achievements & 16 Starport Lore Archives ==================== */

export type AchievementCategory =
  | 'combat'
  | 'build'
  | 'boss'
  | 'codex'
  | 'mode'
  | 'mastery';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'abyssal';

export type AchievementStatKey =
  | 'totalRuns'
  | 'totalKills'
  | 'bestKills'
  | 'bestChain'
  | 'totalGrazes'
  | 'bestGrazesInRun'
  | 'beaconsCaptured'
  | 'totalFusions'
  | 'bestFusionsInRun'
  | 'maxSynergyTierReached'
  | 'shopPurchasesTotal'
  | 'bestRelicsInRun'
  | 'abyssalRelicsInRun'
  | 'skipsInWinningRun'
  | 'totalBosses'
  | 'uniqueBossesDefeated'
  | 'flawlessBossKills'
  | 'bestBossesInRun'
  | 'abyssBossHighRiskKills'
  | 'codexPct'
  | 'unlockedHullsCount'
  | 'campaignClears'
  | 'endlessBestWave'
  | 'bossRushClears'
  | 'dailyClears'
  | 'metaUpgradesTotalLevel'
  | 'curseClearCount'
  | 'maxCursesWave12'
  | 'maxChallengesCleared'
  | 'manualAimBestWave'
  | 'flawlessWaveStreak'
  | 'reviveBossComeback'
  | 'uniqueRelicsDiscovered'
  | 'overdriveActivations'
  | 'bestWave';

export interface AchievementStatsSnapshot {
  readonly totalRuns?: number;
  readonly totalKills?: number;
  readonly bestKills?: number;
  readonly bestChain?: number;
  readonly totalGrazes?: number;
  readonly bestGrazesInRun?: number;
  readonly beaconsCaptured?: number;
  readonly totalFusions?: number;
  readonly bestFusionsInRun?: number;
  readonly maxSynergyTierReached?: number;
  readonly shopPurchasesTotal?: number;
  readonly bestRelicsInRun?: number;
  readonly abyssalRelicsInRun?: number;
  readonly skipsInWinningRun?: number;
  readonly totalBosses?: number;
  readonly uniqueBossesDefeated?: number;
  readonly flawlessBossKills?: number;
  readonly bestBossesInRun?: number;
  readonly abyssBossHighRiskKills?: number;
  readonly codexPct?: number;
  readonly unlockedHullsCount?: number;
  readonly campaignClears?: number;
  readonly endlessBestWave?: number;
  readonly bossRushClears?: number;
  readonly dailyClears?: number;
  readonly metaUpgradesTotalLevel?: number;
  readonly curseClearCount?: number;
  readonly maxCursesWave12?: number;
  readonly maxChallengesCleared?: number;
  readonly manualAimBestWave?: number;
  readonly flawlessWaveStreak?: number;
  readonly reviveBossComeback?: number;
  readonly uniqueRelicsDiscovered?: number;
  readonly overdriveActivations?: number;
  readonly bestWave?: number;
}

export interface AchievementCondition {
  readonly stat: AchievementStatKey;
  readonly target: number;
}

export type LoreId =
  | 'lore_01_first_light'
  | 'lore_02_prism_dock'
  | 'lore_03_refraction_ring'
  | 'lore_04_aurora_test'
  | 'lore_05_helios_retro'
  | 'lore_06_fission_breach'
  | 'lore_07_valkyrie_escort'
  | 'lore_08_chrono_echo'
  | 'lore_09_reaper_scrap'
  | 'lore_10_singularity_well'
  | 'lore_11_forbidden_seals'
  | 'lore_12_astral_broker'
  | 'lore_13_omega_signal'
  | 'lore_14_abyss_origin'
  | 'lore_15_daily_beacon'
  | 'lore_16_last_blackbox';

export type AchievementId =
  // Combat (6)
  | 'ach_first_sortie'
  | 'ach_kills_500'
  | 'ach_kills_5000_run'
  | 'ach_chain_500'
  | 'ach_graze_100'
  | 'ach_graze_80_run'
  // Build & Economy (8)
  | 'ach_beacon_15'
  | 'ach_first_fusion'
  | 'ach_three_fusions_run'
  | 'ach_synergy_tier6'
  | 'ach_shop_20'
  | 'ach_relics_8_run'
  | 'ach_abyssal_2_run'
  | 'ach_minimalist_skip'
  // Bosses (6)
  | 'ach_first_boss'
  | 'ach_all_12_bosses'
  | 'ach_flawless_boss'
  | 'ach_6_bosses_run'
  | 'ach_30_bosses_total'
  | 'ach_abyss_high_risk'
  // Codex & Hangar (5)
  | 'ach_codex_25'
  | 'ach_codex_50'
  | 'ach_codex_75'
  | 'ach_codex_100'
  | 'ach_all_7_hulls'
  // Modes & Meta (6)
  | 'ach_campaign_clear'
  | 'ach_endless_25'
  | 'ach_endless_40'
  | 'ach_boss_rush_clear'
  | 'ach_daily_clear'
  | 'ach_meta_40'
  // Mastery & Curses (5)
  | 'ach_curse_clear'
  | 'ach_triple_curse_w12'
  | 'ach_challenges_3_clear'
  | 'ach_challenges_5_clear'
  | 'ach_manual_w10';

export interface AchievementDef {
  readonly id: AchievementId;
  readonly name: string;
  readonly category: AchievementCategory;
  readonly tier: AchievementTier;
  readonly glyph: string;
  readonly accentColor: string;
  readonly description: string;
  readonly condition: AchievementCondition;
  readonly shardReward: number;
  readonly unlocksLoreId: LoreId | null;
}

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  combat: '战区机动',
  build: '构筑与商站',
  boss: '首领猎杀',
  codex: '星图与机库',
  mode: '模式攻坚',
  mastery: '禁忌与极限',
};

export const ACHIEVEMENT_DEFS: readonly AchievementDef[] = [
  // ==================== 战区机动 (6) ====================
  {
    id: 'ach_first_sortie',
    name: '初离锚泊位',
    category: 'combat',
    tier: 'bronze',
    glyph: '◈',
    accentColor: '#20e3d0',
    description: '完成首次出击并回传战区黑匣子记录',
    condition: { stat: 'totalRuns', target: 1 },
    shardReward: 25,
    unlocksLoreId: 'lore_01_first_light',
  },
  {
    id: 'ach_kills_500',
    name: '撕开初潮',
    category: 'combat',
    tier: 'bronze',
    glyph: '✦',
    accentColor: '#38e8ff',
    description: '累计击破 500 台几何敌机',
    condition: { stat: 'totalKills', target: 500 },
    shardReward: 35,
    unlocksLoreId: 'lore_02_prism_dock',
  },
  {
    id: 'ach_kills_5000_run',
    name: '万机清扫',
    category: 'combat',
    tier: 'gold',
    glyph: '✹',
    accentColor: '#ff5d8f',
    description: '单局击破数量达到 5,000 台',
    condition: { stat: 'bestKills', target: 5000 },
    shardReward: 150,
    unlocksLoreId: null,
  },
  {
    id: 'ach_chain_500',
    name: '不绝弦音',
    category: 'combat',
    tier: 'silver',
    glyph: '∞',
    accentColor: '#ffd166',
    description: '单局最高连击达到 500',
    condition: { stat: 'bestChain', target: 500 },
    shardReward: 80,
    unlocksLoreId: 'lore_03_refraction_ring',
  },
  {
    id: 'ach_graze_100',
    name: '贴弹飞行',
    category: 'combat',
    tier: 'bronze',
    glyph: '»',
    accentColor: '#38bdf8',
    description: '累计触发 100 次近身擦弹',
    condition: { stat: 'totalGrazes', target: 100 },
    shardReward: 45,
    unlocksLoreId: 'lore_04_aurora_test',
  },
  {
    id: 'ach_graze_80_run',
    name: '弹缝穿针',
    category: 'combat',
    tier: 'silver',
    glyph: '⚡',
    accentColor: '#c084fc',
    description: '单局内完成 80 次近身擦弹',
    condition: { stat: 'bestGrazesInRun', target: 80 },
    shardReward: 95,
    unlocksLoreId: null,
  },

  // ==================== 构筑与商站 (8) ====================
  {
    id: 'ach_beacon_15',
    name: '信号接管',
    category: 'build',
    tier: 'bronze',
    glyph: '△',
    accentColor: '#4ade80',
    description: '累计占领或拆取 15 座战区信标与补给舱',
    condition: { stat: 'beaconsCaptured', target: 15 },
    shardReward: 50,
    unlocksLoreId: 'lore_07_valkyrie_escort',
  },
  {
    id: 'ach_first_fusion',
    name: '双技合鸣',
    category: 'build',
    tier: 'bronze',
    glyph: '⚒',
    accentColor: '#ffd166',
    description: '首次在战局内激活 1 项双技高阶融合',
    condition: { stat: 'totalFusions', target: 1 },
    shardReward: 50,
    unlocksLoreId: 'lore_05_helios_retro',
  },
  {
    id: 'ach_three_fusions_run',
    name: '棱镜熔炉师',
    category: 'build',
    tier: 'gold',
    glyph: '☀',
    accentColor: '#ff9f43',
    description: '单局同时激活 3 项高阶双技融合',
    condition: { stat: 'bestFusionsInRun', target: 3 },
    shardReward: 160,
    unlocksLoreId: null,
  },
  {
    id: 'ach_synergy_tier6',
    name: '流派登顶',
    category: 'build',
    tier: 'silver',
    glyph: '⟐',
    accentColor: '#f472ff',
    description: '任意 1 支流派羁绊点亮最高 6 阶效果',
    condition: { stat: 'maxSynergyTierReached', target: 3 },
    shardReward: 110,
    unlocksLoreId: null,
  },
  {
    id: 'ach_shop_20',
    name: '星界常客',
    category: 'build',
    tier: 'bronze',
    glyph: '⬡',
    accentColor: '#fbbf24',
    description: '累计在星界商站或熔炉完成 20 次交易',
    condition: { stat: 'shopPurchasesTotal', target: 20 },
    shardReward: 55,
    unlocksLoreId: 'lore_12_astral_broker',
  },
  {
    id: 'ach_relics_8_run',
    name: '奇物满舱',
    category: 'build',
    tier: 'silver',
    glyph: '❖',
    accentColor: '#c084fc',
    description: '单局同时携带 8 件棱镜奇物',
    condition: { stat: 'bestRelicsInRun', target: 8 },
    shardReward: 100,
    unlocksLoreId: null,
  },
  {
    id: 'ach_abyssal_2_run',
    name: '圣渊双核',
    category: 'build',
    tier: 'gold',
    glyph: '◉',
    accentColor: '#ffd166',
    description: '单局同时持有 2 件圣渊阶奇物',
    condition: { stat: 'abyssalRelicsInRun', target: 2 },
    shardReward: 175,
    unlocksLoreId: null,
  },
  {
    id: 'ach_minimalist_skip',
    name: '精兵简政',
    category: 'build',
    tier: 'silver',
    glyph: '⏭',
    accentColor: '#36f2b4',
    description: '单局跳过至少 3 次升级协议并成功通关',
    condition: { stat: 'skipsInWinningRun', target: 3 },
    shardReward: 120,
    unlocksLoreId: null,
  },

  // ==================== 首领猎杀 (6) ====================
  {
    id: 'ach_first_boss',
    name: '初破巨核',
    category: 'boss',
    tier: 'bronze',
    glyph: '♛',
    accentColor: '#ff4791',
    description: '击破任意 1 位扇区首领',
    condition: { stat: 'totalBosses', target: 1 },
    shardReward: 40,
    unlocksLoreId: 'lore_06_fission_breach',
  },
  {
    id: 'ach_all_12_bosses',
    name: '全核猎杀令',
    category: 'boss',
    tier: 'gold',
    glyph: '✴',
    accentColor: '#ffd166',
    description: '击破全部 12 位不同构型的首领',
    condition: { stat: 'uniqueBossesDefeated', target: 12 },
    shardReward: 220,
    unlocksLoreId: 'lore_13_omega_signal',
  },
  {
    id: 'ach_flawless_boss',
    name: '零伤斩首',
    category: 'boss',
    tier: 'gold',
    glyph: '⛨',
    accentColor: '#38f6ff',
    description: '不受任何船体生命伤害击破任意 1 位首领',
    condition: { stat: 'flawlessBossKills', target: 1 },
    shardReward: 165,
    unlocksLoreId: 'lore_08_chrono_echo',
  },
  {
    id: 'ach_6_bosses_run',
    name: '连斩六核',
    category: 'boss',
    tier: 'silver',
    glyph: '☽',
    accentColor: '#ff8a3d',
    description: '单局内击破 6 位首领',
    condition: { stat: 'bestBossesInRun', target: 6 },
    shardReward: 115,
    unlocksLoreId: null,
  },
  {
    id: 'ach_30_bosses_total',
    name: '巨构拆解专家',
    category: 'boss',
    tier: 'silver',
    glyph: '☤',
    accentColor: '#fb7185',
    description: '累计击破 30 位首领',
    condition: { stat: 'totalBosses', target: 30 },
    shardReward: 125,
    unlocksLoreId: 'lore_09_reaper_scrap',
  },
  {
    id: 'ach_abyss_high_risk',
    name: '危境屠帝',
    category: 'boss',
    tier: 'abyssal',
    glyph: '☀',
    accentColor: '#ffd166',
    description: '在至少开启 2 项极限协议下击破第 15 波棱镜圣渊帝核',
    condition: { stat: 'abyssBossHighRiskKills', target: 1 },
    shardReward: 260,
    unlocksLoreId: null,
  },

  // ==================== 星图与机库 (5) ====================
  {
    id: 'ach_codex_25',
    name: '测绘初稿',
    category: 'codex',
    tier: 'bronze',
    glyph: '◎',
    accentColor: '#38e8ff',
    description: '战区图鉴收集度达到 25%',
    condition: { stat: 'codexPct', target: 25 },
    shardReward: 50,
    unlocksLoreId: null,
  },
  {
    id: 'ach_codex_50',
    name: '半壁星图',
    category: 'codex',
    tier: 'silver',
    glyph: '◈',
    accentColor: '#67e8f9',
    description: '战区图鉴收集度达到 50%',
    condition: { stat: 'codexPct', target: 50 },
    shardReward: 110,
    unlocksLoreId: null,
  },
  {
    id: 'ach_codex_75',
    name: '深空博物员',
    category: 'codex',
    tier: 'gold',
    glyph: '⬨',
    accentColor: '#c084fc',
    description: '战区图鉴收集度达到 75%',
    condition: { stat: 'codexPct', target: 75 },
    shardReward: 185,
    unlocksLoreId: null,
  },
  {
    id: 'ach_codex_100',
    name: '全谱归档',
    category: 'codex',
    tier: 'abyssal',
    glyph: '✦',
    accentColor: '#ffd166',
    description: '完成全部 140 项战区图鉴收录（100%）',
    condition: { stat: 'codexPct', target: 100 },
    shardReward: 300,
    unlocksLoreId: 'lore_16_last_blackbox',
  },
  {
    id: 'ach_all_7_hulls',
    name: '全舰列装',
    category: 'codex',
    tier: 'gold',
    glyph: '⫸',
    accentColor: '#5eead4',
    description: '解锁机库全部 7 架战舰机体',
    condition: { stat: 'unlockedHullsCount', target: 7 },
    shardReward: 200,
    unlocksLoreId: null,
  },

  // ==================== 模式攻坚 (6) ====================
  {
    id: 'ach_campaign_clear',
    name: '圣渊归航',
    category: 'mode',
    tier: 'silver',
    glyph: '◈',
    accentColor: '#20e3d0',
    description: '通关标准战役全部 15 波',
    condition: { stat: 'campaignClears', target: 1 },
    shardReward: 120,
    unlocksLoreId: 'lore_14_abyss_origin',
  },
  {
    id: 'ach_endless_25',
    name: '越界守望',
    category: 'mode',
    tier: 'gold',
    glyph: '∞',
    accentColor: '#c084fc',
    description: '在无尽狂潮或深潜模式抵达第 25 波',
    condition: { stat: 'endlessBestWave', target: 25 },
    shardReward: 170,
    unlocksLoreId: 'lore_10_singularity_well',
  },
  {
    id: 'ach_endless_40',
    name: '无尽视界',
    category: 'mode',
    tier: 'abyssal',
    glyph: '◉',
    accentColor: '#ff52c8',
    description: '在无尽狂潮模式坚持抵达第 40 波',
    condition: { stat: 'endlessBestWave', target: 40 },
    shardReward: 280,
    unlocksLoreId: null,
  },
  {
    id: 'ach_boss_rush_clear',
    name: '十二核清道夫',
    category: 'mode',
    tier: 'gold',
    glyph: '♛',
    accentColor: '#ffd166',
    description: '打通首领连战模式全部 12 场巨核对决',
    condition: { stat: 'bossRushClears', target: 1 },
    shardReward: 210,
    unlocksLoreId: null,
  },
  {
    id: 'ach_daily_clear',
    name: '同频校标',
    category: 'mode',
    tier: 'silver',
    glyph: '⌖',
    accentColor: '#ff5d8f',
    description: '通关任意 1 期每日校标赛',
    condition: { stat: 'dailyClears', target: 1 },
    shardReward: 115,
    unlocksLoreId: 'lore_15_daily_beacon',
  },
  {
    id: 'ach_meta_40',
    name: '满编船坞',
    category: 'mode',
    tier: 'silver',
    glyph: '✚',
    accentColor: '#36f2b4',
    description: '星港永久强化累计升级达到 40 级',
    condition: { stat: 'metaUpgradesTotalLevel', target: 40 },
    shardReward: 100,
    unlocksLoreId: null,
  },

  // ==================== 禁忌与极限 (5) ====================
  {
    id: 'ach_curse_clear',
    name: '黑契生还者',
    category: 'mastery',
    tier: 'silver',
    glyph: '⊘',
    accentColor: '#f43f5e',
    description: '携带至少 1 项禁忌契约通关战役或首领连战',
    condition: { stat: 'curseClearCount', target: 1 },
    shardReward: 120,
    unlocksLoreId: 'lore_11_forbidden_seals',
  },
  {
    id: 'ach_triple_curse_w12',
    name: '三契代行',
    category: 'mastery',
    tier: 'gold',
    glyph: '✹',
    accentColor: '#ff4757',
    description: '单局同时背负 3 项禁忌契约推进至第 12 波',
    condition: { stat: 'maxCursesWave12', target: 3 },
    shardReward: 210,
    unlocksLoreId: null,
  },
  {
    id: 'ach_challenges_3_clear',
    name: '绝境破局',
    category: 'mastery',
    tier: 'gold',
    glyph: '⚡',
    accentColor: '#ff9642',
    description: '同时启用至少 3 项极限挑战协议通关',
    condition: { stat: 'maxChallengesCleared', target: 3 },
    shardReward: 185,
    unlocksLoreId: null,
  },
  {
    id: 'ach_challenges_5_clear',
    name: '炼狱行者',
    category: 'mastery',
    tier: 'abyssal',
    glyph: '❖',
    accentColor: '#ffd166',
    description: '同时启用至少 5 项极限挑战协议通关（超维炼狱）',
    condition: { stat: 'maxChallengesCleared', target: 5 },
    shardReward: 300,
    unlocksLoreId: null,
  },
  {
    id: 'ach_manual_w10',
    name: '纯手工火控',
    category: 'mastery',
    tier: 'silver',
    glyph: '⌖',
    accentColor: '#38f6ff',
    description: '全程手动瞄准或佩戴盲眼猎手抵达第 10 波',
    condition: { stat: 'manualAimBestWave', target: 10 },
    shardReward: 105,
    unlocksLoreId: null,
  },
];

export const ALL_ACHIEVEMENT_IDS: readonly AchievementId[] = ACHIEVEMENT_DEFS.map((a) => a.id);

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENT_DEFS.map((a) => [a.id, a]),
) as Record<AchievementId, AchievementDef>;

const VALID_ACHIEVEMENT_SET = new Set<string>(ALL_ACHIEVEMENT_IDS);

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && VALID_ACHIEVEMENT_SET.has(value);
}

export interface AchievementProgressInfo {
  readonly current: number;
  readonly target: number;
  readonly ratio: number;
  readonly met: boolean;
}

export function getAchievementProgress(
  def: AchievementDef,
  stats: AchievementStatsSnapshot,
): AchievementProgressInfo {
  const raw = stats[def.condition.stat];
  const current = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, raw) : 0;
  const target = Math.max(1, def.condition.target);
  return {
    current: Math.min(current, target),
    target,
    ratio: Math.min(1, current / target),
    met: current >= target,
  };
}

/**
 * Evaluates all 36 achievements against `stats` and returns newly unlocked IDs
 * plus total shard rewards earned from this batch.
 */
export function evaluateAchievements(
  stats: AchievementStatsSnapshot,
  alreadyUnlocked: ReadonlySet<AchievementId> | readonly AchievementId[],
): { readonly newlyUnlocked: AchievementId[]; readonly rewardShards: number } {
  const owned =
    alreadyUnlocked instanceof Set ? alreadyUnlocked : new Set<AchievementId>(alreadyUnlocked);
  const newlyUnlocked: AchievementId[] = [];
  let rewardShards = 0;

  for (let i = 0; i < ACHIEVEMENT_DEFS.length; i++) {
    const def = ACHIEVEMENT_DEFS[i];
    if (owned.has(def.id)) continue;
    if (getAchievementProgress(def, stats).met) {
      newlyUnlocked.push(def.id);
      rewardShards += def.shardReward;
    }
  }

  return { newlyUnlocked, rewardShards };
}

/* ==================== 16 Classified Starport & Black-Box Lore Entries ==================== */

export type LoreChapterTag = '初棱' | '折光' | '裂辉' | '奇点' | '圣渊' | '星港密档';

export interface LoreEntry {
  readonly id: LoreId;
  readonly index: number;
  readonly code: string;
  readonly title: string;
  readonly chapter: LoreChapterTag;
  readonly source: string;
  readonly dateTag: string;
  readonly unlockAchievementId: AchievementId;
  readonly unlockHint: string;
  readonly body: string;
}

export const LORE_ENTRIES: readonly LoreEntry[] = [
  {
    id: 'lore_01_first_light',
    index: 1,
    code: 'LOG-01',
    title: '第一束偏折回波',
    chapter: '初棱',
    source: '第 4 号测绘站值班日志',
    dateTag: 'ST-412.03',
    unlockAchievementId: 'ach_first_sortie',
    unlockHint: '达成成就「初离锚泊位」解锁',
    body: '起初所有人都以为那是普通耀斑。直到光学望远镜拍到光束在真空里折成九十度直角，像一把透明尺子量过外环航标。三小时后，第一批四方形晶壳顺着折光带漂进了初棱防线，没有引擎尾焰，只靠啃噬星际尘埃自我复制。',
  },
  {
    id: 'lore_02_prism_dock',
    index: 2,
    code: 'LOG-02',
    title: '棱镜星港紧急改装令',
    chapter: '初棱',
    source: '星港船坞总工备忘',
    dateTag: 'ST-412.09',
    unlockAchievementId: 'ach_kills_500',
    unlockHint: '达成成就「撕开初潮」解锁',
    body: '旧舰队的主力巡洋舰在第一周就折损过半——炮塔转得太慢，根本咬不住万级规模的几何集群。我们把民用高速矿艇的龙骨切短两米，装上双联折光针炮，这就是 PRISM-01。不指望它扛住齐射，只要机师还活着，它就能把缺口撕开。',
  },
  {
    id: 'lore_03_refraction_ring',
    index: 3,
    code: 'LOG-03',
    title: '折光环的镜面死区',
    chapter: '折光',
    source: '航道校准员通话录音',
    dateTag: 'ST-413.11',
    unlockAchievementId: 'ach_chain_500',
    unlockHint: '达成成就「不绝弦音」解锁',
    body: '跨过初棱浮标就是折光区。这里的空间曲率被巨核反复打磨，子弹飞出八百米会自己拐弯。别信激光测距仪给的直线距离，记住一条铁律：光弹擦过舱盖时会把多余能量倒灌进反应堆，老手都靠贴弹过载硬冲过去。',
  },
  {
    id: 'lore_04_aurora_test',
    index: 4,
    code: 'LOG-04',
    title: 'AURORA-X 试飞报废单',
    chapter: '折光',
    source: '第三试飞队事故归档',
    dateTag: 'ST-413.27',
    unlockAchievementId: 'ach_graze_100',
    unlockHint: '达成成就「贴弹飞行」解锁',
    body: '三号原型机在折光区跑出了 1.18 倍过载航速，冲刺尾流甚至把两座测试浮标切成了碎渣。试飞员落地时手还在抖，但他拒签报废单，只留下一句话：「把主炮换成近距霰射针，这玩意儿不是拿来对射的，是拿来从弹缝里插进敌阵心窝的。」',
  },
  {
    id: 'lore_05_helios_retro',
    index: 5,
    code: 'LOG-05',
    title: '恒星炮台的塞入方案',
    chapter: '裂辉',
    source: '重工三厂焊装记录',
    dateTag: 'ST-414.04',
    unlockAchievementId: 'ach_first_fusion',
    unlockHint: '达成成就「双技合鸣」解锁',
    body: '六维矩阵挡住了补给线整整十九天。常规针炮打在它的六面盾上只冒白烟，我们干脆拆了退役护卫舰的恒星脉冲主炮，直接焊死在突击艇中轴上。重心前倾、转向变笨，但第一发贯穿试射就把三层模拟盾打了个对穿。代号就叫 HELIOS-V。',
  },
  {
    id: 'lore_06_fission_breach',
    index: 6,
    code: 'LOG-06',
    title: '裂辉扇区失守电文',
    chapter: '裂辉',
    source: '七号前哨站末次广播',
    dateTag: 'ST-414.19',
    unlockAchievementId: 'ach_first_boss',
    unlockHint: '达成成就「初破巨核」解锁',
    body: '我们打爆了那颗紫色母核，欢呼声还没停，残骸就裂成了四百块带追踪齿的碎晶。更糟的是，它们把十四号船坞失联的工程护盾与工业拆解锯全拼在了自己身上。光潮不是在派兵，它在回收我们的铁皮重新拼积木。',
  },
  {
    id: 'lore_07_valkyrie_escort',
    index: 7,
    code: 'LOG-07',
    title: '苍穹母舰自动护航协议',
    chapter: '裂辉',
    source: '舰载 AI 行为审定表',
    dateTag: 'ST-415.02',
    unlockAchievementId: 'ach_beacon_15',
    unlockHint: '达成成就「信号接管」解锁',
    body: '人眼在裂辉区撑不过二十分钟就会被密集闪烁拖垮反应。VALKYRIE-S 干脆取消了大部分前射炮口，把船腹改成三联蜂群弹射槽。机师只管抢占战区信标、标出高危母巢，剩下的收尾交给机载截击机自动啃干净。',
  },
  {
    id: 'lore_08_chrono_echo',
    index: 8,
    code: 'LOG-08',
    title: '慢了 0.8 秒的残影',
    chapter: '奇点',
    source: '相移实验室加密简报',
    dateTag: 'ST-415.16',
    unlockAchievementId: 'ach_flawless_boss',
    unlockHint: '达成成就「零伤斩首」解锁',
    body: 'CHRONOS-K 的试航录像把审查组看沉默了：高速闪避后，原地留下的蓝白残影竟然把三发迎面飞来的狙击弹弹了回去。工程师解释那不是全息投影，而是折叠在局部时间褶皱里的旧外壳质量。副作用是仪表盘时间总会比星港慢半拍。',
  },
  {
    id: 'lore_09_reaper_scrap',
    index: 9,
    code: 'LOG-09',
    title: '黑市船坞的绯红疯子',
    chapter: '星港密档',
    source: '港区稽查处查扣清单',
    dateTag: 'ST-415.29',
    unlockAchievementId: 'ach_30_bosses_total',
    unlockHint: '达成成就「巨构拆解专家」解锁',
    body: '这架无编号改装艇被查扣三次，每次都在出击前夜被匿名赎走。它拆掉了远程火控，前缘焊着一对超高频裂解刃发生器。甲板越破、电路越红，刀波切得越狠。黑匣子证明，机师靠贴脸斩碎敌机抽回的游离电荷硬扛了整场奇点风暴。',
  },
  {
    id: 'lore_10_singularity_well',
    index: 10,
    code: 'LOG-10',
    title: '奇点井底的听诊记录',
    chapter: '奇点',
    source: '深潜探测器回传音频',
    dateTag: 'ST-416.08',
    unlockAchievementId: 'ach_endless_25',
    unlockHint: '达成成就「越界守望」解锁',
    body: '过了第 12 波界碑，星图上的参照恒星全部扭成环状。探测器在解体前截获了一段极有规律的十二拍脉冲，像一座失控的宇宙节拍器。奇点漩涡与虚空超立方只是守门栅栏，真正让所有光潮同频起振的东西藏在更深处。',
  },
  {
    id: 'lore_11_forbidden_seals',
    index: 11,
    code: 'LOG-11',
    title: '关于禁止签发黑契的通告',
    chapter: '星港密档',
    source: '星港安全委员会三号令',
    dateTag: 'ST-416.14',
    unlockAchievementId: 'ach_curse_clear',
    unlockHint: '达成成就「黑契生还者」解锁',
    body: '严禁任何机师私自解锁「玻璃奇点」「裂核狂战」等八项非法改机脚本。上述协议通过永久锁定生命冗余、关闭索敌辅助或篡改诱饵频段换取危险出力。签字即视为放弃医疗搜救权——不过话虽如此，补给官从来没停过向返航者发放双倍赏金。',
  },
  {
    id: 'lore_12_astral_broker',
    index: 12,
    code: 'LOG-12',
    title: '星界商站的移动船壳',
    chapter: '星港密档',
    source: '匿名货舱通信截录',
    dateTag: 'ST-416.22',
    unlockAchievementId: 'ach_shop_20',
    unlockHint: '达成成就「星界常客」解锁',
    body: '没人搞清楚那艘无标志驳船是怎么在每三波间隙准时切进战区的。老板不收星港信用点，只要刚从敌机残骸刮下来的热星尘。只要货够，他连旧帝国的终焉棱镜核都敢当场开箱，还能顺手替你把两套互不兼容的协议熔焊成一体。',
  },
  {
    id: 'lore_13_omega_signal',
    index: 13,
    code: 'LOG-13',
    title: 'HYPER-Ω 与神座同频警告',
    chapter: '奇点',
    source: '频谱分析室特急电报',
    dateTag: 'ST-417.01',
    unlockAchievementId: 'ach_all_12_bosses',
    unlockHint: '达成成就「全核猎杀令」解锁',
    body: '对照十二位巨核领主的残骸谱线后，我们发现了不该出现的一幕：星港压箱底的实验舰 HYPER-Ω，其核心谐振频率与十二环棱镜神座完全重合。它不是人类从零造出来的战舰，而是早年坠落在外环的一枚未孵化种子。',
  },
  {
    id: 'lore_14_abyss_origin',
    index: 14,
    code: 'LOG-14',
    title: '圣渊不是舰队，是校准器',
    chapter: '圣渊',
    source: '第 15 波突击队解密报告',
    dateTag: 'ST-417.13',
    unlockAchievementId: 'ach_campaign_clear',
    unlockHint: '达成成就「圣渊归航」解锁',
    body: '打穿棱镜圣渊帝核的外层十二道护盾后，核心内部没有任何驾驶舱或生物痕迹，只有一套不断重绘几何网格的光学阵列。它把整片星域当作一块偏了焦的镜片，把一切不规则的有机文明视作杂散噪点——所谓狂潮，不过是它在执行全空域擦除。',
  },
  {
    id: 'lore_15_daily_beacon',
    index: 15,
    code: 'LOG-15',
    title: '零点同步校标计划',
    chapter: '星港密档',
    source: '联合指挥部战术简令',
    dateTag: 'ST-417.20',
    unlockAchievementId: 'ach_daily_clear',
    unlockHint: '达成成就「同频校标」解锁',
    body: '圣渊每逢标准时零点都会重写一次空间折射密钥，所有航道参数随之洗牌。星港决定同步锁定同一组密钥与配装，把王牌机师放进完全一致的模拟潮口里试跑。活得最远的那条航线，就是第二天全舰队的突围蓝本。',
  },
  {
    id: 'lore_16_last_blackbox',
    index: 16,
    code: 'LOG-16',
    title: '写给下一位出舱机师',
    chapter: '圣渊',
    source: '00 号黑匣子终稿',
    dateTag: 'ST-418.01',
    unlockAchievementId: 'ach_codex_100',
    unlockHint: '达成成就「全谱归档」解锁',
    body: '如果你读到这条记录，说明全部一百四十份几何谱线、奇物、黑契与舰型都已归档完毕。帝核被击碎后并不会彻底消失，它只会在无尽深空里以更快的节拍重新聚拢。别把这当成坏消息——至少这一次，手握棱镜与熔炉的人是我们。舱门解锁，祝返航。',
  },
];

export const ALL_LORE_IDS: readonly LoreId[] = LORE_ENTRIES.map((l) => l.id);

export const LORE_MAP: Record<LoreId, LoreEntry> = Object.fromEntries(
  LORE_ENTRIES.map((l) => [l.id, l]),
) as Record<LoreId, LoreEntry>;

const VALID_LORE_SET = new Set<string>(ALL_LORE_IDS);

export function isLoreId(value: unknown): value is LoreId {
  return typeof value === 'string' && VALID_LORE_SET.has(value);
}

/**
 * Computes all unlocked lore IDs derived from the player's unlocked achievements.
 */
export function getUnlockedLoreIds(
  unlockedAchievements: ReadonlySet<AchievementId> | readonly AchievementId[],
): LoreId[] {
  const owned =
    unlockedAchievements instanceof Set
      ? unlockedAchievements
      : new Set<AchievementId>(unlockedAchievements);
  const out: LoreId[] = [];
  for (let i = 0; i < LORE_ENTRIES.length; i++) {
    const entry = LORE_ENTRIES[i];
    if (owned.has(entry.unlockAchievementId)) {
      out.push(entry.id);
    }
  }
  return out;
}
