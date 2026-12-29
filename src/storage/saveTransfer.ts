import { type AchievementStatKey } from '../config/achievements.ts';
import {
  ALL_HULL_IDS,
  ChallengeId,
  HullId,
  isChallengeId,
  isHullId,
  isHullPlayable,
  isWeaponModId,
  loadActiveChallenges,
  loadSelectedHull,
  loadUnlockedHulls,
  saveActiveChallenges,
  saveSelectedHull,
  saveUnlockedHulls,
  syncMilestoneUnlockedHulls,
  type WeaponModId,
} from '../config/challenges.ts';
import { createDefaultMetaLevels, META_UPGRADES } from '../config/metaUpgrades.ts';
import { isMissionId, type MissionId } from '../config/missions.ts';
import { type GameModeId, isGameModeId } from '../config/modes.ts';
import { type CurseId, isCurseId, isRelicId, type RelicId } from '../config/relics.ts';
import { DEFAULT_THEME_INDEX, THEMES } from '../config/themes.ts';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  ALL_ACHIEVEMENT_STAT_KEYS,
  type AchievementStoreState,
  createEmptyAchievementState,
  loadAchievementState,
  sanitizeAchievementState,
  saveAchievementState,
} from './achievements.ts';
import {
  CODEX_STORAGE_KEY,
  CodexState,
  createEmptyCodexState,
  loadCodex,
  sanitizeCodex,
  saveCodex,
  seedCodexFromLeaderboard,
} from './codex.ts';
import {
  compareByCompositeRank,
  LEADERBOARD_STORAGE_KEY,
  LeaderboardRunEntry,
  loadLeaderboard,
  MAX_LEADERBOARD_ENTRIES,
  saveLeaderboard,
} from './leaderboard.ts';
import {
  createDefaultLoadoutPrefs,
  LOADOUT_STORAGE_KEY,
  type LoadoutPrefs,
  loadLoadoutPrefs,
  sanitizeLoadoutPrefs,
  saveLoadoutPrefs,
} from './loadouts.ts';
import {
  createEmptyMasteryState,
  type HullMasteryRecord,
  isDefaultHullMasteryRecord,
  loadMasteryState,
  MASTERY_STORAGE_KEY,
  type MasteryStoreState,
  sanitizeMasteryState,
  saveMasteryState,
} from './mastery.ts';
import {
  createDefaultMetaState,
  getMetaTotalProgress,
  loadMeta,
  META_STORAGE_KEY,
  MetaState,
  saveMeta,
} from './meta.ts';
import {
  createDefaultMissionState,
  isDefaultMissionState,
  loadMissionState,
  MISSIONS_STORAGE_KEY,
  type MissionSlotState,
  type MissionStoreState,
  sanitizeMissionState,
  saveMissionState,
} from './missions.ts';
import { loadRecords, LocalRecords, sanitizeVisualIntensity, saveRecords, VisualIntensity } from './records.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  loadVisualSettings,
  sanitizeVisualSettings,
  saveVisualSettings,
  VISUAL_SETTINGS_STORAGE_KEY,
  VisualSettings,
} from './visualSettings.ts';

export const SAVE_APP_ID = 'prism-surge' as const;
export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_CODE_PREFIX_V1 = 'PRISM1:' as const;
export const SAVE_CODE_PREFIX_V2 = 'PRISM2:' as const;
export const SAVE_CODE_PREFIX = SAVE_CODE_PREFIX_V1;

export const SAVE_STORAGE_KEYS = {
  meta: META_STORAGE_KEY,
  records: 'tidebreaker_v01_records',
  leaderboard: LEADERBOARD_STORAGE_KEY,
  codex: CODEX_STORAGE_KEY,
  visualSettings: VISUAL_SETTINGS_STORAGE_KEY,
  activeChallenges: 'tidebreaker_v05_active_challenges',
  selectedHull: 'tidebreaker_v05_selected_hull',
  unlockedHulls: 'tidebreaker_v05_unlocked_hulls',
  selectedWeaponMod: 'tidebreaker_v06_selected_weapon_mod',
  achievements: ACHIEVEMENTS_STORAGE_KEY,
  loadouts: LOADOUT_STORAGE_KEY,
  mastery: MASTERY_STORAGE_KEY,
  missions: MISSIONS_STORAGE_KEY,
} as const;

export interface SaveSummary {
  readonly shards: number;
  readonly bestWave: number;
  readonly bestKills: number;
  readonly leaderboardCount: number;
  readonly metaLevelsCurrent: number;
  readonly metaLevelsMax: number;
}

export interface SavePayloadData {
  readonly meta: MetaState;
  readonly records: LocalRecords;
  readonly leaderboard: LeaderboardRunEntry[];
  readonly codex?: CodexState;
  readonly visualSettings?: VisualSettings;
  readonly selectedHull?: HullId;
  readonly unlockedHulls?: HullId[];
  readonly activeChallenges?: ChallengeId[];
  readonly achievements?: AchievementStoreState;
  readonly loadoutPrefs?: LoadoutPrefs;
  readonly mastery?: MasteryStoreState;
  readonly missions?: MissionStoreState;
}

export interface SaveEnvelope {
  readonly app: typeof SAVE_APP_ID;
  readonly schemaVersion: typeof SAVE_SCHEMA_VERSION;
  readonly exportedAt: string;
  readonly checksum: string;
  readonly summary: SaveSummary;
  readonly data: SavePayloadData;
}

export type ParseSaveErrorCode = 'empty' | 'other_app' | 'corrupted' | 'unsupported_version';

export type ParseSaveResult =
  | {
      readonly ok: true;
      readonly envelope: SaveEnvelope;
      readonly source: 'code' | 'json';
      readonly codeVersion?: 1 | 2;
    }
  | { readonly ok: false; readonly code: ParseSaveErrorCode; readonly message: string };

/**
 * Optional v0.6 run metadata stored at index 12 of `SlimLeaderboardTuple`.
 * Indices 0..11 are permanently frozen for 100% compatibility with legacy PRISM2 saves.
 */
interface SlimLeaderboardExtV2 {
  h?: HullId;
  wm?: WeaponModId;
  md?: GameModeId;
  ch?: ChallengeId[];
  rl?: RelicId[];
  cu?: CurseId[];
  dk?: string;
}

type SlimLeaderboardTuple =
  | [
      string, // 0: id
      number, // 1: timestamp
      number, // 2: wave
      number, // 3: timeSec (1-decimal rounded)
      number, // 4: kills
      number, // 5: bossesDefeated
      number, // 6: maxChain
      number, // 7: level
      number, // 8: flags (1=won, 2=endless)
      number, // 9: themeIndex (0..3)
      [number, number, number, number, number], // 10: finalStats [dmg, fireRate, critPct, speed, maxHp]
      Record<string, number>, // 11: build (non-zero levels)
    ]
  | [
      string, // 0: id
      number, // 1: timestamp
      number, // 2: wave
      number, // 3: timeSec (1-decimal rounded)
      number, // 4: kills
      number, // 5: bossesDefeated
      number, // 6: maxChain
      number, // 7: level
      number, // 8: flags (1=won, 2=endless)
      number, // 9: themeIndex (0..3)
      [number, number, number, number, number], // 10: finalStats [dmg, fireRate, critPct, speed, maxHp]
      Record<string, number>, // 11: build (non-zero levels)
      SlimLeaderboardExtV2, // 12: optional v0.6 run metadata extension
    ];

interface SlimCodexV2 {
  e?: Record<string, [number, number]>;
  b?: Record<string, [number, number]>;
  u?: Record<string, number>;
  f?: Record<string, number>;
  rl?: Record<string, number>;
  cu?: Record<string, number>;
  hl?: Record<string, number>;
  an?: Record<string, number>;
}

interface SlimVisualSettingsV2 extends Partial<VisualSettings> {
  cz?: number; // cameraZoom
  bv?: number; // bgmVolume
  sv?: number; // sfxVolume
  dn?: boolean | 0 | 1; // showDamageNumbers
  al?: 1; // autoOpenLevelUp (written only when true)
}

interface SlimAchievementsV2 {
  u?: Record<string, number>;
  c?: string[] | Record<string, boolean>;
  s?: Partial<Record<AchievementStatKey, number>>;
  d?: Record<string, [number, number, 0 | 1, number]>;
  cm?: number[];
}

interface SlimLoadoutPrefsV2 {
  md?: GameModeId;
  wm?: WeaponModId;
}

/**
 * Compact non-default hull mastery tuple:
 * `[xp, runs, wins, bestWave, totalKills, totalAbsorbs]`
 * (`level` is deterministically reconstructed from `xp` on hydration).
 */
type SlimHullMasteryTuple = [number, number, number, number, number, number];

interface SlimMasteryV2 {
  h?: Partial<Record<HullId, SlimHullMasteryTuple>>;
  e?: Record<string, number>;
  ac?: 1;
}

/**
 * Compact active mission slot tuple:
 * `[missionId, progress]` or `[missionId, progress, usedHulls]`.
 * (`completed` is deterministically reconstructed from `progress >= target` on hydration.)
 */
type SlimMissionSlotTuple = [MissionId, number] | [MissionId, number, HullId[]];

interface SlimMissionsV2 {
  a?: SlimMissionSlotTuple[];
  c?: MissionId[];
  tc?: number;
  pc?: number;
}

interface SlimSaveV2 {
  app: typeof SAVE_APP_ID;
  v: 2;
  t: number;
  m: {
    s?: number;
    ts?: number;
    r?: number;
    w?: number;
    k?: number;
    b?: number;
    l?: Record<string, number>;
  };
  r: {
    bk?: number;
    bt?: number;
    bc?: number;
    bo?: number;
    rw?: number;
    tk?: number;
    ti?: number;
    mu?: 1;
    aa?: 0;
    vi?: VisualIntensity;
  };
  lb?: SlimLeaderboardTuple[];
  cx?: SlimCodexV2;
  vs?: SlimVisualSettingsV2;
  h?: HullId;
  uh?: HullId[];
  ch?: ChallengeId[];
  ac?: SlimAchievementsV2;
  lp?: SlimLoadoutPrefsV2;
  hm?: SlimMasteryV2;
  ms?: SlimMissionsV2;
}

/**
 * Deterministic canonical JSON serializer (sorts object keys recursively)
 * so checksum verification is stable across JS runtimes and JSON re-formatting.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts: string[] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = obj[k];
    if (v === undefined) continue;
    parts.push(`${JSON.stringify(k)}:${canonicalStringify(v)}`);
  }
  return `{${parts.join(',')}}`;
}

/**
 * Deterministic 32-bit FNV-1a checksum returned as 8-character lowercase hex.
 */
export function computeFnv1aHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const sub = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
      let part = '';
      for (let j = 0; j < sub.length; j++) {
        part += String.fromCharCode(sub[j]);
      }
      binary += part;
    }
    return btoa(binary);
  }
  const Buf = (
    globalThis as unknown as { Buffer?: { from(arr: Uint8Array): { toString(enc: string): string } } }
  ).Buffer;
  if (Buf) {
    return Buf.from(bytes).toString('base64');
  }
  throw new Error('Base64 encoding unavailable');
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const Buf = (
    globalThis as unknown as { Buffer?: { from(str: string, enc: string): Uint8Array } }
  ).Buffer;
  if (Buf) {
    return new Uint8Array(Buf.from(b64, 'base64'));
  }
  throw new Error('Base64 decoding unavailable');
}

export function encodeBase64UrlBytes(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64UrlBytes(encoded: string): Uint8Array {
  const compact = encoded.replace(/\s+/g, '');
  if (!compact || !/^[A-Za-z0-9\-_]+={0,2}$/.test(compact)) {
    throw new Error('Invalid base64url characters');
  }
  let std = compact.replace(/-/g, '+').replace(/_/g, '/');
  const mod = std.length % 4;
  if (mod === 1) throw new Error('Invalid base64url length');
  if (mod === 2) std += '==';
  else if (mod === 3) std += '=';
  return base64ToBytes(std);
}

export function encodeBase64UrlUtf8(text: string): string {
  return encodeBase64UrlBytes(new TextEncoder().encode(text));
}

export function decodeBase64UrlUtf8(encoded: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(decodeBase64UrlBytes(encoded));
}

export function isDeflateRawSupported(): boolean {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

async function runByteStream(
  transform: CompressionStream | DecompressionStream,
  input: Uint8Array,
): Promise<Uint8Array> {
  const writer = transform.writable.getWriter();
  const reader = transform.readable.getReader();
  const chunks: Uint8Array[] = [];
  let totalLen = 0;

  const writePromise = (async () => {
    try {
      const copy = new Uint8Array(input.byteLength);
      copy.set(input);
      await writer.write(copy);
      await writer.close();
    } catch {
      // Stream errors surface via reader.read()
    }
  })();

  const readPromise = (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      totalLen += value.byteLength;
    }
  })();

  await Promise.all([writePromise, readPromise]);

  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return out;
}

async function compressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  return runByteStream(new CompressionStream('deflate-raw'), bytes);
}

async function decompressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  return runByteStream(new DecompressionStream('deflate-raw'), bytes);
}

function sanitizeNonNegInt(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function sanitizeFloat(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : fallback;
}

function sanitizeMetaState(raw: unknown): MetaState {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<MetaState>;
  const rawLevels = (
    obj.levels && typeof obj.levels === 'object' ? obj.levels : {}
  ) as Record<string, unknown>;
  const levels = createDefaultMetaLevels();
  for (const def of META_UPGRADES) {
    levels[def.id] = Math.min(def.maxLevel, sanitizeNonNegInt(rawLevels[def.id], 0));
  }
  return {
    shards: sanitizeNonNegInt(obj.shards, 0),
    totalShardsEarned: sanitizeNonNegInt(obj.totalShardsEarned, 0),
    totalRuns: sanitizeNonNegInt(obj.totalRuns, 0),
    bestWave: sanitizeNonNegInt(obj.bestWave, 0),
    bestKills: sanitizeNonNegInt(obj.bestKills, 0),
    bestBosses: sanitizeNonNegInt(obj.bestBosses, 0),
    levels,
  };
}

function sanitizeRecords(raw: unknown): LocalRecords {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<LocalRecords>;
  const rawTheme = Number(obj.themeIndex);
  const themeIndex =
    Number.isFinite(rawTheme) && rawTheme >= 0 && rawTheme < THEMES.length
      ? Math.floor(rawTheme)
      : DEFAULT_THEME_INDEX;
  return {
    bestKills: sanitizeNonNegInt(obj.bestKills, 0),
    bestTimeSec: sanitizeNonNegInt(obj.bestTimeSec, 0),
    bestChain: sanitizeNonNegInt(obj.bestChain, 0),
    bestCores: sanitizeNonNegInt(obj.bestCores, 0),
    runsWon: sanitizeNonNegInt(obj.runsWon, 0),
    totalKills: sanitizeNonNegInt(obj.totalKills, 0),
    themeIndex,
    muted: Boolean(obj.muted),
    autoAim: obj.autoAim === undefined ? true : Boolean(obj.autoAim),
    visualIntensity: sanitizeVisualIntensity(obj.visualIntensity),
  };
}

function sanitizeOptionalIdList<T extends string>(
  raw: unknown,
  guard: (v: unknown) => v is T,
): T[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const set = new Set<T>();
  const out: T[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (guard(item) && !set.has(item)) {
      set.add(item);
      out.push(item);
    }
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeOptionalDailyKey(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 32 ? trimmed : undefined;
}

function sanitizeLeaderboardEntries(raw: unknown): LeaderboardRunEntry[] {
  if (!Array.isArray(raw)) return [];
  const clean: LeaderboardRunEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<LeaderboardRunEntry>;
    const id = typeof r.id === 'string' && r.id.length > 0 ? r.id : null;
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const rawStats = (r.finalStats ?? {}) as Partial<LeaderboardRunEntry['finalStats']>;
    const rawBuild = (r.build ?? {}) as Record<string, unknown>;
    const build: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawBuild)) {
      const lv = sanitizeNonNegInt(v, 0);
      if (lv > 0) build[k] = lv;
    }

    const themeId =
      r.themeId === 'bloom' || r.themeId === 'corona' || r.themeId === 'umbra' || r.themeId === 'fibre'
        ? r.themeId
        : 'fibre';

    const hullId = isHullId(r.hullId) ? r.hullId : undefined;
    const weaponModId = isWeaponModId(r.weaponModId) ? r.weaponModId : undefined;
    const mode = isGameModeId(r.mode) ? r.mode : undefined;
    const challenges = sanitizeOptionalIdList(r.challenges, isChallengeId);
    const relicIds = sanitizeOptionalIdList(r.relicIds, isRelicId);
    const curseIds = sanitizeOptionalIdList(r.curseIds, isCurseId);
    const dailyDateKey = sanitizeOptionalDailyKey(r.dailyDateKey);

    clean.push({
      id,
      timestamp: sanitizeNonNegInt(r.timestamp, Date.now()),
      wave: Math.max(1, sanitizeNonNegInt(r.wave, 1)),
      timeSec: sanitizeFloat(r.timeSec, 0),
      kills: sanitizeNonNegInt(r.kills, 0),
      bossesDefeated: sanitizeNonNegInt(r.bossesDefeated, 0),
      maxChain: Math.max(1, sanitizeNonNegInt(r.maxChain, 1)),
      level: Math.max(1, sanitizeNonNegInt(r.level, 1)),
      won: Boolean(r.won),
      endless: Boolean(r.endless),
      themeName: typeof r.themeName === 'string' && r.themeName.length > 0 ? r.themeName : '弦面',
      themeId,
      finalStats: {
        damage: sanitizeFloat(rawStats.damage, 23),
        fireRate: sanitizeFloat(rawStats.fireRate, 4.8),
        critPct: sanitizeNonNegInt(rawStats.critPct, 5),
        speed: sanitizeNonNegInt(rawStats.speed, 305),
        maxHp: Math.max(1, sanitizeNonNegInt(rawStats.maxHp, 100)),
      },
      build,
      ...(hullId !== undefined ? { hullId } : {}),
      ...(weaponModId !== undefined ? { weaponModId } : {}),
      ...(mode !== undefined ? { mode } : {}),
      ...(challenges !== undefined ? { challenges } : {}),
      ...(relicIds !== undefined ? { relicIds } : {}),
      ...(curseIds !== undefined ? { curseIds } : {}),
      ...(dailyDateKey !== undefined ? { dailyDateKey } : {}),
    });
  }
  clean.sort(compareByCompositeRank);
  return clean.slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function computeSaveSummary(data: SavePayloadData): SaveSummary {
  const progress = getMetaTotalProgress(data.meta);
  const topLbWave = data.leaderboard.reduce((m, e) => Math.max(m, e.wave), 0);
  const topLbKills = data.leaderboard.reduce((m, e) => Math.max(m, e.kills), 0);
  return {
    shards: data.meta.shards,
    bestWave: Math.max(data.meta.bestWave, topLbWave),
    bestKills: Math.max(data.meta.bestKills, data.records.bestKills, topLbKills),
    leaderboardCount: data.leaderboard.length,
    metaLevelsCurrent: progress.current,
    metaLevelsMax: progress.max,
  };
}

function sanitizeOptionalHullId(raw: unknown): HullId | undefined {
  return isHullId(raw) ? raw : undefined;
}

function sanitizeOptionalHullList(raw: unknown): HullId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const set = new Set<HullId>(['prism01']);
  for (const item of raw) {
    if (isHullId(item)) set.add(item);
  }
  return [...set];
}

function sanitizeOptionalChallengeList(raw: unknown): ChallengeId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const set = new Set<ChallengeId>();
  for (const item of raw) {
    if (isChallengeId(item)) set.add(item);
  }
  return [...set];
}

export function readCurrentSaveData(): SavePayloadData {
  return {
    meta: loadMeta(),
    records: loadRecords(),
    leaderboard: loadLeaderboard(),
    codex: loadCodex(),
    visualSettings: loadVisualSettings(),
    selectedHull: loadSelectedHull(),
    unlockedHulls: loadUnlockedHulls(),
    activeChallenges: loadActiveChallenges(),
    achievements: loadAchievementState(),
    loadoutPrefs: loadLoadoutPrefs(),
    mastery: loadMasteryState(),
    missions: loadMissionState(),
  };
}

export function buildSaveEnvelope(
  data: SavePayloadData = readCurrentSaveData(),
  exportedAt = new Date().toISOString(),
): SaveEnvelope {
  const cleanData: SavePayloadData = {
    meta: sanitizeMetaState(data.meta),
    records: sanitizeRecords(data.records),
    leaderboard: sanitizeLeaderboardEntries(data.leaderboard),
    ...(data.codex ? { codex: sanitizeCodex(data.codex) } : {}),
    ...(data.visualSettings ? { visualSettings: sanitizeVisualSettings(data.visualSettings) } : {}),
    ...(data.selectedHull ? { selectedHull: sanitizeOptionalHullId(data.selectedHull) ?? 'prism01' } : {}),
    ...(data.unlockedHulls ? { unlockedHulls: sanitizeOptionalHullList(data.unlockedHulls) ?? ['prism01'] } : {}),
    ...(data.activeChallenges ? { activeChallenges: sanitizeOptionalChallengeList(data.activeChallenges) ?? [] } : {}),
    ...(data.achievements ? { achievements: sanitizeAchievementState(data.achievements) } : {}),
    ...(data.loadoutPrefs ? { loadoutPrefs: sanitizeLoadoutPrefs(data.loadoutPrefs) } : {}),
    ...(data.mastery ? { mastery: sanitizeMasteryState(data.mastery) } : {}),
    ...(data.missions ? { missions: sanitizeMissionState(data.missions) } : {}),
  };
  const checksum = computeFnv1aHex(canonicalStringify(cleanData));
  return {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum,
    summary: computeSaveSummary(cleanData),
    data: cleanData,
  };
}

/**
 * Builds the compact v2 slim payload before deflate-raw compression:
 * omits redundant summary, zero-level meta entries, default visualSettings keys,
 * empty arrays/codex sections, and rounds leaderboard floats to 1 decimal.
 */
function buildSlimV2Payload(envelope: SaveEnvelope): SlimSaveV2 {
  const d = envelope.data;
  const parsedTime = Date.parse(envelope.exportedAt);
  const slim: SlimSaveV2 = {
    app: SAVE_APP_ID,
    v: 2,
    t: Number.isNaN(parsedTime) ? Date.now() : parsedTime,
    m: {},
    r: {},
  };

  // Meta: omit zeros and zero-level upgrades
  if (d.meta.shards > 0) slim.m.s = d.meta.shards;
  if (d.meta.totalShardsEarned > 0) slim.m.ts = d.meta.totalShardsEarned;
  if (d.meta.totalRuns > 0) slim.m.r = d.meta.totalRuns;
  if (d.meta.bestWave > 0) slim.m.w = d.meta.bestWave;
  if (d.meta.bestKills > 0) slim.m.k = d.meta.bestKills;
  if (d.meta.bestBosses > 0) slim.m.b = d.meta.bestBosses;

  const nonZeroLevels: Record<string, number> = {};
  for (const def of META_UPGRADES) {
    const lv = d.meta.levels[def.id];
    if (lv > 0) nonZeroLevels[def.id] = lv;
  }
  if (Object.keys(nonZeroLevels).length > 0) {
    slim.m.l = nonZeroLevels;
  }

  // Records: omit default/zero fields
  if (d.records.bestKills > 0) slim.r.bk = d.records.bestKills;
  if (d.records.bestTimeSec > 0) slim.r.bt = d.records.bestTimeSec;
  if (d.records.bestChain > 0) slim.r.bc = d.records.bestChain;
  if (d.records.bestCores > 0) slim.r.bo = d.records.bestCores;
  if (d.records.runsWon > 0) slim.r.rw = d.records.runsWon;
  if (d.records.totalKills > 0) slim.r.tk = d.records.totalKills;
  if (d.records.themeIndex !== DEFAULT_THEME_INDEX) slim.r.ti = d.records.themeIndex;
  if (d.records.muted) slim.r.mu = 1;
  if (!d.records.autoAim) slim.r.aa = 0;
  if (d.records.visualIntensity !== 'surge') slim.r.vi = d.records.visualIntensity;

  // Leaderboard: compact tuples (0..11 frozen; optional index 12 carries v0.6 run metadata)
  if (d.leaderboard.length > 0) {
    slim.lb = d.leaderboard.map((entry): SlimLeaderboardTuple => {
      const flags = (entry.won ? 1 : 0) | (entry.endless ? 2 : 0);
      const tIdx = THEMES.findIndex((th) => th.id === entry.themeId);
      const themeIdx = tIdx >= 0 ? tIdx : DEFAULT_THEME_INDEX;
      const nonZeroBuild: Record<string, number> = {};
      for (const [k, v] of Object.entries(entry.build)) {
        if (v > 0) nonZeroBuild[k] = Math.floor(v);
      }

      const ext: SlimLeaderboardExtV2 = {};
      if (entry.hullId) ext.h = entry.hullId;
      if (entry.weaponModId) ext.wm = entry.weaponModId;
      if (entry.mode) ext.md = entry.mode;
      if (entry.challenges && entry.challenges.length > 0) ext.ch = [...entry.challenges];
      if (entry.relicIds && entry.relicIds.length > 0) ext.rl = [...entry.relicIds];
      if (entry.curseIds && entry.curseIds.length > 0) ext.cu = [...entry.curseIds];
      if (entry.dailyDateKey) ext.dk = entry.dailyDateKey;

      const baseTuple: [
        string,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        [number, number, number, number, number],
        Record<string, number>,
      ] = [
        entry.id,
        entry.timestamp,
        entry.wave,
        sanitizeFloat(entry.timeSec, 0),
        entry.kills,
        entry.bossesDefeated,
        entry.maxChain,
        entry.level,
        flags,
        themeIdx,
        [
          sanitizeFloat(entry.finalStats.damage, 23),
          sanitizeFloat(entry.finalStats.fireRate, 4.8),
          Math.floor(entry.finalStats.critPct),
          Math.floor(entry.finalStats.speed),
          Math.floor(entry.finalStats.maxHp),
        ],
        nonZeroBuild,
      ];

      return Object.keys(ext).length > 0 ? [...baseTuple, ext] : baseTuple;
    });
  }

  // Codex: omit empty sub-maps & implied discovered=true boolean
  if (d.codex) {
    const cx: SlimCodexV2 = {};
    const packPickMap = (
      src: Record<string, { discovered: boolean; picks: number }> | undefined,
    ): Record<string, number> | undefined => {
      if (!src) return undefined;
      const entries = Object.entries(src);
      if (entries.length === 0) return undefined;
      const packed: Record<string, number> = {};
      for (const [k, rec] of entries) {
        if (rec.discovered) packed[k] = rec.picks;
      }
      return Object.keys(packed).length > 0 ? packed : undefined;
    };

    const eEntries = Object.entries(d.codex.enemies);
    if (eEntries.length > 0) {
      cx.e = {};
      for (const [k, rec] of eEntries) {
        if (rec.discovered) cx.e[k] = [rec.kills, rec.firstWave];
      }
      if (Object.keys(cx.e).length === 0) delete cx.e;
    }
    const bEntries = Object.entries(d.codex.bosses);
    if (bEntries.length > 0) {
      cx.b = {};
      for (const [k, rec] of bEntries) {
        if (rec.discovered) cx.b[k] = [rec.kills, rec.firstWave];
      }
      if (Object.keys(cx.b).length === 0) delete cx.b;
    }
    const packedU = packPickMap(d.codex.upgrades);
    if (packedU) cx.u = packedU;
    const packedF = packPickMap(d.codex.fusions);
    if (packedF) cx.f = packedF;
    const packedRl = packPickMap(d.codex.relics);
    if (packedRl) cx.rl = packedRl;
    const packedCu = packPickMap(d.codex.curses);
    if (packedCu) cx.cu = packedCu;
    const packedHl = packPickMap(d.codex.hulls);
    if (packedHl) cx.hl = packedHl;
    const packedAn = packPickMap(d.codex.anomalies);
    if (packedAn) cx.an = packedAn;

    if (cx.e || cx.b || cx.u || cx.f || cx.rl || cx.cu || cx.hl || cx.an) {
      slim.cx = cx;
    }
  }

  // Visual settings: omit keys equal to DEFAULT_VISUAL_SETTINGS (includes compact cz/bv/sv/dn keys)
  if (d.visualSettings) {
    const vs: SlimVisualSettingsV2 = {};
    const cur = d.visualSettings;
    if (Math.abs(cur.vfxBrightness - DEFAULT_VISUAL_SETTINGS.vfxBrightness) > 1e-4) {
      vs.vfxBrightness = Math.round(cur.vfxBrightness * 100) / 100;
    }
    if (Math.abs(cur.vfxOpacity - DEFAULT_VISUAL_SETTINGS.vfxOpacity) > 1e-4) {
      vs.vfxOpacity = Math.round(cur.vfxOpacity * 100) / 100;
    }
    if (Math.abs(cur.rippleStrength - DEFAULT_VISUAL_SETTINGS.rippleStrength) > 1e-4) {
      vs.rippleStrength = Math.round(cur.rippleStrength * 100) / 100;
    }
    if (Math.abs(cur.lightWaveStrength - DEFAULT_VISUAL_SETTINGS.lightWaveStrength) > 1e-4) {
      vs.lightWaveStrength = Math.round(cur.lightWaveStrength * 100) / 100;
    }
    if (cur.threatClarity !== DEFAULT_VISUAL_SETTINGS.threatClarity) {
      vs.threatClarity = cur.threatClarity;
    }
    if (Math.abs(cur.screenShake - DEFAULT_VISUAL_SETTINGS.screenShake) > 1e-4) {
      vs.screenShake = Math.round(cur.screenShake * 100) / 100;
    }
    if (Math.abs(cur.cameraZoom - DEFAULT_VISUAL_SETTINGS.cameraZoom) > 1e-4) {
      vs.cz = Math.round(cur.cameraZoom * 100) / 100;
    }
    if (Math.abs(cur.bgmVolume - DEFAULT_VISUAL_SETTINGS.bgmVolume) > 1e-4) {
      vs.bv = Math.round(cur.bgmVolume * 100) / 100;
    }
    if (Math.abs(cur.sfxVolume - DEFAULT_VISUAL_SETTINGS.sfxVolume) > 1e-4) {
      vs.sv = Math.round(cur.sfxVolume * 100) / 100;
    }
    if (cur.showDamageNumbers !== DEFAULT_VISUAL_SETTINGS.showDamageNumbers) {
      vs.dn = cur.showDamageNumbers;
    }
    if (cur.autoOpenLevelUp) {
      vs.al = 1;
    }
    if (Object.keys(vs).length > 0) {
      slim.vs = vs;
    }
  }

  // Hulls & challenges: omit defaults / empties
  if (d.selectedHull && d.selectedHull !== 'prism01') {
    slim.h = d.selectedHull;
  }
  if (d.unlockedHulls) {
    const extraHulls = d.unlockedHulls.filter((id) => id !== 'prism01');
    if (extraHulls.length > 0) {
      slim.uh = extraHulls;
    }
  }
  if (d.activeChallenges && d.activeChallenges.length > 0) {
    slim.ch = [...d.activeChallenges];
  }

  // Achievements: omit empty fields and zero stats
  if (d.achievements) {
    const ac: SlimAchievementsV2 = {};
    if (Object.keys(d.achievements.unlocked).length > 0) {
      ac.u = { ...d.achievements.unlocked };
    }
    const claimedIds = Object.entries(d.achievements.claimed)
      .filter(([, flag]) => Boolean(flag))
      .map(([id]) => id);
    if (claimedIds.length > 0) {
      ac.c = claimedIds;
    }
    const nonZeroStats: Partial<Record<AchievementStatKey, number>> = {};
    for (let i = 0; i < ALL_ACHIEVEMENT_STAT_KEYS.length; i++) {
      const k = ALL_ACHIEVEMENT_STAT_KEYS[i];
      const v = d.achievements.stats[k];
      if (v > 0) nonZeroStats[k] = v;
    }
    if (Object.keys(nonZeroStats).length > 0) {
      ac.s = nonZeroStats;
    }
    const dailyEntries = Object.entries(d.achievements.dailyHistory);
    if (dailyEntries.length > 0) {
      ac.d = {};
      for (const [dk, rec] of dailyEntries) {
        ac.d[dk] = [rec.bestWave, rec.bestKills, rec.cleared ? 1 : 0, rec.timestamp];
      }
    }
    if (d.achievements.claimedCodexMilestones.length > 0) {
      ac.cm = [...d.achievements.claimedCodexMilestones];
    }
    if (ac.u || ac.c || ac.s || ac.d || ac.cm) {
      slim.ac = ac;
    }
  }

  // Loadout preferences: omit defaults
  if (d.loadoutPrefs) {
    const lp: SlimLoadoutPrefsV2 = {};
    if (d.loadoutPrefs.selectedMode !== 'campaign') {
      lp.md = d.loadoutPrefs.selectedMode;
    }
    if (d.loadoutPrefs.selectedWeaponMod !== 'calibrated') {
      lp.wm = d.loadoutPrefs.selectedWeaponMod;
    }
    if (lp.md || lp.wm) {
      slim.lp = lp;
    }
  }

  // Hull mastery & deep-space encounters: omit default hull records, empty encounter map & default false auto-cruise
  if (d.mastery) {
    const hm: SlimMasteryV2 = {};
    const nonDefaultHulls: Partial<Record<HullId, SlimHullMasteryTuple>> = {};
    for (let i = 0; i < ALL_HULL_IDS.length; i++) {
      const hullId = ALL_HULL_IDS[i];
      const rec = d.mastery.hulls[hullId];
      if (rec && !isDefaultHullMasteryRecord(rec)) {
        nonDefaultHulls[hullId] = [
          rec.xp,
          rec.runs,
          rec.wins,
          rec.bestWave,
          rec.totalKills,
          rec.totalAbsorbs,
        ];
      }
    }
    if (Object.keys(nonDefaultHulls).length > 0) {
      hm.h = nonDefaultHulls;
    }

    const seenEntries = Object.entries(d.mastery.seenEncounters);
    if (seenEntries.length > 0) {
      const packedSeen: Record<string, number> = {};
      for (const [id, count] of seenEntries) {
        const cleanCount = sanitizeNonNegInt(count, 0);
        if (cleanCount > 0) packedSeen[id] = cleanCount;
      }
      if (Object.keys(packedSeen).length > 0) {
        hm.e = packedSeen;
      }
    }

    if (d.mastery.autoCruiseRoutes) {
      hm.ac = 1;
    }

    if (hm.h || hm.e || hm.ac) {
      slim.hm = hm;
    }
  }

  // Starport persistent missions: omit when untouched default state
  if (d.missions && !isDefaultMissionState(d.missions)) {
    const ms: SlimMissionsV2 = {};
    if (d.missions.active.length > 0) {
      ms.a = d.missions.active.map((slot): SlimMissionSlotTuple =>
        slot.usedHulls && slot.usedHulls.length > 0
          ? [slot.id, slot.progress, [...slot.usedHulls]]
          : [slot.id, slot.progress],
      );
    }
    if (d.missions.completedIds.length > 0) {
      ms.c = [...d.missions.completedIds];
    }
    if (d.missions.totalClaimed > 0) {
      ms.tc = d.missions.totalClaimed;
    }
    if (d.missions.poolCursor > 0) {
      ms.pc = d.missions.poolCursor;
    }
    if (ms.a || ms.c || ms.tc || ms.pc) {
      slim.ms = ms;
    }
  }

  return slim;
}

function hydrateSlimV2ToEnvelope(
  obj: Record<string, unknown>,
  rawChecksum: string,
): ParseSaveResult {
  const foreignTag = obj.app ?? obj.game ?? obj.gameId ?? obj.appId;
  if (typeof foreignTag === 'string' && foreignTag !== SAVE_APP_ID) {
    return {
      ok: false,
      code: 'other_app',
      message: '该存档属于其他游戏，无法导入《棱镜狂潮》',
    };
  }
  if (obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }
  if (obj.v !== 2) {
    return {
      ok: false,
      code: 'unsupported_version',
      message: '存档版本与当前游戏不兼容，未修改当前进度',
    };
  }
  if (!obj.m || typeof obj.m !== 'object' || Array.isArray(obj.m)) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }
  if (!obj.r || typeof obj.r !== 'object' || Array.isArray(obj.r)) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  const m = obj.m as SlimSaveV2['m'];
  const r = obj.r as SlimSaveV2['r'];

  const meta = sanitizeMetaState({
    shards: m.s ?? 0,
    totalShardsEarned: m.ts ?? 0,
    totalRuns: m.r ?? 0,
    bestWave: m.w ?? 0,
    bestKills: m.k ?? 0,
    bestBosses: m.b ?? 0,
    levels: m.l ?? {},
  });

  const records = sanitizeRecords({
    bestKills: r.bk ?? 0,
    bestTimeSec: r.bt ?? 0,
    bestChain: r.bc ?? 0,
    bestCores: r.bo ?? 0,
    runsWon: r.rw ?? 0,
    totalKills: r.tk ?? 0,
    themeIndex: r.ti ?? DEFAULT_THEME_INDEX,
    muted: r.mu === 1,
    autoAim: r.aa !== 0,
    visualIntensity: r.vi ?? 'surge',
  });

  const rawLb: LeaderboardRunEntry[] = [];
  if (Array.isArray(obj.lb)) {
    for (const tuple of obj.lb) {
      if (!Array.isArray(tuple) || tuple.length < 12) continue;
      const flags = sanitizeNonNegInt(tuple[8], 0);
      const tIdx = sanitizeNonNegInt(tuple[9], DEFAULT_THEME_INDEX);
      const theme = THEMES[tIdx] ?? THEMES[DEFAULT_THEME_INDEX];
      const fsArr = Array.isArray(tuple[10]) ? tuple[10] : [];
      const ext =
        tuple.length >= 13 && tuple[12] && typeof tuple[12] === 'object' && !Array.isArray(tuple[12])
          ? (tuple[12] as SlimLeaderboardExtV2)
          : undefined;
      rawLb.push({
        id: typeof tuple[0] === 'string' ? tuple[0] : '',
        timestamp: sanitizeNonNegInt(tuple[1], Date.now()),
        wave: sanitizeNonNegInt(tuple[2], 1),
        timeSec: sanitizeFloat(tuple[3], 0),
        kills: sanitizeNonNegInt(tuple[4], 0),
        bossesDefeated: sanitizeNonNegInt(tuple[5], 0),
        maxChain: sanitizeNonNegInt(tuple[6], 1),
        level: sanitizeNonNegInt(tuple[7], 1),
        won: (flags & 1) !== 0,
        endless: (flags & 2) !== 0,
        themeId: theme.id,
        themeName: theme.zhName,
        finalStats: {
          damage: sanitizeFloat(fsArr[0], 23),
          fireRate: sanitizeFloat(fsArr[1], 4.8),
          critPct: sanitizeNonNegInt(fsArr[2], 5),
          speed: sanitizeNonNegInt(fsArr[3], 305),
          maxHp: sanitizeNonNegInt(fsArr[4], 100),
        },
        build:
          tuple[11] && typeof tuple[11] === 'object' && !Array.isArray(tuple[11])
            ? (tuple[11] as Record<string, number>)
            : {},
        ...(ext?.h !== undefined ? { hullId: ext.h } : {}),
        ...(ext?.wm !== undefined ? { weaponModId: ext.wm } : {}),
        ...(ext?.md !== undefined ? { mode: ext.md } : {}),
        ...(ext?.ch !== undefined ? { challenges: ext.ch } : {}),
        ...(ext?.rl !== undefined ? { relicIds: ext.rl } : {}),
        ...(ext?.cu !== undefined ? { curseIds: ext.cu } : {}),
        ...(ext?.dk !== undefined ? { dailyDateKey: ext.dk } : {}),
      });
    }
  }
  const leaderboard = sanitizeLeaderboardEntries(rawLb);

  const rawCodexInput = createEmptyCodexState();
  const hydratePickBucket = (
    src: Record<string, number> | undefined,
    target: Record<string, { discovered: boolean; picks: number }>,
  ): void => {
    if (!src || typeof src !== 'object') return;
    for (const [k, picks] of Object.entries(src)) {
      target[k] = {
        discovered: true,
        picks: sanitizeNonNegInt(picks, 0),
      };
    }
  };

  if (obj.cx && typeof obj.cx === 'object' && !Array.isArray(obj.cx)) {
    const cx = obj.cx as SlimCodexV2;
    if (cx.e && typeof cx.e === 'object') {
      for (const [k, val] of Object.entries(cx.e)) {
        if (Array.isArray(val)) {
          rawCodexInput.enemies[Number(k)] = {
            discovered: true,
            kills: sanitizeNonNegInt(val[0], 0),
            firstWave: sanitizeNonNegInt(val[1], 0),
          };
        }
      }
    }
    if (cx.b && typeof cx.b === 'object') {
      for (const [k, val] of Object.entries(cx.b)) {
        if (Array.isArray(val)) {
          rawCodexInput.bosses[k] = {
            discovered: true,
            kills: sanitizeNonNegInt(val[0], 0),
            firstWave: sanitizeNonNegInt(val[1], 0),
          };
        }
      }
    }
    hydratePickBucket(cx.u, rawCodexInput.upgrades);
    hydratePickBucket(cx.f, rawCodexInput.fusions);
    hydratePickBucket(cx.rl, rawCodexInput.relics);
    hydratePickBucket(cx.cu, rawCodexInput.curses);
    hydratePickBucket(cx.hl, rawCodexInput.hulls);
    hydratePickBucket(cx.an, rawCodexInput.anomalies);
  }

  let hydratedVs: Partial<VisualSettings> | undefined;
  if (obj.vs && typeof obj.vs === 'object' && !Array.isArray(obj.vs)) {
    const rawVs = obj.vs as SlimVisualSettingsV2;
    hydratedVs = {
      ...rawVs,
      ...(rawVs.cz !== undefined ? { cameraZoom: rawVs.cz } : {}),
      ...(rawVs.bv !== undefined ? { bgmVolume: rawVs.bv } : {}),
      ...(rawVs.sv !== undefined ? { sfxVolume: rawVs.sv } : {}),
      ...(rawVs.dn !== undefined ? { showDamageNumbers: rawVs.dn === true || rawVs.dn === 1 } : {}),
      ...(rawVs.al !== undefined
        ? { autoOpenLevelUp: rawVs.al === 1 || (rawVs.al as unknown) === true }
        : {}),
    };
  }

  let hydratedAchievements: AchievementStoreState | undefined;
  if (obj.ac && typeof obj.ac === 'object' && !Array.isArray(obj.ac)) {
    const ac = obj.ac as SlimAchievementsV2;
    const claimedMap: Record<string, boolean> = {};
    if (Array.isArray(ac.c)) {
      for (let i = 0; i < ac.c.length; i++) {
        const id = ac.c[i];
        if (typeof id === 'string') claimedMap[id] = true;
      }
    } else if (ac.c && typeof ac.c === 'object') {
      for (const [id, flag] of Object.entries(ac.c)) {
        if (flag) claimedMap[id] = true;
      }
    }
    const dailyMap: Record<
      string,
      { bestWave: number; bestKills: number; cleared: boolean; timestamp: number }
    > = {};
    if (ac.d && typeof ac.d === 'object' && !Array.isArray(ac.d)) {
      for (const [dk, tuple] of Object.entries(ac.d)) {
        if (!Array.isArray(tuple) || tuple.length < 4) continue;
        dailyMap[dk] = {
          bestWave: sanitizeNonNegInt(tuple[0], 1),
          bestKills: sanitizeNonNegInt(tuple[1], 0),
          cleared: tuple[2] === 1,
          timestamp: sanitizeNonNegInt(tuple[3], Date.now()),
        };
      }
    }
    hydratedAchievements = sanitizeAchievementState({
      unlocked: ac.u ?? {},
      claimed: claimedMap,
      stats: ac.s ?? {},
      dailyHistory: dailyMap,
      claimedCodexMilestones: Array.isArray(ac.cm) ? ac.cm : [],
    });
  }

  let hydratedLoadoutPrefs: LoadoutPrefs | undefined;
  if (obj.lp && typeof obj.lp === 'object' && !Array.isArray(obj.lp)) {
    const lp = obj.lp as SlimLoadoutPrefsV2;
    hydratedLoadoutPrefs = sanitizeLoadoutPrefs({
      selectedMode: lp.md,
      selectedWeaponMod: lp.wm,
    });
  }

  let hydratedMastery: MasteryStoreState | undefined;
  if (obj.hm && typeof obj.hm === 'object' && !Array.isArray(obj.hm)) {
    const hm = obj.hm as SlimMasteryV2;
    const rawHulls: Partial<Record<HullId, Partial<HullMasteryRecord>>> = {};
    if (hm.h && typeof hm.h === 'object' && !Array.isArray(hm.h)) {
      for (const [hullId, tuple] of Object.entries(hm.h)) {
        if (!isHullId(hullId) || !Array.isArray(tuple)) continue;
        rawHulls[hullId] = {
          xp: sanitizeNonNegInt(tuple[0], 0),
          runs: sanitizeNonNegInt(tuple[1], 0),
          wins: sanitizeNonNegInt(tuple[2], 0),
          bestWave: sanitizeNonNegInt(tuple[3], 0),
          totalKills: sanitizeNonNegInt(tuple[4], 0),
          totalAbsorbs: sanitizeNonNegInt(tuple[5], 0),
        };
      }
    }
    hydratedMastery = sanitizeMasteryState({
      hulls: rawHulls,
      seenEncounters: hm.e && typeof hm.e === 'object' && !Array.isArray(hm.e) ? hm.e : {},
      autoCruiseRoutes: hm.ac === 1 || (hm.ac as unknown) === true,
    });
  }

  let hydratedMissions: MissionStoreState | undefined;
  if (obj.ms && typeof obj.ms === 'object' && !Array.isArray(obj.ms)) {
    const ms = obj.ms as SlimMissionsV2;
    const rawActive: Partial<MissionSlotState>[] = [];
    if (Array.isArray(ms.a)) {
      for (let i = 0; i < ms.a.length; i++) {
        const tuple = ms.a[i];
        if (!Array.isArray(tuple) || !isMissionId(tuple[0])) continue;
        const usedHulls = Array.isArray(tuple[2])
          ? tuple[2].filter((h): h is HullId => isHullId(h))
          : undefined;
        rawActive.push({
          id: tuple[0],
          progress: sanitizeNonNegInt(tuple[1], 0),
          ...(usedHulls && usedHulls.length > 0 ? { usedHulls } : {}),
        });
      }
    }
    hydratedMissions = sanitizeMissionState({
      active: rawActive as MissionSlotState[],
      completedIds: Array.isArray(ms.c) ? ms.c.filter((id): id is MissionId => isMissionId(id)) : [],
      totalClaimed: sanitizeNonNegInt(ms.tc, 0),
      poolCursor: sanitizeNonNegInt(ms.pc, 0),
    });
  }

  const cleanData: SavePayloadData = {
    meta,
    records,
    leaderboard,
    codex: sanitizeCodex(rawCodexInput),
    visualSettings: sanitizeVisualSettings(hydratedVs),
    selectedHull: sanitizeOptionalHullId(obj.h) ?? 'prism01',
    unlockedHulls: sanitizeOptionalHullList(Array.isArray(obj.uh) ? ['prism01', ...obj.uh] : ['prism01']) ?? ['prism01'],
    activeChallenges: sanitizeOptionalChallengeList(Array.isArray(obj.ch) ? obj.ch : []) ?? [],
    achievements: hydratedAchievements ?? createEmptyAchievementState(),
    loadoutPrefs: hydratedLoadoutPrefs ?? createDefaultLoadoutPrefs(),
    mastery: hydratedMastery ?? createEmptyMasteryState(),
    missions: hydratedMissions ?? createDefaultMissionState(),
  };

  const tNum = Number(obj.t);
  const exportedAt =
    Number.isFinite(tNum) && tNum > 0 ? new Date(tNum).toISOString() : new Date().toISOString();

  const envelope: SaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum: rawChecksum.toLowerCase(),
    summary: computeSaveSummary(cleanData),
    data: cleanData,
  };

  return { ok: true, envelope, source: 'code', codeVersion: 2 };
}

/**
 * Legacy synchronous PRISM1: encoder (kept for fallback when CompressionStream is unavailable
 * and for backwards-compatibility testing).
 */
export function encodeSaveCodeV1(envelope: SaveEnvelope): string {
  const json = JSON.stringify(envelope);
  return `${SAVE_CODE_PREFIX_V1}${encodeBase64UrlUtf8(json)}`;
}

/**
 * Encodes a save envelope into compact compressed `PRISM2:<fnv1a>:<base64url-deflate-raw>` format.
 * Gracefully falls back to `PRISM1:` if `CompressionStream('deflate-raw')` is unavailable.
 */
export async function encodeSaveCode(envelope: SaveEnvelope): Promise<string> {
  if (!isDeflateRawSupported()) {
    return encodeSaveCodeV1(envelope);
  }
  try {
    const slim = buildSlimV2Payload(envelope);
    const slimJson = JSON.stringify(slim);
    const checksum = computeFnv1aHex(slimJson);
    const compressed = await compressDeflateRaw(new TextEncoder().encode(slimJson));
    return `${SAVE_CODE_PREFIX_V2}${checksum}:${encodeBase64UrlBytes(compressed)}`;
  } catch {
    return encodeSaveCodeV1(envelope);
  }
}

function parseV1JsonEnvelope(
  jsonText: string,
  source: 'code' | 'json',
): ParseSaveResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Cross-game check (supports `app`, `game`, `gameId`, `appId`)
  const foreignTag = obj.app ?? obj.game ?? obj.gameId ?? obj.appId;
  if (typeof foreignTag === 'string' && foreignTag !== SAVE_APP_ID) {
    return {
      ok: false,
      code: 'other_app',
      message: '该存档属于其他游戏，无法导入《棱镜狂潮》',
    };
  }

  if (obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      code: 'unsupported_version',
      message: '存档版本与当前游戏不兼容，未修改当前进度',
    };
  }

  if (
    typeof obj.checksum !== 'string' ||
    !/^[0-9a-f]{8}$/i.test(obj.checksum) ||
    !obj.data ||
    typeof obj.data !== 'object' ||
    Array.isArray(obj.data)
  ) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  const rawData = obj.data as Record<string, unknown>;
  if (
    !rawData.meta ||
    typeof rawData.meta !== 'object' ||
    Array.isArray(rawData.meta) ||
    !rawData.records ||
    typeof rawData.records !== 'object' ||
    Array.isArray(rawData.records) ||
    !Array.isArray(rawData.leaderboard)
  ) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  // Strict deterministic FNV-1a verification against raw data BEFORE sanitization
  const actualChecksum = computeFnv1aHex(canonicalStringify(obj.data));
  if (actualChecksum !== obj.checksum.toLowerCase()) {
    return {
      ok: false,
      code: 'corrupted',
      message: '存档内容不完整或已损坏，未修改当前进度',
    };
  }

  const cleanData: SavePayloadData = {
    meta: sanitizeMetaState(rawData.meta),
    records: sanitizeRecords(rawData.records),
    leaderboard: sanitizeLeaderboardEntries(rawData.leaderboard),
    ...(rawData.codex ? { codex: sanitizeCodex(rawData.codex) } : {}),
    ...(rawData.visualSettings
      ? { visualSettings: sanitizeVisualSettings(rawData.visualSettings as Partial<VisualSettings>) }
      : {}),
    ...(rawData.selectedHull !== undefined
      ? { selectedHull: sanitizeOptionalHullId(rawData.selectedHull) ?? 'prism01' }
      : {}),
    ...(rawData.unlockedHulls !== undefined
      ? { unlockedHulls: sanitizeOptionalHullList(rawData.unlockedHulls) ?? ['prism01'] }
      : {}),
    ...(rawData.activeChallenges !== undefined
      ? { activeChallenges: sanitizeOptionalChallengeList(rawData.activeChallenges) ?? [] }
      : {}),
    ...(rawData.achievements
      ? { achievements: sanitizeAchievementState(rawData.achievements) }
      : {}),
    ...(rawData.loadoutPrefs
      ? { loadoutPrefs: sanitizeLoadoutPrefs(rawData.loadoutPrefs) }
      : {}),
    ...(rawData.mastery ? { mastery: sanitizeMasteryState(rawData.mastery) } : {}),
    ...(rawData.missions ? { missions: sanitizeMissionState(rawData.missions) } : {}),
  };

  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : new Date().toISOString();

  const envelope: SaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum: obj.checksum.toLowerCase(),
    summary: computeSaveSummary(cleanData),
    data: cleanData,
  };

  return {
    ok: true,
    envelope,
    source,
    ...(source === 'code' ? { codeVersion: 1 as const } : {}),
  };
}

/**
 * Parses and verifies `PRISM2:` (compressed slim v2), legacy `PRISM1:` (uncompressed v1),
 * or exported `.json` save files with strict FNV-1a integrity & cross-game checks.
 */
export async function parseSaveInput(rawInput: string): Promise<ParseSaveResult> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'empty',
      message: '请先粘贴存档码或选择存档文件',
    };
  }

  // Detect single-line save code prefix (including foreign game prefixes like OMNI1:/OMNI2:/AURA1:)
  const prefixMatch = trimmed.match(/^([A-Za-z0-9_-]{2,24}):([\s\S]+)$/);
  if (prefixMatch && !trimmed.startsWith('{')) {
    const prefix = `${prefixMatch[1]}:`;
    const body = prefixMatch[2].trim();

    if (prefix === SAVE_CODE_PREFIX_V2) {
      const v2Parts = body.match(/^([0-9a-fA-F]{8}):([\s\S]+)$/);
      if (!v2Parts) {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }
      if (!isDeflateRawSupported()) {
        return {
          ok: false,
          code: 'unsupported_version',
          message: '当前浏览器不支持解压 PRISM2 存档码，请改用 .json 备份文件导入',
        };
      }
      const expectedChecksum = v2Parts[1].toLowerCase();
      let jsonText: string;
      try {
        const compressedBytes = decodeBase64UrlBytes(v2Parts[2]);
        const rawBytes = await decompressDeflateRaw(compressedBytes);
        jsonText = new TextDecoder('utf-8', { fatal: true }).decode(rawBytes);
      } catch {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }

      if (computeFnv1aHex(jsonText) !== expectedChecksum) {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }
      return hydrateSlimV2ToEnvelope(parsed as Record<string, unknown>, expectedChecksum);
    }

    if (prefix === SAVE_CODE_PREFIX_V1) {
      let jsonText: string;
      try {
        jsonText = decodeBase64UrlUtf8(body);
      } catch {
        return {
          ok: false,
          code: 'corrupted',
          message: '存档内容不完整或已损坏，未修改当前进度',
        };
      }
      return parseV1JsonEnvelope(jsonText, 'code');
    }

    return {
      ok: false,
      code: 'other_app',
      message: '该存档属于其他游戏，无法导入《棱镜狂潮》',
    };
  }

  return parseV1JsonEnvelope(trimmed, 'json');
}

export const parseSaveCode = parseSaveInput;

/**
 * Applies a verified save envelope atomically across all storage domains.
 * Explicitly resets any missing optional domain to its clean default first to prevent
 * cross-save contamination from older PRISM1 / JSON saves, then backfills derived codex & hull milestones.
 */
export function applyImportedSave(envelope: SaveEnvelope): SavePayloadData {
  const cleanMeta = sanitizeMetaState(envelope.data.meta);
  const cleanRecords = sanitizeRecords(envelope.data.records);
  const cleanLeaderboard = sanitizeLeaderboardEntries(envelope.data.leaderboard);

  saveMeta(cleanMeta);
  saveRecords(cleanRecords);
  saveLeaderboard(cleanLeaderboard);

  // Reset missing optional domains to clean defaults before writing imported overrides
  saveCodex(envelope.data.codex ? sanitizeCodex(envelope.data.codex) : createEmptyCodexState());
  saveVisualSettings(
    envelope.data.visualSettings
      ? sanitizeVisualSettings(envelope.data.visualSettings)
      : { ...DEFAULT_VISUAL_SETTINGS },
  );
  saveUnlockedHulls(
    envelope.data.unlockedHulls
      ? (sanitizeOptionalHullList(envelope.data.unlockedHulls) ?? ['prism01'])
      : ['prism01'],
  );
  saveActiveChallenges(
    envelope.data.activeChallenges
      ? (sanitizeOptionalChallengeList(envelope.data.activeChallenges) ?? [])
      : [],
  );
  const cleanAchievements = envelope.data.achievements
    ? sanitizeAchievementState(envelope.data.achievements)
    : createEmptyAchievementState();
  saveAchievementState(cleanAchievements);
  saveLoadoutPrefs(
    envelope.data.loadoutPrefs
      ? sanitizeLoadoutPrefs(envelope.data.loadoutPrefs)
      : createDefaultLoadoutPrefs(),
  );
  saveMasteryState(
    envelope.data.mastery
      ? sanitizeMasteryState(envelope.data.mastery)
      : createEmptyMasteryState(),
  );
  saveMissionState(
    envelope.data.missions
      ? sanitizeMissionState(envelope.data.missions)
      : createDefaultMissionState(),
  );

  // Derived backfills for legacy/partial saves
  seedCodexFromLeaderboard(cleanLeaderboard);

  const topLbWave = cleanLeaderboard.reduce((m, e) => Math.max(m, e.wave), 0);
  const topLbKills = cleanLeaderboard.reduce((m, e) => Math.max(m, e.kills), 0);
  const topLbBosses = cleanLeaderboard.reduce((m, e) => Math.max(m, e.bossesDefeated), 0);
  const topLbChain = cleanLeaderboard.reduce((m, e) => Math.max(m, e.maxChain), 0);
  const { unlocked: syncedHulls } = syncMilestoneUnlockedHulls({
    totalKills: Math.max(cleanRecords.totalKills, cleanAchievements.stats.totalKills),
    bestKills: Math.max(
      cleanMeta.bestKills,
      cleanRecords.bestKills,
      topLbKills,
      cleanAchievements.stats.bestKills,
    ),
    bestWave: Math.max(cleanMeta.bestWave, topLbWave, cleanAchievements.stats.bestWave),
    totalBosses: Math.max(
      cleanAchievements.stats.totalBosses,
      cleanMeta.bestBosses,
      topLbBosses,
    ),
    bestBosses: Math.max(
      cleanMeta.bestBosses,
      topLbBosses,
      cleanAchievements.stats.bestBossesInRun,
    ),
    bestChain: Math.max(
      cleanRecords.bestChain,
      topLbChain,
      cleanAchievements.stats.bestChain,
    ),
  });

  const requestedHull = envelope.data.selectedHull
    ? (sanitizeOptionalHullId(envelope.data.selectedHull) ?? 'prism01')
    : 'prism01';
  saveSelectedHull(isHullPlayable(requestedHull, syncedHulls) ? requestedHull : 'prism01');

  return readCurrentSaveData();
}

/**
 * Clears every registered key in `SAVE_STORAGE_KEYS` and writes clean initial defaults
 * (ensuring in-memory caches like codex are also reset cleanly).
 */
export function resetAllLocalSaveData(): SavePayloadData {
  try {
    for (const key of Object.values(SAVE_STORAGE_KEYS)) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }

  saveMeta(createDefaultMetaState());
  saveRecords({
    bestKills: 0,
    bestTimeSec: 0,
    bestChain: 0,
    bestCores: 0,
    runsWon: 0,
    totalKills: 0,
    themeIndex: DEFAULT_THEME_INDEX,
    muted: false,
    autoAim: true,
    visualIntensity: 'surge',
  });
  saveLeaderboard([]);
  saveCodex(createEmptyCodexState());
  saveVisualSettings({ ...DEFAULT_VISUAL_SETTINGS });
  saveUnlockedHulls(['prism01']);
  saveSelectedHull('prism01');
  saveActiveChallenges([]);
  saveAchievementState(createEmptyAchievementState());
  saveLoadoutPrefs(createDefaultLoadoutPrefs());
  saveMasteryState(createEmptyMasteryState());
  saveMissionState(createDefaultMissionState());

  return readCurrentSaveData();
}

export function formatSaveFilename(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `prism-surge-save-${yyyy}${mm}${dd}-${hh}${mi}.json`;
}

export function formatExportedTimestamp(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const d = new Date(t);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function downloadSaveFile(envelope: SaveEnvelope): string {
  const filename = formatSaveFilename();
  const json = JSON.stringify(envelope, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
