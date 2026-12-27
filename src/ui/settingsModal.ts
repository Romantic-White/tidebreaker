import { ThemePalette } from '../config/themes.ts';
import {
  VISUAL_INTENSITY_LABELS,
  VisualIntensity,
} from '../storage/records.ts';
import { SavePayloadData } from '../storage/saveTransfer.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  loadVisualSettings,
  sanitizeVisualSettings,
  saveVisualSettings,
  VISUAL_PRESETS,
  VisualPresetId,
  VisualSettings,
} from '../storage/visualSettings.ts';
import { SavePanelController } from './saveModal.ts';

export type SettingsTabId = 'visual' | 'save';

export type SettingsChangeCallback = (
  settings: VisualSettings,
  intensity: VisualIntensity,
) => void;

export interface SettingsModalOptions {
  readonly onChange?: SettingsChangeCallback;
  readonly onToggleMute?: () => void;
  readonly onCycleTheme?: () => void;
  readonly onSaveApplied?: (applied: SavePayloadData) => void;
  readonly onSaveReset?: (fresh: SavePayloadData) => void;
  readonly onToast?: (msg: string) => void;
  readonly onClose?: () => void;
}

export interface SettingsOpenOptions {
  readonly tab?: SettingsTabId;
  readonly settings?: VisualSettings;
  readonly intensity?: VisualIntensity;
  readonly theme?: ThemePalette;
  readonly muted?: boolean;
  readonly onChange?: SettingsChangeCallback;
}

type NumericSettingKey = Exclude<keyof VisualSettings, 'threatClarity'>;

interface SliderSpec {
  readonly key: NumericSettingKey;
  readonly label: string;
  readonly hint: string;
  readonly minPct: number;
  readonly maxPct: number;
}

const PRESET_ORDER: readonly VisualPresetId[] = ['clarity', 'balanced', 'spectacle'];
const INTENSITY_DISPLAY_ORDER: readonly VisualIntensity[] = ['standard', 'radiant', 'surge'];

const SLIDER_SPECS: readonly SliderSpec[] = [
  {
    key: 'cameraZoom',
    label: '战场视野缩放',
    hint: '调节战场镜头视野倍率（移动端双指捏合 / 鼠标滚轮亦可实时缩放）',
    minPct: 60,
    maxPct: 145,
  },
  {
    key: 'vfxBrightness',
    label: '特效亮度',
    hint: '调节技能辉光、激光与爆炸高亮强度',
    minPct: 30,
    maxPct: 140,
  },
  {
    key: 'vfxOpacity',
    label: '特效透明度',
    hint: '调节叠加粒子、冲击波与残光的不透明度',
    minPct: 20,
    maxPct: 100,
  },
  {
    key: 'rippleStrength',
    label: '冲击折射波强度',
    hint: '控制冲刺、爆炸与范围技能触发的真实冲击波折射强度',
    minPct: 0,
    maxPct: 120,
  },
  {
    key: 'lightWaveStrength',
    label: '范围光环强度',
    hint: '控制共鸣环、冰环、时停环等功能性技能光环的视觉强度',
    minPct: 0,
    maxPct: 120,
  },
  {
    key: 'screenShake',
    label: '镜头震动',
    hint: '控制爆炸、首领破盾与受击时的镜头震动幅度',
    minPct: 0,
    maxPct: 100,
  },
];

interface SliderControls {
  readonly spec: SliderSpec;
  readonly input: HTMLInputElement;
  readonly valueEl: HTMLElement;
}

function approxEq(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.015;
}

function matchPreset(
  settings: VisualSettings,
  intensity: VisualIntensity,
): VisualPresetId | null {
  for (const id of PRESET_ORDER) {
    const preset = VISUAL_PRESETS[id];
    const s = preset.settings;
    if (
      preset.intensity === intensity &&
      approxEq(settings.vfxBrightness, s.vfxBrightness) &&
      approxEq(settings.vfxOpacity, s.vfxOpacity) &&
      approxEq(settings.rippleStrength, s.rippleStrength) &&
      approxEq(settings.lightWaveStrength, s.lightWaveStrength) &&
      approxEq(settings.screenShake, s.screenShake) &&
      settings.threatClarity === s.threatClarity
    ) {
      return id;
    }
  }
  return null;
}

export class SettingsModal {
  private readonly overlay: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly tabBtns = new Map<SettingsTabId, HTMLButtonElement>();
  private readonly visualPane: HTMLElement;
  private readonly savePane: HTMLElement;
  private readonly savePanel: SavePanelController;

  private readonly muteQuickBtn: HTMLButtonElement;
  private readonly muteQuickStateEl: HTMLElement;
  private readonly themeQuickBtn: HTMLButtonElement;
  private readonly themeQuickSwatchEl: HTMLElement;
  private readonly themeQuickLabelEl: HTMLElement;

  private readonly presetBtns = new Map<VisualPresetId, HTMLButtonElement>();
  private readonly intensityBtns = new Map<VisualIntensity, HTMLButtonElement>();
  private readonly sliders = new Map<NumericSettingKey, SliderControls>();
  private readonly threatToggleBtn: HTMLButtonElement;
  private readonly threatStateEl: HTMLElement;
  private readonly presetModeBadgeEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly saveFooterHintEl: HTMLElement;
  private readonly doneBtn: HTMLButtonElement;

  private readonly defaultOnChange: SettingsChangeCallback | null;
  private readonly onToggleMuteCb: (() => void) | null;
  private readonly onCycleThemeCb: (() => void) | null;
  private readonly onCloseCb: (() => void) | null;
  private readonly handleKeyDown: (e: KeyboardEvent) => void;

  private activeTab: SettingsTabId = 'visual';
  private activeOnChange: SettingsChangeCallback | null = null;
  private settings: VisualSettings = loadVisualSettings();
  private intensity: VisualIntensity = 'surge';
  private currentThemeName = '弦面';
  private currentThemeAccent = '#20e3d0';
  private isMuted = false;

  constructor(options?: SettingsModalOptions) {
    this.defaultOnChange = options?.onChange ?? null;
    this.onToggleMuteCb = options?.onToggleMute ?? null;
    this.onCycleThemeCb = options?.onCycleTheme ?? null;
    this.onCloseCb = options?.onClose ?? null;

    this.overlay = document.createElement('div');
    this.overlay.id = 'settings-overlay';
    this.overlay.className = 'overlay overlay-modal settings-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'settings-modal-title');

    this.panel = document.createElement('div');
    this.panel.className = 'modal-panel settings-panel';
    this.panel.dataset.tab = 'visual';

    // Header
    const header = document.createElement('div');
    header.className = 'settings-header';

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('div');
    eyebrow.className = 'modal-eyebrow';
    eyebrow.textContent = '系统调校 · 画面、音频与跨设备存档';
    const title = document.createElement('h2');
    title.id = 'settings-modal-title';
    title.className = 'modal-title settings-title';
    title.textContent = '系统设置';
    titleWrap.append(eyebrow, title);

    const headerRight = document.createElement('div');
    headerRight.className = 'settings-header-right';
    this.presetModeBadgeEl = document.createElement('span');
    this.presetModeBadgeEl.className = 'settings-mode-badge';
    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'hud-btn icon-btn meta-close-btn settings-close-btn';
    this.closeBtn.setAttribute('aria-label', '关闭系统设置');
    this.closeBtn.textContent = '✕';
    headerRight.append(this.presetModeBadgeEl, this.closeBtn);
    header.append(titleWrap, headerRight);

    // 2 Segmented Top Tabs: 画面与光效 | 存档管理
    const tabsBar = document.createElement('div');
    tabsBar.className = 'settings-tabs';
    tabsBar.setAttribute('role', 'tablist');
    tabsBar.setAttribute('aria-label', '设置分类');

    const tabSpecs: readonly { id: SettingsTabId; label: string }[] = [
      { id: 'visual', label: '画面与光效' },
      { id: 'save', label: '存档管理' },
    ];
    for (const spec of tabSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-tab';
      btn.setAttribute('role', 'tab');
      btn.textContent = spec.label;
      btn.addEventListener('click', () => this.switchTab(spec.id));
      this.tabBtns.set(spec.id, btn);
      tabsBar.appendChild(btn);
    }

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'settings-body';

    // ==================== Tab 1: 画面与光效 ====================
    this.visualPane = document.createElement('div');
    this.visualPane.className = 'settings-pane settings-visual-pane';
    this.visualPane.setAttribute('role', 'tabpanel');

    // Quick row: Audio Mute Toggle + Visual Theme Cycle
    const quickRow = document.createElement('section');
    quickRow.className = 'settings-quick-row';

    this.muteQuickBtn = document.createElement('button');
    this.muteQuickBtn.type = 'button';
    this.muteQuickBtn.className = 'settings-quick-card';
    const muteHead = document.createElement('span');
    muteHead.className = 'settings-quick-k';
    muteHead.append(document.createTextNode('音效开关'));
    const muteKbd = document.createElement('span');
    muteKbd.className = 'kbd-hint';
    muteKbd.textContent = ' · 按 M 切换';
    muteHead.appendChild(muteKbd);
    const muteValRow = document.createElement('span');
    muteValRow.className = 'settings-quick-v-row';
    const muteTitle = document.createElement('strong');
    muteTitle.className = 'settings-quick-v';
    muteTitle.textContent = '程序化音效';
    this.muteQuickStateEl = document.createElement('span');
    this.muteQuickStateEl.className = 'settings-quick-pill';
    muteValRow.append(muteTitle, this.muteQuickStateEl);
    this.muteQuickBtn.append(muteHead, muteValRow);
    this.muteQuickBtn.addEventListener('click', () => {
      this.onToggleMuteCb?.();
    });

    this.themeQuickBtn = document.createElement('button');
    this.themeQuickBtn.type = 'button';
    this.themeQuickBtn.className = 'settings-quick-card';
    const themeHead = document.createElement('span');
    themeHead.className = 'settings-quick-k';
    themeHead.append(document.createTextNode('视觉主题'));
    const themeKbd = document.createElement('span');
    themeKbd.className = 'kbd-hint';
    themeKbd.textContent = ' · 点击 / 按 F 切换';
    const themeTouch = document.createElement('span');
    themeTouch.className = 'touch-hint';
    themeTouch.textContent = ' · 点击切换';
    themeHead.append(themeKbd, themeTouch);
    const themeValRow = document.createElement('span');
    themeValRow.className = 'settings-quick-v-row';
    this.themeQuickSwatchEl = document.createElement('span');
    this.themeQuickSwatchEl.className = 'theme-swatch';
    this.themeQuickLabelEl = document.createElement('strong');
    this.themeQuickLabelEl.className = 'settings-quick-v';
    const themeCycleTag = document.createElement('span');
    themeCycleTag.className = 'settings-quick-pill';
    themeCycleTag.textContent = '循环切换';
    themeValRow.append(this.themeQuickSwatchEl, this.themeQuickLabelEl, themeCycleTag);
    this.themeQuickBtn.append(themeHead, themeValRow);
    this.themeQuickBtn.addEventListener('click', () => {
      this.onCycleThemeCb?.();
    });

    quickRow.append(this.muteQuickBtn, this.themeQuickBtn);

    // 1. One-click Presets
    const presetSection = document.createElement('section');
    presetSection.className = 'settings-section';
    const presetLabel = document.createElement('div');
    presetLabel.className = 'settings-section-label';
    presetLabel.textContent = '一键方案预设';
    const presetGrid = document.createElement('div');
    presetGrid.className = 'settings-preset-grid';

    for (const id of PRESET_ORDER) {
      const preset = VISUAL_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-preset-btn';
      btn.dataset.preset = id;

      const head = document.createElement('div');
      head.className = 'settings-preset-head';
      const nameEl = document.createElement('strong');
      nameEl.className = 'settings-preset-name';
      nameEl.textContent = preset.label;
      const tierEl = document.createElement('span');
      tierEl.className = 'settings-preset-tier';
      tierEl.textContent = VISUAL_INTENSITY_LABELS[preset.intensity];
      head.append(nameEl, tierEl);

      const descEl = document.createElement('span');
      descEl.className = 'settings-preset-desc';
      descEl.textContent = preset.desc;

      btn.append(head, descEl);
      btn.addEventListener('click', () => this.applyPreset(id));
      this.presetBtns.set(id, btn);
      presetGrid.appendChild(btn);
    }
    presetSection.append(presetLabel, presetGrid);

    // 2. Visual Intensity Tier
    const intensitySection = document.createElement('section');
    intensitySection.className = 'settings-section settings-intensity-row';
    const intensityLabel = document.createElement('div');
    intensityLabel.className = 'settings-section-label';
    intensityLabel.textContent = '光效档位';
    const intensityGroup = document.createElement('div');
    intensityGroup.className = 'settings-segmented';
    intensityGroup.setAttribute('role', 'radiogroup');
    intensityGroup.setAttribute('aria-label', '光效档位');

    for (const tier of INTENSITY_DISPLAY_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-seg-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = VISUAL_INTENSITY_LABELS[tier];
      btn.addEventListener('click', () => {
        if (this.intensity === tier) return;
        this.intensity = tier;
        this.commitAndNotify();
      });
      this.intensityBtns.set(tier, btn);
      intensityGroup.appendChild(btn);
    }
    intensitySection.append(intensityLabel, intensityGroup);

    // 3. Threat Clarity Toggle Switch
    const toggleSection = document.createElement('section');
    toggleSection.className = 'settings-toggle-card';

    const toggleInfo = document.createElement('div');
    toggleInfo.className = 'settings-toggle-info';
    const toggleHead = document.createElement('div');
    toggleHead.className = 'settings-toggle-head';
    const toggleTitle = document.createElement('strong');
    toggleTitle.className = 'settings-toggle-title';
    toggleTitle.textContent = '威胁清晰优先（默认开启）';
    this.threatStateEl = document.createElement('span');
    this.threatStateEl.className = 'settings-toggle-state';
    toggleHead.append(toggleTitle, this.threatStateEl);

    const toggleDesc = document.createElement('p');
    toggleDesc.className = 'settings-toggle-desc';
    toggleDesc.textContent =
      '自动压暗背景光波动、保持敌舰、敌弹与预警线最高对比度，避免花哨特效干扰躲弹。';
    toggleInfo.append(toggleHead, toggleDesc);

    this.threatToggleBtn = document.createElement('button');
    this.threatToggleBtn.type = 'button';
    this.threatToggleBtn.className = 'settings-switch';
    this.threatToggleBtn.setAttribute('role', 'switch');
    this.threatToggleBtn.setAttribute('aria-label', '威胁清晰优先');
    const thumb = document.createElement('span');
    thumb.className = 'settings-switch-thumb';
    this.threatToggleBtn.appendChild(thumb);
    this.threatToggleBtn.addEventListener('click', () => {
      this.settings = {
        ...this.settings,
        threatClarity: !this.settings.threatClarity,
      };
      this.commitAndNotify();
    });

    toggleSection.append(toggleInfo, this.threatToggleBtn);

    // 4. Live Interactive Range Sliders
    const slidersSection = document.createElement('section');
    slidersSection.className = 'settings-sliders';

    for (const spec of SLIDER_SPECS) {
      const row = document.createElement('div');
      row.className = 'settings-slider-row';

      const meta = document.createElement('div');
      meta.className = 'settings-slider-meta';
      const labelGroup = document.createElement('div');
      labelGroup.className = 'settings-slider-label-group';
      const labelEl = document.createElement('label');
      labelEl.className = 'settings-slider-label';
      labelEl.htmlFor = `settings-slider-${spec.key}`;
      labelEl.textContent = spec.label;
      const hintEl = document.createElement('span');
      hintEl.className = 'settings-slider-hint';
      hintEl.textContent = spec.hint;
      labelGroup.append(labelEl, hintEl);

      const valueEl = document.createElement('strong');
      valueEl.className = 'settings-slider-val';
      meta.append(labelGroup, valueEl);

      const rangeWrap = document.createElement('div');
      rangeWrap.className = 'settings-range-wrap';
      const input = document.createElement('input');
      input.id = `settings-slider-${spec.key}`;
      input.type = 'range';
      input.className = 'settings-range';
      input.min = String(spec.minPct);
      input.max = String(spec.maxPct);
      input.step = '1';

      input.addEventListener('input', () => {
        const pct = Number(input.value);
        const normalized = Math.round(pct) / 100;
        this.settings = sanitizeVisualSettings({
          ...this.settings,
          [spec.key]: normalized,
        });
        this.commitAndNotify();
      });

      rangeWrap.appendChild(input);
      row.append(meta, rangeWrap);
      slidersSection.appendChild(row);
      this.sliders.set(spec.key, { spec, input, valueEl });
    }

    this.visualPane.append(
      quickRow,
      presetSection,
      intensitySection,
      toggleSection,
      slidersSection,
    );

    // ==================== Tab 2: 存档管理 ====================
    this.savePane = document.createElement('div');
    this.savePane.className = 'settings-pane settings-save-pane hidden';
    this.savePane.setAttribute('role', 'tabpanel');

    this.savePanel = new SavePanelController(this.savePane, {
      onSaveApplied: (applied) => {
        options?.onSaveApplied?.(applied);
      },
      onSaveReset: (fresh) => {
        options?.onSaveReset?.(fresh);
      },
      onToast: (msg) => {
        options?.onToast?.(msg);
      },
    });

    this.bodyEl.append(this.visualPane, this.savePane);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'settings-footer';

    this.resetBtn = document.createElement('button');
    this.resetBtn.type = 'button';
    this.resetBtn.className = 'ghost-btn settings-reset-btn';
    this.resetBtn.textContent = '恢复默认';
    this.resetBtn.addEventListener('click', () => {
      this.settings = { ...DEFAULT_VISUAL_SETTINGS };
      this.intensity = VISUAL_PRESETS.balanced.intensity;
      this.commitAndNotify();
    });

    this.saveFooterHintEl = document.createElement('span');
    this.saveFooterHintEl.className = 'settings-footer-hint hidden';
    this.saveFooterHintEl.textContent = '所有覆盖导入与重置操作均需二次确认';

    this.doneBtn = document.createElement('button');
    this.doneBtn.type = 'button';
    this.doneBtn.className = 'primary-btn settings-done-btn';
    this.doneBtn.textContent = '完成';
    this.doneBtn.addEventListener('click', () => this.close());

    footer.append(this.resetBtn, this.saveFooterHintEl, this.doneBtn);
    this.panel.append(header, tabsBar, this.bodyEl, footer);
    this.overlay.appendChild(this.panel);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);

    this.closeBtn.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    this.handleKeyDown = (e: KeyboardEvent) => {
      if (!this.isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.handleKeyDown, true);

    this.renderState();
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  getActiveTab(): SettingsTabId {
    return this.activeTab;
  }

  open(options?: SettingsOpenOptions): void {
    const tab = options?.tab ?? 'visual';
    if (options?.onChange) {
      this.activeOnChange = options.onChange;
    }
    this.settings = sanitizeVisualSettings(options?.settings ?? loadVisualSettings());
    if (options?.intensity) {
      this.intensity = options.intensity;
    }
    if (options?.theme) {
      this.currentThemeName = options.theme.zhName;
      this.currentThemeAccent = options.theme.css.accent;
    }
    if (options?.muted !== undefined) {
      this.isMuted = options.muted;
    }

    this.activeTab = tab;
    this.renderState();
    this.bodyEl.scrollTop = 0;
    if (tab === 'save') {
      this.savePanel.refresh(true);
    }
    this.overlay.classList.remove('hidden');
  }

  switchTab(tab: SettingsTabId): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.renderState();
    this.bodyEl.scrollTop = 0;
    if (tab === 'save') {
      this.savePanel.refresh(false);
    }
  }

  sync(settings: VisualSettings, intensity: VisualIntensity): void {
    this.settings = sanitizeVisualSettings(settings);
    this.intensity = intensity;
    this.renderState();
  }

  syncThemeAndMute(theme: ThemePalette, muted: boolean): void {
    this.currentThemeName = theme.zhName;
    this.currentThemeAccent = theme.css.accent;
    this.isMuted = muted;
    this.renderQuickControls();
  }

  close(): void {
    if (!this.isOpen()) return;
    this.overlay.classList.add('hidden');
    this.onCloseCb?.();
  }

  getSettings(): VisualSettings {
    return { ...this.settings };
  }

  getIntensity(): VisualIntensity {
    return this.intensity;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown, true);
    this.savePanel.destroy();
    this.overlay.remove();
  }

  private applyPreset(id: VisualPresetId): void {
    const preset = VISUAL_PRESETS[id];
    this.settings = { ...preset.settings, cameraZoom: this.settings.cameraZoom };
    this.intensity = preset.intensity;
    this.commitAndNotify();
  }

  private commitAndNotify(): void {
    this.settings = saveVisualSettings(this.settings);
    this.renderState();
    const cb = this.activeOnChange ?? this.defaultOnChange;
    cb?.({ ...this.settings }, this.intensity);
  }

  private renderQuickControls(): void {
    this.muteQuickStateEl.textContent = this.isMuted ? '静音' : '开启';
    this.muteQuickStateEl.classList.toggle('on', !this.isMuted);
    this.muteQuickBtn.classList.toggle('active', !this.isMuted);

    this.themeQuickSwatchEl.style.background = this.currentThemeAccent;
    this.themeQuickLabelEl.textContent = `当前：${this.currentThemeName}`;
  }

  private renderState(): void {
    const isVisual = this.activeTab === 'visual';
    this.panel.dataset.tab = this.activeTab;

    for (const [id, btn] of this.tabBtns) {
      const active = id === this.activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    this.visualPane.classList.toggle('hidden', !isVisual);
    this.savePane.classList.toggle('hidden', isVisual);
    this.presetModeBadgeEl.classList.toggle('hidden', !isVisual);
    this.resetBtn.classList.toggle('hidden', !isVisual);
    this.saveFooterHintEl.classList.toggle('hidden', isVisual);

    this.renderQuickControls();

    const matched = matchPreset(this.settings, this.intensity);
    this.presetModeBadgeEl.textContent = matched
      ? `预设：${VISUAL_PRESETS[matched].label}`
      : '自定义调校';

    for (const [id, btn] of this.presetBtns) {
      const active = matched === id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    for (const [tier, btn] of this.intensityBtns) {
      const active = this.intensity === tier;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }

    const clarityOn = this.settings.threatClarity;
    this.threatToggleBtn.classList.toggle('active', clarityOn);
    this.threatToggleBtn.setAttribute('aria-checked', String(clarityOn));
    this.threatStateEl.textContent = clarityOn ? '已开启' : '已关闭';
    this.threatStateEl.classList.toggle('on', clarityOn);

    for (const { spec, input, valueEl } of this.sliders.values()) {
      const pct = Math.round(this.settings[spec.key] * 100);
      input.value = String(pct);
      valueEl.textContent = `${pct}%`;
      const fillRatio =
        spec.maxPct > spec.minPct
          ? ((pct - spec.minPct) / (spec.maxPct - spec.minPct)) * 100
          : 0;
      input.style.setProperty('--slider-pct', `${Math.max(0, Math.min(100, fillRatio)).toFixed(1)}%`);
    }
  }
}

export { SettingsModal as SettingsModalController };
