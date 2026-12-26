import {
  VISUAL_INTENSITY_LABELS,
  VisualIntensity,
} from '../storage/records.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  loadVisualSettings,
  sanitizeVisualSettings,
  saveVisualSettings,
  VISUAL_PRESETS,
  VisualPresetId,
  VisualSettings,
} from '../storage/visualSettings.ts';

export type SettingsChangeCallback = (
  settings: VisualSettings,
  intensity: VisualIntensity,
) => void;

export interface SettingsModalOptions {
  readonly onChange?: SettingsChangeCallback;
  readonly onClose?: () => void;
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
    label: '空间涟漪强度',
    hint: '控制冲击波与引力场引起的空间折射涟漪',
    minPct: 0,
    maxPct: 120,
  },
  {
    key: 'lightWaveStrength',
    label: '光波动强度',
    hint: '控制背景谐波光潮与棱镜光环氛围强度',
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
  private readonly closeBtn: HTMLButtonElement;
  private readonly presetBtns = new Map<VisualPresetId, HTMLButtonElement>();
  private readonly intensityBtns = new Map<VisualIntensity, HTMLButtonElement>();
  private readonly sliders = new Map<NumericSettingKey, SliderControls>();
  private readonly threatToggleBtn: HTMLButtonElement;
  private readonly threatStateEl: HTMLElement;
  private readonly presetModeBadgeEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly doneBtn: HTMLButtonElement;

  private readonly defaultOnChange: SettingsChangeCallback | null;
  private readonly onCloseCb: (() => void) | null;
  private readonly handleKeyDown: (e: KeyboardEvent) => void;

  private activeOnChange: SettingsChangeCallback | null = null;
  private settings: VisualSettings = loadVisualSettings();
  private intensity: VisualIntensity = 'surge';

  constructor(options?: SettingsModalOptions) {
    this.defaultOnChange = options?.onChange ?? null;
    this.onCloseCb = options?.onClose ?? null;

    this.overlay = document.createElement('div');
    this.overlay.id = 'settings-overlay';
    this.overlay.className = 'overlay overlay-modal settings-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'settings-modal-title');

    const panel = document.createElement('div');
    panel.className = 'modal-panel settings-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'settings-header';

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('div');
    eyebrow.className = 'modal-eyebrow';
    eyebrow.textContent = '视觉与清晰度调校 · 实时生效';
    const title = document.createElement('h2');
    title.id = 'settings-modal-title';
    title.className = 'modal-title settings-title';
    title.textContent = '画面与光效设置';
    titleWrap.append(eyebrow, title);

    const headerRight = document.createElement('div');
    headerRight.className = 'settings-header-right';
    this.presetModeBadgeEl = document.createElement('span');
    this.presetModeBadgeEl.className = 'settings-mode-badge';
    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'hud-btn icon-btn meta-close-btn settings-close-btn';
    this.closeBtn.setAttribute('aria-label', '关闭画面设置');
    this.closeBtn.textContent = '✕';
    headerRight.append(this.presetModeBadgeEl, this.closeBtn);
    header.append(titleWrap, headerRight);

    const body = document.createElement('div');
    body.className = 'settings-body';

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

    body.append(presetSection, intensitySection, toggleSection, slidersSection);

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

    this.doneBtn = document.createElement('button');
    this.doneBtn.type = 'button';
    this.doneBtn.className = 'primary-btn settings-done-btn';
    this.doneBtn.textContent = '完成';
    this.doneBtn.addEventListener('click', () => this.close());

    footer.append(this.resetBtn, this.doneBtn);
    panel.append(header, body, footer);
    this.overlay.appendChild(panel);

    const mountRoot = document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);

    this.closeBtn.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    this.handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.isOpen()) {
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

  open(
    currentSettings?: VisualSettings,
    currentIntensity?: VisualIntensity,
    onChange?: SettingsChangeCallback,
  ): void {
    if (onChange) {
      this.activeOnChange = onChange;
    }
    this.settings = sanitizeVisualSettings(currentSettings ?? loadVisualSettings());
    if (currentIntensity) {
      this.intensity = currentIntensity;
    }
    this.renderState();
    this.overlay.classList.remove('hidden');
  }

  sync(settings: VisualSettings, intensity: VisualIntensity): void {
    this.settings = sanitizeVisualSettings(settings);
    this.intensity = intensity;
    this.renderState();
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
    this.overlay.remove();
  }

  private applyPreset(id: VisualPresetId): void {
    const preset = VISUAL_PRESETS[id];
    this.settings = { ...preset.settings };
    this.intensity = preset.intensity;
    this.commitAndNotify();
  }

  private commitAndNotify(): void {
    this.settings = saveVisualSettings(this.settings);
    this.renderState();
    const cb = this.activeOnChange ?? this.defaultOnChange;
    cb?.({ ...this.settings }, this.intensity);
  }

  private renderState(): void {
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
