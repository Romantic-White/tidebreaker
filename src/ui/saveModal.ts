import { ACHIEVEMENT_DEFS } from '../config/achievements.ts';
import { createEmptyCodexState, getCodexProgress } from '../storage/codex.ts';
import {
  applyImportedSave,
  buildSaveEnvelope,
  computeSaveSummary,
  downloadSaveFile,
  encodeSaveCode,
  formatExportedTimestamp,
  parseSaveInput,
  readCurrentSaveData,
  resetAllLocalSaveData,
  SAVE_STORAGE_KEYS,
  type SaveEnvelope,
  type SavePayloadData,
} from '../storage/saveTransfer.ts';
import { formatNumber } from './hud.ts';
import { createIconElement, type IconName } from './icons.ts';

type FeedbackKind = 'info' | 'ok' | 'error';

export interface SavePanelCallbacks {
  readonly onSaveApplied?: (applied: SavePayloadData) => void;
  readonly onSaveReset?: (fresh: SavePayloadData) => void;
  readonly onToast?: (msg: string) => void;
}

const STYLE_ID = 'ps-save-panel-styles';
const STORAGE_KEY_COUNT = Object.keys(SAVE_STORAGE_KEYS).length;

const SAVE_PANEL_STYLES = `
.save-panel-embed {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.save-panel-embed .save-overview-strip {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
}

.save-panel-embed .save-ov-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  min-width: 0;
}

.save-panel-embed .save-ov-k {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--muted);
  white-space: nowrap;
}

.save-panel-embed .save-ov-k svg {
  width: 12px;
  height: 12px;
  color: var(--ov-accent, var(--accent));
  flex-shrink: 0;
}

.save-panel-embed .save-ov-v {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--ov-accent, var(--text));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.save-panel-embed .save-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  align-items: stretch;
}

.save-panel-embed .save-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  border-top: 2px solid var(--accent);
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
  min-width: 0;
}

.save-panel-embed .save-card.save-card-import {
  border-top-color: var(--shard, #ffd166);
}

.save-panel-embed .save-card-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.save-panel-embed .save-card-badge-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.save-panel-embed .save-card-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 7px;
  border-radius: 2px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--accent-bright, var(--accent));
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
}

.save-panel-embed .save-card-badge.save-badge-import {
  color: var(--shard, #ffd166);
  border-color: color-mix(in srgb, var(--shard, #ffd166) 55%, transparent);
  background: color-mix(in srgb, var(--shard, #ffd166) 10%, var(--surface-elevated));
}

.save-panel-embed .save-code-meta {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.save-panel-embed .save-card-hint {
  font-size: 11.5px;
  color: var(--muted);
  line-height: 1.4;
}

.save-panel-embed .save-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.save-panel-embed .save-btn-sm {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 31px;
  padding: 5px 11px;
  border-radius: 2px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  box-shadow: none;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
}

.save-panel-embed .primary-btn.save-btn-sm {
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #021316);
}

.save-panel-embed .primary-btn.save-btn-sm:hover {
  background: var(--accent-bright, var(--accent));
  transform: none;
  box-shadow: none;
}

.save-panel-embed .ghost-btn.save-btn-sm {
  border: 1px solid var(--border);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
  color: var(--text);
}

.save-panel-embed .ghost-btn.save-btn-sm:hover {
  border-color: var(--accent-bright, var(--accent));
  background: var(--accent-soft);
  box-shadow: none;
}

.save-panel-embed .ghost-btn.danger-outline.save-btn-sm {
  border-color: color-mix(in srgb, var(--rarity-curse, var(--danger)) 65%, transparent);
  color: var(--rarity-curse, var(--danger));
}

.save-panel-embed .ghost-btn.danger-outline.save-btn-sm:hover {
  border-color: var(--rarity-curse, var(--danger));
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 14%, var(--surface-elevated));
}

.save-panel-embed .save-textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 76px;
  max-height: 124px;
  resize: vertical;
  padding: 8px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
  background: var(--bg, #030b10);
  color: var(--text);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 11px;
  line-height: 1.45;
  word-break: break-all;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
}

.save-panel-embed .save-textarea:focus {
  border-color: var(--accent);
  box-shadow: none;
}

.save-panel-embed .save-export-textarea {
  color: var(--accent-bright, var(--accent));
  cursor: pointer;
}

.save-panel-embed .save-feedback {
  display: none;
  padding: 6px 9px;
  border-radius: 2px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.4;
}

.save-panel-embed .save-feedback.visible {
  display: block;
}

.save-panel-embed .save-feedback.info {
  border: 1px solid var(--border);
  border-left: 2px solid var(--accent);
  background: var(--surface-elevated);
  color: var(--text);
}

.save-panel-embed .save-feedback.ok {
  border: 1px solid color-mix(in srgb, #4ade80 55%, transparent);
  border-left: 2px solid #4ade80;
  background: color-mix(in srgb, #4ade80 10%, var(--surface-elevated));
  color: #bbf7d0;
}

.save-panel-embed .save-feedback.error {
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 65%, transparent);
  border-left: 2px solid var(--rarity-curse, var(--danger));
  background: color-mix(in srgb, var(--rarity-curse, var(--danger)) 12%, var(--surface-elevated));
  color: #fecdd3;
}

.save-panel-embed .save-preview-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, #ffd166) 60%, transparent);
  background: var(--surface-elevated, rgba(11, 32, 40, 0.96));
}

.save-panel-embed .save-preview-meta {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: var(--shard, #ffd166);
  line-height: 1.45;
}

.save-panel-embed .save-compare-table {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11.5px;
}

.save-panel-embed .save-cmp-head,
.save-panel-embed .save-cmp-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 8px;
  padding: 4px 7px;
  border-radius: 2px;
  align-items: center;
}

.save-panel-embed .save-cmp-head {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
  background: var(--surface-sunk);
  border-bottom: 1px solid var(--hairline);
}

.save-panel-embed .save-cmp-row {
  background: var(--surface-sunk);
  color: var(--text);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
}

.save-panel-embed .save-cmp-row span:first-child {
  font-family: inherit;
  color: var(--muted);
}

.save-panel-embed .save-cmp-row strong {
  color: var(--shard, #ffd166);
  font-weight: 800;
}

.save-panel-embed .save-preview-warn {
  font-size: 11.5px;
  color: var(--rarity-curse, #ff5c8a);
  line-height: 1.4;
}

.save-panel-embed .save-confirm-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 31px;
  padding: 5px 13px;
  border-radius: 2px;
  border: 1px solid var(--shard, #ffd166);
  background: var(--shard, #ffd166);
  color: var(--ink-on-accent, #0c0904);
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.04em;
  cursor: pointer;
  box-shadow: none;
}

.save-panel-embed .save-confirm-btn:hover {
  transform: none;
  box-shadow: none;
  filter: brightness(1.08);
}

.save-panel-embed .save-danger-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 45%, transparent);
  border-left: 2px solid var(--rarity-curse, var(--danger));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.96));
}

.save-panel-embed .save-danger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.save-panel-embed .save-danger-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.save-panel-embed .save-danger-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--rarity-curse, #ff5c8a);
}

.save-panel-embed .save-danger-title svg {
  width: 14px;
  height: 14px;
}

.save-panel-embed .save-danger-desc {
  font-size: 11.5px;
  color: var(--muted);
}

.save-panel-embed .save-reset-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--rarity-curse, var(--danger)) 28%, transparent);
}

.save-panel-embed .save-reset-danger-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 31px;
  padding: 5px 13px;
  border-radius: 2px;
  border: 1px solid var(--rarity-curse, var(--danger));
  background: var(--rarity-curse, var(--danger));
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.04em;
  cursor: pointer;
  box-shadow: none;
}

.save-panel-embed .save-reset-danger-btn:hover {
  transform: none;
  box-shadow: none;
  filter: brightness(1.08);
}

@media (max-width: 820px) {
  .save-panel-embed .save-overview-strip {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .save-panel-embed .save-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .save-panel-embed .save-overview-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .save-panel-embed .save-btn-sm,
  .save-panel-embed .save-confirm-btn,
  .save-panel-embed .save-reset-danger-btn {
    min-height: 38px;
  }
}
`;

function ensureSavePanelStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = SAVE_PANEL_STYLES;
  document.head.appendChild(style);
}

function countUnlockedAchievements(data: SavePayloadData): number {
  const unlocked = data.achievements?.unlocked;
  if (!unlocked) return 0;
  return Object.keys(unlocked).length;
}

/**
 * Reusable Save Transfer & Local Reset panel mounted inside the tabbed Settings modal.
 * Zero browser-native dialogs; uses inline verification & 2-step reset confirmation.
 */
export class SavePanelController {
  private readonly root: HTMLElement;
  private readonly curShardsEl: HTMLElement;
  private readonly curWaveEl: HTMLElement;
  private readonly curMetaEl: HTMLElement;
  private readonly curCodexEl: HTMLElement;
  private readonly curAchEl: HTMLElement;
  private readonly curLbEl: HTMLElement;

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
    ensureSavePanelStyles();
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'save-panel-embed';

    // 1. Current Local Save Overview Strip (6 compact telemetry cells)
    const overview = document.createElement('div');
    overview.className = 'save-overview-strip';
    overview.setAttribute('aria-label', '本地存档概览');

    const makeOvCell = (
      icon: IconName,
      label: string,
      initial: string,
      accentVar: string,
    ): HTMLElement => {
      const cell = document.createElement('div');
      cell.className = 'save-ov-cell';
      cell.style.setProperty('--ov-accent', accentVar);

      const k = document.createElement('span');
      k.className = 'save-ov-k';
      k.append(createIconElement(icon), document.createTextNode(label));

      const v = document.createElement('strong');
      v.className = 'save-ov-v';
      v.textContent = initial;

      cell.append(k, v);
      overview.appendChild(cell);
      return v;
    };

    const totalCodex = getCodexProgress(createEmptyCodexState()).total;
    const totalAch = ACHIEVEMENT_DEFS.length;

    this.curShardsEl = makeOvCell('shard', '潮晶余额', '0', 'var(--shard, #ffd166)');
    this.curWaveEl = makeOvCell('mode_campaign', '最高波次', '第 0 波', 'var(--accent-bright, var(--accent))');
    this.curMetaEl = makeOvCell('starport', '星港强化', '0 / 41', 'var(--text)');
    this.curCodexEl = makeOvCell('codex', '战区图鉴', `0 / ${totalCodex}`, 'var(--accent)');
    this.curAchEl = makeOvCell('medal', '成就勋章', `0 / ${totalAch}`, 'var(--rarity-abyssal, #ffd166)');
    this.curLbEl = makeOvCell('trophy', '荣耀榜', '0 / 50', 'var(--dust, var(--text))');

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
    this.exportCodeMetaEl.textContent = 'PRISM2';
    exportBadgeRow.append(exportBadge, this.exportCodeMetaEl);
    const exportHint = document.createElement('span');
    exportHint.className = 'save-card-hint';
    exportHint.textContent = '含潮晶、星港、图鉴、成就、机体配置与 Top 50 战绩';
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
    this.btnExportFile.setAttribute('data-tip', '导出 .json 文件|适合跨设备或离线归档');
    this.btnExportFile.textContent = '导出 .json';
    exportBtnRow.append(this.btnCopyCode, this.btnSelectCode, this.btnExportFile);

    this.exportTextarea = document.createElement('textarea');
    this.exportTextarea.className = 'save-textarea save-export-textarea';
    this.exportTextarea.readOnly = true;
    this.exportTextarea.rows = 3;
    this.exportTextarea.spellcheck = false;
    this.exportTextarea.setAttribute('aria-label', '只读存档码文本框');

    this.exportStatusEl = document.createElement('div');
    this.exportStatusEl.className = 'save-feedback';
    this.exportStatusEl.setAttribute('role', 'status');

    exportCard.append(exportHead, exportBtnRow, this.exportTextarea, this.exportStatusEl);

    // Import Card
    const importCard = document.createElement('section');
    importCard.className = 'save-card save-card-import';
    importCard.setAttribute('aria-label', '导入存档');

    const importHead = document.createElement('div');
    importHead.className = 'save-card-head';
    const importBadge = document.createElement('span');
    importBadge.className = 'save-card-badge save-badge-import';
    importBadge.textContent = '导入恢复';
    const importHint = document.createElement('span');
    importHint.className = 'save-card-hint';
    importHint.textContent = '兼容 PRISM2 / PRISM1 存档码与导出的 .json 文件';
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
    this.btnPickFile.textContent = '选择文件';
    this.btnReadClip = document.createElement('button');
    this.btnReadClip.type = 'button';
    this.btnReadClip.className = 'ghost-btn save-btn-sm';
    this.btnReadClip.setAttribute(
      'data-tip',
      '读取剪贴板|浏览器拒绝授权时可直接粘贴到下方文本框',
    );
    this.btnReadClip.textContent = '读取剪贴板';
    importTopBtnRow.append(this.btnPickFile, this.btnReadClip);

    this.importTextarea = document.createElement('textarea');
    this.importTextarea.className = 'save-textarea';
    this.importTextarea.rows = 3;
    this.importTextarea.spellcheck = false;
    this.importTextarea.placeholder = '粘贴 PRISM2 / PRISM1 存档码或 .json 原文';
    this.importTextarea.setAttribute('aria-label', '粘贴存档码或 JSON 原文');

    const importActionRow = document.createElement('div');
    importActionRow.className = 'save-btn-row';
    this.btnVerifyImport = document.createElement('button');
    this.btnVerifyImport.type = 'button';
    this.btnVerifyImport.className = 'primary-btn save-btn-sm';
    this.btnVerifyImport.textContent = '校验并预览';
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
    previewWarn.textContent = '确认后将覆写本机全部存档并立即生效。';

    const previewBtnRow = document.createElement('div');
    previewBtnRow.className = 'save-btn-row';
    this.btnConfirmOverwrite = document.createElement('button');
    this.btnConfirmOverwrite.type = 'button';
    this.btnConfirmOverwrite.className = 'save-confirm-btn';
    this.btnConfirmOverwrite.textContent = '确认覆盖存档';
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

    // 3. Inline 2-Step Local Reset Card (clears all 11 registered storage keys)
    const dangerCard = document.createElement('section');
    dangerCard.className = 'save-danger-card';
    dangerCard.setAttribute('aria-label', '重置本地存档');

    const dangerRow = document.createElement('div');
    dangerRow.className = 'save-danger-row';
    const dangerInfo = document.createElement('div');
    dangerInfo.className = 'save-danger-info';
    const dangerTitle = document.createElement('strong');
    dangerTitle.className = 'save-danger-title';
    dangerTitle.append(createIconElement('warning'), document.createTextNode('清空本地存档'));
    const dangerDesc = document.createElement('span');
    dangerDesc.className = 'save-danger-desc';
    dangerDesc.textContent = `彻底清理全部 ${STORAGE_KEY_COUNT} 项本地数据键（含图鉴、成就、机体与荣耀榜）`;
    dangerInfo.append(dangerTitle, dangerDesc);

    this.btnResetOpen = document.createElement('button');
    this.btnResetOpen.type = 'button';
    this.btnResetOpen.className = 'ghost-btn danger-outline save-btn-sm';
    this.btnResetOpen.textContent = '重置存档';
    dangerRow.append(dangerInfo, this.btnResetOpen);

    this.resetConfirmBox = document.createElement('div');
    this.resetConfirmBox.className = 'save-reset-confirm hidden';
    const resetWarn = document.createElement('div');
    resetWarn.className = 'save-preview-warn';
    resetWarn.textContent = '该操作无法撤销，将清除当前浏览器内的全部游戏记录。';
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
      this.setExportStatus('已全选存档码', 'info');
    });

    this.btnCopyCode.addEventListener('click', () => {
      void this.copySaveCode();
    });

    this.btnExportFile.addEventListener('click', () => {
      const env = this.refreshExportSnapshot();
      const filename = downloadSaveFile(env);
      this.setExportStatus(`已导出 ${filename}`, 'ok');
      this.callbacks.onToast?.(`已导出存档文件：${filename}`);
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
        void this.verifyInput(text, `已载入 ${file.name}`);
      };
      reader.onerror = () => {
        this.clearPreview();
        this.setImportFeedback('文件读取失败，请确认文件完整', 'error');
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
      this.setImportFeedback('已取消导入，本地进度未变更', 'info');
    });

    this.btnConfirmOverwrite.addEventListener('click', () => {
      if (!this.pendingEnvelope) return;
      const applied = applyImportedSave(this.pendingEnvelope);
      this.clearPreview();
      this.importTextarea.value = '';
      this.refreshExportSnapshot();
      this.setImportFeedback('存档导入成功，已同步生效', 'ok');
      this.callbacks.onSaveApplied?.(applied);
      this.callbacks.onToast?.('存档已导入并立即生效');
    });

    this.btnResetOpen.addEventListener('click', () => {
      this.resetConfirmBox.classList.toggle('hidden');
      this.setResetFeedback('', 'info');
    });

    this.btnResetCancel.addEventListener('click', () => {
      this.resetConfirmBox.classList.add('hidden');
      this.setResetFeedback('已取消重置', 'info');
    });

    this.btnResetConfirm.addEventListener('click', () => {
      const fresh = resetAllLocalSaveData();
      this.resetConfirmBox.classList.add('hidden');
      this.clearPreview();
      this.importTextarea.value = '';
      this.refreshExportSnapshot();
      this.setResetFeedback(`已清空全部 ${STORAGE_KEY_COUNT} 项本地存档并恢复初始状态`, 'ok');
      if (this.callbacks.onSaveReset) {
        this.callbacks.onSaveReset(fresh);
      } else {
        this.callbacks.onSaveApplied?.(fresh);
      }
      this.callbacks.onToast?.('本地存档已彻底清空并重置');
    });
  }

  private refreshExportSnapshot(): SaveEnvelope {
    const data = readCurrentSaveData();
    const env = buildSaveEnvelope(data);
    this.currentEnvelope = env;
    this.currentEncodedCode = '';

    const s = env.summary;
    const codexProg = getCodexProgress(data.codex ?? createEmptyCodexState());
    const achCount = countUnlockedAchievements(data);

    this.curShardsEl.textContent = formatNumber(s.shards);
    this.curWaveEl.textContent = `第 ${s.bestWave} 波`;
    this.curMetaEl.textContent = `${s.metaLevelsCurrent} / ${s.metaLevelsMax}`;
    this.curCodexEl.textContent = `${codexProg.discovered} / ${codexProg.total}`;
    this.curAchEl.textContent = `${achCount} / ${ACHIEVEMENT_DEFS.length}`;
    this.curLbEl.textContent = `${s.leaderboardCount} / 50`;

    const seq = ++this.exportSeq;
    void encodeSaveCode(env).then((code) => {
      if (seq !== this.exportSeq) return;
      this.currentEncodedCode = code;
      this.exportTextarea.value = code;
      const tag = code.startsWith('PRISM2:') ? 'PRISM2' : 'PRISM1';
      this.exportCodeMetaEl.textContent = `${tag} / ${formatNumber(code.length)} 字符`;
    });
    return env;
  }

  private async copySaveCode(): Promise<void> {
    const env = this.currentEnvelope ?? this.refreshExportSnapshot();
    const code = this.currentEncodedCode || (await encodeSaveCode(env));
    this.currentEncodedCode = code;
    this.exportTextarea.value = code;
    const tag = code.startsWith('PRISM2:') ? 'PRISM2' : 'PRISM1';
    this.exportCodeMetaEl.textContent = `${tag} / ${formatNumber(code.length)} 字符`;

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
      this.setExportStatus(`已复制 ${tag} 存档码（${formatNumber(code.length)} 字符）`, 'ok');
      this.callbacks.onToast?.(`存档码已复制（${formatNumber(code.length)} 字符）`);
    } else {
      this.exportTextarea.focus();
      this.exportTextarea.select();
      this.setExportStatus('剪贴板受限，已自动全选文本框内容', 'info');
    }
  }

  private async readFromClipboard(): Promise<void> {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      this.setImportFeedback('当前环境不支持自动读取剪贴板，请手动粘贴', 'info');
      this.importTextarea.focus();
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        this.setImportFeedback('剪贴板为空', 'info');
        return;
      }
      this.importTextarea.value = text;
      await this.verifyInput(text, '已读取剪贴板');
    } catch {
      this.setImportFeedback('未获得剪贴板读取权限，请直接粘贴', 'info');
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
    const curData = readCurrentSaveData();
    const curSummary = computeSaveSummary(curData);
    const incData = result.envelope.data;
    const incSummary = result.envelope.summary;

    const curCodex = getCodexProgress(curData.codex ?? createEmptyCodexState());
    const incCodex = getCodexProgress(incData.codex ?? createEmptyCodexState());
    const curAch = countUnlockedAchievements(curData);
    const incAch = countUnlockedAchievements(incData);

    const sourceLabel =
      result.source === 'json'
        ? 'JSON'
        : result.codeVersion === 2
          ? 'PRISM2'
          : 'PRISM1';

    this.previewMetaEl.textContent =
      `校验通过 [${sourceLabel}]  CRC:${result.envelope.checksum}  ${formatExportedTimestamp(result.envelope.exportedAt)}`;

    this.previewCompareEl.textContent = '';

    const headRow = document.createElement('div');
    headRow.className = 'save-cmp-head';
    for (const label of ['项目', '当前本地', '待导入']) {
      const cell = document.createElement('span');
      cell.textContent = label;
      headRow.appendChild(cell);
    }
    this.previewCompareEl.appendChild(headRow);

    const rows: readonly [string, string, string][] = [
      ['潮晶余额', formatNumber(curSummary.shards), formatNumber(incSummary.shards)],
      ['最高波次', `第 ${curSummary.bestWave} 波`, `第 ${incSummary.bestWave} 波`],
      [
        '星港强化',
        `${curSummary.metaLevelsCurrent} / ${curSummary.metaLevelsMax}`,
        `${incSummary.metaLevelsCurrent} / ${incSummary.metaLevelsMax}`,
      ],
      [
        '战区图鉴',
        `${curCodex.discovered} / ${curCodex.total}`,
        `${incCodex.discovered} / ${incCodex.total}`,
      ],
      [
        '成就勋章',
        `${curAch} / ${ACHIEVEMENT_DEFS.length}`,
        `${incAch} / ${ACHIEVEMENT_DEFS.length}`,
      ],
      ['荣耀榜', `${curSummary.leaderboardCount} 条`, `${incSummary.leaderboardCount} 条`],
    ];

    for (const [label, curVal, incVal] of rows) {
      const row = document.createElement('div');
      row.className = 'save-cmp-row';
      const k = document.createElement('span');
      k.textContent = label;
      const curEl = document.createElement('span');
      curEl.textContent = curVal;
      const incEl = document.createElement('strong');
      incEl.textContent = incVal;
      row.append(k, curEl, incEl);
      this.previewCompareEl.appendChild(row);
    }

    this.previewBox.classList.remove('hidden');
    this.setImportFeedback(
      prefixNote ? `${prefixNote}，完整性校验通过` : '完整性校验通过，核对无误后点击覆盖',
      'ok',
    );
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
