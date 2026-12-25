import { stripRichMarkup } from '../ui/richText.ts';

export type UpgradeId =
  | 'contagion'
  | 'pierce'
  | 'blades'
  | 'chainAmp'
  | 'multishot'
  | 'fireRate'
  | 'dashWave'
  | 'magnet'
  | 'hull'
  | 'overdrive'
  | 'vampCore'
  | 'armorBreaker'
  | 'phaseShield'
  | 'choiceExpand'
  | 'chainLightning'
  | 'orbitalLaser'
  | 'singularity'
  | 'homingMissiles'
  | 'frostNova'
  | 'plasmaWake'
  | 'splitPrism'
  | 'wingmanDrones'
  | 'supernovaSlash'
  | 'critStarburst'
  | 'infFirepower'
  | 'infHaste'
  | 'infCrit'
  | 'infHull'
  | 'infResonance'
  | 'infOverdrive';

export type UpgradeTrack = 'core' | 'support' | 'vfx' | 'infinite';

export type UpgradeTag = '输出' | '群伤' | '控场' | '生存' | '构筑' | '超频';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly tag: UpgradeTag;
  readonly glyph: string;
  readonly track: UpgradeTrack;
  readonly accentColor: string;
  readonly maxLevel: number;
  readonly infinite?: boolean;
  readonly getEffectLines: (nextLevel: number) => readonly string[];
  readonly getEffectLine: (nextLevel: number) => string;
  readonly describe: (nextLevel: number) => string;
}

export interface ExtendedBuildLevels {
  contagion: number;
  pierce: number;
  blades: number;
  chainAmp: number;
  multishot: number;
  fireRate: number;
  dashWave: number;
  magnet: number;
  hull: number;
  overdrive: number;
  vampCore: number;
  armorBreaker: number;
  phaseShield: number;
  choiceExpand: number;
  chainLightning: number;
  orbitalLaser: number;
  singularity: number;
  homingMissiles: number;
  frostNova: number;
  plasmaWake: number;
  splitPrism: number;
  wingmanDrones: number;
  supernovaSlash: number;
  critStarburst: number;
  infFirepower: number;
  infHaste: number;
  infCrit: number;
  infHull: number;
  infResonance: number;
  infOverdrive: number;
}

export function createInitialBuildLevels(): ExtendedBuildLevels {
  return {
    contagion: 1,
    pierce: 1,
    blades: 1,
    chainAmp: 0,
    multishot: 0,
    fireRate: 0,
    dashWave: 0,
    magnet: 0,
    hull: 0,
    overdrive: 0,
    vampCore: 0,
    armorBreaker: 0,
    phaseShield: 0,
    choiceExpand: 0,
    chainLightning: 0,
    orbitalLaser: 0,
    singularity: 0,
    homingMissiles: 0,
    frostNova: 0,
    plasmaWake: 0,
    splitPrism: 0,
    wingmanDrones: 0,
    supernovaSlash: 0,
    critStarburst: 0,
    infFirepower: 0,
    infHaste: 0,
    infCrit: 0,
    infHull: 0,
    infResonance: 0,
    infOverdrive: 0,
  };
}

export function resetBuildLevels(target: ExtendedBuildLevels): void {
  target.contagion = 1;
  target.pierce = 1;
  target.blades = 1;
  target.chainAmp = 0;
  target.multishot = 0;
  target.fireRate = 0;
  target.dashWave = 0;
  target.magnet = 0;
  target.hull = 0;
  target.overdrive = 0;
  target.vampCore = 0;
  target.armorBreaker = 0;
  target.phaseShield = 0;
  target.choiceExpand = 0;
  target.chainLightning = 0;
  target.orbitalLaser = 0;
  target.singularity = 0;
  target.homingMissiles = 0;
  target.frostNova = 0;
  target.plasmaWake = 0;
  target.splitPrism = 0;
  target.wingmanDrones = 0;
  target.supernovaSlash = 0;
  target.critStarburst = 0;
  target.infFirepower = 0;
  target.infHaste = 0;
  target.infCrit = 0;
  target.infHull = 0;
  target.infResonance = 0;
  target.infOverdrive = 0;
}

/** Convert internal simulation distance (px) into intuitive in-game meters (1 米 = 50px). */
function toMeters(px: number): string {
  const m = Math.round((px / 50) * 10) / 10;
  return Number.isInteger(m) ? `${m} 米` : `${m.toFixed(1)} 米`;
}

function makeUpgrade(
  spec: Omit<UpgradeDef, 'getEffectLine' | 'describe'>,
): UpgradeDef {
  const getEffectLine = (lv: number): string =>
    spec.getEffectLines(lv).map(stripRichMarkup).join('；');
  return {
    ...spec,
    getEffectLine,
    describe: getEffectLine,
  };
}

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  // ==================== 基础构筑 ====================
  makeUpgrade({
    id: 'contagion',
    name: '传染脉冲',
    shortName: '传染',
    tag: '群伤',
    glyph: '◈',
    track: 'core',
    accentColor: '#ff3df0',
    maxLevel: 8,
    getEffectLines: (lv) => [
      `[传染] 扩散 [范围] {+18%}`,
      `击破触发 [殉爆]，最多传染 {${Math.min(6, 1 + lv)} 目标}`,
    ],
  }),
  makeUpgrade({
    id: 'pierce',
    name: '贯穿极光',
    shortName: '贯穿',
    tag: '输出',
    glyph: '⟐',
    track: 'core',
    accentColor: '#63f0ff',
    maxLevel: 8,
    getEffectLines: (lv) => [
      `主炮 [贯穿] 目标 {+${lv >= 4 ? 3 : 2}}`,
      `对重甲与首领 [破甲] 伤害 {+22%}`,
    ],
  }),
  makeUpgrade({
    id: 'blades',
    name: '旋刃阵列',
    shortName: '旋刃',
    tag: '群伤',
    glyph: '✦',
    track: 'core',
    accentColor: '#ff70c8',
    maxLevel: 8,
    getEffectLines: (lv) => [
      `环绕 [旋刃] 增至 {${Math.min(10, lv + 1)} 枚}`,
      `同步提升转速、切削 [范围] 与近身 [伤害]`,
    ],
  }),
  makeUpgrade({
    id: 'chainAmp',
    name: '连锁共振',
    shortName: '共振',
    tag: '输出',
    glyph: '∞',
    track: 'core',
    accentColor: '#ffd166',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `[连锁] 保持时间 {+0.7 秒}（共 {+${(lv * 0.7).toFixed(1)} 秒}）`,
      `[连锁] 增伤倍率与 [过载] 充能大幅提升`,
    ],
  }),
  makeUpgrade({
    id: 'multishot',
    name: '分束齐射',
    shortName: '齐射',
    tag: '输出',
    glyph: '⫸',
    track: 'support',
    accentColor: '#ff9f43',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `主炮 [齐射] 数量 {+2 束}`,
      `累计额外增加 {+${lv * 2} 束} 扇面弹幕`,
    ],
  }),
  makeUpgrade({
    id: 'fireRate',
    name: '高频脉冲',
    shortName: '射速',
    tag: '输出',
    glyph: '⚡',
    track: 'support',
    accentColor: '#ffe066',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `主炮 [射速] {+20%}（累计 {+${lv * 20}%}）`,
      `[弹速] {+12%}`,
    ],
  }),
  makeUpgrade({
    id: 'dashWave',
    name: '棱镜冲波',
    shortName: '冲波',
    tag: '控场',
    glyph: '»',
    track: 'support',
    accentColor: '#38bdf8',
    maxLevel: 5,
    getEffectLines: () => [
      `[冲刺冷却] {-15%}`,
      `[冲刺] 终点震爆并向周围扩散 [传染]`,
    ],
  }),
  makeUpgrade({
    id: 'magnet',
    name: '引力虹吸',
    shortName: '虹吸',
    tag: '生存',
    glyph: '◎',
    track: 'support',
    accentColor: '#2ee6a6',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `[磁吸] [范围] {+38%}`,
      `[经验] 获取 {+15%}（累计 {+${lv * 15}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'hull',
    name: '船体扩容',
    shortName: '船体',
    tag: '生存',
    glyph: '✚',
    track: 'support',
    accentColor: '#38ef7d',
    maxLevel: 6,
    getEffectLines: () => [
      `[生命上限] {+25}`,
      `立即 [生命回复] {+35}`,
      `[移速] {+10}`,
    ],
  }),
  makeUpgrade({
    id: 'overdrive',
    name: '深潜反应堆',
    shortName: '深潜',
    tag: '生存',
    glyph: '❖',
    track: 'support',
    accentColor: '#ff477e',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `[过载] 充能速率 {+24%}`,
      `[过载] 持续 {+1.8 秒}（共 {+${(lv * 1.8).toFixed(1)} 秒}）`,
    ],
  }),
  makeUpgrade({
    id: 'vampCore',
    name: '棱镜虹吸核',
    shortName: '吸能',
    tag: '生存',
    glyph: '♥',
    track: 'support',
    accentColor: '#34d399',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `每击破 {28 目标} 触发 [生命回复] {+${3 + lv} 点}`,
      `修复晶球 [生命回复] 效果 {+${lv * 18}%}`,
    ],
  }),
  makeUpgrade({
    id: 'armorBreaker',
    name: '碎盾穿甲弹',
    shortName: '碎盾',
    tag: '输出',
    glyph: '⬡',
    track: 'support',
    accentColor: '#fb7185',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `对重甲与首领 [破甲] 伤害 {+${lv * 18}%}`,
      `全武器 [暴击伤害] {+${lv * 14}%}`,
    ],
  }),
  makeUpgrade({
    id: 'phaseShield',
    name: '相位折射盾',
    shortName: '折盾',
    tag: '生存',
    glyph: '⛨',
    track: 'support',
    accentColor: '#60a5fa',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `所受碰撞与弹幕伤害 {-${lv * 8}%}`,
      `受击 [护盾] 持续 {+${(lv * 0.18).toFixed(2)} 秒} · 反震 [范围] {+${lv * 15}%}`,
    ],
  }),

  // ==================== 进阶技能 ====================
  makeUpgrade({
    id: 'chainLightning',
    name: '弧光电网',
    shortName: '电弧',
    tag: '群伤',
    glyph: '↯',
    track: 'vfx',
    accentColor: '#38e8ff',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `命中触发 [电弧] [连锁] 跳跃 {${Math.min(8, 2 + lv)} 目标}`,
      `跳跃距离 {${toMeters(150 + lv * 22)}} · 随等级提升 [伤害]`,
    ],
  }),
  makeUpgrade({
    id: 'orbitalLaser',
    name: '轨道扫射激光',
    shortName: '激光',
    tag: '群伤',
    glyph: '✴',
    track: 'vfx',
    accentColor: '#ff3b6b',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const beams = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(2.6, 6.2 - lv * 0.58).toFixed(1);
      return [
        `每 {${cd} 秒} 发射 {${beams} 道} 旋转 [激光]`,
        `射程 {${toMeters(520 + lv * 75)}} · 持续 [灼烧] 路径敌群`,
      ];
    },
  }),
  makeUpgrade({
    id: 'singularity',
    name: '引力奇点黑洞',
    shortName: '黑洞',
    tag: '控场',
    glyph: '◉',
    track: 'vfx',
    accentColor: '#a855f7',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(4.5, 9.5 - lv * 0.9).toFixed(1);
      return [
        `每 {${cd} 秒} 投射 [黑洞] 卷吸四周敌群`,
        `[引力] 半径 {${toMeters(185 + lv * 28)}} · 结束触发范围 [爆破]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'homingMissiles',
    name: '追踪棱镜导弹',
    shortName: '导弹',
    tag: '输出',
    glyph: '❖',
    track: 'vfx',
    accentColor: '#ff7b2e',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const count = 2 + lv;
      const cd = Math.max(1.15, 2.8 - lv * 0.28).toFixed(1);
      return [
        `每 {${cd} 秒} 自动锁敌齐射 {${count} 枚} [导弹]`,
        `命中造成范围 [溅射] 伤害`,
      ];
    },
  }),
  makeUpgrade({
    id: 'frostNova',
    name: '极寒六角冰环',
    shortName: '冰环',
    tag: '控场',
    glyph: '❄',
    track: 'vfx',
    accentColor: '#67e8f9',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(2.4, 5.4 - lv * 0.55).toFixed(1);
      return [
        `每 {${cd} 秒} 释放 [冰环]，半径 {${toMeters(210 + lv * 42)}}`,
        `令范围内敌群 [减速] {${Math.min(72, 34 + lv * 8)}%}`,
      ];
    },
  }),
  makeUpgrade({
    id: 'plasmaWake',
    name: '熔光尾迹',
    shortName: '熔尾',
    tag: '群伤',
    glyph: '〰',
    track: 'vfx',
    accentColor: '#ff9e2c',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `移动与 [冲刺] 留下 {${(2.4 + lv * 0.55).toFixed(1)} 秒} 高温 [尾迹]`,
      `宽度 {${toMeters(38 + lv * 7)}} · 持续 [灼烧] 追击敌人`,
    ],
  }),
  makeUpgrade({
    id: 'splitPrism',
    name: '折射分裂弹',
    shortName: '折射',
    tag: '输出',
    glyph: '✧',
    track: 'vfx',
    accentColor: '#f472b6',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const bolts = lv >= 4 ? 4 : lv >= 2 ? 3 : 2;
      const pct = Math.round((0.42 + lv * 0.08) * 100);
      return [
        `主炮命中 [折射] 分裂出 {${bolts} 枚} 次级光弹`,
        `每枚继承主炮 {${pct}%} [伤害]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'wingmanDrones',
    name: '伴飞浮游子机',
    shortName: '子机',
    tag: '输出',
    glyph: '◈',
    track: 'vfx',
    accentColor: '#5eead4',
    maxLevel: 4,
    getEffectLines: (lv) => [
      `部署 {${Math.min(4, lv)} 架} 自主锁敌 [浮游机]`,
      `点射间隔 {${Math.max(0.22, 0.52 - lv * 0.06).toFixed(2)} 秒}`,
    ],
  }),
  makeUpgrade({
    id: 'supernovaSlash',
    name: '超新星月牙斩',
    shortName: '月斩',
    tag: '群伤',
    glyph: '☽',
    track: 'vfx',
    accentColor: '#facc15',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const cd = Math.max(1.4, 3.6 - lv * 0.36).toFixed(1);
      return [
        `每 {${cd} 秒} 及 [冲刺] 斩出 [月牙斩]`,
        `斩击宽度 {${toMeters(120 + lv * 22)}} · [贯穿] 整排敌群`,
      ];
    },
  }),
  makeUpgrade({
    id: 'critStarburst',
    name: '会心十字爆星',
    shortName: '爆星',
    tag: '输出',
    glyph: '✦',
    track: 'vfx',
    accentColor: '#fde047',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `[暴击率] {+${lv * 8}%} · [暴击伤害] {+${lv * 28}%}`,
      `暴击命中触发 [爆星] 范围 [溅射]`,
    ],
  }),

  // ==================== 无限超频协议（永不封顶） ====================
  makeUpgrade({
    id: 'infFirepower',
    name: '无尽火力超频',
    shortName: '火力超频',
    tag: '超频',
    glyph: '❖',
    track: 'infinite',
    accentColor: '#ff5d8f',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `[全伤害] {+14%}（当前累计 {+${lv * 14}%}）`,
      `[暴击伤害] {+15%}（当前累计 {+${lv * 15}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'infHaste',
    name: '无尽极速超频',
    shortName: '极速超频',
    tag: '超频',
    glyph: '⚡',
    track: 'infinite',
    accentColor: '#ffd166',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `主炮 [射速] {+10%}（当前累计 {+${lv * 10}%}）`,
      `[移速] {+12}（当前累计 {+${lv * 12}}）`,
    ],
  }),
  makeUpgrade({
    id: 'infCrit',
    name: '无尽会心超频',
    shortName: '会心超频',
    tag: '超频',
    glyph: '✦',
    track: 'infinite',
    accentColor: '#fde047',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `[暴击率] {+5%}（当前累计 {+${lv * 5}%}）`,
      `[暴击伤害] {+30%}（当前累计 {+${lv * 30}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'infHull',
    name: '无尽装甲超频',
    shortName: '装甲超频',
    tag: '超频',
    glyph: '✚',
    track: 'infinite',
    accentColor: '#36f2b4',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `[生命上限] {+30}（当前累计 {+${lv * 30}}）`,
      `立即触发 [生命回复] {+60}`,
    ],
  }),
  makeUpgrade({
    id: 'infResonance',
    name: '无尽棱镜增幅',
    shortName: '棱镜超频',
    tag: '超频',
    glyph: '◈',
    track: 'infinite',
    accentColor: '#c084fc',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `全技能 [范围] {+8%}（当前累计 {+${lv * 8}%}）`,
      `[潮晶] 收获 {+15%}（当前累计 {+${lv * 15}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'infOverdrive',
    name: '无尽过载超频',
    shortName: '过载超频',
    tag: '超频',
    glyph: '✦',
    track: 'infinite',
    accentColor: '#ff70c8',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `[过载] 充能效率 {+18%}（当前累计 {+${lv * 18}%}）`,
      `[全伤害] {+10%}（当前累计 {+${lv * 10}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'choiceExpand',
    name: '多维协议槽',
    shortName: '协议槽',
    tag: '构筑',
    glyph: '⊞',
    track: 'support',
    accentColor: '#38f6ff',
    maxLevel: 2,
    getEffectLines: (lv) => [
      `本局后续升级可选 [协议] 数量 {+1}（累计 {+${lv}}）`,
      `与星港扩容叠加，最高扩充至 {6} 选 1`,
    ],
  }),
];

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.map((u) => u.id);

export const VFX_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.filter((u) => u.track === 'vfx').map(
  (u) => u.id,
);

export const INFINITE_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.filter((u) => u.infinite).map(
  (u) => u.id,
);

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;
