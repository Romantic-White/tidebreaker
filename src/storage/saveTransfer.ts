import {
  ChallengeId,
  HullId,
  isChallengeId,
  isHullId,
  loadActiveChallenges,
  loadSelectedHull,
  loadUnlockedHulls,
  saveActiveChallenges,
  saveSelectedHull,
  saveUnlockedHulls,
} from '../config/challenges.ts';
import { createDefaultMetaLevels, META_UPGRADES } from '../config/metaUpgrades.ts';
import { DEFAULT_THEME_INDEX, THEMES } from '../config/themes.ts';
import { CodexState, loadCodex, sanitizeCodex, saveCodex } from './codex.ts';
import {
  compareByCompositeRank,
  LeaderboardRunEntry,
  loadLeaderboard,
  MAX_LEADERBOARD_ENTRIES,
  saveLeaderboard,
} from './leaderboard.ts';
import {
  getMetaTotalProgress,
  loadMeta,
  MetaState,
  saveMeta,
} from './meta.ts';
import { loadRecords, LocalRecords, sanitizeVisualIntensity, saveRecords } from './records.ts';
import {
  loadVisualSettings,
  sanitizeVisualSettings,
  saveVisualSettings,
  VisualSettings,
} from './visualSettings.ts';

export const SAVE_APP_ID = 'prism-surge' as const;
export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_CODE_PREFIX = 'PRISM1:' as const;

export const SAVE_STORAGE_KEYS = {
  meta: 'tidebreaker_v03_meta',
  records: 'tidebreaker_v01_records',
  leaderboard: 'prism_surge_v02_leaderboard',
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
  | { readonly ok: true; readonly envelope: SaveEnvelope; readonly source: 'code' | 'json' }
  | { readonly ok: false; readonly code: ParseSaveErrorCode; readonly message: string };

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
  const Buf = (globalThis as unknown as { Buffer?: { from(arr: Uint8Array): { toString(enc: string): string } } }).Buffer;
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
  const Buf = (globalThis as unknown as { Buffer?: { from(str: string, enc: string): Uint8Array } }).Buffer;
  if (Buf) {
    return new Uint8Array(Buf.from(b64, 'base64'));
  }
  throw new Error('Base64 decoding unavailable');
}

export function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64UrlUtf8(encoded: string): string {
  const compact = encoded.replace(/\s+/g, '');
  if (!compact || !/^[A-Za-z0-9\-_]+={0,2}$/.test(compact)) {
    throw new Error('Invalid base64url characters');
  }
  let std = compact.replace(/-/g, '+').replace(/_/g, '/');
  const mod = std.length % 4;
  if (mod === 1) throw new Error('Invalid base64url length');
  if (mod === 2) std += '==';
  else if (mod === 3) std += '=';
  const bytes = base64ToBytes(std);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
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
  const rawLevels = (obj.levels && typeof obj.levels === 'object' ? obj.levels : {}) as Record<string, unknown>;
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

    clean.push({
      id,
      timestamp: sanitizeNonNegInt(r.timestamp, Date.now()),
      wave: Math.max(1, sanitizeNonNegInt(r.wave, 1)),
      timeSec: sanitizeNonNegInt(r.timeSec, 0),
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

export function encodeSaveCode(envelope: SaveEnvelope): string {
  const json = JSON.stringify(envelope);
  return `${SAVE_CODE_PREFIX}${encodeBase64UrlUtf8(json)}`;
}

export function parseSaveInput(rawInput: string): ParseSaveResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'empty',
      message: '请先粘贴存档码或选择存档文件',
    };
  }

  let source: 'code' | 'json' = 'json';
  let jsonText = trimmed;

  // Detect single-line save code prefix (including foreign game prefixes like OTHER1:...)
  const prefixMatch = trimmed.match(/^([A-Za-z0-9_-]{2,24}):([\s\S]+)$/);
  if (prefixMatch && !trimmed.startsWith('{')) {
    const prefix = `${prefixMatch[1]}:`;
    if (prefix !== SAVE_CODE_PREFIX) {
      return {
        ok: false,
        code: 'other_app',
        message: '该存档属于其他游戏，无法导入《棱镜狂潮》',
      };
    }
    source = 'code';
    try {
      jsonText = decodeBase64UrlUtf8(prefixMatch[2]);
    } catch {
      return {
        ok: false,
        code: 'corrupted',
        message: '存档内容不完整或已损坏，未修改当前进度',
      };
    }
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

  return { ok: true, envelope, source };
}

export function applyImportedSave(envelope: SaveEnvelope): SavePayloadData {
  const cleanMeta = sanitizeMetaState(envelope.data.meta);
  const cleanRecords = sanitizeRecords(envelope.data.records);
  const cleanLeaderboard = sanitizeLeaderboardEntries(envelope.data.leaderboard);

  saveMeta(cleanMeta);
  saveRecords(cleanRecords);
  saveLeaderboard(cleanLeaderboard);

  if (envelope.data.codex) {
    saveCodex(sanitizeCodex(envelope.data.codex));
  }
  if (envelope.data.visualSettings) {
    saveVisualSettings(sanitizeVisualSettings(envelope.data.visualSettings));
  }
  if (envelope.data.unlockedHulls) {
    saveUnlockedHulls(sanitizeOptionalHullList(envelope.data.unlockedHulls) ?? ['prism01']);
  }
  if (envelope.data.selectedHull) {
    saveSelectedHull(sanitizeOptionalHullId(envelope.data.selectedHull) ?? 'prism01');
  }
  if (envelope.data.activeChallenges) {
    saveActiveChallenges(sanitizeOptionalChallengeList(envelope.data.activeChallenges) ?? []);
  }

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
