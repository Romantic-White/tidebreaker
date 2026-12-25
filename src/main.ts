import './styles.css';
import { SoundSynth } from './audio/synth.ts';
import { TOTAL_CORES_TO_WIN } from './config/phases.ts';
import { applyThemeCss, THEMES } from './config/themes.ts';
import { UPGRADE_MAP, UpgradeId } from './config/upgrades.ts';
import { APP_VERSION } from './config/version.ts';
import { createRenderer } from './render/renderer.ts';
import { GameSimulation, InputState } from './sim/simulation.ts';
import { commitRunStats, loadRecords, saveRecords } from './storage/records.ts';
import { formatNumber, formatTime, HudController } from './ui/hud.ts';

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = createRenderer(canvas);

  let records = loadRecords();
  let themeIndex = records.themeIndex;
  let currentTheme = THEMES[themeIndex];
  applyThemeCss(currentTheme);

  const audio = new SoundSynth(records.muted);
  const sim = new GameSimulation(audio, currentTheme);
  const hud = new HudController();

  // Overlays & Controls
  const overlayTitle = document.getElementById('overlay-title')!;
  const overlayLevelUp = document.getElementById('overlay-levelup')!;
  const overlayPause = document.getElementById('overlay-pause')!;
  const overlayEnd = document.getElementById('overlay-end')!;
  const titleThemeGrid = document.getElementById('title-theme-grid')!;
  const titleThemeTagline = document.getElementById('title-theme-tagline')!;
  const titleRecords = document.getElementById('title-records')!;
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
  const versionBadge = document.getElementById('version-badge')!;
  const backendBadge = document.getElementById('backend-badge')!;

  versionBadge.textContent = `v${APP_VERSION}`;
  backendBadge.textContent = renderer.backend === 'webgl2' ? 'WebGL2 Instanced' : 'Canvas2D Fallback';

  let activeDraftChoices: UpgradeId[] = [];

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
    dashPressed: false,
    overdrivePressed: false,
  };
  let touchMoveX = 0;
  let touchMoveY = 0;

  function renderThemePreviewButtons(): void {
    titleThemeTagline.textContent = currentTheme.tagline;
    btnPauseTheme.textContent = `视觉主题：${currentTheme.zhName} (F)`;
    titleThemeGrid.innerHTML = '';
    for (const theme of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `theme-pill${theme.index === themeIndex ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="theme-pill-top">
          <span class="theme-swatch" style="background:${theme.css.accent}"></span>
          <span>${theme.code} ${theme.enName}</span>
        </span>
        <span class="theme-pill-name">${theme.zhName}</span>
      `;
      btn.addEventListener('click', () => {
        audio.unlock();
        setThemeByIndex(theme.index);
      });
      titleThemeGrid.appendChild(btn);
    }
  }

  function renderTitleRecords(): void {
    titleRecords.innerHTML = `
      <div class="record-cell"><span class="record-k">最高击破</span><span class="record-v">${formatNumber(records.bestKills)}</span></div>
      <div class="record-cell"><span class="record-k">最长生存</span><span class="record-v">${formatTime(records.bestTimeSec)}</span></div>
      <div class="record-cell"><span class="record-k">最高连锁</span><span class="record-v">x${Math.max(1, 1 + Math.floor(records.bestChain / 12))}</span></div>
      <div class="record-cell"><span class="record-k">破冰通关</span><span class="record-v">${records.runsWon} 次</span></div>
    `;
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

  function syncOverlays(): void {
    const m = sim.mode;
    overlayTitle.classList.toggle('hidden', m !== 'title');
    overlayLevelUp.classList.toggle('hidden', m !== 'levelup');
    overlayPause.classList.toggle('hidden', m !== 'paused');
    overlayEnd.classList.toggle('hidden', m !== 'victory' && m !== 'gameover');
    hud.setVisible(m !== 'title');
  }

  function openDraftModal(choices: UpgradeId[]): void {
    activeDraftChoices = choices;
    draftTitle.textContent = `LV ${sim.level} 破冰协议`;
    draftCards.innerHTML = '';
    choices.forEach((id, i) => {
      const def = UPGRADE_MAP[id];
      const curLv = sim.build[id];
      const nextLv = curLv + 1;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'draft-card';
      card.innerHTML = `
        <div class="draft-card-top">
          <span>${def.badge}</span>
          <span class="draft-key">${i + 1}</span>
        </div>
        <div class="draft-glyph">${def.glyph}</div>
        <div class="draft-name">${def.name}</div>
        <div class="draft-lv">LV ${curLv} → LV ${nextLv}</div>
        <div class="draft-desc">${def.describe(nextLv)}</div>
      `;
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
    records = commitRunStats(records, {
      kills: sim.kills,
      timeSec: sim.runTime,
      maxChain: sim.maxChain,
      cores: sim.coresDestroyed,
      won,
    });
    renderTitleRecords();

    if (won) {
      endEyebrow.textContent = '破冰达成 · FIVE CORES SHATTERED';
      endTitle.textContent = '五潮俱破';
      endDesc.textContent = '全部 5 枚装甲潮核已被瓦解。你可以就此凯旋，或直接潜入无上限的无尽深潜模式。';
      btnEndless.classList.remove('hidden');
    } else {
      endEyebrow.textContent = sim.endless ? '无尽深潜终结' : '舰体失压';
      endTitle.textContent = '航行终止';
      endDesc.textContent = `本局止步于潮核 ${sim.coresDestroyed} / ${sim.endless ? '∞' : TOTAL_CORES_TO_WIN}，战绩已载入本地记录。`;
      btnEndless.classList.add('hidden');
    }

    const maxMult = Math.max(1, 1 + Math.floor(sim.maxChain / 12));
    endStats.innerHTML = `
      <div class="end-stat-box"><span class="end-stat-label">击破方块</span><span class="end-stat-value">${formatNumber(sim.kills)}</span></div>
      <div class="end-stat-box"><span class="end-stat-label">生存时长</span><span class="end-stat-value">${formatTime(sim.runTime)}</span></div>
      <div class="end-stat-box"><span class="end-stat-label">最高连锁</span><span class="end-stat-value">x${maxMult}</span></div>
      <div class="end-stat-box"><span class="end-stat-label">击破潮核</span><span class="end-stat-value">${sim.coresDestroyed}</span></div>
    `;
    syncOverlays();
  }

  sim.onLevelUpChoices = openDraftModal;
  sim.onRunEnded = showEndModal;
  sim.onBanner = (title, sub) => hud.showBanner(title, sub);

  // Wire buttons
  document.getElementById('btn-start')!.addEventListener('click', () => {
    audio.unlock();
    sim.startNewRun();
    syncOverlays();
  });
  btnTitleMute.addEventListener('click', toggleMute);
  btnPauseMute.addEventListener('click', toggleMute);
  document.getElementById('btn-mute')!.addEventListener('click', toggleMute);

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
    audio.unlock();
    sim.startNewRun();
    syncOverlays();
  });
  document.getElementById('btn-pause-title')!.addEventListener('click', () => {
    sim.startTitleDemo();
    renderTitleRecords();
    syncOverlays();
  });
  btnEndless.addEventListener('click', () => {
    audio.unlock();
    sim.continueEndless();
    syncOverlays();
  });
  document.getElementById('btn-restart')!.addEventListener('click', () => {
    audio.unlock();
    sim.startNewRun();
    syncOverlays();
  });
  document.getElementById('btn-end-title')!.addEventListener('click', () => {
    sim.startTitleDemo();
    renderTitleRecords();
    syncOverlays();
  });

  // Keyboard Listeners
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    const code = e.code;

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
      sim.startNewRun();
      syncOverlays();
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

  // Only enable on-screen touch controls for coarse-pointer devices or actual touch input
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
  renderTitleRecords();
  syncMuteLabels();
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
    hud.update(sim, dt);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main();
