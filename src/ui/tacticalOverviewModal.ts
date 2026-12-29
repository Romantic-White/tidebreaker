import { ARCHETYPE_ICON_MAP, createIconElement, type IconName } from './icons.ts';
import { setRichText } from './richText.ts';

export interface DpsSourceView {
  readonly id: string;
  readonly name: string;
  readonly damage: number;
  readonly kills: number;
  readonly pct: number;
  readonly color?: string;
}

export interface TacticalSynergyView {
  readonly id: string;
  readonly name: string;
  readonly points: number;
  readonly tier: number;
  readonly nextThreshold: number;
}

export interface TacticalItemView {
  readonly name: string;
  readonly tag?: string;
  readonly desc: string;
  readonly rarity?: string;
}

export interface TacticalOverviewSnapshot {
  readonly wave: number;
  readonly modeLabel: string;
  readonly isSandbox: boolean;
  readonly hullName: string;
  readonly hullMasteryLevel: number;
  readonly weaponName: string;
  readonly weaponModName: string;
  readonly polarityLabel: string;
  readonly totalDamage: number;
  readonly runTimeSec: number;
  readonly kills: number;
  readonly grazeCount: number;
  readonly polarityAbsorbs: number;
  readonly evolutions: readonly TacticalItemView[];
  readonly synergies: readonly TacticalSynergyView[];
  readonly dpsSources: readonly DpsSourceView[];
  readonly relics: readonly TacticalItemView[];
  readonly curses: readonly TacticalItemView[];
  readonly upgrades: readonly {
    readonly name: string;
    readonly level: number;
    readonly isFusion?: boolean;
  }[];
}

export interface SandboxActions {
  readonly onGrantLevels: () => void;
  readonly onSpawnBoss: () => void;
  readonly onOpenRelicPick: () => void;
  readonly onOpenShop: () => void;
  readonly onTriggerEncounter: () => void;
  readonly onTriggerEvolution: () => void;
  readonly onRefillAll: () => void;
  readonly onSpawnPolarityWave: () => void;
}

export interface TacticalOverviewCallbacks {
  readonly onClose: () => void;
  readonly sandbox?: SandboxActions;
}

interface SandboxButtonSpec {
  readonly key: keyof SandboxActions;
  readonly label: string;
  readonly icon: IconName;
  readonly accent?: 'primary' | 'danger' | 'shard';
}

interface DpsRowRefs {
  readonly root: HTMLElement;
  readonly rankEl: HTMLElement;
  readonly swatchEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly mvpBadgeEl: HTMLElement;
  readonly damageEl: HTMLElement;
  readonly pctEl: HTMLElement;
  readonly killsEl: HTMLElement;
  readonly fillEl: HTMLElement;
}

const STYLE_ID = 'ps-tactical-overview-styles';
const MAX_DPS_ROWS = 10;

const DPS_PALETTE_TOKENS: readonly string[] = [
  'var(--accent-bright, var(--accent))',
  'var(--shard, var(--accent-2))',
  'var(--rarity-rare, var(--accent))',
  'var(--accent-2, var(--shard))',
  'var(--dust, var(--accent-bright))',
  'var(--rarity-abyssal, var(--shard))',
  'var(--accent)',
  'var(--rarity-common, var(--text))',
];

const SYNERGY_ID_ICONS: Readonly<Record<string, IconName>> = {
  lightning: 'arch_lightning',
  arc: 'arch_lightning',
  frost: 'arch_frost',
  ice: 'arch_frost',
  beam: 'arch_beam',
  laser: 'arch_beam',
  blast: 'arch_blast',
  explosion: 'arch_blast',
  blade: 'arch_blade',
  blades: 'arch_blade',
  barrage: 'arch_barrage',
  bullet: 'arch_barrage',
  survival: 'arch_survival',
  defense: 'arch_survival',
};

const SANDBOX_BUTTON_SPECS: readonly SandboxButtonSpec[] = [
  { key: 'onGrantLevels', label: '全技能升 1 级', icon: 'overclock', accent: 'primary' },
  { key: 'onSpawnBoss', label: '召唤随机首领', icon: 'mode_bossRush', accent: 'danger' },
  { key: 'onOpenRelicPick', label: '立即发放奇物 3 选 1', icon: 'relic', accent: 'shard' },
  { key: 'onOpenShop', label: '开启星界补给站', icon: 'starport', accent: 'primary' },
  { key: 'onTriggerEncounter', label: '触发随机奇遇', icon: 'beacon', accent: 'shard' },
  { key: 'onTriggerEvolution', label: '解锁主炮进化', icon: 'fusion', accent: 'shard' },
  { key: 'onRefillAll', label: '满过载 / 回满血', icon: 'hp', accent: 'primary' },
  { key: 'onSpawnPolarityWave', label: '生成极性弹幕测试波', icon: 'rift', accent: 'danger' },
];

const MODAL_STYLES = `
.to-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.78);
  font-family: inherit;
  color: var(--text);
}

.to-overlay.hidden {
  display: none !important;
}

.to-frame {
  width: min(1240px, 100%);
  height: min(740px, calc(100dvh - 32px));
  max-height: min(740px, calc(100dvh - 32px));
  display: flex;
  flex-direction: column;
  padding: 1px;
  background: var(--border);
  clip-path: polygon(
    18px 0,
    100% 0,
    100% calc(100% - 18px),
    calc(100% - 18px) 100%,
    0 100%,
    0 18px
  );
  animation: to-enter 0.16s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes to-enter {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.to-panel {
  position: relative;
  flex: 1;
  min-height: 0;
  max-height: min(738px, calc(100dvh - 34px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: color-mix(in srgb, var(--surface, rgba(6, 20, 26, 0.94)) 94%, transparent);
  clip-path: polygon(
    17px 0,
    100% 0,
    100% calc(100% - 17px),
    calc(100% - 17px) 100%,
    0 100%,
    0 17px
  );
}

.to-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--accent) 40%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* Header */
.to-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 20px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  flex-wrap: wrap;
}

.to-head-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.to-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}

.to-eyebrow svg {
  width: 13px;
  height: 13px;
  color: var(--accent-bright, var(--accent));
}

.to-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.to-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.to-pill-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--accent-bright, var(--accent));
}

.to-sandbox-tag {
  border-color: color-mix(in srgb, var(--shard) 65%, var(--border));
  background: color-mix(in srgb, var(--shard) 14%, var(--surface-elevated));
  color: var(--shard);
}

.to-head-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.to-telemetry-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.to-metric {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  min-width: 78px;
}

.to-metric-label {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--muted);
  text-transform: uppercase;
}

.to-metric-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

.to-metric-val.is-accent {
  color: var(--accent-bright, var(--accent));
}

.to-metric-val.is-shard {
  color: var(--shard);
}

.to-close-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  cursor: pointer;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.to-close-btn svg {
  width: 14px;
  height: 14px;
}

.to-close-btn:hover,
.to-close-btn:focus-visible {
  outline: none;
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
}

/* Main 3-column tactical body */
.to-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(270px, 1.02fr) minmax(330px, 1.24fr) minmax(270px, 1.06fr);
  gap: 12px;
  padding: 14px 18px;
  overflow: hidden;
}

.to-col {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 3px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.to-col::-webkit-scrollbar {
  width: 5px;
}

.to-col::-webkit-scrollbar-thumb {
  background: var(--border);
}

.to-section {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.94));
}

.to-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
}

.to-section-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text);
}

.to-section-title svg {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.to-section-meta {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--muted);
}

/* Left Column: Hull, Evolutions, Synergies */
.to-hull-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 42%, var(--hairline));
  border-left: 3px solid var(--accent-bright, var(--accent));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
}

.to-hull-name {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--text);
}

.to-mastery-badge {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard) 50%, var(--hairline));
  background: color-mix(in srgb, var(--shard) 12%, var(--surface));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  color: var(--shard);
}

.to-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.to-kv-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.88));
}

.to-kv-cell.is-full {
  grid-column: 1 / -1;
}

.to-kv-label {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted);
}

.to-kv-val {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.to-kv-val.is-mono {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: var(--accent-bright, var(--accent));
}

.to-evo-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.to-evo-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard) 38%, var(--hairline));
  border-left: 2px solid var(--shard);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.92));
}

.to-evo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.to-evo-name {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--text);
}

.to-evo-tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--shard) 18%, var(--surface-elevated));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 800;
  color: var(--shard);
}

.to-evo-desc {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.48;
  color: var(--muted);
}

.to-syn-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.to-syn-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.86));
}

.to-syn-row[data-active='true'] {
  border-color: color-mix(in srgb, var(--accent) 44%, var(--hairline));
}

.to-syn-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.to-syn-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.to-syn-left svg {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.to-syn-row[data-active='true'] .to-syn-left svg {
  color: var(--accent-bright, var(--accent));
}

.to-syn-name {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
}

.to-syn-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.to-syn-tier {
  padding: 1px 5px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  font-size: 10px;
  color: var(--muted);
}

.to-syn-row[data-active='true'] .to-syn-tier {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 18%, var(--surface));
  color: var(--accent-bright, var(--accent));
}

.to-syn-track {
  height: 4px;
  background: var(--surface-elevated);
  overflow: hidden;
}

.to-syn-fill {
  height: 100%;
  background: var(--muted);
  transition: width 0.2s ease;
}

.to-syn-row[data-active='true'] .to-syn-fill {
  background: var(--accent-bright, var(--accent));
}

/* Middle Column: Top 10 DPS Telemetry Bars */
.to-dps-section {
  flex: 1;
  min-height: 0;
}

.to-dps-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.to-dps-row {
  --to-bar: var(--accent-bright, var(--accent));
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.92));
}

.to-dps-row[data-mvp='true'] {
  border-color: color-mix(in srgb, var(--shard) 58%, var(--border));
  border-left: 3px solid var(--shard);
}

.to-dps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.to-dps-id {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.to-dps-rank {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  color: var(--muted);
  min-width: 18px;
}

.to-dps-row[data-mvp='true'] .to-dps-rank {
  color: var(--shard);
}

.to-dps-swatch {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  background: var(--to-bar);
}

.to-dps-name {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.to-dps-mvp {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 2px;
  background: var(--shard);
  color: var(--ink-on-accent, #041016);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.to-dps-mvp.hidden {
  display: none;
}

.to-dps-nums {
  flex-shrink: 0;
  display: inline-flex;
  align-items: baseline;
  gap: 9px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
}

.to-dps-dmg {
  font-weight: 800;
  color: var(--text);
}

.to-dps-pct {
  font-weight: 800;
  color: var(--to-bar);
  min-width: 44px;
  text-align: right;
}

.to-dps-kills {
  font-size: 10.5px;
  color: var(--muted);
  min-width: 48px;
  text-align: right;
}

.to-dps-track {
  position: relative;
  height: 9px;
  border-radius: 1px;
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  overflow: hidden;
}

.to-dps-track::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    transparent 24.8%,
    rgba(255, 255, 255, 0.08) 25%,
    transparent 25.4%,
    transparent 49.8%,
    rgba(255, 255, 255, 0.1) 50%,
    transparent 50.4%,
    transparent 74.8%,
    rgba(255, 255, 255, 0.08) 75%,
    transparent 75.4%
  );
  pointer-events: none;
}

.to-dps-fill {
  height: 100%;
  background: var(--to-bar);
  clip-path: polygon(0 0, 100% 0, calc(100% - 4px) 100%, 0 100%);
  transition: width 0.22s ease;
}

/* Right Column: Relics, Curses, Core Protocols */
.to-item-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.to-item-chip {
  --to-item-color: var(--rarity-common, var(--text));
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--to-item-color);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.92));
  cursor: default;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.to-item-chip:hover,
.to-item-chip:focus-visible {
  outline: none;
  border-color: var(--to-item-color);
  background: color-mix(in srgb, var(--to-item-color) 10%, var(--surface-sunk));
}

.to-item-chip[data-rarity='common'] {
  --to-item-color: var(--rarity-common, var(--text));
}

.to-item-chip[data-rarity='rare'] {
  --to-item-color: var(--rarity-rare, var(--accent));
}

.to-item-chip[data-rarity='abyssal'] {
  --to-item-color: var(--rarity-abyssal, var(--shard));
}

.to-item-chip[data-rarity='curse'] {
  --to-item-color: var(--rarity-curse, var(--danger));
}

.to-item-name {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.to-item-tag {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  color: var(--to-item-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.to-upgrade-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.to-upgrade-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.9));
  min-width: 0;
}

.to-upgrade-chip[data-fusion='true'] {
  border-color: color-mix(in srgb, var(--shard) 58%, var(--border));
  border-left: 2px solid var(--shard);
  background: color-mix(in srgb, var(--shard) 8%, var(--surface-sunk));
}

.to-upgrade-left {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.to-upgrade-left svg {
  width: 12px;
  height: 12px;
  color: var(--shard);
  flex-shrink: 0;
}

.to-upgrade-name {
  font-size: 11.8px;
  font-weight: 700;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.to-upgrade-lv {
  flex-shrink: 0;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.to-upgrade-chip[data-fusion='true'] .to-upgrade-lv {
  color: var(--shard);
}

.to-empty {
  padding: 12px 10px;
  border-radius: 2px;
  border: 1px dashed var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.72));
  font-size: 11.8px;
  color: var(--muted);
  text-align: center;
}

/* Footer (Standard legend OR Sandbox Console) */
.to-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.97));
  padding: 10px 20px;
}

.to-standard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 11.5px;
  color: var(--muted);
}

.to-standard-footer.hidden {
  display: none;
}

.to-sandbox-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.to-sandbox-bar.hidden {
  display: none;
}

.to-sandbox-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.to-sandbox-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: var(--shard);
  text-transform: uppercase;
}

.to-sandbox-title svg {
  width: 14px;
  height: 14px;
}

.to-sandbox-note {
  font-size: 11px;
  color: var(--muted);
}

.to-sandbox-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.to-sb-btn {
  --to-sb-color: var(--accent);
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 5px 9px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--to-sb-color) 44%, var(--hairline));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  font-size: 11.8px;
  font-weight: 700;
  cursor: pointer;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.to-sb-btn[data-accent='primary'] {
  --to-sb-color: var(--accent);
}

.to-sb-btn[data-accent='shard'] {
  --to-sb-color: var(--shard);
}

.to-sb-btn[data-accent='danger'] {
  --to-sb-color: var(--danger);
}

.to-sb-btn svg {
  width: 13px;
  height: 13px;
  color: var(--to-sb-color);
  flex-shrink: 0;
}

.to-sb-btn:hover:not(:disabled),
.to-sb-btn:focus-visible:not(:disabled) {
  outline: none;
  border-color: var(--to-sb-color);
  background: var(--to-sb-color);
  color: var(--ink-on-accent, #041016);
}

.to-sb-btn:hover:not(:disabled) svg,
.to-sb-btn:focus-visible:not(:disabled) svg {
  color: var(--ink-on-accent, #041016);
}

.to-sb-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

/* Theme-harmonized inline rich text inside TacticalOverviewModal */
.to-overlay .kw {
  display: inline;
  padding: 0 1px 1px;
  margin: 0;
  border: none;
  border-bottom: 1px solid color-mix(in srgb, currentColor 42%, transparent);
  border-radius: 0;
  background: transparent;
  font-size: inherit;
  font-weight: 700;
  line-height: inherit;
  color: var(--accent-bright, var(--accent));
}

.to-overlay .kw-shard,
.to-overlay .kw-crit,
.to-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.to-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.to-overlay .kw-relic,
.to-overlay .kw-void,
.to-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.to-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.to-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

@media (max-width: 980px) {
  .to-body {
    grid-template-columns: 1fr;
    overflow-y: auto;
    padding: 12px 14px;
  }
  .to-col {
    overflow: visible;
    padding-right: 0;
  }
  .to-sandbox-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .to-header {
    padding: 10px 14px;
  }
  .to-item-grid,
  .to-upgrade-list {
    grid-template-columns: 1fr;
  }
  .to-footer {
    padding: 9px 14px;
  }
  .to-standard-footer {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}

@media (max-height: 540px) {
  .to-overlay {
    padding: 8px 12px;
  }
  .to-frame {
    height: calc(100dvh - 16px);
    max-height: calc(100dvh - 16px);
  }
  .to-panel {
    max-height: calc(100dvh - 18px);
  }
  .to-header {
    padding: 8px 14px;
  }
  .to-title {
    font-size: 15px;
  }
  .to-body {
    padding: 8px 14px;
    gap: 8px;
  }
  .to-section {
    padding: 8px 10px;
    gap: 6px;
  }
  .to-footer {
    padding: 7px 14px;
  }
}
`;

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = MODAL_STYLES;
  document.head.appendChild(style);
}

function setTextIfChanged(el: HTMLElement, next: string): void {
  if (el.textContent !== next) {
    el.textContent = next;
  }
}

function formatCompactNum(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2)}B`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(2)}M`;
  if (safe >= 10_000) return `${(safe / 1_000).toFixed(1)}K`;
  return Math.round(safe).toLocaleString('en-US');
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function resolveSynergyIcon(id: string, name: string): IconName {
  const direct = (ARCHETYPE_ICON_MAP as Readonly<Record<string, IconName>>)[name];
  if (direct) return direct;

  const lowerId = id.trim().toLowerCase();
  if (SYNERGY_ID_ICONS[lowerId]) return SYNERGY_ID_ICONS[lowerId];

  for (const [label, icon] of Object.entries(ARCHETYPE_ICON_MAP)) {
    if (name.includes(label)) return icon;
  }
  return 'synergy';
}

function normalizeRarity(rarity?: string): string {
  const r = rarity?.trim().toLowerCase();
  if (r === 'rare' || r === 'abyssal' || r === 'curse' || r === 'common') {
    return r;
  }
  return 'common';
}

function buildItemTooltip(item: TacticalItemView): string {
  const head = item.tag?.trim() ? `${item.name} | ${item.tag.trim()}` : item.name;
  const desc = item.desc.trim();
  return desc ? `${head}\n${desc}` : head;
}

export class TacticalOverviewModal {
  private readonly callbacks: TacticalOverviewCallbacks;
  private readonly overlay: HTMLElement;

  // Header refs
  private readonly modeTagEl: HTMLElement;
  private readonly waveTagEl: HTMLElement;
  private readonly sandboxTagEl: HTMLElement;
  private readonly timeValEl: HTMLElement;
  private readonly dmgValEl: HTMLElement;
  private readonly dpsValEl: HTMLElement;
  private readonly killsValEl: HTMLElement;

  // Left column refs
  private readonly hullNameEl: HTMLElement;
  private readonly masteryEl: HTMLElement;
  private readonly weaponValEl: HTMLElement;
  private readonly weaponModValEl: HTMLElement;
  private readonly polarityValEl: HTMLElement;
  private readonly grazeValEl: HTMLElement;
  private readonly absorbValEl: HTMLElement;
  private readonly evoMetaEl: HTMLElement;
  private readonly evoListEl: HTMLElement;
  private readonly synMetaEl: HTMLElement;
  private readonly synListEl: HTMLElement;

  // Middle column refs
  private readonly dpsMetaEl: HTMLElement;
  private readonly dpsListEl: HTMLElement;
  private dpsRowPool: DpsRowRefs[] = [];
  private dpsEmptyEl: HTMLElement;

  // Right column refs
  private readonly relicMetaEl: HTMLElement;
  private readonly relicGridEl: HTMLElement;
  private readonly curseMetaEl: HTMLElement;
  private readonly curseGridEl: HTMLElement;
  private readonly upgradeMetaEl: HTMLElement;
  private readonly upgradeListEl: HTMLElement;

  // Footer refs
  private readonly standardFooterEl: HTMLElement;
  private readonly sandboxBarEl: HTMLElement;

  private openState = false;
  // Section fingerprints avoid unnecessary DOM churn (and keep hovered tooltips stable) during live updates.
  private lastEvoSig: string | null = null;
  private lastSynSig: string | null = null;
  private lastRelicSig: string | null = null;
  private lastCurseSig: string | null = null;
  private lastUpgradeSig: string | null = null;

  constructor(callbacks: TacticalOverviewCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'to-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'to-modal-title');
    this.overlay.addEventListener('click', (event) => {
      if (event.target === this.overlay) {
        this.requestClose();
      }
    });

    const frame = document.createElement('div');
    frame.className = 'to-frame';

    const panel = document.createElement('div');
    panel.className = 'to-panel';

    // ==================== Header ====================
    const header = document.createElement('header');
    header.className = 'to-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'to-head-left';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'to-eyebrow';
    eyebrow.appendChild(createIconElement('aim_auto'));
    const eyebrowText = document.createElement('span');
    eyebrowText.textContent = 'TACTICAL TELEMETRY // ARMORED PRISM BUS';
    eyebrow.appendChild(eyebrowText);

    const titleRow = document.createElement('div');
    titleRow.className = 'to-title-row';

    const titleEl = document.createElement('h2');
    titleEl.id = 'to-modal-title';
    titleEl.className = 'to-title';
    titleEl.textContent = '实时战术构筑总览';

    this.modeTagEl = document.createElement('span');
    this.modeTagEl.className = 'to-pill-tag';
    this.modeTagEl.textContent = '标准模式';

    this.waveTagEl = document.createElement('span');
    this.waveTagEl.className = 'to-pill-tag';
    this.waveTagEl.textContent = 'W01';

    this.sandboxTagEl = document.createElement('span');
    this.sandboxTagEl.className = 'to-pill-tag to-sandbox-tag hidden';
    this.sandboxTagEl.textContent = 'SANDBOX';

    titleRow.append(titleEl, this.modeTagEl, this.waveTagEl, this.sandboxTagEl);
    headLeft.append(eyebrow, titleRow);

    const headRight = document.createElement('div');
    headRight.className = 'to-head-right';

    const telemetryStrip = document.createElement('div');
    telemetryStrip.className = 'to-telemetry-strip';

    const timeMetric = this.buildMetricBox('航时', '00:00');
    this.timeValEl = timeMetric.valEl;

    const dmgMetric = this.buildMetricBox('累计输出', '0', 'is-accent');
    this.dmgValEl = dmgMetric.valEl;

    const dpsMetric = this.buildMetricBox('平均 DPS', '0/s', 'is-shard');
    this.dpsValEl = dpsMetric.valEl;

    const killsMetric = this.buildMetricBox('累计击毁', '0');
    this.killsValEl = killsMetric.valEl;

    telemetryStrip.append(
      timeMetric.boxEl,
      dmgMetric.boxEl,
      dpsMetric.boxEl,
      killsMetric.boxEl,
    );

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'to-close-btn';
    closeBtn.appendChild(createIconElement('close'));
    const closeLabel = document.createElement('span');
    closeLabel.textContent = 'TAB / ESC';
    closeBtn.appendChild(closeLabel);
    closeBtn.addEventListener('click', () => this.requestClose());

    headRight.append(telemetryStrip, closeBtn);
    header.append(headLeft, headRight);

    // ==================== 3-Column Body ====================
    const body = document.createElement('div');
    body.className = 'to-body';

    // ----- Left Column: Hull, Evolutions, Synergies -----
    const leftCol = document.createElement('div');
    leftCol.className = 'to-col';

    const hullSec = document.createElement('section');
    hullSec.className = 'to-section';
    hullSec.appendChild(this.buildSectionHead('loadout', '战舰与双极遥测', 'HULL').headEl);

    const hullBanner = document.createElement('div');
    hullBanner.className = 'to-hull-banner';
    this.hullNameEl = document.createElement('span');
    this.hullNameEl.className = 'to-hull-name';
    this.masteryEl = document.createElement('span');
    this.masteryEl.className = 'to-mastery-badge';
    hullBanner.append(this.hullNameEl, this.masteryEl);

    const kvGrid = document.createElement('div');
    kvGrid.className = 'to-kv-grid';

    const weaponCell = this.buildKvCell('主炮核心');
    this.weaponValEl = weaponCell.valEl;
    const modCell = this.buildKvCell('主炮模组');
    this.weaponModValEl = modCell.valEl;
    const polCell = this.buildKvCell('当前双极相位', true, true);
    this.polarityValEl = polCell.valEl;
    const grazeCell = this.buildKvCell('擦弹次数', false, true);
    this.grazeValEl = grazeCell.valEl;
    const absorbCell = this.buildKvCell('相位吸收', false, true);
    this.absorbValEl = absorbCell.valEl;

    kvGrid.append(
      weaponCell.cellEl,
      modCell.cellEl,
      polCell.cellEl,
      grazeCell.cellEl,
      absorbCell.cellEl,
    );
    hullSec.append(hullBanner, kvGrid);

    const evoSec = document.createElement('section');
    evoSec.className = 'to-section';
    const evoHead = this.buildSectionHead('overclock', '主炮分支进化', 'LV5 / LV10');
    this.evoMetaEl = evoHead.metaEl;
    this.evoListEl = document.createElement('div');
    this.evoListEl.className = 'to-evo-list';
    evoSec.append(evoHead.headEl, this.evoListEl);

    const synSec = document.createElement('section');
    synSec.className = 'to-section';
    const synHead = this.buildSectionHead('synergy', '七大流派羁绊', 'SYNERGY');
    this.synMetaEl = synHead.metaEl;
    this.synListEl = document.createElement('div');
    this.synListEl.className = 'to-syn-list';
    synSec.append(synHead.headEl, this.synListEl);

    leftCol.append(hullSec, evoSec, synSec);

    // ----- Middle Column: Top 10 DPS Telemetry -----
    const midCol = document.createElement('div');
    midCol.className = 'to-col';

    const dpsSec = document.createElement('section');
    dpsSec.className = 'to-section to-dps-section';
    const dpsHead = this.buildSectionHead('firepower', '实时伤害构成 TOP 10', 'DPS');
    this.dpsMetaEl = dpsHead.metaEl;

    this.dpsListEl = document.createElement('div');
    this.dpsListEl.className = 'to-dps-list';

    this.dpsEmptyEl = document.createElement('div');
    this.dpsEmptyEl.className = 'to-empty';
    this.dpsEmptyEl.textContent = '尚无有效火力输出记录，开火后将实时统计 Top 10 输出源。';
    this.dpsListEl.appendChild(this.dpsEmptyEl);

    dpsSec.append(dpsHead.headEl, this.dpsListEl);
    midCol.appendChild(dpsSec);

    // ----- Right Column: Relics, Curses, Core Protocols -----
    const rightCol = document.createElement('div');
    rightCol.className = 'to-col';

    const relicSec = document.createElement('section');
    relicSec.className = 'to-section';
    const relicHead = this.buildSectionHead('relic', '棱镜奇物', '0');
    this.relicMetaEl = relicHead.metaEl;
    this.relicGridEl = document.createElement('div');
    this.relicGridEl.className = 'to-item-grid';
    relicSec.append(relicHead.headEl, this.relicGridEl);

    const curseSec = document.createElement('section');
    curseSec.className = 'to-section';
    const curseHead = this.buildSectionHead('curse', '禁忌契约', '0');
    this.curseMetaEl = curseHead.metaEl;
    this.curseGridEl = document.createElement('div');
    this.curseGridEl.className = 'to-item-grid';
    curseSec.append(curseHead.headEl, this.curseGridEl);

    const upgradeSec = document.createElement('section');
    upgradeSec.className = 'to-section';
    const upgradeHead = this.buildSectionHead('fusion', '核心协议构筑', '0');
    this.upgradeMetaEl = upgradeHead.metaEl;
    this.upgradeListEl = document.createElement('div');
    this.upgradeListEl.className = 'to-upgrade-list';
    upgradeSec.append(upgradeHead.headEl, this.upgradeListEl);

    rightCol.append(relicSec, curseSec, upgradeSec);

    body.append(leftCol, midCol, rightCol);

    // ==================== Footer (Standard / Sandbox) ====================
    const footer = document.createElement('footer');
    footer.className = 'to-footer';

    this.standardFooterEl = document.createElement('div');
    this.standardFooterEl.className = 'to-standard-footer';
    const stdLeft = document.createElement('span');
    stdLeft.textContent = '悬停奇物、进化与契约卡片可展开光学游标详情';
    const stdRight = document.createElement('span');
    stdRight.textContent = '按 TAB 或 ESC 返回战场';
    this.standardFooterEl.append(stdLeft, stdRight);

    this.sandboxBarEl = this.buildSandboxBar();
    footer.append(this.standardFooterEl, this.sandboxBarEl);

    panel.append(header, body, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(snapshot: TacticalOverviewSnapshot): void {
    this.update(snapshot);
    this.openState = true;
    this.overlay.classList.remove('hidden');
  }

  update(snapshot: TacticalOverviewSnapshot): void {
    const safeWave = Math.max(1, Math.floor(Number.isFinite(snapshot.wave) ? snapshot.wave : 1));
    const safeTime = Math.max(0, Number.isFinite(snapshot.runTimeSec) ? snapshot.runTimeSec : 0);
    const safeTotalDmg = Math.max(0, Number.isFinite(snapshot.totalDamage) ? snapshot.totalDamage : 0);
    const avgDps = safeTime >= 1 ? safeTotalDmg / safeTime : safeTotalDmg;

    setTextIfChanged(this.modeTagEl, snapshot.modeLabel.trim() || '标准模式');
    setTextIfChanged(this.waveTagEl, `WAVE ${String(safeWave).padStart(2, '0')}`);
    this.sandboxTagEl.classList.toggle('hidden', !snapshot.isSandbox);

    setTextIfChanged(this.timeValEl, formatDuration(safeTime));
    setTextIfChanged(this.dmgValEl, formatCompactNum(safeTotalDmg));
    setTextIfChanged(this.dpsValEl, `${formatCompactNum(avgDps)}/s`);
    setTextIfChanged(this.killsValEl, formatCompactNum(snapshot.kills));

    // Left column telemetry
    setTextIfChanged(this.hullNameEl, snapshot.hullName.trim() || '未知拦截舰');
    const mastery = Math.max(0, Math.floor(Number.isFinite(snapshot.hullMasteryLevel) ? snapshot.hullMasteryLevel : 0));
    setTextIfChanged(this.masteryEl, `专精 LV.${mastery}`);
    setTextIfChanged(this.weaponValEl, snapshot.weaponName.trim() || '标准主炮');
    setTextIfChanged(this.weaponModValEl, snapshot.weaponModName.trim() || '默认模组');
    setTextIfChanged(this.polarityValEl, snapshot.polarityLabel.trim() || '未激活');
    setTextIfChanged(this.grazeValEl, formatCompactNum(snapshot.grazeCount));
    setTextIfChanged(this.absorbValEl, formatCompactNum(snapshot.polarityAbsorbs));

    this.renderEvolutions(snapshot.evolutions);
    this.renderSynergies(snapshot.synergies);
    this.renderDpsSources(snapshot.dpsSources, safeTotalDmg, safeTime);
    this.renderItemGrid(
      snapshot.relics,
      this.relicGridEl,
      this.relicMetaEl,
      'relic',
      '尚未接入棱镜奇物',
    );
    this.renderItemGrid(
      snapshot.curses,
      this.curseGridEl,
      this.curseMetaEl,
      'curse',
      '未缔结禁忌契约',
    );
    this.renderUpgrades(snapshot.upgrades);

    // Sandbox bar visibility
    this.sandboxBarEl.classList.toggle('hidden', !snapshot.isSandbox);
    this.standardFooterEl.classList.toggle('hidden', snapshot.isSandbox);
  }

  close(): void {
    this.openState = false;
    this.overlay.classList.add('hidden');
  }

  isOpen(): boolean {
    return this.openState;
  }

  handleKey(key: string): boolean {
    if (!this.openState) return false;
    if (key === 'Tab' || key === 'Escape') {
      this.requestClose();
      return true;
    }
    return false;
  }

  dispose(): void {
    this.close();
    this.dpsRowPool = [];
    this.overlay.remove();
  }

  private requestClose(): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onClose();
  }

  private buildMetricBox(
    label: string,
    initialVal: string,
    accentClass?: string,
  ): { boxEl: HTMLElement; valEl: HTMLElement } {
    const boxEl = document.createElement('div');
    boxEl.className = 'to-metric';

    const labelEl = document.createElement('span');
    labelEl.className = 'to-metric-label';
    labelEl.textContent = label;

    const valEl = document.createElement('span');
    valEl.className = accentClass ? `to-metric-val ${accentClass}` : 'to-metric-val';
    valEl.textContent = initialVal;

    boxEl.append(labelEl, valEl);
    return { boxEl, valEl };
  }

  private buildSectionHead(
    icon: IconName,
    title: string,
    meta: string,
  ): { headEl: HTMLElement; metaEl: HTMLElement } {
    const headEl = document.createElement('div');
    headEl.className = 'to-section-head';

    const titleEl = document.createElement('span');
    titleEl.className = 'to-section-title';
    titleEl.appendChild(createIconElement(icon));
    const titleText = document.createElement('span');
    titleText.textContent = title;
    titleEl.appendChild(titleText);

    const metaEl = document.createElement('span');
    metaEl.className = 'to-section-meta';
    metaEl.textContent = meta;

    headEl.append(titleEl, metaEl);
    return { headEl, metaEl };
  }

  private buildKvCell(
    label: string,
    fullWidth = false,
    monoValue = false,
  ): { cellEl: HTMLElement; valEl: HTMLElement } {
    const cellEl = document.createElement('div');
    cellEl.className = fullWidth ? 'to-kv-cell is-full' : 'to-kv-cell';

    const labelEl = document.createElement('span');
    labelEl.className = 'to-kv-label';
    labelEl.textContent = label;

    const valEl = document.createElement('span');
    valEl.className = monoValue ? 'to-kv-val is-mono' : 'to-kv-val';
    valEl.textContent = '-';

    cellEl.append(labelEl, valEl);
    return { cellEl, valEl };
  }

  private buildSandboxBar(): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'to-sandbox-bar hidden';

    const head = document.createElement('div');
    head.className = 'to-sandbox-head';

    const title = document.createElement('span');
    title.className = 'to-sandbox-title';
    title.appendChild(createIconElement('forge'));
    const titleText = document.createElement('span');
    titleText.textContent = 'SANDBOX CONSOLE // 演武场控制台';
    title.appendChild(titleText);

    const note = document.createElement('span');
    note.className = 'to-sandbox-note';
    note.textContent = '即时注入测试波次、构筑与事件';

    head.append(title, note);

    const grid = document.createElement('div');
    grid.className = 'to-sandbox-grid';

    const actions = this.callbacks.sandbox;
    for (let i = 0; i < SANDBOX_BUTTON_SPECS.length; i++) {
      const spec = SANDBOX_BUTTON_SPECS[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'to-sb-btn';
      btn.dataset.accent = spec.accent ?? 'primary';
      btn.appendChild(createIconElement(spec.icon));
      const label = document.createElement('span');
      label.textContent = spec.label;
      btn.appendChild(label);

      const handler = actions?.[spec.key];
      if (handler) {
        btn.addEventListener('click', () => handler());
      } else {
        btn.disabled = true;
      }

      grid.appendChild(btn);
    }

    bar.append(head, grid);
    return bar;
  }

  private renderEvolutions(evolutions: readonly TacticalItemView[]): void {
    const sig = evolutions.map((e) => `${e.name}|${e.tag ?? ''}|${e.desc}`).join('||');
    if (sig === this.lastEvoSig) return;
    this.lastEvoSig = sig;

    setTextIfChanged(this.evoMetaEl, `${evolutions.length} 项已解锁`);
    this.evoListEl.textContent = '';

    if (evolutions.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'to-empty';
      empty.textContent = '主炮达到 LV5 / LV10 时解锁分支进化';
      this.evoListEl.appendChild(empty);
      return;
    }

    for (let i = 0; i < evolutions.length; i++) {
      const evo = evolutions[i];
      const card = document.createElement('div');
      card.className = 'to-evo-card';
      card.tabIndex = 0;
      card.setAttribute('data-tip', buildItemTooltip(evo));

      const head = document.createElement('div');
      head.className = 'to-evo-head';

      const nameEl = document.createElement('span');
      nameEl.className = 'to-evo-name';
      nameEl.textContent = evo.name;
      head.appendChild(nameEl);

      if (evo.tag?.trim()) {
        const tagEl = document.createElement('span');
        tagEl.className = 'to-evo-tag';
        tagEl.textContent = evo.tag.trim();
        head.appendChild(tagEl);
      }

      const descEl = document.createElement('p');
      descEl.className = 'to-evo-desc';
      setRichText(descEl, evo.desc);

      card.append(head, descEl);
      this.evoListEl.appendChild(card);
    }
  }

  private renderSynergies(synergies: readonly TacticalSynergyView[]): void {
    const sig = synergies
      .map((s) => `${s.id}:${s.name}:${s.points}:${s.tier}:${s.nextThreshold}`)
      .join('|');
    if (sig === this.lastSynSig) return;
    this.lastSynSig = sig;

    let activeCount = 0;
    for (let i = 0; i < synergies.length; i++) {
      if (synergies[i].tier > 0) activeCount++;
    }
    setTextIfChanged(this.synMetaEl, `${activeCount}/${synergies.length} 激活`);
    this.synListEl.textContent = '';

    if (synergies.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'to-empty';
      empty.textContent = '尚无流派羁绊点数';
      this.synListEl.appendChild(empty);
      return;
    }

    const ordered = synergies.slice().sort((a, b) => b.tier - a.tier || b.points - a.points);
    for (let i = 0; i < ordered.length; i++) {
      const syn = ordered[i];
      const row = document.createElement('div');
      row.className = 'to-syn-row';
      row.dataset.active = syn.tier > 0 ? 'true' : 'false';

      const top = document.createElement('div');
      top.className = 'to-syn-top';

      const left = document.createElement('span');
      left.className = 'to-syn-left';
      left.appendChild(createIconElement(resolveSynergyIcon(syn.id, syn.name)));
      const nameEl = document.createElement('span');
      nameEl.className = 'to-syn-name';
      nameEl.textContent = syn.name;
      left.appendChild(nameEl);

      const right = document.createElement('span');
      right.className = 'to-syn-right';

      const tierEl = document.createElement('span');
      tierEl.className = 'to-syn-tier';
      tierEl.textContent = `T${Math.max(0, Math.floor(syn.tier))}`;

      const isMaxed = syn.nextThreshold <= 0 || (syn.tier > 0 && syn.points >= syn.nextThreshold);
      const progEl = document.createElement('span');
      progEl.textContent = isMaxed ? `${syn.points} MAX` : `${syn.points}/${syn.nextThreshold}`;

      right.append(progEl, tierEl);
      top.append(left, right);

      const track = document.createElement('div');
      track.className = 'to-syn-track';
      const fill = document.createElement('div');
      fill.className = 'to-syn-fill';
      const ratio = isMaxed
        ? 100
        : Math.max(0, Math.min(100, (syn.points / Math.max(1, syn.nextThreshold)) * 100));
      fill.style.width = `${ratio.toFixed(1)}%`;
      track.appendChild(fill);

      row.append(top, track);
      this.synListEl.appendChild(row);
    }
  }

  private ensureDpsRow(index: number): DpsRowRefs {
    const existing = this.dpsRowPool[index];
    if (existing) return existing;

    const root = document.createElement('div');
    root.className = 'to-dps-row';

    const head = document.createElement('div');
    head.className = 'to-dps-head';

    const idWrap = document.createElement('span');
    idWrap.className = 'to-dps-id';

    const rankEl = document.createElement('span');
    rankEl.className = 'to-dps-rank';

    const swatchEl = document.createElement('span');
    swatchEl.className = 'to-dps-swatch';

    const nameEl = document.createElement('span');
    nameEl.className = 'to-dps-name';

    const mvpBadgeEl = document.createElement('span');
    mvpBadgeEl.className = 'to-dps-mvp hidden';
    mvpBadgeEl.textContent = 'MVP';

    idWrap.append(rankEl, swatchEl, nameEl, mvpBadgeEl);

    const numsWrap = document.createElement('span');
    numsWrap.className = 'to-dps-nums';

    const damageEl = document.createElement('span');
    damageEl.className = 'to-dps-dmg';

    const pctEl = document.createElement('span');
    pctEl.className = 'to-dps-pct';

    const killsEl = document.createElement('span');
    killsEl.className = 'to-dps-kills';

    numsWrap.append(damageEl, pctEl, killsEl);
    head.append(idWrap, numsWrap);

    const track = document.createElement('div');
    track.className = 'to-dps-track';
    const fillEl = document.createElement('div');
    fillEl.className = 'to-dps-fill';
    track.appendChild(fillEl);

    root.append(head, track);
    this.dpsListEl.appendChild(root);

    const refs: DpsRowRefs = {
      root,
      rankEl,
      swatchEl,
      nameEl,
      mvpBadgeEl,
      damageEl,
      pctEl,
      killsEl,
      fillEl,
    };
    this.dpsRowPool[index] = refs;
    return refs;
  }

  private renderDpsSources(
    sources: readonly DpsSourceView[],
    totalDamage: number,
    runTimeSec: number,
  ): void {
    const ranked = sources
      .filter((s) => Number.isFinite(s.damage) && s.damage > 0)
      .slice()
      .sort((a, b) => b.damage - a.damage)
      .slice(0, MAX_DPS_ROWS);

    setTextIfChanged(this.dpsMetaEl, `${ranked.length} 个有效输出源`);

    const hasData = ranked.length > 0;
    this.dpsEmptyEl.classList.toggle('hidden', hasData);

    const denom = totalDamage > 0 ? totalDamage : ranked.reduce((acc, s) => acc + s.damage, 0);

    for (let i = 0; i < ranked.length; i++) {
      const src = ranked[i];
      const row = this.ensureDpsRow(i);
      row.root.classList.remove('hidden');

      const barColor =
        src.color?.trim() || DPS_PALETTE_TOKENS[i % DPS_PALETTE_TOKENS.length];
      row.root.style.setProperty('--to-bar', barColor);
      row.root.dataset.mvp = i === 0 ? 'true' : 'false';

      const computedPct = denom > 0 ? (src.damage / denom) * 100 : 0;
      let pctRaw = computedPct;
      if (Number.isFinite(src.pct) && src.pct > 0) {
        // Normalize fractional 0..1 percentages if caller passes ratio instead of 0..100.
        const looksFractional =
          src.pct <= 1 && computedPct > 2 && Math.abs(src.pct * 100 - computedPct) < 2;
        pctRaw = looksFractional ? src.pct * 100 : src.pct;
      }
      const clampedPct = Math.max(0, Math.min(100, pctRaw));
      const barWidth = Math.max(1.5, clampedPct);
      const srcDps = runTimeSec >= 1 ? src.damage / runTimeSec : src.damage;

      setTextIfChanged(row.rankEl, String(i + 1).padStart(2, '0'));
      setTextIfChanged(row.nameEl, src.name);
      row.mvpBadgeEl.classList.toggle('hidden', i !== 0);
      setTextIfChanged(row.damageEl, formatCompactNum(src.damage));
      setTextIfChanged(row.pctEl, `${clampedPct.toFixed(1)}%`);
      setTextIfChanged(row.killsEl, `${formatCompactNum(src.kills)} 击毁`);
      row.fillEl.style.width = `${barWidth.toFixed(1)}%`;

      const tip =
        `${src.name}\n` +
        `累计伤害 {${Math.round(src.damage).toLocaleString('en-US')}} | 占比 {${clampedPct.toFixed(1)}%}\n` +
        `均秒输出 {${formatCompactNum(srcDps)}/s} | 击毁 {${Math.max(0, Math.floor(src.kills)).toLocaleString('en-US')}}`;
      if (row.root.getAttribute('data-tip') !== tip) {
        row.root.setAttribute('data-tip', tip);
      }
    }

    for (let i = ranked.length; i < this.dpsRowPool.length; i++) {
      this.dpsRowPool[i].root.classList.add('hidden');
    }
  }

  private renderItemGrid(
    items: readonly TacticalItemView[],
    gridEl: HTMLElement,
    metaEl: HTMLElement,
    kind: 'relic' | 'curse',
    emptyText: string,
  ): void {
    const sig = items
      .map((item) => `${item.name}|${item.tag ?? ''}|${item.rarity ?? ''}|${item.desc}`)
      .join('||');
    if (kind === 'relic') {
      if (sig === this.lastRelicSig) return;
      this.lastRelicSig = sig;
    } else {
      if (sig === this.lastCurseSig) return;
      this.lastCurseSig = sig;
    }

    setTextIfChanged(metaEl, `${items.length} 项`);
    gridEl.textContent = '';

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'to-empty';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = emptyText;
      gridEl.appendChild(empty);
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const chip = document.createElement('div');
      chip.className = 'to-item-chip';
      chip.tabIndex = 0;
      chip.dataset.rarity = kind === 'curse' ? 'curse' : normalizeRarity(item.rarity);
      chip.setAttribute('data-tip', buildItemTooltip(item));

      const nameEl = document.createElement('span');
      nameEl.className = 'to-item-name';
      nameEl.textContent = item.name;
      chip.appendChild(nameEl);

      if (item.tag?.trim()) {
        const tagEl = document.createElement('span');
        tagEl.className = 'to-item-tag';
        tagEl.textContent = item.tag.trim();
        chip.appendChild(tagEl);
      }

      gridEl.appendChild(chip);
    }
  }

  private renderUpgrades(
    upgrades: readonly { readonly name: string; readonly level: number; readonly isFusion?: boolean }[],
  ): void {
    const sig = upgrades
      .map((u) => `${u.name}:${u.level}:${u.isFusion ? '1' : '0'}`)
      .join('|');
    if (sig === this.lastUpgradeSig) return;
    this.lastUpgradeSig = sig;

    let totalLevels = 0;
    for (let i = 0; i < upgrades.length; i++) {
      totalLevels += Math.max(0, Math.floor(upgrades[i].level));
    }
    setTextIfChanged(this.upgradeMetaEl, `${upgrades.length} 项 / 共 ${totalLevels} 级`);
    this.upgradeListEl.textContent = '';

    if (upgrades.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'to-empty';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = '尚未装配核心协议';
      this.upgradeListEl.appendChild(empty);
      return;
    }

    const ordered = upgrades
      .slice()
      .sort((a, b) => Number(Boolean(b.isFusion)) - Number(Boolean(a.isFusion)) || b.level - a.level);

    for (let i = 0; i < ordered.length; i++) {
      const up = ordered[i];
      const chip = document.createElement('div');
      chip.className = 'to-upgrade-chip';
      chip.dataset.fusion = up.isFusion ? 'true' : 'false';

      const left = document.createElement('span');
      left.className = 'to-upgrade-left';
      if (up.isFusion) {
        left.appendChild(createIconElement('fusion'));
      }
      const nameEl = document.createElement('span');
      nameEl.className = 'to-upgrade-name';
      nameEl.textContent = up.name;
      left.appendChild(nameEl);

      const lvEl = document.createElement('span');
      lvEl.className = 'to-upgrade-lv';
      lvEl.textContent = up.isFusion ? `融合 LV.${up.level}` : `LV.${up.level}`;

      chip.append(left, lvEl);
      this.upgradeListEl.appendChild(chip);
    }
  }
}
