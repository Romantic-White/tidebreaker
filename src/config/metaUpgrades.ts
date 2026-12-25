export type MetaUpgradeId =
  | 'hullArmor'
  | 'firepower'
  | 'fireRate'
  | 'critCore'
  | 'thruster'
  | 'vfxAmp'
  | 'xpMagnet'
  | 'starterDraft';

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
    costs: [20, 45, 85, 145, 230],
    summary: '每级 +20 生命上限，+0.4/秒 船体自愈',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `生命上限 +${lv * 20} · 自愈 +${(lv * 0.4).toFixed(1)} HP/s`,
    describeNext: (nextLv) =>
      `生命上限 +${nextLv * 20} · 自愈 +${(nextLv * 0.4).toFixed(1)} HP/s`,
  },
  {
    id: 'firepower',
    name: '主炮增幅',
    enName: 'FIREPOWER',
    glyph: '◈',
    category: 'offense',
    accentColor: '#ff5d8f',
    maxLevel: 5,
    costs: [25, 55, 100, 170, 265],
    summary: '每级 +12% 主武器与全部特效基础伤害',
    describeCurrent: (lv) => (lv <= 0 ? '未强化' : `全伤害 +${lv * 12}%`),
    describeNext: (nextLv) => `全伤害 +${nextLv * 12}%`,
  },
  {
    id: 'fireRate',
    name: '高频充能',
    enName: 'OVERCLOCK',
    glyph: '⚡',
    category: 'offense',
    accentColor: '#ffd166',
    maxLevel: 5,
    costs: [25, 55, 100, 170, 265],
    summary: '每级 +8% 主武器基础射速',
    describeCurrent: (lv) => (lv <= 0 ? '未强化' : `基础射速 +${lv * 8}%`),
    describeNext: (nextLv) => `基础射速 +${nextLv * 8}%`,
  },
  {
    id: 'critCore',
    name: '会心校准',
    enName: 'CRIT CORE',
    glyph: '❖',
    category: 'offense',
    accentColor: '#ff9642',
    maxLevel: 5,
    costs: [30, 65, 115, 190, 290],
    summary: '每级 +5% 暴击率，+15% 暴击伤害',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `暴击率 +${lv * 5}% · 暴伤 +${lv * 15}%`,
    describeNext: (nextLv) =>
      `暴击率 +${nextLv * 5}% · 暴伤 +${nextLv * 15}%`,
  },
  {
    id: 'thruster',
    name: '推进优化',
    enName: 'THRUSTER',
    glyph: '»',
    category: 'mobility',
    accentColor: '#48e5ff',
    maxLevel: 5,
    costs: [20, 45, 85, 145, 225],
    summary: '每级 +6% 移动速度，-8% 冲刺冷却',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `移速 +${lv * 6}% · 冲刺冷却 -${lv * 8}%`,
    describeNext: (nextLv) =>
      `移速 +${nextLv * 6}% · 冲刺冷却 -${nextLv * 8}%`,
  },
  {
    id: 'vfxAmp',
    name: '特效共振',
    enName: 'RESONANCE',
    glyph: '✦',
    category: 'offense',
    accentColor: '#d06bff',
    maxLevel: 5,
    costs: [35, 75, 130, 210, 320],
    summary: '每级 +14% 全部特技触发威力与波及半径',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `特效威力与范围 +${lv * 14}%`,
    describeNext: (nextLv) => `特效威力与范围 +${nextLv * 14}%`,
  },
  {
    id: 'xpMagnet',
    name: '潮汐汲取',
    enName: 'SIPHON',
    glyph: '◎',
    category: 'utility',
    accentColor: '#a6ff4d',
    maxLevel: 5,
    costs: [20, 45, 80, 135, 210],
    summary: '每级 +10% 经验获取，+20% 结晶磁吸半径',
    describeCurrent: (lv) =>
      lv <= 0 ? '未强化' : `经验 +${lv * 10}% · 磁吸范围 +${lv * 20}%`,
    describeNext: (nextLv) =>
      `经验 +${nextLv * 10}% · 磁吸范围 +${nextLv * 20}%`,
  },
  {
    id: 'starterDraft',
    name: '出征备战',
    enName: 'VANGUARD',
    glyph: '⟐',
    category: 'utility',
    accentColor: '#ff52c8',
    maxLevel: 3,
    costs: [50, 130, 260],
    summary: '每级开局立获 +1 次免费构筑自选，潮晶收获 +10%',
    describeCurrent: (lv) =>
      lv <= 0
        ? '未强化'
        : `开局免费自选 +${lv} 次 · 潮晶收获 +${lv * 10}%`,
    describeNext: (nextLv) =>
      `开局免费自选 +${nextLv} 次 · 潮晶收获 +${nextLv * 10}%`,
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
    Math.min(META_UPGRADE_MAP.starterDraft.maxLevel, levels.starterDraft),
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
  };
}
