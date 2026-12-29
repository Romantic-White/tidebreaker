import {
  CURSE_MAP,
  type CurseDef,
  type CurseId,
  FORGE_ACTION_DEFS,
  type ForgeActionDef,
  type ForgeActionId,
  getForgeActionPrice,
  getShopItemPrice,
  isRelicId,
  RELIC_BY_RARITY,
  RELIC_MAP,
  RELIC_RARITY_LABELS,
  type RelicDef,
  type RelicId,
  SHOP_ITEM_MAP,
  type ShopItemDef,
  type ShopItemId,
  type ShopItemKind,
} from '../config/relics.ts';
import {
  FUSION_UPGRADE_DEFS,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  type UpgradeDef,
} from '../config/upgrades.ts';
import { createIconElement, type IconName } from './icons.ts';
import { setRichText, stripRichMarkup } from './richText.ts';

export interface ShopOfferView {
  readonly kind: 'relic' | 'item';
  readonly id: string;
  readonly price: number;
  readonly sold: boolean;
  readonly relicId?: RelicId;
  readonly itemId?: ShopItemId;
}

export interface ShopModalSnapshot {
  readonly wave: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly dust: number;
  readonly forgeDiscountPct: number;
  readonly ownedRelics: readonly RelicId[];
  readonly activeCurses: readonly CurseId[];
  readonly build: Readonly<Record<string, number>>;
  readonly offers: readonly ShopOfferView[];
  readonly curseOffers: readonly CurseId[];
  readonly shopPurchaseCounts: Readonly<Record<string, number>>;
  readonly forgeUseCounts: Readonly<Record<string, number>>;
}

export interface ShopModalCallbacks {
  readonly onBuyRelic: (relicId: RelicId, price: number) => boolean;
  readonly onBuyItem: (itemId: ShopItemId) => boolean;
  readonly onUseForge: (actionId: ForgeActionId) => boolean;
  readonly onAcceptCurse: (curseId: CurseId) => boolean;
  readonly onDepart: () => void;
  readonly onHover?: () => void;
}

type ShopTabId = 'supply' | 'forge' | 'altar';

interface FusionCandidate {
  readonly fusion: UpgradeDef;
  readonly leftName: string;
  readonly rightName: string;
  readonly ownedName: string;
  readonly missingName: string;
  readonly ready: boolean;
}

const STYLE_ID = 'ps-shop-modal-styles';

const SHOP_ITEM_ICONS: Readonly<Record<ShopItemId, IconName>> = {
  repairKit: 'hp',
  phaseCell: 'shield',
  rerollTicket: 'reroll',
  banishTicket: 'banish',
  overdriveCell: 'overdrive',
  xpCore: 'shard',
  relicCrateCommon: 'relic',
  relicCrateRare: 'relic',
  relicCrateAbyssal: 'relic',
};

const SHOP_ITEM_KIND_LABELS: Readonly<Record<ShopItemKind, string>> = {
  supply: '战备补给',
  utility: '战术票券',
  relic: '奇物盲盒',
};

const FORGE_ICONS: Readonly<Record<ForgeActionId, IconName>> = {
  starUp: 'overclock',
  targetedFusion: 'fusion',
  relicReforge: 'forge',
  cursePurge: 'curse',
};

const MODAL_STYLES = `
.sm-overlay {
  position: fixed;
  inset: 0;
  z-index: 43;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.85);
  font-family: inherit;
  color: var(--text);
}

.sm-overlay.hidden {
  display: none !important;
}

.sm-frame {
  width: min(1100px, 100%);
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
  animation: sm-enter 0.2s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes sm-enter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.sm-panel {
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

.sm-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--dust, var(--accent)) 35%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* ==================== Header & Telemetry ==================== */
.sm-header {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 22px 12px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
}

.sm-head-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.sm-brand {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.sm-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
}

.sm-eyebrow svg {
  width: 14px;
  height: 14px;
}

.sm-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sm-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.sm-wave-tag {
  padding: 2px 8px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
}

.sm-telemetry {
  display: flex;
  align-items: stretch;
  gap: 8px;
  flex-wrap: wrap;
}

.sm-stat-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 11px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.15));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
}

.sm-stat-box.sm-stat-dust {
  border-color: color-mix(in srgb, var(--dust, var(--accent)) 52%, var(--hairline));
  border-left: 2px solid var(--dust, var(--accent));
}

.sm-stat-box.sm-stat-hp {
  border-left: 2px solid var(--accent);
}

.sm-stat-box.sm-stat-hp.is-low {
  border-left-color: var(--danger);
}

.sm-stat-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  color: var(--accent);
}

.sm-stat-dust .sm-stat-icon {
  color: var(--dust, var(--accent));
}

.sm-stat-hp.is-low .sm-stat-icon {
  color: var(--danger);
}

.sm-stat-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sm-stat-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--muted);
  line-height: 1;
}

.sm-stat-val-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.sm-stat-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.1;
}

.sm-stat-dust .sm-stat-val {
  color: var(--dust, var(--text));
}

.sm-discount-tag {
  padding: 1px 5px;
  border-radius: 2px;
  background: var(--accent-soft, rgba(32, 227, 208, 0.16));
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.sm-hp-bar {
  width: 72px;
  height: 3px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
  overflow: hidden;
}

.sm-hp-bar-fill {
  height: 100%;
  background: var(--accent);
  transition: width 0.2s ease;
}

.sm-stat-hp.is-low .sm-hp-bar-fill {
  background: var(--danger);
}

/* Inventory Strip (Owned Relics & Active Curses) */
.sm-loadout-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
}

.sm-inventory-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}

.sm-inv-head {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
  margin-right: 2px;
}

.sm-inv-head svg {
  width: 13px;
  height: 13px;
}

.sm-inv-count {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.sm-inv-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--chip-tone, var(--rarity-common));
  background: var(--surface-elevated);
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  cursor: default;
}

.sm-inv-chip[data-tone='common'] {
  --chip-tone: var(--rarity-common);
}

.sm-inv-chip[data-tone='rare'] {
  --chip-tone: var(--rarity-rare);
}

.sm-inv-chip[data-tone='abyssal'] {
  --chip-tone: var(--rarity-abyssal);
}

.sm-inv-chip[data-tone='curse'] {
  --chip-tone: var(--rarity-curse);
  color: var(--rarity-curse);
}

.sm-inv-empty {
  font-size: 11px;
  color: var(--muted);
  opacity: 0.72;
}

/* ==================== Navigation Tabs ==================== */
.sm-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface, rgba(6, 20, 26, 0.96));
}

.sm-tab {
  appearance: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 14px;
  border: none;
  border-right: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  background: transparent;
  color: var(--muted);
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.sm-tab:last-child {
  border-right: none;
}

.sm-tab svg {
  width: 16px;
  height: 16px;
}

.sm-tab-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  opacity: 0.72;
}

.sm-tab-badge {
  padding: 1px 6px;
  border-radius: 2px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted);
}

.sm-tab:hover {
  background: var(--surface-elevated);
  color: var(--text);
}

.sm-tab.active {
  background: var(--surface-elevated);
  color: var(--text);
}

.sm-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent-bright, var(--accent));
}

.sm-tab.active .sm-tab-badge {
  border-color: var(--accent);
  color: var(--accent-bright, var(--accent));
}

.sm-tab[data-tab='altar'].active::after {
  background: var(--rarity-curse, var(--danger));
}

.sm-tab[data-tab='altar'].active .sm-tab-badge {
  border-color: var(--rarity-curse, var(--danger));
  color: var(--rarity-curse, var(--danger));
}

.sm-tab-alert {
  width: 6px;
  height: 6px;
  background: var(--shard, var(--accent-bright));
  transform: rotate(45deg);
}

.sm-tab[data-tab='altar'] .sm-tab-alert {
  background: var(--rarity-curse, var(--danger));
}

/* ==================== Scrollable Body ==================== */
.sm-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 18px 22px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.sm-body::-webkit-scrollbar {
  width: 6px;
}

.sm-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

.sm-pane {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sm-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
}

.sm-section-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--text);
}

.sm-section-title svg {
  width: 15px;
  height: 15px;
  color: var(--accent);
}

.sm-section-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  color: var(--muted);
  letter-spacing: 0.1em;
}

/* Supply Grid */
.sm-relic-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
}

.sm-item-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sm-offer-card {
  --card-tone: var(--accent);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--card-tone);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  clip-path: polygon(0 0, calc(100% - 11px) 0, 100% 11px, 100% 100%, 0 100%);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.sm-offer-card[data-tone='common'] {
  --card-tone: var(--rarity-common);
}

.sm-offer-card[data-tone='rare'] {
  --card-tone: var(--rarity-rare);
}

.sm-offer-card[data-tone='abyssal'] {
  --card-tone: var(--rarity-abyssal);
}

.sm-offer-card[data-tone='supply'] {
  --card-tone: var(--accent);
}

.sm-offer-card[data-tone='utility'] {
  --card-tone: var(--dust, var(--accent-bright));
}

.sm-offer-card[data-tone='relic'] {
  --card-tone: var(--rarity-rare);
}

.sm-offer-card:not(.is-sold):hover {
  border-color: var(--card-tone);
}

.sm-offer-card.is-sold {
  opacity: 0.52;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.85));
}

.sm-offer-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.sm-offer-id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sm-icon-slot {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--card-tone) 44%, var(--hairline));
  background: color-mix(in srgb, var(--card-tone) 12%, var(--surface-sunk));
  color: var(--card-tone);
}

.sm-icon-slot svg {
  width: 18px;
  height: 18px;
}

.sm-offer-titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sm-offer-name {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.25;
}

.sm-offer-sub {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--card-tone);
}

.sm-offer-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--muted);
  flex: 1;
}

.sm-offer-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 9px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
}

.sm-price-wrap {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}

.sm-price {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14.5px;
  font-weight: 800;
  color: var(--dust, var(--accent-bright));
}

.sm-price svg {
  width: 14px;
  height: 14px;
}

.sm-price.is-short {
  color: var(--danger);
}

.sm-price-orig {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
  text-decoration: line-through;
  opacity: 0.72;
}

.sm-action-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 5px 13px;
  border-radius: 2px;
  border: 1px solid var(--card-tone, var(--accent));
  background: color-mix(in srgb, var(--card-tone, var(--accent)) 14%, var(--surface-sunk));
  color: var(--text);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  cursor: pointer;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}

.sm-action-btn:hover:not(:disabled),
.sm-action-btn:focus-visible:not(:disabled) {
  outline: none;
  background: var(--card-tone, var(--accent));
  color: var(--ink-on-accent, #041016);
}

.sm-action-btn:disabled {
  border-color: var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
  cursor: not-allowed;
  opacity: 0.7;
}

/* ==================== Forge Grid ==================== */
.sm-forge-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.sm-forge-card {
  --card-tone: var(--accent);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--card-tone);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%);
}

.sm-forge-card[data-action='starUp'] {
  --card-tone: var(--accent);
}

.sm-forge-card[data-action='targetedFusion'] {
  --card-tone: var(--shard, var(--rarity-abyssal));
}

.sm-forge-card[data-action='relicReforge'] {
  --card-tone: var(--rarity-rare);
}

.sm-forge-card[data-action='cursePurge'] {
  --card-tone: var(--rarity-curse, var(--danger));
}

.sm-forge-card.is-locked {
  opacity: 0.62;
}

.sm-forge-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.sm-meta-pill {
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
}

.sm-meta-pill.is-highlight {
  border-color: color-mix(in srgb, var(--card-tone) 55%, transparent);
  color: var(--card-tone);
}

/* Fusion Pair Highlight Callouts inside Forge */
.sm-fusion-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.sm-fusion-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  line-height: 1.35;
}

.sm-fusion-pair {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  min-width: 0;
}

.sm-fusion-status {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 2px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.sm-fusion-status.is-ready {
  background: var(--shard, var(--accent));
  color: var(--ink-on-accent, #041016);
}

.sm-fusion-status.is-half {
  border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent);
  color: var(--accent-bright, var(--accent));
}

.sm-fusion-part {
  color: var(--text);
  font-weight: 700;
}

.sm-fusion-part.is-missing {
  color: var(--shard, var(--accent-2));
  border-bottom: 1px dashed var(--shard, var(--accent-2));
}

.sm-fusion-plus,
.sm-fusion-arrow {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  color: var(--muted);
}

.sm-fusion-target {
  flex-shrink: 0;
  font-weight: 800;
  color: var(--shard, var(--rarity-abyssal));
}

.sm-preview-chips {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.sm-preview-chip {
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  color: var(--text);
}

.sm-preview-chip.is-curse {
  border-color: color-mix(in srgb, var(--rarity-curse) 48%, transparent);
  color: var(--rarity-curse);
}

/* ==================== Altar (Forbidden Curses) ==================== */
.sm-altar-notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 45%, var(--hairline));
  border-left: 3px solid var(--rarity-curse, var(--danger));
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 8%, var(--surface-sunk));
  font-size: 12.5px;
  color: var(--text);
}

.sm-altar-notice svg {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  color: var(--rarity-curse, var(--danger));
}

.sm-curse-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.sm-curse-grid[data-count='1'] {
  grid-template-columns: minmax(320px, 640px);
  justify-content: center;
}

.sm-curse-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 40%, var(--hairline));
  border-top: 2px solid var(--rarity-curse, var(--danger));
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%);
}

.sm-curse-card.is-signed {
  border-color: var(--hairline);
  opacity: 0.72;
}

.sm-curse-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sm-curse-id {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sm-curse-icon {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 55%, transparent);
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 12%, var(--surface-sunk));
  color: var(--rarity-curse, var(--danger));
}

.sm-curse-icon svg {
  width: 18px;
  height: 18px;
}

.sm-curse-name {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--text);
}

.sm-curse-en {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.sm-curse-state {
  padding: 3px 8px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 45%, transparent);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--rarity-curse, var(--danger));
}

.sm-curse-matrix {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.sm-curse-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 11px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.sm-curse-col.is-upside {
  border-left: 2px solid var(--accent-bright, var(--accent));
}

.sm-curse-col.is-downside {
  border-left: 2px solid var(--rarity-curse, var(--danger));
}

.sm-curse-col-label {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
}

.sm-curse-col.is-upside .sm-curse-col-label {
  color: var(--accent-bright, var(--accent));
}

.sm-curse-col.is-downside .sm-curse-col-label {
  color: var(--rarity-curse, var(--danger));
}

.sm-curse-col-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text);
}

.sm-curse-flavor {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--muted);
}

.sm-curse-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--hairline);
}

.sm-curse-confirm-note {
  margin-right: auto;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--rarity-curse, var(--danger));
}

.sm-curse-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border-radius: 2px;
  border: 1px solid var(--rarity-curse, var(--danger));
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 14%, var(--surface-sunk));
  color: var(--text);
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  cursor: pointer;
  clip-path: polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px);
  transition: background-color 0.14s ease, color 0.14s ease;
}

.sm-curse-btn svg {
  width: 14px;
  height: 14px;
}

.sm-curse-btn:hover:not(:disabled) {
  background: var(--rarity-curse, var(--danger));
  color: var(--ink-on-accent, #120408);
}

.sm-curse-btn.is-confirm {
  background: var(--rarity-curse, var(--danger));
  color: var(--ink-on-accent, #120408);
}

.sm-curse-btn.is-cancel {
  border-color: var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
}

.sm-curse-btn.is-cancel:hover {
  border-color: var(--border);
  background: var(--surface-elevated);
  color: var(--text);
}

.sm-curse-btn:disabled {
  border-color: var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
  cursor: not-allowed;
}

.sm-empty {
  padding: 28px 16px;
  text-align: center;
  border: 1px solid var(--hairline);
  border-radius: 2px;
  background: var(--surface-sunk);
  color: var(--muted);
  font-size: 13px;
}

/* ==================== Footer ==================== */
.sm-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 22px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
}

.sm-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--muted);
  min-width: 0;
}

.sm-status[data-tone='ok'] {
  color: var(--accent-bright, var(--accent));
}

.sm-status[data-tone='warn'] {
  color: var(--danger);
}

.sm-status-dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  background: currentColor;
  transform: rotate(45deg);
}

.sm-depart-btn {
  appearance: none;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 42px;
  padding: 8px 24px;
  border-radius: 2px;
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #031216);
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.08em;
  cursor: pointer;
  clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
  transition: background-color 0.15s ease, transform 0.12s ease;
}

.sm-depart-btn svg {
  width: 16px;
  height: 16px;
}

.sm-depart-en {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  opacity: 0.8;
}

.sm-depart-btn:hover,
.sm-depart-btn:focus-visible {
  outline: none;
  background: var(--accent-bright, var(--accent));
  transform: translateY(-1px);
}

/* Theme-harmonized inline rich text inside ShopModal */
.sm-overlay .kw {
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

.sm-overlay .kw-shard,
.sm-overlay .kw-crit,
.sm-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.sm-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.sm-overlay .kw-relic,
.sm-overlay .kw-void,
.sm-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.sm-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.sm-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--text);
}

@media (max-width: 860px) {
  .sm-header {
    padding: 12px 14px 10px;
  }
  .sm-body {
    padding: 14px;
  }
  .sm-item-grid,
  .sm-forge-grid,
  .sm-curse-grid,
  .sm-curse-grid[data-count='1'] {
    grid-template-columns: 1fr;
  }
  .sm-curse-matrix {
    grid-template-columns: 1fr;
  }
  .sm-tab-code {
    display: none;
  }
  .sm-footer {
    padding: 11px 14px;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  .sm-depart-btn {
    width: 100%;
  }
}

@media (max-height: 540px) {
  .sm-overlay {
    padding: 8px 12px;
  }
  .sm-frame {
    max-height: calc(100dvh - 16px);
  }
  .sm-panel {
    max-height: calc(100dvh - 18px);
  }
  .sm-header {
    padding: 10px 14px 8px;
    gap: 8px;
  }
  .sm-title {
    font-size: 16px;
  }
  .sm-loadout-strip {
    display: none;
  }
  .sm-tab {
    min-height: 36px;
    padding: 6px 10px;
    font-size: 12.5px;
  }
  .sm-body {
    padding: 10px 14px;
  }
  .sm-footer {
    padding: 8px 14px;
    flex-direction: row;
    align-items: center;
  }
  .sm-depart-btn {
    width: auto;
    min-height: 36px;
    padding: 6px 16px;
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

function resolveRelicId(offer: ShopOfferView): RelicId | null {
  if (offer.relicId && RELIC_MAP[offer.relicId]) return offer.relicId;
  if (isRelicId(offer.id)) return offer.id;
  return null;
}

function resolveItemId(offer: ShopOfferView): ShopItemId | null {
  if (offer.itemId && SHOP_ITEM_MAP[offer.itemId]) return offer.itemId;
  if (offer.id in SHOP_ITEM_MAP) return offer.id as ShopItemId;
  return null;
}

function collectFusionCandidates(build: Readonly<Record<string, number>>): FusionCandidate[] {
  const readyList: FusionCandidate[] = [];
  const halfList: FusionCandidate[] = [];

  for (let i = 0; i < FUSION_UPGRADE_DEFS.length; i++) {
    const f = FUSION_UPGRADE_DEFS[i];
    if (!f.fusionPair || (build[f.id] ?? 0) > 0) continue;
    const [a, b] = f.fusionPair;
    const hasA = (build[a] ?? 0) >= 1;
    const hasB = (build[b] ?? 0) >= 1;
    const nameA = UPGRADE_MAP[a].shortName;
    const nameB = UPGRADE_MAP[b].shortName;

    if (hasA && hasB) {
      readyList.push({
        fusion: f,
        leftName: nameA,
        rightName: nameB,
        ownedName: nameA,
        missingName: '',
        ready: true,
      });
    } else if (hasA || hasB) {
      halfList.push({
        fusion: f,
        leftName: nameA,
        rightName: nameB,
        ownedName: hasA ? nameA : nameB,
        missingName: hasA ? nameB : nameA,
        ready: false,
      });
    }
  }

  return [...readyList, ...halfList];
}

function collectStarUpEligible(build: Readonly<Record<string, number>>): UpgradeDef[] {
  const list: UpgradeDef[] = [];
  for (let i = 0; i < UPGRADE_DEFS.length; i++) {
    const def = UPGRADE_DEFS[i];
    if (def.isFusion) continue;
    const lv = build[def.id] ?? 0;
    if (lv >= 1 && lv < def.maxLevel) {
      list.push(def);
    }
  }
  return list;
}

export class ShopModal {
  private readonly callbacks: ShopModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly waveTagEl: HTMLElement;
  private readonly hpBoxEl: HTMLElement;
  private readonly hpValEl: HTMLElement;
  private readonly hpFillEl: HTMLElement;
  private readonly dustValEl: HTMLElement;
  private readonly discountTagEl: HTMLElement;
  private readonly loadoutStripEl: HTMLElement;
  private readonly tabBtns = new Map<ShopTabId, HTMLButtonElement>();
  private readonly tabBadges = new Map<ShopTabId, HTMLElement>();
  private readonly tabAlerts = new Map<ShopTabId, HTMLElement>();
  private readonly bodyEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly statusTextEl: HTMLElement;

  private openState = false;
  private activeTab: ShopTabId = 'supply';
  private snapshot: ShopModalSnapshot | null = null;
  private armedCurseId: CurseId | null = null;

  constructor(callbacks: ShopModalCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'sm-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'sm-modal-title');

    const frame = document.createElement('div');
    frame.className = 'sm-frame';

    const panel = document.createElement('div');
    panel.className = 'sm-panel';

    // ==================== Header ====================
    const header = document.createElement('header');
    header.className = 'sm-header';

    const headTop = document.createElement('div');
    headTop.className = 'sm-head-top';

    const brand = document.createElement('div');
    brand.className = 'sm-brand';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'sm-eyebrow';
    eyebrow.appendChild(createIconElement('starport'));
    const eyebrowLabel = document.createElement('span');
    eyebrowLabel.textContent = 'ASTRAL RELAY // PRISM FORGE STATION';
    eyebrow.appendChild(eyebrowLabel);

    const titleRow = document.createElement('div');
    titleRow.className = 'sm-title-row';

    const title = document.createElement('h2');
    title.id = 'sm-modal-title';
    title.className = 'sm-title';
    title.textContent = '棱镜折跃补给站';

    this.waveTagEl = document.createElement('span');
    this.waveTagEl.className = 'sm-wave-tag';
    this.waveTagEl.textContent = 'WAVE 01';

    titleRow.append(title, this.waveTagEl);
    brand.append(eyebrow, titleRow);

    // Live Telemetry (HP + Stardust)
    const telemetry = document.createElement('div');
    telemetry.className = 'sm-telemetry';

    this.hpBoxEl = document.createElement('div');
    this.hpBoxEl.className = 'sm-stat-box sm-stat-hp';
    this.hpBoxEl.appendChild(createIconElement('hp', 'sm-stat-icon'));

    const hpContent = document.createElement('div');
    hpContent.className = 'sm-stat-content';
    const hpLabel = document.createElement('span');
    hpLabel.className = 'sm-stat-label';
    hpLabel.textContent = '舰体耐久';
    this.hpValEl = document.createElement('span');
    this.hpValEl.className = 'sm-stat-val';
    this.hpValEl.textContent = '100 / 100';
    const hpBar = document.createElement('div');
    hpBar.className = 'sm-hp-bar';
    this.hpFillEl = document.createElement('div');
    this.hpFillEl.className = 'sm-hp-bar-fill';
    hpBar.appendChild(this.hpFillEl);
    hpContent.append(hpLabel, this.hpValEl, hpBar);
    this.hpBoxEl.appendChild(hpContent);

    const dustBox = document.createElement('div');
    dustBox.className = 'sm-stat-box sm-stat-dust';
    dustBox.appendChild(createIconElement('dust', 'sm-stat-icon'));

    const dustContent = document.createElement('div');
    dustContent.className = 'sm-stat-content';
    const dustLabel = document.createElement('span');
    dustLabel.className = 'sm-stat-label';
    dustLabel.textContent = '星尘碎屑';
    const dustValRow = document.createElement('div');
    dustValRow.className = 'sm-stat-val-row';
    this.dustValEl = document.createElement('span');
    this.dustValEl.className = 'sm-stat-val';
    this.dustValEl.textContent = '0';
    this.discountTagEl = document.createElement('span');
    this.discountTagEl.className = 'sm-discount-tag hidden';
    dustValRow.append(this.dustValEl, this.discountTagEl);
    dustContent.append(dustLabel, dustValRow);
    dustBox.appendChild(dustContent);

    telemetry.append(this.hpBoxEl, dustBox);
    headTop.append(brand, telemetry);

    this.loadoutStripEl = document.createElement('div');
    this.loadoutStripEl.className = 'sm-loadout-strip';

    header.append(headTop, this.loadoutStripEl);

    // ==================== 3 Functional Tabs ====================
    const tabsBar = document.createElement('nav');
    tabsBar.className = 'sm-tabs';
    tabsBar.setAttribute('role', 'tablist');
    tabsBar.setAttribute('aria-label', '补给站分区');

    const tabSpecs: readonly {
      readonly id: ShopTabId;
      readonly label: string;
      readonly code: string;
      readonly icon: IconName;
    }[] = [
      { id: 'supply', label: '补给货架', code: 'SUPPLY', icon: 'relic' },
      { id: 'forge', label: '棱镜熔炉', code: 'FORGE', icon: 'forge' },
      { id: 'altar', label: '禁忌祭坛', code: 'ALTAR', icon: 'curse' },
    ];

    for (const spec of tabSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sm-tab';
      btn.dataset.tab = spec.id;
      btn.setAttribute('role', 'tab');

      btn.appendChild(createIconElement(spec.icon));
      const labelEl = document.createElement('span');
      labelEl.textContent = spec.label;
      const codeEl = document.createElement('span');
      codeEl.className = 'sm-tab-code';
      codeEl.textContent = spec.code;
      const badgeEl = document.createElement('span');
      badgeEl.className = 'sm-tab-badge';
      badgeEl.textContent = '0';
      const alertEl = document.createElement('span');
      alertEl.className = 'sm-tab-alert hidden';

      btn.append(labelEl, codeEl, badgeEl, alertEl);
      btn.addEventListener('click', () => {
        if (this.activeTab === spec.id) return;
        this.activeTab = spec.id;
        this.armedCurseId = null;
        this.renderBody();
        this.syncTabButtons();
        this.bodyEl.scrollTop = 0;
      });
      btn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

      this.tabBtns.set(spec.id, btn);
      this.tabBadges.set(spec.id, badgeEl);
      this.tabAlerts.set(spec.id, alertEl);
      tabsBar.appendChild(btn);
    }

    // ==================== Scrollable Body ====================
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'sm-body';

    // ==================== Footer ====================
    const footer = document.createElement('footer');
    footer.className = 'sm-footer';

    this.statusEl = document.createElement('div');
    this.statusEl.className = 'sm-status';
    this.statusEl.setAttribute('role', 'status');
    const statusDot = document.createElement('span');
    statusDot.className = 'sm-status-dot';
    this.statusTextEl = document.createElement('span');
    this.statusTextEl.textContent = '补给通道已接通，完成整备后即可跃迁';
    this.statusEl.append(statusDot, this.statusTextEl);

    const departBtn = document.createElement('button');
    departBtn.type = 'button';
    departBtn.className = 'sm-depart-btn';
    departBtn.appendChild(createIconElement('play'));
    const departLabel = document.createElement('span');
    departLabel.textContent = '跃迁下一波';
    const departEn = document.createElement('span');
    departEn.className = 'sm-depart-en';
    departEn.textContent = 'DEPART';
    departBtn.append(departLabel, departEn);
    departBtn.addEventListener('click', () => this.triggerDepart());
    departBtn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    footer.append(this.statusEl, departBtn);

    panel.append(header, tabsBar, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(snapshot: ShopModalSnapshot): void {
    this.snapshot = snapshot;
    this.activeTab = 'supply';
    this.armedCurseId = null;
    this.setStatus('补给通道已接通，完成整备后即可跃迁', 'neutral');
    this.renderAll();
    this.bodyEl.scrollTop = 0;
    this.openState = true;
    this.overlay.classList.remove('hidden');
  }

  update(snapshot: ShopModalSnapshot): void {
    this.snapshot = snapshot;
    if (this.armedCurseId && snapshot.activeCurses.includes(this.armedCurseId)) {
      this.armedCurseId = null;
    }
    this.renderAll();
  }

  close(): void {
    this.openState = false;
    this.armedCurseId = null;
    this.overlay.classList.add('hidden');
  }

  isOpen(): boolean {
    return this.openState;
  }

  dispose(): void {
    this.close();
    this.snapshot = null;
    this.overlay.remove();
  }

  private triggerDepart(): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onDepart();
  }

  private setStatus(message: string, tone: 'neutral' | 'ok' | 'warn'): void {
    this.statusEl.dataset.tone = tone;
    this.statusTextEl.textContent = message;
  }

  private renderAll(): void {
    if (!this.snapshot) return;
    this.renderHeader(this.snapshot);
    this.syncTabButtons();
    this.renderBody();
  }

  private renderHeader(snap: ShopModalSnapshot): void {
    const waveStr = String(Math.max(1, Math.floor(snap.wave))).padStart(2, '0');
    this.waveTagEl.textContent = `WAVE ${waveStr}`;

    const maxHp = Math.max(1, Math.round(snap.maxHp));
    const curHp = Math.max(0, Math.round(snap.hp));
    const hpRatio = Math.max(0, Math.min(1, curHp / maxHp));
    this.hpValEl.textContent = `${formatInt(curHp)} / ${formatInt(maxHp)}`;
    this.hpFillEl.style.width = `${(hpRatio * 100).toFixed(1)}%`;
    this.hpBoxEl.classList.toggle('is-low', hpRatio <= 0.35);

    this.dustValEl.textContent = formatInt(snap.dust);
    const discPct = Math.round(Math.max(0, Math.min(0.45, snap.forgeDiscountPct)) * 100);
    if (discPct > 0) {
      this.discountTagEl.textContent = `星港折 -${discPct}%`;
      this.discountTagEl.classList.remove('hidden');
    } else {
      this.discountTagEl.classList.add('hidden');
    }

    // Owned Relics & Active Curses Strip
    this.loadoutStripEl.textContent = '';

    const relicGroup = document.createElement('div');
    relicGroup.className = 'sm-inventory-group';

    const relicHead = document.createElement('span');
    relicHead.className = 'sm-inv-head';
    relicHead.appendChild(createIconElement('relic'));
    const relicLabel = document.createElement('span');
    relicLabel.textContent = '已持奇物';
    const relicCount = document.createElement('span');
    relicCount.className = 'sm-inv-count';
    relicCount.textContent = String(snap.ownedRelics.length);
    relicHead.append(relicLabel, relicCount);
    relicGroup.appendChild(relicHead);

    if (snap.ownedRelics.length === 0) {
      const none = document.createElement('span');
      none.className = 'sm-inv-empty';
      none.textContent = '暂无';
      relicGroup.appendChild(none);
    } else {
      const limit = 7;
      for (let i = 0; i < Math.min(snap.ownedRelics.length, limit); i++) {
        const def = RELIC_MAP[snap.ownedRelics[i]];
        if (!def) continue;
        const chip = document.createElement('span');
        chip.className = 'sm-inv-chip';
        chip.dataset.tone = def.rarity;
        chip.textContent = def.name;
        chip.setAttribute('data-tip', `${def.name}\n${def.summary}`);
        relicGroup.appendChild(chip);
      }
      if (snap.ownedRelics.length > limit) {
        const more = document.createElement('span');
        more.className = 'sm-inv-chip';
        more.dataset.tone = 'common';
        more.textContent = `+${snap.ownedRelics.length - limit}`;
        relicGroup.appendChild(more);
      }
    }

    const curseGroup = document.createElement('div');
    curseGroup.className = 'sm-inventory-group';

    const curseHead = document.createElement('span');
    curseHead.className = 'sm-inv-head';
    curseHead.appendChild(createIconElement('curse'));
    const curseLabel = document.createElement('span');
    curseLabel.textContent = '禁忌契约';
    const curseCount = document.createElement('span');
    curseCount.className = 'sm-inv-count';
    curseCount.textContent = String(snap.activeCurses.length);
    curseHead.append(curseLabel, curseCount);
    curseGroup.appendChild(curseHead);

    if (snap.activeCurses.length === 0) {
      const none = document.createElement('span');
      none.className = 'sm-inv-empty';
      none.textContent = '无';
      curseGroup.appendChild(none);
    } else {
      for (let i = 0; i < snap.activeCurses.length; i++) {
        const cdef = CURSE_MAP[snap.activeCurses[i]];
        if (!cdef) continue;
        const chip = document.createElement('span');
        chip.className = 'sm-inv-chip';
        chip.dataset.tone = 'curse';
        chip.textContent = cdef.name;
        chip.setAttribute(
          'data-tip',
          `${cdef.name}\n收益：${cdef.upsideText}\n代价：${cdef.downsideText}`,
        );
        curseGroup.appendChild(chip);
      }
    }

    this.loadoutStripEl.append(relicGroup, curseGroup);

    // Update Tab Badges & Alerts
    const availableSupply = snap.offers.filter((o) => !o.sold).length;
    const supplyBadge = this.tabBadges.get('supply');
    if (supplyBadge) supplyBadge.textContent = String(availableSupply);

    const fusionCandidates = collectFusionCandidates(snap.build);
    const forgeActionable = this.countActionableForge(snap, fusionCandidates);
    const forgeBadge = this.tabBadges.get('forge');
    if (forgeBadge) forgeBadge.textContent = String(forgeActionable);
    const forgeAlert = this.tabAlerts.get('forge');
    if (forgeAlert) {
      forgeAlert.classList.toggle('hidden', !fusionCandidates.some((c) => c.ready));
    }

    const availableCurses = snap.curseOffers.filter(
      (id) => !snap.activeCurses.includes(id),
    ).length;
    const altarBadge = this.tabBadges.get('altar');
    if (altarBadge) altarBadge.textContent = String(availableCurses);
    const altarAlert = this.tabAlerts.get('altar');
    if (altarAlert) {
      altarAlert.classList.toggle('hidden', availableCurses === 0);
    }
  }

  private countActionableForge(
    snap: ShopModalSnapshot,
    fusions: readonly FusionCandidate[],
  ): number {
    let count = 0;
    const starEligible = collectStarUpEligible(snap.build);
    const ownedSet = new Set<RelicId>(snap.ownedRelics);
    const commonOwned = snap.ownedRelics.filter((id) => RELIC_MAP[id]?.rarity === 'common');
    const remainingRare = RELIC_BY_RARITY.rare.filter((r) => !ownedSet.has(r.id));

    for (const def of FORGE_ACTION_DEFS) {
      if (snap.wave < def.minWave) continue;
      const price = getForgeActionPrice(
        def.id,
        snap.wave,
        snap.forgeUseCounts[def.id] ?? 0,
        snap.forgeDiscountPct,
      );
      if (snap.dust < price) continue;
      if (def.id === 'starUp' && starEligible.length > 0) count++;
      else if (def.id === 'targetedFusion' && fusions.length > 0) count++;
      else if (def.id === 'relicReforge' && commonOwned.length > 0 && remainingRare.length > 0) {
        count++;
      } else if (def.id === 'cursePurge' && snap.activeCurses.length > 0) count++;
    }
    return count;
  }

  private syncTabButtons(): void {
    for (const [id, btn] of this.tabBtns.entries()) {
      const active = id === this.activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  private renderBody(): void {
    const prevScroll = this.bodyEl.scrollTop;
    this.bodyEl.textContent = '';
    if (!this.snapshot) return;

    if (this.activeTab === 'supply') {
      this.bodyEl.appendChild(this.buildSupplyPane(this.snapshot));
    } else if (this.activeTab === 'forge') {
      this.bodyEl.appendChild(this.buildForgePane(this.snapshot));
    } else {
      this.bodyEl.appendChild(this.buildAltarPane(this.snapshot));
    }
    this.bodyEl.scrollTop = prevScroll;
  }

  /* ==================== Pane 1: SUPPLY ==================== */
  private buildSupplyPane(snap: ShopModalSnapshot): HTMLElement {
    const pane = document.createElement('div');
    pane.className = 'sm-pane';

    const relicOffers = snap.offers.filter((o) => o.kind === 'relic');
    const itemOffers = snap.offers.filter((o) => o.kind === 'item');
    const ownedRelicSet = new Set<RelicId>(snap.ownedRelics);

    // Sub-section A: Featured Relic Counter
    const relicSec = document.createElement('section');
    const relicHead = this.createSectionHeader(
      '奇物专柜',
      'relic',
      `STOCK ${relicOffers.filter((o) => !o.sold).length} / ${relicOffers.length}`,
    );
    relicSec.appendChild(relicHead);

    if (relicOffers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sm-empty';
      empty.textContent = '本波次无在售棱镜奇物。';
      relicSec.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'sm-relic-grid';
      for (let i = 0; i < relicOffers.length; i++) {
        const offer = relicOffers[i];
        const relicId = resolveRelicId(offer);
        if (!relicId) continue;
        const def = RELIC_MAP[relicId];
        grid.appendChild(this.buildRelicOfferCard(offer, def, snap, ownedRelicSet.has(relicId)));
      }
      relicSec.appendChild(grid);
    }
    pane.appendChild(relicSec);

    // Sub-section B: Tactical Supplies & Utility Tickets
    const itemSec = document.createElement('section');
    const itemHead = this.createSectionHeader(
      '战备补给与战术票券',
      'beacon',
      `ITEMS ${itemOffers.filter((o) => !o.sold).length} / ${itemOffers.length}`,
    );
    itemSec.appendChild(itemHead);

    if (itemOffers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sm-empty';
      empty.textContent = '本波次补给货架已清空。';
      itemSec.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'sm-item-grid';
      for (let i = 0; i < itemOffers.length; i++) {
        const offer = itemOffers[i];
        const itemId = resolveItemId(offer);
        if (!itemId) continue;
        const def = SHOP_ITEM_MAP[itemId];
        grid.appendChild(this.buildItemOfferCard(offer, def, snap));
      }
      itemSec.appendChild(grid);
    }
    pane.appendChild(itemSec);

    return pane;
  }

  private buildRelicOfferCard(
    offer: ShopOfferView,
    def: RelicDef,
    snap: ShopModalSnapshot,
    alreadyOwned: boolean,
  ): HTMLElement {
    const card = document.createElement('article');
    card.className = 'sm-offer-card';
    card.dataset.tone = def.rarity;
    const closed = offer.sold || alreadyOwned;
    if (closed) card.classList.add('is-sold');
    card.setAttribute(
      'data-tip',
      `${def.name}\n${def.effectLines.join('\n')}\n${def.flavor}`,
    );

    const top = document.createElement('div');
    top.className = 'sm-offer-top';

    const idWrap = document.createElement('div');
    idWrap.className = 'sm-offer-id';

    const iconSlot = document.createElement('span');
    iconSlot.className = 'sm-icon-slot';
    iconSlot.appendChild(createIconElement('relic'));

    const titles = document.createElement('div');
    titles.className = 'sm-offer-titles';
    const nameEl = document.createElement('span');
    nameEl.className = 'sm-offer-name';
    nameEl.textContent = def.name;
    const subEl = document.createElement('span');
    subEl.className = 'sm-offer-sub';
    subEl.textContent = `${RELIC_RARITY_LABELS[def.rarity]} // ${def.enName}`;
    titles.append(nameEl, subEl);
    idWrap.append(iconSlot, titles);
    top.appendChild(idWrap);

    const desc = document.createElement('p');
    desc.className = 'sm-offer-desc';
    setRichText(desc, def.summary);

    const foot = document.createElement('div');
    foot.className = 'sm-offer-foot';

    const canAfford = snap.dust >= offer.price;
    const origPrice =
      snap.forgeDiscountPct > 0
        ? Math.max(offer.price, Math.round(offer.price / Math.max(0.5, 1 - snap.forgeDiscountPct)))
        : offer.price;

    foot.appendChild(this.buildPriceReadout(offer.price, origPrice, !closed && !canAfford));

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sm-action-btn';
    if (offer.sold) {
      btn.textContent = '已售罄';
      btn.disabled = true;
    } else if (alreadyOwned) {
      btn.textContent = '已持有';
      btn.disabled = true;
    } else if (!canAfford) {
      btn.textContent = '碎屑不足';
      btn.disabled = true;
    } else {
      btn.textContent = '购入奇物';
      btn.addEventListener('click', () => {
        const ok = this.callbacks.onBuyRelic(def.id, offer.price);
        if (ok) {
          this.setStatus(`已装配奇物「${def.name}」`, 'ok');
        } else {
          this.setStatus(`无法购入「${def.name}」，请确认星尘碎屑余额`, 'warn');
        }
      });
      btn.addEventListener('pointerenter', () => this.callbacks.onHover?.());
    }

    foot.appendChild(btn);
    card.append(top, desc, foot);
    return card;
  }

  private buildItemOfferCard(
    offer: ShopOfferView,
    def: ShopItemDef,
    snap: ShopModalSnapshot,
  ): HTMLElement {
    const card = document.createElement('article');
    card.className = 'sm-offer-card';
    card.dataset.tone = def.kind;
    if (offer.sold) card.classList.add('is-sold');

    const top = document.createElement('div');
    top.className = 'sm-offer-top';

    const idWrap = document.createElement('div');
    idWrap.className = 'sm-offer-id';

    const iconSlot = document.createElement('span');
    iconSlot.className = 'sm-icon-slot';
    iconSlot.appendChild(createIconElement(SHOP_ITEM_ICONS[def.id]));

    const titles = document.createElement('div');
    titles.className = 'sm-offer-titles';
    const nameEl = document.createElement('span');
    nameEl.className = 'sm-offer-name';
    nameEl.textContent = def.name;

    const purchased = snap.shopPurchaseCounts[def.id] ?? 0;
    const subEl = document.createElement('span');
    subEl.className = 'sm-offer-sub';
    subEl.textContent =
      purchased > 0
        ? `${SHOP_ITEM_KIND_LABELS[def.kind]} // 已购 ${purchased}`
        : SHOP_ITEM_KIND_LABELS[def.kind];

    titles.append(nameEl, subEl);
    idWrap.append(iconSlot, titles);
    top.appendChild(idWrap);

    const desc = document.createElement('p');
    desc.className = 'sm-offer-desc';
    setRichText(desc, def.summary);

    const foot = document.createElement('div');
    foot.className = 'sm-offer-foot';

    const canAfford = snap.dust >= offer.price;
    const origPrice =
      snap.forgeDiscountPct > 0
        ? getShopItemPrice(def.id, snap.wave, purchased, 0)
        : offer.price;

    foot.appendChild(this.buildPriceReadout(offer.price, origPrice, !offer.sold && !canAfford));

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sm-action-btn';
    if (offer.sold) {
      btn.textContent = '已售罄';
      btn.disabled = true;
    } else if (!canAfford) {
      btn.textContent = '碎屑不足';
      btn.disabled = true;
    } else {
      btn.textContent = '立即购入';
      btn.addEventListener('click', () => {
        const ok = this.callbacks.onBuyItem(def.id);
        if (ok) {
          this.setStatus(`已完成补给「${def.name}」`, 'ok');
        } else {
          this.setStatus(`「${def.name}」当前不可购入`, 'warn');
        }
      });
      btn.addEventListener('pointerenter', () => this.callbacks.onHover?.());
    }

    foot.appendChild(btn);
    card.append(top, desc, foot);
    return card;
  }

  /* ==================== Pane 2: PRISM FORGE ==================== */
  private buildForgePane(snap: ShopModalSnapshot): HTMLElement {
    const pane = document.createElement('div');
    pane.className = 'sm-pane';

    const sec = document.createElement('section');
    sec.appendChild(
      this.createSectionHeader('棱镜熔炉铸造台', 'forge', '4 BAYS // DIRECT REFINEMENT'),
    );

    const grid = document.createElement('div');
    grid.className = 'sm-forge-grid';

    const starEligible = collectStarUpEligible(snap.build);
    const fusions = collectFusionCandidates(snap.build);
    const ownedSet = new Set<RelicId>(snap.ownedRelics);
    const commonOwned = snap.ownedRelics.filter((id) => RELIC_MAP[id]?.rarity === 'common');
    const remainingRare = RELIC_BY_RARITY.rare.filter((r) => !ownedSet.has(r.id));

    for (let i = 0; i < FORGE_ACTION_DEFS.length; i++) {
      const def = FORGE_ACTION_DEFS[i];
      grid.appendChild(
        this.buildForgeCard(def, snap, {
          starEligible,
          fusions,
          commonOwned,
          remainingRareCount: remainingRare.length,
        }),
      );
    }

    sec.appendChild(grid);
    pane.appendChild(sec);
    return pane;
  }

  private buildForgeCard(
    def: ForgeActionDef,
    snap: ShopModalSnapshot,
    ctx: {
      readonly starEligible: readonly UpgradeDef[];
      readonly fusions: readonly FusionCandidate[];
      readonly commonOwned: readonly RelicId[];
      readonly remainingRareCount: number;
    },
  ): HTMLElement {
    const uses = snap.forgeUseCounts[def.id] ?? 0;
    const price = getForgeActionPrice(def.id, snap.wave, uses, snap.forgeDiscountPct);
    const origPrice = getForgeActionPrice(def.id, snap.wave, uses, 0);
    const waveLocked = snap.wave < def.minWave;
    const canAfford = snap.dust >= price;

    let eligible = true;
    let disabledReason = '';
    if (waveLocked) {
      eligible = false;
      disabledReason = `第 ${def.minWave} 波开放`;
    } else if (def.id === 'starUp' && ctx.starEligible.length === 0) {
      eligible = false;
      disabledReason = '暂无可升星协议';
    } else if (def.id === 'targetedFusion' && ctx.fusions.length === 0) {
      eligible = false;
      disabledReason = '无匹配前置协议';
    } else if (def.id === 'relicReforge') {
      if (ctx.commonOwned.length === 0) {
        eligible = false;
        disabledReason = '缺少常规奇物';
      } else if (ctx.remainingRareCount === 0) {
        eligible = false;
        disabledReason = '稀有奇物已集齐';
      }
    } else if (def.id === 'cursePurge' && snap.activeCurses.length === 0) {
      eligible = false;
      disabledReason = '当前无禁忌契约';
    }

    const card = document.createElement('article');
    card.className = 'sm-forge-card';
    card.dataset.action = def.id;
    if (!eligible) card.classList.add('is-locked');

    // Top row
    const top = document.createElement('div');
    top.className = 'sm-offer-top';

    const idWrap = document.createElement('div');
    idWrap.className = 'sm-offer-id';

    const iconSlot = document.createElement('span');
    iconSlot.className = 'sm-icon-slot';
    iconSlot.appendChild(createIconElement(FORGE_ICONS[def.id]));

    const titles = document.createElement('div');
    titles.className = 'sm-offer-titles';
    const nameEl = document.createElement('span');
    nameEl.className = 'sm-offer-name';
    nameEl.textContent = def.name;
    const subEl = document.createElement('span');
    subEl.className = 'sm-offer-sub';
    subEl.textContent = uses > 0 ? `本局已铸造 ${uses} 次` : `开放波次 WAVE 0${def.minWave}+`;
    titles.append(nameEl, subEl);
    idWrap.append(iconSlot, titles);

    const metaWrap = document.createElement('div');
    metaWrap.className = 'sm-forge-meta';
    const statusPill = document.createElement('span');
    statusPill.className = `sm-meta-pill${eligible ? ' is-highlight' : ''}`;
    statusPill.textContent = eligible ? '可铸造' : disabledReason;
    metaWrap.appendChild(statusPill);

    top.append(idWrap, metaWrap);

    const desc = document.createElement('p');
    desc.className = 'sm-offer-desc';
    setRichText(desc, def.summary);

    card.append(top, desc);

    // Contextual live build preview per Forge bay
    if (def.id === 'starUp' && ctx.starEligible.length > 0) {
      const chips = document.createElement('div');
      chips.className = 'sm-preview-chips';
      const maxShow = 5;
      for (let i = 0; i < Math.min(ctx.starEligible.length, maxShow); i++) {
        const u = ctx.starEligible[i];
        const chip = document.createElement('span');
        chip.className = 'sm-preview-chip';
        chip.textContent = `${u.shortName} LV.${snap.build[u.id] ?? 1}`;
        chips.appendChild(chip);
      }
      if (ctx.starEligible.length > maxShow) {
        const more = document.createElement('span');
        more.className = 'sm-preview-chip';
        more.textContent = `+${ctx.starEligible.length - maxShow} 项`;
        chips.appendChild(more);
      }
      card.appendChild(chips);
    } else if (def.id === 'targetedFusion') {
      const box = document.createElement('div');
      box.className = 'sm-fusion-list';
      if (ctx.fusions.length === 0) {
        const none = document.createElement('span');
        none.className = 'sm-inv-empty';
        none.textContent = '持有任意融合前置协议后，将在此高亮对应双技组合。';
        box.appendChild(none);
      } else {
        const maxRows = 3;
        for (let i = 0; i < Math.min(ctx.fusions.length, maxRows); i++) {
          const item = ctx.fusions[i];
          const row = document.createElement('div');
          row.className = 'sm-fusion-row';

          const pairWrap = document.createElement('div');
          pairWrap.className = 'sm-fusion-pair';

          const st = document.createElement('span');
          st.className = `sm-fusion-status ${item.ready ? 'is-ready' : 'is-half'}`;
          st.textContent = item.ready ? '双技就绪' : '缺一半';
          pairWrap.appendChild(st);

          if (item.ready) {
            const p1 = document.createElement('span');
            p1.className = 'sm-fusion-part';
            p1.textContent = item.leftName;
            const plus = document.createElement('span');
            plus.className = 'sm-fusion-plus';
            plus.textContent = '+';
            const p2 = document.createElement('span');
            p2.className = 'sm-fusion-part';
            p2.textContent = item.rightName;
            pairWrap.append(p1, plus, p2);
          } else {
            const ownedEl = document.createElement('span');
            ownedEl.className = 'sm-fusion-part';
            ownedEl.textContent = item.ownedName;
            const plus = document.createElement('span');
            plus.className = 'sm-fusion-plus';
            plus.textContent = '+';
            const missEl = document.createElement('span');
            missEl.className = 'sm-fusion-part is-missing';
            missEl.textContent = `缺 ${item.missingName}`;
            pairWrap.append(ownedEl, plus, missEl);
          }

          const arrow = document.createElement('span');
          arrow.className = 'sm-fusion-arrow';
          arrow.textContent = '->';

          const target = document.createElement('span');
          target.className = 'sm-fusion-target';
          target.textContent = item.fusion.name;

          row.append(pairWrap, arrow, target);
          box.appendChild(row);
        }
        if (ctx.fusions.length > maxRows) {
          const extra = document.createElement('span');
          extra.className = 'sm-inv-empty';
          extra.textContent = `另有 ${ctx.fusions.length - maxRows} 组候选融合`;
          box.appendChild(extra);
        }
      }
      card.appendChild(box);
    } else if (def.id === 'relicReforge' && ctx.commonOwned.length > 0) {
      const chips = document.createElement('div');
      chips.className = 'sm-preview-chips';
      for (let i = 0; i < Math.min(ctx.commonOwned.length, 4); i++) {
        const rdef = RELIC_MAP[ctx.commonOwned[i]];
        if (!rdef) continue;
        const chip = document.createElement('span');
        chip.className = 'sm-preview-chip';
        chip.textContent = rdef.name;
        chips.appendChild(chip);
      }
      if (ctx.commonOwned.length > 4) {
        const more = document.createElement('span');
        more.className = 'sm-preview-chip';
        more.textContent = `+${ctx.commonOwned.length - 4}`;
        chips.appendChild(more);
      }
      card.appendChild(chips);
    } else if (def.id === 'cursePurge' && snap.activeCurses.length > 0) {
      const chips = document.createElement('div');
      chips.className = 'sm-preview-chips';
      for (let i = 0; i < snap.activeCurses.length; i++) {
        const cdef = CURSE_MAP[snap.activeCurses[i]];
        if (!cdef) continue;
        const chip = document.createElement('span');
        chip.className = 'sm-preview-chip is-curse';
        chip.textContent = cdef.name;
        chips.appendChild(chip);
      }
      card.appendChild(chips);
    }

    // Footer
    const foot = document.createElement('div');
    foot.className = 'sm-offer-foot';
    foot.appendChild(this.buildPriceReadout(price, origPrice, eligible && !canAfford));

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sm-action-btn';

    if (!eligible) {
      btn.textContent = disabledReason;
      btn.disabled = true;
    } else if (!canAfford) {
      btn.textContent = '碎屑不足';
      btn.disabled = true;
    } else {
      btn.textContent = '执行铸造';
      btn.addEventListener('click', () => {
        const ok = this.callbacks.onUseForge(def.id);
        if (ok) {
          this.setStatus(`熔炉服务「${def.name}」已执行`, 'ok');
        } else {
          this.setStatus(`熔炉服务「${def.name}」当前条件未满足`, 'warn');
        }
      });
      btn.addEventListener('pointerenter', () => this.callbacks.onHover?.());
    }

    foot.appendChild(btn);
    card.appendChild(foot);
    return card;
  }

  /* ==================== Pane 3: FORBIDDEN ALTAR ==================== */
  private buildAltarPane(snap: ShopModalSnapshot): HTMLElement {
    const pane = document.createElement('div');
    pane.className = 'sm-pane';

    const notice = document.createElement('div');
    notice.className = 'sm-altar-notice';
    notice.appendChild(createIconElement('warning'));
    const noticeText = document.createElement('span');
    noticeText.textContent =
      '禁忌契约无需消耗星尘碎屑，签定后收益与代价将持续作用于本局，仅可通过棱镜熔炉剥离。';
    notice.appendChild(noticeText);
    pane.appendChild(notice);

    const sec = document.createElement('section');
    sec.appendChild(
      this.createSectionHeader(
        '本波次禁忌契约',
        'curse',
        `PACTS ${snap.curseOffers.length}`,
      ),
    );

    if (snap.curseOffers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sm-empty';
      empty.textContent = '当前波次未检测到可用禁忌契约。';
      sec.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'sm-curse-grid';
      grid.dataset.count = String(snap.curseOffers.length);

      for (let i = 0; i < snap.curseOffers.length; i++) {
        const curseId = snap.curseOffers[i];
        const def = CURSE_MAP[curseId];
        if (!def) continue;
        const signed = snap.activeCurses.includes(curseId);
        grid.appendChild(this.buildCurseCard(def, signed));
      }
      sec.appendChild(grid);
    }

    pane.appendChild(sec);
    return pane;
  }

  private buildCurseCard(def: CurseDef, signed: boolean): HTMLElement {
    const card = document.createElement('article');
    card.className = 'sm-curse-card';
    if (signed) card.classList.add('is-signed');

    const head = document.createElement('div');
    head.className = 'sm-curse-head';

    const idWrap = document.createElement('div');
    idWrap.className = 'sm-curse-id';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'sm-curse-icon';
    iconWrap.appendChild(createIconElement('curse'));

    const titles = document.createElement('div');
    const nameEl = document.createElement('h3');
    nameEl.className = 'sm-curse-name';
    nameEl.textContent = def.name;
    const enEl = document.createElement('div');
    enEl.className = 'sm-curse-en';
    enEl.textContent = def.enName;
    titles.append(nameEl, enEl);
    idWrap.append(iconWrap, titles);

    const stateEl = document.createElement('span');
    stateEl.className = 'sm-curse-state';
    stateEl.textContent = signed ? 'SIGNED' : '0 DUST';

    head.append(idWrap, stateEl);

    // 2-Column Benefit vs Cost Matrix
    const matrix = document.createElement('div');
    matrix.className = 'sm-curse-matrix';

    const upCol = document.createElement('div');
    upCol.className = 'sm-curse-col is-upside';
    const upLabel = document.createElement('span');
    upLabel.className = 'sm-curse-col-label';
    upLabel.textContent = '收益 // UPSIDE';
    const upText = document.createElement('p');
    upText.className = 'sm-curse-col-text';
    setRichText(upText, def.upsideText);
    upCol.append(upLabel, upText);

    const downCol = document.createElement('div');
    downCol.className = 'sm-curse-col is-downside';
    const downLabel = document.createElement('span');
    downLabel.className = 'sm-curse-col-label';
    downLabel.textContent = '代价 // DOWNSIDE';
    const downText = document.createElement('p');
    downText.className = 'sm-curse-col-text';
    setRichText(downText, def.downsideText);
    downCol.append(downLabel, downText);

    matrix.append(upCol, downCol);

    const flavor = document.createElement('p');
    flavor.className = 'sm-curse-flavor';
    flavor.textContent = def.flavor;

    const actions = document.createElement('div');
    actions.className = 'sm-curse-actions';

    if (signed) {
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'sm-curse-btn';
      doneBtn.textContent = '契约已生效';
      doneBtn.disabled = true;
      actions.appendChild(doneBtn);
    } else if (this.armedCurseId === def.id) {
      const warnNote = document.createElement('span');
      warnNote.className = 'sm-curse-confirm-note';
      warnNote.textContent = `确认承担「${stripRichMarkup(def.downsideText)}」`;

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'sm-curse-btn is-cancel';
      cancelBtn.textContent = '取消';
      cancelBtn.addEventListener('click', () => {
        this.armedCurseId = null;
        this.renderBody();
      });

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'sm-curse-btn is-confirm';
      confirmBtn.appendChild(createIconElement('curse'));
      const confirmLabel = document.createElement('span');
      confirmLabel.textContent = '确认签署';
      confirmBtn.appendChild(confirmLabel);
      confirmBtn.addEventListener('click', () => {
        const ok = this.callbacks.onAcceptCurse(def.id);
        this.armedCurseId = null;
        if (ok) {
          this.setStatus(`禁忌契约「${def.name}」已生效`, 'ok');
        } else {
          this.setStatus(`无法签署「${def.name}」`, 'warn');
        }
        if (this.openState) this.renderBody();
      });
      confirmBtn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

      actions.append(warnNote, cancelBtn, confirmBtn);
    } else {
      const armBtn = document.createElement('button');
      armBtn.type = 'button';
      armBtn.className = 'sm-curse-btn';
      armBtn.appendChild(createIconElement('curse'));
      const armLabel = document.createElement('span');
      armLabel.textContent = '签定禁忌契约';
      armBtn.appendChild(armLabel);
      armBtn.addEventListener('click', () => {
        this.armedCurseId = def.id;
        this.renderBody();
      });
      armBtn.addEventListener('pointerenter', () => this.callbacks.onHover?.());
      actions.appendChild(armBtn);
    }

    card.append(head, matrix, flavor, actions);
    return card;
  }

  private createSectionHeader(title: string, icon: IconName, code: string): HTMLElement {
    const head = document.createElement('div');
    head.className = 'sm-section-head';

    const h3 = document.createElement('h3');
    h3.className = 'sm-section-title';
    h3.appendChild(createIconElement(icon));
    const span = document.createElement('span');
    span.textContent = title;
    h3.appendChild(span);

    const codeEl = document.createElement('span');
    codeEl.className = 'sm-section-code';
    codeEl.textContent = code;

    head.append(h3, codeEl);
    return head;
  }

  private buildPriceReadout(price: number, origPrice: number, isShort: boolean): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'sm-price-wrap';

    const cur = document.createElement('span');
    cur.className = `sm-price${isShort ? ' is-short' : ''}`;
    cur.appendChild(createIconElement('dust'));
    const num = document.createElement('span');
    num.textContent = formatInt(price);
    cur.appendChild(num);
    wrap.appendChild(cur);

    if (origPrice > price) {
      const orig = document.createElement('span');
      orig.className = 'sm-price-orig';
      orig.textContent = formatInt(origPrice);
      wrap.appendChild(orig);
    }

    return wrap;
  }
}
