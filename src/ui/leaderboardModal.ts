import { UPGRADE_MAP, UpgradeId } from '../config/upgrades.ts';
import {
  formatRunDateTime,
  getLeaderboardRank,
  LeaderboardRunEntry,
  LeaderboardSortKey,
  loadLeaderboard,
  sortLeaderboardEntries,
} from '../storage/leaderboard.ts';
import { formatNumber, formatTime } from './hud.ts';

interface SortTabDef {
  readonly key: LeaderboardSortKey;
  readonly label: string;
}

const SORT_TABS: readonly SortTabDef[] = [
  { key: 'wave', label: '按最高波次' },
  { key: 'kills', label: '按击破数' },
  { key: 'time', label: '按战斗时长' },
  { key: 'recent', label: '最新记录' },
];

interface ResolvedBuildItem {
  id: UpgradeId;
  name: string;
  shortName: string;
  glyph: string;
  level: number;
  accentColor: string;
  infinite: boolean;
  tag: string;
}

function resolveSortedBuild(build: Record<string, number>): ResolvedBuildItem[] {
  const list: ResolvedBuildItem[] = [];
  for (const [rawId, lv] of Object.entries(build)) {
    if (!Number.isFinite(lv) || lv <= 0) continue;
    const def = UPGRADE_MAP[rawId as UpgradeId];
    if (!def) continue;
    list.push({
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      glyph: def.glyph,
      level: Math.floor(lv),
      accentColor: def.accentColor,
      infinite: Boolean(def.infinite),
      tag: def.tag,
    });
  }
  list.sort((a, b) => {
    if (a.infinite !== b.infinite) return a.infinite ? -1 : 1;
    if (b.level !== a.level) return b.level - a.level;
    return a.name.localeCompare(b.name, 'zh-CN');
  });
  return list;
}

export class LeaderboardModalController {
  private readonly overlay: HTMLElement;
  private readonly sortTabsEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly detailEl: HTMLElement;

  private sortKey: LeaderboardSortKey = 'wave';
  private entries: LeaderboardRunEntry[] = [];
  private selectedId: string | null = null;
  private onExportPoster: ((entry: LeaderboardRunEntry, rank: number | null) => void) | null = null;

  constructor() {
    this.overlay = document.getElementById('leaderboard-overlay')!;
    this.sortTabsEl = document.getElementById('lb-sort-tabs')!;
    this.listEl = document.getElementById('lb-list')!;
    this.countEl = document.getElementById('lb-count-badge')!;
    this.detailEl = document.getElementById('lb-detail')!;
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  open(
    onExportPoster: (entry: LeaderboardRunEntry, rank: number | null) => void,
    focusEntryId?: string | null,
  ): void {
    this.onExportPoster = onExportPoster;
    this.entries = loadLeaderboard();
    if (focusEntryId) {
      this.selectedId = focusEntryId;
    }
    this.render();
    this.overlay.classList.remove('hidden');
  }

  close(): void {
    this.overlay.classList.add('hidden');
  }

  private render(): void {
    const sorted = sortLeaderboardEntries(this.entries, this.sortKey);
    this.countEl.textContent = `${sorted.length} / 50 条战绩`;

    if (sorted.length > 0 && (!this.selectedId || !sorted.some((e) => e.id === this.selectedId))) {
      this.selectedId = sorted[0].id;
    }

    this.renderSortTabs();
    this.renderList(sorted);
    const selected = sorted.find((e) => e.id === this.selectedId) ?? sorted[0] ?? null;
    this.renderDetail(selected);
  }

  private renderSortTabs(): void {
    this.sortTabsEl.textContent = '';
    for (const tab of SORT_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lb-sort-tab${this.sortKey === tab.key ? ' active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        if (this.sortKey === tab.key) return;
        this.sortKey = tab.key;
        this.render();
      });
      this.sortTabsEl.appendChild(btn);
    }
  }

  private renderList(sorted: LeaderboardRunEntry[]): void {
    this.listEl.textContent = '';

    if (sorted.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lb-empty';
      empty.innerHTML = `
        <div class="lb-empty-glyph">◈</div>
        <div class="lb-empty-title">暂无战绩记录</div>
        <div class="lb-empty-sub">完成一局突围或暂停保存返回首页后，个人最佳战绩与完整构筑将自动收录于此。</div>
      `;
      this.listEl.appendChild(empty);
      return;
    }

    sorted.forEach((entry, idx) => {
      const rank = idx + 1;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `lb-row${entry.id === this.selectedId ? ' selected' : ''}${
        rank <= 3 ? ` rank-${rank}` : ''
      }`;

      const rankBadge = document.createElement('span');
      rankBadge.className = 'lb-rank-badge';
      rankBadge.textContent = rank === 1 ? '★ 1' : rank === 2 ? '✦ 2' : rank === 3 ? '❖ 3' : `#${rank}`;

      const main = document.createElement('div');
      main.className = 'lb-row-main';

      const topLine = document.createElement('div');
      topLine.className = 'lb-row-top';

      const waveText = document.createElement('span');
      waveText.className = 'lb-row-wave';
      waveText.textContent = `第 ${entry.wave} 波`;

      topLine.appendChild(waveText);

      if (entry.won) {
        const badge = document.createElement('span');
        badge.className = 'lb-mini-badge lb-mini-won';
        badge.textContent = entry.endless ? '无尽突破' : '圣渊破晓';
        topLine.appendChild(badge);
      }

      const dateEl = document.createElement('span');
      dateEl.className = 'lb-row-date';
      dateEl.textContent = formatRunDateTime(entry.timestamp);
      topLine.appendChild(dateEl);

      const metaLine = document.createElement('div');
      metaLine.className = 'lb-row-meta';
      metaLine.textContent = `击破 ${formatNumber(entry.kills)} · 时长 ${formatTime(entry.timeSec)} · 首领 ${entry.bossesDefeated} · LV ${entry.level}`;

      const builds = resolveSortedBuild(entry.build).slice(0, 3);
      const chipsWrap = document.createElement('div');
      chipsWrap.className = 'lb-row-chips';
      for (const b of builds) {
        const chip = document.createElement('span');
        chip.className = `lb-mini-chip${b.infinite ? ' lb-chip-inf' : ''}`;
        chip.style.setProperty('--chip-c', b.accentColor);
        chip.textContent = `${b.glyph} ${b.shortName} ${b.level}`;
        chipsWrap.appendChild(chip);
      }

      main.append(topLine, metaLine, chipsWrap);
      row.append(rankBadge, main);
      row.addEventListener('click', () => {
        this.selectedId = entry.id;
        this.render();
      });
      this.listEl.appendChild(row);
    });
  }

  private renderDetail(entry: LeaderboardRunEntry | null): void {
    this.detailEl.textContent = '';

    if (!entry) {
      const placeholder = document.createElement('div');
      placeholder.className = 'lb-detail-empty';
      placeholder.textContent = '选择左侧任意战绩查看该局完整构筑复盘与战舰面板。';
      this.detailEl.appendChild(placeholder);
      return;
    }

    const overallRank = getLeaderboardRank(this.entries, entry.id);
    const maxMult = Math.max(1, 1 + Math.floor(entry.maxChain / 12));
    const sortedBuilds = resolveSortedBuild(entry.build);

    // Header
    const header = document.createElement('div');
    header.className = 'lb-detail-header';

    const titleGroup = document.createElement('div');
    const eyebrow = document.createElement('div');
    eyebrow.className = 'lb-detail-eyebrow';
    eyebrow.textContent = `该局构筑复盘 · ${overallRank ? `荣耀榜 #${overallRank}` : '个人记录'}`;

    const heading = document.createElement('h3');
    heading.className = 'lb-detail-title';
    heading.textContent = `第 ${entry.wave} 波 · ${entry.won ? (entry.endless ? '无尽突破' : '圣渊破晓') : '突围纪录'}`;

    const sub = document.createElement('div');
    sub.className = 'lb-detail-sub';
    sub.textContent = `${formatRunDateTime(entry.timestamp)} · 主题「${entry.themeName}」· LV ${entry.level}`;

    titleGroup.append(eyebrow, heading, sub);

    const posterBtn = document.createElement('button');
    posterBtn.type = 'button';
    posterBtn.className = 'primary-btn lb-poster-btn';
    posterBtn.textContent = '生成分享海报 PNG';
    posterBtn.setAttribute('data-tip', '导出 1200×680 霓虹高清战报分享图');
    posterBtn.addEventListener('click', () => {
      this.onExportPoster?.(entry, overallRank);
    });

    header.append(titleGroup, posterBtn);

    // 4 Core Metrics
    const kpiGrid = document.createElement('div');
    kpiGrid.className = 'lb-kpi-grid';
    const kpis = [
      { k: '抵达波次', v: `第 ${entry.wave} 波` },
      { k: '战斗时长', v: formatTime(entry.timeSec) },
      { k: '击破敌潮', v: formatNumber(entry.kills) },
      { k: '首领 / 最高连锁', v: `${entry.bossesDefeated} 位 · x${maxMult}` },
    ];
    for (const item of kpis) {
      const box = document.createElement('div');
      box.className = 'lb-kpi-box';
      const k = document.createElement('span');
      k.className = 'lb-kpi-k';
      k.textContent = item.k;
      const v = document.createElement('strong');
      v.className = 'lb-kpi-v';
      v.textContent = item.v;
      box.append(k, v);
      kpiGrid.appendChild(box);
    }

    // Final Telemetry Strip
    const telemetry = document.createElement('div');
    telemetry.className = 'lb-telemetry-strip';
    const fs = entry.finalStats;
    const stats = [
      { k: '单发火力', v: String(Math.round(fs.damage)) },
      { k: '主炮射速', v: `${fs.fireRate.toFixed(1)}/s` },
      { k: '暴击率', v: `${Math.round(fs.critPct)}%` },
      { k: '巡航移速', v: String(Math.round(fs.speed)) },
      { k: '生命上限', v: String(Math.round(fs.maxHp)) },
    ];
    for (const st of stats) {
      const cell = document.createElement('div');
      cell.className = 'lb-tel-cell';
      const sk = document.createElement('span');
      sk.textContent = st.k;
      const sv = document.createElement('strong');
      sv.textContent = st.v;
      cell.append(sk, sv);
      telemetry.appendChild(cell);
    }

    // Full Build Wall
    const wallHeader = document.createElement('div');
    wallHeader.className = 'lb-wall-header';
    const wallTitle = document.createElement('span');
    wallTitle.textContent = `全部已选构筑 (${sortedBuilds.length} 项)`;
    const totalLv = sortedBuilds.reduce((acc, b) => acc + b.level, 0);
    const wallTotal = document.createElement('span');
    wallTotal.className = 'lb-wall-total';
    wallTotal.textContent = `总强化等级 ${totalLv}`;
    wallHeader.append(wallTitle, wallTotal);

    const wall = document.createElement('div');
    wall.className = 'lb-build-wall';
    if (sortedBuilds.length === 0) {
      const noBuild = document.createElement('div');
      noBuild.className = 'lb-no-build';
      noBuild.textContent = '本局未选择构筑升级（初始舰体直面潮汐）。';
      wall.appendChild(noBuild);
    } else {
      for (const item of sortedBuilds) {
        const pill = document.createElement('div');
        pill.className = `lb-build-badge${item.infinite ? ' lb-build-infinite' : ''}`;
        pill.style.setProperty('--badge-c', item.accentColor);

        const glyph = document.createElement('span');
        glyph.className = 'lb-build-glyph';
        glyph.textContent = item.glyph;

        const info = document.createElement('div');
        info.className = 'lb-build-info';
        const nm = document.createElement('span');
        nm.className = 'lb-build-name';
        nm.textContent = item.name;
        const tg = document.createElement('span');
        tg.className = 'lb-build-tag';
        tg.textContent = item.tag;
        info.append(nm, tg);

        const lv = document.createElement('span');
        lv.className = 'lb-build-lv';
        lv.textContent = `LV ${item.level}`;

        pill.append(glyph, info, lv);
        wall.appendChild(pill);
      }
    }

    this.detailEl.append(header, kpiGrid, telemetry, wallHeader, wall);
  }
}
