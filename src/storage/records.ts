import { DEFAULT_THEME_INDEX, THEMES } from '../config/themes.ts';

const STORAGE_KEY = 'tidebreaker_v01_records';

export type VisualIntensity = 'surge' | 'radiant' | 'standard';

export const VISUAL_INTENSITY_ORDER: readonly VisualIntensity[] = ['surge', 'radiant', 'standard'];

export const VISUAL_INTENSITY_LABELS: Record<VisualIntensity, string> = {
  surge: '狂潮',
  radiant: '璀璨',
  standard: '标准',
};

export interface LocalRecords {
  bestKills: number;
  bestTimeSec: number;
  bestChain: number;
  bestCores: number;
  runsWon: number;
  totalKills: number;
  themeIndex: number;
  muted: boolean;
  autoAim: boolean;
  visualIntensity: VisualIntensity;
}

const DEFAULT_RECORDS: LocalRecords = {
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
};

export function sanitizeVisualIntensity(raw: unknown): VisualIntensity {
  if (raw === 'surge' || raw === 'radiant' || raw === 'standard') return raw;
  return 'surge';
}

export function loadRecords(): LocalRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<LocalRecords>;
    const themeIndex =
      typeof parsed.themeIndex === 'number' &&
      parsed.themeIndex >= 0 &&
      parsed.themeIndex < THEMES.length
        ? Math.floor(parsed.themeIndex)
        : DEFAULT_THEME_INDEX;
    return {
      bestKills: Math.max(0, Number(parsed.bestKills) || 0),
      bestTimeSec: Math.max(0, Number(parsed.bestTimeSec) || 0),
      bestChain: Math.max(0, Number(parsed.bestChain) || 0),
      bestCores: Math.max(0, Number(parsed.bestCores) || 0),
      runsWon: Math.max(0, Number(parsed.runsWon) || 0),
      totalKills: Math.max(0, Number(parsed.totalKills) || 0),
      themeIndex,
      muted: Boolean(parsed.muted),
      autoAim: parsed.autoAim === undefined ? true : Boolean(parsed.autoAim),
      visualIntensity: sanitizeVisualIntensity(parsed.visualIntensity),
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: LocalRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function commitRunStats(
  records: LocalRecords,
  stats: {
    kills: number;
    timeSec: number;
    maxChain: number;
    cores: number;
    won: boolean;
  },
): LocalRecords {
  const next: LocalRecords = {
    ...records,
    bestKills: Math.max(records.bestKills, stats.kills),
    bestTimeSec: Math.max(records.bestTimeSec, Math.floor(stats.timeSec)),
    bestChain: Math.max(records.bestChain, stats.maxChain),
    bestCores: Math.max(records.bestCores, stats.cores),
    runsWon: records.runsWon + (stats.won ? 1 : 0),
    totalKills: records.totalKills + stats.kills,
  };
  saveRecords(next);
  return next;
}
