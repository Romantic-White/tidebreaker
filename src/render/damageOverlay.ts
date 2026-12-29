import { ThemePalette } from '../config/themes.ts';
import {
  ArenaFeaturePool,
  FEATURE_BEACON,
  FEATURE_DROP_POD,
  FEATURE_STATE_ACTIVE,
  FEATURE_STATE_TELEGRAPH,
  FEATURE_VOID_RIFT,
} from '../sim/arenaFeatures.ts';
import {
  DamageNumberPool,
  DMG_NUM_CRIT,
  DMG_NUM_EXECUTE,
  DMG_NUM_GRAZE,
  DMG_NUM_HEAL,
  DMG_NUM_SHARD,
  DMG_NUM_SHIELD_BREAK,
} from '../sim/damageNumbers.ts';
import { GameSimulation } from '../sim/simulation.ts';

/**
 * Defensive read-only view for Wave 2A shared simulation fields consumed by DamageOverlayRenderer.
 */
export interface DamageOverlaySimView {
  readonly mode: GameSimulation['mode'];
  readonly simTime: number;
  readonly activeCoreIndex: number;
  readonly activeBossDef: GameSimulation['activeBossDef'];
  readonly enemies: GameSimulation['enemies'];
  readonly damageNumbers?: DamageNumberPool | null;
  readonly arenaFeatures?: ArenaFeaturePool | null;
  readonly bossIntroTimer?: number;
  readonly bossIntroX?: number;
  readonly bossIntroY?: number;
}

export interface DamageOverlayFrameParams {
  readonly sim: DamageOverlaySimView;
  readonly theme: ThemePalette;
  readonly camX: number;
  readonly camY: number;
  readonly zoom: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly showDamageNumbers: boolean;
  readonly damageNumbersOverride?: DamageNumberPool | null;
  readonly arenaFeaturesOverride?: ArenaFeaturePool | null;
}

// Pre-cached monospace bold font strings indexed by quantized pixel size (10..34) — zero per-frame string churn
const FONT_MIN_PX = 10;
const FONT_MAX_PX = 34;
const MONO_BOLD_FONTS: readonly string[] = Array.from(
  { length: FONT_MAX_PX - FONT_MIN_PX + 1 },
  (_, idx) =>
    `700 ${FONT_MIN_PX + idx}px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace`,
);

const POINTER_LABEL_FONT =
  "700 10px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";
const POINTER_DIST_FONT =
  "600 10px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";

// Zero-GC scratch buffers for off-screen high-value tactical pointers (up to 8 sorted/prioritized markers)
const MAX_EDGE_POINTERS = 8;
const ptrWorldX = new Float32Array(MAX_EDGE_POINTERS);
const ptrWorldY = new Float32Array(MAX_EDGE_POINTERS);
const ptrDistSq = new Float32Array(MAX_EDGE_POINTERS);
const ptrKind = new Uint8Array(MAX_EDGE_POINTERS); // 0=Boss, 1=DropPod, 2=Beacon, 3=VoidRift, 4=BossIntro
const ptrPriority = new Uint8Array(MAX_EDGE_POINTERS); // higher = more important

function getMonoBoldFont(px: number): string {
  const clamped = px < FONT_MIN_PX ? FONT_MIN_PX : px > FONT_MAX_PX ? FONT_MAX_PX : px | 0;
  return MONO_BOLD_FONTS[clamped - FONT_MIN_PX];
}

// Reusable return style object (zero GC)
const _styleOut = { color: '#ffffff', label: '' };

function fillPointerStyle(kind: number, bossAccent: string, themeAccent: string): void {
  switch (kind) {
    case 0:
      _styleOut.color = bossAccent || '#ff4791';
      _styleOut.label = '首领';
      return;
    case 4:
      _styleOut.color = bossAccent || '#ff6b9d';
      _styleOut.label = '降临';
      return;
    case 1:
      _styleOut.color = '#ffd166';
      _styleOut.label = '补给';
      return;
    case 2:
      _styleOut.color = '#38f2e6';
      _styleOut.label = '信标';
      return;
    case 3:
      _styleOut.color = '#c084fc';
      _styleOut.label = '裂隙';
      return;
    default:
      _styleOut.color = themeAccent;
      _styleOut.label = '目标';
  }
}

function pushEdgeCandidate(
  count: number,
  wx: number,
  wy: number,
  distSq: number,
  kind: number,
  priority: number,
): number {
  if (count < MAX_EDGE_POINTERS) {
    ptrWorldX[count] = wx;
    ptrWorldY[count] = wy;
    ptrDistSq[count] = distSq;
    ptrKind[count] = kind;
    ptrPriority[count] = priority;
    return count + 1;
  }
  // Replace lowest-priority or farthest same-priority slot
  let worstIdx = -1;
  let worstPrio = priority;
  let worstDist = distSq;
  for (let i = 0; i < MAX_EDGE_POINTERS; i++) {
    const p = ptrPriority[i];
    const d = ptrDistSq[i];
    if (p < worstPrio || (p === worstPrio && d > worstDist)) {
      worstPrio = p;
      worstDist = d;
      worstIdx = i;
    }
  }
  if (worstIdx >= 0) {
    ptrWorldX[worstIdx] = wx;
    ptrWorldY[worstIdx] = wy;
    ptrDistSq[worstIdx] = distSq;
    ptrKind[worstIdx] = kind;
    ptrPriority[worstIdx] = priority;
  }
  return count;
}

/**
 * Shared zero-GC 2D rendering routine for world-projected floating combat numbers and
 * off-screen high-value tactical direction pointers.
 *
 * Expects `ctx` to already have DPR transform applied so coordinates are in CSS pixels `(0..cssWidth, 0..cssHeight)`.
 * Returns `true` if anything was drawn during this frame.
 */
export function renderDamageOverlayToContext(
  ctx: CanvasRenderingContext2D,
  params: DamageOverlayFrameParams,
): boolean {
  const { sim, theme, camX, camY, zoom, cssWidth, cssHeight, showDamageNumbers } = params;
  if (sim.mode === 'title') return false;

  const halfW = cssWidth * 0.5;
  const halfH = cssHeight * 0.5;
  let drewAnything = false;

  // 1. Floating World-Space Combat Numbers (zero-GC typed-array traversal)
  const dn = params.damageNumbersOverride !== undefined ? params.damageNumbersOverride : sim.damageNumbers;
  if (showDamageNumbers && dn && dn.count > 0) {
    const count = dn.count;
    const xs = dn.x;
    const ys = dn.y;
    const lifes = dn.life;
    const maxLifes = dn.maxLife;
    const scales = dn.scale;
    const vals = dn.value;
    const kinds = dn.kind;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    for (let i = 0; i < count; i++) {
      const sx = halfW + (xs[i] - camX) * zoom;
      const sy = halfH + (ys[i] - camY) * zoom;
      if (sx < -72 || sx > cssWidth + 72 || sy < -44 || sy > cssHeight + 44) continue;

      const maxL = maxLifes[i];
      const life = lifes[i];
      const frac = maxL > 0.001 ? life / maxL : 0;
      if (frac <= 0.01) continue;

      const age = maxL - life;
      // Crisp elastic pop-in during first 85ms + smooth fade during final 38%
      const pop = age < 0.085 ? 1.26 - (age / 0.085) * 0.26 : 1.0;
      const alpha = frac < 0.38 ? frac / 0.38 : 1.0;

      const kind = kinds[i];
      const val = vals[i];
      const zoomScale = zoom < 0.85 ? 0.85 : zoom > 1.25 ? 1.25 : zoom;
      const fontPx = Math.round(13.5 * scales[i] * pop * zoomScale);

      let fill: string;
      let stroke = 'rgba(5, 10, 22, 0.95)';
      let strokeW = 3.0; // ~1.5px visible outer halo with round stroke before fill
      let text: string;

      switch (kind) {
        case DMG_NUM_CRIT:
          // 暴击: 耀眼琥珀金
          fill = '#ffcf40';
          stroke = 'rgba(26, 12, 2, 0.96)';
          strokeW = 3.5;
          text = `${val}!`;
          break;
        case DMG_NUM_SHIELD_BREAK:
          // 破盾: 电紫
          fill = '#c074ff';
          stroke = 'rgba(16, 4, 30, 0.96)';
          strokeW = 3.6;
          text = val > 0 ? `破盾 ${val}` : '破盾';
          break;
        case DMG_NUM_HEAL:
          // 治疗: 翡翠绿
          fill = '#34eb8b';
          stroke = 'rgba(3, 22, 12, 0.95)';
          text = `+${val}`;
          break;
        case DMG_NUM_GRAZE:
          // 擦弹/吸收: 星青
          fill = '#46f2ff';
          stroke = 'rgba(3, 18, 28, 0.96)';
          strokeW = 3.2;
          text = val > 0 ? `擦弹 +${val}` : '擦弹';
          break;
        case DMG_NUM_EXECUTE:
          // 处决: 炽猩红
          fill = '#ff335c';
          stroke = 'rgba(28, 3, 10, 0.98)';
          strokeW = 4.0;
          text = val > 0 ? `处决 ${val}!` : '处决!';
          break;
        case DMG_NUM_SHARD:
          // 碎屑/潮晶: 柔金
          fill = '#f7d374';
          stroke = 'rgba(22, 14, 3, 0.94)';
          text = `+${val} ◈`;
          break;
        default:
          // 普通伤害: 冰白微蓝
          fill = '#dceeff';
          text = `${val}`;
          break;
      }

      ctx.globalAlpha = alpha > 1 ? 1 : alpha;
      ctx.font = getMonoBoldFont(fontPx);
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, sx, sy);
      ctx.fillStyle = fill;
      ctx.fillText(text, sx, sy);
      drewAnything = true;
    }

    ctx.restore();
  }

  // 2. Off-Screen High-Value Target Tactical Edge Pointers (Boss / Drop Pod / Beacon / Void Rift)
  if (sim.mode === 'playing') {
    let ptrCount = 0;
    const visHalfW = halfW / Math.max(0.1, zoom);
    const visHalfH = halfH / Math.max(0.1, zoom);
    const edgeMarginWorld = 28 / Math.max(0.1, zoom);
    const visMinX = camX - visHalfW + edgeMarginWorld;
    const visMaxX = camX + visHalfW - edgeMarginWorld;
    const visMinY = camY - visHalfH + edgeMarginWorld;
    const visMaxY = camY + visHalfH - edgeMarginWorld;

    // 2a. Active Boss (highest priority = 4)
    const coreIdx = sim.activeCoreIndex;
    if (coreIdx >= 0 && coreIdx < sim.enemies.count) {
      const bx = sim.enemies.x[coreIdx];
      const by = sim.enemies.y[coreIdx];
      if (bx < visMinX || bx > visMaxX || by < visMinY || by > visMaxY) {
        const dx = bx - camX;
        const dy = by - camY;
        ptrCount = pushEdgeCandidate(ptrCount, bx, by, dx * dx + dy * dy, 0, 4);
      }
    } else if (
      sim.bossIntroTimer !== undefined &&
      sim.bossIntroTimer > 0 &&
      sim.bossIntroX !== undefined &&
      sim.bossIntroY !== undefined
    ) {
      const ix = sim.bossIntroX;
      const iy = sim.bossIntroY;
      if (ix < visMinX || ix > visMaxX || iy < visMinY || iy > visMaxY) {
        const dx = ix - camX;
        const dy = iy - camY;
        ptrCount = pushEdgeCandidate(ptrCount, ix, iy, dx * dx + dy * dy, 4, 4);
      }
    }

    // 2b. High-Value Arena Features (Drop Pod = 3, Beacon = 2, Void Rift = 2)
    const features =
      params.arenaFeaturesOverride !== undefined ? params.arenaFeaturesOverride : sim.arenaFeatures;
    if (features && features.count > 0) {
      const fCount = features.count;
      const fxArr = features.x;
      const fyArr = features.y;
      const fKind = features.kind;
      const fState = features.state;

      for (let i = 0; i < fCount; i++) {
        const kind = fKind[i];
        const st = fState[i];
        let pKind = -1;
        let prio = 0;
        if (kind === FEATURE_DROP_POD && (st === FEATURE_STATE_TELEGRAPH || st === FEATURE_STATE_ACTIVE)) {
          pKind = 1;
          prio = 3;
        } else if (kind === FEATURE_BEACON && st === FEATURE_STATE_ACTIVE) {
          pKind = 2;
          prio = 2;
        } else if (kind === FEATURE_VOID_RIFT && st === FEATURE_STATE_ACTIVE) {
          pKind = 3;
          prio = 2;
        } else {
          continue;
        }

        const fx = fxArr[i];
        const fy = fyArr[i];
        if (fx >= visMinX && fx <= visMaxX && fy >= visMinY && fy <= visMaxY) continue;
        const dx = fx - camX;
        const dy = fy - camY;
        ptrCount = pushEdgeCandidate(ptrCount, fx, fy, dx * dx + dy * dy, pKind, prio);
      }
    }

    if (ptrCount > 0) {
      const bossAccent = sim.activeBossDef ? sim.activeBossDef.accentColor : theme.css.danger;
      const themeAccent = theme.css.accent;
      const padX = Math.max(26, Math.min(44, cssWidth * 0.04));
      const padTop = Math.max(76, Math.min(96, cssHeight * 0.12));
      const padBottom = Math.max(76, Math.min(104, cssHeight * 0.13));
      const boxHalfW = Math.max(24, halfW - padX);
      const boxHalfHTop = Math.max(24, halfH - padTop);
      const boxHalfHBot = Math.max(24, halfH - padBottom);
      const pulse = 0.84 + 0.16 * Math.sin(sim.simTime * 6.5);

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < ptrCount; i++) {
        const dx = ptrWorldX[i] - camX;
        const dy = ptrWorldY[i] - camY;
        const dist = Math.sqrt(ptrDistSq[i]);
        if (dist < 1) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const ang = Math.atan2(ny, nx);

        // Project ray onto inset safe viewport rectangle
        const tx = Math.abs(nx) > 0.0001 ? boxHalfW / Math.abs(nx) : 1e6;
        const vertLim = ny < 0 ? boxHalfHTop : boxHalfHBot;
        const ty = Math.abs(ny) > 0.0001 ? vertLim / Math.abs(ny) : 1e6;
        const t = tx < ty ? tx : ty;

        const sx = halfW + nx * t;
        const sy = halfH + ny * t;
        const kind = ptrKind[i];
        fillPointerStyle(kind, bossAccent, themeAccent);

        const isBoss = kind === 0 || kind === 4;
        const triSize = isBoss ? 8.5 : 6.8;

        // Sharp directional chevron triangle pointing outward toward off-screen target
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.globalAlpha = isBoss ? 0.94 * pulse : 0.84;

        ctx.beginPath();
        ctx.moveTo(triSize + 2, 0);
        ctx.lineTo(-triSize * 0.72, triSize * 0.76);
        ctx.lineTo(-triSize * 0.34, 0);
        ctx.lineTo(-triSize * 0.72, -triSize * 0.76);
        ctx.closePath();

        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.92)';
        ctx.stroke();
        ctx.fillStyle = _styleOut.color;
        ctx.fill();

        // Subtle secondary precision tick behind chevron
        ctx.beginPath();
        ctx.moveTo(-triSize * 1.1, -triSize * 0.42);
        ctx.lineTo(-triSize * 0.85, 0);
        ctx.lineTo(-triSize * 1.1, triSize * 0.42);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = _styleOut.color;
        ctx.stroke();
        ctx.restore();

        // Compact distance readout + micro tag pulled cleanly inward along normal
        const labelX = sx - nx * 24;
        const labelY = sy - ny * 22;
        const meters = Math.max(1, Math.round(dist * 0.1));

        ctx.globalAlpha = isBoss ? 0.92 : 0.82;
        ctx.font = POINTER_LABEL_FONT;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.92)';
        ctx.strokeText(_styleOut.label, labelX, labelY - 6);
        ctx.fillStyle = _styleOut.color;
        ctx.fillText(_styleOut.label, labelX, labelY - 6);

        const distText = `${meters}m`;
        ctx.font = POINTER_DIST_FONT;
        ctx.strokeText(distText, labelX, labelY + 6);
        ctx.fillStyle = '#e8f1ff';
        ctx.fillText(distText, labelX, labelY + 6);

        drewAnything = true;
      }

      ctx.restore();
    }
  }

  return drewAnything;
}

/**
 * Lightweight, zero-DOM-churn foreground 2D overlay renderer for floating combat damage numbers
 * and off-screen high-value tactical direction pointers.
 *
 * Mounts a single `pointer-events: none` transparent `<canvas>` directly over `#game-canvas`
 * (z-index 5: above `#game-canvas`, strictly below `#hud` z-index 10 and all modals).
 */
export class DamageOverlayRenderer {
  private readonly canvas: HTMLCanvasElement | null;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly ownsCanvas: boolean;
  private cssWidth = 1280;
  private cssHeight = 720;
  private dpr = 1;
  private showDamageNumbers = true;
  private hadContentLastFrame = false;

  constructor(baseCanvas: HTMLCanvasElement, existingOverlayCanvas?: HTMLCanvasElement | null) {
    if (existingOverlayCanvas) {
      this.canvas = existingOverlayCanvas;
      this.ownsCanvas = false;
      this.ctx = existingOverlayCanvas.getContext('2d');
      return;
    }

    const doc = baseCanvas.ownerDocument;
    const parent = baseCanvas.parentElement;
    if (!doc || !parent) {
      this.canvas = null;
      this.ctx = null;
      this.ownsCanvas = false;
      return;
    }

    const overlay = doc.createElement('canvas');
    overlay.className = 'damage-overlay-canvas';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.width = '100%';
    overlay.style.height = '100%';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '5';
    overlay.style.display = 'block';

    // Insert immediately after #game-canvas so stacking stays below #hud and overlays
    if (baseCanvas.nextSibling) {
      parent.insertBefore(overlay, baseCanvas.nextSibling);
    } else {
      parent.appendChild(overlay);
    }

    this.canvas = overlay;
    this.ownsCanvas = true;
    this.ctx = overlay.getContext('2d');
  }

  get element(): HTMLCanvasElement | null {
    return this.canvas;
  }

  get isAvailable(): boolean {
    return this.canvas !== null && this.ctx !== null;
  }

  setShowDamageNumbers(enabled: boolean): void {
    this.showDamageNumbers = enabled;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    this.dpr = Math.max(1, dpr);
    if (!this.canvas) return;
    const pxW = Math.max(1, Math.round(this.cssWidth * this.dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * this.dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
      this.hadContentLastFrame = false;
    }
  }

  clear(): void {
    if (!this.ctx || !this.canvas) return;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.hadContentLastFrame = false;
  }

  render(
    sim: DamageOverlaySimView,
    theme: ThemePalette,
    camX: number,
    camY: number,
    zoom: number,
    showDamageNumbersOverride?: boolean,
    damageNumbersOverride?: DamageNumberPool | null,
    arenaFeaturesOverride?: ArenaFeaturePool | null,
  ): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    const showDmg =
      showDamageNumbersOverride !== undefined ? showDamageNumbersOverride : this.showDamageNumbers;

    // Fast skip when title screen or nothing active and canvas is already clean
    const dn = damageNumbersOverride !== undefined ? damageNumbersOverride : sim.damageNumbers;
    const af = arenaFeaturesOverride !== undefined ? arenaFeaturesOverride : sim.arenaFeatures;
    const hasBoss =
      (sim.activeCoreIndex >= 0 && sim.activeCoreIndex < sim.enemies.count) ||
      (sim.bossIntroTimer !== undefined && sim.bossIntroTimer > 0);
    const hasPotentialContent =
      sim.mode !== 'title' &&
      ((showDmg && dn != null && dn.count > 0) ||
        (sim.mode === 'playing' && (hasBoss || (af != null && af.count > 0))));

    if (!hasPotentialContent) {
      if (this.hadContentLastFrame) {
        this.clear();
      }
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.hadContentLastFrame = renderDamageOverlayToContext(ctx, {
      sim,
      theme,
      camX,
      camY,
      zoom,
      cssWidth: this.cssWidth,
      cssHeight: this.cssHeight,
      showDamageNumbers: showDmg,
      damageNumbersOverride,
      arenaFeaturesOverride,
    });
  }

  dispose(): void {
    if (this.ownsCanvas && this.canvas && this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
