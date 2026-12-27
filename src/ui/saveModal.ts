import {
  saveActiveChallenges,
  saveSelectedHull,
  saveUnlockedHulls,
} from '../config/challenges.ts';
import { createDefaultMetaLevels } from '../config/metaUpgrades.ts';
import { DEFAULT_THEME_INDEX } from '../config/themes.ts';
import { createEmptyCodexState, saveCodex } from '../storage/codex.ts';
import { saveLeaderboard } from '../storage/leaderboard.ts';
import { saveMeta } from '../storage/meta.ts';
import { saveRecords } from '../storage/records.ts';
import {
  applyImportedSave,
  buildSaveEnvelope,
  computeSaveSummary,
  downloadSaveFile,
  encodeSaveCode,
  formatExportedTimestamp,
  parseSaveInput,
  readCurrentSaveData,
  SaveEnvelope,
  SavePayloadData,
} from '../storage/saveTransfer.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  saveVisualSettings,
} from '../storage/visualSettings.ts';
import { formatNumber } from './hud.ts';

type FeedbackKind = 'info' | 'ok' | 'error';

export interface SavePanelCallbacks {
  readonly onSaveApplied?: (applied: SavePayloadData) => void;
  readonly onSaveReset?: (fresh: SavePayloadData) => void;
  readonly onToast?: (msg: string) => void;
}

/**
 * Reusable Save Transfer & Local Reset panel mounted inside the tabbed Settings modal.
 * Zero browser-native dialogs; uses inline verification & 2-step reset confirmation.
 */
export class SavePanelController {
  private readonly root: HTMLElement;
  private readonly curShardsEl: HTMLElement;
  private readonly curWaveEl: HTMLElement;
  private readonly curLbEl: HTMLElement;
  private readonly curMetaEl: HTMLElement;

  private readonly exportTextarea: HTMLTextAreaElement;
  private readonly exportCodeMetaEl: HTMLElement;
  private readonly exportStatusEl: HTMLElement;
  private readonly btnCopyCode: HTMLButtonElement;
  private readonly btnSelectCode: HTMLButtonElement;
  private readonly btnExportFile: HTMLButtonElement;

  private readonly fileInput: HTMLInputElement;
  private readonly btnPickFile: HTMLButtonElement;
  private readonly btnReadClip: HTMLButtonElement;
  private readonly importTextarea: HTMLTextAreaElement;
  private readonly btnVerifyImport: HTMLButtonElement;
  private readonly btnClearImport: HTMLButtonElement;
  private readonly importFeedbackEl: HTMLElement;

  private readonly previewBox: HTMLElement;
  private readonly previewMetaEl: HTMLElement;
  private readonly previewCompareEl: HTMLElement;
  private readonly btnConfirmOverwrite: HTMLButtonElement;
  private readonly btnCancelPreview: HTMLButtonElement;

  private readonly btnResetOpen: HTMLButtonElement;
  private readonly resetConfirmBox: HTMLElement;
  private readonly btnResetConfirm: HTMLButtonElement;
  private readonly btnResetCancel: HTMLButtonElement;
  private readonly resetFeedbackEl: HTMLElement;

  private currentEnvelope: SaveEnvelope | null = null;
  private currentEncodedCode = '';
  private exportSeq = 0;
  private pendingEnvelope: SaveEnvelope | null = null;
  private callbacks: SavePanelCallbacks;

  constructor(container: HTMLElement, callbacks: SavePanelCallbacks = {}) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'save-panel-embed';

    // 1. Current Browser Save Overview Strip
    const overview = document.createElement('div');
    overview.className = 'save-overview-strip';
    overview.setAttribute('aria-label', '当前浏览器存档概览');

    const makeOvCell = (label: string, initial: string): HTMLElement => {
      const cell = document.createElement('div');
      cell.className = 'save-ov-cell';
      const k = document.createElement('span');
      k.className = 'save-ov-k';
      k.textContent = label;
      const v = document.createElement('strong');
      v.className = 'save-ov-v';
      v.textContent = initial;
      cell.append(k, v);
      overview.appendChild(cell);
      return v;
    };

    this.curShardsEl = makeOvCell('潮晶余额', '◈ 0');
    this.curWaveEl = makeOvCell('历史最高波次', '第 0 波');
    this.curLbEl = makeOvCell('荣耀榜收录', '0 / 50 条');
    this.curMetaEl = makeOvCell('星港强化', '0 / 41');

    // 2. Two-column Export & Import Grid
    const grid = document.createElement('div');
    grid.className = 'save-grid';

    // Export Card
    const exportCard = document.createElement('section');
    exportCard.className = 'save-card';
    exportCard.setAttribute('aria-label', '导出当前存档');

    const exportHead = document.createElement('div');
    exportHead.className = 'save-card-head';
    const exportBadgeRow = document.createElement('div');
    exportBadgeRow.className = 'save-card-badge-row';
    const exportBadge = document.createElement('span');
    exportBadge.className = 'save-card-badge';
    exportBadge.textContent = '导出备份';
    this.exportCodeMetaEl = document.createElement('span');
    this.exportCodeMetaEl.className = 'save-code-meta';
    this.exportCodeMetaEl.textContent = 'PRISM2 压缩码';
    exportBadgeRow.append(exportBadge, this.exportCodeMetaEl);
    const exportHint = document.createElement('span');
    exportHint.className = 'save-card-hint';
    exportHint.textContent = '包含潮晶、星港强化、图鉴、画面配置与 Top 50 荣耀榜';
    exportHead.append(exportBadgeRow, exportHint);

    const exportBtnRow = document.createElement('div');
    exportBtnRow.className = 'save-btn-row';
    this.btnCopyCode = document.createElement('button');
    this.btnCopyCode.type = 'button';
    this.btnCopyCode.className = 'primary-btn save-btn-sm';
    this.btnCopyCode.textContent = '复制存档码';
    this.btnSelectCode = document.createElement('button');
    this.btnSelectCode.type = 'button';
    this.btnSelectCode.className = 'ghost-btn save-btn-sm';
    this.btnSelectCode.textContent = '全选';
    this.btnExportFile = document.createElement('button');
    this.btnExportFile.type = 'button';
    this.btnExportFile.className = 'ghost-btn save-btn-sm';
    this.btnExportFile.setAttribute('data-tip', '下载 .json 备份文件，适合手机端跨浏览器转移');
    this.btnExportFile.textContent = '导出 .json';
    exportBtnRow.append(this.btnCopyCode, this.btnSelectCode, this.btnExportFile);

    this.exportTextarea = document.createElement('textarea');
    this.exportTextarea.className = 'save-textarea save-export-textarea';
    this.exportTextarea.readOnly = true;
    this.exportTextarea.rows = 4;
    this.exportTextarea.spellcheck = false;
    this.exportTextarea.setAttribute('aria-label', '只读存档码文本框');

    this.exportStatusEl = document.createElement('div');
    this.exportStatusEl.className = 'save-feedback';
    this.exportStatusEl.setAttribute('role', 'status');

    exportCard.append(exportHead, exportBtnRow, this.exportTextarea, this.exportStatusEl);

    // Import Card
    const importCard = document.createElement('section');
    importCard.className = 'save-card';
    importCard.setAttribute('aria-label', '导入存档');

    const importHead = document.createElement('div');
    importHead.className = 'save-card-head';
    const importBadge = document.createElement('span');
    importBadge.className = 'save-card-badge save-badge-import';
    importBadge.textContent = '导入恢复';
    const importHint = document.createElement('span');
    importHint.className = 'save-card-hint';
    importHint.textContent = '支持 PRISM2: / 旧版 PRISM1: 存档码或导出的 .json 文件';
    importHead.append(importBadge, importHint);

    this.fileInput = document.createElement('input');
    this.fileInput.className = 'hidden';
    this.fileInput.type = 'file';
    this.fileInput.accept = '.json,.txt,application/json,text/plain';

    const importTopBtnRow = document.createElement('div');
    importTopBtnRow.className = 'save-btn-row';
    this.btnPickFile = document.createElement('button');
    this.btnPickFile.type = 'button';
    this.btnPickFile.className = 'ghost-btn save-btn-sm';
    this.btnPickFile.textContent = '选择文件导入';
    this.btnReadClip = document.createElement('button');
    this.btnReadClip.type = 'button';
    this.btnReadClip.className = 'ghost-btn save-btn-sm';
    this.btnReadClip.setAttribute(
      'data-tip',
      '尝试从剪贴板自动填入；若受限可直接长按下方输入框粘贴',
    );
    this.btnReadClip.textContent = '读取剪贴板';
    importTopBtnRow.append(this.btnPickFile, this.btnReadClip);

    this.importTextarea = document.createElement('textarea');
    this.importTextarea.className = 'save-textarea';
    this.importTextarea.rows = 4;
    this.importTextarea.spellcheck = false;
    this.importTextarea.placeholder =
      '在此粘贴 PRISM2:... / PRISM1:... 存档码或 .json 存档原文，或点击上方选择备份文件';
    this.importTextarea.setAttribute('aria-label', '粘贴存档码或 JSON 原文');

    const importActionRow = document.createElement('div');
    importActionRow.className = 'save-btn-row';
    this.btnVerifyImport = document.createElement('button');
    this.btnVerifyImport.type = 'button';
    this.btnVerifyImport.className = 'primary-btn save-btn-sm';
    this.btnVerifyImport.textContent = '校验并预览存档';
    this.btnClearImport = document.createElement('button');
    this.btnClearImport.type = 'button';
    this.btnClearImport.className = 'ghost-btn save-btn-sm';
    this.btnClearImport.textContent = '清空';
    importActionRow.append(this.btnVerifyImport, this.btnClearImport);

    this.importFeedbackEl = document.createElement('div');
    this.importFeedbackEl.className = 'save-feedback';
    this.importFeedbackEl.setAttribute('role', 'status');

    // Verified Import Preview Box
    this.previewBox = document.createElement('div');
    this.previewBox.className = 'save-preview-box hidden';
    this.previewBox.setAttribute('aria-label', '待导入存档核验预览');

    this.previewMetaEl = document.createElement('div');
    this.previewMetaEl.className = 'save-preview-meta';
    this.previewCompareEl = document.createElement('div');
    this.previewCompareEl.className = 'save-compare-table';

    const previewWarn = document.createElement('div');
    previewWarn.className = 'save-preview-warn';
    previewWarn.textContent = '确认后将覆盖当前浏览器中的全部进度与荣耀榜，并立即生效。';

    const previewBtnRow = document.createElement('div');
    previewBtnRow.className = 'save-btn-row';
    this.btnConfirmOverwrite = document.createElement('button');
    this.btnConfirmOverwrite.type = 'button';
    this.btnConfirmOverwrite.className = 'save-confirm-btn';
    this.btnConfirmOverwrite.textContent = '确认覆盖当前存档';
    this.btnCancelPreview = document.createElement('button');
    this.btnCancelPreview.type = 'button';
    this.btnCancelPreview.className = 'ghost-btn save-btn-sm';
    this.btnCancelPreview.textContent = '取消';
    previewBtnRow.append(this.btnConfirmOverwrite, this.btnCancelPreview);

    this.previewBox.append(
      this.previewMetaEl,
      this.previewCompareEl,
      previewWarn,
      previewBtnRow,
    );

    importCard.append(
      importHead,
      this.fileInput,
      importTopBtnRow,
      this.importTextarea,
      importActionRow,
      this.importFeedbackEl,
      this.previewBox,
    );

    grid.append(exportCard, importCard);

    // 3. Inline 2-Step Local Reset Card
    const dangerCard = document.createElement('section');
    dangerCard.className = 'save-danger-card';
    dangerCard.setAttribute('aria-label', '重置本地存档');

    const dangerRow = document.createElement('div');
    dangerRow.className = 'save-danger-row';
    const dangerInfo = document.createElement('div');
    dangerInfo.className = 'save-danger-info';
    const dangerTitle = document.createElement('strong');
    dangerTitle.className = 'save-danger-title';
    dangerTitle.textContent = '清空本地存档';
    const dangerDesc = document.createElement('span');
    dangerDesc.className = 'save-danger-desc';
    dangerDesc.textContent = '重置潮晶、星港强化、图鉴、机体解锁与荣耀榜（建议先导出备份）';
    dangerInfo.append(dangerTitle, dangerDesc);

    this.btnResetOpen = document.createElement('button');
    this.btnResetOpen.type = 'button';
    this.btnResetOpen.className = 'ghost-btn danger-outline save-btn-sm';
    this.btnResetOpen.textContent = '重置本地存档';
    dangerRow.append(dangerInfo, this.btnResetOpen);

    this.resetConfirmBox = document.createElement('div');
    this.resetConfirmBox.className = 'save-reset-confirm hidden';
    const resetWarn = document.createElement('div');
    resetWarn.className = 'save-preview-warn';
    resetWarn.textContent = '此操作将永久清空当前浏览器的全部游戏进度且无法撤销，确认继续？';
    const resetBtns = document.createElement('div');
    resetBtns.className = 'save-btn-row';
    this.btnResetConfirm = document.createElement('button');
    this.btnResetConfirm.type = 'button';
    this.btnResetConfirm.className = 'save-reset-danger-btn';
    this.btnResetConfirm.textContent = '确认清空全部进度';
    this.btnResetCancel = document.createElement('button');
    this.btnResetCancel.type = 'button';
    this.btnResetCancel.className = 'ghost-btn save-btn-sm';
    this.btnResetCancel.textContent = '取消';
    resetBtns.append(this.btnResetConfirm, this.btnResetCancel);
    this.resetConfirmBox.append(resetWarn, resetBtns);

    this.resetFeedbackEl = document.createElement('div');
    this.resetFeedbackEl.className = 'save-feedback';
    this.resetFeedbackEl.setAttribute('role', 'status');

    dangerCard.append(dangerRow, this.resetConfirmBox, this.resetFeedbackEl);

    this.root.append(overview, grid, dangerCard);
    container.appendChild(this.root);

    this.bindEvents();
  }

  setCallbacks(callbacks: SavePanelCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  refresh(resetInputs = false): void {
    if (resetInputs) {
      this.clearPreview();
      this.importTextarea.value = '';
      this.setExportStatus('', 'info');
      this.setImportFeedback('', 'info');
      this.resetConfirmBox.classList.add('hidden');
      this.setResetFeedback('', 'info');
    }
    this.refreshExportSnapshot();
  }

  destroy(): void {
    this.root.remove();
  }

  private bindEvents(): void {
    this.exportTextarea.addEventListener('click', () => {
      this.exportTextarea.focus();
      this.exportTextarea.select();
    });

    this.btnSelectCode.addEventListener('click', () => {
      this.exportTextarea.focus();
      this.exportTextarea.select();
      this.setExportStatus('已全选存档码，可直接复制或长按拷贝', 'info');
    });

    this.btnCopyCode.addEventListener('click', () => {
      void this.copySaveCode();
    });

    this.btnExportFile.addEventListener('click', () => {
      const env = this.refreshExportSnapshot();
      const filename = downloadSaveFile(env);
      this.setExportStatus(`已导出存档文件：${filename}`, 'ok');
      this.callbacks.onToast?.(`◈ 已导出存档文件 · ${filename}`);
    });

    this.btnPickFile.addEventListener('click', () => {
      this.fileInput.value = '';
      this.fileInput.click();
    });

    this.fileInput.addEventListener('change', () => {
      const file = this.fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        this.importTextarea.value = text;
        void this.verifyInput(text, `已读取文件「${file.name}」`);
      };
      reader.onerror = () => {
        this.clearPreview();
        this.setImportFeedback('无法读取该文件，请确认文件完整后重试', 'error');
      };
      reader.readAsText(file, 'utf-8');
    });

    this.btnReadClip.addEventListener('click', () => {
      void this.readFromClipboard();
    });

    this.btnVerifyImport.addEventListener('click', () => {
      void this.verifyInput(this.importTextarea.value);
    });

    this.btnClearImport.addEventListener('click', () => {
      this.importTextarea.value = '';
      this.clearPreview();
      this.setImportFeedback('', 'info');
    });

    this.importTextarea.addEventListener('input', () => {
      if (this.pendingEnvelope) {
        this.clearPreview();
      }
    });

    this.btnCancelPreview.addEventListener('click', () => {
      this.clearPreview();
      this.setImportFeedback('已取消导入，当前浏览器进度未变动', 'info');
    });

    this.btnConfirmOverwrite.addEventListener('click', () => {
      if (!this.pendingEnvelope) return;
      const applied = applyImportedSave(this.pendingEnvelope);
      this.clearPreview();
      this.importTextarea.value = '';
      this.refreshExportSnapshot();
      this.setImportFeedback('存档已导入并立即生效', 'ok');
      this.callbacks.onSaveApplied?.(applied);
      this.callbacks.onToast?.('◈ 存档已导入并立即生效');
    });

    this.btnResetOpen.addEventListener('click', () => {
      this.resetConfirmBox.classList.toggle('hidden');
      this.setResetFeedback('', 'info');
    });

    this.btnResetCancel.addEventListener('click', () => {
      this.resetConfirmBox.classList.add('hidden');
      this.setResetFeedback('已取消重置，当前存档未变动', 'info');
    });

    this.btnResetConfirm.addEventListener('click', () => {
      const fresh = this.executeLocalReset();
      this.resetConfirmBox.classList.add('hidden');
      this.clearPreview();
      this.importTextarea.value = '';
      this.refreshExportSnapshot();
      this.setResetFeedback('本地存档已清空并恢复初始状态', 'ok');
      if (this.callbacks.onSaveReset) {
        this.callbacks.onSaveReset(fresh);
      } else {
        this.callbacks.onSaveApplied?.(fresh);
      }
      this.callbacks.onToast?.('◈ 已清空本地存档并恢复初始状态');
    });
  }

  private executeLocalReset(): SavePayloadData {
    saveMeta({
      shards: 0,
      totalShardsEarned: 0,
      totalRuns: 0,
      bestWave: 0,
      bestKills: 0,
      bestBosses: 0,
      levels: createDefaultMetaLevels(),
    });
    saveRecords({
      bestKills: 0,
      bestTimeSec: 0,
      bestChain: 0,
      bestCores: 0,
      runsWon: 0,
      totalKills: 0,
      themeIndex: DEFAULT_THEME_INDEX,
      muted: false,
      autoAim: true,
      visualIntensity: 'surge',
    });
    saveLeaderboard([]);
    saveCodex(createEmptyCodexState());
    saveVisualSettings({ ...DEFAULT_VISUAL_SETTINGS });
    saveUnlockedHulls(['prism01']);
    saveSelectedHull('prism01');
    saveActiveChallenges([]);
    return readCurrentSaveData();
  }

  private refreshExportSnapshot(): SaveEnvelope {
    const data = readCurrentSaveData();
    const env = buildSaveEnvelope(data);
    this.currentEnvelope = env;
    this.currentEncodedCode = '';

    const s = env.summary;
    this.curShardsEl.textContent = `◈ ${formatNumber(s.shards)}`;
    this.curWaveEl.textContent = `第 ${s.bestWave} 波`;
    this.curLbEl.textContent = `${s.leaderboardCount} / 50 条`;
    this.curMetaEl.textContent = `${s.metaLevelsCurrent} / ${s.metaLevelsMax}`;

    const seq = ++this.exportSeq;
    void encodeSaveCode(env).then((code) => {
      if (seq !== this.exportSeq) return;
      this.currentEncodedCode = code;
      this.exportTextarea.value = code;
      const tag = code.startsWith('PRISM2:') ? 'PRISM2 压缩码' : 'PRISM1 存档码';
      this.exportCodeMetaEl.textContent = `${tag} · ${formatNumber(code.length)} 字符`;
    });
    return env;
  }

  private async copySaveCode(): Promise<void> {
    const env = this.currentEnvelope ?? this.refreshExportSnapshot();
    const code = this.currentEncodedCode || (await encodeSaveCode(env));
    this.currentEncodedCode = code;
    this.exportTextarea.value = code;
    const tag = code.startsWith('PRISM2:') ? 'PRISM2 压缩码' : 'PRISM1 存档码';
    this.exportCodeMetaEl.textContent = `${tag} · ${formatNumber(code.length)} 字符`;

    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      try {
        this.exportTextarea.focus();
        this.exportTextarea.select();
        this.exportTextarea.setSelectionRange(0, code.length);
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      this.setExportStatus(
        `已复制 ${tag}（${formatNumber(code.length)} 字符），可粘贴到另一台设备或浏览器导入`,
        'ok',
      );
      this.callbacks.onToast?.(`◈ 存档码已复制（${formatNumber(code.length)} 字符）`);
    } else {
      this.exportTextarea.focus();
      this.exportTextarea.select();
      this.setExportStatus('浏览器限制了自动复制，已为您全选，请长按文本框拷贝或点击导出文件', 'info');
    }
  }

  private async readFromClipboard(): Promise<void> {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      this.setImportFeedback('当前浏览器不支持直接读取剪贴板，请直接长按下方输入框粘贴', 'info');
      this.importTextarea.focus();
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        this.setImportFeedback('剪贴板为空，请先复制存档码或选择备份文件', 'info');
        return;
      }
      this.importTextarea.value = text;
      await this.verifyInput(text, '已从剪贴板读取内容');
    } catch {
      this.setImportFeedback('浏览器未授予剪贴板读取权限，请直接长按下方输入框粘贴', 'info');
      this.importTextarea.focus();
    }
  }

  private async verifyInput(raw: string, prefixNote?: string): Promise<void> {
    const result = await parseSaveInput(raw);
    if (!result.ok) {
      this.clearPreview();
      this.setImportFeedback(result.message, 'error');
      return;
    }

    this.pendingEnvelope = result.envelope;
    const curSummary = computeSaveSummary(readCurrentSaveData());
    const incSummary = result.envelope.summary;
    const sourceLabel =
      result.source === 'json'
        ? 'JSON 存档文件'
        : result.codeVersion === 2
          ? 'PRISM2 压缩存档码'
          : 'PRISM1 旧版存档码';

    this.previewMetaEl.textContent = `校验通过（${sourceLabel} · 校验和 ${result.envelope.checksum} · 导出于 ${formatExportedTimestamp(result.envelope.exportedAt)}）`;
    this.previewCompareEl.innerHTML = `
      <div class="save-cmp-head">
        <span>对比项目</span>
        <span>当前浏览器</span>
        <span>待导入存档</span>
      </div>
      <div class="save-cmp-row">
        <span>潮晶余额</span>
        <span>◈ ${formatNumber(curSummary.shards)}</span>
        <strong>◈ ${formatNumber(incSummary.shards)}</strong>
      </div>
      <div class="save-cmp-row">
        <span>最高波次</span>
        <span>第 ${curSummary.bestWave} 波</span>
        <strong>第 ${incSummary.bestWave} 波</strong>
      </div>
      <div class="save-cmp-row">
        <span>荣耀榜记录</span>
        <span>${curSummary.leaderboardCount} 条</span>
        <strong>${incSummary.leaderboardCount} 条</strong>
      </div>
      <div class="save-cmp-row">
        <span>星港强化</span>
        <span>${curSummary.metaLevelsCurrent} / ${curSummary.metaLevelsMax}</span>
        <strong>${incSummary.metaLevelsCurrent} / ${incSummary.metaLevelsMax}</strong>
      </div>
    `;

    this.previewBox.classList.remove('hidden');
    const okMsg = prefixNote
      ? `${prefixNote}，完整性校验通过，请核对下方对比后确认覆盖`
      : '完整性校验通过，请核对下方对比后点击确认覆盖';
    this.setImportFeedback(okMsg, 'ok');
  }

  private clearPreview(): void {
    this.pendingEnvelope = null;
    this.previewBox.classList.add('hidden');
    this.previewMetaEl.textContent = '';
    this.previewCompareEl.textContent = '';
  }

  private setExportStatus(msg: string, kind: FeedbackKind): void {
    this.exportStatusEl.textContent = msg;
    this.exportStatusEl.className = `save-feedback${msg ? ` visible ${kind}` : ''}`;
  }

  private setImportFeedback(msg: string, kind: FeedbackKind): void {
    this.importFeedbackEl.textContent = msg;
    this.importFeedbackEl.className = `save-feedback${msg ? ` visible ${kind}` : ''}`;
  }

  private setResetFeedback(msg: string, kind: FeedbackKind): void {
    this.resetFeedbackEl.textContent = msg;
    this.resetFeedbackEl.className = `save-feedback${msg ? ` visible ${kind}` : ''}`;
  }
}
