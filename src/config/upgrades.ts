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
      const chance = 25 + lv * 7;
      const spreadM = toMeters(58 + lv * 11);
      const blastM = toMeters(64 + lv * 12);
      const targets = Math.min(4, 1 + Math.ceil(lv * 0.5));
      return [
        `主炮命中 {${chance}%} 概率挂染，感染目标阵亡向 {${spreadM}} 内传递最多 {${targets}} 名邻敌（不连锁无染白板）`,
        `引爆 {${blastM}} 范围 [传染] 殉爆冲击，等级越高扩散与殉爆威力越强`,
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
      `每级提供主炮 [贯穿] {+1}、基础火力 {+5}（累计 {+${lv * 5}}）与 [弹速] 提升`,
      `对重甲与首领 [破甲] 伤害每级 {+20%}（累计 {+${lv * 20}%}）`,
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
          `部署 {${count} 枚} 环绕 [旋刃]（上限 10 枚），高频切割近身敌潮`,
          `附带近身 [破甲] 护航与击退，后续升级叠加刃数与转速`,
        ];
      }
      return [
        `环绕 [旋刃] 增至 {${count} 枚}（上限 10 枚），高频切割近身敌潮`,
        `同步强化转速、切削 [范围] 与近身 [破甲] 护航 [伤害]`,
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
      `主炮 [齐射] 数每级 {+1 束}（累计额外 {+${lv} 束}），稳健扩束不稀释单发火力`,
      `同步微收窄弹幕散角，提升中近距集火命中密度`,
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
      `主炮 [射速] 累计 {+${lv * 16}%}（每级 {+16%} 线性稳定叠加）`,
      `主炮弹道速度每级 {+85} 像素/秒（累计 {+${lv * 85}}）`,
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
      `[磁吸] 拾取 [范围] 每级 {+35%}（累计 {+${lv * 35}%}）`,
      `[经验] 获取每级 {+14%}（累计 {+${lv * 14}%}）`,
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
      `[过载] 充能速率每级 {+18%}（累计 {+${lv * 18}%}）`,
      `[过载] 期间额外获得主炮 [射速] {+8%}（累计 {+${lv * 8}%}）`,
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
    getEffectLines: (lv) => {
      const heal = Number((4 + lv * 1.5).toFixed(1));
      return [
        `每击破 {20} 名目标或对首领/精英造成 {15%} 血量伤害，触发 [生命回复] {+${heal} 点}`,
        `修复晶球 [生命回复] 效果同步提升 {+${lv * 18}%}`,
      ];
    },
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
    getEffectLines: (lv) => {
      const waveShields = lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
      return [
        `每级受击减伤 {-8%}（累计 {-${lv * 8}%}）并强化反震 [伤害] 与 [范围]`,
        waveShields > 0
          ? `已额外获得每波 {+${waveShields} 层} 免伤相位 [护盾]（Lv.3 / Lv.5 各 +1 层）`
          : `达到 Lv.3 / Lv.5 额外获得每波 {+1 层} 免伤相位 [护盾]`,
      ];
    },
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
      const beams = lv >= 4 ? 3 : lv >= 2 ? 2 : 1;
      const cd = Math.max(2.0, 4.6 - lv * 0.46).toFixed(1);
      const rangeM = toMeters(Math.min(760, 520 + lv * 60));
      return [
        `每 {${cd} 秒} 发射 {${beams} 道} 旋转 [激光]（Lv.2 起 2 道 / Lv.4 起 3 道）`,
        `射程 {${rangeM}}（上限 {15.2 米}），沿扫射扇面持续高频 [灼烧]`,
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
      const cd = Math.max(3.2, 6.4 - lv * 0.62).toFixed(1);
      return [
        `每 {${cd} 秒} 投射 [黑洞] 卷吸周边敌群，[引力] 半径 {${toMeters(185 + lv * 28)}}`,
        `高频牵引持续造成核心 [伤害]，终结时引爆毁灭坍缩 [爆破]`,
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
      const cd = Number(Math.max(0.95, 2.3 - lv * 0.24).toFixed(2));
      return [
        `每 {${cd} 秒} 自动锁敌齐射 {${count} 枚} 追踪 [导弹]`,
        `命中目标爆出高伤可暴击范围 [溅射] [伤害]`,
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
      const cd = Math.max(1.8, 4.2 - lv * 0.45).toFixed(1);
      const freezeSec = Number((0.8 + lv * 0.15).toFixed(2));
      return [
        `每 {${cd} 秒} 扩散 {${toMeters(210 + lv * 42)}} [冰环]，造成高额寒霜 [伤害]`,
        `附带 {${freezeSec} 秒} 真实 [冻结] 控制，并令敌群持续 [减速] {${Math.min(76, 34 + lv * 8)}%}`,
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
      `移动与 [冲刺] 留下 {${(2.4 + lv * 0.55).toFixed(1)} 秒}、宽 {${toMeters(38 + lv * 7)}} 可暴击熔光 [尾迹]`,
      `敌群踏入即受高频熔光 [伤害]，离开尾迹后仍持续 {2.0 秒} [灼烧]`,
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
      const pct = 42 + lv * 8;
      return [
        `主炮命中 [折射] 分裂出 {${bolts} 枚} 次级光弹，真正继承主炮 {${pct}%} [伤害]`,
        lv >= 5 ? `已解锁裂弹 [贯穿] {2} 名目标` : `满级裂弹可 [贯穿] {2} 名目标`,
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
    getEffectLines: (lv) => {
      const drones = Math.min(5, 1 + lv);
      const pierce = lv >= 3 ? 3 : 2;
      return [
        `部署 {${drones} 架} 自主锁敌 [浮游机]（Lv.1 起 2 架），间隔 {${Math.max(0.22, 0.52 - lv * 0.06).toFixed(2)} 秒}`,
        `子机高能光束可 [贯穿] {${pierce}} 名目标，持续压制周边敌群`,
      ];
    },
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
      `[暴击率] {+${lv * 6}%}（每级 {+6%}），[暴击伤害] {+${lv * 20}%}（每级 {+20%}）`,
      `暴击命中触发高伤范围十字 [爆星] 冲击与可暴击 [溅射]`,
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
      const count = 2 + Math.floor((Math.max(1, lv) - 1) / 2);
      const cd = Math.max(1.2, 2.7 - lv * 0.24).toFixed(1);
      return [
        `每 {${cd} 秒} 投出 {${count} 枚} 旋转宽刃 [棱刃]（Lv.1 起 2 枚）`,
        `沿弧线 [贯穿] 往返双段切割，折返段额外获得 {+35%} [伤害]`,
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
      const shells = 1 + Math.floor(lv / 2);
      const cd = Math.max(1.4, 3.1 - lv * 0.28).toFixed(1);
      return [
        `每 {${cd} 秒} 轰击敌群最密处 {${shells} 发} [重炮]（Lv.2 / 4 / 6 增至 2 / 3 / 4 发）`,
        `落地引爆 {${toMeters(125 + lv * 18)}} 双层 [爆破] 与 [灼烧] 残环，主爆与残环皆可暴击`,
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
        `部署 {${turrets} 座} 高速巡航 [折镜] 塔自动点射，命中 [折射] 弹跳 {1 次}`,
        `相邻 [折镜] 间架起宽幅持续 [激光网] 切线，高频灼烧穿行敌群`,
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
      const cd = Math.max(2.4, 4.8 - lv * 0.46).toFixed(1);
      const vuln = 22 + lv * 6;
      return [
        `每 {${cd} 秒} 释放 {${toMeters(240 + lv * 36)}} 可暴击范围 [时停] 脉冲`,
        `大幅 [减速] 敌群与敌弹，并附加 {+${vuln}%} [易伤]`,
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
      const count = 2 + Math.floor(lv * 0.7);
      const cd = Math.max(1.4, 3.3 - lv * 0.32).toFixed(1);
      return [
        `每 {${cd} 秒} 呼唤 {${count} 道} 轨道光柱砸向密集敌阵`,
        `落点炸开 {${toMeters(108 + lv * 18)}} 范围高额 [爆破] [伤害]`,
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
      const cd = Math.max(1.8, 3.8 - lv * 0.38).toFixed(1);
      const vuln = 20 + lv * 6;
      return [
        `每 {${cd} 秒} 展开 {${toMeters(240 + lv * 38)}} 可暴击共鸣波环，抹除环内敌弹`,
        `对波及目标造成高频 [伤害] 并施加 {+${vuln}%} [易伤]`,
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
      const cd = Math.max(1.6, 3.6 - lv * 0.36).toFixed(1);
      const splits = Math.min(5, 2 + Math.ceil(lv * 0.6));
      return [
        `每 {${cd} 秒} 锁定首领或密集敌群射出强力 [贯穿] 光谱 [激光]`,
        `命中瞬间向四周 [折射] 出 {${splits} 道} 继承 {72%} 威力的次级光束`,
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
      `航迹拖曳 {${(2.6 + lv * 0.5).toFixed(1)} 秒}、宽 {${toMeters(42 + lv * 8)}} 可暴击极光 [尾迹] 切割追敌`,
      `每 {${Math.max(1.05, 2.5 - lv * 0.25).toFixed(1)} 秒} 自动锁定最近敌群方向甩出弧形 [月牙斩]`,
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
      const cd = Math.max(1.0, 2.2 - lv * 0.2).toFixed(1);
      return [
        `每 {${cd} 秒} 自动索敌高速齐射 {${spikes} 枚} 瞬发 [贯穿] 磁轨针`,
        `支持暴击并对重甲与精英额外附加 {+${20 + lv * 8}%} [破甲] 伤害`,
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
      const cd = Math.max(2.4, 4.5 - lv * 0.42).toFixed(1);
      return [
        `每 {${cd} 秒} 向密集敌阵布放低温 [引力] 牵引雷，半径 {${toMeters(170 + lv * 26)}}`,
        `拉聚敌群 {1.4 秒} 后坍缩引爆寒霜脉冲，触发真实 [冻结] 与 [减速] {${38 + lv * 7}%}`,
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
      const cd = Math.max(1.6, 3.4 - lv * 0.3).toFixed(1);
      return [
        `每 {${cd} 秒} 朝密集敌群喷吐 {${toMeters(240 + lv * 32)}} 等离子日珥浪与重型耀斑弹`,
        `融毁正面敌阵并留存 {${(2.2 + lv * 0.4).toFixed(1)} 秒} 高热可暴击 [灼烧] 焦土`,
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
      const interval = Math.max(0.38, 0.92 - lv * 0.1).toFixed(2);
      return [
        `部署 {${count} 座} 悬浮哨塔，每 {${interval} 秒} 锁定高危目标连射折光 [电弧]`,
        `哨塔光束命中自动弹跳 {${jumps}} 名目标并叠加 [连锁]`,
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
      const cd = Number(Math.max(1.35, 2.9 - lv * 0.26).toFixed(2));
      return [
        `每 {${cd} 秒} 甩出 {${count} 把} 虚空巨镰与紫电斩波，斩程 {${toMeters(220 + lv * 30)}}`,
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
      const cd = Math.max(2.6, 5.2 - lv * 0.5).toFixed(1);
      const baseShield = 6 + lv * 3;
      return [
        `每 {${cd} 秒} 撑起 {${toMeters(195 + lv * 28)}} 可暴击反震环，弹开近敌并粉碎环内敌弹`,
        `每次释放保底回复 {${baseShield} 点} 临时 [护盾]，每清 {1 枚} 敌弹再额外 {+3 点} [护盾]`,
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
      `[浮游机] 与最近 {2 枚} [旋刃] 间拉起持续高能 [激光网] 切线`,
      `环绕战舰形成高频绞杀光幕，按双方等级叠加切割 [伤害]`,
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
      `暴击 [爆星] 自动向周边扩散 [传染] 标记并强化可暴击爆伤`,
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
      `扩大斩击覆盖面并提升棱刃往返 [伤害] {+35%}`,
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
      `[时停] 脉波扩散时向受困密集敌群连落 {4 发} 共振 [重炮]`,
      `共振 [重炮] 享有高额 [爆破] 增伤并叠加 [时停] [易伤]，落地留存灼烧残环`,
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
      `光雨轰击 [伤害] 提升 {+45%}，爆炸 [范围] 扩大 {+35%}`,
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
      `共鸣波环叠加重度 [减速] 与额外 [易伤]，同时抹除环内敌弹`,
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
      `主炮与次级 [激光] [伤害] 提升 {+45%}，光束加宽且额外多折射 {+1 道}`,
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
      `极光带周期锁定最近敌群方向斩出三连 [月牙斩]，并在敌阵中心引爆 {3.3 米} [爆星] 冲击`,
      `斩波与光带持续切割 [伤害] 提升 {+55%}，覆盖宽度同步扩大`,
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
      `牵引雷聚拢敌群后坍缩引爆近双倍半径绝对零度 [冰环]，施加长效 [冻结] 与重度 [减速]`,
      `寒渊范围内敌群承受 {+45%} [易伤]（持续 {5 秒}），击破受控目标触发碎冰 [爆破]`,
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
      `[相位反震环] 释放时全部哨塔同步展开小型清弹 [护盾] 环，并每 {2.2 秒} 主动齐射反击 [激光]`,
      `清扫敌弹或护盾格挡受击瞬间，所有哨塔额外触发高伤反击 [激光] 齐射`,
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
      `[过载] 充能效率 {+15%}（当前累计 {+${lv * 15}%}）`,
      `[过载] 持续时长 {+0.6 秒}（当前累计 {+${(lv * 0.6).toFixed(1)} 秒}）`,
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
