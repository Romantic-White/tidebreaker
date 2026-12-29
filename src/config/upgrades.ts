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
  // Active High-Energy Skills (v0.3 + v0.5 + 6 New Tactical Systems)
  | 'prismBoomerang'
  | 'prismMortar'
  | 'mirrorTurret'
  | 'chronoNova'
  | 'prismMeteor'
  | 'resonanceRing'
  | 'spectrumCannon'
  | 'auroraRibbon'
  | 'railSpike'
  | 'gravityWell'
  | 'solarFlare'
  | 'phaseTurret'
  | 'voidScythe'
  | 'aegisPulse'
  // 16 Dual-Skill Synergy Fusion Evolutions
  | 'fusionPermafrostStorm'
  | 'fusionStellarCollapse'
  | 'fusionSwarmPrismBurst'
  | 'fusionSolarBladeTide'
  | 'fusionStarRingArray'
  | 'fusionAnnihilationStar'
  | 'fusionKaleidoBlades'
  | 'fusionChronoJudgement'
  | 'fusionMeteorStorm'
  | 'fusionHarmonicTide'
  | 'fusionSevenRaySever'
  | 'fusionAuroraCascade'
  | 'fusionRailStorm'
  | 'fusionCryoSingularity'
  | 'fusionSolarReaper'
  | 'fusionAegisCitadel'
  // 6 Infinite Overclock Protocols
  | 'infFirepower'
  | 'infHaste'
  | 'infCrit'
  | 'infHull'
  | 'infResonance'
  | 'infOverdrive';

export type UpgradeTrack = 'core' | 'support' | 'vfx' | 'fusion' | 'infinite';

export type UpgradeArchetype = '雷弧' | '极寒' | '光束' | '爆破' | '刃阵' | '弹幕' | '生存';

export type UpgradeTag = UpgradeArchetype | '融合' | '超频';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly tag: UpgradeTag;
  readonly archetype: UpgradeArchetype;
  readonly glyph: string;
  readonly track: UpgradeTrack;
  readonly accentColor: string;
  readonly maxLevel: number;
  readonly infinite?: boolean;
  readonly isFusion?: boolean;
  readonly fusionPair?: readonly [UpgradeId, UpgradeId];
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
  prismBoomerang: number;
  prismMortar: number;
  mirrorTurret: number;
  chronoNova: number;
  prismMeteor: number;
  resonanceRing: number;
  spectrumCannon: number;
  auroraRibbon: number;
  railSpike: number;
  gravityWell: number;
  solarFlare: number;
  phaseTurret: number;
  voidScythe: number;
  aegisPulse: number;
  fusionPermafrostStorm: number;
  fusionStellarCollapse: number;
  fusionSwarmPrismBurst: number;
  fusionSolarBladeTide: number;
  fusionStarRingArray: number;
  fusionAnnihilationStar: number;
  fusionKaleidoBlades: number;
  fusionChronoJudgement: number;
  fusionMeteorStorm: number;
  fusionHarmonicTide: number;
  fusionSevenRaySever: number;
  fusionAuroraCascade: number;
  fusionRailStorm: number;
  fusionCryoSingularity: number;
  fusionSolarReaper: number;
  fusionAegisCitadel: number;
  infFirepower: number;
  infHaste: number;
  infCrit: number;
  infHull: number;
  infResonance: number;
  infOverdrive: number;
}

export function createInitialBuildLevels(): ExtendedBuildLevels {
  return {
    contagion: 0,
    pierce: 1,
    blades: 0,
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
    prismBoomerang: 0,
    prismMortar: 0,
    mirrorTurret: 0,
    chronoNova: 0,
    prismMeteor: 0,
    resonanceRing: 0,
    spectrumCannon: 0,
    auroraRibbon: 0,
    railSpike: 0,
    gravityWell: 0,
    solarFlare: 0,
    phaseTurret: 0,
    voidScythe: 0,
    aegisPulse: 0,
    fusionPermafrostStorm: 0,
    fusionStellarCollapse: 0,
    fusionSwarmPrismBurst: 0,
    fusionSolarBladeTide: 0,
    fusionStarRingArray: 0,
    fusionAnnihilationStar: 0,
    fusionKaleidoBlades: 0,
    fusionChronoJudgement: 0,
    fusionMeteorStorm: 0,
    fusionHarmonicTide: 0,
    fusionSevenRaySever: 0,
    fusionAuroraCascade: 0,
    fusionRailStorm: 0,
    fusionCryoSingularity: 0,
    fusionSolarReaper: 0,
    fusionAegisCitadel: 0,
    infFirepower: 0,
    infHaste: 0,
    infCrit: 0,
    infHull: 0,
    infResonance: 0,
    infOverdrive: 0,
  };
}

export function resetBuildLevels(target: ExtendedBuildLevels): void {
  target.contagion = 0;
  target.pierce = 1;
  target.blades = 0;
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
  target.prismBoomerang = 0;
  target.prismMortar = 0;
  target.mirrorTurret = 0;
  target.chronoNova = 0;
  target.prismMeteor = 0;
  target.resonanceRing = 0;
  target.spectrumCannon = 0;
  target.auroraRibbon = 0;
  target.railSpike = 0;
  target.gravityWell = 0;
  target.solarFlare = 0;
  target.phaseTurret = 0;
  target.voidScythe = 0;
  target.aegisPulse = 0;
  target.fusionPermafrostStorm = 0;
  target.fusionStellarCollapse = 0;
  target.fusionSwarmPrismBurst = 0;
  target.fusionSolarBladeTide = 0;
  target.fusionStarRingArray = 0;
  target.fusionAnnihilationStar = 0;
  target.fusionKaleidoBlades = 0;
  target.fusionChronoJudgement = 0;
  target.fusionMeteorStorm = 0;
  target.fusionHarmonicTide = 0;
  target.fusionSevenRaySever = 0;
  target.fusionAuroraCascade = 0;
  target.fusionRailStorm = 0;
  target.fusionCryoSingularity = 0;
  target.fusionSolarReaper = 0;
  target.fusionAegisCitadel = 0;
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
  // ==================== 核心构筑 (4) ====================
  makeUpgrade({
    id: 'contagion',
    name: '传染脉冲',
    shortName: '传染',
    tag: '雷弧',
    archetype: '雷弧',
    glyph: '◈',
    track: 'core',
    accentColor: '#ff3df0',
    maxLevel: 8,
    getEffectLines: (lv) => {
      const spreadM = toMeters(58 + lv * 11);
      const blastM = toMeters(64 + lv * 12);
      const targets = Math.min(4, 1 + Math.ceil(lv * 0.6));
      const gens = 1 + Math.min(2, Math.floor(lv * 0.5));
      if (lv <= 1) {
        return [
          `解锁击破 [传染]：敌机阵亡向 {${spreadM}} 内最多 {${targets}} 名邻敌扩散标记`,
          `引爆 {${blastM}} 范围 [殉爆] 冲击，链式传递上限 {${gens}} 代`,
        ];
      }
      return [
        `[传染] 扩散 [范围] 扩至 {${spreadM}}，[殉爆] 半径 {${blastM}} 且威力提升`,
        `单次击破最多传染 {${targets}} 名邻敌，链式传递上限 {${gens}} 代`,
      ];
    },
  }),
  makeUpgrade({
    id: 'pierce',
    name: '贯穿极光',
    shortName: '贯穿',
    tag: '光束',
    archetype: '光束',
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
    tag: '刃阵',
    archetype: '刃阵',
    glyph: '✦',
    track: 'core',
    accentColor: '#ff70c8',
    maxLevel: 8,
    getEffectLines: (lv) => {
      const count = Math.min(10, lv);
      if (lv <= 1) {
        return [
          `解锁 {${count} 枚} 环绕 [旋刃]，自动切割近身敌潮`,
          `提供近身护航 [伤害] 与击退，后续升级叠加刃数与转速`,
        ];
      }
      return [
        `环绕 [旋刃] 增至 {${count} 枚}`,
        `同步拉高转速、切削 [范围] 与近身 [伤害]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'chainAmp',
    name: '连锁共振',
    shortName: '共振',
    tag: '雷弧',
    archetype: '雷弧',
    glyph: '∞',
    track: 'core',
    accentColor: '#ffd166',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `[连锁] 保持时间 {+0.7 秒}（累计 {+${(lv * 0.7).toFixed(1)} 秒}）`,
      `拉高 [连锁] 增伤倍率与 [过载] 充能速度`,
    ],
  }),

  // ==================== 战术辅助 (10) ====================
  makeUpgrade({
    id: 'multishot',
    name: '分束齐射',
    shortName: '齐射',
    tag: '弹幕',
    archetype: '弹幕',
    glyph: '⫸',
    track: 'support',
    accentColor: '#ff9f43',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `主炮 [齐射] 弹道 {+2 束}`,
      `累计额外附加 {+${lv * 2} 束} 扇面火力`,
    ],
  }),
  makeUpgrade({
    id: 'fireRate',
    name: '高频脉冲',
    shortName: '射速',
    tag: '弹幕',
    archetype: '弹幕',
    glyph: '⚡',
    track: 'support',
    accentColor: '#ffe066',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `主炮 [射速] {+20%}（累计 {+${lv * 20}%}）`,
      `主炮 [弹速] {+12%}`,
    ],
  }),
  makeUpgrade({
    id: 'dashWave',
    name: '棱镜冲波',
    shortName: '冲波',
    tag: '极寒',
    archetype: '极寒',
    glyph: '»',
    track: 'support',
    accentColor: '#38bdf8',
    maxLevel: 5,
    getEffectLines: () => [
      `[冲刺冷却] {-15%}`,
      `[冲刺] 落点触发震爆并向周边扩散 [传染]`,
    ],
  }),
  makeUpgrade({
    id: 'magnet',
    name: '引力虹吸',
    shortName: '虹吸',
    tag: '生存',
    archetype: '生存',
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
    archetype: '生存',
    glyph: '✚',
    track: 'support',
    accentColor: '#38ef7d',
    maxLevel: 6,
    getEffectLines: () => [
      `[生命上限] {+25}`,
      `立即 [生命回复] {+35}，[移速] {+10}`,
    ],
  }),
  makeUpgrade({
    id: 'overdrive',
    name: '深潜反应堆',
    shortName: '深潜',
    tag: '弹幕',
    archetype: '弹幕',
    glyph: '❖',
    track: 'support',
    accentColor: '#ff477e',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `[过载] 充能速率 {+24%}`,
      `[过载] 持续 {+1.8 秒}（累计 {+${(lv * 1.8).toFixed(1)} 秒}）`,
    ],
  }),
  makeUpgrade({
    id: 'vampCore',
    name: '棱镜虹吸核',
    shortName: '吸能',
    tag: '生存',
    archetype: '生存',
    glyph: '♥',
    track: 'support',
    accentColor: '#34d399',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `每击破 {28} 名目标触发 [生命回复] {+${3 + lv} 点}`,
      `修复晶球 [生命回复] 效果 {+${lv * 18}%}`,
    ],
  }),
  makeUpgrade({
    id: 'armorBreaker',
    name: '碎盾穿甲弹',
    shortName: '碎盾',
    tag: '爆破',
    archetype: '爆破',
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
    archetype: '生存',
    glyph: '⛨',
    track: 'support',
    accentColor: '#60a5fa',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `所受碰撞与弹幕伤害 {-${lv * 8}%}`,
      `受击 [护盾] 延长 {+${(lv * 0.18).toFixed(2)} 秒}，反震 [范围] {+${lv * 15}%}`,
    ],
  }),
  makeUpgrade({
    id: 'choiceExpand',
    name: '多维协议槽',
    shortName: '协议槽',
    tag: '生存',
    archetype: '生存',
    glyph: '⊞',
    track: 'support',
    accentColor: '#38f6ff',
    maxLevel: 2,
    getEffectLines: (lv) => [
      `本局后续升级可选 [协议] 数量 {+1}（累计 {+${lv}}）`,
      `与星港扩容叠加，最高可扩至 {6} 选 1`,
    ],
  }),

  // ==================== 高能特技 (24) ====================
  makeUpgrade({
    id: 'chainLightning',
    name: '弧光电网',
    shortName: '电弧',
    tag: '雷弧',
    archetype: '雷弧',
    glyph: '↯',
    track: 'vfx',
    accentColor: '#38e8ff',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `命中触发 [电弧] [连锁] 跳跃 {${Math.min(8, 2 + lv)}} 名目标`,
      `跳跃距 {${toMeters(150 + lv * 22)}}，电弧 [伤害] 随级增长`,
    ],
  }),
  makeUpgrade({
    id: 'orbitalLaser',
    name: '轨道扫射激光',
    shortName: '激光',
    tag: '光束',
    archetype: '光束',
    glyph: '✴',
    track: 'vfx',
    accentColor: '#ff3b6b',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const beams = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(2.6, 6.2 - lv * 0.58).toFixed(1);
      return [
        `每 {${cd} 秒} 发射 {${beams} 道} 旋转 [激光]`,
        `射程 {${toMeters(520 + lv * 75)}}，沿扫射扇面持续 [灼烧]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'singularity',
    name: '引力奇点黑洞',
    shortName: '黑洞',
    tag: '爆破',
    archetype: '爆破',
    glyph: '◉',
    track: 'vfx',
    accentColor: '#a855f7',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(4.5, 9.5 - lv * 0.9).toFixed(1);
      return [
        `每 {${cd} 秒} 投射 [黑洞] 卷吸周边敌群`,
        `[引力] 半径 {${toMeters(185 + lv * 28)}}，坍缩时触发范围 [爆破]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'homingMissiles',
    name: '追踪棱镜导弹',
    shortName: '导弹',
    tag: '爆破',
    archetype: '爆破',
    glyph: '❖',
    track: 'vfx',
    accentColor: '#ff7b2e',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const count = 2 + lv;
      const cd = Math.max(1.15, 2.8 - lv * 0.28).toFixed(1);
      return [
        `每 {${cd} 秒} 自动锁敌齐射 {${count} 枚} [导弹]`,
        `命中目标即爆出范围 [溅射] 伤害`,
      ];
    },
  }),
  makeUpgrade({
    id: 'frostNova',
    name: '极寒六角冰环',
    shortName: '冰环',
    tag: '极寒',
    archetype: '极寒',
    glyph: '❄',
    track: 'vfx',
    accentColor: '#67e8f9',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(2.4, 5.4 - lv * 0.55).toFixed(1);
      return [
        `每 {${cd} 秒} 扩散 [冰环]，半径 {${toMeters(210 + lv * 42)}}`,
        `冻结脆弱目标并令敌群 [减速] {${Math.min(72, 34 + lv * 8)}%}`,
      ];
    },
  }),
  makeUpgrade({
    id: 'plasmaWake',
    name: '熔光尾迹',
    shortName: '熔尾',
    tag: '爆破',
    archetype: '爆破',
    glyph: '〰',
    track: 'vfx',
    accentColor: '#ff9e2c',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `移动与 [冲刺] 留下 {${(2.4 + lv * 0.55).toFixed(1)} 秒} 高温 [尾迹]`,
      `宽度 {${toMeters(38 + lv * 7)}}，持续 [灼烧] 尾随敌群`,
    ],
  }),
  makeUpgrade({
    id: 'splitPrism',
    name: '折射分裂弹',
    shortName: '折射',
    tag: '弹幕',
    archetype: '弹幕',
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
    tag: '光束',
    archetype: '光束',
    glyph: '◈',
    track: 'vfx',
    accentColor: '#5eead4',
    maxLevel: 4,
    getEffectLines: (lv) => [
      `部署 {${Math.min(4, lv)} 架} 自主锁敌 [浮游机]`,
      `点射间隔缩短至 {${Math.max(0.22, 0.52 - lv * 0.06).toFixed(2)} 秒}`,
    ],
  }),
  makeUpgrade({
    id: 'supernovaSlash',
    name: '超新星月牙斩',
    shortName: '月斩',
    tag: '刃阵',
    archetype: '刃阵',
    glyph: '☽',
    track: 'vfx',
    accentColor: '#facc15',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const cd = Math.max(1.4, 3.6 - lv * 0.36).toFixed(1);
      return [
        `每 {${cd} 秒} 及 [冲刺] 斩出 [月牙斩]`,
        `斩宽 {${toMeters(120 + lv * 22)}}，[贯穿] 整排正面敌群`,
      ];
    },
  }),
  makeUpgrade({
    id: 'critStarburst',
    name: '会心十字爆星',
    shortName: '爆星',
    tag: '雷弧',
    archetype: '雷弧',
    glyph: '✦',
    track: 'vfx',
    accentColor: '#fde047',
    maxLevel: 6,
    getEffectLines: (lv) => [
      `[暴击率] {+${lv * 8}%}，[暴击伤害] {+${lv * 28}%}`,
      `暴击命中引爆十字 [爆星] 范围 [溅射]`,
    ],
  }),
  makeUpgrade({
    id: 'prismBoomerang',
    name: '量子棱刃',
    shortName: '棱刃',
    tag: '刃阵',
    archetype: '刃阵',
    glyph: '⟁',
    track: 'vfx',
    accentColor: '#38f6ff',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const count = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(1.2, 2.7 - lv * 0.24).toFixed(1);
      return [
        `每 {${cd} 秒} 投出 {${count} 枚} 旋转 [棱刃]`,
        `沿弧线 [贯穿] 折返，往返两段切割路径`,
      ];
    },
  }),
  makeUpgrade({
    id: 'prismMortar',
    name: '星渊重炮',
    shortName: '重炮',
    tag: '爆破',
    archetype: '爆破',
    glyph: '✺',
    track: 'vfx',
    accentColor: '#ff6b4a',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const shells = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(1.85, 3.8 - lv * 0.32).toFixed(1);
      return [
        `每 {${cd} 秒} 轰击敌群最密处 {${shells} 发} [重炮]`,
        `落地引爆 {${toMeters(125 + lv * 18)}} 双层 [爆破] 与 [灼烧] 残环`,
      ];
    },
  }),
  makeUpgrade({
    id: 'mirrorTurret',
    name: '光棱折镜',
    shortName: '折镜',
    tag: '光束',
    archetype: '光束',
    glyph: '⬨',
    track: 'vfx',
    accentColor: '#7dd3fc',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const turrets = Math.min(4, 1 + Math.floor((lv + 1) / 2));
      return [
        `场内部署 {${turrets} 座} 悬浮 [折镜] 节点自动点射`,
        `相邻 [折镜] 之间架起持续 [激光网] 灼烧穿行敌群`,
      ];
    },
  }),
  makeUpgrade({
    id: 'chronoNova',
    name: '时停脉波',
    shortName: '时停',
    tag: '极寒',
    archetype: '极寒',
    glyph: '◔',
    track: 'vfx',
    accentColor: '#818cf8',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(3.2, 6.4 - lv * 0.6).toFixed(1);
      const vuln = 22 + lv * 6;
      return [
        `每 {${cd} 秒} 释放 {${toMeters(240 + lv * 36)}} [时停] 震荡环`,
        `大幅 [减速] 敌群与敌弹，附加 {+${vuln}%} [易伤]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'prismMeteor',
    name: '棱镜光雨',
    shortName: '光雨',
    tag: '爆破',
    archetype: '爆破',
    glyph: '☄',
    track: 'vfx',
    accentColor: '#ff70a6',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const count = Math.min(5, 1 + Math.ceil((lv + 1) * 0.7));
      const cd = Math.max(1.8, 3.9 - lv * 0.34).toFixed(1);
      return [
        `每 {${cd} 秒} 呼唤 {${count} 道} 轨道光柱砸向密集区`,
        `落点炸开 {${toMeters(110 + lv * 16)}} 范围高额 [爆破] [伤害]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'resonanceRing',
    name: '脉冲共鸣环',
    shortName: '共鸣环',
    tag: '光束',
    archetype: '光束',
    glyph: '◎',
    track: 'vfx',
    accentColor: '#38e8ff',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(2.3, 4.9 - lv * 0.5).toFixed(1);
      const vuln = 18 + lv * 6;
      return [
        `每 {${cd} 秒} 展开 {${toMeters(250 + lv * 38)}} 共鸣波环，抹除环内敌弹`,
        `对波及目标造成 [伤害] 并施加 {+${vuln}%} [易伤]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'spectrumCannon',
    name: '折射光谱炮',
    shortName: '光谱炮',
    tag: '光束',
    archetype: '光束',
    glyph: '⟐',
    track: 'vfx',
    accentColor: '#f472ff',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const cd = Math.max(2.1, 4.6 - lv * 0.42).toFixed(1);
      const splits = Math.min(5, 2 + Math.ceil(lv * 0.55));
      return [
        `每 {${cd} 秒} 锁定首领或密集敌群射出全屏 [贯穿] [激光]`,
        `命中瞬间向四周 [折射] 出 {${splits} 道} 次级光束`,
      ];
    },
  }),
  makeUpgrade({
    id: 'auroraRibbon',
    name: '光子极光带',
    shortName: '极光带',
    tag: '刃阵',
    archetype: '刃阵',
    glyph: '〰',
    track: 'vfx',
    accentColor: '#4ade80',
    maxLevel: 5,
    getEffectLines: (lv) => [
      `航迹拖曳 {${(2.6 + lv * 0.5).toFixed(1)} 秒}、宽 {${toMeters(42 + lv * 8)}} 高能 [尾迹] 切割追敌`,
      `每 {${Math.max(1.4, 3.0 - lv * 0.3).toFixed(1)} 秒} 从光带甩出弧形 [月牙斩] 横扫`,
    ],
  }),

  // ---- 6 Brand-New High-Energy Tactical Skills ----
  makeUpgrade({
    id: 'railSpike',
    name: '磁轨穿刺针',
    shortName: '磁轨针',
    tag: '弹幕',
    archetype: '弹幕',
    glyph: '↣',
    track: 'vfx',
    accentColor: '#38f6ff',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const spikes = lv >= 5 ? 4 : lv >= 3 ? 3 : 2;
      const cd = Math.max(1.15, 2.5 - lv * 0.22).toFixed(1);
      return [
        `每 {${cd} 秒} 高速齐射 {${spikes} 枚} 超音速 [贯穿] 磁轨针`,
        `对重甲与精英额外附加 {+${20 + lv * 8}%} [破甲] 伤害`,
      ];
    },
  }),
  makeUpgrade({
    id: 'gravityWell',
    name: '脉冲牵引雷',
    shortName: '牵引雷',
    tag: '极寒',
    archetype: '极寒',
    glyph: '⊗',
    track: 'vfx',
    accentColor: '#60a5fa',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(3.0, 5.8 - lv * 0.52).toFixed(1);
      return [
        `每 {${cd} 秒} 向密集敌阵布放低温 [引力] 牵引雷，半径 {${toMeters(170 + lv * 26)}}`,
        `拉聚敌群 {1.4 秒} 后释放寒霜脉冲，[冻结] 并 [减速] {${38 + lv * 7}%}`,
      ];
    },
  }),
  makeUpgrade({
    id: 'solarFlare',
    name: '耀斑日珥炮',
    shortName: '日珥炮',
    tag: '爆破',
    archetype: '爆破',
    glyph: '☀',
    track: 'vfx',
    accentColor: '#ff7b2e',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const cd = Math.max(1.9, 4.1 - lv * 0.35).toFixed(1);
      return [
        `每 {${cd} 秒} 朝瞄准方向喷吐 {${toMeters(240 + lv * 32)}} 扇形等离子日珥浪`,
        `融毁正面护甲并留存 {${(2.2 + lv * 0.4).toFixed(1)} 秒} 高热 [灼烧] 焦土`,
      ];
    },
  }),
  makeUpgrade({
    id: 'phaseTurret',
    name: '折光追踪塔',
    shortName: '追踪塔',
    tag: '雷弧',
    archetype: '雷弧',
    glyph: '◬',
    track: 'vfx',
    accentColor: '#a78bfa',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const count = lv >= 4 ? 3 : lv >= 2 ? 2 : 1;
      const jumps = 2 + Math.floor(lv / 2);
      return [
        `在战区空投 {${count} 座} 悬浮哨塔，锁定高危目标连射折光 [电弧]`,
        `哨塔光束每次命中自动弹跳 {${jumps}} 名目标并叠加 [连锁]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'voidScythe',
    name: '虚空回旋镰',
    shortName: '回旋镰',
    tag: '刃阵',
    archetype: '刃阵',
    glyph: '☤',
    track: 'vfx',
    accentColor: '#e879f9',
    maxLevel: 6,
    getEffectLines: (lv) => {
      const count = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const cd = Math.max(1.7, 3.6 - lv * 0.3).toFixed(1);
      return [
        `每 {${cd} 秒} 放出 {${count} 把} 螺旋外扩的虚空巨镰，斩程 {${toMeters(220 + lv * 30)}}`,
        `命中生命低于 {30%} 目标造成额外 {+${30 + lv * 10}%} 处决 [伤害]`,
      ];
    },
  }),
  makeUpgrade({
    id: 'aegisPulse',
    name: '相位反震环',
    shortName: '反震环',
    tag: '生存',
    archetype: '生存',
    glyph: '◉',
    track: 'vfx',
    accentColor: '#34d399',
    maxLevel: 5,
    getEffectLines: (lv) => {
      const cd = Math.max(3.6, 7.0 - lv * 0.65).toFixed(1);
      return [
        `每 {${cd} 秒} 撑起 {${toMeters(195 + lv * 28)}} 反震能量环，弹开近敌并粉碎环内敌弹`,
        `每粉碎 {4 枚} 敌弹即回复 {${2 + lv} 点} 临时 [护盾]`,
      ];
    },
  }),

  // ==================== 16 大双技协同高阶融合 ====================
  makeUpgrade({
    id: 'fusionPermafrostStorm',
    name: '永冻雷暴',
    shortName: '永冻雷暴',
    tag: '融合',
    archetype: '雷弧',
    glyph: '⚡',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['chainLightning', 'frostNova'],
    getEffectLines: () => [
      `[冰环] 扫过 [冻结] 目标时瞬间引落满屏冰蓝连锁 [天雷]`,
      `对 [冻结] 敌人触发 {200%} 碎冰 [双倍爆伤]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionStellarCollapse',
    name: '恒星坍缩',
    shortName: '恒星坍缩',
    tag: '融合',
    archetype: '光束',
    glyph: '☀',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['singularity', 'orbitalLaser'],
    getEffectLines: () => [
      `[黑洞] 持续向四周扫射双轨旋转歼星 [激光]`,
      `奇点坍缩瞬间引爆大范围恒星 [爆破]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionSwarmPrismBurst',
    name: '蜂群棱爆',
    shortName: '蜂群棱爆',
    tag: '融合',
    archetype: '爆破',
    glyph: '❖',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['homingMissiles', 'splitPrism'],
    getEffectLines: () => [
      `[导弹] 命中裂变 {4 枚} [折射] 追踪棱弹继续索敌`,
      `次级棱弹命中同样引爆范围 [溅射] 伤害`,
    ],
  }),
  makeUpgrade({
    id: 'fusionSolarBladeTide',
    name: '烈阳刃潮',
    shortName: '烈阳刃潮',
    tag: '融合',
    archetype: '刃阵',
    glyph: '☽',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['supernovaSlash', 'plasmaWake'],
    getEffectLines: () => [
      `[月牙斩] 强化为双层巨幅烈阳斩击，斩宽与伤害大幅拉升`,
      `斩波掠过之处燃起持久 [灼烧] [火带]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionStarRingArray',
    name: '星环机阵',
    shortName: '星环机阵',
    tag: '融合',
    archetype: '光束',
    glyph: '✦',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['wingmanDrones', 'blades'],
    getEffectLines: () => [
      `[浮游机] 与 [旋刃] 之间拉起持续高能 [激光网] 切线`,
      `环绕战舰形成高速绞杀光幕，持续切碎近身敌潮`,
    ],
  }),
  makeUpgrade({
    id: 'fusionAnnihilationStar',
    name: '湮灭链星',
    shortName: '湮灭链星',
    tag: '融合',
    archetype: '雷弧',
    glyph: '✴',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['critStarburst', 'contagion'],
    getEffectLines: () => [
      `暴击 [爆星] 自动向周边扩散 [传染] 标记`,
      `[殉爆] 击破目标时再触发一次连锁超新星 [爆破]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionKaleidoBlades',
    name: '万花折刃',
    shortName: '万花折刃',
    tag: '融合',
    archetype: '刃阵',
    glyph: '⟁',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['prismBoomerang', 'mirrorTurret'],
    getEffectLines: () => [
      `[棱刃] 穿过 [折镜] 节点时 [折射] 分裂出 {3 道} [贯穿] [激光]`,
      `扩大斩击覆盖面并提升棱刃折返 [伤害]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionChronoJudgement',
    name: '震荡天罚',
    shortName: '震荡天罚',
    tag: '融合',
    archetype: '极寒',
    glyph: '✺',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['prismMortar', 'chronoNova'],
    getEffectLines: () => [
      `[时停] 脉波扩散时向受困敌群连落 {3 发} 共振 [重炮]`,
      `受 [易伤] 目标额外承受 {+40%} 重炮 [爆破] 伤害`,
    ],
  }),
  makeUpgrade({
    id: 'fusionMeteorStorm',
    name: '星瀑雷狱',
    shortName: '星瀑雷狱',
    tag: '融合',
    archetype: '爆破',
    glyph: '☄',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['prismMeteor', 'chainLightning'],
    getEffectLines: () => [
      `每道光雨落地引发范围 [爆破] 并向周边弹射连锁 [天雷]`,
      `光雨轰击 [伤害] 与爆炸 [范围] 提升 {+35%}`,
    ],
  }),
  makeUpgrade({
    id: 'fusionHarmonicTide',
    name: '万象共鸣潮',
    shortName: '万象共鸣',
    tag: '融合',
    archetype: '极寒',
    glyph: '◎',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['resonanceRing', 'chronoNova'],
    getEffectLines: () => [
      `共鸣波环叠加重度 [减速] 与 [易伤]，同时抹除环内敌弹`,
      `波环抵达最大半径时再引爆一轮全环共鸣 [爆破]`,
    ],
  }),
  makeUpgrade({
    id: 'fusionSevenRaySever',
    name: '七曜分光斩',
    shortName: '七曜分光',
    tag: '融合',
    archetype: '光束',
    glyph: '⟐',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['spectrumCannon', 'prismBoomerang'],
    getEffectLines: () => [
      `光谱主炮沿路径 [折射] 甩出 {3 枚} 自动折返 [棱刃]`,
      `主炮与次级 [激光] 的 [暴击伤害] 提高 {+45%}`,
    ],
  }),
  makeUpgrade({
    id: 'fusionAuroraCascade',
    name: '极光星辉瀑',
    shortName: '极光星辉',
    tag: '融合',
    archetype: '刃阵',
    glyph: '〰',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['auroraRibbon', 'supernovaSlash'],
    getEffectLines: () => [
      `极光带周期沿途斩出三连 [月牙斩] 并带起范围 [爆星] 冲击`,
      `光带持续切割 [伤害] 提升 {+55%}`,
    ],
  }),
  // ---- 4 Brand-New Dual-Skill Fusions ----
  makeUpgrade({
    id: 'fusionRailStorm',
    name: '磁轨风暴',
    shortName: '磁轨风暴',
    tag: '融合',
    archetype: '弹幕',
    glyph: '↣',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['railSpike', 'splitPrism'],
    getEffectLines: () => [
      `磁轨穿刺针每次 [贯穿] 敌人都在目标身后 [折射] 出 {4 枚} 高速裂弹`,
      `裂弹继承 {70%} 磁轨 [破甲] 伤害并触发连环穿透`,
    ],
  }),
  makeUpgrade({
    id: 'fusionCryoSingularity',
    name: '永寂寒渊',
    shortName: '永寂寒渊',
    tag: '融合',
    archetype: '极寒',
    glyph: '⊗',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['gravityWell', 'frostNova'],
    getEffectLines: () => [
      `牵引雷聚拢敌群后直接触发双倍半径绝对零度 [冰环] [冻结]`,
      `被 [冻结] 目标额外承受 {+45%} [易伤]，击破时碎冰炸裂`,
    ],
  }),
  makeUpgrade({
    id: 'fusionSolarReaper',
    name: '日珥死神',
    shortName: '日珥死神',
    tag: '融合',
    archetype: '刃阵',
    glyph: '☤',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['solarFlare', 'voidScythe'],
    getEffectLines: () => [
      `虚空回旋镰缠绕日珥烈焰，斩过路径引爆连串融甲 [爆破] 与 [灼烧]`,
      `残血处决阈值提升至 {38%}，触发处决返还 {20%} 巨镰冷却`,
    ],
  }),
  makeUpgrade({
    id: 'fusionAegisCitadel',
    name: '折光堡垒',
    shortName: '折光堡垒',
    tag: '融合',
    archetype: '生存',
    glyph: '◬',
    track: 'fusion',
    accentColor: '#ffd166',
    maxLevel: 1,
    isFusion: true,
    fusionPair: ['aegisPulse', 'phaseTurret'],
    getEffectLines: () => [
      `折光追踪塔同步释放小型反震 [护盾] 环，形成移动清弹防线`,
      `每清扫敌弹或护盾受击时，所有哨塔立刻齐射高伤反击 [激光]`,
    ],
  }),

  // ==================== 无限超频协议 (6，永不封顶) ====================
  makeUpgrade({
    id: 'infFirepower',
    name: '无尽火力超频',
    shortName: '火力超频',
    tag: '超频',
    archetype: '弹幕',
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
    archetype: '弹幕',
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
    archetype: '雷弧',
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
    archetype: '生存',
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
    archetype: '光束',
    glyph: '◈',
    track: 'infinite',
    accentColor: '#c084fc',
    maxLevel: 999,
    infinite: true,
    getEffectLines: (lv) => [
      `全技能 [范围] {+8%}（当前累计 {+${lv * 8}%}）`,
      `[潮晶] 收益 {+15%}（当前累计 {+${lv * 15}%}）`,
    ],
  }),
  makeUpgrade({
    id: 'infOverdrive',
    name: '无尽过载超频',
    shortName: '过载超频',
    tag: '超频',
    archetype: '爆破',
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
];

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.map((u) => u.id);

export const VFX_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.filter((u) => u.track === 'vfx').map(
  (u) => u.id,
);

export const FUSION_UPGRADE_DEFS: readonly UpgradeDef[] = UPGRADE_DEFS.filter((u) => u.isFusion);

export const INFINITE_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_DEFS.filter((u) => u.infinite).map(
  (u) => u.id,
);

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;

export interface FusionHint {
  readonly fusionId: UpgradeId;
  readonly fusionName: string;
  readonly partnerId: UpgradeId;
  readonly partnerName: string;
}

/**
 * Returns true if the player owns both halves of a fusion evolution and hasn't picked the fusion yet.
 */
export function isFusionUnlocked(fusionId: UpgradeId, build: ExtendedBuildLevels): boolean {
  const def = UPGRADE_MAP[fusionId];
  if (!def.isFusion || !def.fusionPair) return false;
  if (build[fusionId] >= def.maxLevel) return false;
  const [a, b] = def.fusionPair;
  return build[a] >= 1 && build[b] >= 1;
}

/**
 * If candidate `id` is Half B of a fusion pair and the player ALREADY owns Half A (and doesn't own the fusion yet),
 * returns the fusion callout hint (`✦ 可与「Half A」融合 → Fusion Name`).
 */
export function getFusionHintForCandidate(
  id: UpgradeId,
  build: ExtendedBuildLevels,
): FusionHint | null {
  for (let i = 0; i < FUSION_UPGRADE_DEFS.length; i++) {
    const f = FUSION_UPGRADE_DEFS[i];
    if (!f.fusionPair || build[f.id] > 0) continue;
    const [a, b] = f.fusionPair;
    if (id === a && build[b] >= 1) {
      return {
        fusionId: f.id,
        fusionName: f.name,
        partnerId: b,
        partnerName: UPGRADE_MAP[b].name,
      };
    }
    if (id === b && build[a] >= 1) {
      return {
        fusionId: f.id,
        fusionName: f.name,
        partnerId: a,
        partnerName: UPGRADE_MAP[a].name,
      };
    }
  }
  return null;
}
