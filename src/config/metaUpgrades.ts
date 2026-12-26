export type MetaUpgradeId =
  | 'hullArmor'
  | 'firepower'
  | 'fireRate'
  | 'critCore'
  | 'thruster'
  | 'vfxAmp'
  | 'xpMagnet'
  | 'starterDraft'
  | 'protocolSlots';

export type MetaUpgradeCategory = 'survival' | 'offense' | 'mobility' | 'utility';

export interface MetaUpgradeDef {
  readonly id: MetaUpgradeId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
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
}

export const META_UPGRADES: readonly MetaUpgradeDef[] = [
  {
    id: 'hullArmor',
    name: '船体装甲',
    enName: 'HULL ARMOR',
    glyph: '✚',
    category: 'survival',
    accentColor: '#36f2b4',
    maxLevel: 5,
    costs: [30, 70, 140, 260, 440],
    summary: '每级 [生命上限] {+20} · [自愈] {+0.4/秒}',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `[生命上限] {+${lv * 20}} · [自愈] {+${(lv * 0.4).toFixed(1)}/秒}`,
    describeNext: (nextLv) =>
      `[生命上限] {+${nextLv * 20}} · [自愈] {+${(nextLv * 0.4).toFixed(1)}/秒}`,
  },
  {
    id: 'firepower',
    name: '主炮增幅',
    enName: 'FIREPOWER',
    glyph: '◈',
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
    category: 'offense',
    accentColor: '#ff9642',
    maxLevel: 5,
    costs: [40, 95, 185, 330, 540],
    summary: '每级 [暴击率] {+5%} · [暴伤] {+15%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[暴击率] {+${lv * 5}%} · [暴伤] {+${lv * 15}%}`,
    describeNext: (nextLv) =>
      `[暴击率] {+${nextLv * 5}%} · [暴伤] {+${nextLv * 15}%}`,
  },
  {
    id: 'thruster',
    name: '推进优化',
    enName: 'THRUSTER',
    glyph: '»',
    category: 'mobility',
    accentColor: '#48e5ff',
    maxLevel: 5,
    costs: [30, 70, 140, 250, 420],
    summary: '每级 [移速] {+6%} · [冲刺冷却] {-8%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[移速] {+${lv * 6}%} · [冲刺冷却] {-${lv * 8}%}`,
    describeNext: (nextLv) =>
      `[移速] {+${nextLv * 6}%} · [冲刺冷却] {-${nextLv * 8}%}`,
  },
  {
    id: 'vfxAmp',
    name: '技能共振',
    enName: 'RESONANCE',
    glyph: '✦',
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
    id: 'xpMagnet',
    name: '潮汐汲取',
    enName: 'SIPHON',
    glyph: '◎',
    category: 'utility',
    accentColor: '#a6ff4d',
    maxLevel: 5,
    costs: [30, 70, 135, 240, 400],
    summary: '每级 [经验] {+10%} · [磁吸] 范围 {+20%}',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `[经验] {+${lv * 10}%} · [磁吸] {+${lv * 20}%}`,
    describeNext: (nextLv) =>
      `[经验] {+${nextLv * 10}%} · [磁吸] {+${nextLv * 20}%}`,
  },
  {
    id: 'starterDraft',
    name: '出征备战',
    enName: 'VANGUARD',
    glyph: '⟐',
    category: 'utility',
    accentColor: '#ff52c8',
    maxLevel: 3,
    costs: [75, 195, 420],
    summary: '每级开局 [免费自选] {+1 次} · [潮晶] {+10%}',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `开局 [免费自选] {+${lv} 次} · [潮晶] {+${lv * 10}%}`,
    describeNext: (nextLv) =>
      `开局 [免费自选] {+${nextLv} 次} · [潮晶] {+${nextLv * 10}%}`,
  },
  {
    id: 'protocolSlots',
    name: '协议扩容',
    enName: 'SLOT ARRAY',
    glyph: '⊞',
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
];

export const META_UPGRADE_MAP: Record<MetaUpgradeId, MetaUpgradeDef> = Object.fromEntries(
  META_UPGRADES.map((u) => [u.id, u]),
) as Record<MetaUpgradeId, MetaUpgradeDef>;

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
  };
}

export function getMetaUpgradeCost(id: MetaUpgradeId, currentLevel: number): number | null {
  const def = META_UPGRADE_MAP[id];
  if (currentLevel < 0 || currentLevel >= def.maxLevel) {
    return null;
  }
  return def.costs[currentLevel] ?? null;
}

export function computeMetaBonusesFromLevels(levels: MetaLevels): MetaBonuses {
  const hullLv = Math.max(0, Math.min(META_UPGRADE_MAP.hullArmor.maxLevel, levels.hullArmor));
  const fpLv = Math.max(0, Math.min(META_UPGRADE_MAP.firepower.maxLevel, levels.firepower));
  const frLv = Math.max(0, Math.min(META_UPGRADE_MAP.fireRate.maxLevel, levels.fireRate));
  const critLv = Math.max(0, Math.min(META_UPGRADE_MAP.critCore.maxLevel, levels.critCore));
  const thrLv = Math.max(0, Math.min(META_UPGRADE_MAP.thruster.maxLevel, levels.thruster));
  const vfxLv = Math.max(0, Math.min(META_UPGRADE_MAP.vfxAmp.maxLevel, levels.vfxAmp));
  const xpLv = Math.max(0, Math.min(META_UPGRADE_MAP.xpMagnet.maxLevel, levels.xpMagnet));
  const draftLv = Math.max(
    0,
    Math.min(META_UPGRADE_MAP.starterDraft.maxLevel, levels.starterDraft ?? 0),
  );
  const slotLv = Math.max(
    0,
    Math.min(META_UPGRADE_MAP.protocolSlots.maxLevel, levels.protocolSlots ?? 0),
  );

  return {
    maxHpBonus: hullLv * 20,
    hpRegenPerSec: Number((hullLv * 0.4).toFixed(2)),
    damageMult: 1 + fpLv * 0.12,
    fireRateMult: 1 + frLv * 0.08,
    critChanceBonus: critLv * 0.05,
    critDamageBonus: critLv * 0.15,
    moveSpeedMult: 1 + thrLv * 0.06,
    dashCooldownMult: Math.max(0.5, 1 - thrLv * 0.08),
    vfxPowerMult: 1 + vfxLv * 0.14,
    vfxRadiusMult: 1 + vfxLv * 0.14,
    xpGainMult: 1 + xpLv * 0.1,
    pickupRadiusMult: 1 + xpLv * 0.2,
    starterDraftPicks: draftLv,
    shardGainMult: 1 + draftLv * 0.1,
    upgradeChoiceBonus: slotLv,
  };
}
