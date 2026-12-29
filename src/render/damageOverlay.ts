import { ThemePalette } from '../config/themes.ts';
import {
  ArenaFeaturePool,
  FEATURE_BEACON,
  FEATURE_DROP_POD,
  FEATURE_FLAG_PLAYER_INSIDE,
  FEATURE_REFRACT_PILLAR,
  FEATURE_SLIPSTREAM,
  FEATURE_STATE_ACTIVE,
  FEATURE_STATE_COMPLETED,
  FEATURE_STATE_COOLDOWN,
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
import { ENEMY_CORE, POLARITY_ASTRAL, POLARITY_NONE, POLARITY_SOLAR } from '../sim/pools.ts';
import { GameSimulation } from '../sim/simulation.ts';

/**
 * Defensive read-only view for Wave 2A / V3 shared simulation fields consumed by DamageOverlayRenderer.
 */
export interface DamageOverlaySimView {
  readonly mode: GameSimulation['mode'];
  readonly simTime: number;
  readonly activeCoreIndex: number;
  readonly activeBossDef: GameSimulation['activeBossDef'];
  readonly enemies: GameSimulation['enemies'];
  readonly pickups?: GameSimulation['pickups'] | null;
  readonly player?: GameSimulation['player'] | null;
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

// Compatible with V5 damage number kinds (safe local constants if damageNumbers.ts does not export them yet)
const DMG_NUM_PERFECT_DASH = 7;
const DMG_NUM_STAGGER = 8;

// Pre-cached monospace bold font strings indexed by quantized pixel size (10..34) — zero per-frame string churn
const FONT_MIN_PX = 10;
const FONT_MAX_PX = 34;
const MONO_BOLD_FONTS: readonly string[] = Array.from(
  { length: FONT_MAX_PX - FONT_MIN_PX + 1 },
  (_, idx) =>
    `700 ${FONT_MIN_PX + idx}px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', 'PingFang SC', 'Microsoft YaHei', monospace`,
);
const CALLOUT_BOLD_FONTS: readonly string[] = Array.from(
  { length: FONT_MAX_PX - FONT_MIN_PX + 1 },
  (_, idx) =>
    `800 ${FONT_MIN_PX + idx}px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'JetBrains Mono', system-ui, sans-serif`,
);
const NORMAL_DMG_FONT_SM =
  "600 10.5px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";
const NORMAL_DMG_FONT_MD =
  "600 11.5px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";
const NORMAL_DMG_FONT_LG =
  "600 12.5px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";

// Pre-cached CJK-friendly ultra-slim world-space nameplate fonts (zero per-frame allocations)
const TAG_MAIN_FONT =
  "700 10.5px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const TAG_MEDKIT_FONT =
  "700 10.5px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const TAG_POLARITY_FONT =
  "700 10.5px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const POINTER_LABEL_FONT =
  "700 10px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const POINTER_DIST_FONT =
  "700 9.5px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";

// Pre-cached dynamic percentage / distance strings (zero per-frame string churn)
const BEACON_CAP_LABELS: readonly string[] = Array.from(
  { length: 101 },
  (_, pct) => `▲ 占领 ${pct}%`,
);
const RIFT_HP_LABELS: readonly string[] = Array.from(
  { length: 101 },
  (_, pct) => `✕ 裂隙 ${pct}%`,
);
const DIST_METER_LABELS: readonly string[] = Array.from(
  { length: 501 },
  (_, m) => `${m}m`,
);

// Static ultra-concise Chinese nameplate strings (single-line only, zero subtitles)
const TXT_BEACON_IDLE = '▲ 占领';
const TXT_SLIP_ACTIVE = '» 加速';
const TXT_POD_TELEGRAPH = '▼ 空投';
const TXT_POD_ACTIVE = '★ 开箱';
const TXT_PILLAR_MAIN = '◈ 折射×3';
const TXT_MEDKIT_TAG = '+HP';
const TXT_POL_SOLAR = '[阳·切阴]';
const TXT_POL_ASTRAL = '[阴·切阳]';
const TXT_PERFECT_DASH = '完美闪避!';
const TXT_STAGGER = '核心暴露 +60%!';

// Proximity thresholds (world pixels squared)
const BEACON_NEAR_DIST_SQ = 260 * 260;
const PILLAR_NEAR_DIST_SQ = 340 * 340;
const POLARITY_MIN_SEP_SQ = 140 * 140;

// Lazily measured once per process pill widths for crisp zero-GC layout
const cachedPillWidths = new Float32Array(10);
let pillWidthsMeasured = false;

function ensurePillWidthsMeasured(ctx: CanvasRenderingContext2D): void {
  if (pillWidthsMeasured) return;
  pillWidthsMeasured = true;
  ctx.font = TAG_MAIN_FONT;
  cachedPillWidths[0] = Math.ceil(ctx.measureText(TXT_BEACON_IDLE).width) + 12;
  cachedPillWidths[1] = Math.ceil(ctx.measureText(BEACON_CAP_LABELS[100]).width) + 12;
  cachedPillWidths[2] = Math.ceil(ctx.measureText(TXT_SLIP_ACTIVE).width) + 12;
  cachedPillWidths[3] = Math.ceil(ctx.measureText(TXT_POD_TELEGRAPH).width) + 12;
  cachedPillWidths[4] = Math.ceil(ctx.measureText(TXT_POD_ACTIVE).width) + 12;
  cachedPillWidths[5] = Math.ceil(ctx.measureText(TXT_PILLAR_MAIN).width) + 12;
  cachedPillWidths[6] = Math.ceil(ctx.measureText(RIFT_HP_LABELS[100]).width) + 12;
  ctx.font = TAG_MEDKIT_FONT;
  cachedPillWidths[7] = Math.ceil(ctx.measureText(TXT_MEDKIT_TAG).width) + 10;
  ctx.font = TAG_POLARITY_FONT;
  cachedPillWidths[8] = Math.ceil(ctx.measureText(TXT_POL_SOLAR).width) + 10;
  cachedPillWidths[9] = Math.ceil(ctx.measureText(TXT_POL_ASTRAL).width) + 10;
}

// Zero-GC scratch buffers for off-screen high-value tactical pointers (strictly capped at 4)
const MAX_EDGE_POINTERS = 4;
const ptrWorldX = new Float32Array(MAX_EDGE_POINTERS);
const ptrWorldY = new Float32Array(MAX_EDGE_POINTERS);
const ptrDistSq = new Float32Array(MAX_EDGE_POINTERS);
const ptrKind = new Uint8Array(MAX_EDGE_POINTERS); // 0=Boss, 1=DropPod, 2=Beacon, 3=VoidRift, 4=BossIntro
const ptrPriority = new Uint8Array(MAX_EDGE_POINTERS); // higher = more important

// Zero-GC scratch buffers for in-viewport polarity elite/boss micro-tags (up to 2 closest/highest priority)
const MAX_POLARITY_TAGS = 2;
const polScreenX = new Float32Array(MAX_POLARITY_TAGS);
const polScreenY = new Float32Array(MAX_POLARITY_TAGS);
const polLabelY = new Float32Array(MAX_POLARITY_TAGS);
const polDistSq = new Float32Array(MAX_POLARITY_TAGS);
const polKind = new Uint8Array(MAX_POLARITY_TAGS); // 1=SOLAR, 2=ASTRAL
const polPriority = new Uint8Array(MAX_POLARITY_TAGS); // 2=Boss, 1=Elite

// Zero-GC scratch buffers for floating combat number prioritization & hard 28-entry cap
const MAX_VISIBLE_DMG_NUMS = 28;
const dmgSelIdx = new Int32Array(MAX_VISIBLE_DMG_NUMS);
const dmgSelScore = new Float32Array(MAX_VISIBLE_DMG_NUMS);
const dmgSelSx = new Float32Array(MAX_VISIBLE_DMG_NUMS);
const dmgSelSy = new Float32Array(MAX_VISIBLE_DMG_NUMS);
const dmgSelPrio = new Uint8Array(MAX_VISIBLE_DMG_NUMS);
const dmgSelKeep = new Uint8Array(MAX_VISIBLE_DMG_NUMS);

function getMonoBoldFont(px: number): string {
  const clamped = px < FONT_MIN_PX ? FONT_MIN_PX : px > FONT_MAX_PX ? FONT_MAX_PX : px | 0;
  return MONO_BOLD_FONTS[clamped - FONT_MIN_PX];
}

function getCalloutBoldFont(px: number): string {
  const clamped = px < FONT_MIN_PX ? FONT_MIN_PX : px > FONT_MAX_PX ? FONT_MAX_PX : px | 0;
  return CALLOUT_BOLD_FONTS[clamped - FONT_MIN_PX];
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = r > h * 0.5 ? h * 0.5 : r;
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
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
      _styleOut.label = '首领降临';
      return;
    case 1:
      _styleOut.color = '#ffd166';
      _styleOut.label = '补给';
      return;
    case 2:
      _styleOut.color = '#34f5b8';
      _styleOut.label = '信标';
      return;
    case 3:
      _styleOut.color = '#ff4d88';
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

function pushPolarityCandidate(
  count: number,
  sx: number,
  sy: number,
  labelY: number,
  distSq: number,
  kind: number,
  priority: number,
): number {
  if (count < MAX_POLARITY_TAGS) {
    polScreenX[count] = sx;
    polScreenY[count] = sy;
    polLabelY[count] = labelY;
    polDistSq[count] = distSq;
    polKind[count] = kind;
    polPriority[count] = priority;
    return count + 1;
  }
  let worstIdx = -1;
  let worstPrio = priority;
  let worstDist = distSq;
  for (let i = 0; i < MAX_POLARITY_TAGS; i++) {
    const p = polPriority[i];
    const d = polDistSq[i];
    if (p < worstPrio || (p === worstPrio && d > worstDist)) {
      worstPrio = p;
      worstDist = d;
      worstIdx = i;
    }
  }
  if (worstIdx >= 0) {
    polScreenX[worstIdx] = sx;
    polScreenY[worstIdx] = sy;
    polLabelY[worstIdx] = labelY;
    polDistSq[worstIdx] = distSq;
    polKind[worstIdx] = kind;
    polPriority[worstIdx] = priority;
  }
  return count;
}

/**
 * Shared zero-GC 2D rendering routine for:
 * - World-space ultra-slim single-line micro-nameplates (5 Arena Feature types, Low-HP Medkit, Polarity Elites/Boss)
 * - Prioritized, decluttered world-projected floating combat numbers (hard cap 28)
 * - Strict HUD-safe off-screen high-value tactical direction pointers (hard cap 4)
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

  // Strict vertical safe clipping band — 0% overlap with top wave/boss HUD or bottom skill/hull/stats HUD
  const topSafeY = sim.activeBossDef ? 136 : 92;
  const botSafeY = cssHeight - 166;
  const hasSafeBand = botSafeY > topSafeY + 20;

  const player = sim.player;
  const playerX = player ? player.x : camX;
  const playerY = player ? player.y : camY;

  const features =
    params.arenaFeaturesOverride !== undefined ? params.arenaFeaturesOverride : sim.arenaFeatures;
  let drewAnything = false;

  // ==================== 1. World-Space Ultra-Slim Single-Line Micro-Nameplates (Playing Only) ====================
  if (sim.mode === 'playing' && hasSafeBand) {
    ensurePillWidthsMeasured(ctx);

    // 1a. 5 Arena Feature Landmarks in Safe Viewport Band (17px single-line micro-badges, zero subtitles)
    if (features && features.count > 0) {
      const fCount = features.count;
      const fxArr = features.x;
      const fyArr = features.y;
      const frad = features.radius;
      const fhp = features.hp;
      const fmaxHp = features.maxHp;
      const fprog = features.progress;
      const ftimer = features.timer;
      const fmaxTimer = features.maxTimer;
      const fkind = features.kind;
      const fstate = features.state;
      const fflags = features.flags;

      const pillH = 17;
      const halfPillH = pillH * 0.5;

      ctx.save();
      ctx.font = TAG_MAIN_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      for (let i = 0; i < fCount; i++) {
        const st = fstate[i];
        if (st === FEATURE_STATE_COMPLETED) continue;

        const wx = fxArr[i];
        const wy = fyArr[i];
        const sx = halfW + (wx - camX) * zoom;
        const sy = halfH + (wy - camY) * zoom;
        const radPx = frad[i] * zoom;
        if (
          sx + radPx < -24 ||
          sx - radPx > cssWidth + 24 ||
          sy + radPx < topSafeY - 40 ||
          sy - radPx > botSafeY + 40
        ) {
          continue;
        }

        const kind = fkind[i];
        let mainText = '';
        let pillW = 64;
        let bgFill = 'rgba(6, 26, 32, 0.78)';
        let borderCol = '#34f5b8';
        let borderW = 1.1;
        let textCol = '#ecfff9';
        let barFrac = -1;
        let barColor = '#4ade80';
        let alpha = 0.78;
        let anchorLift = Math.max(24, radPx * 0.72) + 10;

        if (kind === FEATURE_BEACON) {
          const inside = (fflags[i] & FEATURE_FLAG_PLAYER_INSIDE) !== 0;
          const prog = fprog[i] < 0 ? 0 : fprog[i] > 1 ? 1 : fprog[i];
          const dxP = wx - playerX;
          const dyP = wy - playerY;
          const nearOrActive = inside || prog > 0.01 || dxP * dxP + dyP * dyP <= BEACON_NEAR_DIST_SQ;
          anchorLift = Math.max(28, Math.min(64, radPx * 0.54)) + 8;

          if (nearOrActive) {
            const pct = (prog * 100 + 0.5) | 0;
            mainText = BEACON_CAP_LABELS[pct > 100 ? 100 : pct];
            pillW = cachedPillWidths[1];
            bgFill = 'rgba(5, 52, 34, 0.86)';
            borderCol = '#4ade80';
            borderW = 1.4;
            textCol = '#ecfff5';
            barFrac = prog;
            barColor = '#4ade80';
            alpha = inside ? 0.9 : 0.84;
          } else {
            mainText = TXT_BEACON_IDLE;
            pillW = cachedPillWidths[0];
            bgFill = 'rgba(4, 32, 38, 0.78)';
            borderCol = '#2cf2c2';
            borderW = 1.1;
            textCol = '#e6fff9';
            alpha = 0.78;
          }
        } else if (kind === FEATURE_SLIPSTREAM) {
          // Cooldown state relies purely on ring charge visual — zero text clutter
          if (st === FEATURE_STATE_COOLDOWN) continue;
          anchorLift = Math.max(22, radPx * 0.7) + 9;
          mainText = TXT_SLIP_ACTIVE;
          pillW = cachedPillWidths[2];
          bgFill = 'rgba(5, 32, 36, 0.78)';
          borderCol = '#38f8cc';
          borderW = 1.1;
          textCol = '#fef08a';
          alpha = 0.78;
        } else if (kind === FEATURE_DROP_POD) {
          anchorLift = Math.max(24, radPx * 0.82) + 9;
          if (st === FEATURE_STATE_TELEGRAPH) {
            const prog = fprog[i] < 0 ? 0 : fprog[i] > 1 ? 1 : fprog[i];
            mainText = TXT_POD_TELEGRAPH;
            pillW = cachedPillWidths[3];
            bgFill = 'rgba(46, 28, 4, 0.82)';
            borderCol = '#ffd166';
            borderW = 1.2;
            textCol = '#ffe999';
            barFrac = prog;
            barColor = '#ffd166';
            alpha = 0.72 + 0.14 * Math.sin(sim.simTime * 14.0);
          } else if (st === FEATURE_STATE_ACTIVE) {
            mainText = TXT_POD_ACTIVE;
            pillW = cachedPillWidths[4];
            bgFill = 'rgba(48, 30, 4, 0.84)';
            borderCol = '#ffd166';
            borderW = 1.3;
            textCol = '#fff4c2';
            alpha = 0.84;
          } else {
            continue;
          }
        } else if (kind === FEATURE_REFRACT_PILLAR) {
          const dxP = wx - playerX;
          const dyP = wy - playerY;
          if (dxP * dxP + dyP * dyP > PILLAR_NEAR_DIST_SQ) continue;
          anchorLift = Math.max(20, radPx * 0.9) + 8;
          mainText = TXT_PILLAR_MAIN;
          pillW = cachedPillWidths[5];
          bgFill = 'rgba(8, 24, 42, 0.74)';
          borderCol = '#7dd3fc';
          borderW = 1.0;
          textCol = '#e0f2fe';
          alpha = 0.74;
        } else if (kind === FEATURE_VOID_RIFT) {
          anchorLift = Math.max(26, radPx * 0.9) + 10;
          const hpFrac =
            fmaxHp[i] > 0.001
              ? Math.max(0, Math.min(1, fhp[i] / fmaxHp[i]))
              : Math.max(0, Math.min(1, ftimer[i] / Math.max(0.01, fmaxTimer[i])));
          const pct = (hpFrac * 100 + 0.5) | 0;
          mainText = RIFT_HP_LABELS[pct > 100 ? 100 : pct];
          pillW = cachedPillWidths[6];
          bgFill = 'rgba(48, 6, 24, 0.86)';
          borderCol = '#ff3366';
          borderW = 1.4;
          textCol = '#ffe4ee';
          barFrac = hpFrac;
          barColor = '#ff3366';
          alpha = 0.86;
        } else {
          continue;
        }

        const halfPillW = pillW * 0.5;
        if (sx < -halfPillW || sx > cssWidth + halfPillW) continue;

        // Strictly clip to [topSafeY, botSafeY]: never draw over HUD (off-screen arrows handle targets outside)
        const labelY = sy - anchorLift;
        const ry = labelY - halfPillH;
        if (ry < topSafeY || ry + pillH > botSafeY) continue;

        let labelX = sx;
        if (labelX < halfPillW + 10) labelX = halfPillW + 10;
        else if (labelX > cssWidth - halfPillW - 10) labelX = cssWidth - halfPillW - 10;
        const rx = labelX - halfPillW;

        ctx.globalAlpha = alpha;
        traceRoundedRect(ctx, rx, ry, pillW, pillH, 4);
        ctx.fillStyle = bgFill;
        ctx.fill();
        ctx.lineWidth = borderW;
        ctx.strokeStyle = borderCol;
        ctx.stroke();

        // Single-line compact label + optional 2px bottom progress/HP bar inside 17px pill
        const textY = barFrac >= 0 ? ry + 7.5 : labelY + 0.5;
        ctx.fillStyle = textCol;
        ctx.fillText(mainText, labelX, textY);

        if (barFrac >= 0) {
          const barPad = 5;
          const barW = pillW - barPad * 2;
          const barX = rx + barPad;
          const barY = ry + pillH - 3;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.fillRect(barX, barY, barW, 2);
          if (barFrac > 0.005) {
            ctx.fillStyle = barColor;
            ctx.fillRect(barX, barY, barW * barFrac, 2);
          }
        }

        drewAnything = true;
      }

      ctx.restore();
    }

    // 1b. Ground Medkit Pickups (pickup.kind === 2) — ONLY show 1 closest "+HP" micro-tag when HP < 55%
    const pickups = sim.pickups;
    if (pickups && pickups.count > 0 && player && player.maxHp > 0 && player.hp < player.maxHp * 0.55) {
      const pkCount = pickups.count;
      const pkX = pickups.x;
      const pkY = pickups.y;
      const pkKind = pickups.kind;
      const pillH = 17;
      const halfPillH = pillH * 0.5;
      const lift = Math.max(16, 15 * zoom) + 9;

      let bestSx = 0;
      let bestTagY = 0;
      let bestDistSq = 1e18;
      let foundMedkit = false;

      for (let i = 0; i < pkCount; i++) {
        if (pkKind[i] !== 2) continue;
        const wx = pkX[i];
        const wy = pkY[i];
        const sx = halfW + (wx - camX) * zoom;
        const sy = halfH + (wy - camY) * zoom;
        if (sx < 24 || sx > cssWidth - 24) continue;
        const tagY = sy - lift;
        const ry = tagY - halfPillH;
        if (ry < topSafeY || ry + pillH + 4 > botSafeY) continue;

        const dx = wx - playerX;
        const dy = wy - playerY;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestSx = sx;
          bestTagY = tagY;
          foundMedkit = true;
        }
      }

      if (foundMedkit) {
        const pillW = cachedPillWidths[7];
        const halfPillW = pillW * 0.5;
        const rx = bestSx - halfPillW;
        const ry = bestTagY - halfPillH;
        const pulse = 0.8 + 0.14 * Math.sin(sim.simTime * 8.0);

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = TAG_MEDKIT_FONT;
        ctx.globalAlpha = pulse;

        traceRoundedRect(ctx, rx, ry, pillW, pillH, 4);
        ctx.fillStyle = 'rgba(3, 44, 24, 0.86)';
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = '#34f599';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(bestSx - 3.5, ry + pillH);
        ctx.lineTo(bestSx, ry + pillH + 3.5);
        ctx.lineTo(bestSx + 3.5, ry + pillH);
        ctx.closePath();
        ctx.fillStyle = '#34f599';
        ctx.fill();

        ctx.fillStyle = '#eafff3';
        ctx.fillText(TXT_MEDKIT_TAG, bestSx, bestTagY + 0.5);
        ctx.restore();
        drewAnything = true;
      }
    }

    // 1c. Polarity Elites & Boss Micro-Tags (max 2, ultra-compact [阳·切阴]/[阴·切阳], >=140px separation)
    const enemies = sim.enemies;
    if (enemies.count > 0 && enemies.polarity) {
      let polCount = 0;
      const eCount = enemies.count;
      const ex = enemies.x;
      const ey = enemies.y;
      const esz = enemies.size;
      const ekind = enemies.kind;
      const eElite = enemies.isElite;
      const ePol = enemies.polarity;
      const pillH = 17;
      const halfPillH = pillH * 0.5;

      for (let i = 0; i < eCount; i++) {
        const pol = ePol[i];
        if (pol === POLARITY_NONE) continue;
        const isBoss = ekind[i] === ENEMY_CORE;
        if (!isBoss && eElite[i] === 0) continue;

        const wx = ex[i];
        const wy = ey[i];
        const sx = halfW + (wx - camX) * zoom;
        const sy = halfH + (wy - camY) * zoom;
        if (sx < 32 || sx > cssWidth - 32) continue;

        const offY = Math.max(20, esz[i] * (isBoss ? 1.12 : 0.8) * zoom) + 12;
        const ly = sy - offY;
        const ry = ly - halfPillH;
        if (ry < topSafeY || ry + pillH > botSafeY) continue;

        const dx = wx - playerX;
        const dy = wy - playerY;
        polCount = pushPolarityCandidate(polCount, sx, sy, ly, dx * dx + dy * dy, pol, isBoss ? 2 : 1);
      }

      if (polCount > 0) {
        // Ensure highest-priority (Boss) renders first so it wins the 140px anti-overlap check
        if (
          polCount === 2 &&
          (polPriority[1] > polPriority[0] ||
            (polPriority[1] === polPriority[0] && polDistSq[1] < polDistSq[0]))
        ) {
          const tx = polScreenX[0];
          const ty = polScreenY[0];
          const tly = polLabelY[0];
          const td = polDistSq[0];
          const tk = polKind[0];
          const tp = polPriority[0];
          polScreenX[0] = polScreenX[1];
          polScreenY[0] = polScreenY[1];
          polLabelY[0] = polLabelY[1];
          polDistSq[0] = polDistSq[1];
          polKind[0] = polKind[1];
          polPriority[0] = polPriority[1];
          polScreenX[1] = tx;
          polScreenY[1] = ty;
          polLabelY[1] = tly;
          polDistSq[1] = td;
          polKind[1] = tk;
          polPriority[1] = tp;
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = TAG_POLARITY_FONT;

        let prevLx = -1e6;
        let prevLy = -1e6;

        for (let i = 0; i < polCount; i++) {
          const isSolar = polKind[i] === POLARITY_SOLAR;
          const isAstral = polKind[i] === POLARITY_ASTRAL;
          if (!isSolar && !isAstral) continue;

          const text = isSolar ? TXT_POL_SOLAR : TXT_POL_ASTRAL;
          const pillW = isSolar ? cachedPillWidths[8] : cachedPillWidths[9];
          const halfPillW = pillW * 0.5;

          let lx = polScreenX[i];
          if (lx < halfPillW + 10) lx = halfPillW + 10;
          else if (lx > cssWidth - halfPillW - 10) lx = cssWidth - halfPillW - 10;
          const ly = polLabelY[i];

          if (i > 0) {
            const ddx = lx - prevLx;
            const ddy = ly - prevLy;
            if (ddx * ddx + ddy * ddy < POLARITY_MIN_SEP_SQ) continue;
          }

          const rx = lx - halfPillW;
          const ry = ly - halfPillH;

          ctx.globalAlpha = 0.84;
          traceRoundedRect(ctx, rx, ry, pillW, pillH, 4);
          ctx.fillStyle = isSolar ? 'rgba(44, 20, 4, 0.84)' : 'rgba(4, 24, 44, 0.84)';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = isSolar ? '#ffbe28' : '#28e8ff';
          ctx.stroke();

          ctx.fillStyle = isSolar ? '#ffe794' : '#bdf9ff';
          ctx.fillText(text, lx, ly + 0.5);

          prevLx = lx;
          prevLy = ly;
          drewAnything = true;
        }
        ctx.restore();
      }
    }
  }

  // ==================== 2. Floating World-Space Combat Numbers (zero-GC prioritized top-28 throttle) ====================
  const dn = params.damageNumbersOverride !== undefined ? params.damageNumbersOverride : sim.damageNumbers;
  if (showDamageNumbers && hasSafeBand && dn && dn.count > 0) {
    const count = dn.count;
    const xs = dn.x;
    const ys = dn.y;
    const lifes = dn.life;
    const maxLifes = dn.maxLife;
    const scales = dn.scale;
    const vals = dn.value;
    const kinds = dn.kind;

    const dmgMinY = topSafeY + 6;
    const dmgMaxY = botSafeY - 6;

    // Pass 1: Collect up to MAX_VISIBLE_DMG_NUMS (28) highest-priority, freshest entries inside the safe rect
    let selCount = 0;
    let worstSlot = 0;
    let worstScore = 1e18;

    for (let i = 0; i < count; i++) {
      const maxL = maxLifes[i];
      const life = lifes[i];
      const frac = maxL > 0.001 ? life / maxL : 0;
      if (frac <= 0.01) continue;

      const sx = halfW + (xs[i] - camX) * zoom;
      const sy = halfH + (ys[i] - camY) * zoom;
      if (sx < 22 || sx > cssWidth - 22 || sy < dmgMinY || sy > dmgMaxY) continue;

      const kind = kinds[i];
      const val = vals[i];
      let prio: number;
      switch (kind) {
        case DMG_NUM_STAGGER:
        case DMG_NUM_PERFECT_DASH:
          prio = 5;
          break;
        case DMG_NUM_SHIELD_BREAK:
          prio = 4;
          break;
        case DMG_NUM_EXECUTE:
          prio = val >= 60 ? 4 : 2;
          break;
        case DMG_NUM_CRIT:
          prio = 3;
          break;
        case DMG_NUM_HEAL:
          prio = 3;
          break;
        case DMG_NUM_GRAZE:
        case DMG_NUM_SHARD:
          prio = 2;
          break;
        default:
          prio = 1;
          break;
      }

      const valBoost = val > 0 ? (val > 2000 ? 60 : val * 0.03) : 0;
      const score = prio * 1000 + frac * 140 + valBoost;

      if (selCount < MAX_VISIBLE_DMG_NUMS) {
        dmgSelIdx[selCount] = i;
        dmgSelScore[selCount] = score;
        dmgSelSx[selCount] = sx;
        dmgSelSy[selCount] = sy;
        dmgSelPrio[selCount] = prio;
        if (score < worstScore) {
          worstScore = score;
          worstSlot = selCount;
        }
        selCount++;
      } else if (score > worstScore) {
        dmgSelIdx[worstSlot] = i;
        dmgSelScore[worstSlot] = score;
        dmgSelSx[worstSlot] = sx;
        dmgSelSy[worstSlot] = sy;
        dmgSelPrio[worstSlot] = prio;
        // Recompute new minimum slot among the 28 kept entries
        let minS = dmgSelScore[0];
        let minIdx = 0;
        for (let k = 1; k < MAX_VISIBLE_DMG_NUMS; k++) {
          if (dmgSelScore[k] < minS) {
            minS = dmgSelScore[k];
            minIdx = k;
          }
        }
        worstScore = minS;
        worstSlot = minIdx;
      }
    }

    if (selCount > 0) {
      // Insertion sort descending by score (selCount <= 28, zero GC)
      for (let i = 1; i < selCount; i++) {
        const idx = dmgSelIdx[i];
        const sc = dmgSelScore[i];
        const sx = dmgSelSx[i];
        const sy = dmgSelSy[i];
        const pr = dmgSelPrio[i];
        let j = i - 1;
        while (j >= 0 && dmgSelScore[j] < sc) {
          dmgSelIdx[j + 1] = dmgSelIdx[j];
          dmgSelScore[j + 1] = dmgSelScore[j];
          dmgSelSx[j + 1] = dmgSelSx[j];
          dmgSelSy[j + 1] = dmgSelSy[j];
          dmgSelPrio[j + 1] = dmgSelPrio[j];
          j--;
        }
        dmgSelIdx[j + 1] = idx;
        dmgSelScore[j + 1] = sc;
        dmgSelSx[j + 1] = sx;
        dmgSelSy[j + 1] = sy;
        dmgSelPrio[j + 1] = pr;
      }

      // Pass 2: Spatial anti-pileup filter (keeps hero callouts & shield breaks always; prevents stacked text heaps)
      for (let i = 0; i < selCount; i++) {
        const pr = dmgSelPrio[i];
        if (pr >= 4) {
          dmgSelKeep[i] = 1;
          continue;
        }
        const sx = dmgSelSx[i];
        const sy = dmgSelSy[i];
        const minSepSq = pr === 1 ? 22 * 22 : pr === 2 ? 30 * 30 : 24 * 24;
        let overlapped = false;
        for (let j = 0; j < i; j++) {
          if (dmgSelKeep[j] === 0) continue;
          const ddx = sx - dmgSelSx[j];
          const ddy = sy - dmgSelSy[j];
          if (ddx * ddx + ddy * ddy < minSepSq) {
            overlapped = true;
            break;
          }
        }
        dmgSelKeep[i] = overlapped ? 0 : 1;
      }

      // Pass 3: Render lowest-priority first -> highest-priority hero callouts/crits cleanly on top
      const zoomScale = zoom < 0.85 ? 0.85 : zoom > 1.22 ? 1.22 : zoom;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      for (let s = selCount - 1; s >= 0; s--) {
        if (dmgSelKeep[s] === 0) continue;

        const i = dmgSelIdx[s];
        const sx = dmgSelSx[s];
        let sy = dmgSelSy[s];

        const maxL = maxLifes[i];
        const life = lifes[i];
        const frac = maxL > 0.001 ? life / maxL : 0;
        const age = maxL - life;
        const alpha = frac < 0.36 ? frac / 0.36 : 1.0;

        const kind = kinds[i];
        const val = vals[i];

        let fill: string;
        let stroke = 'rgba(5, 10, 22, 0.94)';
        let strokeW = 2.8;
        let text: string;
        let fontStr: string;
        let finalAlpha = alpha > 1 ? 1 : alpha;

        if (kind === DMG_NUM_PERFECT_DASH) {
          // 完美闪避: 亮青金大字 + 弹性缩放上浮
          const pop =
            age < 0.075
              ? 0.78 + (age / 0.075) * 0.62
              : age < 0.165
                ? 1.4 - ((age - 0.075) / 0.09) * 0.32
                : 1.08;
          sy -= age * 14;
          const px = Math.round(17.5 * (scales[i] > 1 ? scales[i] : 1) * pop * zoomScale);
          fill = '#7cfbe8';
          stroke = 'rgba(8, 28, 34, 0.96)';
          strokeW = 3.8;
          text = TXT_PERFECT_DASH;
          fontStr = getCalloutBoldFont(px);
        } else if (kind === DMG_NUM_STAGGER) {
          // 核心暴露: 炽金大字 + 弹性缩放上浮
          const pop =
            age < 0.08
              ? 0.76 + (age / 0.08) * 0.68
              : age < 0.175
                ? 1.44 - ((age - 0.08) / 0.095) * 0.34
                : 1.1;
          sy -= age * 16;
          const px = Math.round(18.5 * (scales[i] > 1 ? scales[i] : 1) * pop * zoomScale);
          fill = '#ffe047';
          stroke = 'rgba(42, 14, 2, 0.98)';
          strokeW = 4.2;
          text = TXT_STAGGER;
          fontStr = getCalloutBoldFont(px);
        } else {
          const pop = age < 0.08 ? 1.22 - (age / 0.08) * 0.22 : 1.0;

          switch (kind) {
            case DMG_NUM_CRIT: {
              // 暴击: 耀眼琥珀金
              const px = Math.round(13.8 * scales[i] * pop * zoomScale);
              fill = '#ffcf40';
              stroke = 'rgba(26, 12, 2, 0.96)';
              strokeW = 3.4;
              text = `${val}!`;
              fontStr = getMonoBoldFont(px);
              break;
            }
            case DMG_NUM_SHIELD_BREAK: {
              // 破盾: 电紫
              const px = Math.round(14.5 * scales[i] * pop * zoomScale);
              fill = '#c074ff';
              stroke = 'rgba(16, 4, 30, 0.96)';
              strokeW = 3.5;
              text = val > 0 ? `破盾 ${val}` : '破盾';
              fontStr = getMonoBoldFont(px);
              break;
            }
            case DMG_NUM_HEAL: {
              // 治疗: 翡翠绿
              const px = Math.round(12.5 * scales[i] * pop * zoomScale);
              fill = '#34eb8b';
              stroke = 'rgba(3, 22, 12, 0.94)';
              strokeW = 2.8;
              text = `+${val}`;
              fontStr = getMonoBoldFont(px);
              break;
            }
            case DMG_NUM_GRAZE: {
              // 擦弹/吸收: 星青
              const px = Math.round(12.0 * scales[i] * pop * zoomScale);
              fill = '#46f2ff';
              stroke = 'rgba(3, 18, 28, 0.94)';
              strokeW = 2.8;
              text = val > 0 ? `擦弹 +${val}` : '擦弹';
              fontStr = getMonoBoldFont(px);
              finalAlpha *= 0.88;
              break;
            }
            case DMG_NUM_EXECUTE: {
              // 处决: 高伤醒目炽猩红，低伤收敛字号防止堆叠
              const cappedScale = val >= 60 ? Math.min(1.36, scales[i]) : Math.min(1.06, scales[i]);
              const px = Math.round(13.5 * cappedScale * pop * zoomScale);
              fill = val >= 60 ? '#ff335c' : '#ff5e7e';
              stroke = 'rgba(28, 3, 10, 0.96)';
              strokeW = val >= 60 ? 3.6 : 3.0;
              text = val > 0 ? `处决 ${val}!` : '处决!';
              fontStr = getMonoBoldFont(px);
              if (val < 60) finalAlpha *= 0.86;
              break;
            }
            case DMG_NUM_SHARD: {
              // 碎屑/潮晶: 柔金
              const px = Math.round(11.8 * scales[i] * pop * zoomScale);
              fill = '#f7d374';
              stroke = 'rgba(22, 14, 3, 0.92)';
              strokeW = 2.6;
              text = `+${val} ◈`;
              fontStr = getMonoBoldFont(px);
              finalAlpha *= 0.84;
              break;
            }
            default: {
              // 普通伤害: 精巧 11.5px 低透明度 0.72，把视觉焦距让给暴击/破盾/处决/大招
              const rawPx = 11.5 * Math.min(1.12, scales[i]) * zoomScale;
              fontStr =
                rawPx < 11.0
                  ? NORMAL_DMG_FONT_SM
                  : rawPx > 12.1
                    ? NORMAL_DMG_FONT_LG
                    : NORMAL_DMG_FONT_MD;
              fill = '#dceeff';
              stroke = 'rgba(5, 10, 22, 0.85)';
              strokeW = 2.2;
              text = `${val}`;
              finalAlpha *= 0.72;
              break;
            }
          }
        }

        // Re-check shifted sy for hero callouts so upward float never breaches topSafeY
        if (sy < dmgMinY) continue;

        ctx.globalAlpha = finalAlpha;
        ctx.font = fontStr;
        ctx.lineWidth = strokeW;
        ctx.strokeStyle = stroke;
        ctx.strokeText(text, sx, sy);
        ctx.fillStyle = fill;
        ctx.fillText(text, sx, sy);
        drewAnything = true;
      }

      ctx.restore();
    }
  }

  // ==================== 3. Off-Screen High-Value Target Tactical Edge Pointers (max 4, HUD-safe) ====================
  if (sim.mode === 'playing') {
    let ptrCount = 0;
    const invZoom = 1 / Math.max(0.1, zoom);
    const visMinX = camX + (28 - halfW) * invZoom;
    const visMaxX = camX + (cssWidth - 28 - halfW) * invZoom;
    const visMinY = camY + (topSafeY - halfH) * invZoom;
    const visMaxY = camY + (botSafeY - halfH) * invZoom;

    // 3a. Active Boss (highest priority = 4)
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

    // 3b. High-Value Arena Features (Drop Pod = 3, Void Rift = 2, Beacon = 2)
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
        } else if (kind === FEATURE_VOID_RIFT && st === FEATURE_STATE_ACTIVE) {
          pKind = 3;
          prio = 2;
        } else if (kind === FEATURE_BEACON && st === FEATURE_STATE_ACTIVE) {
          pKind = 2;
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

    const padTop = sim.activeBossDef ? 140 : 96;
    const padBottom = Math.max(168, cssHeight * 0.21);

    if (ptrCount > 0 && cssHeight - padBottom > padTop + 28) {
      const bossAccent = sim.activeBossDef ? sim.activeBossDef.accentColor : theme.css.danger;
      const themeAccent = theme.css.accent;
      const padX = Math.max(24, Math.min(40, cssWidth * 0.036));
      const boxHalfW = Math.max(24, halfW - padX);
      const boxHalfHTop = Math.max(16, halfH - padTop);
      const boxHalfHBot = Math.max(16, halfH - padBottom);
      const minLabelY = padTop + 13;
      const maxLabelY = cssHeight - padBottom - 13;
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

        // Project ray onto HUD-safe inset viewport rectangle
        const tx = Math.abs(nx) > 0.0001 ? boxHalfW / Math.abs(nx) : 1e6;
        const vertLim = ny < 0 ? boxHalfHTop : boxHalfHBot;
        const ty = Math.abs(ny) > 0.0001 ? vertLim / Math.abs(ny) : 1e6;
        const t = tx < ty ? tx : ty;

        const sx = halfW + nx * t;
        const sy = halfH + ny * t;
        const kind = ptrKind[i];
        fillPointerStyle(kind, bossAccent, themeAccent);

        const isBoss = kind === 0 || kind === 4;
        const triSize = isBoss ? 8.0 : 6.4;

        // Sharp directional chevron triangle pointing outward toward off-screen target
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.globalAlpha = isBoss ? 0.94 * pulse : 0.84;

        ctx.beginPath();
        ctx.moveTo(triSize + 1.8, 0);
        ctx.lineTo(-triSize * 0.72, triSize * 0.74);
        ctx.lineTo(-triSize * 0.34, 0);
        ctx.lineTo(-triSize * 0.72, -triSize * 0.74);
        ctx.closePath();

        ctx.lineWidth = 2.2;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.92)';
        ctx.stroke();
        ctx.fillStyle = _styleOut.color;
        ctx.fill();
        ctx.restore();

        // Compact label + distance pulled cleanly inward along normal, strictly clamped inside safe band
        let labelX = sx - nx * 32;
        let labelY = sy - ny * 24;
        if (labelX < 34) labelX = 34;
        else if (labelX > cssWidth - 34) labelX = cssWidth - 34;
        if (labelY < minLabelY) labelY = minLabelY;
        else if (labelY > maxLabelY) labelY = maxLabelY;

        const meters = Math.max(1, Math.round(dist * 0.1));
        const distText = meters <= 500 ? DIST_METER_LABELS[meters] : `${meters}m`;

        const tagW = kind === 4 ? 52 : 42;
        ctx.globalAlpha = isBoss ? 0.9 : 0.8;
        traceRoundedRect(ctx, labelX - tagW * 0.5, labelY - 11.5, tagW, 23, 4);
        ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = _styleOut.color;
        ctx.stroke();

        ctx.font = POINTER_LABEL_FONT;
        ctx.fillStyle = _styleOut.color;
        ctx.fillText(_styleOut.label, labelX, labelY - 4.5);

        ctx.font = POINTER_DIST_FONT;
        ctx.fillStyle = '#e8f1ff';
        ctx.fillText(distText, labelX, labelY + 6.5);

        drewAnything = true;
      }

      ctx.restore();
    }
  }

  return drewAnything;
}

/**
 * Lightweight, zero-DOM-churn foreground 2D overlay renderer for world-space interaction nameplates,
 * floating combat damage numbers, and off-screen high-value tactical direction pointers.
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
    const hasPickups =
      sim.pickups != null &&
      sim.pickups.count > 0 &&
      sim.player != null &&
      sim.player.maxHp > 0 &&
      sim.player.hp < sim.player.maxHp * 0.55;
    const hasEnemies = sim.enemies.count > 0;
    const hasPotentialContent =
      sim.mode !== 'title' &&
      ((showDmg && dn != null && dn.count > 0) ||
        (sim.mode === 'playing' &&
          (hasBoss || (af != null && af.count > 0) || hasPickups || hasEnemies)));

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
