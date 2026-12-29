import {
  ALL_CHALLENGE_IDS,
  CHALLENGE_PROTOCOLS,
  ChallengeId,
  ChallengeModifiers,
  computeChallengeModifiers,
  formatHullMilestoneProgress,
  getDailyTrialHullId,
  getHullDef,
  getWeaponModDef,
  HullId,
  HullMilestoneProgress,
  INTERCEPTOR_HULLS,
  InterceptorHullDef,
  isHullMilestoneMet,
  isHullPlayable,
  isWeaponModId,
  loadActiveChallenges,
  loadSelectedHull,
  loadSelectedWeaponMod,
  loadUnlockedHulls,
  saveActiveChallenges,
  saveSelectedHull,
  saveSelectedWeaponMod,
  saveUnlockedHulls,
  syncMilestoneUnlockedHulls,
  WEAPON_MODS,
  WeaponModDef,
  WeaponModId,
} from '../config/challenges.ts';
import { getHullOverdriveSpec } from '../config/evolutions.ts';
import {
  computeHullMasteryBonuses,
  getHullMasteryProgress,
  HULL_MASTERY_MAX_LEVEL,
  loadMasteryState,
} from '../storage/mastery.ts';
import type { MetaState } from '../storage/meta.ts';
import { createIconElement, type IconName } from './icons.ts';
import { setRichText } from './richText.ts';

type ModalSectionTab = 'hulls' | 'protocols';

export interface ChallengeModalState {
  /** Current shard balance (falls back to `meta.shards` if provided). */
  readonly shards?: number;
  /** Optional MetaState shorthand for shards + milestone progress. */
  readonly meta?: MetaState;
  /** Optional milestone progress override (defaults to `meta` fields). */
  readonly progress?: HullMilestoneProgress;
  /** Optional best single-run chain record for `reaperV` milestone tracking. */
  readonly bestChain?: number;
  /** Optional explicit unlocked hulls list (defaults to persisted storage). */
  readonly unlockedHulls?: readonly HullId[];
  /** Optional explicit selected hull (defaults to persisted storage). */
  readonly selectedHull?: HullId;
  /** Optional explicit selected primary weapon core mod (defaults to persisted storage). */
  readonly selectedWeaponMod?: WeaponModId;
  /** Optional explicit active challenges (defaults to persisted storage). */
  readonly activeChallenges?: readonly ChallengeId[];
}

export interface ChallengeLoadoutSnapshot {
  readonly selectedHull: HullId;
  readonly selectedWeaponMod: WeaponModId;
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
  /** Invoked whenever selected hull, weapon mod, or active protocol toggles change. */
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

const WEAPON_MOD_ICONS: Readonly<Record<WeaponModId, IconName>> = {
  calibrated: 'aim_manual',
  scatter: 'arch_barrage',
  rail: 'arch_beam',
};

const CHALLENGE_ICONS: Readonly<Record<ChallengeId, IconName>> = {
  doubleSwarm: 'arch_barrage',
  glassCannon: 'firepower',
  bulletStorm: 'crit',
  bossRush: 'mode_bossRush',
  anomalySurge: 'overdrive',
  hyperTempo: 'speed',
  eliteSwarm: 'warning',
  fragileHull: 'shield',
  riftSurge: 'rift',
  ironDraft: 'banish',
};

let hullSvgSeq = 0;

function formatInt(n: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return safe.toLocaleString('en-US');
}

function describeArcWedgePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  a0: number,
  a1: number,
): string {
  const x0o = cx + Math.cos(a0) * rOuter;
  const y0o = cy + Math.sin(a0) * rOuter;
  const x1o = cx + Math.cos(a1) * rOuter;
  const y1o = cy + Math.sin(a1) * rOuter;
  const x1i = cx + Math.cos(a1) * rInner;
  const y1i = cy + Math.sin(a1) * rInner;
  const x0i = cx + Math.cos(a0) * rInner;
  const y0i = cy + Math.sin(a0) * rInner;
  const largeArc = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${x0o.toFixed(2)} ${y0o.toFixed(2)}`,
    `A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 ${largeArc} 1 ${x1o.toFixed(2)} ${y1o.toFixed(2)}`,
    `L ${x1i.toFixed(2)} ${y1i.toFixed(2)}`,
    `A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${largeArc} 0 ${x0i.toFixed(2)} ${y0i.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Builds a 1:1 high-precision 3D faceted vector emblem SVG for any of the 11 Interceptor Hulls.
 * Exported for shared reuse in the Title Lobby nameplate, Loadout Modal, and Codex Modal.
 */
export function buildHullEmblemSvg(hull: InterceptorHullDef): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('width', '64');
  svg.setAttribute('height', '64');
  svg.setAttribute('class', 'ch-hull-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const mk = (tag: string, attrs: Record<string, string>): SVGElement => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  };

  // Map in-game local ship coordinates (x = forward, y = right) -> upward hangar frame (0..64)
  const scale = 23.5;
  const pt = (x: number, y: number): string =>
    `${(32 + y * scale).toFixed(1)},${(32 - x * scale).toFixed(1)}`;
  const poly = (coords: readonly (readonly [number, number])[]): string =>
    coords.map(([x, y]) => pt(x, y)).join(' ');

  const defs = mk('defs', {});
  const gid = `ps-h-${hull.id}-${++hullSvgSeq}`;

  const addLinGrad = (
    id: string,
    x1: string,
    y1: string,
    x2: string,
    y2: string,
    stops: readonly (readonly [string, string, string?])[],
  ): void => {
    const g = mk('linearGradient', { id, x1, y1, x2, y2 });
    for (const [offset, color, opacity] of stops) {
      const st: Record<string, string> = { offset, 'stop-color': color };
      if (opacity !== undefined) st['stop-opacity'] = opacity;
      g.appendChild(mk('stop', st));
    }
    defs.appendChild(g);
  };

  const addRadGrad = (
    id: string,
    stops: readonly (readonly [string, string, string?])[],
  ): void => {
    const g = mk('radialGradient', { id, cx: '50%', cy: '50%', r: '50%' });
    for (const [offset, color, opacity] of stops) {
      const st: Record<string, string> = { offset, 'stop-color': color };
      if (opacity !== undefined) st['stop-opacity'] = opacity;
      g.appendChild(mk('stop', st));
    }
    defs.appendChild(g);
  };

  svg.appendChild(defs);

  // Precision chamfered hangar bay backing reticle
  svg.appendChild(
    mk('polygon', {
      points: '10,2 54,2 62,10 62,54 54,62 10,62 2,54 2,10',
      fill: 'rgba(6, 12, 18, 0.84)',
      stroke: hull.accentColor,
      'stroke-opacity': '0.3',
      'stroke-width': '1',
    }),
  );
  // Subtle optical axis crosshairs
  svg.appendChild(
    mk('line', {
      x1: '32',
      y1: '4',
      x2: '32',
      y2: '8',
      stroke: hull.accentColor,
      'stroke-opacity': '0.42',
      'stroke-width': '1',
    }),
  );
  svg.appendChild(
    mk('line', {
      x1: '32',
      y1: '56',
      x2: '32',
      y2: '60',
      stroke: hull.accentColor,
      'stroke-opacity': '0.42',
      'stroke-width': '1',
    }),
  );

  switch (hull.id) {
    case 'prism01': {
      // 1:1 PRISM-01 Balanced Delta Needle Dart
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#243d59'],
        ['50%', '#152538'],
        ['100%', '#0e1724'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#e4ffff'],
        ['50%', '#52f4ff'],
        ['100%', '#24a8d8'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['45%', '#48f8e0', '0.95'],
        ['100%', '#20c4c0', '0'],
      ]);

      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.62, s * 0.28],
              [-1.08, s * 0.36],
              [-0.62, s * 0.44],
            ]),
            fill: '#48f2ff',
            'fill-opacity': '0.78',
          }),
        );
      }

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [1.0, 0],
            [0.24, 0.3],
            [-0.74, 0.88],
            [-0.92, 0.8],
            [-0.58, 0.34],
            [-0.62, 0],
            [-0.58, -0.34],
            [-0.92, -0.8],
            [-0.74, -0.88],
            [0.24, -0.3],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.85',
          'stroke-linejoin': 'miter',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.96, 0],
            [0.22, 0.28],
            [-0.72, 0.84],
            [-0.56, 0.32],
            [-0.6, 0],
          ]),
          fill: '#78e8ff',
          'fill-opacity': '0.15',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.64, 0],
            [0.02, 0.19],
            [-0.14, 0],
            [0.02, -0.19],
          ]),
          fill: '#dcfcff',
          'fill-opacity': '0.92',
        }),
      );
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.64, s * 0.72],
              [-0.76, s * 0.8],
              [-0.86, s * 0.72],
              [-0.76, s * 0.64],
            ]),
            fill: '#48f8e0',
          }),
        );
      }
      svg.appendChild(mk('circle', { cx: '32', cy: '34.5', r: '7.5', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.14, 0],
            [-0.11, 0.22],
            [-0.36, 0],
            [-0.11, -0.22],
          ]),
          fill: '#58ffe8',
          stroke: '#ffffff',
          'stroke-width': '0.9',
        }),
      );
      break;
    }

    case 'auroraX': {
      // 1:1 AURORA-X Forward-Swept Stealth Scythe
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#282058'],
        ['55%', '#191638'],
        ['100%', '#111026'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#36f2ff'],
        ['55%', '#7898ff'],
        ['100%', '#b86bff'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['45%', '#36f2ff', '0.95'],
        ['100%', '#9d5cff', '0'],
      ]);

      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.44, s * 0.36],
              [-1.02, s * 0.54],
              [-0.44, s * 0.58],
            ]),
            fill: s > 0 ? '#36f2ff' : '#b86bff',
            'fill-opacity': '0.78',
          }),
        );
      }

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.48, 0],
            [0.14, 0.22],
            [0.28, 0.46],
            [0.98, 0.44],
            [0.26, 0.84],
            [-0.28, 0.92],
            [-0.42, 0.16],
            [-0.94, 0.36],
            [-0.86, 0.06],
            [-0.92, 0],
            [-0.86, -0.06],
            [-0.94, -0.36],
            [-0.42, -0.16],
            [-0.28, -0.92],
            [0.26, -0.84],
            [0.98, -0.44],
            [0.28, -0.46],
            [0.14, -0.22],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.96, 0.44],
            [0.26, 0.82],
            [-0.26, 0.9],
            [-0.08, 0.52],
            [0.28, 0.46],
          ]),
          fill: '#36f2ff',
          'fill-opacity': '0.18',
        }),
      );
      svg.appendChild(mk('circle', { cx: '32', cy: '33', r: '7', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.4, 0],
            [-0.04, 0.15],
            [-0.46, 0],
            [-0.04, -0.15],
          ]),
          fill: '#36f2ff',
          stroke: '#e8fcff',
          'stroke-width': '0.9',
        }),
      );
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [0.94, s * 0.44],
              [0.86, s * 0.51],
              [0.78, s * 0.44],
              [0.86, s * 0.37],
            ]),
            fill: '#e6ffff',
          }),
        );
      }
      break;
    }

    case 'heliosV': {
      // 1:1 HELIOS-V Twin-Railgun Catamaran Dreadnought
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#4a3322'],
        ['50%', '#2d2018'],
        ['100%', '#1b1411'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#ffe285'],
        ['48%', '#ffcb57'],
        ['100%', '#ff8c2b'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['48%', '#ffcb57', '0.95'],
        ['100%', '#ff6a1a', '0'],
      ]);

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [-0.74, -0.16],
            [-1.12, 0],
            [-0.74, 0.16],
          ]),
          fill: '#ffaa33',
          'fill-opacity': '0.88',
        }),
      );
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.72, s * 0.52],
              [-1.04, s * 0.62],
              [-0.72, s * 0.72],
            ]),
            fill: '#ff7e26',
            'fill-opacity': '0.8',
          }),
        );
      }

      for (const cx of [0.38, 0.58, 0.78]) {
        svg.appendChild(
          mk('line', {
            x1: (32 - 0.25 * scale).toFixed(1),
            y1: (32 - cx * scale).toFixed(1),
            x2: (32 + 0.25 * scale).toFixed(1),
            y2: (32 - cx * scale).toFixed(1),
            stroke: '#ffbb3b',
            'stroke-width': '2.1',
            'stroke-linecap': 'square',
          }),
        );
      }

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.24, 0],
            [0.24, 0.25],
            [0.86, 0.25],
            [0.98, 0.34],
            [0.84, 0.5],
            [0.3, 0.5],
            [0.04, 0.94],
            [-0.52, 0.94],
            [-0.82, 0.64],
            [-0.66, 0.44],
            [-0.62, 0.34],
            [-0.8, 0],
            [-0.62, -0.34],
            [-0.66, -0.44],
            [-0.82, -0.64],
            [-0.52, -0.94],
            [0.04, -0.94],
            [0.3, -0.5],
            [0.84, -0.5],
            [0.98, -0.34],
            [0.86, -0.25],
            [0.24, -0.25],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.28, 0.5],
            [0.04, 0.92],
            [-0.5, 0.92],
            [-0.78, 0.64],
            [-0.64, 0.46],
          ]),
          fill: '#ffcb57',
          'fill-opacity': '0.16',
        }),
      );
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('line', {
            x1: (32 + s * 0.375 * scale).toFixed(1),
            y1: (32 - 0.84 * scale).toFixed(1),
            x2: (32 + s * 0.375 * scale).toFixed(1),
            y2: (32 + 0.34 * scale).toFixed(1),
            stroke: '#ffaa33',
            'stroke-width': '2',
            'stroke-linecap': 'square',
          }),
        );
      }
      svg.appendChild(mk('circle', { cx: '32', cy: '36', r: '9', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: '32,29.5 37.6,32.7 37.6,39.3 32,42.5 26.4,39.3 26.4,32.7',
          fill: '#2a1c14',
          stroke: '#ffcb57',
          'stroke-width': '1.6',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '32,32.5 35.4,36 32,39.5 28.6,36',
          fill: '#fff4ba',
        }),
      );
      break;
    }

    case 'hyperOmega': {
      // 1:1 HYPER-OMEGA Central Star-Octahedron + 2 Detached Floating Crystal Wing-Fins
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#1b304f'],
        ['50%', '#2a1a4a'],
        ['100%', '#181028'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '100%', '100%', [
        ['0%', '#52f0ff'],
        ['50%', '#c67dff'],
        ['100%', '#ff52d4'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['42%', '#e6d0ff', '0.9'],
        ['100%', '#9d5cff', '0'],
      ]);

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [-0.78, -0.14],
            [-1.12, 0],
            [-0.78, 0.14],
          ]),
          fill: '#c47dff',
          'fill-opacity': '0.8',
        }),
      );

      svg.appendChild(
        mk('line', {
          x1: (32 - 0.34 * scale).toFixed(1),
          y1: '32',
          x2: (32 - 0.54 * scale).toFixed(1),
          y2: '32',
          stroke: '#52f0ff',
          'stroke-width': '2',
          'stroke-linecap': 'square',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: (32 + 0.34 * scale).toFixed(1),
          y1: '32',
          x2: (32 + 0.54 * scale).toFixed(1),
          y2: '32',
          stroke: '#ff52d4',
          'stroke-width': '2',
          'stroke-linecap': 'square',
        }),
      );

      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '31.5',
          r: '13.5',
          fill: 'none',
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.35',
          'stroke-dasharray': '5 3.5',
          'stroke-opacity': '0.9',
        }),
      );

      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.94, 0],
            [0.1, 0.38],
            [-0.84, 0],
            [0.1, -0.38],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.92, 0],
            [0.1, 0.36],
            [-0.82, 0],
          ]),
          fill: '#52f0ff',
          'fill-opacity': '0.18',
        }),
      );

      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [0.56, s * 0.62],
              [-0.06, s * 0.95],
              [-0.78, s * 0.64],
              [-0.04, s * 0.5],
            ]),
            fill: `url(#${gid}-body)`,
            stroke: `url(#${gid}-trim)`,
            'stroke-width': '1.7',
            'stroke-linejoin': 'miter',
          }),
        );
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [0.16, s * 0.7],
              [-0.06, s * 0.8],
              [-0.28, s * 0.7],
              [-0.06, s * 0.6],
            ]),
            fill: s < 0 ? '#52f0ff' : '#ff52d4',
            'fill-opacity': '0.92',
          }),
        );
      }

      svg.appendChild(mk('circle', { cx: '32', cy: '31.5', r: '8', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.28, 0],
            [0.02, 0.2],
            [-0.24, 0],
            [0.02, -0.2],
          ]),
          fill: '#ffffff',
          stroke: '#52f0ff',
          'stroke-width': '0.8',
        }),
      );
      break;
    }

    case 'valkyrieS': {
      // 1:1 VALKYRIE-S Twin-Hull Open Catamaran Drone Carrier Deck
      // Cold steel silver-white & ice-cyan beveled deck, catapult light rails, central launch core
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#3d627d'],
        ['48%', '#243c52'],
        ['100%', '#121f2c'],
      ]);
      addLinGrad(`${gid}-deck`, '0%', '0%', '0%', '100%', [
        ['0%', '#e8fbff'],
        ['45%', '#7de8e0'],
        ['100%', '#38bdf8'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['45%', '#5eead4', '0.92'],
        ['100%', '#38bdf8', '0'],
      ]);

      // Twin broad ion-teal carrier engine plumes
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.74, s * 0.37],
              [-1.08, s * 0.49],
              [-0.74, s * 0.6],
            ]),
            fill: '#5eead4',
            'fill-opacity': '0.82',
          }),
        );
      }

      // Open central catapult bay progressive launch light bars
      for (const [bx, op] of [
        [0.3, '0.92'],
        [0.54, '0.72'],
        [0.78, '0.52'],
      ] as const) {
        svg.appendChild(
          mk('line', {
            x1: (32 - 0.22 * scale).toFixed(1),
            y1: (32 - bx * scale).toFixed(1),
            x2: (32 + 0.22 * scale).toFixed(1),
            y2: (32 - bx * scale).toFixed(1),
            stroke: '#bffcff',
            'stroke-width': '1.8',
            'stroke-opacity': op,
            'stroke-linecap': 'square',
          }),
        );
      }

      // Exact twin-hull catamaran carrier silhouette (matches traceHullSilhouette('valkyrieS') 1:1)
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.23, 0],
            [0.14, 0.31],
            [0.86, 0.31],
            [1.0, 0.4],
            [0.8, 0.66],
            [0.34, 0.66],
            [0.03, 1.0],
            [-0.46, 0.97],
            [-0.77, 0.66],
            [-0.89, 0.46],
            [-0.69, 0.31],
            [-0.77, 0.17],
            [-0.77, -0.17],
            [-0.69, -0.31],
            [-0.89, -0.46],
            [-0.77, -0.66],
            [-0.46, -0.97],
            [0.03, -1.0],
            [0.34, -0.66],
            [0.8, -0.66],
            [1.0, -0.4],
            [0.86, -0.31],
            [0.14, -0.31],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-deck)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );

      // 3D cold-steel silver-white angled right carrier wing bevel facet
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.98, 0.41],
            [0.79, 0.64],
            [0.34, 0.64],
            [0.03, 0.98],
            [-0.44, 0.95],
            [-0.74, 0.65],
            [-0.52, 0.42],
            [0.84, 0.33],
          ]),
          fill: '#dcfaff',
          'fill-opacity': '0.16',
        }),
      );

      // Twin illuminated catapult flight-deck rails + calibration chevrons
      for (const s of [-1, 1]) {
        const railX = (32 + s * 0.47 * scale).toFixed(1);
        svg.appendChild(
          mk('line', {
            x1: railX,
            y1: (32 - 0.84 * scale).toFixed(1),
            x2: railX,
            y2: (32 + 0.32 * scale).toFixed(1),
            stroke: '#5eead4',
            'stroke-width': '2',
            'stroke-linecap': 'square',
          }),
        );
        // Silver-white deck edge guide strip
        svg.appendChild(
          mk('line', {
            x1: (32 + s * 0.56 * scale).toFixed(1),
            y1: (32 - 0.72 * scale).toFixed(1),
            x2: (32 + s * 0.56 * scale).toFixed(1),
            y2: (32 + 0.16 * scale).toFixed(1),
            stroke: '#e8fbff',
            'stroke-width': '0.9',
            'stroke-opacity': '0.7',
            'stroke-dasharray': '2.5 2.5',
          }),
        );
      }

      // Central circular drone command pad & ice-cyan core
      const padCy = (32 + 0.23 * scale).toFixed(1);
      svg.appendChild(mk('circle', { cx: '32', cy: padCy, r: '8.5', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: `32,${(32 + 0.23 * scale - 6.4).toFixed(1)} 37.5,${(32 + 0.23 * scale - 3.2).toFixed(1)} 37.5,${(32 + 0.23 * scale + 3.2).toFixed(1)} 32,${(32 + 0.23 * scale + 6.4).toFixed(1)} 26.5,${(32 + 0.23 * scale + 3.2).toFixed(1)} 26.5,${(32 + 0.23 * scale - 3.2).toFixed(1)}`,
          fill: '#132433',
          stroke: '#e6faff',
          'stroke-width': '1.4',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: `32,${(32 + 0.23 * scale - 3.4).toFixed(1)} 35.4,${padCy} 32,${(32 + 0.23 * scale + 3.4).toFixed(1)} 28.6,${padCy}`,
          fill: '#5eead4',
          stroke: '#ffffff',
          'stroke-width': '0.7',
        }),
      );
      break;
    }

    case 'chronosK': {
      // 1:1 CHRONOS-K Faceted Temporal Needle + Dual Counter-Angled Astrolabe Rings + Sapphire/Violet-Gold Facets
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#244778'],
        ['52%', '#2c2368'],
        ['100%', '#131438'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '100%', '100%', [
        ['0%', '#fde68a'],
        ['48%', '#67e8f9'],
        ['100%', '#818cf8'],
      ]);
      addLinGrad(`${gid}-ring`, '0%', '0%', '100%', '100%', [
        ['0%', '#38bdf8'],
        ['50%', '#818cf8'],
        ['100%', '#fde68a'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['48%', '#67e8f9', '0.9'],
        ['100%', '#818cf8', '0'],
      ]);

      // Focused sapphire-ice chronometric tail plume
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [-0.78, -0.14],
            [-1.12, 0],
            [-0.78, 0.14],
          ]),
          fill: '#67e8f9',
          'fill-opacity': '0.84',
        }),
      );

      // Outer 4-quadrant floating astrolabe ring segments (exact match to traceHullSilhouette('chronosK'))
      const rOuter = 23.2;
      const rInner = 19.2;
      const baseRot = 0.22;
      for (let k = 0; k < 4; k++) {
        const a0 = baseRot + k * (Math.PI * 0.5) + 0.16;
        const a1 = a0 + Math.PI * 0.5 - 0.36;
        svg.appendChild(
          mk('path', {
            d: describeArcWedgePath(32, 32, rOuter, rInner, a0, a1),
            fill: `url(#${gid}-body)`,
            stroke: `url(#${gid}-ring)`,
            'stroke-width': '1.35',
            'stroke-linejoin': 'miter',
          }),
        );
      }

      // 12 precision astrolabe dial calibration ticks along outer perimeter
      for (let t = 0; t < 12; t++) {
        const a = (t / 12) * Math.PI * 2 - Math.PI * 0.5;
        const isMajor = t % 3 === 0;
        const r0 = isMajor ? 16.4 : 18.0;
        const r1 = isMajor ? 25.0 : 21.6;
        svg.appendChild(
          mk('line', {
            x1: (32 + Math.cos(a) * r0).toFixed(1),
            y1: (32 + Math.sin(a) * r0).toFixed(1),
            x2: (32 + Math.cos(a) * r1).toFixed(1),
            y2: (32 + Math.sin(a) * r1).toFixed(1),
            stroke: isMajor ? '#fde68a' : '#818cf8',
            'stroke-width': isMajor ? '1.35' : '0.85',
            'stroke-opacity': isMajor ? '0.92' : '0.68',
          }),
        );
      }

      // Inner counter-angled gold-violet timing ring
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '32',
          r: '13.8',
          fill: 'none',
          stroke: '#fde68a',
          'stroke-width': '1.3',
          'stroke-dasharray': '5.5 3.5',
          'stroke-opacity': '0.88',
        }),
      );

      // Central razor-faceted temporal needle crystal
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.97, 0],
            [0.26, 0.25],
            [-0.37, 0.28],
            [-0.86, 0],
            [-0.37, -0.28],
            [0.26, -0.25],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.75',
          'stroke-linejoin': 'miter',
        }),
      );
      // Sapphire right-facet directional sheen & violet-gold spine crease
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.94, 0],
            [0.25, 0.23],
            [-0.36, 0.26],
            [-0.83, 0],
          ]),
          fill: '#67e8f9',
          'fill-opacity': '0.2',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '32',
          y1: (32 - 0.92 * scale).toFixed(1),
          x2: '32',
          y2: (32 + 0.82 * scale).toFixed(1),
          stroke: '#fde68a',
          'stroke-width': '0.95',
          'stroke-opacity': '0.78',
        }),
      );

      // Radiant ice-white & sapphire diamond temporal core
      svg.appendChild(mk('circle', { cx: '32', cy: '32', r: '7.2', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.3, 0],
            [0, 0.19],
            [-0.3, 0],
            [0, -0.19],
          ]),
          fill: '#e8fbff',
          stroke: '#fde68a',
          'stroke-width': '0.9',
        }),
      );
      break;
    }

    case 'reaperV': {
      // 1:1 REAPER-V Forward-Swept Twin Serrated Scythe Cleaver Wings + Obsidian Deck + Blazing Crimson Core
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#421523'],
        ['48%', '#210b15'],
        ['100%', '#0c050a'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#facc15'],
        ['38%', '#fb7185'],
        ['100%', '#e11d48'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#fff8c4', '1'],
        ['42%', '#ff3b5c', '0.95'],
        ['100%', '#9f1239', '0'],
      ]);

      // Twin aggressive crimson-gold berserk afterburners
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.68, s * 0.24],
              [-1.1, s * 0.36],
              [-0.68, s * 0.47],
            ]),
            fill: '#ff486c',
            'fill-opacity': '0.88',
          }),
        );
      }

      // Exact forward-swept twin serrated scythe cleaver silhouette (matches traceHullSilhouette('reaperV') 1:1)
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.6, 0],
            [0.09, 0.27],
            [0.37, 0.46],
            [1.0, 0.41],
            [0.46, 0.83],
            [-0.17, 0.94],
            [-0.46, 0.89],
            [-0.49, 0.21],
            [-0.74, 0.66],
            [-0.97, 0.57],
            [-0.83, 0.17],
            [-0.97, 0],
            [-0.83, -0.17],
            [-0.97, -0.57],
            [-0.74, -0.66],
            [-0.49, -0.21],
            [-0.46, -0.89],
            [-0.17, -0.94],
            [0.46, -0.83],
            [1.0, -0.41],
            [0.37, -0.46],
            [0.09, -0.27],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );

      // 3D right obsidian blade facet + serrated crimson-gold inner edge inlays
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.97, 0.42],
            [0.45, 0.81],
            [-0.16, 0.92],
            [-0.2, 0.58],
            [0.37, 0.46],
          ]),
          fill: '#fb7185',
          'fill-opacity': '0.18',
        }),
      );
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polyline', {
            points: poly([
              [0.86, s * 0.48],
              [0.54, s * 0.64],
              [0.4, s * 0.78],
              [0.06, s * 0.78],
              [-0.14, s * 0.88],
            ]),
            fill: 'none',
            stroke: '#facc15',
            'stroke-width': '1.25',
            'stroke-opacity': '0.88',
          }),
        );
      }

      // Predatory forward crimson visor diamond
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.44, 0],
            [0.06, 0.15],
            [-0.12, 0],
            [0.06, -0.15],
          ]),
          fill: '#fb7185',
          stroke: '#ffe4e6',
          'stroke-width': '0.85',
        }),
      );

      // Blazing crimson-gold pulse core inside octagonal obsidian collar
      const coreCy = (32 + 0.14 * scale).toFixed(1);
      svg.appendChild(mk('circle', { cx: '32', cy: coreCy, r: '8.2', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: `32,${(32 + 0.14 * scale - 5.2).toFixed(1)} 36.8,${coreCy} 32,${(32 + 0.14 * scale + 5.2).toFixed(1)} 27.2,${coreCy}`,
          fill: '#fde047',
          stroke: '#ff3860',
          'stroke-width': '1.1',
        }),
      );
      break;
    }

    case 'tempestR': {
      // 1:1 TEMPEST-R Forward-Forked Twin-Rail Thunder Interceptor
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#193b5e'],
        ['50%', '#10243d'],
        ['100%', '#091426'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#fde047'],
        ['45%', '#38bdf8'],
        ['100%', '#0284c7'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['45%', '#fde047', '0.94'],
        ['100%', '#38bdf8', '0'],
      ]);

      // Twin high-voltage plasma afterburners
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.62, s * 0.22],
              [-1.12, s * 0.32],
              [-0.62, s * 0.44],
            ]),
            fill: '#38bdf8',
            'fill-opacity': '0.86',
          }),
        );
      }

      // Jagged gold-white arc lightning crackling between the forward twin-rail prongs
      svg.appendChild(
        mk('polyline', {
          points: poly([
            [0.86, -0.25],
            [0.74, -0.11],
            [0.82, 0.02],
            [0.68, 0.13],
            [0.86, 0.25],
          ]),
          fill: 'none',
          stroke: '#fde047',
          'stroke-width': '1.7',
          'stroke-linejoin': 'miter',
        }),
      );
      svg.appendChild(
        mk('polyline', {
          points: poly([
            [0.54, -0.23],
            [0.6, -0.04],
            [0.5, 0.1],
            [0.54, 0.23],
          ]),
          fill: 'none',
          stroke: '#e0f2fe',
          'stroke-width': '1.1',
          'stroke-opacity': '0.88',
        }),
      );

      // Forward-forked twin-rail storm chassis + swept stabilizer wings
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.34, 0],
            [0.24, 0.2],
            [1.0, 0.26],
            [0.88, 0.44],
            [0.26, 0.42],
            [-0.14, 0.94],
            [-0.58, 0.88],
            [-0.44, 0.48],
            [-0.86, 0.48],
            [-0.64, 0.22],
            [-0.78, 0],
            [-0.64, -0.22],
            [-0.86, -0.48],
            [-0.44, -0.48],
            [-0.58, -0.88],
            [-0.14, -0.94],
            [0.26, -0.42],
            [0.88, -0.44],
            [1.0, -0.26],
            [0.24, -0.2],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.8',
          'stroke-linejoin': 'miter',
        }),
      );

      // 3D right bevel highlight facet
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.98, 0.27],
            [0.86, 0.42],
            [0.26, 0.4],
            [-0.14, 0.91],
            [-0.54, 0.85],
            [-0.36, 0.42],
          ]),
          fill: '#38bdf8',
          'fill-opacity': '0.2',
        }),
      );

      // Rail conductor coil strips on both forward prongs
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('line', {
            x1: (32 + s * 0.34 * scale).toFixed(1),
            y1: (32 - 0.86 * scale).toFixed(1),
            x2: (32 + s * 0.34 * scale).toFixed(1),
            y2: (32 - 0.26 * scale).toFixed(1),
            stroke: '#fde047',
            'stroke-width': '1.6',
            'stroke-linecap': 'square',
          }),
        );
      }

      // Central storm capacitor core
      svg.appendChild(mk('circle', { cx: '32', cy: '33.5', r: '8', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.24, 0],
            [-0.06, 0.22],
            [-0.38, 0],
            [-0.06, -0.22],
          ]),
          fill: '#38bdf8',
          stroke: '#fef9c3',
          'stroke-width': '1.0',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.1, 0],
            [-0.06, 0.1],
            [-0.22, 0],
            [-0.06, -0.1],
          ]),
          fill: '#ffffff',
        }),
      );
      break;
    }

    case 'bastionM': {
      // 1:1 BASTION-M Heavy Octagonal Armored Twin-Wing Fortress
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#4a3d20'],
        ['52%', '#292318'],
        ['100%', '#151411'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '0%', '100%', [
        ['0%', '#fef08a'],
        ['48%', '#fbbf24'],
        ['100%', '#34d399'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['45%', '#34d399', '0.94'],
        ['100%', '#fbbf24', '0'],
      ]);

      // Broad heavy rear thruster bar
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [-0.78, -0.34],
            [-1.08, -0.2],
            [-1.08, 0.2],
            [-0.78, 0.34],
          ]),
          fill: '#fbbf24',
          'fill-opacity': '0.78',
        }),
      );

      // Symmetrical deployable heavy bunker wings + octagonal citadel silhouette
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.84, 0.26],
            [0.54, 0.56],
            [0.64, 0.74],
            [0.32, 0.98],
            [-0.38, 0.98],
            [-0.7, 0.74],
            [-0.58, 0.52],
            [-0.84, 0.32],
            [-0.84, -0.32],
            [-0.58, -0.52],
            [-0.7, -0.74],
            [-0.38, -0.98],
            [0.32, -0.98],
            [0.64, -0.74],
            [0.54, -0.56],
            [0.84, -0.26],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.9',
          'stroke-linejoin': 'miter',
        }),
      );

      // Armored right wing bevel & inner octagonal bastion bulkhead
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.62, 0.73],
            [0.31, 0.95],
            [-0.36, 0.95],
            [-0.67, 0.73],
            [-0.48, 0.52],
            [0.48, 0.52],
          ]),
          fill: '#fbbf24',
          'fill-opacity': '0.18',
        }),
      );

      // 4 Quad-Turret Pylon Pods mounted on the twin fortress wings
      for (const s of [-1, 1]) {
        for (const px of [0.24, -0.3]) {
          svg.appendChild(
            mk('polygon', {
              points: poly([
                [px + 0.16, s * 0.76],
                [px, s * 0.88],
                [px - 0.16, s * 0.76],
                [px, s * 0.64],
              ]),
              fill: '#1b2620',
              stroke: '#34d399',
              'stroke-width': '1.25',
            }),
          );
          svg.appendChild(
            mk('line', {
              x1: (32 + s * 0.76 * scale).toFixed(1),
              y1: (32 - (px + 0.14) * scale).toFixed(1),
              x2: (32 + s * 0.76 * scale).toFixed(1),
              y2: (32 - (px + 0.32) * scale).toFixed(1),
              stroke: '#fef08a',
              'stroke-width': '1.5',
            }),
          );
        }
      }

      // Regenerating emerald-gold octagonal shield reactor core
      svg.appendChild(mk('circle', { cx: '32', cy: '32', r: '9.5', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: '28,23.5 36,23.5 40.5,28 40.5,36 36,40.5 28,40.5 23.5,36 23.5,28',
          fill: '#17261f',
          stroke: '#34d399',
          'stroke-width': '1.6',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '32,27.2 36.8,32 32,36.8 27.2,32',
          fill: '#fef08a',
          stroke: '#ffffff',
          'stroke-width': '0.8',
        }),
      );
      break;
    }

    case 'mirageN': {
      // 1:1 MIRAGE-N Split Butterfly Twin-Mirror Prism Frame
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#421a56'],
        ['52%', '#24143e'],
        ['100%', '#111830'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '100%', '100%', [
        ['0%', '#38e8ff'],
        ['50%', '#e879f9'],
        ['100%', '#f472b6'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#ffffff', '1'],
        ['42%', '#e879f9', '0.94'],
        ['100%', '#38e8ff', '0'],
      ]);

      // Cross-refracting optical hard-light links to detached mirror wings
      for (const s of [-1, 1]) {
        svg.appendChild(
          mk('line', {
            x1: (32 + s * 0.24 * scale).toFixed(1),
            y1: (32 - 0.12 * scale).toFixed(1),
            x2: (32 + s * 0.54 * scale).toFixed(1),
            y2: (32 - 0.34 * scale).toFixed(1),
            stroke: '#38e8ff',
            'stroke-width': '1.6',
          }),
        );
        svg.appendChild(
          mk('line', {
            x1: (32 + s * 0.22 * scale).toFixed(1),
            y1: (32 + 0.22 * scale).toFixed(1),
            x2: (32 + s * 0.52 * scale).toFixed(1),
            y2: (32 + 0.34 * scale).toFixed(1),
            stroke: '#e879f9',
            'stroke-width': '1.6',
          }),
        );
      }

      // Sleek twin-helix optical central needle fuselage
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [1.02, 0],
            [0.36, 0.24],
            [-0.1, 0.3],
            [-0.92, 0.14],
            [-0.72, 0],
            [-0.92, -0.14],
            [-0.1, -0.3],
            [0.36, -0.24],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.75',
          'stroke-linejoin': 'miter',
        }),
      );

      // Detached butterfly double-mirror upper & lower folded wings on each side
      for (const s of [-1, 1]) {
        // Upper prism butterfly mirror plate
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [0.74, s * 0.42],
              [0.44, s * 0.98],
              [-0.02, s * 0.84],
              [0.14, s * 0.4],
            ]),
            fill: `url(#${gid}-body)`,
            stroke: s > 0 ? '#e879f9' : '#38e8ff',
            'stroke-width': '1.65',
            'stroke-linejoin': 'miter',
          }),
        );
        // Reflective mirror sheen facet on upper wing
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [0.68, s * 0.46],
              [0.42, s * 0.92],
              [0.18, s * 0.58],
            ]),
            fill: s > 0 ? '#f0abfc' : '#67e8f9',
            'fill-opacity': '0.26',
          }),
        );
        // Lower swept mirror fin
        svg.appendChild(
          mk('polygon', {
            points: poly([
              [-0.1, s * 0.42],
              [-0.22, s * 0.86],
              [-0.86, s * 0.64],
              [-0.56, s * 0.34],
            ]),
            fill: `url(#${gid}-body)`,
            stroke: s > 0 ? '#38e8ff' : '#e879f9',
            'stroke-width': '1.55',
            'stroke-linejoin': 'miter',
          }),
        );
      }

      // Kaleidoscopic diamond optical lens core
      svg.appendChild(mk('circle', { cx: '32', cy: '31', r: '7.5', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.32, 0],
            [0.04, 0.18],
            [-0.24, 0],
            [0.04, -0.18],
          ]),
          fill: '#ffffff',
          stroke: '#e879f9',
          'stroke-width': '0.95',
        }),
      );
      break;
    }

    case 'novaX': {
      // 1:1 NOVA-X Eclipse Gravity-Ring Singularity Flagship
      addLinGrad(`${gid}-body`, '0%', '0%', '100%', '100%', [
        ['0%', '#3b155e'],
        ['52%', '#1e0d36'],
        ['100%', '#11061c'],
      ]);
      addLinGrad(`${gid}-trim`, '0%', '0%', '100%', '100%', [
        ['0%', '#fde047'],
        ['45%', '#ff5d8f'],
        ['100%', '#a855f7'],
      ]);
      addRadGrad(`${gid}-core`, [
        ['0%', '#05020a', '1'],
        ['55%', '#19062b', '1'],
        ['78%', '#ff5d8f', '0.98'],
        ['92%', '#a855f7', '0.72'],
        ['100%', '#a855f7', '0'],
      ]);

      // Outer segmented gravitational accretion ring (3 arcs framing the flagship)
      for (let k = 0; k < 3; k++) {
        const a0 = -Math.PI * 0.5 + (k * Math.PI * 2) / 3 + 0.22;
        const a1 = a0 + (Math.PI * 2) / 3 - 0.44;
        svg.appendChild(
          mk('path', {
            d: describeArcWedgePath(32, 33, 24.4, 21.0, a0, a1),
            fill: `url(#${gid}-body)`,
            stroke: `url(#${gid}-trim)`,
            'stroke-width': '1.35',
            'stroke-linejoin': 'miter',
          }),
        );
      }

      // Swept triple-pronged star-crown flagship hull cradling the eclipse core
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [1.04, 0],
            [0.44, 0.2],
            [0.72, 0.54],
            [0.12, 0.78],
            [-0.58, 0.88],
            [-0.92, 0.54],
            [-0.5, 0.3],
            [-0.96, 0],
            [-0.5, -0.3],
            [-0.92, -0.54],
            [-0.58, -0.88],
            [0.12, -0.78],
            [0.72, -0.54],
            [0.44, -0.2],
          ]),
          fill: `url(#${gid}-body)`,
          stroke: `url(#${gid}-trim)`,
          'stroke-width': '1.85',
          'stroke-linejoin': 'miter',
        }),
      );

      // 3D crown bevel highlight facet
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [1.0, 0],
            [0.44, 0.2],
            [0.7, 0.52],
            [0.12, 0.75],
            [-0.54, 0.84],
            [-0.36, 0.36],
          ]),
          fill: '#ff5d8f',
          'fill-opacity': '0.18',
        }),
      );

      // Blazing eclipse corona & obsidian event-horizon singularity core
      svg.appendChild(mk('circle', { cx: '32', cy: '33', r: '11.8', fill: `url(#${gid}-core)` }));
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '33',
          r: '7.6',
          fill: '#06020d',
          stroke: '#fde047',
          'stroke-width': '1.5',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '33',
          r: '10.4',
          fill: 'none',
          stroke: '#ff5d8f',
          'stroke-width': '1.1',
          'stroke-dasharray': '4 3',
        }),
      );
      // Forward photon spear tip
      svg.appendChild(
        mk('polygon', {
          points: poly([
            [0.92, 0],
            [0.66, 0.09],
            [0.52, 0],
            [0.66, -0.09],
          ]),
          fill: '#fde047',
        }),
      );
      break;
    }
  }

  return svg;
}

const CHALLENGE_MODAL_STYLES = `
.overlay-modal.ch-overlay {
  position: fixed;
  inset: 0;
  z-index: 26;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.85);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  font-family: inherit;
  color: var(--text);
}

.overlay-modal.ch-overlay.hidden {
  display: none !important;
}

.ch-frame {
  width: min(1080px, 100%);
  max-height: min(760px, calc(100dvh - 32px));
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
  animation: ch-panel-enter 0.18s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes ch-panel-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.988);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.ch-panel {
  position: relative;
  flex: 1;
  min-height: 0;
  max-height: min(758px, calc(100dvh - 34px));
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

.ch-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--shard, var(--accent)) 38%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* ==================== Header ==================== */
.ch-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 22px 12px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
  flex-wrap: wrap;
}

.ch-brand {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.ch-eyebrow {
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

.ch-eyebrow svg {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.ch-title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.ch-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.ch-subtitle {
  font-size: 12px;
  color: var(--muted);
  font-weight: 500;
}

.ch-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ch-wallet-box {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, var(--accent-2)) 46%, var(--hairline));
  border-left: 2px solid var(--shard, var(--accent-2));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
}

.ch-wallet-box svg {
  width: 15px;
  height: 15px;
  color: var(--shard, var(--accent-2));
}

.ch-wallet-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--shard, var(--text));
  line-height: 1;
}

.ch-wallet-unit {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.ch-close-btn {
  appearance: none;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.ch-close-btn svg {
  width: 15px;
  height: 15px;
}

.ch-close-btn:hover,
.ch-close-btn:focus-visible {
  outline: none;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Live Telemetry Strip ==================== */
.ch-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  padding: 9px 22px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--accent);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
}

.ch-banner.tier-high {
  border-left-color: var(--shard, var(--accent-2));
}

.ch-banner.tier-extreme {
  border-left-color: var(--rarity-abyssal, var(--shard));
}

.ch-banner.tier-inferno {
  border-left-color: var(--danger, var(--rarity-curse));
}

.ch-banner-metrics {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ch-mult-box {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ch-mult-box svg {
  width: 14px;
  height: 14px;
  color: var(--shard, var(--accent-2));
}

.ch-mult-label {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted);
}

.ch-mult-value {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--shard, var(--accent-2));
}

.ch-risk-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  border: 1px solid var(--border);
  background: var(--surface-sunk);
  color: var(--accent-bright, var(--accent));
}

.ch-risk-badge.tier-high {
  border-color: color-mix(in srgb, var(--shard) 65%, var(--hairline));
  color: var(--shard);
}

.ch-risk-badge.tier-extreme {
  border-color: color-mix(in srgb, var(--rarity-abyssal) 75%, var(--hairline));
  color: var(--rarity-abyssal);
}

.ch-risk-badge.tier-inferno {
  border-color: color-mix(in srgb, var(--danger) 80%, var(--hairline));
  background: color-mix(in srgb, var(--danger) 14%, var(--surface-sunk));
  color: var(--danger);
}

.ch-banner-loadout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text);
}

.ch-banner-loadout-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.ch-banner-loadout-trial {
  padding: 1px 6px;
  border-radius: 2px;
  background: var(--shard, var(--accent-2));
  color: var(--ink-on-accent, #041016);
  font-size: 10px;
  font-weight: 900;
}

.ch-source-strip {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 6px 22px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
  font-size: 11.5px;
  color: var(--muted);
}

.ch-source-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ch-source-item svg {
  width: 13px;
  height: 13px;
  color: var(--shard, var(--accent-2));
}

.ch-source-trial-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, var(--accent-2)) 60%, var(--hairline));
  background: color-mix(in srgb, var(--shard, var(--accent-2)) 12%, var(--surface-elevated));
  color: var(--shard, var(--accent-2));
  font-size: 11px;
  font-weight: 800;
}

.ch-banner-mods {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--muted);
}

.ch-mod-chip {
  padding: 2px 7px;
  border-radius: 2px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--shard, var(--accent));
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
}

/* ==================== Primary Navigation Tabs ==================== */
.ch-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface, rgba(6, 20, 26, 0.96));
}

.ch-tab-btn {
  appearance: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 9px 14px;
  border: none;
  border-right: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.ch-tab-btn:last-child {
  border-right: none;
}

.ch-tab-btn svg {
  width: 15px;
  height: 15px;
}

.ch-tab-count {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted);
}

.ch-tab-btn:hover {
  background: var(--surface-elevated);
  color: var(--text);
}

.ch-tab-btn.active {
  background: var(--surface-elevated);
  color: var(--text);
}

.ch-tab-btn.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent-bright, var(--accent));
}

.ch-tab-btn.active .ch-tab-count {
  border-color: var(--accent);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Scrollable Body ==================== */
.ch-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.ch-body::-webkit-scrollbar {
  width: 6px;
}

.ch-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

.ch-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ch-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.12));
}

.ch-section-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ch-section-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text);
}

.ch-section-title svg {
  width: 15px;
  height: 15px;
  color: var(--accent);
}

.ch-section-count {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.ch-section-sub {
  font-size: 12px;
  color: var(--muted);
}

/* ==================== Weapon Core Mod Quick Bar (3 Mods) ==================== */
.ch-wmod-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--accent);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
}

.ch-wmod-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ch-wmod-combo {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
}

.ch-wmod-weapon-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 42%, var(--hairline));
  background: var(--surface-elevated);
  color: var(--text);
  font-weight: 700;
}

.ch-wmod-weapon-tag svg {
  width: 13px;
  height: 13px;
  color: var(--accent-bright, var(--accent));
}

.ch-wmod-sig {
  color: var(--muted);
  font-size: 11.5px;
}

.ch-wmod-stat-strip {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.ch-wmod-stat {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--accent-2, var(--text));
}

.ch-wmod-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ch-wmod-card {
  appearance: none;
  text-align: left;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 2px solid var(--hairline);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.12s ease;
}

.ch-wmod-card:hover {
  border-color: var(--border);
  transform: translateY(-1px);
}

.ch-wmod-card.selected {
  border-color: var(--accent);
  border-left: 3px solid var(--accent-bright, var(--accent));
  background: color-mix(in srgb, var(--accent) 11%, var(--surface-elevated));
}

.ch-wmod-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ch-wmod-id {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.ch-wmod-icon {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
}

.ch-wmod-icon svg {
  width: 14px;
  height: 14px;
}

.ch-wmod-card.selected .ch-wmod-icon {
  border-color: var(--accent);
  color: var(--accent-bright, var(--accent));
}

.ch-wmod-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

.ch-wmod-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--muted);
}

.ch-wmod-card.selected .ch-wmod-code {
  color: var(--accent-bright, var(--accent));
}

.ch-wmod-state {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 10px;
  font-weight: 800;
  color: var(--muted);
}

.ch-wmod-card.selected .ch-wmod-state {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
}

.ch-wmod-desc {
  font-size: 11.5px;
  line-height: 1.48;
  color: var(--muted);
}

.ch-wmod-card.selected .ch-wmod-desc {
  color: var(--text);
}

/* ==================== Interceptor Hulls Grid (2xN) ==================== */
.ch-hull-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.ch-hull-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 11px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--hairline);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%);
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.12s ease;
}

.ch-hull-card.unlocked {
  cursor: pointer;
  border-left-color: var(--border);
}

.ch-hull-card.unlocked:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
}

.ch-hull-card.selected {
  border-color: var(--accent);
  border-left-color: var(--accent-bright, var(--accent));
  background: color-mix(in srgb, var(--accent) 10%, var(--surface-elevated));
}

.ch-hull-card.locked {
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
  border-style: dashed;
  border-left-style: solid;
  border-left-color: var(--hairline);
}

.ch-hull-card.locked.milestone-ready {
  border-left-color: var(--shard, var(--accent-bright));
}

.ch-hull-card.locked.milestone-ready {
  border-left-color: var(--shard, var(--accent-bright));
}

.ch-hull-card.daily-trial {
  cursor: pointer;
  border-style: solid;
  border-color: color-mix(in srgb, var(--shard, var(--accent-2)) 62%, var(--hairline));
  border-left: 3px solid var(--shard, var(--accent-2));
  background: color-mix(in srgb, var(--shard, var(--accent-2)) 7%, var(--surface-elevated));
}

.ch-hull-card.daily-trial:hover {
  border-color: var(--shard, var(--accent-2));
  transform: translateY(-1px);
}

.ch-hull-card.daily-trial.selected {
  border-color: var(--shard, var(--accent-2));
  background: color-mix(in srgb, var(--shard, var(--accent-2)) 14%, var(--surface-elevated));
}

.ch-hull-card.daily-trial .ch-bullet-list li,
.ch-hull-card.daily-trial .ch-hull-od-desc {
  color: var(--text);
}

.ch-hull-trial-ribbon {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 2px;
  background: var(--shard, var(--accent-2));
  color: var(--ink-on-accent, #041016);
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
}

.ch-hull-unlock-actions {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.ch-trial-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 2px;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: background-color 0.14s ease, color 0.14s ease;
}

.ch-trial-btn svg {
  width: 12px;
  height: 12px;
}

.ch-trial-btn:hover:not(:disabled) {
  background: var(--accent-bright, var(--accent));
}

.ch-trial-btn.is-active {
  border-color: var(--shard, var(--accent-2));
  background: color-mix(in srgb, var(--shard, var(--accent-2)) 22%, var(--surface-sunk));
  color: var(--shard, var(--accent-2));
  cursor: default;
}

.ch-hull-top {
  display: flex;
  align-items: center;
  gap: 11px;
}

.ch-hull-emblem {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  background: var(--surface-sunk, rgba(3, 11, 16, 0.94));
  border: 1px solid var(--hairline);
}

.ch-hull-card.selected .ch-hull-emblem {
  border-color: var(--accent);
}

.ch-hull-svg {
  width: 50px;
  height: 50px;
  display: block;
}

.ch-hull-head {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ch-hull-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ch-hull-name {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
}

.ch-hull-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
  padding: 1px 6px;
  border-radius: 2px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
}

.ch-hull-role-tag {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.ch-hull-flavor {
  font-size: 11.5px;
  color: var(--muted);
  line-height: 1.4;
}

.ch-hull-status {
  flex-shrink: 0;
  align-self: flex-start;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 2px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  color: var(--muted);
}

.ch-hull-status.active {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
}

.ch-hull-status.ready {
  border-color: var(--shard, var(--accent-bright));
  background: color-mix(in srgb, var(--shard, var(--accent-bright)) 16%, var(--surface-sunk));
  color: var(--shard, var(--accent-bright));
}

/* Dedicated Weapon & Tactical Signature Strip */
.ch-hull-weapon-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.ch-hull-weapon-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  font-weight: 800;
  color: var(--text);
}

.ch-hull-weapon-main svg {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  color: var(--accent-bright, var(--accent));
}

.ch-hull-sig-tags {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.ch-hull-sig {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
}

.ch-hull-mod-chip {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--accent);
  background: var(--accent-soft);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

/* Hull Mastery Progress Row + Golden Master Emblem */
.ch-hull-mastery-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.ch-hull-mastery-row.is-master {
  border-color: color-mix(in srgb, var(--shard) 65%, var(--hairline));
  background: color-mix(in srgb, var(--shard) 10%, var(--surface-sunk));
}

.ch-hull-mastery-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
}

.ch-hull-mastery-lv {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--accent-bright, var(--accent));
}

.ch-hull-mastery-row.is-master .ch-hull-mastery-lv {
  color: var(--shard, #ffd166);
}

.ch-hull-master-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 2px;
  background: var(--shard, #ffd166);
  color: var(--ink-on-accent, #041016);
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.ch-hull-mastery-bonus {
  color: var(--muted);
  font-size: 10px;
  font-weight: 700;
}

.ch-hull-mastery-row.is-master .ch-hull-mastery-bonus {
  color: var(--shard, #ffd166);
}

.ch-hull-mastery-track {
  height: 3px;
  background: var(--surface-elevated);
  overflow: hidden;
}

.ch-hull-mastery-fill {
  height: 100%;
  background: var(--accent);
}

.ch-hull-mastery-row.is-master .ch-hull-mastery-fill {
  background: var(--shard, #ffd166);
}

/* Exclusive Hull Signature Overdrive Row */
.ch-hull-od-bar {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--od-c, var(--shard)) 40%, var(--hairline));
  border-left: 2px solid var(--od-c, var(--shard));
  background: color-mix(in srgb, var(--od-c, var(--shard)) 7%, var(--surface-sunk));
}

html[data-theme='umbra'] .ch-hull-od-bar {
  --od-c: var(--shard, #f5c451);
}

.ch-hull-od-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ch-hull-od-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--od-c, var(--shard));
}

.ch-hull-od-title svg {
  width: 12px;
  height: 12px;
}

.ch-hull-od-tag {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--muted);
}

.ch-hull-od-desc {
  font-size: 11.5px;
  line-height: 1.42;
  color: var(--text);
}

.ch-hull-card.locked .ch-hull-od-desc {
  color: var(--muted);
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
  content: '';
  position: absolute;
  left: 2px;
  top: 0.56em;
  width: 4px;
  height: 4px;
  background: var(--accent);
  transform: rotate(45deg);
}

.ch-hull-card.locked .ch-bullet-list li,
.ch-protocol-card:not(.active) .ch-bullet-list li {
  color: var(--muted);
}

.ch-hull-bars {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding-top: 2px;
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
  align-items: baseline;
}

.ch-hull-bar-num {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--text);
}

.ch-hull-bar-track {
  height: 3px;
  border-radius: 0;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  overflow: hidden;
}

.ch-hull-bar-fill {
  height: 100%;
  background: var(--accent);
}

.ch-hull-card.selected .ch-hull-bar-fill {
  background: var(--accent-bright, var(--accent));
}

.ch-hull-unlock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid var(--hairline);
}

.ch-hull-milestone {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--muted);
}

.ch-hull-milestone.met {
  color: var(--shard, var(--accent-bright));
  font-weight: 700;
}

.ch-unlock-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 2px;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--shard) 65%, var(--hairline));
  background: color-mix(in srgb, var(--shard) 14%, var(--surface-elevated));
  color: var(--shard);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}

.ch-unlock-btn svg {
  width: 13px;
  height: 13px;
}

.ch-unlock-btn-num {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
}

.ch-unlock-btn:hover:not(:disabled) {
  background: var(--shard);
  color: var(--ink-on-accent, #041016);
}

.ch-unlock-btn.milestone-free {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
}

.ch-unlock-btn.milestone-free:hover:not(:disabled) {
  background: var(--accent-bright, var(--accent));
}

.ch-unlock-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

/* ==================== Challenge Protocols Section (10 Protocols, 2x5) ==================== */
.ch-quick-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ch-quick-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 2px;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--text);
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.ch-quick-btn svg {
  width: 13px;
  height: 13px;
}

.ch-quick-btn:hover:not(:disabled) {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

.ch-quick-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ch-quick-btn.inferno {
  border-color: color-mix(in srgb, var(--danger) 58%, var(--hairline));
  background: color-mix(in srgb, var(--danger) 12%, var(--surface-elevated));
  color: var(--danger);
}

.ch-quick-btn.inferno:hover:not(:disabled) {
  border-color: var(--danger);
  background: var(--danger);
  color: var(--ink-on-accent, #041016);
}

.ch-proto-overview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--shard, var(--accent));
  background: var(--surface-sunk);
}

.ch-proto-overview-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.ch-proto-kpi {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 11.5px;
  color: var(--muted);
}

.ch-proto-kpi strong {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
}

.ch-proto-kpi.is-shard strong {
  color: var(--shard, var(--accent-2));
}

.ch-protocol-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
  padding: 11px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--hairline);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
  cursor: pointer;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.12s ease;
}

.ch-protocol-card:hover {
  border-color: var(--border);
  transform: translateY(-1px);
}

.ch-protocol-card.active {
  border-color: color-mix(in srgb, var(--danger) 72%, var(--border));
  border-left-color: var(--danger);
  background: color-mix(in srgb, var(--danger) 10%, var(--surface-elevated));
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
  gap: 9px;
  min-width: 0;
}

.ch-proto-icon {
  width: 28px;
  height: 28px;
  border-radius: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  flex-shrink: 0;
}

.ch-proto-icon svg {
  width: 15px;
  height: 15px;
}

.ch-protocol-card.active .ch-proto-icon {
  border-color: color-mix(in srgb, var(--danger) 65%, var(--hairline));
  color: var(--danger);
}

.ch-proto-name {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.2;
}

.ch-proto-en {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--muted);
  margin-top: 1px;
}

.ch-proto-reward {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard) 46%, var(--hairline));
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 800;
  color: var(--shard);
}

.ch-proto-reward svg {
  width: 11px;
  height: 11px;
}

.ch-protocol-card.active .ch-bullet-list li::before {
  background: var(--danger);
}

.ch-proto-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--hairline);
  font-size: 11px;
}

.ch-proto-toggle {
  font-weight: 800;
  color: var(--muted);
}

.ch-protocol-card.active .ch-proto-toggle {
  color: var(--danger);
}

.ch-proto-pip {
  width: 7px;
  height: 7px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  transform: rotate(45deg);
}

.ch-protocol-card.active .ch-proto-pip {
  border-color: var(--danger);
  background: var(--danger);
}

/* ==================== Footer ==================== */
.ch-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 22px;
  border-top: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
}

.ch-footer-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--muted);
}

.ch-footer-seg {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ch-footer-seg strong {
  color: var(--text);
  font-weight: 800;
}

.ch-footer-seg.is-mono strong {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: var(--shard, var(--accent-2));
}

.ch-footer-sep {
  color: var(--hairline);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
}

.ch-footer-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ch-btn-back {
  appearance: none;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.ch-btn-back:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.ch-btn-confirm {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 20px;
  border-radius: 2px;
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.05em;
  cursor: pointer;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  transition: background-color 0.14s ease;
}

.ch-btn-confirm svg {
  width: 14px;
  height: 14px;
}

.ch-btn-confirm:hover {
  background: var(--accent-bright, var(--accent));
}

/* ==================== Theme-Harmonized Inline Rich Text ==================== */
.ch-overlay .kw {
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

.ch-overlay .kw.kw-shard,
.ch-overlay .kw.kw-crit,
.ch-overlay .kw.kw-fire {
  color: var(--shard, var(--accent-2));
}

.ch-overlay .kw.kw-dust {
  color: var(--dust, var(--accent-bright));
}

.ch-overlay .kw.kw-relic,
.ch-overlay .kw.kw-void,
.ch-overlay .kw.kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.ch-overlay .kw.kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.ch-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

/* ==================== Responsive ==================== */
@media (max-width: 860px) {
  .ch-wmod-grid {
    grid-template-columns: 1fr;
  }
  .ch-hull-grid,
  .ch-protocol-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .overlay-modal.ch-overlay {
    padding: calc(10px + var(--safe-top, 0px)) calc(10px + var(--safe-right, 0px))
      calc(10px + var(--safe-bottom, 0px)) calc(10px + var(--safe-left, 0px));
  }
  .ch-frame {
    max-height: calc(100dvh - 20px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
  }
  .ch-panel {
    max-height: calc(100dvh - 22px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
  }
  .ch-header {
    padding: 12px 14px 10px;
    gap: 8px;
  }
  .ch-title {
    font-size: 18px;
  }
  .ch-subtitle {
    display: none;
  }
  .ch-banner {
    padding: 8px 14px;
    gap: 6px;
  }
  .ch-body {
    padding: 12px 14px 14px;
    gap: 12px;
  }
  .ch-hull-bars {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ch-footer {
    padding: 10px 14px;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .ch-footer-actions {
    display: grid;
    grid-template-columns: 1fr 1.5fr;
    gap: 8px;
    width: 100%;
  }
  .ch-btn-back,
  .ch-btn-confirm {
    min-height: 42px;
    width: 100%;
  }
}

@media (max-height: 540px) {
  .overlay-modal.ch-overlay {
    padding: 8px 12px;
  }
  .ch-frame {
    max-height: calc(100dvh - 16px);
  }
  .ch-panel {
    max-height: calc(100dvh - 18px);
  }
  .ch-header {
    padding: 9px 16px;
  }
  .ch-banner {
    padding: 6px 16px;
  }
  .ch-tab-btn {
    min-height: 36px;
    padding: 6px 12px;
  }
  .ch-body {
    padding: 10px 16px;
  }
  .ch-footer {
    padding: 8px 16px;
  }
}
`;

function ensureChallengeModalStyles(): void {
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing) {
    existing.textContent = CHALLENGE_MODAL_STYLES;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = CHALLENGE_MODAL_STYLES;
  document.head.appendChild(style);
}

function buildCombinedWeaponStats(hull: InterceptorHullDef, mod: WeaponModDef): string[] {
  const out: string[] = [];
  const dmg = Number((hull.stats.damageMult * mod.stats.damageMult).toFixed(2));
  const rate = Number((hull.stats.fireRateMult * mod.stats.fireRateMult).toFixed(2));
  const pierce = hull.stats.pierceBonus + mod.stats.pierceBonus;
  const critPct = Math.round((hull.stats.critChanceBonus + mod.stats.critChanceBonus) * 100);

  out.push(`主炮伤害 ×${dmg.toFixed(2)}`);
  out.push(`射速 ×${rate.toFixed(2)}`);
  if (mod.stats.extraProjectiles > 0) {
    out.push(`齐射 +${mod.stats.extraProjectiles}`);
  }
  if (pierce > 0) {
    out.push(`贯穿 +${pierce}`);
  }
  if (mod.stats.bulletSpeedMult !== 1) {
    out.push(`弹速 ×${mod.stats.bulletSpeedMult.toFixed(2)}`);
  }
  if (critPct > 0) {
    out.push(`暴击 +${critPct}%`);
  }
  return out;
}

export class ChallengeModal {
  private readonly overlay: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly walletValueEl: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly multValueEl: HTMLElement;
  private readonly riskBadgeEl: HTMLElement;
  private readonly bannerLoadoutEl: HTMLElement;
  private readonly bannerModsEl: HTMLElement;
  private readonly sourceTrialTagEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly hullSectionEl: HTMLElement;
  private readonly wmodComboEl: HTMLElement;
  private readonly wmodGridEl: HTMLElement;
  private readonly hullCountBadgeEl: HTMLElement;
  private readonly hullGridEl: HTMLElement;
  private readonly protocolSectionEl: HTMLElement;
  private readonly protocolOverviewStatsEl: HTMLElement;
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
  private dailyTrialHullId: HullId = getDailyTrialHullId();
  private selectedHull: HullId = loadSelectedHull();
  private selectedWeaponMod: WeaponModId = loadSelectedWeaponMod();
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
      this.overlay.className = 'overlay-modal ch-overlay hidden';
      this.ownedOverlay = false;
      this.overlay.textContent = '';
    } else {
      this.overlay = document.createElement('div');
      this.overlay.id = 'challenge-overlay';
      this.overlay.className = 'overlay-modal ch-overlay hidden';
      this.overlay.setAttribute('role', 'dialog');
      this.overlay.setAttribute('aria-modal', 'true');
      this.overlay.setAttribute('aria-labelledby', 'challenge-modal-title');
      const host = mountTarget ?? document.getElementById('app') ?? document.body;
      host.appendChild(this.overlay);
      this.ownedOverlay = true;
    }

    const frame = document.createElement('div');
    frame.className = 'ch-frame';

    const panel = document.createElement('div');
    panel.className = 'ch-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'ch-header';

    const brand = document.createElement('div');
    brand.className = 'ch-brand';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'ch-eyebrow';
    eyebrow.append(createIconElement('loadout'), document.createTextNode('SORTIE LOADOUT'));

    const titleRow = document.createElement('div');
    titleRow.className = 'ch-title-row';
    const heading = document.createElement('h2');
    heading.id = 'challenge-modal-title';
    heading.className = 'ch-title';
    heading.textContent = '出击配置';
    const sub = document.createElement('span');
    sub.className = 'ch-subtitle';
    sub.textContent = '战舰机体、主炮核心模组与极限挑战协议';
    titleRow.append(heading, sub);
    brand.append(eyebrow, titleRow);

    const headerRight = document.createElement('div');
    headerRight.className = 'ch-header-right';

    const walletBox = document.createElement('div');
    walletBox.className = 'ch-wallet-box';
    walletBox.setAttribute('data-tip', '当前可用潮晶，可直接解锁战舰机体或用于星港强化');
    this.walletValueEl = document.createElement('strong');
    this.walletValueEl.className = 'ch-wallet-val';
    this.walletValueEl.textContent = '0';
    const walletUnit = document.createElement('span');
    walletUnit.className = 'ch-wallet-unit';
    walletUnit.textContent = '潮晶';
    walletBox.append(createIconElement('shard'), this.walletValueEl, walletUnit);

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'ch-close-btn';
    btnClose.setAttribute('aria-label', '关闭出击配置');
    btnClose.setAttribute('data-tip', '关闭出击配置 (Esc)');
    btnClose.appendChild(createIconElement('close'));
    btnClose.addEventListener('click', () => this.dismiss());

    headerRight.append(walletBox, btnClose);
    header.append(brand, headerRight);

    // Live Tactical Telemetry Banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'ch-banner';

    const metricsRow = document.createElement('div');
    metricsRow.className = 'ch-banner-metrics';

    const multBox = document.createElement('div');
    multBox.className = 'ch-mult-box';
    const multLabel = document.createElement('span');
    multLabel.className = 'ch-mult-label';
    multLabel.textContent = '潮晶收益';
    this.multValueEl = document.createElement('strong');
    this.multValueEl.className = 'ch-mult-value';
    this.multValueEl.textContent = '×1.00';
    multBox.append(createIconElement('shard'), multLabel, this.multValueEl);

    this.riskBadgeEl = document.createElement('span');
    this.riskBadgeEl.className = 'ch-risk-badge tier-normal';
    this.riskBadgeEl.textContent = '常规';

    this.bannerLoadoutEl = document.createElement('span');
    this.bannerLoadoutEl.className = 'ch-banner-loadout';

    metricsRow.append(multBox, this.riskBadgeEl, this.bannerLoadoutEl);

    this.bannerModsEl = document.createElement('div');
    this.bannerModsEl.className = 'ch-banner-mods';

    this.bannerEl.append(metricsRow, this.bannerModsEl);

    // Compact 1-Line Shard Source & Daily Free Trial Notice Strip
    const sourceStrip = document.createElement('div');
    sourceStrip.className = 'ch-source-strip';

    const sourceItem = document.createElement('span');
    sourceItem.className = 'ch-source-item';
    sourceItem.append(
      createIconElement('shard'),
      document.createTextNode('潮晶来源：每局结算 / 星港悬赏 / 成就与图鉴里程碑'),
    );

    this.sourceTrialTagEl = document.createElement('span');
    this.sourceTrialTagEl.className = 'ch-source-trial-tag';
    sourceStrip.append(sourceItem, this.sourceTrialTagEl);

    // Tabs Bar
    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'ch-tabs';
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', '出击配置分页');

    // Scrollable Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'ch-body';

    // Section 1: Weapon Core Mods (3) + Interceptor Hulls (7)
    this.hullSectionEl = document.createElement('section');
    this.hullSectionEl.className = 'ch-section';
    this.hullSectionEl.setAttribute('aria-label', '战舰机体与主炮模组');

    const wmodPanel = document.createElement('div');
    wmodPanel.className = 'ch-wmod-panel';

    const wmodTop = document.createElement('div');
    wmodTop.className = 'ch-wmod-top';

    const wmodTitleGroup = document.createElement('div');
    wmodTitleGroup.className = 'ch-section-title-group';
    const wmodTitle = document.createElement('h3');
    wmodTitle.className = 'ch-section-title';
    wmodTitle.append(createIconElement('firepower'), document.createTextNode('主炮核心模组'));
    const wmodCount = document.createElement('span');
    wmodCount.className = 'ch-section-count';
    wmodCount.textContent = `${WEAPON_MODS.length} 套`;
    wmodTitleGroup.append(wmodTitle, wmodCount);

    this.wmodComboEl = document.createElement('div');
    this.wmodComboEl.className = 'ch-wmod-combo';

    wmodTop.append(wmodTitleGroup, this.wmodComboEl);

    this.wmodGridEl = document.createElement('div');
    this.wmodGridEl.className = 'ch-wmod-grid';
    this.wmodGridEl.setAttribute('role', 'radiogroup');
    this.wmodGridEl.setAttribute('aria-label', '主炮核心模组选择');

    wmodPanel.append(wmodTop, this.wmodGridEl);

    const hullHead = document.createElement('div');
    hullHead.className = 'ch-section-head';
    const hullTitleGroup = document.createElement('div');
    hullTitleGroup.className = 'ch-section-title-group';
    const hullTitle = document.createElement('h3');
    hullTitle.className = 'ch-section-title';
    hullTitle.append(createIconElement('loadout'), document.createTextNode('战舰机体'));
    this.hullCountBadgeEl = document.createElement('span');
    this.hullCountBadgeEl.className = 'ch-section-count';
    const hullSub = document.createElement('span');
    hullSub.className = 'ch-section-sub';
    hullSub.textContent = '11 架差异化战舰 · 达成里程碑免费解锁、花潮晶购入或体验今日免费试飞';
    hullTitleGroup.append(hullTitle, this.hullCountBadgeEl, hullSub);
    hullHead.appendChild(hullTitleGroup);

    this.hullGridEl = document.createElement('div');
    this.hullGridEl.className = 'ch-hull-grid';

    this.hullSectionEl.append(wmodPanel, hullHead, this.hullGridEl);

    // Section 2: Challenge Protocols (10)
    this.protocolSectionEl = document.createElement('section');
    this.protocolSectionEl.className = 'ch-section';
    this.protocolSectionEl.setAttribute('aria-label', '极限挑战协议');

    const protoOverview = document.createElement('div');
    protoOverview.className = 'ch-proto-overview';

    this.protocolOverviewStatsEl = document.createElement('div');
    this.protocolOverviewStatsEl.className = 'ch-proto-overview-stats';

    const quickActions = document.createElement('div');
    quickActions.className = 'ch-quick-actions';

    this.btnClearProtocols = document.createElement('button');
    this.btnClearProtocols.type = 'button';
    this.btnClearProtocols.className = 'ch-quick-btn';
    this.btnClearProtocols.append(createIconElement('reroll'), document.createTextNode('一键清空'));
    this.btnClearProtocols.setAttribute('data-tip', '关闭全部极限协议，恢复常规难度');
    this.btnClearProtocols.addEventListener('click', () => this.clearAllChallenges());

    this.btnAllInferno = document.createElement('button');
    this.btnAllInferno.type = 'button';
    this.btnAllInferno.className = 'ch-quick-btn inferno';
    this.btnAllInferno.append(createIconElement('warning'), document.createTextNode('全开炼狱'));
    this.btnAllInferno.setAttribute(
      'data-tip',
      `激活全部 ${CHALLENGE_PROTOCOLS.length} 项极限协议，获得最高潮晶结算倍率`,
    );
    this.btnAllInferno.addEventListener('click', () => this.enableAllChallenges());

    quickActions.append(this.btnClearProtocols, this.btnAllInferno);
    protoOverview.append(this.protocolOverviewStatsEl, quickActions);

    this.protocolGridEl = document.createElement('div');
    this.protocolGridEl.className = 'ch-protocol-grid';

    this.protocolSectionEl.append(protoOverview, this.protocolGridEl);

    this.bodyEl.append(this.hullSectionEl, this.protocolSectionEl);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'ch-footer';

    this.footerSummaryEl = document.createElement('div');
    this.footerSummaryEl.className = 'ch-footer-summary';

    const footerActions = document.createElement('div');
    footerActions.className = 'ch-footer-actions';

    const btnBack = document.createElement('button');
    btnBack.type = 'button';
    btnBack.className = 'ch-btn-back';
    btnBack.textContent = '返回';
    btnBack.addEventListener('click', () => this.dismiss());

    const btnConfirm = document.createElement('button');
    btnConfirm.type = 'button';
    btnConfirm.className = 'ch-btn-confirm';
    btnConfirm.append(createIconElement('play'), document.createTextNode('确认出击配置'));
    btnConfirm.addEventListener('click', () => {
      const snap = this.getSnapshot();
      this.close();
      this.callbacks.onConfirm?.(snap);
    });

    footerActions.append(btnBack, btnConfirm);
    footer.append(this.footerSummaryEl, footerActions);

    panel.append(header, this.bannerEl, sourceStrip, this.tabsEl, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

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
    this.bodyEl.scrollTop = 0;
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
      selectedWeaponMod: this.selectedWeaponMod,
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
    this.dailyTrialHullId = getDailyTrialHullId();

    if (state.meta) {
      this.shards = state.shards ?? state.meta.shards;
      const baseProg: HullMilestoneProgress = state.progress ?? {
        bestKills: state.meta.bestKills,
        bestWave: state.meta.bestWave,
        bestBosses: state.meta.bestBosses,
      };
      this.progress =
        state.bestChain !== undefined && baseProg.bestChain === undefined
          ? { ...baseProg, bestChain: state.bestChain }
          : baseProg;
    } else {
      if (state.shards !== undefined) {
        this.shards = Math.max(0, Math.floor(state.shards));
      }
      if (state.progress !== undefined) {
        this.progress =
          state.bestChain !== undefined && state.progress.bestChain === undefined
            ? { ...state.progress, bestChain: state.bestChain }
            : state.progress;
      } else if (state.bestChain !== undefined) {
        this.progress = { ...(this.progress ?? {}), bestChain: state.bestChain };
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
        this.callbacks.onToast?.(`里程碑达成，已解锁战舰：${names}`);
      }
    } else {
      const synced = syncMilestoneUnlockedHulls(this.progress);
      this.unlockedHulls = synced.unlocked;
    }

    if (state.selectedHull !== undefined) {
      this.selectedHull = isHullPlayable(
        state.selectedHull,
        this.unlockedHulls,
        this.dailyTrialHullId,
      )
        ? state.selectedHull
        : 'prism01';
      saveSelectedHull(this.selectedHull);
    } else if (syncStorage) {
      const loaded = loadSelectedHull();
      this.selectedHull = isHullPlayable(loaded, this.unlockedHulls, this.dailyTrialHullId)
        ? loaded
        : 'prism01';
    }

    if (state.selectedWeaponMod !== undefined) {
      this.selectedWeaponMod = isWeaponModId(state.selectedWeaponMod)
        ? state.selectedWeaponMod
        : 'calibrated';
      saveSelectedWeaponMod(this.selectedWeaponMod);
    } else if (syncStorage) {
      this.selectedWeaponMod = loadSelectedWeaponMod();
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
    if (!isHullPlayable(hullId, this.unlockedHulls, this.dailyTrialHullId)) return;
    if (this.selectedHull === hullId) return;
    const isTrialPick = !this.unlockedHulls.includes(hullId) && hullId === this.dailyTrialHullId;
    this.selectedHull = hullId;
    saveSelectedHull(hullId);
    this.render();
    this.emitChange();
    if (isTrialPick) {
      const hull = getHullDef(hullId);
      this.callbacks.onToast?.(`已切换今日免费试飞战舰「${hull.displayName}」（零潮晶免费出击）`);
    }
  }

  private selectWeaponMod(modId: WeaponModId): void {
    if (!isWeaponModId(modId)) return;
    if (this.selectedWeaponMod === modId) return;
    this.selectedWeaponMod = modId;
    saveSelectedWeaponMod(modId);
    this.render();
    this.emitChange();
  }

  private handleUnlockHull(hull: InterceptorHullDef): void {
    if (this.unlockedHulls.includes(hull.id)) return;

    const milestoneReady = isHullMilestoneMet(hull, this.progress);
    const cost = milestoneReady ? 0 : hull.shardCost;
    if (cost > 0 && this.shards < cost) {
      this.callbacks.onToast?.(`潮晶不足，需要 ${formatInt(cost)} 潮晶解锁「${hull.name}」`);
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
    this.callbacks.onToast?.(`已解锁并装备战舰「${hull.displayName}」`);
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
    const weaponMod = getWeaponModDef(this.selectedWeaponMod);

    this.walletValueEl.textContent = formatInt(this.shards);
    const trialDef = getHullDef(this.dailyTrialHullId);
    const trialOwned = this.unlockedHulls.includes(this.dailyTrialHullId);
    this.sourceTrialTagEl.textContent = trialOwned
      ? `★ 今日轮换试飞：${trialDef.name}（已永久解锁）`
      : `★ 今日免费试飞：${trialDef.name}（免解锁直接出击）`;
    this.renderBanner(mods, hull, weaponMod);
    this.renderTabs();
    this.renderWeaponModSection(hull, weaponMod);
    this.renderHullSection(weaponMod);
    this.renderProtocolSection(mods);
    this.renderFooter(mods, hull, weaponMod);

    this.hullSectionEl.classList.toggle('hidden', this.activeTab === 'protocols');
    this.protocolSectionEl.classList.toggle('hidden', this.activeTab === 'hulls');
  }

  private renderBanner(
    mods: ChallengeModifiers,
    hull: InterceptorHullDef,
    weaponMod: WeaponModDef,
  ): void {
    this.bannerEl.className = `ch-banner tier-${mods.difficultyTierKey}`;
    this.multValueEl.textContent = `×${mods.shardBonusMult.toFixed(2)}`;

    this.riskBadgeEl.className = `ch-risk-badge tier-${mods.difficultyTierKey}`;
    this.riskBadgeEl.textContent = mods.difficultyTierLabel;

    this.bannerLoadoutEl.textContent = '';
    const hullSpan = document.createElement('span');
    hullSpan.textContent = hull.name;
    const modCode = document.createElement('span');
    modCode.className = 'ch-banner-loadout-code';
    modCode.textContent = `${hull.code} / ${weaponMod.code}`;
    this.bannerLoadoutEl.append(hullSpan, modCode);
    if (!this.unlockedHulls.includes(hull.id) && hull.id === this.dailyTrialHullId) {
      const trialChip = document.createElement('span');
      trialChip.className = 'ch-banner-loadout-trial';
      trialChip.textContent = '★ 试飞';
      this.bannerLoadoutEl.appendChild(trialChip);
    }

    this.bannerModsEl.textContent = '';
    const chips: string[] = [];
    if (mods.densityMult > 1) chips.push(`敌群 ×${mods.densityMult.toFixed(2)}`);
    if (mods.playerHpMult < 1) chips.push(`生命 ×${mods.playerHpMult.toFixed(2)}`);
    if (mods.playerDamageMult > 1) chips.push(`伤害 ×${mods.playerDamageMult.toFixed(2)}`);
    if (mods.enemyBulletDensityMult > 1) {
      chips.push(`弹幕 ×${mods.enemyBulletDensityMult.toFixed(2)}`);
    }
    if (mods.bossEveryNWaves < 3) chips.push(`首领每 ${mods.bossEveryNWaves} 波`);
    if (mods.alwaysAnomaly) chips.push('每波异象');
    if (mods.tempoMult > 1) chips.push(`节奏 ×${mods.tempoMult.toFixed(2)}`);
    if (mods.eliteSpawnMult > 1) chips.push(`精英 ×${mods.eliteSpawnMult.toFixed(2)}`);
    if (mods.incomingDamageMult > 1) chips.push(`承伤 ×${mods.incomingDamageMult.toFixed(2)}`);
    if (mods.riftPortalCount > 0) chips.push(`裂隙 ${mods.riftPortalCount} 座`);
    if (mods.upgradeChoiceDelta < 0) chips.push(`选卡 ${mods.upgradeChoiceDelta}`);

    if (chips.length === 0) {
      const note = document.createElement('span');
      note.textContent = '标准战区参数，叠加极限协议提升潮晶倍率';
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
    const defs: readonly { key: ModalSectionTab; icon: IconName; label: string; count: string }[] = [
      {
        key: 'hulls',
        icon: 'loadout',
        label: '战舰与主炮',
        count: `${this.unlockedHulls.length}/${INTERCEPTOR_HULLS.length}`,
      },
      {
        key: 'protocols',
        icon: 'warning',
        label: '极限协议',
        count: `${this.activeChallenges.length}/${CHALLENGE_PROTOCOLS.length}`,
      },
    ];

    for (const def of defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.activeTab === def.key));
      btn.className = `ch-tab-btn${this.activeTab === def.key ? ' active' : ''}`;

      const labelEl = document.createElement('span');
      labelEl.textContent = def.label;
      const countEl = document.createElement('span');
      countEl.className = 'ch-tab-count';
      countEl.textContent = def.count;

      btn.append(createIconElement(def.icon), labelEl, countEl);
      btn.addEventListener('click', () => {
        if (this.activeTab === def.key) return;
        this.activeTab = def.key;
        this.render();
        this.bodyEl.scrollTop = 0;
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderWeaponModSection(hull: InterceptorHullDef, activeMod: WeaponModDef): void {
    // Live stacked hull weapon + active weapon mod summary
    this.wmodComboEl.textContent = '';

    const weaponTag = document.createElement('span');
    weaponTag.className = 'ch-wmod-weapon-tag';
    weaponTag.append(
      createIconElement('firepower'),
      document.createTextNode(`${hull.name}：${hull.weaponName}`),
    );

    const sigTag = document.createElement('span');
    sigTag.className = 'ch-wmod-sig';
    sigTag.textContent = hull.signatureTag;

    const statStrip = document.createElement('div');
    statStrip.className = 'ch-wmod-stat-strip';
    for (const statText of buildCombinedWeaponStats(hull, activeMod)) {
      const chip = document.createElement('span');
      chip.className = 'ch-wmod-stat';
      chip.textContent = statText;
      statStrip.appendChild(chip);
    }

    this.wmodComboEl.append(weaponTag, sigTag, statStrip);

    // 3 selectable Weapon Core Mod cards
    this.wmodGridEl.textContent = '';
    for (const mod of WEAPON_MODS) {
      const isSelected = mod.id === this.selectedWeaponMod;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ch-wmod-card${isSelected ? ' selected' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isSelected));
      card.setAttribute('data-weapon-mod-id', mod.id);

      const head = document.createElement('div');
      head.className = 'ch-wmod-head';

      const idWrap = document.createElement('div');
      idWrap.className = 'ch-wmod-id';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'ch-wmod-icon';
      iconWrap.appendChild(createIconElement(WEAPON_MOD_ICONS[mod.id]));

      const nameWrap = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'ch-wmod-name';
      nameEl.textContent = mod.name;
      const codeEl = document.createElement('div');
      codeEl.className = 'ch-wmod-code';
      codeEl.textContent = mod.code;
      nameWrap.append(nameEl, codeEl);

      idWrap.append(iconWrap, nameWrap);

      const stateEl = document.createElement('span');
      stateEl.className = 'ch-wmod-state';
      stateEl.textContent = isSelected ? '已搭载' : '选择';

      head.append(idWrap, stateEl);

      const desc = document.createElement('div');
      desc.className = 'ch-wmod-desc';
      setRichText(desc, mod.summary);

      card.append(head, desc);
      card.addEventListener('click', () => this.selectWeaponMod(mod.id));
      this.wmodGridEl.appendChild(card);
    }
  }

  private renderHullSection(activeMod: WeaponModDef): void {
    this.hullCountBadgeEl.textContent = `${this.unlockedHulls.length}/${INTERCEPTOR_HULLS.length}`;
    this.hullGridEl.textContent = '';
    const masteryState = loadMasteryState();

    for (const hull of INTERCEPTOR_HULLS) {
      const isUnlocked = this.unlockedHulls.includes(hull.id);
      const isDailyTrial = !isUnlocked && hull.id === this.dailyTrialHullId;
      const isPlayable = isHullPlayable(hull.id, this.unlockedHulls, this.dailyTrialHullId);
      const isSelected = isPlayable && this.selectedHull === hull.id;
      const milestoneMet = !isUnlocked && isHullMilestoneMet(hull, this.progress);
      const masteryRec = masteryState.hulls[hull.id];
      const masteryProg = getHullMasteryProgress(masteryRec);
      const masteryBonuses = computeHullMasteryBonuses(masteryProg.level);
      const odSpec = getHullOverdriveSpec(hull.id);

      const card = document.createElement('div');
      card.className = `ch-hull-card${isUnlocked ? ' unlocked' : ' locked'}${
        isDailyTrial ? ' daily-trial' : ''
      }${isSelected ? ' selected' : ''}${milestoneMet ? ' milestone-ready' : ''}`;
      card.setAttribute('data-hull-id', hull.id);

      if (isPlayable) {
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
      const roleEl = document.createElement('span');
      roleEl.className = 'ch-hull-role-tag';
      roleEl.textContent = hull.roleTag;
      nameRow.append(nameEl, codeEl, roleEl);
      if (isDailyTrial) {
        const trialRibbon = document.createElement('span');
        trialRibbon.className = 'ch-hull-trial-ribbon';
        trialRibbon.textContent = '★ 今日免费试飞';
        nameRow.appendChild(trialRibbon);
      }

      const flavorEl = document.createElement('div');
      flavorEl.className = 'ch-hull-flavor';
      flavorEl.textContent = hull.flavor;

      head.append(nameRow, flavorEl);

      const status = document.createElement('span');
      status.className = `ch-hull-status${
        isSelected ? ' active' : isDailyTrial || milestoneMet ? ' ready' : ''
      }`;
      status.textContent = isSelected
        ? isDailyTrial
          ? '试飞出击中'
          : '当前出击'
        : isUnlocked
          ? '已解锁'
          : isDailyTrial
            ? '今日免费试飞'
            : milestoneMet
              ? '可激活'
              : '未解锁';

      top.append(emblem, head, status);

      // Exclusive weapon + signature mechanism strip
      const weaponBar = document.createElement('div');
      weaponBar.className = 'ch-hull-weapon-bar';

      const weaponMain = document.createElement('span');
      weaponMain.className = 'ch-hull-weapon-main';
      weaponMain.append(createIconElement('firepower'), document.createTextNode(hull.weaponName));

      const sigTags = document.createElement('div');
      sigTags.className = 'ch-hull-sig-tags';

      const sigBadge = document.createElement('span');
      sigBadge.className = 'ch-hull-sig';
      sigBadge.textContent = hull.signatureTag;
      sigTags.appendChild(sigBadge);

      if (isSelected) {
        const modChip = document.createElement('span');
        modChip.className = 'ch-hull-mod-chip';
        modChip.textContent = `+ ${activeMod.name}`;
        sigTags.appendChild(modChip);
      }

      weaponBar.append(weaponMain, sigTags);

      // Hull Mastery Progress & Golden Master Emblem
      const masteryRow = document.createElement('div');
      masteryRow.className = `ch-hull-mastery-row${masteryProg.isMaxLevel ? ' is-master' : ''}`;
      masteryRow.setAttribute(
        'data-tip',
        `战舰专精 Lv.${masteryProg.level}/${HULL_MASTERY_MAX_LEVEL}|常驻伤害 +${(masteryBonuses.damageBonus * 100).toFixed(1)}%|Lv.3 初始相位盾+1 · Lv.5 过载+15%/反击+25% · Lv.8 初始碎屑+60 · Lv.10 宗师徽记+重随+1`,
      );

      const masteryHead = document.createElement('div');
      masteryHead.className = 'ch-hull-mastery-head';

      const masteryLvEl = document.createElement('span');
      masteryLvEl.className = 'ch-hull-mastery-lv';
      masteryLvEl.textContent = `MASTERY Lv.${masteryProg.level}/${HULL_MASTERY_MAX_LEVEL}`;
      if (masteryProg.isMaxLevel) {
        const masterBadge = document.createElement('span');
        masterBadge.className = 'ch-hull-master-badge';
        masterBadge.textContent = '★ 黄金宗师';
        masteryLvEl.appendChild(masterBadge);
      }

      const masteryBonusEl = document.createElement('span');
      masteryBonusEl.className = 'ch-hull-mastery-bonus';
      masteryBonusEl.textContent = masteryProg.isMaxLevel
        ? `MAX · 伤害 +${(masteryBonuses.damageBonus * 100).toFixed(1)}%`
        : `伤害 +${(masteryBonuses.damageBonus * 100).toFixed(1)}% · ${masteryProg.currentLevelXp}/${masteryProg.requiredXp} XP`;

      masteryHead.append(masteryLvEl, masteryBonusEl);

      const masteryTrack = document.createElement('div');
      masteryTrack.className = 'ch-hull-mastery-track';
      const masteryFill = document.createElement('div');
      masteryFill.className = 'ch-hull-mastery-fill';
      masteryFill.style.width = `${masteryProg.pct}%`;
      masteryTrack.appendChild(masteryFill);

      masteryRow.append(masteryHead, masteryTrack);

      // Exclusive Signature Overdrive Spec
      const odBar = document.createElement('div');
      odBar.className = 'ch-hull-od-bar';
      odBar.style.setProperty('--od-c', odSpec.accentColor);

      const odHead = document.createElement('div');
      odHead.className = 'ch-hull-od-head';

      const odTitle = document.createElement('span');
      odTitle.className = 'ch-hull-od-title';
      odTitle.append(
        createIconElement('overdrive'),
        document.createTextNode(`终极过载 · ${odSpec.name}`),
      );

      const odTag = document.createElement('span');
      odTag.className = 'ch-hull-od-tag';
      odTag.textContent = 'KEY T';

      odHead.append(odTitle, odTag);

      const odDesc = document.createElement('div');
      odDesc.className = 'ch-hull-od-desc';
      setRichText(odDesc, odSpec.summary);

      odBar.append(odHead, odDesc);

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
        kVal.className = 'ch-hull-bar-num';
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

      card.append(top, weaponBar, masteryRow, odBar, traitList, bars);

      if (!isUnlocked) {
        const unlockRow = document.createElement('div');
        unlockRow.className = 'ch-hull-unlock-row';

        const milestoneEl = document.createElement('span');
        milestoneEl.className = `ch-hull-milestone${milestoneMet ? ' met' : ''}`;
        milestoneEl.textContent = milestoneMet
          ? `已达成里程碑（${hull.milestone?.label ?? ''}）`
          : formatHullMilestoneProgress(hull, this.progress);

        const unlockActions = document.createElement('div');
        unlockActions.className = 'ch-hull-unlock-actions';

        if (isDailyTrial) {
          const trialBtn = document.createElement('button');
          trialBtn.type = 'button';
          trialBtn.className = `ch-trial-btn${isSelected ? ' is-active' : ''}`;
          trialBtn.append(
            createIconElement('play'),
            document.createTextNode(isSelected ? '已选试飞中' : '免费试飞出击'),
          );
          trialBtn.disabled = isSelected;
          trialBtn.setAttribute(
            'data-tip',
            isSelected
              ? '已选定本战舰作为今日免费试飞出击机体（不扣潮晶）'
              : `免费试飞「${hull.name}」出击，不消耗任何潮晶`,
          );
          trialBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.selectHull(hull.id);
          });
          unlockActions.appendChild(trialBtn);
        }

        const unlockBtn = document.createElement('button');
        unlockBtn.type = 'button';
        unlockBtn.className = `ch-unlock-btn${milestoneMet ? ' milestone-free' : ''}`;
        if (milestoneMet) {
          unlockBtn.append(createIconElement('overclock'), document.createTextNode('免费激活'));
          unlockBtn.setAttribute('data-tip', '已达成解锁里程碑，点击立即激活并装备');
        } else {
          const canAfford = this.shards >= hull.shardCost;
          const costSpan = document.createElement('span');
          costSpan.className = 'ch-unlock-btn-num';
          costSpan.textContent = formatInt(hull.shardCost);
          unlockBtn.append(
            createIconElement('shard'),
            costSpan,
            document.createTextNode(isDailyTrial ? '永久解锁' : '解锁'),
          );
          unlockBtn.disabled = !canAfford;
          unlockBtn.setAttribute(
            'data-tip',
            canAfford
              ? `消耗 ${formatInt(hull.shardCost)} 潮晶立即永久解锁并装备「${hull.name}」`
              : `还差 ${formatInt(hull.shardCost - this.shards)} 潮晶，或达成「${hull.milestone?.label ?? ''}」解锁`,
          );
        }

        unlockBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handleUnlockHull(hull);
        });

        unlockActions.appendChild(unlockBtn);
        unlockRow.append(milestoneEl, unlockActions);
        card.appendChild(unlockRow);
      }

      this.hullGridEl.appendChild(card);
    }
  }

  private renderProtocolSection(mods: ChallengeModifiers): void {
    this.protocolOverviewStatsEl.textContent = '';

    const kpiCount = document.createElement('span');
    kpiCount.className = 'ch-proto-kpi';
    const countVal = document.createElement('strong');
    countVal.textContent = `${mods.activeCount}/${CHALLENGE_PROTOCOLS.length}`;
    kpiCount.append(document.createTextNode('已启用协议'), countVal);

    const kpiMult = document.createElement('span');
    kpiMult.className = 'ch-proto-kpi is-shard';
    const multVal = document.createElement('strong');
    multVal.textContent = `×${mods.shardBonusMult.toFixed(2)}`;
    kpiMult.append(document.createTextNode('潮晶结算倍率'), multVal);

    const kpiTier = document.createElement('span');
    kpiTier.className = 'ch-proto-kpi';
    const tierVal = document.createElement('strong');
    tierVal.textContent = mods.difficultyTierLabel;
    kpiTier.append(document.createTextNode('危险评级'), tierVal);

    this.protocolOverviewStatsEl.append(kpiCount, kpiMult, kpiTier);

    this.btnClearProtocols.disabled = mods.activeCount === 0;
    this.btnAllInferno.disabled = mods.activeCount === CHALLENGE_PROTOCOLS.length;

    this.protocolGridEl.textContent = '';

    for (const proto of CHALLENGE_PROTOCOLS) {
      const isActive = this.activeChallenges.includes(proto.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ch-protocol-card${isActive ? ' active' : ''}`;
      card.setAttribute('role', 'switch');
      card.setAttribute('aria-checked', String(isActive));
      card.setAttribute('data-challenge-id', proto.id);
      card.setAttribute('data-tip', proto.flavor);

      const top = document.createElement('div');
      top.className = 'ch-proto-top';

      const idWrap = document.createElement('div');
      idWrap.className = 'ch-proto-id';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'ch-proto-icon';
      iconWrap.appendChild(createIconElement(CHALLENGE_ICONS[proto.id]));

      const names = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'ch-proto-name';
      nameEl.textContent = proto.name;
      const enEl = document.createElement('div');
      enEl.className = 'ch-proto-en';
      enEl.textContent = proto.enName;
      names.append(nameEl, enEl);

      idWrap.append(iconWrap, names);

      const reward = document.createElement('span');
      reward.className = 'ch-proto-reward';
      reward.append(
        createIconElement('shard'),
        document.createTextNode(`+${Math.round(proto.shardBonus * 100)}%`),
      );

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
      toggleText.textContent = isActive ? '已激活' : '点击激活';
      const pip = document.createElement('span');
      pip.className = 'ch-proto-pip';
      foot.append(toggleText, pip);

      card.append(top, descList, foot);
      card.addEventListener('click', () => this.toggleChallenge(proto.id));

      this.protocolGridEl.appendChild(card);
    }
  }

  private renderFooter(
    mods: ChallengeModifiers,
    hull: InterceptorHullDef,
    weaponMod: WeaponModDef,
  ): void {
    this.footerSummaryEl.textContent = '';

    const segHull = document.createElement('span');
    segHull.className = 'ch-footer-seg';
    const hullStrong = document.createElement('strong');
    const isTrialSelected =
      !this.unlockedHulls.includes(hull.id) && hull.id === this.dailyTrialHullId;
    hullStrong.textContent = isTrialSelected ? `${hull.displayName} [今日免费试飞]` : hull.displayName;
    segHull.append(document.createTextNode('机体'), hullStrong);

    const sep1 = document.createElement('span');
    sep1.className = 'ch-footer-sep';
    sep1.textContent = '/';

    const segMod = document.createElement('span');
    segMod.className = 'ch-footer-seg';
    const modStrong = document.createElement('strong');
    modStrong.textContent = weaponMod.name;
    segMod.append(document.createTextNode('模组'), modStrong);

    const sep2 = document.createElement('span');
    sep2.className = 'ch-footer-sep';
    sep2.textContent = '/';

    const segProto = document.createElement('span');
    segProto.className = 'ch-footer-seg is-mono';
    const protoStrong = document.createElement('strong');
    protoStrong.textContent = `${mods.activeCount} 项协议 ×${mods.shardBonusMult.toFixed(2)}`;
    segProto.append(protoStrong);

    this.footerSummaryEl.append(segHull, sep1, segMod, sep2, segProto);
  }
}
