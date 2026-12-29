import { createIconElement, type IconName } from './icons.ts';
import { setRichText } from './richText.ts';

export interface SectorRouteOptionView {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly risk: 'normal' | 'high' | 'mystery' | 'supply';
  readonly rewardTag: string;
  readonly description: string;
  readonly accentColor?: string;
}

export interface SectorRouteModalCallbacks {
  readonly onSelect: (routeId: string) => void;
  readonly onToggleAutoCruise?: (enabled: boolean) => void;
  readonly onHover?: () => void;
}

type RouteRisk = SectorRouteOptionView['risk'];

interface RiskVisualSpec {
  readonly label: string;
  readonly code: string;
  readonly icon: IconName;
  readonly rewardIcon: IconName;
}

const STYLE_ID = 'ps-sector-route-modal-styles';

const RISK_SPECS: Readonly<Record<RouteRisk, RiskVisualSpec>> = {
  normal: {
    label: '常规',
    code: 'STD',
    icon: 'mode_campaign',
    rewardIcon: 'shard',
  },
  high: {
    label: '高危',
    code: 'HAZARD',
    icon: 'warning',
    rewardIcon: 'relic',
  },
  mystery: {
    label: '奇遇',
    code: 'ANOMALY',
    icon: 'rift',
    rewardIcon: 'beacon',
  },
  supply: {
    label: '补给',
    code: 'SUPPLY',
    icon: 'starport',
    rewardIcon: 'dust',
  },
};

const MODAL_STYLES = `
.sr-overlay {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.84);
  font-family: inherit;
  color: var(--text);
}

.sr-overlay.hidden {
  display: none !important;
}

.sr-frame {
  width: min(960px, 100%);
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
  animation: sr-enter 0.18s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes sr-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.sr-panel {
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

.sr-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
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

.sr-header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 14px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.sr-head-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.sr-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}

.sr-eyebrow svg {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.sr-title-row {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.sr-chapter {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.sr-wave-stepper {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.sr-wave-from {
  color: var(--muted);
}

.sr-wave-arrow {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.sr-wave-to {
  color: var(--accent-bright, var(--accent));
}

.sr-head-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.sr-kbd-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.sr-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 5px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  font-weight: 700;
}

.sr-quota-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
}

.sr-body {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px 24px;
  background-image:
    linear-gradient(var(--hairline, rgba(255, 255, 255, 0.08)) 1px, transparent 1px),
    linear-gradient(90deg, var(--hairline, rgba(255, 255, 255, 0.08)) 1px, transparent 1px);
  background-size: 32px 32px;
  background-position: -1px -1px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.sr-body::-webkit-scrollbar {
  width: 6px;
}

.sr-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

.sr-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}

.sr-grid[data-count='1'] {
  grid-template-columns: minmax(280px, 460px);
  justify-content: center;
}

.sr-grid[data-count='3'] {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.sr-card {
  --sr-accent: var(--accent);
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  padding: 0;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  border-left: 3px solid var(--sr-accent);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  overflow: hidden;
  clip-path: polygon(
    0 0,
    calc(100% - 18px) 0,
    100% 18px,
    100% 100%,
    14px 100%,
    0 calc(100% - 14px)
  );
  transition:
    transform 0.16s cubic-bezier(0.2, 0.9, 0.25, 1),
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.sr-card[data-risk='normal'] {
  --sr-accent: var(--accent);
}

.sr-card[data-risk='high'] {
  --sr-accent: var(--danger);
}

.sr-card[data-risk='mystery'] {
  --sr-accent: var(--rarity-abyssal, var(--shard));
}

.sr-card[data-risk='supply'] {
  --sr-accent: var(--dust, var(--accent-bright));
}

.sr-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    118deg,
    transparent 34%,
    color-mix(in srgb, var(--sr-accent) 16%, transparent) 48%,
    color-mix(in srgb, var(--text) 10%, transparent) 50%,
    transparent 62%
  );
  transform: translateX(-125%);
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.sr-card:hover,
.sr-card:focus-visible {
  outline: none;
  transform: translateY(-3px);
  border-color: var(--sr-accent);
  background: color-mix(in srgb, var(--sr-accent) 9%, var(--surface-elevated, rgba(11, 32, 40, 0.96)));
}

.sr-card:hover::after,
.sr-card:focus-visible::after {
  transform: translateX(125%);
}

.sr-card:active {
  transform: translateY(-1px);
}

.sr-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px 12px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.8));
}

.sr-card-risk-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.sr-icon-box {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--sr-accent) 52%, var(--hairline));
  background: color-mix(in srgb, var(--sr-accent) 14%, var(--surface-sunk));
  color: var(--sr-accent);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
}

.sr-icon-box svg {
  width: 21px;
  height: 21px;
}

.sr-risk-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sr-risk-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--muted);
}

.sr-risk-label {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--sr-accent);
}

.sr-card-hotkey {
  flex-shrink: 0;
  min-width: 34px;
  height: 30px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--sr-accent) 44%, var(--hairline));
  background: var(--surface, rgba(6, 20, 26, 0.96));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 800;
  color: var(--sr-accent);
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.sr-card:hover .sr-card-hotkey,
.sr-card:focus-visible .sr-card-hotkey {
  background: var(--sr-accent);
  border-color: var(--sr-accent);
  color: var(--ink-on-accent, #041016);
}

.sr-card-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
}

.sr-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sr-name {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--text);
  line-height: 1.25;
}

.sr-subtitle {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--muted);
  line-height: 1.4;
}

.sr-divider {
  position: relative;
  height: 1px;
  background: var(--hairline, rgba(255, 255, 255, 0.12));
}

.sr-divider::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 34px;
  height: 2px;
  background: var(--sr-accent);
}

.sr-reward-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--sr-accent) 42%, var(--hairline));
  border-left: 2px solid var(--sr-accent);
  background: color-mix(in srgb, var(--sr-accent) 10%, var(--surface-sunk));
}

.sr-reward-icon {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--sr-accent);
}

.sr-reward-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sr-reward-kicker {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--muted);
  text-transform: uppercase;
}

.sr-reward-tag {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.35;
}

.sr-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.62;
  color: var(--muted);
}

.sr-card-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 18px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.88));
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--sr-accent);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.sr-card-cta-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0.1em;
}

.sr-card-cta-right svg {
  width: 14px;
  height: 14px;
}

.sr-card:hover .sr-card-cta,
.sr-card:focus-visible .sr-card-cta {
  background: var(--sr-accent);
  color: var(--ink-on-accent, #041016);
}

.sr-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 24px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.sr-footer-hint {
  font-size: 12px;
  color: var(--muted);
}

.sr-cruise-toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.18));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.sr-cruise-toggle:hover,
.sr-cruise-toggle:focus-visible {
  outline: none;
  border-color: var(--accent);
}

.sr-cruise-toggle[aria-checked='true'] {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 14%, var(--surface-elevated));
}

.sr-switch-track {
  position: relative;
  width: 34px;
  height: 18px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  flex-shrink: 0;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.sr-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 1px;
  background: var(--muted);
  transition: transform 0.15s cubic-bezier(0.2, 0.9, 0.28, 1), background-color 0.15s ease;
}

.sr-cruise-toggle[aria-checked='true'] .sr-switch-track {
  border-color: var(--accent-bright, var(--accent));
  background: color-mix(in srgb, var(--accent) 22%, var(--surface-sunk));
}

.sr-cruise-toggle[aria-checked='true'] .sr-switch-thumb {
  transform: translateX(16px);
  background: var(--accent-bright, var(--accent));
}

.sr-cruise-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
}

.sr-cruise-sub {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--muted);
}

.sr-cruise-state {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.sr-cruise-toggle[aria-checked='true'] .sr-cruise-state {
  color: var(--accent-bright, var(--accent));
}

/* Theme-harmonized inline rich text inside SectorRouteModal */
.sr-overlay .kw {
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

.sr-overlay .kw-shard,
.sr-overlay .kw-crit,
.sr-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.sr-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.sr-overlay .kw-relic,
.sr-overlay .kw-void,
.sr-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.sr-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.sr-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

@media (max-width: 780px) {
  .sr-header {
    padding: 14px 16px 12px;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .sr-body {
    padding: 14px 16px;
  }
  .sr-grid,
  .sr-grid[data-count='3'] {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .sr-kbd-strip,
  .sr-footer-hint {
    display: none;
  }
  .sr-footer {
    padding: 10px 16px;
    justify-content: stretch;
  }
  .sr-cruise-toggle {
    width: 100%;
    justify-content: space-between;
  }
}

@media (max-height: 540px) {
  .sr-overlay {
    padding: 8px 12px;
  }
  .sr-frame {
    max-height: calc(100dvh - 16px);
  }
  .sr-panel {
    max-height: calc(100dvh - 18px);
  }
  .sr-header {
    padding: 10px 16px;
  }
  .sr-chapter {
    font-size: 17px;
  }
  .sr-body {
    padding: 12px 16px;
  }
  .sr-card-top {
    padding: 10px 14px;
  }
  .sr-card-main {
    padding: 11px 14px;
    gap: 8px;
  }
  .sr-footer {
    padding: 8px 16px;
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

function parseRouteSlotKey(key: string): number {
  switch (key) {
    case '1':
    case 'Digit1':
    case 'Numpad1':
      return 0;
    case '2':
    case 'Digit2':
    case 'Numpad2':
      return 1;
    case '3':
    case 'Digit3':
    case 'Numpad3':
      return 2;
    default:
      return -1;
  }
}

function formatWaveCode(wave: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(wave) ? wave : 0));
  return `W${String(safe).padStart(2, '0')}`;
}

export class SectorRouteModal {
  private readonly callbacks: SectorRouteModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly chapterEl: HTMLElement;
  private readonly waveFromEl: HTMLElement;
  private readonly waveToEl: HTMLElement;
  private readonly kbdStripEl: HTMLElement;
  private readonly quotaEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly cruiseToggleBtn: HTMLButtonElement;
  private readonly cruiseStateEl: HTMLElement;

  private openState = false;
  private autoCruiseState = false;
  private currentOptions: SectorRouteOptionView[] = [];

  constructor(callbacks: SectorRouteModalCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'sr-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'sr-modal-title');

    const frame = document.createElement('div');
    frame.className = 'sr-frame';

    const panel = document.createElement('div');
    panel.className = 'sr-panel';

    // Header
    const header = document.createElement('header');
    header.className = 'sr-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'sr-head-left';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'sr-eyebrow';
    eyebrow.appendChild(createIconElement('dash'));
    const eyebrowText = document.createElement('span');
    eyebrowText.textContent = 'WARP VECTOR // 下一星区航道抉择';
    eyebrow.appendChild(eyebrowText);

    const titleRow = document.createElement('div');
    titleRow.className = 'sr-title-row';

    this.chapterEl = document.createElement('h2');
    this.chapterEl.id = 'sr-modal-title';
    this.chapterEl.className = 'sr-chapter';
    this.chapterEl.textContent = '星域跃迁航图';

    const waveStepper = document.createElement('div');
    waveStepper.className = 'sr-wave-stepper';

    this.waveFromEl = document.createElement('span');
    this.waveFromEl.className = 'sr-wave-from';
    this.waveFromEl.textContent = 'W01';

    const waveArrow = createIconElement('dash', 'sr-wave-arrow');

    this.waveToEl = document.createElement('span');
    this.waveToEl.className = 'sr-wave-to';
    this.waveToEl.textContent = 'W02';

    waveStepper.append(this.waveFromEl, waveArrow, this.waveToEl);
    titleRow.append(this.chapterEl, waveStepper);
    headLeft.append(eyebrow, titleRow);

    const headRight = document.createElement('div');
    headRight.className = 'sr-head-right';

    this.kbdStripEl = document.createElement('div');
    this.kbdStripEl.className = 'sr-kbd-strip';

    this.quotaEl = document.createElement('span');
    this.quotaEl.className = 'sr-quota-badge';
    this.quotaEl.textContent = '2 选 1 折跃';

    headRight.append(this.kbdStripEl, this.quotaEl);
    header.append(headLeft, headRight);

    // Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'sr-body';

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'sr-grid';
    this.bodyEl.appendChild(this.gridEl);

    // Footer with Auto-Cruise mechanical toggle
    const footer = document.createElement('footer');
    footer.className = 'sr-footer';

    const footerHint = document.createElement('span');
    footerHint.className = 'sr-footer-hint';
    footerHint.textContent = '按数字键 1 / 2 或点击星图航道卡立即折跃下一波';

    this.cruiseToggleBtn = document.createElement('button');
    this.cruiseToggleBtn.type = 'button';
    this.cruiseToggleBtn.className = 'sr-cruise-toggle';
    this.cruiseToggleBtn.setAttribute('role', 'switch');
    this.cruiseToggleBtn.setAttribute('aria-checked', 'false');

    const track = document.createElement('span');
    track.className = 'sr-switch-track';
    const thumb = document.createElement('span');
    thumb.className = 'sr-switch-thumb';
    track.appendChild(thumb);

    const cruiseText = document.createElement('span');
    cruiseText.className = 'sr-cruise-text';
    const cruiseTitle = document.createElement('span');
    cruiseTitle.textContent = '自动巡航';
    const cruiseSub = document.createElement('span');
    cruiseSub.className = 'sr-cruise-sub';
    cruiseSub.textContent = '跳过后续航道选择';
    cruiseText.append(cruiseTitle, cruiseSub);

    this.cruiseStateEl = document.createElement('span');
    this.cruiseStateEl.className = 'sr-cruise-state';
    this.cruiseStateEl.textContent = 'OFF';

    this.cruiseToggleBtn.append(track, cruiseText, this.cruiseStateEl);
    this.cruiseToggleBtn.addEventListener('click', () => this.toggleAutoCruise());
    this.cruiseToggleBtn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    footer.append(footerHint, this.cruiseToggleBtn);

    panel.append(header, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(
    nextWave: number,
    chapterName: string,
    options: readonly SectorRouteOptionView[],
    autoCruise: boolean,
  ): void {
    const safeNext = Math.max(1, Math.floor(Number.isFinite(nextWave) ? nextWave : 1));
    const prevWave = Math.max(0, safeNext - 1);

    this.chapterEl.textContent = chapterName.trim() || '星域跃迁航图';
    this.waveFromEl.textContent = prevWave > 0 ? `当前 ${formatWaveCode(prevWave)}` : '起航点';
    this.waveToEl.textContent = `下一波 ${formatWaveCode(safeNext)}`;

    this.currentOptions = options.slice(0, 3);
    this.quotaEl.textContent =
      this.currentOptions.length > 0 ? `${this.currentOptions.length} 选 1 折跃` : '航道锁定';
    this.syncKbdStrip(this.currentOptions.length);

    this.syncAutoCruiseUi(autoCruise);
    this.renderOptions();
    this.bodyEl.scrollTop = 0;

    this.openState = true;
    this.overlay.classList.remove('hidden');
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
    const slot = parseRouteSlotKey(key);
    if (slot < 0 || slot >= this.currentOptions.length) return false;
    this.triggerSelect(this.currentOptions[slot].id);
    return true;
  }

  dispose(): void {
    this.close();
    this.currentOptions = [];
    this.overlay.remove();
  }

  private triggerSelect(routeId: string): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onSelect(routeId);
  }

  private toggleAutoCruise(): void {
    this.syncAutoCruiseUi(!this.autoCruiseState);
    this.callbacks.onToggleAutoCruise?.(this.autoCruiseState);
  }

  private syncAutoCruiseUi(enabled: boolean): void {
    this.autoCruiseState = Boolean(enabled);
    this.cruiseToggleBtn.setAttribute('aria-checked', this.autoCruiseState ? 'true' : 'false');
    this.cruiseStateEl.textContent = this.autoCruiseState ? 'ON' : 'OFF';
  }

  private syncKbdStrip(count: number): void {
    this.kbdStripEl.textContent = '';
    if (count <= 0) return;
    const lead = document.createElement('span');
    lead.textContent = '快选';
    this.kbdStripEl.appendChild(lead);
    const limit = Math.min(3, count);
    for (let i = 1; i <= limit; i++) {
      const kbd = document.createElement('span');
      kbd.className = 'sr-kbd';
      kbd.textContent = String(i);
      this.kbdStripEl.appendChild(kbd);
    }
  }

  private renderOptions(): void {
    this.gridEl.textContent = '';
    this.gridEl.dataset.count = String(Math.max(1, this.currentOptions.length));

    for (let i = 0; i < this.currentOptions.length; i++) {
      this.gridEl.appendChild(this.buildRouteCard(this.currentOptions[i], i));
    }
  }

  private buildRouteCard(option: SectorRouteOptionView, index: number): HTMLButtonElement {
    const spec = RISK_SPECS[option.risk];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'sr-card';
    card.dataset.risk = option.risk;
    card.dataset.routeId = option.id;

    const customAccent = option.accentColor?.trim();
    if (customAccent) {
      card.style.setProperty('--sr-accent', customAccent);
    }

    // Top bar
    const top = document.createElement('div');
    top.className = 'sr-card-top';

    const riskWrap = document.createElement('div');
    riskWrap.className = 'sr-card-risk-wrap';

    const iconBox = document.createElement('span');
    iconBox.className = 'sr-icon-box';
    iconBox.appendChild(createIconElement(spec.icon));

    const riskStack = document.createElement('div');
    riskStack.className = 'sr-risk-stack';

    const riskCode = document.createElement('span');
    riskCode.className = 'sr-risk-code';
    riskCode.textContent = `RISK // ${spec.code}`;

    const riskLabel = document.createElement('span');
    riskLabel.className = 'sr-risk-label';
    riskLabel.textContent = `${spec.label}航道`;

    riskStack.append(riskCode, riskLabel);
    riskWrap.append(iconBox, riskStack);

    const hotkey = document.createElement('span');
    hotkey.className = 'sr-card-hotkey';
    hotkey.textContent = `[${index + 1}]`;

    top.append(riskWrap, hotkey);

    // Main section
    const main = document.createElement('div');
    main.className = 'sr-card-main';

    const identity = document.createElement('div');
    identity.className = 'sr-identity';

    const nameEl = document.createElement('h3');
    nameEl.className = 'sr-name';
    nameEl.textContent = option.name;

    const subEl = document.createElement('span');
    subEl.className = 'sr-subtitle';
    setRichText(subEl, option.subtitle);

    identity.append(nameEl, subEl);

    const divider = document.createElement('div');
    divider.className = 'sr-divider';

    const rewardBox = document.createElement('div');
    rewardBox.className = 'sr-reward-box';

    const rewardIcon = createIconElement(spec.rewardIcon, 'sr-reward-icon');

    const rewardCopy = document.createElement('div');
    rewardCopy.className = 'sr-reward-copy';

    const rewardKicker = document.createElement('span');
    rewardKicker.className = 'sr-reward-kicker';
    rewardKicker.textContent = 'CLEAR REWARD // 通关专属奖励';

    const rewardTagEl = document.createElement('span');
    rewardTagEl.className = 'sr-reward-tag';
    setRichText(rewardTagEl, option.rewardTag);

    rewardCopy.append(rewardKicker, rewardTagEl);
    rewardBox.append(rewardIcon, rewardCopy);

    const descEl = document.createElement('p');
    descEl.className = 'sr-desc';
    setRichText(descEl, option.description);

    main.append(identity, divider, rewardBox, descEl);

    // Bottom CTA bar
    const cta = document.createElement('div');
    cta.className = 'sr-card-cta';

    const ctaLeft = document.createElement('span');
    ctaLeft.textContent = '锁定航道并折跃';

    const ctaRight = document.createElement('span');
    ctaRight.className = 'sr-card-cta-right';
    const keyText = document.createElement('span');
    keyText.textContent = `KEY ${index + 1}`;
    ctaRight.append(keyText, createIconElement('dash'));

    cta.append(ctaLeft, ctaRight);

    card.append(top, main, cta);
    card.addEventListener('click', () => this.triggerSelect(option.id));
    card.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    return card;
  }
}
