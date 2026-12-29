import { type BossVisualShape } from '../config/bosses.ts';
import {
  type AnomalyId,
  getHullDef,
} from '../config/challenges.ts';
import {
  CODEX_ANOMALIES,
  CODEX_BOSSES,
  CODEX_CURSES,
  CODEX_ENEMIES,
  CODEX_ENEMY_BY_KIND,
  CODEX_FUSIONS,
  CODEX_HULLS,
  CODEX_MILESTONES,
  CODEX_RELICS,
  CODEX_UPGRADES,
  type CodexAnomalyEntry,
  type CodexBossEntry,
  type CodexCategoryId,
  type CodexCurseEntry,
  type CodexEnemyEntry,
  type CodexFusionEntry,
  type CodexHullEntry,
  type CodexMilestoneDef,
  type CodexRelicEntry,
  type CodexUpgradeEntry,
  computeCodexMilestoneBonuses,
  getCodexCategoryGuide,
} from '../config/codexCatalog.ts';
import { type RelicId, type RelicRarity } from '../config/relics.ts';
import { UPGRADE_MAP } from '../config/upgrades.ts';
import {
  ENEMY_AEGIS_PENTAGON,
  ENEMY_FAST,
  ENEMY_GRAV_ANCHOR,
  ENEMY_HEAVY,
  ENEMY_MITE,
  ENEMY_NOVA_BEACON,
  ENEMY_OCTO_HIVE,
  ENEMY_PHASE_BLINKER,
  ENEMY_PRISM_MINELAYER,
  ENEMY_PULSE,
  ENEMY_SAW_CHARGER,
  ENEMY_SNIPER,
  ENEMY_SPIRAL_CROSS,
  ENEMY_SPLITTER,
  ENEMY_STANDARD,
  ENEMY_STEALTH_KITE,
  ENEMY_TWIN_ORBIT,
} from '../sim/pools.ts';
import {
  type CodexProgress,
  type CodexState,
  flushCodex,
  getCodexProgress,
  loadCodex,
} from '../storage/codex.ts';
import { buildHullEmblemSvg } from './challengeModal.ts';
import { ARCHETYPE_ICON_MAP, createIconElement, type IconName } from './icons.ts';
import { appendRichText, stripRichMarkup } from './richText.ts';

export type CodexTabId =
  | 'enemies'
  | 'bosses'
  | 'upgrades'
  | 'fusions'
  | 'relics'
  | 'curses'
  | 'hulls'
  | 'anomalies';

export interface CodexModalOptions {
  readonly onClose?: () => void;
}

const STYLE_ELEMENT_ID = 'ps-codex-modal-styles';

const TAB_DEFS: readonly {
  readonly id: CodexTabId;
  readonly categoryId: CodexCategoryId;
  readonly label: string;
  readonly icon: IconName;
  readonly progressKey: keyof Omit<CodexProgress, 'discovered' | 'total'>;
}[] = [
  { id: 'enemies', categoryId: 'enemy', label: '敌群', icon: 'crit', progressKey: 'enemies' },
  { id: 'bosses', categoryId: 'boss', label: '首领', icon: 'mode_bossRush', progressKey: 'bosses' },
  { id: 'upgrades', categoryId: 'upgrade', label: '强化超频', icon: 'overclock', progressKey: 'upgrades' },
  { id: 'fusions', categoryId: 'fusion', label: '融合进化', icon: 'fusion', progressKey: 'fusions' },
  { id: 'relics', categoryId: 'relic', label: '棱镜奇物', icon: 'relic', progressKey: 'relics' },
  { id: 'curses', categoryId: 'curse', label: '禁忌契约', icon: 'curse', progressKey: 'curses' },
  { id: 'hulls', categoryId: 'hull', label: '战舰机体', icon: 'loadout', progressKey: 'hulls' },
  { id: 'anomalies', categoryId: 'anomaly', label: '空间异象', icon: 'rift', progressKey: 'anomalies' },
];

const RELIC_ICONS: Readonly<Record<RelicId, IconName>> = {
  grazeCapacitor: 'overdrive',
  shatterPrism: 'crit',
  magSucker: 'dust',
  dashAftershock: 'dash',
  supplyBeacon: 'beacon',
  chainInertia: 'synergy',
  overdriveAfterglow: 'overdrive',
  refractiveAegis: 'shield',
  stardustDoubler: 'dust',
  refinedBloodCore: 'hp',
  precisionReticle: 'aim_manual',
  emergencyEject: 'arch_survival',
  twinBladeBlueprint: 'arch_blade',
  critSuperconductor: 'crit',
  frostShatterCore: 'arch_frost',
  thunderConductor: 'arch_lightning',
  xpLightSpear: 'arch_beam',
  skipDividend: 'banish',
  rerollBlessing: 'reroll',
  bloodlustOverclock: 'overclock',
  antimatterShield: 'shield',
  prismCapacitor: 'firepower',
  finalPrismCore: 'fusion',
  chronoWarper: 'mode_daily',
  infiniteLinkRing: 'synergy',
  astralReaperOrder: 'curse',
  singularityHeart: 'rift',
  twinEcho: 'relic',
};

const ANOMALY_ICONS: Readonly<Record<AnomalyId, IconName>> = {
  magStorm: 'arch_lightning',
  gravWarp: 'rift',
  prismRefract: 'arch_beam',
  treasureCrystal: 'shard',
  hyperRush: 'speed',
  prismMaze: 'shield',
  crimsonFrenzy: 'firepower',
  orbitalDrop: 'beacon',
};

const RELIC_LOCK_CLUES: Readonly<Record<RelicRarity, string>> = {
  common: '击败首领或星港商站获取',
  rare: '首领奇物箱或商站盲盒获取',
  abyssal: '高阶首领或圣渊盲盒获取',
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return `rgba(32, 227, 208, ${alpha.toFixed(3)})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function setupPreviewCanvas(
  canvas: HTMLCanvasElement,
  cssSize: number,
): { ctx: CanvasRenderingContext2D; size: number } | null {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.max(1, Math.round(cssSize * dpr));
  if (canvas.width !== px || canvas.height !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);
  return { ctx, size: cssSize };
}

function drawPreviewBackdrop(
  ctx: CanvasRenderingContext2D,
  size: number,
  accentHex: string,
  unlocked: boolean,
): void {
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Crisp tactical optical reticle lines (zero blurred glow haze)
  ctx.strokeStyle = unlocked ? hexToRgba(accentHex, 0.2) : 'rgba(150, 170, 190, 0.12)';
  ctx.lineWidth = 1;

  // Center calibration crosshairs
  const tick = size * 0.14;
  ctx.beginPath();
  ctx.moveTo(cx, 3);
  ctx.lineTo(cx, 3 + tick);
  ctx.moveTo(cx, size - 3);
  ctx.lineTo(cx, size - 3 - tick);
  ctx.moveTo(3, cy);
  ctx.lineTo(3 + tick, cy);
  ctx.moveTo(size - 3, cy);
  ctx.lineTo(size - 3 - tick, cy);
  ctx.stroke();

  // Thin octagonal instrument frame
  const r = size * 0.43;
  ctx.strokeStyle = unlocked ? hexToRgba(accentHex, 0.16) : 'rgba(150, 170, 190, 0.1)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawRegularPolygonPath(
  ctx: CanvasRenderingContext2D,
  sides: number,
  radius: number,
  rotOffset = 0,
): void {
  ctx.beginPath();
  for (let k = 0; k < sides; k++) {
    const a = rotOffset + (k / sides) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawLockedReticleOverlay(ctx: CanvasRenderingContext2D, size: number): void {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const d = size * 0.12;
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 214, 228, 0.34)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx, cy - d);
  ctx.lineTo(cx + d, cy);
  ctx.lineTo(cx, cy + d);
  ctx.lineTo(cx - d, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a crisp geometric vector silhouette for any of the 17 regular enemies.
 * Locked entries render as dark silhouettes with an optical lock reticle.
 */
export function drawEnemyPreview(
  canvas: HTMLCanvasElement,
  kind: number,
  unlocked: boolean,
  accentHex?: string,
): void {
  const cssSize = canvas.clientWidth > 0 ? canvas.clientWidth : 64;
  const setup = setupPreviewCanvas(canvas, cssSize);
  if (!setup) return;
  const { ctx, size } = setup;
  const accent = accentHex ?? CODEX_ENEMY_BY_KIND[kind]?.accentColor ?? '#20e3d0';

  drawPreviewBackdrop(ctx, size, accent, unlocked);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.27;
  const stroke = unlocked ? accent : 'rgba(155, 174, 192, 0.34)';
  const fill = unlocked ? hexToRgba(accent, 0.2) : 'rgba(22, 30, 40, 0.72)';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  switch (kind) {
    case ENEMY_STANDARD: {
      ctx.rotate(Math.PI * 0.14);
      const s = r * 1.48;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
      ctx.lineWidth = 1.3;
      ctx.rotate(Math.PI * 0.25);
      const inner = r * 0.54;
      ctx.strokeRect(-inner * 0.5, -inner * 0.5, inner, inner);
      break;
    }

    case ENEMY_FAST: {
      ctx.rotate(-Math.PI * 0.16);
      ctx.beginPath();
      ctx.moveTo(r * 1.3, 0);
      ctx.lineTo(-r * 1.02, r * 0.86);
      ctx.lineTo(-r * 0.58, 0);
      ctx.lineTo(-r * 1.02, -r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.48, 0);
      ctx.lineTo(-r * 0.14, r * 0.36);
      ctx.moveTo(r * 0.48, 0);
      ctx.lineTo(-r * 0.14, -r * 0.36);
      ctx.stroke();
      break;
    }

    case ENEMY_HEAVY: {
      drawRegularPolygonPath(ctx, 6, r * 1.02, Math.PI / 6);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.4;
      drawRegularPolygonPath(ctx, 6, r * 0.58, Math.PI / 6);
      ctx.stroke();
      ctx.save();
      ctx.rotate(0.28);
      ctx.strokeStyle = unlocked ? 'rgba(110, 238, 255, 0.85)' : 'rgba(155, 174, 192, 0.22)';
      ctx.lineWidth = 1.5;
      drawRegularPolygonPath(ctx, 6, r * 1.34, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case ENEMY_SPLITTER: {
      ctx.beginPath();
      ctx.moveTo(r * 1.18, 0);
      ctx.lineTo(0, r * 0.92);
      ctx.lineTo(-r * 1.18, 0);
      ctx.lineTo(0, -r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-r * 0.86, 0);
      ctx.lineTo(r * 0.86, 0);
      ctx.moveTo(0, -r * 0.66);
      ctx.lineTo(0, r * 0.66);
      ctx.stroke();
      break;
    }

    case ENEMY_PULSE: {
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case ENEMY_MITE: {
      const pts: readonly [number, number, number][] = [
        [0, -r * 0.45, -0.4],
        [r * 0.62, r * 0.36, 0.35],
        [-r * 0.6, r * 0.4, 2.35],
      ];
      const mr = r * 0.56;
      ctx.lineWidth = 1.65;
      for (const [mx, my, ma] of pts) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ma);
        ctx.beginPath();
        ctx.moveTo(mr * 1.1, 0);
        ctx.lineTo(0, mr * 0.72);
        ctx.lineTo(-mr * 1.1, 0);
        ctx.lineTo(0, -mr * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case ENEMY_SNIPER: {
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.moveTo(r * 1.24, 0);
      ctx.lineTo(0, r * 0.7);
      ctx.lineTo(-r * 1.24, 0);
      ctx.lineTo(0, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = unlocked ? 'rgba(255, 200, 74, 0.88)' : 'rgba(155, 174, 192, 0.22)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 1.24, 0);
      ctx.lineTo(r * 1.56, 0);
      ctx.stroke();
      break;
    }

    case ENEMY_STEALTH_KITE: {
      ctx.rotate(-0.26);
      ctx.save();
      ctx.translate(-r * 0.32, 0);
      ctx.globalAlpha = unlocked ? 0.34 : 0.2;
      ctx.beginPath();
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(r * 0.16, r * 0.64);
      ctx.lineTo(-r * 1.05, 0);
      ctx.lineTo(r * 0.16, -r * 0.64);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      ctx.globalAlpha = unlocked ? 0.84 : 0.48;
      ctx.beginPath();
      ctx.moveTo(r * 1.32, 0);
      ctx.lineTo(r * 0.18, r * 0.68);
      ctx.lineTo(-r * 1.1, 0);
      ctx.lineTo(r * 0.18, -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case ENEMY_AEGIS_PENTAGON: {
      drawRegularPolygonPath(ctx, 5, r * 1.06, -Math.PI * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.35;
      drawRegularPolygonPath(ctx, 5, r * 0.56, -Math.PI * 0.5);
      ctx.stroke();
      ctx.setLineDash([2.5, 2.5]);
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI * 0.5 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06);
        ctx.lineTo(Math.cos(a) * r * 1.44, Math.sin(a) * r * 1.44);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }

    case ENEMY_SPIRAL_CROSS: {
      ctx.rotate(0.32);
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, 0);
      ctx.lineTo(r * 1.2, 0);
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(0, r * 1.2);
      ctx.stroke();
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case ENEMY_OCTO_HIVE: {
      drawRegularPolygonPath(ctx, 8, r * 1.12, Math.PI / 8);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.35;
      drawRegularPolygonPath(ctx, 8, r * 0.62, Math.PI / 8);
      ctx.stroke();
      ctx.fillStyle = stroke;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 - 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case ENEMY_SAW_CHARGER: {
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const rad = (k & 1) === 0 ? r * 1.26 : r * 0.78;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case ENEMY_TWIN_ORBIT: {
      ctx.rotate(-0.34);
      const offset = r * 0.78;
      ctx.save();
      ctx.strokeStyle = unlocked ? '#ff3b7a' : 'rgba(155, 174, 192, 0.26)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-offset, 0);
      ctx.lineTo(offset, 0);
      ctx.stroke();
      ctx.restore();

      const dr = r * 0.62;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * offset + dr, 0);
        ctx.lineTo(sign * offset, dr * 0.72);
        ctx.lineTo(sign * offset - dr, 0);
        ctx.lineTo(sign * offset, -dr * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case ENEMY_PRISM_MINELAYER: {
      ctx.rotate(-0.18);
      ctx.beginPath();
      ctx.moveTo(r * 1.18, 0);
      ctx.lineTo(0, r * 1.06);
      ctx.lineTo(-r * 0.96, 0);
      ctx.lineTo(0, -r * 1.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(r * 0.52, 0);
      ctx.lineTo(-r * 0.35, r * 0.44);
      ctx.moveTo(r * 0.52, 0);
      ctx.lineTo(-r * 0.35, -r * 0.44);
      ctx.stroke();
      ctx.save();
      ctx.translate(-r * 1.18, r * 0.58);
      ctx.strokeStyle = unlocked ? '#ffd166' : 'rgba(155, 174, 192, 0.25)';
      ctx.lineWidth = 1.45;
      drawRegularPolygonPath(ctx, 4, r * 0.34, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case ENEMY_PHASE_BLINKER: {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#5cf5ff' : 'rgba(155, 174, 192, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.lineWidth = 1.45;
      drawRegularPolygonPath(ctx, 4, r * 0.42, 0);
      ctx.stroke();
      break;
    }

    case ENEMY_GRAV_ANCHOR: {
      drawRegularPolygonPath(ctx, 12, r * 1.04, 0);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.4;
      drawRegularPolygonPath(ctx, 6, r * 0.56, Math.PI / 6);
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? 'rgba(255, 210, 72, 0.62)' : 'rgba(155, 174, 192, 0.2)';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }

    case ENEMY_NOVA_BEACON: {
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rad = (k & 1) === 0 ? r * 1.24 : r * 0.44;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#ffea60' : 'rgba(155, 174, 192, 0.24)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    default: {
      drawRegularPolygonPath(ctx, 4, r, Math.PI * 0.25);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();

  if (!unlocked) {
    drawLockedReticleOverlay(ctx, size);
  }
}

/**
 * Renders a crisp multi-shape geometric vector preview for any of the 12 Bosses.
 * Locked entries render as dark silhouettes with an optical lock reticle.
 */
export function drawBossPreview(
  canvas: HTMLCanvasElement,
  shape: BossVisualShape,
  accentHex: string,
  unlocked: boolean,
): void {
  const cssSize = canvas.clientWidth > 0 ? canvas.clientWidth : 74;
  const setup = setupPreviewCanvas(canvas, cssSize);
  if (!setup) return;
  const { ctx, size } = setup;

  drawPreviewBackdrop(ctx, size, accentHex, unlocked);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.31;
  const stroke = unlocked ? accentHex : 'rgba(155, 174, 192, 0.34)';
  const fill = unlocked ? hexToRgba(accentHex, 0.2) : 'rgba(20, 28, 38, 0.74)';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2.15;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  switch (shape) {
    case 'prism_serpent': {
      for (let s = 8; s >= 0; s--) {
        const t = s / 8;
        const sx = (0.5 - t) * r * 1.9;
        const sy = Math.sin(t * Math.PI * 1.75 - 0.5) * r * 0.62;
        const sr = r * (0.2 + 0.34 * (1 - t));
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'twin_seraph': {
      const orb = r * 0.66;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-orb, 0);
      ctx.lineTo(orb, 0);
      ctx.stroke();
      ctx.lineWidth = 2.1;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * orb + r * 0.54, 0);
        ctx.lineTo(sign * orb, r * 0.48);
        ctx.lineTo(sign * orb - r * 0.54, 0);
        ctx.lineTo(sign * orb, -r * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'gear_emperor': {
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const rad = (k & 1) === 0 ? r * 1.12 : r * 0.76;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'void_tesseract': {
      const outer = r * 1.56;
      ctx.fillRect(-outer * 0.5, -outer * 0.5, outer, outer);
      ctx.strokeRect(-outer * 0.5, -outer * 0.5, outer, outer);
      ctx.save();
      ctx.rotate(Math.PI * 0.25);
      ctx.strokeStyle = unlocked ? '#7dd3fc' : 'rgba(155, 174, 192, 0.26)';
      ctx.lineWidth = 1.9;
      const inner = r * 1.12;
      ctx.strokeRect(-inner * 0.5, -inner * 0.5, inner, inner);
      ctx.restore();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-outer * 0.5, -outer * 0.5);
      ctx.lineTo(0, -r * 0.79);
      ctx.moveTo(outer * 0.5, -outer * 0.5);
      ctx.lineTo(r * 0.79, 0);
      ctx.moveTo(outer * 0.5, outer * 0.5);
      ctx.lineTo(0, r * 0.79);
      ctx.moveTo(-outer * 0.5, outer * 0.5);
      ctx.lineTo(-r * 0.79, 0);
      ctx.stroke();
      break;
    }

    case 'hex_bulwark': {
      drawRegularPolygonPath(ctx, 6, r * 1.02, 0);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.55;
      drawRegularPolygonPath(ctx, 6, r * 0.62, Math.PI / 6);
      ctx.stroke();
      ctx.strokeStyle = unlocked ? '#9bf6ff' : 'rgba(155, 174, 192, 0.22)';
      ctx.lineWidth = 2.1;
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2 + 0.14;
        const a1 = ((k + 1) / 6) * Math.PI * 2 - 0.14;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.22, a0, a1);
        ctx.stroke();
      }
      break;
    }

    case 'fission_core': {
      drawRegularPolygonPath(ctx, 6, r * 1.04, Math.PI / 6);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.55;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0);
        ctx.lineTo(-Math.cos(a) * r * 1.0, -Math.sin(a) * r * 1.0);
        ctx.stroke();
      }
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'singularity_vortex': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.65;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, a, a + 1.05);
        ctx.stroke();
      }
      ctx.fillStyle = unlocked ? '#04121f' : 'rgba(10, 18, 28, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cryo_sovereign': {
      ctx.lineWidth = 2.25;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 - Math.PI * 0.5;
        const tx = Math.cos(a) * r * 1.18;
        const ty = Math.sin(a) * r * 1.18;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        const bx = Math.cos(a) * r * 0.78;
        const by = Math.sin(a) * r * 0.78;
        for (const side of [-0.55, 0.55]) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(a + side) * r * 0.34, by + Math.sin(a + side) * r * 0.34);
          ctx.stroke();
        }
      }
      drawRegularPolygonPath(ctx, 6, r * 0.52, -Math.PI * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'photon_valkyrie': {
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.moveTo(r * 1.24, 0);
      ctx.lineTo(-r * 0.68, r * 0.94);
      ctx.lineTo(-r * 0.28, 0);
      ctx.lineTo(-r * 0.68, -r * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#fbbf24' : 'rgba(155, 174, 192, 0.25)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(r * 1.38, 0);
      ctx.lineTo(-r * 0.58, 0);
      ctx.moveTo(r * 0.34, r * 0.38);
      ctx.lineTo(-r * 0.88, r * 0.72);
      ctx.moveTo(r * 0.34, -r * 0.38);
      ctx.lineTo(-r * 0.88, -r * 0.72);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'omega_throne': {
      drawRegularPolygonPath(ctx, 12, r * 1.18, 0);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.55;
      drawRegularPolygonPath(ctx, 12, r * 0.86, Math.PI / 12);
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#38f6ff' : 'rgba(155, 174, 192, 0.25)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = stroke;
      drawRegularPolygonPath(ctx, 4, r * 0.28, 0);
      ctx.fill();
      break;
    }

    case 'abyss_emperor': {
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 - Math.PI * 0.5;
        const rad = (k & 1) === 0 ? r * 1.2 : r * 0.82;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.65;
      drawRegularPolygonPath(ctx, 6, r * 0.56, 0);
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'hex_core':
    default: {
      drawRegularPolygonPath(ctx, 6, r * 1.05, 0);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.rotate(Math.PI * 0.25);
      const inner = r * 0.72;
      ctx.fillStyle = unlocked ? hexToRgba(accentHex, 0.45) : 'rgba(60, 82, 102, 0.4)';
      ctx.fillRect(-inner * 0.5, -inner * 0.5, inner, inner);
      ctx.strokeRect(-inner * 0.5, -inner * 0.5, inner, inner);
      ctx.restore();
      break;
    }
  }

  ctx.restore();

  if (!unlocked) {
    drawLockedReticleOverlay(ctx, size);
  }
}

const CODEX_MODAL_STYLES = `
.overlay-modal.cx-overlay {
  position: fixed;
  inset: 0;
  z-index: 30;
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

.overlay-modal.cx-overlay.hidden {
  display: none !important;
}

.cx-frame {
  width: min(1140px, 100%);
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
  animation: cx-enter 0.18s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes cx-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.988);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.cx-panel {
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

.cx-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--shard, var(--accent)) 42%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* ==================== Header ==================== */
.cx-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 22px 11px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
  flex-wrap: wrap;
}

.cx-brand {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.cx-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
}

.cx-eyebrow svg {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.cx-title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.cx-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.cx-subtitle {
  font-size: 12px;
  color: var(--muted);
}

.cx-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cx-total-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 11px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--accent);
  background: var(--surface-elevated);
}

.cx-total-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.cx-total-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
}

.cx-total-pct {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.cx-close-btn {
  appearance: none;
  width: 34px;
  height: 34px;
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

.cx-close-btn svg {
  width: 15px;
  height: 15px;
}

.cx-close-btn:hover,
.cx-close-btn:focus-visible {
  outline: none;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Collection Milestones Strip (25% / 50% / 75% / 100%) ==================== */
.cx-milestones {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 22px 10px;
  border-bottom: 1px solid var(--hairline);
  background: var(--surface-elevated);
}

.cx-ms-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.cx-ms-node {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--hairline);
  background: var(--surface-sunk);
  cursor: default;
}

.cx-ms-node.active {
  border-color: color-mix(in srgb, var(--shard, var(--accent)) 52%, var(--hairline));
  border-left-color: var(--shard, var(--accent-bright));
  background: color-mix(in srgb, var(--shard, var(--accent)) 9%, var(--surface-sunk));
}

.cx-ms-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.cx-ms-id {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--muted);
}

.cx-ms-id svg {
  width: 12px;
  height: 12px;
}

.cx-ms-node.active .cx-ms-id {
  color: var(--shard, var(--accent-bright));
}

.cx-ms-status {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface);
  color: var(--muted);
}

.cx-ms-node.active .cx-ms-status {
  border-color: var(--shard, var(--accent));
  background: var(--shard, var(--accent));
  color: var(--ink-on-accent, #041016);
}

.cx-ms-perk {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cx-ms-node.active .cx-ms-perk {
  color: var(--text);
}

.cx-ms-shard {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--shard, var(--accent-2));
}

.cx-ms-shard svg {
  width: 10px;
  height: 10px;
}

.cx-ms-track {
  position: relative;
  height: 4px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  overflow: hidden;
}

.cx-ms-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent), var(--shard, var(--accent-bright)));
  transition: width 0.22s ease;
}

.cx-ms-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--border);
  pointer-events: none;
}

/* ==================== 8-Category Tabs ==================== */
.cx-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  border-bottom: 1px solid var(--hairline);
  background: var(--surface, rgba(6, 20, 26, 0.96));
}

.cx-tab {
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 46px;
  padding: 6px 4px;
  border: none;
  border-right: 1px solid var(--hairline);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.cx-tab:last-child {
  border-right: none;
}

.cx-tab-top {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.cx-tab-top svg {
  width: 13px;
  height: 13px;
}

.cx-tab-count {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
  opacity: 0.85;
}

.cx-tab:hover {
  background: var(--surface-elevated);
  color: var(--text);
}

.cx-tab.active {
  background: var(--surface-elevated);
  color: var(--text);
}

.cx-tab.active .cx-tab-top svg,
.cx-tab.active .cx-tab-count {
  color: var(--accent-bright, var(--accent));
  opacity: 1;
}

.cx-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent-bright, var(--accent));
}

.cx-tab[data-tab='curses'].active::after {
  background: var(--rarity-curse, var(--danger));
}

.cx-tab[data-tab='curses'].active .cx-tab-top svg,
.cx-tab[data-tab='curses'].active .cx-tab-count {
  color: var(--rarity-curse, var(--danger));
}

/* ==================== Scrollable Grid Body ==================== */
.cx-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 22px 18px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.cx-body::-webkit-scrollbar {
  width: 6px;
}

.cx-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

/* ==================== Category Acquisition & Usage Guide Strip ==================== */
.cx-guide-bar {
  display: flex;
  align-items: stretch;
  gap: 12px;
  margin-bottom: 12px;
  padding: 9px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--accent);
  background: var(--surface-sunk);
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
}

.cx-guide-bar[data-tab='curses'] {
  border-left-color: var(--rarity-curse, var(--danger));
}

.cx-guide-bar[data-tab='relics'],
.cx-guide-bar[data-tab='fusions'] {
  border-left-color: var(--shard, var(--accent-2));
}

.cx-guide-icon {
  width: 34px;
  height: 34px;
  align-self: center;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 44%, var(--hairline));
  background: var(--surface-elevated);
  color: var(--accent-bright, var(--accent));
}

.cx-guide-bar[data-tab='curses'] .cx-guide-icon {
  border-color: color-mix(in srgb, var(--rarity-curse, var(--danger)) 50%, var(--hairline));
  color: var(--rarity-curse, var(--danger));
}

.cx-guide-bar[data-tab='relics'] .cx-guide-icon,
.cx-guide-bar[data-tab='fusions'] .cx-guide-icon {
  border-color: color-mix(in srgb, var(--shard, var(--accent-2)) 50%, var(--hairline));
  color: var(--shard, var(--accent-2));
}

.cx-guide-icon svg {
  width: 17px;
  height: 17px;
}

.cx-guide-rows {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}

.cx-guide-item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 11.5px;
  line-height: 1.48;
  color: var(--text);
}

.cx-guide-tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 46%, var(--hairline));
  background: var(--surface-elevated);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--accent-bright, var(--accent));
}

.cx-guide-tag.is-use {
  border-color: color-mix(in srgb, var(--shard, var(--accent-2)) 48%, var(--hairline));
  color: var(--shard, var(--accent-2));
}

@media (max-width: 820px) {
  .cx-guide-rows {
    grid-template-columns: 1fr;
    gap: 5px;
  }
}

.cx-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
  align-items: stretch;
}

.cx-grid[data-tab='bosses'],
.cx-grid[data-tab='fusions'],
.cx-grid[data-tab='curses'],
.cx-grid[data-tab='hulls'],
.cx-grid[data-tab='anomalies'] {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

/* ==================== Cards ==================== */
.cx-card {
  --cx-rail: var(--accent);
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--cx-rail);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 11px) 0, 100% 11px, 100% 100%, 0 100%);
}

.cx-card[data-tone='common'] {
  --cx-rail: var(--rarity-common, var(--border));
}

.cx-card[data-tone='rare'] {
  --cx-rail: var(--rarity-rare, var(--accent));
}

.cx-card[data-tone='abyssal'] {
  --cx-rail: var(--rarity-abyssal, var(--shard));
}

.cx-card[data-tone='curse'] {
  --cx-rail: var(--rarity-curse, var(--danger));
}

.cx-card[data-tone='fusion'] {
  --cx-rail: var(--shard, var(--accent-2));
}

.cx-card[data-tone='boss'] {
  --cx-rail: var(--danger, var(--accent));
}

.cx-card[data-tone='infinite'] {
  --cx-rail: var(--accent-2, var(--shard));
}

.cx-card.locked {
  --cx-rail: var(--hairline);
  justify-content: center;
  background: var(--surface-sunk);
  border-style: dashed;
  border-left-style: solid;
  padding: 11px 13px;
}

.cx-card-head {
  display: flex;
  align-items: center;
  gap: 11px;
}

.cx-preview-box {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  border-radius: 2px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.cx-preview-boss {
  width: 72px;
  height: 72px;
}

.cx-preview-hull {
  width: 62px;
  height: 62px;
}

.cx-preview-hull .ch-hull-svg {
  width: 54px;
  height: 54px;
  display: block;
}

.cx-preview-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.cx-hull-silhouette .ch-hull-svg {
  filter: brightness(0.18) saturate(0);
  opacity: 0.72;
}

.cx-hull-lock-mark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  pointer-events: none;
}

.cx-hull-lock-mark svg {
  width: 18px;
  height: 18px;
  opacity: 0.72;
}

.cx-icon-box {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--cx-rail) 48%, var(--hairline));
  background: color-mix(in srgb, var(--cx-rail) 10%, var(--surface-sunk));
  color: var(--cx-rail);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}

.cx-icon-box svg {
  width: 20px;
  height: 20px;
}

.cx-card.locked .cx-icon-box {
  border-color: var(--hairline);
  background: var(--surface);
  color: var(--muted);
}

.cx-title-block {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cx-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.cx-name {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.25;
}

.cx-card.locked .cx-name {
  color: var(--muted);
  font-size: 13px;
  letter-spacing: 0.04em;
}

.cx-sub {
  font-size: 11px;
  color: var(--muted);
  line-height: 1.35;
}

.cx-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--muted);
  text-transform: uppercase;
}

.cx-tags {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.cx-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
}

.cx-tag.is-mono {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
}

.cx-tag.is-rail {
  border-color: color-mix(in srgb, var(--cx-rail) 50%, var(--hairline));
  color: var(--cx-rail);
}

.cx-tag.is-shard {
  border-color: color-mix(in srgb, var(--shard) 46%, var(--hairline));
  color: var(--shard);
}

.cx-tag.is-dust {
  border-color: color-mix(in srgb, var(--dust) 46%, var(--hairline));
  color: var(--dust);
}

.cx-tag svg {
  width: 11px;
  height: 11px;
}

/* Single-line locked clue (zero repetition) */
.cx-lock-clue {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--muted);
}

/* Card Body & Details */
.cx-card-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text);
}

.cx-desc {
  margin: 0;
}

.cx-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cx-list li {
  position: relative;
  padding-left: 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text);
}

.cx-list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.56em;
  width: 4px;
  height: 4px;
  background: var(--cx-rail);
  transform: rotate(45deg);
}

/* Boss Intercept Lore Quote & Signature Moves */
.cx-boss-quote {
  padding: 7px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--cx-rail);
  background: var(--surface-sunk);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cx-boss-quote-k {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: var(--cx-rail);
}

.cx-boss-quote-text {
  font-size: 11.5px;
  line-height: 1.48;
  color: var(--text);
}

.cx-boss-moves {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.cx-boss-moves-label {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted);
  margin-right: 2px;
}

.cx-move-chip {
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 2px solid var(--cx-rail);
  background: var(--surface-sunk);
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
}

/* Counter Tip Box */
.cx-tip {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
  line-height: 1.48;
  color: var(--muted);
}

.cx-tip-label {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--hairline));
  background: var(--surface-elevated);
  font-size: 10px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

/* Fusion Prerequisite Formula Row */
.cx-fusion-pair {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.cx-pair-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface-sunk);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text);
}

.cx-pair-chip svg {
  width: 12px;
  height: 12px;
  color: var(--accent-bright, var(--accent));
}

.cx-pair-plus {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 12px;
  font-weight: 800;
  color: var(--shard, var(--accent));
}

/* Curse Upside / Downside Split */
.cx-curse-split {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cx-curse-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 6px 9px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
  line-height: 1.48;
}

.cx-curse-row.is-up {
  border-left: 2px solid var(--shard, var(--accent));
}

.cx-curse-row.is-down {
  border-left: 2px solid var(--rarity-curse, var(--danger));
}

.cx-curse-tag {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 2px;
  font-size: 10px;
  font-weight: 800;
}

.cx-curse-row.is-up .cx-curse-tag {
  background: color-mix(in srgb, var(--shard, var(--accent)) 16%, var(--surface-elevated));
  color: var(--shard, var(--accent-bright));
}

.cx-curse-row.is-down .cx-curse-tag {
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 16%, var(--surface-elevated));
  color: var(--rarity-curse, var(--danger));
}

/* Hull Weapon Strip inside Codex */
.cx-hull-weapon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding: 5px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
}

.cx-hull-weapon-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 800;
  color: var(--text);
}

.cx-hull-weapon-name svg {
  width: 12px;
  height: 12px;
  color: var(--accent-bright, var(--accent));
}

.cx-hull-sig {
  font-size: 10.5px;
  color: var(--muted);
}

.cx-flavor {
  margin: auto 0 0;
  padding-top: 6px;
  border-top: 1px solid var(--hairline);
  font-size: 11px;
  line-height: 1.45;
  color: var(--muted);
}

/* Card Footer */
.cx-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 7px;
  border-top: 1px solid var(--hairline);
  font-size: 11px;
}

.cx-stat-badge {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--accent-bright));
}

.cx-stat-meta {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

/* ==================== Modal Footer ==================== */
.cx-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 22px;
  border-top: 1px solid var(--hairline);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
  font-size: 11.5px;
  color: var(--muted);
}

.cx-footer-bonus {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.cx-footer-bonus svg {
  width: 13px;
  height: 13px;
  color: var(--shard, var(--accent));
}

.cx-footer-chip {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, var(--accent)) 45%, var(--hairline));
  background: var(--surface-elevated);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--shard, var(--accent-bright));
}

.cx-footer-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
}

/* ==================== Theme-Harmonized Inline Rich Text ==================== */
.cx-overlay .kw {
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

.cx-overlay .kw.kw-shard,
.cx-overlay .kw.kw-crit,
.cx-overlay .kw.kw-fire {
  color: var(--shard, var(--accent-2));
}

.cx-overlay .kw.kw-dust {
  color: var(--dust, var(--accent-bright));
}

.cx-overlay .kw.kw-relic,
.cx-overlay .kw.kw-void,
.cx-overlay .kw.kw-contagion {
  color: var(--rarity-rare, var(--accent));
}

.cx-overlay .kw.kw-curse {
  color: var(--rarity-curse, var(--danger));
}

.cx-overlay .num-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: var(--accent-2, var(--text));
}

/* ==================== Responsive ==================== */
@media (max-width: 1024px) {
  .cx-tabs {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .cx-tab {
    border-bottom: 1px solid var(--hairline);
  }
  .cx-ms-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .cx-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .overlay-modal.cx-overlay {
    padding: calc(10px + var(--safe-top, 0px)) calc(10px + var(--safe-right, 0px))
      calc(10px + var(--safe-bottom, 0px)) calc(10px + var(--safe-left, 0px));
  }
  .cx-frame {
    max-height: calc(100dvh - 20px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
  }
  .cx-panel {
    max-height: calc(100dvh - 22px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
  }
  .cx-header {
    padding: 11px 14px 9px;
    gap: 8px;
  }
  .cx-title {
    font-size: 18px;
  }
  .cx-subtitle {
    display: none;
  }
  .cx-milestones {
    padding: 8px 14px;
  }
  .cx-ms-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .cx-tabs {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .cx-tab {
    min-height: 40px;
    padding: 5px 2px;
  }
  .cx-tab-top {
    font-size: 11px;
  }
  .cx-tab-top svg {
    display: none;
  }
  .cx-body {
    padding: 12px 14px 14px;
  }
  .cx-grid,
  .cx-grid[data-tab='bosses'],
  .cx-grid[data-tab='fusions'],
  .cx-grid[data-tab='curses'],
  .cx-grid[data-tab='hulls'],
  .cx-grid[data-tab='anomalies'] {
    grid-template-columns: 1fr;
  }
  .cx-footer {
    padding: 9px 14px;
  }
  .cx-footer-right {
    display: none;
  }
}

@media (max-height: 540px) {
  .overlay-modal.cx-overlay {
    padding: 8px 12px;
  }
  .cx-frame {
    max-height: calc(100dvh - 16px);
  }
  .cx-panel {
    max-height: calc(100dvh - 18px);
  }
  .cx-header {
    padding: 8px 16px;
  }
  .cx-milestones {
    padding: 6px 16px;
  }
  .cx-tab {
    min-height: 36px;
    padding: 4px 2px;
  }
  .cx-body {
    padding: 10px 16px;
  }
  .cx-footer {
    padding: 7px 16px;
  }
}
`;

function ensureCodexModalStyles(): void {
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing) {
    existing.textContent = CODEX_MODAL_STYLES;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = CODEX_MODAL_STYLES;
  document.head.appendChild(style);
}

function formatMilestonePassive(m: CodexMilestoneDef): string {
  const parts: string[] = [];
  if (m.bonus.xpGainBonus > 0) parts.push(`经验 +${Math.round(m.bonus.xpGainBonus * 100)}%`);
  if (m.bonus.damageBonus > 0) parts.push(`全伤 +${Math.round(m.bonus.damageBonus * 100)}%`);
  if (m.bonus.critDamageBonus > 0) {
    parts.push(`暴伤 +${Math.round(m.bonus.critDamageBonus * 100)}%`);
  }
  if (m.bonus.maxHpBonus > 0) parts.push(`生命 +${m.bonus.maxHpBonus}`);
  if (m.bonus.moveSpeedBonus > 0) {
    parts.push(`移速 +${Math.round(m.bonus.moveSpeedBonus * 100)}%`);
  }
  return parts.join(' ');
}

function appendRichClauses(container: HTMLElement, text: string): void {
  const clauses = text
    .split('；')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (clauses.length > 1) {
    const list = document.createElement('ul');
    list.className = 'cx-list';
    for (const clause of clauses) {
      const li = document.createElement('li');
      appendRichText(li, clause);
      list.appendChild(li);
    }
    container.appendChild(list);
  } else {
    const p = document.createElement('p');
    p.className = 'cx-desc';
    appendRichText(p, text);
    container.appendChild(p);
  }
}

function createLockedIconCard(clue: string, badgeText?: string): HTMLElement {
  const card = document.createElement('article');
  card.className = 'cx-card locked';

  const head = document.createElement('div');
  head.className = 'cx-card-head';

  const iconBox = document.createElement('div');
  iconBox.className = 'cx-icon-box';
  iconBox.appendChild(createIconElement('lock'));

  const titleBlock = document.createElement('div');
  titleBlock.className = 'cx-title-block';

  const nameRow = document.createElement('div');
  nameRow.className = 'cx-name-row';
  const nameEl = document.createElement('h3');
  nameEl.className = 'cx-name';
  nameEl.textContent = '未识别档案';
  nameRow.appendChild(nameEl);

  if (badgeText) {
    const badge = document.createElement('span');
    badge.className = 'cx-tag is-mono';
    badge.textContent = badgeText;
    nameRow.appendChild(badge);
  }

  const clueEl = document.createElement('div');
  clueEl.className = 'cx-lock-clue';
  clueEl.textContent = clue;

  titleBlock.append(nameRow, clueEl);
  head.append(iconBox, titleBlock);
  card.appendChild(head);
  return card;
}

export class CodexModal {
  private readonly overlay: HTMLElement;
  private readonly totalValEl: HTMLElement;
  private readonly totalPctEl: HTMLElement;
  private readonly msGridEl: HTMLElement;
  private readonly msFillEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly guideBarEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly footerBonusEl: HTMLElement;
  private readonly footerRightEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly onCloseCb: (() => void) | null;
  private readonly handleKeyDown: (e: KeyboardEvent) => void;

  private activeTab: CodexTabId = 'enemies';
  private codexState: CodexState = loadCodex();

  constructor(options?: CodexModalOptions) {
    ensureCodexModalStyles();
    this.onCloseCb = options?.onClose ?? null;

    this.overlay = document.createElement('div');
    this.overlay.id = 'codex-overlay';
    this.overlay.className = 'overlay-modal cx-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'codex-modal-title');

    const frame = document.createElement('div');
    frame.className = 'cx-frame';

    const panel = document.createElement('div');
    panel.className = 'cx-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'cx-header';

    const brand = document.createElement('div');
    brand.className = 'cx-brand';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'cx-eyebrow';
    eyebrow.append(createIconElement('codex'), document.createTextNode('PRISM CODEX ARCHIVE'));

    const titleRow = document.createElement('div');
    titleRow.className = 'cx-title-row';
    const title = document.createElement('h2');
    title.id = 'codex-modal-title';
    title.className = 'cx-title';
    title.textContent = '全图鉴档案库';
    const subtitle = document.createElement('span');
    subtitle.className = 'cx-subtitle';
    subtitle.textContent = '实战遭遇、构筑融合与异象收录';
    titleRow.append(title, subtitle);
    brand.append(eyebrow, titleRow);

    const headerRight = document.createElement('div');
    headerRight.className = 'cx-header-right';

    const totalBox = document.createElement('div');
    totalBox.className = 'cx-total-box';
    const totalLabel = document.createElement('span');
    totalLabel.className = 'cx-total-label';
    totalLabel.textContent = '收录进度';
    this.totalValEl = document.createElement('strong');
    this.totalValEl.className = 'cx-total-val';
    this.totalPctEl = document.createElement('span');
    this.totalPctEl.className = 'cx-total-pct';
    totalBox.append(totalLabel, this.totalValEl, this.totalPctEl);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'cx-close-btn';
    this.closeBtn.setAttribute('aria-label', '关闭图鉴');
    this.closeBtn.setAttribute('data-tip', '关闭图鉴 (Esc)');
    this.closeBtn.appendChild(createIconElement('close'));

    headerRight.append(totalBox, this.closeBtn);
    header.append(brand, headerRight);

    // Collection Milestones Strip (25% / 50% / 75% / 100%)
    const milestonesWrap = document.createElement('div');
    milestonesWrap.className = 'cx-milestones';
    milestonesWrap.setAttribute('aria-label', '图鉴收集里程碑');

    this.msGridEl = document.createElement('div');
    this.msGridEl.className = 'cx-ms-grid';

    const msTrack = document.createElement('div');
    msTrack.className = 'cx-ms-track';
    this.msFillEl = document.createElement('div');
    this.msFillEl.className = 'cx-ms-fill';
    msTrack.appendChild(this.msFillEl);
    for (const pct of [25, 50, 75]) {
      const tick = document.createElement('span');
      tick.className = 'cx-ms-tick';
      tick.style.left = `${pct}%`;
      msTrack.appendChild(tick);
    }

    milestonesWrap.append(this.msGridEl, msTrack);

    // 8-Category Tabs
    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'cx-tabs';
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', '图鉴分类');

    // Scrollable Body + Category Guide Strip + Grid
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'cx-body';
    this.guideBarEl = document.createElement('div');
    this.guideBarEl.className = 'cx-guide-bar';
    this.guideBarEl.setAttribute('aria-label', '本分类获取途径与玩法说明');
    this.gridEl = document.createElement('div');
    this.gridEl.className = 'cx-grid';
    this.bodyEl.append(this.guideBarEl, this.gridEl);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'cx-footer';
    this.footerBonusEl = document.createElement('div');
    this.footerBonusEl.className = 'cx-footer-bonus';
    this.footerRightEl = document.createElement('div');
    this.footerRightEl.className = 'cx-footer-right';
    footer.append(this.footerBonusEl, this.footerRightEl);

    panel.append(header, milestonesWrap, this.tabsEl, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);

    this.closeBtn.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    this.handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.isOpen()) {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.handleKeyDown, true);
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  open(initialTab?: CodexTabId): void {
    if (initialTab) {
      this.activeTab = initialTab;
    }
    flushCodex();
    this.codexState = loadCodex();
    this.render();
    this.bodyEl.scrollTop = 0;
    this.overlay.classList.remove('hidden');
  }

  refresh(): void {
    if (!this.isOpen()) return;
    this.codexState = loadCodex();
    this.render();
  }

  close(): void {
    if (!this.isOpen()) return;
    this.overlay.classList.add('hidden');
    this.onCloseCb?.();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown, true);
    this.overlay.remove();
  }

  private render(): void {
    const progress = getCodexProgress(this.codexState);
    const pct = progress.total > 0 ? Math.round((progress.discovered / progress.total) * 100) : 0;
    const fillPct =
      progress.total > 0 ? Math.min(100, (progress.discovered / progress.total) * 100) : 0;

    this.totalValEl.textContent = `${progress.discovered} / ${progress.total}`;
    this.totalPctEl.textContent = `${pct}%`;
    this.msFillEl.style.width = `${fillPct.toFixed(2)}%`;

    this.renderMilestones(progress);
    this.renderTabs(progress);
    this.renderCategoryGuide();
    this.renderGrid();
    this.renderFooter(progress);
  }

  private renderCategoryGuide(): void {
    const tabDef = TAB_DEFS.find((t) => t.id === this.activeTab) ?? TAB_DEFS[0];
    const guide = getCodexCategoryGuide(tabDef.categoryId);

    this.guideBarEl.textContent = '';
    this.guideBarEl.dataset.tab = this.activeTab;

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-guide-icon';
    iconBox.appendChild(createIconElement(tabDef.icon));

    const rows = document.createElement('div');
    rows.className = 'cx-guide-rows';

    const getItem = document.createElement('div');
    getItem.className = 'cx-guide-item';
    const getTag = document.createElement('span');
    getTag.className = 'cx-guide-tag';
    getTag.textContent = '获取途径';
    const getText = document.createElement('span');
    getText.textContent = guide.whereToGet;
    getItem.append(getTag, getText);

    const useItem = document.createElement('div');
    useItem.className = 'cx-guide-item';
    const useTag = document.createElement('span');
    useTag.className = 'cx-guide-tag is-use';
    useTag.textContent = '玩法说明';
    const useText = document.createElement('span');
    useText.textContent = guide.howToUse;
    useItem.append(useTag, useText);

    rows.append(getItem, useItem);
    this.guideBarEl.append(iconBox, rows);
  }

  private renderMilestones(progress: CodexProgress): void {
    this.msGridEl.textContent = '';

    for (const ms of CODEX_MILESTONES) {
      const active = progress.discovered >= ms.requiredCount;
      const remain = Math.max(0, ms.requiredCount - progress.discovered);

      const node = document.createElement('div');
      node.className = `cx-ms-node${active ? ' active' : ''}`;
      node.setAttribute('data-tip', `${ms.title}：${stripRichMarkup(ms.perkSummary)}`);

      const top = document.createElement('div');
      top.className = 'cx-ms-top';

      const idEl = document.createElement('span');
      idEl.className = 'cx-ms-id';
      idEl.append(
        createIconElement(ms.pct === 100 ? 'trophy' : 'medal'),
        document.createTextNode(`${ms.pct}%`),
      );

      const statusEl = document.createElement('span');
      statusEl.className = 'cx-ms-status';
      statusEl.textContent = active ? '已激活' : `差 ${remain}`;

      top.append(idEl, statusEl);

      const perkRow = document.createElement('div');
      perkRow.className = 'cx-ms-perk';

      const passiveEl = document.createElement('span');
      passiveEl.textContent = formatMilestonePassive(ms);

      const shardEl = document.createElement('span');
      shardEl.className = 'cx-ms-shard';
      shardEl.append(createIconElement('shard'), document.createTextNode(`+${ms.shardReward}`));

      perkRow.append(passiveEl, shardEl);
      node.append(top, perkRow);
      this.msGridEl.appendChild(node);
    }
  }

  private renderTabs(progress: CodexProgress): void {
    this.tabsEl.textContent = '';

    for (const tab of TAB_DEFS) {
      const pair = progress[tab.progressKey];
      const isActive = this.activeTab === tab.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isActive));
      btn.setAttribute('data-tab', tab.id);
      btn.className = `cx-tab${isActive ? ' active' : ''}`;

      const top = document.createElement('span');
      top.className = 'cx-tab-top';
      top.append(createIconElement(tab.icon), document.createTextNode(tab.label));

      const countEl = document.createElement('span');
      countEl.className = 'cx-tab-count';
      countEl.textContent = `${pair[0]}/${pair[1]}`;

      btn.append(top, countEl);
      btn.addEventListener('click', () => {
        if (this.activeTab === tab.id) return;
        this.activeTab = tab.id;
        this.render();
        this.bodyEl.scrollTop = 0;
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderGrid(): void {
    this.gridEl.textContent = '';
    this.gridEl.dataset.tab = this.activeTab;

    switch (this.activeTab) {
      case 'enemies':
        for (const entry of CODEX_ENEMIES) {
          this.gridEl.appendChild(this.createEnemyCard(entry));
        }
        return;

      case 'bosses':
        for (const entry of CODEX_BOSSES) {
          this.gridEl.appendChild(this.createBossCard(entry));
        }
        return;

      case 'upgrades':
        for (const entry of CODEX_UPGRADES) {
          this.gridEl.appendChild(this.createUpgradeCard(entry));
        }
        return;

      case 'fusions':
        for (const entry of CODEX_FUSIONS) {
          this.gridEl.appendChild(this.createFusionCard(entry));
        }
        return;

      case 'relics':
        for (const entry of CODEX_RELICS) {
          this.gridEl.appendChild(this.createRelicCard(entry));
        }
        return;

      case 'curses':
        for (const entry of CODEX_CURSES) {
          this.gridEl.appendChild(this.createCurseCard(entry));
        }
        return;

      case 'hulls':
        for (const entry of CODEX_HULLS) {
          this.gridEl.appendChild(this.createHullCard(entry));
        }
        return;

      case 'anomalies':
        for (const entry of CODEX_ANOMALIES) {
          this.gridEl.appendChild(this.createAnomalyCard(entry));
        }
        return;
    }
  }

  private renderFooter(progress: CodexProgress): void {
    this.footerBonusEl.textContent = '';
    const bonus = computeCodexMilestoneBonuses(progress.discovered);
    const chips: string[] = [];
    if (bonus.xpGainBonus > 0) chips.push(`经验 +${Math.round(bonus.xpGainBonus * 100)}%`);
    if (bonus.damageBonus > 0) chips.push(`全伤 +${Math.round(bonus.damageBonus * 100)}%`);
    if (bonus.critDamageBonus > 0) {
      chips.push(`暴伤 +${Math.round(bonus.critDamageBonus * 100)}%`);
    }
    if (bonus.maxHpBonus > 0) chips.push(`生命 +${bonus.maxHpBonus}`);
    if (bonus.moveSpeedBonus > 0) chips.push(`移速 +${Math.round(bonus.moveSpeedBonus * 100)}%`);

    this.footerBonusEl.appendChild(createIconElement('medal'));
    if (chips.length > 0) {
      this.footerBonusEl.appendChild(document.createTextNode('已激活常驻加成'));
      for (const text of chips) {
        const chip = document.createElement('span');
        chip.className = 'cx-footer-chip';
        chip.textContent = text;
        this.footerBonusEl.appendChild(chip);
      }
    } else {
      const next = CODEX_MILESTONES[0];
      const remain = Math.max(0, next.requiredCount - progress.discovered);
      this.footerBonusEl.appendChild(
        document.createTextNode(`再点亮 ${remain} 项激活「${next.title}」永久被动`),
      );
    }

    const activeTabDef = TAB_DEFS.find((t) => t.id === this.activeTab) ?? TAB_DEFS[0];
    const activePair = progress[activeTabDef.progressKey];
    this.footerRightEl.textContent = `${activeTabDef.label} ${activePair[0]}/${activePair[1]}  ESC 关闭`;
  }

  private createEnemyCard(entry: CodexEnemyEntry): HTMLElement {
    const rec = this.codexState.enemies[entry.kind];
    const unlocked = Boolean(rec?.discovered);

    const card = document.createElement('article');
    card.className = `cx-card${unlocked ? ' unlocked' : ' locked'}`;

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const previewWrap = document.createElement('div');
    previewWrap.className = 'cx-preview-box';
    const canvas = document.createElement('canvas');
    canvas.className = 'cx-preview-canvas';
    canvas.width = 116;
    canvas.height = 116;
    previewWrap.appendChild(canvas);
    drawEnemyPreview(canvas, entry.kind, unlocked, entry.accentColor);

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    if (!unlocked) {
      const nameEl = document.createElement('h3');
      nameEl.className = 'cx-name';
      nameEl.textContent = '未识别档案';
      const clueEl = document.createElement('div');
      clueEl.className = 'cx-lock-clue';
      clueEl.textContent =
        entry.unlockWave <= 1 ? '实战遭遇后解锁' : `第 ${entry.unlockWave} 波后遭遇解锁`;
      titleBlock.append(nameEl, clueEl);
      head.append(previewWrap, titleBlock);
      card.appendChild(head);
      return card;
    }

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const shapeTag = document.createElement('span');
    shapeTag.className = 'cx-tag is-rail';
    shapeTag.textContent = entry.shapeTag;
    nameRow.append(nameEl, shapeTag);

    const subRow = document.createElement('div');
    subRow.className = 'cx-tags';
    const callsign = document.createElement('span');
    callsign.className = 'cx-code';
    callsign.textContent = entry.callsign;
    const waveTag = document.createElement('span');
    waveTag.className = 'cx-tag is-mono';
    waveTag.textContent = entry.unlockWaveLabel;
    subRow.append(callsign, waveTag);

    titleBlock.append(nameRow, subRow);
    head.append(previewWrap, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';
    appendRichClauses(body, entry.summary);

    const tipEl = document.createElement('div');
    tipEl.className = 'cx-tip';
    const tipLabel = document.createElement('span');
    tipLabel.className = 'cx-tip-label';
    tipLabel.textContent = '应对';
    const tipText = document.createElement('span');
    appendRichText(tipText, entry.counterTip);
    tipEl.append(tipLabel, tipText);
    body.appendChild(tipEl);

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const killsEl = document.createElement('span');
    killsEl.className = 'cx-stat-badge';
    killsEl.textContent = `击破 ${(rec?.kills ?? 0).toLocaleString('en-US')}`;
    const waveEl = document.createElement('span');
    waveEl.className = 'cx-stat-meta';
    waveEl.textContent = rec && rec.firstWave > 0 ? `首遇第 ${rec.firstWave} 波` : '已收录';
    footer.append(killsEl, waveEl);

    card.append(head, body, footer);
    return card;
  }

  private createBossCard(entry: CodexBossEntry): HTMLElement {
    const rec = this.codexState.bosses[entry.id];
    const unlocked = Boolean(rec?.discovered);

    const card = document.createElement('article');
    card.className = `cx-card${unlocked ? ' unlocked' : ' locked'}`;
    if (unlocked) card.dataset.tone = 'boss';

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const previewWrap = document.createElement('div');
    previewWrap.className = 'cx-preview-box cx-preview-boss';
    const canvas = document.createElement('canvas');
    canvas.className = 'cx-preview-canvas';
    canvas.width = 144;
    canvas.height = 144;
    previewWrap.appendChild(canvas);
    drawBossPreview(canvas, entry.shape, entry.accentHex, unlocked);

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    if (!unlocked) {
      const nameRow = document.createElement('div');
      nameRow.className = 'cx-name-row';
      const nameEl = document.createElement('h3');
      nameEl.className = 'cx-name';
      nameEl.textContent = '未识别档案';
      const waveTag = document.createElement('span');
      waveTag.className = 'cx-tag is-mono';
      waveTag.textContent = `第 ${entry.wave} 波`;
      nameRow.append(nameEl, waveTag);

      const clueEl = document.createElement('div');
      clueEl.className = 'cx-lock-clue';
      clueEl.textContent = `第 ${entry.wave} 波首领战遭遇解锁`;
      titleBlock.append(nameRow, clueEl);
      head.append(previewWrap, titleBlock);
      card.appendChild(head);
      return card;
    }

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.fullTitle;
    nameRow.appendChild(nameEl);

    const tags = document.createElement('div');
    tags.className = 'cx-tags';
    const waveTag = document.createElement('span');
    waveTag.className = 'cx-tag is-mono is-rail';
    waveTag.textContent = `W${entry.wave}`;
    const shieldTag = document.createElement('span');
    shieldTag.className = 'cx-tag is-mono';
    shieldTag.append(createIconElement('shield'), document.createTextNode(`${entry.shieldLayers} 层`));
    const phaseTag = document.createElement('span');
    phaseTag.className = 'cx-tag is-mono';
    phaseTag.textContent = `${entry.phaseCount} 阶段`;
    const shardTag = document.createElement('span');
    shardTag.className = 'cx-tag is-mono is-shard';
    shardTag.append(createIconElement('shard'), document.createTextNode(`+${entry.shardReward}`));
    tags.append(waveTag, shieldTag, phaseTag, shardTag);

    const subEl = document.createElement('div');
    subEl.className = 'cx-sub';
    subEl.textContent = entry.subtitle;

    titleBlock.append(nameRow, tags, subEl);
    head.append(previewWrap, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';

    // Intercepted lore transmission quote
    if (entry.loreQuote) {
      const quoteBox = document.createElement('div');
      quoteBox.className = 'cx-boss-quote';
      const quoteK = document.createElement('span');
      quoteK.className = 'cx-boss-quote-k';
      quoteK.textContent = 'INTERCEPT // 截获通讯';
      const quoteText = document.createElement('span');
      quoteText.className = 'cx-boss-quote-text';
      quoteText.textContent = entry.loreQuote;
      quoteBox.append(quoteK, quoteText);
      body.appendChild(quoteBox);
    }

    // Signature combat moves
    if (entry.signatureMoves.length > 0) {
      const movesRow = document.createElement('div');
      movesRow.className = 'cx-boss-moves';
      const movesLabel = document.createElement('span');
      movesLabel.className = 'cx-boss-moves-label';
      movesLabel.textContent = '招牌动作';
      movesRow.appendChild(movesLabel);
      for (const move of entry.signatureMoves) {
        const chip = document.createElement('span');
        chip.className = 'cx-move-chip';
        chip.textContent = move;
        movesRow.appendChild(chip);
      }
      body.appendChild(movesRow);
    }

    appendRichClauses(body, entry.summary);

    const tipEl = document.createElement('div');
    tipEl.className = 'cx-tip';
    const tipLabel = document.createElement('span');
    tipLabel.className = 'cx-tip-label';
    tipLabel.textContent = '破局';
    const tipText = document.createElement('span');
    appendRichText(tipText, entry.counterTip);
    tipEl.append(tipLabel, tipText);
    body.appendChild(tipEl);

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const killsEl = document.createElement('span');
    killsEl.className = 'cx-stat-badge';
    killsEl.textContent = `击破 ${rec?.kills ?? 0} 次`;
    const waveEl = document.createElement('span');
    waveEl.className = 'cx-stat-meta';
    waveEl.textContent = rec && rec.firstWave > 0 ? `首遇第 ${rec.firstWave} 波` : '已收录';
    footer.append(killsEl, waveEl);

    card.append(head, body, footer);
    return card;
  }

  private createUpgradeCard(entry: CodexUpgradeEntry): HTMLElement {
    const rec = this.codexState.upgrades[entry.id];
    const unlocked = Boolean(rec?.discovered);

    if (!unlocked) {
      const clue = entry.infinite
        ? '构筑满级后触发无限超频解锁'
        : '局内升级协议选卡遭遇解锁';
      return createLockedIconCard(clue, entry.category);
    }

    const card = document.createElement('article');
    card.className = 'cx-card unlocked';
    if (entry.infinite) {
      card.dataset.tone = 'infinite';
    } else if (entry.track === 'vfx') {
      card.dataset.tone = 'rare';
    } else {
      card.dataset.tone = 'common';
    }

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-icon-box';
    const iconName: IconName = entry.infinite
      ? 'overclock'
      : ARCHETYPE_ICON_MAP[entry.archetype] ?? 'overclock';
    iconBox.appendChild(createIconElement(iconName));

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const lvTag = document.createElement('span');
    lvTag.className = 'cx-tag is-mono is-rail';
    lvTag.textContent = entry.infinite ? '无限' : `LV ${entry.maxLevel}`;
    nameRow.append(nameEl, lvTag);

    const tags = document.createElement('div');
    tags.className = 'cx-tags';
    const catTag = document.createElement('span');
    catTag.className = 'cx-tag';
    catTag.textContent = entry.category;
    const archTag = document.createElement('span');
    archTag.className = 'cx-tag';
    archTag.textContent = entry.archetype;
    tags.append(catTag, archTag);

    titleBlock.append(nameRow, tags);
    head.append(iconBox, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';
    const list = document.createElement('ul');
    list.className = 'cx-list';
    for (const line of entry.effectLines) {
      const li = document.createElement('li');
      appendRichText(li, line);
      list.appendChild(li);
    }
    body.appendChild(list);

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = rec && rec.picks > 0 ? `选取 ${rec.picks} 次` : '已目击';
    footer.appendChild(statEl);

    card.append(head, body, footer);
    return card;
  }

  private createFusionCard(entry: CodexFusionEntry): HTMLElement {
    const rec = this.codexState.fusions[entry.id];
    const unlocked = Boolean(rec?.discovered);
    const [idA, idB] = entry.requiredPair;
    const discA = unlocked || Boolean(this.codexState.upgrades[idA]?.discovered);
    const discB = unlocked || Boolean(this.codexState.upgrades[idB]?.discovered);

    if (!unlocked) {
      let clue = '同局集齐对应双前置特技融合解锁';
      if (discA && discB) {
        clue = `同局集齐「${entry.pairNames[0]}」与「${entry.pairNames[1]}」融合解锁`;
      } else if (discA || discB) {
        const knownName = discA ? entry.pairNames[0] : entry.pairNames[1];
        clue = `前置线索「${knownName}」搭配另一特技融合解锁`;
      }
      return createLockedIconCard(clue, entry.archetype);
    }

    const card = document.createElement('article');
    card.className = 'cx-card unlocked';
    card.dataset.tone = 'fusion';

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-icon-box';
    iconBox.appendChild(createIconElement('fusion'));

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const archTag = document.createElement('span');
    archTag.className = 'cx-tag is-rail';
    archTag.textContent = `${entry.archetype}融合`;
    nameRow.append(nameEl, archTag);

    titleBlock.appendChild(nameRow);
    head.append(iconBox, titleBlock);

    // Prerequisite skill pair formula
    const pairRow = document.createElement('div');
    pairRow.className = 'cx-fusion-pair';

    const buildPairChip = (id: typeof idA, name: string): HTMLElement => {
      const chip = document.createElement('span');
      chip.className = 'cx-pair-chip';
      const def = UPGRADE_MAP[id];
      const icon: IconName = def ? ARCHETYPE_ICON_MAP[def.archetype] ?? 'synergy' : 'synergy';
      chip.append(createIconElement(icon), document.createTextNode(name));
      return chip;
    };

    const plusEl = document.createElement('span');
    plusEl.className = 'cx-pair-plus';
    plusEl.textContent = '+';

    pairRow.append(
      buildPairChip(idA, entry.pairNames[0]),
      plusEl,
      buildPairChip(idB, entry.pairNames[1]),
    );

    const body = document.createElement('div');
    body.className = 'cx-card-body';
    const list = document.createElement('ul');
    list.className = 'cx-list';
    for (const line of entry.effectLines) {
      const li = document.createElement('li');
      appendRichText(li, line);
      list.appendChild(li);
    }
    body.appendChild(list);

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = rec && rec.picks > 0 ? `触发融合 ${rec.picks} 次` : '已目击';
    footer.appendChild(statEl);

    card.append(head, pairRow, body, footer);
    return card;
  }

  private createRelicCard(entry: CodexRelicEntry): HTMLElement {
    const rec = this.codexState.relics[entry.id];
    const unlocked = Boolean(rec?.discovered);

    if (!unlocked) {
      return createLockedIconCard(RELIC_LOCK_CLUES[entry.rarity], entry.rarityLabel);
    }

    const card = document.createElement('article');
    card.className = 'cx-card unlocked';
    card.dataset.tone = entry.rarity;

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-icon-box';
    iconBox.appendChild(createIconElement(RELIC_ICONS[entry.id] ?? 'relic'));

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const rarityTag = document.createElement('span');
    rarityTag.className = 'cx-tag is-rail';
    rarityTag.textContent = entry.rarityLabel;
    nameRow.append(nameEl, rarityTag);

    const metaRow = document.createElement('div');
    metaRow.className = 'cx-tags';
    const codeEl = document.createElement('span');
    codeEl.className = 'cx-code';
    codeEl.textContent = entry.enName;
    const priceTag = document.createElement('span');
    priceTag.className = 'cx-tag is-mono is-dust';
    priceTag.append(createIconElement('dust'), document.createTextNode(String(entry.shopPrice)));
    metaRow.append(codeEl, priceTag);

    titleBlock.append(nameRow, metaRow);
    head.append(iconBox, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';
    const list = document.createElement('ul');
    list.className = 'cx-list';
    const lines = entry.effectLines.length > 0 ? entry.effectLines : [entry.summary];
    for (const line of lines) {
      const li = document.createElement('li');
      appendRichText(li, line);
      list.appendChild(li);
    }
    body.appendChild(list);

    if (entry.flavor) {
      const flavorEl = document.createElement('p');
      flavorEl.className = 'cx-flavor';
      flavorEl.textContent = entry.flavor;
      body.appendChild(flavorEl);
    }

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = `获取 ${rec?.picks ?? 1} 次`;
    footer.appendChild(statEl);

    card.append(head, body, footer);
    return card;
  }

  private createCurseCard(entry: CodexCurseEntry): HTMLElement {
    const rec = this.codexState.curses[entry.id];
    const unlocked = Boolean(rec?.discovered);

    if (!unlocked) {
      return createLockedIconCard('星港商站禁忌祭坛缔结契约解锁', '禁忌契约');
    }

    const card = document.createElement('article');
    card.className = 'cx-card unlocked';
    card.dataset.tone = 'curse';

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-icon-box';
    iconBox.appendChild(createIconElement('curse'));

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const tag = document.createElement('span');
    tag.className = 'cx-tag is-rail';
    tag.textContent = '禁忌契约';
    nameRow.append(nameEl, tag);

    const codeEl = document.createElement('div');
    codeEl.className = 'cx-code';
    codeEl.textContent = entry.enName;

    titleBlock.append(nameRow, codeEl);
    head.append(iconBox, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';

    const split = document.createElement('div');
    split.className = 'cx-curse-split';

    const upRow = document.createElement('div');
    upRow.className = 'cx-curse-row is-up';
    const upTag = document.createElement('span');
    upTag.className = 'cx-curse-tag';
    upTag.textContent = '增益';
    const upText = document.createElement('span');
    appendRichText(upText, entry.upsideText);
    upRow.append(upTag, upText);

    const downRow = document.createElement('div');
    downRow.className = 'cx-curse-row is-down';
    const downTag = document.createElement('span');
    downTag.className = 'cx-curse-tag';
    downTag.textContent = '代价';
    const downText = document.createElement('span');
    appendRichText(downText, entry.downsideText);
    downRow.append(downTag, downText);

    split.append(upRow, downRow);
    body.appendChild(split);

    if (entry.flavor) {
      const flavorEl = document.createElement('p');
      flavorEl.className = 'cx-flavor';
      flavorEl.textContent = entry.flavor;
      body.appendChild(flavorEl);
    }

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = `缔结 ${rec?.picks ?? 1} 次`;
    footer.appendChild(statEl);

    card.append(head, body, footer);
    return card;
  }

  private createHullCard(entry: CodexHullEntry): HTMLElement {
    const rec = this.codexState.hulls[entry.id];
    const unlocked = Boolean(rec?.discovered);
    const hullDef = getHullDef(entry.id);

    const card = document.createElement('article');
    card.className = `cx-card${unlocked ? ' unlocked' : ' locked'}`;
    if (unlocked) card.dataset.tone = 'rare';

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const previewWrap = document.createElement('div');
    previewWrap.className = `cx-preview-box cx-preview-hull${unlocked ? '' : ' cx-hull-silhouette'}`;
    previewWrap.appendChild(buildHullEmblemSvg(hullDef));
    if (!unlocked) {
      const lockMark = document.createElement('span');
      lockMark.className = 'cx-hull-lock-mark';
      lockMark.appendChild(createIconElement('lock'));
      previewWrap.appendChild(lockMark);
    }

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    if (!unlocked) {
      const nameRow = document.createElement('div');
      nameRow.className = 'cx-name-row';
      const nameEl = document.createElement('h3');
      nameEl.className = 'cx-name';
      nameEl.textContent = '未识别档案';
      const codeTag = document.createElement('span');
      codeTag.className = 'cx-tag is-mono';
      codeTag.textContent = entry.code;
      nameRow.append(nameEl, codeTag);

      const clueEl = document.createElement('div');
      clueEl.className = 'cx-lock-clue';
      clueEl.textContent =
        entry.shardCost <= 0
          ? '驾驶该战舰出击后解锁'
          : `解锁并驾驶出击（${entry.unlockHint}）`;
      titleBlock.append(nameRow, clueEl);
      head.append(previewWrap, titleBlock);
      card.appendChild(head);
      return card;
    }

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const roleTag = document.createElement('span');
    roleTag.className = 'cx-tag is-rail';
    roleTag.textContent = entry.roleTag;
    nameRow.append(nameEl, roleTag);

    const codeRow = document.createElement('div');
    codeRow.className = 'cx-code';
    codeRow.textContent = entry.code;

    titleBlock.append(nameRow, codeRow);
    head.append(previewWrap, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';

    const weaponStrip = document.createElement('div');
    weaponStrip.className = 'cx-hull-weapon';
    const weaponName = document.createElement('span');
    weaponName.className = 'cx-hull-weapon-name';
    weaponName.append(createIconElement('firepower'), document.createTextNode(entry.weaponName));
    const sigTag = document.createElement('span');
    sigTag.className = 'cx-hull-sig';
    sigTag.textContent = entry.signatureTag;
    weaponStrip.append(weaponName, sigTag);
    body.appendChild(weaponStrip);

    const list = document.createElement('ul');
    list.className = 'cx-list';
    const lines = entry.traitLines.length > 0 ? entry.traitLines : [entry.summary];
    for (const line of lines) {
      const li = document.createElement('li');
      appendRichText(li, line);
      list.appendChild(li);
    }
    body.appendChild(list);

    if (entry.flavor) {
      const flavorEl = document.createElement('p');
      flavorEl.className = 'cx-flavor';
      flavorEl.textContent = entry.flavor;
      body.appendChild(flavorEl);
    }

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = `出击 ${rec?.picks ?? 1} 次`;
    const unlockMeta = document.createElement('span');
    unlockMeta.className = 'cx-stat-meta';
    unlockMeta.textContent = entry.unlockHint;
    footer.append(statEl, unlockMeta);

    card.append(head, body, footer);
    return card;
  }

  private createAnomalyCard(entry: CodexAnomalyEntry): HTMLElement {
    const rec = this.codexState.anomalies[entry.id];
    const unlocked = Boolean(rec?.discovered);

    if (!unlocked) {
      return createLockedIconCard('战区波次触发空间异象后解锁', '空间异象');
    }

    const card = document.createElement('article');
    card.className = 'cx-card unlocked';
    card.dataset.tone = 'rare';

    const head = document.createElement('div');
    head.className = 'cx-card-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'cx-icon-box';
    iconBox.appendChild(createIconElement(ANOMALY_ICONS[entry.id] ?? 'rift'));

    const titleBlock = document.createElement('div');
    titleBlock.className = 'cx-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'cx-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'cx-name';
    nameEl.textContent = entry.name;
    const tag = document.createElement('span');
    tag.className = 'cx-tag is-rail';
    tag.textContent = '空间异象';
    nameRow.append(nameEl, tag);

    const codeEl = document.createElement('div');
    codeEl.className = 'cx-code';
    codeEl.textContent = entry.enName;

    titleBlock.append(nameRow, codeEl);
    head.append(iconBox, titleBlock);

    const body = document.createElement('div');
    body.className = 'cx-card-body';
    appendRichClauses(body, entry.summary);

    const tipEl = document.createElement('div');
    tipEl.className = 'cx-tip';
    const tipLabel = document.createElement('span');
    tipLabel.className = 'cx-tip-label';
    tipLabel.textContent = '应对';
    const tipText = document.createElement('span');
    appendRichText(tipText, entry.counterTip);
    tipEl.append(tipLabel, tipText);
    body.appendChild(tipEl);

    const footer = document.createElement('div');
    footer.className = 'cx-card-footer';
    const statEl = document.createElement('span');
    statEl.className = 'cx-stat-badge';
    statEl.textContent = `遭遇 ${rec?.picks ?? 1} 次`;
    footer.appendChild(statEl);

    card.append(head, body, footer);
    return card;
  }
}

export { CodexModal as CodexModalController };
