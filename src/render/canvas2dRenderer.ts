import { RGBA, ThemePalette } from '../config/themes.ts';
import { BULLET_PIERCE, ENEMY_CORE, ENEMY_HEAVY, FLAG_INFECTED } from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { IRenderer } from './renderer.ts';

function rgbaStr(c: RGBA, alphaOverride?: number): string {
  const a = alphaOverride !== undefined ? alphaOverride : c[3];
  return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a.toFixed(3)})`;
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

  render(sim: GameSimulation, theme: ThemePalette, _input: InputState): void {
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

    // Enemies (culled)
    const e = sim.enemies;
    const colNormal = rgbaStr(theme.enemyPrimary, 0.9);
    const colHeavy = rgbaStr(theme.enemyHeavy, 0.95);
    const colInf = rgbaStr(theme.enemyInfected, 1.0);
    const colCore = rgbaStr(theme.coreOuter, 1.0);

    for (let i = 0; i < e.count; i++) {
      const x = e.x[i];
      const y = e.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const sz = e.size[i];
      const half = sz * 0.5;
      const kind = e.kind[i];

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(e.angle[i]);
      if (kind === ENEMY_CORE) {
        ctx.strokeStyle = colCore;
        ctx.lineWidth = 4;
        ctx.strokeRect(-sz * 0.75, -sz * 0.75, sz * 1.5, sz * 1.5);
        ctx.fillStyle = rgbaStr(theme.coreInner, 0.85);
        ctx.fillRect(-sz * 0.4, -sz * 0.4, sz * 0.8, sz * 0.8);
      } else {
        const infected = (e.flags[i] & FLAG_INFECTED) !== 0;
        const col = e.hitFlash[i] > 0.3 ? '#ffffff' : infected ? colInf : kind === ENEMY_HEAVY ? colHeavy : colNormal;
        if (theme.wireframeEnemies && !infected) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-half, -half, sz, sz);
        } else {
          ctx.fillStyle = col;
          ctx.fillRect(-half, -half, sz, sz);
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

    // Player chevron
    const p = sim.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = rgbaStr(theme.playerColor, 1);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  dispose(): void {
    // Nothing to release for Canvas2D
  }
}
