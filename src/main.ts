import './styles.css';
import { SoundSynth } from './audio/synth.ts';
import { ACHIEVEMENT_DEFS, type AchievementStatsSnapshot } from './config/achievements.ts';
import { CAMPAIGN_FINAL_WAVE } from './config/bosses.ts';
import {
  type ChallengeId,
  computeChallengeModifiers,
  getDailyTrialHullId,
  getHullDef,
  getWeaponModDef,
  type HullId,
  isHullPlayable,
  loadActiveChallenges,
  loadSelectedHull,
  loadUnlockedHulls,
  saveSelectedHull,
  syncMilestoneUnlockedHulls,
  type WeaponModId,
} from './config/challenges.ts';
import {
  getEncounterChoiceTone,
  getEncounterDef,
  getSectorChapterForWave,
  getSectorRouteNodeDef,
  type EncounterId,
  type SectorRouteNodeId,
} from './config/encounters.ts';
import {
  getTacticalContractDef,
  getWeaponEvolutionDef,
  WEAPON_EVOLUTION_LEVELS,
} from './config/evolutions.ts';
import type { MetaUpgradeId } from './config/metaUpgrades.ts';
import {
  formatMissionProgress,
  getMissionDef,
  type MissionId,
} from './config/missions.ts';
import {
  buildDailyConfig,
  type GameModeId,
  getDailyDateKey,
  getGameModeDef,
} from './config/modes.ts';
import {
  ALL_SYNERGY_IDS,
  ARCHETYPE_TO_SYNERGY,
  type CurseId,
  type ForgeActionId,
  getCurseDef,
  RELIC_MAP,
  type RelicId,
  type ShopItemId,
  SYNERGY_MAP,
} from './config/relics.ts';
import { applyThemeCss, THEMES } from './config/themes.ts';
import {
  FUSION_UPGRADE_DEFS,
  getFusionHintForCandidate,
  isFusionUnlocked,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  type UpgradeId,
} from './config/upgrades.ts';
import { APP_VERSION } from './config/version.ts';
import { createRenderer } from './render/renderer.ts';
import { renderSharePoster } from './render/sharePoster.ts';
import { GameSimulation, type InputState } from './sim/simulation.ts';
import {
  type AchievementStoreState,
  claimCodexMilestones,
  loadAchievementState,
  mergeRunStatsAndEvaluate,
  recordDailyRunResult,
} from './storage/achievements.ts';
import {
  flushCodex,
  getCodexEntryLabel,
  getCodexProgress,
  loadCodex,
  recordAnomalySeen,
  recordBossEncounter,
  recordBossKill,
  recordCurseAccepted,
  recordEnemyEncounter,
  recordEnemyKill,
  recordHullUsed,
  recordRelicPicked,
  recordUpgradePicked,
  recordUpgradeSeen,
  seedCodexFromLeaderboard,
} from './storage/codex.ts';
import {
  createRunId,
  getLeaderboardRank,
  type LeaderboardRunEntry,
  loadLeaderboard,
  recordLeaderboardRun,
} from './storage/leaderboard.ts';
import {
  loadLoadoutPrefs,
  setSelectedMode,
  setSelectedWeaponMod,
} from './storage/loadouts.ts';
import {
  calcRunMasteryXp,
  getHullMasteryProgress,
  grantHullMasteryXp,
  HULL_MASTERY_MAX_LEVEL,
  loadMasteryState,
  recordEncounterSeen,
  setAutoCruiseRoutes,
  type GrantHullMasteryXpResult,
  type MasteryStoreState,
} from './storage/mastery.ts';
import {
  commitRunToMeta,
  computeMetaBonuses,
  getMetaTotalProgress,
  grantMetaShards,
  loadMeta,
  purchaseMetaUpgrade,
  saveMeta,
} from './storage/meta.ts';
import {
  applyRunProgressToMissions,
  claimMissionReward,
  countClaimableMissions,
  loadMissionState,
  type MissionProgressDelta,
  type MissionStoreState,
} from './storage/missions.ts';
import {
  commitRunStats,
  loadRecords,
  saveRecords,
  type VisualIntensity,
} from './storage/records.ts';
import type { SavePayloadData } from './storage/saveTransfer.ts';
import {
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  computeEffectiveCameraZoom,
  loadVisualSettings,
  saveVisualSettings,
  type VisualSettings,
} from './storage/visualSettings.ts';
import { ArchiveModal, type ArchiveModalSnapshot } from './ui/archiveModal.ts';
import {
  buildHullEmblemSvg,
  type ChallengeLoadoutSnapshot,
  ChallengeModal,
  type ChallengeModalState,
} from './ui/challengeModal.ts';
import { CodexModal } from './ui/codexModal.ts';
import { EncounterModal, type EncounterView } from './ui/encounterModal.ts';
import { EvolutionModal } from './ui/evolutionModal.ts';
import { GuideModal, type GuideTabId } from './ui/guideModal.ts';
import {
  formatNumber,
  formatTime,
  HudController,
  hydrateStaticIcons,
  MetaHubController,
  renderThemeMatrix,
  syncThemeMatrixActive,
} from './ui/hud.ts';
import { ARCHETYPE_ICON_MAP, createIconElement } from './ui/icons.ts';
import { LeaderboardModalController } from './ui/leaderboardModal.ts';
import { RelicModal } from './ui/relicModal.ts';
import { setRichText } from './ui/richText.ts';
import { SectorRouteModal, type SectorRouteOptionView } from './ui/sectorRouteModal.ts';
import { SettingsModal, type SettingsTabId } from './ui/settingsModal.ts';
import { ShopModal, type ShopModalSnapshot, type ShopOfferView } from './ui/shopModal.ts';
import {
  TacticalOverviewModal,
  type TacticalItemView,
  type TacticalOverviewSnapshot,
  type TacticalSynergyView,
} from './ui/tacticalOverviewModal.ts';
import { initGameTooltips } from './ui/tooltip.ts';
import {
  isFullscreenActive,
  onFullscreenChange,
  renderFullscreenIcon,
  toggleFullscreen,
} from './utils/fullscreen.ts';

type SimV3Extensions = GameSimulation & {
  onContextualTip?: ((tipId: string, headline: string, actionHint: string) => void) | null;
  runSlipstreamsPassed?: number;
  runEncountersCompleted?: number;
  runShopRelicsBought?: number;
  runOverdriveActivations?: number;
};

function main(): void {
  hydrateStaticIcons();

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = createRenderer(canvas);

  let records = loadRecords();
  let metaState = loadMeta();
  let visualSettings: VisualSettings = loadVisualSettings();
  let achievementState: AchievementStoreState = loadAchievementState();
  let loadoutPrefs = loadLoadoutPrefs();
  let masteryState: MasteryStoreState = loadMasteryState();
  let missionState: MissionStoreState = loadMissionState();

  function getBestChainRecord(): number {
    return Math.max(records.bestChain, achievementState.stats.bestChain ?? 0);
  }

  let themeIndex = records.themeIndex;
  let currentTheme = THEMES[themeIndex] ?? THEMES[0];
  applyThemeCss(currentTheme);

  // Seed Codex from saved Top-50 runs & sync milestone hulls
  seedCodexFromLeaderboard(loadLeaderboard());
  syncMilestoneUnlockedHulls({
    totalKills: records.totalKills,
    bestKills: metaState.bestKills,
    bestWave: metaState.bestWave,
    bestBosses: metaState.bestBosses,
    bestChain: getBestChainRecord(),
  });

  let selectedHull: HullId = loadSelectedHull();
  let selectedWeaponMod: WeaponModId = loadoutPrefs.selectedWeaponMod;
  let selectedMode: GameModeId = loadoutPrefs.selectedMode;
  let activeChallenges: ChallengeId[] = loadActiveChallenges();

  const audio = new SoundSynth(records.muted);
  audio.setBgmVolume(visualSettings.bgmVolume);
  audio.setSfxVolume(visualSettings.sfxVolume);

  const sim = new GameSimulation(audio, currentTheme);
  sim.setWalletShards(metaState.shards);
  sim.setVisualSettings(visualSettings);
  sim.setRunLoadout(selectedHull, activeChallenges, selectedWeaponMod);
  sim.setGameMode(selectedMode);
  renderer.setVisualSettings(visualSettings);

  const hud = new HudController();
  const metaHub = new MetaHubController();
  const leaderboardModal = new LeaderboardModalController();
  let autoPausedByModal = false;
  let autoPausedByTactical = false;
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

  const archiveModal = new ArchiveModal({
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
    onSelectTheme: (idx) => {
      audio.unlock();
      setThemeByIndex(idx);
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

  let syncMissionUiRef = (): void => {};
  let openChallengeModalRef = (): void => {};

  const guideModal = new GuideModal({
    onClaimMission: (missionId: MissionId) => {
      audio.unlock();
      const res = claimMissionReward(missionId);
      if (!res.ok) return;
      missionState = res.state;
      applyEarnedMetaShards(res.shardsReward);
      audio.playAchievement();
      showToast(`悬赏领奖成功：+${formatNumber(res.shardsReward)} 潮晶已入账！`);
      syncMissionUiRef();
    },
    onOpenLoadout: () => {
      guideModal.close();
      if (sim.mode === 'title') {
        openChallengeModalRef();
      } else {
        showToast('返回首页后，在【出击配置】可更换战舰或免费试飞今日轮换机体');
      }
    },
    onClose: () => {
      if (autoPausedByModal && sim.mode === 'paused') {
        autoPausedByModal = false;
        sim.mode = 'playing';
      }
      syncOverlaysRef();
    },
  });

  // Intermission Relic Pick & Astral Shop / Forge Modals
  let currentShopCurseOffers: CurseId[] = [];
  let localRunShopRelicsBought = 0;
  let localRunEncountersCompleted = 0;

  function buildShopSnapshot(): ShopModalSnapshot {
    const relicOffers: ShopOfferView[] = sim.shopRelicOffers.map((r) => ({
      kind: 'relic',
      id: `relic_${r.relicId}`,
      relicId: r.relicId,
      price: r.price,
      sold: r.sold || sim.ownedRelics.includes(r.relicId),
    }));
    const itemOffers: ShopOfferView[] = sim.shopOffers.map((o) => ({
      kind: 'item',
      id: o.itemId,
      itemId: o.itemId,
      price: o.price,
      sold: o.remaining <= 0,
    }));
    const offers: ShopOfferView[] = [...relicOffers, ...itemOffers];
    return {
      wave: sim.wave,
      hp: sim.player.hp,
      maxHp: sim.player.maxHp,
      dust: sim.aetherDust,
      forgeDiscountPct: sim.metaBonuses.forgeDiscountPct,
      ownedRelics: [...sim.ownedRelics],
      activeCurses: [...sim.activeCurses],
      build: sim.exportBuildSnapshot(),
      offers,
      curseOffers: currentShopCurseOffers,
      shopPurchaseCounts: { ...sim.shopPurchaseCounts },
      forgeUseCounts: { ...sim.forgeUseCounts },
    };
  }

  function pickBestForgeTarget(actionId: ForgeActionId): string | undefined {
    if (actionId === 'starUp') {
      const candidates = UPGRADE_DEFS.filter(
        (u) => !u.isFusion && sim.build[u.id] > 0 && sim.build[u.id] < u.maxLevel,
      ).sort((a, b) => sim.build[b.id] - sim.build[a.id]);
      return candidates[0]?.id;
    }
    if (actionId === 'targetedFusion') {
      const readyFusion = FUSION_UPGRADE_DEFS.find((f) => isFusionUnlocked(f.id, sim.build));
      return readyFusion?.id;
    }
    return undefined;
  }

  const relicModal = new RelicModal({
    onPick: (id) => {
      audio.unlock();
      sim.pickRelic(id);
      syncOverlaysRef();
    },
    onSkip: () => {
      audio.unlock();
      sim.skipRelicPick();
      syncOverlaysRef();
    },
    onHover: () => audio.playCardHover(),
  });

  const shopModal = new ShopModal({
    onBuyRelic: (relicId) => {
      audio.unlock();
      const ok = sim.buyShopRelic(relicId);
      if (ok) {
        localRunShopRelicsBought += 1;
        handleRelicDiscovered(relicId);
        shopModal.update(buildShopSnapshot());
        evaluateProgressRewards(false, false);
      }
      return ok;
    },
    onBuyItem: (itemId: ShopItemId) => {
      audio.unlock();
      const res = sim.buyShopItem(itemId);
      if (res.ok) {
        if (res.acquiredRelicId) {
          handleRelicDiscovered(res.acquiredRelicId);
        }
        shopModal.update(buildShopSnapshot());
        evaluateProgressRewards(false, false);
      }
      return res.ok;
    },
    onUseForge: (actionId: ForgeActionId) => {
      audio.unlock();
      const targetId = pickBestForgeTarget(actionId);
      const res = sim.useForgeAction(actionId, targetId);
      if (res.ok) {
        if (res.upgradedId) {
          if (recordUpgradePicked(res.upgradedId)) {
            const label = getCodexEntryLabel(
              UPGRADE_MAP[res.upgradedId].isFusion ? 'fusion' : 'upgrade',
              res.upgradedId,
            );
            if (label) showDiscoveryToast(label);
            syncCodexTitleBadge();
          }
        }
        if (res.acquiredRelicId) {
          handleRelicDiscovered(res.acquiredRelicId);
        }
        showToast(res.message);
        shopModal.update(buildShopSnapshot());
        evaluateProgressRewards(false, false);
      }
      return res.ok;
    },
    onAcceptCurse: (curseId: CurseId) => {
      audio.unlock();
      const ok = sim.acceptShopCurse(curseId);
      if (ok) {
        shopModal.update(buildShopSnapshot());
        evaluateProgressRewards(false, false);
      }
      return ok;
    },
    onDepart: () => {
      audio.unlock();
      currentShopCurseOffers = [];
      sim.closeIntermissionShop();
      syncOverlaysRef();
    },
    onHover: () => audio.playCardHover(),
  });

  // Phase 2 Interactive Modals: Sector Fork Routes, Deep-Space Encounters, Primary Evolutions & Tactical Overview
  const sectorRouteModal = new SectorRouteModal({
    onSelect: (routeId) => {
      audio.unlock();
      sim.selectSectorRoute(routeId as SectorRouteNodeId);
      syncOverlaysRef();
    },
    onToggleAutoCruise: (enabled) => {
      audio.unlock();
      masteryState = setAutoCruiseRoutes(enabled);
      sim.setAutoCruiseRoutes(enabled);
      showToast(enabled ? '已开启星图自动巡航（波间自动折跃）' : '已关闭自动巡航（波间手动择路）');
    },
    onHover: () => audio.playCardHover(),
  });

  function openEncounterModalById(encounterId: EncounterId): void {
    const def = getEncounterDef(encounterId);
    const view: EncounterView = {
      id: def.id,
      code: def.code,
      title: def.title,
      sectorTag: def.sectorTag,
      situation: def.situation,
      choices: def.choices.map((c, idx) => ({
        index: idx,
        label: c.label,
        hint: c.hint,
        tone: getEncounterChoiceTone(c.riskTag),
      })),
    };
    encounterModal.open(view);
  }

  const encounterModal = new EncounterModal({
    onChoose: (choiceIndex) => {
      audio.unlock();
      const encId = sim.pendingEncounterId;
      const outcome = sim.resolveEncounterChoice(choiceIndex);
      if (outcome.ok) {
        localRunEncountersCompleted += 1;
      }
      if (outcome.summary.trim().length > 0) {
        showToast(outcome.summary.trim());
      } else if (encId) {
        const fallbackText = getEncounterDef(encId).choices[choiceIndex]?.outcomeText;
        if (fallbackText) showToast(fallbackText);
      }
      if (!outcome.ok && sim.mode === 'encounter' && sim.pendingEncounterId) {
        openEncounterModalById(sim.pendingEncounterId);
      }
      syncOverlaysRef();
    },
    onHover: () => audio.playCardHover(),
  });

  const evolutionModal = new EvolutionModal({
    onPick: (id) => {
      audio.unlock();
      sim.pickWeaponEvolution(id);
      const evoDef = getWeaponEvolutionDef(id);
      showToast(`主炮形态进化：${evoDef.name}`);
      syncOverlaysRef();
    },
    onHover: () => audio.playCardHover(),
  });

  function buildTacticalSnapshot(): TacticalOverviewSnapshot {
    const modeDef = getGameModeDef(sim.activeMode);
    const reduce = sim.relicAgg.synergyThresholdReduce;

    const evolutions: TacticalItemView[] = sim.ownedEvolutions.map((evoId) => {
      const def = getWeaponEvolutionDef(evoId);
      return {
        name: def.name,
        tag: def.code,
        desc: def.summary,
      };
    });

    const synergies: TacticalSynergyView[] = ALL_SYNERGY_IDS.map((synId) => {
      const def = SYNERGY_MAP[synId];
      const points = sim.synergyPoints[synId];
      const tier = sim.synergyBonuses.tiers[synId];
      const nextTierDef =
        tier === 0 ? def.tiers[0] : tier === 1 ? def.tiers[1] : tier === 2 ? def.tiers[2] : null;
      const nextThreshold = nextTierDef ? Math.max(1, nextTierDef.threshold - reduce) : points;
      return {
        id: synId,
        name: def.archetype,
        points,
        tier,
        nextThreshold,
      };
    });

    const relics: TacticalItemView[] = sim.ownedRelics.map((rid) => {
      const def = RELIC_MAP[rid];
      return {
        name: def?.name ?? rid,
        tag: def?.rarity === 'abyssal' ? '圣渊' : def?.rarity === 'rare' ? '稀有' : '常规',
        desc: def?.summary ?? '',
        rarity: def?.rarity ?? 'common',
      };
    });

    const curses: TacticalItemView[] = sim.activeCurses.map((cid) => {
      const def = getCurseDef(cid);
      return {
        name: def?.name ?? cid,
        tag: '契约',
        desc: def ? `收益：${def.upsideText} | 代价：${def.downsideText}` : '',
        rarity: 'curse',
      };
    });

    const upgrades: { name: string; level: number; isFusion?: boolean }[] = [];
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const u = UPGRADE_DEFS[i];
      const lv = sim.build[u.id];
      if (lv > 0) {
        upgrades.push({
          name: u.name,
          level: lv,
          isFusion: Boolean(u.isFusion),
        });
      }
    }

    return {
      wave: sim.wave,
      modeLabel: modeDef.name,
      isSandbox: modeDef.rules.isSandbox,
      hullName: sim.activeHullDef.name,
      hullMasteryLevel: sim.hullMasteryLevel,
      weaponName: sim.activeHullDef.weaponName,
      weaponModName: sim.activeWeaponModDef.name,
      polarityLabel: sim.playerPolarity === 1 ? '阳极·炽光相 (Q 切换)' : '阴极·寒晶相 (Q 切换)',
      totalDamage: sim.totalRunDamage,
      runTimeSec: sim.runTime,
      kills: sim.kills,
      grazeCount: sim.grazeCount,
      polarityAbsorbs: sim.polarityAbsorbCount,
      evolutions,
      synergies,
      dpsSources: sim.getDpsBreakdown(10),
      relics,
      curses,
      upgrades,
    };
  }

  function closeTacticalForAction(resumeToPlaying: boolean): void {
    tacticalModal.close();
    if (resumeToPlaying) {
      if (autoPausedByTactical && sim.mode === 'paused') {
        sim.mode = 'playing';
      }
      autoPausedByTactical = false;
    } else {
      autoPausedByTactical = false;
    }
  }

  const tacticalModal = new TacticalOverviewModal({
    onClose: () => {
      if (autoPausedByTactical && sim.mode === 'paused') {
        autoPausedByTactical = false;
        sim.mode = 'playing';
      }
      syncOverlaysRef();
    },
    sandbox: {
      onGrantLevels: () => {
        audio.unlock();
        sim.sandboxGrantLevels();
        if (sim.mode === 'evolutionPick' || sim.mode === 'levelup') {
          closeTacticalForAction(false);
          syncOverlaysRef();
        } else {
          tacticalModal.update(buildTacticalSnapshot());
          showToast('演武控制台：全部协议与主炮火力提升');
        }
      },
      onSpawnBoss: () => {
        audio.unlock();
        closeTacticalForAction(true);
        sim.sandboxSpawnBoss();
        showToast('演武控制台：已召唤随机巨核首领');
        syncOverlaysRef();
      },
      onOpenRelicPick: () => {
        audio.unlock();
        sim.sandboxOpenRelicPick();
        closeTacticalForAction(sim.mode === 'paused');
        syncOverlaysRef();
      },
      onOpenShop: () => {
        audio.unlock();
        sim.sandboxOpenShop();
        closeTacticalForAction(sim.mode === 'paused');
        syncOverlaysRef();
      },
      onTriggerEncounter: () => {
        audio.unlock();
        sim.sandboxTriggerEncounter();
        closeTacticalForAction(sim.mode === 'paused');
        syncOverlaysRef();
      },
      onTriggerEvolution: () => {
        audio.unlock();
        sim.sandboxTriggerEvolution();
        closeTacticalForAction(sim.mode === 'paused');
        syncOverlaysRef();
      },
      onRefillAll: () => {
        audio.unlock();
        sim.sandboxRefillAll();
        closeTacticalForAction(true);
        showToast('演武控制台：生命、相位盾与终极过载已补满');
        syncOverlaysRef();
      },
      onSpawnPolarityWave: () => {
        audio.unlock();
        closeTacticalForAction(true);
        sim.sandboxSpawnPolarityWave();
        showToast('演武控制台：已释放双极弹幕测试波 · 按 Q 切相吸收');
        syncOverlaysRef();
      },
    },
  });

  function toggleTacticalOverview(): void {
    audio.unlock();
    if (tacticalModal.isOpen()) {
      tacticalModal.close();
      if (autoPausedByTactical && sim.mode === 'paused') {
        autoPausedByTactical = false;
        sim.mode = 'playing';
      }
      syncOverlays();
      return;
    }
    if (sim.mode !== 'playing' && sim.mode !== 'paused') return;
    if (
      isConfirmOpen() ||
      settingsModal.isOpen() ||
      codexModal.isOpen() ||
      guideModal.isOpen() ||
      archiveModal.isOpen() ||
      challengeModal.isOpen() ||
      leaderboardModal.isOpen() ||
      metaHub.isMetaModalOpen() ||
      relicModal.isOpen() ||
      shopModal.isOpen() ||
      sectorRouteModal.isOpen() ||
      encounterModal.isOpen() ||
      evolutionModal.isOpen()
    ) {
      return;
    }
    if (sim.mode === 'playing') {
      autoPausedByTactical = true;
      sim.mode = 'paused';
    }
    tacticalModal.open(buildTacticalSnapshot());
    syncOverlays();
  }

  initGameTooltips();

  // ==================== Toast & Discovery Notifications ====================
  const codexToastStack = document.getElementById('codex-toast-stack')!;

  function showDiscoveryToast(label: string, accent = '✦'): void {
    const item = document.createElement('div');
    item.className = 'codex-toast';
    item.textContent = `${accent} 图鉴点亮：${label}`;
    codexToastStack.appendChild(item);
    while (codexToastStack.children.length > 4) {
      codexToastStack.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      item.classList.add('fading');
      window.setTimeout(() => item.remove(), 240);
    }, 2700);
  }

  function showAchievementToast(title: string, shardReward: number): void {
    const item = document.createElement('div');
    item.className = 'codex-toast achievement-toast';
    item.appendChild(createIconElement('medal'));
    const txt = document.createElement('span');
    txt.textContent = `勋章达成：${title}`;
    item.appendChild(txt);
    if (shardReward > 0) {
      const rw = document.createElement('span');
      rw.className = 'codex-toast-reward';
      rw.textContent = `+${formatNumber(shardReward)} 潮晶`;
      item.appendChild(rw);
    }
    codexToastStack.appendChild(item);
    while (codexToastStack.children.length > 4) {
      codexToastStack.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      item.classList.add('fading');
      window.setTimeout(() => item.remove(), 260);
    }, 3600);
  }

  const toastNotice = document.getElementById('toast-notice')!;
  let toastTimer = 0;

  function showToast(
    message: string,
    options?: { readonly intermission?: boolean; readonly durationMs?: number },
  ): void {
    toastNotice.textContent = message;
    toastNotice.classList.toggle('is-intermission-tip', Boolean(options?.intermission));
    toastNotice.classList.remove('hidden');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastNotice.classList.add('hidden');
      toastNotice.classList.remove('is-intermission-tip');
      toastTimer = 0;
    }, options?.durationMs ?? 3200);
  }

  function notifyIntermissionPendingLevelUps(): void {
    const pendingLv = Math.max(0, Math.floor(sim.pendingLevelUps));
    if (pendingLv < 2) return;
    const hasEvo = Math.max(0, Math.floor(sim.pendingEvolutionPicks)) > 0;
    showToast(
      hasEvo
        ? `当前暂存 ×${pendingLv} 次升级（含主炮进化），回到战场按 C / U 随时连抽`
        : `当前暂存 ×${pendingLv} 次升级，回到战场按 C / U 随时连抽`,
      { intermission: true, durationMs: 4400 },
    );
  }

  // ==================== Title Hub DOM Refs & Synchronizers ====================
  const versionBadge = document.getElementById('version-badge')!;
  const btnOpenGuide = document.getElementById('btn-open-guide');
  const btnGuideBadge = document.getElementById('btn-guide-badge');
  const btnCodexBadge = document.getElementById('btn-codex-badge')!;
  const btnArchiveBadge = document.getElementById('btn-archive-badge')!;
  const btnChallengeLabel = document.getElementById('btn-challenge-label')!;
  const btnChallengeBadge = document.getElementById('btn-challenge-badge')!;
  const btnStartLabel = document.getElementById('btn-start-label')!;

  const titleLoadoutPlate = document.getElementById('title-loadout-plate')!;
  const titleHullEmblem = document.getElementById('title-hull-emblem')!;
  const titleHullName = document.getElementById('title-hull-name')!;
  const titleHullTrialEl = document.getElementById('title-hull-trial');
  const titleHullMasteryEl = document.getElementById('title-hull-mastery');
  const titleWeaponModEl = document.getElementById('title-weapon-mod')!;
  const titleChallengeTag = document.getElementById('title-challenge-tag')!;
  const titleChallengeSummary = document.getElementById('title-challenge-summary')!;
  const titleMissionStrip = document.getElementById('title-mission-strip');
  const titleMissionTag = document.getElementById('title-mission-tag');
  const titleMissionName = document.getElementById('title-mission-name');
  const titleMissionReward = document.getElementById('title-mission-reward');
  const titleMissionFill = document.getElementById('title-mission-fill');
  const titleMissionProg = document.getElementById('title-mission-prog');
  const titleModeSwitcher = document.getElementById('title-mode-switcher')!;
  const titleModeDesc = document.getElementById('title-mode-desc')!;
  const titleModeMult = document.getElementById('title-mode-mult')!;
  const titleDailyCard = document.getElementById('title-daily-card')!;
  const titleDailyCode = document.getElementById('title-daily-code')!;
  const titleDailyStatus = document.getElementById('title-daily-status')!;
  const titleDailyLoadout = document.getElementById('title-daily-loadout')!;
  const themeMatrixEl = document.getElementById('title-theme-matrix')!;
  const endMissionBanner = document.getElementById('end-mission-banner');
  const endMissionText = document.getElementById('end-mission-text');
  const endShardsTotalEl = document.getElementById('end-shards-total');

  versionBadge.textContent = `[v${APP_VERSION}]`;

  function buildArchiveSnapshot(): ArchiveModalSnapshot {
    let totalShards = 0;
    for (let i = 0; i < ACHIEVEMENT_DEFS.length; i++) {
      const def = ACHIEVEMENT_DEFS[i];
      if (achievementState.unlocked[def.id]) {
        totalShards += def.shardReward;
      }
    }
    return {
      unlockedAchievements: achievementState.unlocked,
      stats: achievementState.stats,
      totalShardsFromAchievements: totalShards,
    };
  }

  function syncCodexTitleBadge(): void {
    const prog = getCodexProgress();
    btnCodexBadge.textContent = `${prog.discovered}/${prog.total}`;
  }

  function syncArchiveTitleBadge(): void {
    const unlockedCount = Object.keys(achievementState.unlocked).length;
    btnArchiveBadge.textContent = `${unlockedCount}/${ACHIEVEMENT_DEFS.length}`;
  }

  function syncEndMissionBanner(): void {
    if (!endMissionBanner || !endMissionText) return;
    let claimableCount = 0;
    let totalShards = 0;
    for (let i = 0; i < missionState.active.length; i++) {
      const slot = missionState.active[i];
      const def = getMissionDef(slot.id);
      if (slot.completed || slot.progress >= def.target) {
        claimableCount++;
        totalShards += def.rewardShards;
      }
    }
    if (claimableCount > 0) {
      endMissionBanner.classList.remove('hidden');
      endMissionText.textContent =
        claimableCount === 1
          ? `星港悬赏已完成，前往领取 +${formatNumber(totalShards)} 潮晶！`
          : `${claimableCount} 项星港悬赏已完成，前往领取 +${formatNumber(totalShards)} 潮晶！`;
    } else {
      endMissionBanner.classList.add('hidden');
    }
    if (endShardsTotalEl) {
      endShardsTotalEl.textContent = formatNumber(metaState.shards);
    }
  }

  function syncMissionUi(): void {
    const claimable = countClaimableMissions(missionState);
    if (btnOpenGuide) {
      btnOpenGuide.classList.toggle('has-claimable', claimable > 0);
    }
    if (btnGuideBadge) {
      btnGuideBadge.classList.toggle('hidden', claimable <= 0);
      if (claimable > 0) {
        btnGuideBadge.textContent = `可领 ${claimable}`;
      }
    }

    if (titleMissionStrip && missionState.active.length > 0) {
      let featured = missionState.active[0];
      let bestScore = -1;
      for (let i = 0; i < missionState.active.length; i++) {
        const slot = missionState.active[i];
        const def = getMissionDef(slot.id);
        const ready = slot.completed || slot.progress >= def.target;
        const score = ready ? 2 + (10 - i) * 0.01 : slot.progress / Math.max(1, def.target);
        if (score > bestScore) {
          bestScore = score;
          featured = slot;
        }
      }
      const def = getMissionDef(featured.id);
      const isReady = featured.completed || featured.progress >= def.target;
      const pct = Math.max(
        0,
        Math.min(100, Math.round((featured.progress / Math.max(1, def.target)) * 100)),
      );
      titleMissionStrip.classList.toggle('is-claimable', isReady);
      if (titleMissionTag) {
        titleMissionTag.textContent = isReady
          ? claimable > 1
            ? `可领 ${claimable} 项`
            : '点击领奖'
          : '星港悬赏';
      }
      if (titleMissionName) {
        titleMissionName.textContent = def.name;
      }
      if (titleMissionReward) {
        titleMissionReward.textContent = `+${formatNumber(def.rewardShards)} 潮晶`;
      }
      if (titleMissionFill) {
        titleMissionFill.style.width = `${pct}%`;
      }
      if (titleMissionProg) {
        titleMissionProg.textContent = isReady
          ? '已完成 · 直达领奖'
          : formatMissionProgress(def, featured.progress);
      }
    }

    if (guideModal.isOpen()) {
      guideModal.update(missionState, metaState.shards);
    }
    syncEndMissionBanner();
  }
  syncMissionUiRef = syncMissionUi;

  function syncChallengeAndLoadoutUi(): void {
    const isDaily = selectedMode === 'daily';
    const modeDef = getGameModeDef(selectedMode);
    const daily = isDaily ? buildDailyConfig(getDailyDateKey()) : null;

    const displayHullId: HullId = daily ? daily.hullId : selectedHull;
    const displayWeaponModId: WeaponModId = daily ? daily.weaponModId : selectedWeaponMod;
    const displayChallenges: readonly ChallengeId[] = daily ? daily.challengeIds : activeChallenges;

    const hull = getHullDef(displayHullId);
    const wMod = getWeaponModDef(displayWeaponModId);
    const mods = computeChallengeModifiers(displayChallenges);
    const isSandbox = modeDef.rules.isSandbox;
    const totalMult = Number((mods.shardBonusMult * modeDef.rules.shardRewardMult).toFixed(2));
    masteryState = loadMasteryState();
    const masteryRec = masteryState.hulls[displayHullId];
    const masteryLv = masteryRec?.level ?? 1;
    const isMaster = masteryLv >= HULL_MASTERY_MAX_LEVEL;

    // Current Sortie Nameplate
    const unlockedHulls = loadUnlockedHulls();
    const isTrialActive =
      !isDaily && !unlockedHulls.includes(displayHullId) && displayHullId === getDailyTrialHullId();
    titleHullEmblem.textContent = '';
    titleHullEmblem.appendChild(buildHullEmblemSvg(hull));
    titleHullName.textContent = isDaily ? `${hull.name} [每日指定]` : hull.name;
    if (titleHullTrialEl) {
      titleHullTrialEl.classList.toggle('hidden', !isTrialActive);
    }
    if (titleHullMasteryEl) {
      titleHullMasteryEl.textContent = isMaster ? '★ 宗师 Lv.10' : `Lv.${masteryLv}`;
      titleHullMasteryEl.classList.toggle('is-master', isMaster);
    }
    titleWeaponModEl.textContent = `主炮：${wMod.name}`;
    titleChallengeTag.textContent = isSandbox ? 'SANDBOX' : `×${totalMult.toFixed(2)}`;
    titleChallengeSummary.textContent = isSandbox
      ? '自由靶场 · 演武控制台'
      : mods.activeCount > 0
        ? `${mods.difficultyTierLabel} · ${mods.activeCount} 协议`
        : '标准协议';

    // Secondary Challenge button label & badge
    btnChallengeLabel.textContent =
      selectedHull === 'prism01' ? '出击配置' : `配置 · ${getHullDef(selectedHull).name}`;
    const userMods = computeChallengeModifiers(activeChallenges);
    if (userMods.activeCount > 0) {
      btnChallengeBadge.textContent = `×${userMods.shardBonusMult.toFixed(2)}`;
      btnChallengeBadge.classList.remove('hidden');
    } else {
      btnChallengeBadge.classList.add('hidden');
    }

    // 5-Mode Switcher & Brief
    const modeBtns = titleModeSwitcher.querySelectorAll<HTMLButtonElement>('.mode-seg-btn');
    modeBtns.forEach((btn) => {
      const m = btn.dataset.mode as GameModeId | undefined;
      const active = m === selectedMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    titleModeDesc.textContent = modeDef.subtitle;
    titleModeMult.textContent = isSandbox
      ? '演武靶场 · 免计榜单'
      : `潮晶 ×${modeDef.rules.shardRewardMult.toFixed(2)}`;

    const MODE_CTA_LABELS: Record<GameModeId, string> = {
      campaign: '开始突围',
      endless: '潜入无尽深渊',
      bossRush: '开启首领连战',
      daily: '执行每日协议',
      sandbox: '进入演武沙盒',
    };
    btnStartLabel.textContent = MODE_CTA_LABELS[selectedMode];

    if (daily) {
      const rec = achievementState.dailyHistory[daily.dateKey];
      const starterRelicName = RELIC_MAP[daily.starterRelicId]?.name ?? '未知奇物';
      titleDailyCode.textContent = `${daily.code} // UTC`;
      if (rec?.cleared) {
        titleDailyStatus.textContent = `今日已通关 · 最高击破 ${formatNumber(rec.bestKills)}`;
        titleDailyStatus.classList.add('cleared');
      } else if (rec) {
        titleDailyStatus.textContent = `今日最佳 W.${rec.bestWave} · 击破 ${formatNumber(rec.bestKills)}`;
        titleDailyStatus.classList.remove('cleared');
      } else {
        titleDailyStatus.textContent = '今日未出击 · 全球同卷';
        titleDailyStatus.classList.remove('cleared');
      }
      titleDailyLoadout.textContent = `机体 ${hull.name} · 模组 ${wMod.name} · 起始奇物「${starterRelicName}」· 2 项固定协议`;
      titleDailyCard.classList.remove('hidden');
    } else {
      titleDailyCard.classList.add('hidden');
    }
  }

  function selectGameMode(mode: GameModeId): void {
    if (selectedMode === mode) return;
    audio.unlock();
    selectedMode = mode;
    loadoutPrefs = setSelectedMode(mode);
    sim.setGameMode(mode);
    syncChallengeAndLoadoutUi();
    audio.playCardHover();
  }

  titleModeSwitcher.querySelectorAll<HTMLButtonElement>('.mode-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mode as GameModeId | undefined;
      if (m) selectGameMode(m);
    });
  });

  function exportPosterWithToast(entry: LeaderboardRunEntry, rank: number | null): void {
    audio.unlock();
    const res = renderSharePoster(entry, rank, true);
    showToast(`已生成并下载战报海报 · ${res.filename}`);
  }

  // ==================== Overlays & Confirmation Modal ====================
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
    syncAudioMuffle();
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
    syncAudioMuffle();
  }

  // Level-up Draft DOM Refs
  const draftPanel = document.getElementById('draft-panel')!;
  const draftEyebrow = document.getElementById('draft-eyebrow')!;
  const draftTitle = document.getElementById('draft-title')!;
  const draftEvoPill = document.getElementById('draft-evo-pill');
  const draftBankedBadge = document.getElementById('draft-banked-badge');
  const draftSynergyBar = document.getElementById('draft-synergy-bar')!;
  const draftBanishBanner = document.getElementById('draft-banish-banner')!;
  const draftCards = document.getElementById('draft-cards')!;
  const btnDraftReroll = document.getElementById('btn-draft-reroll') as HTMLButtonElement;
  const draftRerollCountEl = document.getElementById('draft-reroll-count')!;
  const btnDraftBanish = document.getElementById('btn-draft-banish') as HTMLButtonElement;
  const draftBanishLabelEl = document.getElementById('draft-banish-label')!;
  const draftBanishCountEl = document.getElementById('draft-banish-count')!;
  const btnDraftSkip = document.getElementById('btn-draft-skip') as HTMLButtonElement;
  const draftSkipLabelEl = document.getElementById('draft-skip-label')!;
  const btnDraftDefer = document.getElementById('btn-draft-defer') as HTMLButtonElement | null;

  let hasShownBankedGuideTip = false;

  const endEyebrow = document.getElementById('end-eyebrow')!;
  const endTitle = document.getElementById('end-title')!;
  const endDesc = document.getElementById('end-desc')!;
  const endShardsLabel = document.getElementById('end-shards-label');
  const endStats = document.getElementById('end-stats')!;
  const endRunTitleBadge = document.getElementById('end-run-title-badge');
  const endRunTitleGlyph = document.getElementById('end-run-title-glyph');
  const endRunTitleName = document.getElementById('end-run-title-name');
  const endRunTitleEn = document.getElementById('end-run-title-en');
  const endRunTitleSub = document.getElementById('end-run-title-sub');
  const endDpsSection = document.getElementById('end-dps-section');
  const endDpsTotal = document.getElementById('end-dps-total');
  const endDpsList = document.getElementById('end-dps-list');
  const endMasterySection = document.getElementById('end-mastery-section');
  const endMasteryHull = document.getElementById('end-mastery-hull');
  const endMasteryXpGain = document.getElementById('end-mastery-xp-gain');
  const endMasteryLevel = document.getElementById('end-mastery-level');
  const endMasteryLevelup = document.getElementById('end-mastery-levelup');
  const endMasteryFill = document.getElementById('end-mastery-fill');
  const endMasteryNote = document.getElementById('end-mastery-note');
  const btnEndless = document.getElementById('btn-endless')!;
  const btnPauseAutoAim = document.getElementById('btn-pause-autoaim')!;

  let activeDraftChoices: UpgradeId[] = [];
  let banishModeActive = false;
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

  // Single reused input state (zero per-frame allocations)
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
    primaryActionPressed: false,
    polarityShiftPressed: false,
    mouseDown: false,
  };
  let touchMoveX = 0;
  let touchMoveY = 0;

  function syncAudioMuffle(): void {
    const anyModalOpen =
      sim.mode === 'paused' ||
      sim.mode === 'levelup' ||
      sim.mode === 'relicPick' ||
      sim.mode === 'shop' ||
      sim.mode === 'routePick' ||
      sim.mode === 'encounter' ||
      sim.mode === 'evolutionPick' ||
      metaHub.isMetaModalOpen() ||
      leaderboardModal.isOpen() ||
      codexModal.isOpen() ||
      guideModal.isOpen() ||
      archiveModal.isOpen() ||
      settingsModal.isOpen() ||
      challengeModal.isOpen() ||
      relicModal.isOpen() ||
      shopModal.isOpen() ||
      sectorRouteModal.isOpen() ||
      encounterModal.isOpen() ||
      evolutionModal.isOpen() ||
      tacticalModal.isOpen() ||
      isConfirmOpen();
    audio.setMusicMuffled(anyModalOpen);
  }

  function syncThemeIndicators(): void {
    syncThemeMatrixActive(themeMatrixEl, themeIndex);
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

  renderThemeMatrix(themeMatrixEl, THEMES, themeIndex, (idx) => {
    audio.unlock();
    setThemeByIndex(idx);
    audio.playCardHover();
  });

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
    sim.setVisualSettings(visualSettings);
    audio.setBgmVolume(visualSettings.bgmVolume);
    audio.setSfxVolume(visualSettings.sfxVolume);
    hud.syncVisualIntensity(visualIntensity);
  }

  function syncVisualIntensityLabels(): void {
    renderer.setVisualSettings(visualSettings);
    sim.setVisualSettings(visualSettings);
    audio.setBgmVolume(visualSettings.bgmVolume);
    audio.setSfxVolume(visualSettings.sfxVolume);
    hud.syncVisualIntensity(visualIntensity);
    settingsModal.sync(visualSettings, visualIntensity);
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
    const hidePauseForSubModal =
      settingsModal.isOpen() ||
      codexModal.isOpen() ||
      guideModal.isOpen() ||
      archiveModal.isOpen() ||
      tacticalModal.isOpen();
    overlayTitle.classList.toggle('hidden', m !== 'title');
    overlayLevelUp.classList.toggle('hidden', m !== 'levelup');
    overlayPause.classList.toggle('hidden', m !== 'paused' || hidePauseForSubModal);
    overlayEnd.classList.toggle('hidden', m !== 'victory' && m !== 'gameover');
    if (m !== 'relicPick' && relicModal.isOpen()) relicModal.close();
    if (m !== 'shop' && shopModal.isOpen()) shopModal.close();
    if (m !== 'routePick' && sectorRouteModal.isOpen()) sectorRouteModal.close();
    if (m !== 'encounter' && encounterModal.isOpen()) encounterModal.close();
    if (m !== 'evolutionPick' && evolutionModal.isOpen()) evolutionModal.close();
    if (m !== 'paused' && m !== 'playing' && tacticalModal.isOpen()) {
      autoPausedByTactical = false;
      tacticalModal.close();
    }
    hud.setVisible(m !== 'title');
    syncTouchLayerVisibility();
    syncAudioMuffle();
  }
  syncOverlaysRef = syncOverlays;

  // ==================== Achievements & Codex Milestones Evaluation ====================
  let runSubmittedAdd = {
    totalRuns: 0,
    kills: 0,
    grazes: 0,
    beaconsCaptured: 0,
    fusionsUnlocked: 0,
    shopPurchases: 0,
    bossesDefeated: 0,
    flawlessBossKills: 0,
    overdriveActivations: 0,
    reviveBossComeback: 0,
    campaignClears: 0,
    bossRushClears: 0,
    dailyClears: 0,
    curseClearCount: 0,
    abyssBossHighRiskKills: 0,
  };

  let missionSubmittedAdd = {
    beaconsCaptured: 0,
    polarityAbsorbs: 0,
    bossesDefeated: 0,
    riftsDestroyed: 0,
    slipstreamsPassed: 0,
    weaponEvolutions: 0,
    fusionsUnlocked: 0,
    encountersCompleted: 0,
    elitesKilled: 0,
    shopRelicsBought: 0,
    overdriveActivations: 0,
    hullSubmitted: false,
  };

  function resetSubmittedRunAdd(): void {
    runSubmittedAdd = {
      totalRuns: 0,
      kills: 0,
      grazes: 0,
      beaconsCaptured: 0,
      fusionsUnlocked: 0,
      shopPurchases: 0,
      bossesDefeated: 0,
      flawlessBossKills: 0,
      overdriveActivations: 0,
      reviveBossComeback: 0,
      campaignClears: 0,
      bossRushClears: 0,
      dailyClears: 0,
      curseClearCount: 0,
      abyssBossHighRiskKills: 0,
    };
    missionSubmittedAdd = {
      beaconsCaptured: 0,
      polarityAbsorbs: 0,
      bossesDefeated: 0,
      riftsDestroyed: 0,
      slipstreamsPassed: 0,
      weaponEvolutions: 0,
      fusionsUnlocked: 0,
      encountersCompleted: 0,
      elitesKilled: 0,
      shopRelicsBought: 0,
      overdriveActivations: 0,
      hullSubmitted: false,
    };
  }

  function applyEarnedMetaShards(amount: number): void {
    if (amount <= 0) return;
    metaState = grantMetaShards(metaState, amount);
    sim.setWalletShards(metaState.shards);
    metaHub.syncTitleHub(metaState);
    if (metaHub.isMetaModalOpen()) {
      metaHub.refreshMetaModal(metaState);
    }
    if (!overlayEnd.classList.contains('hidden')) {
      metaHub.syncEndSettlement(metaState, lastEndShardsEarned);
    } else if (endShardsTotalEl) {
      endShardsTotalEl.textContent = formatNumber(metaState.shards);
    }
  }

  function syncRunMissionsProgress(): void {
    if (getGameModeDef(sim.activeMode).rules.isSandbox) return;
    const ext = sim.getExtendedHudState();
    const rs = ext.runStats;
    const simExt = sim as SimV3Extensions;

    const curBeacons = Math.max(sim.runBeaconsCaptured, rs.beaconsCaptured);
    const curPolarity = sim.polarityAbsorbCount;
    const curBosses = Math.max(sim.bossesDefeated, rs.bossesDefeated);
    const curRifts = Math.max(sim.runRiftsDestroyed, rs.riftsDestroyed);
    const curSlipstreams = simExt.runSlipstreamsPassed ?? 0;
    const curWeaponEvos = sim.ownedEvolutions.length;
    const curFusions = Math.max(sim.runFusionsUnlocked, rs.fusionsUnlocked);
    const curEncounters = Math.max(simExt.runEncountersCompleted ?? 0, localRunEncountersCompleted);
    const curElites = Math.max(sim.runElitesKilled, rs.elitesKilled);
    const curShopRelics = Math.max(simExt.runShopRelicsBought ?? 0, localRunShopRelicsBought);
    const curOverdrives = Math.max(simExt.runOverdriveActivations ?? 0, rs.overdriveActivations);

    const dBeacons = Math.max(0, curBeacons - missionSubmittedAdd.beaconsCaptured);
    const dPolarity = Math.max(0, curPolarity - missionSubmittedAdd.polarityAbsorbs);
    const dBosses = Math.max(0, curBosses - missionSubmittedAdd.bossesDefeated);
    const dRifts = Math.max(0, curRifts - missionSubmittedAdd.riftsDestroyed);
    const dSlipstreams = Math.max(0, curSlipstreams - missionSubmittedAdd.slipstreamsPassed);
    const dWeaponEvos = Math.max(0, curWeaponEvos - missionSubmittedAdd.weaponEvolutions);
    const dFusions = Math.max(0, curFusions - missionSubmittedAdd.fusionsUnlocked);
    const dEncounters = Math.max(0, curEncounters - missionSubmittedAdd.encountersCompleted);
    const dElites = Math.max(0, curElites - missionSubmittedAdd.elitesKilled);
    const dShopRelics = Math.max(0, curShopRelics - missionSubmittedAdd.shopRelicsBought);
    const dOverdrives = Math.max(0, curOverdrives - missionSubmittedAdd.overdriveActivations);

    missionSubmittedAdd.beaconsCaptured += dBeacons;
    missionSubmittedAdd.polarityAbsorbs += dPolarity;
    missionSubmittedAdd.bossesDefeated += dBosses;
    missionSubmittedAdd.riftsDestroyed += dRifts;
    missionSubmittedAdd.slipstreamsPassed += dSlipstreams;
    missionSubmittedAdd.weaponEvolutions += dWeaponEvos;
    missionSubmittedAdd.fusionsUnlocked += dFusions;
    missionSubmittedAdd.encountersCompleted += dEncounters;
    missionSubmittedAdd.elitesKilled += dElites;
    missionSubmittedAdd.shopRelicsBought += dShopRelics;
    missionSubmittedAdd.overdriveActivations += dOverdrives;

    const delta: MissionProgressDelta = {
      beaconsCaptured: dBeacons,
      polarityAbsorbs: dPolarity,
      bossesDefeated: dBosses,
      riftsDestroyed: dRifts,
      slipstreamsPassed: dSlipstreams,
      weaponEvolutions: dWeaponEvos,
      fusionsUnlocked: dFusions,
      encountersCompleted: dEncounters,
      hullIdUsed: missionSubmittedAdd.hullSubmitted ? undefined : sim.selectedHullId,
      grazesInRun: Math.max(sim.grazeCount, rs.grazes),
      elitesKilled: dElites,
      maxSynergyTierReached: rs.maxSynergyTierReached,
      shopRelicsBought: dShopRelics,
      waveReached: sim.wave,
      overdriveActivations: dOverdrives,
    };
    missionSubmittedAdd.hullSubmitted = true;

    const res = applyRunProgressToMissions(delta);
    missionState = res.state;
    if (res.newlyCompleted.length > 0) {
      const rewardSum = res.newlyCompleted.reduce((acc, m) => acc + m.rewardShards, 0);
      const names = res.newlyCompleted.map((m) => `「${m.name}」`).join('、');
      audio.playAchievement();
      showToast(`星港悬赏已完成：${names} · 前往手册领取 +${formatNumber(rewardSum)} 潮晶！`);
    }
    syncMissionUi();
  }

  function evaluateProgressRewards(isRunEnd: boolean, won: boolean): void {
    if (getGameModeDef(sim.activeMode).rules.isSandbox) return;
    // 1. Codex Milestones (25% / 50% / 75% / 100%)
    const codexProg = getCodexProgress();
    const milestoneRes = claimCodexMilestones(codexProg.discovered);
    if (milestoneRes.newlyClaimed.length > 0) {
      achievementState = milestoneRes.state;
      applyEarnedMetaShards(milestoneRes.rewardShards);
      audio.playAchievement();
      for (const m of milestoneRes.newlyClaimed) {
        showAchievementToast(`图鉴收集 ${m.pct}% · ${m.title}`, m.shardReward);
      }
    }

    // 2. Build non-duplicated Achievement Stats Delta & High-Water Snapshot
    const codexSnapshot = loadCodex();
    const uniqueBossesDefeated = Object.values(codexSnapshot.bosses).filter((b) => b.kills > 0).length;
    const uniqueRelicsDiscovered = Object.values(codexSnapshot.relics).filter((r) => r.discovered).length;
    const codexPct = Math.floor((codexProg.discovered / Math.max(1, codexProg.total)) * 100);
    const unlockedHullsCount = loadUnlockedHulls().length;
    const metaTotalLv = getMetaTotalProgress(metaState).current;

    const ext = sim.getExtendedHudState();
    const rs = ext.runStats;
    const inActiveOrSettlingRun = sim.mode !== 'title' || isRunEnd;

    const dKills = inActiveOrSettlingRun ? Math.max(0, rs.kills - runSubmittedAdd.kills) : 0;
    const dGrazes = inActiveOrSettlingRun ? Math.max(0, rs.grazes - runSubmittedAdd.grazes) : 0;
    const dBeacons = inActiveOrSettlingRun
      ? Math.max(0, rs.beaconsCaptured - runSubmittedAdd.beaconsCaptured)
      : 0;
    const dFusions = inActiveOrSettlingRun
      ? Math.max(0, rs.fusionsUnlocked - runSubmittedAdd.fusionsUnlocked)
      : 0;
    const dShop = inActiveOrSettlingRun
      ? Math.max(0, rs.shopPurchases - runSubmittedAdd.shopPurchases)
      : 0;
    const dBosses = inActiveOrSettlingRun
      ? Math.max(0, rs.bossesDefeated - runSubmittedAdd.bossesDefeated)
      : 0;
    const dFlawless = inActiveOrSettlingRun
      ? Math.max(0, rs.bossNoHitStreak - runSubmittedAdd.flawlessBossKills)
      : 0;
    const dOd = inActiveOrSettlingRun
      ? Math.max(0, rs.overdriveActivations - runSubmittedAdd.overdriveActivations)
      : 0;
    const dRevive = inActiveOrSettlingRun
      ? Math.max(0, rs.reviveBossComeback - runSubmittedAdd.reviveBossComeback)
      : 0;

    let dRuns = 0;
    let dCampaignClears = 0;
    let dBossRushClears = 0;
    let dDailyClears = 0;
    let dCurseClears = 0;
    let dAbyssHighRisk = 0;

    if (isRunEnd && runSubmittedAdd.totalRuns === 0) {
      dRuns = 1;
      runSubmittedAdd.totalRuns = 1;
      if (won) {
        if (sim.activeMode === 'campaign' && runSubmittedAdd.campaignClears === 0) {
          dCampaignClears = 1;
          runSubmittedAdd.campaignClears = 1;
        }
        if (sim.activeMode === 'bossRush' && runSubmittedAdd.bossRushClears === 0) {
          dBossRushClears = 1;
          runSubmittedAdd.bossRushClears = 1;
        }
        if (sim.activeMode === 'daily' && runSubmittedAdd.dailyClears === 0) {
          dDailyClears = 1;
          runSubmittedAdd.dailyClears = 1;
        }
        if (
          rs.curseCount >= 1 &&
          (sim.activeMode === 'campaign' || sim.activeMode === 'bossRush') &&
          runSubmittedAdd.curseClearCount === 0
        ) {
          dCurseClears = 1;
          runSubmittedAdd.curseClearCount = 1;
        }
        if (
          sim.wave >= CAMPAIGN_FINAL_WAVE &&
          rs.challengeCount >= 2 &&
          runSubmittedAdd.abyssBossHighRiskKills === 0
        ) {
          dAbyssHighRisk = 1;
          runSubmittedAdd.abyssBossHighRiskKills = 1;
        }
      }
    }

    runSubmittedAdd.kills += dKills;
    runSubmittedAdd.grazes += dGrazes;
    runSubmittedAdd.beaconsCaptured += dBeacons;
    runSubmittedAdd.fusionsUnlocked += dFusions;
    runSubmittedAdd.shopPurchases += dShop;
    runSubmittedAdd.bossesDefeated += dBosses;
    runSubmittedAdd.flawlessBossKills += dFlawless;
    runSubmittedAdd.overdriveActivations += dOd;
    runSubmittedAdd.reviveBossComeback += dRevive;

    const delta: AchievementStatsSnapshot = {
      totalRuns: dRuns,
      totalKills: dKills,
      bestKills: inActiveOrSettlingRun ? rs.kills : metaState.bestKills,
      bestChain: inActiveOrSettlingRun ? rs.maxChain : 0,
      totalGrazes: dGrazes,
      bestGrazesInRun: inActiveOrSettlingRun ? rs.grazes : 0,
      beaconsCaptured: dBeacons,
      totalFusions: dFusions,
      bestFusionsInRun: inActiveOrSettlingRun ? rs.fusionsUnlocked : 0,
      maxSynergyTierReached: inActiveOrSettlingRun ? rs.maxSynergyTierReached : 0,
      shopPurchasesTotal: dShop,
      bestRelicsInRun: inActiveOrSettlingRun ? rs.relicCount : 0,
      abyssalRelicsInRun: inActiveOrSettlingRun ? rs.abyssalRelicCount : 0,
      skipsInWinningRun: isRunEnd && won ? rs.skippedDraftCount : 0,
      totalBosses: dBosses,
      uniqueBossesDefeated,
      flawlessBossKills: dFlawless,
      bestBossesInRun: inActiveOrSettlingRun ? rs.bossesDefeated : metaState.bestBosses,
      abyssBossHighRiskKills: dAbyssHighRisk,
      codexPct,
      unlockedHullsCount,
      campaignClears: dCampaignClears,
      endlessBestWave:
        inActiveOrSettlingRun && (sim.endless || sim.activeMode === 'endless') ? sim.wave : 0,
      bossRushClears: dBossRushClears,
      dailyClears: dDailyClears,
      metaUpgradesTotalLevel: metaTotalLv,
      curseClearCount: dCurseClears,
      maxCursesWave12: inActiveOrSettlingRun && sim.wave >= 12 ? rs.curseCount : 0,
      maxChallengesCleared: isRunEnd && won ? rs.challengeCount : 0,
      manualAimBestWave: inActiveOrSettlingRun && rs.manualAimOnly ? sim.wave : 0,
      reviveBossComeback: dRevive,
      uniqueRelicsDiscovered,
      overdriveActivations: dOd,
      bestWave: inActiveOrSettlingRun ? sim.wave : metaState.bestWave,
    };

    const evalRes = mergeRunStatsAndEvaluate(delta);
    achievementState = evalRes.state;

    if (evalRes.newlyUnlocked.length > 0) {
      applyEarnedMetaShards(evalRes.rewardShards);
      audio.playAchievement();
      for (const def of evalRes.newlyUnlocked) {
        showAchievementToast(def.name, def.shardReward);
      }
    }

    syncArchiveTitleBadge();
    if (archiveModal.isOpen()) {
      archiveModal.update(buildArchiveSnapshot());
    }
  }

  function handleRelicDiscovered(relicId: RelicId): void {
    if (recordRelicPicked(relicId)) {
      const label = getCodexEntryLabel('relic', relicId);
      if (label) showDiscoveryToast(label, '⬡');
      syncCodexTitleBadge();
    }
  }

  // ==================== Active Run Settlement & Start ====================
  let activeRunClaimedShards = 0;
  let activeRunClaimedBonusShards = 0;
  let activeRunClaimedMasteryXp = 0;
  let lastEndShardsEarned = 0;
  let activeRunId = createRunId();
  let lastSettledEntry: LeaderboardRunEntry | null = null;
  let lastMasteryResult: GrantHullMasteryXpResult | null = null;

  function buildCurrentRunEntry(won: boolean): LeaderboardRunEntry {
    const runTitle = sim.computeCurrentRunTitle();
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
      endless: sim.endless || sim.activeMode === 'endless',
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
      hullId: sim.selectedHullId,
      weaponModId: sim.activeWeaponMod,
      mode: sim.activeMode,
      challenges: [...sim.activeChallengeIds],
      relicIds: [...sim.ownedRelics],
      curseIds: [...sim.activeCurses],
      dailyDateKey: sim.dailyDateKey ?? undefined,
      ...(runTitle ? { runTitle: runTitle.title, runTitleColor: runTitle.accentColor } : {}),
    } as LeaderboardRunEntry;
  }

  function settleActiveRun(won = false): number {
    if (sim.mode === 'title') return 0;
    const modeRules = getGameModeDef(sim.activeMode).rules;
    if (modeRules.isSandbox) {
      lastMasteryResult = null;
      return 0;
    }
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
      metaState = grantMetaShards(metaState, newBonus);
    }

    const totalMasteryXp = calcRunMasteryXp({
      wave: sim.wave,
      kills: sim.kills,
      bossesDefeated: sim.bossesDefeated,
      absorbs: sim.polarityAbsorbCount,
      won,
    });
    const newMasteryXp = Math.max(0, totalMasteryXp - activeRunClaimedMasteryXp);
    const isFirstMasteryCommit = activeRunClaimedMasteryXp === 0;
    activeRunClaimedMasteryXp += newMasteryXp;
    lastMasteryResult = grantHullMasteryXp(sim.selectedHullId, newMasteryXp, {
      wave: sim.wave,
      kills: sim.kills,
      bossesDefeated: sim.bossesDefeated,
      absorbs: sim.polarityAbsorbCount,
      won,
      countRun: isFirstMasteryCommit,
    });
    masteryState = lastMasteryResult.state;

    const syncedHulls = syncMilestoneUnlockedHulls({
      totalKills: records.totalKills,
      bestKills: metaState.bestKills,
      bestWave: metaState.bestWave,
      bestBosses: metaState.bestBosses,
      bestChain: getBestChainRecord(),
    });
    if (syncedHulls.newlyUnlocked.length > 0) {
      const names = syncedHulls.newlyUnlocked.map((id) => getHullDef(id).name).join('、');
      showToast(`里程碑达成 · 解锁新战舰：${names}`);
    }

    if (sim.activeMode === 'daily' && sim.dailyDateKey) {
      const dailyRes = recordDailyRunResult(sim.dailyDateKey, sim.wave, sim.kills, won);
      achievementState = dailyRes.state;
    }

    if (modeRules.countsForAchievements) {
      evaluateProgressRewards(true, won);
    }
    syncRunMissionsProgress();
    flushCodex();
    metaHub.syncTitleHub(metaState);
    syncCodexTitleBadge();
    syncChallengeAndLoadoutUi();

    if (modeRules.countsForLeaderboard) {
      const entry = buildCurrentRunEntry(won);
      recordLeaderboardRun(entry);
      lastSettledEntry = entry;
    }
    return settled.shardsEarned + newBonus;
  }

  function startRunWithMeta(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    guideModal.close();
    archiveModal.close();
    settingsModal.close();
    challengeModal.close();
    relicModal.close();
    shopModal.close();
    sectorRouteModal.close();
    encounterModal.close();
    evolutionModal.close();
    tacticalModal.close();
    currentShopCurseOffers = [];
    localRunShopRelicsBought = 0;
    localRunEncountersCompleted = 0;
    banishModeActive = false;
    autoPausedByModal = false;
    autoPausedByTactical = false;
    activeRunClaimedShards = 0;
    activeRunClaimedBonusShards = 0;
    activeRunClaimedMasteryXp = 0;
    resetSubmittedRunAdd();
    activeRunId = createRunId();
    lastSettledEntry = null;
    lastMasteryResult = null;
    hud.reset();

    if (selectedMode !== 'daily') {
      const unlockedNow = loadUnlockedHulls();
      if (!isHullPlayable(selectedHull, unlockedNow, getDailyTrialHullId())) {
        selectedHull = 'prism01';
        saveSelectedHull('prism01');
        syncChallengeAndLoadoutUi();
      }
    }

    masteryState = loadMasteryState();
    const bonuses = computeMetaBonuses(metaState);
    if (selectedMode === 'daily') {
      const daily = buildDailyConfig(getDailyDateKey());
      const dailyMasteryLv = masteryState.hulls[daily.hullId]?.level ?? 1;
      sim.startNewRun({
        mode: 'daily',
        dailyDateKey: daily.dateKey,
        metaBonuses: bonuses,
        walletShards: metaState.shards,
        hullMasteryLevel: dailyMasteryLv,
        autoCruiseRoutes: masteryState.autoCruiseRoutes,
      });
    } else {
      const hullMasteryLv = masteryState.hulls[selectedHull]?.level ?? 1;
      sim.startNewRun({
        mode: selectedMode,
        weaponModId: selectedWeaponMod,
        metaBonuses: bonuses,
        walletShards: metaState.shards,
        hullId: selectedHull,
        challengeIds: activeChallenges,
        hullMasteryLevel: hullMasteryLv,
        autoCruiseRoutes: masteryState.autoCruiseRoutes,
      });
    }

    if (!getGameModeDef(sim.activeMode).rules.isSandbox) {
      if (recordHullUsed(sim.selectedHullId)) {
        const label = getCodexEntryLabel('hull', sim.selectedHullId);
        if (label) showDiscoveryToast(label);
        syncCodexTitleBadge();
      }
      for (const rid of sim.ownedRelics) {
        handleRelicDiscovered(rid);
      }
    }

    syncOverlays();
  }

  // ==================== Modal Openers ====================
  function openGuideModal(initialTab?: GuideTabId): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    archiveModal.close();
    settingsModal.close();
    challengeModal.close();
    if (sim.mode === 'playing') {
      autoPausedByModal = true;
      sim.mode = 'paused';
    }
    missionState = loadMissionState();
    guideModal.open(missionState, metaState.shards, initialTab);
    syncOverlays();
  }

  function openCodexModal(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    guideModal.close();
    archiveModal.close();
    settingsModal.close();
    challengeModal.close();
    if (sim.mode === 'playing') {
      autoPausedByModal = true;
      sim.mode = 'paused';
    }
    codexModal.open();
    syncOverlays();
  }

  function openArchiveModal(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    guideModal.close();
    settingsModal.close();
    challengeModal.close();
    achievementState = loadAchievementState();
    archiveModal.open(buildArchiveSnapshot());
    syncAudioMuffle();
  }

  function openSettingsModal(tab: SettingsTabId = 'visual'): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    guideModal.close();
    archiveModal.close();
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
    selectedWeaponMod = snap.selectedWeaponMod ?? loadLoadoutPrefs().selectedWeaponMod;
    loadoutPrefs = setSelectedWeaponMod(selectedWeaponMod);
    activeChallenges = [...snap.activeChallenges];
    sim.setRunLoadout(selectedHull, activeChallenges, selectedWeaponMod);
    syncChallengeAndLoadoutUi();
  }

  function openChallengeModal(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    leaderboardModal.close();
    codexModal.close();
    guideModal.close();
    archiveModal.close();
    settingsModal.close();

    const bestChain = getBestChainRecord();
    const modalState: ChallengeModalState = {
      meta: metaState,
      bestChain,
      progress: {
        totalKills: records.totalKills,
        bestKills: metaState.bestKills,
        bestWave: metaState.bestWave,
        bestBosses: metaState.bestBosses,
        bestChain,
      },
      selectedHull,
      selectedWeaponMod,
      activeChallenges,
    };

    challengeModal.open(modalState, {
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
        evaluateProgressRewards(false, false);
        return true;
      },
      onChange: applyLoadoutSnapshot,
      onConfirm: (snap) => {
        applyLoadoutSnapshot(snap);
        audio.playCardSelect();
        syncAudioMuffle();
      },
      onClose: () => {
        syncAudioMuffle();
      },
      onToast: showToast,
    });
    syncAudioMuffle();
  }
  openChallengeModalRef = openChallengeModal;

  function openLeaderboardModal(focusId?: string | null): void {
    audio.unlock();
    metaHub.closeMetaModal();
    archiveModal.close();
    settingsModal.close();
    leaderboardModal.open(exportPosterWithToast, focusId);
    syncAudioMuffle();
  }

  function handleSaveApplied(applied: SavePayloadData): void {
    metaState = applied.meta;
    records = applied.records;
    autoAim = records.autoAim;
    visualIntensity = records.visualIntensity;
    visualSettings = applied.visualSettings ?? loadVisualSettings();
    achievementState = loadAchievementState();
    loadoutPrefs = loadLoadoutPrefs();
    masteryState = loadMasteryState();
    missionState = loadMissionState();
    selectedMode = loadoutPrefs.selectedMode;
    selectedWeaponMod = loadoutPrefs.selectedWeaponMod;
    selectedHull = loadSelectedHull();
    activeChallenges = loadActiveChallenges();
    themeIndex = ((records.themeIndex % THEMES.length) + THEMES.length) % THEMES.length;
    currentTheme = THEMES[themeIndex];

    applyThemeCss(currentTheme);
    sim.setTheme(currentTheme);
    audio.setMuted(records.muted);
    audio.setBgmVolume(visualSettings.bgmVolume);
    audio.setSfxVolume(visualSettings.sfxVolume);
    sim.setWalletShards(metaState.shards);
    sim.setVisualSettings(visualSettings);
    sim.setRunLoadout(selectedHull, activeChallenges, selectedWeaponMod);
    sim.setGameMode(selectedMode);

    syncThemeIndicators();
    syncMuteLabels();
    syncAutoAimLabels();
    syncVisualIntensityLabels();
    metaHub.syncTitleHub(metaState);
    metaHub.refreshMetaModal(metaState);
    syncCodexTitleBadge();
    syncArchiveTitleBadge();
    syncChallengeAndLoadoutUi();
    syncMissionUi();

    if (sim.mode !== 'title') {
      activeRunClaimedShards = 0;
      activeRunClaimedBonusShards = 0;
      activeRunClaimedMasteryXp = 0;
      resetSubmittedRunAdd();
      lastSettledEntry = null;
      lastMasteryResult = null;
      autoPausedByModal = false;
      autoPausedByTactical = false;
      tacticalModal.close();
      sectorRouteModal.close();
      encounterModal.close();
      evolutionModal.close();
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
    evaluateProgressRewards(false, false);
  }

  function openMetaModal(): void {
    audio.unlock();
    metaHub.openMetaModal(metaState, handleMetaPurchase);
    syncAudioMuffle();
  }

  // ==================== Balatro-Grade Level-Up Draft Modal ====================
  function renderDraftSynergyBar(choices: readonly UpgradeId[]): void {
    draftSynergyBar.textContent = '';
    const candidateArchetypes = new Set<string>(choices.map((id) => UPGRADE_MAP[id].archetype));
    const reduce = sim.relicAgg.synergyThresholdReduce;
    let shown = 0;

    for (let i = 0; i < ALL_SYNERGY_IDS.length; i++) {
      const synId = ALL_SYNERGY_IDS[i];
      const def = SYNERGY_MAP[synId];
      const pts = sim.synergyPoints[synId];
      const tier = sim.synergyBonuses.tiers[synId];
      if (pts <= 0 && !candidateArchetypes.has(def.archetype)) continue;

      const nextTierDef =
        tier === 0
          ? def.tiers[0]
          : tier === 1
            ? def.tiers[1]
            : tier === 2
              ? def.tiers[2]
              : null;
      const nextReq = nextTierDef ? Math.max(1, nextTierDef.threshold - reduce) : null;
      const isNearNext =
        nextReq !== null && pts === nextReq - 1 && candidateArchetypes.has(def.archetype);

      const chip = document.createElement('span');
      chip.className = `draft-syn-chip${tier > 0 ? ' active' : ''}${isNearNext ? ' near-tier' : ''}`;
      chip.dataset.archetype = def.archetype;
      chip.style.setProperty('--syn-c', def.accentColor);
      chip.appendChild(createIconElement(ARCHETYPE_ICON_MAP[def.archetype]));

      const label = document.createElement('span');
      label.textContent = def.archetype;

      const ptsEl = document.createElement('span');
      ptsEl.className = 'draft-syn-pts';
      ptsEl.textContent =
        nextTierDef !== null && nextReq !== null
          ? isNearNext
            ? `${pts}/${nextReq} · 再选1项激活${nextTierDef.threshold}阶`
            : `${pts}/${nextReq}`
          : `${pts} · MAX`;

      chip.append(label, ptsEl);
      const tipLines = def.tiers.map(
        (t, idx) =>
          `${idx < tier ? '✓' : '○'} ${Math.max(1, t.threshold - reduce)}阶【${t.title}】：${t.summary}`,
      );
      chip.setAttribute('data-tip', `${def.name}流派羁绊\n${tipLines.join('\n')}`);
      draftSynergyBar.appendChild(chip);
      shown++;
    }

    draftSynergyBar.classList.toggle('hidden', shown === 0);
  }

  function syncDraftTacticalBar(): void {
    const rerolls = sim.rerollsLeft;
    const banishes = sim.banishesLeft;
    const baseDust = 25 + sim.wave * 3;
    const hasSkipRelic = sim.relicAgg.skipUpgradeDamageBonus > 0;

    draftRerollCountEl.textContent = String(rerolls);
    btnDraftReroll.disabled = rerolls <= 0;

    draftBanishCountEl.textContent = String(banishes);
    btnDraftBanish.disabled = banishes <= 0;
    if (banishes <= 0) banishModeActive = false;
    btnDraftBanish.classList.toggle('active', banishModeActive);
    draftPanel.classList.toggle('banish-mode', banishModeActive);
    draftBanishBanner.classList.toggle('hidden', !banishModeActive);
    draftBanishLabelEl.textContent = banishModeActive ? '取消禁用' : '禁用模式';

    draftSkipLabelEl.textContent = hasSkipRelic
      ? `跳过换取 +${baseDust} 星尘 · +${Math.round(sim.relicAgg.skipUpgradeDamageBonus * 100)}% 全伤害`
      : `跳过换取 +${baseDust} 星尘碎屑`;
  }

  function attachCardTiltEffect(card: HTMLElement): void {
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 9;
      const ry = (px - 0.5) * 10;
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }

  interface DraftSmartTag {
    readonly label: string;
    readonly tone: 'fusion' | 'pair' | 'synergy' | 'upgrade';
  }

  function getDraftSmartTag(
    id: UpgradeId,
    curLv: number,
    fusionHint: ReturnType<typeof getFusionHintForCandidate>,
  ): DraftSmartTag | null {
    const def = UPGRADE_MAP[id];
    if (def.isFusion) {
      return { label: '★ 双技融合', tone: 'fusion' };
    }
    if (fusionHint) {
      return { label: '✦ 凑齐融合', tone: 'pair' };
    }

    const synId = ARCHETYPE_TO_SYNERGY[def.archetype];
    const synDef = SYNERGY_MAP[synId];
    const curTier = sim.synergyBonuses.tiers[synId];
    const nextTierDef = synDef
      ? curTier === 0
        ? synDef.tiers[0]
        : curTier === 1
          ? synDef.tiers[1]
          : curTier === 2
            ? synDef.tiers[2]
            : null
      : null;
    if (nextTierDef) {
      const pointDelta = def.infinite
        ? curLv === 0 || curLv === 2
          ? 1
          : 0
        : curLv === 0 || curLv === 3
          ? 1
          : 0;
      if (pointDelta > 0) {
        const reduce = sim.relicAgg.synergyThresholdReduce;
        const nextReq = Math.max(1, nextTierDef.threshold - reduce);
        const curPts = sim.synergyPoints[synId];
        if (curPts < nextReq && curPts + pointDelta >= nextReq) {
          return { label: '▲ 激活羁绊', tone: 'synergy' };
        }
      }
    }

    if (!def.infinite && curLv >= 1) {
      return { label: '↑ 主力升星', tone: 'upgrade' };
    }
    return null;
  }

  function syncDraftBankedBadge(isStarterDraft: boolean): void {
    const pendingLv = Math.max(0, Math.floor(sim.pendingLevelUps));
    const pendingEvo = Math.max(0, Math.floor(sim.pendingEvolutionPicks));

    if (draftEvoPill) {
      draftEvoPill.classList.remove('hidden', 'is-ready', 'is-soon');
      const ownedEvoCount = sim.ownedEvolutions.length;
      if (pendingEvo > 0 && ownedEvoCount < WEAPON_EVOLUTION_LEVELS.length) {
        draftEvoPill.classList.add('is-ready');
        draftEvoPill.textContent =
          pendingEvo > 1 ? `✦ 主炮进化待领 ×${pendingEvo}` : '✦ 主炮进化待领';
      } else if (ownedEvoCount < WEAPON_EVOLUTION_LEVELS.length) {
        const nextEvoLv = WEAPON_EVOLUTION_LEVELS[ownedEvoCount];
        const lvGap = nextEvoLv - sim.level;
        if (lvGap > 0 && lvGap <= 2) {
          draftEvoPill.classList.add('is-soon');
          draftEvoPill.textContent =
            lvGap === 1
              ? `⚡ 下级主炮进化 (LV ${nextEvoLv})`
              : `⚡ 距主炮进化 2 级 (LV ${nextEvoLv})`;
        } else {
          draftEvoPill.classList.add('hidden');
        }
      } else {
        draftEvoPill.classList.add('hidden');
      }
    }

    if (!draftBankedBadge) return;
    // Starter draft is consumed separately from pendingLevelUps until deferred
    const totalRemaining = isStarterDraft
      ? 1 + pendingLv + pendingEvo
      : Math.max(1, pendingLv + pendingEvo);
    draftBankedBadge.classList.remove('hidden', 'has-multi', 'has-evo');
    if (pendingEvo > 0) {
      draftBankedBadge.classList.add('has-evo');
      draftBankedBadge.textContent =
        totalRemaining > 1
          ? `待领剩余：×${totalRemaining}（含主炮进化）`
          : '待领剩余：×1（含主炮进化）';
    } else if (totalRemaining > 1) {
      draftBankedBadge.classList.add('has-multi');
      draftBankedBadge.textContent = `待领剩余：×${totalRemaining}`;
    } else {
      draftBankedBadge.textContent = '最后 1 次';
    }
  }

  function openDraftModal(choices: UpgradeId[], isStarterDraft = false): void {
    activeDraftChoices = choices;
    banishModeActive = false;

    draftEyebrow.textContent = '';
    const kbdHintEl = document.createElement('span');
    kbdHintEl.className = 'kbd-hint';
    kbdHintEl.textContent = `PRISM PROTOCOL // 按 1 ~ ${choices.length} 选择 · R 重随 · Esc 稍后再选`;
    const touchHintEl = document.createElement('span');
    touchHintEl.className = 'touch-hint';
    touchHintEl.textContent = 'PRISM PROTOCOL // 点击选择强化';
    draftEyebrow.append(kbdHintEl, touchHintEl);

    draftTitle.textContent = isStarterDraft ? '出征备战 · 免费构筑自选' : `LV ${sim.level} 棱镜协议`;
    syncDraftBankedBadge(isStarterDraft);
    draftCards.dataset.count = String(choices.length);
    draftPanel.classList.toggle('draft-panel-4', choices.length === 4);
    draftPanel.classList.toggle('draft-panel-wide', choices.length >= 5);
    draftCards.textContent = '';

    renderDraftSynergyBar(choices);
    syncDraftTacticalBar();

    choices.forEach((id, i) => {
      if (recordUpgradeSeen(id)) {
        const label = getCodexEntryLabel(UPGRADE_MAP[id].isFusion ? 'fusion' : 'upgrade', id);
        if (label) showDiscoveryToast(label);
        syncCodexTitleBadge();
      }
      const def = UPGRADE_MAP[id];
      const curLv = sim.build[id];
      const nextLv = curLv + 1;
      const fusionHint =
        !def.isFusion && !def.infinite ? getFusionHintForCandidate(id, sim.build) : null;
      const smartTag = getDraftSmartTag(id, curLv, fusionHint);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = def.isFusion
        ? 'draft-card draft-card-fusion'
        : def.infinite
          ? 'draft-card draft-card-infinite'
          : fusionHint
            ? 'draft-card draft-card-synergy-ready'
            : 'draft-card';
      card.dataset.archetype = def.archetype;
      if (smartTag) {
        card.dataset.rec = smartTag.tone;
      }
      card.style.setProperty('--card-accent', def.accentColor);
      card.style.setProperty('--card-index', String(i));

      const top = document.createElement('div');
      top.className = 'draft-card-top';

      const tagGroup = document.createElement('span');
      tagGroup.className = 'draft-tag-group';

      const iconBox = document.createElement('span');
      iconBox.className = 'draft-icon-box';
      const iconName = def.isFusion
        ? 'fusion'
        : def.infinite
          ? 'overclock'
          : ARCHETYPE_ICON_MAP[def.archetype];
      iconBox.appendChild(createIconElement(iconName));

      const tagPill = document.createElement('span');
      tagPill.className = def.isFusion ? 'draft-tag-pill draft-tag-fusion' : 'draft-tag-pill';
      tagPill.textContent = def.isFusion
        ? '高阶融合'
        : def.infinite
          ? `∞ ${def.tag}`
          : def.archetype;
      tagGroup.append(iconBox, tagPill);

      const topRight = document.createElement('span');
      topRight.className = 'draft-card-top-right';
      if (smartTag) {
        const recBadge = document.createElement('span');
        recBadge.className = 'draft-rec-badge';
        recBadge.dataset.tone = smartTag.tone;
        recBadge.textContent = smartTag.label;
        topRight.appendChild(recBadge);
      }

      const keyEl = document.createElement('span');
      keyEl.className = 'draft-key';
      keyEl.textContent = `0${i + 1}`;
      topRight.appendChild(keyEl);

      top.append(tagGroup, topRight);

      const nameEl = document.createElement('div');
      nameEl.className = 'draft-name';
      nameEl.textContent = def.name;

      const lvEl = document.createElement('div');
      lvEl.className = 'draft-lv';
      lvEl.textContent = def.isFusion
        ? def.fusionPair
          ? `双技融合 · ${UPGRADE_MAP[def.fusionPair[0]].name} × ${UPGRADE_MAP[def.fusionPair[1]].name}`
          : '双技高阶融合'
        : def.infinite
          ? `无限超频 · LV ${curLv} → LV ${nextLv}`
          : curLv === 0
            ? 'NEW // LV 01'
            : `LV ${curLv} → LV ${nextLv}`;

      const descList = document.createElement('ul');
      descList.className = 'draft-bullet-list';
      for (const line of def.getEffectLines(nextLv)) {
        const li = document.createElement('li');
        li.className = 'draft-bullet-item';
        setRichText(li, line);
        descList.appendChild(li);
      }

      card.append(top, nameEl, lvEl, descList);

      if (fusionHint) {
        const callout = document.createElement('div');
        callout.className = 'draft-fusion-callout';
        callout.textContent = `可与「${fusionHint.partnerName}」融合 → ${fusionHint.fusionName}`;
        card.appendChild(callout);
      }

      attachCardTiltEffect(card);
      card.addEventListener('mouseenter', () => audio.playCardHover());
      card.addEventListener('click', () => handleDraftCardAction(i));
      draftCards.appendChild(card);
    });

    syncOverlays();
  }

  function handleDraftCardAction(index: number): void {
    if (sim.mode !== 'levelup') return;
    const id = activeDraftChoices[index];
    if (!id) return;

    if (banishModeActive) {
      const def = UPGRADE_MAP[id];
      banishModeActive = false;
      if (sim.banishDraftOption(id)) {
        showToast(`已永久禁用「${def.name}」（本局不再出现）`);
      }
      return;
    }

    if (recordUpgradePicked(id)) {
      const label = getCodexEntryLabel(UPGRADE_MAP[id].isFusion ? 'fusion' : 'upgrade', id);
      if (label) showDiscoveryToast(label);
      syncCodexTitleBadge();
    }
    activeDraftChoices = [];
    sim.applyUpgrade(id);
    evaluateProgressRewards(false, false);
    syncOverlays();
  }

  btnDraftReroll.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode !== 'levelup') return;
    if (!sim.rerollDraft()) {
      showToast('本局协议重随次数已用尽');
    }
  });

  btnDraftBanish.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode !== 'levelup' || sim.banishesLeft <= 0) return;
    banishModeActive = !banishModeActive;
    syncDraftTacticalBar();
    audio.playCardHover();
  });

  btnDraftSkip.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode !== 'levelup') return;
    const gained = sim.skipDraftForDust();
    activeDraftChoices = [];
    banishModeActive = false;
    if (gained > 0) {
      showToast(`已跳过协议 · 转化为 +${gained} 星尘碎屑`);
    }
    syncOverlays();
  });

  btnDraftDefer?.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode !== 'levelup') return;
    banishModeActive = false;
    if (sim.deferCurrentUpgrade()) {
      syncOverlays();
    }
  });

  // ==================== End-of-Run Settlement Modal ====================
  function showEndModal(won: boolean): void {
    const shardsEarned = settleActiveRun(won);
    lastEndShardsEarned = shardsEarned;
    metaHub.syncEndSettlement(metaState, shardsEarned);
    syncEndMissionBanner();

    const modeDef = getGameModeDef(sim.activeMode);
    const isSandbox = modeDef.rules.isSandbox;
    const hullSummary = `${sim.activeHullDef.name} · ${modeDef.shortName}${
      sim.challengeMods.activeCount > 0
        ? ` · ${sim.challengeMods.difficultyTierLabel} ×${sim.getRunShardMultiplier().toFixed(2)}`
        : ''
    }`;

    if (endShardsLabel) {
      endShardsLabel.textContent = isSandbox ? '演武沙盒（不计入潮晶与榜单）' : '本局收获潮晶';
    }

    // 1. Exclusive Post-Run Tactical Title Seal
    const runTitle = sim.computeCurrentRunTitle();
    if (endRunTitleBadge && runTitle) {
      endRunTitleBadge.classList.remove('hidden');
      endRunTitleBadge.dataset.tier = runTitle.tier;
      endRunTitleBadge.style.setProperty('--rt-c', runTitle.accentColor);
      if (endRunTitleGlyph) endRunTitleGlyph.textContent = runTitle.glyph;
      if (endRunTitleName) endRunTitleName.textContent = runTitle.title;
      if (endRunTitleEn) endRunTitleEn.textContent = runTitle.enTitle;
      if (endRunTitleSub) endRunTitleSub.textContent = runTitle.subtitle;
    } else {
      endRunTitleBadge?.classList.add('hidden');
    }

    if (won) {
      endEyebrow.textContent = `SORTIE COMPLETE // ${hullSummary}`;
      endTitle.textContent = sim.activeMode === 'bossRush' ? '十二核制霸' : '圣渊破晓';
      endDesc.textContent =
        sim.activeMode === 'bossRush'
          ? '已连续击破全部 12 位巨核领主，战区全面肃清。'
          : `已击破第 ${CAMPAIGN_FINAL_WAVE} 波终焉帝核 · 棱镜圣渊。可返回星港升级科技树，或继续潜入无尽深渊。`;
      btnEndless.classList.toggle('hidden', !modeDef.rules.allowContinueAfterVictory);
    } else {
      endEyebrow.textContent = `${sim.endless ? 'ENDLESS TERMINATED' : isSandbox ? 'SANDBOX COMPLETE' : 'HULL BREACH'} // ${hullSummary}`;
      endTitle.textContent = isSandbox ? '演武结束' : '突围终止';
      endDesc.textContent = `止步于第 ${sim.wave} 波，共击破 ${sim.bossesDefeated} 位巨型首领，相位吸收 ${formatNumber(sim.polarityAbsorbCount)} 次，携带 ${sim.ownedRelics.length} 件奇物。`;
      btnEndless.classList.add('hidden');
    }

    const maxMult = Math.max(1, 1 + Math.floor(sim.maxChain / 12));
    endStats.textContent = '';
    const statItems: readonly { label: string; value: string }[] = [
      { label: '抵达波次', value: `第 ${sim.wave} 波` },
      { label: '击破首领', value: `${sim.bossesDefeated} 位` },
      { label: '击破敌群', value: formatNumber(sim.kills) },
      { label: '最高连锁 / 时长', value: `x${maxMult} · ${formatTime(sim.runTime)}` },
    ];
    for (const s of statItems) {
      const box = document.createElement('div');
      box.className = 'end-stat-box';
      const lbl = document.createElement('span');
      lbl.className = 'end-stat-label';
      lbl.textContent = s.label;
      const val = document.createElement('span');
      val.className = 'end-stat-value';
      val.textContent = s.value;
      box.append(lbl, val);
      endStats.appendChild(box);
    }

    // 2. Top 5 DPS Breakdown Bars
    const topDps = sim.getDpsBreakdown(5);
    if (endDpsSection && endDpsList) {
      endDpsList.textContent = '';
      if (topDps.length > 0) {
        endDpsSection.classList.remove('hidden');
        if (endDpsTotal) {
          endDpsTotal.textContent = `TOTAL ${formatNumber(sim.totalRunDamage)}`;
        }
        topDps.forEach((src, idx) => {
          const row = document.createElement('div');
          row.className = 'end-dps-row';
          row.style.setProperty('--dps-c', src.color || 'var(--accent-bright)');

          const head = document.createElement('div');
          head.className = 'end-dps-row-head';

          const nameWrap = document.createElement('span');
          nameWrap.className = 'end-dps-name-wrap';

          const rankEl = document.createElement('span');
          rankEl.className = 'end-dps-rank';
          rankEl.textContent = `0${idx + 1}`;

          const dot = document.createElement('span');
          dot.className = 'end-dps-dot';

          const nm = document.createElement('span');
          nm.className = 'end-dps-name';
          nm.textContent = src.name;

          nameWrap.append(rankEl, dot, nm);
          if (idx === 0) {
            const mvp = document.createElement('span');
            mvp.className = 'end-dps-mvp';
            mvp.textContent = 'MVP';
            nameWrap.appendChild(mvp);
          }

          const nums = document.createElement('span');
          nums.className = 'end-dps-nums';

          const pctEl = document.createElement('span');
          pctEl.className = 'end-dps-pct';
          const clampedPct = Math.max(0, Math.min(100, src.pct));
          pctEl.textContent = `${clampedPct.toFixed(1)}%`;

          const dmgEl = document.createElement('span');
          dmgEl.className = 'end-dps-dmg';
          dmgEl.textContent = formatNumber(src.damage);

          nums.append(pctEl, dmgEl);
          head.append(nameWrap, nums);

          const track = document.createElement('div');
          track.className = 'end-dps-track';
          const fill = document.createElement('div');
          fill.className = 'end-dps-fill';
          fill.style.width = `${Math.max(2, clampedPct).toFixed(1)}%`;
          track.appendChild(fill);

          row.append(head, track);
          endDpsList.appendChild(row);
        });
      } else {
        endDpsSection.classList.add('hidden');
      }
    }

    // 3. Hull Mastery XP Growth Bar
    if (endMasterySection) {
      endMasterySection.classList.remove('hidden');
      if (endMasteryHull) {
        endMasteryHull.textContent = `${sim.activeHullDef.name} · 战舰专精`;
      }
      if (isSandbox) {
        const rec = loadMasteryState().hulls[sim.selectedHullId];
        const prog = getHullMasteryProgress(rec);
        if (endMasteryXpGain) endMasteryXpGain.textContent = 'SANDBOX 免计';
        if (endMasteryLevel) {
          endMasteryLevel.textContent = prog.isMaxLevel
            ? `★ 黄金宗师 Lv.${HULL_MASTERY_MAX_LEVEL}`
            : `MASTERY Lv.${prog.level} / ${HULL_MASTERY_MAX_LEVEL}`;
          endMasteryLevel.classList.toggle('is-master', prog.isMaxLevel);
        }
        endMasteryLevelup?.classList.add('hidden');
        if (endMasteryFill) {
          endMasteryFill.style.width = `${prog.pct}%`;
          endMasteryFill.classList.toggle('is-master', prog.isMaxLevel);
        }
        if (endMasteryNote) {
          endMasteryNote.textContent = '演武沙盒不计入专精经验、排行榜与成就统计。';
        }
      } else {
        const res = lastMasteryResult;
        const prog = res
          ? res.progress
          : getHullMasteryProgress(loadMasteryState().hulls[sim.selectedHullId]);
        const xpGained = res ? res.xpGained : 0;
        const leveledUp = Boolean(res?.leveledUp);
        if (endMasteryXpGain) endMasteryXpGain.textContent = `+${formatNumber(xpGained)} XP`;
        if (endMasteryLevel) {
          endMasteryLevel.textContent = prog.isMaxLevel
            ? `★ 黄金宗师 Lv.${HULL_MASTERY_MAX_LEVEL}`
            : `MASTERY Lv.${prog.level} / ${HULL_MASTERY_MAX_LEVEL}`;
          endMasteryLevel.classList.toggle('is-master', prog.isMaxLevel);
        }
        if (endMasteryLevelup) {
          endMasteryLevelup.classList.toggle('hidden', !leveledUp);
          if (leveledUp && res) {
            endMasteryLevelup.textContent = `LEVEL UP! Lv.${res.oldLevel} → Lv.${res.newLevel}`;
          }
        }
        if (endMasteryFill) {
          endMasteryFill.style.width = `${prog.pct}%`;
          endMasteryFill.classList.toggle('is-master', prog.isMaxLevel);
        }
        if (endMasteryNote) {
          if (res && res.unlockedMilestones.length > 0) {
            const ms = res.unlockedMilestones
              .map((m) => `${m.badge}「${m.title}」(${m.summary})`)
              .join(' · ');
            endMasteryNote.textContent = `新解锁里程碑：${ms}`;
          } else if (prog.isMaxLevel) {
            endMasteryNote.textContent = `已达最高专精 · 全伤害 +22.5%、初始相位盾+1、初始碎屑+60、重随+1`;
          } else {
            endMasteryNote.textContent = `当前进度 ${prog.currentLevelXp} / ${prog.requiredXp} XP · 距 Lv.${prog.level + 1} 还差 ${prog.xpToNextLevel} XP`;
          }
        }
      }
    }

    syncOverlays();
  }

  // ==================== Wire Simulation Event Callbacks ====================
  sim.onLevelUpChoices = openDraftModal;
  sim.onLevelUpBanked = (pendingLevelUps, pendingEvolutions) => {
    hud.triggerLevelUpBankPop();
    if (!hasShownBankedGuideTip && pendingLevelUps + pendingEvolutions > 0) {
      hasShownBankedGuideTip = true;
      showToast('升级次数已存入底栏！随时按 C / U 或点击底栏展开选卡，战斗不打断！');
    }
  };
  sim.onDraftRerolled = () => {
    // openDraftModal is already triggered by onLevelUpChoices immediately after reroll/banish
    banishModeActive = false;
  };
  sim.onRelicChoices = (choices) => {
    relicModal.open(choices, `第 ${sim.wave} 波首领战利 · 棱镜奇物抉择`, 35 + sim.wave * 4);
    syncOverlays();
  };
  sim.onRelicAcquired = (relicId) => {
    handleRelicDiscovered(relicId);
    evaluateProgressRewards(false, false);
  };
  sim.onShopOpened = (_offers, curseOffer) => {
    currentShopCurseOffers = curseOffer ? [curseOffer] : [];
    shopModal.open(buildShopSnapshot());
    syncOverlays();
    notifyIntermissionPendingLevelUps();
  };
  sim.onRouteChoices = (nextWave, choices) => {
    const chapter = getSectorChapterForWave(nextWave);
    const views: SectorRouteOptionView[] = choices.map((id) => {
      const def = getSectorRouteNodeDef(id);
      return {
        id: def.id,
        name: def.name,
        subtitle: `${def.code} // ${def.badgeText}`,
        risk: def.uiRisk,
        rewardTag: def.rewardTag,
        description: def.detailLines.join('；'),
        accentColor: def.accentColor,
      };
    });
    sectorRouteModal.open(nextWave, `${chapter.code} · ${chapter.name}`, views, masteryState.autoCruiseRoutes);
    syncOverlays();
    notifyIntermissionPendingLevelUps();
  };
  sim.onEncounterTriggered = (encounterId: EncounterId) => {
    if (!getGameModeDef(sim.activeMode).rules.isSandbox) {
      const seenRes = recordEncounterSeen(encounterId);
      masteryState = seenRes.state;
    }
    openEncounterModalById(encounterId);
    syncOverlays();
  };
  sim.onEvolutionChoices = (choices) => {
    evolutionModal.open(choices, {
      hullName: sim.activeHullDef.name,
      weaponName: sim.activeHullDef.weaponName,
      triggerLevel: sim.level,
      ownedCount: sim.ownedEvolutions.length,
    });
    syncOverlays();
  };
  sim.onContractCompleted = (contractId, rewardText) => {
    const def = getTacticalContractDef(contractId);
    showToast(`限时悬赏达成 · ${def.name}（${rewardText || def.rewardText}）`);
  };
  sim.onPolarityChanged = () => {
    if (tacticalModal.isOpen()) {
      tacticalModal.update(buildTacticalSnapshot());
    }
  };
  sim.onCurseAccepted = (curseId) => {
    if (recordCurseAccepted(curseId)) {
      const label = getCodexEntryLabel('curse', curseId);
      if (label) showDiscoveryToast(label, '⊘');
      syncCodexTitleBadge();
    }
    evaluateProgressRewards(false, false);
  };
  sim.onSynergyTierUp = () => {
    evaluateProgressRewards(false, false);
  };
  sim.onRunEnded = showEndModal;
  sim.onBanner = (title, sub, variant) => hud.showBanner(title, sub, variant);
  (sim as SimV3Extensions).onContextualTip = (tipId, headline, actionHint) => {
    hud.showContextualTip(tipId, headline, actionHint);
  };
  sim.onDistortion = (x, y, r, s) => renderer.triggerDistortion(x, y, r, s);
  sim.onSpaceRipple = (wx, wy, maxR, str, hue) => renderer.triggerSpaceRipple(wx, wy, maxR, str, hue);
  sim.onChroma = (amt) => renderer.triggerChroma(amt);
  sim.onAnomalyStart = (anomaly) => {
    if (recordAnomalySeen(anomaly.id)) {
      const label = getCodexEntryLabel('anomaly', anomaly.id);
      if (label) showDiscoveryToast(label, '◎');
      syncCodexTitleBadge();
    }
    hud.showBanner(anomaly.bannerTitle, anomaly.plainSummary, 'anomaly');
  };
  sim.onTreasureCrystalBroken = (bonusShards) => {
    showToast(`秘宝巨晶击破 · 额外获得 +${formatNumber(bonusShards)} 潮晶`);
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
    evaluateProgressRewards(false, false);
  };

  // ==================== Button Wiring ====================
  document.getElementById('btn-start')!.addEventListener('click', startRunWithMeta);
  titleLoadoutPlate.addEventListener('click', openChallengeModal);
  document.getElementById('btn-open-challenge')!.addEventListener('click', openChallengeModal);
  btnOpenGuide?.addEventListener('click', () => openGuideModal());
  titleMissionStrip?.addEventListener('click', () => openGuideModal('missions'));
  document.getElementById('btn-pause-guide')?.addEventListener('click', () => openGuideModal());
  document.getElementById('btn-end-claim-missions')?.addEventListener('click', () =>
    openGuideModal('missions'),
  );
  document.getElementById('btn-open-codex')!.addEventListener('click', openCodexModal);
  document.getElementById('btn-open-archive')!.addEventListener('click', openArchiveModal);
  document.getElementById('btn-open-settings')!.addEventListener('click', () => openSettingsModal('visual'));
  document.getElementById('btn-pause-settings')!.addEventListener('click', () => openSettingsModal('visual'));
  document.getElementById('btn-pause-codex')!.addEventListener('click', openCodexModal);
  document.getElementById('btn-pause-theme')?.addEventListener('click', () => {
    audio.unlock();
    setThemeByIndex(themeIndex + 1);
  });
  document.getElementById('btn-open-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-end-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-close-meta')!.addEventListener('click', () => {
    metaHub.closeMetaModal();
    syncAudioMuffle();
  });
  document.getElementById('btn-meta-back')!.addEventListener('click', () => {
    metaHub.closeMetaModal();
    syncAudioMuffle();
  });
  document.getElementById('btn-meta-start')!.addEventListener('click', startRunWithMeta);

  document.getElementById('btn-open-leaderboard')!.addEventListener('click', () => openLeaderboardModal());
  document.getElementById('btn-end-leaderboard')!.addEventListener('click', () =>
    openLeaderboardModal(lastSettledEntry?.id ?? null),
  );
  document.getElementById('btn-close-leaderboard')!.addEventListener('click', () => {
    leaderboardModal.close();
    syncAudioMuffle();
  });

  document.getElementById('btn-mute')!.addEventListener('click', toggleMute);

  // Fullscreen buttons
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

  document.getElementById('btn-tactical')?.addEventListener('click', () => {
    toggleTacticalOverview();
  });
  document.getElementById('hud-sandbox-pill')?.addEventListener('click', () => {
    toggleTacticalOverview();
  });
  document.getElementById('hud-polarity-slot')?.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode === 'playing') {
      input.polarityShiftPressed = true;
    }
  });
  document.getElementById('hud-levelup-dock')?.addEventListener('click', () => {
    audio.unlock();
    if (sim.mode === 'playing' && !isAnyModalBlockingStage() && sim.openBankedUpgrade()) {
      syncOverlays();
    }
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
    if (e.target === overlayConfirm) closeConfirmModal();
  });

  document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
    audio.unlock();
    openConfirmModal({
      title: '重新开启本局',
      body: '确认重新开启本局？本局已获得的 潮晶 将自动结算保存，当前波次进度将清空并从第 1 波重新开始。',
      okLabel: '确认重开',
      cancelLabel: '继续战斗',
      onConfirm: () => {
        const banked = settleActiveRun(false);
        startRunWithMeta();
        if (banked > 0) {
          showToast(`已自动结算保存 +${formatNumber(banked)} 潮晶 · 从第 1 波重新出击`);
        }
      },
    });
  });

  document.getElementById('btn-pause-title')!.addEventListener('click', () => {
    audio.unlock();
    openConfirmModal({
      title: '返回首页',
      body: '确认返回首页？本局已获得的 潮晶 将自动结算保存，当前波次进度不会保留。',
      okLabel: '确认返回首页',
      cancelLabel: '继续战斗',
      onConfirm: () => {
        const banked = settleActiveRun(false);
        sim.setWalletShards(metaState.shards);
        hud.reset();
        sim.startTitleDemo();
        metaHub.syncTitleHub(metaState);
        syncChallengeAndLoadoutUi();
        syncOverlays();
        if (banked > 0) {
          showToast(`本局已自动结算保存 +${formatNumber(banked)} 潮晶`);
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
    syncChallengeAndLoadoutUi();
    syncOverlays();
  });

  // ==================== Keyboard Controls ====================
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
        (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);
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

    if (
      codexModal.isOpen() ||
      guideModal.isOpen() ||
      challengeModal.isOpen() ||
      archiveModal.isOpen() ||
      shopModal.isOpen()
    ) {
      return;
    }

    if (evolutionModal.isOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        if (sim.deferCurrentUpgrade()) {
          syncOverlays();
        }
        return;
      }
      if (evolutionModal.handleKey(code)) {
        e.preventDefault();
      }
      return;
    }

    if (encounterModal.isOpen()) {
      if (encounterModal.handleKey(code)) {
        e.preventDefault();
      }
      return;
    }

    if (sectorRouteModal.isOpen()) {
      if (sectorRouteModal.handleKey(code)) {
        e.preventDefault();
      }
      return;
    }

    if (relicModal.isOpen()) {
      if (relicModal.handleKey(code)) {
        e.preventDefault();
      }
      return;
    }

    if (tacticalModal.isOpen()) {
      if (code === 'Tab' || code === 'Escape') {
        e.preventDefault();
        tacticalModal.handleKey(e.key);
      }
      return;
    }

    if (code === 'Tab' && (sim.mode === 'playing' || sim.mode === 'paused')) {
      e.preventDefault();
      toggleTacticalOverview();
      return;
    }

    if (leaderboardModal.isOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        leaderboardModal.close();
        syncAudioMuffle();
      }
      return;
    }

    if (metaHub.isMetaModalOpen()) {
      if (code === 'Escape') {
        e.preventDefault();
        metaHub.closeMetaModal();
        syncAudioMuffle();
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
    if (code === 'KeyH') {
      if (
        sim.mode === 'title' ||
        sim.mode === 'playing' ||
        sim.mode === 'paused' ||
        sim.mode === 'gameover' ||
        sim.mode === 'victory'
      ) {
        e.preventDefault();
        openGuideModal();
        return;
      }
    }

    if (sim.mode === 'levelup') {
      if (code === 'Escape') {
        e.preventDefault();
        banishModeActive = false;
        if (sim.deferCurrentUpgrade()) {
          syncOverlays();
        }
        return;
      }
      if (code === 'KeyR') {
        e.preventDefault();
        if (!sim.rerollDraft()) {
          showToast('本局协议重随次数已用尽');
        }
        return;
      }
      if (code === 'Digit1' || code === 'Numpad1') handleDraftCardAction(0);
      else if (code === 'Digit2' || code === 'Numpad2') handleDraftCardAction(1);
      else if (code === 'Digit3' || code === 'Numpad3') handleDraftCardAction(2);
      else if (code === 'Digit4' || code === 'Numpad4') handleDraftCardAction(3);
      else if (code === 'Digit5' || code === 'Numpad5') handleDraftCardAction(4);
      else if (code === 'Digit6' || code === 'Numpad6') handleDraftCardAction(5);
      return;
    }

    if (sim.mode === 'evolutionPick') {
      if (code === 'Escape') {
        e.preventDefault();
        if (sim.deferCurrentUpgrade()) {
          syncOverlays();
        }
      }
      return;
    }

    if (code === 'KeyR') {
      e.preventDefault();
      toggleAutoAim();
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
      } else if (code === 'KeyE') {
        e.preventDefault();
        input.primaryActionPressed = true;
      } else if (code === 'KeyQ') {
        e.preventDefault();
        input.polarityShiftPressed = true;
      } else if (code === 'KeyC' || code === 'KeyU') {
        e.preventDefault();
        if (sim.openBankedUpgrade()) {
          syncOverlays();
        }
      }
    }

    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseDown = false;
    if (sim.mode === 'playing') {
      sim.mode = 'paused';
      syncOverlays();
    }
  });

  // ==================== Mouse Aiming, Left-Click Tactical Pulse & Right-Click Dash ====================
  canvas.addEventListener('mousemove', (e) => {
    input.mouseScreenX = e.clientX;
    input.mouseScreenY = e.clientY;
    input.useMouseAim = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (e.button === 1) {
      e.preventDefault();
      if (sim.mode === 'playing') {
        input.polarityShiftPressed = true;
      }
      return;
    }
    if (sim.mode !== 'playing') return;
    if (e.button === 0) {
      input.mouseDown = true;
      input.primaryActionPressed = true;
    } else if (e.button === 2) {
      input.dashPressed = true;
    }
  });

  canvas.addEventListener('auxclick', (e) => {
    if (e.button === 1) {
      e.preventDefault();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      input.mouseDown = false;
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  // ==================== Mobile Touch Controls & Pinch/Wheel Zoom ====================
  const touchLayer = document.getElementById('touch-layer')!;
  const stickZone = document.getElementById('touch-stick-zone')!;
  const stickBase = document.getElementById('touch-stick-base')!;
  const stickKnob = document.getElementById('touch-stick-knob')!;
  const touchDashBtn = document.getElementById('touch-dash')!;
  const touchPulseBtn = document.getElementById('touch-pulse');
  const touchPolarityBtn = document.getElementById('touch-polarity');
  const touchOdBtn = document.getElementById('touch-od')!;

  let stickPointerId: number | null = null;
  let stickOriginX = 0;
  let stickOriginY = 0;

  let isPinching = false;
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;
  let wheelSaveTimer = 0;

  function isAnyModalBlockingStage(): boolean {
    return (
      isConfirmOpen() ||
      settingsModal.isOpen() ||
      codexModal.isOpen() ||
      guideModal.isOpen() ||
      archiveModal.isOpen() ||
      challengeModal.isOpen() ||
      leaderboardModal.isOpen() ||
      metaHub.isMetaModalOpen() ||
      relicModal.isOpen() ||
      shopModal.isOpen() ||
      sectorRouteModal.isOpen() ||
      encounterModal.isOpen() ||
      evolutionModal.isOpen() ||
      tacticalModal.isOpen()
    );
  }

  function isStagePinchEligibleTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return true;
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
      if (persistNow) visualSettings = saveVisualSettings(visualSettings);
      return;
    }
    visualSettings = { ...visualSettings, cameraZoom: clamped };
    if (persistNow) visualSettings = saveVisualSettings(visualSettings);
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
    if (!userToggledAutoAim && !hasSavedAimPref && !autoAim) {
      autoAim = true;
      syncAutoAimLabels();
    }
    syncTouchLayerVisibility();
  }

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') activateTouchMode();
    },
    { passive: true },
  );
  window.addEventListener('touchstart', () => activateTouchMode(), { passive: true });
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
      // Ignore synthetic capture errors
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
    if (sim.mode === 'playing') input.dashPressed = true;
  });

  touchPulseBtn?.addEventListener('pointerdown', (e) => {
    audio.unlock();
    e.preventDefault();
    e.stopPropagation();
    if (sim.mode === 'playing') input.primaryActionPressed = true;
  });

  touchPolarityBtn?.addEventListener('pointerdown', (e) => {
    audio.unlock();
    e.preventDefault();
    e.stopPropagation();
    if (sim.mode === 'playing') input.polarityShiftPressed = true;
  });

  touchOdBtn.addEventListener('pointerdown', (e) => {
    audio.unlock();
    e.preventDefault();
    e.stopPropagation();
    if (sim.mode === 'playing') input.overdrivePressed = true;
  });

  const stageRoot = document.getElementById('app') ?? canvas;
  stageRoot.addEventListener(
    'touchstart',
    (e) => {
      if (sim.mode !== 'playing' || isAnyModalBlockingStage()) return;
      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        if (!isStagePinchEligibleTarget(t0.target) || !isStagePinchEligibleTarget(t1.target)) return;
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
      const targetZoom = pinchStartZoom * (dist / Math.max(24, pinchStartDist));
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

  // ==================== Viewport & DPR Resize Sync ====================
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
  if (sim.mode === 'title' && sim.simTime === 0) {
    sim.startTitleDemo();
  }

  // Initial UI hydration
  syncThemeIndicators();
  metaHub.syncTitleHub(metaState);
  syncCodexTitleBadge();
  syncArchiveTitleBadge();
  syncChallengeAndLoadoutUi();
  syncMissionUi();
  syncMuteLabels();
  syncAutoAimLabels();
  syncVisualIntensityLabels();
  syncOverlays();

  // ==================== Dev-Only QA Hooks ====================
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__PRISM_QA__ = {
      maxRegularAndTriggerLevelUp: (): void => {
        if (sim.mode !== 'playing') startRunWithMeta();
        for (const def of UPGRADE_DEFS) {
          if (!def.infinite) sim.build[def.id] = def.maxLevel;
        }
        sim.level = Math.max(sim.level, 35);
        sim.grantXp(sim.xpToNext + 10);
      },
      openShopPreview: (): void => {
        if (sim.mode !== 'playing') startRunWithMeta();
        sim.aetherDust = Math.max(sim.aetherDust, 260);
        sim.openIntermissionShop();
      },
      openRelicPreview: (): void => {
        if (sim.mode !== 'playing') startRunWithMeta();
        sim.pendingRelicChoices = ['grazeCapacitor', 'twinBladeBlueprint', 'finalPrismCore'];
        sim.mode = 'relicPick';
        sim.onRelicChoices?.(sim.pendingRelicChoices);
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
            hullId: 'hyperOmega',
            weaponModId: 'rail',
            mode: 'endless',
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
            themeName: '点阵',
            themeId: 'bloom',
            hullId: 'auroraX',
            weaponModId: 'scatter',
            mode: 'campaign',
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
            themeName: '星冕',
            themeId: 'corona',
            hullId: 'heliosV',
            weaponModId: 'calibrated',
            mode: 'campaign',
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
        gameMode: sim.activeMode,
        level: sim.level,
        damage: Math.round(sim.getPrimaryDamage() * 10) / 10,
        fireRate: Math.round((1 / sim.getFireInterval()) * 10) / 10,
        critPct: Math.round(sim.getCritChance() * 100),
        speed: Math.round(sim.getMoveSpeed()),
        maxHp: sim.player.maxHp,
        dust: sim.aetherDust,
        relics: [...sim.ownedRelics],
        curses: [...sim.activeCurses],
        build: sim.exportBuildSnapshot(),
      }),
    };

    const qaMode = new URLSearchParams(window.location.search).get('qa');
    if (qaMode === 'leaderboard' || qaMode === 'poster') {
      const qaApi = (window as unknown as Record<
        string,
        {
          seedSampleLeaderboard: () => LeaderboardRunEntry[];
          renderPosterDataUrl: (id?: string) => { dataUrl: string; filename: string } | null;
        }
      >).__PRISM_QA__;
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
      const qaApi = (window as unknown as Record<string, { maxRegularAndTriggerLevelUp: () => void }>)
        .__PRISM_QA__;
      window.setTimeout(() => qaApi.maxRegularAndTriggerLevelUp(), 180);
    }
  }

  // ==================== Main Animation Loop (Zero Per-Frame Allocations) ====================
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

    // Sync audio beat phase into simulation & renderer
    sim.musicBeatPhase = audio.getBeatPhase();

    sim.step(dt, input);
    input.dashPressed = false;
    input.overdrivePressed = false;
    input.primaryActionPressed = false;
    input.polarityShiftPressed = false;

    renderer.render(sim, currentTheme, input);
    const extHud = sim.getExtendedHudState();
    const bossStaggerTimer = (sim as { bossStaggerTimer?: number }).bossStaggerTimer ?? 0;
    hud.update(sim.getHudSnapshot(), dt, extHud, bossStaggerTimer);
    hud.syncTacticalTelemetry(
      sim.playerPolarity,
      sim.polarityShiftCooldown,
      sim.polarityAbsorbCount,
      sim.activeContract,
      sim.activeMode === 'sandbox',
      extHud,
    );

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main();
