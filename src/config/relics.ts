import {
  type ExtendedBuildLevels,
  UPGRADE_DEFS,
  type UpgradeArchetype,
} from './upgrades.ts';

/* ==================== 28 Prism Relics (棱镜奇物) ==================== */

export type RelicRarity = 'common' | 'rare' | 'abyssal';

export type RelicId =
  // 12 Common Relics
  | 'grazeCapacitor'
  | 'shatterPrism'
  | 'magSucker'
  | 'dashAftershock'
  | 'supplyBeacon'
  | 'chainInertia'
  | 'overdriveAfterglow'
  | 'refractiveAegis'
  | 'stardustDoubler'
  | 'refinedBloodCore'
  | 'precisionReticle'
  | 'emergencyEject'
  // 10 Rare Relics
  | 'twinBladeBlueprint'
  | 'critSuperconductor'
  | 'frostShatterCore'
  | 'thunderConductor'
  | 'xpLightSpear'
  | 'skipDividend'
  | 'rerollBlessing'
  | 'bloodlustOverclock'
  | 'antimatterShield'
  | 'prismCapacitor'
  // 6 Abyssal Relics
  | 'finalPrismCore'
  | 'chronoWarper'
  | 'infiniteLinkRing'
  | 'astralReaperOrder'
  | 'singularityHeart'
  | 'twinEcho';

/**
 * Structured rule-override parameters consumed directly by Simulation.
 * Every relic declares at least one concrete numeric or boolean modifier here.
 */
export interface RelicEffectSpec {
  // Graze & Overdrive
  readonly grazeOverdriveMultBonus?: number;
  readonly grazeHealAmount?: number;
  readonly grazeHealCooldownSec?: number;
  readonly overdriveEndClearRadius?: number;
  readonly overdriveEndNovaDamageMult?: number;
  readonly shieldBreakFreeOverdriveSec?: number;
  readonly shieldBreakCooldownSec?: number;
  // Crits & Armor Shred
  readonly critArmorShredBonus?: number;
  readonly critArmorShredSec?: number;
  readonly manualAimCritBonus?: number;
  readonly manualAimBulletSpeedBonus?: number;
  readonly overcritToCritDmgRatio?: number;
  // Pickups, Economy & Draft
  readonly pickupRadiusBonus?: number;
  readonly pickupFlySpeedBonus?: number;
  readonly extraBeaconsPerWave?: number;
  readonly stardustGainBonus?: number;
  readonly skipUpgradeDamageBonus?: number;
  readonly rerollWaveFireRateBonus?: number;
  readonly rerollWaveCritBonus?: number;
  readonly xpOrbSpearThreshold?: number;
  readonly xpSpearDamageMult?: number;
  readonly xpSpearPierce?: number;
  // Mobility, Shield & Survival
  readonly dashCooldownReduce?: number;
  readonly dashInvulnBonusSec?: number;
  readonly dashShockwaveDamageMult?: number;
  readonly wavePhaseShieldCharges?: number;
  readonly healPackMult?: number;
  readonly overhealToShieldRatio?: number;
  readonly overhealShieldCap?: number;
  readonly reviveCharges?: number;
  readonly reviveHealRatio?: number;
  readonly reviveClearBullets?: boolean;
  readonly reviveInvulnSec?: number;
  // Chain & Scaling
  readonly chainGraceBonusSec?: number;
  readonly chainDecaySlowPct?: number;
  readonly per100ChainDmgBonus?: number;
  readonly per100ChainDmgCap?: number;
  readonly lowSpeedChargeThreshold?: number;
  readonly stationaryChargeNextShotBonus?: number;
  readonly stationaryChargeMaxStacks?: number;
  // Archetype & Skill Overrides
  readonly dualCounterSpinBlades?: boolean;
  readonly outerBladeBonusCount?: number;
  readonly frostKillShatterRadius?: number;
  readonly frostKillShatterHpPct?: number;
  readonly arcChainBonus?: number;
  readonly arcCanCrit?: boolean;
  // Abyssal Rule Breakers
  readonly fusionDamageBonus?: number;
  readonly fusionCooldownReduce?: number;
  readonly autoChronoPulseIntervalSec?: number;
  readonly autoChronoPulseRadius?: number;
  readonly autoChronoClearBullets?: boolean;
  readonly synergyThresholdReduce?: number;
  readonly executeEnemyHpRatio?: number;
  readonly executeBossHpRatio?: number;
  readonly executeSpreadContagion?: boolean;
  readonly blastAndBlackholeRadiusBonus?: number;
  readonly blackholeAbsorbBullets?: boolean;
  readonly blackholeBulletEnergyGain?: number;
  readonly doubleTriggerChance?: number;
}

export interface RelicDef {
  readonly id: RelicId;
  readonly name: string;
  readonly enName: string;
  readonly rarity: RelicRarity;
  readonly glyph: string;
  readonly accentColor: string;
  readonly shopPrice: number;
  /** Rich-text effect summary using `[关键词]` and `{数值}` markup. */
  readonly summary: string;
  readonly effectLines: readonly string[];
  readonly flavor: string;
  readonly effects: RelicEffectSpec;
}

export const RELIC_RARITY_LABELS: Record<RelicRarity, string> = {
  common: '常规奇物',
  rare: '稀有奇物',
  abyssal: '圣渊奇物',
};

export const RELIC_RARITY_COLORS: Record<RelicRarity, string> = {
  common: '#38e8ff',
  rare: '#c084fc',
  abyssal: '#ffd166',
};

export const RELIC_DEFS: readonly RelicDef[] = [
  // ==================== 12 Common Relics ====================
  {
    id: 'grazeCapacitor',
    name: '擦弹电容',
    enName: 'GRAZE CAPACITOR',
    rarity: 'common',
    glyph: '⚡',
    accentColor: '#38e8ff',
    shopPrice: 45,
    summary: '贴身擦弹额外提供 {+100%} [过载] 充能，并微幅触发 [生命回复]',
    effectLines: [
      '擦弹获取的 [过载] 充能翻倍（{+100%}）',
      '每次有效擦弹回复 {1.5 点} 生命（内置 {0.35 秒} 冷却）',
    ],
    flavor: '把擦过装甲的余能直接灌进主电容，刀口舔血反而能回血。',
    effects: {
      grazeOverdriveMultBonus: 1.0,
      grazeHealAmount: 1.5,
      grazeHealCooldownSec: 0.35,
    },
  },
  {
    id: 'shatterPrism',
    name: '碎甲棱镜',
    enName: 'SHATTER PRISM',
    rarity: 'common',
    glyph: '⬡',
    accentColor: '#fb7185',
    shopPrice: 50,
    summary: '暴击命中附加 {4 秒} 破甲标记，目标承受 [伤害] 额外 {+25%}',
    effectLines: [
      '任意武器触发暴击时剥离目标外甲 {4 秒}',
      '破甲目标所受全来源 [伤害] 提高 {+25%}',
    ],
    flavor: '高能焦斑在甲板接缝处撕出裂纹，后续弹幕顺缝灌入。',
    effects: {
      critArmorShredBonus: 0.25,
      critArmorShredSec: 4,
    },
  },
  {
    id: 'magSucker',
    name: '磁暴吸盘',
    enName: 'MAG-SUCKER',
    rarity: 'common',
    glyph: '◎',
    accentColor: '#2ee6a6',
    shopPrice: 40,
    summary: '[磁吸] 拾取 [范围] {+55%}，[经验] 珠与碎屑飞向战舰提速 {+65%}',
    effectLines: [
      '全域拾取 [范围] 扩大 {+55%}',
      '经验结晶、星尘碎屑与修复晶球吸附飞行提速 {+65%}',
    ],
    flavor: '矿船清渣用的定向电磁圈，改接截击艇总线后连远角碎屑都不放过。',
    effects: {
      pickupRadiusBonus: 0.55,
      pickupFlySpeedBonus: 0.65,
    },
  },
  {
    id: 'dashAftershock',
    name: '冲刺余震',
    enName: 'DASH AFTERSHOCK',
    rarity: 'common',
    glyph: '»',
    accentColor: '#38bdf8',
    shopPrice: 48,
    summary: '[冲刺冷却] {-18%}，[冲刺] 无敌延长 {+0.25 秒}，落点释放震波',
    effectLines: [
      '[冲刺冷却] 缩短 {18%}，冲刺无敌帧延长 {+0.25 秒}',
      '[冲刺] 结束时炸开近身冲击波，推开小型单位并造成 {120%} 主炮 [伤害]',
    ],
    flavor: '紧急制动喷口改向外扩，刹停瞬间顺便把尾随的杂兵掀翻。',
    effects: {
      dashCooldownReduce: 0.18,
      dashInvulnBonusSec: 0.25,
      dashShockwaveDamageMult: 1.2,
    },
  },
  {
    id: 'supplyBeacon',
    name: '空投信标',
    enName: 'DROP BEACON',
    rarity: 'common',
    glyph: '▼',
    accentColor: '#4ade80',
    shopPrice: 52,
    summary: '每波开场必定额外投放 {+1 座} 战区补给舱或战术信标',
    effectLines: [
      '每个常规波次额外刷出 {+1 座} 战术信标或轨道补给舱',
      '可与异象及星港信标增幅叠加，大幅加快局内星尘与回复节奏',
    ],
    flavor: '盗频接入星港后勤轨道，只要坐标还活着，补给舱就会砸下来。',
    effects: {
      extraBeaconsPerWave: 1,
    },
  },
  {
    id: 'chainInertia',
    name: '连击惯性',
    enName: 'CHAIN INERTIA',
    rarity: 'common',
    glyph: '∞',
    accentColor: '#ffd166',
    shopPrice: 44,
    summary: '[连锁] 断连缓冲延长 {+2.5 秒}，断连前的连击条衰退放缓 {35%}',
    effectLines: [
      '[连锁] 断连保护窗口增加 {+2.5 秒}',
      '走位拉扯或转场空窗期不再轻易断连，稳住高倍率输出',
    ],
    flavor: '给火控计数器加了飞轮缓存，换边走位那两秒不会把连击归零。',
    effects: {
      chainGraceBonusSec: 2.5,
      chainDecaySlowPct: 0.35,
    },
  },
  {
    id: 'overdriveAfterglow',
    name: '过载余辉',
    enName: 'OVERDRIVE AFTERGLOW',
    rarity: 'common',
    glyph: '❖',
    accentColor: '#ff5d8f',
    shopPrice: 50,
    summary: '[过载] 结束瞬间释放 {8.4 米} 清弹震波，清除周边敌弹并造成范围重伤',
    effectLines: [
      '[过载] 倒计时归零时自动炸开 {8.4 米} 半径清弹震波',
      '抹除范围内敌方弹幕，并对波及敌群造成 {240%} 主炮 [爆破] 伤害',
    ],
    flavor: '反应堆泄压阀改朝外排，过载退出的那一刻反而是最安全的窗口。',
    effects: {
      overdriveEndClearRadius: 420,
      overdriveEndNovaDamageMult: 2.4,
    },
  },
  {
    id: 'refractiveAegis',
    name: '折光护盾',
    enName: 'REFRACTIVE AEGIS',
    rarity: 'common',
    glyph: '⛨',
    accentColor: '#60a5fa',
    shopPrice: 55,
    summary: '每波开始自动刷新 {1 层} 免伤相位 [护盾]，完整抵挡单次碰撞或弹幕',
    effectLines: [
      '进入新波次时补满 {1 层} 相位免伤 [护盾]',
      '抵挡单次任意数值的敌弹、激光或撞击伤害，不消耗本体血量',
    ],
    flavor: '薄薄一层折光膜扛不住连射，但足以替你吃下那发没躲开的狙击。',
    effects: {
      wavePhaseShieldCharges: 1,
    },
  },
  {
    id: 'stardustDoubler',
    name: '双倍碎屑',
    enName: 'STARDUST EXTRACTOR',
    rarity: 'common',
    glyph: '✦',
    accentColor: '#facc15',
    shopPrice: 46,
    summary: '局内击破与补给掉落的星尘碎屑获取量提升 {+45%}',
    effectLines: [
      '所有星尘碎屑掉落收益增加 {+45%}',
      '提前支撑商站扫货、奇物开箱与熔炉升星预算',
    ],
    flavor: '静电分选筛能把残骸里未汽化的高纯棱镜粉多扣出近一半。',
    effects: {
      stardustGainBonus: 0.45,
    },
  },
  {
    id: 'refinedBloodCore',
    name: '精炼血芯',
    enName: 'REFINED HEMOCORE',
    rarity: 'common',
    glyph: '♥',
    accentColor: '#34d399',
    shopPrice: 48,
    summary: '修复晶球 [生命回复] 翻倍（{×2}），满血溢出回复按 {100%} 转为临时 [护盾]',
    effectLines: [
      '拾取血包与修复晶球的回复量翻倍（{×2}）',
      '超出 [生命上限] 的回复量等额转为临时 [护盾]（上限 {60 点}）',
    ],
    flavor: '多余的纳米修补液不再浪费，直接硬化成一层临时外敷板。',
    effects: {
      healPackMult: 2.0,
      overhealToShieldRatio: 1.0,
      overhealShieldCap: 60,
    },
  },
  {
    id: 'precisionReticle',
    name: '精准准星',
    enName: 'PRECISION RETICLE',
    rarity: 'common',
    glyph: '⌖',
    accentColor: '#38f6ff',
    shopPrice: 46,
    summary: '手动瞄准时获得 [暴击率] {+20%} 与主炮 [弹速] {+25%}',
    effectLines: [
      '关闭自动索敌、使用手动瞄准时，主炮 [暴击率] {+20%}',
      '同步提升主炮 [弹速] {+25%}，远距点杀狙击手与信标更干脆',
    ],
    flavor: '关掉保守的辅助平滑算法后，火控直接把功率全压到弹口。',
    effects: {
      manualAimCritBonus: 0.2,
      manualAimBulletSpeedBonus: 0.25,
    },
  },
  {
    id: 'emergencyEject',
    name: '应急弹射',
    enName: 'EMERGENCY EJECT',
    rarity: 'common',
    glyph: '✚',
    accentColor: '#ff70a6',
    shopPrice: 60,
    summary: '单局濒死免死 {1 次}：回复 {35%} 生命、清空全屏敌弹并获得 {2.5 秒} 无敌',
    effectLines: [
      '承受致命伤害时触发紧急相移，保留生命并立即回复至 {35%}',
      '同步清空全屏敌方弹幕，附带 {2.5 秒} 无敌帧（每局触发 1 次）',
    ],
    flavor: '黑市改装的瞬移逃生舱，把整架机体连人带壳拽回半秒前的位置。',
    effects: {
      reviveCharges: 1,
      reviveHealRatio: 0.35,
      reviveClearBullets: true,
      reviveInvulnSec: 2.5,
    },
  },

  // ==================== 10 Rare Relics ====================
  {
    id: 'twinBladeBlueprint',
    name: '双环旋刃图谱',
    enName: 'TWIN-RING SCHEMATIC',
    rarity: 'rare',
    glyph: '✦',
    accentColor: '#ff70c8',
    shopPrice: 95,
    summary: '[旋刃] 阵列重构为内外逆向双环，外环额外增配 {+3 枚} 副刃',
    effectLines: [
      '[旋刃] 切换为内外双层逆向高速旋转结构',
      '外环额外生成 {+3 枚} 大半径副刃，近中距绞杀范围倍增',
    ],
    flavor: '旧船坞禁止实装的双逆转磁轨，理由是连维修机械臂都会被削断。',
    effects: {
      dualCounterSpinBlades: true,
      outerBladeBonusCount: 3,
    },
  },
  {
    id: 'critSuperconductor',
    name: '暴击超导芯',
    enName: 'OVERCRIT COIL',
    rarity: 'rare',
    glyph: '✴',
    accentColor: '#fde047',
    shopPrice: 105,
    summary: '[暴击率] 超出 {100%} 的溢出部分按 {1:2} 转化为超级 [暴击伤害]',
    effectLines: [
      '每溢出 {1%} [暴击率]，直接换算为 {+2%} 额外 [暴击伤害]',
      '堆满会心后收益不再浪费，后期数字直线拉爆',
    ],
    flavor: '超导线圈允许电流突破额定饱和点，溢出倍率直接烧穿目标核心。',
    effects: {
      overcritToCritDmgRatio: 2.0,
    },
  },
  {
    id: 'frostShatterCore',
    name: '冰晶碎裂核',
    enName: 'CRYO SHATTER CORE',
    rarity: 'rare',
    glyph: '❄',
    accentColor: '#67e8f9',
    shopPrice: 95,
    summary: '击杀 [冻结] 或 [减速] 目标触发 {2.9 米} 冰爆，造成目标 {22%} 最大生命伤害',
    effectLines: [
      '受 [冻结] 或 [减速] 影响的敌人阵亡时引发范围冰晶爆裂',
      '冰爆造成目标 {22%} 最大生命值 [爆破] 伤害，并向周边传染减速',
    ],
    flavor: '低温让棱镜晶格变脆，炸碎一只就会把整片密集阵型像玻璃一样掀翻。',
    effects: {
      frostKillShatterRadius: 145,
      frostKillShatterHpPct: 0.22,
    },
  },
  {
    id: 'thunderConductor',
    name: '雷霆导链器',
    enName: 'ARC CONDUCTOR',
    rarity: 'rare',
    glyph: '↯',
    accentColor: '#38e8ff',
    shopPrice: 98,
    summary: '全部 [电弧] 弹跳次数额外 {+3}，且 [电弧] 与 [天雷] 均可触发暴击',
    effectLines: [
      '所有雷弧系技能与哨塔的 [电弧] 链跳次数 {+3}',
      '解除电弧暴击限制，继承面板 [暴击率] 与 [暴击伤害]',
    ],
    flavor: '加装银镀导流尖端后，高压弧光开始主动往敌群最厚的地方钻。',
    effects: {
      arcChainBonus: 3,
      arcCanCrit: true,
    },
  },
  {
    id: 'xpLightSpear',
    name: '经验光矛',
    enName: 'XP LANCE ARRAY',
    rarity: 'rare',
    glyph: '⟐',
    accentColor: '#a6ff4d',
    shopPrice: 90,
    summary: '每拾取 {12 颗} [经验] 结晶，自动向最近高危目标射出高伤 [贯穿] 光矛',
    effectLines: [
      '累计吸入 {12 颗} 经验结晶即自动发射 1 道聚能光矛',
      '光矛优先锁精英与首领，造成 {360%} 主炮 [伤害] 并 [贯穿] {8} 名目标',
    ],
    flavor: '把刚抽进炉膛的经验晶粉直接压成弹丸，捡晶球本身就是火力循环。',
    effects: {
      xpOrbSpearThreshold: 12,
      xpSpearDamageMult: 3.6,
      xpSpearPierce: 8,
    },
  },
  {
    id: 'skipDividend',
    name: '跳过红利',
    enName: 'SKIP DIVIDEND',
    rarity: 'rare',
    glyph: '⏭',
    accentColor: '#ff9f43',
    shopPrice: 92,
    summary: '每跳过 {1 次} 升级协议，本局永久获得 [全伤害] {+16%}（无上限）',
    effectLines: [
      '升级界面选择「跳过」不再亏节奏，立即永久叠加 {+16%} [全伤害]',
      '搭配重随与禁用精挑核心技能，后期纯倍率极其凶悍',
    ],
    flavor: '多余配额折算成直供电能，不装杂件，全喂给现有的核心模组。',
    effects: {
      skipUpgradeDamageBonus: 0.16,
    },
  },
  {
    id: 'rerollBlessing',
    name: '重随祝福',
    enName: 'REROLL SURGE',
    rarity: 'rare',
    glyph: '↻',
    accentColor: '#c084fc',
    shopPrice: 88,
    summary: '每次重随 [协议] 额外获得本波 [射速] {+12%} 与 [暴击率] {+12%}（可叠加）',
    effectLines: [
      '当波每使用 1 次协议重随，立即获得 {+12%} [射速] 与 {+12%} [暴击率]',
      '加成持续至本波结束，首领波前连续刷卡可打出恐怖爆发窗口',
    ],
    flavor: '高频重载火控固件会顺带拉起整套武器总线的时钟频率。',
    effects: {
      rerollWaveFireRateBonus: 0.12,
      rerollWaveCritBonus: 0.12,
    },
  },
  {
    id: 'bloodlustOverclock',
    name: '嗜血超频',
    enName: 'BLOODLUST CLOCK',
    rarity: 'rare',
    glyph: '✹',
    accentColor: '#ff4757',
    shopPrice: 102,
    summary: '每累计 {100} [连锁] 永久获得 {+4%} [全伤害]，最高叠至 {+48%}',
    effectLines: [
      '每跨过 100 次连击里程碑，本局永久获得 {+4%} [全伤害]',
      '最多叠加 12 层（封顶 {+48%}），断连不会清除已叠层数',
    ],
    flavor: '记录仪把每次连杀的热曲线刻进芯片，打得越久炮口越烫。',
    effects: {
      per100ChainDmgBonus: 0.04,
      per100ChainDmgCap: 0.48,
    },
  },
  {
    id: 'antimatterShield',
    name: '反物质护盾',
    enName: 'ANTIMATTER AEGIS',
    rarity: 'rare',
    glyph: '◈',
    accentColor: '#ff52c8',
    shopPrice: 108,
    summary: '任意 [护盾] 破碎瞬间，立即触发 {4 秒} 免费 [过载]（内置 {10 秒} 冷却）',
    effectLines: [
      '相位盾或临时护盾被打碎时，立刻进入 {4 秒} 免费 [过载] 状态',
      '不消耗现有过载槽，每 {10 秒} 至多触发 1 次',
    ],
    flavor: '外膜塌陷释放的反物质闪光直接顶满武器炉，挨打瞬间反而迎来反杀窗。',
    effects: {
      shieldBreakFreeOverdriveSec: 4.0,
      shieldBreakCooldownSec: 10,
    },
  },
  {
    id: 'prismCapacitor',
    name: '棱镜蓄能器',
    enName: 'PRISM CAPACITOR',
    rarity: 'rare',
    glyph: '⬨',
    accentColor: '#7dd3fc',
    shopPrice: 96,
    summary: '站立或低速机动时蓄能，下发主炮获得 {+140%} [伤害] 爆发（至多蓄 {3 层}）',
    effectLines: [
      '移动速度低于 {35%} 上限时每秒积攒 1 层蓄能（上限 3 层）',
      '蓄能层数在下次主炮齐射时倾泻，单发 [伤害] 额外提升 {+140%}',
    ],
    flavor: '把推进器省下的功率暂时锁进主电容，急停点射一发能穿爆整条队列。',
    effects: {
      lowSpeedChargeThreshold: 0.35,
      stationaryChargeNextShotBonus: 1.4,
      stationaryChargeMaxStacks: 3,
    },
  },

  // ==================== 6 Abyssal Relics ====================
  {
    id: 'finalPrismCore',
    name: '终焉棱镜核',
    enName: 'FINAL PRISM CORE',
    rarity: 'abyssal',
    glyph: '☀',
    accentColor: '#ffd166',
    shopPrice: 175,
    summary: '所有 [融合] 技 [伤害] 提升 {+45%}，融合触发冷却缩短 {-20%}',
    effectLines: [
      '全部高阶双技 [融合] 的实际输出提高 {+45%}',
      '所有带独立周期的融合特效冷却压缩 {-20%}',
    ],
    flavor: '从圣渊边缘打捞出的完整七面核，双模组共振效率彻底脱缰。',
    effects: {
      fusionDamageBonus: 0.45,
      fusionCooldownReduce: 0.2,
    },
  },
  {
    id: 'chronoWarper',
    name: '时空折跃仪',
    enName: 'CHRONO WARPER',
    rarity: 'abyssal',
    glyph: '◔',
    accentColor: '#818cf8',
    shopPrice: 180,
    summary: '每 {8 秒} 自动释放 {5.2 米} 小型 [时停] 脉波，减速敌群并清除近身敌弹',
    effectLines: [
      '无需占用技能槽，每 {8 秒} 以战舰为中心扩散 {5.2 米} [时停] 环',
      '瞬间抹除环内敌方弹幕并令波及敌群大幅 [减速]',
    ],
    flavor: '原本装在跃迁信标里的稳频钟，漏出的时滞波能直接定住贴脸弹雨。',
    effects: {
      autoChronoPulseIntervalSec: 8,
      autoChronoPulseRadius: 260,
      autoChronoClearBullets: true,
    },
  },
  {
    id: 'infiniteLinkRing',
    name: '无限连携环',
    enName: 'INFINITE LINK RING',
    rarity: 'abyssal',
    glyph: '◎',
    accentColor: '#38f6ff',
    shopPrice: 190,
    summary: '全部 7 大流派羁绊的阶梯门槛 {-1}（{2 / 4 / 6} 阶降为 {1 / 3 / 5} 阶）',
    effectLines: [
      '所有流派羁绊激活门槛统一降低 {1 点}',
      '单局可轻松同时点亮多套 4 阶甚至双 6 阶流派终极联动',
    ],
    flavor: '闭合拓扑总线绕开了协议互锁限制，任意两条支线都能强行并联。',
    effects: {
      synergyThresholdReduce: 1,
    },
  },
  {
    id: 'astralReaperOrder',
    name: '星穹收割令',
    enName: 'ASTRAL REAPER',
    rarity: 'abyssal',
    glyph: '☤',
    accentColor: '#ff477e',
    shopPrice: 185,
    summary: '普通与精英敌人生命低于 {15%}（首领 {6%}）直接处决，并向周围扩散 [传染]',
    effectLines: [
      '命中生命跌破 {15%} 的非首领目标（首领为 {6%}）立即斩杀',
      '每次处决自动向周边敌群传播 [传染] 标记，引发连片殉爆',
    ],
    flavor: '旧帝国清扫舰队的终结密令芯片，只要目标跌过残血红线就当场蒸发。',
    effects: {
      executeEnemyHpRatio: 0.15,
      executeBossHpRatio: 0.06,
      executeSpreadContagion: true,
    },
  },
  {
    id: 'singularityHeart',
    name: '引力奇点心',
    enName: 'SINGULARITY HEART',
    rarity: 'abyssal',
    glyph: '◉',
    accentColor: '#a855f7',
    shopPrice: 180,
    summary: '[黑洞] 与全部 [爆破] [范围] {+40%}，黑洞可吞噬敌弹并转化为 [过载] 能量',
    effectLines: [
      '[黑洞]、牵引雷与所有 [爆破] 技能的爆炸半径扩大 {+40%}',
      '[黑洞] 存在期间持续吸毁途经敌弹，每吞噬 1 枚回复 {2.5%} [过载] 能量',
    ],
    flavor: '把微缩奇点装进隔磁壳，连敌人射来的光弹都成了免费燃料。',
    effects: {
      blastAndBlackholeRadiusBonus: 0.4,
      blackholeAbsorbBullets: true,
      blackholeBulletEnergyGain: 0.025,
    },
  },
  {
    id: 'twinEcho',
    name: '双生回响',
    enName: 'TWIN ECHO',
    rarity: 'abyssal',
    glyph: '✧',
    accentColor: '#f472ff',
    shopPrice: 195,
    summary: '所有主动与周期特技触发时有 {28%} 概率立刻免费二次释放',
    effectLines: [
      '全 24 项高能特技每次触发均独立判定 {28%} 概率再释放 1 次',
      '二次释放不重置冷却，与高阶 [融合] 叠加时清屏密度翻倍',
    ],
    flavor: '双相折射镜把一次指令拆成错开 0.12 秒的两道回声同时砸进战场。',
    effects: {
      doubleTriggerChance: 0.28,
    },
  },
];

export const ALL_RELIC_IDS: readonly RelicId[] = RELIC_DEFS.map((r) => r.id);

export const RELIC_MAP: Record<RelicId, RelicDef> = Object.fromEntries(
  RELIC_DEFS.map((r) => [r.id, r]),
) as Record<RelicId, RelicDef>;

export const RELIC_BY_RARITY: Record<RelicRarity, readonly RelicDef[]> = {
  common: RELIC_DEFS.filter((r) => r.rarity === 'common'),
  rare: RELIC_DEFS.filter((r) => r.rarity === 'rare'),
  abyssal: RELIC_DEFS.filter((r) => r.rarity === 'abyssal'),
};

const VALID_RELIC_SET = new Set<string>(ALL_RELIC_IDS);

export function isRelicId(value: unknown): value is RelicId {
  return typeof value === 'string' && VALID_RELIC_SET.has(value);
}

export function getRelicDef(id: RelicId): RelicDef {
  return RELIC_MAP[id];
}

export interface RelicAggregateEffects {
  grazeOverdriveMultBonus: number;
  grazeHealAmount: number;
  grazeHealCooldownSec: number;
  overdriveEndClearRadius: number;
  overdriveEndNovaDamageMult: number;
  shieldBreakFreeOverdriveSec: number;
  shieldBreakCooldownSec: number;
  critArmorShredBonus: number;
  critArmorShredSec: number;
  manualAimCritBonus: number;
  manualAimBulletSpeedBonus: number;
  overcritToCritDmgRatio: number;
  pickupRadiusBonus: number;
  pickupFlySpeedBonus: number;
  extraBeaconsPerWave: number;
  stardustGainBonus: number;
  skipUpgradeDamageBonus: number;
  rerollWaveFireRateBonus: number;
  rerollWaveCritBonus: number;
  xpOrbSpearThreshold: number;
  xpSpearDamageMult: number;
  xpSpearPierce: number;
  dashCooldownReduce: number;
  dashInvulnBonusSec: number;
  dashShockwaveDamageMult: number;
  wavePhaseShieldCharges: number;
  healPackMult: number;
  overhealToShieldRatio: number;
  overhealShieldCap: number;
  reviveCharges: number;
  reviveHealRatio: number;
  reviveClearBullets: boolean;
  reviveInvulnSec: number;
  chainGraceBonusSec: number;
  chainDecaySlowPct: number;
  per100ChainDmgBonus: number;
  per100ChainDmgCap: number;
  lowSpeedChargeThreshold: number;
  stationaryChargeNextShotBonus: number;
  stationaryChargeMaxStacks: number;
  dualCounterSpinBlades: boolean;
  outerBladeBonusCount: number;
  frostKillShatterRadius: number;
  frostKillShatterHpPct: number;
  arcChainBonus: number;
  arcCanCrit: boolean;
  fusionDamageBonus: number;
  fusionCooldownReduce: number;
  autoChronoPulseIntervalSec: number;
  autoChronoPulseRadius: number;
  autoChronoClearBullets: boolean;
  synergyThresholdReduce: number;
  executeEnemyHpRatio: number;
  executeBossHpRatio: number;
  executeSpreadContagion: boolean;
  blastAndBlackholeRadiusBonus: number;
  blackholeAbsorbBullets: boolean;
  blackholeBulletEnergyGain: number;
  doubleTriggerChance: number;
}

export function createEmptyRelicAggregate(): RelicAggregateEffects {
  return {
    grazeOverdriveMultBonus: 0,
    grazeHealAmount: 0,
    grazeHealCooldownSec: 0,
    overdriveEndClearRadius: 0,
    overdriveEndNovaDamageMult: 0,
    shieldBreakFreeOverdriveSec: 0,
    shieldBreakCooldownSec: 0,
    critArmorShredBonus: 0,
    critArmorShredSec: 0,
    manualAimCritBonus: 0,
    manualAimBulletSpeedBonus: 0,
    overcritToCritDmgRatio: 0,
    pickupRadiusBonus: 0,
    pickupFlySpeedBonus: 0,
    extraBeaconsPerWave: 0,
    stardustGainBonus: 0,
    skipUpgradeDamageBonus: 0,
    rerollWaveFireRateBonus: 0,
    rerollWaveCritBonus: 0,
    xpOrbSpearThreshold: 0,
    xpSpearDamageMult: 0,
    xpSpearPierce: 0,
    dashCooldownReduce: 0,
    dashInvulnBonusSec: 0,
    dashShockwaveDamageMult: 0,
    wavePhaseShieldCharges: 0,
    healPackMult: 1,
    overhealToShieldRatio: 0,
    overhealShieldCap: 0,
    reviveCharges: 0,
    reviveHealRatio: 0,
    reviveClearBullets: false,
    reviveInvulnSec: 0,
    chainGraceBonusSec: 0,
    chainDecaySlowPct: 0,
    per100ChainDmgBonus: 0,
    per100ChainDmgCap: 0,
    lowSpeedChargeThreshold: 0,
    stationaryChargeNextShotBonus: 0,
    stationaryChargeMaxStacks: 0,
    dualCounterSpinBlades: false,
    outerBladeBonusCount: 0,
    frostKillShatterRadius: 0,
    frostKillShatterHpPct: 0,
    arcChainBonus: 0,
    arcCanCrit: false,
    fusionDamageBonus: 0,
    fusionCooldownReduce: 0,
    autoChronoPulseIntervalSec: 0,
    autoChronoPulseRadius: 0,
    autoChronoClearBullets: false,
    synergyThresholdReduce: 0,
    executeEnemyHpRatio: 0,
    executeBossHpRatio: 0,
    executeSpreadContagion: false,
    blastAndBlackholeRadiusBonus: 0,
    blackholeAbsorbBullets: false,
    blackholeBulletEnergyGain: 0,
    doubleTriggerChance: 0,
  };
}

const EMPTY_RELIC_AGGREGATE: Readonly<RelicAggregateEffects> = createEmptyRelicAggregate();

/**
 * Resets a RelicAggregateEffects buffer in-place with zero heap allocation.
 */
export function resetRelicAggregate(target: RelicAggregateEffects): RelicAggregateEffects {
  return Object.assign(target, EMPTY_RELIC_AGGREGATE);
}

/**
 * Aggregates owned relics into a reusable flat struct (pass `out` for zero-GC updates).
 */
export function computeRelicAggregate(
  ownedIds: readonly RelicId[],
  out: RelicAggregateEffects = createEmptyRelicAggregate(),
): RelicAggregateEffects {
  resetRelicAggregate(out);

  for (let i = 0; i < ownedIds.length; i++) {
    const def = RELIC_MAP[ownedIds[i]];
    if (!def) continue;
    const e = def.effects;
    if (e.grazeOverdriveMultBonus) out.grazeOverdriveMultBonus += e.grazeOverdriveMultBonus;
    if (e.grazeHealAmount) out.grazeHealAmount += e.grazeHealAmount;
    if (e.grazeHealCooldownSec) {
      out.grazeHealCooldownSec =
        out.grazeHealCooldownSec === 0
          ? e.grazeHealCooldownSec
          : Math.min(out.grazeHealCooldownSec, e.grazeHealCooldownSec);
    }
    if (e.overdriveEndClearRadius) {
      out.overdriveEndClearRadius = Math.max(out.overdriveEndClearRadius, e.overdriveEndClearRadius);
    }
    if (e.overdriveEndNovaDamageMult) out.overdriveEndNovaDamageMult += e.overdriveEndNovaDamageMult;
    if (e.shieldBreakFreeOverdriveSec) out.shieldBreakFreeOverdriveSec += e.shieldBreakFreeOverdriveSec;
    if (e.shieldBreakCooldownSec) {
      out.shieldBreakCooldownSec =
        out.shieldBreakCooldownSec === 0
          ? e.shieldBreakCooldownSec
          : Math.min(out.shieldBreakCooldownSec, e.shieldBreakCooldownSec);
    }
    if (e.critArmorShredBonus) out.critArmorShredBonus += e.critArmorShredBonus;
    if (e.critArmorShredSec) out.critArmorShredSec = Math.max(out.critArmorShredSec, e.critArmorShredSec);
    if (e.manualAimCritBonus) out.manualAimCritBonus += e.manualAimCritBonus;
    if (e.manualAimBulletSpeedBonus) out.manualAimBulletSpeedBonus += e.manualAimBulletSpeedBonus;
    if (e.overcritToCritDmgRatio) out.overcritToCritDmgRatio += e.overcritToCritDmgRatio;
    if (e.pickupRadiusBonus) out.pickupRadiusBonus += e.pickupRadiusBonus;
    if (e.pickupFlySpeedBonus) out.pickupFlySpeedBonus += e.pickupFlySpeedBonus;
    if (e.extraBeaconsPerWave) out.extraBeaconsPerWave += e.extraBeaconsPerWave;
    if (e.stardustGainBonus) out.stardustGainBonus += e.stardustGainBonus;
    if (e.skipUpgradeDamageBonus) out.skipUpgradeDamageBonus += e.skipUpgradeDamageBonus;
    if (e.rerollWaveFireRateBonus) out.rerollWaveFireRateBonus += e.rerollWaveFireRateBonus;
    if (e.rerollWaveCritBonus) out.rerollWaveCritBonus += e.rerollWaveCritBonus;
    if (e.xpOrbSpearThreshold) {
      out.xpOrbSpearThreshold =
        out.xpOrbSpearThreshold === 0
          ? e.xpOrbSpearThreshold
          : Math.min(out.xpOrbSpearThreshold, e.xpOrbSpearThreshold);
    }
    if (e.xpSpearDamageMult) out.xpSpearDamageMult += e.xpSpearDamageMult;
    if (e.xpSpearPierce) out.xpSpearPierce += e.xpSpearPierce;
    if (e.dashCooldownReduce) out.dashCooldownReduce = Math.min(0.6, out.dashCooldownReduce + e.dashCooldownReduce);
    if (e.dashInvulnBonusSec) out.dashInvulnBonusSec += e.dashInvulnBonusSec;
    if (e.dashShockwaveDamageMult) out.dashShockwaveDamageMult += e.dashShockwaveDamageMult;
    if (e.wavePhaseShieldCharges) out.wavePhaseShieldCharges += e.wavePhaseShieldCharges;
    if (e.healPackMult) out.healPackMult *= e.healPackMult;
    if (e.overhealToShieldRatio) out.overhealToShieldRatio += e.overhealToShieldRatio;
    if (e.overhealShieldCap) out.overhealShieldCap += e.overhealShieldCap;
    if (e.reviveCharges) out.reviveCharges += e.reviveCharges;
    if (e.reviveHealRatio) out.reviveHealRatio = Math.max(out.reviveHealRatio, e.reviveHealRatio);
    if (e.reviveClearBullets) out.reviveClearBullets = true;
    if (e.reviveInvulnSec) out.reviveInvulnSec = Math.max(out.reviveInvulnSec, e.reviveInvulnSec);
    if (e.chainGraceBonusSec) out.chainGraceBonusSec += e.chainGraceBonusSec;
    if (e.chainDecaySlowPct) out.chainDecaySlowPct = Math.min(0.75, out.chainDecaySlowPct + e.chainDecaySlowPct);
    if (e.per100ChainDmgBonus) out.per100ChainDmgBonus += e.per100ChainDmgBonus;
    if (e.per100ChainDmgCap) out.per100ChainDmgCap += e.per100ChainDmgCap;
    if (e.lowSpeedChargeThreshold) {
      out.lowSpeedChargeThreshold = Math.max(out.lowSpeedChargeThreshold, e.lowSpeedChargeThreshold);
    }
    if (e.stationaryChargeNextShotBonus) out.stationaryChargeNextShotBonus += e.stationaryChargeNextShotBonus;
    if (e.stationaryChargeMaxStacks) out.stationaryChargeMaxStacks += e.stationaryChargeMaxStacks;
    if (e.dualCounterSpinBlades) out.dualCounterSpinBlades = true;
    if (e.outerBladeBonusCount) out.outerBladeBonusCount += e.outerBladeBonusCount;
    if (e.frostKillShatterRadius) out.frostKillShatterRadius = Math.max(out.frostKillShatterRadius, e.frostKillShatterRadius);
    if (e.frostKillShatterHpPct) out.frostKillShatterHpPct += e.frostKillShatterHpPct;
    if (e.arcChainBonus) out.arcChainBonus += e.arcChainBonus;
    if (e.arcCanCrit) out.arcCanCrit = true;
    if (e.fusionDamageBonus) out.fusionDamageBonus += e.fusionDamageBonus;
    if (e.fusionCooldownReduce) out.fusionCooldownReduce = Math.min(0.55, out.fusionCooldownReduce + e.fusionCooldownReduce);
    if (e.autoChronoPulseIntervalSec) {
      out.autoChronoPulseIntervalSec =
        out.autoChronoPulseIntervalSec === 0
          ? e.autoChronoPulseIntervalSec
          : Math.min(out.autoChronoPulseIntervalSec, e.autoChronoPulseIntervalSec);
    }
    if (e.autoChronoPulseRadius) out.autoChronoPulseRadius = Math.max(out.autoChronoPulseRadius, e.autoChronoPulseRadius);
    if (e.autoChronoClearBullets) out.autoChronoClearBullets = true;
    if (e.synergyThresholdReduce) out.synergyThresholdReduce += e.synergyThresholdReduce;
    if (e.executeEnemyHpRatio) out.executeEnemyHpRatio = Math.max(out.executeEnemyHpRatio, e.executeEnemyHpRatio);
    if (e.executeBossHpRatio) out.executeBossHpRatio = Math.max(out.executeBossHpRatio, e.executeBossHpRatio);
    if (e.executeSpreadContagion) out.executeSpreadContagion = true;
    if (e.blastAndBlackholeRadiusBonus) out.blastAndBlackholeRadiusBonus += e.blastAndBlackholeRadiusBonus;
    if (e.blackholeAbsorbBullets) out.blackholeAbsorbBullets = true;
    if (e.blackholeBulletEnergyGain) out.blackholeBulletEnergyGain += e.blackholeBulletEnergyGain;
    if (e.doubleTriggerChance) out.doubleTriggerChance = Math.min(0.75, out.doubleTriggerChance + e.doubleTriggerChance);
  }

  return out;
}

/* ==================== 8 Forbidden Curses (禁忌契约) ==================== */

export type CurseId =
  | 'glass_singularity'
  | 'blind_hunter'
  | 'tidal_pact'
  | 'volatile_loot'
  | 'berserk_core'
  | 'boss_bounty'
  | 'no_brakes'
  | 'monolith_oath';

export interface CurseUpsideSpec {
  readonly wavePhaseShieldCharges?: number;
  readonly damageBonus?: number;
  readonly manualCritDamageBonus?: number;
  readonly pierceBonus?: number;
  readonly skillCooldownReduce?: number;
  readonly xpMult?: number;
  readonly stardustMult?: number;
  readonly missingHp10PctDamageBonus?: number;
  readonly missingHp10PctFireRateBonus?: number;
  readonly bossExtraRelicDrops?: number;
  readonly bossShardMult?: number;
  readonly dashCooldownReduce?: number;
  readonly moveSpeedBonus?: number;
  readonly perLevelUpDamageBonus?: number;
  readonly perLevelUpCritBonus?: number;
}

export interface CurseDownsideSpec {
  readonly lockMaxHpTo?: number;
  readonly disableAutoAim?: boolean;
  readonly enemySpeedBonus?: number;
  readonly spawnDensityBonus?: number;
  readonly lootDespawnSec?: number;
  readonly disableHealPacks?: boolean;
  readonly bossHpBonus?: number;
  readonly hitInvulnMult?: number;
  readonly upgradeChoiceDelta?: number;
}

export interface CurseDef {
  readonly id: CurseId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly upsideText: string;
  readonly downsideText: string;
  readonly flavor: string;
  readonly upside: CurseUpsideSpec;
  readonly downside: CurseDownsideSpec;
}

export const CURSE_DEFS: readonly CurseDef[] = [
  {
    id: 'glass_singularity',
    name: '玻璃奇点',
    enName: 'GLASS SINGULARITY',
    glyph: '◈',
    accentColor: '#38f6ff',
    upsideText: '每波刷新 {3 层} 免伤相位 [护盾]，[全伤害] {+75%}',
    downsideText: '[生命上限] 永久锁定为 {1}',
    flavor: '拆空船体维生舱，把所有护盾发生器叠成三层薄冰。',
    upside: {
      wavePhaseShieldCharges: 3,
      damageBonus: 0.75,
    },
    downside: {
      lockMaxHpTo: 1,
    },
  },
  {
    id: 'blind_hunter',
    name: '盲眼猎手',
    enName: 'BLIND HUNTER',
    glyph: '⌖',
    accentColor: '#ff9f43',
    upsideText: '手动瞄准 [暴击伤害] {+120%}，主炮 [贯穿] {+2}',
    downsideText: '永久禁用自动索敌',
    flavor: '拔掉自动火控插栓，把整条算力管线改接光束聚焦镜。',
    upside: {
      manualCritDamageBonus: 1.2,
      pierceBonus: 2,
    },
    downside: {
      disableAutoAim: true,
    },
  },
  {
    id: 'tidal_pact',
    name: '狂潮血契',
    enName: 'TIDAL PACT',
    glyph: '⚡',
    accentColor: '#ff477e',
    upsideText: '全技能冷却缩短 {-32%}',
    downsideText: '敌群移速与刷怪密度同步 {+35%}',
    flavor: '主动向深空广播诱饵频段，借敌潮压迫强行超频冷却泵。',
    upside: {
      skillCooldownReduce: 0.32,
    },
    downside: {
      enemySpeedBonus: 0.35,
      spawnDensityBonus: 0.35,
    },
  },
  {
    id: 'volatile_loot',
    name: '易逝结晶',
    enName: 'VOLATILE LOOT',
    glyph: '✦',
    accentColor: '#facc15',
    upsideText: '[经验] 与星尘碎屑获取倍率 {×1.85}',
    downsideText: '所有地面掉落物在 {5.5 秒} 后挥发消散',
    flavor: '高纯结晶在真空里半衰期极短，想吃满收益就得贴着战线收割。',
    upside: {
      xpMult: 1.85,
      stardustMult: 1.85,
    },
    downside: {
      lootDespawnSec: 5.5,
    },
  },
  {
    id: 'berserk_core',
    name: '裂核狂战',
    enName: 'BERSERK CORE',
    glyph: '✹',
    accentColor: '#f43f5e',
    upsideText: '每损失 {10%} 生命，获得 [全伤害] {+14%} 与 [射速] {+8%}',
    downsideText: '无法拾取血包与修复晶球',
    flavor: '焊死应急修复阀门，损伤越重，核心压榨出的火力越疯狂。',
    upside: {
      missingHp10PctDamageBonus: 0.14,
      missingHp10PctFireRateBonus: 0.08,
    },
    downside: {
      disableHealPacks: true,
    },
  },
  {
    id: 'boss_bounty',
    name: '弑神悬赏',
    enName: 'BOSS BOUNTY',
    glyph: '♛',
    accentColor: '#ffd166',
    upsideText: '击破首领额外掉落 {+2 件} 奇物，且首领 [潮晶] 收益 {×2}',
    downsideText: '所有首领生命值提升 {+45%}',
    flavor: '签下黑市巨核猎杀单：领主装甲加厚，赏金直接翻倍外带两件私货。',
    upside: {
      bossExtraRelicDrops: 2,
      bossShardMult: 2.0,
    },
    downside: {
      bossHpBonus: 0.45,
    },
  },
  {
    id: 'no_brakes',
    name: '失控推进',
    enName: 'NO BRAKES',
    glyph: '»',
    accentColor: '#36f2b4',
    upsideText: '[冲刺冷却] {-45%}，基础 [移速] {+28%}',
    downsideText: '受击后的无敌保护时间减半（{-50%}）',
    flavor: '拆掉姿态缓冲阻尼器，换来近乎无间隔的冲刺手感，撞墙后果自负。',
    upside: {
      dashCooldownReduce: 0.45,
      moveSpeedBonus: 0.28,
    },
    downside: {
      hitInvulnMult: 0.5,
    },
  },
  {
    id: 'monolith_oath',
    name: '孤锋誓约',
    enName: 'MONOLITH OATH',
    glyph: '⟐',
    accentColor: '#c084fc',
    upsideText: '每次升级永久附赠 [全伤害] {+12%} 与 [暴击率] {+4%}',
    downsideText: '每次升级候选 [协议] 选项 {-1}',
    flavor: '拒绝冗余配装，把压缩掉的选配冗余全变成硬核面板增幅。',
    upside: {
      perLevelUpDamageBonus: 0.12,
      perLevelUpCritBonus: 0.04,
    },
    downside: {
      upgradeChoiceDelta: -1,
    },
  },
];

export const ALL_CURSE_IDS: readonly CurseId[] = CURSE_DEFS.map((c) => c.id);

export const CURSE_MAP: Record<CurseId, CurseDef> = Object.fromEntries(
  CURSE_DEFS.map((c) => [c.id, c]),
) as Record<CurseId, CurseDef>;

const VALID_CURSE_SET = new Set<string>(ALL_CURSE_IDS);

export function isCurseId(value: unknown): value is CurseId {
  return typeof value === 'string' && VALID_CURSE_SET.has(value);
}

export function getCurseDef(id: CurseId): CurseDef {
  return CURSE_MAP[id];
}

export interface CurseAggregateEffects {
  // Upsides
  wavePhaseShieldCharges: number;
  damageBonus: number;
  manualCritDamageBonus: number;
  pierceBonus: number;
  skillCooldownReduce: number;
  xpMult: number;
  stardustMult: number;
  missingHp10PctDamageBonus: number;
  missingHp10PctFireRateBonus: number;
  bossExtraRelicDrops: number;
  bossShardMult: number;
  dashCooldownReduce: number;
  moveSpeedBonus: number;
  perLevelUpDamageBonus: number;
  perLevelUpCritBonus: number;
  // Downsides
  lockMaxHpTo: number | null;
  disableAutoAim: boolean;
  enemySpeedBonus: number;
  spawnDensityBonus: number;
  lootDespawnSec: number; // 0 = no early despawn override
  disableHealPacks: boolean;
  bossHpBonus: number;
  hitInvulnMult: number;
  upgradeChoiceDelta: number;
}

export function createEmptyCurseAggregate(): CurseAggregateEffects {
  return {
    wavePhaseShieldCharges: 0,
    damageBonus: 0,
    manualCritDamageBonus: 0,
    pierceBonus: 0,
    skillCooldownReduce: 0,
    xpMult: 1,
    stardustMult: 1,
    missingHp10PctDamageBonus: 0,
    missingHp10PctFireRateBonus: 0,
    bossExtraRelicDrops: 0,
    bossShardMult: 1,
    dashCooldownReduce: 0,
    moveSpeedBonus: 0,
    perLevelUpDamageBonus: 0,
    perLevelUpCritBonus: 0,
    lockMaxHpTo: null,
    disableAutoAim: false,
    enemySpeedBonus: 0,
    spawnDensityBonus: 0,
    lootDespawnSec: 0,
    disableHealPacks: false,
    bossHpBonus: 0,
    hitInvulnMult: 1,
    upgradeChoiceDelta: 0,
  };
}

const EMPTY_CURSE_AGGREGATE: Readonly<CurseAggregateEffects> = createEmptyCurseAggregate();

/**
 * Resets a CurseAggregateEffects buffer in-place with zero heap allocation.
 */
export function resetCurseAggregate(target: CurseAggregateEffects): CurseAggregateEffects {
  return Object.assign(target, EMPTY_CURSE_AGGREGATE);
}

export function computeCurseAggregate(
  activeIds: readonly CurseId[],
  out: CurseAggregateEffects = createEmptyCurseAggregate(),
): CurseAggregateEffects {
  resetCurseAggregate(out);

  for (let i = 0; i < activeIds.length; i++) {
    const def = CURSE_MAP[activeIds[i]];
    if (!def) continue;
    const u = def.upside;
    const d = def.downside;

    if (u.wavePhaseShieldCharges) out.wavePhaseShieldCharges += u.wavePhaseShieldCharges;
    if (u.damageBonus) out.damageBonus += u.damageBonus;
    if (u.manualCritDamageBonus) out.manualCritDamageBonus += u.manualCritDamageBonus;
    if (u.pierceBonus) out.pierceBonus += u.pierceBonus;
    if (u.skillCooldownReduce) {
      out.skillCooldownReduce = Math.min(0.65, out.skillCooldownReduce + u.skillCooldownReduce);
    }
    if (u.xpMult) out.xpMult *= u.xpMult;
    if (u.stardustMult) out.stardustMult *= u.stardustMult;
    if (u.missingHp10PctDamageBonus) out.missingHp10PctDamageBonus += u.missingHp10PctDamageBonus;
    if (u.missingHp10PctFireRateBonus) out.missingHp10PctFireRateBonus += u.missingHp10PctFireRateBonus;
    if (u.bossExtraRelicDrops) out.bossExtraRelicDrops += u.bossExtraRelicDrops;
    if (u.bossShardMult) out.bossShardMult *= u.bossShardMult;
    if (u.dashCooldownReduce) {
      out.dashCooldownReduce = Math.min(0.7, out.dashCooldownReduce + u.dashCooldownReduce);
    }
    if (u.moveSpeedBonus) out.moveSpeedBonus += u.moveSpeedBonus;
    if (u.perLevelUpDamageBonus) out.perLevelUpDamageBonus += u.perLevelUpDamageBonus;
    if (u.perLevelUpCritBonus) out.perLevelUpCritBonus += u.perLevelUpCritBonus;

    if (d.lockMaxHpTo !== undefined) {
      out.lockMaxHpTo = out.lockMaxHpTo === null ? d.lockMaxHpTo : Math.min(out.lockMaxHpTo, d.lockMaxHpTo);
    }
    if (d.disableAutoAim) out.disableAutoAim = true;
    if (d.enemySpeedBonus) out.enemySpeedBonus += d.enemySpeedBonus;
    if (d.spawnDensityBonus) out.spawnDensityBonus += d.spawnDensityBonus;
    if (d.lootDespawnSec) {
      out.lootDespawnSec =
        out.lootDespawnSec === 0 ? d.lootDespawnSec : Math.min(out.lootDespawnSec, d.lootDespawnSec);
    }
    if (d.disableHealPacks) out.disableHealPacks = true;
    if (d.bossHpBonus) out.bossHpBonus += d.bossHpBonus;
    if (d.hitInvulnMult !== undefined) out.hitInvulnMult *= d.hitInvulnMult;
    if (d.upgradeChoiceDelta) out.upgradeChoiceDelta += d.upgradeChoiceDelta;
  }

  return out;
}

/* ==================== 7 Archetype Synergies (7 大流派羁绊，2/4/6 阶) ==================== */

export type SynergyId =
  | 'lightning'
  | 'frost'
  | 'beam'
  | 'blast'
  | 'blade'
  | 'barrage'
  | 'survival';

export type SynergyTierLevel = 0 | 1 | 2 | 3;

export const ARCHETYPE_TO_SYNERGY: Record<UpgradeArchetype, SynergyId> = {
  雷弧: 'lightning',
  极寒: 'frost',
  光束: 'beam',
  爆破: 'blast',
  刃阵: 'blade',
  弹幕: 'barrage',
  生存: 'survival',
};

export const SYNERGY_TO_ARCHETYPE: Record<SynergyId, UpgradeArchetype> = {
  lightning: '雷弧',
  frost: '极寒',
  beam: '光束',
  blast: '爆破',
  blade: '刃阵',
  barrage: '弹幕',
  survival: '生存',
};

/**
 * Structured tier bonus table read zero-GC by Simulation.
 * Higher tiers replace or add cleanly according to `computeSynergyBonuses`.
 */
export interface SynergyTierBonus {
  // Lightning
  readonly arcChainBonus?: number;
  readonly chainGraceBonusSec?: number;
  readonly lightningCritBonus?: number;
  readonly shockVulnBonus?: number;
  readonly shockVulnSec?: number;
  readonly chain15Skybolt?: boolean;
  readonly shockedCritDmgBonus?: number;
  // Frost
  readonly chillDurationBonus?: number;
  readonly slowStrengthBonus?: number;
  readonly vsChilledDmgBonus?: number;
  readonly chilledEnemyBulletSlowPct?: number;
  readonly frozenDeathNovaRadius?: number;
  readonly bossCryoShieldBonus?: number;
  // Beam
  readonly pierceBonus?: number;
  readonly beamRangeBonus?: number;
  readonly perPierceDmgStep?: number;
  readonly perPierceDmgCap?: number;
  readonly extraBeamSplits?: number;
  readonly beamBurnPulseIntervalSec?: number;
  // Blast
  readonly blastRadiusBonus?: number;
  readonly splashDmgBonus?: number;
  readonly blastApplyBurnSec?: number;
  readonly vsArmorShieldDmgBonus?: number;
  readonly every4thBlastMegaNova?: boolean;
  // Blade
  readonly bladeSpeedBonus?: number;
  readonly slashWidthBonus?: number;
  readonly bladeHitOverdriveGain?: number;
  readonly meleeCritBonus?: number;
  readonly bladeKillWaveSlash?: boolean;
  readonly bladeParryIntervalSec?: number;
  // Barrage
  readonly fireRateBonus?: number;
  readonly spreadTightenPct?: number;
  readonly every10thShotOverloadSalvo?: boolean;
  readonly bulletSpeedBonus?: number;
  readonly overdriveArmorIgnorePct?: number;
  readonly overdriveGuaranteedSplit?: boolean;
  // Survival
  readonly maxHpBonus?: number;
  readonly hpRegenPerSec?: number;
  readonly pickupRadiusBonus?: number;
  readonly hitInvulnBonusSec?: number;
  readonly autoAegisIntervalSec?: number;
  readonly autoAegisMaxStacks?: number;
  readonly shieldedDamageBonus?: number;
  readonly shieldedMoveSpeedBonus?: number;
  readonly lowHpCrisisDamageReduce?: number;
  readonly lowHpDoubleRegen?: boolean;
}

export interface SynergyTierDef {
  readonly threshold: 2 | 4 | 6;
  readonly title: string;
  readonly summary: string;
  readonly bonus: SynergyTierBonus;
}

export interface SynergyDef {
  readonly id: SynergyId;
  readonly archetype: UpgradeArchetype;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly roleSummary: string;
  readonly tiers: readonly [SynergyTierDef, SynergyTierDef, SynergyTierDef];
}

export const SYNERGY_DEFS: readonly SynergyDef[] = [
  {
    id: 'lightning',
    archetype: '雷弧',
    name: '雷弧连锁',
    enName: 'ARC NETWORK',
    glyph: '⚡',
    accentColor: '#38e8ff',
    roleSummary: '高频电弧弹跳、感电易伤与传染殉爆',
    tiers: [
      {
        threshold: 2,
        title: '双极导通',
        summary: '[电弧] 弹跳 {+1}，[连锁] 保持时间 {+0.8 秒}',
        bonus: { arcChainBonus: 1, chainGraceBonusSec: 0.8 },
      },
      {
        threshold: 4,
        title: '高压感电',
        summary: '雷弧与 [传染] [暴击率] {+15%}，电弧命中施加 {+18%} [易伤] {3 秒}',
        bonus: { lightningCritBonus: 0.15, shockVulnBonus: 0.18, shockVulnSec: 3 },
      },
      {
        threshold: 6,
        title: '天穹雷域',
        summary: '每 {15} [连锁] 向敌阵降落高压 [天雷]，对感电目标 [暴击伤害] {+65%}',
        bonus: { chain15Skybolt: true, shockedCritDmgBonus: 0.65 },
      },
    ],
  },
  {
    id: 'frost',
    archetype: '极寒',
    name: '极寒封锁',
    enName: 'CRYO LOCK',
    glyph: '❄',
    accentColor: '#67e8f9',
    roleSummary: '全域减速冻结、迟滞敌弹与碎冰引爆',
    tiers: [
      {
        threshold: 2,
        title: '霜域延伸',
        summary: '[冻结] 与 [减速] 持续 {+35%}，减速幅度 {+12%}',
        bonus: { chillDurationBonus: 0.35, slowStrengthBonus: 0.12 },
      },
      {
        threshold: 4,
        title: '寒蚀脆化',
        summary: '对受控目标 [全伤害] {+28%}，寒霜圈内敌弹飞行 [减速] {25%}',
        bonus: { vsChilledDmgBonus: 0.28, chilledEnemyBulletSlowPct: 0.25 },
      },
      {
        threshold: 6,
        title: '绝对零度',
        summary: '[冻结] 敌人阵亡必触发 {2.6 米} 碎冰爆裂，对首领额外破盾寒蚀 {+35%}',
        bonus: { frozenDeathNovaRadius: 130, bossCryoShieldBonus: 0.35 },
      },
    ],
  },
  {
    id: 'beam',
    archetype: '光束',
    name: '折光射线',
    enName: 'PRISM BEAM',
    glyph: '⟐',
    accentColor: '#f472ff',
    roleSummary: '超长贯通光束、多向折射与持续灼烧',
    tiers: [
      {
        threshold: 2,
        title: '聚焦增程',
        summary: '主炮与光束 [贯穿] {+1}，[激光] 与 [浮游机] 射程 {+18%}',
        bonus: { pierceBonus: 1, beamRangeBonus: 0.18 },
      },
      {
        threshold: 4,
        title: '穿透增益',
        summary: '光束每穿透 1 名目标伤害递增 {+8%}（上限 {+48%}），[折射] 光束 {+1 道}',
        bonus: { perPierceDmgStep: 0.08, perPierceDmgCap: 0.48, extraBeamSplits: 1 },
      },
      {
        threshold: 6,
        title: '光谱共鸣',
        summary: '[激光] 持续照射每 {0.6 秒} 在目标身上引爆破甲棱镜共振波',
        bonus: { beamBurnPulseIntervalSec: 0.6 },
      },
    ],
  },
  {
    id: 'blast',
    archetype: '爆破',
    name: '奇点爆破',
    enName: 'NOVA ORDNANCE',
    glyph: '✺',
    accentColor: '#ff7b2e',
    roleSummary: '大半径聚怪核爆、重甲溶蚀与焦土清屏',
    tiers: [
      {
        threshold: 2,
        title: '装药扩容',
        summary: '全部 [爆破]、[黑洞] 与 [重炮] [范围] {+18%}，[溅射] 伤害 {+15%}',
        bonus: { blastRadiusBonus: 0.18, splashDmgBonus: 0.15 },
      },
      {
        threshold: 4,
        title: '高热破壁',
        summary: '[爆破] 命中附加 {2.5 秒} [灼烧]，对重甲与 [护盾] [伤害] {+30%}',
        bonus: { blastApplyBurnSec: 2.5, vsArmorShieldDmgBonus: 0.3 },
      },
      {
        threshold: 6,
        title: '连锁核坍',
        summary: '每 {4 次} 爆破触发 1 次双倍半径核爆，并抹除爆心小型敌弹',
        bonus: { every4thBlastMegaNova: true },
      },
    ],
  },
  {
    id: 'blade',
    archetype: '刃阵',
    name: '旋刃近战',
    enName: 'BLADE VORTEX',
    glyph: '☽',
    accentColor: '#ff70c8',
    roleSummary: '贴身绞杀刃环、回旋切割与剑气清弹',
    tiers: [
      {
        threshold: 2,
        title: '高转锋刃',
        summary: '[旋刃] 转速与 [棱刃] 速度 {+22%}，[月牙斩] 等斩宽 {+18%}',
        bonus: { bladeSpeedBonus: 0.22, slashWidthBonus: 0.18 },
      },
      {
        threshold: 4,
        title: '斩能回充',
        summary: '刃系命中回复 {1.2%} [过载] 能量，近身刃系 [暴击率] {+18%}',
        bonus: { bladeHitOverdriveGain: 0.012, meleeCritBonus: 0.18 },
      },
      {
        threshold: 6,
        title: '断弹刃风',
        summary: '刃系击破敌人甩出外扩残光剑气，每 {6 秒} 自动格挡 1 枚触刃敌弹',
        bonus: { bladeKillWaveSlash: true, bladeParryIntervalSec: 6 },
      },
    ],
  },
  {
    id: 'barrage',
    archetype: '弹幕',
    name: '饱和弹幕',
    enName: 'BULLET DELUGE',
    glyph: '⫸',
    accentColor: '#ffd166',
    roleSummary: '高频齐射火力压制、过载穿甲与满屏分束',
    tiers: [
      {
        threshold: 2,
        title: '连射收束',
        summary: '主炮 [射速] {+14%}，多束 [齐射] 散角收束 {20%} 提升中距集中度',
        bonus: { fireRateBonus: 0.14, spreadTightenPct: 0.2 },
      },
      {
        threshold: 4,
        title: '倾泻循环',
        summary: '主炮每射出 {10 发} 免费附带 1 轮高能过载齐射，[弹速] {+20%}',
        bonus: { every10thShotOverloadSalvo: true, bulletSpeedBonus: 0.2 },
      },
      {
        threshold: 6,
        title: '过载洪流',
        summary: '[过载] 期间主炮无视 {35%} 护甲，且每发必带 1 枚 [折射] 副弹',
        bonus: { overdriveArmorIgnorePct: 0.35, overdriveGuaranteedSplit: true },
      },
    ],
  },
  {
    id: 'survival',
    archetype: '生存',
    name: '折光壁垒',
    enName: 'AEGIS MATRIX',
    glyph: '⛨',
    accentColor: '#36f2b4',
    roleSummary: '循环免伤相位盾、自愈续战与有盾增伤',
    tiers: [
      {
        threshold: 2,
        title: '结构加固',
        summary: '[生命上限] {+30}，[自愈] {+0.8/秒}，[磁吸] [范围] {+20%}',
        bonus: { maxHpBonus: 30, hpRegenPerSec: 0.8, pickupRadiusBonus: 0.2 },
      },
      {
        threshold: 4,
        title: '循环相位膜',
        summary: '受击无敌延长 {+0.25 秒}，每 {22 秒} 自动再生 1 层免伤相位 [护盾]（上限 2）',
        bonus: { hitInvulnBonusSec: 0.25, autoAegisIntervalSec: 22, autoAegisMaxStacks: 2 },
      },
      {
        threshold: 6,
        title: '壁垒反攻',
        summary: '持有任意 [护盾] 时 [全伤害] {+25%}、[移速] {+12%}；低血触发 {25%} 减伤与双倍自愈',
        bonus: {
          shieldedDamageBonus: 0.25,
          shieldedMoveSpeedBonus: 0.12,
          lowHpCrisisDamageReduce: 0.25,
          lowHpDoubleRegen: true,
        },
      },
    ],
  },
];

export const ALL_SYNERGY_IDS: readonly SynergyId[] = SYNERGY_DEFS.map((s) => s.id);

export const SYNERGY_MAP: Record<SynergyId, SynergyDef> = Object.fromEntries(
  SYNERGY_DEFS.map((s) => [s.id, s]),
) as Record<SynergyId, SynergyDef>;

export type SynergyPointsMap = Record<SynergyId, number>;
export type SynergyTierLevelsMap = Record<SynergyId, SynergyTierLevel>;

export interface SynergyAggregateBonuses {
  points: SynergyPointsMap;
  tiers: SynergyTierLevelsMap;
  // Lightning
  arcChainBonus: number;
  chainGraceBonusSec: number;
  lightningCritBonus: number;
  shockVulnBonus: number;
  shockVulnSec: number;
  chain15Skybolt: boolean;
  shockedCritDmgBonus: number;
  // Frost
  chillDurationBonus: number;
  slowStrengthBonus: number;
  vsChilledDmgBonus: number;
  chilledEnemyBulletSlowPct: number;
  frozenDeathNovaRadius: number;
  bossCryoShieldBonus: number;
  // Beam
  pierceBonus: number;
  beamRangeBonus: number;
  perPierceDmgStep: number;
  perPierceDmgCap: number;
  extraBeamSplits: number;
  beamBurnPulseIntervalSec: number;
  // Blast
  blastRadiusBonus: number;
  splashDmgBonus: number;
  blastApplyBurnSec: number;
  vsArmorShieldDmgBonus: number;
  every4thBlastMegaNova: boolean;
  // Blade
  bladeSpeedBonus: number;
  slashWidthBonus: number;
  bladeHitOverdriveGain: number;
  meleeCritBonus: number;
  bladeKillWaveSlash: boolean;
  bladeParryIntervalSec: number;
  // Barrage
  fireRateBonus: number;
  spreadTightenPct: number;
  every10thShotOverloadSalvo: boolean;
  bulletSpeedBonus: number;
  overdriveArmorIgnorePct: number;
  overdriveGuaranteedSplit: boolean;
  // Survival
  maxHpBonus: number;
  hpRegenPerSec: number;
  pickupRadiusBonus: number;
  hitInvulnBonusSec: number;
  autoAegisIntervalSec: number;
  autoAegisMaxStacks: number;
  shieldedDamageBonus: number;
  shieldedMoveSpeedBonus: number;
  lowHpCrisisDamageReduce: number;
  lowHpDoubleRegen: boolean;
}

export function createEmptySynergyPoints(): SynergyPointsMap {
  return {
    lightning: 0,
    frost: 0,
    beam: 0,
    blast: 0,
    blade: 0,
    barrage: 0,
    survival: 0,
  };
}

export function createEmptySynergyBonuses(): SynergyAggregateBonuses {
  return {
    points: createEmptySynergyPoints(),
    tiers: {
      lightning: 0,
      frost: 0,
      beam: 0,
      blast: 0,
      blade: 0,
      barrage: 0,
      survival: 0,
    },
    arcChainBonus: 0,
    chainGraceBonusSec: 0,
    lightningCritBonus: 0,
    shockVulnBonus: 0,
    shockVulnSec: 0,
    chain15Skybolt: false,
    shockedCritDmgBonus: 0,
    chillDurationBonus: 0,
    slowStrengthBonus: 0,
    vsChilledDmgBonus: 0,
    chilledEnemyBulletSlowPct: 0,
    frozenDeathNovaRadius: 0,
    bossCryoShieldBonus: 0,
    pierceBonus: 0,
    beamRangeBonus: 0,
    perPierceDmgStep: 0,
    perPierceDmgCap: 0,
    extraBeamSplits: 0,
    beamBurnPulseIntervalSec: 0,
    blastRadiusBonus: 0,
    splashDmgBonus: 0,
    blastApplyBurnSec: 0,
    vsArmorShieldDmgBonus: 0,
    every4thBlastMegaNova: false,
    bladeSpeedBonus: 0,
    slashWidthBonus: 0,
    bladeHitOverdriveGain: 0,
    meleeCritBonus: 0,
    bladeKillWaveSlash: false,
    bladeParryIntervalSec: 0,
    fireRateBonus: 0,
    spreadTightenPct: 0,
    every10thShotOverloadSalvo: false,
    bulletSpeedBonus: 0,
    overdriveArmorIgnorePct: 0,
    overdriveGuaranteedSplit: false,
    maxHpBonus: 0,
    hpRegenPerSec: 0,
    pickupRadiusBonus: 0,
    hitInvulnBonusSec: 0,
    autoAegisIntervalSec: 0,
    autoAegisMaxStacks: 0,
    shieldedDamageBonus: 0,
    shieldedMoveSpeedBonus: 0,
    lowHpCrisisDamageReduce: 0,
    lowHpDoubleRegen: false,
  };
}

/**
 * Computes weighted synergy points per archetype directly into `out` (zero GC when `out` is reused):
 * - Regular unlocked protocol (Lv.1..3): +1 point
 * - Mastered regular protocol (Lv.4+): +2 points
 * - Unlocked Fusion evolution: +2 points
 */
export function computeSynergyPoints(
  build: ExtendedBuildLevels,
  out: SynergyPointsMap = createEmptySynergyPoints(),
): SynergyPointsMap {
  out.lightning = 0;
  out.frost = 0;
  out.beam = 0;
  out.blast = 0;
  out.blade = 0;
  out.barrage = 0;
  out.survival = 0;

  for (let i = 0; i < UPGRADE_DEFS.length; i++) {
    const def = UPGRADE_DEFS[i];
    const lv = build[def.id];
    if (lv <= 0) continue;
    const synId = ARCHETYPE_TO_SYNERGY[def.archetype];
    if (def.isFusion) {
      out[synId] += 2;
    } else if (def.infinite) {
      out[synId] += lv >= 3 ? 2 : 1;
    } else {
      out[synId] += lv >= 4 ? 2 : 1;
    }
  }
  return out;
}

const EMPTY_SYNERGY_BONUSES_FLAT: Omit<SynergyAggregateBonuses, 'points' | 'tiers'> = (() => {
  const { points: _p, tiers: _t, ...flat } = createEmptySynergyBonuses();
  return flat;
})();

/**
 * Resets a SynergyAggregateBonuses buffer in-place with zero heap allocation,
 * preserving its nested `points` and `tiers` sub-objects.
 */
export function resetSynergyBonuses(target: SynergyAggregateBonuses): SynergyAggregateBonuses {
  Object.assign(target, EMPTY_SYNERGY_BONUSES_FLAT);
  target.points.lightning = 0;
  target.points.frost = 0;
  target.points.beam = 0;
  target.points.blast = 0;
  target.points.blade = 0;
  target.points.barrage = 0;
  target.points.survival = 0;
  target.tiers.lightning = 0;
  target.tiers.frost = 0;
  target.tiers.beam = 0;
  target.tiers.blast = 0;
  target.tiers.blade = 0;
  target.tiers.barrage = 0;
  target.tiers.survival = 0;
  return target;
}

/**
 * Evaluates all 7 synergies and flattens active tier bonuses into `out` with zero heap allocation
 * when the caller passes a persistent `SynergyAggregateBonuses` buffer.
 */
export function computeSynergyBonuses(
  build: ExtendedBuildLevels,
  thresholdReduce = 0,
  out: SynergyAggregateBonuses = createEmptySynergyBonuses(),
): SynergyAggregateBonuses {
  resetSynergyBonuses(out);

  computeSynergyPoints(build, out.points);
  const reduce = Math.max(0, Math.min(1, Math.floor(thresholdReduce)));

  for (let s = 0; s < SYNERGY_DEFS.length; s++) {
    const def = SYNERGY_DEFS[s];
    const pts = out.points[def.id];
    let activeTier: SynergyTierLevel = 0;

    for (let t = 0; t < def.tiers.length; t++) {
      const tier = def.tiers[t];
      const req = Math.max(1, tier.threshold - reduce);
      if (pts < req) break;
      activeTier = (t + 1) as SynergyTierLevel;
      const b = tier.bonus;

      if (b.arcChainBonus) out.arcChainBonus += b.arcChainBonus;
      if (b.chainGraceBonusSec) out.chainGraceBonusSec += b.chainGraceBonusSec;
      if (b.lightningCritBonus) out.lightningCritBonus += b.lightningCritBonus;
      if (b.shockVulnBonus) out.shockVulnBonus += b.shockVulnBonus;
      if (b.shockVulnSec) out.shockVulnSec = Math.max(out.shockVulnSec, b.shockVulnSec);
      if (b.chain15Skybolt) out.chain15Skybolt = true;
      if (b.shockedCritDmgBonus) out.shockedCritDmgBonus += b.shockedCritDmgBonus;

      if (b.chillDurationBonus) out.chillDurationBonus += b.chillDurationBonus;
      if (b.slowStrengthBonus) out.slowStrengthBonus += b.slowStrengthBonus;
      if (b.vsChilledDmgBonus) out.vsChilledDmgBonus += b.vsChilledDmgBonus;
      if (b.chilledEnemyBulletSlowPct) out.chilledEnemyBulletSlowPct += b.chilledEnemyBulletSlowPct;
      if (b.frozenDeathNovaRadius) out.frozenDeathNovaRadius = Math.max(out.frozenDeathNovaRadius, b.frozenDeathNovaRadius);
      if (b.bossCryoShieldBonus) out.bossCryoShieldBonus += b.bossCryoShieldBonus;

      if (b.pierceBonus) out.pierceBonus += b.pierceBonus;
      if (b.beamRangeBonus) out.beamRangeBonus += b.beamRangeBonus;
      if (b.perPierceDmgStep) out.perPierceDmgStep += b.perPierceDmgStep;
      if (b.perPierceDmgCap) out.perPierceDmgCap += b.perPierceDmgCap;
      if (b.extraBeamSplits) out.extraBeamSplits += b.extraBeamSplits;
      if (b.beamBurnPulseIntervalSec) out.beamBurnPulseIntervalSec = b.beamBurnPulseIntervalSec;

      if (b.blastRadiusBonus) out.blastRadiusBonus += b.blastRadiusBonus;
      if (b.splashDmgBonus) out.splashDmgBonus += b.splashDmgBonus;
      if (b.blastApplyBurnSec) out.blastApplyBurnSec = Math.max(out.blastApplyBurnSec, b.blastApplyBurnSec);
      if (b.vsArmorShieldDmgBonus) out.vsArmorShieldDmgBonus += b.vsArmorShieldDmgBonus;
      if (b.every4thBlastMegaNova) out.every4thBlastMegaNova = true;

      if (b.bladeSpeedBonus) out.bladeSpeedBonus += b.bladeSpeedBonus;
      if (b.slashWidthBonus) out.slashWidthBonus += b.slashWidthBonus;
      if (b.bladeHitOverdriveGain) out.bladeHitOverdriveGain += b.bladeHitOverdriveGain;
      if (b.meleeCritBonus) out.meleeCritBonus += b.meleeCritBonus;
      if (b.bladeKillWaveSlash) out.bladeKillWaveSlash = true;
      if (b.bladeParryIntervalSec) out.bladeParryIntervalSec = b.bladeParryIntervalSec;

      if (b.fireRateBonus) out.fireRateBonus += b.fireRateBonus;
      if (b.spreadTightenPct) out.spreadTightenPct += b.spreadTightenPct;
      if (b.every10thShotOverloadSalvo) out.every10thShotOverloadSalvo = true;
      if (b.bulletSpeedBonus) out.bulletSpeedBonus += b.bulletSpeedBonus;
      if (b.overdriveArmorIgnorePct) out.overdriveArmorIgnorePct += b.overdriveArmorIgnorePct;
      if (b.overdriveGuaranteedSplit) out.overdriveGuaranteedSplit = true;

      if (b.maxHpBonus) out.maxHpBonus += b.maxHpBonus;
      if (b.hpRegenPerSec) out.hpRegenPerSec += b.hpRegenPerSec;
      if (b.pickupRadiusBonus) out.pickupRadiusBonus += b.pickupRadiusBonus;
      if (b.hitInvulnBonusSec) out.hitInvulnBonusSec += b.hitInvulnBonusSec;
      if (b.autoAegisIntervalSec) out.autoAegisIntervalSec = b.autoAegisIntervalSec;
      if (b.autoAegisMaxStacks) out.autoAegisMaxStacks = Math.max(out.autoAegisMaxStacks, b.autoAegisMaxStacks);
      if (b.shieldedDamageBonus) out.shieldedDamageBonus += b.shieldedDamageBonus;
      if (b.shieldedMoveSpeedBonus) out.shieldedMoveSpeedBonus += b.shieldedMoveSpeedBonus;
      if (b.lowHpCrisisDamageReduce) out.lowHpCrisisDamageReduce += b.lowHpCrisisDamageReduce;
      if (b.lowHpDoubleRegen) out.lowHpDoubleRegen = true;
    }

    out.tiers[def.id] = activeTier;
  }

  return out;
}

/* ==================== Astral Shop & Forge Config (星界商站与熔炉) ==================== */

export type ShopItemId =
  | 'repairKit'
  | 'phaseCell'
  | 'rerollTicket'
  | 'banishTicket'
  | 'overdriveCell'
  | 'xpCore'
  | 'relicCrateCommon'
  | 'relicCrateRare'
  | 'relicCrateAbyssal';

export type ShopItemKind = 'supply' | 'utility' | 'relic';

export interface ShopItemDef {
  readonly id: ShopItemId;
  readonly name: string;
  readonly kind: ShopItemKind;
  readonly glyph: string;
  readonly accentColor: string;
  /** Base price in in-run Stardust (星尘碎屑). */
  readonly basePrice: number;
  /** Additive stardust price growth per wave. */
  readonly pricePerWave: number;
  /** Price escalation factor per repeat purchase in the same run. */
  readonly repeatScale: number;
  /** Minimum wave where this item appears in stock. */
  readonly minWave: number;
  /** Max purchases per shop visit (0 = unlimited). */
  readonly maxPerVisit: number;
  readonly summary: string;
  readonly payload: {
    readonly healRatio?: number;
    readonly phaseShieldCharges?: number;
    readonly rerollCharges?: number;
    readonly banishCharges?: number;
    readonly overdriveFill?: number;
    readonly xpProgressRatio?: number;
    readonly relicRarity?: RelicRarity;
  };
}

export const SHOP_ITEM_DEFS: readonly ShopItemDef[] = [
  {
    id: 'repairKit',
    name: '纳米修复舱',
    kind: 'supply',
    glyph: '✚',
    accentColor: '#36f2b4',
    basePrice: 28,
    pricePerWave: 3,
    repeatScale: 1.25,
    minWave: 1,
    maxPerVisit: 2,
    summary: '立即恢复 {45%} 最大生命并清除负面状态',
    payload: { healRatio: 0.45 },
  },
  {
    id: 'phaseCell',
    name: '相位盾电池',
    kind: 'supply',
    glyph: '⛨',
    accentColor: '#60a5fa',
    basePrice: 36,
    pricePerWave: 4,
    repeatScale: 1.3,
    minWave: 1,
    maxPerVisit: 1,
    summary: '补充 {2 层} 免伤相位 [护盾]，抵挡后续碰撞与弹幕',
    payload: { phaseShieldCharges: 2 },
  },
  {
    id: 'rerollTicket',
    name: '协议重随券',
    kind: 'utility',
    glyph: '↻',
    accentColor: '#38e8ff',
    basePrice: 24,
    pricePerWave: 2,
    repeatScale: 1.22,
    minWave: 1,
    maxPerVisit: 3,
    summary: '本局协议重随配额 {+2 次}',
    payload: { rerollCharges: 2 },
  },
  {
    id: 'banishTicket',
    name: '协议禁用券',
    kind: 'utility',
    glyph: '⊘',
    accentColor: '#fb7185',
    basePrice: 28,
    pricePerWave: 2,
    repeatScale: 1.25,
    minWave: 1,
    maxPerVisit: 2,
    summary: '本局协议永久禁用配额 {+2 次}',
    payload: { banishCharges: 2 },
  },
  {
    id: 'overdriveCell',
    name: '过载燃料棒',
    kind: 'supply',
    glyph: '⚡',
    accentColor: '#ff5d8f',
    basePrice: 32,
    pricePerWave: 3,
    repeatScale: 1.25,
    minWave: 1,
    maxPerVisit: 1,
    summary: '直接将 [过载] 能量充至 {100%}，开波即可爆发',
    payload: { overdriveFill: 1.0 },
  },
  {
    id: 'xpCore',
    name: '浓缩经验核',
    kind: 'supply',
    glyph: '◈',
    accentColor: '#a6ff4d',
    basePrice: 38,
    pricePerWave: 5,
    repeatScale: 1.32,
    minWave: 2,
    maxPerVisit: 2,
    summary: '立即获得当前等级 {60%} [经验] 进度，可当场触发升级抽卡',
    payload: { xpProgressRatio: 0.6 },
  },
  {
    id: 'relicCrateCommon',
    name: '常规奇物箱',
    kind: 'relic',
    glyph: '⬡',
    accentColor: '#38e8ff',
    basePrice: 52,
    pricePerWave: 4,
    repeatScale: 1.22,
    minWave: 1,
    maxPerVisit: 1,
    summary: '开启获得 {1 件} 未拥有的随机常规奇物',
    payload: { relicRarity: 'common' },
  },
  {
    id: 'relicCrateRare',
    name: '高阶奇物箱',
    kind: 'relic',
    glyph: '✦',
    accentColor: '#c084fc',
    basePrice: 98,
    pricePerWave: 6,
    repeatScale: 1.26,
    minWave: 3,
    maxPerVisit: 1,
    summary: '开启获得 {1 件} 未拥有的随机稀有奇物',
    payload: { relicRarity: 'rare' },
  },
  {
    id: 'relicCrateAbyssal',
    name: '圣渊遗物箱',
    kind: 'relic',
    glyph: '☀',
    accentColor: '#ffd166',
    basePrice: 175,
    pricePerWave: 9,
    repeatScale: 1.35,
    minWave: 6,
    maxPerVisit: 1,
    summary: '开启获得 {1 件} 未拥有的随机圣渊奇物（第 6 波起供应）',
    payload: { relicRarity: 'abyssal' },
  },
];

export const SHOP_ITEM_MAP: Record<ShopItemId, ShopItemDef> = Object.fromEntries(
  SHOP_ITEM_DEFS.map((item) => [item.id, item]),
) as Record<ShopItemId, ShopItemDef>;

export type ForgeActionId = 'starUp' | 'targetedFusion' | 'relicReforge' | 'cursePurge';

export interface ForgeActionDef {
  readonly id: ForgeActionId;
  readonly name: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly basePrice: number;
  readonly pricePerWave: number;
  readonly repeatScale: number;
  readonly minWave: number;
  readonly summary: string;
}

export const FORGE_ACTION_DEFS: readonly ForgeActionDef[] = [
  {
    id: 'starUp',
    name: '协议升星',
    glyph: '▲',
    accentColor: '#38f6ff',
    basePrice: 44,
    pricePerWave: 5,
    repeatScale: 1.32,
    minWave: 1,
    summary: '选定 1 项已解锁且未满级的 [协议]，直接强化 {+1 级}',
  },
  {
    id: 'targetedFusion',
    name: '融合定向铸造',
    glyph: '⚒',
    accentColor: '#ffd166',
    basePrice: 95,
    pricePerWave: 7,
    repeatScale: 1.38,
    minWave: 3,
    summary: '凑齐前置双技后跳过随机抽卡，当场铸造指定高阶 [融合]',
  },
  {
    id: 'relicReforge',
    name: '奇物熔铸升阶',
    glyph: '❖',
    accentColor: '#c084fc',
    basePrice: 68,
    pricePerWave: 5,
    repeatScale: 1.3,
    minWave: 3,
    summary: '消耗 1 件常规奇物，重铸为 1 件未拥有的随机稀有奇物',
  },
  {
    id: 'cursePurge',
    name: '禁忌契约剥离',
    glyph: '⊘',
    accentColor: '#fb7185',
    basePrice: 115,
    pricePerWave: 8,
    repeatScale: 1.45,
    minWave: 3,
    summary: '解除 1 项已签禁忌契约的全部负面约束，同时清除其正面效果',
  },
];

export const FORGE_ACTION_MAP: Record<ForgeActionId, ForgeActionDef> = Object.fromEntries(
  FORGE_ACTION_DEFS.map((a) => [a.id, a]),
) as Record<ForgeActionId, ForgeActionDef>;

export function getShopItemPrice(
  itemId: ShopItemId,
  wave: number,
  priorPurchasesInRun = 0,
  forgeDiscountPct = 0,
): number {
  const def = SHOP_ITEM_MAP[itemId];
  const w = Math.max(1, Math.floor(wave));
  const raw =
    (def.basePrice + (w - 1) * def.pricePerWave) *
    Math.pow(def.repeatScale, Math.max(0, Math.floor(priorPurchasesInRun)));
  const mult = Math.max(0.5, 1 - Math.max(0, Math.min(0.45, forgeDiscountPct)));
  return Math.max(10, Math.round(raw * mult));
}

export function getForgeActionPrice(
  actionId: ForgeActionId,
  wave: number,
  priorUsesInRun = 0,
  forgeDiscountPct = 0,
): number {
  const def = FORGE_ACTION_MAP[actionId];
  const w = Math.max(1, Math.floor(wave));
  const raw =
    (def.basePrice + (w - 1) * def.pricePerWave) *
    Math.pow(def.repeatScale, Math.max(0, Math.floor(priorUsesInRun)));
  const mult = Math.max(0.5, 1 - Math.max(0, Math.min(0.45, forgeDiscountPct)));
  return Math.max(15, Math.round(raw * mult));
}
