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
import { formatNumber } from './hud.ts';

type FeedbackKind = 'info' | 'ok' | 'error';

export class SaveModalController {
  private readonly overlay: HTMLElement;
  private readonly curShardsEl: HTMLElement;
  private readonly curWaveEl: HTMLElement;
  private readonly curLbEl: HTMLElement;
  private readonly curMetaEl: HTMLElement;

  private readonly exportTextarea: HTMLTextAreaElement;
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

  private currentEnvelope: SaveEnvelope | null = null;
  private pendingEnvelope: SaveEnvelope | null = null;
  private onSaveApplied: ((applied: SavePayloadData) => void) | null = null;
  private onToast: ((msg: string) => void) | null = null;

  constructor() {
    this.overlay = document.getElementById('save-overlay')!;
    this.curShardsEl = document.getElementById('save-cur-shards')!;
    this.curWaveEl = document.getElementById('save-cur-wave')!;
    this.curLbEl = document.getElementById('save-cur-lb')!;
    this.curMetaEl = document.getElementById('save-cur-meta')!;

    this.exportTextarea = document.getElementById('save-export-code') as HTMLTextAreaElement;
    this.exportStatusEl = document.getElementById('save-export-status')!;
    this.btnCopyCode = document.getElementById('btn-save-copy') as HTMLButtonElement;
    this.btnSelectCode = document.getElementById('btn-save-select') as HTMLButtonElement;
    this.btnExportFile = document.getElementById('btn-save-export-file') as HTMLButtonElement;

    this.fileInput = document.getElementById('save-file-input') as HTMLInputElement;
    this.btnPickFile = document.getElementById('btn-save-pick-file') as HTMLButtonElement;
    this.btnReadClip = document.getElementById('btn-save-read-clip') as HTMLButtonElement;
    this.importTextarea = document.getElementById('save-import-input') as HTMLTextAreaElement;
    this.btnVerifyImport = document.getElementById('btn-save-verify') as HTMLButtonElement;
    this.btnClearImport = document.getElementById('btn-save-clear') as HTMLButtonElement;
    this.importFeedbackEl = document.getElementById('save-import-feedback')!;

    this.previewBox = document.getElementById('save-preview-box')!;
    this.previewMetaEl = document.getElementById('save-preview-meta')!;
    this.previewCompareEl = document.getElementById('save-preview-compare')!;
    this.btnConfirmOverwrite = document.getElementById('btn-save-confirm') as HTMLButtonElement;
    this.btnCancelPreview = document.getElementById('btn-save-cancel-preview') as HTMLButtonElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    // Clicking the read-only export code selects everything for easy mobile long-press copy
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
      this.onToast?.(`◈ 已导出存档文件 · ${filename}`);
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
        this.verifyInput(text, `已读取文件「${file.name}」`);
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
      this.verifyInput(this.importTextarea.value);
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
      this.onSaveApplied?.(applied);
      this.onToast?.('◈ 存档已导入并立即生效');
    });
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  open(
    onSaveApplied: (applied: SavePayloadData) => void,
    onToast: (msg: string) => void,
  ): void {
    this.onSaveApplied = onSaveApplied;
    this.onToast = onToast;
    this.clearPreview();
    this.importTextarea.value = '';
    this.setExportStatus('', 'info');
    this.setImportFeedback('', 'info');
    this.refreshExportSnapshot();
    this.overlay.classList.remove('hidden');
  }

  close(): void {
    this.overlay.classList.add('hidden');
  }

  private refreshExportSnapshot(): SaveEnvelope {
    const data = readCurrentSaveData();
    const env = buildSaveEnvelope(data);
    this.currentEnvelope = env;

    const s = env.summary;
    this.curShardsEl.textContent = `◈ ${formatNumber(s.shards)}`;
    this.curWaveEl.textContent = `第 ${s.bestWave} 波`;
    this.curLbEl.textContent = `${s.leaderboardCount} / 50 条`;
    this.curMetaEl.textContent = `${s.metaLevelsCurrent} / ${s.metaLevelsMax}`;

    this.exportTextarea.value = encodeSaveCode(env);
    return env;
  }

  private async copySaveCode(): Promise<void> {
    const env = this.currentEnvelope ?? this.refreshExportSnapshot();
    const code = encodeSaveCode(env);
    this.exportTextarea.value = code;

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
      this.setExportStatus('存档码已复制到剪贴板，可粘贴到另一台设备或浏览器导入', 'ok');
      this.onToast?.('◈ 存档码已复制到剪贴板');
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
      this.verifyInput(text, '已从剪贴板读取内容');
    } catch {
      this.setImportFeedback('浏览器未授予剪贴板读取权限，请直接长按下方输入框粘贴', 'info');
      this.importTextarea.focus();
    }
  }

  private verifyInput(raw: string, prefixNote?: string): void {
    const result = parseSaveInput(raw);
    if (!result.ok) {
      this.clearPreview();
      this.setImportFeedback(result.message, 'error');
      return;
    }

    this.pendingEnvelope = result.envelope;
    const curSummary = computeSaveSummary(readCurrentSaveData());
    const incSummary = result.envelope.summary;
    const sourceLabel = result.source === 'code' ? '单行存档码' : 'JSON 存档文件';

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
}
