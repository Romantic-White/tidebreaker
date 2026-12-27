import { BossVisualShape } from '../config/bosses.ts';
import {
  CODEX_BOSSES,
  CODEX_ENEMIES,
  CODEX_ENEMY_BY_KIND,
  CODEX_FUSIONS,
  CODEX_UPGRADES,
  CodexBossEntry,
  CodexEnemyEntry,
  CodexFusionEntry,
  CodexUpgradeEntry,
} from '../config/codexCatalog.ts';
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
  CodexState,
  flushCodex,
  getCodexProgress,
  loadCodex,
} from '../storage/codex.ts';
import { appendRichText } from './richText.ts';

export type CodexTabId = 'enemies' | 'bosses' | 'upgrades' | 'fusions';

export interface CodexModalOptions {
  readonly onClose?: () => void;
}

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
  const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.52);
  if (unlocked) {
    grad.addColorStop(0, hexToRgba(accentHex, 0.24));
    grad.addColorStop(0.65, hexToRgba(accentHex, 0.06));
    grad.addColorStop(1, 'rgba(4, 12, 20, 0)');
  } else {
    grad.addColorStop(0, 'rgba(130, 165, 190, 0.11)');
    grad.addColorStop(1, 'rgba(4, 10, 18, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle geometric crosshair frame
  ctx.strokeStyle = unlocked ? hexToRgba(accentHex, 0.14) : 'rgba(148, 175, 198, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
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

function drawLockedOverlayMark(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(205, 228, 245, 0.34)';
  ctx.font = `800 ${Math.round(size * 0.26)}px Inter, "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', size * 0.5, size * 0.52);
  ctx.restore();
}

/**
 * Renders a crisp geometric vector silhouette for any of the 17 regular enemies.
 * Locked entries render as mysterious dark frosted silhouettes.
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
  const stroke = unlocked ? accent : 'rgba(148, 176, 198, 0.34)';
  const fill = unlocked ? hexToRgba(accent, 0.2) : 'rgba(24, 38, 52, 0.62)';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (unlocked) {
    ctx.shadowColor = hexToRgba(accent, 0.55);
    ctx.shadowBlur = 9;
  }

  switch (kind) {
    case ENEMY_STANDARD: {
      ctx.rotate(Math.PI * 0.14);
      const s = r * 1.48;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
      ctx.lineWidth = 1.4;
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
      ctx.lineWidth = 1.5;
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
      ctx.lineWidth = 1.5;
      drawRegularPolygonPath(ctx, 6, r * 0.58, Math.PI / 6);
      ctx.stroke();
      // Outer rotating energy shield hex
      ctx.save();
      ctx.rotate(0.28);
      ctx.strokeStyle = unlocked ? 'rgba(110, 238, 255, 0.85)' : 'rgba(148, 176, 198, 0.22)';
      ctx.lineWidth = 1.6;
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
      ctx.lineWidth = 1.4;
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
      ctx.lineWidth = 1.5;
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
      ctx.lineWidth = 1.7;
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
      ctx.strokeStyle = unlocked ? 'rgba(255, 200, 74, 0.88)' : 'rgba(148, 176, 198, 0.22)';
      ctx.lineWidth = 1.4;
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
      // Faint ghost afterimage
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

      ctx.globalAlpha = unlocked ? 0.82 : 0.48;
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
      ctx.lineWidth = 1.4;
      drawRegularPolygonPath(ctx, 5, r * 0.56, -Math.PI * 0.5);
      ctx.stroke();
      // Radiating shield link rays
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
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, 0);
      ctx.lineTo(r * 1.2, 0);
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(0, r * 1.2);
      ctx.stroke();
      ctx.lineWidth = 2.0;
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
      ctx.lineWidth = 1.4;
      drawRegularPolygonPath(ctx, 8, r * 0.62, Math.PI / 8);
      ctx.stroke();
      // Tiny hatched core dots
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
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case ENEMY_TWIN_ORBIT: {
      ctx.rotate(-0.34);
      const offset = r * 0.78;
      // Connecting crimson-magenta laser tether
      ctx.save();
      ctx.strokeStyle = unlocked ? '#ff3b7a' : 'rgba(148, 176, 198, 0.26)';
      ctx.lineWidth = 2.6;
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
      // Wide diamond-wing carrier hull + deployed pulsing prism mine
      ctx.rotate(-0.18);
      ctx.beginPath();
      ctx.moveTo(r * 1.18, 0);
      ctx.lineTo(0, r * 1.06);
      ctx.lineTo(-r * 0.96, 0);
      ctx.lineTo(0, -r * 1.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner wing ribs
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.52, 0);
      ctx.lineTo(-r * 0.35, r * 0.44);
      ctx.moveTo(r * 0.52, 0);
      ctx.lineTo(-r * 0.35, -r * 0.44);
      ctx.stroke();
      // Trailing prism mine pip
      ctx.save();
      ctx.translate(-r * 1.18, r * 0.58);
      ctx.strokeStyle = unlocked ? '#ffd166' : 'rgba(148, 176, 198, 0.25)';
      ctx.lineWidth = 1.5;
      drawRegularPolygonPath(ctx, 4, r * 0.34, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case ENEMY_PHASE_BLINKER: {
      // Dual concentric phase-jump rings + warp blink vector
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#5cf5ff' : 'rgba(148, 176, 198, 0.24)';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Inner warp diamond
      ctx.lineWidth = 1.5;
      drawRegularPolygonPath(ctx, 4, r * 0.42, 0);
      ctx.stroke();
      break;
    }

    case ENEMY_GRAV_ANCHOR: {
      // 12-edge golden gravity pillar + outer pull field ring
      drawRegularPolygonPath(ctx, 12, r * 1.04, 0);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.5;
      drawRegularPolygonPath(ctx, 6, r * 0.56, Math.PI / 6);
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? 'rgba(255, 210, 72, 0.58)' : 'rgba(148, 176, 198, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }

    case ENEMY_NOVA_BEACON: {
      // 4-point star energy pylon + charging halo ring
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
      ctx.strokeStyle = unlocked ? '#ffea60' : 'rgba(148, 176, 198, 0.24)';
      ctx.lineWidth = 1.5;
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
    drawLockedOverlayMark(ctx, size);
  }
}

/**
 * Renders a crisp multi-shape geometric vector preview for any of the 12 Bosses.
 * Locked entries render as dark frosted silhouettes.
 */
export function drawBossPreview(
  canvas: HTMLCanvasElement,
  shape: BossVisualShape,
  accentHex: string,
  unlocked: boolean,
): void {
  const cssSize = canvas.clientWidth > 0 ? canvas.clientWidth : 78;
  const setup = setupPreviewCanvas(canvas, cssSize);
  if (!setup) return;
  const { ctx, size } = setup;

  drawPreviewBackdrop(ctx, size, accentHex, unlocked);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.31;
  const stroke = unlocked ? accentHex : 'rgba(148, 176, 198, 0.34)';
  const fill = unlocked ? hexToRgba(accentHex, 0.2) : 'rgba(20, 32, 46, 0.66)';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2.3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (unlocked) {
    ctx.shadowColor = hexToRgba(accentHex, 0.62);
    ctx.shadowBlur = 11;
  }

  switch (shape) {
    case 'prism_serpent': {
      // Articulated 9-segment S-curved dragon spine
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
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-orb, 0);
      ctx.lineTo(orb, 0);
      ctx.stroke();
      ctx.lineWidth = 2.2;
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
      ctx.lineWidth = 1.6;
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
      ctx.strokeStyle = unlocked ? '#7dd3fc' : 'rgba(148, 176, 198, 0.26)';
      ctx.lineWidth = 2.0;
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
      ctx.lineWidth = 1.6;
      drawRegularPolygonPath(ctx, 6, r * 0.62, Math.PI / 6);
      ctx.stroke();
      // 6 segmented shield arcs
      ctx.strokeStyle = unlocked ? '#9bf6ff' : 'rgba(148, 176, 198, 0.22)';
      ctx.lineWidth = 2.2;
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
      ctx.lineWidth = 1.6;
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
      ctx.lineWidth = 1.7;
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
      // 6-branch crystalline ice snowflake + hexagonal frost core
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 - Math.PI * 0.5;
        const tx = Math.cos(a) * r * 1.18;
        const ty = Math.sin(a) * r * 1.18;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        // Side crystal barbs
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
      // Swept winged-lance dreadnought silhouette
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.moveTo(r * 1.24, 0);
      ctx.lineTo(-r * 0.68, r * 0.94);
      ctx.lineTo(-r * 0.28, 0);
      ctx.lineTo(-r * 0.68, -r * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden radiant wing lances & forward spear spine
      ctx.save();
      ctx.strokeStyle = unlocked ? '#fbbf24' : 'rgba(148, 176, 198, 0.25)';
      ctx.lineWidth = 1.9;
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
      // Nested 12-edge imperial prism halo + inner cyan ring + radiant throne core
      drawRegularPolygonPath(ctx, 12, r * 1.18, 0);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.6;
      drawRegularPolygonPath(ctx, 12, r * 0.86, Math.PI / 12);
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = unlocked ? '#38f6ff' : 'rgba(148, 176, 198, 0.25)';
      ctx.lineWidth = 2.0;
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
      // 12-point crown prism + inner hexagon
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
      ctx.lineWidth = 1.7;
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
    drawLockedOverlayMark(ctx, size);
  }
}

export class CodexModal {
  private readonly overlay: HTMLElement;
  private readonly progressPillEl: HTMLElement;
  private readonly progressBarFillEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly onCloseCb: (() => void) | null;
  private readonly handleKeyDown: (e: KeyboardEvent) => void;

  private activeTab: CodexTabId = 'enemies';
  private codexState: CodexState = loadCodex();

  constructor(options?: CodexModalOptions) {
    this.onCloseCb = options?.onClose ?? null;

    this.overlay = document.createElement('div');
    this.overlay.id = 'codex-overlay';
    this.overlay.className = 'overlay overlay-modal codex-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'codex-modal-title');

    const panel = document.createElement('div');
    panel.className = 'modal-panel codex-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'codex-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'codex-title-wrap';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'modal-eyebrow';
    eyebrow.textContent = '棱镜档案库 · 实战遭遇与构筑收录';
    const title = document.createElement('h2');
    title.id = 'codex-modal-title';
    title.className = 'modal-title codex-title';
    title.textContent = '图鉴 · 棱镜档案';
    titleWrap.append(eyebrow, title);

    const headerRight = document.createElement('div');
    headerRight.className = 'codex-header-right';

    const progressBox = document.createElement('div');
    progressBox.className = 'codex-progress-box';
    this.progressPillEl = document.createElement('span');
    this.progressPillEl.className = 'codex-progress-pill';
    const progressTrack = document.createElement('div');
    progressTrack.className = 'codex-progress-track';
    this.progressBarFillEl = document.createElement('div');
    this.progressBarFillEl.className = 'codex-progress-fill';
    progressTrack.appendChild(this.progressBarFillEl);
    progressBox.append(this.progressPillEl, progressTrack);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'hud-btn icon-btn meta-close-btn codex-close-btn';
    this.closeBtn.setAttribute('aria-label', '关闭图鉴');
    this.closeBtn.textContent = '✕';

    headerRight.append(progressBox, this.closeBtn);
    header.append(titleWrap, headerRight);

    // Tabs
    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'codex-tabs';
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', '图鉴分类');

    // Scrollable card grid
    this.gridEl = document.createElement('div');
    this.gridEl.className = 'codex-grid';

    panel.append(header, this.tabsEl, this.gridEl);
    this.overlay.appendChild(panel);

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
    this.progressPillEl.textContent = `已点亮 ${progress.discovered} / ${progress.total} (${pct}%)`;
    this.progressBarFillEl.style.width = `${pct}%`;

    this.renderTabs(progress);
    this.renderGrid();
  }

  private renderTabs(progress: ReturnType<typeof getCodexProgress>): void {
    this.tabsEl.textContent = '';
    const tabs: readonly { id: CodexTabId; label: string; pair: [number, number] }[] = [
      { id: 'enemies', label: '敌群', pair: progress.enemies },
      { id: 'bosses', label: '首领', pair: progress.bosses },
      { id: 'upgrades', label: '强化与超频', pair: progress.upgrades },
      { id: 'fusions', label: '融合进化', pair: progress.fusions },
    ];

    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.activeTab === tab.id));
      btn.className = `codex-tab${this.activeTab === tab.id ? ' active' : ''}`;

      const labelEl = document.createElement('span');
      labelEl.className = 'codex-tab-label';
      labelEl.textContent = tab.label;

      const countEl = document.createElement('span');
      countEl.className = 'codex-tab-count';
      countEl.textContent = `(${tab.pair[0]}/${tab.pair[1]})`;

      btn.append(labelEl, countEl);
      btn.addEventListener('click', () => {
        if (this.activeTab === tab.id) return;
        this.activeTab = tab.id;
        this.render();
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderGrid(): void {
    this.gridEl.textContent = '';
    this.gridEl.dataset.tab = this.activeTab;
    this.gridEl.scrollTop = 0;

    if (this.activeTab === 'enemies') {
      for (const entry of CODEX_ENEMIES) {
        this.gridEl.appendChild(this.createEnemyCard(entry));
      }
      return;
    }

    if (this.activeTab === 'bosses') {
      for (const entry of CODEX_BOSSES) {
        this.gridEl.appendChild(this.createBossCard(entry));
      }
      return;
    }

    if (this.activeTab === 'upgrades') {
      for (const entry of CODEX_UPGRADES) {
        this.gridEl.appendChild(this.createUpgradeCard(entry));
      }
      return;
    }

    for (const entry of CODEX_FUSIONS) {
      this.gridEl.appendChild(this.createFusionCard(entry));
    }
  }

  private createEnemyCard(entry: CodexEnemyEntry): HTMLElement {
    const rec = this.codexState.enemies[entry.kind];
    const unlocked = Boolean(rec?.discovered);

    const card = document.createElement('article');
    card.className = `codex-card codex-card-enemy${unlocked ? ' unlocked' : ' locked'}`;
    card.style.setProperty('--codex-accent', entry.accentColor);

    const top = document.createElement('div');
    top.className = 'codex-card-head';

    const previewWrap = document.createElement('div');
    previewWrap.className = 'codex-preview-box';
    const canvas = document.createElement('canvas');
    canvas.className = 'codex-preview-canvas';
    canvas.width = 128;
    canvas.height = 128;
    previewWrap.appendChild(canvas);
    drawEnemyPreview(canvas, entry.kind, unlocked, entry.accentColor);

    const titleBlock = document.createElement('div');
    titleBlock.className = 'codex-card-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'codex-card-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'codex-card-name';
    nameEl.textContent = unlocked ? entry.name : '???';
    const shapePill = document.createElement('span');
    shapePill.className = 'codex-pill codex-shape-pill';
    shapePill.textContent = unlocked ? entry.shapeTag : '未识别构型';
    nameRow.append(nameEl, shapePill);

    const subRow = document.createElement('div');
    subRow.className = 'codex-card-sub';
    subRow.textContent = unlocked
      ? `${entry.callsign} · ${entry.unlockWaveLabel}`
      : `出现区间：${entry.unlockWaveLabel}`;

    titleBlock.append(nameRow, subRow);
    top.append(previewWrap, titleBlock);

    const body = document.createElement('div');
    body.className = 'codex-card-body';

    if (unlocked) {
      const clauses = entry.summary
        .split('；')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (clauses.length > 1) {
        const list = document.createElement('ul');
        list.className = 'codex-effect-list';
        for (const clause of clauses) {
          const li = document.createElement('li');
          appendRichText(li, clause);
          list.appendChild(li);
        }
        body.appendChild(list);
      } else {
        const summaryEl = document.createElement('p');
        summaryEl.className = 'codex-card-desc';
        appendRichText(summaryEl, entry.summary);
        body.appendChild(summaryEl);
      }

      const tipEl = document.createElement('div');
      tipEl.className = 'codex-card-tip';
      const tipTag = document.createElement('span');
      tipTag.className = 'codex-tip-label';
      tipTag.textContent = '应对';
      const tipText = document.createElement('span');
      appendRichText(tipText, entry.counterTip);
      tipEl.append(tipTag, tipText);

      body.appendChild(tipEl);
    } else {
      const lockNote = document.createElement('div');
      lockNote.className = 'codex-locked-note';
      lockNote.textContent = `首次在实战中遭遇后点亮 · 预计出现于${entry.unlockWaveLabel}`;
      body.appendChild(lockNote);
    }

    const footer = document.createElement('div');
    footer.className = 'codex-card-footer';
    if (unlocked && rec) {
      const killsEl = document.createElement('span');
      killsEl.className = 'codex-stat-badge';
      killsEl.textContent = `累计击破 ${rec.kills.toLocaleString('en-US')}`;
      const waveEl = document.createElement('span');
      waveEl.className = 'codex-stat-meta';
      waveEl.textContent = rec.firstWave > 0 ? `首遇第 ${rec.firstWave} 波` : '已点亮';
      footer.append(killsEl, waveEl);
    } else {
      const statusEl = document.createElement('span');
      statusEl.className = 'codex-stat-meta';
      statusEl.textContent = '档案未解锁';
      footer.appendChild(statusEl);
    }

    card.append(top, body, footer);
    return card;
  }

  private createBossCard(entry: CodexBossEntry): HTMLElement {
    const rec = this.codexState.bosses[entry.id];
    const unlocked = Boolean(rec?.discovered);

    const card = document.createElement('article');
    card.className = `codex-card codex-card-boss${unlocked ? ' unlocked' : ' locked'}`;
    card.style.setProperty('--codex-accent', entry.accentHex);

    const top = document.createElement('div');
    top.className = 'codex-card-head';

    const previewWrap = document.createElement('div');
    previewWrap.className = 'codex-preview-box codex-preview-boss';
    const canvas = document.createElement('canvas');
    canvas.className = 'codex-preview-canvas';
    canvas.width = 156;
    canvas.height = 156;
    previewWrap.appendChild(canvas);
    drawBossPreview(canvas, entry.shape, entry.accentHex, unlocked);

    const titleBlock = document.createElement('div');
    titleBlock.className = 'codex-card-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'codex-card-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'codex-card-name';
    nameEl.textContent = unlocked ? entry.fullTitle : '???';
    nameRow.appendChild(nameEl);

    const badgesRow = document.createElement('div');
    badgesRow.className = 'codex-pill-row';
    const wavePill = document.createElement('span');
    wavePill.className = 'codex-pill codex-wave-pill';
    wavePill.textContent = `第 ${entry.wave} 波首领`;
    const shieldPill = document.createElement('span');
    shieldPill.className = 'codex-pill codex-shield-pill';
    shieldPill.textContent = `护盾 ${entry.shieldLayers} 层`;
    const phasePill = document.createElement('span');
    phasePill.className = 'codex-pill codex-phase-pill';
    phasePill.textContent = `${entry.phaseCount} 阶段`;
    badgesRow.append(wavePill, shieldPill, phasePill);

    titleBlock.append(nameRow, badgesRow);
    if (unlocked) {
      const subEl = document.createElement('div');
      subEl.className = 'codex-card-sub';
      subEl.textContent = entry.subtitle;
      titleBlock.appendChild(subEl);
    }

    top.append(previewWrap, titleBlock);

    const body = document.createElement('div');
    body.className = 'codex-card-body';

    if (unlocked) {
      const clauses = entry.summary
        .split('；')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (clauses.length > 1) {
        const list = document.createElement('ul');
        list.className = 'codex-effect-list';
        for (const clause of clauses) {
          const li = document.createElement('li');
          appendRichText(li, clause);
          list.appendChild(li);
        }
        body.appendChild(list);
      } else {
        const summaryEl = document.createElement('p');
        summaryEl.className = 'codex-card-desc';
        appendRichText(summaryEl, entry.summary);
        body.appendChild(summaryEl);
      }

      const tipEl = document.createElement('div');
      tipEl.className = 'codex-card-tip';
      const tipTag = document.createElement('span');
      tipTag.className = 'codex-tip-label';
      tipTag.textContent = '破局';
      const tipText = document.createElement('span');
      appendRichText(tipText, entry.counterTip);
      tipEl.append(tipTag, tipText);

      body.appendChild(tipEl);
    } else {
      const lockNote = document.createElement('div');
      lockNote.className = 'codex-locked-note';
      lockNote.textContent = `首次在实战中遭遇后点亮 · 镇守第 ${entry.wave} 波（或无尽轮换波次）`;
      body.appendChild(lockNote);
    }

    const footer = document.createElement('div');
    footer.className = 'codex-card-footer';
    if (unlocked && rec) {
      const killsEl = document.createElement('span');
      killsEl.className = 'codex-stat-badge';
      killsEl.textContent = `累计击破 ${rec.kills} 次`;
      const waveEl = document.createElement('span');
      waveEl.className = 'codex-stat-meta';
      waveEl.textContent =
        rec.firstWave > 0 ? `首遇第 ${rec.firstWave} 波 · 奖励 ◈ ${entry.shardReward}` : `奖励 ◈ ${entry.shardReward}`;
      footer.append(killsEl, waveEl);
    } else {
      const statusEl = document.createElement('span');
      statusEl.className = 'codex-stat-meta';
      statusEl.textContent = '首领档案未解锁';
      footer.appendChild(statusEl);
    }

    card.append(top, body, footer);
    return card;
  }

  private createUpgradeCard(entry: CodexUpgradeEntry): HTMLElement {
    const rec = this.codexState.upgrades[entry.id];
    const unlocked = Boolean(rec?.discovered);

    const card = document.createElement('article');
    card.className = `codex-card codex-card-upgrade${entry.infinite ? ' codex-card-infinite' : ''}${
      unlocked ? ' unlocked' : ' locked'
    }`;
    card.style.setProperty('--codex-accent', entry.accentColor);

    const top = document.createElement('div');
    top.className = 'codex-card-head';

    const glyphBox = document.createElement('div');
    glyphBox.className = 'codex-glyph-box';
    glyphBox.textContent = unlocked ? entry.glyph : '?';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'codex-card-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'codex-card-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'codex-card-name';
    nameEl.textContent = unlocked ? entry.name : '???';

    const lvPill = document.createElement('span');
    lvPill.className = 'codex-pill codex-lv-pill';
    lvPill.textContent = entry.infinite ? '无上限 ∞' : `最高 LV ${entry.maxLevel}`;
    nameRow.append(nameEl, lvPill);

    const badgesRow = document.createElement('div');
    badgesRow.className = 'codex-pill-row';
    const catPill = document.createElement('span');
    catPill.className = `codex-pill codex-track-${entry.track}`;
    catPill.textContent = entry.category;
    const archPill = document.createElement('span');
    archPill.className = 'codex-pill codex-arch-pill';
    archPill.textContent = entry.archetype;
    badgesRow.append(catPill, archPill);

    titleBlock.append(nameRow, badgesRow);
    top.append(glyphBox, titleBlock);

    const body = document.createElement('div');
    body.className = 'codex-card-body';
    if (unlocked) {
      const list = document.createElement('ul');
      list.className = 'codex-effect-list';
      for (const line of entry.effectLines) {
        const li = document.createElement('li');
        appendRichText(li, line);
        list.appendChild(li);
      }
      body.appendChild(list);
    } else {
      const lockNote = document.createElement('div');
      lockNote.className = 'codex-locked-note';
      lockNote.textContent = entry.infinite
        ? '满级构筑后于无限超频协议中出现即可点亮'
        : '首次在局内升级协议中出现或选用后点亮';
      body.appendChild(lockNote);
    }

    const footer = document.createElement('div');
    footer.className = 'codex-card-footer';
    const statEl = document.createElement('span');
    statEl.className = unlocked ? 'codex-stat-badge' : 'codex-stat-meta';
    if (unlocked && rec) {
      statEl.textContent = rec.picks > 0 ? `累计选用 ${rec.picks} 次` : '已在协议中目击';
    } else {
      statEl.textContent = '协议档案未解锁';
    }
    footer.appendChild(statEl);

    card.append(top, body, footer);
    return card;
  }

  private createFusionCard(entry: CodexFusionEntry): HTMLElement {
    const rec = this.codexState.fusions[entry.id];
    const unlocked = Boolean(rec?.discovered);
    const [idA, idB] = entry.requiredPair;
    const discA = unlocked || Boolean(this.codexState.upgrades[idA]?.discovered);
    const discB = unlocked || Boolean(this.codexState.upgrades[idB]?.discovered);

    const card = document.createElement('article');
    card.className = `codex-card codex-card-fusion${unlocked ? ' unlocked' : ' locked'}`;
    card.style.setProperty('--codex-accent', entry.accentColor);

    const top = document.createElement('div');
    top.className = 'codex-card-head';

    const glyphBox = document.createElement('div');
    glyphBox.className = 'codex-glyph-box codex-glyph-fusion';
    glyphBox.textContent = unlocked ? entry.glyph : '✦';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'codex-card-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'codex-card-name-row';
    const nameEl = document.createElement('h3');
    nameEl.className = 'codex-card-name';
    nameEl.textContent = unlocked ? entry.name : '??? · 高阶融合';
    const tagPill = document.createElement('span');
    tagPill.className = 'codex-pill codex-fusion-pill';
    tagPill.textContent = `融合 · ${entry.archetype}`;
    nameRow.append(nameEl, tagPill);

    titleBlock.appendChild(nameRow);
    top.append(glyphBox, titleBlock);

    // Prerequisite skill pair chips (show partial clues if one prerequisite is discovered!)
    const pairRow = document.createElement('div');
    pairRow.className = 'codex-fusion-pair';

    const chipA = document.createElement('span');
    chipA.className = `codex-pair-chip${discA ? ' known' : ' redacted'}`;
    if (discA) {
      chipA.style.setProperty('--pair-c', entry.pairColors[0]);
      chipA.textContent = `${entry.pairGlyphs[0]} ${entry.pairNames[0]}`;
    } else {
      chipA.textContent = '◈ 未知前置技';
    }

    const plusEl = document.createElement('span');
    plusEl.className = 'codex-pair-plus';
    plusEl.textContent = '+';

    const chipB = document.createElement('span');
    chipB.className = `codex-pair-chip${discB ? ' known' : ' redacted'}`;
    if (discB) {
      chipB.style.setProperty('--pair-c', entry.pairColors[1]);
      chipB.textContent = `${entry.pairGlyphs[1]} ${entry.pairNames[1]}`;
    } else {
      chipB.textContent = '◈ 未知前置技';
    }

    pairRow.append(chipA, plusEl, chipB);

    const body = document.createElement('div');
    body.className = 'codex-card-body';

    if (unlocked) {
      const list = document.createElement('ul');
      list.className = 'codex-effect-list';
      for (const line of entry.effectLines) {
        const li = document.createElement('li');
        appendRichText(li, line);
        list.appendChild(li);
      }
      body.appendChild(list);
    } else {
      const lockNote = document.createElement('div');
      lockNote.className = 'codex-locked-note';
      if (discA && discB) {
        lockNote.textContent = `前置线索已集齐（2/2）：同局同时持有「${entry.pairNames[0]}」与「${entry.pairNames[1]}」即可触发融合`;
      } else if (discA || discB) {
        const knownName = discA ? entry.pairNames[0] : entry.pairNames[1];
        lockNote.textContent = `已发现前置线索（1/2）：「${knownName}」可与另一项特技协同进化`;
      } else {
        lockNote.textContent = '首次在实战中同时持有对应双前置特技并触发融合后点亮';
      }
      body.appendChild(lockNote);
    }

    const footer = document.createElement('div');
    footer.className = 'codex-card-footer';
    const statEl = document.createElement('span');
    statEl.className = unlocked ? 'codex-stat-badge' : 'codex-stat-meta';
    if (unlocked && rec) {
      statEl.textContent = rec.picks > 0 ? `累计触发融合 ${rec.picks} 次` : '已在协议中目击';
    } else {
      statEl.textContent = '融合档案未解锁';
    }
    footer.appendChild(statEl);

    card.append(top, pairRow, body, footer);
    return card;
  }
}

export { CodexModal as CodexModalController };
