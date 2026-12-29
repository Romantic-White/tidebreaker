export type MetaUpgradeId =
  | 'hullArmor'
  | 'firepower'
  | 'fireRate'
  | 'critCore'
  | 'thruster'
  | 'vfxAmp'
  | 'xpMagnet'
  | 'starterDraft'
  | 'protocolSlots'
  | 'rerollStock'
  | 'banishStock'
  | 'forgeDiscount'
  | 'relicStarter'
  | 'beaconBoost'
  | 'overclockResearch';

export type MetaUpgradeCategory = 'survival' | 'offense' | 'mobility' | 'utility';

export type MetaUpgradeBranch = 'combat' | 'engineering' | 'recon';

export interface MetaBranchDef {
  readonly id: MetaUpgradeBranch;
  readonly name: string;
  readonly enName: string;
  readonly accentColor: string;
  readonly description: string;
}

export const META_BRANCHES: readonly MetaBranchDef[] = [
  {
    id: 'combat',
    name: '火控武装',
    enName: 'COMBAT ARMS',
    accentColor: '#ff5d8f',
    description: '主炮出力、暴击校准、技能共振与长期超频研究',
  },
  {
    id: 'engineering',
    name: '星港工程',
    enName: 'ENGINEERING',
    accentColor: '#36f2b4',
    description: '船体装甲、推进器、协议槽扩容、熔炉折价与奇物货舱',
  },
  {
    id: 'recon',
    name: '深空侦察',
    enName: 'DEEP RECON',
    accentColor: '#48e5ff',
    description: '经验虹吸、出征自选、重随禁用库存与战场信标增幅',
  },
];

export interface MetaUpgradeDef {
  readonly id: MetaUpgradeId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly branch: MetaUpgradeBranch;
  readonly category: MetaUpgradeCategory;
  readonly accentColor: string;
  readonly maxLevel: number;
  /** Shard cost for each upgrade step: costs[currentLevel] buys currentLevel + 1. */
  readonly costs: readonly number[];
  readonly summary: string;
  readonly describeCurrent: (level: number) => string;
  readonly describeNext: (nextLevel: number) => string;
}

export type MetaLevels = Record<MetaUpgradeId, number>;

export interface MetaBonuses {
  readonly maxHpBonus: number;
  readonly hpRegenPerSec: number;
  readonly damageMult: number;
  readonly fireRateMult: number;
  readonly critChanceBonus: number;
  readonly critDamageBonus: number;
  readonly moveSpeedMult: number;
  readonly dashCooldownMult: number;
  readonly vfxPowerMult: number;
  readonly vfxRadiusMult: number;
  readonly xpGainMult: number;
  readonly pickupRadiusMult: number;
  readonly starterDraftPicks: number;
  readonly shardGainMult: number;
  readonly upgradeChoiceBonus: number;
  // Extended v0.6 Starport Tech Tree Bonuses
  readonly rerollCharges: number;
  readonly banishCharges: number;
  readonly forgeDiscountPct: number;
  readonly starterRelicCount: number;
  readonly starterRareRelicGuarantee: boolean;
  readonly beaconCaptureSpeedMult: number;
  readonly beaconRewardMult: number;
  readonly overclockResearchLevel: number;
}

const OVERCLOCK_RESEARCH_MAX = 50;

const OVERCLOCK_RESEARCH_COSTS: readonly number[] = Array.from(
  { length: OVERCLOCK_RESEARCH_MAX },
  (_, lv) => Math.round(120 + lv * 55 + Math.pow(lv, 1.55) * 14),
);

export const META_UPGRADES: readonly MetaUpgradeDef[] = [
  // ==================== 火控武装 (combat, 5) ====================
  {
    id: 'firepower',
    name: '主炮增幅',
    enName: 'FIREPOWER',
    glyph: '◈',
    branch: 'combat',
    category: 'offense',
    accentColor: '#ff5d8f',
    maxLevel: 5,
    costs: [35, 80, 160, 290, 480],
    summary: '每级 [全伤害] {+12%}',
    describeCurrent: (lv) => (lv <= 0 ? '未强化' : `[全伤害] {+${lv * 12}%}`),
    describeNext: (nextLv) => `[全伤害] {+${nextLv * 12}%}`,
  },
  {
    id: 'fireRate',
    name: '高频充能',
    enName: 'OVERCLOCK',
    glyph: '⚡',
    branch: 'combat',
    category: 'offense',
    accentColor: '#ffd166',
    maxLevel: 5,
    costs: [35, 80, 160, 290, 480],
    summary: '每级主炮 [射速] {+8%}',
    describeCurrent: (lv) => (lv <= 0 ? '未强化' : `[射速] {+${lv * 8}%}`),
    describeNext: (nextLv) => `[射速] {+${nextLv * 8}%}`,
  },
  {
    id: 'critCore',
    name: '会心校准',
    enName: 'CRIT CORE',
    glyph: '❖',
    branch: 'combat',
    category: 'offense',
    accentColor: '#ff9642',
    maxLevel: 5,
    costs: [40, 95, 185, 330, 540],
    summary: '每级 [暴击率] {+5%}，[暴伤] {+15%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[暴击率] {+${lv * 5}%}，[暴伤] {+${lv * 15}%}`,
    describeNext: (nextLv) =>
      `[暴击率] {+${nextLv * 5}%}，[暴伤] {+${nextLv * 15}%}`,
  },
  {
    id: 'vfxAmp',
    name: '技能共振',
    enName: 'RESONANCE',
    glyph: '✦',
    branch: 'combat',
    category: 'offense',
    accentColor: '#d06bff',
    maxLevel: 5,
    costs: [45, 105, 200, 360, 580],
    summary: '每级 [技能威力] 与 [范围] {+14%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[技能威力] 与 [范围] {+${lv * 14}%}`,
    describeNext: (nextLv) => `[技能威力] 与 [范围] {+${nextLv * 14}%}`,
  },
  {
    id: 'overclockResearch',
    name: '星港超频研究',
    enName: 'APEX RESEARCH',
    glyph: '∞',
    branch: 'combat',
    category: 'offense',
    accentColor: '#ff477e',
    maxLevel: OVERCLOCK_RESEARCH_MAX,
    costs: OVERCLOCK_RESEARCH_COSTS,
    summary: '每级 [全伤害] {+2%}、[生命上限] {+4}、[潮晶] {+2%}（上限 {50} 级）',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未启动研究'
        : `[全伤害] {+${lv * 2}%}，[生命上限] {+${lv * 4}}，[潮晶] {+${lv * 2}%}`,
    describeNext: (nextLv) =>
      `[全伤害] {+${nextLv * 2}%}，[生命上限] {+${nextLv * 4}}，[潮晶] {+${nextLv * 2}%}`,
  },

  // ==================== 星港工程 (engineering, 5) ====================
  {
    id: 'hullArmor',
    name: '船体装甲',
    enName: 'HULL ARMOR',
    glyph: '✚',
    branch: 'engineering',
    category: 'survival',
    accentColor: '#36f2b4',
    maxLevel: 5,
    costs: [30, 70, 140, 260, 440],
    summary: '每级 [生命上限] {+15}，[自愈] {+0.25/秒}',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `[生命上限] {+${lv * 15}}，[自愈] {+${(lv * 0.25).toFixed(2)}/秒}`,
    describeNext: (nextLv) =>
      `[生命上限] {+${nextLv * 15}}，[自愈] {+${(nextLv * 0.25).toFixed(2)}/秒}`,
  },
  {
    id: 'thruster',
    name: '推进优化',
    enName: 'THRUSTER',
    glyph: '»',
    branch: 'engineering',
    category: 'mobility',
    accentColor: '#48e5ff',
    maxLevel: 5,
    costs: [30, 70, 140, 250, 420],
    summary: '每级 [移速] {+6%}，[冲刺冷却] {-8%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[移速] {+${lv * 6}%}，[冲刺冷却] {-${lv * 8}%}`,
    describeNext: (nextLv) =>
      `[移速] {+${nextLv * 6}%}，[冲刺冷却] {-${nextLv * 8}%}`,
  },
  {
    id: 'protocolSlots',
    name: '协议扩容',
    enName: 'SLOT ARRAY',
    glyph: '⊞',
    branch: 'engineering',
    category: 'utility',
    accentColor: '#38f6ff',
    maxLevel: 3,
    costs: [55, 145, 310],
    summary: '每级升级可选 [协议] 数量 {+1}（最高 {6} 选 1）',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化（默认 {3} 选 1）'
        : `升级可选 [协议] {+${lv}}（基础 {${3 + lv}} 选 1）`,
    describeNext: (nextLv) =>
      `升级可选 [协议] {+${nextLv}}（基础 {${3 + nextLv}} 选 1）`,
  },
  {
    id: 'forgeDiscount',
    name: '熔炉精炼',
    enName: 'FORGE REFINERY',
    glyph: '⚒',
    branch: 'engineering',
    category: 'utility',
    accentColor: '#fbbf24',
    maxLevel: 5,
    costs: [45, 110, 210, 360, 560],
    summary: '每级星界商站与熔炉星尘消费 {-7%}（最高 {-35%}）',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化（原价结算）' : `商站与熔炉消费 {-${lv * 7}%}`,
    describeNext: (nextLv) => `商站与熔炉消费 {-${nextLv * 7}%}`,
  },
  {
    id: 'relicStarter',
    name: '初始奇物仓',
    enName: 'RELIC CARGO',
    glyph: '⬡',
    branch: 'engineering',
    category: 'utility',
    accentColor: '#c084fc',
    maxLevel: 3,
    costs: [120, 280, 560],
    summary: '每级出击自带随机奇物 {+1 件}，满级必含 {1 件} 稀有奇物',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未配备奇物货舱'
        : lv >= 3
          ? `出击自带 {3 件} 奇物（保底 {1 件} 稀有）`
          : `出击自带 {${lv} 件} 随机普通奇物`,
    describeNext: (nextLv) =>
      nextLv >= 3
        ? `出击自带 {3 件} 奇物（保底 {1 件} 稀有）`
        : `出击自带 {${nextLv} 件} 随机普通奇物`,
  },

  // ==================== 深空侦察 (recon, 5) ====================
  {
    id: 'xpMagnet',
    name: '潮汐汲取',
    enName: 'SIPHON',
    glyph: '◎',
    branch: 'recon',
    category: 'utility',
    accentColor: '#a6ff4d',
    maxLevel: 5,
    costs: [30, 70, 135, 240, 400],
    summary: '每级 [经验] {+10%}，[磁吸] 范围 {+20%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[经验] {+${lv * 10}%}，[磁吸] {+${lv * 20}%}`,
    describeNext: (nextLv) =>
      `[经验] {+${nextLv * 10}%}，[磁吸] {+${nextLv * 20}%}`,
  },
  {
    id: 'starterDraft',
    name: '出征备战',
    enName: 'VANGUARD',
    glyph: '⟐',
    branch: 'recon',
    category: 'utility',
    accentColor: '#ff52c8',
    maxLevel: 3,
    costs: [75, 195, 420],
    summary: '每级开局 [免费自选] {+1 次}，[潮晶] {+10%}',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `开局 [免费自选] {+${lv} 次}，[潮晶] {+${lv * 10}%}`,
    describeNext: (nextLv) =>
      `开局 [免费自选] {+${nextLv} 次}，[潮晶] {+${nextLv * 10}%}`,
  },
  {
    id: 'rerollStock',
    name: '协议重随',
    enName: 'DRAFT REROLL',
    glyph: '↻',
    branch: 'recon',
    category: 'utility',
    accentColor: '#38e8ff',
    maxLevel: 5,
    costs: [40, 95, 180, 310, 490],
    summary: '每级单局初始 [协议] 重随次数 {+1}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未配备重随配额' : `单局自带 {${lv} 次} 免费协议重随`,
    describeNext: (nextLv) => `单局自带 {${nextLv} 次} 免费协议重随`,
  },
  {
    id: 'banishStock',
    name: '协议禁用',
    enName: 'DRAFT BANISH',
    glyph: '⊘',
    branch: 'recon',
    category: 'utility',
    accentColor: '#fb7185',
    maxLevel: 4,
    costs: [55, 130, 250, 430],
    summary: '每级单局可永久剔除不需要的候选 [协议] {+1 次}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未开启禁用通道' : `单局自带 {${lv} 次} 协议禁用`,
    describeNext: (nextLv) => `单局自带 {${nextLv} 次} 协议禁用`,
  },
  {
    id: 'beaconBoost',
    name: '战场信标增幅',
    enName: 'BEACON LINK',
    glyph: '△',
    branch: 'recon',
    category: 'mobility',
    accentColor: '#2ee6a6',
    maxLevel: 5,
    costs: [40, 90, 175, 300, 470],
    summary: '每级信标占领提速 {+18%}，信标与补给奖励倍率 {+20%}',
    describeCurrent: (lv) =>
      lv <= 0
        ? '标准信标链路'
        : `占领速度 {+${lv * 18}%}，奖励倍率 {+${lv * 20}%}`,
    describeNext: (nextLv) =>
      `占领速度 {+${nextLv * 18}%}，奖励倍率 {+${nextLv * 20}%}`,
  },
];

export const META_UPGRADE_MAP: Record<MetaUpgradeId, MetaUpgradeDef> = Object.fromEntries(
  META_UPGRADES.map((u) => [u.id, u]),
) as Record<MetaUpgradeId, MetaUpgradeDef>;

export const META_UPGRADES_BY_BRANCH: Record<MetaUpgradeBranch, readonly MetaUpgradeDef[]> = {
  combat: META_UPGRADES.filter((u) => u.branch === 'combat'),
  engineering: META_UPGRADES.filter((u) => u.branch === 'engineering'),
  recon: META_UPGRADES.filter((u) => u.branch === 'recon'),
};

export function createDefaultMetaLevels(): MetaLevels {
  return {
    hullArmor: 0,
    firepower: 0,
    fireRate: 0,
    critCore: 0,
    thruster: 0,
    vfxAmp: 0,
    xpMagnet: 0,
    starterDraft: 0,
    protocolSlots: 0,
    rerollStock: 0,
    banishStock: 0,
    forgeDiscount: 0,
    relicStarter: 0,
    beaconBoost: 0,
    overclockResearch: 0,
  };
}

export function getMetaUpgradeCost(id: MetaUpgradeId, currentLevel: number): number | null {
  const def = META_UPGRADE_MAP[id];
  if (currentLevel < 0 || currentLevel >= def.maxLevel) {
    return null;
  }
  return def.costs[currentLevel] ?? null;
}

function clampMetaLevel(id: MetaUpgradeId, value: number | undefined): number {
  const raw = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.max(0, Math.min(META_UPGRADE_MAP[id].maxLevel, raw));
}

export function computeMetaBonusesFromLevels(levels: Partial<MetaLevels>): MetaBonuses {
  const hullLv = clampMetaLevel('hullArmor', levels.hullArmor);
  const fpLv = clampMetaLevel('firepower', levels.firepower);
  const frLv = clampMetaLevel('fireRate', levels.fireRate);
  const critLv = clampMetaLevel('critCore', levels.critCore);
  const thrLv = clampMetaLevel('thruster', levels.thruster);
  const vfxLv = clampMetaLevel('vfxAmp', levels.vfxAmp);
  const xpLv = clampMetaLevel('xpMagnet', levels.xpMagnet);
  const draftLv = clampMetaLevel('starterDraft', levels.starterDraft);
  const slotLv = clampMetaLevel('protocolSlots', levels.protocolSlots);
  const rerollLv = clampMetaLevel('rerollStock', levels.rerollStock);
  const banishLv = clampMetaLevel('banishStock', levels.banishStock);
  const forgeLv = clampMetaLevel('forgeDiscount', levels.forgeDiscount);
  const relicLv = clampMetaLevel('relicStarter', levels.relicStarter);
  const beaconLv = clampMetaLevel('beaconBoost', levels.beaconBoost);
  const researchLv = clampMetaLevel('overclockResearch', levels.overclockResearch);

  return {
    maxHpBonus: hullLv * 15 + researchLv * 4,
    hpRegenPerSec: Number((hullLv * 0.25).toFixed(2)),
    damageMult: Number((1 + fpLv * 0.12 + researchLv * 0.02).toFixed(4)),
    fireRateMult: Number((1 + frLv * 0.08).toFixed(4)),
    critChanceBonus: Number((critLv * 0.05).toFixed(4)),
    critDamageBonus: Number((critLv * 0.15).toFixed(4)),
    moveSpeedMult: Number((1 + thrLv * 0.06).toFixed(4)),
    dashCooldownMult: Number(Math.max(0.5, 1 - thrLv * 0.08).toFixed(4)),
    vfxPowerMult: Number((1 + vfxLv * 0.14).toFixed(4)),
    vfxRadiusMult: Number((1 + vfxLv * 0.14).toFixed(4)),
    xpGainMult: Number((1 + xpLv * 0.1).toFixed(4)),
    pickupRadiusMult: Number((1 + xpLv * 0.2).toFixed(4)),
    starterDraftPicks: draftLv,
    shardGainMult: Number((1 + draftLv * 0.1 + researchLv * 0.02).toFixed(4)),
    upgradeChoiceBonus: slotLv,
    rerollCharges: rerollLv,
    banishCharges: banishLv,
    forgeDiscountPct: Number((forgeLv * 0.07).toFixed(4)),
    starterRelicCount: relicLv,
    starterRareRelicGuarantee: relicLv >= 3,
    beaconCaptureSpeedMult: Number((1 + beaconLv * 0.18).toFixed(4)),
    beaconRewardMult: Number((1 + beaconLv * 0.2).toFixed(4)),
    overclockResearchLevel: researchLv,
  };
}
