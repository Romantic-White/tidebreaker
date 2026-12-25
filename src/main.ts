import './styles.css';
import { SoundSynth } from './audio/synth.ts';
import { CAMPAIGN_FINAL_WAVE } from './config/bosses.ts';
import { MetaUpgradeId } from './config/metaUpgrades.ts';
import { applyThemeCss, THEMES } from './config/themes.ts';
import { UPGRADE_MAP, UpgradeId } from './config/upgrades.ts';
import { APP_VERSION } from './config/version.ts';
import { createRenderer } from './render/renderer.ts';
import { GameSimulation, InputState } from './sim/simulation.ts';
import {
  commitRunToMeta,
  computeMetaBonuses,
  loadMeta,
  purchaseMetaUpgrade,
} from './storage/meta.ts';
import { commitRunStats, loadRecords, saveRecords } from './storage/records.ts';
import {
  formatNumber,
  formatTime,
  HudController,
  MetaHubController,
  renderThemeButtons,
} from './ui/hud.ts';
import { setRichText } from './ui/richText.ts';
import { initGameTooltips } from './ui/tooltip.ts';

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = createRenderer(canvas);

  let records = loadRecords();
  let metaState = loadMeta();
  let themeIndex = records.themeIndex;
  let currentTheme = THEMES[themeIndex];
  applyThemeCss(currentTheme);

  const audio = new SoundSynth(records.muted);
  const sim = new GameSimulation(audio, currentTheme);
  sim.setWalletShards(metaState.shards);

  const hud = new HudController();
  const metaHub = new MetaHubController();
  initGameTooltips();

  // Overlays & Controls
  const overlayTitle = document.getElementById('overlay-title')!;
  const overlayLevelUp = document.getElementById('overlay-levelup')!;
  const overlayPause = document.getElementById('overlay-pause')!;
  const overlayEnd = document.getElementById('overlay-end')!;
  const titleThemeGrid = document.getElementById('title-theme-grid')!;
  const draftTitle = document.getElementById('draft-title')!;
  const draftCards = document.getElementById('draft-cards')!;
  const endEyebrow = document.getElementById('end-eyebrow')!;
  const endTitle = document.getElementById('end-title')!;
  const endDesc = document.getElementById('end-desc')!;
  const endStats = document.getElementById('end-stats')!;
  const btnEndless = document.getElementById('btn-endless')!;
  const btnTitleMute = document.getElementById('btn-title-mute')!;
  const btnPauseMute = document.getElementById('btn-pause-mute')!;
  const btnPauseTheme = document.getElementById('btn-pause-theme')!;
  const btnPauseAutoAim = document.getElementById('btn-pause-autoaim')!;
  const versionBadge = document.getElementById('version-badge')!;

  versionBadge.textContent = `v${APP_VERSION}`;

  let activeDraftChoices: UpgradeId[] = [];
  let autoAim = records.autoAim;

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

  function renderThemePreviewButtons(): void {
    btnPauseTheme.textContent = `视觉主题：${currentTheme.zhName} (F)`;
    renderThemeButtons(titleThemeGrid, themeIndex, (idx) => {
      audio.unlock();
      setThemeByIndex(idx);
    });
  }

  function syncMuteLabels(): void {
    const label = audio.isMuted ? '音效：关' : '音效：开';
    btnTitleMute.textContent = label;
    btnPauseMute.textContent = label;
    hud.syncThemeAndMute(currentTheme, audio.isMuted);
  }

  function setThemeByIndex(idx: number): void {
    themeIndex = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
    currentTheme = THEMES[themeIndex];
    applyThemeCss(currentTheme);
    sim.setTheme(currentTheme);
    records = { ...records, themeIndex };
    saveRecords(records);
    hud.syncThemeAndMute(currentTheme, audio.isMuted);
    renderThemePreviewButtons();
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

  function toggleAutoAim(): void {
    audio.unlock();
    autoAim = !autoAim;
    records = { ...records, autoAim };
    saveRecords(records);
    syncAutoAimLabels();
  }

  function syncOverlays(): void {
    const m = sim.mode;
    overlayTitle.classList.toggle('hidden', m !== 'title');
    overlayLevelUp.classList.toggle('hidden', m !== 'levelup');
    overlayPause.classList.toggle('hidden', m !== 'paused');
    overlayEnd.classList.toggle('hidden', m !== 'victory' && m !== 'gameover');
    hud.setVisible(m !== 'title');
  }

  let activeRunClaimedShards = 0;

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
      },
      activeRunClaimedShards,
    );
    metaState = settled.state;
    activeRunClaimedShards = settled.totalRunShards;
    metaHub.syncTitleHub(metaState);
    return settled.shardsEarned;
  }

  function startRunWithMeta(): void {
    audio.unlock();
    metaHub.closeMetaModal();
    activeRunClaimedShards = 0;
    hud.reset();
    const bonuses = computeMetaBonuses(metaState);
    sim.startNewRun(bonuses, metaState.shards);
    syncOverlays();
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
    draftTitle.textContent = isStarterDraft ? '出征备战 · 免费构筑自选' : `LV ${sim.level} 棱镜协议`;
    draftCards.textContent = '';

    choices.forEach((id, i) => {
      const def = UPGRADE_MAP[id];
      const curLv = sim.build[id];
      const nextLv = curLv + 1;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'draft-card';
      card.style.setProperty('--card-accent', def.accentColor);

      const top = document.createElement('div');
      top.className = 'draft-card-top';

      const tagPill = document.createElement('span');
      tagPill.className = 'draft-tag-pill';
      tagPill.textContent = def.tag;

      const keyEl = document.createElement('span');
      keyEl.className = 'draft-key';
      keyEl.textContent = String(i + 1);

      top.append(tagPill, keyEl);

      const glyphEl = document.createElement('div');
      glyphEl.className = 'draft-glyph';
      glyphEl.textContent = def.glyph;

      const nameEl = document.createElement('div');
      nameEl.className = 'draft-name';
      nameEl.textContent = def.name;

      const lvEl = document.createElement('div');
      lvEl.className = 'draft-lv';
      lvEl.textContent = curLv === 0 ? `新解锁 · LV 1` : `LV ${curLv} → LV ${nextLv}`;

      const descList = document.createElement('ul');
      descList.className = 'draft-bullet-list';
      for (const line of def.getEffectLines(nextLv)) {
        const li = document.createElement('li');
        li.className = 'draft-bullet-item';
        setRichText(li, line);
        descList.appendChild(li);
      }

      card.append(top, glyphEl, nameEl, lvEl, descList);
      card.addEventListener('click', () => pickUpgrade(i));
      draftCards.appendChild(card);
    });

    syncOverlays();
  }

  function pickUpgrade(index: number): void {
    if (sim.mode !== 'levelup') return;
    const id = activeDraftChoices[index];
    if (!id) return;
    activeDraftChoices = [];
    sim.applyUpgrade(id);
    syncOverlays();
  }

  function showEndModal(won: boolean): void {
    const shardsEarned = settleActiveRun(won);
    metaHub.syncEndSettlement(metaState, shardsEarned);

    if (won) {
      endEyebrow.textContent = '狂潮突破';
      endTitle.textContent = '圣渊破晓';
      endDesc.textContent = `已击破第 ${CAMPAIGN_FINAL_WAVE} 波终焉帝核 · 棱镜圣渊。你可以进入星港强化，或继续潜入无尽狂潮。`;
      btnEndless.classList.remove('hidden');
    } else {
      endEyebrow.textContent = sim.endless ? '无尽狂潮终结' : '舰体失压';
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
  sim.onChroma = (amt) => renderer.triggerChroma(amt);

  // Wire buttons
  document.getElementById('btn-start')!.addEventListener('click', startRunWithMeta);
  document.getElementById('btn-open-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-end-meta')!.addEventListener('click', openMetaModal);
  document.getElementById('btn-close-meta')!.addEventListener('click', () => metaHub.closeMetaModal());
  document.getElementById('btn-meta-back')!.addEventListener('click', () => metaHub.closeMetaModal());
  document.getElementById('btn-meta-start')!.addEventListener('click', startRunWithMeta);

  btnTitleMute.addEventListener('click', toggleMute);
  btnPauseMute.addEventListener('click', toggleMute);
  document.getElementById('btn-mute')!.addEventListener('click', toggleMute);

  document.getElementById('btn-autoaim')!.addEventListener('click', toggleAutoAim);
  btnPauseAutoAim.addEventListener('click', toggleAutoAim);
  document.getElementById('btn-theme')!.addEventListener('click', () => {
    audio.unlock();
    setThemeByIndex(themeIndex + 1);
  });
  btnPauseTheme.addEventListener('click', () => {
    setThemeByIndex(themeIndex + 1);
  });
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
  document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
    settleActiveRun(false);
    startRunWithMeta();
  });
  document.getElementById('btn-pause-title')!.addEventListener('click', () => {
    settleActiveRun(false);
    sim.setWalletShards(metaState.shards);
    hud.reset();
    sim.startTitleDemo();
    metaHub.syncTitleHub(metaState);
    syncOverlays();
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

  // Touch Virtual Joystick & Action Buttons
  const touchLayer = document.getElementById('touch-layer')!;
  const stickZone = document.getElementById('touch-stick-zone')!;
  const stickKnob = document.getElementById('touch-stick-knob')!;
  let stickTouchId: number | null = null;
  let stickOriginX = 0;
  let stickOriginY = 0;

  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (isCoarsePointer) {
    touchLayer.classList.remove('hidden');
  }
  window.addEventListener(
    'touchstart',
    () => {
      touchLayer.classList.remove('hidden');
    },
    { passive: true },
  );
  window.addEventListener('keydown', () => {
    if (!touchLayer.classList.contains('hidden')) {
      touchLayer.classList.add('hidden');
    }
  });

  stickZone.addEventListener(
    'touchstart',
    (e) => {
      audio.unlock();
      if (stickTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      stickTouchId = t.identifier;
      const rect = stickZone.getBoundingClientRect();
      stickOriginX = rect.left + rect.width * 0.5;
      stickOriginY = rect.top + rect.height * 0.5;
      input.useMouseAim = false;
      e.preventDefault();
    },
    { passive: false },
  );

  stickZone.addEventListener(
    'touchmove',
    (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier !== stickTouchId) continue;
        const maxDist = 42;
        const dx = t.clientX - stickOriginX;
        const dy = t.clientY - stickOriginY;
        const len = Math.hypot(dx, dy);
        const clamped = Math.min(maxDist, len);
        const nx = len > 0.01 ? dx / len : 0;
        const ny = len > 0.01 ? dy / len : 0;
        touchMoveX = (nx * clamped) / maxDist;
        touchMoveY = (ny * clamped) / maxDist;
        stickKnob.style.transform = `translate(${(nx * clamped).toFixed(1)}px, ${(ny * clamped).toFixed(1)}px)`;
        e.preventDefault();
        break;
      }
    },
    { passive: false },
  );

  const resetStick = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId) {
        stickTouchId = null;
        touchMoveX = 0;
        touchMoveY = 0;
        stickKnob.style.transform = 'translate(0px, 0px)';
        break;
      }
    }
  };
  stickZone.addEventListener('touchend', resetStick);
  stickZone.addEventListener('touchcancel', resetStick);

  document.getElementById('touch-dash')!.addEventListener('touchstart', (e) => {
    audio.unlock();
    e.preventDefault();
    input.dashPressed = true;
  });
  document.getElementById('touch-od')!.addEventListener('touchstart', (e) => {
    audio.unlock();
    e.preventDefault();
    input.overdrivePressed = true;
  });

  // Resize & DPR
  function handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.resize(window.innerWidth, window.innerHeight, dpr);
  }
  window.addEventListener('resize', handleResize);
  handleResize();

  // Initial UI render
  renderThemePreviewButtons();
  metaHub.syncTitleHub(metaState);
  syncMuteLabels();
  syncAutoAimLabels();
  syncOverlays();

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

    // Convert mouse screen coords to world coords
    if (input.useMouseAim) {
      input.mouseWorldX = sim.camX + (input.mouseScreenX - window.innerWidth * 0.5);
      input.mouseWorldY = sim.camY + (input.mouseScreenY - window.innerHeight * 0.5);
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
