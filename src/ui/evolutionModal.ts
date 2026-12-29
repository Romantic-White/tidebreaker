import {
  getWeaponEvolutionDef,
  type WeaponEvolutionDef,
  type WeaponEvolutionId,
} from '../config/evolutions.ts';
import { ARCHETYPE_ICON_MAP, createIconElement, type IconName } from './icons.ts';
import { setRichText } from './richText.ts';

export interface EvolutionModalCallbacks {
  readonly onPick: (id: WeaponEvolutionId) => void;
  readonly onHover?: () => void;
}

export interface EvolutionModalContext {
  readonly hullName?: string;
  readonly weaponName?: string;
  readonly triggerLevel?: number;
  readonly ownedCount?: number;
}

const STYLE_ID = 'ps-evolution-modal-styles';

const EVOLUTION_ICONS: Readonly<Record<WeaponEvolutionId, IconName>> = {
  evo_prism_split: 'arch_beam',
  evo_homing_arc: 'aim_auto',
  evo_heavy_shatter: 'arch_blast',
  evo_polarity_twin: 'arch_lightning',
  evo_overcharge_burst: 'overclock',
  evo_ricochet_wall: 'arch_barrage',
  evo_execute_core: 'arch_blade',
  evo_vortex_shell: 'rift',
  evo_tempo_ramp: 'speed',
};

const EVOLUTION_DIRECTION_TAGS: Readonly<Record<WeaponEvolutionId, string>> = {
  evo_prism_split: '裂束折射',
  evo_homing_arc: '磁导追踪',
  evo_heavy_shatter: '重型碎甲',
  evo_polarity_twin: '双极共振',
  evo_overcharge_burst: '超载贯通',
  evo_ricochet_wall: '跳弹棱网',
  evo_execute_core: '残血斩杀',
  evo_vortex_shell: '微奇点聚敌',
  evo_tempo_ramp: '狂热提速',
};

const MODAL_STYLES = `
.ev-overlay {
  position: fixed;
  inset: 0;
  z-index: 46;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.86);
  font-family: inherit;
  color: var(--text);
}

.ev-overlay.hidden {
  display: none !important;
}

.ev-frame {
  width: min(1040px, 100%);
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
  animation: ev-panel-enter 0.16s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes ev-panel-enter {
  from {
    opacity: 0.92;
    transform: translateY(8px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.ev-panel {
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

.ev-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--shard, var(--accent-2)) 0%,
    var(--accent-bright, var(--accent)) 42%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

.ev-header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 14px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.ev-head-left {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ev-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--shard, var(--accent-bright));
}

.ev-eyebrow-icon {
  width: 14px;
  height: 14px;
  color: var(--shard, var(--accent-bright));
}

.ev-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.ev-title {
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: var(--text);
  line-height: 1.2;
}

.ev-weapon-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 48%, var(--hairline));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  font-size: 12px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.ev-weapon-pill svg {
  width: 13px;
  height: 13px;
}

.ev-head-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ev-kbd-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.ev-kbd {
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

.ev-tier-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard) 55%, var(--border));
  background: color-mix(in srgb, var(--shard) 12%, var(--surface-elevated));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--shard, var(--accent-2));
}

.ev-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px 24px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.ev-body::-webkit-scrollbar {
  width: 6px;
}

.ev-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

.ev-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

.ev-grid[data-count='1'] {
  grid-template-columns: minmax(280px, 420px);
  justify-content: center;
}

.ev-grid[data-count='2'] {
  grid-template-columns: repeat(2, minmax(0, 390px));
  justify-content: center;
}

/* Instant full-brightness chamfered prism card (zero dark-gray fade-in lag) */
.ev-card {
  --ev-accent: var(--accent-bright, var(--accent));
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--ev-accent) 46%, var(--hairline));
  border-top: 3px solid var(--ev-accent);
  border-left: 3px solid var(--ev-accent);
  border-radius: 2px;
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  overflow: hidden;
  opacity: 1;
  clip-path: polygon(
    0 0,
    calc(100% - 16px) 0,
    100% 16px,
    100% 100%,
    10px 100%,
    0 calc(100% - 10px)
  );
  transition:
    transform 0.15s cubic-bezier(0.2, 0.9, 0.25, 1),
    border-color 0.15s ease,
    background-color 0.15s ease;
}

html[data-theme='umbra'] .ev-card {
  --ev-accent: var(--shard, #f5c451);
}

html[data-theme='umbra'] .ev-card:nth-child(2) {
  --ev-accent: var(--accent-2, #fff3d6);
}

html[data-theme='umbra'] .ev-card:nth-child(3) {
  --ev-accent: var(--contag, #ff8c38);
}

.ev-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    118deg,
    transparent 34%,
    color-mix(in srgb, var(--ev-accent) 18%, transparent) 48%,
    color-mix(in srgb, var(--text) 10%, transparent) 50%,
    transparent 62%
  );
  transform: translateX(-125%);
  transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.ev-card:hover,
.ev-card:focus-visible {
  outline: none;
  transform: translateY(-3px);
  border-color: var(--ev-accent);
  background: color-mix(in srgb, var(--ev-accent) 10%, var(--surface-elevated, rgba(11, 32, 40, 0.96)));
}

.ev-card:hover::after,
.ev-card:focus-visible::after {
  transform: translateX(125%);
}

.ev-card:active {
  transform: translateY(-1px);
}

.ev-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 15px 11px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.8));
}

.ev-card-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ev-icon-box {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--ev-accent) 58%, var(--hairline));
  background: color-mix(in srgb, var(--ev-accent) 14%, var(--surface-sunk, rgba(3, 11, 16, 0.94)));
  color: var(--ev-accent);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}

.ev-icon-box svg {
  width: 20px;
  height: 20px;
}

.ev-meta-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ev-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.ev-dir-label {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--ev-accent);
}

.ev-card-hotkey {
  flex-shrink: 0;
  min-width: 30px;
  height: 26px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--ev-accent) 44%, var(--hairline));
  background: var(--surface, rgba(6, 20, 26, 0.94));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ev-accent);
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.ev-card:hover .ev-card-hotkey,
.ev-card:focus-visible .ev-card-hotkey {
  background: var(--ev-accent);
  border-color: var(--ev-accent);
  color: var(--ink-on-accent, #041016);
}

.ev-card-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px 16px 12px;
}

.ev-identity {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ev-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ev-name {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: var(--text);
  line-height: 1.25;
}

.ev-arch-tag {
  flex-shrink: 0;
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--ev-accent) 42%, var(--hairline));
  background: var(--surface-sunk);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ev-accent);
}

.ev-en-name {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--muted);
  text-transform: uppercase;
}

.ev-divider {
  position: relative;
  height: 1px;
  background: var(--hairline, rgba(255, 255, 255, 0.12));
}

.ev-divider::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 34px;
  height: 2px;
  background: var(--ev-accent);
}

.ev-lines {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ev-line {
  position: relative;
  padding-left: 14px;
  font-size: 13px;
  line-height: 1.56;
  color: var(--text);
}

.ev-line::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.56em;
  width: 5px;
  height: 5px;
  background: var(--ev-accent);
  transform: rotate(45deg);
}

.ev-flavor {
  margin: auto 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.1));
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--muted);
}

.ev-card-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.88));
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--ev-accent);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.ev-card-cta-tag {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  opacity: 0.82;
}

.ev-card:hover .ev-card-cta,
.ev-card:focus-visible .ev-card-cta {
  background: var(--ev-accent);
  color: var(--ink-on-accent, #041016);
}

.ev-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.ev-footer-hint {
  font-size: 12px;
  color: var(--muted);
}

.ev-footer-note {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--shard, var(--accent-bright));
}

/* Theme-harmonized inline rich text inside EvolutionModal */
.ev-overlay .kw {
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

.ev-overlay .kw-shard,
.ev-overlay .kw-crit,
.ev-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.ev-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.ev-overlay .kw-relic,
.ev-overlay .kw-void,
.ev-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.ev-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.ev-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

@media (max-width: 820px) {
  .ev-header {
    padding: 14px 16px 12px;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .ev-body {
    padding: 14px 16px;
  }
  .ev-grid,
  .ev-grid[data-count='2'] {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .ev-kbd-strip,
  .ev-footer-hint {
    display: none;
  }
  .ev-footer {
    padding: 10px 16px;
    justify-content: flex-end;
  }
}

@media (max-height: 540px) {
  .ev-overlay {
    padding: 8px 12px;
  }
  .ev-frame {
    max-height: calc(100dvh - 16px);
  }
  .ev-panel {
    max-height: calc(100dvh - 18px);
  }
  .ev-header {
    padding: 10px 16px;
  }
  .ev-title {
    font-size: 17px;
  }
  .ev-body {
    padding: 12px 16px;
  }
  .ev-card-top {
    padding: 9px 12px;
  }
  .ev-card-main {
    padding: 10px 12px;
    gap: 7px;
  }
  .ev-footer {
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

export class EvolutionModal {
  private readonly callbacks: EvolutionModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly weaponPillTextEl: HTMLElement;
  private readonly tierBadgeEl: HTMLElement;
  private readonly kbdStripEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly footerNoteEl: HTMLElement;

  private openState = false;
  private currentChoices: WeaponEvolutionId[] = [];

  constructor(callbacks: EvolutionModalCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'ev-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'ev-modal-title');

    const frame = document.createElement('div');
    frame.className = 'ev-frame';

    const panel = document.createElement('div');
    panel.className = 'ev-panel';

    // Header
    const header = document.createElement('header');
    header.className = 'ev-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'ev-head-left';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'ev-eyebrow';
    eyebrow.appendChild(createIconElement('overclock', 'ev-eyebrow-icon'));
    const eyebrowText = document.createElement('span');
    eyebrowText.textContent = 'WEAPON EVOLUTION // 主炮形态永久进化';
    eyebrow.appendChild(eyebrowText);

    const titleRow = document.createElement('div');
    titleRow.className = 'ev-title-row';

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'ev-modal-title';
    this.titleEl.className = 'ev-title';
    this.titleEl.textContent = '主炮形态进化';

    const weaponPill = document.createElement('span');
    weaponPill.className = 'ev-weapon-pill';
    weaponPill.appendChild(createIconElement('firepower'));
    this.weaponPillTextEl = document.createElement('span');
    this.weaponPillTextEl.textContent = '标准主炮';
    weaponPill.appendChild(this.weaponPillTextEl);

    titleRow.append(this.titleEl, weaponPill);
    headLeft.append(eyebrow, titleRow);

    const headRight = document.createElement('div');
    headRight.className = 'ev-head-right';

    this.kbdStripEl = document.createElement('div');
    this.kbdStripEl.className = 'ev-kbd-strip';

    this.tierBadgeEl = document.createElement('span');
    this.tierBadgeEl.className = 'ev-tier-badge';
    this.tierBadgeEl.textContent = 'LV.05 进化节点';

    headRight.append(this.kbdStripEl, this.tierBadgeEl);
    header.append(headLeft, headRight);

    // Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'ev-body';

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'ev-grid';
    this.bodyEl.appendChild(this.gridEl);

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'ev-footer';

    const footerHint = document.createElement('span');
    footerHint.className = 'ev-footer-hint';
    footerHint.textContent = '按数字键 1 / 2 / 3 或点击卡片永久改写本局主炮弹道形态';

    this.footerNoteEl = document.createElement('span');
    this.footerNoteEl.className = 'ev-footer-note';
    this.footerNoteEl.textContent = 'PERMANENT WEAPON MUTATION';

    footer.append(footerHint, this.footerNoteEl);

    panel.append(header, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(
    choices: readonly WeaponEvolutionId[],
    context: EvolutionModalContext = {},
  ): void {
    this.currentChoices = choices.slice(0, 3);

    const hullPart = context.hullName?.trim() || '拦截战舰';
    const weaponPart = context.weaponName?.trim() || '主炮核心';
    this.weaponPillTextEl.textContent = `${hullPart} · ${weaponPart}`;

    const lv = context.triggerLevel;
    const ownedCount = Math.max(0, Math.floor(context.ownedCount ?? 0));
    if (lv && lv > 0) {
      this.tierBadgeEl.textContent = `LV.${String(Math.floor(lv)).padStart(2, '0')} 进化节点`;
      this.titleEl.textContent = `LV ${Math.floor(lv)} 主炮分支进化`;
    } else {
      this.tierBadgeEl.textContent = '主炮进化 3 选 1';
      this.titleEl.textContent = '主炮分支进化';
    }
    this.footerNoteEl.textContent =
      ownedCount > 0
        ? `已搭载 ${ownedCount} 项形态 · 进化可叠加生效`
        : '本局永久生效 · 可与后续进化叠加';

    this.syncKbdStrip(this.currentChoices.length);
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
    const slot = parseSlotKey(key);
    if (slot < 0 || slot >= this.currentChoices.length) return false;
    this.pickSlot(slot);
    return true;
  }

  dispose(): void {
    this.close();
    this.currentChoices = [];
    this.overlay.remove();
  }

  private pickSlot(slot: number): void {
    if (!this.openState) return;
    const id = this.currentChoices[slot];
    if (!id) return;
    this.close();
    this.callbacks.onPick(id);
  }

  private syncKbdStrip(count: number): void {
    this.kbdStripEl.textContent = '';
    if (count <= 0) return;
    const lead = document.createElement('span');
    lead.textContent = '快选';
    this.kbdStripEl.appendChild(lead);
    const limit = Math.min(3, count);
    for (let i = 1; i <= limit; i++) {
      const k = document.createElement('span');
      k.className = 'ev-kbd';
      k.textContent = String(i);
      this.kbdStripEl.appendChild(k);
    }
  }

  private renderCards(): void {
    this.gridEl.textContent = '';
    this.gridEl.dataset.count = String(Math.max(1, this.currentChoices.length));

    for (let i = 0; i < this.currentChoices.length; i++) {
      const def = getWeaponEvolutionDef(this.currentChoices[i]);
      this.gridEl.appendChild(this.buildCard(def, i));
    }
  }

  private buildCard(def: WeaponEvolutionDef, index: number): HTMLButtonElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ev-card';
    card.dataset.evolutionId = def.id;
    card.style.setProperty('--ev-accent', def.accentColor);

    const top = document.createElement('div');
    top.className = 'ev-card-top';

    const headLeft = document.createElement('div');
    headLeft.className = 'ev-card-head-left';

    const iconBox = document.createElement('span');
    iconBox.className = 'ev-icon-box';
    const iconName = EVOLUTION_ICONS[def.id] ?? ARCHETYPE_ICON_MAP[def.archetype] ?? 'firepower';
    iconBox.appendChild(createIconElement(iconName));

    const metaStack = document.createElement('div');
    metaStack.className = 'ev-meta-stack';

    const codeEl = document.createElement('span');
    codeEl.className = 'ev-code';
    codeEl.textContent = `${def.code} // EVOLUTION`;

    const dirEl = document.createElement('span');
    dirEl.className = 'ev-dir-label';
    dirEl.textContent = EVOLUTION_DIRECTION_TAGS[def.id] ?? def.archetype;

    metaStack.append(codeEl, dirEl);
    headLeft.append(iconBox, metaStack);

    const hotkey = document.createElement('span');
    hotkey.className = 'ev-card-hotkey';
    hotkey.textContent = `[${index + 1}]`;

    top.append(headLeft, hotkey);

    // Main content
    const main = document.createElement('div');
    main.className = 'ev-card-main';

    const identity = document.createElement('div');
    identity.className = 'ev-identity';

    const nameRow = document.createElement('div');
    nameRow.className = 'ev-name-row';

    const nameEl = document.createElement('h3');
    nameEl.className = 'ev-name';
    nameEl.textContent = def.name;

    const archTag = document.createElement('span');
    archTag.className = 'ev-arch-tag';
    archTag.textContent = def.archetype;

    nameRow.append(nameEl, archTag);

    const enEl = document.createElement('span');
    enEl.className = 'ev-en-name';
    enEl.textContent = def.enName;

    identity.append(nameRow, enEl);

    const divider = document.createElement('div');
    divider.className = 'ev-divider';

    const lines = document.createElement('ul');
    lines.className = 'ev-lines';
    const effectList = def.effectLines.length > 0 ? def.effectLines : [def.summary];
    for (let j = 0; j < effectList.length; j++) {
      const li = document.createElement('li');
      li.className = 'ev-line';
      setRichText(li, effectList[j]);
      lines.appendChild(li);
    }

    const flavor = document.createElement('p');
    flavor.className = 'ev-flavor';
    flavor.textContent = def.flavor;

    main.append(identity, divider, lines, flavor);

    // Bottom CTA
    const cta = document.createElement('div');
    cta.className = 'ev-card-cta';
    const ctaText = document.createElement('span');
    ctaText.textContent = '永久搭载此主炮形态';
    const ctaTag = document.createElement('span');
    ctaTag.className = 'ev-card-cta-tag';
    ctaTag.textContent = `KEY ${index + 1}`;
    cta.append(ctaText, ctaTag);

    card.append(top, main, cta);
    card.addEventListener('click', () => this.pickSlot(index));
    card.addEventListener('pointerenter', () => this.callbacks.onHover?.());

    return card;
  }
}
