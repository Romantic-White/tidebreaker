import {
  CHALLENGE_PROTOCOL_MAP,
  computeChallengeModifiers,
  getHullDef,
  getWeaponModDef,
} from '../config/challenges.ts';
import { type GameModeId } from '../config/modes.ts';
import {
  getCurseDef,
  getRelicDef,
  RELIC_RARITY_LABELS,
  type RelicRarity,
} from '../config/relics.ts';
import {
  UPGRADE_MAP,
  type UpgradeArchetype,
  type UpgradeId,
} from '../config/upgrades.ts';
import {
  formatRunDateTime,
  getLeaderboardRank,
  type LeaderboardRunEntry,
  type LeaderboardSortKey,
  loadLeaderboard,
  sortLeaderboardEntries,
} from '../storage/leaderboard.ts';
import { formatNumber, formatTime } from './hud.ts';
import { ARCHETYPE_ICON_MAP, createIconElement, type IconName } from './icons.ts';
import { stripRichMarkup } from './richText.ts';

interface SortTabDef {
  readonly key: LeaderboardSortKey;
  readonly label: string;
}

const SORT_TABS: readonly SortTabDef[] = [
  { key: 'wave', label: '最高波次' },
  { key: 'kills', label: '击破数' },
  { key: 'time', label: '战斗时长' },
  { key: 'recent', label: '最新战绩' },
];

interface ModeBadgeMeta {
  readonly label: string;
  readonly icon: IconName;
  readonly tone: string;
}

const MODE_BADGE_META: Readonly<Record<GameModeId, ModeBadgeMeta>> = {
  campaign: { label: '标准突围', icon: 'mode_campaign', tone: 'campaign' },
  endless: { label: '无尽深渊', icon: 'mode_endless', tone: 'endless' },
  bossRush: { label: '首领连战', icon: 'mode_bossRush', tone: 'bossRush' },
  daily: { label: '每日赛', icon: 'mode_daily', tone: 'daily' },
  sandbox: { label: '演武沙盒', icon: 'forge', tone: 'sandbox' },
};

interface ExtendedLeaderboardMeta {
  readonly runTitle?: string;
  readonly runTitleColor?: string;
  readonly evolutions?: readonly string[];
  readonly hullMasteryLevel?: number;
}

const RARITY_ORDER: Readonly<Record<RelicRarity, number>> = {
  abyssal: 0,
  rare: 1,
  common: 2,
};

const RARITY_SHORT_LABEL: Readonly<Record<RelicRarity, string>> = {
  common: '常规',
  rare: '稀有',
  abyssal: '圣渊',
};

const STYLE_ID = 'ps-leaderboard-modal-styles';

const LEADERBOARD_MODAL_STYLES = `
#leaderboard-overlay {
  z-index: 41;
  background: rgba(2, 5, 10, 0.84);
  backdrop-filter: none;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
}

#leaderboard-overlay .lb-frame {
  width: min(1100px, 100%);
  max-height: min(740px, calc(100dvh - 32px));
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

#leaderboard-overlay .leaderboard-panel {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  max-height: min(738px, calc(100dvh - 34px));
  padding: 0;
  gap: 0;
  border-radius: 0;
  border: none;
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

#leaderboard-overlay .leaderboard-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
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

#leaderboard-overlay .lb-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px 12px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
}

#leaderboard-overlay .modal-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
}

#leaderboard-overlay .modal-eyebrow svg {
  width: 13px;
  height: 13px;
}

#leaderboard-overlay .lb-title {
  margin: 3px 0 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
}

#leaderboard-overlay .lb-count-badge {
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--accent-bright, var(--accent));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 700;
}

#leaderboard-overlay #btn-close-leaderboard {
  width: 32px;
  min-width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--text);
  box-shadow: none;
  backdrop-filter: none;
}

#leaderboard-overlay #btn-close-leaderboard svg {
  width: 15px;
  height: 15px;
}

#leaderboard-overlay #btn-close-leaderboard:hover {
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent-soft);
}

#leaderboard-overlay .lb-sort-tabs {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 9px 20px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
}

#leaderboard-overlay .lb-sort-tab {
  appearance: none;
  padding: 5px 12px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  box-shadow: none;
}

#leaderboard-overlay .lb-sort-tab:hover {
  border-color: var(--accent);
  color: var(--text);
}

#leaderboard-overlay .lb-sort-tab.active {
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #021316);
  box-shadow: none;
}

#leaderboard-overlay .lb-body {
  display: grid;
  grid-template-columns: minmax(320px, 0.94fr) minmax(380px, 1.32fr);
  gap: 12px;
  padding: 14px 20px 16px;
  min-height: 0;
  flex: 1 1 auto;
  overflow: hidden;
}

#leaderboard-overlay .lb-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  max-height: none;
  min-height: 0;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

#leaderboard-overlay .lb-list::-webkit-scrollbar,
#leaderboard-overlay .lb-detail::-webkit-scrollbar {
  width: 6px;
}

#leaderboard-overlay .lb-list::-webkit-scrollbar-thumb,
#leaderboard-overlay .lb-detail::-webkit-scrollbar-thumb {
  border-radius: 0;
  background: var(--border);
}

#leaderboard-overlay .lb-row {
  appearance: none;
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid transparent;
  background: var(--surface-sunk);
  color: var(--text);
  text-align: left;
  cursor: pointer;
  box-shadow: none;
  transition: border-color 0.12s, background 0.12s;
}

#leaderboard-overlay .lb-row:hover {
  border-color: var(--border);
  background: var(--surface-elevated);
}

#leaderboard-overlay .lb-row.selected {
  border-color: var(--accent-bright, var(--accent));
  border-left: 2px solid var(--accent-bright, var(--accent));
  background: var(--surface-elevated);
  box-shadow: none;
}

#leaderboard-overlay .lb-rank-badge {
  min-width: 44px;
  height: 28px;
  padding: 0 6px;
  border-radius: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  background: var(--surface-elevated);
  border: 1px solid var(--hairline);
  color: var(--muted);
  flex-shrink: 0;
}

#leaderboard-overlay .lb-rank-badge svg {
  width: 12px;
  height: 12px;
}

#leaderboard-overlay .lb-row.rank-1 .lb-rank-badge {
  background: color-mix(in srgb, var(--shard, #ffd166) 18%, var(--surface-elevated));
  border-color: var(--shard, #ffd166);
  color: var(--shard, #ffd166);
  box-shadow: none;
}

#leaderboard-overlay .lb-row.rank-2 .lb-rank-badge {
  background: color-mix(in srgb, var(--rarity-common, #d8e4ec) 14%, var(--surface-elevated));
  border-color: var(--rarity-common, #d8e4ec);
  color: var(--text);
}

#leaderboard-overlay .lb-row.rank-3 .lb-rank-badge {
  background: color-mix(in srgb, var(--accent-2, #ff9f43) 14%, var(--surface-elevated));
  border-color: var(--accent-2, #ff9f43);
  color: var(--accent-2, #ff9f43);
}

#leaderboard-overlay .lb-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

#leaderboard-overlay .lb-row-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

#leaderboard-overlay .lb-row-wave {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 13.5px;
  font-weight: 900;
  color: var(--text);
}

#leaderboard-overlay .lb-mode-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 2px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.03em;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  color: var(--accent-bright, var(--accent));
}

#leaderboard-overlay .lb-mode-badge svg {
  width: 11px;
  height: 11px;
  flex-shrink: 0;
}

#leaderboard-overlay .lb-mode-badge[data-mode='endless'] {
  color: var(--rarity-rare, #c084fc);
  border-color: color-mix(in srgb, var(--rarity-rare, #c084fc) 55%, transparent);
}

#leaderboard-overlay .lb-mode-badge[data-mode='bossRush'] {
  color: var(--rarity-abyssal, #ffd166);
  border-color: color-mix(in srgb, var(--rarity-abyssal, #ffd166) 55%, transparent);
}

#leaderboard-overlay .lb-mode-badge[data-mode='daily'] {
  color: var(--rarity-curse, #ff5d8f);
  border-color: color-mix(in srgb, var(--rarity-curse, #ff5d8f) 55%, transparent);
}

#leaderboard-overlay .lb-mode-badge[data-mode='sandbox'] {
  color: var(--accent-2, #36f2b4);
  border-color: color-mix(in srgb, var(--accent-2, #36f2b4) 55%, transparent);
}

#leaderboard-overlay .lb-title-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--title-c, var(--shard)) 55%, var(--hairline));
  background: color-mix(in srgb, var(--title-c, var(--shard)) 14%, var(--surface-sunk));
  font-size: 10.5px;
  font-weight: 800;
  color: var(--title-c, var(--shard));
}

#leaderboard-overlay .lb-title-pill svg {
  width: 11px;
  height: 11px;
}

#leaderboard-overlay .lb-mini-badge {
  padding: 1px 6px;
  border-radius: 2px;
  font-size: 10px;
  font-weight: 800;
}

#leaderboard-overlay .lb-mini-won {
  background: color-mix(in srgb, var(--shard, #ffd166) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--shard, #ffd166) 60%, transparent);
  color: var(--shard, #ffd166);
}

#leaderboard-overlay .lb-row-date {
  margin-left: auto;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  color: var(--muted);
}

#leaderboard-overlay .lb-row-loadout {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

#leaderboard-overlay .lb-meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text);
}

#leaderboard-overlay .lb-meta-tag svg {
  width: 11px;
  height: 11px;
  color: var(--accent);
}

#leaderboard-overlay .lb-meta-tag.is-challenge {
  color: var(--shard, #ffd166);
  border-color: color-mix(in srgb, var(--shard, #ffd166) 45%, transparent);
}

#leaderboard-overlay .lb-meta-tag.is-challenge svg {
  color: var(--shard, #ffd166);
}

#leaderboard-overlay .lb-meta-tag.is-relic {
  color: var(--rarity-abyssal, #ffd166);
  border-color: color-mix(in srgb, var(--rarity-abyssal, #ffd166) 45%, transparent);
}

#leaderboard-overlay .lb-meta-tag.is-relic svg {
  color: var(--rarity-abyssal, #ffd166);
}

#leaderboard-overlay .lb-meta-tag.is-curse {
  color: var(--rarity-curse, #ff4268);
  border-color: color-mix(in srgb, var(--rarity-curse, #ff4268) 50%, transparent);
}

#leaderboard-overlay .lb-meta-tag.is-curse svg {
  color: var(--rarity-curse, #ff4268);
}

#leaderboard-overlay .lb-row-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

#leaderboard-overlay .lb-row-metrics strong {
  color: var(--text);
  font-weight: 700;
  margin-left: 3px;
}

#leaderboard-overlay .lb-row-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

#leaderboard-overlay .lb-mini-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 2px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--chip-c, var(--accent));
  border: 1px solid color-mix(in srgb, var(--chip-c, var(--accent)) 45%, transparent);
  background: var(--surface);
  box-shadow: none;
}

#leaderboard-overlay .lb-mini-chip svg {
  width: 11px;
  height: 11px;
}

#leaderboard-overlay .lb-mini-chip.lb-chip-fusion {
  color: var(--rarity-abyssal, #ffd166);
  border-color: var(--rarity-abyssal, #ffd166);
}

#leaderboard-overlay .lb-empty {
  padding: 36px 18px;
  border-radius: 2px;
  border: 1px dashed var(--hairline);
  background: var(--surface-sunk);
  text-align: center;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

#leaderboard-overlay .lb-empty-icon {
  width: 34px;
  height: 34px;
  color: var(--accent);
}

#leaderboard-overlay .lb-detail {
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  overflow-y: auto;
  max-height: none;
  min-height: 0;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

#leaderboard-overlay .lb-detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--hairline);
}

#leaderboard-overlay .lb-detail-eyebrow-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

#leaderboard-overlay .lb-detail-rank {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
}

#leaderboard-overlay .lb-detail-title {
  margin: 5px 0 0;
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

#leaderboard-overlay .lb-detail-sub-row {
  margin-top: 5px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

#leaderboard-overlay .lb-poster-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  min-height: 32px;
  border-radius: 2px;
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #021316);
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.05em;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: none;
}

#leaderboard-overlay .lb-poster-btn:hover {
  background: var(--accent-bright, var(--accent));
  color: var(--ink-on-accent, #021316);
}

#leaderboard-overlay .lb-loadout-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
}

#leaderboard-overlay .lb-loadout-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

#leaderboard-overlay .lb-loadout-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

#leaderboard-overlay .lb-loadout-icon {
  width: 26px;
  height: 26px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-sunk);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-bright, var(--accent));
  flex-shrink: 0;
}

#leaderboard-overlay .lb-loadout-icon svg {
  width: 14px;
  height: 14px;
}

#leaderboard-overlay .lb-loadout-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

#leaderboard-overlay .lb-loadout-k {
  font-size: 10px;
  font-weight: 700;
  color: var(--muted);
}

#leaderboard-overlay .lb-loadout-v {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#leaderboard-overlay .lb-loadout-code {
  margin-left: 5px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--accent);
}

#leaderboard-overlay .lb-challenge-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 7px;
  border-top: 1px solid var(--hairline);
}

#leaderboard-overlay .lb-challenge-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  font-weight: 800;
  color: var(--shard, #ffd166);
}

#leaderboard-overlay .lb-challenge-head-left {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

#leaderboard-overlay .lb-challenge-head-left svg {
  width: 12px;
  height: 12px;
}

#leaderboard-overlay .lb-challenge-mult {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
}

#leaderboard-overlay .lb-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

#leaderboard-overlay .lb-proto-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--chip-c, var(--accent)) 52%, transparent);
  background: var(--surface-sunk);
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
}

#leaderboard-overlay .lb-proto-chip svg {
  width: 11px;
  height: 11px;
  color: var(--chip-c, var(--accent));
}

#leaderboard-overlay .lb-proto-chip .lb-chip-tier {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 800;
  color: var(--chip-c, var(--accent));
}

#leaderboard-overlay .lb-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

#leaderboard-overlay .lb-kpi-box {
  padding: 8px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-top: 2px solid var(--border);
  background: var(--surface-elevated);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

#leaderboard-overlay .lb-kpi-k {
  font-size: 10.5px;
  color: var(--muted);
}

#leaderboard-overlay .lb-kpi-v {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

#leaderboard-overlay .lb-telemetry-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  padding: 7px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface);
}

#leaderboard-overlay .lb-tel-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 10.5px;
  color: var(--muted);
}

#leaderboard-overlay .lb-tel-cell strong {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--text);
}

#leaderboard-overlay .lb-section-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

#leaderboard-overlay .lb-wall-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--text);
}

#leaderboard-overlay .lb-wall-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

#leaderboard-overlay .lb-wall-title svg {
  width: 13px;
  height: 13px;
  color: var(--accent);
}

#leaderboard-overlay .lb-wall-total {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: var(--accent-bright, var(--accent));
}

#leaderboard-overlay .lb-build-wall {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

#leaderboard-overlay .lb-build-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--badge-c, var(--accent)) 45%, var(--hairline));
  border-left: 2px solid var(--badge-c, var(--accent));
  background: var(--surface-elevated);
  box-shadow: none;
}

#leaderboard-overlay .lb-build-badge.lb-build-fusion {
  border-color: var(--rarity-abyssal, #ffd166);
  border-left: 2px solid var(--rarity-abyssal, #ffd166);
  background: color-mix(in srgb, var(--rarity-abyssal, #ffd166) 10%, var(--surface-elevated));
}

#leaderboard-overlay .lb-build-badge.lb-build-infinite {
  border-color: var(--accent-bright, var(--accent));
  border-left: 2px solid var(--accent-bright, var(--accent));
  background: color-mix(in srgb, var(--accent) 10%, var(--surface-elevated));
}

#leaderboard-overlay .lb-build-glyph {
  width: 24px;
  height: 24px;
  border-radius: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--badge-c, var(--accent));
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  flex-shrink: 0;
}

#leaderboard-overlay .lb-build-glyph svg {
  width: 14px;
  height: 14px;
}

#leaderboard-overlay .lb-build-name {
  font-size: 12px;
  font-weight: 800;
  color: var(--text);
}

#leaderboard-overlay .lb-build-tag {
  font-size: 10px;
  font-weight: 700;
  color: var(--badge-c, var(--muted));
}

#leaderboard-overlay .lb-build-lv {
  padding: 2px 6px;
  border-radius: 2px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--text);
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
}

#leaderboard-overlay .lb-no-build {
  grid-column: 1 / -1;
  padding: 14px;
  border-radius: 2px;
  border: 1px dashed var(--hairline);
  font-size: 12px;
  color: var(--muted);
  text-align: center;
}

@media (max-width: 900px) {
  #leaderboard-overlay .lb-body {
    grid-template-columns: 1fr;
    overflow-y: auto;
    padding: 12px 14px;
  }
  #leaderboard-overlay .lb-list {
    max-height: 230px;
    flex-shrink: 0;
  }
  #leaderboard-overlay .lb-detail {
    overflow: visible;
  }
  #leaderboard-overlay .lb-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  #leaderboard-overlay .lb-telemetry-strip {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  #leaderboard-overlay .lb-loadout-grid,
  #leaderboard-overlay .lb-build-wall {
    grid-template-columns: 1fr;
  }
}
`;

function ensureLeaderboardStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = LEADERBOARD_MODAL_STYLES;
  document.head.appendChild(style);
}

interface ResolvedBuildItem {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly archetype: UpgradeArchetype;
  readonly level: number;
  readonly accentColor: string;
  readonly infinite: boolean;
  readonly isFusion: boolean;
  readonly tag: string;
}

function resolveUpgradeIcon(item: ResolvedBuildItem): IconName {
  if (item.isFusion) return 'fusion';
  if (item.infinite) return 'overclock';
  return ARCHETYPE_ICON_MAP[item.archetype] ?? 'firepower';
}

function resolveEntryMode(entry: LeaderboardRunEntry): GameModeId {
  if (entry.mode) return entry.mode;
  return entry.endless ? 'endless' : 'campaign';
}

function formatModeBadgeText(entry: LeaderboardRunEntry, compact: boolean): string {
  const mode = resolveEntryMode(entry);
  const meta = MODE_BADGE_META[mode];
  if (mode === 'daily' && entry.dailyDateKey) {
    const datePart =
      compact && entry.dailyDateKey.length >= 10
        ? entry.dailyDateKey.slice(5)
        : entry.dailyDateKey;
    return `${meta.label} ${datePart}`;
  }
  return meta.label;
}

function resolveSortedBuild(build: Record<string, number>): ResolvedBuildItem[] {
  const list: ResolvedBuildItem[] = [];
  for (const [rawId, lv] of Object.entries(build)) {
    if (!Number.isFinite(lv) || lv <= 0) continue;
    const def = UPGRADE_MAP[rawId as UpgradeId];
    if (!def) continue;
    list.push({
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      archetype: def.archetype,
      level: Math.floor(lv),
      accentColor: def.accentColor,
      infinite: Boolean(def.infinite),
      isFusion: Boolean(def.isFusion),
      tag: def.tag,
    });
  }
  list.sort((a, b) => {
    if (a.isFusion !== b.isFusion) return a.isFusion ? -1 : 1;
    if (a.infinite !== b.infinite) return a.infinite ? -1 : 1;
    if (b.level !== a.level) return b.level - a.level;
    return a.name.localeCompare(b.name, 'zh-CN');
  });
  return list;
}

function getRarityCssVar(rarity: RelicRarity): string {
  if (rarity === 'abyssal') return 'var(--rarity-abyssal, #ffd166)';
  if (rarity === 'rare') return 'var(--rarity-rare, #c084fc)';
  return 'var(--rarity-common, #b6d8d8)';
}

export class LeaderboardModalController {
  private readonly overlay: HTMLElement;
  private readonly sortTabsEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly detailEl: HTMLElement;

  private sortKey: LeaderboardSortKey = 'wave';
  private entries: LeaderboardRunEntry[] = [];
  private selectedId: string | null = null;
  private onExportPoster: ((entry: LeaderboardRunEntry, rank: number | null) => void) | null = null;

  constructor() {
    ensureLeaderboardStyles();
    this.overlay = document.getElementById('leaderboard-overlay')!;
    this.sortTabsEl = document.getElementById('lb-sort-tabs')!;
    this.listEl = document.getElementById('lb-list')!;
    this.countEl = document.getElementById('lb-count-badge')!;
    this.detailEl = document.getElementById('lb-detail')!;

    this.upgradeStaticChrome();
  }

  private upgradeStaticChrome(): void {
    const panel = this.overlay.querySelector<HTMLElement>('.leaderboard-panel');
    if (panel && panel.parentElement === this.overlay) {
      const frame = document.createElement('div');
      frame.className = 'lb-frame';
      this.overlay.insertBefore(frame, panel);
      frame.appendChild(panel);
    }
    const eyebrow = this.overlay.querySelector<HTMLElement>('.modal-eyebrow');
    if (eyebrow) {
      eyebrow.textContent = '';
      eyebrow.append(createIconElement('trophy'), document.createTextNode('TOP 50 COMBAT ARCHIVE'));
    }
    const closeBtn = this.overlay.querySelector<HTMLButtonElement>('#btn-close-leaderboard');
    if (closeBtn) {
      closeBtn.textContent = '';
      closeBtn.appendChild(createIconElement('close'));
    }
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  open(
    onExportPoster: (entry: LeaderboardRunEntry, rank: number | null) => void,
    focusEntryId?: string | null,
  ): void {
    this.onExportPoster = onExportPoster;
    this.entries = loadLeaderboard();
    if (focusEntryId) {
      this.selectedId = focusEntryId;
    }
    this.render();
    this.overlay.classList.remove('hidden');
  }

  close(): void {
    this.overlay.classList.add('hidden');
  }

  private render(): void {
    const sorted = sortLeaderboardEntries(this.entries, this.sortKey);
    this.countEl.textContent = `${sorted.length} / 50`;

    if (sorted.length > 0 && (!this.selectedId || !sorted.some((e) => e.id === this.selectedId))) {
      this.selectedId = sorted[0].id;
    }

    this.renderSortTabs();
    this.renderList(sorted);
    const selected = sorted.find((e) => e.id === this.selectedId) ?? sorted[0] ?? null;
    this.renderDetail(selected);
  }

  private renderSortTabs(): void {
    this.sortTabsEl.textContent = '';
    for (const tab of SORT_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lb-sort-tab${this.sortKey === tab.key ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.sortKey === tab.key));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        if (this.sortKey === tab.key) return;
        this.sortKey = tab.key;
        this.render();
      });
      this.sortTabsEl.appendChild(btn);
    }
  }

  private buildModeBadge(entry: LeaderboardRunEntry, compact: boolean): HTMLElement {
    const mode = resolveEntryMode(entry);
    const meta = MODE_BADGE_META[mode];
    const badge = document.createElement('span');
    badge.className = 'lb-mode-badge';
    badge.dataset.mode = mode;
    badge.append(
      createIconElement(meta.icon),
      document.createTextNode(formatModeBadgeText(entry, compact)),
    );
    return badge;
  }

  private renderList(sorted: LeaderboardRunEntry[]): void {
    this.listEl.textContent = '';

    if (sorted.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lb-empty';
      empty.appendChild(createIconElement('trophy', 'lb-empty-icon'));
      const title = document.createElement('div');
      title.className = 'lb-empty-title';
      title.textContent = '暂无战绩记录';
      const sub = document.createElement('div');
      sub.className = 'lb-empty-sub';
      sub.textContent = '完成任意突围战局后，战绩与构筑快照将自动收录至荣耀榜。';
      empty.append(title, sub);
      this.listEl.appendChild(empty);
      return;
    }

    sorted.forEach((entry, idx) => {
      const rank = idx + 1;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `lb-row${entry.id === this.selectedId ? ' selected' : ''}${
        rank <= 3 ? ` rank-${rank}` : ''
      }`;

      const rankBadge = document.createElement('span');
      rankBadge.className = 'lb-rank-badge';
      if (rank === 1) {
        rankBadge.append(createIconElement('trophy'), document.createTextNode('01'));
      } else if (rank === 2 || rank === 3) {
        rankBadge.append(createIconElement('medal'), document.createTextNode(`0${rank}`));
      } else {
        rankBadge.textContent = `#${String(rank).padStart(2, '0')}`;
      }

      const main = document.createElement('div');
      main.className = 'lb-row-main';

      // Top line: Wave + Mode badge + Clear badge + Date
      const topLine = document.createElement('div');
      topLine.className = 'lb-row-top';

      const waveText = document.createElement('span');
      waveText.className = 'lb-row-wave';
      waveText.textContent = `第 ${entry.wave} 波`;
      topLine.append(waveText, this.buildModeBadge(entry, true));

      if (entry.won) {
        const badge = document.createElement('span');
        badge.className = 'lb-mini-badge lb-mini-won';
        badge.textContent = entry.endless ? '无尽突破' : '通关';
        topLine.appendChild(badge);
      }

      const extMeta = entry as LeaderboardRunEntry & ExtendedLeaderboardMeta;
      if (typeof extMeta.runTitle === 'string' && extMeta.runTitle.trim().length > 0) {
        const titlePill = document.createElement('span');
        titlePill.className = 'lb-title-pill';
        if (extMeta.runTitleColor) {
          titlePill.style.setProperty('--title-c', extMeta.runTitleColor);
        }
        titlePill.append(
          createIconElement('medal'),
          document.createTextNode(extMeta.runTitle.trim()),
        );
        topLine.appendChild(titlePill);
      }

      const dateEl = document.createElement('span');
      dateEl.className = 'lb-row-date';
      dateEl.textContent = formatRunDateTime(entry.timestamp);
      topLine.appendChild(dateEl);

      // Optional v0.6 Run Metadata Line: Hull / Weapon Mod / Challenges / Relics / Curses
      const hasMetaLine =
        Boolean(entry.hullId) ||
        Boolean(entry.weaponModId) ||
        Boolean(entry.challenges?.length) ||
        Boolean(entry.relicIds?.length) ||
        Boolean(entry.curseIds?.length);

      let loadoutLine: HTMLElement | null = null;
      if (hasMetaLine) {
        loadoutLine = document.createElement('div');
        loadoutLine.className = 'lb-row-loadout';

        if (entry.hullId) {
          const hull = getHullDef(entry.hullId);
          const tag = document.createElement('span');
          tag.className = 'lb-meta-tag';
          const modSuffix = entry.weaponModId ? ` / ${getWeaponModDef(entry.weaponModId).name}` : '';
          tag.append(createIconElement('loadout'), document.createTextNode(`${hull.name}${modSuffix}`));
          loadoutLine.appendChild(tag);
        } else if (entry.weaponModId) {
          const mod = getWeaponModDef(entry.weaponModId);
          const tag = document.createElement('span');
          tag.className = 'lb-meta-tag';
          tag.append(createIconElement('firepower'), document.createTextNode(mod.name));
          loadoutLine.appendChild(tag);
        }

        if (entry.challenges && entry.challenges.length > 0) {
          const mods = computeChallengeModifiers(entry.challenges);
          const tag = document.createElement('span');
          tag.className = 'lb-meta-tag is-challenge';
          tag.append(
            createIconElement('warning'),
            document.createTextNode(`${entry.challenges.length}协议 ×${mods.shardBonusMult.toFixed(2)}`),
          );
          loadoutLine.appendChild(tag);
        }

        if (entry.relicIds && entry.relicIds.length > 0) {
          const tag = document.createElement('span');
          tag.className = 'lb-meta-tag is-relic';
          tag.append(createIconElement('relic'), document.createTextNode(String(entry.relicIds.length)));
          loadoutLine.appendChild(tag);
        }

        if (entry.curseIds && entry.curseIds.length > 0) {
          const tag = document.createElement('span');
          tag.className = 'lb-meta-tag is-curse';
          tag.append(createIconElement('curse'), document.createTextNode(String(entry.curseIds.length)));
          loadoutLine.appendChild(tag);
        }
      }

      // Metrics Line (tabular monospace, zero middle dots)
      const metricsLine = document.createElement('div');
      metricsLine.className = 'lb-row-metrics';
      const metricPairs: readonly [string, string][] = [
        ['击破', formatNumber(entry.kills)],
        ['时长', formatTime(entry.timeSec)],
        ['首领', String(entry.bossesDefeated)],
        ['LV', String(entry.level)],
      ];
      for (const [k, v] of metricPairs) {
        const span = document.createElement('span');
        span.append(document.createTextNode(k));
        const val = document.createElement('strong');
        val.textContent = v;
        span.appendChild(val);
        metricsLine.appendChild(span);
      }

      // Top 3 Build Chips
      const builds = resolveSortedBuild(entry.build).slice(0, 3);
      const chipsWrap = document.createElement('div');
      chipsWrap.className = 'lb-row-chips';
      for (const b of builds) {
        const chip = document.createElement('span');
        chip.className = `lb-mini-chip${b.isFusion ? ' lb-chip-fusion' : ''}`;
        chip.style.setProperty('--chip-c', b.accentColor);
        chip.append(
          createIconElement(resolveUpgradeIcon(b)),
          document.createTextNode(`${b.shortName} ${b.level}`),
        );
        chipsWrap.appendChild(chip);
      }

      main.appendChild(topLine);
      if (loadoutLine) main.appendChild(loadoutLine);
      main.append(metricsLine, chipsWrap);
      row.append(rankBadge, main);
      row.addEventListener('click', () => {
        this.selectedId = entry.id;
        this.render();
      });
      this.listEl.appendChild(row);
    });
  }

  private renderDetail(entry: LeaderboardRunEntry | null): void {
    this.detailEl.textContent = '';

    if (!entry) {
      const placeholder = document.createElement('div');
      placeholder.className = 'lb-detail-empty';
      placeholder.textContent = '选择左侧任意战绩查看该局构筑复盘与战舰面板。';
      this.detailEl.appendChild(placeholder);
      return;
    }

    const overallRank = getLeaderboardRank(this.entries, entry.id);
    const maxMult = Math.max(1, 1 + Math.floor(entry.maxChain / 12));
    const sortedBuilds = resolveSortedBuild(entry.build);

    // 1. Detail Header
    const header = document.createElement('div');
    header.className = 'lb-detail-header';

    const titleGroup = document.createElement('div');
    const eyebrowRow = document.createElement('div');
    eyebrowRow.className = 'lb-detail-eyebrow-row';

    const rankTag = document.createElement('span');
    rankTag.className = 'lb-detail-rank';
    rankTag.textContent = overallRank ? `RANK #${String(overallRank).padStart(2, '0')}` : 'ARCHIVE';
    eyebrowRow.append(rankTag, this.buildModeBadge(entry, false));

    if (entry.won) {
      const wonBadge = document.createElement('span');
      wonBadge.className = 'lb-mini-badge lb-mini-won';
      wonBadge.textContent = entry.endless ? '无尽突破' : '圣渊破晓';
      eyebrowRow.appendChild(wonBadge);
    }

    const detailExtMeta = entry as LeaderboardRunEntry & ExtendedLeaderboardMeta;
    if (typeof detailExtMeta.runTitle === 'string' && detailExtMeta.runTitle.trim().length > 0) {
      const titleBadge = document.createElement('span');
      titleBadge.className = 'lb-title-pill';
      if (detailExtMeta.runTitleColor) {
        titleBadge.style.setProperty('--title-c', detailExtMeta.runTitleColor);
      }
      titleBadge.append(
        createIconElement('medal'),
        document.createTextNode(detailExtMeta.runTitle.trim()),
      );
      eyebrowRow.appendChild(titleBadge);
    }

    const heading = document.createElement('h3');
    heading.className = 'lb-detail-title';
    heading.textContent = `第 ${entry.wave} 波战局复盘`;

    const subRow = document.createElement('div');
    subRow.className = 'lb-detail-sub-row';
    for (const part of [
      formatRunDateTime(entry.timestamp),
      `主题 ${entry.themeName}`,
      `LV ${entry.level}`,
    ]) {
      const sp = document.createElement('span');
      sp.textContent = part;
      subRow.appendChild(sp);
    }

    titleGroup.append(eyebrowRow, heading, subRow);

    const posterBtn = document.createElement('button');
    posterBtn.type = 'button';
    posterBtn.className = 'lb-poster-btn';
    posterBtn.textContent = '保存战绩图';
    posterBtn.setAttribute('data-tip', '导出战报海报|生成 1200×680 光学战报 PNG 图片');
    posterBtn.addEventListener('click', () => {
      this.onExportPoster?.(entry, overallRank);
    });

    header.append(titleGroup, posterBtn);
    this.detailEl.appendChild(header);

    // 2. Loadout & Active Challenge Protocols Card (shown when present)
    const hasLoadout =
      Boolean(entry.hullId) || Boolean(entry.weaponModId) || Boolean(entry.challenges?.length);

    if (hasLoadout) {
      const loadoutCard = document.createElement('div');
      loadoutCard.className = 'lb-loadout-card';

      if (entry.hullId || entry.weaponModId) {
        const loadoutGrid = document.createElement('div');
        loadoutGrid.className = 'lb-loadout-grid';

        if (entry.hullId) {
          const hull = getHullDef(entry.hullId);
          const cell = document.createElement('div');
          cell.className = 'lb-loadout-cell';
          cell.setAttribute('data-tip', `${hull.displayName}|${stripRichMarkup(hull.summary)}`);
          const iconBox = document.createElement('span');
          iconBox.className = 'lb-loadout-icon';
          iconBox.appendChild(createIconElement('loadout'));
          const txt = document.createElement('div');
          txt.className = 'lb-loadout-text';
          const k = document.createElement('span');
          k.className = 'lb-loadout-k';
          k.textContent = '出击战舰';
          const v = document.createElement('div');
          v.className = 'lb-loadout-v';
          v.append(document.createTextNode(hull.name));
          const code = document.createElement('span');
          code.className = 'lb-loadout-code';
          code.textContent = hull.code;
          v.appendChild(code);
          txt.append(k, v);
          cell.append(iconBox, txt);
          loadoutGrid.appendChild(cell);
        }

        if (entry.weaponModId) {
          const mod = getWeaponModDef(entry.weaponModId);
          const cell = document.createElement('div');
          cell.className = 'lb-loadout-cell';
          cell.setAttribute('data-tip', `${mod.name} (${mod.code})|${stripRichMarkup(mod.summary)}`);
          const iconBox = document.createElement('span');
          iconBox.className = 'lb-loadout-icon';
          iconBox.appendChild(createIconElement('firepower'));
          const txt = document.createElement('div');
          txt.className = 'lb-loadout-text';
          const k = document.createElement('span');
          k.className = 'lb-loadout-k';
          k.textContent = '主炮模组';
          const v = document.createElement('div');
          v.className = 'lb-loadout-v';
          v.append(document.createTextNode(mod.name));
          const code = document.createElement('span');
          code.className = 'lb-loadout-code';
          code.textContent = mod.code;
          v.appendChild(code);
          txt.append(k, v);
          cell.append(iconBox, txt);
          loadoutGrid.appendChild(cell);
        }

        loadoutCard.appendChild(loadoutGrid);
      }

      if (entry.challenges && entry.challenges.length > 0) {
        const mods = computeChallengeModifiers(entry.challenges);
        const chRow = document.createElement('div');
        chRow.className = 'lb-challenge-row';

        const chHead = document.createElement('div');
        chHead.className = 'lb-challenge-head';
        const chHeadLeft = document.createElement('span');
        chHeadLeft.className = 'lb-challenge-head-left';
        chHeadLeft.append(
          createIconElement('warning'),
          document.createTextNode(`极限挑战协议 ${entry.challenges.length} 项 (${mods.difficultyTierLabel})`),
        );
        const chMult = document.createElement('span');
        chMult.className = 'lb-challenge-mult';
        chMult.textContent = `潮晶 ×${mods.shardBonusMult.toFixed(2)}`;
        chHead.append(chHeadLeft, chMult);

        const chipList = document.createElement('div');
        chipList.className = 'lb-chip-list';
        for (const chId of entry.challenges) {
          const def = CHALLENGE_PROTOCOL_MAP[chId];
          if (!def) continue;
          const chip = document.createElement('span');
          chip.className = 'lb-proto-chip';
          chip.style.setProperty('--chip-c', def.accentColor);
          chip.setAttribute('data-tip', `${def.name} (${def.badgeText})|${stripRichMarkup(def.summary)}`);
          chip.append(createIconElement('warning'), document.createTextNode(def.name));
          chipList.appendChild(chip);
        }

        chRow.append(chHead, chipList);
        loadoutCard.appendChild(chRow);
      }

      this.detailEl.appendChild(loadoutCard);
    }

    // 3. Four Core KPI Metrics
    const kpiGrid = document.createElement('div');
    kpiGrid.className = 'lb-kpi-grid';
    const kpis = [
      { k: '抵达波次', v: `第 ${entry.wave} 波` },
      { k: '战斗时长', v: formatTime(entry.timeSec) },
      { k: '击破敌潮', v: formatNumber(entry.kills) },
      { k: '首领 / 连锁', v: `${entry.bossesDefeated} / x${maxMult}` },
    ];
    for (const item of kpis) {
      const box = document.createElement('div');
      box.className = 'lb-kpi-box';
      const k = document.createElement('span');
      k.className = 'lb-kpi-k';
      k.textContent = item.k;
      const v = document.createElement('strong');
      v.className = 'lb-kpi-v';
      v.textContent = item.v;
      box.append(k, v);
      kpiGrid.appendChild(box);
    }
    this.detailEl.appendChild(kpiGrid);

    // 4. Final Combat Telemetry Strip
    const telemetry = document.createElement('div');
    telemetry.className = 'lb-telemetry-strip';
    const fs = entry.finalStats;
    const stats = [
      { k: '单发火力', v: String(Math.round(fs.damage)) },
      { k: '主炮射速', v: `${fs.fireRate.toFixed(1)}/s` },
      { k: '暴击率', v: `${Math.round(fs.critPct)}%` },
      { k: '巡航移速', v: String(Math.round(fs.speed)) },
      { k: '生命上限', v: String(Math.round(fs.maxHp)) },
    ];
    for (const st of stats) {
      const cell = document.createElement('div');
      cell.className = 'lb-tel-cell';
      const sk = document.createElement('span');
      sk.textContent = st.k;
      const sv = document.createElement('strong');
      sv.textContent = st.v;
      cell.append(sk, sv);
      telemetry.appendChild(cell);
    }
    this.detailEl.appendChild(telemetry);

    // 5. Prism Relics & Forbidden Curses (shown when acquired in run)
    if (entry.relicIds && entry.relicIds.length > 0) {
      const relicBlock = document.createElement('div');
      relicBlock.className = 'lb-section-block';

      const rHead = document.createElement('div');
      rHead.className = 'lb-wall-header';
      const rTitle = document.createElement('span');
      rTitle.className = 'lb-wall-title';
      rTitle.append(
        createIconElement('relic'),
        document.createTextNode(`棱镜奇物 (${entry.relicIds.length})`),
      );
      rHead.appendChild(rTitle);

      const rList = document.createElement('div');
      rList.className = 'lb-chip-list';
      const sortedRelics = entry.relicIds
        .map((id) => getRelicDef(id))
        .filter((d) => d !== undefined)
        .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);

      for (const relic of sortedRelics) {
        const chip = document.createElement('span');
        chip.className = 'lb-proto-chip';
        chip.style.setProperty('--chip-c', getRarityCssVar(relic.rarity));
        chip.setAttribute(
          'data-tip',
          `${relic.name} (${RELIC_RARITY_LABELS[relic.rarity]})|${stripRichMarkup(relic.summary)}`,
        );
        const tier = document.createElement('span');
        tier.className = 'lb-chip-tier';
        tier.textContent = RARITY_SHORT_LABEL[relic.rarity];
        chip.append(createIconElement('relic'), tier, document.createTextNode(relic.name));
        rList.appendChild(chip);
      }

      relicBlock.append(rHead, rList);
      this.detailEl.appendChild(relicBlock);
    }

    if (entry.curseIds && entry.curseIds.length > 0) {
      const curseBlock = document.createElement('div');
      curseBlock.className = 'lb-section-block';

      const cHead = document.createElement('div');
      cHead.className = 'lb-wall-header';
      const cTitle = document.createElement('span');
      cTitle.className = 'lb-wall-title';
      cTitle.append(
        createIconElement('curse'),
        document.createTextNode(`禁忌契约 (${entry.curseIds.length})`),
      );
      cHead.appendChild(cTitle);

      const cList = document.createElement('div');
      cList.className = 'lb-chip-list';
      for (const curseId of entry.curseIds) {
        const curse = getCurseDef(curseId);
        if (!curse) continue;
        const chip = document.createElement('span');
        chip.className = 'lb-proto-chip';
        chip.style.setProperty('--chip-c', 'var(--rarity-curse, #ff4268)');
        chip.setAttribute(
          'data-tip',
          `${curse.name}|增益：${stripRichMarkup(curse.upsideText)}|代价：${stripRichMarkup(curse.downsideText)}`,
        );
        const tier = document.createElement('span');
        tier.className = 'lb-chip-tier';
        tier.textContent = '契约';
        chip.append(createIconElement('curse'), tier, document.createTextNode(curse.name));
        cList.appendChild(chip);
      }

      curseBlock.append(cHead, cList);
      this.detailEl.appendChild(curseBlock);
    }

    // 6. Full Build Wall
    const buildBlock = document.createElement('div');
    buildBlock.className = 'lb-section-block';

    const wallHeader = document.createElement('div');
    wallHeader.className = 'lb-wall-header';
    const wallTitle = document.createElement('span');
    wallTitle.className = 'lb-wall-title';
    wallTitle.append(
      createIconElement('synergy'),
      document.createTextNode(`构筑协议 (${sortedBuilds.length})`),
    );
    const totalLv = sortedBuilds.reduce((acc, b) => acc + b.level, 0);
    const wallTotal = document.createElement('span');
    wallTotal.className = 'lb-wall-total';
    wallTotal.textContent = `总计 LV ${totalLv}`;
    wallHeader.append(wallTitle, wallTotal);

    const wall = document.createElement('div');
    wall.className = 'lb-build-wall';
    if (sortedBuilds.length === 0) {
      const noBuild = document.createElement('div');
      noBuild.className = 'lb-no-build';
      noBuild.textContent = '本局未装配构筑协议。';
      wall.appendChild(noBuild);
    } else {
      for (const item of sortedBuilds) {
        const pill = document.createElement('div');
        pill.className = `lb-build-badge${
          item.isFusion ? ' lb-build-fusion' : item.infinite ? ' lb-build-infinite' : ''
        }`;
        pill.style.setProperty('--badge-c', item.accentColor);

        const glyph = document.createElement('span');
        glyph.className = 'lb-build-glyph';
        glyph.appendChild(createIconElement(resolveUpgradeIcon(item)));

        const info = document.createElement('div');
        info.className = 'lb-build-info';
        const nm = document.createElement('span');
        nm.className = 'lb-build-name';
        nm.textContent = item.name;
        const tg = document.createElement('span');
        tg.className = 'lb-build-tag';
        tg.textContent = item.isFusion ? '双技融合' : item.infinite ? '无限超频' : item.tag;
        info.append(nm, tg);

        const lv = document.createElement('span');
        lv.className = 'lb-build-lv';
        lv.textContent = `LV ${item.level}`;

        pill.append(glyph, info, lv);
        wall.appendChild(pill);
      }
    }

    buildBlock.append(wallHeader, wall);
    this.detailEl.appendChild(buildBlock);
  }
}
