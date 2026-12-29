import {
  computeChallengeModifiers,
  getHullDef,
  getWeaponModDef,
} from '../config/challenges.ts';
import {
  computeRunTitle,
  DAMAGE_SOURCE_META,
  getDamageSourceIndex,
  getDamageSourceMeta,
  RUN_TITLE_MAP,
  type RunTitleBadge,
  type RunTitleId,
  type RunTitleTier,
} from '../config/evolutions.ts';
import { type GameModeId } from '../config/modes.ts';
import {
  getCurseDef,
  getRelicDef,
  type RelicRarity,
} from '../config/relics.ts';
import { THEMES, type ThemePalette } from '../config/themes.ts';
import { type UpgradeArchetype, UPGRADE_MAP, type UpgradeId } from '../config/upgrades.ts';
import { APP_VERSION } from '../config/version.ts';
import { formatRunDateTime, type LeaderboardRunEntry } from '../storage/leaderboard.ts';
import { formatNumber, formatTime } from '../ui/hud.ts';

const POSTER_W = 1200;
const POSTER_H = 680;

const FONT_SANS =
  '"HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif';
const FONT_MONO =
  '"JetBrains Mono", "Cascadia Mono", "SFMono-Regular", Consolas, ui-monospace, monospace';

const MODE_LABELS: Readonly<Record<GameModeId, { zh: string; en: string }>> = {
  campaign: { zh: '标准突围', en: 'STANDARD CAMPAIGN' },
  endless: { zh: '无尽深渊', en: 'ENDLESS SURGE' },
  bossRush: { zh: '首领连战', en: 'BOSS GAUNTLET' },
  daily: { zh: '每日赛', en: 'DAILY CALIBRATION' },
  sandbox: { zh: '棱镜演武', en: 'PRISM SANDBOX' },
};

const TITLE_TIER_LABELS: Readonly<Record<RunTitleTier, string>> = {
  mythic: '神话称号',
  rare: '稀有称号',
  standard: '战术称号',
};

const RARITY_ORDER: Readonly<Record<RelicRarity, number>> = {
  abyssal: 0,
  rare: 1,
  common: 2,
};

export interface SharePosterOptions {
  readonly runTitle?: RunTitleBadge | RunTitleId | string;
  readonly damageBySource?: ArrayLike<number> | Readonly<Record<string, number>>;
  readonly grazes?: number;
  readonly polarityAbsorbs?: number;
  readonly bossNoHitStreak?: number;
}

export type SharePosterEntryInput = LeaderboardRunEntry & Partial<SharePosterOptions>;

export interface SharePosterResult {
  readonly dataUrl: string;
  readonly filename: string;
}

interface TopDamageBarItem {
  readonly name: string;
  readonly pct: number;
  readonly rawValue: number;
  readonly color: string;
}

function resolveRunTitleBadge(
  entry: SharePosterEntryInput,
  options: SharePosterOptions | undefined,
  fusionsUnlocked: number,
  damageBySourceArray: readonly number[] | undefined,
): RunTitleBadge {
  const explicit = options?.runTitle ?? entry.runTitle;
  if (explicit) {
    if (typeof explicit === 'object' && typeof explicit.title === 'string') {
      return explicit;
    }
    if (typeof explicit === 'string') {
      const trimmed = explicit.trim();
      if (trimmed in RUN_TITLE_MAP) {
        return RUN_TITLE_MAP[trimmed as RunTitleId];
      }
      if (trimmed.length > 0) {
        return {
          id: 'prism_vanguard',
          title: trimmed,
          enTitle: 'SIGNATURE TITLE',
          subtitle: '定制战术流派徽章',
          glyph: '◈',
          accentColor: '#ffd166',
          tier: 'rare',
        };
      }
    }
  }

  // Infer fallback dominant archetype from build levels when live damage telemetry isn't stored
  const archScore: Record<UpgradeArchetype, number> = {
    雷弧: 0,
    极寒: 0,
    光束: 0,
    爆破: 0,
    刃阵: 0,
    弹幕: 0,
    生存: 0,
  };
  for (const [id, lv] of Object.entries(entry.build)) {
    const def = UPGRADE_MAP[id as UpgradeId];
    if (!def || lv <= 0) continue;
    archScore[def.archetype] += lv * (def.isFusion ? 4.2 : 1.0);
  }
  let dominantArchetype: UpgradeArchetype = '弹幕';
  let bestArchScore = 0;
  for (const [arch, sc] of Object.entries(archScore) as [UpgradeArchetype, number][]) {
    if (sc > bestArchScore) {
      bestArchScore = sc;
      dominantArchetype = arch;
    }
  }

  return computeRunTitle({
    mode: resolveMode(entry),
    hullId: entry.hullId,
    wave: entry.wave,
    kills: entry.kills,
    won: entry.won,
    grazes: options?.grazes ?? entry.grazes,
    polarityAbsorbs: options?.polarityAbsorbs ?? entry.polarityAbsorbs,
    bossesDefeated: entry.bossesDefeated,
    bossNoHitStreak: options?.bossNoHitStreak ?? entry.bossNoHitStreak,
    fusionsUnlocked,
    ownedRelics: entry.relicIds,
    activeCurses: entry.curseIds,
    activeChallengesCount: entry.challenges?.length ?? 0,
    damageBySource: damageBySourceArray,
    dominantArchetype: bestArchScore > 0 ? dominantArchetype : undefined,
  });
}

function normalizeDamageBySource(
  raw: ArrayLike<number> | Readonly<Record<string, number>> | undefined,
): number[] | undefined {
  if (!raw) return undefined;
  const out = new Array<number>(DAMAGE_SOURCE_META.length).fill(0);
  let hasPositive = false;
  if (typeof (raw as ArrayLike<number>).length === 'number') {
    const arr = raw as ArrayLike<number>;
    const len = Math.min(arr.length, DAMAGE_SOURCE_META.length);
    for (let i = 0; i < len; i++) {
      const v = Number(arr[i]);
      if (Number.isFinite(v) && v > 0) {
        out[i] += v;
        hasPositive = true;
      }
    }
  } else {
    for (const [k, rawV] of Object.entries(raw)) {
      const v = Number(rawV);
      if (!Number.isFinite(v) || v <= 0) continue;
      const idx = getDamageSourceIndex(k);
      out[idx] += v;
      hasPositive = true;
    }
  }
  return hasPositive ? out : undefined;
}

function resolveTopDamageBars(
  entry: SharePosterEntryInput,
  damageBySourceArray: readonly number[] | undefined,
  theme: ThemePalette,
): { items: TopDamageBarItem[]; isEstimated: boolean } {
  if (damageBySourceArray) {
    let total = 0;
    const rows: { idx: number; val: number }[] = [];
    for (let i = 0; i < damageBySourceArray.length; i++) {
      const v = damageBySourceArray[i];
      if (v > 0) {
        total += v;
        rows.push({ idx: i, val: v });
      }
    }
    if (total > 0 && rows.length > 0) {
      rows.sort((a, b) => b.val - a.val);
      return {
        isEstimated: false,
        items: rows.slice(0, 3).map((r) => {
          const meta = getDamageSourceMeta(r.idx);
          return {
            name: meta.name.length > 6 ? meta.shortName : meta.name,
            pct: Math.max(1, Math.round((r.val / total) * 100)),
            rawValue: r.val,
            color: meta.accentColor,
          };
        }),
      };
    }
  }

  // Graceful fallback for legacy leaderboard records without raw damage telemetry:
  // estimate firepower composition from active build levels & primary weapon telemetry.
  const weights: { name: string; weight: number; color: string }[] = [];
  const primaryWeight =
    Math.max(12, entry.finalStats.damage * Math.max(1, entry.finalStats.fireRate) * 0.14);
  weights.push({ name: '主炮火力', weight: primaryWeight, color: '#ffcf40' });

  for (const [id, lv] of Object.entries(entry.build)) {
    if (lv <= 0) continue;
    const def = UPGRADE_MAP[id as UpgradeId];
    if (!def) continue;
    if (def.track === 'vfx' || def.isFusion || def.id === 'blades' || def.id === 'contagion') {
      const w = lv * (def.isFusion ? 46 : 16);
      weights.push({
        name: def.name.length > 6 ? def.shortName : def.name,
        weight: w,
        color: def.isFusion ? theme.css.rarityAbyssal : def.accentColor,
      });
    }
  }
  weights.sort((a, b) => b.weight - a.weight);
  const top = weights.slice(0, 3);
  const sum = top.reduce((acc, item) => acc + item.weight, 0) || 1;
  return {
    isEstimated: true,
    items: top.map((item) => ({
      name: item.name,
      pct: Math.max(1, Math.round((item.weight / sum) * 100)),
      rawValue: 0,
      color: item.color,
    })),
  };
}

function getThemeById(id: ThemePalette['id']): ThemePalette {
  return THEMES.find((t) => t.id === id) ?? THEMES[3];
}

function resolveMode(entry: LeaderboardRunEntry): GameModeId {
  if (entry.mode) return entry.mode;
  return entry.endless ? 'endless' : 'campaign';
}

function rgbaTuple(c: readonly [number, number, number, number], alpha: number): string {
  return `rgba(${(c[0] * 255) | 0}, ${(c[1] * 255) | 0}, ${(c[2] * 255) | 0}, ${alpha.toFixed(3)})`;
}

/**
 * Draws a crisp 45-degree chamfered rectangle (top-left & bottom-right diagonal cuts by default).
 */
function drawChamferRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  corners: readonly [boolean, boolean, boolean, boolean] = [true, false, true, false],
): void {
  const c = Math.max(0, Math.min(cut, w * 0.45, h * 0.45));
  const [tl, tr, br, bl] = corners;
  ctx.beginPath();
  ctx.moveTo(x + (tl ? c : 0), y);
  ctx.lineTo(x + w - (tr ? c : 0), y);
  if (tr) ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - (br ? c : 0));
  if (br) ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + (bl ? c : 0), y + h);
  if (bl) ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + (tl ? c : 0));
  ctx.closePath();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fillStyle: string,
): void {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  arm: number,
  strokeStyle: string,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Top-right L
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  // Bottom-left L
  ctx.moveTo(x, y + h - arm);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + arm, y + h);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the calibrated optical dispersion reticle and hard-edged interceptor silhouette
 * without soft blur halos.
 */
function drawOpticalCraftDiagram(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: ThemePalette,
  hullCode: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Calibrated crosshairs
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-142, 0);
  ctx.lineTo(142, 0);
  ctx.moveTo(0, -108);
  ctx.lineTo(0, 108);
  ctx.stroke();

  // Concentric technical range rings
  ctx.strokeStyle = rgbaTuple(theme.boundaryColor, 0.24);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([5, 7]);
  ctx.strokeStyle = rgbaTuple(theme.playerTrim, 0.36);
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 12 radial calibration ticks
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r0 = i % 3 === 0 ? 88 : 92;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 101, Math.sin(a) * 101);
    ctx.stroke();
  }

  // Refracted optical dispersion beams behind craft
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgbaTuple(theme.playerTrim, 0.52);
  ctx.beginPath();
  ctx.moveTo(-124, 18);
  ctx.lineTo(-14, 0);
  ctx.lineTo(126, -34);
  ctx.stroke();

  ctx.strokeStyle = theme.css.accent;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(132, 0);
  ctx.stroke();

  ctx.strokeStyle = theme.css.accent2;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(124, 34);
  ctx.stroke();

  // Hard-edged interceptor chassis (tilted -22 deg)
  ctx.save();
  ctx.rotate(-0.38);
  ctx.scale(1.85, 1.85);

  // Sharp vector thruster wedges
  for (const sign of [-1, 1]) {
    ctx.fillStyle = rgbaTuple(theme.playerCore, 0.72);
    ctx.beginPath();
    ctx.moveTo(-14, sign * 7.2);
    ctx.lineTo(-34, sign * 10);
    ctx.lineTo(-14, sign * 12.2);
    ctx.closePath();
    ctx.fill();
  }

  // Dark solid hull + razor accent trim
  ctx.fillStyle = rgbaTuple(theme.playerHull, 1.0);
  ctx.strokeStyle = rgbaTuple(theme.playerTrim, 1.0);
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(4, 9.5);
  ctx.lineTo(-22, 22);
  ctx.lineTo(-26, 20);
  ctx.lineTo(-15.5, 8.2);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-15.5, -8.2);
  ctx.lineTo(-26, -20);
  ctx.lineTo(-22, -22);
  ctx.lineTo(4, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner metallic spine
  ctx.fillStyle = rgbaTuple(theme.playerColor, 0.96);
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(1, 4.8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(1, -4.8);
  ctx.closePath();
  ctx.fill();

  // Faceted solid core diamond
  drawDiamond(ctx, -3, 0, 5.8, rgbaTuple(theme.playerCore, 1.0));
  ctx.restore();

  // Unit callsign label under reticle
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.muted;
  ctx.textAlign = 'center';
  ctx.fillText(`UNIT // ${hullCode}`, 0, 114);
  ctx.textAlign = 'left';

  ctx.restore();
}

function drawChamferTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  bg: string,
  borderColor: string,
  fontSize = 12.5,
): number {
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const w = Math.ceil(tw + 24);
  const h = 27;
  drawChamferRect(ctx, x, y, w, h, 6, [true, false, true, false]);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Small solid square marker
  ctx.fillStyle = color;
  ctx.fillRect(x + 8, y + h * 0.5 - 2.5, 4, 5);

  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 17, y + h * 0.5 + 0.5);
  return w;
}

function getRelicColor(rarity: RelicRarity, theme: ThemePalette): string {
  if (rarity === 'abyssal') return theme.css.rarityAbyssal;
  if (rarity === 'rare') return theme.css.rarityRare;
  return theme.css.rarityCommon;
}

/**
 * Renders a 1200×680 hard-edged optical-instrument battle-report poster PNG
 * onto an offscreen canvas and optionally triggers an instant browser download.
 */
export function renderSharePoster(
  entry: SharePosterEntryInput,
  rank: number | null,
  autoDownload = true,
  options?: SharePosterOptions,
): SharePosterResult {
  const canvas = document.createElement('canvas');
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建海报画布上下文');
  }

  const theme = getThemeById(entry.themeId);
  const mode = resolveMode(entry);
  const modeMeta = MODE_LABELS[mode] ?? MODE_LABELS.campaign;
  const hull = entry.hullId ? getHullDef(entry.hullId) : null;
  const weaponMod = entry.weaponModId ? getWeaponModDef(entry.weaponModId) : null;
  const challengeIds = entry.challenges ?? [];
  const challengeMods = challengeIds.length > 0 ? computeChallengeModifiers(challengeIds) : null;

  // Pre-resolve build items, fusions, relics, curses, tactical title badge & Top 3 damage composition
  const buildItems = Object.entries(entry.build)
    .filter(([, lv]) => lv > 0)
    .map(([id, lv]) => ({
      id,
      lv,
      def: UPGRADE_MAP[id as UpgradeId],
    }))
    .filter((item) => item.def !== undefined)
    .sort((a, b) => {
      const fusDiff = Number(Boolean(b.def.isFusion)) - Number(Boolean(a.def.isFusion));
      if (fusDiff !== 0) return fusDiff;
      const infDiff = Number(Boolean(b.def.infinite)) - Number(Boolean(a.def.infinite));
      if (infDiff !== 0) return infDiff;
      if (b.lv !== a.lv) return b.lv - a.lv;
      return a.def.name.localeCompare(b.def.name, 'zh-CN');
    });

  const fusionItems = buildItems.filter((b) => Boolean(b.def.isFusion));
  const sortedRelics = (entry.relicIds ?? [])
    .map((id) => getRelicDef(id))
    .filter((r) => r !== undefined)
    .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);
  const curses = (entry.curseIds ?? [])
    .map((id) => getCurseDef(id))
    .filter((c) => c !== undefined);

  const damageBySourceArr = normalizeDamageBySource(
    options?.damageBySource ?? entry.damageBySource,
  );
  const titleBadge = resolveRunTitleBadge(entry, options, fusionItems.length, damageBySourceArr);
  const topDamage = resolveTopDamageBars(entry, damageBySourceArr, theme);

  // 1. Solid Optical-Instrument Dark Field + Technical Coordinate Grid
  ctx.fillStyle = theme.css.bg;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  const fieldGrad = ctx.createRadialGradient(
    POSTER_W * 0.82,
    POSTER_H * 0.24,
    24,
    POSTER_W * 0.65,
    POSTER_H * 0.45,
    POSTER_W * 0.78,
  );
  fieldGrad.addColorStop(0, rgbaTuple(theme.bgInner, 0.82));
  fieldGrad.addColorStop(0.65, rgbaTuple(theme.bgOuter, 0.94));
  fieldGrad.addColorStop(1, theme.css.bg);
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Crisp optical coordinate grid (40px pitch)
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 40; gx < POSTER_W; gx += 40) {
    ctx.moveTo(gx + 0.5, 20);
    ctx.lineTo(gx + 0.5, POSTER_H - 20);
  }
  for (let gy = 40; gy < POSTER_H; gy += 40) {
    ctx.moveTo(20, gy + 0.5);
    ctx.lineTo(POSTER_W - 20, gy + 0.5);
  }
  ctx.stroke();

  // Outer 45° chamfered instrument bezel
  drawChamferRect(ctx, 20, 20, POSTER_W - 40, POSTER_H - 40, 18, [true, false, true, false]);
  ctx.fillStyle = rgbaTuple(theme.bgOuter, 0.52);
  ctx.fill();
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawCornerBrackets(ctx, 20, 20, POSTER_W - 40, POSTER_H - 40, 18, theme.css.accentBright);

  // Top precision calibration bar
  const topBar = ctx.createLinearGradient(38, 20, 740, 20);
  topBar.addColorStop(0, theme.css.accentBright);
  topBar.addColorStop(0.55, theme.css.accent);
  topBar.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topBar;
  ctx.fillRect(38, 20, 702, 2.5);

  // Perimeter coordinate ruler ticks along top & bottom bezel
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 1;
  ctx.font = `600 9px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.muted;
  ctx.textBaseline = 'middle';
  for (let tx = 80; tx <= 1120; tx += 40) {
    const major = tx % 200 === 0;
    const len = major ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(tx + 0.5, 20);
    ctx.lineTo(tx + 0.5, 20 + len);
    ctx.moveTo(tx + 0.5, POSTER_H - 20);
    ctx.lineTo(tx + 0.5, POSTER_H - 20 - len);
    ctx.stroke();
    if (major) {
      ctx.fillText(String(tx).padStart(4, '0'), tx + 5, 31);
    }
  }

  // 2. Hero Optical Craft Diagram (Top-Right)
  drawOpticalCraftDiagram(ctx, 1004, 134, theme, hull?.code ?? 'PRISM-01');

  // 3. Header & Title Block (Top-Left)
  const padX = 50;
  ctx.textBaseline = 'middle';

  drawDiamond(ctx, padX + 5, 62, 5, theme.css.accentBright);
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.accent;
  const eyebrowText = `PRISM SURGE // ${modeMeta.en}`;
  ctx.fillText(eyebrowText, padX + 17, 62);
  const eyebrowW = ctx.measureText(eyebrowText).width;

  // Version & Rank Tags aligned beside eyebrow
  const verX = Math.ceil(padX + 17 + eyebrowW + 16);
  drawChamferRect(ctx, verX, 51, 64, 22, 5, [true, false, true, false]);
  ctx.fillStyle = theme.css.surfaceElevated;
  ctx.fill();
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.accentBright;
  ctx.textAlign = 'center';
  ctx.fillText(`v${APP_VERSION}`, verX + 32, 62.5);
  ctx.textAlign = 'left';

  if (rank !== null) {
    const rankX = verX + 74;
    const rankLabel = `RANK #${String(rank).padStart(2, '0')}`;
    const isTop3 = rank <= 3;
    const rankColor = isTop3 ? theme.css.shard : theme.css.accentBright;
    drawChamferRect(ctx, rankX, 51, 96, 22, 5, [true, false, true, false]);
    ctx.fillStyle = isTop3 ? 'rgba(255, 209, 102, 0.16)' : theme.css.accentSoft;
    ctx.fill();
    ctx.strokeStyle = rankColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.font = `800 11px ${FONT_MONO}`;
    ctx.fillStyle = rankColor;
    ctx.textAlign = 'center';
    ctx.fillText(rankLabel, rankX + 48, 62.5);
    ctx.textAlign = 'left';
  }

  // Main Crisp Logotype (zero neon shadow fog)
  ctx.font = `900 48px ${FONT_SANS}`;
  ctx.fillStyle = theme.css.text;
  ctx.fillText('棱镜狂潮', padX, 114);
  const titleW = ctx.measureText('棱镜狂潮').width;

  const outcomeStr = entry.won
    ? entry.endless
      ? `无尽突破 W${entry.wave}`
      : `圣渊破晓 W${entry.wave}`
    : `突围止步 W${entry.wave}`;
  ctx.font = `800 18px ${FONT_MONO}`;
  ctx.fillStyle = entry.won ? theme.css.shard : theme.css.accentBright;
  ctx.fillText(outcomeStr, Math.ceil(padX + titleW + 22), 121);

  // Structured Chamfered Metadata Tag Rows (Mode / Hull / Weapon Mod / Challenges / Theme)
  const tagItems: { text: string; color: string; bg: string; border: string }[] = [];

  const modeTagText =
    mode === 'daily' && entry.dailyDateKey ? `${modeMeta.zh} ${entry.dailyDateKey}` : modeMeta.zh;
  tagItems.push({
    text: modeTagText,
    color: theme.css.accentBright,
    bg: theme.css.surfaceElevated,
    border: theme.css.accent,
  });

  if (hull) {
    tagItems.push({
      text: `战舰 ${hull.name} ${hull.code}`,
      color: theme.css.text,
      bg: theme.css.surfaceElevated,
      border: theme.css.border,
    });
  }

  if (weaponMod) {
    tagItems.push({
      text: `主炮 ${weaponMod.name}`,
      color: theme.css.dust,
      bg: theme.css.surfaceElevated,
      border: theme.css.hairline,
    });
  }

  if (challengeMods) {
    tagItems.push({
      text: `极限协议 ${challengeIds.length} 项 (${challengeMods.difficultyTierLabel}) ×${challengeMods.shardBonusMult.toFixed(2)}`,
      color: theme.css.shard,
      bg: theme.css.surfaceElevated,
      border: theme.css.shard,
    });
  }

  tagItems.push({
    text: `光谱 ${theme.zhName}`,
    color: theme.css.muted,
    bg: theme.css.surfaceSunk,
    border: theme.css.hairline,
  });

  let tagX = padX;
  let tagY = 148;
  const maxTagRight = 835;
  for (const t of tagItems) {
    ctx.font = `700 12px ${FONT_SANS}`;
    const estW = Math.ceil(ctx.measureText(t.text).width + 24);
    if (tagX > padX && tagX + estW > maxTagRight) {
      break; // Keep header tags on a crisp single row above the Tactical Title Seal
    }
    const usedW = drawChamferTag(ctx, tagX, tagY, t.text, t.color, t.bg, t.border, 12);
    tagX += usedW + 8;
  }

  // 3b. Exclusive Tactical Archetype Title Seal (「战术流派称号」印章)
  {
    const sealX = padX;
    const sealY = 186;
    const sealW = 785;
    const sealH = 52;
    const sealCol = titleBadge.accentColor || theme.css.shard;
    drawChamferRect(ctx, sealX, sealY, sealW, sealH, 10, [true, false, true, false]);
    ctx.fillStyle = theme.css.surfaceElevated;
    ctx.fill();
    ctx.strokeStyle = sealCol;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner precision double-bezel stamp trim
    drawChamferRect(ctx, sealX + 4, sealY + 4, sealW - 8, sealH - 8, 7, [true, false, true, false]);
    ctx.strokeStyle = theme.css.hairline;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left solid emblem block
    ctx.fillStyle = sealCol;
    ctx.fillRect(sealX, sealY + 8, 4, sealH - 16);

    // Tier seal chip
    const tierLabel = TITLE_TIER_LABELS[titleBadge.tier] ?? '战术称号';
    const chipX = sealX + 16;
    const chipY = sealY + 13;
    const chipW = 76;
    const chipH = 26;
    drawChamferRect(ctx, chipX, chipY, chipW, chipH, 5, [true, false, true, false]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = sealCol;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = sealCol;
    ctx.textAlign = 'center';
    ctx.fillText(tierLabel, chipX + chipW * 0.5, chipY + chipH * 0.5 + 0.5);
    ctx.textAlign = 'left';

    // Glyph + Bold Archetype Title
    const titleX = chipX + chipW + 14;
    ctx.font = `900 20px ${FONT_SANS}`;
    ctx.fillStyle = sealCol;
    const fullTitle = `${titleBadge.glyph} ${titleBadge.title}`;
    ctx.fillText(fullTitle, titleX, sealY + 26);
    const fullTitleW = ctx.measureText(fullTitle).width;

    // English codename + concise Chinese tactical commentary
    const metaX = Math.ceil(titleX + fullTitleW + 16);
    if (metaX < sealX + sealW - 120) {
      ctx.font = `700 10.5px ${FONT_MONO}`;
      ctx.fillStyle = theme.css.muted;
      ctx.fillText(titleBadge.enTitle, metaX, sealY + 18);

      ctx.font = `600 11.5px ${FONT_SANS}`;
      ctx.fillStyle = theme.css.text;
      const maxSubW = sealX + sealW - metaX - 18;
      let sub = titleBadge.subtitle;
      while (sub.length > 6 && ctx.measureText(sub).width > maxSubW) {
        sub = `${sub.slice(0, -2)}…`;
      }
      ctx.fillText(sub, metaX, sealY + 36);
    }
  }

  // 4. Four Core Telemetry Cards (45° chamfered solid surface frames)
  const cardTop = 250;
  const cardH = 78;
  const cardGap = 14;
  const totalW = POSTER_W - padX * 2;
  const cardW = (totalW - cardGap * 3) / 4;
  const maxMult = Math.max(1, 1 + Math.floor(entry.maxChain / 12));

  const metricCards: readonly {
    label: string;
    value: string;
    sub: string;
    accent: string;
  }[] = [
    {
      label: '抵达波次',
      value: `第 ${entry.wave} 波`,
      sub: `终局等级 LV ${entry.level}`,
      accent: theme.css.accentBright,
    },
    {
      label: '战斗时长',
      value: formatTime(entry.timeSec),
      sub: modeMeta.zh,
      accent: theme.css.accent,
    },
    {
      label: '击破敌潮',
      value: formatNumber(entry.kills),
      sub: `火力 ${entry.finalStats.damage} / 射速 ${entry.finalStats.fireRate.toFixed(1)}/s`,
      accent: theme.css.accent2,
    },
    {
      label: '首领与连锁',
      value: `${entry.bossesDefeated} 首领`,
      sub: `最高连锁 x${maxMult}`,
      accent: theme.css.shard,
    },
  ];

  for (let i = 0; i < metricCards.length; i++) {
    const m = metricCards[i];
    const cx = padX + i * (cardW + cardGap);
    drawChamferRect(ctx, cx, cardTop, cardW, cardH, 10, [true, false, true, false]);
    ctx.fillStyle = theme.css.surface;
    ctx.fill();
    ctx.strokeStyle = theme.css.hairline;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Left 3px solid calibration bar
    ctx.fillStyle = m.accent;
    ctx.fillRect(cx, cardTop + 9, 3, cardH - 18);

    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = theme.css.muted;
    ctx.fillText(m.label, cx + 15, cardTop + 18);

    ctx.font = `800 24px ${FONT_MONO}`;
    ctx.fillStyle = theme.css.text;
    ctx.fillText(m.value, cx + 15, cardTop + 44);

    ctx.font = `700 10.5px ${FONT_MONO}`;
    ctx.fillStyle = m.accent;
    ctx.fillText(m.sub, cx + 15, cardTop + 65);
  }

  // 5. Split Telemetry Strip: Left = Top 3 Damage Composition Color Bars | Right = Relics & Fusions Highlights
  const stripY = 338;
  const stripH = 86;
  const splitGap = 14;
  const dmgPanelW = 588;
  const hlPanelX = padX + dmgPanelW + splitGap;
  const hlPanelW = totalW - dmgPanelW - splitGap;

  // 5a. Top 3 Damage Composition Color Bars (Top 3 伤害构成彩条)
  drawChamferRect(ctx, padX, stripY, dmgPanelW, stripH, 9, [true, false, true, false]);
  ctx.fillStyle = theme.css.surface;
  ctx.fill();
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = theme.css.accentBright;
  ctx.fillRect(padX, stripY + 9, 3, stripH - 18);

  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = theme.css.accentBright;
  ctx.fillText('TOP 3 伤害构成', padX + 15, stripY + 18);
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.muted;
  ctx.textAlign = 'right';
  ctx.fillText(
    topDamage.isEstimated ? 'BUILD ESTIMATE // 构筑权重占比' : 'COMBAT DPS TELEMETRY // 实测占比',
    padX + dmgPanelW - 14,
    stripY + 18,
  );
  ctx.textAlign = 'left';

  // Proportional stacked 3-color neon telemetry bar
  const barX = padX + 15;
  const barY = stripY + 31;
  const barW = dmgPanelW - 30;
  const barH = 12;
  ctx.fillStyle = theme.css.surfaceSunk;
  ctx.fillRect(barX, barY, barW, barH);

  const pctSum = topDamage.items.reduce((acc, it) => acc + it.pct, 0) || 100;
  let segCursor = barX;
  for (let idx = 0; idx < topDamage.items.length; idx++) {
    const it = topDamage.items[idx];
    const segW =
      idx === topDamage.items.length - 1
        ? Math.max(4, barX + barW - segCursor)
        : Math.max(4, Math.round((it.pct / pctSum) * barW) - 2);
    ctx.fillStyle = it.color;
    ctx.fillRect(segCursor, barY, segW, barH);
    segCursor += segW + 2;
  }

  // Three labeled legend columns beneath the stacked bar
  const colW = barW / Math.max(1, topDamage.items.length);
  for (let idx = 0; idx < topDamage.items.length; idx++) {
    const it = topDamage.items[idx];
    const lx = barX + idx * colW;
    const ly = stripY + 62;
    drawDiamond(ctx, lx + 5, ly, 4.2, it.color);
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = theme.css.text;
    ctx.fillText(`#${idx + 1} ${it.name}`, lx + 14, ly);

    ctx.font = `800 12px ${FONT_MONO}`;
    ctx.fillStyle = it.color;
    const pctText =
      it.rawValue > 0 ? `${it.pct}% (${formatNumber(Math.round(it.rawValue))})` : `${it.pct}%`;
    ctx.fillText(pctText, lx + 14, ly + 15);
  }

  // 5b. Relics, Fusions & Curses Highlights Panel
  drawChamferRect(ctx, hlPanelX, stripY, hlPanelW, stripH, 9, [true, false, true, false]);
  ctx.fillStyle = theme.css.surface;
  ctx.fill();
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = theme.css.rarityAbyssal;
  ctx.fillRect(hlPanelX, stripY + 9, 3, stripH - 18);

  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = theme.css.rarityAbyssal;
  ctx.fillText('奇物与融合亮点', hlPanelX + 15, stripY + 18);

  const highlightChips: { text: string; color: string; border: string }[] = [];
  for (const f of fusionItems.slice(0, 3)) {
    highlightChips.push({
      text: `融合 ${f.def.name}`,
      color: theme.css.rarityAbyssal,
      border: theme.css.rarityAbyssal,
    });
  }
  for (const r of sortedRelics.slice(0, 4)) {
    const col = getRelicColor(r.rarity, theme);
    highlightChips.push({
      text: `奇物 ${r.name}`,
      color: col,
      border: col,
    });
  }
  for (const c of curses.slice(0, 2)) {
    highlightChips.push({
      text: `契约 ${c.name}`,
      color: theme.css.rarityCurse,
      border: theme.css.rarityCurse,
    });
  }

  const totalHighlights = fusionItems.length + sortedRelics.length + curses.length;
  if (highlightChips.length === 0) {
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillStyle = theme.css.muted;
    ctx.fillText('本局无额外奇物 / 融合协议，纯常规构筑作战', hlPanelX + 15, stripY + 52);
  } else {
    let hx = hlPanelX + 14;
    let hy = stripY + 32;
    const maxHx = hlPanelX + hlPanelW - 14;
    let renderedCount = 0;
    for (const chip of highlightChips) {
      ctx.font = `700 11.5px ${FONT_SANS}`;
      const estW = Math.ceil(ctx.measureText(chip.text).width + 24);
      if (hx > hlPanelX + 14 && hx + estW > maxHx) {
        if (hy > stripY + 40) break;
        hx = hlPanelX + 14;
        hy += 30;
      }
      if (hx + estW > maxHx) break;
      const usedW = drawChamferTag(
        ctx,
        hx,
        hy,
        chip.text,
        chip.color,
        theme.css.surfaceElevated,
        chip.border,
        11.5,
      );
      hx += usedW + 6;
      renderedCount++;
    }
    const hiddenHighlights = totalHighlights - renderedCount;
    if (hiddenHighlights > 0) {
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.fillStyle = theme.css.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`+${hiddenHighlights} MORE`, hlPanelX + hlPanelW - 14, stripY + 18);
      ctx.textAlign = 'left';
    }
  }

  const buildPanelY = 434;
  const buildPanelH = 168;

  // 6. Full Build Matrix Section (Chamfered Frame)
  drawChamferRect(ctx, padX, buildPanelY, totalW, buildPanelH, 10, [true, false, true, false]);
  ctx.fillStyle = theme.css.surface;
  ctx.fill();
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = `800 12.5px ${FONT_SANS}`;
  ctx.fillStyle = theme.css.accentBright;
  ctx.fillText(`完整构筑矩阵 (${buildItems.length} 项协议)`, padX + 18, buildPanelY + 21);

  const totalLv = buildItems.reduce((acc, b) => acc + b.lv, 0);
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.muted;
  ctx.textAlign = 'right';
  ctx.fillText(`TOTAL LV ${totalLv}`, padX + totalW - 18, buildPanelY + 21);
  ctx.textAlign = 'left';

  // Section hairline divider
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 16, buildPanelY + 34);
  ctx.lineTo(padX + totalW - 16, buildPanelY + 34);
  ctx.stroke();

  if (buildItems.length === 0) {
    ctx.font = `600 13px ${FONT_SANS}`;
    ctx.fillStyle = theme.css.muted;
    ctx.fillText('初始制式舰载武装配置', padX + 18, buildPanelY + 64);
  } else {
    const cols = 5;
    const maxRows = 3;
    const maxVisible = cols * maxRows;
    const shown = buildItems.slice(0, maxVisible);
    const chipGapX = 9;
    const chipGapY = 8;
    const innerPad = 16;
    const chipW = (totalW - innerPad * 2 - chipGapX * (cols - 1)) / cols;
    const chipH = 34;
    const startY = buildPanelY + 44;

    for (let i = 0; i < shown.length; i++) {
      const item = shown[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = padX + innerPad + col * (chipW + chipGapX);
      const by = startY + row * (chipH + chipGapY);
      const isFusion = Boolean(item.def.isFusion);
      const isInf = Boolean(item.def.infinite);

      const accentColor = isFusion ? theme.css.rarityAbyssal : item.def.accentColor;

      drawChamferRect(ctx, bx, by, chipW, chipH, 5, [true, false, true, false]);
      ctx.fillStyle = isFusion
        ? 'rgba(255, 209, 102, 0.12)'
        : theme.css.surfaceElevated;
      ctx.fill();
      ctx.strokeStyle = isFusion
        ? theme.css.rarityAbyssal
        : isInf
          ? theme.css.accentBright
          : theme.css.hairline;
      ctx.lineWidth = isFusion || isInf ? 1.3 : 1;
      ctx.stroke();

      // Left solid color marker bar
      ctx.fillStyle = accentColor;
      ctx.fillRect(bx, by + 5, 3, chipH - 10);

      // Tiny diamond marker
      drawDiamond(ctx, bx + 14, by + chipH * 0.5, 3.4, accentColor);

      // Name (truncated cleanly)
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = theme.css.text;
      const label = item.def.name.length > 6 ? item.def.shortName : item.def.name;
      ctx.fillText(label, bx + 23, by + chipH * 0.5 + 0.5);

      // Level readout right-aligned in monospace
      ctx.font = `800 11px ${FONT_MONO}`;
      ctx.fillStyle = accentColor;
      ctx.textAlign = 'right';
      ctx.fillText(isFusion ? '融合' : `LV${item.lv}`, bx + chipW - 9, by + chipH * 0.5 + 0.5);
      ctx.textAlign = 'left';
    }

    if (buildItems.length > maxVisible) {
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.fillStyle = theme.css.accent;
      ctx.textAlign = 'right';
      ctx.fillText(
        `+${buildItems.length - maxVisible} MORE`,
        padX + totalW - 122,
        buildPanelY + 21,
      );
      ctx.textAlign = 'left';
    }
  }

  // 7. Footer Telemetry Line + Signature
  const footerDividerY = 612;
  ctx.strokeStyle = theme.css.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, footerDividerY);
  ctx.lineTo(POSTER_W - padX, footerDividerY);
  ctx.stroke();

  const footerY = 634;
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.muted;
  const telemetry =
    `DMG ${entry.finalStats.damage}   RATE ${entry.finalStats.fireRate.toFixed(1)}/s   CRIT ${Math.round(entry.finalStats.critPct)}%   SPD ${Math.round(entry.finalStats.speed)}   HP ${Math.round(entry.finalStats.maxHp)}   |   ${formatRunDateTime(entry.timestamp)}`;
  ctx.fillText(telemetry, padX, footerY);

  // Author signature right-aligned with crisp vector diamond
  ctx.textAlign = 'right';
  ctx.font = `800 12px ${FONT_MONO}`;
  ctx.fillStyle = theme.css.accentBright;
  const sigText = 'CRAFTED BY ROMANTIC-WHITE';
  const sigW = ctx.measureText(sigText).width;
  ctx.fillText(sigText, POSTER_W - padX, footerY);
  drawDiamond(ctx, POSTER_W - padX - sigW - 12, footerY, 4, theme.css.accent);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  const d = new Date(entry.timestamp);
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const filename = `prism-surge-wave${entry.wave}-${stamp}.png`;

  if (autoDownload) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return { dataUrl, filename };
}
