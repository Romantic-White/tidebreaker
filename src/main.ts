import './styles.css';
import { SoundSynth } from './audio/synth.ts';
import { CAMPAIGN_FINAL_WAVE } from './config/bosses.ts';
import {
  ChallengeId,
  computeChallengeModifiers,
  getHullDef,
  HullId,
  loadActiveChallenges,
  loadSelectedHull,
  syncMilestoneUnlockedHulls,
} from './config/challenges.ts';
import { MetaUpgradeId } from './config/metaUpgrades.ts';
import { applyThemeCss, THEMES } from './config/themes.ts';
import {
  getFusionHintForCandidate,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  UpgradeId,
} from './config/upgrades.ts';
import { APP_VERSION } from './config/version.ts';
import { createRenderer } from './render/renderer.ts';
import { renderSharePoster } from './render/sharePoster.ts';
import { GameSimulation, InputState } from './sim/simulation.ts';
import {
  flushCodex,
  getCodexEntryLabel,
  getCodexProgress,
  recordBossEncounter,
  recordBossKill,
  recordEnemyEncounter,
  recordEnemyKill,
  recordUpgradePicked,
  recordUpgradeSeen,
  seedCodexFromLeaderboard,
} from './storage/codex.ts';
import {
  createRunId,
  getLeaderboardRank,
  LeaderboardRunEntry,
  loadLeaderboard,
  recordLeaderboardRun,
} from './storage/leaderboard.ts';
import {
  commitRunToMeta,
  computeMetaBonuses,
  loadMeta,
  purchaseMetaUpgrade,
  saveMeta,
} from './storage/meta.ts';
import {
  commitRunStats,
  loadRecords,
  saveRecords,
  VISUAL_INTENSITY_ORDER,
  VisualIntensity,
} from './storage/records.ts';
import { SavePayloadData } from './storage/saveTransfer.ts';
import {
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  computeEffectiveCameraZoom,
  loadVisualSettings,
  saveVisualSettings,
  VISUAL_PRESETS,
  VisualSettings,
} from './storage/visualSettings.ts';
import { ChallengeLoadoutSnapshot, ChallengeModal } from './ui/challengeModal.ts';
import { CodexModal } from './ui/codexModal.ts';
import {
  formatNumber,
  formatTime,
  HudController,
  MetaHubController,
  syncTitleThemeIndicator,
} from './ui/hud.ts';
import { LeaderboardModalController } from './ui/leaderboardModal.ts';
import { setRichText } from './ui/richText.ts';
import { SettingsModal, SettingsTabId } from './ui/settingsModal.ts';
import { initGameTooltips } from './ui/tooltip.ts';
import {
  isFullscreenActive,
  onFullscreenChange,
  renderFullscreenIcon,
  toggleFullscreen,
} from './utils/fullscreen.ts';

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = createRenderer(canvas);

  let records = loadRecords();
  let metaState = loadMeta();
  let visualSettings: VisualSettings = loadVisualSettings();
  let themeIndex = records.themeIndex;
  let currentTheme = THEMES[themeIndex];
  applyThemeCss(currentTheme);

  // Seed Codex gently from saved Top-50 runs & sync milestone hulls
  seedCodexFromLeaderboard(loadLeaderboard());
  syncMilestoneUnlockedHulls({
    totalKills: records.totalKills,
    bestKills: metaState.bestKills,
    bestWave: metaState.bestWave,
    bestBosses: metaState.bestBosses,
  });
  let selectedHull: HullId = loadSelectedHull();
  let activeChallenges: ChallengeId[] = loadActiveChallenges();

  const audio = new SoundSynth(records.muted);
  const sim = new GameSimulation(audio, currentTheme);
  sim.setWalletShards(metaState.shards);
  sim.setScreenShakeScale(visualSettings.screenShake);
  sim.setRunLoadout(selectedHull, activeChallenges);
  renderer.setVisualSettings(visualSettings);

  const hud = new HudController();
  const metaHub = new MetaHubController();
  const leaderboardModal = new LeaderboardModalController();
  let autoPausedByModal = false;
  let syncOverlaysRef = (): void => {};

  const codexModal = new CodexModal({
    onClose: () => {
      if (autoPausedByModal && sim.mode === 'paused') {
        autoPausedByModal = false;
        sim.mode = 'playing';
      }
      syncOverlaysRef();
    },
  });
  const settingsModal = new SettingsModal({
    onChange: (nextSettings, nextIntensity) => {
      applyLiveVisualSettings(nextSettings, nextIntensity);
    },
    onToggleMute: () => {
      toggleMute();
    },
    onCycleTheme: () => {
      audio.unlock();
      setThemeByIndex(themeIndex + 1);
    },
    onSaveApplied: (applied) => {
      handleSaveApplied(applied);
    },
    onSaveReset: (fresh) => {
      handleSaveApplied(fresh);
    },
    onToast: (msg) => {
      showToast(msg);
    },
    onClose: () => {
      if (autoPausedByModal && sim.mode === 'paused') {
        autoPausedByModal = false;
        sim.mode = 'playing';
      }
      syncOverlaysRef();
    },
  });
  const challengeModal = new ChallengeModal();
  initGameTooltips();

  const codexToastStack = document.getElementById('codex-toast-stack')!;
  function showDiscoveryToast(label: string, accent = '✦'): void {
    const item = document.createElement('div');
    item.className = 'codex-toast';
    item.textContent = `${accent} 图鉴点亮：${label}`;
    codexToastStack.appendChild(item);
    while (codexToastStack.children.length > 3) {
      codexToastStack.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      item.classList.add('fading');
      window.setTimeout(() => item.remove(), 260);
    }, 2700);
  }

  const btnCodexBadge = document.getElementById('btn-codex-badge')!;
  const btnChallengeLabel = document.getElementById('btn-challenge-label')!;
  const btnChallengeBadge = document.getElementById('btn-challenge-badge')!;

  function syncCodexTitleBadge(): void {
    const prog = getCodexProgress();
    btnCodexBadge.textContent = `${prog.discovered}/${prog.total}`;
  }

  function syncChallengeTitleBadge(): void {
    const hull = getHullDef(selectedHull);
    const mods = computeChallengeModifiers(activeChallenges);
    btnChallengeLabel.textContent =
      selectedHull === 'prism01' ? '出击配置' : `配置 · ${hull.name}`;
    if (mods.activeCount > 0) {
      btnChallengeBadge.textContent = `×${mods.shardBonusMult.toFixed(2)}`;
      btnChallengeBadge.classList.remove('hidden');
    } else {
      btnChallengeBadge.classList.add('hidden');
    }
  }

  const toastNotice = document.getElementById('toast-notice')!;
  let toastTimer = 0;

  function showToast(message: string): void {
    toastNotice.textContent = message;
    toastNotice.classList.remove('hidden');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastNotice.classList.add('hidden');
      toastTimer = 0;
    }, 3200);
  }

  function exportPosterWithToast(entry: LeaderboardRunEntry, rank: number | null): void {
    audio.unlock();
    const res = renderSharePoster(entry, rank, true);
    showToast(`◈ 已生成并下载战报海报 · ${res.filename}`);
  }

  // Overlays & Controls
  const overlayTitle = document.getElementById('overlay-title')!;
  const overlayLevelUp = document.getElementById('overlay-levelup')!;
  const overlayPause = document.getElementById('overlay-pause')!;
  const overlayEnd = document.getElementById('overlay-end')!;
  const overlayConfirm = document.getElementById('confirm-overlay')!;
  const confirmTitleEl = document.getElementById('confirm-title')!;
  const confirmBodyEl = document.getElementById('confirm-body')!;
  const btnConfirmCancel = document.getElementById('btn-confirm-cancel')!;
  const btnConfirmOk = document.getElementById('btn-confirm-ok')!;
  let confirmAction: (() => void) | null = null;

  function isConfirmOpen(): boolean {
    return !overlayConfirm.classList.contains('hidden');
  }

  function closeConfirmModal(): void {
    overlayConfirm.classList.add('hidden');
    confirmAction = null;
  }

  function openConfirmModal(opts: {
    title: string;
    body: string;
    okLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
  }): void {
    confirmTitleEl.textContent = opts.title;
    confirmBodyEl.textContent = opts.body;
    btnConfirmOk.textContent = opts.okLabel;
    btnConfirmCancel.textContent = opts.cancelLabel ?? '继续战斗';
    confirmAction = opts.onConfirm;
    overlayConfirm.classList.remove('hidden');
  }
  const btnTitleTheme = document.getElementById('btn-title-theme')!;
  const titleThemeSwatch = document.getElementById('title-theme-swatch')!;
  const titleThemeLabel = document.getElementById('title-theme-label')!;
  const draftPanel = document.getElementById('draft-panel')!;
  const draftEyebrow = document.getElementById('draft-eyebrow')!;
  const draftTitle = document.getElementById('draft-title')!;
  const draftCards = document.getElementById('draft-cards')!;
  const endEyebrow = document.getElementById('end-eyebrow')!;
  const endTitle = document.getElementById('end-title')!;
  const endDesc = document.getElementById('end-desc')!;
  const endStats = document.getElementById('end-stats')!;
  const btnEndless = document.getElementById('btn-endless')!;
  const btnPauseAutoAim = document.getElementById('btn-pause-autoaim')!;
  const versionBadge = document.getElementById('version-badge')!;

  versionBadge.textContent = `v${APP_VERSION}`;

  let activeDraftChoices: UpgradeId[] = [];
  let autoAim = records.autoAim;
  let visualIntensity: VisualIntensity = records.visualIntensity;
  let userToggledAutoAim = false;
  const hasSavedAimPref = (() => {
    try {
      const raw = window.localStorage.getItem('tidebreaker_v01_records');
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return typeof parsed.autoAim === 'boolean';
    } catch {
      return false;
    }
  })();

  // Input state (single reused object, zero per-frame allocations)
  const keys = new Set<string>();
  const input: InputState = {
    moveX: 0,
    moveY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseScreenX: 0,
    mouseScreenY: 0,
    useMouseAim: false,
    autoAim,
    dashPressed: false,
    overdrivePressed: false,
  };
  let touchMoveX = 0;
  let touchMoveY = 0;

  function syncThemeIndicators(): void {
    syncTitleThemeIndicator(titleThemeSwatch, titleThemeLabel, currentTheme);
    hud.syncThemeAndMute(currentTheme, audio.isMuted);
    settingsModal.syncThemeAndMute(currentTheme, audio.isMuted);
  }

  function syncMuteLabels(): void {
    hud.syncThemeAndMute(currentTheme, audio.isMuted);
    settingsModal.syncThemeAndMute(currentTheme, audio.isMuted);
  }

  function setThemeByIndex(idx: number): void {
    themeIndex = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
    currentTheme = THEMES[themeIndex];
    applyThemeCss(currentTheme);
    sim.setTheme(currentTheme);
    records = { ...records, themeIndex };
    saveRecords(records);
    syncThemeIndicators();
  }

  function toggleMute(): void {
    audio.unlock();
    const muted = audio.toggleMute();
    records = { ...records, muted };
    saveRecords(records);
    syncMuteLabels();
  }

  function syncAutoAimLabels(): void {
    input.autoAim = autoAim;
    hud.syncAutoAim(autoAim);
    btnPauseAutoAim.textContent = autoAim ? '瞄准模式：自动索敌 (R)' : '瞄准模式：鼠标手瞄 (R)';
  }

  function applyLiveVisualSettings(nextSettings: VisualSettings, nextIntensity: VisualIntensity): void {
    visualSettings = saveVisualSettings(nextSettings);
    visualIntensity = nextIntensity;
    records = { ...records, visualIntensity };
    saveRecords(records);
    renderer.setVisualSettings(visualSettings);
    sim.setScreenShakeScale(visualSettings.screenShake);
    hud.syncVisualIntensity(visualIntensity);
  }

  function syncVisualIntensityLabels(): void {
    renderer.setVisualSettings(visualSettings);
    sim.setScreenShakeScale(visualSettings.screenShake);
    hud.syncVisualIntensity(visualIntensity);
    settingsModal.sync(visualSettings, visualIntensity);
  }

  function cycleVisualIntensity(): void {
    audio.unlock();
    const curIdx = VISUAL_INTENSITY_ORDER.indexOf(visualIntensity);
    visualIntensity = VISUAL_INTENSITY_ORDER[(curIdx + 1) % VISUAL_INTENSITY_ORDER.length];
    const preset =
      visualIntensity === 'surge'
        ? VISUAL_PRESETS.spectacle
        : visualIntensity === 'radiant'
          ? VISUAL_PRESETS.balanced
          : VISUAL_PRESETS.clarity;
    visualSettings = saveVisualSettings({ ...preset.settings, cameraZoom: visualSettings.cameraZoom });
    records = { ...records, visualIntensity };
    saveRecords(records);
    syncVisualIntensityLabels();
    audio.playCardHover();
  }

  function toggleAutoAim(): void {
    audio.unlock();
    userToggledAutoAim = true;
    autoAim = !autoAim;
    records = { ...records, autoAim };
    saveRecords(records);
    syncAutoAimLabels();
  }

  let syncTouchLayerVisibility = (): void => {};

  function syncOverlays(): void {
    const m = sim.mode;
    const hidePauseForSubModal = settingsModal.isOpen() || codexModal.isOpen();
    overlayTitle.classList.toggle('hidden', m !== 'title');
    overlayLevelUp.classList.toggle('hidden', m !== 'levelup');
    overlayPause.classList.toggle('hidden', m !== 'paused' || hidePauseForSubModal);
    overlayEnd.classList.toggle('hidden', m !== 'victory' && m !== 'gameover');
    hud.setVisible(m !== 'title');
    syncTouchLayerVisibility();
  }
  syncOverlaysRef = syncOverlays;

  let activeRunClaimedShards = 0;
  let activeRunClaimedBonusShards = 0;
  let activeRunId = createRunId();
  let lastSettledEntry: LeaderboardRunEntry | null = null;

  function buildCurrentRunEntry(won: boolean): LeaderboardRunEntry {
    return {
      id: activeRunId,
      timestamp: Date.now(),
      wave: sim.wave,
      timeSec: sim.runTime,
      kills: sim.kills,
      bossesDefeated: sim.bossesDefeated,
      maxChain: sim.maxChain,
      level: sim.level,
      won: won || sim.endless,
      endless: sim.endless,
      themeName: currentTheme.zhName,
      themeId: currentTheme.id,
      finalStats: {
        damage: Math.round(sim.getPrimaryDamage() * 10) / 10,
        fireRate: Math.round((1 / sim.getFireInterval()) * 10) / 10,
        critPct: Math.round(sim.getCritChance() * 100),
        speed: Math.round(sim.getMoveSpeed()),
        maxHp: Math.round(sim.player.maxHp),
      },
      build: sim.exportBuildSnapshot(),
    };
  }

  function settleActiveRun(won = false): number {
    if (sim.mode === 'title') return 0;
    if (sim.kills === 0 && sim.bossesDefeated === 0 && sim.wave <= 1 && !won) {
      return 0;
    }

    records = commitRunStats(records, {
      kills: sim.kills,
      timeSec: sim.runTime,
      maxChain: sim.maxChain,
      cores: sim.bossesDefeated,
      won,
    });

    const settled = commitRunToMeta(
      metaState,
      {
        wave: sim.wave,
        bossesDefeated: sim.bossesDefeated,
        kills: sim.kills,
        timeSec: sim.runTime,
        maxChain: sim.maxChain,
        won,
        shardGainMult: sim.getShardGainMult() * sim.getRunShardMultiplier(),
      },
      activeRunClaimedShards,
    );
    metaState = settled.state;
    activeRunClaimedShards = settled.totalRunShards;

    const totalBonus = sim.getBonusRunShards();
    const newBonus = Math.max(0, totalBonus - activeRunClaimedBonusShards);
    if (newBonus > 0) {
      activeRunClaimedBonusShards = totalBonus;
      metaState = {
        ...metaState,
        shards: metaState.shards + newBonus,
        totalShardsEarned: metaState.totalShardsEarned + newBonus,
      };
      saveMeta(metaState);
    }

    const syncedHulls = syncMilestoneUnlockedHulls({
      totalKills: records.totalKills,
      bestKills: metaState.bestKills,
      bestWave: metaState.bestWave,
      bestBosses: metaState.bestBosses,
    });
    if (syncedHulls.newlyUnlocked.length > 0) {
      const names = syncedHulls.newlyUnlocked.map((id) => getHullDef(id).name).join('、');
      showToast(`◈ 里程碑达成 · 解锁新战舰：${names}`);
    }

    flushCodex();
    metaHub.syncTitleHub(metaState);
    syncCodexTitleBadge();
    syncChallengeTitleBadge();

    const entry = buildCurrentRunEntry(won);
    recordLeaderboardRun(entry);
    lastSettledEntry = entry;
    return settled.shardsEarned + newBonus;
  }

  function startRunWithMeta(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    settingsModal.close();
    challengeModal.close();
    autoPausedByModal = false;
    activeRunClaimedShards = 0;
    activeRunClaimedBonusShards = 0;
    activeRunId = createRunId();
    lastSettledEntry = null;
    hud.reset();
    sim.setRunLoadout(selectedHull, activeChallenges);
    const bonuses = computeMetaBonuses(metaState);
    sim.startNewRun(bonuses, metaState.shards);
    syncOverlays();
  }

  function openCodexModal(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    settingsModal.close();
    challengeModal.close();
    if (sim.mode === 'playing') {
      autoPausedByModal = true;
      sim.mode = 'paused';
    }
    codexModal.open();
    syncOverlays();
  }

  function openSettingsModal(tab: SettingsTabId = 'visual'): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    challengeModal.close();
    if (sim.mode === 'playing') {
      autoPausedByModal = true;
      sim.mode = 'paused';
    }
    settingsModal.open({
      tab,
      settings: visualSettings,
      intensity: visualIntensity,
      theme: currentTheme,
      muted: audio.isMuted,
      onChange: applyLiveVisualSettings,
    });
    syncOverlays();
  }

  function applyLoadoutSnapshot(snap: ChallengeLoadoutSnapshot): void {
    selectedHull = snap.selectedHull;
    activeChallenges = [...snap.activeChallenges];
    sim.setRunLoadout(selectedHull, activeChallenges);
    syncChallengeTitleBadge();
  }

  function openChallengeModal(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    settingsModal.close();
    challengeModal.open(
      {
        meta: metaState,
        progress: {
          totalKills: records.totalKills,
          bestKills: metaState.bestKills,
          bestWave: metaState.bestWave,
          bestBosses: metaState.bestBosses,
        },
      },
      {
        onUnlockHull: (_hullId, cost) => {
          if (cost > 0) {
            if (metaState.shards < cost) return false;
            metaState = {
              ...metaState,
              shards: metaState.shards - cost,
            };
            saveMeta(metaState);
            sim.setWalletShards(metaState.shards);
            metaHub.syncTitleHub(metaState);
          }
          audio.playLevelUp();
          return true;
        },
        onChange: applyLoadoutSnapshot,
        onConfirm: (snap) => {
          applyLoadoutSnapshot(snap);
          audio.playCardSelect();
        },
        onToast: showToast,
      },
    );
  }

  function openLeaderboardModal(focusId?: string | null): void {
    audio.unlock();
    metaHub.closeMetaModal();
    settingsModal.close();
    leaderboardModal.open(exportPosterWithToast, focusId);
  }

  function handleSaveApplied(applied: SavePayloadData): void {
    metaState = applied.meta;
    records = applied.records;
    autoAim = records.autoAim;
    visualIntensity = records.visualIntensity;
    if (applied.visualSettings) {
      visualSettings = applied.visualSettings;
    } else {
      visualSettings = loadVisualSettings();
    }
    selectedHull = loadSelectedHull();
    activeChallenges = loadActiveChallenges();
    themeIndex = ((records.themeIndex % THEMES.length) + THEMES.length) % THEMES.length;
    currentTheme = THEMES[themeIndex];

    applyThemeCss(currentTheme);
    sim.setTheme(currentTheme);
    audio.setMuted(records.muted);
    sim.setWalletShards(metaState.shards);
    sim.setRunLoadout(selectedHull, activeChallenges);

    syncThemeIndicators();
    syncMuteLabels();
    syncAutoAimLabels();
    syncVisualIntensityLabels();
    metaHub.syncTitleHub(metaState);
    metaHub.refreshMetaModal(metaState);
    syncCodexTitleBadge();
    syncChallengeTitleBadge();

    // Safely return to synced Title Hub if imported/reset while paused mid-run
    if (sim.mode !== 'title') {
      activeRunClaimedShards = 0;
      activeRunClaimedBonusShards = 0;
      lastSettledEntry = null;
      autoPausedByModal = false;
      hud.reset();
      sim.startTitleDemo();
      syncOverlays();
    }
    settingsModal.close();
  }

  function handleMetaPurchase(id: MetaUpgradeId): void {
    audio.unlock();
    const result = purchaseMetaUpgrade(metaState, id);
    if (!result.ok) return;
    metaState = result.state;
    sim.setWalletShards(metaState.shards);
    audio.playLevelUp();
    metaHub.refreshMetaModal(metaState);
  }

  function openMetaModal(): void {
    audio.unlock();
    metaHub.openMetaModal(metaState, handleMetaPurchase);
  }

  function openDraftModal(choices: UpgradeId[], isStarterDraft = false): void {
    activeDraftChoices = choices;
    draftEyebrow.textContent = '';
    const kbdHintEl = document.createElement('span');
    kbdHintEl.className = 'kbd-hint';
    kbdHintEl.textContent = `构筑升级 · 按 1 ~ ${choices.length} 或点击选择`;
    const touchHintEl = document.createElement('span');
    touchHintEl.className = 'touch-hint';
    touchHintEl.textContent = '构筑升级 · 点击选择强化';
    draftEyebrow.append(kbdHintEl, touchHintEl);
    draftTitle.textContent = isStarterDraft ? '出征备战 · 免费构筑自选' : `LV ${sim.level} 棱镜协议`;
    draftCards.dataset.count = String(choices.length);
    draftPanel.classList.toggle('draft-panel-4', choices.length === 4);
    draftPanel.classList.toggle('draft-panel-wide', choices.length >= 5);
    draftCards.textContent = '';

    choices.forEach((id, i) => {
      if (recordUpgradeSeen(id)) {
        const label = getCodexEntryLabel(UPGRADE_MAP[id].isFusion ? 'fusion' : 'upgrade', id);
        if (label) showDiscoveryToast(label);
        syncCodexTitleBadge();
      }
      const def = UPGRADE_MAP[id];
      const curLv = sim.build[id];
      const nextLv = curLv + 1;
      const fusionHint = !def.isFusion && !def.infinite ? getFusionHintForCandidate(id, sim.build) : null;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = def.isFusion
        ? 'draft-card draft-card-fusion'
        : def.infinite
          ? 'draft-card draft-card-infinite'
          : fusionHint
            ? 'draft-card draft-card-synergy-ready'
            : 'draft-card';
      card.style.setProperty('--card-accent', def.accentColor);

      const top = document.createElement('div');
      top.className = 'draft-card-top';

      const tagGroup = document.createElement('span');
      tagGroup.className = 'draft-tag-group';

      const tagPill = document.createElement('span');
      tagPill.className = def.isFusion ? 'draft-tag-pill draft-tag-fusion' : 'draft-tag-pill';
      tagPill.textContent = def.isFusion
        ? '✦ 高阶融合'
        : def.infinite
          ? `∞ ${def.tag}`
          : def.archetype;
      tagGroup.appendChild(tagPill);

      const keyEl = document.createElement('span');
      keyEl.className = 'draft-key';
      keyEl.textContent = String(i + 1);

      top.append(tagGroup, keyEl);

      const glyphEl = document.createElement('div');
      glyphEl.className = 'draft-glyph';
      glyphEl.textContent = def.glyph;

      const nameEl = document.createElement('div');
      nameEl.className = 'draft-name';
      nameEl.textContent = def.name;

      const lvEl = document.createElement('div');
      lvEl.className = 'draft-lv';
      lvEl.textContent = def.isFusion
        ? def.fusionPair
          ? `双技融合 · 「${UPGRADE_MAP[def.fusionPair[0]].name}」×「${UPGRADE_MAP[def.fusionPair[1]].name}」`
          : '双技高阶融合'
        : def.infinite
          ? `无限超频 · LV ${curLv} → LV ${nextLv}`
          : curLv === 0
            ? `新解锁 · LV 1`
            : `LV ${curLv} → LV ${nextLv}`;

      const descList = document.createElement('ul');
      descList.className = 'draft-bullet-list';
      for (const line of def.getEffectLines(nextLv)) {
        const li = document.createElement('li');
        li.className = 'draft-bullet-item';
        setRichText(li, line);
        descList.appendChild(li);
      }

      card.append(top, glyphEl, nameEl, lvEl, descList);

      if (fusionHint) {
        const callout = document.createElement('div');
        callout.className = 'draft-fusion-callout';
        callout.textContent = `✦ 可与「${fusionHint.partnerName}」融合 → ${fusionHint.fusionName}`;
        card.appendChild(callout);
      }

      card.addEventListener('mouseenter', () => audio.playCardHover());
      card.addEventListener('click', () => pickUpgrade(i));
      draftCards.appendChild(card);
    });

    syncOverlays();
  }

  function pickUpgrade(index: number): void {
    if (sim.mode !== 'levelup') return;
    const id = activeDraftChoices[index];
    if (!id) return;
    if (recordUpgradePicked(id)) {
      const label = getCodexEntryLabel(UPGRADE_MAP[id].isFusion ? 'fusion' : 'upgrade', id);
      if (label) showDiscoveryToast(label);
      syncCodexTitleBadge();
    }
    activeDraftChoices = [];
    sim.applyUpgrade(id);
    syncOverlays();
  }

  function showEndModal(won: boolean): void {
    const shardsEarned = settleActiveRun(won);
    metaHub.syncEndSettlement(metaState, shardsEarned);

    const hullSummary = `${sim.activeHullDef.name}${
      sim.challengeMods.activeCount > 0
        ? ` · ${sim.challengeMods.difficultyTierLabel} ×${sim.challengeMods.shardBonusMult.toFixed(2)}`
        : ''
    }`;
    if (won) {
      endEyebrow.textContent = `狂潮突破 · ${hullSummary}`;
      endTitle.textContent = '圣渊破晓';
      endDesc.textContent = `已击破第 ${CAMPAIGN_FINAL_WAVE} 波终焉帝核 · 棱镜圣渊。你可以进入星港强化，或继续潜入无尽狂潮。`;
      btnEndless.classList.remove('hidden');
    } else {
      endEyebrow.textContent = `${sim.endless ? '无尽狂潮终结' : '舰体失压'} · ${hullSummary}`;
      endTitle.textContent = '突围终止';
      endDesc.textContent = `止步于第 ${sim.wave} 波，共击破 ${sim.bossesDefeated} 位巨型首领。`;
      btnEndless.classList.add('hidden');
    }

    const maxMult = Math.max(1, 1 + Math.floor(sim.maxChain / 12));
    endStats.innerHTML = `
      <div class="end-stat-box"><span class="end-stat-label">抵达波次</span><span class="end-stat-value">第 ${sim.wave} 波</span></div>
      <div class="end-stat-box"><span class="end-stat-label">击破首领</span><span class="end-stat-value">${sim.bossesDefeated} 位</span></div>
      <div class="end-stat-box"><span class="end-stat-label">击破敌群</span><span class="end-stat-value">${formatNumber(sim.kills)}</span></div>
      <div class="end-stat-box"><span class="end-stat-label">最高连锁 / 时长</span><span class="end-stat-value">x${maxMult} · ${formatTime(sim.runTime)}</span></div>
    `;
    syncOverlays();
  }

  sim.onLevelUpChoices = openDraftModal;
  sim.onRunEnded = showEndModal;
  sim.onBanner = (title, sub, variant) => hud.showBanner(title, sub, variant);
  sim.onDistortion = (x, y, r, s) => renderer.triggerDistortion(x, y, r, s);
  sim.onSpaceRipple = (wx, wy, maxR, str, hue) => renderer.triggerSpaceRipple(wx, wy, maxR, str, hue);
  sim.onChroma = (amt) => renderer.triggerChroma(amt);
  sim.onAnomalyStart = (anomaly) => {
    hud.showBanner(anomaly.bannerTitle, anomaly.plainSummary, 'anomaly');
  };
  sim.onTreasureCrystalBroken = (bonusShards) => {
    showToast(`❖ 秘宝巨晶击破 · 额外获得 +${formatNumber(bonusShards)} 潮晶！`);
  };
  sim.onEnemyEncounter = (kind) => {
    if (recordEnemyEncounter(kind, sim.wave)) {
      const label = getCodexEntryLabel('enemy', kind);
      if (label) showDiscoveryToast(label);
      syncCodexTitleBadge();
    }
  };
  sim.onEnemyKill = (kind) => {
    if (recordEnemyKill(kind, sim.wave)) {
      const label = getCodexEntryLabel('enemy', kind);
      if (label) showDiscoveryToast(label);
      syncCodexTitleBadge();
    }
  };
  sim.onBossEncounter = (bossId) => {
    if (recordBossEncounter(bossId, sim.wave)) {
      const label = getCodexEntryLabel('boss', bossId);
      if (label) showDiscoveryToast(label, '♛');
      syncCodexTitleBadge();
    }
  };
  sim.onBossKill = (bossId) => {
    if (recordBossKill(bossId, sim.wave)) {
      const label = getCodexEntryLabel('boss', bossId);
      if (label) showDiscoveryToast(label, '♛');
      syncCodexTitleBadge();
    }
  };

  // Wire buttons
  document.getElementById('btn-start')!.addEventListener('click', startRunWithMeta);
  btnTitleTheme.addEventListener('click', () => {
    audio.unlock();
    setThemeByIndex(themeIndex + 1);
  });
  document.getElementById('btn-open-challenge')!.addEventListener('click', openChallengeModal);
  document.getElementById('btn-open-codex')!.addEventListener('click', openCodexModal);
  document.getElementById('btn-open-settings')!.addEventListener('click', () => openSettingsModal('visual'));
  document.getElementById('btn-hud-settings')!.addEventListener('click', () => openSettingsModal('visual'));
  document.getElementById('btn-pause-settings')!.addEventListener('click', () => openSettingsModal('visual'));
  document.getElementById('btn-pause-codex')!.addEventListener('click', openCodexModal);
  document.getElementById('btn-open-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-end-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-close-meta')!.addEventListener('click', () => metaHub.closeMetaModal());
  document.getElementById('btn-meta-back')!.addEventListener('click', () => metaHub.closeMetaModal());
  document.getElementById('btn-meta-start')!.addEventListener('click', startRunWithMeta);

  document.getElementById('btn-open-leaderboard')!.addEventListener('click', () => openLeaderboardModal());
  document.getElementById('btn-end-leaderboard')!.addEventListener('click', () =>
    openLeaderboardModal(lastSettledEntry?.id ?? null),
  );
  document.getElementById('btn-close-leaderboard')!.addEventListener('click', () => leaderboardModal.close());

  document.getElementById('btn-mute')!.addEventListener('click', toggleMute);

  // One-Tap Fullscreen buttons (auto-hidden on browsers without Fullscreen API)
  const fsButtons = [
    document.getElementById('btn-title-fullscreen'),
    document.getElementById('btn-hud-fullscreen'),
    document.getElementById('btn-pause-fullscreen'),
  ].filter((el): el is HTMLButtonElement => el !== null);

  function syncFullscreenButtons(active: boolean): void {
    for (const btn of fsButtons) {
      btn.classList.remove('hidden');
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('aria-label', active ? '退出全屏' : '进入全屏');
      btn.setAttribute('data-tip', active ? '退出全屏显示' : '一键进入全屏');
      const iconEl = btn.querySelector('.fs-icon') as HTMLElement | null;
      if (iconEl) renderFullscreenIcon(iconEl, active);
      const labelEl = btn.querySelector('.fs-label') as HTMLElement | null;
      if (labelEl) labelEl.textContent = active ? '退出全屏' : '全屏';
    }
  }

  for (const btn of fsButtons) {
    btn.addEventListener('click', () => {
      audio.unlock();
      void toggleFullscreen().then((res) => {
        syncFullscreenButtons(res === 'entered');
        if (res === 'unsupported') {
          showToast('当前内置浏览器不支持全屏，请用系统 Edge/Chrome 打开或添加到主屏幕');
        }
      });
    });
  }
  onFullscreenChange((active) => {
    syncFullscreenButtons(active);
    window.setTimeout(handleResize, 60);
  });
  syncFullscreenButtons(isFullscreenActive());

  document.getElementById('btn-autoaim')!.addEventListener('click', toggleAutoAim);
  btnPauseAutoAim.addEventListener('click', toggleAutoAim);
  document.getElementById('btn-theme')!.addEventListener('click', () => {
    audio.unlock();
    setThemeByIndex(themeIndex + 1);
  });
  document.getElementById('btn-vfx-intensity')!.addEventListener('click', cycleVisualIntensity);
  document.getElementById('btn-overdrive')!.addEventListener('click', () => {
    audio.unlock();
    input.overdrivePressed = true;
  });
  document.getElementById('btn-pause')!.addEventListener('click', () => {
    if (sim.mode === 'playing') {
      sim.mode = 'paused';
      syncOverlays();
    } else if (sim.mode === 'paused') {
      sim.mode = 'playing';
      syncOverlays();
    }
  });
  document.getElementById('btn-resume')!.addEventListener('click', () => {
    if (sim.mode === 'paused') {
      sim.mode = 'playing';
      syncOverlays();
    }
  });
  btnConfirmCancel.addEventListener('click', () => {
    audio.unlock();
    closeConfirmModal();
  });
  btnConfirmOk.addEventListener('click', () => {
    audio.unlock();
    const fn = confirmAction;
    closeConfirmModal();
    fn?.();
  });
  overlayConfirm.addEventListener('click', (e) => {
    if (e.target === overlayConfirm) {
      closeConfirmModal();
    }
  });

  document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
    audio.unlock();
    openConfirmModal({
      title: '重新开启本局',
      body: '确认重新开启本局？本局已获得的 潮晶 将自动结算保存，但当前波次进度将清空并从第 1 波重新开始。',
      okLabel: '确认重开',
      cancelLabel: '继续战斗',
      onConfirm: () => {
        const banked = settleActiveRun(false);
        startRunWithMeta();
        if (banked > 0) {
          showToast(`◈ 已自动结算保存 +${formatNumber(banked)} 潮晶 · 从第 1 波重新出击`);
        }
      },
    });
  });
  document.getElementById('btn-pause-title')!.addEventListener('click', () => {
    audio.unlock();
    openConfirmModal({
      title: '返回首页',
      body: '确认返回首页？本局已获得的 潮晶 将自动结算保存，但当前波次进度不会保留，下次进入将重新开始。',
      okLabel: '确认返回首页',
      cancelLabel: '继续战斗',
      onConfirm: () => {
        const banked = settleActiveRun(false);
        sim.setWalletShards(metaState.shards);
        hud.reset();
        sim.startTitleDemo();
        metaHub.syncTitleHub(metaState);
        syncOverlays();
        if (banked > 0) {
          showToast(`◈ 本局已自动结算保存 +${formatNumber(banked)} 潮晶`);
        }
      },
    });
  });
  window.addEventListener('beforeunload', () => {
    settleActiveRun(false);
  });
  btnEndless.addEventListener('click', () => {
    audio.unlock();
    sim.continueEndless();
    syncOverlays();
  });
  document.getElementById('btn-restart')!.addEventListener('click', startRunWithMeta);
  document.getElementById('btn-end-title')!.addEventListener('click', () => {
    hud.reset();
    sim.startTitleDemo();
    metaHub.syncTitleHub(metaState);
    syncOverlays();
  });

  // Keyboard Listeners
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    const code = e.code;

    if (isConfirmOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        closeConfirmModal();
      }
      return;
    }

    if (settingsModal.isOpen()) {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target !== null &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable);
      if (!inEditable) {
        if (code === 'KeyF') {
          e.preventDefault();
          setThemeByIndex(themeIndex + 1);
        } else if (code === 'KeyM') {
          e.preventDefault();
          toggleMute();
        }
      }
      return;
    }

    if (codexModal.isOpen() || challengeModal.isOpen()) {
      return;
    }

    if (leaderboardModal.isOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        leaderboardModal.close();
      }
      return;
    }

    if (metaHub.isMetaModalOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        metaHub.closeMetaModal();
      }
      return;
    }

    if (code === 'KeyF') {
      e.preventDefault();
      setThemeByIndex(themeIndex + 1);
      return;
    }
    if (code === 'KeyM') {
      e.preventDefault();
      toggleMute();
      return;
    }
    if (code === 'KeyR') {
      e.preventDefault();
      toggleAutoAim();
      return;
    }

    if (sim.mode === 'levelup') {
      if (code === 'Digit1' || code === 'Numpad1') pickUpgrade(0);
      else if (code === 'Digit2' || code === 'Numpad2') pickUpgrade(1);
      else if (code === 'Digit3' || code === 'Numpad3') pickUpgrade(2);
      else if (code === 'Digit4' || code === 'Numpad4') pickUpgrade(3);
      else if (code === 'Digit5' || code === 'Numpad5') pickUpgrade(4);
      else if (code === 'Digit6' || code === 'Numpad6') pickUpgrade(5);
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (sim.mode === 'playing') {
        sim.mode = 'paused';
        syncOverlays();
      } else if (sim.mode === 'paused') {
        sim.mode = 'playing';
        syncOverlays();
      }
      return;
    }

    if (sim.mode === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      startRunWithMeta();
      return;
    }

    if (sim.mode === 'playing') {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        input.dashPressed = true;
      } else if (code === 'KeyT') {
        e.preventDefault();
        input.overdrivePressed = true;
      }
    }

    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    if (sim.mode === 'playing') {
      sim.mode = 'paused';
      syncOverlays();
    }
  });

  // Mouse aiming & Right-click dash
  canvas.addEventListener('mousemove', (e) => {
    input.mouseScreenX = e.clientX;
    input.mouseScreenY = e.clientY;
    input.useMouseAim = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (e.button === 2 && sim.mode === 'playing') {
      input.dashPressed = true;
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  // Mobile-Only Floating Virtual Joystick & Right-Bottom Action Pad
  // Completely hidden on desktop (display: none in CSS) and strictly filtered to touch pointers.
  const touchLayer = document.getElementById('touch-layer')!;
  const stickZone = document.getElementById('touch-stick-zone')!;
  const stickBase = document.getElementById('touch-stick-base')!;
  const stickKnob = document.getElementById('touch-stick-knob')!;
  const touchDashBtn = document.getElementById('touch-dash')!;
  const touchOdBtn = document.getElementById('touch-od')!;

  let stickPointerId: number | null = null;
  let stickOriginX = 0;
  let stickOriginY = 0;

  // True 2-Finger Pinch-to-Zoom & Desktop Wheel Zoom state
  let isPinching = false;
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;
  let wheelSaveTimer = 0;

  function isAnyModalBlockingStage(): boolean {
    return (
      isConfirmOpen() ||
      settingsModal.isOpen() ||
      codexModal.isOpen() ||
      challengeModal.isOpen() ||
      leaderboardModal.isOpen() ||
      metaHub.isMetaModalOpen()
    );
  }

  function isStagePinchEligibleTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return true;
    // Never hijack taps on Dash/Overdrive touch buttons, HUD buttons, or modal overlays
    if (
      target.closest(
        '.touch-btn, .hud-btn, .landscape-stats-wrap, .overlay-modal, .modal-panel, button, input, textarea',
      )
    ) {
      return false;
    }
    return true;
  }

  function applyLiveCameraZoom(nextZoom: number, persistNow: boolean): void {
    const clamped = Math.max(
      CAMERA_ZOOM_MIN,
      Math.min(CAMERA_ZOOM_MAX, Math.round(nextZoom * 100) / 100),
    );
    if (Math.abs(clamped - visualSettings.cameraZoom) < 0.001) {
      hud.showZoomIndicator(clamped);
      if (persistNow) {
        visualSettings = saveVisualSettings(visualSettings);
      }
      return;
    }
    visualSettings = { ...visualSettings, cameraZoom: clamped };
    if (persistNow) {
      visualSettings = saveVisualSettings(visualSettings);
    }
    renderer.setVisualSettings(visualSettings);
    settingsModal.sync(visualSettings, visualIntensity);
    const effZoom = computeEffectiveCameraZoom(viewportW, viewportH, visualSettings.cameraZoom);
    sim.viewHalfW = (viewportW * 0.5) / effZoom;
    sim.viewHalfH = (viewportH * 0.5) / effZoom;
    hud.showZoomIndicator(clamped);
  }

  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  let touchModeActive = isCoarsePointer;
  if (isCoarsePointer) {
    document.body.classList.add('touch-active');
  }

  function resetFloatingStick(): void {
    stickPointerId = null;
    touchMoveX = 0;
    touchMoveY = 0;
    stickBase.classList.remove('active');
    stickKnob.style.transform = 'translate(0px, 0px)';
  }

  syncTouchLayerVisibility = (): void => {
    const show = touchModeActive && sim.mode === 'playing';
    touchLayer.classList.toggle('hidden', !show);
    if (!show && stickPointerId !== null) {
      resetFloatingStick();
    }
  };

  function activateTouchMode(): void {
    if (!touchModeActive) {
      touchModeActive = true;
      document.body.classList.add('touch-active');
    }
    // Mobile-friendly default: enable auto-aim on first touch unless user explicitly toggled it
    if (!userToggledAutoAim && !hasSavedAimPref && !autoAim) {
      autoAim = true;
      syncAutoAimLabels();
    }
    syncTouchLayerVisibility();
  }

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') {
        activateTouchMode();
      }
    },
    { passive: true },
  );
  window.addEventListener(
    'touchstart',
    () => {
      activateTouchMode();
    },
    { passive: true },
  );
  window.addEventListener('keydown', () => {
    if (!isCoarsePointer && touchModeActive) {
      touchModeActive = false;
      document.body.classList.remove('touch-active');
      syncTouchLayerVisibility();
    }
  });

  stickZone.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    audio.unlock();
    if (sim.mode !== 'playing' || isPinching || stickPointerId !== null) return;
    stickPointerId = e.pointerId;
    try {
      stickZone.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }
    const zoneRect = stickZone.getBoundingClientRect();
    const localX = Math.max(58, Math.min(zoneRect.width - 58, e.clientX - zoneRect.left));
    const localY = Math.max(58, Math.min(zoneRect.height - 58, e.clientY - zoneRect.top));
    stickOriginX = zoneRect.left + localX;
    stickOriginY = zoneRect.top + localY;
    stickBase.style.left = `${localX.toFixed(1)}px`;
    stickBase.style.top = `${localY.toFixed(1)}px`;
    stickBase.classList.add('active');
    stickKnob.style.transform = 'translate(0px, 0px)';
    input.useMouseAim = false;
    e.preventDefault();
  });

  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickPointerId) return;
    const maxDist = 48;
    const deadzone = 4;
    const dx = e.clientX - stickOriginX;
    const dy = e.clientY - stickOriginY;
    const len = Math.hypot(dx, dy);
    if (len < deadzone) {
      touchMoveX = 0;
      touchMoveY = 0;
      stickKnob.style.transform = 'translate(0px, 0px)';
      e.preventDefault();
      return;
    }
    const clamped = Math.min(maxDist, len);
    const nx = dx / len;
    const ny = dy / len;
    const strength = (clamped - deadzone) / (maxDist - deadzone);
    touchMoveX = nx * strength;
    touchMoveY = ny * strength;
    stickKnob.style.transform = `translate(${(nx * clamped).toFixed(1)}px, ${(ny * clamped).toFixed(1)}px)`;
    e.preventDefault();
  });

  const handleStickEnd = (e: PointerEvent): void => {
    if (e.pointerId !== stickPointerId) return;
    resetFloatingStick();
  };
  stickZone.addEventListener('pointerup', handleStickEnd);
  stickZone.addEventListener('pointercancel', handleStickEnd);
  stickZone.addEventListener('lostpointercapture', handleStickEnd);

  touchDashBtn.addEventListener('pointerdown', (e) => {
    audio.unlock();
    e.preventDefault();
    e.stopPropagation();
    if (sim.mode === 'playing') {
      input.dashPressed = true;
    }
  });
  touchOdBtn.addEventListener('pointerdown', (e) => {
    audio.unlock();
    e.preventDefault();
    e.stopPropagation();
    if (sim.mode === 'playing') {
      input.overdrivePressed = true;
    }
  });

  // True 2-Finger Touch Pinch-to-Zoom on the game stage (cancels joystick cleanly, never triggers browser page zoom)
  const stageRoot = document.getElementById('app') ?? canvas;
  stageRoot.addEventListener(
    'touchstart',
    (e) => {
      if (sim.mode !== 'playing' || isAnyModalBlockingStage()) return;
      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        if (!isStagePinchEligibleTarget(t0.target) || !isStagePinchEligibleTarget(t1.target)) {
          return;
        }
        isPinching = true;
        resetFloatingStick();
        pinchStartDist = Math.max(24, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        pinchStartZoom = visualSettings.cameraZoom;
        hud.showZoomIndicator(visualSettings.cameraZoom);
        e.preventDefault();
      }
    },
    { passive: false },
  );

  stageRoot.addEventListener(
    'touchmove',
    (e) => {
      if (!isPinching) return;
      if (sim.mode !== 'playing' || isAnyModalBlockingStage() || e.touches.length < 2) {
        isPinching = false;
        visualSettings = saveVisualSettings(visualSettings);
        return;
      }
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const ratio = dist / Math.max(24, pinchStartDist);
      const targetZoom = pinchStartZoom * ratio;
      // Smooth exponential follow for silky pinch feel
      const smoothed = visualSettings.cameraZoom + (targetZoom - visualSettings.cameraZoom) * 0.45;
      applyLiveCameraZoom(smoothed, false);
      e.preventDefault();
    },
    { passive: false },
  );

  const endPinchGesture = (e: TouchEvent): void => {
    if (!isPinching) return;
    if (e.touches.length < 2) {
      isPinching = false;
      visualSettings = saveVisualSettings(visualSettings);
    }
  };
  stageRoot.addEventListener('touchend', endPinchGesture, { passive: true });
  stageRoot.addEventListener('touchcancel', endPinchGesture, { passive: true });

  // Desktop Ctrl+Wheel or Gentle Canvas Wheel Zoom during active combat
  window.addEventListener(
    'wheel',
    (e) => {
      if (sim.mode !== 'playing' || isAnyModalBlockingStage()) return;
      if (!e.ctrlKey && e.target !== canvas) return;
      if (Math.abs(e.deltaY) < 0.5) return;
      e.preventDefault();
      const deltaZoom = e.ctrlKey
        ? Math.max(-0.12, Math.min(0.12, -e.deltaY * 0.0025))
        : -Math.sign(e.deltaY) * 0.05;
      applyLiveCameraZoom(visualSettings.cameraZoom + deltaZoom, false);
      if (wheelSaveTimer) window.clearTimeout(wheelSaveTimer);
      wheelSaveTimer = window.setTimeout(() => {
        wheelSaveTimer = 0;
        visualSettings = saveVisualSettings(visualSettings);
      }, 260);
    },
    { passive: false },
  );

  // Resize, Orientation & Mobile VisualViewport DPR sync
  let viewportW = window.innerWidth || 1280;
  let viewportH = window.innerHeight || 720;
  function handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
    const h = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
    viewportW = Math.max(1, w || window.innerWidth);
    viewportH = Math.max(1, h || window.innerHeight);
    renderer.resize(viewportW, viewportH, dpr);
    const effZoom = computeEffectiveCameraZoom(viewportW, viewportH, visualSettings.cameraZoom);
    sim.viewHalfW = (viewportW * 0.5) / effZoom;
    sim.viewHalfH = (viewportH * 0.5) / effZoom;
  }
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleResize);
  window.visualViewport?.addEventListener('resize', handleResize);
  handleResize();

  // Initial UI render
  syncThemeIndicators();
  metaHub.syncTitleHub(metaState);
  syncCodexTitleBadge();
  syncChallengeTitleBadge();
  syncMuteLabels();
  syncAutoAimLabels();
  syncVisualIntensityLabels();
  syncOverlays();

  // Dev-only QA hooks (tree-shaken out of production build)
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__PRISM_QA__ = {
      maxRegularAndTriggerLevelUp: (): void => {
        if (sim.mode !== 'playing') startRunWithMeta();
        for (const def of UPGRADE_DEFS) {
          if (!def.infinite) {
            sim.build[def.id] = def.maxLevel;
          }
        }
        sim.level = Math.max(sim.level, 35);
        sim.grantXp(sim.xpToNext + 10);
      },
      seedSampleLeaderboard: (): LeaderboardRunEntry[] => {
        const now = Date.now();
        const samples: LeaderboardRunEntry[] = [
          {
            id: 'qa_run_endless_18',
            timestamp: now - 1000 * 60 * 18,
            wave: 18,
            timeSec: 1142,
            kills: 14820,
            bossesDefeated: 6,
            maxChain: 428,
            level: 44,
            won: true,
            endless: true,
            themeName: '弦面',
            themeId: 'fibre',
            finalStats: { damage: 286.4, fireRate: 16.4, critPct: 68, speed: 412, maxHp: 340 },
            build: {
              infFirepower: 4,
              infCrit: 3,
              infHaste: 2,
              infResonance: 2,
              chainLightning: 5,
              orbitalLaser: 5,
              singularity: 4,
              homingMissiles: 5,
              supernovaSlash: 5,
              critStarburst: 5,
              contagion: 5,
              pierce: 5,
              armorBreaker: 4,
              vampCore: 3,
            },
          },
          {
            id: 'qa_run_victory_15',
            timestamp: now - 1000 * 60 * 95,
            wave: 15,
            timeSec: 865,
            kills: 9640,
            bossesDefeated: 5,
            maxChain: 310,
            level: 32,
            won: true,
            endless: false,
            themeName: '光晕',
            themeId: 'bloom',
            finalStats: { damage: 194.2, fireRate: 13.8, critPct: 52, speed: 374, maxHp: 250 },
            build: {
              infFirepower: 1,
              frostNova: 5,
              splitPrism: 5,
              wingmanDrones: 5,
              plasmaWake: 4,
              blades: 5,
              multishot: 4,
              phaseShield: 3,
            },
          },
          {
            id: 'qa_run_wave_9',
            timestamp: now - 1000 * 60 * 240,
            wave: 9,
            timeSec: 492,
            kills: 4120,
            bossesDefeated: 2,
            maxChain: 164,
            level: 19,
            won: false,
            endless: false,
            themeName: '日冕',
            themeId: 'corona',
            finalStats: { damage: 112.5, fireRate: 9.6, critPct: 31, speed: 335, maxHp: 175 },
            build: {
              chainLightning: 4,
              homingMissiles: 3,
              contagion: 4,
              fireRate: 3,
              vampCore: 2,
              hull: 2,
            },
          },
        ];
        for (const s of samples) recordLeaderboardRun(s);
        return loadLeaderboard();
      },
      renderPosterDataUrl: (entryId?: string): { dataUrl: string; filename: string } | null => {
        const list = loadLeaderboard();
        const target = (entryId ? list.find((e) => e.id === entryId) : list[0]) ?? null;
        if (!target) return null;
        const rank = getLeaderboardRank(list, target.id);
        return renderSharePoster(target, rank, false);
      },
      getSimSnapshot: () => ({
        mode: sim.mode,
        level: sim.level,
        damage: Math.round(sim.getPrimaryDamage() * 10) / 10,
        fireRate: Math.round((1 / sim.getFireInterval()) * 10) / 10,
        critPct: Math.round(sim.getCritChance() * 100),
        speed: Math.round(sim.getMoveSpeed()),
        maxHp: sim.player.maxHp,
        build: sim.exportBuildSnapshot(),
      }),
    };

    const qaMode = new URLSearchParams(window.location.search).get('qa');
    if (qaMode === 'leaderboard' || qaMode === 'poster') {
      const qaApi = (window as unknown as Record<string, {
        seedSampleLeaderboard: () => LeaderboardRunEntry[];
        renderPosterDataUrl: (id?: string) => { dataUrl: string; filename: string } | null;
      }>).__PRISM_QA__;
      qaApi.seedSampleLeaderboard();
      if (qaMode === 'leaderboard') {
        openLeaderboardModal('qa_run_endless_18');
      } else {
        const res = qaApi.renderPosterDataUrl('qa_run_endless_18');
        if (res) {
          const img = document.createElement('img');
          img.id = 'qa-poster-preview';
          img.alt = res.filename;
          img.src = res.dataUrl;
          img.style.cssText =
            'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#02060c;z-index:99999;';
          document.body.appendChild(img);
        }
      }
    } else if (qaMode === 'infinite') {
      const qaApi = (window as unknown as Record<string, {
        maxRegularAndTriggerLevelUp: () => void;
      }>).__PRISM_QA__;
      window.setTimeout(() => qaApi.maxRegularAndTriggerLevelUp(), 180);
    }
  }

  // Main Animation Loop (zero allocations per frame)
  let lastTime = performance.now();
  function frame(now: number): void {
    const dt = Math.max(0.001, Math.min(0.05, (now - lastTime) * 0.001));
    lastTime = now;

    // Sample movement input
    let mx = touchMoveX;
    let my = touchMoveY;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    input.moveX = mx;
    input.moveY = my;

    // Convert mouse screen coords to world coords using unified effective camera zoom
    if (input.useMouseAim) {
      const effZoom = computeEffectiveCameraZoom(viewportW, viewportH, visualSettings.cameraZoom);
      input.mouseWorldX = sim.camX + (input.mouseScreenX - viewportW * 0.5) / effZoom;
      input.mouseWorldY = sim.camY + (input.mouseScreenY - viewportH * 0.5) / effZoom;
    }

    sim.step(dt, input);
    input.dashPressed = false;
    input.overdrivePressed = false;

    renderer.render(sim, currentTheme, input);
    hud.update(sim.getHudSnapshot(), dt);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main();
