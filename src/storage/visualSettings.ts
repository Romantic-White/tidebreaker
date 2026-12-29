import { VisualIntensity } from './records.ts';

export type VisualPresetId = 'clarity' | 'balanced' | 'spectacle';

export const CAMERA_ZOOM_MIN = 0.6;
export const CAMERA_ZOOM_MAX = 1.45;
export const AUTO_ZOOM_REF_MIN_DIM = 680;
export const AUTO_ZOOM_MIN = 0.56;

export interface VisualSettings {
  vfxBrightness: number;     // 0.30 .. 1.40 (bloom / glow / beam luminance)
  vfxOpacity: number;        // 0.20 .. 1.00 (additive particles / waves / shockwaves alpha)
  rippleStrength: number;    // 0.00 .. 1.20 (expanding space-time gravitational ripples)
  lightWaveStrength: number; // 0.00 .. 1.20 (background harmonic light waves & photon rings)
  threatClarity: boolean;    // keep enemy silhouettes, bullets & warning beams razor-sharp
  screenShake: number;       // 0.00 .. 1.00 (camera trauma shake multiplier)
  cameraZoom: number;        // 0.60 .. 1.45 (user tactical camera zoom multiplier)
  bgmVolume: number;         // 0.00 .. 1.00 (adaptive BGM volume)
  sfxVolume: number;         // 0.00 .. 1.00 (procedural SFX volume)
  showDamageNumbers: boolean; // toggle floating damage & crit numbers
  autoOpenLevelUp: boolean;   // auto-open upgrade draft modal on level-up (default false: bank & press C/U)
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  vfxBrightness: 1.0,
  vfxOpacity: 0.85,
  rippleStrength: 0.9,
  lightWaveStrength: 0.85,
  threatClarity: true,
  screenShake: 0.75,
  cameraZoom: 1.0,
  bgmVolume: 0.65,
  sfxVolume: 0.85,
  showDamageNumbers: true,
  autoOpenLevelUp: false,
};

export const VISUAL_PRESETS: Record<
  VisualPresetId,
  { label: string; desc: string; intensity: VisualIntensity; settings: VisualSettings }
> = {
  clarity: {
    label: '极致清晰',
    desc: '低光污染护眼，敌弹与预警线最高对比度',
    intensity: 'standard',
    settings: {
      vfxBrightness: 0.62,
      vfxOpacity: 0.45,
      rippleStrength: 0.25,
      lightWaveStrength: 0.3,
      threatClarity: true,
      screenShake: 0.35,
      cameraZoom: 1.0,
      bgmVolume: 0.65,
      sfxVolume: 0.85,
      showDamageNumbers: true,
      autoOpenLevelUp: false,
    },
  },
  balanced: {
    label: '标准均衡',
    desc: '层次丰富的空间涟漪与光波动，兼顾清晰观战',
    intensity: 'radiant',
    settings: {
      vfxBrightness: 1.0,
      vfxOpacity: 0.85,
      rippleStrength: 0.9,
      lightWaveStrength: 0.85,
      threatClarity: true,
      screenShake: 0.75,
      cameraZoom: 1.0,
      bgmVolume: 0.65,
      sfxVolume: 0.85,
      showDamageNumbers: true,
      autoOpenLevelUp: false,
    },
  },
  spectacle: {
    label: '狂潮满效',
    desc: '满载空间折射涟漪、棱镜光波动与高能辉光',
    intensity: 'surge',
    settings: {
      vfxBrightness: 1.28,
      vfxOpacity: 1.0,
      rippleStrength: 1.15,
      lightWaveStrength: 1.15,
      threatClarity: true,
      screenShake: 0.95,
      cameraZoom: 1.0,
      bgmVolume: 0.65,
      sfxVolume: 0.85,
      showDamageNumbers: true,
      autoOpenLevelUp: false,
    },
  },
};

export const VISUAL_SETTINGS_STORAGE_KEY = 'prism_surge_visual_settings_v1';

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function clampRaw(rawVal: unknown, min: number, max: number, fallback: number): number {
  if (rawVal === undefined || rawVal === null || rawVal === '') return fallback;
  return clamp(Number(rawVal), min, max, fallback);
}

/**
 * Responsive base camera zoom:
 * - Desktop (`min(cssW, cssH) >= 680`): 1.0 (zero change to desktop feel)
 * - Compact/mobile viewports (`< 680`): smoothly zooms out (`0.56 .. 1.0`) for wide tactical visibility
 */
export function computeAutoCameraZoom(cssWidth: number, cssHeight: number): number {
  const minDim = Math.min(Math.max(1, cssWidth), Math.max(1, cssHeight));
  if (minDim >= AUTO_ZOOM_REF_MIN_DIM) return 1.0;
  return Math.max(AUTO_ZOOM_MIN, Math.min(1.0, minDim / AUTO_ZOOM_REF_MIN_DIM));
}

/**
 * Unified effective camera zoom shared by WebGL2, Canvas2D, ripples, and world<->screen projection.
 */
export function computeEffectiveCameraZoom(
  cssWidth: number,
  cssHeight: number,
  userCameraZoom: number,
): number {
  const autoZoom = computeAutoCameraZoom(cssWidth, cssHeight);
  const safeUser = clamp(
    userCameraZoom,
    CAMERA_ZOOM_MIN,
    CAMERA_ZOOM_MAX,
    DEFAULT_VISUAL_SETTINGS.cameraZoom,
  );
  return autoZoom * safeUser;
}

export function sanitizeVisualSettings(raw: Partial<VisualSettings> | null | undefined): VisualSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_VISUAL_SETTINGS };
  return {
    vfxBrightness: clampRaw(raw.vfxBrightness, 0.3, 1.4, DEFAULT_VISUAL_SETTINGS.vfxBrightness),
    vfxOpacity: clampRaw(raw.vfxOpacity, 0.2, 1.0, DEFAULT_VISUAL_SETTINGS.vfxOpacity),
    rippleStrength: clampRaw(raw.rippleStrength, 0.0, 1.2, DEFAULT_VISUAL_SETTINGS.rippleStrength),
    lightWaveStrength: clampRaw(raw.lightWaveStrength, 0.0, 1.2, DEFAULT_VISUAL_SETTINGS.lightWaveStrength),
    threatClarity: typeof raw.threatClarity === 'boolean' ? raw.threatClarity : DEFAULT_VISUAL_SETTINGS.threatClarity,
    screenShake: clampRaw(raw.screenShake, 0.0, 1.0, DEFAULT_VISUAL_SETTINGS.screenShake),
    cameraZoom: clampRaw(
      raw.cameraZoom,
      CAMERA_ZOOM_MIN,
      CAMERA_ZOOM_MAX,
      DEFAULT_VISUAL_SETTINGS.cameraZoom,
    ),
    bgmVolume: clampRaw(raw.bgmVolume, 0.0, 1.0, DEFAULT_VISUAL_SETTINGS.bgmVolume),
    sfxVolume: clampRaw(raw.sfxVolume, 0.0, 1.0, DEFAULT_VISUAL_SETTINGS.sfxVolume),
    showDamageNumbers:
      typeof raw.showDamageNumbers === 'boolean'
        ? raw.showDamageNumbers
        : DEFAULT_VISUAL_SETTINGS.showDamageNumbers,
    autoOpenLevelUp:
      typeof raw.autoOpenLevelUp === 'boolean'
        ? raw.autoOpenLevelUp
        : DEFAULT_VISUAL_SETTINGS.autoOpenLevelUp,
  };
}

export function loadVisualSettings(): VisualSettings {
  try {
    const raw = window.localStorage.getItem(VISUAL_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VISUAL_SETTINGS };
    return sanitizeVisualSettings(JSON.parse(raw) as Partial<VisualSettings>);
  } catch {
    return { ...DEFAULT_VISUAL_SETTINGS };
  }
}

export function saveVisualSettings(settings: VisualSettings): VisualSettings {
  const clean = sanitizeVisualSettings(settings);
  try {
    window.localStorage.setItem(VISUAL_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota / privacy errors
  }
  return clean;
}
