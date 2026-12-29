import { getHullDef } from '../config/challenges.ts';
import {
  formatMissionProgress,
  getMissionDef,
  type MissionId,
  STARPORT_MISSIONS,
} from '../config/missions.ts';
import {
  countClaimableMissions,
  type MissionSlotState,
  type MissionStoreState,
} from '../storage/missions.ts';
import { createIconElement, type IconName } from './icons.ts';

export type GuideTabId = 'missions' | 'howToGet' | 'fieldObjects';

export interface GuideModalCallbacks {
  readonly onClaimMission: (id: MissionId) => void;
  readonly onOpenLoadout?: () => void;
  readonly onClose?: () => void;
}

const STYLE_ELEMENT_ID = 'ps-guide-modal-styles';
const SVG_NS = 'http://www.w3.org/2000/svg';

function formatInt(n: number): string {
  return Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)).toLocaleString('en-US');
}

/* ==================== Static Plain-Language System Guide Data (9 Systems) ==================== */

interface SystemGuideCardDef {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly badge: string;
  readonly tone: 'shard' | 'dust' | 'relic' | 'curse' | 'accent' | 'rare';
  readonly whereToGet: string;
  readonly howToUse: string;
}

const SYSTEM_GUIDE_CARDS: readonly SystemGuideCardDef[] = [
  {
    id: 'sys_shards',
    icon: 'shard',
    title: '潮晶（局外永久货币）',
    badge: '永久保留',
    tone: 'shard',
    whereToGet: '每局结算 + 完成【星港悬赏】+ 成就勋章 + 图鉴收集里程碑 + 击爆战场虚空裂隙/秘宝巨晶',
    howToUse: '主界面【星港科技树】永久强化全属性，或在【出击配置】提前解锁全部 11 架差异化战舰',
  },
  {
    id: 'sys_dust',
    icon: 'dust',
    title: '星尘碎屑（局内商店货币）',
    badge: '仅本局有效',
    tone: 'dust',
    whereToGet: '击破精英敌机、占领共振信标、开空投补给舱、摧毁虚空裂隙，或在升级选卡点「跳过换碎屑」',
    howToUse: '仅用于击败每 3 波首领后开启的【星界补给站 & 棱镜熔炉】买奇物、回血、升星与定向融合',
  },
  {
    id: 'sys_relics',
    icon: 'relic',
    title: '棱镜奇物（28 件机制神器）',
    badge: '28 件被动',
    tone: 'relic',
    whereToGet: '击败每 3 波首领必掉 3 选 1；补给站「奇物专柜」花星尘碎屑购买；或选「精英猎场」航道清波奖励',
    howToUse: '入手后整局自动生效无需按键，可叠加改写擦弹、暴击、护盾、连击与经济规则',
  },
  {
    id: 'sys_curses',
    icon: 'curse',
    title: '禁忌契约（8 项高风险交易）',
    badge: '高险高报',
    tone: 'curse',
    whereToGet: '首领后补给站【禁忌祭坛】，或波间走「神秘黑匣子信号」航道进入深空奇遇主动签署',
    howToUse: '立刻获得巨额输出/经济爆发并承担负面代价；后期扛不住时可在【棱镜熔炉】花碎屑净化解除',
  },
  {
    id: 'sys_evolutions',
    icon: 'firepower',
    title: '主炮分支进化（9 选 3 质变）',
    badge: 'LV 5 & 10',
    tone: 'accent',
    whereToGet: '单局角色升至 LV 5 与 LV 10 时自动弹出 3 选 1 进化窗口（每局最多选 2 项）',
    howToUse: '永久改造本局主炮弹道形态（裂束、追踪、跳弹、处决、微黑洞等），不占用常规协议槽位',
  },
  {
    id: 'sys_routes',
    icon: 'mode_campaign',
    title: '星域分岔航道 & 18 个奇遇',
    badge: '每波 2 选 1',
    tone: 'rare',
    whereToGet: '每清完常规波次自动弹出 2 选 1 下波航道（嫌节奏中断可在选路界面勾选自动巡航）',
    howToUse: '选「星际黑市」直进补给站，选「黑匣子信号」触发深空奇遇，选「精英猎场」搏奇物与碎屑',
  },
  {
    id: 'sys_polarity',
    icon: 'overdrive',
    title: '双极分光相位（Q / 中键）',
    badge: '按 Q 切换',
    tone: 'accent',
    whereToGet: '所有战舰开局自带，随时按 Q 或鼠标中键在「阳极·炽金」↔「阴极·冰青」之间瞬间切相',
    howToUse: '撞上同色发光极性弹幕免费吃弹（免伤 + 充能 + 自动射出追踪反击光矛），异色打极性怪 +35% 破盾',
  },
  {
    id: 'sys_synergy',
    icon: 'fusion',
    title: '7 大流派羁绊 & 16 套双技融合',
    badge: '2/4/6 阶质变',
    tone: 'shard',
    whereToGet: '升级时凑齐同流派 2/4/6 阶自动激活羁绊；将配方内两项基础技升满（或进熔炉定向合成）出融合技',
    howToUse: '羁绊提供全构筑质变特效，双技融合不占额外栏位，是突破第 12~15 波与高难协议的终局主力',
  },
  {
    id: 'sys_mastery',
    icon: 'loadout',
    title: '战舰专精 Lv.1~10 & 每日试飞',
    badge: '11 架战舰',
    tone: 'rare',
    whereToGet: '驾驶任意战舰打局即涨该舰专精经验；【出击配置】每天免费轮换开放 1 架未解锁高阶战舰试飞',
    howToUse: '专精永久解锁伤害加成、初始相位盾、过载时长、初始碎屑与宗师徽记；今日试飞战舰零花费直接出击',
  },
];

/* ==================== Static Battlefield Object Recognition Data (8 Objects) ==================== */

type FieldObjectId =
  | 'medkit'
  | 'starGem'
  | 'beacon'
  | 'slipstream'
  | 'dropPod'
  | 'prismPillar'
  | 'voidRift'
  | 'polarityBullet';

interface FieldObjectCardDef {
  readonly id: FieldObjectId;
  readonly name: string;
  readonly lookTag: string;
  readonly actionBadge: string;
  readonly accentColor: string;
  readonly appearance: string;
  readonly actionText: string;
}

const FIELD_OBJECT_CARDS: readonly FieldObjectCardDef[] = [
  {
    id: 'medkit',
    name: '维修核（医疗十字 +HP）',
    lookTag: '翡翠绿十字',
    actionBadge: '去捡 · 立刻回血',
    accentColor: '#34d399',
    appearance: '翡翠绿色发光菱框 + 中心醒目医疗十字',
    actionText: '直接飞过去靠近即可吸附，立刻回复战舰生命值，残血时优先找它续命',
  },
  {
    id: 'starGem',
    name: '经验星粒 & 星尘碎屑',
    lookTag: '暖金 / 亮青星粒',
    actionBadge: '去捡 · 升级 + 商站钱',
    accentColor: '#fbbf24',
    appearance: '击杀敌群后掉落的发光星粒（精英掉落更大、附带星尘碎屑）',
    actionText: '绕圈顺手吸干净，升级挑协议与主炮进化，同时攒碎屑留给首领后补给站',
  },
  {
    id: 'beacon',
    name: '共振信标',
    lookTag: '青绿双环大圈',
    actionBadge: '站进去 4 秒 · 清屏爆碎屑',
    accentColor: '#36f2b4',
    appearance: '战场地面亮起青绿色双层同心大环与中心信标塔',
    actionText: '驶入圈内稳住约 4 秒读满进度条，占领成功瞬间清空全场敌弹并爆大量星尘碎屑',
  },
  {
    id: 'slipstream',
    name: '超导加速环',
    lookTag: '亮青箭簇光门',
    actionBadge: '飞过去穿过 · 刷冲刺 + 狂暴',
    accentColor: '#22d3ee',
    appearance: '带有亮青色前进箭簇的环形超导光门',
    actionText: '直接飞穿过光环，立刻重置冲刺冷却并获得 3 秒移速与射速狂暴加成',
  },
  {
    id: 'dropPod',
    name: '空投补给舱',
    lookTag: '金色光柱落点',
    actionBadge: '靠近或打爆 · 爆血包 + 碎屑',
    accentColor: '#ffd166',
    appearance: '从天而降的竖直金色光柱与六棱战术补给舱',
    actionText: '飞近解封或直接开火打爆，炸出医疗维修核与丰厚星尘碎屑',
  },
  {
    id: 'prismPillar',
    name: '折光棱柱',
    lookTag: '天蓝晶体柱',
    actionBadge: '朝它开火 · 挡敌弹 + 1 变 3',
    accentColor: '#38bdf8',
    appearance: '立在战场中段的天蓝色多面透明晶柱',
    actionText: '卡在它后方挡掉敌方直线弹幕，朝晶柱开火可把主炮折射分裂成 3 束增伤光弹',
  },
  {
    id: 'voidRift',
    name: '虚空裂隙',
    lookTag: '红紫旋转漩涡',
    actionBadge: '优先集火打爆 · 断怪爆潮晶',
    accentColor: '#c084fc',
    appearance: '场边撕裂空间的红紫色旋转漩涡与警示环',
    actionText: '它会源源不断刷怪并喷射弹环，第一时间转火打爆既止损又直接爆局外潮晶',
  },
  {
    id: 'polarityBullet',
    name: '极性弹幕（阳金 / 阴青）',
    lookTag: '炽金 / 冰青双圈弹',
    actionBadge: '按 Q 切同色去吃 · 免伤反击',
    accentColor: '#ffbe3b',
    appearance: '外围套着双层极性光环的炽金色（阳极）或冰青色（阴极）发光敌弹',
    actionText: '按 Q 或鼠标中键切到与子弹相同颜色直接撞上去吃，免伤充能并自动发射追踪反击光矛',
  },
];

function buildFieldObjectSvg(id: FieldObjectId): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('width', '48');
  svg.setAttribute('height', '48');
  svg.setAttribute('class', 'gd-obj-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const mk = (tag: string, attrs: Record<string, string>): SVGElement => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  // Backing dark optical bay
  svg.appendChild(
    mk('polygon', {
      points: '7,2 41,2 46,7 46,41 41,46 7,46 2,41 2,7',
      fill: 'rgba(4, 11, 18, 0.9)',
      stroke: 'rgba(255,255,255,0.12)',
      'stroke-width': '1',
    }),
  );

  switch (id) {
    case 'medkit': {
      svg.appendChild(
        mk('polygon', {
          points: '24,6 42,24 24,42 6,24',
          fill: 'rgba(52, 211, 153, 0.2)',
          stroke: '#34d399',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '21,14 27,14 27,21 34,21 34,27 27,27 27,34 21,34 21,27 14,27 14,21 21,21',
          fill: '#ecfdf5',
          stroke: '#10b981',
          'stroke-width': '1',
        }),
      );
      break;
    }
    case 'starGem': {
      svg.appendChild(
        mk('polygon', {
          points: '24,7 31,20 24,33 17,20',
          fill: 'rgba(251, 191, 36, 0.3)',
          stroke: '#fbbf24',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,14 27.5,20 24,26 20.5,20',
          fill: '#fef3c7',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '13,25 17,31 13,37 9,31',
          fill: 'rgba(56, 232, 255, 0.35)',
          stroke: '#38e8ff',
          'stroke-width': '1.6',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '35,24 39,30 35,36 31,30',
          fill: 'rgba(251, 191, 36, 0.45)',
          stroke: '#ffd166',
          'stroke-width': '1.6',
        }),
      );
      break;
    }
    case 'beacon': {
      svg.appendChild(
        mk('circle', {
          cx: '24',
          cy: '24',
          r: '17',
          fill: 'rgba(54, 242, 180, 0.12)',
          stroke: '#36f2b4',
          'stroke-width': '2',
          'stroke-dasharray': '7 3',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '24',
          cy: '24',
          r: '11',
          fill: 'none',
          stroke: '#6ee7b7',
          'stroke-width': '1.6',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,17 30,24 24,31 18,24',
          fill: '#36f2b4',
          stroke: '#ecfdf5',
          'stroke-width': '1.2',
        }),
      );
      break;
    }
    case 'slipstream': {
      svg.appendChild(
        mk('circle', {
          cx: '24',
          cy: '24',
          r: '16.5',
          fill: 'rgba(34, 211, 238, 0.14)',
          stroke: '#22d3ee',
          'stroke-width': '2',
        }),
      );
      for (const ox of [-6, 1, 8]) {
        svg.appendChild(
          mk('polyline', {
            points: `${18 + ox},15 ${25 + ox},24 ${18 + ox},33`,
            fill: 'none',
            stroke: ox === 8 ? '#e0f2fe' : '#38bdf8',
            'stroke-width': '2.4',
            'stroke-linecap': 'square',
          }),
        );
      }
      break;
    }
    case 'dropPod': {
      svg.appendChild(
        mk('rect', {
          x: '19',
          y: '4',
          width: '10',
          height: '40',
          fill: 'rgba(255, 209, 102, 0.18)',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '24',
          y1: '4',
          x2: '24',
          y2: '16',
          stroke: '#fde68a',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,14 35,20 35,32 24,38 13,32 13,20',
          fill: 'rgba(255, 209, 102, 0.25)',
          stroke: '#ffd166',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,20 29,26 24,32 19,26',
          fill: '#fffbeb',
        }),
      );
      break;
    }
    case 'prismPillar': {
      svg.appendChild(
        mk('line', {
          x1: '4',
          y1: '24',
          x2: '18',
          y2: '24',
          stroke: '#e0f2fe',
          'stroke-width': '2.2',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '29',
          y1: '21',
          x2: '44',
          y2: '12',
          stroke: '#38bdf8',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '30',
          y1: '24',
          x2: '44',
          y2: '24',
          stroke: '#7dd3fc',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('line', {
          x1: '29',
          y1: '27',
          x2: '44',
          y2: '36',
          stroke: '#38bdf8',
          'stroke-width': '2',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,9 32,24 24,39 16,24',
          fill: 'rgba(56, 189, 248, 0.34)',
          stroke: '#7dd3fc',
          'stroke-width': '2',
        }),
      );
      break;
    }
    case 'voidRift': {
      svg.appendChild(
        mk('circle', {
          cx: '24',
          cy: '24',
          r: '16.5',
          fill: 'rgba(168, 85, 247, 0.16)',
          stroke: '#f43f5e',
          'stroke-width': '1.8',
          'stroke-dasharray': '5 3',
        }),
      );
      svg.appendChild(
        mk('polygon', {
          points: '24,8 29,19 40,24 29,29 24,40 19,29 8,24 19,19',
          fill: 'rgba(192, 132, 252, 0.3)',
          stroke: '#c084fc',
          'stroke-width': '1.8',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '24',
          cy: '24',
          r: '5',
          fill: '#1e0b2e',
          stroke: '#fb7185',
          'stroke-width': '1.8',
        }),
      );
      break;
    }
    case 'polarityBullet': {
      // Anode gold orb (left-top)
      svg.appendChild(
        mk('circle', {
          cx: '16',
          cy: '17',
          r: '9.5',
          fill: 'rgba(255, 190, 59, 0.16)',
          stroke: '#ffbe3b',
          'stroke-width': '1.8',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '16',
          cy: '17',
          r: '5',
          fill: '#ffe28a',
          stroke: '#ff9f1a',
          'stroke-width': '1.4',
        }),
      );
      // Cathode cyan orb (right-bottom)
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '31',
          r: '9.5',
          fill: 'rgba(46, 232, 255, 0.16)',
          stroke: '#2ee8ff',
          'stroke-width': '1.8',
        }),
      );
      svg.appendChild(
        mk('circle', {
          cx: '32',
          cy: '31',
          r: '5',
          fill: '#bff9ff',
          stroke: '#0ea5e9',
          'stroke-width': '1.4',
        }),
      );
      // Diagonal phase divider
      svg.appendChild(
        mk('line', {
          x1: '10',
          y1: '38',
          x2: '38',
          y2: '10',
          stroke: 'rgba(255,255,255,0.34)',
          'stroke-width': '1.2',
          'stroke-dasharray': '3 2.5',
        }),
      );
      break;
    }
  }

  return svg;
}

const GUIDE_MODAL_STYLES = `
.overlay-modal.gd-overlay {
  position: fixed;
  inset: 0;
  z-index: 32;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(16px + var(--safe-top, 0px)) calc(16px + var(--safe-right, 0px))
    calc(16px + var(--safe-bottom, 0px)) calc(16px + var(--safe-left, 0px));
  background: rgba(2, 5, 10, 0.86);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  font-family: inherit;
  color: var(--text);
}

.overlay-modal.gd-overlay.hidden {
  display: none !important;
}

.gd-frame {
  width: min(1080px, 100%);
  max-height: min(760px, calc(100dvh - 32px));
  display: flex;
  flex-direction: column;
  padding: 1px;
  background: var(--border);
  clip-path: polygon(
    18px 0,
    100% 0,
    100% calc(100% - 18px),
    calc(100% - 18px) 100%,
    0 100%,
    0 18px
  );
  animation: gd-enter 0.16s cubic-bezier(0.2, 0.9, 0.28, 1);
}

@keyframes gd-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.988);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.gd-panel {
  position: relative;
  flex: 1;
  min-height: 0;
  max-height: min(758px, calc(100dvh - 34px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface, rgba(6, 20, 26, 0.96));
  clip-path: polygon(
    17px 0,
    100% 0,
    100% calc(100% - 17px),
    calc(100% - 17px) 100%,
    0 100%,
    0 17px
  );
}

.gd-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--accent-bright, var(--accent)) 0%,
    var(--shard, var(--accent)) 44%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 2;
}

/* ==================== Header ==================== */
.gd-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 22px 11px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.14));
  background: var(--surface-sunk, rgba(3, 11, 16, 0.95));
  flex-wrap: wrap;
}

.gd-brand {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.gd-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--accent);
  text-transform: uppercase;
}

.gd-eyebrow svg {
  width: 14px;
  height: 14px;
  color: var(--accent-bright, var(--accent));
}

.gd-title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.gd-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
  line-height: 1.2;
}

.gd-subtitle {
  font-size: 12px;
  color: var(--muted);
}

.gd-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.gd-wallet-box {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard, var(--accent-2)) 46%, var(--hairline));
  border-left: 2px solid var(--shard, var(--accent-2));
  background: var(--surface-elevated);
}

.gd-wallet-box svg {
  width: 15px;
  height: 15px;
  color: var(--shard, var(--accent-2));
}

.gd-wallet-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  font-weight: 800;
  color: var(--shard, var(--text));
  line-height: 1;
}

.gd-wallet-unit {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.gd-close-btn {
  appearance: none;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.gd-close-btn svg {
  width: 15px;
  height: 15px;
}

.gd-close-btn:hover,
.gd-close-btn:focus-visible {
  outline: none;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-bright, var(--accent));
}

/* ==================== 3-Tab Navigation Bar ==================== */
.gd-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--hairline);
  background: var(--surface, rgba(6, 20, 26, 0.96));
}

.gd-tab-btn {
  appearance: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 9px 12px;
  border: none;
  border-right: 1px solid var(--hairline);
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.gd-tab-btn:last-child {
  border-right: none;
}

.gd-tab-btn svg {
  width: 15px;
  height: 15px;
}

.gd-tab-en {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  opacity: 0.65;
}

.gd-tab-pill {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted);
}

.gd-tab-pill.claimable {
  border-color: var(--shard);
  background: var(--shard);
  color: var(--ink-on-accent, #041016);
}

.gd-tab-btn:hover {
  background: var(--surface-elevated);
  color: var(--text);
}

.gd-tab-btn.active {
  background: var(--surface-elevated);
  color: var(--text);
}

.gd-tab-btn.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent-bright, var(--accent));
}

.gd-tab-btn.active .gd-tab-pill:not(.claimable) {
  border-color: var(--accent);
  color: var(--accent-bright, var(--accent));
}

/* ==================== Scrollable Body ==================== */
.gd-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 14px 22px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.gd-body::-webkit-scrollbar {
  width: 6px;
}

.gd-body::-webkit-scrollbar-thumb {
  background: var(--border);
}

/* ==================== Tab 1: Starport Missions ==================== */
.gd-msn-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--shard, var(--accent));
  background: var(--surface-sunk);
}

.gd-msn-kpis {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.gd-msn-kpi {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.gd-msn-kpi strong {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 15px;
  font-weight: 900;
  color: var(--text);
}

.gd-msn-kpi.is-shard strong {
  color: var(--shard, var(--accent-2));
}

.gd-msn-kpi.is-accent strong {
  color: var(--accent-bright, var(--accent));
}

.gd-msn-note {
  font-size: 11.5px;
  color: var(--muted);
}

.gd-msn-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gd-msn-card {
  --msn-c: var(--accent);
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 13px 15px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--msn-c);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%);
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

html[data-theme='umbra'] .gd-msn-card {
  --msn-c: var(--shard, #f5c451);
}

.gd-msn-card.ready {
  border-color: color-mix(in srgb, var(--shard) 72%, var(--hairline));
  border-left: 4px solid var(--shard);
  background: color-mix(in srgb, var(--shard) 11%, var(--surface-elevated));
}

.gd-msn-emblem {
  width: 54px;
  height: 54px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--msn-c) 45%, var(--hairline));
  background: var(--surface-sunk);
  color: var(--msn-c);
}

.gd-msn-glyph {
  font-size: 20px;
  line-height: 1;
}

.gd-msn-code {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.gd-msn-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.gd-msn-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.gd-msn-name {
  margin: 0;
  font-size: 15px;
  font-weight: 900;
  color: var(--text);
}

.gd-msn-phase {
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 10px;
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.gd-msn-card.ready .gd-msn-phase {
  border-color: var(--shard);
  color: var(--shard);
}

.gd-msn-desc {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.4;
}

.gd-msn-tip {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 11.5px;
  color: var(--muted);
  line-height: 1.45;
}

.gd-msn-tip-tag {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 10px;
  font-weight: 800;
  color: var(--accent);
}

.gd-msn-prog-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
}

.gd-msn-track {
  flex: 1;
  height: 7px;
  background: var(--surface-sunk);
  border: 1px solid var(--hairline);
  overflow: hidden;
}

.gd-msn-fill {
  height: 100%;
  background: var(--msn-c);
  transition: width 0.2s ease;
}

.gd-msn-card.ready .gd-msn-fill {
  background: var(--shard);
}

.gd-msn-prog-text {
  flex-shrink: 0;
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text);
}

.gd-msn-action {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  min-width: 142px;
}

.gd-msn-reward-preview {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--shard) 46%, var(--hairline));
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 800;
  color: var(--shard);
}

.gd-msn-reward-preview svg {
  width: 12px;
  height: 12px;
}

.gd-claim-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 15px;
  border-radius: 2px;
  border: 1px solid var(--shard);
  background: var(--shard);
  color: var(--ink-on-accent, #041016);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.03em;
  cursor: pointer;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  transition: transform 0.12s ease, filter 0.14s ease;
}

.gd-claim-btn svg {
  width: 13px;
  height: 13px;
}

.gd-claim-btn:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

.gd-msn-pending-tag {
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11px;
  font-weight: 800;
  color: var(--muted);
}

.gd-keys-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  flex-wrap: wrap;
  padding: 9px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
  color: var(--muted);
}

.gd-keys-title {
  font-weight: 800;
  color: var(--accent-bright, var(--accent));
}

.gd-keys-items {
  display: flex;
  align-items: center;
  gap: 8px 14px;
  flex-wrap: wrap;
}

/* ==================== Tab 2: How To Get (9-Card Flow Grid) ==================== */
.gd-intro-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--accent);
  background: var(--surface-sunk);
  font-size: 12px;
  color: var(--text);
}

.gd-intro-bar strong {
  color: var(--accent-bright, var(--accent));
}

.gd-sys-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.gd-sys-card {
  --sys-c: var(--accent);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--sys-c);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
}

.gd-sys-card[data-tone='shard'] {
  --sys-c: var(--shard, var(--accent-2));
}
.gd-sys-card[data-tone='dust'] {
  --sys-c: var(--dust, var(--accent-bright));
}
.gd-sys-card[data-tone='relic'] {
  --sys-c: var(--rarity-abyssal, var(--shard));
}
.gd-sys-card[data-tone='curse'] {
  --sys-c: var(--rarity-curse, var(--danger));
}
.gd-sys-card[data-tone='rare'] {
  --sys-c: var(--rarity-rare, var(--accent));
}

.gd-sys-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.gd-sys-id {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.gd-sys-icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--sys-c) 50%, var(--hairline));
  background: var(--surface-sunk);
  color: var(--sys-c);
}

.gd-sys-icon svg {
  width: 15px;
  height: 15px;
}

.gd-sys-title {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.25;
}

.gd-sys-badge {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--sys-c) 50%, var(--hairline));
  background: var(--surface-sunk);
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-size: 10px;
  font-weight: 800;
  color: var(--sys-c);
}

.gd-sys-flow {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.gd-flow-step {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 8px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunk);
  font-size: 11.5px;
  line-height: 1.46;
  color: var(--text);
}

.gd-flow-step.is-use {
  border-left: 2px solid var(--sys-c);
}

.gd-flow-label {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.gd-flow-step.is-get .gd-flow-label {
  color: var(--accent-bright, var(--accent));
}

.gd-flow-step.is-use .gd-flow-label {
  color: var(--sys-c);
}

/* ==================== Tab 3: Field Objects (2x4 Grid) ==================== */
.gd-obj-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.gd-obj-card {
  --obj-c: var(--accent);
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 2px;
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--obj-c);
  background: var(--surface-elevated);
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
}

html[data-theme='umbra'] .gd-obj-card {
  --obj-c: var(--shard, #f5c451);
}

.gd-obj-visual {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gd-obj-svg {
  width: 48px;
  height: 48px;
  display: block;
}

.gd-obj-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.gd-obj-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.gd-obj-name {
  margin: 0;
  font-size: 13.5px;
  font-weight: 800;
  color: var(--text);
}

.gd-obj-action-badge {
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid color-mix(in srgb, var(--obj-c) 65%, var(--hairline));
  background: color-mix(in srgb, var(--obj-c) 15%, var(--surface-sunk));
  font-size: 10.5px;
  font-weight: 900;
  color: var(--obj-c);
}

.gd-obj-look {
  font-size: 11px;
  color: var(--muted);
}

.gd-obj-text {
  font-size: 12px;
  line-height: 1.48;
  color: var(--text);
}

/* ==================== Footer ==================== */
.gd-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 22px;
  border-top: 1px solid var(--hairline);
  background: var(--surface-sunk);
}

.gd-footer-hint {
  font-size: 11.5px;
  color: var(--muted);
}

.gd-footer-actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.gd-btn-secondary,
.gd-btn-primary {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 15px;
  border-radius: 2px;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.gd-btn-secondary {
  border: 1px solid var(--hairline);
  background: var(--surface-elevated);
  color: var(--text);
}

.gd-btn-secondary:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.gd-btn-primary {
  border: 1px solid var(--accent-bright, var(--accent));
  background: var(--accent);
  color: var(--ink-on-accent, #041016);
  clip-path: polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px);
}

.gd-btn-primary:hover {
  background: var(--accent-bright, var(--accent));
}

.gd-btn-primary svg,
.gd-btn-secondary svg {
  width: 14px;
  height: 14px;
}

/* ==================== Responsive ==================== */
@media (max-width: 960px) {
  .gd-sys-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .overlay-modal.gd-overlay {
    padding: calc(10px + var(--safe-top, 0px)) calc(10px + var(--safe-right, 0px))
      calc(10px + var(--safe-bottom, 0px)) calc(10px + var(--safe-left, 0px));
  }
  .gd-frame {
    max-height: calc(100dvh - 20px);
  }
  .gd-panel {
    max-height: calc(100dvh - 22px);
  }
  .gd-header {
    padding: 11px 14px 9px;
  }
  .gd-subtitle,
  .gd-tab-en {
    display: none;
  }
  .gd-body {
    padding: 12px 14px;
  }
  .gd-msn-card {
    grid-template-columns: 44px minmax(0, 1fr);
  }
  .gd-msn-action {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
  }
  .gd-sys-grid,
  .gd-obj-grid {
    grid-template-columns: 1fr;
  }
  .gd-footer {
    padding: 9px 14px;
  }
}
`;

function ensureGuideModalStyles(): void {
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing) {
    existing.textContent = GUIDE_MODAL_STYLES;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = GUIDE_MODAL_STYLES;
  document.head.appendChild(style);
}

export class GuideModal {
  private readonly overlay: HTMLElement;
  private readonly walletValueEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly btnLoadout: HTMLButtonElement | null;
  private readonly callbacks: GuideModalCallbacks;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  private activeTab: GuideTabId = 'missions';
  private missionState: MissionStoreState | null = null;
  private shards = 0;

  constructor(callbacks: GuideModalCallbacks, mountTarget?: HTMLElement) {
    ensureGuideModalStyles();
    this.callbacks = callbacks;

    this.overlay = document.createElement('div');
    this.overlay.id = 'guide-overlay';
    this.overlay.className = 'overlay-modal gd-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'guide-modal-title');

    const frame = document.createElement('div');
    frame.className = 'gd-frame';

    const panel = document.createElement('div');
    panel.className = 'gd-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'gd-header';

    const brand = document.createElement('div');
    brand.className = 'gd-brand';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'gd-eyebrow';
    eyebrow.append(createIconElement('lore'), document.createTextNode('FIELD MANUAL // STARPORT BOUNTY'));

    const titleRow = document.createElement('div');
    titleRow.className = 'gd-title-row';
    const title = document.createElement('h2');
    title.id = 'guide-modal-title';
    title.className = 'gd-title';
    title.textContent = '作战手册与星港悬赏';
    const subtitle = document.createElement('span');
    subtitle.className = 'gd-subtitle';
    subtitle.textContent = '一页看懂所有新增系统、战场物体与潮晶获取路径';
    titleRow.append(title, subtitle);
    brand.append(eyebrow, titleRow);

    const headerRight = document.createElement('div');
    headerRight.className = 'gd-header-right';

    const walletBox = document.createElement('div');
    walletBox.className = 'gd-wallet-box';
    walletBox.setAttribute('data-tip', '星港潮晶余额 · 用于科技树永久升级与解锁战舰');
    this.walletValueEl = document.createElement('strong');
    this.walletValueEl.className = 'gd-wallet-val';
    this.walletValueEl.textContent = '0';
    const walletUnit = document.createElement('span');
    walletUnit.className = 'gd-wallet-unit';
    walletUnit.textContent = '潮晶';
    walletBox.append(createIconElement('shard'), this.walletValueEl, walletUnit);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'gd-close-btn';
    closeBtn.setAttribute('aria-label', '关闭作战手册');
    closeBtn.setAttribute('data-tip', '关闭作战手册 (Esc / H)');
    closeBtn.appendChild(createIconElement('close'));
    closeBtn.addEventListener('click', () => this.close());

    headerRight.append(walletBox, closeBtn);
    header.append(brand, headerRight);

    // 3 Tabs
    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'gd-tabs';
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', '作战手册分页');

    // Scrollable Body
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'gd-body';

    // Footer
    const footer = document.createElement('div');
    footer.className = 'gd-footer';

    const hint = document.createElement('div');
    hint.className = 'gd-footer-hint';
    hint.textContent = '按 H 随时打开作战手册 · 悬赏进度每局结算自动同步，领奖潮晶秒到账';

    const footerActions = document.createElement('div');
    footerActions.className = 'gd-footer-actions';

    if (callbacks.onOpenLoadout) {
      this.btnLoadout = document.createElement('button');
      this.btnLoadout.type = 'button';
      this.btnLoadout.className = 'gd-btn-secondary';
      this.btnLoadout.append(
        createIconElement('loadout'),
        document.createTextNode('前往出击配置 & 每日试飞'),
      );
      this.btnLoadout.addEventListener('click', () => {
        this.callbacks.onOpenLoadout?.();
      });
      footerActions.appendChild(this.btnLoadout);
    } else {
      this.btnLoadout = null;
    }

    const btnDone = document.createElement('button');
    btnDone.type = 'button';
    btnDone.className = 'gd-btn-primary';
    btnDone.textContent = '我知道了';
    btnDone.addEventListener('click', () => this.close());
    footerActions.appendChild(btnDone);

    footer.append(hint, footerActions);
    panel.append(header, this.tabsEl, this.bodyEl, footer);
    frame.appendChild(panel);
    this.overlay.appendChild(frame);

    const mountRoot = mountTarget ?? document.getElementById('app') ?? document.body;
    mountRoot.appendChild(this.overlay);

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (!this.isOpen()) return;
      if (e.code === 'Escape' || e.code === 'KeyH') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  open(missionState: MissionStoreState, shards: number, initialTab?: GuideTabId): void {
    this.missionState = missionState;
    this.shards = Math.max(0, Math.floor(shards));
    const claimable = countClaimableMissions(missionState);
    if (initialTab) {
      this.activeTab = initialTab;
    } else if (claimable > 0) {
      this.activeTab = 'missions';
    }
    this.render();
    this.bodyEl.scrollTop = 0;
    this.overlay.classList.remove('hidden');
  }

  update(missionState: MissionStoreState, shards: number): void {
    this.missionState = missionState;
    this.shards = Math.max(0, Math.floor(shards));
    if (this.isOpen()) {
      this.render();
    }
  }

  close(): void {
    if (!this.isOpen()) return;
    this.overlay.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    this.overlay.remove();
  }

  private render(): void {
    this.walletValueEl.textContent = formatInt(this.shards);
    this.renderTabs();
    this.bodyEl.textContent = '';

    if (this.activeTab === 'missions') {
      this.renderMissionsTab();
    } else if (this.activeTab === 'howToGet') {
      this.renderHowToGetTab();
    } else {
      this.renderFieldObjectsTab();
    }
  }

  private renderTabs(): void {
    this.tabsEl.textContent = '';
    const claimable = this.missionState ? countClaimableMissions(this.missionState) : 0;

    const tabs: readonly {
      id: GuideTabId;
      label: string;
      en: string;
      icon: IconName;
      pill: string;
      pillClaimable?: boolean;
    }[] = [
      {
        id: 'missions',
        label: '星港悬赏指令',
        en: 'MISSIONS',
        icon: 'medal',
        pill: claimable > 0 ? `可领 ${claimable}` : '3 项活跃',
        pillClaimable: claimable > 0,
      },
      {
        id: 'howToGet',
        label: '系统获取路径图',
        en: 'HOW TO GET',
        icon: 'starport',
        pill: `${SYSTEM_GUIDE_CARDS.length} 大系统`,
      },
      {
        id: 'fieldObjects',
        label: '战场物体识别',
        en: 'FIELD OBJECTS',
        icon: 'beacon',
        pill: `${FIELD_OBJECT_CARDS.length} 种目标`,
      },
    ];

    for (const tab of tabs) {
      const active = this.activeTab === tab.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gd-tab-btn${active ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(active));

      const labelEl = document.createElement('span');
      labelEl.textContent = tab.label;

      const enEl = document.createElement('span');
      enEl.className = 'gd-tab-en';
      enEl.textContent = tab.en;

      const pillEl = document.createElement('span');
      pillEl.className = `gd-tab-pill${tab.pillClaimable ? ' claimable' : ''}`;
      pillEl.textContent = tab.pill;

      btn.append(createIconElement(tab.icon), labelEl, enEl, pillEl);
      btn.addEventListener('click', () => {
        if (this.activeTab === tab.id) return;
        this.activeTab = tab.id;
        this.render();
        this.bodyEl.scrollTop = 0;
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderMissionsTab(): void {
    const state = this.missionState;
    if (!state) return;

    const claimable = countClaimableMissions(state);

    // Top summary bar
    const summary = document.createElement('div');
    summary.className = 'gd-msn-summary';

    const kpis = document.createElement('div');
    kpis.className = 'gd-msn-kpis';

    const kpiClaimed = document.createElement('span');
    kpiClaimed.className = 'gd-msn-kpi is-accent';
    const claimedStrong = document.createElement('strong');
    claimedStrong.textContent = `${state.totalClaimed}`;
    kpiClaimed.append(
      document.createTextNode('累计完成悬赏'),
      claimedStrong,
      document.createTextNode(`次（已解锁 ${state.completedIds.length}/${STARPORT_MISSIONS.length} 种）`),
    );

    const kpiShards = document.createElement('span');
    kpiShards.className = 'gd-msn-kpi is-shard';
    const shardsStrong = document.createElement('strong');
    shardsStrong.textContent = formatInt(this.shards);
    kpiShards.append(
      document.createTextNode('当前星港潮晶'),
      shardsStrong,
      document.createTextNode('潮晶'),
    );

    kpis.append(kpiClaimed, kpiShards);

    const note = document.createElement('div');
    note.className = 'gd-msn-note';
    note.textContent =
      claimable > 0
        ? `有 ${claimable} 项悬赏已达成，领取后立即补进新指令并入账潮晶！`
        : '带着下面 3 个目标出击，领完立刻自动刷新补进新悬赏';

    summary.append(kpis, note);
    this.bodyEl.appendChild(summary);

    // 3 Active Mission Cards
    const list = document.createElement('div');
    list.className = 'gd-msn-list';

    for (const slot of state.active) {
      list.appendChild(this.buildMissionCard(slot));
    }
    this.bodyEl.appendChild(list);

    // Quick Controls Reference Strip
    const keysStrip = document.createElement('div');
    keysStrip.className = 'gd-keys-strip';
    const keysTitle = document.createElement('span');
    keysTitle.className = 'gd-keys-title';
    keysTitle.textContent = '核心键位速查';

    const keysItems = document.createElement('div');
    keysItems.className = 'gd-keys-items';
    const keyPairs: readonly [string, string][] = [
      ['WASD', '移动'],
      ['Q / 中键', '双极切相'],
      ['E / 左键', '清弹脉冲'],
      ['Space / 右键', '无敌冲刺'],
      ['T', '战舰专属过载'],
      ['Tab', '实时 DPS 战术屏'],
      ['H', '作战手册'],
    ];
    for (const [k, v] of keyPairs) {
      const span = document.createElement('span');
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      span.append(kbd, document.createTextNode(` ${v}`));
      keysItems.appendChild(span);
    }
    keysStrip.append(keysTitle, keysItems);
    this.bodyEl.appendChild(keysStrip);
  }

  private buildMissionCard(slot: MissionSlotState): HTMLElement {
    const def = getMissionDef(slot.id);
    const isReady = slot.completed || slot.progress >= def.target;
    const pct = Math.max(0, Math.min(100, Math.round((slot.progress / Math.max(1, def.target)) * 100)));

    const card = document.createElement('article');
    card.className = `gd-msn-card${isReady ? ' ready' : ''}`;
    card.style.setProperty('--msn-c', def.accentColor);

    const emblem = document.createElement('div');
    emblem.className = 'gd-msn-emblem';
    const glyph = document.createElement('span');
    glyph.className = 'gd-msn-glyph';
    glyph.textContent = def.glyph;
    const code = document.createElement('span');
    code.className = 'gd-msn-code';
    code.textContent = def.code;
    emblem.append(glyph, code);

    const main = document.createElement('div');
    main.className = 'gd-msn-main';

    const head = document.createElement('div');
    head.className = 'gd-msn-head';
    const nameEl = document.createElement('h3');
    nameEl.className = 'gd-msn-name';
    nameEl.textContent = def.name;
    const phaseEl = document.createElement('span');
    phaseEl.className = 'gd-msn-phase';
    phaseEl.textContent = isReady
      ? '已完成 · 可领奖'
      : def.phase === 'onboarding'
        ? '新手必做引导'
        : '星港循环悬赏';
    head.append(nameEl, phaseEl);

    const descEl = document.createElement('div');
    descEl.className = 'gd-msn-desc';
    descEl.textContent = def.description;

    const tipEl = document.createElement('div');
    tipEl.className = 'gd-msn-tip';
    const tipTag = document.createElement('span');
    tipTag.className = 'gd-msn-tip-tag';
    tipTag.textContent = '怎么做';
    let tipCopy = def.guideTip;
    if (def.mode === 'unique_hulls' && slot.usedHulls && slot.usedHulls.length > 0) {
      const names = slot.usedHulls.map((h) => getHullDef(h).name).join('、');
      tipCopy = `${def.guideTip}（已记录：${names}）`;
    }
    tipEl.append(tipTag, document.createTextNode(tipCopy));

    const progRow = document.createElement('div');
    progRow.className = 'gd-msn-prog-row';
    const track = document.createElement('div');
    track.className = 'gd-msn-track';
    const fill = document.createElement('div');
    fill.className = 'gd-msn-fill';
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    const progText = document.createElement('span');
    progText.className = 'gd-msn-prog-text';
    progText.textContent = `${formatMissionProgress(def, slot.progress)} (${pct}%)`;
    progRow.append(track, progText);

    main.append(head, descEl, tipEl, progRow);

    const action = document.createElement('div');
    action.className = 'gd-msn-action';

    if (isReady) {
      const claimBtn = document.createElement('button');
      claimBtn.type = 'button';
      claimBtn.className = 'gd-claim-btn';
      claimBtn.append(
        createIconElement('shard'),
        document.createTextNode(`领取 +${formatInt(def.rewardShards)} 潮晶`),
      );
      claimBtn.addEventListener('click', () => {
        this.callbacks.onClaimMission(slot.id);
      });
      action.appendChild(claimBtn);
    } else {
      const rewardPreview = document.createElement('span');
      rewardPreview.className = 'gd-msn-reward-preview';
      rewardPreview.append(
        createIconElement('shard'),
        document.createTextNode(`+${formatInt(def.rewardShards)} 潮晶`),
      );
      const pendingTag = document.createElement('span');
      pendingTag.className = 'gd-msn-pending-tag';
      const remain = Math.max(1, (def.target - slot.progress) * (def.displayScale ?? 1));
      pendingTag.textContent = `还差 ${remain} ${def.unitLabel}`;
      action.append(rewardPreview, pendingTag);
    }

    card.append(emblem, main, action);
    return card;
  }

  private renderHowToGetTab(): void {
    const intro = document.createElement('div');
    intro.className = 'gd-intro-bar';
    const strong = document.createElement('strong');
    strong.textContent = '全系统获取路径总览';
    intro.append(
      strong,
      document.createTextNode('：所有货币、奇物、契约、进化、航道、双极切相与 11 架战舰的「在哪拿 → 怎么用」一图看透'),
    );
    this.bodyEl.appendChild(intro);

    const grid = document.createElement('div');
    grid.className = 'gd-sys-grid';

    for (const item of SYSTEM_GUIDE_CARDS) {
      const card = document.createElement('article');
      card.className = 'gd-sys-card';
      card.dataset.tone = item.tone;

      const head = document.createElement('div');
      head.className = 'gd-sys-head';

      const idWrap = document.createElement('div');
      idWrap.className = 'gd-sys-id';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'gd-sys-icon';
      iconWrap.appendChild(createIconElement(item.icon));

      const titleEl = document.createElement('h3');
      titleEl.className = 'gd-sys-title';
      titleEl.textContent = item.title;

      idWrap.append(iconWrap, titleEl);

      const badgeEl = document.createElement('span');
      badgeEl.className = 'gd-sys-badge';
      badgeEl.textContent = item.badge;

      head.append(idWrap, badgeEl);

      const flow = document.createElement('div');
      flow.className = 'gd-sys-flow';

      const getStep = document.createElement('div');
      getStep.className = 'gd-flow-step is-get';
      const getLabel = document.createElement('span');
      getLabel.className = 'gd-flow-label';
      getLabel.textContent = '▸ 怎么获得 / 在哪获得';
      const getBody = document.createElement('span');
      getBody.textContent = item.whereToGet;
      getStep.append(getLabel, getBody);

      const useStep = document.createElement('div');
      useStep.className = 'gd-flow-step is-use';
      const useLabel = document.createElement('span');
      useLabel.className = 'gd-flow-label';
      useLabel.textContent = '▸ 在哪使用 / 实际效果';
      const useBody = document.createElement('span');
      useBody.textContent = item.howToUse;
      useStep.append(useLabel, useBody);

      flow.append(getStep, useStep);
      card.append(head, flow);
      grid.appendChild(card);
    }

    this.bodyEl.appendChild(grid);
  }

  private renderFieldObjectsTab(): void {
    const intro = document.createElement('div');
    intro.className = 'gd-intro-bar';
    const strong = document.createElement('strong');
    strong.textContent = '战场物体一眼识别';
    intro.append(
      strong,
      document.createTextNode('：分清哪些该撞、哪些该站、哪些该朝它开火，再也不会看着特效发懵'),
    );
    this.bodyEl.appendChild(intro);

    const grid = document.createElement('div');
    grid.className = 'gd-obj-grid';

    for (const obj of FIELD_OBJECT_CARDS) {
      const card = document.createElement('article');
      card.className = 'gd-obj-card';
      card.style.setProperty('--obj-c', obj.accentColor);

      const visual = document.createElement('div');
      visual.className = 'gd-obj-visual';
      visual.appendChild(buildFieldObjectSvg(obj.id));

      const copy = document.createElement('div');
      copy.className = 'gd-obj-copy';

      const head = document.createElement('div');
      head.className = 'gd-obj-head';
      const nameEl = document.createElement('h3');
      nameEl.className = 'gd-obj-name';
      nameEl.textContent = obj.name;
      const actionBadge = document.createElement('span');
      actionBadge.className = 'gd-obj-action-badge';
      actionBadge.textContent = obj.actionBadge;
      head.append(nameEl, actionBadge);

      const lookEl = document.createElement('div');
      lookEl.className = 'gd-obj-look';
      lookEl.textContent = `外观特征：${obj.appearance}`;

      const textEl = document.createElement('div');
      textEl.className = 'gd-obj-text';
      textEl.textContent = obj.actionText;

      copy.append(head, lookEl, textEl);
      card.append(visual, copy);
      grid.appendChild(card);
    }

    this.bodyEl.appendChild(grid);
  }
}
