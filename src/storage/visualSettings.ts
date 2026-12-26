import { VisualIntensity } from './records.ts';

export type VisualPresetId = 'clarity' | 'balanced' | 'spectacle';

export interface VisualSettings {
  vfxBrightness: number;     // 0.30 .. 1.40 (bloom / glow / beam luminance)
  vfxOpacity: number;        // 0.20 .. 1.00 (additive particles / waves / shockwaves alpha)
  rippleStrength: number;    // 0.00 .. 1.20 (expanding space-time gravitational ripples)
  lightWaveStrength: number; // 0.00 .. 1.20 (background harmonic light waves & photon rings)
  threatClarity: boolean;    // keep enemy silhouettes, bullets & warning beams razor-sharp
  screenShake: number;       // 0.00 .. 1.00 (camera trauma shake multiplier)
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  vfxBrightness: 1.0,
  vfxOpacity: 0.85,
  rippleStrength: 0.9,
  lightWaveStrength: 0.85,
  threatClarity: true,
  screenShake: 0.75,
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
    },
  },
};

const STORAGE_KEY = 'prism_surge_visual_settings_v1';

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeVisualSettings(raw: Partial<VisualSettings> | null | undefined): VisualSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_VISUAL_SETTINGS };
  return {
    vfxBrightness: clamp(Number(raw.vfxBrightness), 0.3, 1.4, DEFAULT_VISUAL_SETTINGS.vfxBrightness),
    vfxOpacity: clamp(Number(raw.vfxOpacity), 0.2, 1.0, DEFAULT_VISUAL_SETTINGS.vfxOpacity),
    rippleStrength: clamp(Number(raw.rippleStrength), 0.0, 1.2, DEFAULT_VISUAL_SETTINGS.rippleStrength),
    lightWaveStrength: clamp(Number(raw.lightWaveStrength), 0.0, 1.2, DEFAULT_VISUAL_SETTINGS.lightWaveStrength),
    threatClarity: typeof raw.threatClarity === 'boolean' ? raw.threatClarity : DEFAULT_VISUAL_SETTINGS.threatClarity,
    screenShake: clamp(Number(raw.screenShake), 0.0, 1.0, DEFAULT_VISUAL_SETTINGS.screenShake),
  };
}

export function loadVisualSettings(): VisualSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VISUAL_SETTINGS };
    return sanitizeVisualSettings(JSON.parse(raw) as Partial<VisualSettings>);
  } catch {
    return { ...DEFAULT_VISUAL_SETTINGS };
  }
}

export function saveVisualSettings(settings: VisualSettings): VisualSettings {
  const clean = sanitizeVisualSettings(settings);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota / privacy errors
  }
  return clean;
}
