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

// Pre-cached monospace bold font strings indexed by quantized pixel size (10..34) — zero per-frame string churn
const FONT_MIN_PX = 10;
const FONT_MAX_PX = 34;
const MONO_BOLD_FONTS: readonly string[] = Array.from(
  { length: FONT_MAX_PX - FONT_MIN_PX + 1 },
  (_, idx) =>
    `700 ${FONT_MIN_PX + idx}px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace`,
);

// Pre-cached CJK-friendly world-space nameplate fonts (zero per-frame allocations)
const TAG_MAIN_FONT =
  "700 12px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const TAG_SUB_FONT =
  "600 10px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const TAG_MEDKIT_FONT =
  "700 11px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const TAG_POLARITY_FONT =
  "700 10.5px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const POINTER_LABEL_FONT =
  "700 10.5px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
const POINTER_DIST_FONT =
  "700 10px 'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', 'Consolas', monospace";

// Pre-cached dynamic percentage / countdown / distance strings (zero per-frame string churn)
const BEACON_CAP_LABELS: readonly string[] = Array.from(
  { length: 101 },
  (_, pct) => `▲ 占领中 ${pct}%`,
);
const RIFT_HP_LABELS: readonly string[] = Array.from(
  { length: 101 },
  (_, pct) => `✕ 击毁封口 ${pct}%`,
);
const SLIP_CD_LABELS: readonly string[] = Array.from(
  { length: 16 },
  (_, sec) => `充能 ${sec < 1 ? 1 : sec}s`,
);
const DIST_METER_LABELS: readonly string[] = Array.from(
  { length: 501 },
  (_, m) => `${m}m`,
);

// Static Chinese nameplate strings
const TXT_BEACON_IDLE = '▲ 站入圈内占领';
const TXT_BEACON_SUB = '清屏冲击 + 星尘碎屑';
const TXT_SLIP_ACTIVE = '» 穿过加速';
const TXT_SLIP_SUB = '重置冲刺·狂暴';
const TXT_POD_TELEGRAPH = '▼ 补给舱即将着陆';
const TXT_POD_ACTIVE = '★ 靠近或打爆开箱';
const TXT_POD_SUB = '回血 + 星尘碎屑';
const TXT_PILLAR_MAIN = '◈ 射击折射×3';
const TXT_PILLAR_SUB = '可挡敌弹';
const TXT_RIFT_SUB = '阻止刷怪·掉潮晶';
const TXT_MEDKIT_TAG = '+HP 维修核';
const TXT_POL_SOLAR = '[阳极·按Q切阴破盾]';
const TXT_POL_ASTRAL = '[阴极·按Q切阳破盾]';

// Lazily measured once per process pill widths for crisp zero-GC layout
const cachedPillWidths = new Float32Array(12);
let pillWidthsMeasured = false;

function ensurePillWidthsMeasured(ctx: CanvasRenderingContext2D): void {
  if (pillWidthsMeasured) return;
  pillWidthsMeasured = true;
  ctx.font = TAG_MAIN_FONT;
  cachedPillWidths[0] = Math.ceil(ctx.measureText(TXT_BEACON_IDLE).width) + 16;
  cachedPillWidths[1] = Math.ceil(ctx.measureText(BEACON_CAP_LABELS[100]).width) + 16;
  cachedPillWidths[2] = Math.ceil(ctx.measureText(TXT_SLIP_ACTIVE).width) + 16;
  cachedPillWidths[3] = Math.ceil(ctx.measureText(SLIP_CD_LABELS[10]).width) + 14;
  cachedPillWidths[4] = Math.ceil(ctx.measureText(TXT_POD_TELEGRAPH).width) + 16;
  cachedPillWidths[5] = Math.ceil(ctx.measureText(TXT_POD_ACTIVE).width) + 16;
  cachedPillWidths[6] = Math.ceil(ctx.measureText(TXT_PILLAR_MAIN).width) + 16;
  cachedPillWidths[7] = Math.ceil(ctx.measureText(RIFT_HP_LABELS[100]).width) + 16;
  ctx.font = TAG_MEDKIT_FONT;
  cachedPillWidths[8] = Math.ceil(ctx.measureText(TXT_MEDKIT_TAG).width) + 12;
  ctx.font = TAG_POLARITY_FONT;
  cachedPillWidths[9] = Math.ceil(ctx.measureText(TXT_POL_SOLAR).width) + 12;
  cachedPillWidths[10] = Math.ceil(ctx.measureText(TXT_POL_ASTRAL).width) + 12;
}

// Zero-GC scratch buffers for off-screen high-value tactical pointers (up to 8 sorted/prioritized markers)
const MAX_EDGE_POINTERS = 8;
const ptrWorldX = new Float32Array(MAX_EDGE_POINTERS);
const ptrWorldY = new Float32Array(MAX_EDGE_POINTERS);
const ptrDistSq = new Float32Array(MAX_EDGE_POINTERS);
const ptrKind = new Uint8Array(MAX_EDGE_POINTERS); // 0=Boss, 1=DropPod, 2=Beacon, 3=VoidRift, 4=BossIntro
const ptrPriority = new Uint8Array(MAX_EDGE_POINTERS); // higher = more important

// Zero-GC scratch buffers for in-viewport medkit tags (up to 3 closest, decluttered)
const MAX_MEDKIT_TAGS = 3;
const medScreenX = new Float32Array(MAX_MEDKIT_TAGS);
const medScreenY = new Float32Array(MAX_MEDKIT_TAGS);
const medDistSq = new Float32Array(MAX_MEDKIT_TAGS);

// Zero-GC scratch buffers for in-viewport polarity elite/boss micro-tags (up to 2 closest/highest priority)
const MAX_POLARITY_TAGS = 2;
const polScreenX = new Float32Array(MAX_POLARITY_TAGS);
const polScreenY = new Float32Array(MAX_POLARITY_TAGS);
const polOffsetY = new Float32Array(MAX_POLARITY_TAGS);
const polDistSq = new Float32Array(MAX_POLARITY_TAGS);
const polKind = new Uint8Array(MAX_POLARITY_TAGS); // 1=SOLAR, 2=ASTRAL
const polPriority = new Uint8Array(MAX_POLARITY_TAGS); // 2=Boss, 1=Elite

function getMonoBoldFont(px: number): string {
  const clamped = px < FONT_MIN_PX ? FONT_MIN_PX : px > FONT_MAX_PX ? FONT_MAX_PX : px | 0;
  return MONO_BOLD_FONTS[clamped - FONT_MIN_PX];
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
      _styleOut.label = '首领·降临';
      return;
    case 1:
      _styleOut.color = '#ffd166';
      _styleOut.label = '补给·开箱';
      return;
    case 2:
      _styleOut.color = '#34f5b8';
      _styleOut.label = '信标·去占';
      return;
    case 3:
      _styleOut.color = '#ff4d88';
      _styleOut.label = '裂隙·去打';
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

function pushMedkitCandidate(
  count: number,
  sx: number,
  sy: number,
  distSq: number,
): number {
  if (count < MAX_MEDKIT_TAGS) {
    medScreenX[count] = sx;
    medScreenY[count] = sy;
    medDistSq[count] = distSq;
    return count + 1;
  }
  let worstIdx = -1;
  let worstDist = distSq;
  for (let i = 0; i < MAX_MEDKIT_TAGS; i++) {
    if (medDistSq[i] > worstDist) {
      worstDist = medDistSq[i];
      worstIdx = i;
    }
  }
  if (worstIdx >= 0) {
    medScreenX[worstIdx] = sx;
    medScreenY[worstIdx] = sy;
    medDistSq[worstIdx] = distSq;
  }
  return count;
}

function pushPolarityCandidate(
  count: number,
  sx: number,
  sy: number,
  offsetY: number,
  distSq: number,
  kind: number,
  priority: number,
): number {
  if (count < MAX_POLARITY_TAGS) {
    polScreenX[count] = sx;
    polScreenY[count] = sy;
    polOffsetY[count] = offsetY;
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
    polOffsetY[worstIdx] = offsetY;
    polDistSq[worstIdx] = distSq;
    polKind[worstIdx] = kind;
    polPriority[worstIdx] = priority;
  }
  return count;
}

/**
 * Shared zero-GC 2D rendering routine for:
 * - World-space plain-Chinese interaction nameplates (5 Arena Feature types, Medkits, Polarity Elites/Boss)
 * - World-projected floating combat numbers
 * - Off-screen high-value tactical direction pointers with action verbs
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
  const features =
    params.arenaFeaturesOverride !== undefined ? params.arenaFeaturesOverride : sim.arenaFeatures;
  let drewAnything = false;

  // ==================== 1. World-Space Plain-Chinese Interactive Nameplates (Playing Only) ====================
  if (sim.mode === 'playing') {
    ensurePillWidthsMeasured(ctx);

    // 1a. 5 Arena Feature Landmarks in Viewport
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
      const faux = features.auxTimer;
      const fkind = features.kind;
      const fstate = features.state;
      const fflags = features.flags;

      ctx.save();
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
        if (sx + radPx < -32 || sx - radPx > cssWidth + 32 || sy + radPx < -32 || sy - radPx > cssHeight + 32) {
          continue;
        }

        const kind = fkind[i];
        let mainText = '';
        let subText = '';
        let pillW = 104;
        let bgFill = 'rgba(6, 28, 32, 0.88)';
        let borderCol = '#34f5b8';
        let borderW = 1.5;
        let textCol = '#ffffff';
        let subCol = '#a7f3d0';
        let barFrac = -1;
        let barColor = '#4ade80';
        let alpha = 0.96;
        let anchorLift = Math.max(28, radPx * 0.72) + 14;

        if (kind === FEATURE_BEACON) {
          const inside = (fflags[i] & FEATURE_FLAG_PLAYER_INSIDE) !== 0;
          const prog = fprog[i] < 0 ? 0 : fprog[i] > 1 ? 1 : fprog[i];
          const pct = (prog * 100 + 0.5) | 0;
          // Anchor cleanly right above the beacon pylon inside the upper half of the capture circle
          anchorLift = Math.max(34, Math.min(72, radPx * 0.56)) + 12;
          subText = TXT_BEACON_SUB;
          if (inside) {
            mainText = BEACON_CAP_LABELS[pct > 100 ? 100 : pct];
            pillW = cachedPillWidths[1];
            bgFill = 'rgba(5, 58, 36, 0.94)';
            borderCol = '#4ade80';
            borderW = 2.0;
            textCol = '#ecfff5';
            subCol = '#86efac';
            barFrac = prog;
            barColor = '#4ade80';
          } else {
            mainText = TXT_BEACON_IDLE;
            pillW = cachedPillWidths[0];
            bgFill = 'rgba(4, 38, 42, 0.88)';
            borderCol = '#2cf2c2';
            borderW = 1.6;
            textCol = '#ffffff';
            subCol = '#99f6e4';
            if (prog > 0.01) {
              barFrac = prog;
              barColor = '#2cf2c2';
            }
          }
        } else if (kind === FEATURE_SLIPSTREAM) {
          anchorLift = Math.max(26, radPx * 0.72) + 14;
          if (st === FEATURE_STATE_COOLDOWN) {
            const sec = Math.ceil(faux[i]);
            const secIdx = sec < 1 ? 1 : sec > 15 ? 15 : sec;
            mainText = SLIP_CD_LABELS[secIdx];
            pillW = cachedPillWidths[3];
            bgFill = 'rgba(14, 20, 28, 0.74)';
            borderCol = 'rgba(148, 163, 184, 0.55)';
            borderW = 1.2;
            textCol = '#cbd5e1';
            alpha = 0.78;
          } else {
            mainText = TXT_SLIP_ACTIVE;
            subText = TXT_SLIP_SUB;
            pillW = cachedPillWidths[2];
            bgFill = 'rgba(5, 36, 38, 0.88)';
            borderCol = '#38f8cc';
            borderW = 1.6;
            textCol = '#fef08a';
            subCol = '#a7f3d0';
          }
        } else if (kind === FEATURE_DROP_POD) {
          anchorLift = Math.max(28, radPx * 0.84) + 14;
          if (st === FEATURE_STATE_TELEGRAPH) {
            const prog = fprog[i] < 0 ? 0 : fprog[i] > 1 ? 1 : fprog[i];
            const flashPulse = 0.78 + 0.22 * Math.sin(sim.simTime * 16.0);
            mainText = TXT_POD_TELEGRAPH;
            pillW = cachedPillWidths[4];
            bgFill = 'rgba(48, 30, 4, 0.92)';
            borderCol = '#ffd166';
            borderW = 1.8;
            textCol = '#ffe999';
            barFrac = prog;
            barColor = '#ffd166';
            alpha = flashPulse;
          } else if (st === FEATURE_STATE_ACTIVE) {
            mainText = TXT_POD_ACTIVE;
            subText = TXT_POD_SUB;
            pillW = cachedPillWidths[5];
            bgFill = 'rgba(52, 32, 4, 0.93)';
            borderCol = '#ffd166';
            borderW = 1.9;
            textCol = '#fff4c2';
            subCol = '#fde68a';
          } else {
            continue;
          }
        } else if (kind === FEATURE_REFRACT_PILLAR) {
          anchorLift = Math.max(24, radPx * 0.96) + 12;
          mainText = TXT_PILLAR_MAIN;
          subText = TXT_PILLAR_SUB;
          pillW = cachedPillWidths[6];
          bgFill = 'rgba(8, 28, 48, 0.84)';
          borderCol = '#7dd3fc';
          borderW = 1.4;
          textCol = '#e0f2fe';
          subCol = '#bae6fd';
          alpha = 0.9;
        } else if (kind === FEATURE_VOID_RIFT) {
          anchorLift = Math.max(30, radPx * 0.96) + 16;
          const hpFrac =
            fmaxHp[i] > 0.001
              ? Math.max(0, Math.min(1, fhp[i] / fmaxHp[i]))
              : Math.max(0, Math.min(1, ftimer[i] / Math.max(0.01, fmaxTimer[i])));
          const pct = (hpFrac * 100 + 0.5) | 0;
          mainText = RIFT_HP_LABELS[pct > 100 ? 100 : pct];
          subText = TXT_RIFT_SUB;
          pillW = cachedPillWidths[7];
          bgFill = 'rgba(52, 6, 28, 0.94)';
          borderCol = '#ff3366';
          borderW = 1.9;
          textCol = '#ffe4ee';
          subCol = '#fda4af';
          barFrac = hpFrac;
          barColor = '#ff3366';
        } else {
          continue;
        }

        const pillH = barFrac >= 0 ? 27 : 21;
        const halfPillW = pillW * 0.5;
        let labelX = sx;
        if (labelX < halfPillW + 10) labelX = halfPillW + 10;
        else if (labelX > cssWidth - halfPillW - 10) labelX = cssWidth - halfPillW - 10;

        let labelY = sy - anchorLift;
        if (labelY < 58) {
          // Flip gently below landmark if near top HUD edge
          labelY = Math.min(cssHeight - 46, sy + Math.max(28, radPx * 0.72) + 18);
        }

        const rx = labelX - halfPillW;
        const ry = labelY - pillH * 0.5;

        ctx.globalAlpha = alpha;
        traceRoundedRect(ctx, rx, ry, pillW, pillH, 5);
        ctx.fillStyle = bgFill;
        ctx.fill();
        ctx.lineWidth = borderW;
        ctx.strokeStyle = borderCol;
        ctx.stroke();

        // Main Chinese action label
        const textY = barFrac >= 0 ? ry + 10.5 : labelY + 0.5;
        ctx.font = TAG_MAIN_FONT;
        ctx.fillStyle = textCol;
        ctx.fillText(mainText, labelX, textY);

        // Optional compact physical progress / HP bar inside bottom of pill
        if (barFrac >= 0) {
          const barPad = 7;
          const barW = pillW - barPad * 2;
          const barX = rx + barPad;
          const barY = ry + 19.5;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.fillRect(barX, barY, barW, 4);
          if (barFrac > 0.005) {
            ctx.fillStyle = barColor;
            ctx.fillRect(barX, barY, barW * barFrac, 4);
          }
        }

        // Crisp tiny sub-caption underneath pill
        if (subText.length > 0) {
          const subY = ry + pillH + 8.5;
          ctx.font = TAG_SUB_FONT;
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(4, 8, 16, 0.94)';
          ctx.strokeText(subText, labelX, subY);
          ctx.fillStyle = subCol;
          ctx.fillText(subText, labelX, subY);
        }

        drewAnything = true;
      }

      ctx.restore();
    }

    // 1b. Ground Medkit Pickups (pickup.kind === 2) — up to 6 closest in viewport
    const pickups = sim.pickups;
    if (pickups && pickups.count > 0) {
      let medCount = 0;
      const pkCount = pickups.count;
      const pkX = pickups.x;
      const pkY = pickups.y;
      const pkKind = pickups.kind;
      for (let i = 0; i < pkCount; i++) {
        if (pkKind[i] !== 2) continue;
        const wx = pkX[i];
        const wy = pkY[i];
        const sx = halfW + (wx - camX) * zoom;
        const sy = halfH + (wy - camY) * zoom;
        if (sx < 24 || sx > cssWidth - 24 || sy < 52 || sy > cssHeight - 28) continue;
        const dx = wx - camX;
        const dy = wy - camY;
        medCount = pushMedkitCandidate(medCount, sx, sy, dx * dx + dy * dy);
      }

      if (medCount > 0) {
        const pillW = cachedPillWidths[8];
        const halfPillW = pillW * 0.5;
        const pillH = 18;
        const pulse = 0.88 + 0.12 * Math.sin(sim.simTime * 8.0);
        const lift = Math.max(18, 16 * zoom) + 10;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = TAG_MEDKIT_FONT;

        for (let i = 0; i < medCount; i++) {
          const sx = medScreenX[i];
          const sy = medScreenY[i];
          if (sy > cssHeight - 120) continue;
          let crowded = false;
          for (let j = 0; j < i; j++) {
            const ddx = sx - medScreenX[j];
            const ddy = sy - medScreenY[j];
            if (ddx * ddx + ddy * ddy < 68 * 68) {
              crowded = true;
              break;
            }
          }
          if (crowded) continue;
          const tagY = sy - lift;
          const rx = sx - halfPillW;
          const ry = tagY - pillH * 0.5;

          ctx.globalAlpha = pulse;
          traceRoundedRect(ctx, rx, ry, pillW, pillH, 4.5);
          ctx.fillStyle = 'rgba(3, 46, 26, 0.93)';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#34f599';
          ctx.stroke();

          // Tiny downward pointer tick anchoring tag cleanly to the medkit below
          ctx.beginPath();
          ctx.moveTo(sx - 4, ry + pillH);
          ctx.lineTo(sx, ry + pillH + 4.5);
          ctx.lineTo(sx + 4, ry + pillH);
          ctx.closePath();
          ctx.fillStyle = '#34f599';
          ctx.fill();

          ctx.fillStyle = '#eafff3';
          ctx.fillText(TXT_MEDKIT_TAG, sx, tagY + 0.5);
          drewAnything = true;
        }
        ctx.restore();
      }
    }

    // 1c. Polarity Elites & Boss Micro-Tags (up to 4 nearest / highest priority in viewport)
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

      for (let i = 0; i < eCount; i++) {
        const pol = ePol[i];
        if (pol === POLARITY_NONE) continue;
        const isBoss = ekind[i] === ENEMY_CORE;
        if (!isBoss && eElite[i] === 0) continue;

        const wx = ex[i];
        const wy = ey[i];
        const sx = halfW + (wx - camX) * zoom;
        const sy = halfH + (wy - camY) * zoom;
        if (sx < 36 || sx > cssWidth - 36 || sy < 56 || sy > cssHeight - 36) continue;
        const dx = wx - camX;
        const dy = wy - camY;
        const offY = Math.max(22, esz[i] * (isBoss ? 1.15 : 0.82) * zoom) + 14;
        polCount = pushPolarityCandidate(polCount, sx, sy, offY, dx * dx + dy * dy, pol, isBoss ? 2 : 1);
      }

      if (polCount > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = TAG_POLARITY_FONT;

        for (let i = 0; i < polCount; i++) {
          const isSolar = polKind[i] === POLARITY_SOLAR;
          const isAstral = polKind[i] === POLARITY_ASTRAL;
          if (!isSolar && !isAstral) continue;
          if (polScreenY[i] > cssHeight - 122) continue;
          let crowded = false;
          for (let j = 0; j < i; j++) {
            const ddx = polScreenX[i] - polScreenX[j];
            const ddy = polScreenY[i] - polScreenY[j];
            if (ddx * ddx + ddy * ddy < 116 * 116) {
              crowded = true;
              break;
            }
          }
          if (crowded) continue;

          const text = isSolar ? TXT_POL_SOLAR : TXT_POL_ASTRAL;
          const pillW = isSolar ? cachedPillWidths[9] : cachedPillWidths[10];
          const halfPillW = pillW * 0.5;
          const pillH = 18;

          let lx = polScreenX[i];
          if (lx < halfPillW + 8) lx = halfPillW + 8;
          else if (lx > cssWidth - halfPillW - 8) lx = cssWidth - halfPillW - 8;
          let ly = polScreenY[i] - polOffsetY[i];
          if (ly < 56) ly = 56;

          const rx = lx - halfPillW;
          const ry = ly - pillH * 0.5;

          ctx.globalAlpha = 0.92;
          traceRoundedRect(ctx, rx, ry, pillW, pillH, 4);
          ctx.fillStyle = isSolar ? 'rgba(46, 22, 4, 0.9)' : 'rgba(4, 26, 46, 0.9)';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = isSolar ? '#ffbe28' : '#28e8ff';
          ctx.stroke();

          ctx.fillStyle = isSolar ? '#ffe794' : '#bdf9ff';
          ctx.fillText(text, lx, ly + 0.5);
          drewAnything = true;
        }
        ctx.restore();
      }
    }
  }

  // ==================== 2. Floating World-Space Combat Numbers (zero-GC typed-array traversal) ====================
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

  // ==================== 3. Off-Screen High-Value Target Tactical Edge Pointers ====================
  if (sim.mode === 'playing') {
    let ptrCount = 0;
    const visHalfW = halfW / Math.max(0.1, zoom);
    const visHalfH = halfH / Math.max(0.1, zoom);
    const edgeMarginWorld = 28 / Math.max(0.1, zoom);
    const visMinX = camX - visHalfW + edgeMarginWorld;
    const visMaxX = camX + visHalfW - edgeMarginWorld;
    const visMinY = camY - visHalfH + edgeMarginWorld;
    const visMaxY = camY + visHalfH - edgeMarginWorld;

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

    // 3b. High-Value Arena Features (Drop Pod = 3, Beacon = 2, Void Rift = 2)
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
      const padTop = Math.max(82, Math.min(104, cssHeight * 0.13));
      const padBottom = Math.max(134, Math.min(156, cssHeight * 0.19));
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
        const triSize = isBoss ? 8.8 : 7.0;

        // Sharp directional chevron triangle pointing outward toward off-screen target
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.globalAlpha = isBoss ? 0.96 * pulse : 0.88;

        ctx.beginPath();
        ctx.moveTo(triSize + 2, 0);
        ctx.lineTo(-triSize * 0.72, triSize * 0.76);
        ctx.lineTo(-triSize * 0.34, 0);
        ctx.lineTo(-triSize * 0.72, -triSize * 0.76);
        ctx.closePath();

        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.94)';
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

        // Compact action-verb tag + distance readout pulled cleanly inward along normal
        let labelX = sx - nx * 36;
        let labelY = sy - ny * 26;
        if (labelX < 38) labelX = 38;
        else if (labelX > cssWidth - 38) labelX = cssWidth - 38;
        if (labelY < 66) labelY = 66;
        else if (labelY > cssHeight - 138) labelY = cssHeight - 138;

        const meters = Math.max(1, Math.round(dist * 0.1));
        const distText = meters <= 500 ? DIST_METER_LABELS[meters] : `${meters}m`;

        // Crisp dark mini-plate behind edge pointer text for instant contrast
        const tagW = isBoss && kind === 0 ? 44 : 60;
        ctx.globalAlpha = isBoss ? 0.94 : 0.86;
        traceRoundedRect(ctx, labelX - tagW * 0.5, labelY - 13, tagW, 26, 4.5);
        ctx.fillStyle = 'rgba(6, 10, 18, 0.82)';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = _styleOut.color;
        ctx.stroke();

        ctx.font = POINTER_LABEL_FONT;
        ctx.fillStyle = _styleOut.color;
        ctx.fillText(_styleOut.label, labelX, labelY - 5);

        ctx.font = POINTER_DIST_FONT;
        ctx.fillStyle = '#e8f1ff';
        ctx.fillText(distText, labelX, labelY + 7);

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
    const hasPickups = sim.pickups != null && sim.pickups.count > 0;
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
