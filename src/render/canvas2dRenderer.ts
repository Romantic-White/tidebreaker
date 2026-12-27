import { HullId } from '../config/challenges.ts';
import { RGBA, ThemePalette } from '../config/themes.ts';
import { VisualIntensity } from '../storage/records.ts';
import {
  computeEffectiveCameraZoom,
  DEFAULT_VISUAL_SETTINGS,
  sanitizeVisualSettings,
  VISUAL_PRESETS,
  VisualSettings,
} from '../storage/visualSettings.ts';
import {
  BULLET_PIERCE,
  ENEMY_AEGIS_PENTAGON,
  ENEMY_CORE,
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
  ENEMY_STEALTH_KITE,
  ENEMY_TWIN_ORBIT,
  FLAG_INFECTED,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  TETHER_TWIN,
} from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { IRenderer } from './renderer.ts';
import { ELEMENTAL_PALETTES, renderVfxCanvas2D, resolveElementalRippleColor } from './vfxRendererExt.ts';
import {
  RenderableEnemyBullets,
  RenderableTelegraphs,
  RenderExtras,
} from './webglRenderer.ts';

type SimulationWithEnemyCombat = GameSimulation & {
  enemyTelegraphs?: RenderableTelegraphs;
  enemyBullets?: RenderableEnemyBullets;
};

function rgbaStr(c: RGBA, alphaOverride?: number): string {
  const a = alphaOverride !== undefined ? alphaOverride : c[3];
  return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a.toFixed(3)})`;
}

function traceHullSilhouette(ctx: CanvasRenderingContext2D, hullId: HullId, simTime: number): void {
  if (hullId === 'auroraX') {
    // Forward-Swept Twin-Crescent Stealth Scythe (+X forward)
    ctx.beginPath();
    ctx.moveTo(16, 0); // recessed stealth nose cleft
    ctx.lineTo(5, 7);
    ctx.lineTo(10, 15);
    ctx.lineTo(33, 14.5); // razor forward-swept scythe blade tip (past nose!)
    ctx.lineTo(9, 28);
    ctx.lineTo(-10, 30);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-32, 12); // swept rear tail stabilizer
    ctx.lineTo(-29, 2);
    ctx.lineTo(-31, 0);
    ctx.lineTo(-29, -2);
    ctx.lineTo(-32, -12);
    ctx.lineTo(-15, -6);
    ctx.lineTo(-10, -30);
    ctx.lineTo(9, -28);
    ctx.lineTo(33, -14.5);
    ctx.lineTo(10, -15);
    ctx.lineTo(5, -7);
    ctx.closePath();
    return;
  }

  if (hullId === 'heliosV') {
    // Broad Armored Twin-Railgun Catamaran Dreadnought
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(9, 9);
    ctx.lineTo(31, 9); // right railgun inner channel
    ctx.lineTo(35, 12); // right railgun chamfered muzzle
    ctx.lineTo(30, 17);
    ctx.lineTo(11, 17);
    ctx.lineTo(2, 32); // broad hexagonal armored wing shoulder
    ctx.lineTo(-19, 32);
    ctx.lineTo(-30, 22);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-22, 11.5);
    ctx.lineTo(-29, 0);
    ctx.lineTo(-22, -11.5);
    ctx.lineTo(-24, -15);
    ctx.lineTo(-30, -22);
    ctx.lineTo(-19, -32);
    ctx.lineTo(2, -32);
    ctx.lineTo(11, -17);
    ctx.lineTo(30, -17);
    ctx.lineTo(35, -12);
    ctx.lineTo(31, -9);
    ctx.lineTo(9, -9);
    ctx.closePath();
    return;
  }

  if (hullId === 'hyperOmega') {
    // Central faceted star-octahedron + 2 detached levitating crystal wing-fins
    const breath = 1.55 * Math.sin(simTime * 3.8);
    const bx = 0.88 * Math.cos(simTime * 3.8);
    ctx.beginPath();
    // Central star-octahedron
    ctx.moveTo(34, 0);
    ctx.lineTo(4, 14);
    ctx.lineTo(-31, 0);
    ctx.lineTo(4, -14);
    ctx.closePath();
    // Detached bottom floating crystal wing-fin
    ctx.moveTo(20.5 + bx, 23 + breath);
    ctx.lineTo(-2 + bx, 35 + breath);
    ctx.lineTo(-28.5 + bx, 23.5 + breath);
    ctx.lineTo(-1.5 + bx, 18.5 + breath);
    ctx.closePath();
    // Detached top floating crystal wing-fin
    ctx.moveTo(20.5 + bx, -(23 + breath));
    ctx.lineTo(-1.5 + bx, -(18.5 + breath));
    ctx.lineTo(-28.5 + bx, -(23.5 + breath));
    ctx.lineTo(-2 + bx, -(35 + breath));
    ctx.closePath();
    return;
  }

  // PRISM-01 Classic Balanced Delta Needle Dart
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
  private chromaFlash = 0;
  private settings: VisualSettings = { ...DEFAULT_VISUAL_SETTINGS };
  private lastSimTime = 0;

  // Zero-GC 10-slot Space-Time Ripple ring buffer for Canvas2D fallback
  private readonly ripX = new Float32Array(10);
  private readonly ripY = new Float32Array(10);
  private readonly ripMaxR = new Float32Array(10);
  private readonly ripAge = new Float32Array(10);
  private readonly ripMaxAge = new Float32Array(10);
  private readonly ripStrength = new Float32Array(10);
  private readonly ripR = new Float32Array(10);
  private readonly ripG = new Float32Array(10);
  private readonly ripB = new Float32Array(10);
  private readonly ripActive = new Uint8Array(10);
  private ripCursor = 0;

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

  triggerDistortion(worldX: number, worldY: number, radius: number, strength = 0.044): void {
    this.triggerSpaceRipple(worldX, worldY, radius, Math.min(1.2, strength * 16), 0.55);
  }

  triggerSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength = 0.9,
    hue = 0.55,
  ): void {
    if (this.settings.rippleStrength <= 0.001) return;
    const i = this.ripCursor;
    this.ripCursor = (this.ripCursor + 1) % 10;
    const rgb = resolveElementalRippleColor(hue);
    this.ripX[i] = worldX;
    this.ripY[i] = worldY;
    this.ripMaxR[i] = Math.max(90, Math.min(900, maxRadius));
    this.ripAge[i] = 0;
    this.ripMaxAge[i] = Math.max(0.55, Math.min(1.2, 0.45 + maxRadius / 780));
    this.ripStrength[i] = Math.max(0.2, Math.min(1.4, strength));
    this.ripR[i] = rgb[0];
    this.ripG[i] = rgb[1];
    this.ripB[i] = rgb[2];
    this.ripActive[i] = 1;
  }

  /**
   * Lightweight radial edge-flash fallback for chromatic aberration bursts.
   */
  triggerChroma(amount: number): void {
    if (amount > 0) {
      this.chromaFlash = Math.min(0.45, Math.max(this.chromaFlash, amount * 28));
    }
  }

  setVisualIntensity(level: VisualIntensity): void {
    const preset =
      level === 'surge'
        ? VISUAL_PRESETS.spectacle.settings
        : level === 'radiant'
          ? VISUAL_PRESETS.balanced.settings
          : VISUAL_PRESETS.clarity.settings;
    this.settings = { ...preset };
  }

  setVisualSettings(settings: VisualSettings): void {
    this.settings = sanitizeVisualSettings(settings);
  }

  render(sim: GameSimulation, theme: ThemePalette, input: InputState, extras?: RenderExtras): void {
    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    const zoom = computeEffectiveCameraZoom(w, h, this.settings.cameraZoom);
    const halfW = (w * 0.5) / zoom;
    const halfH = (h * 0.5) / zoom;
    sim.viewHalfW = halfW;
    sim.viewHalfH = halfH;

    const camX = sim.camX + sim.shakeOffsetX;
    const camY = sim.camY + sim.shakeOffsetY;
    const dt =
      sim.simTime >= this.lastSimTime
        ? Math.min(0.05, Math.max(0.001, sim.simTime - this.lastSimTime))
        : 1 / 60;
    this.lastSimTime = sim.simTime;
    const s = this.settings;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = theme.css.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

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
        const bossCol = sim.activeBossDef ? sim.activeBossDef.accentColor : colCore;
        const bossShape = sim.activeBossDef ? sim.activeBossDef.visualShape : 'hex_core';
        ctx.fillStyle = darkFillStr(theme.coreOuter, 0.18, 0.92);
        ctx.strokeStyle = bossCol;
        ctx.lineWidth = 4.5;

        if (bossShape === 'prism_serpent' && sim.bossSerpentCount === 9) {
          ctx.restore();
          ctx.save();
          ctx.strokeStyle = bossCol;
          ctx.fillStyle = 'rgba(18, 52, 42, 0.92)';
          ctx.lineWidth = 3.2;
          for (let s = 8; s >= 0; s--) {
            const frac = 1 - s / 9;
            const r = sz * (0.28 + 0.42 * frac);
            ctx.beginPath();
            ctx.arc(sim.bossSerpentX[s], sim.bossSerpentY[s], r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (bossShape === 'twin_seraph') {
          const orb = sz * 0.52;
          ctx.beginPath();
          ctx.moveTo(-orb, 0);
          ctx.lineTo(orb, 0);
          ctx.stroke();
          for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sign * orb + sz * 0.45, 0);
            ctx.lineTo(sign * orb, sz * 0.36);
            ctx.lineTo(sign * orb - sz * 0.45, 0);
            ctx.lineTo(sign * orb, -sz * 0.36);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (bossShape === 'gear_emperor') {
          ctx.beginPath();
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const r = (k & 1) === 0 ? sz * 0.94 : sz * 0.66;
            const gx = Math.cos(a) * r;
            const gy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'void_tesseract') {
          ctx.strokeRect(-sz * 0.78, -sz * 0.78, sz * 1.56, sz * 1.56);
          ctx.rotate(Math.PI * 0.25);
          ctx.strokeStyle = '#7dd3fc';
          ctx.strokeRect(-sz * 0.56, -sz * 0.56, sz * 1.12, sz * 1.12);
        } else if (bossShape === 'cryo_sovereign') {
          ctx.strokeStyle = '#7ef9ff';
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * sz * 0.96, Math.sin(a) * sz * 0.96);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'photon_valkyrie') {
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(sz * 1.05, 0);
          ctx.lineTo(-sz * 0.62, sz * 0.78);
          ctx.lineTo(-sz * 0.32, 0);
          ctx.lineTo(-sz * 0.62, -sz * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'omega_throne') {
          ctx.beginPath();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const ox = Math.cos(a) * sz * 0.98;
            const oy = Math.sin(a) * sz * 0.98;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#38f6ff';
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        } else {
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
        }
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
                  : kind === ENEMY_SNIPER
                    ? 'rgba(245,150,255,0.98)'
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
                  : kind === ENEMY_SNIPER
                    ? 'rgba(54,24,72,0.92)'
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

          // Outer rotating hexagonal energy shield ring around ENEMY_HEAVY
          ctx.save();
          ctx.rotate(-e.angle[i] * 1.65 + sim.simTime * 0.9);
          ctx.strokeStyle = flash
            ? 'rgba(220,252,255,0.92)'
            : `rgba(110,235,255,${(0.32 + 0.45 * hpFrac).toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.44;
            const hy = Math.sin(a) * half * 1.44;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        } else if (kind === ENEMY_SNIPER) {
          ctx.beginPath();
          ctx.moveTo(half * 1.4, 0);
          ctx.lineTo(0, half * 0.78);
          ctx.lineTo(-half * 1.4, 0);
          ctx.lineTo(0, -half * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,190,60,0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.32, 0, Math.PI * 2);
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
        } else if (kind === ENEMY_STEALTH_KITE) {
          ctx.globalAlpha = Math.max(0.24, Math.min(1, e.actionState[i] || 0.28));
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(148,184,255,0.96)';
          ctx.fillStyle = 'rgba(32,46,84,0.88)';
          ctx.beginPath();
          ctx.moveTo(half * 1.45, 0);
          ctx.lineTo(half * 0.2, half * 0.72);
          ctx.lineTo(-half * 1.25, 0);
          ctx.lineTo(half * 0.2, -half * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_AEGIS_PENTAGON) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(98,242,255,0.98)';
          ctx.fillStyle = 'rgba(18,52,66,0.92)';
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            const px = Math.cos(a) * half * 1.12;
            const py = Math.sin(a) * half * 1.12;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_SPIRAL_CROSS) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(255,158,62,0.98)';
          ctx.fillStyle = 'rgba(64,34,14,0.92)';
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(-half * 1.15, 0);
          ctx.lineTo(half * 1.15, 0);
          ctx.moveTo(0, -half * 1.15);
          ctx.lineTo(0, half * 1.15);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_OCTO_HIVE) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(78,245,164,0.98)';
          ctx.fillStyle = 'rgba(16,54,36,0.92)';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            const ox = Math.cos(a) * half * 1.14;
            const oy = Math.sin(a) * half * 1.14;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_SAW_CHARGER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(255,72,92,0.98)';
          ctx.fillStyle = 'rgba(66,18,24,0.92)';
          ctx.beginPath();
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const r = (k & 1) === 0 ? half * 1.24 : half * 0.78;
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_TWIN_ORBIT) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(255,88,210,0.98)';
          ctx.fillStyle = 'rgba(62,18,54,0.92)';
          ctx.beginPath();
          ctx.moveTo(half * 1.28, 0);
          ctx.lineTo(0, half * 0.88);
          ctx.lineTo(-half * 1.28, 0);
          ctx.lineTo(0, -half * 0.88);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_PRISM_MINELAYER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(86,240,250,0.98)';
          ctx.fillStyle = 'rgba(18,52,62,0.92)';
          ctx.beginPath();
          ctx.moveTo(half * 1.3, 0);
          ctx.lineTo(0, half * 1.15);
          ctx.lineTo(-half * 1.1, 0);
          ctx.lineTo(0, -half * 1.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_PHASE_BLINKER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(224,108,255,0.98)';
          ctx.fillStyle = 'rgba(54,22,74,0.92)';
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(92,245,255,0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.32, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === ENEMY_GRAV_ANCHOR) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(255,210,72,0.98)';
          ctx.fillStyle = 'rgba(64,48,14,0.92)';
          ctx.beginPath();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const gx = Math.cos(a) * half * 1.16;
            const gy = Math.sin(a) * half * 1.16;
            if (k === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,210,72,0.28)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 270, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === ENEMY_NOVA_BEACON) {
          const ch = Math.max(0, Math.min(1, e.actionState[i]));
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : 'rgba(255,168,72,0.98)';
          ctx.fillStyle = 'rgba(68,36,14,0.92)';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const r = (k & 1) === 0 ? half * 1.32 : half * 0.48;
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (ch > 0.04) {
            ctx.strokeStyle = `rgba(255,234,96,${(0.35 + ch * 0.6).toFixed(2)})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, half * (1.5 + ch), 0, Math.PI * 2);
            ctx.stroke();
          }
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

    // Enemy Tethers (Aegis Shield Links + Twin Orbit Dangerous Laser Links)
    const tethers = sim.enemyTethers;
    if (tethers.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < tethers.count; i++) {
        const isTwin = tethers.kind[i] === TETHER_TWIN;
        ctx.strokeStyle = isTwin ? 'rgba(255,46,158,0.9)' : 'rgba(108,240,255,0.65)';
        ctx.lineWidth = isTwin ? 4.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(tethers.x1[i], tethers.y1[i]);
        ctx.lineTo(tethers.x2[i], tethers.y2[i]);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwaves (obey vfxOpacity)
    const sw = sim.shockwaves;
    for (let i = 0; i < sw.count; i++) {
      const a = (sw.life[i] / sw.maxLife[i]) * sw.a[i] * s.vfxOpacity;
      ctx.strokeStyle = `rgba(${(sw.r[i] * 255) | 0},${(sw.g[i] * 255) | 0},${(sw.b[i] * 255) | 0},${a.toFixed(2)})`;
      ctx.lineWidth = Math.max(2, sw.thickness[i] * 0.4);
      ctx.beginPath();
      ctx.arc(sw.x[i], sw.y[i], sw.radius[i], 0, Math.PI * 2);
      ctx.stroke();
    }

    // Per-Element 2-Tone Space-Time Ripples (Canvas2D fallback)
    if (s.rippleStrength > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        if (this.ripActive[i] === 0) continue;
        this.ripAge[i] += dt;
        if (this.ripAge[i] >= this.ripMaxAge[i]) {
          this.ripActive[i] = 0;
          continue;
        }
        const prog = this.ripAge[i] / this.ripMaxAge[i];
        const rad = 18 + (this.ripMaxR[i] - 18) * (1 - Math.pow(1 - prog, 2.3));
        const fade = Math.pow(1 - prog, 1.35) * this.ripStrength[i] * s.rippleStrength * s.vfxOpacity;
        const aOuter = Math.min(0.85, fade * 0.72);
        const aInner = Math.min(0.75, fade * 0.56);
        const rr = Math.min(255, (this.ripR[i] * 255) | 0);
        const gg = Math.min(255, (this.ripG[i] * 255) | 0);
        const bb = Math.min(255, (this.ripB[i] * 255) | 0);

        ctx.strokeStyle = `rgba(${rr},${gg},${bb},${aOuter.toFixed(3)})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(this.ripX[i], this.ripY[i], rad + 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,252,246,${aInner.toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(this.ripX[i], this.ripY[i], Math.max(4, rad - 4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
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

    // Spinning blades (Emerald-Mint #2ef2b8)
    const blades = sim.getActiveBladePositions();
    const blP = ELEMENTAL_PALETTES.blade.primary;
    ctx.fillStyle = `rgba(${(blP[0] * 255) | 0},${(blP[1] * 255) | 0},${(blP[2] * 255) | 0},0.95)`;
    for (let i = 0; i < blades.count; i++) {
      ctx.beginPath();
      ctx.arc(blades.x[i], blades.y[i], 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render all VFX Systems + Expanding Photon Wavefronts in world space
    renderVfxCanvas2D(ctx, sim.vfx, theme, sim.simTime, s.vfxOpacity, s.lightWaveStrength);

    // Velocity-stretched light-needle sparks & glowing particles
    const pt = sim.particles;
    if (pt.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s.vfxOpacity;
      ctx.lineCap = 'round';
      for (let i = 0; i < pt.count; i++) {
        const x = pt.x[i];
        const y = pt.y[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;
        const t = pt.life[i] / pt.maxLife[i];
        const alpha = Math.max(0, Math.min(1, t * pt.a[i]));
        const sz = pt.size[i] * (0.45 + 0.55 * t);
        const shape = pt.shape[i];
        const rr = Math.min(255, (pt.r[i] * 255) | 0);
        const gg = Math.min(255, (pt.g[i] * 255) | 0);
        const bb = Math.min(255, (pt.b[i] * 255) | 0);

        if (shape === PARTICLE_SPARK || shape === PARTICLE_SHARD) {
          const vx = pt.vx[i];
          const vy = pt.vy[i];
          const speed = Math.hypot(vx, vy);
          if (speed > 20 || shape === PARTICLE_SPARK) {
            const len = Math.max(sz * 2.4, Math.min(64, sz * 1.8 + speed * 0.08)) * (0.5 + 0.5 * t);
            const dx = speed > 10 ? vx / speed : Math.cos(pt.angle[i]);
            const dy = speed > 10 ? vy / speed : Math.sin(pt.angle[i]);
            const tx = x - dx * len;
            const ty = y - dy * len;
            ctx.strokeStyle = `rgba(${rr},${gg},${bb},${(alpha * 0.85).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.8, sz * 0.62);
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255,252,245,${(alpha * 0.78).toFixed(2)})`;
            ctx.lineWidth = Math.max(1, sz * 0.24);
            ctx.beginPath();
            ctx.moveTo(x - dx * len * 0.65, y - dy * len * 0.65);
            ctx.lineTo(x, y);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(${rr},${gg},${bb},${alpha.toFixed(2)})`;
            ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
          }
        } else if (shape === PARTICLE_GLOW) {
          ctx.fillStyle = `rgba(${rr},${gg},${bb},${(alpha * 0.5).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, sz * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Optional Enemy Warning Lasers & Enemy Sniper Diamond Bolts
    const simCombat = sim as SimulationWithEnemyCombat;
    const telegraphs = extras?.enemyTelegraphs ?? simCombat.enemyTelegraphs ?? null;
    if (telegraphs && telegraphs.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < telegraphs.count; i++) {
        const x1 = telegraphs.x1[i];
        const y1 = telegraphs.y1[i];
        const x2 = telegraphs.x2[i];
        const y2 = telegraphs.y2[i];
        let charge = 0.5;
        if (telegraphs.progress) {
          charge = telegraphs.progress[i];
        } else if (telegraphs.timer && telegraphs.maxTimer && telegraphs.maxTimer[i] > 0.0001) {
          charge = 1 - telegraphs.timer[i] / telegraphs.maxTimer[i];
        } else if (telegraphs.life && telegraphs.maxLife && telegraphs.maxLife[i] > 0.0001) {
          charge = 1 - telegraphs.life[i] / telegraphs.maxLife[i];
        }
        charge = Math.max(0, Math.min(1, charge));
        const isFiring = telegraphs.firing ? telegraphs.firing[i] !== 0 : false;
        const baseW = telegraphs.width ? telegraphs.width[i] : 20;
        const rr = telegraphs.r ? Math.min(255, (telegraphs.r[i] * 255) | 0) : 255;
        const gg = telegraphs.g ? Math.min(255, (telegraphs.g[i] * 255) | 0) : 36;
        const bb = telegraphs.b ? Math.min(255, (telegraphs.b[i] * 255) | 0) : 112;

        if (isFiring) {
          ctx.strokeStyle = `rgba(${rr},${gg},${bb},0.72)`;
          ctx.lineWidth = baseW * 1.45;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,245,252,0.96)';
          ctx.lineWidth = Math.max(2.5, baseW * 0.42);
          ctx.stroke();
        } else {
          const warnW = Math.max(3, baseW * (1.5 - 1.05 * charge));
          ctx.strokeStyle = `rgba(${rr},${gg},${bb},${(0.28 + 0.55 * charge).toFixed(2)})`;
          ctx.lineWidth = warnW;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,235,248,${(0.35 + 0.65 * charge * charge).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.2, 3.0 * charge);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const enemyBullets = extras?.enemyBullets ?? simCombat.enemyBullets ?? null;
    if (enemyBullets && enemyBullets.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < enemyBullets.count; i++) {
        const x = enemyBullets.x[i];
        const y = enemyBullets.y[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;
        const r = enemyBullets.radius ? enemyBullets.radius[i] : enemyBullets.size ? enemyBullets.size[i] * 0.55 : 7.5;
        const spin = (enemyBullets.angle ? enemyBullets.angle[i] : 0) + sim.simTime * 8.5 + i * 1.17;
        const rr = enemyBullets.r ? Math.min(255, (enemyBullets.r[i] * 255) | 0) : 255;
        const gg = enemyBullets.g ? Math.min(255, (enemyBullets.g[i] * 255) | 0) : 72;
        const bb = enemyBullets.b ? Math.min(255, (enemyBullets.b[i] * 255) | 0) : 26;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(spin);
        ctx.fillStyle = `rgba(${rr},${gg},${bb},0.92)`;
        ctx.beginPath();
        ctx.moveTo(r * 1.35, 0);
        ctx.lineTo(0, r * 1.35);
        ctx.lineTo(-r * 1.35, 0);
        ctx.lineTo(0, -r * 1.35);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255,245,215,0.95)';
        ctx.beginPath();
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(0, r * 0.55);
        ctx.lineTo(-r * 0.55, 0);
        ctx.lineTo(0, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Pulsing Stationary Prism Mines
    const mines = sim.prismMines;
    if (mines.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < mines.count; i++) {
        const mx = mines.x[i];
        const my = mines.y[i];
        if (mx < minX || mx > maxX || my < minY || my > maxY) continue;
        const frac = Math.max(0, Math.min(1, mines.fuse[i] / mines.maxFuse[i]));
        const rad = mines.radius[i];
        ctx.strokeStyle = `rgba(255, 86, 160, ${(0.48 + (1 - frac) * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(mx, my, rad * (0.35 + 0.65 * frac), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 110, 195, 0.92)';
        ctx.beginPath();
        ctx.moveTo(mx + rad * 0.55, my);
        ctx.lineTo(mx, my + rad * 0.55);
        ctx.lineTo(mx - rad * 0.55, my);
        ctx.lineTo(mx, my - rad * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Theme-Curated 4-Ghost Afterimages matching the active hull's exact silhouette!
    const hullId = sim.activeHullDef.id;
    if (sim.player.dashTimer > 0 || sim.overdriveActive) {
      const tr = sim.trails;
      const ghostPalettes: readonly RGBA[] = [
        theme.playerTrim,
        theme.playerGlow,
        theme.overdriveAura,
        theme.playerColor,
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      let gCount = 0;
      for (let i = tr.count - 1; i >= 0 && gCount < 4; i--) {
        const alpha = (tr.life[i] / tr.maxLife[i]) * (0.48 - gCount * 0.08) * s.vfxOpacity;
        ctx.save();
        ctx.translate(tr.x[i], tr.y[i]);
        ctx.rotate(tr.angle[i]);
        ctx.strokeStyle = rgbaStr(ghostPalettes[gCount], alpha);
        ctx.lineWidth = 2.4;
        traceHullSilhouette(ctx, hullId, sim.simTime);
        ctx.stroke();
        ctx.restore();
        gCount++;
      }
      ctx.restore();
    }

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

    // Overdrive Prism Star-Gate Halo around ship
    if (sim.overdriveActive && sim.overdriveTimer > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(sim.simTime * 1.35);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, s.vfxOpacity * s.vfxBrightness);
      ctx.strokeStyle = rgbaStr(theme.overdriveAura, 0.72);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * 68;
        const hy = Math.sin(a) * 68;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
        ctx.lineTo(Math.cos(a) * 82, Math.sin(a) * 82);
        ctx.stroke();
      }
      ctx.restore();
    }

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

    // Layer 1: Hull-Specific Propulsion Exhaust Plumes & Charge Coils
    if (hullId === 'auroraX') {
      // Twin angled cyan-violet ion vernier plumes
      ctx.fillStyle = p.dashTimer > 0 ? 'rgba(132,245,255,0.92)' : 'rgba(84,228,255,0.85)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-14, sign * 12);
        ctx.lineTo(-14 - plumeLen * 1.1, sign * 16.5);
        ctx.lineTo(-14, sign * 18);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hullId === 'heliosV') {
      // Heavy triple molten-gold exhaust thrusters + amber railgun charge coils
      ctx.fillStyle = p.dashTimer > 0 ? 'rgba(255,224,102,0.94)' : 'rgba(255,176,56,0.88)';
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(-24 - plumeLen * 1.25, 0);
      ctx.lineTo(-24, 6);
      ctx.closePath();
      ctx.fill();
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-22, sign * 17);
        ctx.lineTo(-22 - plumeLen * 0.9, sign * 20);
        ctx.lineTo(-22, sign * 23);
        ctx.closePath();
        ctx.fill();
      }
      // Pulsing amber charge coils between twin railgun prongs
      ctx.strokeStyle = 'rgba(255,190,62,0.92)';
      ctx.lineWidth = 2.4;
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const cx = 13 + cIdx * 7.5;
        ctx.beginPath();
        ctx.moveTo(cx, -8.5);
        ctx.lineTo(cx, 8.5);
        ctx.stroke();
      }
    } else if (hullId === 'hyperOmega') {
      // Geometric plasma wake + energy tethers linking central core to floating crystal fins
      const breath = 1.55 * Math.sin(sim.simTime * 3.8);
      ctx.fillStyle = 'rgba(196,158,255,0.86)';
      ctx.beginPath();
      ctx.moveTo(-26, -5.5);
      ctx.lineTo(-26 - plumeLen * 1.15, 0);
      ctx.lineTo(-26, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,162,255,0.72)';
      ctx.lineWidth = 2.0;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, sign * 12);
        ctx.lineTo(0, sign * (19.5 + breath));
        ctx.stroke();
      }
    } else {
      // PRISM-01 twin thruster plumes
      ctx.fillStyle = rgbaStr(p.dashTimer > 0 ? theme.playerCore : theme.playerTrim, 0.85);
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-14, sign * 7);
        ctx.lineTo(-14 - plumeLen, sign * 10);
        ctx.lineTo(-14, sign * 13);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Layers 2 & 3: Rich Metallic / Crystalline 3D Gradient Armor + Signature Bevel Trim
    const bodyGrad = ctx.createLinearGradient(-32, -26, 34, 26);
    const trimGrad = ctx.createLinearGradient(-32, -24, 34, 24);
    if (hullId === 'auroraX') {
      bodyGrad.addColorStop(0, '#13122a');
      bodyGrad.addColorStop(0.55, '#241c4a');
      bodyGrad.addColorStop(1, '#182b46');
      trimGrad.addColorStop(0, '#b86bff');
      trimGrad.addColorStop(0.55, '#64c6ff');
      trimGrad.addColorStop(1, '#36f2ff');
    } else if (hullId === 'heliosV') {
      bodyGrad.addColorStop(0, '#1e1613');
      bodyGrad.addColorStop(0.55, '#3a291e');
      bodyGrad.addColorStop(1, '#4c3422');
      trimGrad.addColorStop(0, '#ff8c2b');
      trimGrad.addColorStop(0.55, '#ffcb57');
      trimGrad.addColorStop(1, '#ffe694');
    } else if (hullId === 'hyperOmega') {
      bodyGrad.addColorStop(0, '#171128');
      bodyGrad.addColorStop(0.5, '#2d1a4b');
      bodyGrad.addColorStop(1, '#182c48');
      trimGrad.addColorStop(0, '#ff52d4');
      trimGrad.addColorStop(0.5, '#c486ff');
      trimGrad.addColorStop(1, '#52f0ff');
    } else {
      bodyGrad.addColorStop(0, '#111c2a');
      bodyGrad.addColorStop(0.55, '#1f344c');
      bodyGrad.addColorStop(1, '#26445f');
      trimGrad.addColorStop(0, '#38c8ff');
      trimGrad.addColorStop(0.6, '#52f4ff');
      trimGrad.addColorStop(1, '#dcffff');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = trimGrad;
    ctx.lineWidth = 2.8;
    traceHullSilhouette(ctx, hullId, sim.simTime);
    ctx.fill();
    ctx.stroke();

    // Layer 4: Signature Hull Canopy, Structural Highlights & Glowing Reactor Core
    if (hullId === 'auroraX') {
      // Elongated stealth canopy + cyan-white scythe tip accents + radiant cyan diamond core
      ctx.fillStyle = 'rgba(202,232,255,0.92)';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-2, 4.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-2, -4.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#36f2ff';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-2, 3.8);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-2, -3.8);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'heliosV') {
      // Blazing orange-gold twin railgun rails + forged solar-gold central reactor ring & incandescent white-gold core
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(0, 11.2, 28, 3.4);
      ctx.fillRect(0, -14.6, 28, 3.4);

      ctx.strokeStyle = '#ffcb57';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-5, 0, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(-5, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'hyperOmega') {
      // Rotating crystalline halo ring + opposing cyan/magenta fin cores + blinding pure-white star-core
      ctx.save();
      ctx.rotate(sim.simTime * 1.15);
      ctx.strokeStyle = 'rgba(186,136,255,0.92)';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(1, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(1, 7.5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(1, -7.5);
      ctx.closePath();
      ctx.fill();
    } else {
      // PRISM-01 brushed metallic-white spine chevron + glowing cyan-emerald crystal core
      ctx.fillStyle = '#d8ffff';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(0, 5.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, -5.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#48f8e0';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-3, 6.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-3, -6.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();

    // Note: Zero screen-edge border flash (all optical spectacle renders strictly in-world!)
    if (this.chromaFlash > 0.005) {
      this.chromaFlash *= 0.84;
      if (this.chromaFlash < 0.005) this.chromaFlash = 0;
    }
  }

  dispose(): void {
    // Nothing to release for Canvas2D
  }
}
