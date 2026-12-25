import { RGBA, ThemePalette } from '../config/themes.ts';
import {
  BULLET_PIERCE,
  ENEMY_CORE,
  ENEMY_FAST,
  ENEMY_HEAVY,
  ENEMY_MITE,
  ENEMY_PULSE,
  ENEMY_SPLITTER,
  FLAG_INFECTED,
} from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { IRenderer } from './renderer.ts';
import { renderVfxCanvas2D } from './vfxRendererExt.ts';

function rgbaStr(c: RGBA, alphaOverride?: number): string {
  const a = alphaOverride !== undefined ? alphaOverride : c[3];
  return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a.toFixed(3)})`;
}

function darkFillStr(c: RGBA, scale: number, alpha: number): string {
  const r = Math.min(255, ((c[0] * scale + 0.015) * 255) | 0);
  const g = Math.min(255, ((c[1] * scale + 0.02) * 255) | 0);
  const b = Math.min(255, ((c[2] * scale + 0.03) * 255) | 0);
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Lightweight Canvas2D fallback renderer when WebGL2 is unavailable.
 */
export class Canvas2DRenderer implements IRenderer {
  readonly backend = 'canvas2d' as const;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cssWidth = 1280;
  private cssHeight = 720;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas2D context unavailable');
    this.ctx = ctx;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    this.dpr = dpr;
    const pxW = Math.max(1, Math.round(this.cssWidth * dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
  }

  render(sim: GameSimulation, theme: ThemePalette, input: InputState): void {
    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    sim.viewHalfW = halfW;
    sim.viewHalfH = halfH;

    const camX = sim.camX + sim.shakeOffsetX;
    const camY = sim.camY + sim.shakeOffsetY;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = theme.css.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(halfW - camX, halfH - camY);

    // Arena ring
    ctx.strokeStyle = rgbaStr(theme.boundaryColor, 0.7);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    const minX = camX - halfW - 60;
    const maxX = camX + halfW + 60;
    const minY = camY - halfH - 60;
    const maxY = camY + halfH + 60;

    // Enemies (culled, layered two-tone vector styling)
    const e = sim.enemies;
    const colNormal = rgbaStr(theme.enemyPrimary, 0.96);
    const fillNormal = darkFillStr(theme.enemyPrimary, theme.wireframeEnemies ? 0.09 : 0.22, 0.88);
    const colFast = rgbaStr(theme.enemySecondary, 0.98);
    const fillFast = darkFillStr(theme.enemySecondary, theme.wireframeEnemies ? 0.09 : 0.22, 0.9);
    const colHeavy = rgbaStr(theme.enemyHeavy, 0.98);
    const fillHeavy = darkFillStr(theme.enemyHeavy, theme.wireframeEnemies ? 0.08 : 0.2, 0.92);
    const colSplitter = rgbaStr(theme.enemySplitter, 0.98);
    const fillSplitter = darkFillStr(theme.enemySplitter, theme.wireframeEnemies ? 0.09 : 0.22, 0.9);
    const colPulse = rgbaStr(theme.enemyPulse, 0.98);
    const fillPulse = darkFillStr(theme.enemyPulse, theme.wireframeEnemies ? 0.08 : 0.2, 0.9);
    const colInf = rgbaStr(theme.enemyInfected, 1.0);
    const fillInf = darkFillStr(theme.enemyInfected, 0.3, 0.92);
    const colCore = rgbaStr(theme.coreOuter, 1.0);

    for (let i = 0; i < e.count; i++) {
      const x = e.x[i];
      const y = e.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const sz = e.size[i];
      const half = sz * 0.5;
      const kind = e.kind[i];
      const hpFrac = Math.max(0.15, Math.min(1, e.hp[i] / e.maxHp[i]));

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(e.angle[i]);
      if (kind === ENEMY_CORE) {
        ctx.fillStyle = darkFillStr(theme.coreOuter, 0.18, 0.92);
        ctx.strokeStyle = colCore;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const hx = Math.cos(a) * sz * 0.84;
          const hy = Math.sin(a) * sz * 0.84;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rgbaStr(theme.coreInner, 0.9);
        const innerSz = sz * 0.44 * (0.45 + 0.55 * hpFrac);
        ctx.fillRect(-innerSz * 0.5, -innerSz * 0.5, innerSz, innerSz);
      } else {
        const infected = (e.flags[i] & FLAG_INFECTED) !== 0;
        const flash = e.hitFlash[i] > 0.3;
        const strokeCol = flash
          ? '#ffffff'
          : infected
            ? colInf
            : kind === ENEMY_HEAVY
              ? colHeavy
              : kind === ENEMY_FAST
                ? colFast
                : kind === ENEMY_SPLITTER || kind === ENEMY_MITE
                  ? colSplitter
                  : kind === ENEMY_PULSE
                    ? colPulse
                    : colNormal;
        const bodyFill = flash
          ? 'rgba(255,255,255,0.65)'
          : infected
            ? fillInf
            : kind === ENEMY_HEAVY
              ? fillHeavy
              : kind === ENEMY_FAST
                ? fillFast
                : kind === ENEMY_SPLITTER || kind === ENEMY_MITE
                  ? fillSplitter
                  : kind === ENEMY_PULSE
                    ? fillPulse
                    : fillNormal;

        ctx.fillStyle = bodyFill;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = kind === ENEMY_HEAVY ? 3.2 : 2.4;

        if (kind === ENEMY_FAST) {
          ctx.beginPath();
          ctx.moveTo(sz * 0.72, 0);
          ctx.lineTo(-sz * 0.62, sz * 0.48);
          ctx.lineTo(-sz * 0.38, 0);
          ctx.lineTo(-sz * 0.62, -sz * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Forward energy chevron
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sz * 0.28, 0);
          ctx.lineTo(-sz * 0.08, sz * 0.2);
          ctx.moveTo(sz * 0.28, 0);
          ctx.lineTo(-sz * 0.08, -sz * 0.2);
          ctx.stroke();
        } else if (kind === ENEMY_HEAVY) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.12;
            const hy = Math.sin(a) * half * 1.12;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Concentric inner hex ring
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 0.62;
            const hy = Math.sin(a) * half * 0.62;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (kind === ENEMY_SPLITTER || kind === ENEMY_MITE) {
          ctx.beginPath();
          ctx.moveTo(half * 1.24, 0);
          ctx.lineTo(0, half * 0.94);
          ctx.lineTo(-half * 1.24, 0);
          ctx.lineTo(0, -half * 0.94);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Split-seam fracture cross
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-half * 0.9, 0);
          ctx.lineTo(half * 0.9, 0);
          ctx.moveTo(0, -half * 0.68);
          ctx.lineTo(0, half * 0.68);
          ctx.stroke();
        } else if (kind === ENEMY_PULSE) {
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.02, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = strokeCol;
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.26, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-half, -half, sz, sz);
          ctx.strokeRect(-half, -half, sz, sz);
          const pip = sz * (0.22 + 0.12 * hpFrac);
          ctx.fillStyle = strokeCol;
          ctx.fillRect(-pip * 0.5, -pip * 0.5, pip, pip);
        }
      }
      ctx.restore();
    }

    // Shockwaves
    const sw = sim.shockwaves;
    for (let i = 0; i < sw.count; i++) {
      const a = (sw.life[i] / sw.maxLife[i]) * sw.a[i];
      ctx.strokeStyle = `rgba(${(sw.r[i] * 255) | 0},${(sw.g[i] * 255) | 0},${(sw.b[i] * 255) | 0},${a.toFixed(2)})`;
      ctx.lineWidth = Math.max(2, sw.thickness[i] * 0.4);
      ctx.beginPath();
      ctx.arc(sw.x[i], sw.y[i], sw.radius[i], 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bullets
    const bl = sim.bullets;
    const colB1 = rgbaStr(theme.bulletPrimary, 1);
    const colB2 = rgbaStr(theme.bulletPierce, 1);
    for (let i = 0; i < bl.count; i++) {
      const x = bl.x[i];
      const y = bl.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(bl.angle[i]);
      ctx.fillStyle = bl.kind[i] === BULLET_PIERCE ? colB2 : colB1;
      ctx.fillRect(-bl.length[i] * 0.5, -bl.width[i] * 0.5, bl.length[i], bl.width[i]);
      ctx.restore();
    }

    // Spinning blades
    const blades = sim.getActiveBladePositions();
    ctx.fillStyle = rgbaStr(theme.bladeColor, 0.95);
    for (let i = 0; i < blades.count; i++) {
      ctx.beginPath();
      ctx.arc(blades.x[i], blades.y[i], 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render all 10 VFX Systems in world space
    renderVfxCanvas2D(ctx, sim.vfx, theme, sim.simTime);

    // Aim guide & mouse reticle
    if (sim.mode === 'playing') {
      const p = sim.player;
      ctx.strokeStyle = rgbaStr(theme.playerGlow, 0.35);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.angle) * 26, p.y + Math.sin(p.angle) * 26);
      ctx.lineTo(p.x + Math.cos(p.angle) * 168, p.y + Math.sin(p.angle) * 168);
      ctx.stroke();
      ctx.setLineDash([]);

      if (input.autoAim) {
        if (sim.autoTargetActive) {
          const r = Math.max(18, sim.autoTargetRadius * 1.25);
          ctx.strokeStyle = rgbaStr(theme.playerTrim, 0.82);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sim.autoTargetX, sim.autoTargetY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (input.useMouseAim) {
        ctx.strokeStyle = rgbaStr(theme.playerGlow, 0.75);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(input.mouseWorldX, input.mouseWorldY, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Enlarged Multi-Layered Player Icebreaker Craft
    const p = sim.player;
    const speedNorm = Math.min(1, Math.hypot(p.vx, p.vy) / 340);
    const plumeLen = 16 + speedNorm * 18 + (p.dashTimer > 0 ? 18 : 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Pulsing invulnerability protective shield ring
    if (p.invulnTimer > 0) {
      const shieldPulse = 0.5 + 0.5 * Math.sin(sim.simTime * 22.0);
      const fadeOut = Math.min(1, p.invulnTimer * 3.2);
      ctx.strokeStyle = `rgba(110, 245, 255, ${(0.72 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 40 + shieldPulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Twin thruster plumes
    ctx.fillStyle = rgbaStr(p.dashTimer > 0 ? theme.playerCore : theme.playerTrim, 0.85);
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-14, sign * 7);
      ctx.lineTo(-14 - plumeLen, sign * 10);
      ctx.lineTo(-14, sign * 13);
      ctx.closePath();
      ctx.fill();
    }

    // Obsidian inner hull + contrasting neon twin-wing trim
    ctx.fillStyle = rgbaStr(theme.playerHull, 0.98);
    ctx.strokeStyle = rgbaStr(theme.playerTrim, 1.0);
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(4, 9);
    ctx.lineTo(-22, 22);
    ctx.lineTo(-26, 20);
    ctx.lineTo(-15, 8);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-15, -8);
    ctx.lineTo(-26, -20);
    ctx.lineTo(-22, -22);
    ctx.lineTo(4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner metallic-white spine chevron
    ctx.fillStyle = rgbaStr(theme.playerColor, 0.95);
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(0, -5.5);
    ctx.closePath();
    ctx.fill();

    // Contrasting central energy core
    ctx.fillStyle = rgbaStr(sim.overdriveActive ? theme.overdriveAura : theme.playerCore, 1.0);
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-3, 6.5);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-3, -6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  dispose(): void {
    // Nothing to release for Canvas2D
  }
}
