import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_DEFS,
  ACHIEVEMENT_MAP,
  type AchievementCategory,
  type AchievementDef,
  type AchievementId,
  type AchievementStatsSnapshot,
  type AchievementTier,
  getAchievementProgress,
  LORE_ENTRIES,
  LORE_MAP,
  type LoreEntry,
  type LoreId,
} from '../config/achievements.ts';
import { createIconElement, type IconName } from './icons.ts';

export interface ArchiveModalSnapshot {
  readonly unlockedAchievements: Readonly<Record<string, number>>;
  readonly stats: AchievementStatsSnapshot;
  readonly totalShardsFromAchievements?: number;
}

export interface ArchiveModalCallbacks {
  readonly onClose?: () => void;
}

type ArchiveTabId = 'achievements' | 'lore';
type CategoryFilterId = 'all' | AchievementCategory;
type StatusFilterId = 'all' | 'unlocked' | 'locked';

const STYLE_ID = 'ps-archive-modal-styles';

const CATEGORY_FILTERS: readonly { readonly id: CategoryFilterId; readonly label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'combat', label: '战斗' },
  { id: 'build', label: '构筑' },
  { id: 'boss', label: '首领' },
  { id: 'codex', label: '探索' },
  { id: 'mode', label: '模式' },
  { id: 'mastery', label: '极限' },
];

const CATEGORY_ICONS: Readonly<Record<AchievementCategory, IconName>> = {
  combat: 'crit',
  build: 'forge',
  boss: 'mode_bossRush',
  codex: 'codex',
  mode: 'mode_campaign',
  mastery: 'curse',
};

const TIER_LABELS: Readonly<Record<AchievementTier, string>> = {
  bronze: '青铜',
  silver: '白银',
  gold: '黄金',
  abyssal: '圣渊',
};

const MODAL_STYLES = `
.am-overlay {
  position: fixed;
  inset: 0;
  z-index: 42;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.85);
  font-family: inherit;
  color: var(--text);
}

.am-overlay.hidden {
  display: none !important;
}

.am-frame {
  width: min(1120px, 100%);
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
  animation: am-enter 0.2s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes am-enter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.am-panel {
  position: relative;
  flex: 1;
  min-height: 0;
  max-height: min(738px, calc(100dvh - 34px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface, rgba(6, 20, 26, 0.96));
  clip-path: polygon(
    17px 0,
    100% 0,
    100% calc(100% - 17px),
    calc(100% - 17px) 100%,
    0 100%,
    0 17px
  );
}

.am-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--shard, var(--accent)) 36%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* ==================== Header ==================== */
.am-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 22px 13px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
  flex-wrap: wrap;
}

.am-brand {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.am-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
}

.am-eyebrow svg {
  width: 14px;
  height: 14px;
}

.am-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.am-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.am-kpi-strip {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.am-kpi {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
}

.am-kpi svg {
  width: 15px;
  height: 15px;
  color: var(--accent);
}

.am-kpi.is-shard svg {
  color: var(--shard, var(--accent-2));
}

.am-kpi-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.am-kpi-label {
  font-size: 10px;
  color: var(--muted);
  font-weight: 700;
  line-height: 1.1;
}

.am-kpi-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.15;
}

.am-kpi.is-shard .am-kpi-val {
  color: var(--shard, var(--text));
}

.am-close-btn {
  appearance: none;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.am-close-btn svg {
  width: 16px;
  height: 16px;
}

.am-close-btn:hover,
.am-close-btn:focus-visible {
  outline: none;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Primary Dual Tabs ==================== */
.am-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface, rgba(6, 20, 26, 0.96));
}

.am-tab {
  appearance: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 16px;
  border: none;
  border-right: 1px solid var(--hairline);
  background: transparent;
  color: var(--muted);
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.am-tab:last-child {
  border-right: none;
}

.am-tab svg {
  width: 16px;
  height: 16px;
}

.am-tab-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  letter-spacing: 0.12em;
  opacity: 0.72;
}

.am-tab-count {
  padding: 1px 7px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted);
}

.am-tab:hover {
  background: var(--surface-elevated);
  color: var(--text);
}

.am-tab.active {
  background: var(--surface-elevated);
  color: var(--text);
}

.am-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent-bright, var(--accent));
}

.am-tab.active .am-tab-count {
  border-color: var(--accent);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Body Container ==================== */
.am-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.am-body::-webkit-scrollbar {
  width: 6px;
}

.am-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

/* ==================== Tab 1: Achievements ==================== */
.am-ach-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 22px 20px;
}

.am-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.am-cat-filters,
.am-status-filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.am-filter-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.am-filter-num {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  opacity: 0.78;
}

.am-filter-btn:hover {
  border-color: var(--border);
  color: var(--text);
}

.am-filter-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft, rgba(32, 227, 208, 0.16));
  color: var(--accent-bright, var(--accent));
}

.am-ach-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.am-ach-card {
  --tier-tone: var(--rarity-common);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--tier-tone);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 11px) 0, 100% 11px, 100% 100%, 0 100%);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.am-ach-card[data-tier='bronze'] {
  --tier-tone: var(--muted);
}

.am-ach-card[data-tier='silver'] {
  --tier-tone: var(--rarity-common, #b6d8d8);
}

.am-ach-card[data-tier='gold'] {
  --tier-tone: var(--shard, #e5c158);
}

.am-ach-card[data-tier='abyssal'] {
  --tier-tone: var(--rarity-abyssal, #ffd166);
}

.am-ach-card.is-unlocked {
  border-color: color-mix(in srgb, var(--tier-tone) 48%, var(--hairline));
  background: color-mix(in srgb, var(--tier-tone) 6%, var(--surface-elevated));
}

.am-ach-card.is-flash {
  border-color: var(--accent-bright, var(--accent));
}

.am-ach-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.am-ach-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.am-ach-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--tier-tone) 44%, var(--hairline));
  background: var(--surface-sunk);
  color: var(--tier-tone);
}

.am-ach-card.is-unlocked .am-ach-icon {
  background: color-mix(in srgb, var(--tier-tone) 16%, var(--surface-sunk));
}

.am-ach-icon svg {
  width: 17px;
  height: 17px;
}

.am-ach-titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.am-ach-name {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.25;
}

.am-ach-sub {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
}

.am-tier-tag {
  color: var(--tier-tone);
}

.am-ach-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.am-reward-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, var(--accent-2)) 42%, var(--hairline));
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  color: var(--shard, var(--accent-2));
}

.am-reward-chip svg {
  width: 12px;
  height: 12px;
}

.am-stamp {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--accent);
  background: var(--accent-soft);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--accent-bright, var(--accent));
}

.am-stamp svg {
  width: 12px;
  height: 12px;
}

.am-ach-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--muted);
}

.am-ach-foot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: auto;
}

.am-prog-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.am-prog-nums {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text);
}

.am-lore-link {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease;
}

.am-lore-link svg {
  width: 12px;
  height: 12px;
}

.am-lore-link.is-open {
  border-color: color-mix(in srgb, var(--accent) 45%, var(--hairline));
  color: var(--accent-bright, var(--accent));
}

.am-lore-link:hover {
  border-color: var(--accent);
  color: var(--text);
}

.am-prog-track {
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: var(--surface-sunk);
  overflow: hidden;
}

.am-prog-fill {
  height: 100%;
  background: var(--tier-tone);
  transition: width 0.25s ease;
}

.am-ach-card.is-unlocked .am-prog-fill {
  background: var(--accent-bright, var(--accent));
}

/* ==================== Tab 2: Black-Box Lore Terminal ==================== */
.am-lore-layout {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
  overflow: hidden;
}

.am-lore-dir {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  border-right: 1px solid var(--hairline);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.92));
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.am-lore-dir::-webkit-scrollbar {
  width: 5px;
}

.am-lore-dir::-webkit-scrollbar-thumb {
  background: var(--border);
}

.am-lore-item {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 14px;
  border: none;
  border-bottom: 1px solid var(--hairline);
  border-left: 2px solid transparent;
  background: transparent;
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, border-left-color 0.14s ease;
}

.am-lore-item:hover {
  background: var(--surface-elevated);
}

.am-lore-item.active {
  background: var(--surface-elevated);
  border-left-color: var(--accent-bright, var(--accent));
}

.am-lore-item.is-locked {
  color: var(--muted);
}

.am-lore-item-icon {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface);
  color: var(--accent);
}

.am-lore-item.is-locked .am-lore-item-icon {
  color: var(--muted);
  opacity: 0.72;
}

.am-lore-item-icon svg {
  width: 14px;
  height: 14px;
}

.am-lore-item-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.am-lore-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent);
}

.am-lore-item.is-locked .am-lore-code {
  color: var(--muted);
}

.am-lore-title {
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.am-lore-reader {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px;
  gap: 16px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.am-lore-reader::-webkit-scrollbar {
  width: 6px;
}

.am-lore-reader::-webkit-scrollbar-thumb {
  background: var(--border);
}

.am-reader-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--hairline);
}

.am-reader-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.am-reader-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.am-reader-tag {
  padding: 2px 8px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
}

.am-reader-tag.is-locked {
  border-color: var(--hairline);
  color: var(--muted);
}

.am-reader-date {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.am-reader-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--text);
  line-height: 1.3;
}

.am-reader-source {
  font-size: 12px;
  color: var(--muted);
}

.am-reader-terminal {
  position: relative;
  padding: 20px 22px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--accent);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%);
}

.am-reader-body {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.9;
  letter-spacing: 0.02em;
  color: var(--text);
}

.am-locked-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  padding: 24px 22px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--muted);
  background: var(--surface-sunk);
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%);
}

.am-locked-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.am-locked-emblem {
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--muted);
}

.am-locked-emblem svg {
  width: 22px;
  height: 22px;
}

.am-locked-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
}

.am-locked-hint {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
}

.am-locked-prog {
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.am-reader-foot {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--hairline);
  flex-wrap: wrap;
}

.am-reader-unlock-ref {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.am-reader-unlock-ref svg {
  width: 14px;
  height: 14px;
  color: var(--accent);
}

.am-reader-nav {
  display: flex;
  align-items: center;
  gap: 8px;
}

.am-nav-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 32px;
  padding: 5px 12px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.am-nav-btn:hover:not(:disabled) {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

.am-nav-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.am-empty {
  padding: 30px 18px;
  text-align: center;
  border: 1px solid var(--hairline);
  border-radius: 2px;
  background: var(--surface-sunk);
  color: var(--muted);
  font-size: 13px;
}

/* ==================== Footer ==================== */
.am-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 22px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
}

.am-footer-note {
  font-size: 12px;
  color: var(--muted);
}

.am-done-btn {
  appearance: none;
  min-height: 34px;
  padding: 6px 18px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;
  clip-path: polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px);
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.am-done-btn:hover,
.am-done-btn:focus-visible {
  outline: none;
  border-color: var(--accent);
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
}

@media (max-width: 860px) {
  .am-header {
    padding: 12px 14px 10px;
  }
  .am-ach-wrap {
    padding: 12px 14px 16px;
  }
  .am-ach-grid {
    grid-template-columns: 1fr;
  }
  .am-lore-layout {
    grid-template-columns: 230px minmax(0, 1fr);
  }
  .am-lore-reader {
    padding: 14px;
  }
  .am-tab-code {
    display: none;
  }
  .am-footer {
    padding: 10px 14px;
  }
}

@media (max-width: 640px) {
  .am-lore-layout {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(116px, 32%) minmax(0, 1fr);
  }
  .am-lore-dir {
    border-right: none;
    border-bottom: 1px solid var(--hairline);
  }
}

@media (max-height: 540px) {
  .am-overlay {
    padding: 8px 12px;
  }
  .am-frame {
    max-height: calc(100dvh - 16px);
  }
  .am-panel {
    max-height: calc(100dvh - 18px);
  }
  .am-header {
    padding: 9px 14px;
  }
  .am-title {
    font-size: 16px;
  }
  .am-kpi {
    padding: 3px 8px;
  }
  .am-tab {
    min-height: 36px;
    padding: 6px 12px;
    font-size: 12.5px;
  }
  .am-footer {
    padding: 8px 14px;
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

function formatInt(n: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
  return safe.toLocaleString('en-US');
}

function isAchievementUnlocked(
  unlockedMap: Readonly<Record<string, number>>,
  id: AchievementId,
): boolean {
  const ts = unlockedMap[id];
  return typeof ts === 'number' && Number.isFinite(ts) && ts > 0;
}

export class ArchiveModal {
  private readonly callbacks: ArchiveModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly kpiAchEl: HTMLElement;
  private readonly kpiLoreEl: HTMLElement;
  private readonly kpiShardEl: HTMLElement;
  private readonly tabBtns = new Map<ArchiveTabId, HTMLButtonElement>();
  private readonly tabCounts = new Map<ArchiveTabId, HTMLElement>();
  private readonly bodyEl: HTMLElement;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  private openState = false;
  private activeTab: ArchiveTabId = 'achievements';
  private categoryFilter: CategoryFilterId = 'all';
  private statusFilter: StatusFilterId = 'all';
  private selectedLoreId: LoreId = LORE_ENTRIES[0].id;
  private highlightAchId: AchievementId | null = null;
  private snapshot: ArchiveModalSnapshot | null = null;

  constructor(callbacks: ArchiveModalCallbacks = {}) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'am-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'am-modal-title');

    const frame = document.createElement('div');
    frame.className = 'am-frame';

    const panel = document.createElement('div');
    panel.className = 'am-panel';

    // Header
    const header = document.createElement('header');
    header.className = 'am-header';

    const brand = document.createElement('div');
    brand.className = 'am-brand';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'am-eyebrow';
    eyebrow.appendChild(createIconElement('medal'));
    const eyebrowText = document.createElement('span');
    eyebrowText.textContent = 'BLACKBOX TERMINAL // ACHIEVEMENTS & ARCHIVES';
    eyebrow.appendChild(eyebrowText);

    const title = document.createElement('h2');
    title.id = 'am-modal-title';
    title.className = 'am-title';
    title.textContent = '成就勋章与加密档案';

    brand.append(eyebrow, title);

    const headerRight = document.createElement('div');
    headerRight.className = 'am-header-right';

    const kpiStrip = document.createElement('div');
    kpiStrip.className = 'am-kpi-strip';

    this.kpiAchEl = this.createKpi(kpiStrip, 'trophy', '成就进度', '0 / 36', false);
    this.kpiLoreEl = this.createKpi(kpiStrip, 'lore', '已解密档', '0 / 16', false);
    this.kpiShardEl = this.createKpi(kpiStrip, 'shard', '勋章潮晶', '0', true);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'am-close-btn';
    closeBtn.setAttribute('aria-label', '关闭成就与密档');
    closeBtn.appendChild(createIconElement('close'));
    closeBtn.addEventListener('click', () => this.dismiss());

    headerRight.append(kpiStrip, closeBtn);
    header.append(brand, headerRight);

    // Primary Dual Tabs
    const tabsBar = document.createElement('nav');
    tabsBar.className = 'am-tabs';
    tabsBar.setAttribute('role', 'tablist');
    tabsBar.setAttribute('aria-label', '档案终端分区');

    const tabSpecs: readonly {
      readonly id: ArchiveTabId;
      readonly label: string;
      readonly code: string;
      readonly icon: IconName;
    }[] = [
      { id: 'achievements', label: '成就勋章', code: 'MEDALS', icon: 'trophy' },
      { id: 'lore', label: '加密档案', code: 'BLACKBOX', icon: 'lore' },
    ];

    for (const spec of tabSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'am-tab';
      btn.setAttribute('role', 'tab');
      btn.appendChild(createIconElement(spec.icon));
      const lbl = document.createElement('span');
      lbl.textContent = spec.label;
      const code = document.createElement('span');
      code.className = 'am-tab-code';
      code.textContent = spec.code;
      const count = document.createElement('span');
      count.className = 'am-tab-count';
      count.textContent = '0';
      btn.append(lbl, code, count);
      btn.addEventListener('click', () => {
        if (this.activeTab === spec.id) return;
        this.activeTab = spec.id;
        this.highlightAchId = null;
        this.syncTabs();
        this.renderBody();
        this.bodyEl.scrollTop = 0;
      });
      this.tabBtns.set(spec.id, btn);
      this.tabCounts.set(spec.id, count);
      tabsBar.appendChild(btn);
    }

    // Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'am-body';

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'am-footer';

    const footerNote = document.createElement('span');
    footerNote.className = 'am-footer-note';
    footerNote.textContent = '达成对应成就自动发放潮晶奖励并解密关联黑匣子日志';

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'am-done-btn';
    doneBtn.textContent = '返回星港';
    doneBtn.addEventListener('click', () => this.dismiss());

    footer.append(footerNote, doneBtn);

    panel.append(header, tabsBar, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.dismiss();
    });

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.openState) {
        e.preventDefault();
        this.dismiss();
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(snapshot: ArchiveModalSnapshot, initialTab: ArchiveTabId = 'achievements'): void {
    this.snapshot = snapshot;
    this.activeTab = initialTab;
    this.highlightAchId = null;
    this.pickInitialLore(snapshot);
    this.renderAll();
    this.bodyEl.scrollTop = 0;
    this.openState = true;
    this.overlay.classList.remove('hidden');
  }

  update(snapshot: ArchiveModalSnapshot): void {
    this.snapshot = snapshot;
    this.renderAll();
  }

  close(): void {
    this.openState = false;
    this.overlay.classList.add('hidden');
  }

  isOpen(): boolean {
    return this.openState;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.close();
    this.snapshot = null;
    this.overlay.remove();
  }

  private dismiss(): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onClose?.();
  }

  private createKpi(
    parent: HTMLElement,
    icon: IconName,
    label: string,
    initial: string,
    isShard: boolean,
  ): HTMLElement {
    const box = document.createElement('div');
    box.className = `am-kpi${isShard ? ' is-shard' : ''}`;
    box.appendChild(createIconElement(icon));

    const meta = document.createElement('div');
    meta.className = 'am-kpi-meta';
    const lbl = document.createElement('span');
    lbl.className = 'am-kpi-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'am-kpi-val';
    val.textContent = initial;
    meta.append(lbl, val);
    box.appendChild(meta);
    parent.appendChild(box);
    return val;
  }

  private pickInitialLore(snap: ArchiveModalSnapshot): void {
    const firstUnlocked = LORE_ENTRIES.find((entry) =>
      isAchievementUnlocked(snap.unlockedAchievements, entry.unlockAchievementId),
    );
    this.selectedLoreId = firstUnlocked ? firstUnlocked.id : LORE_ENTRIES[0].id;
  }

  private renderAll(): void {
    if (!this.snapshot) return;
    this.renderKpis(this.snapshot);
    this.syncTabs();
    this.renderBody();
  }

  private renderKpis(snap: ArchiveModalSnapshot): void {
    let unlockedAchCount = 0;
    let computedShards = 0;
    for (let i = 0; i < ACHIEVEMENT_DEFS.length; i++) {
      const def = ACHIEVEMENT_DEFS[i];
      if (isAchievementUnlocked(snap.unlockedAchievements, def.id)) {
        unlockedAchCount++;
        computedShards += def.shardReward;
      }
    }

    let unlockedLoreCount = 0;
    for (let i = 0; i < LORE_ENTRIES.length; i++) {
      if (isAchievementUnlocked(snap.unlockedAchievements, LORE_ENTRIES[i].unlockAchievementId)) {
        unlockedLoreCount++;
      }
    }

    const totalShards =
      typeof snap.totalShardsFromAchievements === 'number' &&
      Number.isFinite(snap.totalShardsFromAchievements)
        ? snap.totalShardsFromAchievements
        : computedShards;

    this.kpiAchEl.textContent = `${unlockedAchCount} / ${ACHIEVEMENT_DEFS.length}`;
    this.kpiLoreEl.textContent = `${unlockedLoreCount} / ${LORE_ENTRIES.length}`;
    this.kpiShardEl.textContent = formatInt(totalShards);

    const achTabCount = this.tabCounts.get('achievements');
    if (achTabCount) achTabCount.textContent = `${unlockedAchCount}/${ACHIEVEMENT_DEFS.length}`;

    const loreTabCount = this.tabCounts.get('lore');
    if (loreTabCount) loreTabCount.textContent = `${unlockedLoreCount}/${LORE_ENTRIES.length}`;
  }

  private syncTabs(): void {
    for (const [id, btn] of this.tabBtns.entries()) {
      const active = id === this.activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  private renderBody(): void {
    const prevBodyScroll = this.bodyEl.scrollTop;
    const prevDirScroll = this.bodyEl.querySelector<HTMLElement>('.am-lore-dir')?.scrollTop ?? 0;
    this.bodyEl.textContent = '';
    if (!this.snapshot) return;

    if (this.activeTab === 'achievements') {
      this.bodyEl.style.overflowY = 'auto';
      this.bodyEl.appendChild(this.buildAchievementsPane(this.snapshot));
      if (!this.highlightAchId) {
        this.bodyEl.scrollTop = prevBodyScroll;
      }
    } else {
      this.bodyEl.style.overflowY = 'hidden';
      const lorePane = this.buildLorePane(this.snapshot);
      this.bodyEl.appendChild(lorePane);
      const nextDir = lorePane.querySelector<HTMLElement>('.am-lore-dir');
      if (nextDir) {
        nextDir.scrollTop = prevDirScroll;
      }
    }
  }

  /* ==================== Tab 1: 36 Achievements ==================== */
  private buildAchievementsPane(snap: ArchiveModalSnapshot): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'am-ach-wrap';

    // Category + Status Filter Bar
    const filterBar = document.createElement('div');
    filterBar.className = 'am-filter-bar';

    const catGroup = document.createElement('div');
    catGroup.className = 'am-cat-filters';
    for (const spec of CATEGORY_FILTERS) {
      const count =
        spec.id === 'all'
          ? ACHIEVEMENT_DEFS.length
          : ACHIEVEMENT_DEFS.filter((a) => a.category === spec.id).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `am-filter-btn${this.categoryFilter === spec.id ? ' active' : ''}`;
      const lbl = document.createElement('span');
      lbl.textContent = spec.label;
      const num = document.createElement('span');
      num.className = 'am-filter-num';
      num.textContent = String(count);
      btn.append(lbl, num);
      btn.addEventListener('click', () => {
        if (this.categoryFilter === spec.id) return;
        this.categoryFilter = spec.id;
        this.highlightAchId = null;
        this.renderBody();
      });
      catGroup.appendChild(btn);
    }

    const statusGroup = document.createElement('div');
    statusGroup.className = 'am-status-filters';
    const statusSpecs: readonly { readonly id: StatusFilterId; readonly label: string }[] = [
      { id: 'all', label: '全部状态' },
      { id: 'unlocked', label: '已达成' },
      { id: 'locked', label: '进行中' },
    ];
    for (const st of statusSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `am-filter-btn${this.statusFilter === st.id ? ' active' : ''}`;
      btn.textContent = st.label;
      btn.addEventListener('click', () => {
        if (this.statusFilter === st.id) return;
        this.statusFilter = st.id;
        this.highlightAchId = null;
        this.renderBody();
      });
      statusGroup.appendChild(btn);
    }

    filterBar.append(catGroup, statusGroup);
    wrap.appendChild(filterBar);

    // Filtered list
    const filtered = ACHIEVEMENT_DEFS.filter((def) => {
      if (this.categoryFilter !== 'all' && def.category !== this.categoryFilter) return false;
      const unlocked = isAchievementUnlocked(snap.unlockedAchievements, def.id);
      if (this.statusFilter === 'unlocked' && !unlocked) return false;
      if (this.statusFilter === 'locked' && unlocked) return false;
      return true;
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'am-empty';
      empty.textContent = '当前筛选条件下暂无匹配成就。';
      wrap.appendChild(empty);
      return wrap;
    }

    const grid = document.createElement('div');
    grid.className = 'am-ach-grid';
    let scrollTarget: HTMLElement | null = null;

    for (let i = 0; i < filtered.length; i++) {
      const def = filtered[i];
      const unlocked = isAchievementUnlocked(snap.unlockedAchievements, def.id);
      const card = this.buildAchievementCard(def, unlocked, snap.stats);
      if (this.highlightAchId === def.id) {
        card.classList.add('is-flash');
        scrollTarget = card;
      }
      grid.appendChild(card);
    }

    wrap.appendChild(grid);

    if (scrollTarget) {
      const target = scrollTarget;
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    return wrap;
  }

  private buildAchievementCard(
    def: AchievementDef,
    unlocked: boolean,
    stats: AchievementStatsSnapshot,
  ): HTMLElement {
    const prog = getAchievementProgress(def, stats);
    const displayCurrent = unlocked ? prog.target : prog.current;
    const displayRatio = unlocked ? 1 : prog.ratio;

    const card = document.createElement('article');
    card.className = `am-ach-card${unlocked ? ' is-unlocked' : ''}`;
    card.dataset.tier = def.tier;

    // Top row
    const top = document.createElement('div');
    top.className = 'am-ach-top';

    const head = document.createElement('div');
    head.className = 'am-ach-head';

    const iconBox = document.createElement('span');
    iconBox.className = 'am-ach-icon';
    iconBox.appendChild(createIconElement(CATEGORY_ICONS[def.category]));

    const titles = document.createElement('div');
    titles.className = 'am-ach-titles';

    const nameEl = document.createElement('span');
    nameEl.className = 'am-ach-name';
    nameEl.textContent = def.name;

    const subEl = document.createElement('span');
    subEl.className = 'am-ach-sub';
    const tierSpan = document.createElement('span');
    tierSpan.className = 'am-tier-tag';
    tierSpan.textContent = TIER_LABELS[def.tier];
    const catSpan = document.createElement('span');
    catSpan.textContent = ACHIEVEMENT_CATEGORY_LABELS[def.category];
    subEl.append(tierSpan, catSpan);

    titles.append(nameEl, subEl);
    head.append(iconBox, titles);

    const right = document.createElement('div');
    right.className = 'am-ach-right';

    if (unlocked) {
      const stamp = document.createElement('span');
      stamp.className = 'am-stamp';
      stamp.appendChild(createIconElement('medal'));
      const stTxt = document.createElement('span');
      stTxt.textContent = '已达成';
      stamp.appendChild(stTxt);
      right.appendChild(stamp);
    }

    const reward = document.createElement('span');
    reward.className = 'am-reward-chip';
    reward.appendChild(createIconElement('shard'));
    const rTxt = document.createElement('span');
    rTxt.textContent = `+${formatInt(def.shardReward)}`;
    reward.appendChild(rTxt);
    right.appendChild(reward);

    top.append(head, right);

    // Description
    const desc = document.createElement('p');
    desc.className = 'am-ach-desc';
    desc.textContent = def.description;

    // Progress Bar & Optional Lore Link
    const foot = document.createElement('div');
    foot.className = 'am-ach-foot';

    const progRow = document.createElement('div');
    progRow.className = 'am-prog-row';

    const nums = document.createElement('span');
    nums.className = 'am-prog-nums';
    nums.textContent = `${formatInt(displayCurrent)} / ${formatInt(prog.target)}`;
    progRow.appendChild(nums);

    if (def.unlocksLoreId) {
      const lore = LORE_MAP[def.unlocksLoreId];
      if (lore) {
        const loreBtn = document.createElement('button');
        loreBtn.type = 'button';
        loreBtn.className = `am-lore-link${unlocked ? ' is-open' : ''}`;
        loreBtn.appendChild(createIconElement(unlocked ? 'lore' : 'lock'));
        const lTxt = document.createElement('span');
        lTxt.textContent = unlocked ? `阅读 ${lore.code}` : `关联 ${lore.code}`;
        loreBtn.appendChild(lTxt);
        loreBtn.addEventListener('click', () => {
          this.selectedLoreId = lore.id;
          this.activeTab = 'lore';
          this.syncTabs();
          this.renderBody();
        });
        progRow.appendChild(loreBtn);
      }
    }

    const track = document.createElement('div');
    track.className = 'am-prog-track';
    const fill = document.createElement('div');
    fill.className = 'am-prog-fill';
    fill.style.width = `${(displayRatio * 100).toFixed(1)}%`;
    track.appendChild(fill);

    foot.append(progRow, track);
    card.append(top, desc, foot);
    return card;
  }

  /* ==================== Tab 2: 16 Classified Lore Archives ==================== */
  private buildLorePane(snap: ArchiveModalSnapshot): HTMLElement {
    const layout = document.createElement('div');
    layout.className = 'am-lore-layout';

    // Left Directory
    const dir = document.createElement('aside');
    dir.className = 'am-lore-dir';
    dir.setAttribute('aria-label', '黑匣子加密日志目录');

    for (let i = 0; i < LORE_ENTRIES.length; i++) {
      const entry = LORE_ENTRIES[i];
      const unlocked = isAchievementUnlocked(snap.unlockedAchievements, entry.unlockAchievementId);
      const selected = entry.id === this.selectedLoreId;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `am-lore-item${selected ? ' active' : ''}${unlocked ? '' : ' is-locked'}`;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'am-lore-item-icon';
      iconWrap.appendChild(createIconElement(unlocked ? 'lore' : 'lock'));

      const meta = document.createElement('div');
      meta.className = 'am-lore-item-meta';

      const codeEl = document.createElement('span');
      codeEl.className = 'am-lore-code';
      codeEl.textContent = `${entry.code} // ${entry.chapter}`;

      const titleEl = document.createElement('span');
      titleEl.className = 'am-lore-title';
      titleEl.textContent = unlocked ? entry.title : '加密黑匣子记录';

      meta.append(codeEl, titleEl);
      btn.append(iconWrap, meta);

      btn.addEventListener('click', () => {
        if (this.selectedLoreId === entry.id) return;
        this.selectedLoreId = entry.id;
        this.renderBody();
      });

      dir.appendChild(btn);
    }

    // Right Reader
    const current = LORE_MAP[this.selectedLoreId] ?? LORE_ENTRIES[0];
    const currentIndex = LORE_ENTRIES.findIndex((e) => e.id === current.id);
    const unlocked = isAchievementUnlocked(snap.unlockedAchievements, current.unlockAchievementId);
    const reader = this.buildLoreReader(current, currentIndex, unlocked, snap.stats);

    layout.append(dir, reader);
    return layout;
  }

  private buildLoreReader(
    entry: LoreEntry,
    index: number,
    unlocked: boolean,
    stats: AchievementStatsSnapshot,
  ): HTMLElement {
    const reader = document.createElement('article');
    reader.className = 'am-lore-reader';

    const head = document.createElement('div');
    head.className = 'am-reader-head';

    const metaRow = document.createElement('div');
    metaRow.className = 'am-reader-meta-row';

    const tags = document.createElement('div');
    tags.className = 'am-reader-tags';

    const codeTag = document.createElement('span');
    codeTag.className = `am-reader-tag${unlocked ? '' : ' is-locked'}`;
    codeTag.textContent = `${unlocked ? 'DECRYPTED' : 'ENCRYPTED'} // ${entry.code}`;

    const chapTag = document.createElement('span');
    chapTag.className = 'am-reader-tag';
    chapTag.textContent = entry.chapter;

    tags.append(codeTag, chapTag);

    const dateEl = document.createElement('span');
    dateEl.className = 'am-reader-date';
    dateEl.textContent = unlocked ? entry.dateTag : 'TIMESTAMP SEALED';

    metaRow.append(tags, dateEl);

    const titleEl = document.createElement('h3');
    titleEl.className = 'am-reader-title';
    titleEl.textContent = unlocked ? entry.title : `${entry.code} 加密数据块`;

    const sourceEl = document.createElement('div');
    sourceEl.className = 'am-reader-source';
    sourceEl.textContent = unlocked ? `记录来源：${entry.source}` : '记录来源：权限不足';

    head.append(metaRow, titleEl, sourceEl);
    reader.appendChild(head);

    const achDef = ACHIEVEMENT_MAP[entry.unlockAchievementId];

    if (unlocked) {
      const terminal = document.createElement('div');
      terminal.className = 'am-reader-terminal';

      const bodyP = document.createElement('p');
      bodyP.className = 'am-reader-body';
      bodyP.textContent = entry.body;

      terminal.appendChild(bodyP);
      reader.appendChild(terminal);
    } else {
      const lockedBox = document.createElement('div');
      lockedBox.className = 'am-locked-box';

      const lHead = document.createElement('div');
      lHead.className = 'am-locked-head';

      const emblem = document.createElement('span');
      emblem.className = 'am-locked-emblem';
      emblem.appendChild(createIconElement('lock'));

      const lTitles = document.createElement('div');
      const lTitle = document.createElement('div');
      lTitle.className = 'am-locked-title';
      lTitle.textContent = '档案尚未解密';
      const lHint = document.createElement('div');
      lHint.className = 'am-locked-hint';
      lHint.textContent = entry.unlockHint;
      lTitles.append(lTitle, lHint);
      lHead.append(emblem, lTitles);
      lockedBox.appendChild(lHead);

      if (achDef) {
        const prog = getAchievementProgress(achDef, stats);
        const progWrap = document.createElement('div');
        progWrap.className = 'am-locked-prog';

        const pRow = document.createElement('div');
        pRow.className = 'am-prog-row';
        const pDesc = document.createElement('span');
        pDesc.className = 'am-locked-hint';
        pDesc.textContent = achDef.description;
        const pNum = document.createElement('span');
        pNum.className = 'am-prog-nums';
        pNum.textContent = `${formatInt(prog.current)} / ${formatInt(prog.target)}`;
        pRow.append(pDesc, pNum);

        const track = document.createElement('div');
        track.className = 'am-prog-track';
        const fill = document.createElement('div');
        fill.className = 'am-prog-fill';
        fill.style.width = `${(prog.ratio * 100).toFixed(1)}%`;
        track.appendChild(fill);

        progWrap.append(pRow, track);
        lockedBox.appendChild(progWrap);

        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'am-nav-btn';
        jumpBtn.textContent = '前往查看关联成就';
        jumpBtn.addEventListener('click', () => {
          this.categoryFilter = 'all';
          this.statusFilter = 'all';
          this.highlightAchId = achDef.id;
          this.activeTab = 'achievements';
          this.syncTabs();
          this.renderBody();
        });
        lockedBox.appendChild(jumpBtn);
      }

      reader.appendChild(lockedBox);
    }

    // Reader Footer: Achievement link + Prev/Next navigation
    const foot = document.createElement('div');
    foot.className = 'am-reader-foot';

    const refEl = document.createElement('div');
    refEl.className = 'am-reader-unlock-ref';
    refEl.appendChild(createIconElement(unlocked ? 'medal' : 'lock'));
    const refTxt = document.createElement('span');
    refTxt.textContent = achDef
      ? unlocked
        ? `解密凭证：成就「${achDef.name}」`
        : entry.unlockHint
      : entry.unlockHint;
    refEl.appendChild(refTxt);

    const nav = document.createElement('div');
    nav.className = 'am-reader-nav';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'am-nav-btn';
    prevBtn.textContent = '上一份';
    prevBtn.disabled = index <= 0;
    prevBtn.addEventListener('click', () => {
      if (index > 0) {
        this.selectedLoreId = LORE_ENTRIES[index - 1].id;
        this.renderBody();
      }
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'am-nav-btn';
    nextBtn.textContent = '下一份';
    nextBtn.disabled = index < 0 || index >= LORE_ENTRIES.length - 1;
    nextBtn.addEventListener('click', () => {
      if (index >= 0 && index < LORE_ENTRIES.length - 1) {
        this.selectedLoreId = LORE_ENTRIES[index + 1].id;
        this.renderBody();
      }
    });

    nav.append(prevBtn, nextBtn);
    foot.append(refEl, nav);
    reader.appendChild(foot);

    return reader;
  }
}
