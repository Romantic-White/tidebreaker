import { THEMES, ThemePalette } from '../config/themes.ts';
import { UPGRADE_MAP, UpgradeId } from '../config/upgrades.ts';
import { APP_VERSION } from '../config/version.ts';
import { formatRunDateTime, LeaderboardRunEntry } from '../storage/leaderboard.ts';
import { formatNumber, formatTime } from '../ui/hud.ts';

const POSTER_W = 1200;
const POSTER_H = 680;

const FONT_STACK =
  '"Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif';

export interface SharePosterResult {
  readonly dataUrl: string;
  readonly filename: string;
}

function getThemeById(id: ThemePalette['id']): ThemePalette {
  return THEMES.find((t) => t.id === id) ?? THEMES[3];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function rgbaTuple(c: readonly [number, number, number, number], alpha: number): string {
  return `rgba(${(c[0] * 255) | 0}, ${(c[1] * 255) | 0}, ${(c[2] * 255) | 0}, ${alpha.toFixed(3)})`;
}

function drawHeroCraftEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: ThemePalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft outer radial neon aura
  const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 150);
  aura.addColorStop(0, rgbaTuple(theme.playerTrim, 0.34));
  aura.addColorStop(0.5, rgbaTuple(theme.playerCore, 0.14));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.fill();

  // Concentric segmented geometric rings
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = rgbaTuple(theme.playerTrim, 0.42);
  for (let i = 0; i < 6; i++) {
    const start = i * (Math.PI / 3) + 0.14;
    const end = start + Math.PI / 3 - 0.28;
    ctx.beginPath();
    ctx.arc(0, 0, 92, start, end);
    ctx.stroke();
  }

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = rgbaTuple(theme.playerCore, 0.36);
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Decorative floating orbiting prism shards
  const shards: readonly [number, number, number][] = [
    [-112, -48, 0.6],
    [104, -56, -0.4],
    [118, 42, 0.9],
    [-96, 62, -0.8],
  ];
  for (const [sx, sy, rot] of shards) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.fillStyle = rgbaTuple(theme.enemyPrimary, 0.28);
    ctx.strokeStyle = rgbaTuple(theme.enemyPrimary, 0.85);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-11, 0);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Swept Twin-Wing Prism Interceptor Craft (tilted -26 deg dynamically)
  ctx.rotate(-0.44);
  const scale = 2.05;
  ctx.scale(scale, scale);

  // Twin thruster plasma plumes
  for (const sign of [-1, 1]) {
    const grad = ctx.createLinearGradient(-15, sign * 10, -48, sign * 10);
    grad.addColorStop(0, rgbaTuple(theme.playerCore, 0.95));
    grad.addColorStop(0.5, rgbaTuple(theme.playerTrim, 0.65));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-14, sign * 7.2);
    ctx.lineTo(-48, sign * 10);
    ctx.lineTo(-14, sign * 12.8);
    ctx.closePath();
    ctx.fill();
  }

  // Dark obsidian chassis + luminous neon wing trim
  ctx.shadowColor = theme.css.accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = rgbaTuple(theme.playerHull, 0.98);
  ctx.strokeStyle = rgbaTuple(theme.playerTrim, 1.0);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(29, 0);
  ctx.lineTo(4, 9.5);
  ctx.lineTo(-22, 23);
  ctx.lineTo(-27, 21);
  ctx.lineTo(-16, 8.5);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-16, -8.5);
  ctx.lineTo(-27, -21);
  ctx.lineTo(-22, -23);
  ctx.lineTo(4, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner metallic spine
  ctx.fillStyle = rgbaTuple(theme.playerColor, 0.96);
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(1, 5.2);
  ctx.lineTo(-4, 0);
  ctx.lineTo(1, -5.2);
  ctx.closePath();
  ctx.fill();

  // Pulsing faceted contrasting energy core
  ctx.shadowColor = rgbaTuple(theme.playerCore, 0.95);
  ctx.shadowBlur = 14;
  ctx.fillStyle = rgbaTuple(theme.playerCore, 1.0);
  ctx.beginPath();
  ctx.moveTo(4.5, 0);
  ctx.lineTo(-3, 6.8);
  ctx.lineTo(-10.5, 0);
  ctx.lineTo(-3, -6.8);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Renders a 1200x680 high-resolution neon Prism Surge battle-report poster PNG
 * onto an offscreen canvas and optionally triggers an instant browser download.
 */
export function renderSharePoster(
  entry: LeaderboardRunEntry,
  rank: number | null,
  autoDownload = true,
): SharePosterResult {
  const canvas = document.createElement('canvas');
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建海报画布上下文');
  }

  const theme = getThemeById(entry.themeId);

  // 1. Deep-Space Radial Backdrop
  const bgGrad = ctx.createRadialGradient(
    POSTER_W * 0.72,
    POSTER_H * 0.24,
    30,
    POSTER_W * 0.5,
    POSTER_H * 0.5,
    POSTER_W * 0.82,
  );
  bgGrad.addColorStop(0, rgbaTuple(theme.bgInner, 1.0));
  bgGrad.addColorStop(0.58, rgbaTuple(theme.bgOuter, 1.0));
  bgGrad.addColorStop(1, '#020509');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Subtle geometric lattice grid
  ctx.strokeStyle = rgbaTuple(theme.gridColor, 0.14);
  ctx.lineWidth = 1;
  const gridStep = 48;
  ctx.beginPath();
  for (let gx = 0; gx <= POSTER_W; gx += gridStep) {
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, POSTER_H);
  }
  for (let gy = 0; gy <= POSTER_H; gy += gridStep) {
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(POSTER_W, gy + 0.5);
  }
  ctx.stroke();

  // Concentric sonar rings centered on craft emblem
  ctx.strokeStyle = rgbaTuple(theme.boundaryColor, 0.12);
  ctx.lineWidth = 1.5;
  for (const r of [185, 290, 415]) {
    ctx.beginPath();
    ctx.arc(985, 164, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer frame with luminous corner accent
  drawRoundedRect(ctx, 22, 22, POSTER_W - 44, POSTER_H - 44, 18);
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top luminous accent bar
  const topBarGrad = ctx.createLinearGradient(44, 22, POSTER_W - 44, 22);
  topBarGrad.addColorStop(0, 'rgba(0,0,0,0)');
  topBarGrad.addColorStop(0.25, theme.css.accent);
  topBarGrad.addColorStop(0.75, theme.css.accent2);
  topBarGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(44, 21, POSTER_W - 88, 3);

  // 2. Hero Craft Geometric Vector Emblem (Top-Right)
  drawHeroCraftEmblem(ctx, 985, 162, theme);

  // 3. Header & Title Block (Top-Left)
  const padX = 56;
  ctx.textBaseline = 'middle';

  // Eyebrow + Version Pill
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.accent;
  ctx.fillText('棱镜狂潮 · 战绩战报', padX, 66);

  drawRoundedRect(ctx, padX + 148, 53, 66, 25, 12);
  ctx.fillStyle = theme.css.accentSoft;
  ctx.fill();
  ctx.strokeStyle = theme.css.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `800 12px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.accent2;
  ctx.textAlign = 'center';
  ctx.fillText(`v${APP_VERSION}`, padX + 181, 66);
  ctx.textAlign = 'left';

  // Main Game Title
  ctx.save();
  ctx.shadowColor = theme.css.accent;
  ctx.shadowBlur = 22;
  ctx.font = `900 54px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('棱镜狂潮', padX, 122);
  ctx.restore();

  ctx.font = `800 15px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.accent;
  ctx.fillText('P R I S M   S U R G E', padX, 162);

  // Honor Badges Row
  const honorPills: { text: string; color: string; bg: string }[] = [];
  if (rank !== null) {
    const medal = rank === 1 ? '★ 荣耀榜 #1' : rank === 2 ? '★ 荣耀榜 #2' : rank === 3 ? '★ 荣耀榜 #3' : `荣耀榜 #${rank}`;
    honorPills.push({
      text: medal,
      color: rank <= 3 ? '#ffe082' : theme.css.accent2,
      bg: rank <= 3 ? 'rgba(255, 209, 102, 0.2)' : theme.css.accentSoft,
    });
  }
  honorPills.push({
    text: entry.won ? (entry.endless ? `圣渊通关 · 无尽第 ${entry.wave} 波` : `圣渊通关 · 第 ${entry.wave} 波`) : `突围抵达 · 第 ${entry.wave} 波`,
    color: entry.won ? '#6ef7c8' : theme.css.text,
    bg: entry.won ? 'rgba(54, 242, 180, 0.16)' : 'rgba(255, 255, 255, 0.08)',
  });
  honorPills.push({
    text: `主题 · ${entry.themeName}`,
    color: theme.css.muted,
    bg: 'rgba(255, 255, 255, 0.06)',
  });

  let pillX = padX;
  const pillY = 186;
  ctx.font = `800 14px ${FONT_STACK}`;
  for (const pill of honorPills) {
    const tw = ctx.measureText(pill.text).width;
    const pw = tw + 28;
    drawRoundedRect(ctx, pillX, pillY, pw, 32, 16);
    ctx.fillStyle = pill.bg;
    ctx.fill();
    ctx.strokeStyle = pill.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = pill.color;
    ctx.fillText(pill.text, pillX + 14, pillY + 16.5);
    pillX += pw + 10;
  }

  // 4. Four Core Stat Metric Cards
  const cardTop = 242;
  const cardH = 96;
  const cardGap = 16;
  const totalW = POSTER_W - padX * 2;
  const cardW = (totalW - cardGap * 3) / 4;

  const metricCards: readonly {
    label: string;
    value: string;
    sub: string;
    accent: string;
  }[] = [
    {
      label: '抵达波次',
      value: `第 ${entry.wave} 波`,
      sub: `最终等级 LV ${entry.level}`,
      accent: theme.css.accent2,
    },
    {
      label: '战斗时长',
      value: formatTime(entry.timeSec),
      sub: entry.endless ? '无尽狂潮模式' : '标准突围战局',
      accent: theme.css.accent,
    },
    {
      label: '击破敌潮',
      value: formatNumber(entry.kills),
      sub: `火力 ${entry.finalStats.damage} · 射速 ${entry.finalStats.fireRate.toFixed(1)}/s`,
      accent: '#ff70c8',
    },
    {
      label: '首领与连锁',
      value: `${entry.bossesDefeated} 首领`,
      sub: `最高连锁 x${Math.max(1, 1 + Math.floor(entry.maxChain / 12))}`,
      accent: '#ffd166',
    },
  ];

  for (let i = 0; i < metricCards.length; i++) {
    const m = metricCards[i];
    const cx = padX + i * (cardW + cardGap);
    drawRoundedRect(ctx, cx, cardTop, cardW, cardH, 13);
    ctx.fillStyle = 'rgba(6, 14, 22, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Left accent stripe
    drawRoundedRect(ctx, cx + 12, cardTop + 16, 4, cardH - 32, 2);
    ctx.fillStyle = m.accent;
    ctx.fill();

    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillStyle = theme.css.muted;
    ctx.fillText(m.label, cx + 26, cardTop + 24);

    ctx.font = `900 30px ${FONT_STACK}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.value, cx + 26, cardTop + 56);

    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.fillStyle = m.accent;
    ctx.fillText(m.sub, cx + 26, cardTop + 81);
  }

  // 5. Full Build Wall Section
  const buildPanelY = 358;
  const buildPanelH = 236;
  drawRoundedRect(ctx, padX, buildPanelY, totalW, buildPanelH, 14);
  ctx.fillStyle = 'rgba(4, 10, 18, 0.74)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const buildItems = Object.entries(entry.build)
    .filter(([, lv]) => lv > 0)
    .map(([id, lv]) => ({
      id,
      lv,
      def: UPGRADE_MAP[id as UpgradeId],
    }))
    .filter((item) => item.def !== undefined)
    .sort((a, b) => {
      const infDiff = Number(Boolean(b.def.infinite)) - Number(Boolean(a.def.infinite));
      if (infDiff !== 0) return infDiff;
      if (b.lv !== a.lv) return b.lv - a.lv;
      return a.def.name.localeCompare(b.def.name);
    });

  ctx.font = `800 14px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.accent;
  ctx.fillText(`本局完整构筑 · 共 ${buildItems.length} 项协议`, padX + 20, buildPanelY + 26);

  if (buildItems.length === 0) {
    ctx.font = `600 14px ${FONT_STACK}`;
    ctx.fillStyle = theme.css.muted;
    ctx.fillText('初始舰载武装配置', padX + 20, buildPanelY + 72);
  } else {
    const cols = 5;
    const maxVisible = 20;
    const shown = buildItems.slice(0, maxVisible);
    const chipGapX = 10;
    const chipGapY = 10;
    const innerPad = 20;
    const chipW = (totalW - innerPad * 2 - chipGapX * (cols - 1)) / cols;
    const chipH = 38;
    const startY = buildPanelY + 48;

    for (let i = 0; i < shown.length; i++) {
      const item = shown[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = padX + innerPad + col * (chipW + chipGapX);
      const by = startY + row * (chipH + chipGapY);
      const isInf = Boolean(item.def.infinite);

      drawRoundedRect(ctx, bx, by, chipW, chipH, 9);
      ctx.fillStyle = isInf ? 'rgba(255, 209, 102, 0.14)' : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = isInf ? '#ffd166' : item.def.accentColor;
      ctx.lineWidth = isInf ? 1.5 : 1.1;
      ctx.stroke();

      // Glyph
      ctx.font = `800 15px ${FONT_STACK}`;
      ctx.fillStyle = item.def.accentColor;
      ctx.fillText(item.def.glyph, bx + 11, by + chipH * 0.5 + 0.5);

      // Name (truncated safely if needed)
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillStyle = '#f4f8ff';
      const label = item.def.name.length > 6 ? item.def.shortName : item.def.name;
      ctx.fillText(label, bx + 31, by + chipH * 0.5 + 0.5);

      // Level pill right-aligned
      const lvText = `LV ${item.lv}`;
      ctx.font = `800 12px ${FONT_STACK}`;
      ctx.fillStyle = isInf ? '#ffe082' : item.def.accentColor;
      ctx.textAlign = 'right';
      ctx.fillText(lvText, bx + chipW - 10, by + chipH * 0.5 + 0.5);
      ctx.textAlign = 'left';
    }

    if (buildItems.length > maxVisible) {
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillStyle = theme.css.muted;
      ctx.textAlign = 'right';
      ctx.fillText(
        `另有 +${buildItems.length - maxVisible} 项构筑`,
        padX + totalW - 20,
        buildPanelY + 26,
      );
      ctx.textAlign = 'left';
    }
  }

  // 6. Footer Telemetry + Romantic-White Nameplate
  const footerY = 626;
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.muted;
  const telemetry = `终局面板：火力 ${entry.finalStats.damage}  ·  射速 ${entry.finalStats.fireRate.toFixed(1)}/s  ·  暴击 ${Math.round(entry.finalStats.critPct)}%  ·  移速 ${Math.round(entry.finalStats.speed)}  ·  生命上限 ${entry.finalStats.maxHp}   |   ${formatRunDateTime(entry.timestamp)}`;
  ctx.fillText(telemetry, padX, footerY);

  // Author nameplate right-aligned
  ctx.textAlign = 'right';
  ctx.font = `800 13px ${FONT_STACK}`;
  ctx.fillStyle = theme.css.accent2;
  ctx.fillText('◈  CRAFTED BY ROMANTIC-WHITE', POSTER_W - padX, footerY);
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
