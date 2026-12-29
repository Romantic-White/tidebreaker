import type { InterceptorHullDef } from '../config/challenges.ts';
import {
  getMetaUpgradeCost,
  META_BRANCHES,
  META_UPGRADES,
  META_UPGRADES_BY_BRANCH,
  type MetaUpgradeBranch,
  type MetaUpgradeId,
} from '../config/metaUpgrades.ts';
import { getGameModeDef, type GameModeId } from '../config/modes.ts';
import {
  ALL_SYNERGY_IDS,
  CURSE_MAP,
  RELIC_MAP,
  SYNERGY_MAP,
  type SynergyId,
} from '../config/relics.ts';
import type { ThemePalette } from '../config/themes.ts';
import { UPGRADE_MAP, type UpgradeId } from '../config/upgrades.ts';
import type { ExtendedHudState } from '../sim/combatExtensions.ts';
import {
  countAffordableMetaUpgrades,
  getMetaTotalProgress,
  type MetaState,
} from '../storage/meta.ts';
import type { VisualIntensity } from '../storage/records.ts';
import {
  ARCHETYPE_ICON_MAP,
  createIconElement,
  createTitlePrismMarkElement,
  type IconName,
} from './icons.ts';
import { appendRichText, stripRichMarkup } from './richText.ts';

export type BannerVariant = 'default' | 'boss' | 'fusion' | 'anomaly';

export interface HudAnomalyState {
  readonly id: string;
  readonly name: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly plainSummary: string;
}

export interface BossHudState {
  readonly id: string;
  readonly title: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly shieldSegments: number;
  readonly maxShieldSegments?: number;
  readonly accentColor: string;
  readonly phaseThresholds?: readonly number[];
  readonly staggerTimer?: number;
}

export interface HudCombatStats {
  readonly damage: number;
  readonly fireRate: number;
  readonly critPct: number;
  readonly speed: number;
}

export interface HudActiveUpgrade {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly color: string;
}

export interface ActiveContractView {
  readonly id: string;
  readonly title: string;
  readonly target: number;
  readonly progress: number;
  readonly timer: number;
  readonly maxTimer: number;
  readonly rewardLabel: string;
  readonly completedFlash: number;
}

export interface HudSnapshot {
  readonly wave: number;
  readonly wavesUntilBoss: number;
  readonly waveProgress: number;
  readonly runTime?: number;
  readonly swarmCount?: number;
  readonly boss: BossHudState | null;
  readonly hp: number;
  readonly maxHp: number;
  readonly hpRegen?: number;
  readonly xp: number;
  readonly xpToNext: number;
  readonly level: number;
  readonly kills: number;
  readonly shards: number;
  readonly overdriveCharge: number;
  readonly overdriveActive: boolean;
  readonly overdriveTimer?: number;
  readonly dashReady: boolean;
  readonly dashPct: number;
  readonly dashCooldownSec?: number;
  readonly chainCount: number;
  readonly chainMultiplier?: number;
  readonly chainPct?: number;
  readonly stats: HudCombatStats;
  readonly activeUpgrades: readonly HudActiveUpgrade[];
  readonly anomaly?: HudAnomalyState | null;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`;
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function pad2(n: number): string {
  const v = Math.max(0, Math.floor(n));
  return v < 10 ? `0${v}` : String(v);
}

/**
 * Hydrates all static `[data-icon-slot]` placeholders and the title prism dispersion mark
 * with razor-sharp inline SVG elements from `icons.ts` (zero innerHTML parsing).
 */
export function hydrateStaticIcons(): void {
  const slots = document.querySelectorAll<HTMLElement>('[data-icon-slot]');
  slots.forEach((slot) => {
    const name = slot.dataset.iconSlot as IconName | undefined;
    if (!name) return;
    slot.textContent = '';
    slot.appendChild(createIconElement(name));
  });

  const markHost = document.getElementById('title-prism-mark');
  if (markHost) {
    markHost.textContent = '';
    markHost.appendChild(createTitlePrismMarkElement());
  }
}

/**
 * High-precision geometric 1:1 hull emblem fallback renderer for all 11 interceptor hulls.
 * Used seamlessly if `buildHullEmblemSvg` is unavailable at call time.
 */
export function buildFallbackHullSvg(hull: InterceptorHullDef): SVGSVGElement {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');

  const mk = (tag: string, attrs: Record<string, string>): SVGElement => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  svg.appendChild(
    mk('polygon', {
      points: '32,3 58,18 58,46 32,61 6,46 6,18',
      fill: 'rgba(5, 11, 18, 0.85)',
      stroke: hull.accentColor,
      'stroke-opacity': '0.45',
      'stroke-width': '1.2',
    }),
  );

  const outlines: Record<string, string> = {
    prism01: '32,10 39,27 52,48 48,51 40,42 32,45 24,42 16,51 12,48 25,27',
    auroraX: '32,21 37,29 43,10 51,26 53,39 36,41 41,53 32,49 23,53 28,41 11,39 13,26 21,10 27,29',
    heliosV: '22,12 28,12 28,25 36,25 36,12 42,12 52,28 50,49 41,52 38,44 26,44 23,52 14,49 12,28',
    tempestR: '24,10 28,10 28,25 36,25 36,10 40,10 42,24 54,36 52,46 42,42 39,51 32,48 25,51 22,42 12,46 10,36 22,24',
    hyperOmega: '32,9 46,20 54,32 46,44 32,55 18,44 10,32 18,20',
    valkyrieS: '32,12 41,22 55,34 49,42 40,38 38,51 32,47 26,51 24,38 15,42 9,34 23,22',
    bastionM: '26,12 38,12 48,18 55,25 55,40 48,47 38,52 26,52 16,47 9,40 9,25 16,18',
    chronosK: '32,9 43,23 53,23 44,36 51,49 32,43 13,49 20,36 11,23 21,23',
    reaperV: '32,10 39,24 54,19 46,38 39,52 32,45 25,52 18,38 10,19 25,24',
    mirageN: '32,9 38,24 54,16 51,32 39,34 51,48 36,44 32,54 28,44 13,48 25,34 13,32 10,16 26,24',
    novaX: '32,8 37,22 49,17 48,31 53,45 38,44 32,54 26,44 11,45 16,31 15,17 27,22',
  };

  svg.appendChild(
    mk('polygon', {
      points: outlines[hull.id] ?? outlines.prism01,
      fill: 'rgba(14, 24, 34, 0.94)',
      stroke: hull.accentColor,
      'stroke-width': '1.9',
      'stroke-linejoin': 'miter',
    }),
  );

  svg.appendChild(
    mk('polygon', {
      points: '32,26 37,32 32,38 27,32',
      fill: hull.accentColor,
    }),
  );

  return svg;
}

/**
 * Renders the direct 4-theme swatch selector matrix in the bottom-right Title Hub corner.
 */
export function renderThemeMatrix(
  container: HTMLElement,
  themes: readonly ThemePalette[],
  activeIndex: number,
  onSelect: (index: number) => void,
): void {
  container.textContent = '';
  for (let i = 0; i < themes.length; i++) {
    const theme = themes[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-chip-btn${i === activeIndex ? ' active' : ''}`;
    btn.dataset.themeIndex = String(i);
    btn.style.setProperty('--theme-c', theme.css.accent);
    btn.setAttribute('data-tip', `切换主题：${theme.zhName} (${theme.enName}) · 快捷键 F`);

    const swatch = document.createElement('span');
    swatch.className = 'theme-chip-swatch';
    const c1 = document.createElement('i');
    c1.style.background = theme.css.accent;
    const c2 = document.createElement('i');
    c2.style.background = theme.css.accent2;
    swatch.append(c1, c2);

    const code = document.createElement('span');
    code.className = 'theme-chip-code';
    code.textContent = theme.code;

    const name = document.createElement('span');
    name.textContent = theme.zhName;

    btn.append(swatch, code, name);
    btn.addEventListener('click', () => onSelect(i));
    container.appendChild(btn);
  }
}

export function syncThemeMatrixActive(container: HTMLElement, activeIndex: number): void {
  const buttons = container.querySelectorAll<HTMLButtonElement>('.theme-chip-btn');
  buttons.forEach((btn) => {
    const idx = Number(btn.dataset.themeIndex);
    btn.classList.toggle('active', idx === activeIndex);
    btn.setAttribute('aria-pressed', String(idx === activeIndex));
  });
}

/**
 * Backward-compatible theme indicator sync helper.
 */
export function syncTitleThemeIndicator(
  swatchEl: HTMLElement | null,
  labelEl: HTMLElement | null,
  theme: ThemePalette,
): void {
  if (swatchEl) swatchEl.style.background = theme.css.accent;
  if (labelEl) labelEl.textContent = `当前主题：${theme.zhName}`;
}

interface UpgradePillCache {
  readonly root: HTMLSpanElement;
  readonly dot: HTMLSpanElement;
  readonly glyphEl: HTMLSpanElement;
  readonly nameEl: HTMLSpanElement;
  readonly lvEl: HTMLSpanElement;
  level: number;
  name: string;
  color: string;
}

const META_UPGRADE_ICONS: Readonly<Record<MetaUpgradeId, IconName>> = {
  firepower: 'firepower',
  fireRate: 'arch_barrage',
  critCore: 'crit',
  vfxAmp: 'synergy',
  overclockResearch: 'overclock',
  hullArmor: 'hp',
  thruster: 'speed',
  protocolSlots: 'loadout',
  forgeDiscount: 'forge',
  relicStarter: 'relic',
  xpMagnet: 'shard',
  starterDraft: 'play',
  rerollStock: 'reroll',
  banishStock: 'banish',
  beaconBoost: 'beacon',
};

/**
 * Diff-checked DOM HUD updater. Never rebuilds innerHTML per frame and only
 * writes textContent / styles / classes when values actually change.
 */
export class HudController {
  private readonly root = document.getElementById('hud')!;
  private readonly vignetteEl = document.getElementById('hud-low-hp-vignette')!;

  // Top-Left
  private readonly lvEl = document.getElementById('hud-lv')!;
  private readonly xpFill = document.getElementById('hud-xp-fill')!;
  private readonly shardsNumEl = document.getElementById('hud-shards-num')!;
  private readonly dustNumEl = document.getElementById('hud-dust-num');
  private readonly swarmEl = document.getElementById('hud-swarm-count')!;
  private readonly grazeWrapEl = document.getElementById('hud-graze');
  private readonly grazeNumEl = document.getElementById('hud-graze-num');
  private readonly synergyStripEl = document.getElementById('hud-synergy-strip');

  // Top-Center: Wave & Boss Bar
  private readonly modeTagEl = document.getElementById('hud-mode-tag');
  private readonly waveEl = document.getElementById('hud-wave')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly bossEtaEl = document.getElementById('hud-boss-eta')!;
  private readonly waveFill = document.getElementById('hud-wave-fill')!;
  private readonly anomalyPillEl = document.getElementById('hud-anomaly-pill');
  private readonly guideStripEl = document.getElementById('hud-guide-strip');
  private readonly guideHeadlineEl = document.getElementById('hud-guide-headline');
  private readonly guideActionEl = document.getElementById('hud-guide-action');
  private guideTipTimer = 0;

  private readonly bossWrap = document.getElementById('boss-bar-wrap')!;
  private readonly bossTitleEl = document.getElementById('boss-bar-title')!;
  private readonly bossStaggerEl = document.getElementById('boss-bar-stagger');
  private readonly bossShieldPipsEl = document.getElementById('boss-bar-shield-pips');
  private readonly bossShieldEl = document.getElementById('boss-bar-shield')!;
  private readonly bossHpEl = document.getElementById('boss-bar-hp')!;
  private readonly bossGhostEl = document.getElementById('boss-bar-ghost')!;
  private readonly bossFillEl = document.getElementById('boss-bar-fill')!;
  private readonly bossNotchesEl = document.getElementById('boss-bar-notches')!;

  // Top-Right
  private readonly chainEl = document.getElementById('hud-chain')!;
  private readonly chainFill = document.getElementById('hud-chain-fill')!;
  private readonly killsEl = document.getElementById('hud-kills')!;
  private readonly btnAutoAim = document.getElementById('btn-autoaim')!;
  private readonly btnAutoAimLabel = document.getElementById('btn-autoaim-label');
  private readonly btnMute = document.getElementById('btn-mute')!;
  private readonly btnPauseTheme = document.getElementById('btn-pause-theme');
  private readonly sandboxPillEl = document.getElementById('hud-sandbox-pill');
  private readonly contractCardEl = document.getElementById('hud-contract-card');
  private readonly contractTimerEl = document.getElementById('hud-contract-timer');
  private readonly contractTitleEl = document.getElementById('hud-contract-title');
  private readonly contractProgressEl = document.getElementById('hud-contract-progress');
  private readonly contractFillEl = document.getElementById('hud-contract-fill');
  private readonly contractRewardEl = document.getElementById('hud-contract-reward');

  // Mobile Top Vitals / Compact Skills / Landscape Stats Popover
  private readonly mobileHpBlockEl = document.getElementById('hud-mobile-hp');
  private readonly mobileHpTextEl = document.getElementById('hud-mobile-hp-text');
  private readonly mobileHpRegenEl = document.getElementById('hud-mobile-hp-regen');
  private readonly mobileHpGhostEl = document.getElementById('hud-mobile-hp-ghost');
  private readonly mobileHpFillEl = document.getElementById('hud-mobile-hp-fill');
  private readonly mobileSkillsEl = document.getElementById('hud-mobile-skills');
  private readonly btnLandscapeStats = document.getElementById('btn-landscape-stats');
  private readonly lsInlineSummaryEl = document.getElementById('ls-inline-summary');
  private readonly lsPopoverEl = document.getElementById('landscape-stats-popover');
  private readonly lsStatDmgEl = document.getElementById('ls-stat-dmg');
  private readonly lsStatRateEl = document.getElementById('ls-stat-rate');
  private readonly lsStatCritEl = document.getElementById('ls-stat-crit');
  private readonly lsStatSpeedEl = document.getElementById('ls-stat-speed');
  private readonly lsStatChainEl = document.getElementById('ls-stat-chain');

  // Pause Menu Live Combat Stats Summary & Auto-Aim Label
  private readonly btnPauseAutoAimEl = document.getElementById('btn-pause-autoaim');
  private readonly pauseStatHpEl = document.getElementById('pause-stat-hp');
  private readonly pauseStatDmgEl = document.getElementById('pause-stat-dmg');
  private readonly pauseStatRateEl = document.getElementById('pause-stat-rate');
  private readonly pauseStatCritEl = document.getElementById('pause-stat-crit');
  private readonly pauseStatSpeedEl = document.getElementById('pause-stat-speed');
  private readonly pauseStatChainEl = document.getElementById('pause-stat-chain');

  // Floating Banner & Zoom Pill
  private readonly bannerEl = document.getElementById('event-banner')!;
  private readonly bannerEyebrow = document.getElementById('event-banner-eyebrow')!;
  private readonly bannerTitle = document.getElementById('event-banner-title')!;
  private readonly bannerSub = document.getElementById('event-banner-sub')!;
  private bannerTimer = 0;

  private readonly zoomPillEl = document.getElementById('zoom-indicator-pill');
  private zoomPillTimer = 0;
  private lastZoomPillText = '';

  // Bottom Optical Vitals & Relic Strip
  private readonly relicStripEl = document.getElementById('hud-relic-strip');
  private readonly levelupDockEl = document.getElementById('hud-levelup-dock');
  private readonly levelupIconEl = document.getElementById('hud-levelup-icon');
  private readonly levelupLabelEl = document.getElementById('hud-levelup-label');
  private readonly buildStripEl = document.getElementById('hud-build-strip')!;
  private readonly hpBlockEl = document.getElementById('hud-hp-block')!;
  private readonly hpTextEl = document.getElementById('hud-hp-text')!;
  private readonly tempShieldEl = document.getElementById('hud-temp-shield');
  private readonly phaseShieldsEl = document.getElementById('hud-phase-shields');
  private readonly hpRegenEl = document.getElementById('hud-hp-regen')!;
  private readonly hpGhostEl = document.getElementById('hud-hp-ghost')!;
  private readonly hpFillEl = document.getElementById('hud-hp-fill')!;
  private readonly shieldFillEl = document.getElementById('hud-shield-fill');

  private readonly dashLabel = document.getElementById('hud-dash-label')!;
  private readonly dashFill = document.getElementById('hud-dash-fill')!;
  private readonly pulseLabel = document.getElementById('hud-pulse-label');
  private readonly pulseFill = document.getElementById('hud-pulse-fill');
  private readonly odLabel = document.getElementById('hud-od-label')!;
  private readonly odFill = document.getElementById('hud-od-fill')!;
  private readonly polaritySlotEl = document.getElementById('hud-polarity-slot');
  private readonly polarityLabelEl = document.getElementById('hud-polarity-label');
  private readonly polarityAbsorbEl = document.getElementById('hud-polarity-absorb');
  private readonly polarityFillEl = document.getElementById('hud-polarity-fill');

  private readonly touchDashBtn = document.getElementById('touch-dash');
  private readonly touchDashSub = document.getElementById('touch-dash-sub');
  private readonly touchDashCdMask = document.getElementById('touch-dash-cd-mask');
  private readonly touchPulseBtn = document.getElementById('touch-pulse');
  private readonly touchPulseSub = document.getElementById('touch-pulse-sub');
  private readonly touchPulseCdMask = document.getElementById('touch-pulse-cd-mask');
  private readonly touchOdBtn = document.getElementById('touch-od');
  private readonly touchOdPct = document.getElementById('touch-od-pct');
  private readonly touchPolarityBtn = document.getElementById('touch-polarity');
  private readonly touchPolarityTitle = document.getElementById('touch-polarity-title');
  private readonly touchPolaritySub = document.getElementById('touch-polarity-sub');
  private readonly touchPolarityCdMask = document.getElementById('touch-polarity-cd-mask');

  // Live Stats Telemetry
  private readonly statDmgEl = document.getElementById('hud-stat-dmg')!;
  private readonly statRateEl = document.getElementById('hud-stat-rate')!;
  private readonly statCritEl = document.getElementById('hud-stat-crit')!;
  private readonly statSpeedEl = document.getElementById('hud-stat-speed')!;
  private readonly statChainEl = document.getElementById('hud-stat-chain')!;

  // Diff caches
  private lastVisible = false;
  private lastLv = -1;
  private lastXpPct = -1;
  private lastShards = -1;
  private lastDust = -1;
  private lastSwarm = -1;
  private lastGrazeCount = -1;
  private lastGrazeFlash = false;
  private lastModeId: GameModeId | '' = '';
  private lastWave = -1;
  private lastTimerSec = -1;
  private lastBossEtaStr = '';
  private lastBossActive = false;
  private lastWavePct = -1;
  private lastAnomalyId = '';

  private lastBossId = '';
  private lastBossTitle = '';
  private lastBossHpStr = '';
  private lastBossPct = -1;
  private lastBossAccent = '';
  private lastBossShield = -1;
  private lastBossMaxShield = -1;
  private lastBossStaggered = false;
  private bossGhostPct = 100;
  private lastBossGhostTenths = -1;

  private lastKills = -1;
  private lastChainMult = -1;
  private lastChainPct = -1;

  private lastHpStr = '';
  private lastHpPct = -1;
  private lastHpLow = false;
  private lastHpRegenStr = '';
  private lastTempShield = -1;
  private lastTempShieldPct = -1;
  private lastPhaseLayers = -1;
  private lastPhaseMax = -1;
  private hpGhostPct = 100;
  private lastHpGhostTenths = -1;
  private lastRawHp = -1;
  private hpHitFlashTimer = 0;

  private lastDashReady: boolean | null = null;
  private lastDashPct = -1;
  private lastDashCdTenths = -1;
  private lastPulseReady: boolean | null = null;
  private lastPulsePct = -1;
  private lastPulseCdTenths = -1;
  private lastOdPct = -1;
  private lastOdState = '';
  private lastOdLabel = '';

  private lastStatDmg = '';
  private lastStatRate = '';
  private lastStatCrit = '';
  private lastStatSpeed = '';
  private lastStatChain = '';
  private lastLsInlineSummary = '';

  private lastSynergySig = '';
  private lastRelicCurseSig = '';
  private lastThemeName = '';
  private lastMuted: boolean | null = null;
  private lastAutoAim: boolean | null = null;

  private lastPolarity: 0 | 1 | 2 = 0;
  private lastPolarityCdPct = -1;
  private lastPolarityAbsorbs = -1;
  private lastSandboxVisible: boolean | null = null;
  private lastContractVisible: boolean | null = null;
  private lastContractId = '';
  private lastContractProgressStr = '';
  private lastContractTimerTenths = -1;
  private lastContractFillPct = -1;
  private lastContractCompleted = false;
  private lastContractUrgent = false;

  private lastPendingLevelUps = -1;
  private lastPendingEvolutions = -1;
  private lastBankedVisible: boolean | null = null;
  private lastBankedHasEvo: boolean | null = null;
  private levelupPopTimer = 0;

  private readonly upgradePills = new Map<string, UpgradePillCache>();
  private readonly mobileUpgradePills = new Map<string, UpgradePillCache>();
  private lastBuildStripVisible = false;
  private lastActiveUpgradeCount = 0;

  constructor() {
    this.btnLandscapeStats?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.lsPopoverEl || !this.btnLandscapeStats) return;
      const opening = this.lsPopoverEl.classList.contains('hidden');
      this.lsPopoverEl.classList.toggle('hidden', !opening);
      this.btnLandscapeStats.classList.toggle('active', opening);
      this.btnLandscapeStats.setAttribute('aria-expanded', String(opening));
    });
  }

  reset(): void {
    this.bossGhostPct = 100;
    this.lastBossGhostTenths = -1;
    this.hpGhostPct = 100;
    this.lastHpGhostTenths = -1;
    this.lastRawHp = -1;
    this.hpHitFlashTimer = 0;
    this.hpBlockEl.classList.remove('hit-flash', 'low');
    this.hpFillEl.classList.remove('low');
    this.mobileHpBlockEl?.classList.remove('hit-flash', 'low');
    this.mobileHpFillEl?.classList.remove('low');
    if (this.lsPopoverEl && this.btnLandscapeStats) {
      this.lsPopoverEl.classList.add('hidden');
      this.btnLandscapeStats.classList.remove('active');
      this.btnLandscapeStats.setAttribute('aria-expanded', 'false');
    }
    this.lastBossId = '';
    this.lastBossActive = false;
    this.lastBossShield = -1;
    this.lastBossMaxShield = -1;
    this.lastBossStaggered = false;
    this.bossWrap.classList.add('hidden');
    this.bossWrap.classList.remove('is-staggered');
    this.bossStaggerEl?.classList.add('hidden');
    this.bannerTimer = 0;
    this.bannerEl.classList.add('hidden');
    this.bannerEl.classList.remove('boss-alert', 'fusion-alert', 'anomaly-alert');
    this.zoomPillTimer = 0;
    this.lastZoomPillText = '';
    if (this.zoomPillEl) {
      this.zoomPillEl.classList.add('hidden');
      this.zoomPillEl.classList.remove('fading');
    }
    this.lastAnomalyId = '';
    if (this.anomalyPillEl) {
      this.anomalyPillEl.classList.add('hidden');
      this.anomalyPillEl.textContent = '';
    }
    this.guideTipTimer = 0;
    if (this.guideStripEl) {
      this.guideStripEl.classList.add('hidden');
      this.guideStripEl.classList.remove('fading');
    }
    this.vignetteEl.classList.remove('active');
    this.lastHpLow = false;
    this.lastDashCdTenths = -1;
    this.lastPulseCdTenths = -1;
    this.lastPulseReady = null;
    this.lastPulsePct = -1;
    this.lastDust = -1;
    this.lastGrazeCount = -1;
    this.lastGrazeFlash = false;
    this.grazeWrapEl?.classList.add('hidden');
    this.grazeWrapEl?.classList.remove('flash');
    this.lastTempShield = -1;
    this.lastTempShieldPct = -1;
    this.lastPhaseLayers = -1;
    this.lastPhaseMax = -1;
    this.tempShieldEl?.classList.add('hidden');
    this.phaseShieldsEl?.classList.add('hidden');
    if (this.shieldFillEl) this.shieldFillEl.style.width = '0%';
    this.lastSynergySig = '';
    if (this.synergyStripEl) {
      this.synergyStripEl.textContent = '';
      this.synergyStripEl.classList.add('hidden');
    }
    this.lastRelicCurseSig = '';
    if (this.relicStripEl) {
      this.relicStripEl.textContent = '';
      this.relicStripEl.classList.add('hidden');
    }
    this.lastPolarity = 0;
    this.lastPolarityCdPct = -1;
    this.lastPolarityAbsorbs = -1;
    this.lastSandboxVisible = null;
    this.sandboxPillEl?.classList.add('hidden');
    this.lastContractVisible = null;
    this.lastContractId = '';
    this.lastContractProgressStr = '';
    this.lastContractTimerTenths = -1;
    this.lastContractFillPct = -1;
    this.lastContractCompleted = false;
    this.lastContractUrgent = false;
    this.contractCardEl?.classList.add('hidden');
    this.contractCardEl?.classList.remove('completed');
    this.contractTimerEl?.classList.remove('urgent');
    this.lastPendingLevelUps = -1;
    this.lastPendingEvolutions = -1;
    this.lastBankedVisible = null;
    this.lastBankedHasEvo = null;
    this.levelupPopTimer = 0;
    this.levelupDockEl?.classList.add('hidden');
    this.levelupDockEl?.classList.remove('has-evolution', 'pop');
    document.body.classList.remove('has-banked-upgrade');
  }

  showBanner(title: string, subtitle: string, variant: BannerVariant = 'default'): void {
    const isBoss = variant === 'boss';
    const isFusion = variant === 'fusion';
    const isAnomaly = variant === 'anomaly';
    this.bannerEl.classList.toggle('boss-alert', isBoss);
    this.bannerEl.classList.toggle('fusion-alert', isFusion);
    this.bannerEl.classList.toggle('anomaly-alert', isAnomaly);
    if (isBoss) {
      this.bannerEyebrow.textContent = 'WARNING // BOSS ENTITY DETECTED';
      this.bannerEyebrow.classList.remove('hidden');
    } else if (isFusion) {
      this.bannerEyebrow.textContent = 'RESONANCE // SYNERGY & FUSION';
      this.bannerEyebrow.classList.remove('hidden');
    } else if (isAnomaly) {
      this.bannerEyebrow.textContent = 'ANOMALY // SECTOR DISTORTION';
      this.bannerEyebrow.classList.remove('hidden');
    } else {
      this.bannerEyebrow.textContent = '';
      this.bannerEyebrow.classList.add('hidden');
    }
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = subtitle;
    this.bannerEl.classList.remove('hidden');
    this.bannerTimer = isBoss ? 3.5 : isFusion ? 3.4 : 2.6;
  }

  setVisible(visible: boolean): void {
    if (visible === this.lastVisible) return;
    this.lastVisible = visible;
    this.root.classList.toggle('hidden', !visible);
    if (!visible) {
      this.vignetteEl.classList.remove('active');
      document.body.classList.remove('has-banked-upgrade');
    }
  }

  /**
   * Triggers a crisp visual pop pulse on the bottom banked-upgrade dock so players
   * immediately notice a newly banked level-up or weapon evolution in peripheral vision.
   */
  triggerLevelUpBankPop(): void {
    if (!this.levelupDockEl) return;
    this.levelupDockEl.classList.remove('pop');
    void this.levelupDockEl.offsetWidth;
    this.levelupDockEl.classList.add('pop');
    this.levelupPopTimer = 0.44;
  }

  syncThemeAndMute(theme: ThemePalette, muted: boolean): void {
    const themeStr = `主题：${theme.zhName} (F)`;
    if (themeStr !== this.lastThemeName) {
      this.lastThemeName = themeStr;
      if (this.btnPauseTheme) this.btnPauseTheme.textContent = themeStr;
    }
    if (muted !== this.lastMuted) {
      this.lastMuted = muted;
      const iconHost = this.btnMute.querySelector('.hud-btn-icon');
      if (iconHost) {
        iconHost.textContent = '';
        iconHost.appendChild(createIconElement(muted ? 'sound_off' : 'sound_on'));
      }
      this.btnMute.setAttribute('aria-label', muted ? '取消静音' : '开启静音');
      this.btnMute.setAttribute('data-tip', muted ? '已静音 · 点击或按 M 恢复音频' : '切换音频静音 (M)');
    }
  }

  syncAutoAim(enabled: boolean): void {
    if (enabled === this.lastAutoAim) return;
    this.lastAutoAim = enabled;
    if (this.btnAutoAimLabel) {
      this.btnAutoAimLabel.textContent = enabled ? '自瞄' : '手瞄';
    }
    const iconHost = this.btnAutoAim.querySelector('.hud-btn-icon');
    if (iconHost) {
      iconHost.textContent = '';
      iconHost.appendChild(createIconElement(enabled ? 'aim_auto' : 'aim_manual'));
    }
    this.btnAutoAim.classList.toggle('active', enabled);
    this.btnAutoAim.setAttribute(
      'data-tip',
      enabled
        ? '自动瞄准已开启 (R) · 专注走位，战舰自动索敌开火'
        : '手动瞄准模式 (R) · 跟随鼠标瞄准，按 R 切回自动索敌',
    );
    if (this.btnPauseAutoAimEl) {
      const btn = this.btnPauseAutoAimEl;
      const baseText = enabled ? '瞄准模式：自动索敌' : '瞄准模式：鼠标手瞄';
      queueMicrotask(() => {
        btn.textContent = '';
        btn.append(document.createTextNode(baseText));
        const hint = document.createElement('span');
        hint.className = 'kbd-hint';
        hint.textContent = ' (R)';
        btn.appendChild(hint);
      });
    }
  }

  syncVisualIntensity(_level: VisualIntensity): void {
    // Visual intensity is now cleanly controlled via SettingsModal; kept as no-op for compatibility.
  }

  showContextualTip(_tipId: string, headline: string, actionHint: string): void {
    if (!this.guideStripEl || !this.guideHeadlineEl || !this.guideActionEl) return;
    this.guideHeadlineEl.textContent = headline;
    this.guideActionEl.textContent = actionHint;
    this.guideStripEl.classList.remove('hidden', 'fading');
    this.guideTipTimer = 4.8;
  }

  showZoomIndicator(userCameraZoom: number): void {
    if (!this.zoomPillEl) return;
    const pct = Math.round(userCameraZoom * 100);
    const label = `ZOOM ${pct}%`;
    if (label !== this.lastZoomPillText) {
      this.lastZoomPillText = label;
      this.zoomPillEl.textContent = label;
    }
    this.zoomPillEl.classList.remove('hidden', 'fading');
    this.zoomPillTimer = 1.2;
  }

  update(snapshot: HudSnapshot, dt: number, ext?: ExtendedHudState, bossStaggerTimer = 0): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerEl.classList.add('hidden');
      }
    }

    if (this.zoomPillTimer > 0 && this.zoomPillEl) {
      this.zoomPillTimer -= dt;
      if (this.zoomPillTimer <= 0.25) {
        this.zoomPillEl.classList.add('fading');
      }
      if (this.zoomPillTimer <= 0) {
        this.zoomPillTimer = 0;
        this.zoomPillEl.classList.add('hidden');
        this.zoomPillEl.classList.remove('fading');
      }
    }

    if (this.guideTipTimer > 0 && this.guideStripEl) {
      this.guideTipTimer -= dt;
      if (this.guideTipTimer <= 0.45) {
        this.guideStripEl.classList.add('fading');
      }
      if (this.guideTipTimer <= 0) {
        this.guideTipTimer = 0;
        this.guideStripEl.classList.add('hidden');
        this.guideStripEl.classList.remove('fading');
      }
    }

    if (this.levelupPopTimer > 0) {
      this.levelupPopTimer -= dt;
      if (this.levelupPopTimer <= 0) {
        this.levelupPopTimer = 0;
        this.levelupDockEl?.classList.remove('pop');
      }
    }

    if (!this.lastVisible) return;

    this.updateTopLeft(snapshot, ext);
    this.updateTopCenter(snapshot, dt, ext, bossStaggerTimer);
    this.updateTopRight(snapshot);
    this.updatePlayerCommandBar(snapshot, dt, ext);
    this.updateCombatStats(snapshot);
    this.updateBuildStrip(snapshot.activeUpgrades);
    if (ext) {
      this.updateSynergyIndicators(ext);
      this.updateRelicAndCurseStrip(ext);
    }
  }

  /**
   * Zero-GC diff-checked updater for Phase 2+ HUD telemetry:
   * Bipolar Phase Shift Gauge, Active Timed Tactical Contract, Sandbox Console Prompt,
   * and Banked Level-Up / Weapon Evolution Quick Dock.
   */
  syncTacticalTelemetry(
    polarity: 1 | 2,
    polarityCooldown: number,
    polarityAbsorbCount: number,
    contract: ActiveContractView | null,
    isSandbox: boolean,
    ext?: ExtendedHudState,
  ): void {
    if (!this.lastVisible) return;

    // 0. Banked Level-Up / Evolution Quick Bar (Zero-Interruption Combat)
    if (ext && this.levelupDockEl) {
      const pendingLv = Math.max(0, Math.floor(ext.pendingLevelUps ?? 0));
      const pendingEvo = Math.max(0, Math.floor(ext.pendingEvolutionPicks ?? 0));
      const total = pendingLv + pendingEvo;
      const visible = total > 0;
      const prevTotal =
        this.lastPendingLevelUps >= 0 && this.lastPendingEvolutions >= 0
          ? this.lastPendingLevelUps + this.lastPendingEvolutions
          : 0;

      if (visible !== this.lastBankedVisible) {
        this.lastBankedVisible = visible;
        this.levelupDockEl.classList.toggle('hidden', !visible);
        document.body.classList.toggle('has-banked-upgrade', visible);
      }

      if (pendingLv !== this.lastPendingLevelUps || pendingEvo !== this.lastPendingEvolutions) {
        const increased = visible && total > prevTotal;
        this.lastPendingLevelUps = pendingLv;
        this.lastPendingEvolutions = pendingEvo;

        if (visible) {
          const hasEvo = pendingEvo > 0;
          if (hasEvo !== this.lastBankedHasEvo) {
            this.lastBankedHasEvo = hasEvo;
            this.levelupDockEl.classList.toggle('has-evolution', hasEvo);
            if (this.levelupIconEl) {
              this.levelupIconEl.textContent = '';
              this.levelupIconEl.appendChild(createIconElement(hasEvo ? 'firepower' : 'overclock'));
            }
          }

          if (this.levelupLabelEl) {
            if (pendingLv > 0 && pendingEvo > 0) {
              this.levelupLabelEl.textContent =
                pendingEvo > 1
                  ? `可升级 ×${pendingLv} · 主炮进化 ×${pendingEvo}`
                  : `可升级 ×${pendingLv} · 主炮进化就绪`;
            } else if (pendingEvo > 0) {
              this.levelupLabelEl.textContent =
                pendingEvo > 1 ? `主炮进化就绪 ×${pendingEvo}` : '主炮进化就绪';
            } else {
              this.levelupLabelEl.textContent = `可升级 ×${pendingLv}`;
            }
          }

          if (increased) {
            this.triggerLevelUpBankPop();
          }
        }
      }
    }

    // 1. Sandbox Quick Console Prompt
    if (isSandbox !== this.lastSandboxVisible) {
      this.lastSandboxVisible = isSandbox;
      this.sandboxPillEl?.classList.toggle('hidden', !isSandbox);
    }

    // 2. Bipolar Phase Shift Slot (Anode 1 = Warm Gold, Cathode 2 = Ice Cyan)
    if (polarity !== this.lastPolarity) {
      this.lastPolarity = polarity;
      const isAnode = polarity === 1;
      this.polaritySlotEl?.classList.toggle('polarity-anode', isAnode);
      this.polaritySlotEl?.classList.toggle('polarity-cathode', !isAnode);
      if (this.polarityLabelEl) {
        this.polarityLabelEl.textContent = isAnode ? '阳极·炽光' : '阴极·寒晶';
      }
      this.touchPolarityBtn?.classList.toggle('polarity-anode', isAnode);
      this.touchPolarityBtn?.classList.toggle('polarity-cathode', !isAnode);
      if (this.touchPolarityTitle) {
        this.touchPolarityTitle.textContent = isAnode ? '阳相' : '阴相';
      }
    }

    const safeAbsorb = Math.max(0, Math.floor(polarityAbsorbCount));
    if (safeAbsorb !== this.lastPolarityAbsorbs) {
      this.lastPolarityAbsorbs = safeAbsorb;
      if (this.polarityAbsorbEl) {
        this.polarityAbsorbEl.textContent = `吸收 ${formatNumber(safeAbsorb)}`;
      }
      if (this.touchPolaritySub) {
        this.touchPolaritySub.textContent = `吸 ${safeAbsorb}`;
      }
    }

    // Standard 0.35s shift cooldown bar (full when ready)
    const maxCd = 0.35;
    const cdPct =
      polarityCooldown <= 0.005
        ? 100
        : Math.max(0, Math.min(100, Math.round((1 - polarityCooldown / maxCd) * 100)));
    if (cdPct !== this.lastPolarityCdPct) {
      this.lastPolarityCdPct = cdPct;
      if (this.polarityFillEl) {
        this.polarityFillEl.style.width = `${cdPct}%`;
      }
      if (this.touchPolarityCdMask) {
        this.touchPolarityCdMask.style.height = `${100 - cdPct}%`;
      }
    }

    // 3. Timed Tactical Contract Floating Bar
    const showContract = contract !== null;
    if (showContract !== this.lastContractVisible) {
      this.lastContractVisible = showContract;
      this.contractCardEl?.classList.toggle('hidden', !showContract);
      if (!showContract) {
        this.lastContractId = '';
        this.lastContractCompleted = false;
        this.lastContractUrgent = false;
        this.contractCardEl?.classList.remove('completed');
        this.contractTimerEl?.classList.remove('urgent');
      }
    }
    if (!contract) return;

    if (contract.id !== this.lastContractId) {
      this.lastContractId = contract.id;
      if (this.contractTitleEl) this.contractTitleEl.textContent = contract.title;
      if (this.contractRewardEl) this.contractRewardEl.textContent = contract.rewardLabel;
    }

    const curProg = Math.max(0, Math.floor(contract.progress));
    const target = Math.max(1, Math.floor(contract.target));
    const progStr = `${Math.min(curProg, target)} / ${target}`;
    if (progStr !== this.lastContractProgressStr) {
      this.lastContractProgressStr = progStr;
      if (this.contractProgressEl) this.contractProgressEl.textContent = progStr;
    }

    const completed = contract.completedFlash > 0 || curProg >= target;
    if (completed !== this.lastContractCompleted) {
      this.lastContractCompleted = completed;
      this.contractCardEl?.classList.toggle('completed', completed);
    }

    const timerTenths = completed ? 0 : Math.max(0, Math.ceil(contract.timer * 10));
    if (timerTenths !== this.lastContractTimerTenths) {
      this.lastContractTimerTenths = timerTenths;
      if (this.contractTimerEl) {
        this.contractTimerEl.textContent = completed
          ? 'DONE'
          : `${(timerTenths / 10).toFixed(1)}s`;
      }
    }

    const urgent = !completed && contract.timer <= 4.5;
    if (urgent !== this.lastContractUrgent) {
      this.lastContractUrgent = urgent;
      this.contractTimerEl?.classList.toggle('urgent', urgent);
    }

    const ratioPct = completed
      ? 100
      : Math.max(
          0,
          Math.min(100, Math.round((contract.timer / Math.max(0.1, contract.maxTimer)) * 100)),
        );
    if (ratioPct !== this.lastContractFillPct) {
      this.lastContractFillPct = ratioPct;
      if (this.contractFillEl) this.contractFillEl.style.width = `${ratioPct}%`;
    }
  }

  private updateTopLeft(snapshot: HudSnapshot, ext?: ExtendedHudState): void {
    if (snapshot.level !== this.lastLv) {
      this.lastLv = snapshot.level;
      this.lvEl.textContent = `LV ${pad2(snapshot.level)}`;
    }

    const xpPct = Math.max(
      0,
      Math.min(100, Math.round((snapshot.xp / Math.max(1, snapshot.xpToNext)) * 100)),
    );
    if (xpPct !== this.lastXpPct) {
      this.lastXpPct = xpPct;
      this.xpFill.style.width = `${xpPct}%`;
    }

    const shards = Math.max(0, Math.floor(snapshot.shards));
    if (shards !== this.lastShards) {
      this.lastShards = shards;
      this.shardsNumEl.textContent = formatNumber(shards);
    }

    if (ext && this.dustNumEl) {
      const dust = Math.max(0, Math.floor(ext.aetherDust));
      if (dust !== this.lastDust) {
        this.lastDust = dust;
        this.dustNumEl.textContent = formatNumber(dust);
      }
    }

    if (snapshot.swarmCount !== undefined) {
      const swarmRounded = Math.floor(Math.max(0, snapshot.swarmCount) / 10) * 10;
      if (swarmRounded !== this.lastSwarm) {
        this.lastSwarm = swarmRounded;
        this.swarmEl.textContent = `${formatNumber(snapshot.swarmCount)} 潮`;
      }
    }

    if (ext && this.grazeWrapEl && this.grazeNumEl) {
      const g = Math.max(0, Math.floor(ext.grazeCount));
      if (g !== this.lastGrazeCount) {
        this.lastGrazeCount = g;
        this.grazeNumEl.textContent = formatNumber(g);
        this.grazeWrapEl.classList.toggle('hidden', g <= 0);
      }
      const flashing = ext.grazeFlashTimer > 0;
      if (flashing !== this.lastGrazeFlash) {
        this.lastGrazeFlash = flashing;
        this.grazeWrapEl.classList.toggle('flash', flashing);
      }
    }
  }

  private updateTopCenter(
    snapshot: HudSnapshot,
    dt: number,
    ext?: ExtendedHudState,
    bossStaggerTimer = 0,
  ): void {
    if (ext && this.modeTagEl && ext.mode !== this.lastModeId) {
      this.lastModeId = ext.mode;
      const modeDef = getGameModeDef(ext.mode);
      this.modeTagEl.textContent = modeDef.shortName;
      this.modeTagEl.classList.toggle('hidden', ext.mode === 'campaign');
    }

    if (snapshot.wave !== this.lastWave) {
      this.lastWave = snapshot.wave;
      this.waveEl.textContent = `W.${pad2(snapshot.wave)}`;
    }

    if (snapshot.runTime !== undefined) {
      const timerSec = Math.max(0, Math.floor(snapshot.runTime));
      if (timerSec !== this.lastTimerSec) {
        this.lastTimerSec = timerSec;
        this.timerEl.textContent = formatTime(timerSec);
      }
    }

    const boss = snapshot.boss;
    const bossActive = boss !== null;

    const etaStr = bossActive
      ? 'BOSS ENGAGED'
      : `BOSS -${Math.max(1, snapshot.wavesUntilBoss)}W`;
    if (etaStr !== this.lastBossEtaStr) {
      this.lastBossEtaStr = etaStr;
      this.bossEtaEl.textContent = etaStr;
    }

    if (bossActive !== this.lastBossActive) {
      this.lastBossActive = bossActive;
      this.bossEtaEl.classList.toggle('boss-active', bossActive);
      this.waveFill.classList.toggle('boss-active', bossActive);
      this.bossWrap.classList.toggle('hidden', !bossActive);
      if (!bossActive) {
        this.lastBossId = '';
        if (this.lastBossStaggered) {
          this.lastBossStaggered = false;
          this.bossWrap.classList.remove('is-staggered');
          this.bossStaggerEl?.classList.add('hidden');
        }
      }
    }

    const wavePct = bossActive
      ? Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)))
      : Math.max(0, Math.min(100, Math.round(snapshot.waveProgress * 100)));
    if (wavePct !== this.lastWavePct) {
      this.lastWavePct = wavePct;
      this.waveFill.style.width = `${wavePct}%`;
    }

    const anomaly = snapshot.anomaly ?? null;
    const anomalyId = anomaly ? anomaly.id : '';
    if (anomalyId !== this.lastAnomalyId && this.anomalyPillEl) {
      this.lastAnomalyId = anomalyId;
      if (anomaly) {
        this.anomalyPillEl.textContent = `${anomaly.glyph} ${anomaly.name}`;
        this.anomalyPillEl.style.setProperty('--anomaly-c', anomaly.accentColor);
        this.anomalyPillEl.setAttribute('data-tip', `战场异象 · ${anomaly.name}\n${anomaly.plainSummary}`);
        this.anomalyPillEl.classList.remove('hidden');
      } else {
        this.anomalyPillEl.classList.add('hidden');
      }
    }

    if (!boss) return;

    const isNewBoss = boss.id !== this.lastBossId;
    if (isNewBoss) {
      this.lastBossId = boss.id;
      this.bossGhostPct = 100;
      this.lastBossGhostTenths = -1;
      this.rebuildBossNotches(boss.phaseThresholds ?? [0.66, 0.33]);
      // Preserve the loreQuote boss intro banner already emitted by Simulation.startBossIntro()
      const alreadyShowingBossBanner =
        this.bannerTimer > 0 && this.bannerEl.classList.contains('boss-alert');
      if (!alreadyShowingBossBanner) {
        this.showBanner(boss.title, `第 ${snapshot.wave} 波巨核降临 · 击破护盾锁定本体`, 'boss');
      }
    }

    if (boss.title !== this.lastBossTitle) {
      this.lastBossTitle = boss.title;
      this.bossTitleEl.textContent = boss.title;
    }

    if (boss.accentColor !== this.lastBossAccent) {
      this.lastBossAccent = boss.accentColor;
      this.bossWrap.style.setProperty('--boss-accent', boss.accentColor);
    }

    const isStaggered = Math.max(bossStaggerTimer, boss.staggerTimer ?? 0) > 0;
    if (isStaggered !== this.lastBossStaggered) {
      this.lastBossStaggered = isStaggered;
      this.bossWrap.classList.toggle('is-staggered', isStaggered);
      this.bossStaggerEl?.classList.toggle('hidden', !isStaggered);
    }

    const curHp = Math.max(0, Math.ceil(boss.hp));
    const maxHp = Math.max(1, Math.round(boss.maxHp));
    const hpStr = `${formatNumber(curHp)} / ${formatNumber(maxHp)}`;
    if (hpStr !== this.lastBossHpStr) {
      this.lastBossHpStr = hpStr;
      this.bossHpEl.textContent = hpStr;
    }

    const shield = Math.max(0, Math.floor(boss.shieldSegments));
    const maxShield = Math.max(shield, Math.floor(boss.maxShieldSegments ?? shield));
    if (shield !== this.lastBossShield || maxShield !== this.lastBossMaxShield) {
      this.lastBossShield = shield;
      this.lastBossMaxShield = maxShield;
      if (shield > 0) {
        this.bossShieldEl.textContent = `SHD ${shield}`;
        this.bossShieldEl.classList.remove('hidden');
      } else {
        this.bossShieldEl.classList.add('hidden');
      }
      if (this.bossShieldPipsEl) {
        if (maxShield > 0 && maxShield <= 12) {
          this.bossShieldPipsEl.classList.remove('hidden');
          this.bossShieldPipsEl.textContent = '';
          for (let i = 0; i < maxShield; i++) {
            const pip = document.createElement('span');
            pip.className = `boss-shield-pip${i >= shield ? ' broken' : ''}`;
            this.bossShieldPipsEl.appendChild(pip);
          }
        } else {
          this.bossShieldPipsEl.classList.add('hidden');
        }
      }
    }

    const hpPct = Math.max(0, Math.min(100, (boss.hp / maxHp) * 100));
    const hpPctRounded = Math.round(hpPct * 10) / 10;
    if (hpPctRounded !== this.lastBossPct) {
      this.lastBossPct = hpPctRounded;
      this.bossFillEl.style.width = `${hpPctRounded}%`;
    }

    if (this.bossGhostPct < hpPct) {
      this.bossGhostPct = hpPct;
    } else if (this.bossGhostPct > hpPct) {
      this.bossGhostPct = Math.max(
        hpPct,
        this.bossGhostPct - Math.max(14, (this.bossGhostPct - hpPct) * 2.6) * dt,
      );
    }
    const ghostTenths = Math.round(this.bossGhostPct * 10);
    if (ghostTenths !== this.lastBossGhostTenths) {
      this.lastBossGhostTenths = ghostTenths;
      this.bossGhostEl.style.width = `${(ghostTenths / 10).toFixed(1)}%`;
    }
  }

  private rebuildBossNotches(thresholds: readonly number[]): void {
    this.bossNotchesEl.textContent = '';
    for (const ratio of thresholds) {
      if (ratio <= 0 || ratio >= 1) continue;
      const notch = document.createElement('span');
      notch.className = 'boss-phase-notch';
      notch.style.left = `${(ratio * 100).toFixed(1)}%`;
      this.bossNotchesEl.appendChild(notch);
    }
  }

  private updateTopRight(snapshot: HudSnapshot): void {
    const chainMult =
      snapshot.chainMultiplier ?? Math.max(1, 1 + Math.floor(snapshot.chainCount / 12));
    if (chainMult !== this.lastChainMult) {
      this.lastChainMult = chainMult;
      this.chainEl.textContent = `CHAIN ×${chainMult}`;
    }

    const chainPct =
      snapshot.chainPct !== undefined
        ? Math.max(0, Math.min(100, Math.round(snapshot.chainPct)))
        : snapshot.chainCount > 0
          ? 100
          : 0;
    if (chainPct !== this.lastChainPct) {
      this.lastChainPct = chainPct;
      this.chainFill.style.width = `${chainPct}%`;
    }

    if (snapshot.kills !== this.lastKills) {
      this.lastKills = snapshot.kills;
      this.killsEl.textContent = `${formatNumber(snapshot.kills)} KILLS`;
    }
  }

  private updatePlayerCommandBar(snapshot: HudSnapshot, dt: number, ext?: ExtendedHudState): void {
    // Player HP
    const curHp = Math.max(0, Math.ceil(snapshot.hp));
    const maxHp = Math.max(1, Math.round(snapshot.maxHp));
    const hpStr = `${curHp} / ${maxHp}`;
    if (hpStr !== this.lastHpStr) {
      this.lastHpStr = hpStr;
      this.hpTextEl.textContent = hpStr;
      if (this.mobileHpTextEl) this.mobileHpTextEl.textContent = hpStr;
      if (this.pauseStatHpEl) this.pauseStatHpEl.textContent = hpStr;
    }

    // Temp Shield & Phase Shield Diamonds
    if (ext) {
      const tempShield = Math.max(0, Math.round(ext.tempShield));
      if (tempShield !== this.lastTempShield) {
        this.lastTempShield = tempShield;
        if (this.tempShieldEl) {
          this.tempShieldEl.textContent = `+${tempShield} 盾`;
          this.tempShieldEl.classList.toggle('hidden', tempShield <= 0);
        }
      }
      const shieldPct = Math.max(0, Math.min(100, Math.round((tempShield / maxHp) * 100)));
      if (shieldPct !== this.lastTempShieldPct) {
        this.lastTempShieldPct = shieldPct;
        if (this.shieldFillEl) this.shieldFillEl.style.width = `${shieldPct}%`;
      }

      const layers = Math.max(0, Math.floor(ext.phaseShieldLayers));
      const maxLayers = Math.max(layers, Math.floor(ext.phaseShieldMax));
      if (layers !== this.lastPhaseLayers || maxLayers !== this.lastPhaseMax) {
        this.lastPhaseLayers = layers;
        this.lastPhaseMax = maxLayers;
        if (this.phaseShieldsEl) {
          if (maxLayers > 0) {
            this.phaseShieldsEl.classList.remove('hidden');
            this.phaseShieldsEl.textContent = '';
            const cap = Math.min(maxLayers, 8);
            for (let i = 0; i < cap; i++) {
              const d = document.createElement('span');
              d.className = `phase-diamond${i >= layers ? ' empty' : ''}`;
              this.phaseShieldsEl.appendChild(d);
            }
          } else {
            this.phaseShieldsEl.classList.add('hidden');
          }
        }
      }
    }

    const regen = snapshot.hpRegen ?? 0;
    const regenStr = regen > 0.01 ? `+${regen.toFixed(1)}/s` : '';
    if (regenStr !== this.lastHpRegenStr) {
      this.lastHpRegenStr = regenStr;
      this.hpRegenEl.textContent = regenStr;
      this.hpRegenEl.classList.toggle('hidden', regenStr.length === 0);
      if (this.mobileHpRegenEl) {
        this.mobileHpRegenEl.textContent = regenStr;
        this.mobileHpRegenEl.classList.toggle('hidden', regenStr.length === 0);
      }
    }

    const hpPct = Math.max(0, Math.min(100, (snapshot.hp / maxHp) * 100));
    const hpPctRounded = Math.round(hpPct * 10) / 10;
    if (hpPctRounded !== this.lastHpPct) {
      this.lastHpPct = hpPctRounded;
      const widthStr = `${hpPctRounded}%`;
      this.hpFillEl.style.width = widthStr;
      if (this.mobileHpFillEl) this.mobileHpFillEl.style.width = widthStr;
    }

    if (this.hpGhostPct < hpPct) {
      this.hpGhostPct = hpPct;
    } else if (this.hpGhostPct > hpPct) {
      this.hpGhostPct = Math.max(
        hpPct,
        this.hpGhostPct - Math.max(18, (this.hpGhostPct - hpPct) * 3.2) * dt,
      );
    }
    const hpGhostTenths = Math.round(this.hpGhostPct * 10);
    if (hpGhostTenths !== this.lastHpGhostTenths) {
      this.lastHpGhostTenths = hpGhostTenths;
      const ghostStr = `${(hpGhostTenths / 10).toFixed(1)}%`;
      this.hpGhostEl.style.width = ghostStr;
      if (this.mobileHpGhostEl) this.mobileHpGhostEl.style.width = ghostStr;
    }

    const hpLow = hpPct <= 30 && snapshot.hp > 0;
    if (hpLow !== this.lastHpLow) {
      this.lastHpLow = hpLow;
      this.hpFillEl.classList.toggle('low', hpLow);
      this.hpBlockEl.classList.toggle('low', hpLow);
      this.mobileHpFillEl?.classList.toggle('low', hpLow);
      this.mobileHpBlockEl?.classList.toggle('low', hpLow);
      this.vignetteEl.classList.toggle('active', hpLow);
    }

    if (this.lastRawHp > 0 && snapshot.hp < this.lastRawHp - 0.1) {
      this.hpHitFlashTimer = 0.32;
      this.hpBlockEl.classList.add('hit-flash');
      this.mobileHpBlockEl?.classList.add('hit-flash');
    }
    this.lastRawHp = snapshot.hp;
    if (this.hpHitFlashTimer > 0) {
      this.hpHitFlashTimer -= dt;
      if (this.hpHitFlashTimer <= 0) {
        this.hpHitFlashTimer = 0;
        this.hpBlockEl.classList.remove('hit-flash');
        this.mobileHpBlockEl?.classList.remove('hit-flash');
      }
    }

    // Dash
    const dashPct = Math.max(0, Math.min(100, Math.round(snapshot.dashPct)));
    const dashCdTenths = snapshot.dashReady
      ? 0
      : Math.max(1, Math.ceil((snapshot.dashCooldownSec ?? 0) * 10));
    if (snapshot.dashReady !== this.lastDashReady) {
      this.lastDashReady = snapshot.dashReady;
      this.dashLabel.textContent = snapshot.dashReady ? '冲刺就绪' : '冲刺充能';
      this.dashLabel.classList.toggle('ready', snapshot.dashReady);
      this.touchDashBtn?.classList.toggle('ready', snapshot.dashReady);
    }
    if (dashPct !== this.lastDashPct) {
      this.lastDashPct = dashPct;
      this.dashFill.style.width = `${dashPct}%`;
      if (this.touchDashCdMask) {
        this.touchDashCdMask.style.height = `${100 - dashPct}%`;
      }
    }
    if (dashCdTenths !== this.lastDashCdTenths) {
      this.lastDashCdTenths = dashCdTenths;
      if (this.touchDashSub) {
        this.touchDashSub.textContent =
          dashCdTenths <= 0 ? '就绪' : `${(dashCdTenths / 10).toFixed(1)}s`;
      }
    }

    // Tactical Pulse (E / Left Click)
    if (ext) {
      const pulseReady = ext.tacticalPulseReady;
      const pulseMax = Math.max(0.1, ext.tacticalPulseMaxCooldown);
      const pulsePct = pulseReady
        ? 100
        : Math.max(0, Math.min(100, Math.round((1 - ext.tacticalPulseCooldown / pulseMax) * 100)));
      const pulseCdTenths = pulseReady
        ? 0
        : Math.max(1, Math.ceil(ext.tacticalPulseCooldown * 10));

      if (pulseReady !== this.lastPulseReady) {
        this.lastPulseReady = pulseReady;
        if (this.pulseLabel) {
          this.pulseLabel.textContent = pulseReady ? '脉冲就绪' : '脉冲充能';
          this.pulseLabel.classList.toggle('ready', pulseReady);
        }
        this.touchPulseBtn?.classList.toggle('ready', pulseReady);
      }
      if (pulsePct !== this.lastPulsePct) {
        this.lastPulsePct = pulsePct;
        if (this.pulseFill) this.pulseFill.style.width = `${pulsePct}%`;
        if (this.touchPulseCdMask) this.touchPulseCdMask.style.height = `${100 - pulsePct}%`;
      }
      if (pulseCdTenths !== this.lastPulseCdTenths) {
        this.lastPulseCdTenths = pulseCdTenths;
        if (this.touchPulseSub) {
          this.touchPulseSub.textContent =
            pulseCdTenths <= 0 ? '就绪' : `${(pulseCdTenths / 10).toFixed(1)}s`;
        }
      }
    }

    // Overdrive
    const odPct = Math.max(0, Math.min(100, Math.round(snapshot.overdriveCharge)));
    const odState = snapshot.overdriveActive ? 'active' : odPct >= 100 ? 'ready' : 'charging';
    const odText = snapshot.overdriveActive
      ? snapshot.overdriveTimer !== undefined
        ? `过载 ${Math.ceil(snapshot.overdriveTimer)}s`
        : '过载激活'
      : odPct >= 100
        ? '过载就绪'
        : `过载 ${odPct}%`;

    if (odText !== this.lastOdLabel) {
      this.lastOdLabel = odText;
      this.odLabel.textContent = odText;
      if (this.touchOdPct) {
        this.touchOdPct.textContent = snapshot.overdriveActive
          ? snapshot.overdriveTimer !== undefined
            ? `${Math.ceil(snapshot.overdriveTimer)}s`
            : '激活'
          : odPct >= 100
            ? '就绪'
            : `${odPct}%`;
      }
    }
    if (odPct !== this.lastOdPct) {
      this.lastOdPct = odPct;
      this.odFill.style.width = `${odPct}%`;
    }
    if (odState !== this.lastOdState) {
      this.lastOdState = odState;
      const isReady = odState === 'ready';
      const isActive = odState === 'active';
      this.odLabel.classList.toggle('ready', isReady);
      this.odLabel.classList.toggle('active', isActive);
      this.odFill.classList.toggle('ready', isReady);
      this.odFill.classList.toggle('active', isActive);
      this.touchOdBtn?.classList.toggle('ready', isReady);
      this.touchOdBtn?.classList.toggle('active', isActive);
    }
  }

  private updateCombatStats(snapshot: HudSnapshot): void {
    const { damage, fireRate, critPct, speed } = snapshot.stats;
    const dmgStr = Number.isInteger(damage) ? `${damage}` : damage.toFixed(1);
    const rateStr = `${fireRate.toFixed(1)}/s`;
    const critStr = `${Math.round(critPct)}%`;
    const speedStr = `${Math.round(speed)}`;
    const chainMult =
      snapshot.chainMultiplier ?? Math.max(1, 1 + Math.floor(snapshot.chainCount / 12));
    const chainStr = `x${chainMult}`;

    if (dmgStr !== this.lastStatDmg) {
      this.lastStatDmg = dmgStr;
      this.statDmgEl.textContent = dmgStr;
      if (this.lsStatDmgEl) this.lsStatDmgEl.textContent = dmgStr;
      if (this.pauseStatDmgEl) this.pauseStatDmgEl.textContent = dmgStr;
    }
    if (rateStr !== this.lastStatRate) {
      this.lastStatRate = rateStr;
      this.statRateEl.textContent = rateStr;
      if (this.lsStatRateEl) this.lsStatRateEl.textContent = rateStr;
      if (this.pauseStatRateEl) this.pauseStatRateEl.textContent = rateStr;
    }
    if (critStr !== this.lastStatCrit) {
      this.lastStatCrit = critStr;
      this.statCritEl.textContent = critStr;
      if (this.lsStatCritEl) this.lsStatCritEl.textContent = critStr;
      if (this.pauseStatCritEl) this.pauseStatCritEl.textContent = critStr;
    }
    if (speedStr !== this.lastStatSpeed) {
      this.lastStatSpeed = speedStr;
      this.statSpeedEl.textContent = speedStr;
      if (this.lsStatSpeedEl) this.lsStatSpeedEl.textContent = speedStr;
      if (this.pauseStatSpeedEl) this.pauseStatSpeedEl.textContent = speedStr;
    }
    if (chainStr !== this.lastStatChain) {
      this.lastStatChain = chainStr;
      this.statChainEl.textContent = chainStr;
      if (this.lsStatChainEl) this.lsStatChainEl.textContent = chainStr;
      if (this.pauseStatChainEl) this.pauseStatChainEl.textContent = chainStr;
    }

    if (this.lsInlineSummaryEl) {
      const summary = `火${Math.round(damage)} 速${fireRate.toFixed(1)} 暴${critStr} 连${chainStr}`;
      if (summary !== this.lastLsInlineSummary) {
        this.lastLsInlineSummary = summary;
        this.lsInlineSummaryEl.textContent = summary;
      }
    }
  }

  private updateSynergyIndicators(ext: ExtendedHudState): void {
    if (!this.synergyStripEl) return;
    let sig = '';
    for (let i = 0; i < ALL_SYNERGY_IDS.length; i++) {
      const id = ALL_SYNERGY_IDS[i];
      const tier = ext.synergyTiers[id];
      if (tier > 0) sig += `${id}:${tier},`;
    }
    if (sig === this.lastSynergySig) return;
    this.lastSynergySig = sig;

    this.synergyStripEl.textContent = '';
    if (!sig) {
      this.synergyStripEl.classList.add('hidden');
      return;
    }

    this.synergyStripEl.classList.remove('hidden');
    for (let i = 0; i < ALL_SYNERGY_IDS.length; i++) {
      const synId: SynergyId = ALL_SYNERGY_IDS[i];
      const tier = ext.synergyTiers[synId];
      if (tier <= 0) continue;
      const def = SYNERGY_MAP[synId];
      const tierDef = def.tiers[tier - 1];
      const badge = document.createElement('span');
      badge.className = 'syn-badge';
      badge.dataset.archetype = def.archetype;
      badge.style.setProperty('--syn-c', def.accentColor);
      badge.appendChild(createIconElement(ARCHETYPE_ICON_MAP[def.archetype]));
      const nameSpan = document.createElement('span');
      nameSpan.textContent = def.archetype;
      const tierSpan = document.createElement('span');
      tierSpan.className = 'syn-badge-tier';
      tierSpan.textContent = `${tierDef.threshold}`;
      badge.append(nameSpan, tierSpan);
      badge.setAttribute(
        'data-tip',
        `${def.name} · ${tierDef.threshold}阶【${tierDef.title}】\n${tierDef.summary}`,
      );
      this.synergyStripEl.appendChild(badge);
    }
  }

  private updateRelicAndCurseStrip(ext: ExtendedHudState): void {
    if (!this.relicStripEl) return;
    const sig = `${ext.ownedRelics.join(',')}|${ext.activeCurses.join(',')}`;
    if (sig === this.lastRelicCurseSig) return;
    this.lastRelicCurseSig = sig;

    this.relicStripEl.textContent = '';
    if (ext.ownedRelics.length === 0 && ext.activeCurses.length === 0) {
      this.relicStripEl.classList.add('hidden');
      return;
    }

    this.relicStripEl.classList.remove('hidden');
    const maxRelicsShown = 6;
    for (let i = 0; i < Math.min(ext.ownedRelics.length, maxRelicsShown); i++) {
      const def = RELIC_MAP[ext.ownedRelics[i]];
      if (!def) continue;
      const pip = document.createElement('span');
      pip.className = 'hud-relic-pip';
      pip.dataset.tone = def.rarity;
      pip.appendChild(createIconElement('relic'));
      const txt = document.createElement('span');
      txt.textContent = def.name;
      pip.appendChild(txt);
      pip.setAttribute('data-tip', `${def.name}\n${def.summary}`);
      this.relicStripEl.appendChild(pip);
    }
    if (ext.ownedRelics.length > maxRelicsShown) {
      const more = document.createElement('span');
      more.className = 'hud-relic-pip';
      more.dataset.tone = 'common';
      more.textContent = `+${ext.ownedRelics.length - maxRelicsShown}`;
      this.relicStripEl.appendChild(more);
    }
    for (let i = 0; i < ext.activeCurses.length; i++) {
      const cdef = CURSE_MAP[ext.activeCurses[i]];
      if (!cdef) continue;
      const pip = document.createElement('span');
      pip.className = 'hud-relic-pip';
      pip.dataset.tone = 'curse';
      pip.appendChild(createIconElement('curse'));
      const txt = document.createElement('span');
      txt.textContent = cdef.name;
      pip.appendChild(txt);
      pip.setAttribute(
        'data-tip',
        `禁忌契约 · ${cdef.name}\n收益：${cdef.upsideText}\n代价：${cdef.downsideText}`,
      );
      this.relicStripEl.appendChild(pip);
    }
  }

  private syncUpgradePillContainer(
    container: HTMLElement,
    cacheMap: Map<string, UpgradePillCache>,
    upgrades: readonly HudActiveUpgrade[],
  ): void {
    const activeIds = new Set<string>();
    for (let i = 0; i < upgrades.length; i++) {
      const u = upgrades[i];
      if (u.level <= 0) continue;
      activeIds.add(u.id);

      let pill = cacheMap.get(u.id);
      if (!pill) {
        const root = document.createElement('span');
        root.className = 'upgrade-pill';
        const dot = document.createElement('span');
        dot.className = 'upgrade-pill-dot';
        const glyphEl = document.createElement('span');
        glyphEl.className = 'upgrade-pill-glyph';
        glyphEl.textContent = UPGRADE_MAP[u.id as UpgradeId]?.glyph ?? '◈';
        const nameEl = document.createElement('span');
        nameEl.className = 'upgrade-pill-name';
        const lvEl = document.createElement('span');
        lvEl.className = 'upgrade-pill-lv';
        root.append(dot, glyphEl, nameEl, lvEl);
        container.appendChild(root);
        pill = { root, dot, glyphEl, nameEl, lvEl, level: -1, name: '', color: '' };
        cacheMap.set(u.id, pill);
      }

      if (pill.color !== u.color) {
        pill.color = u.color;
        pill.root.style.setProperty('--pill-color', u.color);
      }
      if (pill.name !== u.name) {
        pill.name = u.name;
        pill.nameEl.textContent = u.name;
      }
      if (pill.level !== u.level) {
        pill.level = u.level;
        pill.lvEl.textContent = `L${u.level}`;
      }
    }

    for (const [id, pill] of cacheMap) {
      if (!activeIds.has(id)) {
        pill.root.remove();
        cacheMap.delete(id);
      }
    }
  }

  private updateBuildStrip(upgrades: readonly HudActiveUpgrade[]): void {
    let activeCount = 0;
    let dirty = false;

    for (let i = 0; i < upgrades.length; i++) {
      const u = upgrades[i];
      if (u.level <= 0) continue;
      activeCount++;
      const cached = this.upgradePills.get(u.id);
      if (
        !cached ||
        cached.level !== u.level ||
        cached.name !== u.name ||
        cached.color !== u.color
      ) {
        dirty = true;
      }
    }

    if (activeCount !== this.lastActiveUpgradeCount) {
      dirty = true;
    }

    if (!dirty) return;
    this.lastActiveUpgradeCount = activeCount;

    const shouldShow = activeCount > 0;
    if (shouldShow !== this.lastBuildStripVisible) {
      this.lastBuildStripVisible = shouldShow;
      this.buildStripEl.classList.toggle('hidden', !shouldShow);
      this.mobileSkillsEl?.classList.toggle('hidden', !shouldShow);
    }

    this.syncUpgradePillContainer(this.buildStripEl, this.upgradePills, upgrades);
    if (this.mobileSkillsEl) {
      this.syncUpgradePillContainer(this.mobileSkillsEl, this.mobileUpgradePills, upgrades);
    }
  }
}

type MetaBranchFilter = 'all' | MetaUpgradeBranch;

/**
 * Event-driven controller for the Title Hub wallet/records,
 * 3-Branch Starport Tech Tree Modal (#meta-overlay), and End-of-Run shard banner.
 */
export class MetaHubController {
  private readonly metaOverlay = document.getElementById('meta-overlay')!;
  private readonly metaBranchTabs = document.getElementById('meta-branch-tabs')!;
  private readonly metaGrid = document.getElementById('meta-upgrade-grid')!;
  private readonly metaWalletValue = document.getElementById('meta-wallet-value')!;
  private readonly metaSummaryText = document.getElementById('meta-summary-text')!;

  private readonly titleShardsValue = document.getElementById('title-shards-value')!;
  private readonly titleBestWave = document.getElementById('title-best-wave')!;
  private readonly titleBestKills = document.getElementById('title-best-kills')!;
  private readonly titleBestBosses = document.getElementById('title-best-bosses')!;
  private readonly titleMetaProgress = document.getElementById('title-meta-progress')!;
  private readonly btnOpenMeta = document.getElementById('btn-open-meta')!;
  private readonly btnMetaBadge = document.getElementById('btn-meta-badge')!;

  private readonly endShardsEarned = document.getElementById('end-shards-earned')!;
  private readonly endShardsTotal = document.getElementById('end-shards-total')!;
  private readonly btnEndMeta = document.getElementById('btn-end-meta')!;
  private readonly btnEndMetaBadge = document.getElementById('btn-end-meta-badge')!;

  private onPurchaseCb: ((id: MetaUpgradeId) => void) | null = null;
  private activeBranch: MetaBranchFilter = 'all';
  private lastMeta: MetaState | null = null;

  syncTitleHub(meta: MetaState): void {
    this.lastMeta = meta;
    const progress = getMetaTotalProgress(meta);
    const affordableCount = countAffordableMetaUpgrades(meta);

    this.titleShardsValue.textContent = formatNumber(meta.shards);
    this.titleBestWave.textContent = `W.${pad2(meta.bestWave)}`;
    this.titleBestKills.textContent = formatNumber(meta.bestKills);
    this.titleBestBosses.textContent = formatNumber(meta.bestBosses);
    this.titleMetaProgress.textContent = `${progress.current}/${progress.max}`;

    const hasAffordable = affordableCount > 0;
    this.btnOpenMeta.classList.toggle('affordable', hasAffordable);
    this.btnMetaBadge.classList.toggle('hidden', !hasAffordable);
    if (hasAffordable) {
      this.btnMetaBadge.textContent = String(affordableCount);
    }
  }

  syncEndSettlement(meta: MetaState, shardsEarned: number): void {
    this.lastMeta = meta;
    const affordableCount = countAffordableMetaUpgrades(meta);
    this.endShardsEarned.textContent = `+${formatNumber(shardsEarned)}`;
    this.endShardsTotal.textContent = formatNumber(meta.shards);

    const hasAffordable = affordableCount > 0;
    this.btnEndMeta.classList.toggle('affordable', hasAffordable);
    this.btnEndMetaBadge.classList.toggle('hidden', !hasAffordable);
    if (hasAffordable) {
      this.btnEndMetaBadge.textContent = `${affordableCount} 项`;
    }
  }

  openMetaModal(meta: MetaState, onPurchase: (id: MetaUpgradeId) => void): void {
    this.onPurchaseCb = onPurchase;
    this.lastMeta = meta;
    this.renderMetaModal(meta);
    this.metaOverlay.classList.remove('hidden');
  }

  refreshMetaModal(meta: MetaState): void {
    this.syncTitleHub(meta);
    if (this.isMetaModalOpen()) {
      this.renderMetaModal(meta);
    }
  }

  closeMetaModal(): void {
    this.metaOverlay.classList.add('hidden');
  }

  isMetaModalOpen(): boolean {
    return !this.metaOverlay.classList.contains('hidden');
  }

  private countBranchAffordable(meta: MetaState, branch: MetaBranchFilter): number {
    const list = branch === 'all' ? META_UPGRADES : META_UPGRADES_BY_BRANCH[branch];
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const def = list[i];
      const cost = getMetaUpgradeCost(def.id, meta.levels[def.id] ?? 0);
      if (cost !== null && meta.shards >= cost) n++;
    }
    return n;
  }

  private renderBranchTabs(meta: MetaState): void {
    this.metaBranchTabs.textContent = '';

    const tabs: readonly { id: MetaBranchFilter; label: string; color: string; count: number }[] = [
      { id: 'all', label: '全部分支', color: 'var(--accent)', count: META_UPGRADES.length },
      ...META_BRANCHES.map((b) => ({
        id: b.id as MetaBranchFilter,
        label: b.name,
        color: b.accentColor,
        count: META_UPGRADES_BY_BRANCH[b.id].length,
      })),
    ];

    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `meta-branch-tab${this.activeBranch === t.id ? ' active' : ''}`;
      btn.style.setProperty('--branch-c', t.color);
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.activeBranch === t.id));

      const dot = document.createElement('span');
      dot.className = 'meta-branch-dot';
      const lbl = document.createElement('span');
      lbl.textContent = t.label;
      const cnt = document.createElement('span');
      cnt.className = 'meta-branch-count';
      cnt.textContent = `(${t.count})`;
      btn.append(dot, lbl, cnt);

      const aff = this.countBranchAffordable(meta, t.id);
      if (aff > 0) {
        const pip = document.createElement('span');
        pip.className = 'meta-branch-pip';
        pip.textContent = String(aff);
        btn.appendChild(pip);
      }

      btn.addEventListener('click', () => {
        if (this.activeBranch === t.id) return;
        this.activeBranch = t.id;
        if (this.lastMeta) this.renderMetaModal(this.lastMeta);
      });

      this.metaBranchTabs.appendChild(btn);
    }
  }

  private renderMetaModal(meta: MetaState): void {
    const progress = getMetaTotalProgress(meta);
    this.metaWalletValue.textContent = formatNumber(meta.shards);
    this.metaSummaryText.textContent = `已点亮 ${progress.current} / ${progress.max} 级星港科技`;
    this.renderBranchTabs(meta);
    this.metaGrid.textContent = '';

    const items =
      this.activeBranch === 'all'
        ? META_UPGRADES
        : META_UPGRADES_BY_BRANCH[this.activeBranch];

    for (const def of items) {
      const level = meta.levels[def.id] ?? 0;
      const cost = getMetaUpgradeCost(def.id, level);
      const isMaxed = cost === null;
      const canBuy = !isMaxed && meta.shards >= cost;
      const branchDef = META_BRANCHES.find((b) => b.id === def.branch);

      const card = document.createElement('div');
      card.className = `meta-card${isMaxed ? ' maxed' : canBuy ? ' can-buy' : ''}`;
      card.style.setProperty('--meta-color', def.accentColor);
      card.setAttribute('data-tip', `${def.name}\n${stripRichMarkup(def.summary)}`);

      const top = document.createElement('div');
      top.className = 'meta-card-top';

      const identity = document.createElement('div');
      identity.className = 'meta-card-identity';

      const glyph = document.createElement('div');
      glyph.className = 'meta-glyph';
      glyph.appendChild(createIconElement(META_UPGRADE_ICONS[def.id]));

      const titles = document.createElement('div');
      titles.className = 'meta-card-titles';
      const nameEl = document.createElement('div');
      nameEl.className = 'meta-card-name';
      nameEl.textContent = def.name;
      const branchTag = document.createElement('div');
      branchTag.className = 'meta-card-branch-tag';
      branchTag.textContent = `${branchDef?.name ?? ''} // ${def.enName}`;
      titles.append(nameEl, branchTag);

      identity.append(glyph, titles);

      const lvBadge = document.createElement('span');
      lvBadge.className = 'meta-level-badge';
      lvBadge.textContent = `Lv.${level}/${def.maxLevel}`;

      top.append(identity, lvBadge);

      // Segmented pips for <= 10 maxLevel; crisp continuous bar for 50-level Overclock Research
      let progEl: HTMLElement;
      if (def.maxLevel <= 10) {
        const pips = document.createElement('div');
        pips.className = 'meta-pips';
        for (let i = 0; i < def.maxLevel; i++) {
          const pip = document.createElement('span');
          pip.className = `meta-pip${i < level ? ' filled' : ''}`;
          pips.appendChild(pip);
        }
        progEl = pips;
      } else {
        const bar = document.createElement('div');
        bar.className = 'meta-progress-bar';
        const fill = document.createElement('div');
        fill.className = 'meta-progress-fill';
        fill.style.width = `${Math.min(100, (level / Math.max(1, def.maxLevel)) * 100).toFixed(1)}%`;
        bar.appendChild(fill);
        progEl = bar;
      }

      const bottom = document.createElement('div');
      bottom.className = 'meta-card-bottom';

      // Single concise current -> next comparison line (zero duplicated verbose copy)
      const compareEl = document.createElement('div');
      compareEl.className = 'meta-effect-compare';
      if (isMaxed) {
        appendRichText(compareEl, def.describeCurrent(level));
      } else if (level <= 0) {
        appendRichText(compareEl, def.describeNext(1));
      } else {
        appendRichText(compareEl, def.describeCurrent(level));
        const arrow = document.createElement('span');
        arrow.className = 'meta-arrow';
        arrow.textContent = '→';
        compareEl.appendChild(arrow);
        appendRichText(compareEl, def.describeNext(level + 1));
      }

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = `meta-buy-btn${isMaxed ? ' maxed-btn' : ''}`;
      if (isMaxed) {
        buyBtn.textContent = 'MAX';
        buyBtn.disabled = true;
      } else {
        buyBtn.appendChild(createIconElement('shard'));
        const costSpan = document.createElement('span');
        costSpan.textContent = formatNumber(cost);
        buyBtn.appendChild(costSpan);
        buyBtn.disabled = !canBuy;
        buyBtn.addEventListener('click', () => {
          this.onPurchaseCb?.(def.id);
        });
      }

      bottom.append(compareEl, buyBtn);
      card.append(top, progEl, bottom);
      this.metaGrid.appendChild(card);
    }
  }
}
