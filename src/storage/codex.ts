import {
  type AnomalyId,
  type HullId,
} from '../config/challenges.ts';
import {
  CODEX_ANOMALIES,
  CODEX_ANOMALY_BY_ID,
  CODEX_BOSS_BY_ID,
  CODEX_BOSSES,
  CODEX_CURSE_BY_ID,
  CODEX_CURSES,
  CODEX_ENEMIES,
  CODEX_ENEMY_BY_KIND,
  CODEX_FUSION_BY_ID,
  CODEX_FUSIONS,
  CODEX_HULL_BY_ID,
  CODEX_HULLS,
  CODEX_RELIC_BY_ID,
  CODEX_RELICS,
  CODEX_UPGRADE_BY_ID,
  CODEX_UPGRADES,
  type CodexCategoryId,
} from '../config/codexCatalog.ts';
import { type CurseId, type RelicId } from '../config/relics.ts';

export const CODEX_STORAGE_KEY = 'prism_surge_codex_v1';

export interface CodexEnemyRecord {
  discovered: boolean;
  kills: number;
  firstWave: number;
}

export interface CodexBossRecord {
  discovered: boolean;
  kills: number;
  firstWave: number;
}

export interface CodexUpgradeRecord {
  discovered: boolean;
  picks: number;
}

export interface CodexState {
  enemies: Record<number, CodexEnemyRecord>;
  bosses: Record<string, CodexBossRecord>;
  upgrades: Record<string, CodexUpgradeRecord>;
  fusions: Record<string, CodexUpgradeRecord>;
  relics: Record<string, CodexUpgradeRecord>;
  curses: Record<string, CodexUpgradeRecord>;
  hulls: Record<string, CodexUpgradeRecord>;
  anomalies: Record<string, CodexUpgradeRecord>;
}

export interface CodexProgress {
  discovered: number;
  total: number;
  enemies: [number, number];
  bosses: [number, number];
  upgrades: [number, number];
  fusions: [number, number];
  relics: [number, number];
  curses: [number, number];
  hulls: [number, number];
  anomalies: [number, number];
}

export interface CodexLeaderboardSeedEntry {
  readonly upgrades?: readonly { readonly id: string }[];
  readonly build?: Readonly<Record<string, number>>;
  readonly hullId?: string;
  readonly relicIds?: readonly string[];
  readonly curseIds?: readonly string[];
  readonly maxWave?: number;
  readonly wave?: number;
}

const VALID_ENEMY_KINDS = new Set<number>(CODEX_ENEMIES.map((e) => e.kind));
const CANONICAL_BOSS_IDS = CODEX_BOSSES.map((b) => b.id).sort((a, b) => b.length - a.length);
const VALID_BOSS_IDS = new Set<string>(CANONICAL_BOSS_IDS);
const VALID_UPGRADE_IDS = new Set<string>(CODEX_UPGRADES.map((u) => u.id));
const VALID_FUSION_IDS = new Set<string>(CODEX_FUSIONS.map((f) => f.id));
const VALID_RELIC_IDS = new Set<string>(CODEX_RELICS.map((r) => r.id));
const VALID_CURSE_IDS = new Set<string>(CODEX_CURSES.map((c) => c.id));
const VALID_HULL_IDS = new Set<string>(CODEX_HULLS.map((h) => h.id));
const VALID_ANOMALY_IDS = new Set<string>(CODEX_ANOMALIES.map((a) => a.id));

let cachedState: CodexState | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;
let unloadBound = false;

function sanitizeNonNegInt(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function sanitizeWave(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 0;
}

/**
 * Resolves either a canonical campaign boss ID (e.g. `twin_seraph`, `cryo_sovereign`,
 * `photon_valkyrie`, `omega_throne`) or an endless variant ID
 * (e.g. `boss_w18_cryo_sovereign_1` / `boss_w21_boss_w3_prism_2`) back to its canonical Codex ID.
 */
export function normalizeBossCodexId(bossId: string): string | null {
  if (!bossId || typeof bossId !== 'string') return null;
  const trimmed = bossId.trim();
  if (!trimmed) return null;
  if (VALID_BOSS_IDS.has(trimmed)) return trimmed;
  for (let i = 0; i < CANONICAL_BOSS_IDS.length; i++) {
    const canonical = CANONICAL_BOSS_IDS[i];
    if (trimmed.includes(`_${canonical}_`) || trimmed.endsWith(`_${canonical}`)) {
      return canonical;
    }
  }
  return null;
}

export function createEmptyCodexState(): CodexState {
  return {
    enemies: {},
    bosses: {},
    upgrades: {},
    fusions: {},
    relics: {},
    curses: {},
    hulls: {},
    anomalies: {},
  };
}

function cloneRecordMap(
  src: Record<string, CodexUpgradeRecord> | undefined,
): Record<string, CodexUpgradeRecord> {
  const out: Record<string, CodexUpgradeRecord> = {};
  if (!src) return out;
  for (const [k, rec] of Object.entries(src)) {
    out[k] = { ...rec };
  }
  return out;
}

function cloneCodexState(src: CodexState): CodexState {
  const enemies: Record<number, CodexEnemyRecord> = {};
  for (const [k, rec] of Object.entries(src.enemies)) {
    enemies[Number(k)] = { ...rec };
  }
  const bosses: Record<string, CodexBossRecord> = {};
  for (const [k, rec] of Object.entries(src.bosses)) {
    bosses[k] = { ...rec };
  }
  return {
    enemies,
    bosses,
    upgrades: cloneRecordMap(src.upgrades),
    fusions: cloneRecordMap(src.fusions),
    relics: cloneRecordMap(src.relics),
    curses: cloneRecordMap(src.curses),
    hulls: cloneRecordMap(src.hulls),
    anomalies: cloneRecordMap(src.anomalies),
  };
}

function sanitizeCatalogRecordMap(
  rawMap: unknown,
  validIds: ReadonlySet<string>,
  target: Record<string, CodexUpgradeRecord>,
): void {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return;
  for (const [rawKey, rawVal] of Object.entries(rawMap as Record<string, unknown>)) {
    if (!validIds.has(rawKey) || !rawVal || typeof rawVal !== 'object') continue;
    const r = rawVal as Partial<CodexUpgradeRecord>;
    const picks = sanitizeNonNegInt(r.picks);
    const discovered = Boolean(r.discovered) || picks > 0;
    if (!discovered) continue;
    const prev = target[rawKey];
    target[rawKey] = {
      discovered: true,
      picks: Math.max(prev?.picks ?? 0, picks),
    };
  }
}

export function sanitizeCodex(raw: unknown): CodexState {
  const out = createEmptyCodexState();
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Partial<CodexState>;

  if (obj.enemies && typeof obj.enemies === 'object') {
    for (const [rawKey, rawVal] of Object.entries(obj.enemies)) {
      const kind = Number(rawKey);
      if (!Number.isInteger(kind) || !VALID_ENEMY_KINDS.has(kind)) continue;
      if (!rawVal || typeof rawVal !== 'object') continue;
      const r = rawVal as Partial<CodexEnemyRecord>;
      const kills = sanitizeNonNegInt(r.kills);
      const firstWave = sanitizeWave(r.firstWave);
      const discovered = Boolean(r.discovered) || kills > 0 || firstWave > 0;
      if (discovered) {
        out.enemies[kind] = { discovered: true, kills, firstWave };
      }
    }
  }

  if (obj.bosses && typeof obj.bosses === 'object') {
    for (const [rawKey, rawVal] of Object.entries(obj.bosses)) {
      const canonical = normalizeBossCodexId(rawKey);
      if (!canonical || !rawVal || typeof rawVal !== 'object') continue;
      const r = rawVal as Partial<CodexBossRecord>;
      const kills = sanitizeNonNegInt(r.kills);
      const firstWave = sanitizeWave(r.firstWave);
      const discovered = Boolean(r.discovered) || kills > 0 || firstWave > 0;
      if (!discovered) continue;
      const prev = out.bosses[canonical];
      if (!prev) {
        out.bosses[canonical] = { discovered: true, kills, firstWave };
      } else {
        out.bosses[canonical] = {
          discovered: true,
          kills: prev.kills + kills,
          firstWave:
            prev.firstWave > 0 && firstWave > 0
              ? Math.min(prev.firstWave, firstWave)
              : prev.firstWave || firstWave,
        };
      }
    }
  }

  if (obj.upgrades && typeof obj.upgrades === 'object') {
    for (const [rawKey, rawVal] of Object.entries(obj.upgrades)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
      const r = rawVal as Partial<CodexUpgradeRecord>;
      const picks = sanitizeNonNegInt(r.picks);
      const discovered = Boolean(r.discovered) || picks > 0;
      if (!discovered) continue;
      if (VALID_UPGRADE_IDS.has(rawKey)) {
        out.upgrades[rawKey] = { discovered: true, picks };
      } else if (VALID_FUSION_IDS.has(rawKey)) {
        const prev = out.fusions[rawKey];
        out.fusions[rawKey] = {
          discovered: true,
          picks: Math.max(prev?.picks ?? 0, picks),
        };
      }
    }
  }

  if (obj.fusions && typeof obj.fusions === 'object') {
    for (const [rawKey, rawVal] of Object.entries(obj.fusions)) {
      if (!VALID_FUSION_IDS.has(rawKey) || !rawVal || typeof rawVal !== 'object') continue;
      const r = rawVal as Partial<CodexUpgradeRecord>;
      const picks = sanitizeNonNegInt(r.picks);
      const discovered = Boolean(r.discovered) || picks > 0;
      if (!discovered) continue;
      const prev = out.fusions[rawKey];
      out.fusions[rawKey] = {
        discovered: true,
        picks: Math.max(prev?.picks ?? 0, picks),
      };
    }
  }

  sanitizeCatalogRecordMap(obj.relics, VALID_RELIC_IDS, out.relics);
  sanitizeCatalogRecordMap(obj.curses, VALID_CURSE_IDS, out.curses);
  sanitizeCatalogRecordMap(obj.hulls, VALID_HULL_IDS, out.hulls);
  sanitizeCatalogRecordMap(obj.anomalies, VALID_ANOMALY_IDS, out.anomalies);

  return out;
}

function writeStorage(state: CodexState): void {
  try {
    window.localStorage.setItem(CODEX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function ensureUnloadFlush(): void {
  if (unloadBound || typeof window === 'undefined') return;
  unloadBound = true;
  window.addEventListener('pagehide', () => {
    flushCodex();
  });
}

function getLiveState(): CodexState {
  if (cachedState) return cachedState;
  ensureUnloadFlush();
  try {
    const raw = window.localStorage.getItem(CODEX_STORAGE_KEY);
    if (!raw) {
      cachedState = createEmptyCodexState();
      return cachedState;
    }
    cachedState = sanitizeCodex(JSON.parse(raw));
    return cachedState;
  } catch {
    cachedState = createEmptyCodexState();
    return cachedState;
  }
}

function scheduleFlush(): void {
  dirty = true;
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (dirty && cachedState) {
      dirty = false;
      writeStorage(cachedState);
    }
  }, 1500);
}

/**
 * Immediately persists any buffered kill/pick counter increments to localStorage.
 */
export function flushCodex(): void {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (dirty && cachedState) {
    dirty = false;
    writeStorage(cachedState);
  }
}

export function loadCodex(): CodexState {
  return cloneCodexState(getLiveState());
}

export function saveCodex(state: CodexState): void {
  const clean = sanitizeCodex(state);
  cachedState = clean;
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  dirty = false;
  writeStorage(clean);
}

/**
 * Records encountering a regular enemy kind. Returns `true` ONLY on first-ever discovery.
 */
export function recordEnemyEncounter(kind: number, wave: number): boolean {
  if (!VALID_ENEMY_KINDS.has(kind)) return false;
  const state = getLiveState();
  const safeWave = sanitizeWave(wave);
  const existing = state.enemies[kind];
  if (existing && existing.discovered) {
    if (existing.firstWave === 0 && safeWave > 0) {
      existing.firstWave = safeWave;
      scheduleFlush();
    }
    return false;
  }
  state.enemies[kind] = {
    discovered: true,
    kills: existing?.kills ?? 0,
    firstWave: existing?.firstWave || safeWave,
  };
  dirty = false;
  writeStorage(state);
  return true;
}

/**
 * Records killing a regular enemy kind (also marks discovered if not yet).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordEnemyKill(kind: number, wave: number): boolean {
  if (!VALID_ENEMY_KINDS.has(kind)) return false;
  const state = getLiveState();
  const safeWave = sanitizeWave(wave);
  const existing = state.enemies[kind];
  if (!existing || !existing.discovered) {
    state.enemies[kind] = {
      discovered: true,
      kills: (existing?.kills ?? 0) + 1,
      firstWave: existing?.firstWave || safeWave,
    };
    dirty = false;
    writeStorage(state);
    return true;
  }
  existing.kills += 1;
  if (existing.firstWave === 0 && safeWave > 0) {
    existing.firstWave = safeWave;
  }
  scheduleFlush();
  return false;
}

/**
 * Records encountering a Boss (supports both campaign and endless boss IDs).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordBossEncounter(bossId: string, wave: number): boolean {
  const canonical = normalizeBossCodexId(bossId);
  if (!canonical) return false;
  const state = getLiveState();
  const safeWave = sanitizeWave(wave);
  const existing = state.bosses[canonical];
  if (existing && existing.discovered) {
    if (existing.firstWave === 0 && safeWave > 0) {
      existing.firstWave = safeWave;
      scheduleFlush();
    }
    return false;
  }
  state.bosses[canonical] = {
    discovered: true,
    kills: existing?.kills ?? 0,
    firstWave: existing?.firstWave || safeWave,
  };
  dirty = false;
  writeStorage(state);
  return true;
}

/**
 * Records defeating a Boss (also marks discovered if not yet).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordBossKill(bossId: string, wave: number): boolean {
  const canonical = normalizeBossCodexId(bossId);
  if (!canonical) return false;
  const state = getLiveState();
  const safeWave = sanitizeWave(wave);
  const existing = state.bosses[canonical];
  if (!existing || !existing.discovered) {
    state.bosses[canonical] = {
      discovered: true,
      kills: (existing?.kills ?? 0) + 1,
      firstWave: existing?.firstWave || safeWave,
    };
    dirty = false;
    writeStorage(state);
    return true;
  }
  existing.kills += 1;
  if (existing.firstWave === 0 && safeWave > 0) {
    existing.firstWave = safeWave;
  }
  scheduleFlush();
  return false;
}

/**
 * Records seeing a fusion evolution in the upgrade draft.
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordFusionSeen(fusionId: string): boolean {
  if (!VALID_FUSION_IDS.has(fusionId)) return false;
  const state = getLiveState();
  const existing = state.fusions[fusionId];
  if (existing && existing.discovered) return false;
  state.fusions[fusionId] = {
    discovered: true,
    picks: existing?.picks ?? 0,
  };
  dirty = false;
  writeStorage(state);
  return true;
}

/**
 * Records picking a fusion evolution (increments picks + ensures discovered).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordFusionPicked(fusionId: string): boolean {
  if (!VALID_FUSION_IDS.has(fusionId)) return false;
  const state = getLiveState();
  const existing = state.fusions[fusionId];
  if (!existing || !existing.discovered) {
    state.fusions[fusionId] = {
      discovered: true,
      picks: (existing?.picks ?? 0) + 1,
    };
    dirty = false;
    writeStorage(state);
    return true;
  }
  existing.picks += 1;
  scheduleFlush();
  return false;
}

/**
 * Records seeing an upgrade in the upgrade draft (automatically routes fusion IDs to fusions).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordUpgradeSeen(upgradeId: string): boolean {
  if (VALID_FUSION_IDS.has(upgradeId)) {
    return recordFusionSeen(upgradeId);
  }
  if (!VALID_UPGRADE_IDS.has(upgradeId)) return false;
  const state = getLiveState();
  const existing = state.upgrades[upgradeId];
  if (existing && existing.discovered) return false;
  state.upgrades[upgradeId] = {
    discovered: true,
    picks: existing?.picks ?? 0,
  };
  dirty = false;
  writeStorage(state);
  return true;
}

/**
 * Records picking an upgrade (increments picks + ensures discovered; routes fusion IDs cleanly).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordUpgradePicked(upgradeId: string): boolean {
  if (VALID_FUSION_IDS.has(upgradeId)) {
    return recordFusionPicked(upgradeId);
  }
  if (!VALID_UPGRADE_IDS.has(upgradeId)) return false;
  const state = getLiveState();
  const existing = state.upgrades[upgradeId];
  if (!existing || !existing.discovered) {
    state.upgrades[upgradeId] = {
      discovered: true,
      picks: (existing?.picks ?? 0) + 1,
    };
    dirty = false;
    writeStorage(state);
    return true;
  }
  existing.picks += 1;
  scheduleFlush();
  return false;
}

function recordCatalogPick(
  bucketKey: 'relics' | 'curses' | 'hulls' | 'anomalies',
  validIds: ReadonlySet<string>,
  id: string,
): boolean {
  if (!validIds.has(id)) return false;
  const state = getLiveState();
  const bucket = state[bucketKey];
  const existing = bucket[id];
  if (!existing || !existing.discovered) {
    bucket[id] = {
      discovered: true,
      picks: (existing?.picks ?? 0) + 1,
    };
    dirty = false;
    writeStorage(state);
    return true;
  }
  existing.picks += 1;
  scheduleFlush();
  return false;
}

/**
 * Records acquiring a Prism Relic (increments picks + ensures discovered).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordRelicPicked(id: string): boolean {
  return recordCatalogPick('relics', VALID_RELIC_IDS, id);
}

/**
 * Records accepting a Forbidden Curse (increments picks + ensures discovered).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordCurseAccepted(id: string): boolean {
  return recordCatalogPick('curses', VALID_CURSE_IDS, id);
}

/**
 * Records sorting out in an Interceptor Hull (increments picks + ensures discovered).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordHullUsed(id: string): boolean {
  return recordCatalogPick('hulls', VALID_HULL_IDS, id);
}

/**
 * Records encountering a Wave Anomaly (increments seen count + ensures discovered).
 * Returns `true` ONLY on first-ever discovery.
 */
export function recordAnomalySeen(id: string): boolean {
  return recordCatalogPick('anomalies', VALID_ANOMALY_IDS, id);
}

/**
 * Gently backfills upgrades, fusions, hulls, relics & curses already recorded in saved Top-50 leaderboard runs.
 * Supports both `{ build: Record<string, number> }` (live leaderboard shape) and `{ upgrades: [{ id }] }`.
 */
export function seedCodexFromLeaderboard(entries: readonly CodexLeaderboardSeedEntry[]): void {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const state = getLiveState();
  let changed = false;

  const markBucket = (
    bucket: Record<string, CodexUpgradeRecord>,
    validIds: ReadonlySet<string>,
    id: string,
  ): void => {
    if (!validIds.has(id)) return;
    const prev = bucket[id];
    if (!prev || !prev.discovered) {
      bucket[id] = { discovered: true, picks: Math.max(1, prev?.picks ?? 0) };
      changed = true;
    }
  };

  const markId = (id: string): void => {
    if (VALID_FUSION_IDS.has(id)) {
      markBucket(state.fusions, VALID_FUSION_IDS, id);
    } else if (VALID_UPGRADE_IDS.has(id)) {
      markBucket(state.upgrades, VALID_UPGRADE_IDS, id);
    }
  };

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry) continue;
    if (Array.isArray(entry.upgrades)) {
      for (let j = 0; j < entry.upgrades.length; j++) {
        const item = entry.upgrades[j];
        if (item && typeof item.id === 'string') markId(item.id);
      }
    }
    if (entry.build && typeof entry.build === 'object') {
      for (const [id, lv] of Object.entries(entry.build)) {
        if (Number(lv) > 0) markId(id);
      }
    }
    if (typeof entry.hullId === 'string') {
      markBucket(state.hulls, VALID_HULL_IDS, entry.hullId);
    }
    if (Array.isArray(entry.relicIds)) {
      for (let j = 0; j < entry.relicIds.length; j++) {
        const id = entry.relicIds[j];
        if (typeof id === 'string') markBucket(state.relics, VALID_RELIC_IDS, id);
      }
    }
    if (Array.isArray(entry.curseIds)) {
      for (let j = 0; j < entry.curseIds.length; j++) {
        const id = entry.curseIds[j];
        if (typeof id === 'string') markBucket(state.curses, VALID_CURSE_IDS, id);
      }
    }
  }

  if (changed) {
    dirty = false;
    writeStorage(state);
  }
}

export function getCodexEntryLabel(
  category: CodexCategoryId,
  key: number | string,
): string | null {
  if (category === 'enemy') return CODEX_ENEMY_BY_KIND[Number(key)]?.name ?? null;
  if (category === 'boss') {
    const canonical = normalizeBossCodexId(String(key));
    return canonical ? CODEX_BOSS_BY_ID[canonical]?.name ?? null : null;
  }
  if (category === 'fusion') return CODEX_FUSION_BY_ID[String(key)]?.name ?? null;
  if (category === 'relic') return CODEX_RELIC_BY_ID[String(key) as RelicId]?.name ?? null;
  if (category === 'curse') return CODEX_CURSE_BY_ID[String(key) as CurseId]?.name ?? null;
  if (category === 'hull') return CODEX_HULL_BY_ID[String(key) as HullId]?.name ?? null;
  if (category === 'anomaly') return CODEX_ANOMALY_BY_ID[String(key) as AnomalyId]?.name ?? null;
  return CODEX_UPGRADE_BY_ID[String(key)]?.name ?? CODEX_FUSION_BY_ID[String(key)]?.name ?? null;
}

export function getCodexProgress(state?: CodexState): CodexProgress {
  const s = state ?? getLiveState();
  let enemiesFound = 0;
  for (let i = 0; i < CODEX_ENEMIES.length; i++) {
    if (s.enemies[CODEX_ENEMIES[i].kind]?.discovered) enemiesFound++;
  }
  let bossesFound = 0;
  for (let i = 0; i < CODEX_BOSSES.length; i++) {
    if (s.bosses[CODEX_BOSSES[i].id]?.discovered) bossesFound++;
  }
  let upgradesFound = 0;
  for (let i = 0; i < CODEX_UPGRADES.length; i++) {
    if (s.upgrades[CODEX_UPGRADES[i].id]?.discovered) upgradesFound++;
  }
  let fusionsFound = 0;
  for (let i = 0; i < CODEX_FUSIONS.length; i++) {
    if (s.fusions[CODEX_FUSIONS[i].id]?.discovered) fusionsFound++;
  }
  let relicsFound = 0;
  for (let i = 0; i < CODEX_RELICS.length; i++) {
    if (s.relics[CODEX_RELICS[i].id]?.discovered) relicsFound++;
  }
  let cursesFound = 0;
  for (let i = 0; i < CODEX_CURSES.length; i++) {
    if (s.curses[CODEX_CURSES[i].id]?.discovered) cursesFound++;
  }
  let hullsFound = 0;
  for (let i = 0; i < CODEX_HULLS.length; i++) {
    if (s.hulls[CODEX_HULLS[i].id]?.discovered) hullsFound++;
  }
  let anomaliesFound = 0;
  for (let i = 0; i < CODEX_ANOMALIES.length; i++) {
    if (s.anomalies[CODEX_ANOMALIES[i].id]?.discovered) anomaliesFound++;
  }

  const total =
    CODEX_ENEMIES.length +
    CODEX_BOSSES.length +
    CODEX_UPGRADES.length +
    CODEX_FUSIONS.length +
    CODEX_RELICS.length +
    CODEX_CURSES.length +
    CODEX_HULLS.length +
    CODEX_ANOMALIES.length;
  const discovered =
    enemiesFound +
    bossesFound +
    upgradesFound +
    fusionsFound +
    relicsFound +
    cursesFound +
    hullsFound +
    anomaliesFound;

  return {
    discovered,
    total,
    enemies: [enemiesFound, CODEX_ENEMIES.length],
    bosses: [bossesFound, CODEX_BOSSES.length],
    upgrades: [upgradesFound, CODEX_UPGRADES.length],
    fusions: [fusionsFound, CODEX_FUSIONS.length],
    relics: [relicsFound, CODEX_RELICS.length],
    curses: [cursesFound, CODEX_CURSES.length],
    hulls: [hullsFound, CODEX_HULLS.length],
    anomalies: [anomaliesFound, CODEX_ANOMALIES.length],
  };
}
