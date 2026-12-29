import {
  type ChallengeId,
  type HullId,
  isChallengeId,
  isHullId,
  isWeaponModId,
  type WeaponModId,
} from '../config/challenges.ts';
import { type GameModeId, isGameModeId } from '../config/modes.ts';
import { type CurseId, isCurseId, isRelicId, type RelicId } from '../config/relics.ts';
import type { ThemePalette } from '../config/themes.ts';

export const LEADERBOARD_STORAGE_KEY = 'prism_surge_v02_leaderboard';
export const MAX_LEADERBOARD_ENTRIES = 50;

export type LeaderboardSortKey = 'wave' | 'kills' | 'time' | 'recent';

export interface LeaderboardFinalStats {
  readonly damage: number;
  readonly fireRate: number;
  readonly critPct: number;
  readonly speed: number;
  readonly maxHp: number;
}

export interface LeaderboardRunEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly wave: number;
  readonly timeSec: number;
  readonly kills: number;
  readonly bossesDefeated: number;
  readonly maxChain: number;
  readonly level: number;
  readonly won: boolean;
  readonly endless: boolean;
  readonly themeName: string;
  readonly themeId: ThemePalette['id'];
  readonly finalStats: LeaderboardFinalStats;
  readonly build: Record<string, number>;
  readonly hullId?: HullId;
  readonly weaponModId?: WeaponModId;
  readonly mode?: GameModeId;
  readonly challenges?: readonly ChallengeId[];
  readonly relicIds?: readonly RelicId[];
  readonly curseIds?: readonly CurseId[];
  readonly dailyDateKey?: string;
}

function sanitizeInt(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function sanitizeFloat(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : fallback;
}

function sanitizeThemeId(v: unknown): ThemePalette['id'] {
  if (v === 'bloom' || v === 'corona' || v === 'umbra' || v === 'fibre') return v;
  return 'fibre';
}

function sanitizeUniqueIdList<T extends string>(
  raw: unknown,
  guard: (v: unknown) => v is T,
): T[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<T>();
  const out: T[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (guard(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeDailyDateKey(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 32 ? trimmed : undefined;
}

export function sanitizeLeaderboardEntry(raw: unknown): LeaderboardRunEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<LeaderboardRunEntry>;
  const id = typeof r.id === 'string' && r.id.length > 0 ? r.id : null;
  if (!id) return null;

  const rawStats = (r.finalStats ?? {}) as Partial<LeaderboardFinalStats>;
  const rawBuild = (r.build ?? {}) as Record<string, unknown>;
  const build: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawBuild)) {
    const lv = sanitizeInt(v, 0);
    if (lv > 0) build[k] = lv;
  }

  const hullId = isHullId(r.hullId) ? r.hullId : undefined;
  const weaponModId = isWeaponModId(r.weaponModId) ? r.weaponModId : undefined;
  const mode = isGameModeId(r.mode) ? r.mode : undefined;
  const challenges = sanitizeUniqueIdList(r.challenges, isChallengeId);
  const relicIds = sanitizeUniqueIdList(r.relicIds, isRelicId);
  const curseIds = sanitizeUniqueIdList(r.curseIds, isCurseId);
  const dailyDateKey = sanitizeDailyDateKey(r.dailyDateKey);

  return {
    id,
    timestamp: sanitizeInt(r.timestamp, Date.now()),
    wave: Math.max(1, sanitizeInt(r.wave, 1)),
    timeSec: sanitizeInt(r.timeSec, 0),
    kills: sanitizeInt(r.kills, 0),
    bossesDefeated: sanitizeInt(r.bossesDefeated, 0),
    maxChain: Math.max(1, sanitizeInt(r.maxChain, 1)),
    level: Math.max(1, sanitizeInt(r.level, 1)),
    won: Boolean(r.won),
    endless: Boolean(r.endless),
    themeName: typeof r.themeName === 'string' && r.themeName.length > 0 ? r.themeName : '弦面',
    themeId: sanitizeThemeId(r.themeId),
    finalStats: {
      damage: sanitizeFloat(rawStats.damage, 23),
      fireRate: sanitizeFloat(rawStats.fireRate, 4.8),
      critPct: sanitizeInt(rawStats.critPct, 5),
      speed: sanitizeInt(rawStats.speed, 305),
      maxHp: Math.max(1, sanitizeInt(rawStats.maxHp, 100)),
    },
    build,
    ...(hullId !== undefined ? { hullId } : {}),
    ...(weaponModId !== undefined ? { weaponModId } : {}),
    ...(mode !== undefined ? { mode } : {}),
    ...(challenges !== undefined ? { challenges } : {}),
    ...(relicIds !== undefined ? { relicIds } : {}),
    ...(curseIds !== undefined ? { curseIds } : {}),
    ...(dailyDateKey !== undefined ? { dailyDateKey } : {}),
  };
}

export function compareByCompositeRank(a: LeaderboardRunEntry, b: LeaderboardRunEntry): number {
  if (b.wave !== a.wave) return b.wave - a.wave;
  if (b.bossesDefeated !== a.bossesDefeated) return b.bossesDefeated - a.bossesDefeated;
  if (b.kills !== a.kills) return b.kills - a.kills;
  if (b.timeSec !== a.timeSec) return b.timeSec - a.timeSec;
  return b.timestamp - a.timestamp;
}

export function sortLeaderboardEntries(
  entries: readonly LeaderboardRunEntry[],
  sortBy: LeaderboardSortKey,
): LeaderboardRunEntry[] {
  const copy = entries.slice();
  if (sortBy === 'kills') {
    copy.sort((a, b) => (b.kills !== a.kills ? b.kills - a.kills : compareByCompositeRank(a, b)));
  } else if (sortBy === 'time') {
    copy.sort((a, b) => (b.timeSec !== a.timeSec ? b.timeSec - a.timeSec : compareByCompositeRank(a, b)));
  } else if (sortBy === 'recent') {
    copy.sort((a, b) => (b.timestamp !== a.timestamp ? b.timestamp - a.timestamp : compareByCompositeRank(a, b)));
  } else {
    copy.sort(compareByCompositeRank);
  }
  return copy;
}

export function loadLeaderboard(): LeaderboardRunEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const clean: LeaderboardRunEntry[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const entry = sanitizeLeaderboardEntry(item);
      if (entry && !seen.has(entry.id)) {
        seen.add(entry.id);
        clean.push(entry);
      }
    }
    clean.sort(compareByCompositeRank);
    return clean.slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

export function saveLeaderboard(entries: readonly LeaderboardRunEntry[]): void {
  try {
    const sorted = entries.slice().sort(compareByCompositeRank).slice(0, MAX_LEADERBOARD_ENTRIES);
    window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function recordLeaderboardRun(
  entry: LeaderboardRunEntry,
): { entries: LeaderboardRunEntry[]; rank: number | null } {
  const cleanEntry = sanitizeLeaderboardEntry(entry) ?? entry;
  const current = loadLeaderboard();
  const filtered = current.filter((item) => item.id !== cleanEntry.id);
  filtered.push(cleanEntry);
  filtered.sort(compareByCompositeRank);
  const trimmed = filtered.slice(0, MAX_LEADERBOARD_ENTRIES);
  saveLeaderboard(trimmed);
  const idx = trimmed.findIndex((item) => item.id === cleanEntry.id);
  return {
    entries: trimmed,
    rank: idx >= 0 ? idx + 1 : null,
  };
}

export function getLeaderboardRank(entries: readonly LeaderboardRunEntry[], id: string): number | null {
  const sorted = entries.slice().sort(compareByCompositeRank);
  const idx = sorted.findIndex((item) => item.id === id);
  return idx >= 0 ? idx + 1 : null;
}

export function formatRunDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function createRunId(): string {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
