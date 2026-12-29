import type { HullId } from './challenges.ts';
import type { GameModeId, SeededRng } from './modes.ts';
import type { CurseId, RelicId } from './relics.ts';
import {
  FUSION_UPGRADE_DEFS,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  type UpgradeArchetype,
  type UpgradeId,
} from './upgrades.ts';

/* ==================== 11 Hull Signature Overdrives (战舰专属终极过载) ==================== */

export type HullOverdriveKind =
  | 'prism_rain'
  | 'phantom_blink'
  | 'corona_beam'
  | 'singularity_overclock'
  | 'sky_swarm'
  | 'chrono_stasis'
  | 'crimson_reap'
  | 'sky_thunder_array'
  | 'absolute_bastion'
  | 'mirage_kaleidoscope'
  | 'event_horizon';

export interface HullOverdriveParams {
  // prism01: 6-way refracted split rain every N shots
  readonly splitEveryNShots?: number;
  readonly splitRayCount?: number;
  readonly splitRayDamageMult?: number;
  // auroraX: dash cooldown compressed to 0.35s + double aurora ripple
  readonly dashCooldownOverrideSec?: number;
  readonly dashAuroraWaveMult?: number;
  // heliosV: continuous wide scorching corona beam forward
  readonly coronaBeamWidthPx?: number;
  readonly coronaBeamLengthPx?: number;
  readonly coronaBeamDpsMult?: number;
  // hyperOmega: all skill cooldowns halved + automatic bullet-clearing pulses
  readonly skillCooldownMult?: number;
  readonly autoClearPulseIntervalSec?: number;
  readonly autoClearPulseRadiusPx?: number;
  readonly autoClearPulseDamageMult?: number;
  // valkyrieS: instant full swarm launch + rapid homing missile barrage
  readonly swarmInitialBurstCount?: number;
  readonly swarmMissileIntervalSec?: number;
  readonly swarmMissileSalvoCount?: number;
  readonly swarmMissileDamageMult?: number;
  // chronosK: 0.38x time dilation on enemies & enemy bullets + close auto-reflect
  readonly enemyTimeScale?: number;
  readonly enemyBulletTimeScale?: number;
  readonly autoReflectRadiusPx?: number;
  readonly reflectDamageMult?: number;
  // reaperV: +75% blade wave range + shield restore & duration extend per kill
  readonly bladeRangeMult?: number;
  readonly killShieldGain?: number;
  readonly killOverdriveExtendSec?: number;
  readonly maxExtendSec?: number;
  // tempestR: periodic multi-bolt chained sky lightning with guaranteed arc crits
  readonly lightningIntervalSec?: number;
  readonly lightningBoltsPerStrike?: number;
  readonly lightningChainJumps?: number;
  readonly lightningDamageMult?: number;
  readonly forceArcCrit?: boolean;
  // bastionM: 360-degree reflective energy dome + 8-way continuous bombardment
  readonly domeRadiusPx?: number;
  readonly domeReflectDamageMult?: number;
  readonly bombardmentDirections?: number;
  readonly bombardmentIntervalSec?: number;
  readonly bombardmentDamageMult?: number;
  // mirageN: instant 3 cooperative mirage turrets forming a geometric refracted lattice
  readonly spawnMirageTurretCount?: number;
  readonly mirageTurretDurationSec?: number;
  readonly crossLatticeDamageMult?: number;
  // novaX: forward super-blackhole devouring enemies/bullets + supernova collapse blast on end
  readonly blackholeForwardOffsetPx?: number;
  readonly blackholePullRadiusPx?: number;
  readonly blackholeDpsMult?: number;
  readonly blackholeAbsorbBullets?: boolean;
  readonly collapseBlastRadiusPx?: number;
  readonly collapseBlastDamageMult?: number;
}

export interface HullOverdriveSpec {
  readonly hullId: HullId;
  readonly kind: HullOverdriveKind;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly bannerTitle: string;
  readonly summary: string;
  readonly plainSummary: string;
  readonly params: HullOverdriveParams;
}

export const HULL_OVERDRIVE_SPECS: Record<HullId, HullOverdriveSpec> = {
  prism01: {
    hullId: 'prism01',
    kind: 'prism_rain',
    name: '全向折射棱镜雨',
    enName: 'OMNI PRISM RAIN',
    glyph: '◈',
    accentColor: '#20e3d0',
    bannerTitle: '终极过载：全向折射棱镜雨',
    summary: '[过载] 期间每 {3 发} 主炮自动向 {6 方向} 分裂高能 [折射] 光束',
    plainSummary: '过载期间每 3 发主炮自动向 6 方向分裂折射光束',
    params: {
      splitEveryNShots: 3,
      splitRayCount: 6,
      splitRayDamageMult: 0.65,
    },
  },
  auroraX: {
    hullId: 'auroraX',
    kind: 'phantom_blink',
    name: '幻影相位连闪',
    enName: 'PHANTOM PHASE BLINK',
    glyph: '»',
    accentColor: '#38e8ff',
    bannerTitle: '终极过载：幻影相位连闪',
    summary: '[过载] 期间 [冲刺冷却] 骤降至 {0.35 秒}，每次 [冲刺] 释放双倍极光残影波',
    plainSummary: '过载期间冲刺冷却降至 0.35 秒，冲刺释放双倍极光波',
    params: {
      dashCooldownOverrideSec: 0.35,
      dashAuroraWaveMult: 2.0,
    },
  },
  heliosV: {
    hullId: 'heliosV',
    kind: 'corona_beam',
    name: '日冕歼星主炮',
    enName: 'CORONA STARBREAKER',
    glyph: '✹',
    accentColor: '#ff8a3d',
    bannerTitle: '终极过载：日冕歼星主炮',
    summary: '[过载] 期间持续向前方倾泻巨宽日冕 [灼烧] 歼星主 [激光]',
    plainSummary: '过载期间持续向前喷射巨宽日冕灼烧歼星主光束',
    params: {
      coronaBeamWidthPx: 96,
      coronaBeamLengthPx: 920,
      coronaBeamDpsMult: 3.4,
    },
  },
  hyperOmega: {
    hullId: 'hyperOmega',
    kind: 'singularity_overclock',
    name: '奇点全频超频',
    enName: 'SINGULARITY OVERCLOCK',
    glyph: '✦',
    accentColor: '#ff52c8',
    bannerTitle: '终极过载：奇点全频超频',
    summary: '[过载] 期间全技能冷却再减半（{×0.5}），每 {0.85 秒} 自动炸开高频清弹脉波',
    plainSummary: '过载期间全技能冷却减半，自动释放高频清弹脉波',
    params: {
      skillCooldownMult: 0.5,
      autoClearPulseIntervalSec: 0.85,
      autoClearPulseRadiusPx: 260,
      autoClearPulseDamageMult: 1.35,
    },
  },
  valkyrieS: {
    hullId: 'valkyrieS',
    kind: 'sky_swarm',
    name: '天穹蜂群打击',
    enName: 'SKY SWARM BARRAGE',
    glyph: '⛨',
    accentColor: '#5eead4',
    bannerTitle: '终极过载：天穹蜂群打击',
    summary: '[过载] 瞬间起飞 {14 枚} 高速追踪蜂群 [导弹]，期间持续自动连射锁敌',
    plainSummary: '过载瞬间齐射满编追踪蜂群导弹，期间持续高速连射',
    params: {
      swarmInitialBurstCount: 14,
      swarmMissileIntervalSec: 0.45,
      swarmMissileSalvoCount: 5,
      swarmMissileDamageMult: 0.85,
    },
  },
  chronosK: {
    hullId: 'chronosK',
    kind: 'chrono_stasis',
    name: '绝对时滞领域',
    enName: 'ABSOLUTE STASIS FIELD',
    glyph: '◔',
    accentColor: '#818cf8',
    bannerTitle: '终极过载：绝对时滞领域',
    summary: '[过载] 期间敌群与敌弹陷入 {0.38×} [时停] 慢放，贴身敌弹自动反击弹回',
    plainSummary: '过载期间敌群与敌弹 0.38 倍慢放，近身弹幕自动弹反',
    params: {
      enemyTimeScale: 0.38,
      enemyBulletTimeScale: 0.38,
      autoReflectRadiusPx: 175,
      reflectDamageMult: 2.2,
    },
  },
  reaperV: {
    hullId: 'reaperV',
    kind: 'crimson_reap',
    name: '绯红血月收割',
    enName: 'CRIMSON BLOODMOON',
    glyph: '☤',
    accentColor: '#fb7185',
    bannerTitle: '终极过载：绯红血月收割',
    summary: '[过载] 期间裂解刃波 [范围] {+75%}，每次击杀回复 [护盾] 并延长 [过载] 时长',
    plainSummary: '过载期间刃波范围 +75%，击杀回复护盾并延长过载时长',
    params: {
      bladeRangeMult: 1.75,
      killShieldGain: 3,
      killOverdriveExtendSec: 0.14,
      maxExtendSec: 4.5,
    },
  },
  tempestR: {
    hullId: 'tempestR',
    kind: 'sky_thunder_array',
    name: '天穹雷暴阵',
    enName: 'SKY THUNDER ARRAY',
    glyph: '⚡',
    accentColor: '#38bdf8',
    bannerTitle: '终极过载：天穹雷暴阵',
    summary: '[过载] 期间每 {0.35 秒} 召落多道高压全屏连锁天雷，所有 [电弧] 强制 [暴击]',
    plainSummary: '过载期间每 0.35 秒召落多道高压全屏连锁天雷，所有电弧强制暴击',
    params: {
      lightningIntervalSec: 0.35,
      lightningBoltsPerStrike: 4,
      lightningChainJumps: 4,
      lightningDamageMult: 1.45,
      forceArcCrit: true,
    },
  },
  bastionM: {
    hullId: 'bastionM',
    kind: 'absolute_bastion',
    name: '绝对壁垒',
    enName: 'ABSOLUTE BASTION',
    glyph: '⬡',
    accentColor: '#fbbf24',
    bannerTitle: '终极过载：绝对壁垒',
    summary: '[过载] 开启即展开 {360°} 弹反能量穹顶，清除并反弹近身弹幕同时向 {8 方向} 持续轰炸',
    plainSummary: '开启即展开 360° 弹反能量穹顶，清除并反弹近身弹幕同时向 8 方向持续轰炸',
    params: {
      domeRadiusPx: 210,
      domeReflectDamageMult: 2.4,
      bombardmentDirections: 8,
      bombardmentIntervalSec: 0.42,
      bombardmentDamageMult: 1.35,
    },
  },
  mirageN: {
    hullId: 'mirageN',
    kind: 'mirage_kaleidoscope',
    name: '万象镜界',
    enName: 'MIRAGE KALEIDOSCOPE',
    glyph: '⟐',
    accentColor: '#e879f9',
    bannerTitle: '终极过载：万象镜界',
    summary: '[过载] 瞬间部署 {3 架} 协同折射分身炮台，所有主炮交织形成几何交叉 [折射] 光网',
    plainSummary: '瞬间部署 3 架协同折射分身炮台，所有主炮形成几何交叉光网',
    params: {
      spawnMirageTurretCount: 3,
      mirageTurretDurationSec: 6.5,
      crossLatticeDamageMult: 1.25,
    },
  },
  novaX: {
    hullId: 'novaX',
    kind: 'event_horizon',
    name: '事件视界',
    enName: 'EVENT HORIZON',
    glyph: '◉',
    accentColor: '#a855f7',
    bannerTitle: '终极过载：事件视界',
    summary: '[过载] 在前方撕开持续吞噬敌群与弹幕的超级 [黑洞]，结束时触发毁天灭地超新星坍缩 [爆破]',
    plainSummary: '在前方撕开持续吞噬敌群与弹幕的超级黑洞，结束时触发毁天灭地超新星坍缩爆裂',
    params: {
      blackholeForwardOffsetPx: 260,
      blackholePullRadiusPx: 380,
      blackholeDpsMult: 1.85,
      blackholeAbsorbBullets: true,
      collapseBlastRadiusPx: 460,
      collapseBlastDamageMult: 5.2,
    },
  },
};

export function getHullOverdriveSpec(hullId: HullId): HullOverdriveSpec {
  return HULL_OVERDRIVE_SPECS[hullId] ?? HULL_OVERDRIVE_SPECS.prism01;
}

/* ==================== 9 Daedalus-Tier Primary Weapon Evolutions (9 项主炮分支进化) ==================== */

/** Player levels that trigger a 3-pick-1 permanent primary weapon evolution draft. */
export const WEAPON_EVOLUTION_LEVELS = [5, 10] as const;

export type WeaponEvolutionId =
  | 'evo_prism_split'
  | 'evo_homing_arc'
  | 'evo_heavy_shatter'
  | 'evo_polarity_twin'
  | 'evo_overcharge_burst'
  | 'evo_ricochet_wall'
  | 'evo_execute_core'
  | 'evo_vortex_shell'
  | 'evo_tempo_ramp';

export interface WeaponEvolutionEffectSpec {
  // evo_prism_split
  readonly onHitSplitCount?: number;
  readonly onHitSplitDamageRatio?: number;
  // evo_homing_arc
  readonly homingTurnRateRadPerSec?: number;
  readonly rangeBonusPct?: number;
  // evo_heavy_shatter
  readonly bulletScaleMult?: number;
  readonly knockbackForce?: number;
  readonly armorShredBonus?: number;
  readonly armorShredSec?: number;
  // evo_polarity_twin
  readonly alternatingPolarityBurst?: boolean;
  readonly polarityTargetDamageBonus?: number;
  // evo_overcharge_burst
  readonly burstEveryNSalvos?: number;
  readonly burstBeamDamageMult?: number;
  readonly burstBeamPierceBonus?: number;
  // evo_ricochet_wall
  readonly ricochetCount?: number;
  readonly ricochetRadiusPx?: number;
  // evo_execute_core
  readonly executeHpRatio?: number;
  readonly executeBlastRadiusPx?: number;
  readonly executeBlastDamageMult?: number;
  // evo_vortex_shell
  readonly critVortexDurationSec?: number;
  readonly critVortexRadiusPx?: number;
  // evo_tempo_ramp
  readonly rampFireRatePerStack?: number;
  readonly rampCritPerStack?: number;
  readonly rampMaxStacks?: number;
  readonly rampDecaySec?: number;
}

export interface WeaponEvolutionDef {
  readonly id: WeaponEvolutionId;
  readonly code: string;
  readonly name: string;
  readonly enName: string;
  readonly archetype: UpgradeArchetype;
  readonly glyph: string;
  readonly accentColor: string;
  readonly summary: string;
  readonly effectLines: readonly string[];
  readonly flavor: string;
  readonly effects: WeaponEvolutionEffectSpec;
}

export const WEAPON_EVOLUTIONS: readonly WeaponEvolutionDef[] = [
  {
    id: 'evo_prism_split',
    code: 'EVO-01',
    name: '三棱裂束',
    enName: 'TRI-PRISM SPLIT',
    archetype: '光束',
    glyph: '✧',
    accentColor: '#f472ff',
    summary: '主炮命中后向两侧分裂 {2 道} 继承 {55%} [伤害] 的 [折射] 副束',
    effectLines: [
      '每次主炮命中自动在目标两侧分叉出 {2 道} [折射] 副束',
      '每道副束继承主炮 {55%} [伤害]，横扫后排脆皮阵线',
    ],
    flavor: '在炮口加装三面切光晶，一发点射就能在阵中撑开扇形网。',
    effects: {
      onHitSplitCount: 2,
      onHitSplitDamageRatio: 0.55,
    },
  },
  {
    id: 'evo_homing_arc',
    code: 'EVO-02',
    name: '磁导微追踪',
    enName: 'MAG-ARC HOMING',
    archetype: '弹幕',
    glyph: '◎',
    accentColor: '#38e8ff',
    summary: '全部主炮弹道获得智能弧线追踪修正，有效射程 {+25%}',
    effectLines: [
      '所有主炮射弹在飞行中自动修正弹道弧线咬住近邻敌机',
      '同步延长弹道存续与有效射程 {+25%}，大幅减少走位漏弹',
    ],
    flavor: '给常规光针补焊微型导引鳍，边缘擦过的斜弹会自己拐回目标咽喉。',
    effects: {
      homingTurnRateRadPerSec: 4.8,
      rangeBonusPct: 0.25,
    },
  },
  {
    id: 'evo_heavy_shatter',
    code: 'EVO-03',
    name: '重型碎甲弹',
    enName: 'HEAVY SHATTER ROUND',
    archetype: '爆破',
    glyph: '⬡',
    accentColor: '#ff8a3d',
    summary: '主炮弹体放大并强力击退，命中施加 {25%} [破甲] [易伤]',
    effectLines: [
      '主炮弹体尺寸放大 {+45%}，命中强力击退突脸小型与中型敌机',
      '击中目标附加 {4 秒} {+25%} [破甲] [易伤]，全武器集火更快融盾',
    ],
    flavor: '换成重装钨晶弹头，把突进先锋直接顶回阵后。',
    effects: {
      bulletScaleMult: 1.45,
      knockbackForce: 155,
      armorShredBonus: 0.25,
      armorShredSec: 4.0,
    },
  },
  {
    id: 'evo_polarity_twin',
    code: 'EVO-04',
    name: '双极共振齐射',
    enName: 'BIPOLAR RESONANCE SALVO',
    archetype: '雷弧',
    glyph: '⚡',
    accentColor: '#ffd166',
    summary: '主炮交替附带阳极与阴极共振爆点，对极性目标额外 {+55%} [伤害]',
    effectLines: [
      '主炮轮替打出阳极炽金与阴极深青共振点，命中炸开双极微爆',
      '对带极性护层或极性弹幕源目标额外造成 {+55%} [伤害]',
    ],
    flavor: '双路供电在枪膛里交替反相，专拆风暴区与首领的双极护膜。',
    effects: {
      alternatingPolarityBurst: true,
      polarityTargetDamageBonus: 0.55,
    },
  },
  {
    id: 'evo_overcharge_burst',
    code: 'EVO-05',
    name: '脉冲三连击',
    enName: 'OVERCHARGE PULSE BEAM',
    archetype: '光束',
    glyph: '⟐',
    accentColor: '#ff5d8f',
    summary: '每第 {4 轮} 主炮射出 {1 道} {240%} [伤害] 的超载 [贯穿] 巨束',
    effectLines: [
      '主炮每累计开火 {3 轮}，第 {4 轮} 升级为超载穿透巨束',
      '巨束造成 {240%} 主炮 [伤害] 并附带额外 {+6} [贯穿]',
    ],
    flavor: '三轮点射积蓄余压，第四拍把整条纵列连盾带壳穿成糖葫芦。',
    effects: {
      burstEveryNSalvos: 4,
      burstBeamDamageMult: 2.4,
      burstBeamPierceBonus: 6,
    },
  },
  {
    id: 'evo_ricochet_wall',
    code: 'EVO-06',
    name: '折射跳弹网',
    enName: 'RICOCHET LATTICE',
    archetype: '弹幕',
    glyph: '⟁',
    accentColor: '#7dd3fc',
    summary: '主炮命中后向 {4.8 米} 内下一目标自动弹射 {2 次}',
    effectLines: [
      '主炮弹体命中目标后不立刻消散，向 {240px}（{4.8 米}）内最近敌机跳弹',
      '单发至多连续弹射 {2 次}，密集敌群里化作自动弹球网',
    ],
    flavor: '用高弹性棱镜包覆弹芯，一枪打进怪堆就能来回切三刀。',
    effects: {
      ricochetCount: 2,
      ricochetRadiusPx: 240,
    },
  },
  {
    id: 'evo_execute_core',
    code: 'EVO-07',
    name: '斩杀晶核',
    enName: 'EXECUTION CORE',
    archetype: '刃阵',
    glyph: '☤',
    accentColor: '#f43f5e',
    summary: '主炮对生命低于 {28%} 的普通与精英直接 [处决] 并触发微型 [爆破]',
    effectLines: [
      '主炮命中血线跌破 {28%} 的非首领目标时直接触发即时 [处决]',
      '每次 [处决] 在目标位置炸开微型 [爆破] 波及邻近敌群',
    ],
    flavor: '在弹头里嵌了临界断路芯片，残血目标只要擦到边就会当场解体。',
    effects: {
      executeHpRatio: 0.28,
      executeBlastRadiusPx: 95,
      executeBlastDamageMult: 1.35,
    },
  },
  {
    id: 'evo_vortex_shell',
    code: 'EVO-08',
    name: '微奇点弹头',
    enName: 'MICRO-VORTEX SHELL',
    archetype: '极寒',
    glyph: '◉',
    accentColor: '#a855f7',
    summary: '主炮触发暴击时在落点展开 {0.6 秒} 牵引微涡聚拢周边敌群',
    effectLines: [
      '主炮打出暴击即在命中点撕开 {0.6 秒} 持续的微缩 [引力] 漩涡',
      '将 {130px} 半径内散兵拉向焦点，替 [爆破] 与贯穿光束喂出完美靶心',
    ],
    flavor: '高能会心会在弹着点留下瞬时重力洼地，把四散的小怪往一块扯。',
    effects: {
      critVortexDurationSec: 0.6,
      critVortexRadiusPx: 130,
    },
  },
  {
    id: 'evo_tempo_ramp',
    code: 'EVO-09',
    name: '狂热加速膛',
    enName: 'FRENZY RAMP BARREL',
    archetype: '弹幕',
    glyph: '»',
    accentColor: '#36f2b4',
    summary: '持续命中叠加 [射速] 与 [暴击率]，满层最高 {+45%} [射速] / {+18%} [暴击率]',
    effectLines: [
      '主炮每次命中叠加 1 层狂热预热（上限 {9 层}，断击 {2.2 秒} 后消退）',
      '每层提供 {+5%} [射速] 与 {+2%} [暴击率]，拉满后持续压制极其凶悍',
    ],
    flavor: '越打枪管越烫、射速越疯，只要咬住靶子就别松扳机。',
    effects: {
      rampFireRatePerStack: 0.05,
      rampCritPerStack: 0.02,
      rampMaxStacks: 9,
      rampDecaySec: 2.2,
    },
  },
];

export const ALL_WEAPON_EVOLUTION_IDS: readonly WeaponEvolutionId[] = WEAPON_EVOLUTIONS.map(
  (e) => e.id,
);

export const WEAPON_EVOLUTION_MAP: Record<WeaponEvolutionId, WeaponEvolutionDef> =
  Object.fromEntries(
    WEAPON_EVOLUTIONS.map((e) => [e.id, e]),
  ) as Record<WeaponEvolutionId, WeaponEvolutionDef>;

export function getWeaponEvolutionDef(id: WeaponEvolutionId): WeaponEvolutionDef {
  return WEAPON_EVOLUTION_MAP[id] ?? WEAPON_EVOLUTIONS[0];
}

export interface WeaponEvolutionAggregate {
  onHitSplitCount: number;
  onHitSplitDamageRatio: number;
  homingTurnRateRadPerSec: number;
  rangeBonusPct: number;
  bulletScaleMult: number;
  knockbackForce: number;
  armorShredBonus: number;
  armorShredSec: number;
  alternatingPolarityBurst: boolean;
  polarityTargetDamageBonus: number;
  burstEveryNSalvos: number;
  burstBeamDamageMult: number;
  burstBeamPierceBonus: number;
  ricochetCount: number;
  ricochetRadiusPx: number;
  executeHpRatio: number;
  executeBlastRadiusPx: number;
  executeBlastDamageMult: number;
  critVortexDurationSec: number;
  critVortexRadiusPx: number;
  rampFireRatePerStack: number;
  rampCritPerStack: number;
  rampMaxStacks: number;
  rampDecaySec: number;
}

export function createEmptyWeaponEvolutionAggregate(): WeaponEvolutionAggregate {
  return {
    onHitSplitCount: 0,
    onHitSplitDamageRatio: 0,
    homingTurnRateRadPerSec: 0,
    rangeBonusPct: 0,
    bulletScaleMult: 1,
    knockbackForce: 0,
    armorShredBonus: 0,
    armorShredSec: 0,
    alternatingPolarityBurst: false,
    polarityTargetDamageBonus: 0,
    burstEveryNSalvos: 0,
    burstBeamDamageMult: 1,
    burstBeamPierceBonus: 0,
    ricochetCount: 0,
    ricochetRadiusPx: 0,
    executeHpRatio: 0,
    executeBlastRadiusPx: 0,
    executeBlastDamageMult: 0,
    critVortexDurationSec: 0,
    critVortexRadiusPx: 0,
    rampFireRatePerStack: 0,
    rampCritPerStack: 0,
    rampMaxStacks: 0,
    rampDecaySec: 0,
  };
}

const EMPTY_WEAPON_EVO_AGG: Readonly<WeaponEvolutionAggregate> =
  createEmptyWeaponEvolutionAggregate();

/**
 * Aggregates owned primary weapon evolutions into a reusable flat struct (zero GC).
 */
export function computeWeaponEvolutionAggregate(
  ownedIds: readonly WeaponEvolutionId[],
  out: WeaponEvolutionAggregate = createEmptyWeaponEvolutionAggregate(),
): WeaponEvolutionAggregate {
  Object.assign(out, EMPTY_WEAPON_EVO_AGG);

  for (let i = 0; i < ownedIds.length; i++) {
    const def = WEAPON_EVOLUTION_MAP[ownedIds[i]];
    if (!def) continue;
    const e = def.effects;
    if (e.onHitSplitCount) out.onHitSplitCount += e.onHitSplitCount;
    if (e.onHitSplitDamageRatio) {
      out.onHitSplitDamageRatio = Math.max(out.onHitSplitDamageRatio, e.onHitSplitDamageRatio);
    }
    if (e.homingTurnRateRadPerSec) out.homingTurnRateRadPerSec += e.homingTurnRateRadPerSec;
    if (e.rangeBonusPct) out.rangeBonusPct += e.rangeBonusPct;
    if (e.bulletScaleMult) out.bulletScaleMult *= e.bulletScaleMult;
    if (e.knockbackForce) out.knockbackForce += e.knockbackForce;
    if (e.armorShredBonus) out.armorShredBonus += e.armorShredBonus;
    if (e.armorShredSec) out.armorShredSec = Math.max(out.armorShredSec, e.armorShredSec);
    if (e.alternatingPolarityBurst) out.alternatingPolarityBurst = true;
    if (e.polarityTargetDamageBonus) {
      out.polarityTargetDamageBonus += e.polarityTargetDamageBonus;
    }
    if (e.burstEveryNSalvos) {
      out.burstEveryNSalvos =
        out.burstEveryNSalvos === 0
          ? e.burstEveryNSalvos
          : Math.min(out.burstEveryNSalvos, e.burstEveryNSalvos);
    }
    if (e.burstBeamDamageMult) {
      out.burstBeamDamageMult = Math.max(out.burstBeamDamageMult, e.burstBeamDamageMult);
    }
    if (e.burstBeamPierceBonus) out.burstBeamPierceBonus += e.burstBeamPierceBonus;
    if (e.ricochetCount) out.ricochetCount += e.ricochetCount;
    if (e.ricochetRadiusPx) out.ricochetRadiusPx = Math.max(out.ricochetRadiusPx, e.ricochetRadiusPx);
    if (e.executeHpRatio) out.executeHpRatio = Math.max(out.executeHpRatio, e.executeHpRatio);
    if (e.executeBlastRadiusPx) {
      out.executeBlastRadiusPx = Math.max(out.executeBlastRadiusPx, e.executeBlastRadiusPx);
    }
    if (e.executeBlastDamageMult) {
      out.executeBlastDamageMult = Math.max(out.executeBlastDamageMult, e.executeBlastDamageMult);
    }
    if (e.critVortexDurationSec) {
      out.critVortexDurationSec = Math.max(out.critVortexDurationSec, e.critVortexDurationSec);
    }
    if (e.critVortexRadiusPx) {
      out.critVortexRadiusPx = Math.max(out.critVortexRadiusPx, e.critVortexRadiusPx);
    }
    if (e.rampFireRatePerStack) out.rampFireRatePerStack += e.rampFireRatePerStack;
    if (e.rampCritPerStack) out.rampCritPerStack += e.rampCritPerStack;
    if (e.rampMaxStacks) out.rampMaxStacks = Math.max(out.rampMaxStacks, e.rampMaxStacks);
    if (e.rampDecaySec) out.rampDecaySec = Math.max(out.rampDecaySec, e.rampDecaySec);
  }

  return out;
}

/**
 * Picks up to `count` unowned primary weapon evolutions deterministically.
 */
export function rollWeaponEvolutionChoices(
  ownedIds: readonly WeaponEvolutionId[],
  rng: SeededRng,
  count = 3,
): WeaponEvolutionDef[] {
  const owned = new Set<WeaponEvolutionId>(ownedIds);
  const candidates = WEAPON_EVOLUTIONS.filter((e) => !owned.has(e.id));
  return rng.pickManyUnique(candidates, count);
}

/* ==================== 8 Timed Tactical Contracts (8 项限时战术悬赏) ==================== */

export type TacticalContractId =
  | 'contract_graze_master'
  | 'contract_polarity_eater'
  | 'contract_flawless_storm'
  | 'contract_landmark_claim'
  | 'contract_elite_hunter'
  | 'contract_combo_frenzy'
  | 'contract_pulse_impact'
  | 'contract_limit_harvest';

export type TacticalContractMetric =
  | 'graze'
  | 'polarity_absorb'
  | 'no_hit_kills'
  | 'landmark_clear'
  | 'elite_kills'
  | 'combo_reach'
  | 'pulse_hits'
  | 'pickups_collected';

export interface TacticalContractReward {
  readonly dust: number;
  readonly shards: number;
  readonly overdriveFillPct?: number;
  readonly phaseShieldCharges?: number;
  readonly xpRatio?: number;
  readonly healPct?: number;
}

export interface TacticalContractDef {
  readonly id: TacticalContractId;
  readonly code: string;
  readonly name: string;
  readonly enName: string;
  readonly metric: TacticalContractMetric;
  readonly target: number;
  readonly durationSec: number;
  readonly failOnHit?: boolean;
  readonly minWave: number;
  readonly glyph: string;
  readonly accentColor: string;
  readonly objectiveText: string;
  readonly rewardText: string;
  readonly reward: TacticalContractReward;
}

export const TACTICAL_CONTRACTS: readonly TacticalContractDef[] = [
  {
    id: 'contract_graze_master',
    code: 'CTR-01',
    name: '擦弹宗师',
    enName: 'GRAZE MASTER',
    metric: 'graze',
    target: 6,
    durationSec: 18,
    minWave: 1,
    glyph: '⚡',
    accentColor: '#38e8ff',
    objectiveText: '18 秒内贴身擦弹 6 次',
    rewardText: '+55 碎屑 / +18 潮晶 / 过载 +45%',
    reward: {
      dust: 55,
      shards: 18,
      overdriveFillPct: 0.45,
    },
  },
  {
    id: 'contract_polarity_eater',
    code: 'CTR-02',
    name: '双极吞噬者',
    enName: 'POLARITY DEVOURER',
    metric: 'polarity_absorb',
    target: 4,
    durationSec: 20,
    minWave: 1,
    glyph: '◈',
    accentColor: '#ffd166',
    objectiveText: '20 秒内相位吸收 4 颗极性弹',
    rewardText: '+60 碎屑 / +22 潮晶 / 相位盾 +1',
    reward: {
      dust: 60,
      shards: 22,
      phaseShieldCharges: 1,
    },
  },
  {
    id: 'contract_flawless_storm',
    code: 'CTR-03',
    name: '无伤风暴',
    enName: 'FLAWLESS STORM',
    metric: 'no_hit_kills',
    target: 70,
    durationSec: 18,
    failOnHit: true,
    minWave: 1,
    glyph: '✹',
    accentColor: '#ff5d8f',
    objectiveText: '18 秒内零受击击破 70 名敌机',
    rewardText: '+75 碎屑 / +26 潮晶 / 经验 +35%',
    reward: {
      dust: 75,
      shards: 26,
      xpRatio: 0.35,
    },
  },
  {
    id: 'contract_landmark_claim',
    code: 'CTR-04',
    name: '地标夺取',
    enName: 'LANDMARK SEIZURE',
    metric: 'landmark_clear',
    target: 1,
    durationSec: 22,
    minWave: 1,
    glyph: '▼',
    accentColor: '#36f2b4',
    objectiveText: '22 秒内占领 1 座信标或摧毁 1 座裂隙',
    rewardText: '+65 碎屑 / +24 潮晶 / 生命 +20%',
    reward: {
      dust: 65,
      shards: 24,
      healPct: 0.2,
    },
  },
  {
    id: 'contract_elite_hunter',
    code: 'CTR-05',
    name: '精英猎手',
    enName: 'ELITE HUNTER',
    metric: 'elite_kills',
    target: 2,
    durationSec: 22,
    minWave: 2,
    glyph: '⬡',
    accentColor: '#fb7185',
    objectiveText: '22 秒内击破 2 名带词缀精英',
    rewardText: '+80 碎屑 / +30 潮晶 / 过载 +35%',
    reward: {
      dust: 80,
      shards: 30,
      overdriveFillPct: 0.35,
    },
  },
  {
    id: 'contract_combo_frenzy',
    code: 'CTR-06',
    name: '连击狂潮',
    enName: 'COMBO FRENZY',
    metric: 'combo_reach',
    target: 120,
    durationSec: 18,
    minWave: 2,
    glyph: '∞',
    accentColor: '#facc15',
    objectiveText: '18 秒内达成 120 连击',
    rewardText: '+60 碎屑 / +20 潮晶 / 过载 +50%',
    reward: {
      dust: 60,
      shards: 20,
      overdriveFillPct: 0.5,
    },
  },
  {
    id: 'contract_pulse_impact',
    code: 'CTR-07',
    name: '脉冲重击',
    enName: 'PULSE IMPACT',
    metric: 'pulse_hits',
    target: 25,
    durationSec: 18,
    minWave: 1,
    glyph: '◎',
    accentColor: '#60a5fa',
    objectiveText: '18 秒内用主动脉冲命中 25 名敌机',
    rewardText: '+55 碎屑 / +18 潮晶 / 相位盾 +1',
    reward: {
      dust: 55,
      shards: 18,
      phaseShieldCharges: 1,
    },
  },
  {
    id: 'contract_limit_harvest',
    code: 'CTR-08',
    name: '极限收割',
    enName: 'LIMIT HARVEST',
    metric: 'pickups_collected',
    target: 45,
    durationSec: 18,
    minWave: 1,
    glyph: '✦',
    accentColor: '#4ade80',
    objectiveText: '18 秒内拾取 45 颗经验或碎屑',
    rewardText: '+70 碎屑 / +16 潮晶 / 经验 +25%',
    reward: {
      dust: 70,
      shards: 16,
      xpRatio: 0.25,
    },
  },
];

export const ALL_TACTICAL_CONTRACT_IDS: readonly TacticalContractId[] = TACTICAL_CONTRACTS.map(
  (c) => c.id,
);

export const TACTICAL_CONTRACT_MAP: Record<TacticalContractId, TacticalContractDef> =
  Object.fromEntries(
    TACTICAL_CONTRACTS.map((c) => [c.id, c]),
  ) as Record<TacticalContractId, TacticalContractDef>;

export function getTacticalContractDef(id: TacticalContractId): TacticalContractDef {
  return TACTICAL_CONTRACT_MAP[id] ?? TACTICAL_CONTRACTS[0];
}

export function rollTacticalContract(
  wave: number,
  rng: SeededRng,
  excludeId?: TacticalContractId | null,
): TacticalContractDef {
  const w = Math.max(1, Math.floor(wave));
  const eligible = TACTICAL_CONTRACTS.filter((c) => c.minWave <= w && c.id !== excludeId);
  if (eligible.length > 0) {
    return rng.pick(eligible);
  }
  return rng.pick(TACTICAL_CONTRACTS);
}

/* ==================== Zero-GC DPS Damage Source Table (固定容量伤害源表) ==================== */

export const MAX_DAMAGE_SOURCES = 64;

export type BuiltinDamageSourceId =
  | 'primary'
  | 'blades'
  | 'contagion'
  | 'polarityCounter'
  | 'tacticalPulse'
  | 'refractPillar'
  | 'hullOverdrive'
  | 'relicEffect'
  | 'weaponEvolution'
  | 'fusionGeneric';

export type DamageSourceId = BuiltinDamageSourceId | UpgradeId;

export type DamageSourceCategory = 'core' | 'vfx' | 'fusion' | 'system';

export interface DamageSourceMeta {
  readonly index: number;
  readonly id: DamageSourceId;
  readonly name: string;
  readonly shortName: string;
  readonly category: DamageSourceCategory;
  readonly archetype: UpgradeArchetype;
  readonly glyph: string;
  readonly accentColor: string;
}

// Fixed indices 0..5 match core combat telemetry slots verbatim.
export const DMG_SRC_PRIMARY = 0;
export const DMG_SRC_BLADES = 1;
export const DMG_SRC_CONTAGION = 2;
export const DMG_SRC_POLARITY_COUNTER = 3;
export const DMG_SRC_TACTICAL_PULSE = 4;
export const DMG_SRC_REFRACT_PILLAR = 5;

const CORE_DAMAGE_SOURCES: readonly Omit<DamageSourceMeta, 'index'>[] = [
  {
    id: 'primary',
    name: '主炮火力',
    shortName: '主炮',
    category: 'core',
    archetype: '弹幕',
    glyph: '◈',
    accentColor: '#ffd166',
  },
  {
    id: 'blades',
    name: '旋刃阵列',
    shortName: '旋刃',
    category: 'core',
    archetype: '刃阵',
    glyph: '✦',
    accentColor: '#ff70c8',
  },
  {
    id: 'contagion',
    name: '传染殉爆',
    shortName: '传染',
    category: 'core',
    archetype: '雷弧',
    glyph: '◈',
    accentColor: '#ff3df0',
  },
  {
    id: 'polarityCounter',
    name: '双极反击光矛',
    shortName: '极性反击',
    category: 'core',
    archetype: '光束',
    glyph: '⚡',
    accentColor: '#38f6ff',
  },
  {
    id: 'tacticalPulse',
    name: '战术脉冲与冲刺',
    shortName: '脉冲冲刺',
    category: 'core',
    archetype: '极寒',
    glyph: '◎',
    accentColor: '#38bdf8',
  },
  {
    id: 'refractPillar',
    name: '折光棱柱折射',
    shortName: '棱柱折射',
    category: 'core',
    archetype: '光束',
    glyph: '⬨',
    accentColor: '#7dd3fc',
  },
];

const EXTRA_SYSTEM_DAMAGE_SOURCES: readonly Omit<DamageSourceMeta, 'index'>[] = [
  {
    id: 'hullOverdrive',
    name: '战舰终极过载',
    shortName: '终极过载',
    category: 'system',
    archetype: '光束',
    glyph: '❖',
    accentColor: '#ff5d8f',
  },
  {
    id: 'relicEffect',
    name: '棱镜奇物触发',
    shortName: '奇物特效',
    category: 'system',
    archetype: '雷弧',
    glyph: '⬡',
    accentColor: '#c084fc',
  },
  {
    id: 'weaponEvolution',
    name: '主炮分支特效',
    shortName: '主炮进化',
    category: 'system',
    archetype: '弹幕',
    glyph: '✧',
    accentColor: '#f472ff',
  },
  {
    id: 'fusionGeneric',
    name: '高阶融合共鸣',
    shortName: '融合共鸣',
    category: 'fusion',
    archetype: '光束',
    glyph: '☀',
    accentColor: '#ffd166',
  },
];

const VFX_DAMAGE_SOURCES: readonly Omit<DamageSourceMeta, 'index'>[] = UPGRADE_DEFS.filter(
  (u) => u.track === 'vfx',
).map((u) => ({
  id: u.id,
  name: u.name,
  shortName: u.shortName,
  category: 'vfx' as const,
  archetype: u.archetype,
  glyph: u.glyph,
  accentColor: u.accentColor,
}));

const FUSION_DAMAGE_SOURCES: readonly Omit<DamageSourceMeta, 'index'>[] = FUSION_UPGRADE_DEFS.map(
  (u) => ({
    id: u.id,
    name: u.name,
    shortName: u.shortName,
    category: 'fusion' as const,
    archetype: u.archetype,
    glyph: u.glyph,
    accentColor: u.accentColor,
  }),
);

const ALL_RAW_SOURCES: readonly Omit<DamageSourceMeta, 'index'>[] = [
  ...CORE_DAMAGE_SOURCES,
  ...VFX_DAMAGE_SOURCES,
  ...FUSION_DAMAGE_SOURCES,
  ...EXTRA_SYSTEM_DAMAGE_SOURCES,
];

export const DAMAGE_SOURCE_META: readonly DamageSourceMeta[] = ALL_RAW_SOURCES.slice(
  0,
  MAX_DAMAGE_SOURCES,
).map((entry, idx) => ({
  ...entry,
  index: idx,
}));

export const DAMAGE_SOURCE_IDS: readonly DamageSourceId[] = DAMAGE_SOURCE_META.map((m) => m.id);

export const ACTIVE_DAMAGE_SOURCE_COUNT = DAMAGE_SOURCE_META.length;

const DAMAGE_SOURCE_INDEX_MAP: Readonly<Record<string, number>> = (() => {
  const map: Record<string, number> = {};
  for (let i = 0; i < DAMAGE_SOURCE_META.length; i++) {
    map[DAMAGE_SOURCE_META[i].id] = i;
  }
  // Map singular VfxDamageSource identifiers and non-VFX upgrades cleanly to canonical slots
  map.homingMissile = map.homingMissiles ?? DMG_SRC_PRIMARY;
  map.wingmanDrone = map.wingmanDrones ?? DMG_SRC_PRIMARY;
  map.fusion = map.fusionGeneric ?? DMG_SRC_PRIMARY;
  map.dashWave = DMG_SRC_TACTICAL_PULSE;
  map.chainAmp = DMG_SRC_CONTAGION;
  map.pierce = DMG_SRC_PRIMARY;
  map.multishot = DMG_SRC_PRIMARY;
  map.fireRate = DMG_SRC_PRIMARY;
  map.armorBreaker = DMG_SRC_PRIMARY;
  map.overdrive = map.hullOverdrive ?? DMG_SRC_PRIMARY;
  return map;
})();

export const DMG_SRC_HULL_OVERDRIVE = DAMAGE_SOURCE_INDEX_MAP.hullOverdrive ?? DMG_SRC_PRIMARY;
export const DMG_SRC_RELIC_EFFECT = DAMAGE_SOURCE_INDEX_MAP.relicEffect ?? DMG_SRC_PRIMARY;
export const DMG_SRC_WEAPON_EVO = DAMAGE_SOURCE_INDEX_MAP.weaponEvolution ?? DMG_SRC_PRIMARY;
export const DMG_SRC_FUSION_GENERIC = DAMAGE_SOURCE_INDEX_MAP.fusionGeneric ?? DMG_SRC_PRIMARY;

/**
 * Resolves any UpgradeId, VfxDamageSource, or built-in source key to a fixed
 * zero-GC index in `[0, MAX_DAMAGE_SOURCES)`. Defaults to `DMG_SRC_PRIMARY` (0).
 */
export function getDamageSourceIndex(upgradeId: DamageSourceId | UpgradeId | string): number {
  const direct = DAMAGE_SOURCE_INDEX_MAP[upgradeId];
  if (direct !== undefined) return direct;
  const upg = UPGRADE_MAP[upgradeId as UpgradeId];
  if (upg) {
    if (upg.id === 'blades') return DMG_SRC_BLADES;
    if (upg.id === 'contagion') return DMG_SRC_CONTAGION;
  }
  return DMG_SRC_PRIMARY;
}

/**
 * Returns immutable metadata for damage source index `idx` (clamps safely to slot 0).
 */
export function getDamageSourceMeta(idx: number): DamageSourceMeta {
  const i = idx | 0;
  if (i >= 0 && i < DAMAGE_SOURCE_META.length) {
    return DAMAGE_SOURCE_META[i];
  }
  return DAMAGE_SOURCE_META[DMG_SRC_PRIMARY];
}

/**
 * Allocates a fixed-capacity TypedArray buffer for zero-GC per-run damage accumulation.
 */
export function createDamageSourceBuffer(): Float64Array {
  return new Float64Array(MAX_DAMAGE_SOURCES);
}

/* ==================== 16 Post-Run Tactical Archetype Titles (16 种战后流派称号) ==================== */

export type RunTitleId =
  | 'bipolar_arbiter'
  | 'crimson_reaper'
  | 'sky_thunderlord'
  | 'absolute_zero_weaver'
  | 'blade_edge_master'
  | 'glass_singularity_ace'
  | 'refract_fortress'
  | 'endless_abyss_walker'
  | 'fusion_alchemist'
  | 'singularity_demolisher'
  | 'swarm_overlord'
  | 'bullet_deluge_gunner'
  | 'boss_slayer_sovereign'
  | 'aegis_bastion'
  | 'cursed_heretic'
  | 'prism_vanguard';

export type RunTitleTier = 'standard' | 'rare' | 'mythic';

export interface RunTitleBadge {
  readonly id: RunTitleId;
  readonly title: string;
  readonly enTitle: string;
  readonly subtitle: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly tier: RunTitleTier;
}

export interface RunTitleSummaryInput {
  readonly mode?: GameModeId;
  readonly hullId?: HullId;
  readonly wave: number;
  readonly kills?: number;
  readonly won?: boolean;
  readonly grazes?: number;
  readonly polarityAbsorbs?: number;
  readonly bossesDefeated?: number;
  readonly bossNoHitStreak?: number;
  readonly fusionsUnlocked?: number;
  readonly ownedRelics?: readonly RelicId[];
  readonly activeCurses?: readonly CurseId[];
  readonly activeChallengesCount?: number;
  readonly evolutionsPicked?: readonly WeaponEvolutionId[];
  readonly contractsCompleted?: number;
  /** Per-source damage totals indexed by `getDamageSourceIndex(...)`. */
  readonly damageBySource?: ArrayLike<number>;
  /** Optional explicit fallback archetype when `damageBySource` is empty. */
  readonly dominantArchetype?: UpgradeArchetype;
}

export const RUN_TITLE_CATALOG: readonly RunTitleBadge[] = [
  {
    id: 'bipolar_arbiter',
    title: '双极折射圣裁',
    enTitle: 'BIPOLAR ARBITER',
    subtitle: '以精准相位切换吞噬弹海，反手用极性光矛贯穿全场',
    glyph: '⚡',
    accentColor: '#38f6ff',
    tier: 'mythic',
  },
  {
    id: 'crimson_reaper',
    title: '绯红血月收割者',
    enTitle: 'CRIMSON BLOODMOON REAPER',
    subtitle: '贴身挥出巨幅裂解刃潮，在残血边缘越砍越稳',
    glyph: '☤',
    accentColor: '#fb7185',
    tier: 'rare',
  },
  {
    id: 'sky_thunderlord',
    title: '天穹雷暴之主',
    enTitle: 'SKY THUNDERLORD',
    subtitle: '高压电弧与传染殉爆织成全屏雷网，连击瞬间清空整波',
    glyph: '↯',
    accentColor: '#38e8ff',
    tier: 'rare',
  },
  {
    id: 'absolute_zero_weaver',
    title: '零度时停织者',
    enTitle: 'ZERO-STASIS WEAVER',
    subtitle: '用绝对寒霜与时停脉波锁死弹雨，把高速狂潮拖成慢镜',
    glyph: '❄',
    accentColor: '#67e8f9',
    tier: 'rare',
  },
  {
    id: 'blade_edge_master',
    title: '刀尖起舞宗师',
    enTitle: 'RAZOR GRAZE MASTER',
    subtitle: '数十次贴壳擦弹拉满过载节拍，把绝境弹幕走成独舞',
    glyph: '»',
    accentColor: '#20e3d0',
    tier: 'mythic',
  },
  {
    id: 'glass_singularity_ace',
    title: '孤锋玻璃奇点',
    enTitle: 'GLASS SINGULARITY ACE',
    subtitle: '抛弃厚甲冗余、顶着苛刻协议与黑契打穿高危星域',
    glyph: '◈',
    accentColor: '#ffd166',
    tier: 'mythic',
  },
  {
    id: 'refract_fortress',
    title: '折光炮击要塞',
    enTitle: 'REFRACT FORTRESS',
    subtitle: '纵横贯通光束借折光棱柱层层分叉，把战区化作光谱靶场',
    glyph: '⟐',
    accentColor: '#f472ff',
    tier: 'rare',
  },
  {
    id: 'endless_abyss_walker',
    title: '无尽深渊行者',
    enTitle: 'ENDLESS ABYSS WALKER',
    subtitle: '越过圣渊边界仍稳步深潜，在重构领主轮番高压下立住航线',
    glyph: '∞',
    accentColor: '#c084fc',
    tier: 'mythic',
  },
  {
    id: 'fusion_alchemist',
    title: '棱镜融合宗师',
    enTitle: 'PRISM FUSION SAVANT',
    subtitle: '多套双技高阶融合共振成网，火力输出彻底脱离常规量级',
    glyph: '☀',
    accentColor: '#ffd166',
    tier: 'mythic',
  },
  {
    id: 'singularity_demolisher',
    title: '奇点核爆统帅',
    enTitle: 'SINGULARITY DEMOLISHER',
    subtitle: '黑洞聚敌接重炮日珥连环核坍，每一波都只剩焦土',
    glyph: '✺',
    accentColor: '#ff7b2e',
    tier: 'rare',
  },
  {
    id: 'swarm_overlord',
    title: '天穹蜂群统御',
    enTitle: 'SKY SWARM OVERLORD',
    subtitle: '浮游子机、悬浮哨塔与追踪蜂群铺满空域，自动绞杀全图目标',
    glyph: '⛨',
    accentColor: '#5eead4',
    tier: 'rare',
  },
  {
    id: 'bullet_deluge_gunner',
    title: '饱和弹海炮手',
    enTitle: 'BULLET DELUGE GUNNER',
    subtitle: '以压倒性主炮射速、齐射与分支进化将敌潮正面淹没',
    glyph: '⫸',
    accentColor: '#ffe066',
    tier: 'rare',
  },
  {
    id: 'boss_slayer_sovereign',
    title: '巨核弑神猎手',
    enTitle: 'TITAN CORE SLAYER',
    subtitle: '面对十二领主压迫纹丝不乱，用精准爆发拆穿多层圣盾',
    glyph: '♛',
    accentColor: '#ffd166',
    tier: 'mythic',
  },
  {
    id: 'aegis_bastion',
    title: '不朽折光壁垒',
    enTitle: 'AEGIS CITADEL',
    subtitle: '靠循环相位盾与反震防线硬吃狂潮，在弹幕核心站如礁石',
    glyph: '✚',
    accentColor: '#36f2b4',
    tier: 'rare',
  },
  {
    id: 'cursed_heretic',
    title: '禁忌黑契行者',
    enTitle: 'FORBIDDEN PACT WALKER',
    subtitle: '主动背负多项星港禁令脚本，以险换命打出脱缰出力',
    glyph: '⊘',
    accentColor: '#ff477e',
    tier: 'mythic',
  },
  {
    id: 'prism_vanguard',
    title: '初棱破浪先锋',
    enTitle: 'PRISM VANGUARD',
    subtitle: '迎着初棱光潮正面突围，为下一轮极限构筑探明前线坐标',
    glyph: '◈',
    accentColor: '#38e8ff',
    tier: 'standard',
  },
];

export const RUN_TITLE_MAP: Record<RunTitleId, RunTitleBadge> = Object.fromEntries(
  RUN_TITLE_CATALOG.map((t) => [t.id, t]),
) as Record<RunTitleId, RunTitleBadge>;

/**
 * Evaluates post-run telemetry (damage breakdown, curses, polarity absorbs, grazes, mode, hull)
 * and awards the most fitting of the 16 specialized tactical titles.
 */
export function computeRunTitle(summary: RunTitleSummaryInput): RunTitleBadge {
  const wave = Math.max(1, Math.floor(summary.wave));
  const grazes = summary.grazes ?? 0;
  const polarityAbsorbs = summary.polarityAbsorbs ?? 0;
  const bossesDefeated = summary.bossesDefeated ?? 0;
  const bossNoHitStreak = summary.bossNoHitStreak ?? 0;
  const fusionsUnlocked = summary.fusionsUnlocked ?? 0;
  const curses = summary.activeCurses ?? [];
  const challengeCount = summary.activeChallengesCount ?? 0;

  let totalDamage = 0;
  let fusionDamage = 0;
  let polarityDamage = 0;
  let primaryDamage = 0;
  let swarmDamage = 0;
  let beamAndRefractDamage = 0;

  const archetypeTotals: Record<UpgradeArchetype, number> = {
    雷弧: 0,
    极寒: 0,
    光束: 0,
    爆破: 0,
    刃阵: 0,
    弹幕: 0,
    生存: 0,
  };

  const src = summary.damageBySource;
  if (src && src.length > 0) {
    const len = Math.min(src.length, DAMAGE_SOURCE_META.length);
    for (let i = 0; i < len; i++) {
      const val = src[i];
      if (!Number.isFinite(val) || val <= 0) continue;
      const meta = DAMAGE_SOURCE_META[i];
      totalDamage += val;
      archetypeTotals[meta.archetype] += val;

      if (meta.category === 'fusion') fusionDamage += val;
      if (i === DMG_SRC_POLARITY_COUNTER) polarityDamage += val;
      if (i === DMG_SRC_PRIMARY || i === DMG_SRC_WEAPON_EVO) primaryDamage += val;
      if (
        meta.id === 'wingmanDrones' ||
        meta.id === 'homingMissiles' ||
        meta.id === 'phaseTurret' ||
        meta.id === 'mirrorTurret' ||
        meta.id === 'fusionSwarmPrismBurst' ||
        meta.id === 'fusionStarRingArray'
      ) {
        swarmDamage += val;
      }
      if (meta.archetype === '光束' || i === DMG_SRC_REFRACT_PILLAR) {
        beamAndRefractDamage += val;
      }
    }
  }

  let dominantArchetype: UpgradeArchetype | null = summary.dominantArchetype ?? null;
  if (totalDamage > 0) {
    let bestArch: UpgradeArchetype = '弹幕';
    let bestVal = -1;
    const keys: readonly UpgradeArchetype[] = ['雷弧', '极寒', '光束', '爆破', '刃阵', '弹幕', '生存'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (archetypeTotals[k] > bestVal) {
        bestVal = archetypeTotals[k];
        bestArch = k;
      }
    }
    dominantArchetype = bestArch;
  }

  const hasGlassOrMonolith =
    curses.includes('glass_singularity') || curses.includes('monolith_oath');

  // 1. Pinnacle / signature playstyle overrides
  if ((hasGlassOrMonolith && wave >= 6) || (challengeCount >= 4 && wave >= 9)) {
    return RUN_TITLE_MAP.glass_singularity_ace;
  }
  if (curses.length >= 2 || (curses.length >= 1 && summary.won)) {
    return RUN_TITLE_MAP.cursed_heretic;
  }
  if (polarityAbsorbs >= 18 || (totalDamage > 0 && polarityDamage / totalDamage >= 0.2)) {
    return RUN_TITLE_MAP.bipolar_arbiter;
  }
  if ((summary.mode === 'endless' && wave >= 18) || wave >= 22) {
    return RUN_TITLE_MAP.endless_abyss_walker;
  }
  if (
    (summary.mode === 'bossRush' && (summary.won || bossesDefeated >= 6)) ||
    bossNoHitStreak >= 2 ||
    bossesDefeated >= 8
  ) {
    return RUN_TITLE_MAP.boss_slayer_sovereign;
  }
  if (grazes >= 45 || (grazes >= 25 && (summary.hullId === 'auroraX' || summary.hullId === 'chronosK'))) {
    return RUN_TITLE_MAP.blade_edge_master;
  }
  if (fusionsUnlocked >= 3 || (totalDamage > 0 && fusionDamage / totalDamage >= 0.35)) {
    return RUN_TITLE_MAP.fusion_alchemist;
  }

  // 2. Dominant combat archetype & hull-aligned mastery titles
  if (
    summary.hullId === 'valkyrieS' &&
    (totalDamage === 0 || swarmDamage / totalDamage >= 0.22)
  ) {
    return RUN_TITLE_MAP.swarm_overlord;
  }
  if (totalDamage > 0 && swarmDamage / totalDamage >= 0.3) {
    return RUN_TITLE_MAP.swarm_overlord;
  }
  if (
    dominantArchetype === '刃阵' ||
    (summary.hullId === 'reaperV' && wave >= 4)
  ) {
    return RUN_TITLE_MAP.crimson_reaper;
  }
  if (
    dominantArchetype === '雷弧' ||
    (summary.hullId === 'tempestR' && wave >= 4)
  ) {
    return RUN_TITLE_MAP.sky_thunderlord;
  }
  if (
    dominantArchetype === '极寒' ||
    (summary.hullId === 'chronosK' && wave >= 4)
  ) {
    return RUN_TITLE_MAP.absolute_zero_weaver;
  }
  if (
    dominantArchetype === '光束' ||
    (summary.hullId === 'mirageN' && wave >= 4) ||
    (totalDamage > 0 && beamAndRefractDamage / totalDamage >= 0.3)
  ) {
    return RUN_TITLE_MAP.refract_fortress;
  }
  if (
    dominantArchetype === '爆破' ||
    ((summary.hullId === 'heliosV' || summary.hullId === 'novaX') && wave >= 4)
  ) {
    return RUN_TITLE_MAP.singularity_demolisher;
  }
  if (
    dominantArchetype === '生存' ||
    (summary.hullId === 'bastionM' && wave >= 4)
  ) {
    return RUN_TITLE_MAP.aegis_bastion;
  }
  if (
    dominantArchetype === '弹幕' &&
    (wave >= 4 || (totalDamage > 0 && primaryDamage / totalDamage >= 0.45))
  ) {
    return RUN_TITLE_MAP.bullet_deluge_gunner;
  }

  return RUN_TITLE_MAP.prism_vanguard;
}
