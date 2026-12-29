import { ALL_HULL_IDS, type HullId, isHullId } from '../config/challenges.ts';

export const MASTERY_STORAGE_KEY = 'prism_surge_mastery_v1';

export const HULL_MASTERY_MIN_LEVEL = 1;
export const HULL_MASTERY_MAX_LEVEL = 10;
export const TOTAL_DEEP_SPACE_ENCOUNTERS = 18;

const MAX_SEEN_ENCOUNTERS_ENTRIES = 64;
const MAX_ENCOUNTER_ID_LENGTH = 64;
const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

/**
 * XP required to advance from level `lv` to `lv + 1` (`index = lv - 1`, covering Lv.1 -> Lv.10).
 * Cumulative XP to reach Lv.10 (Master): 7,550 XP.
 */
export const HULL_MASTERY_XP_CURVE: readonly number[] = [
  150, // Lv.1 -> Lv.2
  250, // Lv.2 -> Lv.3
  400, // Lv.3 -> Lv.4
  550, // Lv.4 -> Lv.5
  750, // Lv.5 -> Lv.6
  950, // Lv.6 -> Lv.7
  1200, // Lv.7 -> Lv.8
  1500, // Lv.8 -> Lv.9
  1800, // Lv.9 -> Lv.10
] as const;

const CUMULATIVE_XP_BY_LEVEL: readonly number[] = (() => {
  const table: number[] = [0, 0]; // index 0 unused, index 1 = Lv.1 (0 XP)
  let acc = 0;
  for (let i = 0; i < HULL_MASTERY_XP_CURVE.length; i++) {
    acc += HULL_MASTERY_XP_CURVE[i];
    table.push(acc);
  }
  return table;
})();

export interface HullMasteryRecord {
  /** Lifetime cumulative mastery XP earned on this hull. */
  xp: number;
  /** Current mastery level (`1..10`), deterministically derived from `xp`. */
  level: number;
  runs: number;
  wins: number;
  bestWave: number;
  totalKills: number;
  totalAbsorbs: number;
}

export interface MasteryStoreState {
  hulls: Record<HullId, HullMasteryRecord>;
  /** Sightings count per deep-space encounter ID (18 star-sea encounters). */
  seenEncounters: Record<string, number>;
  /** When true, skips inter-wave star-lane route selection via auto-cruise. */
  autoCruiseRoutes: boolean;
}

export interface HullMasteryBonuses {
  readonly level: number;
  /** Additive per-level damage bonus: `(level - 1) * 0.025` (`0` at Lv.1 .. `0.225` at Lv.10). */
  readonly damageBonus: number;
  /** Multiplicative damage factor: `1 + damageBonus` (`1.0` at Lv.1 .. `1.225` at Lv.10). */
  readonly damageMult: number;
  /** Initial phase shield layers granted on launch (`+1` at Lv.3+). */
  readonly startingPhaseShields: number;
  /** Additive ultimate overdrive duration bonus (`+0.15` at Lv.5+). */
  readonly overdriveDurationBonus: number;
  /** Multiplicative ultimate overdrive duration factor (`1.15` at Lv.5+). */
  readonly overdriveDurationMult: number;
  /** Additive bipolar-absorb counter-attack damage bonus (`+0.25` at Lv.5+). */
  readonly absorbCounterDamageBonus: number;
  /** Multiplicative bipolar-absorb counter-attack damage factor (`1.25` at Lv.5+). */
  readonly absorbCounterDamageMult: number;
  /** Initial stardust granted on launch (`+60` at Lv.8+). */
  readonly startingDust: number;
  /** Bonus upgrade protocol rerolls unlocked at Lv.10 (`+1`). */
  readonly bonusRerolls: number;
  /** Golden Master Emblem unlocked at Lv.10. */
  readonly goldenMasterEmblem: boolean;
}

export interface HullMasteryMilestoneDef {
  readonly level: number;
  readonly title: string;
  readonly summary: string;
  readonly badge: string;
}

export const HULL_MASTERY_MILESTONES: readonly HullMasteryMilestoneDef[] = [
  {
    level: 3,
    title: '相位护盾预装',
    summary: '出击初始相位护盾 +1 层',
    badge: 'Lv.3',
  },
  {
    level: 5,
    title: '过载反击谐振',
    summary: '专属终极过载时长 +15%，双极吸收反击伤 +25%',
    badge: 'Lv.5',
  },
  {
    level: 8,
    title: '星尘战备补给',
    summary: '出击初始星尘碎屑 +60',
    badge: 'Lv.8',
  },
  {
    level: 10,
    title: '黄金宗师徽记',
    summary: '解锁黄金宗师徽记，升级协议重随 +1',
    badge: 'Lv.10 MAX',
  },
] as const;

export interface HullMasteryProgress {
  readonly level: number;
  readonly maxLevel: number;
  readonly isMaxLevel: boolean;
  /** Lifetime cumulative mastery XP on this hull. */
  readonly totalXp: number;
  /** XP accumulated within the current level tier (`0` when already at max level). */
  readonly currentLevelXp: number;
  /** XP required to advance from `level` to `level + 1` (`0` when already at max level). */
  readonly requiredXp: number;
  /** Remaining XP needed for the next level (`0` when already at max level). */
  readonly xpToNextLevel: number;
  /** Normalized progress ratio in `[0, 1]` (`1` at max level). */
  readonly ratio: number;
  /** Integer progress percentage in `0..100` (`100` at max level). */
  readonly pct: number;
}

export interface HullMasteryRunMeta {
  readonly wave?: number;
  readonly kills?: number;
  readonly bossesDefeated?: number;
  readonly absorbs?: number;
  readonly won?: boolean;
  /** Defaults to `true` when `runMeta` is supplied; set `false` to skip incrementing `runs`. */
  readonly countRun?: boolean;
}

export interface GrantHullMasteryXpResult {
  readonly hullId: HullId;
  readonly xpGained: number;
  readonly oldLevel: number;
  readonly newLevel: number;
  readonly leveledUp: boolean;
  readonly levelsGained: number;
  readonly reachedMaxLevel: boolean;
  readonly unlockedMilestones: readonly HullMasteryMilestoneDef[];
  readonly record: HullMasteryRecord;
  readonly progress: HullMasteryProgress;
  readonly bonuses: HullMasteryBonuses;
  readonly state: MasteryStoreState;
}

export interface RecordEncounterSeenResult {
  readonly encounterId: string;
  readonly count: number;
  readonly isFirstSeen: boolean;
  readonly totalUniqueSeen: number;
  readonly state: MasteryStoreState;
}

function sanitizeNonNegInt(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function clampMasteryLevel(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return HULL_MASTERY_MIN_LEVEL;
  const lv = Math.floor(n);
  return Math.max(HULL_MASTERY_MIN_LEVEL, Math.min(HULL_MASTERY_MAX_LEVEL, lv));
}

function sanitizeEncounterId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_ENCOUNTER_ID_LENGTH || FORBIDDEN_KEYS.has(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Returns the XP required to advance from mastery level `lv` to `lv + 1`.
 * Returns `0` once `lv >= HULL_MASTERY_MAX_LEVEL` (Lv.10).
 */
export function getHullMasteryXpForLevel(lv: number): number {
  const level = clampMasteryLevel(lv);
  if (level >= HULL_MASTERY_MAX_LEVEL) return 0;
  return HULL_MASTERY_XP_CURVE[level - 1];
}

/**
 * Returns the cumulative mastery XP threshold required to reach level `lv` (`1..10`).
 */
export function getHullMasteryTotalXpForLevel(lv: number): number {
  const level = clampMasteryLevel(lv);
  return CUMULATIVE_XP_BY_LEVEL[level] ?? 0;
}

/**
 * Resolves the mastery level (`1..10`) corresponding to a cumulative XP amount.
 */
export function getHullMasteryLevelForXp(totalXp: number): number {
  const xp = sanitizeNonNegInt(totalXp);
  for (let lv = HULL_MASTERY_MAX_LEVEL; lv >= HULL_MASTERY_MIN_LEVEL; lv--) {
    if (xp >= CUMULATIVE_XP_BY_LEVEL[lv]) {
      return lv;
    }
  }
  return HULL_MASTERY_MIN_LEVEL;
}

/**
 * Calculates per-run Hull Mastery XP from wave progress, kills, boss defeats,
 * bipolar absorbs, and campaign victory.
 */
export function calcRunMasteryXp(runMeta: HullMasteryRunMeta): number {
  const wave = sanitizeNonNegInt(runMeta.wave);
  const kills = sanitizeNonNegInt(runMeta.kills);
  const bosses = sanitizeNonNegInt(runMeta.bossesDefeated);
  const absorbs = sanitizeNonNegInt(runMeta.absorbs);
  const won = Boolean(runMeta.won);

  if (wave === 0 && kills === 0 && bosses === 0 && absorbs === 0 && !won) {
    return 0;
  }

  const waveXp = wave * 24;
  const killXp = Math.min(Math.floor(Math.sqrt(kills) * 2.2), 40 + Math.max(1, wave) * 18);
  const bossXp = bosses * 45;
  const absorbXp = Math.min(Math.floor(absorbs * 1.5), 30 + Math.max(1, wave) * 8);
  const winBonus = won ? 160 : 0;

  return waveXp + killXp + bossXp + absorbXp + winBonus;
}

/**
 * Computes permanent passive bonuses for a hull mastery level (`1..10`):
 * - Every level above Lv.1: `+2.5%` all damage (max `+22.5%` at Lv.10)
 * - Lv.3+: `+1` starting phase shield layer
 * - Lv.5+: `+15%` ultimate overdrive duration & `+25%` bipolar-absorb counter damage
 * - Lv.8+: `+60` starting stardust
 * - Lv.10: Golden Master Emblem + `+1` protocol reroll
 */
export function computeHullMasteryBonuses(level: number): HullMasteryBonuses {
  const lv = clampMasteryLevel(level);
  const damageBonus = Number(((lv - HULL_MASTERY_MIN_LEVEL) * 0.025).toFixed(4));
  const damageMult = Number((1 + damageBonus).toFixed(4));
  const startingPhaseShields = lv >= 3 ? 1 : 0;
  const overdriveDurationBonus = lv >= 5 ? 0.15 : 0;
  const overdriveDurationMult = lv >= 5 ? 1.15 : 1;
  const absorbCounterDamageBonus = lv >= 5 ? 0.25 : 0;
  const absorbCounterDamageMult = lv >= 5 ? 1.25 : 1;
  const startingDust = lv >= 8 ? 60 : 0;
  const bonusRerolls = lv >= HULL_MASTERY_MAX_LEVEL ? 1 : 0;
  const goldenMasterEmblem = lv >= HULL_MASTERY_MAX_LEVEL;

  return {
    level: lv,
    damageBonus,
    damageMult,
    startingPhaseShields,
    overdriveDurationBonus,
    overdriveDurationMult,
    absorbCounterDamageBonus,
    absorbCounterDamageMult,
    startingDust,
    bonusRerolls,
    goldenMasterEmblem,
  };
}

/**
 * Computes UI-ready mastery progress metrics for a hull mastery record.
 */
export function getHullMasteryProgress(
  record: Pick<HullMasteryRecord, 'xp' | 'level'>,
): HullMasteryProgress {
  const rawXp = sanitizeNonNegInt(record?.xp);
  const floorForDeclaredLevel = getHullMasteryTotalXpForLevel(record?.level ?? HULL_MASTERY_MIN_LEVEL);
  const totalXp = Math.max(rawXp, floorForDeclaredLevel);
  const level = getHullMasteryLevelForXp(totalXp);
  const isMaxLevel = level >= HULL_MASTERY_MAX_LEVEL;

  if (isMaxLevel) {
    return {
      level: HULL_MASTERY_MAX_LEVEL,
      maxLevel: HULL_MASTERY_MAX_LEVEL,
      isMaxLevel: true,
      totalXp,
      currentLevelXp: 0,
      requiredXp: 0,
      xpToNextLevel: 0,
      ratio: 1,
      pct: 100,
    };
  }

  const levelBaseXp = getHullMasteryTotalXpForLevel(level);
  const requiredXp = getHullMasteryXpForLevel(level);
  const currentLevelXp = Math.max(0, Math.min(requiredXp, totalXp - levelBaseXp));
  const xpToNextLevel = Math.max(0, requiredXp - currentLevelXp);
  const ratio = requiredXp > 0 ? Math.max(0, Math.min(1, currentLevelXp / requiredXp)) : 1;
  const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));

  return {
    level,
    maxLevel: HULL_MASTERY_MAX_LEVEL,
    isMaxLevel: false,
    totalXp,
    currentLevelXp,
    requiredXp,
    xpToNextLevel,
    ratio,
    pct,
  };
}

export function createEmptyHullMasteryRecord(): HullMasteryRecord {
  return {
    xp: 0,
    level: HULL_MASTERY_MIN_LEVEL,
    runs: 0,
    wins: 0,
    bestWave: 0,
    totalKills: 0,
    totalAbsorbs: 0,
  };
}

export function isDefaultHullMasteryRecord(record: HullMasteryRecord): boolean {
  return (
    record.xp <= 0 &&
    record.level <= HULL_MASTERY_MIN_LEVEL &&
    record.runs <= 0 &&
    record.wins <= 0 &&
    record.bestWave <= 0 &&
    record.totalKills <= 0 &&
    record.totalAbsorbs <= 0
  );
}

function sanitizeHullMasteryRecord(raw: unknown): HullMasteryRecord {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyHullMasteryRecord();
  }
  const rawObj = raw as Record<string, unknown>;
  const rawXpField: unknown = rawObj.xp;
  const hasExplicitXp =
    rawXpField !== undefined &&
    rawXpField !== null &&
    (typeof rawXpField === 'number' || (typeof rawXpField === 'string' && rawXpField.trim() !== '')) &&
    Number.isFinite(Number(rawXpField));
  const rawXp = sanitizeNonNegInt(rawXpField);
  const declaredLevel = clampMasteryLevel(rawObj.level);
  const xp = hasExplicitXp ? rawXp : getHullMasteryTotalXpForLevel(declaredLevel);
  const level = getHullMasteryLevelForXp(xp);
  const wins = sanitizeNonNegInt(rawObj.wins);
  const runs = Math.max(sanitizeNonNegInt(rawObj.runs), wins);

  return {
    xp,
    level,
    runs,
    wins,
    bestWave: sanitizeNonNegInt(rawObj.bestWave),
    totalKills: sanitizeNonNegInt(rawObj.totalKills),
    totalAbsorbs: sanitizeNonNegInt(rawObj.totalAbsorbs),
  };
}

export function createEmptyMasteryState(): MasteryStoreState {
  const hulls = {} as Record<HullId, HullMasteryRecord>;
  for (let i = 0; i < ALL_HULL_IDS.length; i++) {
    hulls[ALL_HULL_IDS[i]] = createEmptyHullMasteryRecord();
  }
  return {
    hulls,
    seenEncounters: {},
    autoCruiseRoutes: false,
  };
}

export function sanitizeMasteryState(raw: unknown): MasteryStoreState {
  const out = createEmptyMasteryState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const obj = raw as Partial<MasteryStoreState>;

  if (obj.hulls && typeof obj.hulls === 'object' && !Array.isArray(obj.hulls)) {
    const rawHulls = obj.hulls as Partial<Record<HullId, unknown>>;
    for (let i = 0; i < ALL_HULL_IDS.length; i++) {
      const hullId = ALL_HULL_IDS[i];
      if (rawHulls[hullId] !== undefined) {
        out.hulls[hullId] = sanitizeHullMasteryRecord(rawHulls[hullId]);
      }
    }
  }

  if (
    obj.seenEncounters &&
    typeof obj.seenEncounters === 'object' &&
    !Array.isArray(obj.seenEncounters)
  ) {
    let added = 0;
    for (const [rawId, rawCount] of Object.entries(obj.seenEncounters)) {
      const id = sanitizeEncounterId(rawId);
      const count = sanitizeNonNegInt(rawCount);
      if (!id || count <= 0) continue;
      if (out.seenEncounters[id] !== undefined) {
        out.seenEncounters[id] += count;
      } else {
        if (added >= MAX_SEEN_ENCOUNTERS_ENTRIES) continue;
        out.seenEncounters[id] = count;
        added++;
      }
    }
  }

  out.autoCruiseRoutes = Boolean(obj.autoCruiseRoutes);
  return out;
}

export function loadMasteryState(): MasteryStoreState {
  try {
    const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return createEmptyMasteryState();
    return sanitizeMasteryState(JSON.parse(raw));
  } catch {
    return createEmptyMasteryState();
  }
}

export function saveMasteryState(state: MasteryStoreState): MasteryStoreState {
  const clean = sanitizeMasteryState(state);
  try {
    window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return clean;
}

/**
 * Grants mastery XP (and optional run stats) to a hull, recalculates level (`1..10`),
 * persists to localStorage, and returns level-up details plus the updated state.
 */
export function grantHullMasteryXp(
  hullId: HullId,
  xp: number,
  runMeta?: HullMasteryRunMeta,
): GrantHullMasteryXpResult {
  const state = loadMasteryState();
  if (!isHullId(hullId)) {
    const fallbackRec = state.hulls.prism01;
    return {
      hullId: 'prism01',
      xpGained: 0,
      oldLevel: fallbackRec.level,
      newLevel: fallbackRec.level,
      leveledUp: false,
      levelsGained: 0,
      reachedMaxLevel: false,
      unlockedMilestones: [],
      record: { ...fallbackRec },
      progress: getHullMasteryProgress(fallbackRec),
      bonuses: computeHullMasteryBonuses(fallbackRec.level),
      state,
    };
  }

  const prev = state.hulls[hullId];
  const oldLevel = prev.level;
  const xpGained = sanitizeNonNegInt(xp);
  const nextXp = prev.xp + xpGained;
  const newLevel = getHullMasteryLevelForXp(nextXp);

  let nextRuns = prev.runs;
  let nextWins = prev.wins;
  let nextBestWave = prev.bestWave;
  let nextTotalKills = prev.totalKills;
  let nextTotalAbsorbs = prev.totalAbsorbs;

  if (runMeta) {
    if (runMeta.countRun !== false) {
      nextRuns += 1;
    }
    if (runMeta.won) {
      nextWins += 1;
    }
    nextRuns = Math.max(nextRuns, nextWins);
    if (runMeta.wave !== undefined) {
      nextBestWave = Math.max(nextBestWave, sanitizeNonNegInt(runMeta.wave));
    }
    if (runMeta.kills !== undefined) {
      nextTotalKills += sanitizeNonNegInt(runMeta.kills);
    }
    if (runMeta.absorbs !== undefined) {
      nextTotalAbsorbs += sanitizeNonNegInt(runMeta.absorbs);
    }
  }

  const nextRecord: HullMasteryRecord = {
    xp: nextXp,
    level: newLevel,
    runs: nextRuns,
    wins: nextWins,
    bestWave: nextBestWave,
    totalKills: nextTotalKills,
    totalAbsorbs: nextTotalAbsorbs,
  };

  const saved = saveMasteryState({
    ...state,
    hulls: {
      ...state.hulls,
      [hullId]: nextRecord,
    },
  });

  const savedRecord = saved.hulls[hullId];
  const levelsGained = Math.max(0, savedRecord.level - oldLevel);
  const leveledUp = levelsGained > 0;
  const reachedMaxLevel = oldLevel < HULL_MASTERY_MAX_LEVEL && savedRecord.level >= HULL_MASTERY_MAX_LEVEL;
  const unlockedMilestones = leveledUp
    ? HULL_MASTERY_MILESTONES.filter((m) => m.level > oldLevel && m.level <= savedRecord.level)
    : [];

  return {
    hullId,
    xpGained,
    oldLevel,
    newLevel: savedRecord.level,
    leveledUp,
    levelsGained,
    reachedMaxLevel,
    unlockedMilestones,
    record: { ...savedRecord },
    progress: getHullMasteryProgress(savedRecord),
    bonuses: computeHullMasteryBonuses(savedRecord.level),
    state: saved,
  };
}

/**
 * Increments the sighting count of a deep-space encounter and persists to localStorage.
 */
export function recordEncounterSeen(encounterId: string): RecordEncounterSeenResult {
  const state = loadMasteryState();
  const id = sanitizeEncounterId(encounterId);
  if (!id) {
    return {
      encounterId: '',
      count: 0,
      isFirstSeen: false,
      totalUniqueSeen: Object.keys(state.seenEncounters).length,
      state,
    };
  }

  const prevCount = state.seenEncounters[id] ?? 0;
  const nextCount = prevCount + 1;
  const saved = saveMasteryState({
    ...state,
    seenEncounters: {
      ...state.seenEncounters,
      [id]: nextCount,
    },
  });

  return {
    encounterId: id,
    count: saved.seenEncounters[id] ?? nextCount,
    isFirstSeen: prevCount === 0,
    totalUniqueSeen: Object.keys(saved.seenEncounters).length,
    state: saved,
  };
}

/**
 * Persists the inter-wave star-lane auto-cruise preference (`false` by default).
 */
export function setAutoCruiseRoutes(enabled: boolean): MasteryStoreState {
  const state = loadMasteryState();
  return saveMasteryState({
    ...state,
    autoCruiseRoutes: Boolean(enabled),
  });
}

export function getHullMasteryRecord(
  hullId: HullId,
  state?: MasteryStoreState,
): HullMasteryRecord {
  const s = state ?? loadMasteryState();
  const safeId: HullId = isHullId(hullId) ? hullId : 'prism01';
  const rec = s.hulls[safeId];
  return rec ? { ...rec } : createEmptyHullMasteryRecord();
}

export function getMasteryTotalLevel(state?: MasteryStoreState): { current: number; max: number } {
  const s = state ?? loadMasteryState();
  let current = 0;
  for (let i = 0; i < ALL_HULL_IDS.length; i++) {
    current += s.hulls[ALL_HULL_IDS[i]]?.level ?? HULL_MASTERY_MIN_LEVEL;
  }
  return {
    current,
    max: ALL_HULL_IDS.length * HULL_MASTERY_MAX_LEVEL,
  };
}

export function getSeenEncountersCount(state?: MasteryStoreState): number {
  const s = state ?? loadMasteryState();
  return Object.keys(s.seenEncounters).length;
}
