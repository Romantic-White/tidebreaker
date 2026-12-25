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
  | 'overdrive';

export type UpgradeTrack = 'core' | 'support';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly name: string;
  readonly badge: string;
  readonly glyph: string;
  readonly track: UpgradeTrack;
  readonly maxLevel: number;
  readonly describe: (nextLevel: number) => string;
}

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'contagion',
    name: '传染脉冲',
    badge: '传染核心',
    glyph: '◈',
    track: 'core',
    maxLevel: 8,
    describe: (lv) =>
      `传染扩散半径 +18%，连锁引爆伤害大幅提高，单次最多感染 ${Math.min(5, 1 + lv)} 个邻近敌群。`,
  },
  {
    id: 'pierce',
    name: '贯穿极光',
    badge: '贯穿核心',
    glyph: '⟐',
    track: 'core',
    maxLevel: 8,
    describe: (lv) =>
      `光束穿透数 +${lv >= 4 ? 3 : 2}，弹道加粗并额外对重甲与潮核造成 +22% 破甲伤害。`,
  },
  {
    id: 'blades',
    name: '旋刃阵列',
    badge: '旋刃核心',
    glyph: '✦',
    track: 'core',
    maxLevel: 8,
    describe: () =>
      `增加 1 枚环绕等离子旋刃，提升旋转速度、切削半径与近身绞杀伤害。`,
  },
  {
    id: 'chainAmp',
    name: '连锁共振',
    badge: '连锁核心',
    glyph: '∞',
    track: 'core',
    maxLevel: 6,
    describe: () =>
      `延长连锁衰减窗口 +0.7s，连锁层数伤害加成与过载充能速率同步提升。`,
  },
  {
    id: 'multishot',
    name: '分束齐射',
    badge: '火力强化',
    glyph: '⫸',
    track: 'support',
    maxLevel: 5,
    describe: () =>
      `每次齐射额外增加 2 枚霓虹针弹，织出更宽的破冰扇面火力网。`,
  },
  {
    id: 'fireRate',
    name: '高频脉冲',
    badge: '射速强化',
    glyph: '⚡',
    track: 'support',
    maxLevel: 6,
    describe: () =>
      `主武器射速 +20%，弹道速度 +12%，压制潮墙推进速度。`,
  },
  {
    id: 'dashWave',
    name: '破冰冲波',
    badge: '冲刺强化',
    glyph: '»',
    track: 'support',
    maxLevel: 5,
    describe: () =>
      `冲刺冷却 -15%，冲刺结束释放更强环形冲击波并引燃传染。`,
  },
  {
    id: 'magnet',
    name: '引力虹吸',
    badge: '收集强化',
    glyph: '◎',
    track: 'support',
    maxLevel: 5,
    describe: () =>
      `经验结晶吸附范围 +38%，击破获取经验值 +15%。`,
  },
  {
    id: 'hull',
    name: '船体扩容',
    badge: '生存强化',
    glyph: '✚',
    track: 'support',
    maxLevel: 6,
    describe: () =>
      `生命上限 +25，立即修复 35 点船体耐久并略微提升移动速度。`,
  },
  {
    id: 'overdrive',
    name: '深潜反应堆',
    badge: '过载强化',
    glyph: '❖',
    track: 'support',
    maxLevel: 5,
    describe: () =>
      `过载充能速度 +24%，深潜持续时间 +1.8s，深潜期间射速进一步提升。`,
  },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;
