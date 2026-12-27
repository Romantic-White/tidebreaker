import {
  getMetaUpgradeCost,
  META_UPGRADES,
  MetaUpgradeId,
} from '../config/metaUpgrades.ts';
import { ThemePalette } from '../config/themes.ts';
import { UPGRADE_MAP, UpgradeId } from '../config/upgrades.ts';
import { VISUAL_INTENSITY_LABELS, VisualIntensity } from '../storage/records.ts';
import { setRichText } from './richText.ts';
import {
  countAffordableMetaUpgrades,
  getMetaTotalProgress,
  MetaState,
} from '../storage/meta.ts';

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
  private readonly shardsEl = document.getElementById('hud-shards')!;
  private readonly swarmEl = document.getElementById('hud-swarm-count')!;

  // Top-Center: Wave & Boss Bar
  private readonly waveEl = document.getElementById('hud-wave')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly bossEtaEl = document.getElementById('hud-boss-eta')!;
  private readonly waveFill = document.getElementById('hud-wave-fill')!;
  private readonly anomalyPillEl = document.getElementById('hud-anomaly-pill');

  private readonly bossWrap = document.getElementById('boss-bar-wrap')!;
  private readonly bossTitleEl = document.getElementById('boss-bar-title')!;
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
  private readonly btnOverdrive = document.getElementById('btn-overdrive')!;
  private readonly btnTheme = document.getElementById('btn-theme')!;
  private readonly btnVfxIntensity = document.getElementById('btn-vfx-intensity')!;
  private readonly btnMute = document.getElementById('btn-mute')!;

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

  // Floating Banner
  private readonly bannerEl = document.getElementById('event-banner')!;
  private readonly bannerEyebrow = document.getElementById('event-banner-eyebrow')!;
  private readonly bannerTitle = document.getElementById('event-banner-title')!;
  private readonly bannerSub = document.getElementById('event-banner-sub')!;
  private bannerTimer = 0;

  // Floating Zoom Indicator Pill (1.2s auto-fade)
  private readonly zoomPillEl = document.getElementById('zoom-indicator-pill');
  private zoomPillTimer = 0;
  private lastZoomPillText = '';

  // Bottom-Center Player Command Dock
  private readonly buildStripEl = document.getElementById('hud-build-strip')!;
  private readonly hpBlockEl = document.getElementById('hud-hp-block')!;
  private readonly hpTextEl = document.getElementById('hud-hp-text')!;
  private readonly hpRegenEl = document.getElementById('hud-hp-regen')!;
  private readonly hpGhostEl = document.getElementById('hud-hp-ghost')!;
  private readonly hpFillEl = document.getElementById('hud-hp-fill')!;

  private readonly dashLabel = document.getElementById('hud-dash-label')!;
  private readonly dashFill = document.getElementById('hud-dash-fill')!;
  private readonly odLabel = document.getElementById('hud-od-label')!;
  private readonly odFill = document.getElementById('hud-od-fill')!;
  private readonly touchDashBtn = document.getElementById('touch-dash');
  private readonly touchDashSub = document.getElementById('touch-dash-sub');
  private readonly touchDashCdMask = document.getElementById('touch-dash-cd-mask');
  private readonly touchOdBtn = document.getElementById('touch-od');
  private readonly touchOdPct = document.getElementById('touch-od-pct');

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
  private lastSwarm = -1;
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
  private bossGhostPct = 100;
  private lastBossGhostTenths = -1;

  private lastKills = -1;
  private lastChainMult = -1;
  private lastChainPct = -1;

  private lastHpStr = '';
  private lastHpPct = -1;
  private lastHpLow = false;
  private lastHpRegenStr = '';
  private hpGhostPct = 100;
  private lastHpGhostTenths = -1;
  private lastRawHp = -1;
  private hpHitFlashTimer = 0;

  private lastDashReady: boolean | null = null;
  private lastDashPct = -1;
  private lastDashCdTenths = -1;
  private lastOdPct = -1;
  private lastOdState = '';
  private lastOdLabel = '';

  private lastStatDmg = '';
  private lastStatRate = '';
  private lastStatCrit = '';
  private lastStatSpeed = '';
  private lastStatChain = '';
  private lastLsInlineSummary = '';

  private lastThemeName = '';
  private lastMuted: boolean | null = null;
  private lastAutoAim: boolean | null = null;
  private lastVisualIntensity: VisualIntensity | null = null;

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
    this.hpBlockEl.classList.remove('hit-flash');
    this.mobileHpBlockEl?.classList.remove('hit-flash', 'low');
    this.mobileHpFillEl?.classList.remove('low');
    if (this.lsPopoverEl && this.btnLandscapeStats) {
      this.lsPopoverEl.classList.add('hidden');
      this.btnLandscapeStats.classList.remove('active');
      this.btnLandscapeStats.setAttribute('aria-expanded', 'false');
    }
    this.lastBossId = '';
    this.lastBossActive = false;
    this.bossWrap.classList.add('hidden');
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
    this.vignetteEl.classList.remove('active');
    this.hpBlockEl.classList.remove('low');
    this.hpFillEl.classList.remove('low');
    this.lastHpLow = false;
    this.lastDashCdTenths = -1;
  }

  showBanner(title: string, subtitle: string, variant: BannerVariant = 'default'): void {
    const isBoss = variant === 'boss';
    const isFusion = variant === 'fusion';
    const isAnomaly = variant === 'anomaly';
    this.bannerEl.classList.toggle('boss-alert', isBoss);
    this.bannerEl.classList.toggle('fusion-alert', isFusion);
    this.bannerEl.classList.toggle('anomaly-alert', isAnomaly);
    if (isBoss) {
      this.bannerEyebrow.textContent = '⚠ 首领降临';
      this.bannerEyebrow.classList.remove('hidden');
    } else if (isFusion) {
      this.bannerEyebrow.textContent = '✦ 双技高阶融合达成';
      this.bannerEyebrow.classList.remove('hidden');
    } else if (isAnomaly) {
      this.bannerEyebrow.textContent = '⚡ 战场空间异象激活';
      this.bannerEyebrow.classList.remove('hidden');
    } else {
      this.bannerEyebrow.textContent = '';
      this.bannerEyebrow.classList.add('hidden');
    }
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = subtitle;
    this.bannerEl.classList.remove('hidden');
    this.bannerTimer = isFusion ? 3.5 : isBoss ? 3.2 : 2.6;
  }

  setVisible(visible: boolean): void {
    if (visible === this.lastVisible) return;
    this.lastVisible = visible;
    this.root.classList.toggle('hidden', !visible);
    if (!visible) {
      this.vignetteEl.classList.remove('active');
    }
  }

  syncThemeAndMute(theme: ThemePalette, muted: boolean): void {
    const label = `${theme.zhName} · F`;
    if (label !== this.lastThemeName) {
      this.lastThemeName = label;
      this.btnTheme.textContent = label;
    }
    if (muted !== this.lastMuted) {
      this.lastMuted = muted;
      this.btnMute.textContent = muted ? '静' : '声';
    }
  }

  syncAutoAim(enabled: boolean): void {
    if (enabled === this.lastAutoAim) return;
    this.lastAutoAim = enabled;
    if (this.btnAutoAimLabel) {
      this.btnAutoAimLabel.textContent = enabled ? '自瞄' : '手瞄';
    } else {
      this.btnAutoAim.textContent = enabled ? '自瞄 · R' : '手瞄 · R';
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

  syncVisualIntensity(level: VisualIntensity): void {
    if (level === this.lastVisualIntensity) return;
    this.lastVisualIntensity = level;
    const label = VISUAL_INTENSITY_LABELS[level];
    this.btnVfxIntensity.textContent = `光效：${label}`;
    this.btnVfxIntensity.classList.toggle('active', level === 'surge');
    const tip =
      level === 'surge'
        ? '光效：狂潮（极致棱镜炫光）· 点击切换'
        : level === 'radiant'
          ? '光效：璀璨（均衡高光）· 点击切换'
          : '光效：标准（柔和低辉光）· 点击切换';
    this.btnVfxIntensity.setAttribute('data-tip', tip);
  }

  showZoomIndicator(userCameraZoom: number): void {
    if (!this.zoomPillEl) return;
    const pct = Math.round(userCameraZoom * 100);
    const label = `视野缩放 ${pct}%`;
    if (label !== this.lastZoomPillText) {
      this.lastZoomPillText = label;
      this.zoomPillEl.textContent = label;
    }
    this.zoomPillEl.classList.remove('hidden', 'fading');
    this.zoomPillTimer = 1.2;
  }

  update(snapshot: HudSnapshot, dt: number): void {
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

    if (!this.lastVisible) return;

    this.updateTopLeft(snapshot);
    this.updateTopCenter(snapshot, dt);
    this.updateTopRight(snapshot);
    this.updatePlayerCommandBar(snapshot, dt);
    this.updateCombatStats(snapshot);
    this.updateBuildStrip(snapshot.activeUpgrades);
  }

  private updateTopLeft(snapshot: HudSnapshot): void {
    if (snapshot.level !== this.lastLv) {
      this.lastLv = snapshot.level;
      this.lvEl.textContent = `LV ${snapshot.level}`;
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
      this.shardsEl.textContent = `◈ ${formatNumber(shards)} 潮晶`;
    }

    if (snapshot.swarmCount !== undefined) {
      const swarmRounded = Math.floor(Math.max(0, snapshot.swarmCount) / 10) * 10;
      if (swarmRounded !== this.lastSwarm) {
        this.lastSwarm = swarmRounded;
        this.swarmEl.textContent = `${formatNumber(snapshot.swarmCount)} 潮`;
      }
    }
  }

  private updateTopCenter(snapshot: HudSnapshot, dt: number): void {
    if (snapshot.wave !== this.lastWave) {
      this.lastWave = snapshot.wave;
      this.waveEl.textContent = `第 ${snapshot.wave} 波`;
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
      ? '首领战进行中'
      : `距首领还剩 ${Math.max(1, snapshot.wavesUntilBoss)} 波`;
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
      }
    }

    const wavePct = bossActive
      ? Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)))
      : Math.max(0, Math.min(100, Math.round(snapshot.waveProgress * 100)));
    if (wavePct !== this.lastWavePct) {
      this.lastWavePct = wavePct;
      this.waveFill.style.width = `${wavePct}%`;
    }

    // Non-intrusive Wave Anomaly indicator pill
    const anomaly = snapshot.anomaly ?? null;
    const anomalyId = anomaly ? anomaly.id : '';
    if (anomalyId !== this.lastAnomalyId && this.anomalyPillEl) {
      this.lastAnomalyId = anomalyId;
      if (anomaly) {
        this.anomalyPillEl.textContent = `${anomaly.glyph} 异象：${anomaly.name}`;
        this.anomalyPillEl.style.setProperty('--anomaly-c', anomaly.accentColor);
        this.anomalyPillEl.setAttribute('data-tip', anomaly.plainSummary);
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
      this.showBanner(`【${boss.title}】`, `第 ${snapshot.wave} 波首领现身 · 集中火力击破`, 'boss');
    }

    const titleText = `【${boss.title}】`;
    if (titleText !== this.lastBossTitle) {
      this.lastBossTitle = titleText;
      this.bossTitleEl.textContent = titleText;
    }

    if (boss.accentColor !== this.lastBossAccent) {
      this.lastBossAccent = boss.accentColor;
      this.bossWrap.style.setProperty('--boss-accent', boss.accentColor);
    }

    const curHp = Math.max(0, Math.ceil(boss.hp));
    const maxHp = Math.max(1, Math.round(boss.maxHp));
    const hpStr = `${formatNumber(curHp)} / ${formatNumber(maxHp)}`;
    if (hpStr !== this.lastBossHpStr) {
      this.lastBossHpStr = hpStr;
      this.bossHpEl.textContent = hpStr;
    }

    const shield = Math.max(0, Math.floor(boss.shieldSegments));
    if (shield !== this.lastBossShield) {
      this.lastBossShield = shield;
      if (shield > 0) {
        this.bossShieldEl.textContent = `护盾 ${shield}`;
        this.bossShieldEl.classList.remove('hidden');
      } else {
        this.bossShieldEl.classList.add('hidden');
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
      this.bossGhostPct = Math.max(hpPct, this.bossGhostPct - Math.max(14, (this.bossGhostPct - hpPct) * 2.6) * dt);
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
      this.chainEl.textContent = `连锁 x${chainMult}`;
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
      this.killsEl.textContent = `击破 ${formatNumber(snapshot.kills)}`;
    }
  }

  private updatePlayerCommandBar(snapshot: HudSnapshot, dt: number): void {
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
      this.hpGhostPct = Math.max(hpPct, this.hpGhostPct - Math.max(18, (this.hpGhostPct - hpPct) * 3.2) * dt);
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

    // Brief crimson hit-flash border pulse on the HP bar whenever player takes damage
    if (this.lastRawHp > 0 && snapshot.hp < this.lastRawHp - 0.1) {
      this.hpHitFlashTimer = 0.36;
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
        this.touchDashSub.textContent = dashCdTenths <= 0 ? '就绪' : `${(dashCdTenths / 10).toFixed(1)}s`;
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
      this.btnOverdrive.classList.toggle('ready', isReady);
      this.btnOverdrive.classList.toggle('active', isActive);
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
        pill.lvEl.textContent = `Lv.${u.level}`;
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
    // Fast check: count active (level > 0) and see if anything changed
    let activeCount = 0;
    let dirty = false;

    for (let i = 0; i < upgrades.length; i++) {
      const u = upgrades[i];
      if (u.level <= 0) continue;
      activeCount++;
      const cached = this.upgradePills.get(u.id);
      if (!cached || cached.level !== u.level || cached.name !== u.name || cached.color !== u.color) {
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

/**
 * Syncs the compact clickable theme indicator pill on the Title Hub.
 */
export function syncTitleThemeIndicator(
  swatchEl: HTMLElement,
  labelEl: HTMLElement,
  theme: ThemePalette,
): void {
  swatchEl.style.background = theme.css.accent;
  labelEl.textContent = `当前主题：${theme.zhName}`;
}

/**
 * Event-driven controller for the Roguelite Title Hub wallet/records,
 * Starport Meta-Progression Modal (#meta-overlay), and End-of-Run shard banner.
 */
export class MetaHubController {
  private readonly metaOverlay = document.getElementById('meta-overlay')!;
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

  syncTitleHub(meta: MetaState): void {
    const progress = getMetaTotalProgress(meta);
    const affordableCount = countAffordableMetaUpgrades(meta);

    this.titleShardsValue.textContent = formatNumber(meta.shards);
    this.titleBestWave.textContent = `第 ${meta.bestWave} 波`;
    this.titleBestKills.textContent = formatNumber(meta.bestKills);
    this.titleBestBosses.textContent = `${formatNumber(meta.bestBosses)} 位`;
    this.titleMetaProgress.textContent = `${progress.current} / ${progress.max}`;

    const hasAffordable = affordableCount > 0;
    this.btnOpenMeta.classList.toggle('affordable', hasAffordable);
    this.btnMetaBadge.classList.toggle('hidden', !hasAffordable);
    if (hasAffordable) {
      this.btnMetaBadge.textContent = `${affordableCount} 项可强化`;
    }
  }

  syncEndSettlement(meta: MetaState, shardsEarned: number): void {
    const affordableCount = countAffordableMetaUpgrades(meta);
    this.endShardsEarned.textContent = `◈ +${formatNumber(shardsEarned)}`;
    this.endShardsTotal.textContent = formatNumber(meta.shards);

    const hasAffordable = affordableCount > 0;
    this.btnEndMeta.classList.toggle('affordable', hasAffordable);
    this.btnEndMetaBadge.classList.toggle('hidden', !hasAffordable);
    if (hasAffordable) {
      this.btnEndMetaBadge.textContent = `${affordableCount} 项可强化`;
    }
  }

  openMetaModal(meta: MetaState, onPurchase: (id: MetaUpgradeId) => void): void {
    this.onPurchaseCb = onPurchase;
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

  private renderMetaModal(meta: MetaState): void {
    const progress = getMetaTotalProgress(meta);
    this.metaWalletValue.textContent = formatNumber(meta.shards);
    this.metaSummaryText.textContent = `已激活 ${progress.current} / ${progress.max} 项星港永久强化`;
    this.metaGrid.textContent = '';

    for (const def of META_UPGRADES) {
      const level = meta.levels[def.id] ?? 0;
      const cost = getMetaUpgradeCost(def.id, level);
      const isMaxed = cost === null;
      const canBuy = !isMaxed && meta.shards >= cost;

      const card = document.createElement('div');
      card.className = `meta-card${isMaxed ? ' maxed' : canBuy ? ' can-buy' : ''}`;
      card.style.setProperty('--meta-color', def.accentColor);

      const top = document.createElement('div');
      top.className = 'meta-card-top';

      const identity = document.createElement('div');
      identity.className = 'meta-card-identity';

      const glyph = document.createElement('div');
      glyph.className = 'meta-glyph';
      glyph.textContent = def.glyph;

      const textWrap = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'meta-card-name';
      nameEl.textContent = def.name;
      const summaryEl = document.createElement('div');
      summaryEl.className = 'meta-card-summary';
      setRichText(summaryEl, def.summary);
      textWrap.append(nameEl, summaryEl);

      identity.append(glyph, textWrap);

      const lvBadge = document.createElement('span');
      lvBadge.className = 'meta-level-badge';
      lvBadge.textContent = `Lv.${level} / ${def.maxLevel}`;

      top.append(identity, lvBadge);

      const pips = document.createElement('div');
      pips.className = 'meta-pips';
      for (let i = 0; i < def.maxLevel; i++) {
        const pip = document.createElement('span');
        pip.className = `meta-pip${i < level ? ' filled' : ''}`;
        pips.appendChild(pip);
      }

      const bottom = document.createElement('div');
      bottom.className = 'meta-card-bottom';

      const effectLines = document.createElement('div');
      effectLines.className = 'meta-effect-lines';
      const curLine = document.createElement('span');
      curLine.className = 'meta-effect-cur';
      setRichText(curLine, `当前：${def.describeCurrent(level)}`);
      effectLines.appendChild(curLine);

      if (!isMaxed) {
        const nextLine = document.createElement('span');
        nextLine.className = 'meta-effect-next';
        setRichText(nextLine, `下级：${def.describeNext(level + 1)}`);
        effectLines.appendChild(nextLine);
      }

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = `meta-buy-btn${isMaxed ? ' maxed-btn' : ''}`;
      if (isMaxed) {
        buyBtn.textContent = '已满级';
        buyBtn.disabled = true;
      } else {
        buyBtn.textContent = `◈ ${formatNumber(cost)}`;
        buyBtn.disabled = !canBuy;
        buyBtn.addEventListener('click', () => {
          this.onPurchaseCb?.(def.id);
        });
      }

      bottom.append(effectLines, buyBtn);
      card.append(top, pips, bottom);
      this.metaGrid.appendChild(card);
    }
  }
}
