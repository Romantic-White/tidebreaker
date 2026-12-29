import {
  applyThemeCss,
  DEFAULT_THEME_INDEX,
  THEMES,
  type ThemePalette,
} from '../config/themes.ts';
import {
  VISUAL_INTENSITY_LABELS,
  type VisualIntensity,
} from '../storage/records.ts';
import { type SavePayloadData } from '../storage/saveTransfer.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  loadVisualSettings,
  sanitizeVisualSettings,
  saveVisualSettings,
  VISUAL_PRESETS,
  type VisualPresetId,
  type VisualSettings,
} from '../storage/visualSettings.ts';
import { createIconElement } from './icons.ts';
import { SavePanelController } from './saveModal.ts';

export type SettingsTabId = 'visual' | 'save';

export type SettingsChangeCallback = (
  settings: VisualSettings,
  intensity: VisualIntensity,
) => void;

export interface SettingsModalOptions {
  readonly onChange?: SettingsChangeCallback;
  readonly onToggleMute?: () => void;
  readonly onCycleTheme?: () => void;
  readonly onSelectTheme?: (themeIndex: number) => void;
  readonly onSaveApplied?: (applied: SavePayloadData) => void;
  readonly onSaveReset?: (fresh: SavePayloadData) => void;
  readonly onToast?: (msg: string) => void;
  readonly onClose?: () => void;
}

export interface SettingsOpenOptions {
  readonly tab?: SettingsTabId;
  readonly settings?: VisualSettings;
  readonly intensity?: VisualIntensity;
  readonly theme?: ThemePalette;
  readonly muted?: boolean;
  readonly onChange?: SettingsChangeCallback;
}

type NumericSettingKey = Exclude<
  keyof VisualSettings,
  'threatClarity' | 'showDamageNumbers' | 'autoOpenLevelUp'
>;

interface SliderSpec {
  readonly key: NumericSettingKey;
  readonly label: string;
  readonly tip: string;
  readonly minPct: number;
  readonly maxPct: number;
}

interface SliderControls {
  readonly spec: SliderSpec;
  readonly input: HTMLInputElement;
  readonly valueEl: HTMLElement;
  readonly rowEl: HTMLElement;
}

const STYLE_ID = 'ps-settings-modal-styles';
const PRESET_ORDER: readonly VisualPresetId[] = ['clarity', 'balanced', 'spectacle'];
const INTENSITY_DISPLAY_ORDER: readonly VisualIntensity[] = ['standard', 'radiant', 'surge'];

const AUDIO_SLIDER_SPECS: readonly SliderSpec[] = [
  {
    key: 'bgmVolume',
    label: '配乐音量 BGM',
    tip: '配乐音量 BGM|控制星港与战斗自适应合成配乐输出（0% ~ 100%）',
    minPct: 0,
    maxPct: 100,
  },
  {
    key: 'sfxVolume',
    label: '音效音量 SFX',
    tip: '音效音量 SFX|控制武器开火、击破、警告与界面反馈音效（0% ~ 100%）',
    minPct: 0,
    maxPct: 100,
  },
];

const VISUAL_SLIDER_SPECS: readonly SliderSpec[] = [
  {
    key: 'cameraZoom',
    label: '视野缩放',
    tip: '视野缩放|调节战场镜头倍率，支持滚轮与双指缩放（60% ~ 145%）',
    minPct: 60,
    maxPct: 145,
  },
  {
    key: 'vfxBrightness',
    label: '特效亮度',
    tip: '特效亮度|调节激光、技能辉光与核心高亮强度（30% ~ 140%）',
    minPct: 30,
    maxPct: 140,
  },
  {
    key: 'vfxOpacity',
    label: '特效透明度',
    tip: '特效透明度|调节粒子、冲击波与残光叠加不透明度（20% ~ 100%）',
    minPct: 20,
    maxPct: 100,
  },
  {
    key: 'rippleStrength',
    label: '空间折射波',
    tip: '空间折射波|控制冲刺、爆破与范围技触发的空间扭曲强度（0% ~ 120%）',
    minPct: 0,
    maxPct: 120,
  },
  {
    key: 'lightWaveStrength',
    label: '网格光波动',
    tip: '网格光波动|控制背景光格涟漪与技能共鸣光环显示强度（0% ~ 120%）',
    minPct: 0,
    maxPct: 120,
  },
  {
    key: 'screenShake',
    label: '镜头震动',
    tip: '镜头震动|控制受击、重炮爆炸与首领破盾的画面震幅（0% ~ 100%）',
    minPct: 0,
    maxPct: 100,
  },
];

const SETTINGS_MODAL_STYLES = `
#settings-overlay.settings-overlay {
  z-index: 42;
  background: rgba(2, 5, 10, 0.72);
  backdrop-filter: none;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
}

#settings-overlay .settings-frame {
  width: min(900px, 100%);
  max-height: min(760px, calc(100dvh - 24px));
  display: flex;
  flex-direction: column;
  padding: 1px;
  background: var(--border);
  clip-path: polygon(
    16px 0,
    100% 0,
    100% calc(100% - 16px),
    calc(100% - 16px) 100%,
    0 100%,
    0 16px
  );
}

#settings-overlay .settings-panel {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  max-height: min(758px, calc(100dvh - 26px));
  padding: 0;
  gap: 0;
  border: none;
  border-radius: 0;
  background: var(--surface, rgba(6, 20, 26, 0.96));
  box-shadow: none;
  backdrop-filter: none;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  clip-path: polygon(
    15px 0,
    100% 0,
    100% calc(100% - 15px),
    calc(100% - 15px) 100%,
    0 100%,
    0 15px
  );
}

#settings-overlay .settings-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--accent) 34%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

#settings-overlay .settings-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 18px 10px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
}

#settings-overlay .settings-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

#settings-overlay .modal-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
}

#settings-overlay .modal-eyebrow svg {
  width: 13px;
  height: 13px;
}

#settings-overlay .settings-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

#settings-overlay .settings-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

#settings-overlay .settings-mode-badge {
  padding: 4px 9px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--accent-bright, var(--accent));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

#settings-overlay .settings-close-btn {
  width: 32px;
  min-width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  box-shadow: none;
  backdrop-filter: none;
}

#settings-overlay .settings-close-btn svg {
  width: 15px;
  height: 15px;
}

#settings-overlay .settings-close-btn:hover {
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent-soft);
  box-shadow: none;
}

#settings-overlay .settings-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0;
  padding: 0 18px;
  border: none;
  border-radius: 0;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

#settings-overlay .settings-tab {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;
  box-shadow: none;
  transition: color 0.12s, border-color 0.12s, background 0.12s;
}

#settings-overlay .settings-tab:hover {
  color: var(--text);
  background: rgba(255, 255, 255, 0.025);
}

#settings-overlay .settings-tab.active {
  color: var(--accent-bright, var(--accent));
  border-bottom-color: var(--accent-bright, var(--accent));
  background: transparent;
  box-shadow: none;
}

#settings-overlay .settings-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 11px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

#settings-overlay .settings-body::-webkit-scrollbar {
  width: 6px;
}

#settings-overlay .settings-body::-webkit-scrollbar-thumb {
  border-radius: 0;
  background: var(--border);
}

#settings-overlay .settings-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

#settings-overlay .settings-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

#settings-overlay .settings-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

#settings-overlay .settings-section-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--muted);
}

#settings-overlay .settings-section-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--accent);
}

/* ==================== Audio Control Strip ==================== */
#settings-overlay .settings-audio-grid {
  display: grid;
  grid-template-columns: minmax(172px, 0.78fr) 1fr 1fr;
  gap: 8px;
  align-items: stretch;
}

#settings-overlay .settings-mute-btn {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.12s, background 0.12s;
}

#settings-overlay .settings-mute-btn:hover {
  border-color: var(--accent-bright, var(--accent));
  background: var(--surface-elevated);
}

#settings-overlay .settings-mute-btn.muted {
  border-color: color-mix(in srgb, var(--rarity-curse, var(--danger)) 58%, transparent);
}

#settings-overlay .settings-mute-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

#settings-overlay .settings-mute-icon {
  width: 28px;
  height: 28px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-bright, var(--accent));
  flex-shrink: 0;
}

#settings-overlay .settings-mute-btn.muted .settings-mute-icon {
  color: var(--rarity-curse, var(--danger));
  border-color: color-mix(in srgb, var(--rarity-curse, var(--danger)) 45%, transparent);
}

#settings-overlay .settings-mute-icon svg {
  width: 15px;
  height: 15px;
}

#settings-overlay .settings-mute-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

#settings-overlay .settings-mute-title {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.2;
}

#settings-overlay .settings-mute-sub {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
}

#settings-overlay .settings-mute-pill {
  padding: 2px 7px;
  border-radius: 2px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 800;
  border: 1px solid var(--border);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
  flex-shrink: 0;
}

#settings-overlay .settings-mute-btn.muted .settings-mute-pill {
  border-color: color-mix(in srgb, var(--rarity-curse, var(--danger)) 60%, transparent);
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 14%, transparent);
  color: var(--rarity-curse, var(--danger));
}

/* ==================== Theme Swatch Direct Selector ==================== */
#settings-overlay .settings-theme-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

#settings-overlay .settings-theme-swatch {
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.12s, background 0.12s;
}

#settings-overlay .settings-theme-swatch:hover {
  border-color: var(--sw-accent, var(--accent));
  background: var(--surface-elevated);
}

#settings-overlay .settings-theme-swatch.active {
  border-color: var(--sw-accent, var(--accent));
  background: var(--surface-elevated);
}

#settings-overlay .settings-theme-swatch.active::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--sw-accent, var(--accent));
}

#settings-overlay .settings-swatch-bar {
  display: grid;
  grid-template-columns: 1fr 1.6fr 0.9fr;
  height: 6px;
  gap: 2px;
}

#settings-overlay .settings-swatch-seg {
  display: block;
  height: 100%;
  border-radius: 1px;
}

#settings-overlay .settings-swatch-info {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}

#settings-overlay .settings-swatch-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

#settings-overlay .settings-swatch-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--sw-accent, var(--muted));
}

/* ==================== Presets & Intensity ==================== */
#settings-overlay .settings-preset-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

#settings-overlay .settings-preset-btn {
  appearance: none;
  text-align: left;
  padding: 7px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  color: var(--text);
  display: flex;
  flex-direction: column;
  gap: 3px;
  cursor: pointer;
  box-shadow: none;
  transition: border-color 0.12s, background 0.12s;
}

#settings-overlay .settings-preset-btn:hover {
  border-color: var(--accent);
  background: var(--surface-elevated);
}

#settings-overlay .settings-preset-btn.active {
  border-color: var(--accent-bright, var(--accent));
  border-left: 2px solid var(--accent-bright, var(--accent));
  background: var(--surface-elevated);
  box-shadow: none;
}

#settings-overlay .settings-preset-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

#settings-overlay .settings-preset-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

#settings-overlay .settings-preset-tier {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  color: var(--accent-bright, var(--accent));
  background: var(--surface-sunk);
}

#settings-overlay .settings-preset-desc {
  font-size: 11px;
  line-height: 1.38;
  color: var(--muted);
}

#settings-overlay .settings-segmented {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 2px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
}

#settings-overlay .settings-seg-btn {
  appearance: none;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  font-weight: 800;
  padding: 3px 9px;
  cursor: pointer;
  box-shadow: none;
}

#settings-overlay .settings-seg-btn:hover {
  color: var(--text);
}

#settings-overlay .settings-seg-btn.active {
  color: var(--ink-on-accent, #021316);
  background: var(--accent);
  border-color: var(--accent);
  box-shadow: none;
}

/* ==================== Core Combat Switches (3-col single-row) ==================== */
#settings-overlay .settings-toggles-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

#settings-overlay .settings-toggle-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

#settings-overlay .settings-toggle-info {
  flex: 1;
  min-width: 0;
}

#settings-overlay .settings-toggle-head {
  display: flex;
  align-items: center;
  gap: 7px;
}

#settings-overlay .settings-toggle-title {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--text);
}

#settings-overlay .settings-toggle-state {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 2px;
  color: var(--muted);
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
}

#settings-overlay .settings-toggle-state.on {
  color: var(--accent-bright, var(--accent));
  border-color: var(--border);
  background: var(--accent-soft);
}

#settings-overlay .settings-toggle-desc {
  margin: 3px 0 0;
  font-size: 11px;
  line-height: 1.36;
  color: var(--muted);
}

#settings-overlay .settings-switch {
  appearance: none;
  position: relative;
  width: 42px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  cursor: pointer;
  box-shadow: none;
  transition: background 0.12s, border-color 0.12s;
}

#settings-overlay .settings-switch.active {
  background: var(--accent);
  border-color: var(--accent-bright, var(--accent));
  box-shadow: none;
}

#settings-overlay .settings-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 1px;
  background: var(--text);
  transition: transform 0.12s ease, background 0.12s ease;
}

#settings-overlay .settings-switch.active .settings-switch-thumb {
  transform: translateX(20px);
  background: var(--ink-on-accent, #021316);
}

/* ==================== Precision Sliders (2-col compact grid) ==================== */
#settings-overlay .settings-sliders-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

#settings-overlay .settings-slider-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 10px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  transition: opacity 0.14s, border-color 0.12s;
}

#settings-overlay .settings-slider-row:hover {
  border-color: var(--border);
}

#settings-overlay .settings-slider-row.is-muted {
  opacity: 0.56;
}

#settings-overlay .settings-slider-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

#settings-overlay .settings-slider-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--text);
  cursor: pointer;
}

#settings-overlay .settings-slider-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

#settings-overlay .settings-range-wrap {
  display: flex;
  align-items: center;
  height: 16px;
}

#settings-overlay .settings-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 4px;
  border-radius: 1px;
  background: linear-gradient(
    90deg,
    var(--accent) 0%,
    var(--accent) var(--slider-pct, 50%),
    var(--surface-elevated, rgba(255, 255, 255, 0.16)) var(--slider-pct, 50%),
    var(--surface-elevated, rgba(255, 255, 255, 0.16)) 100%
  );
  outline: none;
  cursor: pointer;
}

#settings-overlay .settings-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  height: 15px;
  border-radius: 1px;
  background: var(--accent-bright, var(--accent));
  border: 1px solid var(--ink-on-accent, #021316);
  box-shadow: none;
  cursor: pointer;
}

#settings-overlay .settings-range::-moz-range-thumb {
  width: 10px;
  height: 15px;
  border-radius: 1px;
  background: var(--accent-bright, var(--accent));
  border: 1px solid var(--ink-on-accent, #021316);
  box-shadow: none;
  cursor: pointer;
}

/* ==================== Footer ==================== */
#settings-overlay .settings-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 18px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
}

#settings-overlay .settings-footer-hint {
  font-size: 11.5px;
  color: var(--muted);
}

#settings-overlay .settings-reset-btn {
  min-height: 34px;
  padding: 6px 14px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 800;
  box-shadow: none;
}

#settings-overlay .settings-reset-btn:hover {
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent-soft);
}

#settings-overlay .settings-done-btn {
  min-height: 34px;
  padding: 6px 20px;
  border-radius: 2px;
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #021316);
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.08em;
  box-shadow: none;
  clip-path: polygon(
    7px 0,
    100% 0,
    100% calc(100% - 7px),
    calc(100% - 7px) 100%,
    0 100%,
    0 7px
  );
}

#settings-overlay .settings-done-btn:hover {
  background: var(--accent-bright, var(--accent));
  transform: none;
  box-shadow: none;
}

@media (max-width: 780px) {
  #settings-overlay .settings-audio-grid {
    grid-template-columns: 1fr;
  }
  #settings-overlay .settings-theme-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  #settings-overlay .settings-preset-grid {
    grid-template-columns: 1fr;
  }
  #settings-overlay .settings-toggles-grid {
    grid-template-columns: 1fr;
  }
  #settings-overlay .settings-sliders-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  #settings-overlay .settings-header {
    padding: 12px 14px 10px;
  }
  #settings-overlay .settings-tabs {
    padding: 0 14px;
  }
  #settings-overlay .settings-body {
    padding: 12px 14px;
  }
  #settings-overlay .settings-footer {
    padding: 10px 14px;
  }
  #settings-overlay .settings-mode-badge {
    display: none;
  }
}
`;

function ensureSettingsStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = SETTINGS_MODAL_STYLES;
  document.head.appendChild(style);
}

function approxEq(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.015;
}

function matchPreset(
  settings: VisualSettings,
  intensity: VisualIntensity,
): VisualPresetId | null {
  for (const id of PRESET_ORDER) {
    const preset = VISUAL_PRESETS[id];
    const s = preset.settings;
    if (
      preset.intensity === intensity &&
      approxEq(settings.vfxBrightness, s.vfxBrightness) &&
      approxEq(settings.vfxOpacity, s.vfxOpacity) &&
      approxEq(settings.rippleStrength, s.rippleStrength) &&
      approxEq(settings.lightWaveStrength, s.lightWaveStrength) &&
      approxEq(settings.screenShake, s.screenShake) &&
      settings.threatClarity === s.threatClarity
    ) {
      return id;
    }
  }
  return null;
}

export class SettingsModal {
  private readonly overlay: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly tabBtns = new Map<SettingsTabId, HTMLButtonElement>();
  private readonly visualPane: HTMLElement;
  private readonly savePane: HTMLElement;
  private readonly savePanel: SavePanelController;

  private readonly muteBtn: HTMLButtonElement;
  private readonly muteIconWrap: HTMLElement;
  private readonly muteStateEl: HTMLElement;

  private readonly themeBtns = new Map<number, HTMLButtonElement>();
  private readonly presetBtns = new Map<VisualPresetId, HTMLButtonElement>();
  private readonly intensityBtns = new Map<VisualIntensity, HTMLButtonElement>();
  private readonly sliders = new Map<NumericSettingKey, SliderControls>();

  private readonly threatToggleBtn: HTMLButtonElement;
  private readonly threatStateEl: HTMLElement;
  private readonly dmgNumToggleBtn: HTMLButtonElement;
  private readonly dmgNumStateEl: HTMLElement;
  private readonly autoOpenLevelUpToggleBtn: HTMLButtonElement;
  private readonly autoOpenLevelUpStateEl: HTMLElement;

  private readonly presetModeBadgeEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly saveFooterHintEl: HTMLElement;
  private readonly doneBtn: HTMLButtonElement;

  private readonly defaultOnChange: SettingsChangeCallback | null;
  private readonly onToggleMuteCb: (() => void) | null;
  private readonly onCycleThemeCb: (() => void) | null;
  private readonly onSelectThemeCb: ((themeIndex: number) => void) | null;
  private readonly onCloseCb: (() => void) | null;
  private readonly handleKeyDown: (e: KeyboardEvent) => void;

  private activeTab: SettingsTabId = 'visual';
  private activeOnChange: SettingsChangeCallback | null = null;
  private settings: VisualSettings = loadVisualSettings();
  private intensity: VisualIntensity = 'surge';
  private currentThemeIndex: number = DEFAULT_THEME_INDEX;
  private isMuted = false;

  constructor(options?: SettingsModalOptions) {
    ensureSettingsStyles();
    this.defaultOnChange = options?.onChange ?? null;
    this.onToggleMuteCb = options?.onToggleMute ?? null;
    this.onCycleThemeCb = options?.onCycleTheme ?? null;
    this.onSelectThemeCb = options?.onSelectTheme ?? null;
    this.onCloseCb = options?.onClose ?? null;

    this.overlay = document.createElement('div');
    this.overlay.id = 'settings-overlay';
    this.overlay.className = 'overlay overlay-modal settings-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'settings-modal-title');

    const frame = document.createElement('div');
    frame.className = 'settings-frame';

    this.panel = document.createElement('div');
    this.panel.className = 'modal-panel settings-panel';
    this.panel.dataset.tab = 'visual';

    // ==================== Header ====================
    const header = document.createElement('div');
    header.className = 'settings-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'settings-title-wrap';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'modal-eyebrow';
    eyebrow.append(createIconElement('settings'), document.createTextNode('SYSTEM CALIBRATION'));
    const title = document.createElement('h2');
    title.id = 'settings-modal-title';
    title.className = 'modal-title settings-title';
    title.textContent = '系统设置';
    titleWrap.append(eyebrow, title);

    const headerRight = document.createElement('div');
    headerRight.className = 'settings-header-right';
    this.presetModeBadgeEl = document.createElement('span');
    this.presetModeBadgeEl.className = 'settings-mode-badge';
    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'hud-btn icon-btn meta-close-btn settings-close-btn';
    this.closeBtn.setAttribute('aria-label', '关闭系统设置');
    this.closeBtn.appendChild(createIconElement('close'));
    headerRight.append(this.presetModeBadgeEl, this.closeBtn);
    header.append(titleWrap, headerRight);

    // ==================== 2 Top Tabs ====================
    const tabsBar = document.createElement('div');
    tabsBar.className = 'settings-tabs';
    tabsBar.setAttribute('role', 'tablist');
    tabsBar.setAttribute('aria-label', '设置分类');

    const tabSpecs: readonly { id: SettingsTabId; label: string }[] = [
      { id: 'visual', label: '画面与音频' },
      { id: 'save', label: '存档管理' },
    ];
    for (const spec of tabSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-tab';
      btn.setAttribute('role', 'tab');
      btn.textContent = spec.label;
      btn.addEventListener('click', () => this.switchTab(spec.id));
      this.tabBtns.set(spec.id, btn);
      tabsBar.appendChild(btn);
    }

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'settings-body';

    // ==================== Tab 1: 画面与音频 ====================
    this.visualPane = document.createElement('div');
    this.visualPane.className = 'settings-pane settings-visual-pane';
    this.visualPane.setAttribute('role', 'tabpanel');

    // Group 1: Audio Mixer (Mute Toggle + Independent BGM & SFX Sliders)
    const audioGroup = document.createElement('section');
    audioGroup.className = 'settings-group';
    const audioHead = document.createElement('div');
    audioHead.className = 'settings-group-head';
    const audioLabel = document.createElement('div');
    audioLabel.className = 'settings-section-label';
    const audioCode = document.createElement('span');
    audioCode.className = 'settings-section-code';
    audioCode.textContent = '01 AUDIO';
    audioLabel.append(audioCode, document.createTextNode('音频混音'));
    audioHead.appendChild(audioLabel);

    const audioGrid = document.createElement('div');
    audioGrid.className = 'settings-audio-grid';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'settings-mute-btn';
    this.muteBtn.setAttribute('data-tip', '全域静音切换|快捷键 M，同时静音 BGM 与 SFX');

    const muteLeft = document.createElement('span');
    muteLeft.className = 'settings-mute-left';
    this.muteIconWrap = document.createElement('span');
    this.muteIconWrap.className = 'settings-mute-icon';
    const muteMeta = document.createElement('span');
    muteMeta.className = 'settings-mute-meta';
    const muteTitle = document.createElement('strong');
    muteTitle.className = 'settings-mute-title';
    muteTitle.textContent = '全域音频';
    const muteSub = document.createElement('span');
    muteSub.className = 'settings-mute-sub kbd-hint';
    muteSub.textContent = '快捷键 M';
    muteMeta.append(muteTitle, muteSub);
    muteLeft.append(this.muteIconWrap, muteMeta);

    this.muteStateEl = document.createElement('span');
    this.muteStateEl.className = 'settings-mute-pill';
    this.muteBtn.append(muteLeft, this.muteStateEl);
    this.muteBtn.addEventListener('click', () => {
      this.onToggleMuteCb?.();
    });
    audioGrid.appendChild(this.muteBtn);

    for (const spec of AUDIO_SLIDER_SPECS) {
      audioGrid.appendChild(this.buildSliderControl(spec));
    }
    audioGroup.append(audioHead, audioGrid);

    // Group 2: Core Presets, 4 Direct Theme Swatches & 2 Combat Switches
    const coreGroup = document.createElement('section');
    coreGroup.className = 'settings-group';

    const themeHead = document.createElement('div');
    themeHead.className = 'settings-group-head';
    const themeLabel = document.createElement('div');
    themeLabel.className = 'settings-section-label';
    const themeCode = document.createElement('span');
    themeCode.className = 'settings-section-code';
    themeCode.textContent = '02 CORE';
    themeLabel.append(themeCode, document.createTextNode('主题与核心预设'));

    const intensityGroup = document.createElement('div');
    intensityGroup.className = 'settings-segmented';
    intensityGroup.setAttribute('role', 'radiogroup');
    intensityGroup.setAttribute('aria-label', '光效档位');
    for (const tier of INTENSITY_DISPLAY_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-seg-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = VISUAL_INTENSITY_LABELS[tier];
      btn.addEventListener('click', () => {
        if (this.intensity === tier) return;
        this.intensity = tier;
        this.commitAndNotify();
      });
      this.intensityBtns.set(tier, btn);
      intensityGroup.appendChild(btn);
    }
    themeHead.append(themeLabel, intensityGroup);

    // 4 Theme Direct Swatches (点击即切)
    const themeGrid = document.createElement('div');
    themeGrid.className = 'settings-theme-grid';
    themeGrid.setAttribute('role', 'radiogroup');
    themeGrid.setAttribute('aria-label', '视觉主题');

    for (const theme of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-theme-swatch';
      btn.setAttribute('role', 'radio');
      btn.style.setProperty('--sw-accent', theme.css.accent);
      btn.setAttribute('data-tip', `${theme.zhName} ${theme.enName}|快捷键 F 循环切换视觉光谱`);

      const bar = document.createElement('span');
      bar.className = 'settings-swatch-bar';
      const segBg = document.createElement('span');
      segBg.className = 'settings-swatch-seg';
      segBg.style.background = theme.css.surfaceElevated;
      const segA = document.createElement('span');
      segA.className = 'settings-swatch-seg';
      segA.style.background = theme.css.accent;
      const segB = document.createElement('span');
      segB.className = 'settings-swatch-seg';
      segB.style.background = theme.css.accent2;
      bar.append(segBg, segA, segB);

      const info = document.createElement('span');
      info.className = 'settings-swatch-info';
      const nm = document.createElement('strong');
      nm.className = 'settings-swatch-name';
      nm.textContent = theme.zhName;
      const cd = document.createElement('span');
      cd.className = 'settings-swatch-code';
      cd.textContent = `${theme.code} ${theme.enName}`;
      info.append(nm, cd);

      btn.append(bar, info);
      btn.addEventListener('click', () => this.selectTheme(theme.index));
      this.themeBtns.set(theme.index, btn);
      themeGrid.appendChild(btn);
    }

    // 3 One-Click Quality Presets
    const presetGrid = document.createElement('div');
    presetGrid.className = 'settings-preset-grid';

    for (const id of PRESET_ORDER) {
      const preset = VISUAL_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-preset-btn';
      btn.dataset.preset = id;

      const head = document.createElement('div');
      head.className = 'settings-preset-head';
      const nameEl = document.createElement('strong');
      nameEl.className = 'settings-preset-name';
      nameEl.textContent = preset.label;
      const tierEl = document.createElement('span');
      tierEl.className = 'settings-preset-tier';
      tierEl.textContent = VISUAL_INTENSITY_LABELS[preset.intensity];
      head.append(nameEl, tierEl);

      const descEl = document.createElement('span');
      descEl.className = 'settings-preset-desc';
      descEl.textContent = preset.desc;

      btn.append(head, descEl);
      btn.addEventListener('click', () => this.applyPreset(id));
      this.presetBtns.set(id, btn);
      presetGrid.appendChild(btn);
    }

    // 3 Combat Toggle Switches: Threat Clarity + Damage Numbers + Auto-Open Level-Up
    const togglesGrid = document.createElement('div');
    togglesGrid.className = 'settings-toggles-grid';

    const buildToggleCard = (
      titleText: string,
      descText: string,
      ariaLabel: string,
      onToggle: () => void,
    ): { card: HTMLElement; btn: HTMLButtonElement; stateEl: HTMLElement } => {
      const card = document.createElement('div');
      card.className = 'settings-toggle-card';

      const info = document.createElement('div');
      info.className = 'settings-toggle-info';
      const head = document.createElement('div');
      head.className = 'settings-toggle-head';
      const titleEl = document.createElement('strong');
      titleEl.className = 'settings-toggle-title';
      titleEl.textContent = titleText;
      const stateEl = document.createElement('span');
      stateEl.className = 'settings-toggle-state';
      head.append(titleEl, stateEl);

      const desc = document.createElement('p');
      desc.className = 'settings-toggle-desc';
      desc.textContent = descText;
      info.append(head, desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-switch';
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-label', ariaLabel);
      const thumb = document.createElement('span');
      thumb.className = 'settings-switch-thumb';
      btn.appendChild(thumb);
      btn.addEventListener('click', onToggle);

      card.append(info, btn);
      return { card, btn, stateEl };
    };

    const threatToggle = buildToggleCard(
      '威胁清晰优先',
      '压暗背景波动，突出敌弹与预警线对比度',
      '威胁清晰优先',
      () => {
        this.settings = {
          ...this.settings,
          threatClarity: !this.settings.threatClarity,
        };
        this.commitAndNotify();
      },
    );
    this.threatToggleBtn = threatToggle.btn;
    this.threatStateEl = threatToggle.stateEl;

    const dmgToggle = buildToggleCard(
      '战斗伤害飘字',
      '显示命中伤害、暴击与处决数值反馈',
      '战斗伤害飘字',
      () => {
        this.settings = {
          ...this.settings,
          showDamageNumbers: !this.settings.showDamageNumbers,
        };
        this.commitAndNotify();
      },
    );
    this.dmgNumToggleBtn = dmgToggle.btn;
    this.dmgNumStateEl = dmgToggle.stateEl;

    const autoLevelUpToggle = buildToggleCard(
      '升级自动弹窗',
      '关闭后暂存底栏，按 C / U 随时连抽',
      '升级自动弹窗',
      () => {
        this.settings = {
          ...this.settings,
          autoOpenLevelUp: !this.settings.autoOpenLevelUp,
        };
        this.commitAndNotify();
      },
    );
    autoLevelUpToggle.card.setAttribute(
      'data-tip',
      '升级自动弹窗|关闭时升级次数自动暂存到底栏，按 C / U 或点击随时选卡，战斗零打断',
    );
    this.autoOpenLevelUpToggleBtn = autoLevelUpToggle.btn;
    this.autoOpenLevelUpStateEl = autoLevelUpToggle.stateEl;

    togglesGrid.append(threatToggle.card, dmgToggle.card, autoLevelUpToggle.card);
    coreGroup.append(themeHead, themeGrid, presetGrid, togglesGrid);

    // Group 3: Advanced Optical Tuning (2x3 compact precision slider grid)
    const tuningGroup = document.createElement('section');
    tuningGroup.className = 'settings-group';
    const tuningHead = document.createElement('div');
    tuningHead.className = 'settings-group-head';
    const tuningLabel = document.createElement('div');
    tuningLabel.className = 'settings-section-label';
    const tuningCode = document.createElement('span');
    tuningCode.className = 'settings-section-code';
    tuningCode.textContent = '03 OPTICAL';
    tuningLabel.append(tuningCode, document.createTextNode('进阶画面微调'));
    tuningHead.appendChild(tuningLabel);

    const slidersGrid = document.createElement('div');
    slidersGrid.className = 'settings-sliders-grid';
    for (const spec of VISUAL_SLIDER_SPECS) {
      slidersGrid.appendChild(this.buildSliderControl(spec));
    }
    tuningGroup.append(tuningHead, slidersGrid);

    this.visualPane.append(audioGroup, coreGroup, tuningGroup);

    // ==================== Tab 2: 存档管理 ====================
    this.savePane = document.createElement('div');
    this.savePane.className = 'settings-pane settings-save-pane hidden';
    this.savePane.setAttribute('role', 'tabpanel');

    this.savePanel = new SavePanelController(this.savePane, {
      onSaveApplied: (applied) => {
        options?.onSaveApplied?.(applied);
      },
      onSaveReset: (fresh) => {
        options?.onSaveReset?.(fresh);
      },
      onToast: (msg) => {
        options?.onToast?.(msg);
      },
    });

    this.bodyEl.append(this.visualPane, this.savePane);

    // ==================== Footer ====================
    const footer = document.createElement('div');
    footer.className = 'settings-footer';

    this.resetBtn = document.createElement('button');
    this.resetBtn.type = 'button';
    this.resetBtn.className = 'ghost-btn settings-reset-btn';
    this.resetBtn.textContent = '恢复默认';
    this.resetBtn.addEventListener('click', () => {
      this.settings = { ...DEFAULT_VISUAL_SETTINGS };
      this.intensity = VISUAL_PRESETS.balanced.intensity;
      this.commitAndNotify();
    });

    this.saveFooterHintEl = document.createElement('span');
    this.saveFooterHintEl.className = 'settings-footer-hint hidden';
    this.saveFooterHintEl.textContent = '覆盖导入与清空存档均需二次确认';

    this.doneBtn = document.createElement('button');
    this.doneBtn.type = 'button';
    this.doneBtn.className = 'primary-btn settings-done-btn';
    this.doneBtn.textContent = '完成';
    this.doneBtn.addEventListener('click', () => this.close());

    footer.append(this.resetBtn, this.saveFooterHintEl, this.doneBtn);
    this.panel.append(header, tabsBar, this.bodyEl, footer);
    frame.appendChild(this.panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);

    this.closeBtn.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    this.handleKeyDown = (e: KeyboardEvent) => {
      if (!this.isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.handleKeyDown, true);

    this.renderState();
  }

  private buildSliderControl(spec: SliderSpec): HTMLElement {
    const row = document.createElement('div');
    row.className = 'settings-slider-row';
    row.setAttribute('data-tip', spec.tip);

    const meta = document.createElement('div');
    meta.className = 'settings-slider-meta';

    const labelEl = document.createElement('label');
    labelEl.className = 'settings-slider-label';
    labelEl.htmlFor = `settings-slider-${spec.key}`;
    labelEl.textContent = spec.label;

    const valueEl = document.createElement('strong');
    valueEl.className = 'settings-slider-val';
    meta.append(labelEl, valueEl);

    const rangeWrap = document.createElement('div');
    rangeWrap.className = 'settings-range-wrap';

    const input = document.createElement('input');
    input.id = `settings-slider-${spec.key}`;
    input.type = 'range';
    input.className = 'settings-range';
    input.min = String(spec.minPct);
    input.max = String(spec.maxPct);
    input.step = '1';

    input.addEventListener('input', () => {
      const pct = Number(input.value);
      const normalized = Math.round(pct) / 100;
      this.settings = sanitizeVisualSettings({
        ...this.settings,
        [spec.key]: normalized,
      });
      this.commitAndNotify();
    });

    rangeWrap.appendChild(input);
    row.append(meta, rangeWrap);
    this.sliders.set(spec.key, { spec, input, valueEl, rowEl: row });
    return row;
  }

  private selectTheme(targetIndex: number): void {
    const safeIdx = ((targetIndex % THEMES.length) + THEMES.length) % THEMES.length;
    if (safeIdx === this.currentThemeIndex) return;

    if (this.onSelectThemeCb) {
      this.onSelectThemeCb(safeIdx);
      this.currentThemeIndex = safeIdx;
      this.renderQuickControls();
      return;
    }

    if (this.onCycleThemeCb) {
      const steps = (safeIdx - this.currentThemeIndex + THEMES.length) % THEMES.length;
      for (let i = 0; i < steps; i++) {
        this.onCycleThemeCb();
      }
      this.currentThemeIndex = safeIdx;
      this.renderQuickControls();
      return;
    }

    this.currentThemeIndex = safeIdx;
    applyThemeCss(THEMES[safeIdx]);
    this.renderQuickControls();
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  getActiveTab(): SettingsTabId {
    return this.activeTab;
  }

  open(options?: SettingsOpenOptions): void {
    const tab = options?.tab ?? 'visual';
    if (options?.onChange) {
      this.activeOnChange = options.onChange;
    }
    this.settings = sanitizeVisualSettings(options?.settings ?? loadVisualSettings());
    if (options?.intensity) {
      this.intensity = options.intensity;
    }
    if (options?.theme) {
      this.currentThemeIndex = options.theme.index;
    }
    if (options?.muted !== undefined) {
      this.isMuted = options.muted;
    }

    this.activeTab = tab;
    this.renderState();
    this.bodyEl.scrollTop = 0;
    if (tab === 'save') {
      this.savePanel.refresh(true);
    }
    this.overlay.classList.remove('hidden');
  }

  switchTab(tab: SettingsTabId): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.renderState();
    this.bodyEl.scrollTop = 0;
    if (tab === 'save') {
      this.savePanel.refresh(false);
    }
  }

  sync(settings: VisualSettings, intensity: VisualIntensity): void {
    this.settings = sanitizeVisualSettings(settings);
    this.intensity = intensity;
    this.renderState();
  }

  syncThemeAndMute(theme: ThemePalette, muted: boolean): void {
    this.currentThemeIndex = theme.index;
    this.isMuted = muted;
    this.renderQuickControls();
  }

  close(): void {
    if (!this.isOpen()) return;
    this.overlay.classList.add('hidden');
    this.onCloseCb?.();
  }

  getSettings(): VisualSettings {
    return { ...this.settings };
  }

  getIntensity(): VisualIntensity {
    return this.intensity;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown, true);
    this.savePanel.destroy();
    this.overlay.remove();
  }

  private applyPreset(id: VisualPresetId): void {
    const preset = VISUAL_PRESETS[id];
    this.settings = {
      ...preset.settings,
      cameraZoom: this.settings.cameraZoom,
      bgmVolume: this.settings.bgmVolume,
      sfxVolume: this.settings.sfxVolume,
      showDamageNumbers: this.settings.showDamageNumbers,
      autoOpenLevelUp: this.settings.autoOpenLevelUp,
    };
    this.intensity = preset.intensity;
    this.commitAndNotify();
  }

  private commitAndNotify(): void {
    this.settings = saveVisualSettings(this.settings);
    this.renderState();
    const cb = this.activeOnChange ?? this.defaultOnChange;
    cb?.({ ...this.settings }, this.intensity);
  }

  private renderQuickControls(): void {
    this.muteBtn.classList.toggle('muted', this.isMuted);
    this.muteBtn.setAttribute('aria-pressed', String(this.isMuted));
    this.muteIconWrap.textContent = '';
    this.muteIconWrap.appendChild(createIconElement(this.isMuted ? 'sound_off' : 'sound_on'));
    this.muteStateEl.textContent = this.isMuted ? '静音' : '开启';

    for (const key of ['bgmVolume', 'sfxVolume'] as const) {
      const ctrl = this.sliders.get(key);
      if (ctrl) {
        ctrl.rowEl.classList.toggle('is-muted', this.isMuted);
      }
    }

    for (const [idx, btn] of this.themeBtns) {
      const active = idx === this.currentThemeIndex;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
  }

  private renderState(): void {
    const isVisual = this.activeTab === 'visual';
    this.panel.dataset.tab = this.activeTab;

    for (const [id, btn] of this.tabBtns) {
      const active = id === this.activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    this.visualPane.classList.toggle('hidden', !isVisual);
    this.savePane.classList.toggle('hidden', isVisual);
    this.presetModeBadgeEl.classList.toggle('hidden', !isVisual);
    this.resetBtn.classList.toggle('hidden', !isVisual);
    this.saveFooterHintEl.classList.toggle('hidden', isVisual);

    this.renderQuickControls();

    const matched = matchPreset(this.settings, this.intensity);
    this.presetModeBadgeEl.textContent = matched
      ? VISUAL_PRESETS[matched].label
      : '自定义调校';

    for (const [id, btn] of this.presetBtns) {
      const active = matched === id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    for (const [tier, btn] of this.intensityBtns) {
      const active = this.intensity === tier;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }

    const clarityOn = this.settings.threatClarity;
    this.threatToggleBtn.classList.toggle('active', clarityOn);
    this.threatToggleBtn.setAttribute('aria-checked', String(clarityOn));
    this.threatStateEl.textContent = clarityOn ? '开' : '关';
    this.threatStateEl.classList.toggle('on', clarityOn);

    const dmgOn = this.settings.showDamageNumbers;
    this.dmgNumToggleBtn.classList.toggle('active', dmgOn);
    this.dmgNumToggleBtn.setAttribute('aria-checked', String(dmgOn));
    this.dmgNumStateEl.textContent = dmgOn ? '开' : '关';
    this.dmgNumStateEl.classList.toggle('on', dmgOn);

    const autoLvOn = this.settings.autoOpenLevelUp;
    this.autoOpenLevelUpToggleBtn.classList.toggle('active', autoLvOn);
    this.autoOpenLevelUpToggleBtn.setAttribute('aria-checked', String(autoLvOn));
    this.autoOpenLevelUpStateEl.textContent = autoLvOn ? '开' : '关';
    this.autoOpenLevelUpStateEl.classList.toggle('on', autoLvOn);

    for (const { spec, input, valueEl } of this.sliders.values()) {
      const pct = Math.round(this.settings[spec.key] * 100);
      input.value = String(pct);
      valueEl.textContent = `${pct}%`;
      const fillRatio =
        spec.maxPct > spec.minPct
          ? ((pct - spec.minPct) / (spec.maxPct - spec.minPct)) * 100
          : 0;
      input.style.setProperty('--slider-pct', `${Math.max(0, Math.min(100, fillRatio)).toFixed(1)}%`);
    }
  }
}

export { SettingsModal as SettingsModalController };
