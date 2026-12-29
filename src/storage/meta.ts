import {
  computeMetaBonusesFromLevels,
  createDefaultMetaLevels,
  getMetaUpgradeCost,
  META_UPGRADE_MAP,
  META_UPGRADES,
  MetaBonuses,
  MetaLevels,
  MetaUpgradeId,
} from '../config/metaUpgrades.ts';

export type { MetaBonuses, MetaLevels, MetaUpgradeId };

export const META_STORAGE_KEY = 'tidebreaker_v03_meta';

export interface MetaState {
  shards: number;
  totalShardsEarned: number;
  totalRuns: number;
  bestWave: number;
  bestKills: number;
  bestBosses: number;
  levels: MetaLevels;
}

export interface RunShardStats {
  wave: number;
  bossesDefeated: number;
  kills: number;
  timeSec?: number;
  maxChain?: number;
  won?: boolean;
  shardGainMult?: number;
}

export interface PurchaseMetaResult {
  readonly ok: boolean;
  readonly state: MetaState;
  readonly cost: number;
  readonly newLevel: number;
}

export function createDefaultMetaState(): MetaState {
  return {
    shards: 0,
    totalShardsEarned: 0,
    totalRuns: 0,
    bestWave: 0,
    bestKills: 0,
    bestBosses: 0,
    levels: createDefaultMetaLevels(),
  };
}

function sanitizeNonNegInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

export function loadMeta(): MetaState {
  const fallback = createDefaultMetaState();
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MetaState>;
    const rawLevels = (parsed.levels ?? {}) as Partial<Record<MetaUpgradeId, unknown>>;
    const levels = createDefaultMetaLevels();
    for (const def of META_UPGRADES) {
      const lv = sanitizeNonNegInt(rawLevels[def.id]);
      levels[def.id] = Math.min(def.maxLevel, lv);
    }
    return {
      shards: sanitizeNonNegInt(parsed.shards),
      totalShardsEarned: sanitizeNonNegInt(parsed.totalShardsEarned),
      totalRuns: sanitizeNonNegInt(parsed.totalRuns),
      bestWave: sanitizeNonNegInt(parsed.bestWave),
      bestKills: sanitizeNonNegInt(parsed.bestKills),
      bestBosses: sanitizeNonNegInt(parsed.bestBosses),
      levels,
    };
  } catch {
    return fallback;
  }
}

export function saveMeta(state: MetaState): void {
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function computeMetaBonuses(state: MetaState): MetaBonuses {
  return computeMetaBonusesFromLevels(state.levels);
}

export function purchaseMetaUpgrade(state: MetaState, id: MetaUpgradeId): PurchaseMetaResult {
  const currentLevel = state.levels[id] ?? 0;
  const cost = getMetaUpgradeCost(id, currentLevel);
  if (cost === null || state.shards < cost) {
    return { ok: false, state, cost: cost ?? 0, newLevel: currentLevel };
  }
  const newLevel = currentLevel + 1;
  const nextState: MetaState = {
    ...state,
    shards: state.shards - cost,
    levels: {
      ...state.levels,
      [id]: newLevel,
    },
  };
  saveMeta(nextState);
  return { ok: true, state: nextState, cost, newLevel };
}

export function calcRunShardsReward(stats: RunShardStats): number {
  const wave = Math.max(0, Math.floor(stats.wave));
  const bosses = Math.max(0, Math.floor(stats.bossesDefeated));
  const kills = Math.max(0, Math.floor(stats.kills));
  const mult = Math.max(1, stats.shardGainMult ?? 1);

  // Do not grant shards before the player actually defeats an enemy, boss, or clears wave 1
  if (kills === 0 && bosses === 0 && wave <= 1 && !stats.won) {
    return 0;
  }

  const waveBase = wave > 0 ? 4 + Math.max(0, wave - 1) * 6 : 0;
  const bossBase = bosses * 16;
  // Diminishing-return sqrt scaling capped by wave progress prevents 10k+ swarm kills from exploding economy
  const killBase = Math.min(Math.floor(Math.sqrt(kills) * 0.28), 8 + Math.max(1, wave) * 5);
  const chainBase = Math.min(
    Math.floor(Math.sqrt(Math.max(0, stats.maxChain ?? 0)) * 0.25),
    4 + Math.max(1, wave) * 2,
  );
  const winBonus = stats.won ? 40 : 0;

  const raw = (waveBase + bossBase + killBase + chainBase + winBonus) * Math.min(6.0, mult);
  return Math.max(5, Math.floor(raw));
}

/**
 * Grants bonus Tide Shards from achievements, codex milestones, or treasure drops,
 * updating both `shards` and `totalShardsEarned` and persisting immediately.
 */
export function grantMetaShards(state: MetaState, amount: number): MetaState {
  const gain = sanitizeNonNegInt(amount);
  if (gain <= 0) return state;
  const nextState: MetaState = {
    ...state,
    shards: state.shards + gain,
    totalShardsEarned: state.totalShardsEarned + gain,
  };
  saveMeta(nextState);
  return nextState;
}

export function commitRunToMeta(
  state: MetaState,
  stats: RunShardStats,
  alreadyClaimedShards = 0,
): { state: MetaState; shardsEarned: number; totalRunShards: number } {
  const bonuses = computeMetaBonuses(state);
  const totalRunShards = calcRunShardsReward({
    ...stats,
    shardGainMult: stats.shardGainMult ?? bonuses.shardGainMult,
  });
  const shardsEarned = Math.max(0, totalRunShards - Math.max(0, Math.floor(alreadyClaimedShards)));

  const nextState: MetaState = {
    ...state,
    shards: state.shards + shardsEarned,
    totalShardsEarned: state.totalShardsEarned + shardsEarned,
    totalRuns: alreadyClaimedShards > 0 ? state.totalRuns : state.totalRuns + 1,
    bestWave: Math.max(state.bestWave, Math.floor(stats.wave)),
    bestKills: Math.max(state.bestKills, Math.floor(stats.kills)),
    bestBosses: Math.max(state.bestBosses, Math.floor(stats.bossesDefeated)),
  };
  saveMeta(nextState);
  return { state: nextState, shardsEarned, totalRunShards };
}

export function countAffordableMetaUpgrades(state: MetaState): number {
  let count = 0;
  for (const def of META_UPGRADES) {
    const cost = getMetaUpgradeCost(def.id, state.levels[def.id]);
    if (cost !== null && state.shards >= cost) {
      count += 1;
    }
  }
  return count;
}

export function hasAffordableMetaUpgrade(state: MetaState): boolean {
  return countAffordableMetaUpgrades(state) > 0;
}

export function getMetaTotalProgress(state: MetaState): { current: number; max: number } {
  let current = 0;
  let max = 0;
  for (const def of META_UPGRADES) {
    current += Math.min(def.maxLevel, state.levels[def.id] ?? 0);
    max += def.maxLevel;
  }
  return { current, max };
}

export function getNextMetaUpgradeCost(state: MetaState, id: MetaUpgradeId): number | null {
  return getMetaUpgradeCost(id, state.levels[id] ?? 0);
}

export function isMetaUpgradeMaxed(state: MetaState, id: MetaUpgradeId): boolean {
  return (state.levels[id] ?? 0) >= META_UPGRADE_MAP[id].maxLevel;
}
