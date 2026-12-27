import {
  ALL_CHALLENGE_IDS,
  CHALLENGE_PROTOCOLS,
  ChallengeId,
  ChallengeModifiers,
  computeChallengeModifiers,
  formatHullMilestoneProgress,
  getHullDef,
  HullId,
  HullMilestoneProgress,
  INTERCEPTOR_HULLS,
  InterceptorHullDef,
  isHullMilestoneMet,
  loadActiveChallenges,
  loadSelectedHull,
  loadUnlockedHulls,
  saveActiveChallenges,
  saveSelectedHull,
  saveUnlockedHulls,
  syncMilestoneUnlockedHulls,
} from '../config/challenges.ts';
import type { MetaState } from '../storage/meta.ts';
import { setRichText } from './richText.ts';

type ModalSectionTab = 'hulls' | 'protocols';

export interface ChallengeModalState {
  /** Current shard balance (falls back to `meta.shards` if provided). */
  readonly shards?: number;
  /** Optional MetaState shorthand for shards + milestone progress. */
  readonly meta?: MetaState;
  /** Optional milestone progress override (defaults to `meta` fields). */
  readonly progress?: HullMilestoneProgress;
  /** Optional explicit unlocked hulls list (defaults to persisted storage). */
  readonly unlockedHulls?: readonly HullId[];
  /** Optional explicit selected hull (defaults to persisted storage). */
  readonly selectedHull?: HullId;
  /** Optional explicit active challenges (defaults to persisted storage). */
  readonly activeChallenges?: readonly ChallengeId[];
}

export interface ChallengeLoadoutSnapshot {
  readonly selectedHull: HullId;
  readonly activeChallenges: readonly ChallengeId[];
  readonly unlockedHulls: readonly HullId[];
  readonly modifiers: ChallengeModifiers;
}

export interface ChallengeModalCallbacks {
  /**
   * Invoked when the player unlocks a hull by spending shards (`cost > 0`)
   * or claiming a completed milestone (`cost === 0`).
   * Return `false` to cancel the unlock (e.g. if shard deduction failed).
   */
  readonly onUnlockHull?: (hullId: HullId, cost: number) => boolean | void;
  /** Invoked whenever selected hull or active protocol toggles change. */
  readonly onChange?: (snapshot: ChallengeLoadoutSnapshot) => void;
  /** Invoked when the player clicks 「确认出击配置」. */
  readonly onConfirm?: (snapshot: ChallengeLoadoutSnapshot) => void;
  /** Invoked when the modal is dismissed without confirming. */
  readonly onClose?: () => void;
  /** Optional feedback toast hook. */
  readonly onToast?: (message: string) => void;
}

const STYLE_ELEMENT_ID = 'challenge-modal-styles';
const SVG_NS = 'http://www.w3.org/2000/svg';

function formatInt(n: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return safe.toLocaleString('en-US');
}

function buildHullEmblemSvg(hull: InterceptorHullDef): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('class', 'ch-hull-svg');
  svg.setAttribute('aria-hidden', 'true');

  const mk = (tag: string, attrs: Record<string, string>): SVGElement => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  };

  // Subtle geometric outer ring
  svg.appendChild(
    mk('polygon', {
      points: '32,4 58,19 58,45 32,60 6,45 6,19',
      fill: 'rgba(255,255,255,0.03)',
      stroke: hull.accentColor,
      'stroke-opacity': '0.35',
      'stroke-width': '1.2',
    }),
  );

  switch (hull.id) {
    case 'prism01':
      svg.appendChild(
        mk('polygon', {
          points: '52,32 16,14 23,32 16,50',
          fill: hull.accentColor,
          'fill-opacity': '0.26',
          stroke: hull.accentColor,
          'stroke-width': '2',
          'stroke-linejoin': 'round',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '44,32 25,22 29,32 25,42',
          fill: hull.secondaryColor,
          'fill-opacity': '0.88',
        }),
      );
      break;

    case 'auroraX':
      svg.appendChild(
        mk('polygon', {
          points: '55,32 14,10 26,28 10,32 26,36 14,54',
          fill: hull.accentColor,
          'fill-opacity': '0.24',
          stroke: hull.accentColor,
          'stroke-width': '2',
          'stroke-linejoin': 'round',
        }),
      );
      svg.appendChild(
        mk('polyline', {
          points: '18,18 46,32 18,46',
          fill: 'none',
          stroke: hull.secondaryColor,
          'stroke-width': '2.2',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      break;

    case 'heliosV':
      svg.appendChild(
        mk('polygon', {
          points: '53,32 41,15 17,15 12,24 18,32 12,40 17,49 41,49',
          fill: hull.accentColor,
          'fill-opacity': '0.26',
          stroke: hull.accentColor,
          'stroke-width': '2',
          'stroke-linejoin': 'round',
        }),
      );
      svg.appendChild(
        mk('rect', {
          x: '26',
          y: '25',
          width: '20',
          height: '14',
          rx: '3',
          fill: hull.secondaryColor,
          'fill-opacity': '0.85',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '46',
          y1: '32',
          x2: '56',
          y2: '32',
          stroke: '#ffffff',
          'stroke-width': '2.6',
          'stroke-linecap': 'round',
        }),
      );
      break;

    case 'hyperOmega':
      svg.appendChild(
        mk('polygon', {
          points: '32,9 51,32 32,55 13,32',
          fill: hull.accentColor,
          'fill-opacity': '0.2',
          stroke: hull.accentColor,
          'stroke-width': '2',
          'stroke-linejoin': 'round',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '54,32 32,17 10,32 32,47',
          fill: 'none',
          stroke: hull.secondaryColor,
          'stroke-width': '1.8',
          'stroke-linejoin': 'round',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '32',
          r: '7',
          fill: '#ffffff',
          stroke: hull.accentColor,
          'stroke-width': '2.2',
        }),
      );
      break;
  }

  return svg;
}

function ensureChallengeModalStyles(): void {
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
.challenge-overlay {
  z-index: 26;
}

.challenge-panel {
  width: min(1020px, 100%);
  max-height: min(92vh, 880px);
  padding: 22px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow: hidden;
}

.ch-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ch-title {
  margin: 4px 0 0;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--text);
}

.ch-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ch-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: 12px;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--accent) 12%, rgba(4, 14, 22, 0.88)),
    rgba(6, 14, 24, 0.88)
  );
  border: 1px solid color-mix(in srgb, var(--accent) 34%, rgba(255, 255, 255, 0.14));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.ch-banner.tier-high {
  border-color: rgba(255, 209, 102, 0.5);
  box-shadow: 0 0 20px rgba(255, 209, 102, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.ch-banner.tier-extreme {
  border-color: rgba(255, 130, 66, 0.65);
  background: linear-gradient(135deg, rgba(46, 18, 10, 0.86), rgba(14, 10, 26, 0.9));
  box-shadow: 0 0 24px rgba(255, 120, 66, 0.22);
}

.ch-banner.tier-inferno {
  border-color: rgba(255, 66, 120, 0.82);
  background: linear-gradient(135deg, rgba(56, 8, 28, 0.9), rgba(22, 8, 42, 0.92));
  box-shadow: 0 0 28px rgba(255, 56, 118, 0.34);
}

.ch-banner-metrics {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.ch-mult-box {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.ch-mult-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}

.ch-mult-value {
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: #ffe89e;
  text-shadow: 0 0 14px rgba(255, 209, 102, 0.45);
}

.ch-risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.1em;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: var(--text);
}

.ch-risk-badge.tier-normal {
  border-color: color-mix(in srgb, var(--accent) 55%, rgba(255, 255, 255, 0.2));
  background: color-mix(in srgb, var(--accent) 16%, transparent);
  color: var(--accent);
}

.ch-risk-badge.tier-high {
  border-color: rgba(255, 209, 102, 0.72);
  background: rgba(255, 209, 102, 0.16);
  color: #ffe48f;
}

.ch-risk-badge.tier-extreme {
  border-color: rgba(255, 138, 61, 0.8);
  background: rgba(255, 138, 61, 0.2);
  color: #ffb074;
}

.ch-risk-badge.tier-inferno {
  border-color: rgba(255, 66, 120, 0.9);
  background: linear-gradient(135deg, rgba(255, 46, 118, 0.34), rgba(188, 66, 255, 0.28));
  color: #ffd6e8;
  box-shadow: 0 0 16px rgba(255, 52, 118, 0.45);
}

.ch-banner-hull-pill {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(0, 0, 0, 0.32);
}

.ch-banner-mods {
  font-size: 12px;
  color: var(--muted);
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  align-items: center;
}

.ch-mod-chip {
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: var(--text);
  font-size: 11px;
  font-weight: 700;
}

.ch-tabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ch-tabs {
  display: inline-flex;
  gap: 6px;
  padding: 4px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.ch-tab-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  padding: 7px 16px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.14s, color 0.14s, border-color 0.14s;
}

.ch-tab-btn:hover {
  color: var(--text);
  background: rgba(255, 255, 255, 0.06);
}

.ch-tab-btn.active {
  color: var(--text);
  background: var(--accent-soft);
  border-color: var(--border);
  box-shadow: 0 0 12px color-mix(in srgb, var(--accent) 26%, transparent);
}

.ch-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-right: 4px;
}

.ch-body::-webkit-scrollbar {
  width: 6px;
}

.ch-body::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
}

.ch-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ch-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ch-section-title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.ch-section-title {
  margin: 0;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--text);
}

.ch-section-sub {
  font-size: 12px;
  color: var(--muted);
}

.ch-quick-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ch-quick-btn {
  appearance: none;
  padding: 5px 11px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text);
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s, transform 0.1s;
}

.ch-quick-btn:hover:not(:disabled) {
  border-color: var(--accent);
  background: rgba(255, 255, 255, 0.1);
}

.ch-quick-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.ch-quick-btn.inferno {
  border-color: rgba(255, 78, 128, 0.52);
  background: rgba(255, 58, 110, 0.14);
  color: #ffd3e3;
}

.ch-quick-btn.inferno:hover:not(:disabled) {
  border-color: rgba(255, 92, 140, 0.9);
  background: rgba(255, 58, 110, 0.24);
  box-shadow: 0 0 14px rgba(255, 58, 110, 0.35);
}

/* ==================== Interceptor Hulls Grid ==================== */
.ch-hull-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ch-hull-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(4, 14, 22, 0.66);
  transition: border-color 0.16s, box-shadow 0.16s, transform 0.12s, background 0.16s;
}

.ch-hull-card.unlocked {
  cursor: pointer;
}

.ch-hull-card.unlocked:hover {
  border-color: color-mix(in srgb, var(--hull-c) 68%, #ffffff);
  background: rgba(8, 22, 34, 0.78);
  transform: translateY(-1px);
}

.ch-hull-card.selected {
  border-color: var(--hull-c);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--hull-c) 18%, rgba(6, 18, 28, 0.9)),
    rgba(5, 14, 24, 0.88)
  );
  box-shadow:
    0 0 22px color-mix(in srgb, var(--hull-c) 34%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.ch-hull-card.locked {
  border-style: dashed;
  border-color: rgba(255, 255, 255, 0.16);
  background: rgba(4, 10, 18, 0.56);
}

.ch-hull-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ch-hull-emblem {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.38);
  border: 1px solid color-mix(in srgb, var(--hull-c) 36%, rgba(255, 255, 255, 0.1));
}

.ch-hull-svg {
  width: 44px;
  height: 44px;
}

.ch-hull-head {
  flex: 1 1 auto;
  min-width: 0;
}

.ch-hull-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ch-hull-name {
  font-size: 15px;
  font-weight: 900;
  color: var(--text);
}

.ch-hull-code {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--hull-c);
  padding: 1px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--hull-c) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--hull-c) 36%, transparent);
}

.ch-hull-role {
  margin-top: 3px;
  font-size: 11px;
  color: var(--muted);
}

.ch-hull-status {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: var(--muted);
}

.ch-hull-status.active {
  border-color: var(--hull-c);
  background: color-mix(in srgb, var(--hull-c) 24%, transparent);
  color: #ffffff;
  box-shadow: 0 0 12px color-mix(in srgb, var(--hull-c) 40%, transparent);
}

.ch-hull-status.ready {
  border-color: rgba(54, 242, 180, 0.72);
  background: rgba(54, 242, 180, 0.16);
  color: #7cffd2;
}

.ch-hull-summary {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text);
}

.ch-bullet-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ch-bullet-list li {
  position: relative;
  padding-left: 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text);
}

.ch-bullet-list li::before {
  content: '▸';
  position: absolute;
  left: 0;
  top: 0;
  color: var(--hull-c, var(--proto-c, var(--accent)));
  opacity: 0.85;
}

.ch-protocol-card:not(.active) .ch-bullet-list li {
  color: var(--muted);
}

.ch-hull-bars {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.ch-hull-bar-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ch-hull-bar-k {
  font-size: 10px;
  color: var(--muted);
  display: flex;
  justify-content: space-between;
}

.ch-hull-bar-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.ch-hull-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--hull-c);
  box-shadow: 0 0 8px color-mix(in srgb, var(--hull-c) 55%, transparent);
}

.ch-hull-unlock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.ch-hull-milestone {
  font-size: 11px;
  color: var(--muted);
}

.ch-hull-milestone.met {
  color: #7cffd2;
  font-weight: 700;
}

.ch-unlock-btn {
  appearance: none;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid rgba(255, 209, 102, 0.65);
  background: rgba(255, 209, 102, 0.16);
  color: #ffe89e;
  transition: transform 0.1s, box-shadow 0.15s, background 0.15s;
}

.ch-unlock-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  background: rgba(255, 209, 102, 0.28);
  box-shadow: 0 0 14px rgba(255, 209, 102, 0.35);
}

.ch-unlock-btn.milestone-free {
  border-color: rgba(54, 242, 180, 0.85);
  background: rgba(54, 242, 180, 0.2);
  color: #c8ffec;
}

.ch-unlock-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* ==================== Challenge Protocols Grid ==================== */
.ch-protocol-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ch-protocol-card {
  appearance: none;
  text-align: left;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 13px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(4, 14, 22, 0.64);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.16s, box-shadow 0.16s, transform 0.12s, background 0.16s;
}

.ch-protocol-card:hover {
  border-color: color-mix(in srgb, var(--proto-c) 65%, #ffffff);
  background: rgba(8, 22, 34, 0.78);
  transform: translateY(-1px);
}

.ch-protocol-card.active {
  border-color: var(--proto-c);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--proto-c) 22%, rgba(8, 16, 28, 0.92)),
    rgba(6, 12, 24, 0.9)
  );
  box-shadow:
    0 0 22px color-mix(in srgb, var(--proto-c) 38%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

.ch-proto-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ch-proto-id {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ch-proto-glyph {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 900;
  color: var(--proto-c);
  background: color-mix(in srgb, var(--proto-c) 16%, rgba(0, 0, 0, 0.4));
  border: 1px solid color-mix(in srgb, var(--proto-c) 45%, transparent);
  flex-shrink: 0;
}

.ch-proto-name {
  font-size: 14px;
  font-weight: 900;
  color: var(--text);
}

.ch-proto-en {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--muted);
}

.ch-proto-reward {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 209, 102, 0.45);
  background: rgba(255, 209, 102, 0.12);
  color: #ffe48f;
}

.ch-proto-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
}

.ch-protocol-card.active .ch-proto-desc {
  color: var(--text);
}

.ch-proto-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11px;
}

.ch-proto-toggle {
  font-weight: 800;
  color: var(--muted);
}

.ch-protocol-card.active .ch-proto-toggle {
  color: var(--proto-c);
}

.ch-proto-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
}

.ch-protocol-card.active .ch-proto-dot {
  background: var(--proto-c);
  box-shadow: 0 0 10px var(--proto-c);
}

/* ==================== Footer ==================== */
.ch-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.ch-footer-summary {
  font-size: 12.5px;
  color: var(--muted);
}

.ch-footer-summary strong {
  color: var(--text);
}

.ch-footer-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

@media (max-width: 860px) {
  .ch-protocol-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .challenge-panel {
    width: 100%;
    padding: 14px 12px;
    gap: 10px;
    max-height: calc(100dvh - 20px - var(--safe-top) - var(--safe-bottom));
    overflow: hidden;
  }
  .ch-header {
    gap: 8px;
  }
  .ch-header-right {
    width: 100%;
    justify-content: space-between;
  }
  .ch-title {
    font-size: 19px;
  }
  .ch-banner {
    padding: 10px 11px;
    gap: 8px;
  }
  .ch-banner-metrics {
    gap: 8px;
  }
  .ch-mult-value {
    font-size: 20px;
  }
  .ch-banner-mods {
    gap: 5px;
  }
  .ch-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ch-tab-btn {
    min-height: 40px;
    padding: 7px 8px;
    font-size: 12px;
    text-align: center;
  }
  .ch-body {
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    gap: 14px;
    padding-right: 2px;
  }
  .ch-hull-grid,
  .ch-protocol-grid {
    grid-template-columns: 1fr;
    gap: 9px;
  }
  .ch-hull-card,
  .ch-protocol-card {
    padding: 12px 12px;
    min-width: 0;
  }
  .ch-hull-top {
    flex-wrap: wrap;
    gap: 9px;
  }
  .ch-hull-bars {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px 10px;
  }
  .ch-quick-actions {
    width: 100%;
  }
  .ch-quick-btn {
    flex: 1;
    min-height: 36px;
  }
  .ch-unlock-btn {
    min-height: 36px;
  }
  .ch-footer {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding-top: 8px;
  }
  .ch-footer-summary {
    font-size: 11.5px;
    line-height: 1.45;
  }
  .ch-footer-actions {
    display: grid;
    grid-template-columns: 1fr 1.45fr;
    gap: 8px;
    width: 100%;
  }
  .ch-footer-actions > button {
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    font-size: 13.5px;
  }
}

@media (max-height: 500px) {
  .challenge-panel {
    max-height: calc(100dvh - 16px - var(--safe-top) - var(--safe-bottom));
    padding: 11px 14px;
    gap: 8px;
    overflow: hidden;
  }
  .ch-banner {
    padding: 8px 11px;
  }
  .ch-footer {
    padding-top: 6px;
  }
}
`;
  document.head.appendChild(style);
}

export class ChallengeModal {
  private readonly overlay: HTMLElement;
  private readonly walletValueEl: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly multValueEl: HTMLElement;
  private readonly riskBadgeEl: HTMLElement;
  private readonly bannerHullPillEl: HTMLElement;
  private readonly bannerModsEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly hullSectionEl: HTMLElement;
  private readonly hullGridEl: HTMLElement;
  private readonly protocolSectionEl: HTMLElement;
  private readonly protocolCountEl: HTMLElement;
  private readonly protocolGridEl: HTMLElement;
  private readonly btnClearProtocols: HTMLButtonElement;
  private readonly btnAllInferno: HTMLButtonElement;
  private readonly footerSummaryEl: HTMLElement;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly ownedOverlay: boolean;

  private callbacks: ChallengeModalCallbacks = {};
  private shards = 0;
  private progress: HullMilestoneProgress | null = null;
  private unlockedHulls: HullId[] = loadUnlockedHulls();
  private selectedHull: HullId = loadSelectedHull();
  private activeChallenges: ChallengeId[] = loadActiveChallenges();
  private activeTab: ModalSectionTab = 'hulls';

  constructor(callbacks?: ChallengeModalCallbacks, mountTarget?: HTMLElement) {
    ensureChallengeModalStyles();
    if (callbacks) {
      this.callbacks = callbacks;
    }

    const existing = document.getElementById('challenge-overlay');
    if (existing) {
      this.overlay = existing;
      this.ownedOverlay = false;
      this.overlay.textContent = '';
    } else {
      this.overlay = document.createElement('div');
      this.overlay.id = 'challenge-overlay';
      this.overlay.className = 'overlay overlay-modal challenge-overlay hidden';
      this.overlay.setAttribute('role', 'dialog');
      this.overlay.setAttribute('aria-modal', 'true');
      this.overlay.setAttribute('aria-labelledby', 'challenge-modal-title');
      const host = mountTarget ?? document.getElementById('app') ?? document.body;
      host.appendChild(this.overlay);
      this.ownedOverlay = true;
    }

    const panel = document.createElement('div');
    panel.className = 'modal-panel challenge-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'ch-header';

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('div');
    eyebrow.className = 'modal-eyebrow';
    eyebrow.textContent = '出击配置 · 战舰机体与极限协议';
    const heading = document.createElement('h2');
    heading.id = 'challenge-modal-title';
    heading.className = 'modal-title ch-title';
    heading.textContent = '出击配置 · 战舰与挑战协议';
    titleWrap.append(eyebrow, heading);

    const headerRight = document.createElement('div');
    headerRight.className = 'ch-header-right';

    const walletPill = document.createElement('div');
    walletPill.className = 'wallet-pill wallet-pill-lg';
    walletPill.setAttribute('data-tip', '当前可用潮晶 · 可直接解锁战舰机体或用于星港强化');
    const walletGlyph = document.createElement('span');
    walletGlyph.className = 'wallet-glyph';
    walletGlyph.textContent = '◈';
    this.walletValueEl = document.createElement('strong');
    this.walletValueEl.textContent = '0';
    const walletUnit = document.createElement('span');
    walletUnit.className = 'wallet-unit';
    walletUnit.textContent = '潮晶';
    walletPill.append(walletGlyph, this.walletValueEl, walletUnit);

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'hud-btn icon-btn meta-close-btn';
    btnClose.setAttribute('aria-label', '关闭出击配置');
    btnClose.setAttribute('data-tip', '关闭出击配置 (Esc)');
    btnClose.textContent = '✕';
    btnClose.addEventListener('click', () => this.dismiss());

    headerRight.append(walletPill, btnClose);
    header.append(titleWrap, headerRight);

    // Live Tactical Banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'ch-banner';

    const metricsRow = document.createElement('div');
    metricsRow.className = 'ch-banner-metrics';

    const multBox = document.createElement('div');
    multBox.className = 'ch-mult-box';
    const multLabel = document.createElement('span');
    multLabel.className = 'ch-mult-label';
    multLabel.textContent = '总潮晶倍率';
    this.multValueEl = document.createElement('strong');
    this.multValueEl.className = 'ch-mult-value';
    this.multValueEl.textContent = '×1.00';
    multBox.append(multLabel, this.multValueEl);

    this.riskBadgeEl = document.createElement('span');
    this.riskBadgeEl.className = 'ch-risk-badge tier-normal';
    this.riskBadgeEl.textContent = '常规';

    this.bannerHullPillEl = document.createElement('span');
    this.bannerHullPillEl.className = 'ch-banner-hull-pill';

    metricsRow.append(multBox, this.riskBadgeEl, this.bannerHullPillEl);

    this.bannerModsEl = document.createElement('div');
    this.bannerModsEl.className = 'ch-banner-mods';

    this.bannerEl.append(metricsRow, this.bannerModsEl);

    // Section Filter Tabs
    const tabsBar = document.createElement('div');
    tabsBar.className = 'ch-tabs-bar';
    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'ch-tabs';
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', '出击配置分页');
    tabsBar.appendChild(this.tabsEl);

    // Scrollable Body
    const body = document.createElement('div');
    body.className = 'ch-body';

    // Section 1: Interceptor Hulls
    this.hullSectionEl = document.createElement('section');
    this.hullSectionEl.className = 'ch-section';
    this.hullSectionEl.setAttribute('aria-label', '战舰机体');

    const hullHead = document.createElement('div');
    hullHead.className = 'ch-section-head';
    const hullTitleGroup = document.createElement('div');
    hullTitleGroup.className = 'ch-section-title-group';
    const hullTitle = document.createElement('h3');
    hullTitle.className = 'ch-section-title';
    hullTitle.textContent = '战舰机体 (4 款)';
    const hullSub = document.createElement('span');
    hullSub.className = 'ch-section-sub';
    hullSub.textContent = '达成里程碑自动解锁，或直接使用潮晶提前激活';
    hullTitleGroup.append(hullTitle, hullSub);
    hullHead.appendChild(hullTitleGroup);

    this.hullGridEl = document.createElement('div');
    this.hullGridEl.className = 'ch-hull-grid';
    this.hullSectionEl.append(hullHead, this.hullGridEl);

    // Section 2: Challenge Protocols
    this.protocolSectionEl = document.createElement('section');
    this.protocolSectionEl.className = 'ch-section';
    this.protocolSectionEl.setAttribute('aria-label', '极限挑战协议');

    const protoHead = document.createElement('div');
    protoHead.className = 'ch-section-head';
    const protoTitleGroup = document.createElement('div');
    protoTitleGroup.className = 'ch-section-title-group';
    const protoTitle = document.createElement('h3');
    protoTitle.className = 'ch-section-title';
    protoTitle.textContent = '极限挑战协议 (6 项自由叠加)';
    this.protocolCountEl = document.createElement('span');
    this.protocolCountEl.className = 'ch-section-sub';
    protoTitleGroup.append(protoTitle, this.protocolCountEl);

    const quickActions = document.createElement('div');
    quickActions.className = 'ch-quick-actions';

    this.btnClearProtocols = document.createElement('button');
    this.btnClearProtocols.type = 'button';
    this.btnClearProtocols.className = 'ch-quick-btn';
    this.btnClearProtocols.textContent = '清空协议';
    this.btnClearProtocols.setAttribute('data-tip', '关闭全部挑战协议，恢复常规难度');
    this.btnClearProtocols.addEventListener('click', () => this.clearAllChallenges());

    this.btnAllInferno = document.createElement('button');
    this.btnAllInferno.type = 'button';
    this.btnAllInferno.className = 'ch-quick-btn inferno';
    this.btnAllInferno.textContent = '全开炼狱';
    this.btnAllInferno.setAttribute('data-tip', '一键激活全部 6 项极限挑战协议，获得最高潮晶倍率');
    this.btnAllInferno.addEventListener('click', () => this.enableAllChallenges());

    quickActions.append(this.btnClearProtocols, this.btnAllInferno);
    protoHead.append(protoTitleGroup, quickActions);

    this.protocolGridEl = document.createElement('div');
    this.protocolGridEl.className = 'ch-protocol-grid';
    this.protocolSectionEl.append(protoHead, this.protocolGridEl);

    body.append(this.hullSectionEl, this.protocolSectionEl);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'ch-footer';

    this.footerSummaryEl = document.createElement('div');
    this.footerSummaryEl.className = 'ch-footer-summary';

    const footerActions = document.createElement('div');
    footerActions.className = 'ch-footer-actions';

    const btnBack = document.createElement('button');
    btnBack.type = 'button';
    btnBack.className = 'ghost-btn';
    btnBack.textContent = '返回';
    btnBack.addEventListener('click', () => this.dismiss());

    const btnConfirm = document.createElement('button');
    btnConfirm.type = 'button';
    btnConfirm.className = 'primary-btn';
    btnConfirm.textContent = '确认出击配置';
    btnConfirm.addEventListener('click', () => {
      const snap = this.getSnapshot();
      this.close();
      this.callbacks.onConfirm?.(snap);
    });

    footerActions.append(btnBack, btnConfirm);
    footer.append(this.footerSummaryEl, footerActions);

    panel.append(header, this.bannerEl, tabsBar, body, footer);
    this.overlay.appendChild(panel);

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.dismiss();
      }
    });

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.isOpen()) {
        e.preventDefault();
        this.dismiss();
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  open(state: ChallengeModalState = {}, callbacks?: ChallengeModalCallbacks): void {
    if (callbacks) {
      this.callbacks = { ...this.callbacks, ...callbacks };
    }
    this.activeTab = 'hulls';
    this.applyState(state, true);
    this.render();
    const body = this.overlay.querySelector('.ch-body') as HTMLElement | null;
    if (body) body.scrollTop = 0;
    this.overlay.classList.remove('hidden');
  }

  refresh(state: ChallengeModalState): void {
    this.applyState(state, false);
    if (this.isOpen()) {
      this.render();
    }
  }

  close(): void {
    this.overlay.classList.add('hidden');
  }

  getSnapshot(): ChallengeLoadoutSnapshot {
    const activeCopy = [...this.activeChallenges];
    return {
      selectedHull: this.selectedHull,
      activeChallenges: activeCopy,
      unlockedHulls: [...this.unlockedHulls],
      modifiers: computeChallengeModifiers(activeCopy),
    };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    if (this.ownedOverlay) {
      this.overlay.remove();
    }
  }

  private dismiss(): void {
    this.close();
    this.callbacks.onClose?.();
  }

  private applyState(state: ChallengeModalState, syncStorage: boolean): void {
    if (state.meta) {
      this.shards = state.shards ?? state.meta.shards;
      this.progress = state.progress ?? {
        bestKills: state.meta.bestKills,
        bestWave: state.meta.bestWave,
        bestBosses: state.meta.bestBosses,
      };
    } else {
      if (state.shards !== undefined) {
        this.shards = Math.max(0, Math.floor(state.shards));
      }
      if (state.progress !== undefined) {
        this.progress = state.progress;
      }
    }

    if (state.unlockedHulls) {
      this.unlockedHulls = [...new Set<HullId>(['prism01', ...state.unlockedHulls])];
      saveUnlockedHulls(this.unlockedHulls);
    } else if (syncStorage) {
      const synced = syncMilestoneUnlockedHulls(this.progress);
      this.unlockedHulls = synced.unlocked;
      if (synced.newlyUnlocked.length > 0) {
        const names = synced.newlyUnlocked.map((id) => getHullDef(id).name).join('、');
        this.callbacks.onToast?.(`◈ 里程碑达成 · 已解锁战舰：${names}`);
      }
    } else {
      const synced = syncMilestoneUnlockedHulls(this.progress);
      this.unlockedHulls = synced.unlocked;
    }

    if (state.selectedHull !== undefined) {
      this.selectedHull = this.unlockedHulls.includes(state.selectedHull)
        ? state.selectedHull
        : 'prism01';
      saveSelectedHull(this.selectedHull);
    } else if (syncStorage) {
      const loaded = loadSelectedHull();
      this.selectedHull = this.unlockedHulls.includes(loaded) ? loaded : 'prism01';
    }

    if (state.activeChallenges !== undefined) {
      this.activeChallenges = [...new Set(state.activeChallenges)];
      saveActiveChallenges(this.activeChallenges);
    } else if (syncStorage) {
      this.activeChallenges = loadActiveChallenges();
    }
  }

  private emitChange(): void {
    this.callbacks.onChange?.(this.getSnapshot());
  }

  private selectHull(hullId: HullId): void {
    if (!this.unlockedHulls.includes(hullId)) return;
    if (this.selectedHull === hullId) return;
    this.selectedHull = hullId;
    saveSelectedHull(hullId);
    this.render();
    this.emitChange();
  }

  private handleUnlockHull(hull: InterceptorHullDef): void {
    if (this.unlockedHulls.includes(hull.id)) return;

    const milestoneReady = isHullMilestoneMet(hull, this.progress);
    const cost = milestoneReady ? 0 : hull.shardCost;
    if (cost > 0 && this.shards < cost) {
      this.callbacks.onToast?.(`◈ 潮晶不足，需要 ${formatInt(cost)} 潮晶解锁「${hull.name}」`);
      return;
    }

    const accepted = this.callbacks.onUnlockHull?.(hull.id, cost);
    if (accepted === false) {
      return;
    }

    if (cost > 0) {
      this.shards = Math.max(0, this.shards - cost);
    }
    this.unlockedHulls = [...new Set<HullId>([...this.unlockedHulls, hull.id])];
    saveUnlockedHulls(this.unlockedHulls);
    this.selectedHull = hull.id;
    saveSelectedHull(hull.id);

    this.render();
    this.emitChange();
    this.callbacks.onToast?.(`◈ 已解锁并装备战舰「${hull.displayName}」`);
  }

  private toggleChallenge(id: ChallengeId): void {
    const idx = this.activeChallenges.indexOf(id);
    if (idx >= 0) {
      this.activeChallenges.splice(idx, 1);
    } else {
      this.activeChallenges.push(id);
    }
    saveActiveChallenges(this.activeChallenges);
    this.render();
    this.emitChange();
  }

  private clearAllChallenges(): void {
    if (this.activeChallenges.length === 0) return;
    this.activeChallenges = [];
    saveActiveChallenges(this.activeChallenges);
    this.render();
    this.emitChange();
  }

  private enableAllChallenges(): void {
    if (this.activeChallenges.length === ALL_CHALLENGE_IDS.length) return;
    this.activeChallenges = [...ALL_CHALLENGE_IDS];
    saveActiveChallenges(this.activeChallenges);
    this.render();
    this.emitChange();
  }

  private render(): void {
    const mods = computeChallengeModifiers(this.activeChallenges);
    const hull = getHullDef(this.selectedHull);

    this.walletValueEl.textContent = formatInt(this.shards);
    this.renderBanner(mods, hull);
    this.renderTabs();
    this.renderHullSection();
    this.renderProtocolSection(mods);
    this.renderFooter(mods, hull);

    this.hullSectionEl.classList.toggle('hidden', this.activeTab === 'protocols');
    this.protocolSectionEl.classList.toggle('hidden', this.activeTab === 'hulls');
  }

  private renderBanner(mods: ChallengeModifiers, hull: InterceptorHullDef): void {
    this.bannerEl.className = `ch-banner tier-${mods.difficultyTierKey}`;
    this.multValueEl.textContent = `×${mods.shardBonusMult.toFixed(2)}`;

    this.riskBadgeEl.className = `ch-risk-badge tier-${mods.difficultyTierKey}`;
    this.riskBadgeEl.textContent = mods.difficultyTierLabel;

    this.bannerHullPillEl.textContent = `机体：${hull.displayName}`;

    this.bannerModsEl.textContent = '';
    const chips: string[] = [];
    if (mods.densityMult > 1) {
      chips.push(`敌群 ×${mods.densityMult.toFixed(2)}`);
    }
    if (mods.playerHpMult < 1) {
      chips.push(`生命 ×${mods.playerHpMult.toFixed(2)}`);
    }
    if (mods.playerDamageMult > 1) {
      chips.push(`伤害 ×${mods.playerDamageMult.toFixed(2)}`);
    }
    if (mods.enemyBulletDensityMult > 1) {
      chips.push(`弹幕 ×${mods.enemyBulletDensityMult.toFixed(2)}`);
    }
    if (mods.bossEveryNWaves < 3) {
      chips.push(`首领每 ${mods.bossEveryNWaves} 波`);
    }
    if (mods.alwaysAnomaly) {
      chips.push('每波必出异象');
    }
    if (mods.tempoMult > 1) {
      chips.push(`全域节奏 ×${mods.tempoMult.toFixed(2)}`);
    }

    if (chips.length === 0) {
      const note = document.createElement('span');
      note.textContent = '标准战区参数 · 叠加挑战协议可大幅提高潮晶收益';
      this.bannerModsEl.appendChild(note);
    } else {
      for (const text of chips) {
        const chip = document.createElement('span');
        chip.className = 'ch-mod-chip';
        chip.textContent = text;
        this.bannerModsEl.appendChild(chip);
      }
    }
  }

  private renderTabs(): void {
    this.tabsEl.textContent = '';
    const defs: readonly { key: ModalSectionTab; label: string }[] = [
      { key: 'hulls', label: `战舰机体 (${this.unlockedHulls.length}/${INTERCEPTOR_HULLS.length})` },
      {
        key: 'protocols',
        label: `挑战协议 (${this.activeChallenges.length}/${CHALLENGE_PROTOCOLS.length})`,
      },
    ];

    for (const def of defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.activeTab === def.key));
      btn.className = `ch-tab-btn${this.activeTab === def.key ? ' active' : ''}`;
      btn.textContent = def.label;
      btn.addEventListener('click', () => {
        if (this.activeTab === def.key) return;
        this.activeTab = def.key;
        this.render();
        const body = this.overlay.querySelector('.ch-body') as HTMLElement | null;
        if (body) body.scrollTop = 0;
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderHullSection(): void {
    this.hullGridEl.textContent = '';

    for (const hull of INTERCEPTOR_HULLS) {
      const isUnlocked = this.unlockedHulls.includes(hull.id);
      const isSelected = isUnlocked && this.selectedHull === hull.id;
      const milestoneMet = !isUnlocked && isHullMilestoneMet(hull, this.progress);

      const card = document.createElement('div');
      card.className = `ch-hull-card${isUnlocked ? ' unlocked' : ' locked'}${
        isSelected ? ' selected' : ''
      }`;
      card.style.setProperty('--hull-c', hull.accentColor);
      card.setAttribute('data-hull-id', hull.id);

      if (isUnlocked) {
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-pressed', String(isSelected));
        card.addEventListener('click', () => this.selectHull(hull.id));
        card.addEventListener('keydown', (e) => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            this.selectHull(hull.id);
          }
        });
      }

      // Top identity row
      const top = document.createElement('div');
      top.className = 'ch-hull-top';

      const emblem = document.createElement('div');
      emblem.className = 'ch-hull-emblem';
      emblem.appendChild(buildHullEmblemSvg(hull));

      const head = document.createElement('div');
      head.className = 'ch-hull-head';

      const nameRow = document.createElement('div');
      nameRow.className = 'ch-hull-name-row';
      const nameEl = document.createElement('span');
      nameEl.className = 'ch-hull-name';
      nameEl.textContent = hull.name;
      const codeEl = document.createElement('span');
      codeEl.className = 'ch-hull-code';
      codeEl.textContent = hull.code;
      nameRow.append(nameEl, codeEl);

      const roleEl = document.createElement('div');
      roleEl.className = 'ch-hull-role';
      roleEl.textContent = `${hull.roleTag} · ${hull.flavor}`;

      head.append(nameRow, roleEl);

      const status = document.createElement('span');
      status.className = `ch-hull-status${
        isSelected ? ' active' : milestoneMet ? ' ready' : ''
      }`;
      status.textContent = isSelected
        ? '已选出击'
        : isUnlocked
          ? '已解锁'
          : milestoneMet
            ? '可免费激活'
            : '未解锁';

      top.append(emblem, head, status);

      // Rich-text structured trait bullet lines
      const traitList = document.createElement('ul');
      traitList.className = 'ch-bullet-list';
      const lines = hull.traitLines.length > 0 ? hull.traitLines : [hull.summary];
      for (const line of lines) {
        const li = document.createElement('li');
        setRichText(li, line);
        traitList.appendChild(li);
      }

      // 4 Stat Ratings
      const bars = document.createElement('div');
      bars.className = 'ch-hull-bars';
      const ratingPairs: readonly [string, number][] = [
        ['火力', hull.ratings.firepower],
        ['机动', hull.ratings.mobility],
        ['装甲', hull.ratings.armor],
        ['超频', hull.ratings.resonance],
      ];
      for (const [label, val] of ratingPairs) {
        const item = document.createElement('div');
        item.className = 'ch-hull-bar-item';
        const k = document.createElement('div');
        k.className = 'ch-hull-bar-k';
        const kLabel = document.createElement('span');
        kLabel.textContent = label;
        const kVal = document.createElement('span');
        kVal.textContent = String(val);
        k.append(kLabel, kVal);

        const track = document.createElement('div');
        track.className = 'ch-hull-bar-track';
        const fill = document.createElement('div');
        fill.className = 'ch-hull-bar-fill';
        fill.style.width = `${Math.max(0, Math.min(100, val))}%`;
        track.appendChild(fill);

        item.append(k, track);
        bars.appendChild(item);
      }

      card.append(top, traitList, bars);

      if (!isUnlocked) {
        const unlockRow = document.createElement('div');
        unlockRow.className = 'ch-hull-unlock-row';

        const milestoneEl = document.createElement('span');
        milestoneEl.className = `ch-hull-milestone${milestoneMet ? ' met' : ''}`;
        milestoneEl.textContent = milestoneMet
          ? `里程碑已达成（${hull.milestone?.label ?? ''}）`
          : `里程碑：${formatHullMilestoneProgress(hull, this.progress)}`;

        const unlockBtn = document.createElement('button');
        unlockBtn.type = 'button';
        unlockBtn.className = `ch-unlock-btn${milestoneMet ? ' milestone-free' : ''}`;
        if (milestoneMet) {
          unlockBtn.textContent = '免费激活机体';
          unlockBtn.setAttribute('data-tip', '已达成解锁里程碑，点击立即激活并装备');
        } else {
          const canAfford = this.shards >= hull.shardCost;
          unlockBtn.textContent = `◈ ${formatInt(hull.shardCost)} 解锁`;
          unlockBtn.disabled = !canAfford;
          unlockBtn.setAttribute(
            'data-tip',
            canAfford
              ? `消耗 ${formatInt(hull.shardCost)} 潮晶立即解锁并装备「${hull.name}」`
              : `还差 ${formatInt(hull.shardCost - this.shards)} 潮晶，或达成「${hull.milestone?.label ?? ''}」自动解锁`,
          );
        }

        unlockBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handleUnlockHull(hull);
        });

        unlockRow.append(milestoneEl, unlockBtn);
        card.appendChild(unlockRow);
      }

      this.hullGridEl.appendChild(card);
    }
  }

  private renderProtocolSection(mods: ChallengeModifiers): void {
    this.protocolCountEl.textContent = `已启用 ${mods.activeCount} / ${CHALLENGE_PROTOCOLS.length} 项 · 结算倍率 ×${mods.shardBonusMult.toFixed(2)}`;
    this.btnClearProtocols.disabled = mods.activeCount === 0;
    this.btnAllInferno.disabled = mods.activeCount === CHALLENGE_PROTOCOLS.length;

    this.protocolGridEl.textContent = '';

    for (const proto of CHALLENGE_PROTOCOLS) {
      const isActive = this.activeChallenges.includes(proto.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ch-protocol-card${isActive ? ' active' : ''}`;
      card.style.setProperty('--proto-c', proto.accentColor);
      card.setAttribute('role', 'switch');
      card.setAttribute('aria-checked', String(isActive));
      card.setAttribute('data-challenge-id', proto.id);
      card.setAttribute('data-tip', proto.flavor);

      const top = document.createElement('div');
      top.className = 'ch-proto-top';

      const idWrap = document.createElement('div');
      idWrap.className = 'ch-proto-id';

      const glyph = document.createElement('span');
      glyph.className = 'ch-proto-glyph';
      glyph.textContent = proto.glyph;

      const names = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'ch-proto-name';
      nameEl.textContent = proto.name;
      const enEl = document.createElement('div');
      enEl.className = 'ch-proto-en';
      enEl.textContent = proto.enName;
      names.append(nameEl, enEl);

      idWrap.append(glyph, names);

      const reward = document.createElement('span');
      reward.className = 'ch-proto-reward';
      reward.textContent = proto.badgeText;

      top.append(idWrap, reward);

      const descList = document.createElement('ul');
      descList.className = 'ch-bullet-list';
      const protoLines = proto.effectLines.length > 0 ? proto.effectLines : [proto.summary];
      for (const line of protoLines) {
        const li = document.createElement('li');
        setRichText(li, line);
        descList.appendChild(li);
      }

      const foot = document.createElement('div');
      foot.className = 'ch-proto-foot';
      const toggleText = document.createElement('span');
      toggleText.className = 'ch-proto-toggle';
      toggleText.textContent = isActive ? '已激活 · 点击关闭' : '点击激活协议';
      const dot = document.createElement('span');
      dot.className = 'ch-proto-dot';
      foot.append(toggleText, dot);

      card.append(top, descList, foot);
      card.addEventListener('click', () => this.toggleChallenge(proto.id));

      this.protocolGridEl.appendChild(card);
    }
  }

  private renderFooter(mods: ChallengeModifiers, hull: InterceptorHullDef): void {
    this.footerSummaryEl.textContent = '';
    const prefix = document.createTextNode('当前出击：');
    const hullStrong = document.createElement('strong');
    hullStrong.textContent = hull.displayName;
    const mid = document.createTextNode(` · ${mods.activeCount} 项挑战协议 · 潮晶倍率 `);
    const multStrong = document.createElement('strong');
    multStrong.textContent = `×${mods.shardBonusMult.toFixed(2)}（${mods.difficultyTierLabel}）`;
    this.footerSummaryEl.append(prefix, hullStrong, mid, multStrong);
  }
}
