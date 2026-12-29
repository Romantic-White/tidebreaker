import {
  ACHIEVEMENT_MAP,
  type AchievementDef,
  type AchievementId,
  type AchievementStatKey,
  type AchievementStatsSnapshot,
  evaluateAchievements,
  getUnlockedLoreIds,
  isAchievementId,
  type LoreId,
} from '../config/achievements.ts';
import { CODEX_MILESTONES, type CodexMilestoneDef } from '../config/codexCatalog.ts';
import { getDailyDateKey } from '../config/modes.ts';

export const ACHIEVEMENTS_STORAGE_KEY = 'prism_surge_achievements_v1';

const MAX_DAILY_HISTORY_ENTRIES = 180;

/**
 * Fully populated mutable stat map matching every key of `AchievementStatsSnapshot`.
 */
export type AchievementStats = Record<AchievementStatKey, number>;

export interface DailyRunRecord {
  bestWave: number;
  bestKills: number;
  cleared: boolean;
  timestamp: number;
}

export interface AchievementStoreState {
  unlocked: Record<string, number>;
  claimed: Record<string, boolean>;
  stats: AchievementStats;
  dailyHistory: Record<string, DailyRunRecord>;
  claimedCodexMilestones: number[];
}

export interface MergeAchievementsOptions {
  /** When true (default), marks newly unlocked achievements as claimed and returns their shards for immediate payout. */
  readonly autoClaim?: boolean;
  readonly now?: number;
}

export interface MergeAchievementsResult {
  readonly state: AchievementStoreState;
  readonly newlyUnlocked: AchievementDef[];
  readonly rewardShards: number;
}

export interface ClaimAchievementsResult {
  readonly state: AchievementStoreState;
  readonly claimedDefs: AchievementDef[];
  readonly rewardShards: number;
}

export interface RecordDailyRunResult {
  readonly state: AchievementStoreState;
  readonly dateKey: string;
  readonly record: DailyRunRecord;
  readonly isFirstClear: boolean;
  readonly isNewBest: boolean;
}

export interface ClaimCodexMilestonesResult {
  readonly state: AchievementStoreState;
  readonly newlyClaimed: CodexMilestoneDef[];
  readonly rewardShards: number;
}

/**
 * Exhaustive merge policy for all 35 achievement stats:
 * - `'add'`: cumulative lifetime totals incremented by each run's delta
 * - `'max'`: single-run records or derived snapshots kept as high-water marks
 */
const STAT_MERGE_MODE: Record<AchievementStatKey, 'add' | 'max'> = {
  totalRuns: 'add',
  totalKills: 'add',
  bestKills: 'max',
  bestChain: 'max',
  totalGrazes: 'add',
  bestGrazesInRun: 'max',
  beaconsCaptured: 'add',
  totalFusions: 'add',
  bestFusionsInRun: 'max',
  maxSynergyTierReached: 'max',
  shopPurchasesTotal: 'add',
  bestRelicsInRun: 'max',
  abyssalRelicsInRun: 'max',
  skipsInWinningRun: 'max',
  totalBosses: 'add',
  uniqueBossesDefeated: 'max',
  flawlessBossKills: 'add',
  bestBossesInRun: 'max',
  abyssBossHighRiskKills: 'add',
  codexPct: 'max',
  unlockedHullsCount: 'max',
  campaignClears: 'add',
  endlessBestWave: 'max',
  bossRushClears: 'add',
  dailyClears: 'add',
  metaUpgradesTotalLevel: 'max',
  curseClearCount: 'add',
  maxCursesWave12: 'max',
  maxChallengesCleared: 'max',
  manualAimBestWave: 'max',
  flawlessWaveStreak: 'max',
  reviveBossComeback: 'add',
  uniqueRelicsDiscovered: 'max',
  overdriveActivations: 'add',
  bestWave: 'max',
};

export const ALL_ACHIEVEMENT_STAT_KEYS: readonly AchievementStatKey[] = Object.keys(
  STAT_MERGE_MODE,
) as AchievementStatKey[];

const VALID_CODEX_MILESTONE_PCTS = new Set<number>(CODEX_MILESTONES.map((m) => m.pct));

function sanitizeNonNegInt(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function sanitizeTimestamp(raw: unknown, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function sanitizeStatValue(key: AchievementStatKey, raw: unknown): number {
  const v = sanitizeNonNegInt(raw);
  return key === 'codexPct' ? Math.min(100, v) : v;
}

export function createEmptyAchievementStats(): AchievementStats {
  const stats = {} as AchievementStats;
  for (let i = 0; i < ALL_ACHIEVEMENT_STAT_KEYS.length; i++) {
    stats[ALL_ACHIEVEMENT_STAT_KEYS[i]] = 0;
  }
  return stats;
}

export function createEmptyAchievementState(): AchievementStoreState {
  return {
    unlocked: {},
    claimed: {},
    stats: createEmptyAchievementStats(),
    dailyHistory: {},
    claimedCodexMilestones: [],
  };
}

export function sanitizeAchievementState(raw: unknown): AchievementStoreState {
  const out = createEmptyAchievementState();
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Partial<AchievementStoreState>;
  const now = Date.now();

  if (obj.unlocked && typeof obj.unlocked === 'object' && !Array.isArray(obj.unlocked)) {
    for (const [id, rawTs] of Object.entries(obj.unlocked as Record<string, unknown>)) {
      if (!isAchievementId(id)) continue;
      if (rawTs === true) {
        out.unlocked[id] = now;
      } else {
        const ts = Number(rawTs);
        if (Number.isFinite(ts) && ts > 0) {
          out.unlocked[id] = Math.floor(ts);
        }
      }
    }
  }

  if (obj.claimed && typeof obj.claimed === 'object' && !Array.isArray(obj.claimed)) {
    for (const [id, rawFlag] of Object.entries(obj.claimed as Record<string, unknown>)) {
      if (!isAchievementId(id) || !rawFlag) continue;
      if (out.unlocked[id] !== undefined) {
        out.claimed[id] = true;
      }
    }
  }

  if (obj.stats && typeof obj.stats === 'object' && !Array.isArray(obj.stats)) {
    const rawStats = obj.stats as Partial<Record<AchievementStatKey, unknown>>;
    for (let i = 0; i < ALL_ACHIEVEMENT_STAT_KEYS.length; i++) {
      const key = ALL_ACHIEVEMENT_STAT_KEYS[i];
      out.stats[key] = sanitizeStatValue(key, rawStats[key]);
    }
  }

  if (obj.dailyHistory && typeof obj.dailyHistory === 'object' && !Array.isArray(obj.dailyHistory)) {
    const validEntries: [string, DailyRunRecord][] = [];
    for (const [rawKey, rawRec] of Object.entries(obj.dailyHistory)) {
      const dateKey = rawKey.trim();
      if (!dateKey || dateKey.length > 32) continue;
      if (!rawRec || typeof rawRec !== 'object' || Array.isArray(rawRec)) continue;
      const rec = rawRec as Partial<DailyRunRecord>;
      validEntries.push([
        dateKey,
        {
          bestWave: Math.max(1, sanitizeNonNegInt(rec.bestWave)),
          bestKills: sanitizeNonNegInt(rec.bestKills),
          cleared: Boolean(rec.cleared),
          timestamp: sanitizeTimestamp(rec.timestamp, now),
        },
      ]);
    }
    validEntries.sort((a, b) => (b[0] > a[0] ? 1 : b[0] < a[0] ? -1 : 0));
    const limit = Math.min(validEntries.length, MAX_DAILY_HISTORY_ENTRIES);
    for (let i = 0; i < limit; i++) {
      const [k, rec] = validEntries[i];
      out.dailyHistory[k] = rec;
    }
  }

  if (Array.isArray(obj.claimedCodexMilestones)) {
    const pctSet = new Set<number>();
    for (let i = 0; i < obj.claimedCodexMilestones.length; i++) {
      const pct = Math.floor(Number(obj.claimedCodexMilestones[i]));
      if (VALID_CODEX_MILESTONE_PCTS.has(pct)) {
        pctSet.add(pct);
      }
    }
    out.claimedCodexMilestones = [...pctSet].sort((a, b) => a - b);
  }

  return out;
}

export function loadAchievementState(): AchievementStoreState {
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return createEmptyAchievementState();
    return sanitizeAchievementState(JSON.parse(raw));
  } catch {
    return createEmptyAchievementState();
  }
}

export function saveAchievementState(state: AchievementStoreState): void {
  const clean = sanitizeAchievementState(state);
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Merges a run's stat deltas/snapshots into persistent achievement stats,
 * evaluates all 36 achievements, marks newly unlocked entries, saves to localStorage,
 * and returns the newly unlocked definitions plus total shard reward to issue.
 */
export function mergeRunStatsAndEvaluate(
  deltaStats: AchievementStatsSnapshot,
  options?: MergeAchievementsOptions,
): MergeAchievementsResult {
  const autoClaim = options?.autoClaim ?? true;
  const now = sanitizeTimestamp(options?.now, Date.now());
  const state = loadAchievementState();
  const nextStats: AchievementStats = { ...state.stats };

  if (deltaStats && typeof deltaStats === 'object') {
    for (let i = 0; i < ALL_ACHIEVEMENT_STAT_KEYS.length; i++) {
      const key = ALL_ACHIEVEMENT_STAT_KEYS[i];
      const raw = deltaStats[key];
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) continue;
      const incoming = sanitizeStatValue(key, raw);
      if (STAT_MERGE_MODE[key] === 'add') {
        nextStats[key] = sanitizeStatValue(key, nextStats[key] + incoming);
      } else {
        nextStats[key] = Math.max(nextStats[key], incoming);
      }
    }
  }

  const alreadyUnlockedIds: AchievementId[] = [];
  for (const id of Object.keys(state.unlocked)) {
    if (isAchievementId(id)) {
      alreadyUnlockedIds.push(id);
    }
  }

  const evaluation = evaluateAchievements(nextStats, alreadyUnlockedIds);
  const nextUnlocked: Record<string, number> = { ...state.unlocked };
  const nextClaimed: Record<string, boolean> = { ...state.claimed };
  const newlyUnlocked: AchievementDef[] = [];

  for (let i = 0; i < evaluation.newlyUnlocked.length; i++) {
    const id = evaluation.newlyUnlocked[i];
    nextUnlocked[id] = now;
    if (autoClaim) {
      nextClaimed[id] = true;
    }
    newlyUnlocked.push(ACHIEVEMENT_MAP[id]);
  }

  const nextState: AchievementStoreState = {
    ...state,
    unlocked: nextUnlocked,
    claimed: nextClaimed,
    stats: nextStats,
  };
  saveAchievementState(nextState);

  return {
    state: nextState,
    newlyUnlocked,
    rewardShards: evaluation.rewardShards,
  };
}

/**
 * Claims an unlocked but not-yet-claimed achievement reward (useful when deferred claiming is used).
 */
export function claimAchievementReward(id: AchievementId): ClaimAchievementsResult {
  const state = loadAchievementState();
  if (!isAchievementId(id) || state.unlocked[id] === undefined || state.claimed[id]) {
    return { state, claimedDefs: [], rewardShards: 0 };
  }
  const def = ACHIEVEMENT_MAP[id];
  const nextState: AchievementStoreState = {
    ...state,
    claimed: {
      ...state.claimed,
      [id]: true,
    },
  };
  saveAchievementState(nextState);
  return {
    state: nextState,
    claimedDefs: [def],
    rewardShards: def.shardReward,
  };
}

/**
 * Claims all unlocked but not-yet-claimed achievement rewards in one batch.
 */
export function claimAllUnclaimedAchievements(): ClaimAchievementsResult {
  const state = loadAchievementState();
  const nextClaimed: Record<string, boolean> = { ...state.claimed };
  const claimedDefs: AchievementDef[] = [];
  let rewardShards = 0;

  for (const id of Object.keys(state.unlocked)) {
    if (!isAchievementId(id) || nextClaimed[id]) continue;
    const def = ACHIEVEMENT_MAP[id];
    nextClaimed[id] = true;
    claimedDefs.push(def);
    rewardShards += def.shardReward;
  }

  if (claimedDefs.length === 0) {
    return { state, claimedDefs: [], rewardShards: 0 };
  }

  const nextState: AchievementStoreState = {
    ...state,
    claimed: nextClaimed,
  };
  saveAchievementState(nextState);
  return { state: nextState, claimedDefs, rewardShards };
}

/**
 * Records or updates the best daily calibration run for `dateKey` (`YYYY-MM-DD` UTC).
 */
export function recordDailyRunResult(
  dateKey: string,
  wave: number,
  kills: number,
  cleared: boolean,
): RecordDailyRunResult {
  const normalizedKey = (typeof dateKey === 'string' ? dateKey.trim() : '') || getDailyDateKey();
  const safeWave = Math.max(1, sanitizeNonNegInt(wave));
  const safeKills = sanitizeNonNegInt(kills);
  const safeCleared = Boolean(cleared);
  const now = Date.now();

  const state = loadAchievementState();
  const prev = state.dailyHistory[normalizedKey];
  const isFirstClear = safeCleared && !prev?.cleared;
  const isNewBest =
    !prev ||
    safeWave > prev.bestWave ||
    (safeWave === prev.bestWave && safeKills > prev.bestKills) ||
    isFirstClear;

  const record: DailyRunRecord = {
    bestWave: Math.max(prev?.bestWave ?? 0, safeWave),
    bestKills: Math.max(prev?.bestKills ?? 0, safeKills),
    cleared: Boolean(prev?.cleared || safeCleared),
    timestamp: now,
  };

  const nextState = sanitizeAchievementState({
    ...state,
    dailyHistory: {
      ...state.dailyHistory,
      [normalizedKey]: record,
    },
  });
  saveAchievementState(nextState);

  return {
    state: nextState,
    dateKey: normalizedKey,
    record: nextState.dailyHistory[normalizedKey] ?? record,
    isFirstClear,
    isNewBest,
  };
}

/**
 * Checks codex discovery count against 25% / 50% / 75% / 100% milestones,
 * marks newly reached milestones as claimed, persists, and returns them with total shard reward.
 */
export function claimCodexMilestones(discoveredCount: number): ClaimCodexMilestonesResult {
  const count = sanitizeNonNegInt(discoveredCount);
  const state = loadAchievementState();
  const claimedSet = new Set<number>(state.claimedCodexMilestones);
  const newlyClaimed: CodexMilestoneDef[] = [];
  let rewardShards = 0;

  for (let i = 0; i < CODEX_MILESTONES.length; i++) {
    const milestone = CODEX_MILESTONES[i];
    if (count >= milestone.requiredCount && !claimedSet.has(milestone.pct)) {
      claimedSet.add(milestone.pct);
      newlyClaimed.push(milestone);
      rewardShards += milestone.shardReward;
    }
  }

  if (newlyClaimed.length === 0) {
    return { state, newlyClaimed: [], rewardShards: 0 };
  }

  const nextState: AchievementStoreState = {
    ...state,
    claimedCodexMilestones: [...claimedSet].sort((a, b) => a - b),
  };
  saveAchievementState(nextState);

  return {
    state: nextState,
    newlyClaimed,
    rewardShards,
  };
}

/**
 * Returns all Starport Lore archive IDs unlocked by the player's achieved milestones.
 */
export function getUnlockedLoreList(state?: AchievementStoreState): LoreId[] {
  const s = state ?? loadAchievementState();
  const unlockedIds: AchievementId[] = [];
  for (const id of Object.keys(s.unlocked)) {
    if (isAchievementId(id)) {
      unlockedIds.push(id);
    }
  }
  return getUnlockedLoreIds(unlockedIds);
}
