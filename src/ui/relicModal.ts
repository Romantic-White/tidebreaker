import {
  getRelicDef,
  RELIC_RARITY_LABELS,
  type RelicDef,
  type RelicId,
  type RelicRarity,
} from '../config/relics.ts';
import { createIconElement } from './icons.ts';
import { setRichText } from './richText.ts';

export interface RelicModalCallbacks {
  readonly onPick: (id: RelicId) => void;
  readonly onSkip: () => void;
  readonly onHover?: () => void;
}

const STYLE_ID = 'ps-relic-modal-styles';
const DEFAULT_CONTEXT_TITLE = '棱镜奇物抉择';
const DEFAULT_DUST_SKIP_BONUS = 35;

const RARITY_CODE: Readonly<Record<RelicRarity, string>> = {
  common: 'STD',
  rare: 'RARE',
  abyssal: 'ABYSS',
};

const MODAL_STYLES = `
.rm-overlay {
  position: fixed;
  inset: 0;
  z-index: 44;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.84);
  font-family: inherit;
  color: var(--text);
}

.rm-overlay.hidden {
  display: none !important;
}

.rm-frame {
  width: min(1020px, 100%);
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
  animation: rm-panel-enter 0.2s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes rm-panel-enter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.rm-panel {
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

.rm-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--accent) 32%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

.rm-header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 14px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
}

.rm-head-left {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.rm-eyebrow {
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

.rm-eyebrow-icon {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.rm-title-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.rm-title {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text);
  line-height: 1.2;
}

.rm-subtitle {
  font-size: 12.5px;
  color: var(--muted);
  font-weight: 500;
}

.rm-head-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.rm-quota-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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

.rm-kbd-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.rm-kbd {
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

.rm-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px 24px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.rm-body::-webkit-scrollbar {
  width: 6px;
}

.rm-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

.rm-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

.rm-grid[data-count='1'] {
  grid-template-columns: minmax(280px, 420px);
  justify-content: center;
}

.rm-grid[data-count='2'] {
  grid-template-columns: repeat(2, minmax(0, 380px));
  justify-content: center;
}

.rm-card {
  --rm-rarity: var(--rarity-common, #b6d8d8);
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  padding: 0;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--rm-rarity);
  border-radius: 2px;
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  overflow: hidden;
  clip-path: polygon(
    0 0,
    calc(100% - 14px) 0,
    100% 14px,
    100% 100%,
    0 100%
  );
  transition:
    transform 0.16s cubic-bezier(0.2, 0.9, 0.25, 1),
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.rm-card[data-rarity='common'] {
  --rm-rarity: var(--rarity-common, #b6d8d8);
}

.rm-card[data-rarity='rare'] {
  --rm-rarity: var(--rarity-rare, #2ee8d2);
}

.rm-card[data-rarity='abyssal'] {
  --rm-rarity: var(--rarity-abyssal, #e5c158);
}

/* Crisp optical refraction sheen across card on hover/focus */
.rm-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    118deg,
    transparent 34%,
    color-mix(in srgb, var(--rm-rarity) 15%, transparent) 48%,
    color-mix(in srgb, var(--text) 10%, transparent) 50%,
    transparent 62%
  );
  transform: translateX(-125%);
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.rm-card:hover,
.rm-card:focus-visible {
  outline: none;
  transform: translateY(-3px);
  border-color: var(--rm-rarity);
  background: color-mix(in srgb, var(--rm-rarity) 8%, var(--surface-elevated, rgba(11, 32, 40, 0.96)));
}

.rm-card:hover::after,
.rm-card:focus-visible::after {
  transform: translateX(125%);
}

.rm-card:active {
  transform: translateY(-1px);
}

.rm-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.7));
}

.rm-card-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.rm-icon-box {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rm-rarity) 48%, var(--hairline));
  background: color-mix(in srgb, var(--rm-rarity) 12%, var(--surface-sunk, rgba(3, 11, 16, 0.94)));
  color: var(--rm-rarity);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}

.rm-icon-box svg {
  width: 19px;
  height: 19px;
}

.rm-rarity-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.rm-rarity-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--muted);
}

.rm-rarity-label {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--rm-rarity);
}

.rm-card-hotkey {
  flex-shrink: 0;
  min-width: 28px;
  height: 24px;
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface, rgba(6, 20, 26, 0.94));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  color: var(--muted);
  transition: border-color 0.15s, color 0.15s, background-color 0.15s;
}

.rm-card:hover .rm-card-hotkey,
.rm-card:focus-visible .rm-card-hotkey {
  border-color: var(--rm-rarity);
  color: var(--rm-rarity);
}

.rm-card-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px 16px 12px;
}

.rm-identity {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rm-name {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: var(--text);
  line-height: 1.25;
}

.rm-en-name {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--muted);
  text-transform: uppercase;
}

.rm-divider {
  position: relative;
  height: 1px;
  background: var(--hairline, rgba(255, 255, 255, 0.12));
}

.rm-divider::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 28px;
  height: 2px;
  background: var(--rm-rarity);
}

.rm-lines {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rm-line {
  position: relative;
  padding-left: 14px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text);
}

.rm-line::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.56em;
  width: 5px;
  height: 5px;
  background: var(--rm-rarity);
  transform: rotate(45deg);
}

.rm-flavor {
  margin: auto 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--muted);
}

.rm-card-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.85));
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--rm-rarity);
  transition: background-color 0.16s ease, color 0.16s ease;
}

.rm-card-cta-tag {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  opacity: 0.78;
}

.rm-card:hover .rm-card-cta,
.rm-card:focus-visible .rm-card-cta {
  background: var(--rm-rarity);
  color: var(--ink-on-accent, #041016);
}

.rm-empty {
  padding: 36px 20px;
  text-align: center;
  border: 1px solid var(--hairline);
  border-radius: 2px;
  background: var(--surface-elevated);
  color: var(--muted);
  font-size: 13.5px;
}

.rm-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 24px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
}

.rm-footer-hint {
  font-size: 12px;
  color: var(--muted);
}

.rm-skip-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 8px 16px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--dust, var(--accent)) 45%, var(--border));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--dust, var(--text));
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.rm-skip-btn svg {
  width: 15px;
  height: 15px;
  color: var(--dust, var(--accent));
}

.rm-skip-bonus {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--text);
}

.rm-skip-btn:hover,
.rm-skip-btn:focus-visible {
  outline: none;
  border-color: var(--dust, var(--accent-bright));
  background: color-mix(in srgb, var(--dust, var(--accent)) 14%, var(--surface-elevated));
  color: var(--text);
}

/* Theme-harmonized inline rich text inside RelicModal (overrides legacy pill chips) */
.rm-overlay .kw {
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

.rm-overlay .kw-shard,
.rm-overlay .kw-crit,
.rm-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.rm-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.rm-overlay .kw-relic,
.rm-overlay .kw-void,
.rm-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.rm-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.rm-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

@media (max-width: 820px) {
  .rm-header {
    padding: 14px 16px 12px;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .rm-body {
    padding: 14px 16px;
  }
  .rm-grid,
  .rm-grid[data-count='2'] {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .rm-kbd-strip,
  .rm-card-hotkey,
  .rm-footer-hint {
    display: none;
  }
  .rm-footer {
    padding: 12px 16px;
    justify-content: stretch;
  }
  .rm-skip-btn {
    width: 100%;
  }
}

@media (max-height: 540px) {
  .rm-overlay {
    padding: 8px 12px;
  }
  .rm-frame {
    max-height: calc(100dvh - 16px);
  }
  .rm-panel {
    max-height: calc(100dvh - 18px);
  }
  .rm-header {
    padding: 10px 16px;
  }
  .rm-title {
    font-size: 17px;
  }
  .rm-body {
    padding: 12px 16px;
  }
  .rm-card-top {
    padding: 9px 12px;
  }
  .rm-card-main {
    padding: 10px 12px;
    gap: 7px;
  }
  .rm-footer {
    padding: 9px 16px;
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

function parseSlotKey(key: string): number {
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

export class RelicModal {
  private readonly callbacks: RelicModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly quotaEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly skipBonusEl: HTMLElement;

  private openState = false;
  private currentChoices: RelicId[] = [];

  constructor(callbacks: RelicModalCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'rm-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'rm-modal-title');

    const frame = document.createElement('div');
    frame.className = 'rm-frame';

    const panel = document.createElement('div');
    panel.className = 'rm-panel';

    // Header
    const header = document.createElement('header');
    header.className = 'rm-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'rm-head-left';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'rm-eyebrow';
    eyebrow.append(createIconElement('relic', 'rm-eyebrow-icon'));
    const eyebrowText = document.createElement('span');
    eyebrowText.textContent = 'RELIC VAULT // PRISM EXTRACTION';
    eyebrow.appendChild(eyebrowText);

    const titleRow = document.createElement('div');
    titleRow.className = 'rm-title-row';

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'rm-modal-title';
    this.titleEl.className = 'rm-title';
    this.titleEl.textContent = DEFAULT_CONTEXT_TITLE;

    const subtitle = document.createElement('span');
    subtitle.className = 'rm-subtitle';
    subtitle.textContent = '择一接入战舰奇物总线';

    titleRow.append(this.titleEl, subtitle);
    headLeft.append(eyebrow, titleRow);

    const headRight = document.createElement('div');
    headRight.className = 'rm-head-right';

    const kbdStrip = document.createElement('div');
    kbdStrip.className = 'rm-kbd-strip';
    const kbdLead = document.createElement('span');
    kbdLead.textContent = '快选';
    kbdStrip.appendChild(kbdLead);
    for (const digit of ['1', '2', '3']) {
      const k = document.createElement('span');
      k.className = 'rm-kbd';
      k.textContent = digit;
      kbdStrip.appendChild(k);
    }

    this.quotaEl = document.createElement('span');
    this.quotaEl.className = 'rm-quota-badge';
    this.quotaEl.textContent = '3 选 1';

    headRight.append(kbdStrip, this.quotaEl);
    header.append(headLeft, headRight);

    // Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'rm-body';

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'rm-grid';
    this.bodyEl.appendChild(this.gridEl);

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'rm-footer';

    const footerHint = document.createElement('span');
    footerHint.className = 'rm-footer-hint';
    footerHint.textContent = '按数字键 1 / 2 / 3 或点击战术卡立即装配';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className = 'rm-skip-btn';
    this.skipBtn.appendChild(createIconElement('dust'));

    const skipLabelPrefix = document.createElement('span');
    skipLabelPrefix.textContent = '跳过并转化为';
    this.skipBonusEl = document.createElement('span');
    this.skipBonusEl.className = 'rm-skip-bonus';
    this.skipBonusEl.textContent = `+${DEFAULT_DUST_SKIP_BONUS}`;
    const skipLabelSuffix = document.createElement('span');
    skipLabelSuffix.textContent = '星尘碎屑';

    this.skipBtn.append(skipLabelPrefix, this.skipBonusEl, skipLabelSuffix);
    this.skipBtn.addEventListener('click', () => this.triggerSkip());
    this.skipBtn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    footer.append(footerHint, this.skipBtn);

    panel.append(header, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(
    choices: readonly RelicId[],
    contextTitle = DEFAULT_CONTEXT_TITLE,
    dustSkipBonus = DEFAULT_DUST_SKIP_BONUS,
  ): void {
    this.currentChoices = choices.slice(0, 3);
    this.titleEl.textContent = contextTitle.trim() || DEFAULT_CONTEXT_TITLE;
    this.quotaEl.textContent =
      this.currentChoices.length > 0 ? `${this.currentChoices.length} 选 1` : '奇物库满编';
    const safeBonus = Math.max(0, Math.round(dustSkipBonus));
    this.skipBonusEl.textContent = `+${safeBonus}`;

    this.renderCards();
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
    const idx = parseSlotKey(key);
    if (idx < 0 || idx >= this.currentChoices.length) return false;
    this.triggerPick(this.currentChoices[idx]);
    return true;
  }

  dispose(): void {
    this.close();
    this.currentChoices = [];
    this.overlay.remove();
  }

  private triggerPick(id: RelicId): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onPick(id);
  }

  private triggerSkip(): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onSkip();
  }

  private renderCards(): void {
    this.gridEl.textContent = '';

    if (this.currentChoices.length === 0) {
      this.gridEl.dataset.count = '1';
      const empty = document.createElement('div');
      empty.className = 'rm-empty';
      empty.textContent = '全部棱镜奇物已收录，请点击下方按钮转化为星尘碎屑。';
      this.gridEl.appendChild(empty);
      return;
    }

    this.gridEl.dataset.count = String(this.currentChoices.length);

    for (let i = 0; i < this.currentChoices.length; i++) {
      const id = this.currentChoices[i];
      const def = getRelicDef(id);
      if (!def) continue;
      this.gridEl.appendChild(this.buildCard(def, i));
    }
  }

  private buildCard(def: RelicDef, index: number): HTMLButtonElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'rm-card';
    card.dataset.rarity = def.rarity;
    card.dataset.relicId = def.id;

    // Card Top
    const top = document.createElement('div');
    top.className = 'rm-card-top';

    const topLeft = document.createElement('div');
    topLeft.className = 'rm-card-head-left';

    const iconBox = document.createElement('span');
    iconBox.className = 'rm-icon-box';
    iconBox.appendChild(createIconElement('relic'));

    const rarityStack = document.createElement('div');
    rarityStack.className = 'rm-rarity-stack';

    const rarityCode = document.createElement('span');
    rarityCode.className = 'rm-rarity-code';
    rarityCode.textContent = RARITY_CODE[def.rarity];

    const rarityLabel = document.createElement('span');
    rarityLabel.className = 'rm-rarity-label';
    rarityLabel.textContent = RELIC_RARITY_LABELS[def.rarity];

    rarityStack.append(rarityCode, rarityLabel);
    topLeft.append(iconBox, rarityStack);

    const hotkey = document.createElement('span');
    hotkey.className = 'rm-card-hotkey';
    hotkey.textContent = `0${index + 1}`;

    top.append(topLeft, hotkey);

    // Card Main
    const main = document.createElement('div');
    main.className = 'rm-card-main';

    const identity = document.createElement('div');
    identity.className = 'rm-identity';

    const nameEl = document.createElement('h3');
    nameEl.className = 'rm-name';
    nameEl.textContent = def.name;

    const enNameEl = document.createElement('span');
    enNameEl.className = 'rm-en-name';
    enNameEl.textContent = def.enName;

    identity.append(nameEl, enNameEl);

    const divider = document.createElement('div');
    divider.className = 'rm-divider';

    const linesEl = document.createElement('ul');
    linesEl.className = 'rm-lines';
    const lines = def.effectLines.length > 0 ? def.effectLines : [def.summary];
    for (let j = 0; j < lines.length; j++) {
      const li = document.createElement('li');
      li.className = 'rm-line';
      setRichText(li, lines[j]);
      linesEl.appendChild(li);
    }

    const flavorEl = document.createElement('p');
    flavorEl.className = 'rm-flavor';
    flavorEl.textContent = def.flavor;

    main.append(identity, divider, linesEl, flavorEl);

    // Card Bottom CTA Strip
    const cta = document.createElement('div');
    cta.className = 'rm-card-cta';

    const ctaText = document.createElement('span');
    ctaText.textContent = '接入奇物总线';

    const ctaTag = document.createElement('span');
    ctaTag.className = 'rm-card-cta-tag';
    ctaTag.textContent = `KEY ${index + 1}`;

    cta.append(ctaText, ctaTag);

    card.append(top, main, cta);
    card.addEventListener('click', () => this.triggerPick(def.id));
    card.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    return card;
  }
}
