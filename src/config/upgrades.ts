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
  | 'chainLightning'
  | 'orbitalLaser'
  | 'singularity'
  | 'homingMissiles'
  | 'frostNova'
  | 'plasmaWake'
  | 'splitPrism'
  | 'wingmanDrones'
  | 'supernovaSlash'
  | 'critStarburst';

export type UpgradeTrack = 'core' | 'support' | 'vfx';

export type UpgradeTag = '核心特效' | '流派' | '武器' | '生存';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly tag: UpgradeTag;
  readonly badge: string;
  readonly glyph: string;
  readonly track: UpgradeTrack;
  readonly accentColor: string;
  readonly maxLevel: number;
  readonly description: string;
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
}

function makeUpgrade(
  spec: Omit<UpgradeDef, 'describe'>,
): UpgradeDef {
  return {
    ...spec,
    describe: spec.getEffectLine,
  };
}

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  // ==================== 原版 10 大强化（全面强化视觉反馈） ====================
  makeUpgrade({
    id: 'contagion',
    name: '传染脉冲',
    shortName: '传染',
    tag: '流派',
    badge: '传染核心',
    glyph: '◈',
    track: 'core',
    accentColor: '#ff3df0',
    maxLevel: 8,
    description: '击破感染体时拉出高能霓虹连线向四周传染引爆，织出连环殉爆潮网。',
    getEffectLine: (lv) =>
      `传染扩散半径 +18%，连线殉爆伤害大增，单次最多感染 ${Math.min(6, 1 + lv)} 个邻近敌群。`,
  }),
  makeUpgrade({
    id: 'pierce',
    name: '贯穿极光',
    shortName: '贯穿',
    tag: '武器',
    badge: '贯穿核心',
    glyph: '⟐',
    track: 'core',
    accentColor: '#63f0ff',
    maxLevel: 8,
    description: '将主炮进化为加粗高能贯穿光束，洞穿纵深潮墙并撕裂重甲。',
    getEffectLine: (lv) =>
      `光束穿透数 +${lv >= 4 ? 3 : 2}，弹道加粗并额外对重甲与潮核造成 +22% 破甲伤害。`,
  }),
  makeUpgrade({
    id: 'blades',
    name: '旋刃阵列',
    shortName: '旋刃',
    tag: '流派',
    badge: '旋刃核心',
    glyph: '✦',
    track: 'core',
    accentColor: '#ff70c8',
    maxLevel: 8,
    description: '展开高速旋转的等离子环绕飞刃与光环，绞杀一切逼近船体的敌潮。',
    getEffectLine: (lv) =>
      `环绕等离子旋刃增至 ${Math.min(10, lv + 1)} 枚，同步提升转速、切削半径与近身伤害。`,
  }),
  makeUpgrade({
    id: 'chainAmp',
    name: '连锁共振',
    shortName: '共振',
    tag: '流派',
    badge: '连锁核心',
    glyph: '∞',
    track: 'core',
    accentColor: '#ffd166',
    maxLevel: 6,
    description: '延长高连击共振时间并增幅全武器连锁倍率与核心辉光。',
    getEffectLine: (lv) =>
      `连锁衰减窗口 +0.7s（共 +${(lv * 0.7).toFixed(1)}s），连锁伤害倍率与过载充能同步飙升。`,
  }),
  makeUpgrade({
    id: 'multishot',
    name: '分束齐射',
    shortName: '齐射',
    tag: '武器',
    badge: '火力强化',
    glyph: '⫸',
    track: 'support',
    accentColor: '#ff9f43',
    maxLevel: 5,
    description: '拓宽主武器多联装散射扇面，织出密集霓虹弹幕雨。',
    getEffectLine: (lv) =>
      `每次齐射额外增加 2 枚霓虹针弹（累计 +${lv * 2} 束），全面拓宽棱镜扇面火力网。`,
  }),
  makeUpgrade({
    id: 'fireRate',
    name: '高频脉冲',
    shortName: '射速',
    tag: '武器',
    badge: '射速强化',
    glyph: '⚡',
    track: 'support',
    accentColor: '#ffe066',
    maxLevel: 6,
    description: '超频主武器脉冲发射频率与初速，以暴风火力正面压制潮墙。',
    getEffectLine: (lv) =>
      `主武器射速 +20%（当前 +${lv * 20}%），弹道飞行速度 +12%，持续压制前排潮墙。`,
  }),
  makeUpgrade({
    id: 'dashWave',
    name: '棱镜冲波',
    shortName: '冲波',
    tag: '流派',
    badge: '冲刺强化',
    glyph: '»',
    track: 'support',
    accentColor: '#38bdf8',
    maxLevel: 5,
    description: '大幅压缩冲刺冷却并在冲刺落点炸开双层环形冲击波并引燃传染。',
    getEffectLine: (lv) =>
      `冲刺冷却 -15%（LV ${lv}），冲刺终结释放更强震荡冲波并向周围引燃传染。`,
  }),
  makeUpgrade({
    id: 'magnet',
    name: '引力虹吸',
    shortName: '虹吸',
    tag: '生存',
    badge: '收集强化',
    glyph: '◎',
    track: 'support',
    accentColor: '#2ee6a6',
    maxLevel: 5,
    description: '扩张远程经验磁吸场并提升结晶能量转化效率，高速滚雪球升级。',
    getEffectLine: (lv) =>
      `经验结晶吸附半径 +38%，击破获取经验值 +15%（累计 +${lv * 15}%）。`,
  }),
  makeUpgrade({
    id: 'hull',
    name: '船体扩容',
    shortName: '船体',
    tag: '生存',
    badge: '生存强化',
    glyph: '✚',
    track: 'support',
    accentColor: '#38ef7d',
    maxLevel: 6,
    description: '加厚棱镜战舰复合装甲并立即修复船体耐久，同时优化推进机动性。',
    getEffectLine: () =>
      `生命上限 +25，立即修复 35 点船体耐久并略微提升舰体巡航移速。`,
  }),
  makeUpgrade({
    id: 'overdrive',
    name: '深潜反应堆',
    shortName: '深潜',
    tag: '生存',
    badge: '过载强化',
    glyph: '❖',
    track: 'support',
    accentColor: '#ff477e',
    maxLevel: 5,
    description: '强化深潜过载反应堆，延长爆发时长并放大过载瞬间释放的清屏新星。',
    getEffectLine: (lv) =>
      `过载充能速率 +24%，深潜持续 +1.8s（共 +${(lv * 1.8).toFixed(1)}s），爆发射速更高。`,
  }),

  // ==================== 10 大全新高视觉冲击特效升级 ====================
  makeUpgrade({
    id: 'chainLightning',
    name: '弧光电网',
    shortName: '电弧',
    tag: '核心特效',
    badge: '弧光特效',
    glyph: '↯',
    track: 'vfx',
    accentColor: '#38e8ff',
    maxLevel: 6,
    description: '命中触发锯齿状高压霓虹电弧，在密集敌群间高速弹射并爆出电光节点。',
    getEffectLine: (lv) =>
      `命中触发锯齿电弧连锁跳跃 ${Math.min(8, 2 + lv)} 个目标，链距 ${150 + lv * 22}px，伤害随等级大幅跃升。`,
  }),
  makeUpgrade({
    id: 'orbitalLaser',
    name: '轨道扫射激光',
    shortName: '激光',
    tag: '核心特效',
    badge: '光束特效',
    glyph: '✴',
    track: 'vfx',
    accentColor: '#ff3b6b',
    maxLevel: 6,
    description: '周期性发射粗壮高能轨道扫射激光，绕舰横扫全场并灼烧出漫天火星。',
    getEffectLine: (lv) => {
      const beams = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(2.6, 6.2 - lv * 0.58).toFixed(1);
      return `每 ${cd}s 发射 ${beams} 道旋转扫射激光（射程 ${520 + lv * 75}px），持续炙烤路径全部敌潮。`;
    },
  }),
  makeUpgrade({
    id: 'singularity',
    name: '引力奇点黑洞',
    shortName: '黑洞',
    tag: '核心特效',
    badge: '奇点特效',
    glyph: '◉',
    track: 'vfx',
    accentColor: '#a855f7',
    maxLevel: 5,
    description: '周期投射旋转吸积盘黑洞，强力卷吸四周潮群后坍缩引爆超新星震荡。',
    getEffectLine: (lv) => {
      const cd = Math.max(4.5, 9.5 - lv * 0.9).toFixed(1);
      return `每 ${cd}s 发射奇点黑洞，引力涡旋半径 ${185 + lv * 28}px，坍缩时触发巨型超新星爆破。`;
    },
  }),
  makeUpgrade({
    id: 'homingMissiles',
    name: '追踪棱镜导弹',
    shortName: '导弹',
    tag: '核心特效',
    badge: '追踪特效',
    glyph: '❖',
    track: 'vfx',
    accentColor: '#ff7b2e',
    maxLevel: 6,
    description: '成排齐射拖拽彩光弧线的菱形追踪导弹，自动锁敌并炸开彩色冲击环。',
    getEffectLine: (lv) => {
      const count = 2 + lv;
      const cd = Math.max(1.15, 2.8 - lv * 0.28).toFixed(1);
      return `每 ${cd}s 齐射 ${count} 枚霓虹追踪导弹，尾迹彩带锁敌爆破并造成范围溅射伤害。`;
    },
  }),
  makeUpgrade({
    id: 'frostNova',
    name: '极寒六角冰环',
    shortName: '冰环',
    tag: '核心特效',
    badge: '极寒特效',
    glyph: '❄',
    track: 'vfx',
    accentColor: '#67e8f9',
    maxLevel: 5,
    description: '周期向外扩散锐利六角几何冰霜脉冲，冻结减速敌群并令寒霜敌体迸裂晶屑。',
    getEffectLine: (lv) => {
      const cd = Math.max(2.4, 5.4 - lv * 0.55).toFixed(1);
      return `每 ${cd}s 释放 ${210 + lv * 42}px 六角冰环，令敌群减速 ${Math.min(72, 34 + lv * 8)}% 并附着冰晶碎裂特效。`;
    },
  }),
  makeUpgrade({
    id: 'plasmaWake',
    name: '熔光尾迹',
    shortName: '熔尾',
    tag: '核心特效',
    badge: '尾迹特效',
    glyph: '〰',
    track: 'vfx',
    accentColor: '#ff9e2c',
    maxLevel: 5,
    description: '巡航与冲刺在舰尾持续铺设炽热熔光等离子带，灼烧追击潮群并溅起余烬火花。',
    getEffectLine: (lv) =>
      `移动与冲刺留下持续 ${(2.4 + lv * 0.55).toFixed(1)}s 的炽热熔光尾迹（宽度 ${38 + lv * 7}px），灼烧沿途追兵。`,
  }),
  makeUpgrade({
    id: 'splitPrism',
    name: '折射分裂弹',
    shortName: '折射',
    tag: '武器',
    badge: '分裂特效',
    glyph: '✧',
    track: 'vfx',
    accentColor: '#f472b6',
    maxLevel: 5,
    description: '主炮命中敌体瞬间折射出多道彩色次级棱镜光弹，向四周弹射清扫残潮。',
    getEffectLine: (lv) => {
      const bolts = lv >= 4 ? 4 : lv >= 2 ? 3 : 2;
      const pct = Math.round((0.42 + lv * 0.08) * 100);
      return `子弹命中折射分裂出 ${bolts} 枚彩色棱镜弹，继承 ${pct}% 主炮威力并向两侧弹射。`;
    },
  }),
  makeUpgrade({
    id: 'wingmanDrones',
    name: '伴飞浮游子机',
    shortName: '子机',
    tag: '核心特效',
    badge: '浮游特效',
    glyph: '◈',
    track: 'vfx',
    accentColor: '#5eead4',
    maxLevel: 4,
    description: '部署自主伴飞的几何浮游子机编队，独立锁定周边敌潮并高频点射激光束。',
    getEffectLine: (lv) =>
      `部署 ${Math.min(4, lv)} 架自主浮游子机，独立索敌高频发射激光束（攻击间隔 ${Math.max(0.22, 0.52 - lv * 0.06).toFixed(2)}s）。`,
  }),
  makeUpgrade({
    id: 'supernovaSlash',
    name: '超新星月牙斩',
    shortName: '月斩',
    tag: '核心特效',
    badge: '斩击特效',
    glyph: '☽',
    track: 'vfx',
    accentColor: '#facc15',
    maxLevel: 6,
    description: '周期、冲刺与深潜过载时横斩出宽幅辉光月牙气浪，一刀切开整片敌潮。',
    getEffectLine: (lv) => {
      const cd = Math.max(1.4, 3.6 - lv * 0.36).toFixed(1);
      return `每 ${cd}s 及冲刺时斩出 ${120 + lv * 22}px 宽幅月牙斩波，穿透切裂整排敌群。`;
    },
  }),
  makeUpgrade({
    id: 'critStarburst',
    name: '会心十字爆星',
    shortName: '爆星',
    tag: '核心特效',
    badge: '会心特效',
    glyph: '✦',
    track: 'vfx',
    accentColor: '#fde047',
    maxLevel: 6,
    description: '大幅提升会心率与爆伤，每次会心命中绽放夺目十字爆星与星屑范围溅射。',
    getEffectLine: (lv) =>
      `会心率 +${lv * 8}%，会心伤害 +${lv * 28}%，会心命中炸开炫目十字星芒与范围星屑溅射。`,
  }),
];

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.map((u) => u.id);

export const VFX_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.filter((u) => u.track === 'vfx').map(
  (u) => u.id,
);

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;
