import { createIconElement, type IconName } from './icons.ts';
import { setRichText } from './richText.ts';

export interface EncounterChoiceView {
  readonly index: number;
  readonly label: string;
  readonly hint: string;
  readonly tone?: 'safe' | 'risk' | 'mystery';
}

export interface EncounterView {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly sectorTag: string;
  readonly situation: string;
  readonly choices: readonly EncounterChoiceView[];
}

export interface EncounterModalCallbacks {
  readonly onChoose: (choiceIndex: number) => void;
  readonly onHover?: () => void;
}

type EncounterTone = 'safe' | 'risk' | 'mystery';

interface ToneVisualSpec {
  readonly badge: string;
  readonly code: string;
  readonly icon: IconName;
  readonly cta: string;
}

const STYLE_ID = 'ps-encounter-modal-styles';

const TONE_SPECS: Readonly<Record<EncounterTone, ToneVisualSpec>> = {
  safe: {
    badge: '稳妥协议',
    code: 'SAFE',
    icon: 'shield',
    cta: '执行稳妥方案',
  },
  risk: {
    badge: '高危干预',
    code: 'RISK',
    icon: 'warning',
    cta: '承担风险执行',
  },
  mystery: {
    badge: '异象解析',
    code: 'ANOMALY',
    icon: 'rift',
    cta: '接入异常信号',
  },
};

const COST_HINT_PATTERN =
  /代价|损失|失去|扣除|消耗|承受|降低|减少|削减|契约|诅咒|警报|伏击|受损|折损|自损|-\s*\{?\d/;

const MODAL_STYLES = `
.em-overlay {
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

.em-overlay.hidden {
  display: none !important;
}

.em-frame {
  width: min(820px, 100%);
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
  animation: em-enter 0.2s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes em-enter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.em-panel {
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

.em-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--accent) 36%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

.em-header {
  position: relative;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 24px 14px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.em-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.em-signal-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent-bright, var(--accent));
}

.em-signal-icon {
  width: 15px;
  height: 15px;
  color: var(--accent-bright, var(--accent));
}

.em-header-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.em-sector-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--text);
}

.em-sector-tag svg {
  width: 13px;
  height: 13px;
  color: var(--accent);
}

.em-kbd-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.em-kbd {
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

.em-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.em-title {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.25;
}

.em-lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 9px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 44%, var(--hairline));
  background: color-mix(in srgb, var(--accent) 10%, var(--surface));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--accent-bright, var(--accent));
}

.em-lock-pip {
  width: 6px;
  height: 6px;
  background: var(--accent-bright, var(--accent));
  animation: em-pip-blink 1.4s steps(2, end) infinite;
}

@keyframes em-pip-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.28;
  }
}

/* Precision optical radar pulse line separating header from transcript */
.em-radar-track {
  position: relative;
  flex-shrink: 0;
  height: 3px;
  background: var(--hairline, rgba(255, 255, 255, 0.14));
  overflow: hidden;
}

.em-radar-track::before {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    90deg,
    transparent 0,
    transparent 18px,
    var(--surface-sunk, rgba(3, 11, 16, 0.96)) 18px,
    var(--surface-sunk, rgba(3, 11, 16, 0.96)) 20px
  );
  z-index: 2;
  pointer-events: none;
}

.em-radar-pulse {
  position: absolute;
  top: 0;
  left: 0;
  width: 30%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--accent) 55%,
    var(--accent-bright, var(--accent)) 92%,
    transparent 100%
  );
  animation: em-radar-sweep 2.8s cubic-bezier(0.35, 0.05, 0.65, 0.95) infinite;
}

@keyframes em-radar-sweep {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(440%);
  }
}

.em-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px 24px 20px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.em-body::-webkit-scrollbar {
  width: 6px;
}

.em-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

/* Dark recessed black-box situation readout */
.em-terminal-box {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px 16px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 2px solid var(--accent-bright, var(--accent));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%);
}

.em-terminal-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--muted);
  text-transform: uppercase;
}

.em-terminal-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
}

.em-terminal-tag svg {
  width: 13px;
  height: 13px;
}

.em-situation {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.em-situation-line {
  margin: 0;
  font-size: 14px;
  line-height: 1.72;
  letter-spacing: 0.02em;
  color: var(--text);
}

.em-choices-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.em-choices-label {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--muted);
  text-transform: uppercase;
}

.em-choices-count {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: var(--accent);
}

.em-choices {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.em-choice {
  --em-tone: var(--accent);
  appearance: none;
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  text-align: left;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  border-left: 3px solid var(--em-tone);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  overflow: hidden;
  clip-path: polygon(
    0 0,
    calc(100% - 14px) 0,
    100% 14px,
    100% 100%,
    10px 100%,
    0 calc(100% - 10px)
  );
  transition:
    transform 0.15s cubic-bezier(0.2, 0.9, 0.25, 1),
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.em-choice[data-tone='safe'] {
  --em-tone: var(--accent);
}

.em-choice[data-tone='risk'] {
  --em-tone: var(--danger);
}

.em-choice[data-tone='mystery'] {
  --em-tone: var(--rarity-abyssal, var(--shard));
}

.em-choice::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    115deg,
    transparent 35%,
    color-mix(in srgb, var(--em-tone) 16%, transparent) 48%,
    color-mix(in srgb, var(--text) 8%, transparent) 50%,
    transparent 62%
  );
  transform: translateX(-125%);
  transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.em-choice:hover,
.em-choice:focus-visible {
  outline: none;
  transform: translateX(3px);
  border-color: var(--em-tone);
  background: color-mix(in srgb, var(--em-tone) 10%, var(--surface-elevated, rgba(11, 32, 40, 0.96)));
}

.em-choice:hover::after,
.em-choice:focus-visible::after {
  transform: translateX(125%);
}

.em-choice:active {
  transform: translateX(1px);
}

.em-choice-lead {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.em-choice-key {
  min-width: 34px;
  height: 34px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--em-tone) 54%, var(--hairline));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 800;
  color: var(--em-tone);
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.em-choice:hover .em-choice-key,
.em-choice:focus-visible .em-choice-key {
  background: var(--em-tone);
  border-color: var(--em-tone);
  color: var(--ink-on-accent, #041016);
}

.em-choice-icon {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: color-mix(in srgb, var(--em-tone) 12%, var(--surface-sunk));
  color: var(--em-tone);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}

.em-choice-icon svg {
  width: 17px;
  height: 17px;
}

.em-choice-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.em-choice-title-row {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.em-choice-label {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: var(--text);
  line-height: 1.3;
}

.em-choice-tone-badge {
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--em-tone) 46%, transparent);
  background: color-mix(in srgb, var(--em-tone) 14%, var(--surface-sunk));
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--em-tone);
}

.em-choice-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  align-items: baseline;
}

.em-hint-seg {
  position: relative;
  padding-left: 11px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--muted);
}

.em-hint-seg::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.56em;
  width: 5px;
  height: 5px;
  transform: rotate(45deg);
  background: var(--accent-bright, var(--accent));
}

.em-hint-seg[data-polarity='gain'] {
  color: color-mix(in srgb, var(--accent-bright, var(--accent)) 28%, var(--text));
}

.em-hint-seg[data-polarity='gain']::before {
  background: var(--accent-bright, var(--accent));
}

.em-hint-seg[data-polarity='cost'] {
  color: color-mix(in srgb, var(--danger) 55%, var(--text));
}

.em-hint-seg[data-polarity='cost']::before {
  background: var(--danger);
}

.em-hint-seg[data-polarity='mystery'] {
  color: color-mix(in srgb, var(--rarity-abyssal, var(--shard)) 35%, var(--text));
}

.em-hint-seg[data-polarity='mystery']::before {
  background: var(--rarity-abyssal, var(--shard));
}

.em-choice-cta {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 11px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--em-tone) 38%, var(--hairline));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.9));
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--em-tone);
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.em-choice-cta svg {
  width: 13px;
  height: 13px;
}

.em-choice:hover .em-choice-cta,
.em-choice:focus-visible .em-choice-cta {
  background: var(--em-tone);
  border-color: var(--em-tone);
  color: var(--ink-on-accent, #041016);
}

.em-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.em-footer-hint {
  font-size: 12px;
  color: var(--muted);
}

.em-footer-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--accent);
}

/* Theme-harmonized inline rich text inside EncounterModal */
.em-overlay .kw {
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

.em-overlay .kw-shard,
.em-overlay .kw-crit,
.em-overlay .kw-fire {
  color: var(--shard, var(--accent-2));
}

.em-overlay .kw-dust {
  color: var(--dust, var(--accent-bright));
}

.em-overlay .kw-relic,
.em-overlay .kw-void,
.em-overlay .kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.em-overlay .kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.em-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

@media (max-width: 720px) {
  .em-header {
    padding: 14px 16px 12px;
  }
  .em-body {
    padding: 14px 16px;
  }
  .em-choice {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px 12px;
    padding: 12px;
  }
  .em-choice-cta {
    grid-column: 1 / -1;
    justify-content: space-between;
  }
  .em-kbd-strip,
  .em-footer-hint {
    display: none;
  }
  .em-footer {
    padding: 10px 16px;
    justify-content: flex-end;
  }
}

@media (max-height: 540px) {
  .em-overlay {
    padding: 8px 12px;
  }
  .em-frame {
    max-height: calc(100dvh - 16px);
  }
  .em-panel {
    max-height: calc(100dvh - 18px);
  }
  .em-header {
    padding: 10px 16px 8px;
    gap: 6px;
  }
  .em-title {
    font-size: 17px;
  }
  .em-body {
    padding: 10px 16px;
    gap: 10px;
  }
  .em-terminal-box {
    padding: 10px 12px;
    gap: 6px;
  }
  .em-situation-line {
    font-size: 13px;
    line-height: 1.55;
  }
  .em-choice {
    padding: 10px 12px;
  }
  .em-footer {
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

function parseChoiceSlotKey(key: string): number {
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
    case '4':
    case 'Digit4':
    case 'Numpad4':
      return 3;
    default:
      return -1;
  }
}

function resolveTone(tone?: EncounterChoiceView['tone']): EncounterTone {
  if (tone === 'risk' || tone === 'mystery' || tone === 'safe') {
    return tone;
  }
  return 'safe';
}

function renderHintSegments(
  container: HTMLElement,
  hint: string,
  tone: EncounterTone,
): void {
  container.textContent = '';
  const trimmed = hint.trim();
  if (!trimmed) return;

  const segments = trimmed
    .split(/\s*(?:\n|[|｜]|；|\/(?=\s))\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  const list = segments.length > 0 ? segments : [trimmed];
  for (let i = 0; i < list.length; i++) {
    const segText = list[i];
    const seg = document.createElement('span');
    seg.className = 'em-hint-seg';

    if (COST_HINT_PATTERN.test(segText)) {
      seg.dataset.polarity = 'cost';
    } else if (tone === 'mystery' && list.length === 1) {
      seg.dataset.polarity = 'mystery';
    } else {
      seg.dataset.polarity = 'gain';
    }

    setRichText(seg, segText);
    container.appendChild(seg);
  }
}

export class EncounterModal {
  private readonly callbacks: EncounterModalCallbacks;
  private readonly overlay: HTMLElement;
  private readonly signalCodeEl: HTMLElement;
  private readonly sectorTagTextEl: HTMLElement;
  private readonly kbdStripEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly transcriptIdEl: HTMLElement;
  private readonly situationEl: HTMLElement;
  private readonly choicesCountEl: HTMLElement;
  private readonly choicesEl: HTMLElement;
  private readonly footerCodeEl: HTMLElement;

  private openState = false;
  private currentChoices: EncounterChoiceView[] = [];

  constructor(callbacks: EncounterModalCallbacks) {
    this.callbacks = callbacks;
    ensureStyles();

    this.overlay = document.createElement('div');
    this.overlay.className = 'em-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'em-modal-title');

    const frame = document.createElement('div');
    frame.className = 'em-frame';

    const panel = document.createElement('div');
    panel.className = 'em-panel';

    // Header
    const header = document.createElement('header');
    header.className = 'em-header';

    const headerTop = document.createElement('div');
    headerTop.className = 'em-header-top';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'em-signal-eyebrow';
    eyebrow.appendChild(createIconElement('beacon', 'em-signal-icon'));
    this.signalCodeEl = document.createElement('span');
    this.signalCodeEl.textContent = 'DEEP-SPACE SIGNAL // SIG-00';
    eyebrow.appendChild(this.signalCodeEl);

    const headerMeta = document.createElement('div');
    headerMeta.className = 'em-header-meta';

    const sectorTag = document.createElement('span');
    sectorTag.className = 'em-sector-tag';
    sectorTag.appendChild(createIconElement('starport'));
    this.sectorTagTextEl = document.createElement('span');
    this.sectorTagTextEl.textContent = '深空扇区';
    sectorTag.appendChild(this.sectorTagTextEl);

    this.kbdStripEl = document.createElement('div');
    this.kbdStripEl.className = 'em-kbd-strip';

    headerMeta.append(sectorTag, this.kbdStripEl);
    headerTop.append(eyebrow, headerMeta);

    const titleRow = document.createElement('div');
    titleRow.className = 'em-title-row';

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'em-modal-title';
    this.titleEl.className = 'em-title';
    this.titleEl.textContent = '未知深空信号';

    const lockBadge = document.createElement('span');
    lockBadge.className = 'em-lock-badge';
    const lockPip = document.createElement('span');
    lockPip.className = 'em-lock-pip';
    const lockText = document.createElement('span');
    lockText.textContent = 'BLACKBOX LOCK';
    lockBadge.append(lockPip, lockText);

    titleRow.append(this.titleEl, lockBadge);
    header.append(headerTop, titleRow);

    // Animated radar pulse line
    const radarTrack = document.createElement('div');
    radarTrack.className = 'em-radar-track';
    radarTrack.setAttribute('aria-hidden', 'true');
    const radarPulse = document.createElement('div');
    radarPulse.className = 'em-radar-pulse';
    radarTrack.appendChild(radarPulse);

    // Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'em-body';

    const terminalBox = document.createElement('section');
    terminalBox.className = 'em-terminal-box';

    const terminalBar = document.createElement('div');
    terminalBar.className = 'em-terminal-bar';

    const terminalTag = document.createElement('span');
    terminalTag.className = 'em-terminal-tag';
    terminalTag.appendChild(createIconElement('lore'));
    const terminalTagText = document.createElement('span');
    terminalTagText.textContent = 'INTERCEPTED BLACKBOX TRANSCRIPT';
    terminalTag.appendChild(terminalTagText);

    this.transcriptIdEl = document.createElement('span');
    this.transcriptIdEl.textContent = 'ID // UNKNOWN';

    terminalBar.append(terminalTag, this.transcriptIdEl);

    this.situationEl = document.createElement('div');
    this.situationEl.className = 'em-situation';

    terminalBox.append(terminalBar, this.situationEl);

    const choicesHead = document.createElement('div');
    choicesHead.className = 'em-choices-head';

    const choicesLabel = document.createElement('span');
    choicesLabel.className = 'em-choices-label';
    choicesLabel.textContent = '响应指令集 // TACTICAL RESPONSE';

    this.choicesCountEl = document.createElement('span');
    this.choicesCountEl.className = 'em-choices-count';
    this.choicesCountEl.textContent = '0 项待决';

    choicesHead.append(choicesLabel, this.choicesCountEl);

    this.choicesEl = document.createElement('div');
    this.choicesEl.className = 'em-choices';

    this.bodyEl.append(terminalBox, choicesHead, this.choicesEl);

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'em-footer';

    const footerHint = document.createElement('span');
    footerHint.className = 'em-footer-hint';
    footerHint.textContent = '按数字键 1 / 2 / 3 或点击战术按钮确认深空抉择';

    this.footerCodeEl = document.createElement('span');
    this.footerCodeEl.className = 'em-footer-code';
    this.footerCodeEl.textContent = 'UPLINK // SIG-00';

    footer.append(footerHint, this.footerCodeEl);

    panel.append(header, radarTrack, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);
  }

  open(view: EncounterView): void {
    const code = view.code.trim() || 'SIG-00';
    this.signalCodeEl.textContent = `DEEP-SPACE SIGNAL // ${code}`;
    this.sectorTagTextEl.textContent = view.sectorTag.trim() || '深空扇区';
    this.titleEl.textContent = view.title.trim() || '未知深空信号';
    this.transcriptIdEl.textContent = `LOG // ${(view.id.trim() || code).toUpperCase()}`;
    this.footerCodeEl.textContent = `UPLINK // ${code}`;

    this.renderSituation(view.situation);
    this.currentChoices = view.choices.slice();
    this.choicesCountEl.textContent = `${this.currentChoices.length} 项待决`;
    this.syncKbdStrip(this.currentChoices.length);
    this.renderChoices();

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
    const slot = parseChoiceSlotKey(key);
    if (slot < 0 || slot >= this.currentChoices.length) return false;
    this.triggerChoice(this.currentChoices[slot]);
    return true;
  }

  dispose(): void {
    this.close();
    this.currentChoices = [];
    this.overlay.remove();
  }

  private triggerChoice(choice: EncounterChoiceView): void {
    if (!this.openState) return;
    this.close();
    this.callbacks.onChoose(choice.index);
  }

  private syncKbdStrip(count: number): void {
    this.kbdStripEl.textContent = '';
    if (count <= 0) return;
    const lead = document.createElement('span');
    lead.textContent = '快选';
    this.kbdStripEl.appendChild(lead);
    const limit = Math.min(4, count);
    for (let i = 1; i <= limit; i++) {
      const kbd = document.createElement('span');
      kbd.className = 'em-kbd';
      kbd.textContent = String(i);
      this.kbdStripEl.appendChild(kbd);
    }
  }

  private renderSituation(situation: string): void {
    this.situationEl.textContent = '';
    const lines = situation
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const effective = lines.length > 0 ? lines : ['黑匣子信号已解调，等待舰长下达响应指令。'];
    for (let i = 0; i < effective.length; i++) {
      const p = document.createElement('p');
      p.className = 'em-situation-line';
      setRichText(p, effective[i]);
      this.situationEl.appendChild(p);
    }
  }

  private renderChoices(): void {
    this.choicesEl.textContent = '';

    for (let i = 0; i < this.currentChoices.length; i++) {
      const choice = this.currentChoices[i];
      const tone = resolveTone(choice.tone);
      const spec = TONE_SPECS[tone];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'em-choice';
      btn.dataset.tone = tone;
      btn.dataset.choiceIndex = String(choice.index);

      const lead = document.createElement('div');
      lead.className = 'em-choice-lead';

      const keyBadge = document.createElement('span');
      keyBadge.className = 'em-choice-key';
      keyBadge.textContent = `[${i + 1}]`;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'em-choice-icon';
      iconWrap.appendChild(createIconElement(spec.icon));

      lead.append(keyBadge, iconWrap);

      const main = document.createElement('div');
      main.className = 'em-choice-main';

      const titleRow = document.createElement('div');
      titleRow.className = 'em-choice-title-row';

      const labelEl = document.createElement('span');
      labelEl.className = 'em-choice-label';
      setRichText(labelEl, choice.label);

      const toneBadge = document.createElement('span');
      toneBadge.className = 'em-choice-tone-badge';
      toneBadge.textContent = spec.badge;

      titleRow.append(labelEl, toneBadge);

      const hintsEl = document.createElement('div');
      hintsEl.className = 'em-choice-hints';
      renderHintSegments(hintsEl, choice.hint, tone);

      main.append(titleRow, hintsEl);

      const cta = document.createElement('span');
      cta.className = 'em-choice-cta';
      const ctaLabel = document.createElement('span');
      ctaLabel.textContent = spec.cta;
      cta.append(ctaLabel, createIconElement('play'));

      btn.append(lead, main, cta);
      btn.addEventListener('click', () => this.triggerChoice(choice));
      btn.addEventListener('pointerenter', () => this.callbacks.onHover?.());

      this.choicesEl.appendChild(btn);
    }
  }
}
