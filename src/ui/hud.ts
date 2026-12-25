import { getPhaseConfig, TOTAL_CORES_TO_WIN } from '../config/phases.ts';
import { ThemePalette } from '../config/themes.ts';
import { GameSimulation } from '../sim/simulation.ts';

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Diff-checked DOM HUD updater. Never rebuilds innerHTML per frame and only
 * touches textContent / widths when displayed values actually change.
 */
export class HudController {
  private readonly root = document.getElementById('hud')!;
  private readonly lvEl = document.getElementById('hud-lv')!;
  private readonly xpFill = document.getElementById('hud-xp-fill')!;
  private readonly coresEl = document.getElementById('hud-cores')!;
  private readonly swarmEl = document.getElementById('hud-swarm-count')!;

  private readonly phaseEl = document.getElementById('hud-phase')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly coreEtaEl = document.getElementById('hud-core-eta')!;

  private readonly odLabel = document.getElementById('hud-od-label')!;
  private readonly odFill = document.getElementById('hud-od-fill')!;
  private readonly killsEl = document.getElementById('hud-kills')!;
  private readonly btnOverdrive = document.getElementById('btn-overdrive')!;
  private readonly btnTheme = document.getElementById('btn-theme')!;
  private readonly btnMute = document.getElementById('btn-mute')!;

  private readonly hpText = document.getElementById('hud-hp-text')!;
  private readonly hpFill = document.getElementById('hud-hp-fill')!;
  private readonly contagEl = document.getElementById('hud-contagion')!;
  private readonly pierceEl = document.getElementById('hud-pierce')!;
  private readonly bladesEl = document.getElementById('hud-blades')!;

  private readonly chainEl = document.getElementById('hud-chain')!;
  private readonly chainFill = document.getElementById('hud-chain-fill')!;
  private readonly dashLabel = document.getElementById('hud-dash-label')!;
  private readonly dashFill = document.getElementById('hud-dash-fill')!;

  private readonly bannerEl = document.getElementById('event-banner')!;
  private readonly bannerTitle = document.getElementById('event-banner-title')!;
  private readonly bannerSub = document.getElementById('event-banner-sub')!;
  private bannerTimer = 0;

  // Cached primitive states to skip redundant DOM writes
  private lastVisible = false;
  private lastLv = -1;
  private lastXpPct = -1;
  private lastCores = '';
  private lastSwarm = -1;
  private lastPhase = '';
  private lastTimerSec = -1;
  private lastCoreEta = '';
  private lastCoreActive = false;
  private lastOdPct = -1;
  private lastOdState = '';
  private lastKills = -1;
  private lastHpStr = '';
  private lastHpPct = -1;
  private lastHpLow = false;
  private lastContag = -1;
  private lastPierce = -1;
  private lastBlades = -1;
  private lastChainMult = -1;
  private lastChainPct = -1;
  private lastDashReady = true;
  private lastDashPct = -1;
  private lastThemeName = '';
  private lastMuted: boolean | null = null;

  showBanner(title: string, subtitle: string): void {
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = subtitle;
    this.bannerEl.classList.remove('hidden');
    this.bannerTimer = 2.8;
  }

  setVisible(visible: boolean): void {
    if (visible === this.lastVisible) return;
    this.lastVisible = visible;
    this.root.classList.toggle('hidden', !visible);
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

  update(sim: GameSimulation, dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerEl.classList.add('hidden');
      }
    }

    if (!this.lastVisible) return;

    // Top-Left
    if (sim.level !== this.lastLv) {
      this.lastLv = sim.level;
      this.lvEl.textContent = `LV ${sim.level}`;
    }
    const xpPct = Math.min(100, Math.round((sim.xp / Math.max(1, sim.xpToNext)) * 100));
    if (xpPct !== this.lastXpPct) {
      this.lastXpPct = xpPct;
      this.xpFill.style.width = `${xpPct}%`;
    }
    const coresStr = sim.endless
      ? `潮核 ${sim.coresDestroyed} / ∞`
      : `潮核 ${sim.coresDestroyed} / ${TOTAL_CORES_TO_WIN}`;
    if (coresStr !== this.lastCores) {
      this.lastCores = coresStr;
      this.coresEl.textContent = coresStr;
    }
    const swarmRounded = Math.floor(sim.enemies.count / 10) * 10;
    if (swarmRounded !== this.lastSwarm) {
      this.lastSwarm = swarmRounded;
      this.swarmEl.textContent = `${formatNumber(sim.enemies.count)} 潮`;
    }

    // Top-Center
    const phaseLabel = getPhaseConfig(sim.phaseIndex).label;
    if (phaseLabel !== this.lastPhase) {
      this.lastPhase = phaseLabel;
      this.phaseEl.textContent = phaseLabel;
    }
    const timerSec = Math.floor(sim.runTime);
    if (timerSec !== this.lastTimerSec) {
      this.lastTimerSec = timerSec;
      this.timerEl.textContent = formatTime(timerSec);
    }
    const coreActive = sim.activeCoreIndex >= 0;
    const etaStr = coreActive
      ? '潮核已降临 · 击破装甲核心'
      : `潮核降临 ${Math.max(0, Math.ceil(sim.coreCountdown))}s`;
    if (etaStr !== this.lastCoreEta) {
      this.lastCoreEta = etaStr;
      this.coreEtaEl.textContent = etaStr;
    }
    if (coreActive !== this.lastCoreActive) {
      this.lastCoreActive = coreActive;
      this.coreEtaEl.classList.toggle('active', coreActive);
    }

    // Top-Right
    const odPct = Math.round(sim.overdriveCharge);
    const odState = sim.overdriveActive ? 'active' : odPct >= 100 ? 'ready' : 'charging';
    if (odPct !== this.lastOdPct || odState !== this.lastOdState) {
      this.lastOdPct = odPct;
      this.odFill.style.width = `${odPct}%`;
      this.odLabel.textContent = sim.overdriveActive
        ? `深潜 ${Math.ceil(sim.overdriveTimer)}s`
        : odPct >= 100
          ? '过载就绪'
          : `过载 ${odPct}%`;
    }
    if (odState !== this.lastOdState) {
      this.lastOdState = odState;
      this.odLabel.classList.toggle('ready', odState === 'ready');
      this.odLabel.classList.toggle('active', odState === 'active');
      this.btnOverdrive.classList.toggle('ready', odState === 'ready');
      this.btnOverdrive.classList.toggle('active', odState === 'active');
    }

    if (sim.kills !== this.lastKills) {
      this.lastKills = sim.kills;
      this.killsEl.textContent = `击破 ${formatNumber(sim.kills)}`;
    }

    // Bottom-Left: HP
    const hpCur = Math.ceil(sim.player.hp);
    const hpMax = Math.round(sim.player.maxHp);
    const hpStr = `${hpCur} / ${hpMax}`;
    if (hpStr !== this.lastHpStr) {
      this.lastHpStr = hpStr;
      this.hpText.textContent = hpStr;
    }
    const hpPct = Math.max(0, Math.min(100, Math.round((sim.player.hp / Math.max(1, sim.player.maxHp)) * 100)));
    if (hpPct !== this.lastHpPct) {
      this.lastHpPct = hpPct;
      this.hpFill.style.width = `${hpPct}%`;
    }
    const hpLow = hpPct <= 30;
    if (hpLow !== this.lastHpLow) {
      this.lastHpLow = hpLow;
      this.hpFill.classList.toggle('low', hpLow);
    }

    // Bottom-Center: Core Paths
    if (sim.build.contagion !== this.lastContag) {
      this.lastContag = sim.build.contagion;
      this.contagEl.textContent = String(sim.build.contagion);
    }
    if (sim.build.pierce !== this.lastPierce) {
      this.lastPierce = sim.build.pierce;
      this.pierceEl.textContent = String(sim.build.pierce);
    }
    if (sim.build.blades !== this.lastBlades) {
      this.lastBlades = sim.build.blades;
      this.bladesEl.textContent = String(sim.build.blades);
    }

    // Bottom-Right: Chain & Dash
    const chainMult = sim.getChainMultiplier();
    if (chainMult !== this.lastChainMult) {
      this.lastChainMult = chainMult;
      this.chainEl.textContent = `连锁 x${chainMult}`;
    }
    const chainPct =
      sim.chainCount > 0
        ? Math.max(0, Math.min(100, Math.round((sim.chainTimer / Math.max(0.1, sim.chainMaxTimer)) * 100)))
        : 0;
    if (chainPct !== this.lastChainPct) {
      this.lastChainPct = chainPct;
      this.chainFill.style.width = `${chainPct}%`;
    }

    const dashReady = sim.player.dashCooldown <= 0.01;
    const dashPct = dashReady
      ? 100
      : Math.max(
          0,
          Math.min(100, Math.round((1 - sim.player.dashCooldown / Math.max(0.1, sim.player.dashMaxCooldown)) * 100)),
        );
    if (dashReady !== this.lastDashReady) {
      this.lastDashReady = dashReady;
      this.dashLabel.textContent = dashReady ? '冲刺就绪' : '冲刺充能';
      this.dashLabel.classList.toggle('ready', dashReady);
    }
    if (dashPct !== this.lastDashPct) {
      this.lastDashPct = dashPct;
      this.dashFill.style.width = `${dashPct}%`;
    }
  }
}
