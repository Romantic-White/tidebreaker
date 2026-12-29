import { type HullId, isHullId } from '../config/challenges.ts';
import {
  isMissionId,
  type MissionId,
  ONBOARDING_MISSION_IDS,
  ROTATING_MISSION_IDS,
  STARPORT_MISSION_MAP,
  type StarportMissionDef,
} from '../config/missions.ts';

export const MISSIONS_STORAGE_KEY = 'prism_surge_missions_v1';

export const ACTIVE_MISSION_SLOT_COUNT = 3;

export interface MissionSlotState {
  readonly id: MissionId;
  /** Current normalized progress in `[0, def.target]`. */
  progress: number;
  /** True once `progress >= def.target` and ready to claim. */
  completed: boolean;
  /** Distinct hull IDs used while this slot was active (only populated for `unique_hulls` missions). */
  usedHulls?: HullId[];
}

export interface MissionStoreState {
  /** Always maintains 3 active bounty slots (initially locked to the 3 onboarding missions). */
  active: MissionSlotState[];
  /** Unique mission IDs already completed and claimed at least once. */
  completedIds: MissionId[];
  /** Lifetime count of claimed starport bounty rewards. */
  totalClaimed: number;
  /** Deterministic cursor into `ROTATING_MISSION_IDS` for non-repeating refill cycling. */
  poolCursor: number;
}

/**
 * Per-run or incremental progress delta reported into active starport missions.
 * Field names intentionally align with `RunAchievementDelta` for zero-friction wiring.
 */
export interface MissionProgressDelta {
  /** Resonance beacons captured (additive). */
  readonly beaconsCaptured?: number;
  /** Bipolar enemy bullets absorbed via polarity matching (additive). */
  readonly polarityAbsorbs?: number;
  /** Sector bosses defeated (additive). */
  readonly bossesDefeated?: number;
  /** Void spawner rifts destroyed (additive). */
  readonly riftsDestroyed?: number;
  /** Slipstream booster rings passed through (additive). */
  readonly slipstreamsPassed?: number;
  /** Primary weapon branch evolutions picked (additive). */
  readonly weaponEvolutions?: number;
  /** Dual-skill fusions unlocked (additive). */
  readonly fusionsUnlocked?: number;
  /** Deep-space encounters completed (additive). */
  readonly encountersCompleted?: number;
  /** Hull used for the sortie (counts distinct hulls, including daily free trial hull). */
  readonly hullIdUsed?: HullId;
  /** Grazes achieved in a single run (high-water mark). */
  readonly grazesInRun?: number;
  /** Affixed elite enemies killed (additive). */
  readonly elitesKilled?: number;
  /**
   * Highest synergy tier reached in a run (`0..3`: `1` = 2-tier, `2` = 4-tier, `3` = 6-tier).
   * Values >= 4 (if passed as synergy points) are safely clamped to `target`.
   */
  readonly maxSynergyTierReached?: number;
  /** Prism relics purchased at the Astral Supply Station (additive). */
  readonly shopRelicsBought?: number;
  /** Highest wave reached in the run (high-water mark). */
  readonly waveReached?: number;
  /** Signature hull overdrive activations (additive). */
  readonly overdriveActivations?: number;
}

export interface ApplyMissionProgressResult {
  readonly state: MissionStoreState;
  readonly changed: boolean;
  readonly newlyCompleted: readonly StarportMissionDef[];
  readonly claimableCount: number;
}

export interface ClaimMissionRewardResult {
  readonly ok: boolean;
  readonly shardsReward: number;
  readonly state: MissionStoreState;
  readonly replacementId: MissionId | null;
}

function sanitizeNonNegInt(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function createFreshSlot(id: MissionId): MissionSlotState {
  const def = STARPORT_MISSION_MAP[id];
  return def.mode === 'unique_hulls'
    ? { id, progress: 0, completed: false, usedHulls: [] }
    : { id, progress: 0, completed: false };
}

function cloneSlot(slot: MissionSlotState): MissionSlotState {
  return slot.usedHulls !== undefined
    ? {
        id: slot.id,
        progress: slot.progress,
        completed: slot.completed,
        usedHulls: [...slot.usedHulls],
      }
    : {
        id: slot.id,
        progress: slot.progress,
        completed: slot.completed,
      };
}

function sanitizeSlot(raw: unknown): MissionSlotState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<MissionSlotState>;
  if (!isMissionId(obj.id)) return null;

  const def = STARPORT_MISSION_MAP[obj.id];
  if (def.mode === 'unique_hulls') {
    const hullSet = new Set<HullId>();
    if (Array.isArray(obj.usedHulls)) {
      for (let i = 0; i < obj.usedHulls.length; i++) {
        const h = obj.usedHulls[i];
        if (isHullId(h)) hullSet.add(h);
      }
    }
    const usedHulls = [...hullSet];
    const progress = Math.min(def.target, Math.max(usedHulls.length, sanitizeNonNegInt(obj.progress)));
    return {
      id: obj.id,
      progress,
      completed: progress >= def.target,
      usedHulls,
    };
  }

  const progress = Math.min(def.target, sanitizeNonNegInt(obj.progress));
  return {
    id: obj.id,
    progress,
    completed: progress >= def.target,
  };
}

/**
 * Picks the next non-duplicate replacement mission from the rotating pool:
 * 1. First prefers rotating missions not yet in `completedIds` (starting from `poolCursor`).
 * 2. Once every rotating mission has been cleared at least once, cycles deterministically
 *    from `poolCursor` while avoiding active slots and the just-claimed ID.
 */
function pickNextRotatingMission(
  activeIds: ReadonlySet<MissionId>,
  completedSet: ReadonlySet<MissionId>,
  poolCursor: number,
  excludeId?: MissionId,
): { readonly id: MissionId | null; readonly nextCursor: number } {
  const pool = ROTATING_MISSION_IDS;
  const len = pool.length;
  if (len === 0) return { id: null, nextCursor: 0 };

  const start = ((poolCursor % len) + len) % len;

  // Pass 1: prioritize never-claimed rotating missions for steady progression
  for (let offset = 0; offset < len; offset++) {
    const idx = (start + offset) % len;
    const candidate = pool[idx];
    if (candidate === excludeId || activeIds.has(candidate) || completedSet.has(candidate)) {
      continue;
    }
    return { id: candidate, nextCursor: (idx + 1) % len };
  }

  // Pass 2: all rotating missions have been completed at least once -> infinite non-duplicate loop
  for (let offset = 0; offset < len; offset++) {
    const idx = (start + offset) % len;
    const candidate = pool[idx];
    if (candidate === excludeId || activeIds.has(candidate)) {
      continue;
    }
    return { id: candidate, nextCursor: (idx + 1) % len };
  }

  // Pass 3: extreme fallback if pool is smaller than slot count
  for (let offset = 0; offset < len; offset++) {
    const idx = (start + offset) % len;
    const candidate = pool[idx];
    if (!activeIds.has(candidate)) {
      return { id: candidate, nextCursor: (idx + 1) % len };
    }
  }

  return { id: null, nextCursor: start };
}

export function createDefaultMissionState(): MissionStoreState {
  return {
    active: ONBOARDING_MISSION_IDS.slice(0, ACTIVE_MISSION_SLOT_COUNT).map(createFreshSlot),
    completedIds: [],
    totalClaimed: 0,
    poolCursor: 0,
  };
}

export function isDefaultMissionState(state: MissionStoreState): boolean {
  if (state.totalClaimed > 0 || state.completedIds.length > 0 || state.poolCursor !== 0) {
    return false;
  }
  if (state.active.length !== ONBOARDING_MISSION_IDS.length) {
    return false;
  }
  for (let i = 0; i < ONBOARDING_MISSION_IDS.length; i++) {
    const slot = state.active[i];
    if (!slot || slot.id !== ONBOARDING_MISSION_IDS[i] || slot.progress > 0 || slot.completed) {
      return false;
    }
  }
  return true;
}

export function sanitizeMissionState(raw: unknown): MissionStoreState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultMissionState();
  }
  const obj = raw as Partial<MissionStoreState>;

  const completedSet = new Set<MissionId>();
  const completedIds: MissionId[] = [];
  if (Array.isArray(obj.completedIds)) {
    for (let i = 0; i < obj.completedIds.length; i++) {
      const id = obj.completedIds[i];
      if (isMissionId(id) && !completedSet.has(id)) {
        completedSet.add(id);
        completedIds.push(id);
      }
    }
  }

  const totalClaimed = Math.max(sanitizeNonNegInt(obj.totalClaimed), completedIds.length);
  const poolLen = Math.max(1, ROTATING_MISSION_IDS.length);
  let poolCursor = sanitizeNonNegInt(obj.poolCursor) % poolLen;

  const active: MissionSlotState[] = [];
  const activeIdSet = new Set<MissionId>();
  if (Array.isArray(obj.active)) {
    for (let i = 0; i < obj.active.length && active.length < ACTIVE_MISSION_SLOT_COUNT; i++) {
      const cleanSlot = sanitizeSlot(obj.active[i]);
      if (!cleanSlot || activeIdSet.has(cleanSlot.id)) continue;
      activeIdSet.add(cleanSlot.id);
      active.push(cleanSlot);
    }
  }

  // Backfill any missing slots up to 3: unclaimed onboarding missions first, then rotating pool
  for (let i = 0; i < ONBOARDING_MISSION_IDS.length && active.length < ACTIVE_MISSION_SLOT_COUNT; i++) {
    const onboardingId = ONBOARDING_MISSION_IDS[i];
    if (!activeIdSet.has(onboardingId) && !completedSet.has(onboardingId)) {
      activeIdSet.add(onboardingId);
      active.push(createFreshSlot(onboardingId));
    }
  }

  while (active.length < ACTIVE_MISSION_SLOT_COUNT) {
    const picked = pickNextRotatingMission(activeIdSet, completedSet, poolCursor);
    if (!picked.id) break;
    activeIdSet.add(picked.id);
    active.push(createFreshSlot(picked.id));
    poolCursor = picked.nextCursor;
  }

  return {
    active,
    completedIds,
    totalClaimed,
    poolCursor,
  };
}

export function loadMissionState(): MissionStoreState {
  try {
    const raw = window.localStorage.getItem(MISSIONS_STORAGE_KEY);
    if (!raw) return createDefaultMissionState();
    return sanitizeMissionState(JSON.parse(raw));
  } catch {
    return createDefaultMissionState();
  }
}

export function saveMissionState(state: MissionStoreState): MissionStoreState {
  const clean = sanitizeMissionState(state);
  try {
    window.localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return clean;
}

function readDeltaMetricValue(delta: MissionProgressDelta, def: StarportMissionDef): number {
  switch (def.metric) {
    case 'beaconsCaptured':
      return sanitizeNonNegInt(delta.beaconsCaptured);
    case 'polarityAbsorbs':
      return sanitizeNonNegInt(delta.polarityAbsorbs);
    case 'bossesDefeated':
      return sanitizeNonNegInt(delta.bossesDefeated);
    case 'riftsDestroyed':
      return sanitizeNonNegInt(delta.riftsDestroyed);
    case 'slipstreamsPassed':
      return sanitizeNonNegInt(delta.slipstreamsPassed);
    case 'weaponEvolutions':
      return sanitizeNonNegInt(delta.weaponEvolutions);
    case 'fusionsUnlocked':
      return sanitizeNonNegInt(delta.fusionsUnlocked);
    case 'encountersCompleted':
      return sanitizeNonNegInt(delta.encountersCompleted);
    case 'grazesInRun':
      return sanitizeNonNegInt(delta.grazesInRun);
    case 'elitesKilled':
      return sanitizeNonNegInt(delta.elitesKilled);
    case 'maxSynergyTierReached':
      return sanitizeNonNegInt(delta.maxSynergyTierReached);
    case 'shopRelicsBought':
      return sanitizeNonNegInt(delta.shopRelicsBought);
    case 'waveReached':
      return sanitizeNonNegInt(delta.waveReached);
    case 'overdriveActivations':
      return sanitizeNonNegInt(delta.overdriveActivations);
    case 'uniqueHullsUsed':
      return 0;
  }
}

/**
 * Incrementally applies run progress to the 3 active starport missions,
 * automatically marking reached missions as claimable and persisting changes.
 */
export function applyRunProgressToMissions(
  delta: MissionProgressDelta,
): ApplyMissionProgressResult {
  const state = loadMissionState();
  if (!delta || typeof delta !== 'object') {
    return {
      state,
      changed: false,
      newlyCompleted: [],
      claimableCount: countClaimableMissions(state),
    };
  }

  let changed = false;
  const newlyCompleted: StarportMissionDef[] = [];
  const nextActive = state.active.map(cloneSlot);

  for (let i = 0; i < nextActive.length; i++) {
    const slot = nextActive[i];
    if (slot.completed) continue;
    const def = STARPORT_MISSION_MAP[slot.id];
    if (!def) continue;

    const prevProgress = slot.progress;
    const wasCompleted = slot.completed;

    if (def.mode === 'unique_hulls') {
      if (delta.hullIdUsed !== undefined && isHullId(delta.hullIdUsed)) {
        const used = slot.usedHulls ? [...slot.usedHulls] : [];
        if (!used.includes(delta.hullIdUsed)) {
          used.push(delta.hullIdUsed);
          slot.usedHulls = used;
          slot.progress = Math.min(def.target, Math.max(slot.progress, used.length));
          changed = true;
        }
      }
    } else if (def.mode === 'add') {
      const inc = readDeltaMetricValue(delta, def);
      if (inc > 0) {
        slot.progress = Math.min(def.target, slot.progress + inc);
      }
    } else if (def.mode === 'max') {
      const sample = readDeltaMetricValue(delta, def);
      if (sample > slot.progress) {
        slot.progress = Math.min(def.target, sample);
      }
    }

    if (slot.progress >= def.target) {
      slot.completed = true;
    }

    if (slot.progress !== prevProgress || slot.completed !== wasCompleted) {
      changed = true;
    }
    if (!wasCompleted && slot.completed) {
      newlyCompleted.push(def);
    }
  }

  const finalState = changed
    ? saveMissionState({
        ...state,
        active: nextActive,
      })
    : state;

  return {
    state: finalState,
    changed,
    newlyCompleted,
    claimableCount: countClaimableMissions(finalState),
  };
}

/**
 * Claims a completed active mission's shard reward and immediately refills its slot
 * with the next non-duplicate mission from the rotating pool.
 */
export function claimMissionReward(missionId: MissionId): ClaimMissionRewardResult {
  const state = loadMissionState();
  if (!isMissionId(missionId)) {
    return { ok: false, shardsReward: 0, state, replacementId: null };
  }

  const slotIdx = state.active.findIndex((s) => s.id === missionId);
  if (slotIdx < 0) {
    return { ok: false, shardsReward: 0, state, replacementId: null };
  }

  const targetSlot = state.active[slotIdx];
  const def = STARPORT_MISSION_MAP[targetSlot.id];
  if (!def || (!targetSlot.completed && targetSlot.progress < def.target)) {
    return { ok: false, shardsReward: 0, state, replacementId: null };
  }

  const completedSet = new Set<MissionId>(state.completedIds);
  const nextCompletedIds = completedSet.has(missionId)
    ? [...state.completedIds]
    : [...state.completedIds, missionId];
  completedSet.add(missionId);

  const remainingActiveIds = new Set<MissionId>();
  for (let i = 0; i < state.active.length; i++) {
    if (i !== slotIdx) remainingActiveIds.add(state.active[i].id);
  }

  const picked = pickNextRotatingMission(
    remainingActiveIds,
    completedSet,
    state.poolCursor,
    missionId,
  );

  const nextActive = state.active.map(cloneSlot);
  let replacementId: MissionId | null = null;
  if (picked.id) {
    replacementId = picked.id;
    nextActive[slotIdx] = createFreshSlot(picked.id);
  } else {
    nextActive.splice(slotIdx, 1);
  }

  const saved = saveMissionState({
    active: nextActive,
    completedIds: nextCompletedIds,
    totalClaimed: state.totalClaimed + 1,
    poolCursor: picked.nextCursor,
  });

  return {
    ok: true,
    shardsReward: def.rewardShards,
    state: saved,
    replacementId,
  };
}

/**
 * Counts how many currently active starport missions are completed and ready to claim.
 */
export function countClaimableMissions(state?: MissionStoreState): number {
  const s = state ?? loadMissionState();
  let count = 0;
  for (let i = 0; i < s.active.length; i++) {
    const slot = s.active[i];
    const def = STARPORT_MISSION_MAP[slot.id];
    if (slot.completed || (def && slot.progress >= def.target)) {
      count++;
    }
  }
  return count;
}
