import {
  isWeaponModId,
  loadSelectedWeaponMod,
  saveSelectedWeaponMod,
  type WeaponModId,
} from '../config/challenges.ts';
import { type GameModeId, isGameModeId } from '../config/modes.ts';

export const LOADOUT_STORAGE_KEY = 'prism_surge_loadouts_v1';

export interface LoadoutPrefs {
  selectedMode: GameModeId;
  selectedWeaponMod: WeaponModId;
}

export const DEFAULT_LOADOUT_PREFS: Readonly<LoadoutPrefs> = {
  selectedMode: 'campaign',
  selectedWeaponMod: 'calibrated',
};

export function createDefaultLoadoutPrefs(): LoadoutPrefs {
  return {
    selectedMode: DEFAULT_LOADOUT_PREFS.selectedMode,
    selectedWeaponMod: DEFAULT_LOADOUT_PREFS.selectedWeaponMod,
  };
}

export function sanitizeLoadoutPrefs(raw: unknown): LoadoutPrefs {
  if (!raw || typeof raw !== 'object') {
    return createDefaultLoadoutPrefs();
  }
  const obj = raw as Partial<LoadoutPrefs>;
  return {
    selectedMode: isGameModeId(obj.selectedMode)
      ? obj.selectedMode
      : DEFAULT_LOADOUT_PREFS.selectedMode,
    selectedWeaponMod: isWeaponModId(obj.selectedWeaponMod)
      ? obj.selectedWeaponMod
      : DEFAULT_LOADOUT_PREFS.selectedWeaponMod,
  };
}

/**
 * Loads persisted sortie mode & primary weapon mod preferences.
 * Falls back to `challenges.ts`'s `loadSelectedWeaponMod()` when the loadout key is not yet initialized.
 */
export function loadLoadoutPrefs(): LoadoutPrefs {
  try {
    const raw = window.localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (!raw) {
      return {
        selectedMode: DEFAULT_LOADOUT_PREFS.selectedMode,
        selectedWeaponMod: loadSelectedWeaponMod(),
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        selectedMode: DEFAULT_LOADOUT_PREFS.selectedMode,
        selectedWeaponMod: loadSelectedWeaponMod(),
      };
    }
    const obj = parsed as Partial<LoadoutPrefs>;
    return {
      selectedMode: isGameModeId(obj.selectedMode)
        ? obj.selectedMode
        : DEFAULT_LOADOUT_PREFS.selectedMode,
      selectedWeaponMod: isWeaponModId(obj.selectedWeaponMod)
        ? obj.selectedWeaponMod
        : loadSelectedWeaponMod(),
    };
  } catch {
    return {
      selectedMode: DEFAULT_LOADOUT_PREFS.selectedMode,
      selectedWeaponMod: loadSelectedWeaponMod(),
    };
  }
}

/**
 * Persists loadout preferences and synchronizes `selectedWeaponMod` with `challenges.ts`.
 */
export function saveLoadoutPrefs(prefs: Partial<LoadoutPrefs>): LoadoutPrefs {
  const clean = sanitizeLoadoutPrefs(prefs);
  try {
    window.localStorage.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private browsing errors
  }
  saveSelectedWeaponMod(clean.selectedWeaponMod);
  return clean;
}

export function setSelectedMode(mode: GameModeId): LoadoutPrefs {
  const current = loadLoadoutPrefs();
  const next: LoadoutPrefs = {
    ...current,
    selectedMode: isGameModeId(mode) ? mode : DEFAULT_LOADOUT_PREFS.selectedMode,
  };
  return saveLoadoutPrefs(next);
}

export function setSelectedWeaponMod(mod: WeaponModId): LoadoutPrefs {
  const current = loadLoadoutPrefs();
  const next: LoadoutPrefs = {
    ...current,
    selectedWeaponMod: isWeaponModId(mod) ? mod : DEFAULT_LOADOUT_PREFS.selectedWeaponMod,
  };
  return saveLoadoutPrefs(next);
}
