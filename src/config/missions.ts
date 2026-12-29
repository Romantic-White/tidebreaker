/**
 * Starport Persistent Bounty Missions (18 项星港局外常驻悬赏指令).
 *
 * - First 3 onboarding missions always occupy the initial 3 active slots so new pilots
 *   immediately discover resonance beacons, bipolar absorption, and the post-boss supply station.
 * - Remaining 15 rotating pool missions refill cleared slots one-by-one without duplicates,
 *   providing continuous per-run goals and steady shard income (90 ~ 260 shards each).
 */

export type MissionId =
  // 3 Onboarding Missions (always initial 3 active slots)
  | 'm_first_beacon'
  | 'm_first_polarity'
  | 'm_first_boss'
  // 15 Rotating Pool Missions
  | 'm_void_rifts'
  | 'm_slipstream_rings'
  | 'm_weapon_evolution'
  | 'm_first_fusion'
  | 'm_deep_encounter'
  | 'm_two_hulls'
  | 'm_graze_run_15'
  | 'm_elite_hunter_12'
  | 'm_synergy_tier4'
  | 'm_shop_relic_buy'
  | 'm_reach_wave_6'
  | 'm_reach_wave_9'
  | 'm_reach_wave_12'
  | 'm_overdrive_burst'
  | 'm_polarity_master_20';

export type MissionPhase = 'onboarding' | 'rotating';

export type MissionTrackingMode = 'add' | 'max' | 'unique_hulls';

export type MissionMetricKey =
  | 'beaconsCaptured'
  | 'polarityAbsorbs'
  | 'bossesDefeated'
  | 'riftsDestroyed'
  | 'slipstreamsPassed'
  | 'weaponEvolutions'
  | 'fusionsUnlocked'
  | 'encountersCompleted'
  | 'uniqueHullsUsed'
  | 'grazesInRun'
  | 'elitesKilled'
  | 'maxSynergyTierReached'
  | 'shopRelicsBought'
  | 'waveReached'
  | 'overdriveActivations';

export interface StarportMissionDef {
  readonly id: MissionId;
  readonly code: string;
  readonly phase: MissionPhase;
  readonly name: string;
  readonly description: string;
  readonly guideTip: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly metric: MissionMetricKey;
  readonly mode: MissionTrackingMode;
  readonly target: number;
  readonly unitLabel: string;
  /** Optional display multiplier for tier-indexed metrics (e.g. tier 2 => 4 阶). */
  readonly displayScale?: number;
  readonly rewardShards: number;
}

export const STARPORT_MISSIONS: readonly StarportMissionDef[] = [
  // ==================== 3 Onboarding Missions (新手引导必出 3 槽) ====================
  {
    id: 'm_first_beacon',
    code: 'MSN-01',
    phase: 'onboarding',
    name: '接管共振信标',
    description: '在战区占领 1 座「共振信标」（站入绿/青圈 4 秒）',
    guideTip: '看到战场亮起绿/青色大圆圈时驶入圈内稳住 4 秒，占领成功会清弹并掉落丰厚奖励。',
    glyph: '▼',
    accentColor: '#36f2b4',
    metric: 'beaconsCaptured',
    mode: 'add',
    target: 1,
    unitLabel: '座',
    rewardShards: 90,
  },
  {
    id: 'm_first_polarity',
    code: 'MSN-02',
    phase: 'onboarding',
    name: '相位极性吸收',
    description: '按 Q 切相位吸收 5 颗极性敌弹',
    guideTip: '按 Q 切换阳极（金）/ 阴极（青），撞上与自身同色的发光极性弹不仅免伤还会反射高伤光矛。',
    glyph: '◈',
    accentColor: '#38e8ff',
    metric: 'polarityAbsorbs',
    mode: 'add',
    target: 5,
    unitLabel: '颗',
    rewardShards: 100,
  },
  {
    id: 'm_first_boss',
    code: 'MSN-03',
    phase: 'onboarding',
    name: '初破巨核与整备',
    description: '击败 1 位战区首领并进入首领后补给站',
    guideTip: '第 3 波末会降临首领；击破后必掉棱镜奇物 3 选 1，并自动停靠【星界补给站】消费星尘碎屑。',
    glyph: '♛',
    accentColor: '#ffd166',
    metric: 'bossesDefeated',
    mode: 'add',
    target: 1,
    unitLabel: '位',
    rewardShards: 120,
  },

  // ==================== 15 Rotating Pool Missions (进阶长期循环悬赏池) ====================
  {
    id: 'm_void_rifts',
    code: 'MSN-04',
    phase: 'rotating',
    name: '封堵虚空裂隙',
    description: '累计摧毁 2 座「虚空裂隙」',
    guideTip: '第 3 波起或选择【虚空裂隙带】航道会出现紫色涌怪裂隙，主动转火拆掉能断怪兼赚额外潮晶。',
    glyph: '◉',
    accentColor: '#a855f7',
    metric: 'riftsDestroyed',
    mode: 'add',
    target: 2,
    unitLabel: '座',
    rewardShards: 110,
  },
  {
    id: 'm_slipstream_rings',
    code: 'MSN-05',
    phase: 'rotating',
    name: '穿梭超导加速环',
    description: '累计穿过 6 座战区「超导加速环」',
    guideTip: '直接高速穿进青蓝色加速环，立即重置冲刺冷却并获得 3 秒移速射速狂热。',
    glyph: '»',
    accentColor: '#20e3d0',
    metric: 'slipstreamsPassed',
    mode: 'add',
    target: 6,
    unitLabel: '次',
    rewardShards: 100,
  },
  {
    id: 'm_weapon_evolution',
    code: 'MSN-06',
    phase: 'rotating',
    name: '主炮分支进化',
    description: '触发并完成 1 次主炮分支进化（单局升至 Lv.5 或 Lv.10）',
    guideTip: '每局升到 5 级与 10 级时自动弹出 3 选 1 永久主炮质变进化，直接重塑弹道机制。',
    glyph: '✧',
    accentColor: '#f472ff',
    metric: 'weaponEvolutions',
    mode: 'add',
    target: 1,
    unitLabel: '次',
    rewardShards: 120,
  },
  {
    id: 'm_deep_encounter',
    code: 'MSN-07',
    phase: 'rotating',
    name: '回应深空奇遇',
    description: '触发并完成 1 次深空奇遇事件',
    guideTip: '波次间隙选择【失落黑匣子信号】分岔航道即可进入深空奇遇，做出抉择赢取稀有收益。',
    glyph: '⌖',
    accentColor: '#c084fc',
    metric: 'encountersCompleted',
    mode: 'add',
    target: 1,
    unitLabel: '次',
    rewardShards: 110,
  },
  {
    id: 'm_two_hulls',
    code: 'MSN-08',
    phase: 'rotating',
    name: '多舰战术轮换',
    description: '使用任意 2 架不同战舰出击（含每日免费试飞战舰）',
    guideTip: '在【机库与战备】切换已解锁战舰，或直接免费体验今日轮换试飞战舰出击一次即可计入。',
    glyph: '⫸',
    accentColor: '#5eead4',
    metric: 'uniqueHullsUsed',
    mode: 'unique_hulls',
    target: 2,
    unitLabel: '架',
    rewardShards: 130,
  },
  {
    id: 'm_graze_run_15',
    code: 'MSN-09',
    phase: 'rotating',
    name: '刀尖擦弹演练',
    description: '单局内完成 15 次贴身擦弹',
    guideTip: '贴着敌方光弹外缘掠过但不吃命中，既能刷出擦弹计数，还能飞快充满终极过载槽。',
    glyph: '⚡',
    accentColor: '#38bdf8',
    metric: 'grazesInRun',
    mode: 'max',
    target: 15,
    unitLabel: '次',
    rewardShards: 120,
  },
  {
    id: 'm_shop_relic_buy',
    code: 'MSN-10',
    phase: 'rotating',
    name: '星界商站采购',
    description: '在【星界补给站】花星尘碎屑购入 2 件棱镜奇物',
    guideTip: '清怪捡星尘碎屑，或在【星尘富矿区】攒预算，进补给站直接买下心仪的被动奇物。',
    glyph: '❖',
    accentColor: '#fbbf24',
    metric: 'shopRelicsBought',
    mode: 'add',
    target: 2,
    unitLabel: '件',
    rewardShards: 130,
  },
  {
    id: 'm_reach_wave_6',
    code: 'MSN-11',
    phase: 'rotating',
    name: '突破折光回廊',
    description: '单局推进抵达第 6 波',
    guideTip: '打完第 3 波首领记得用碎屑补血买奇物，并尽量集中点高同一支流派协议。',
    glyph: '⬨',
    accentColor: '#7dd3fc',
    metric: 'waveReached',
    mode: 'max',
    target: 6,
    unitLabel: '波',
    rewardShards: 140,
  },
  {
    id: 'm_elite_hunter_12',
    code: 'MSN-12',
    phase: 'rotating',
    name: '禁卫精英清剿',
    description: '累计击破 12 名带词缀精英敌机',
    guideTip: '常规波次及【精英猎场】航道会刷出带词缀光环的强化精英，击破必掉高额星尘与经验。',
    glyph: '⬡',
    accentColor: '#fb7185',
    metric: 'elitesKilled',
    mode: 'add',
    target: 12,
    unitLabel: '名',
    rewardShards: 140,
  },
  {
    id: 'm_synergy_tier4',
    code: 'MSN-13',
    phase: 'rotating',
    name: '四阶流派共振',
    description: '单局将任意 1 支流派羁绊点亮至 4 阶',
    guideTip: '升级时优先挑选带有相同流派标签（如雷弧、极寒、光束、爆破等）的协议凑满 4 阶。',
    glyph: '⟐',
    accentColor: '#e879f9',
    metric: 'maxSynergyTierReached',
    mode: 'max',
    target: 2,
    unitLabel: '阶',
    displayScale: 2,
    rewardShards: 150,
  },
  {
    id: 'm_first_fusion',
    code: 'MSN-14',
    phase: 'rotating',
    name: '铸造双技融合',
    description: '在战局内解锁 1 项双技高阶融合',
    guideTip: '把一组配方里的两项基础协议都升至满级，或在补给站【棱镜熔炉】直接定向合成。',
    glyph: '☀',
    accentColor: '#ff9f43',
    metric: 'fusionsUnlocked',
    mode: 'add',
    target: 1,
    unitLabel: '项',
    rewardShards: 160,
  },
  {
    id: 'm_overdrive_burst',
    code: 'MSN-15',
    phase: 'rotating',
    name: '终极过载爆发',
    description: '累计开启 6 次战舰专属终极过载',
    guideTip: '擦弹、连杀与相位吸收都会给过载槽充能；满槽后按 E 或鼠标右键释放战舰专属大招。',
    glyph: '✹',
    accentColor: '#ff5d8f',
    metric: 'overdriveActivations',
    mode: 'add',
    target: 6,
    unitLabel: '次',
    rewardShards: 130,
  },
  {
    id: 'm_reach_wave_9',
    code: 'MSN-16',
    phase: 'rotating',
    name: '贯通裂辉断层',
    description: '单局推进抵达第 9 波',
    guideTip: '第 7 波起母巢与精英激增，尽早成型 1 项双技融合并保留冲刺无敌帧躲激光预警。',
    glyph: '☤',
    accentColor: '#f43f5e',
    metric: 'waveReached',
    mode: 'max',
    target: 9,
    unitLabel: '波',
    rewardShards: 190,
  },
  {
    id: 'm_polarity_master_20',
    code: 'MSN-17',
    phase: 'rotating',
    name: '双极弹海吞噬',
    description: '累计相位吸收 20 颗极性敌弹',
    guideTip: '选择【双极风暴区】航道可一次遇到大量极性弹幕，切好颜色连吞反击既安全又高效。',
    glyph: '⚡',
    accentColor: '#38f6ff',
    metric: 'polarityAbsorbs',
    mode: 'add',
    target: 20,
    unitLabel: '颗',
    rewardShards: 180,
  },
  {
    id: 'm_reach_wave_12',
    code: 'MSN-18',
    phase: 'rotating',
    name: '深入奇点深井',
    description: '单局推进抵达第 12 波',
    guideTip: '善用星港永久强化、战舰熟练度加成与【棱镜熔炉】升星融合，稳步踏入终局扇区。',
    glyph: '∞',
    accentColor: '#ffd166',
    metric: 'waveReached',
    mode: 'max',
    target: 12,
    unitLabel: '波',
    rewardShards: 260,
  },
];

export const ALL_MISSION_IDS: readonly MissionId[] = STARPORT_MISSIONS.map((m) => m.id);

export const ONBOARDING_MISSION_IDS: readonly MissionId[] = STARPORT_MISSIONS.filter(
  (m) => m.phase === 'onboarding',
).map((m) => m.id);

export const ROTATING_MISSION_IDS: readonly MissionId[] = STARPORT_MISSIONS.filter(
  (m) => m.phase === 'rotating',
).map((m) => m.id);

export const STARPORT_MISSION_MAP: Record<MissionId, StarportMissionDef> = Object.fromEntries(
  STARPORT_MISSIONS.map((m) => [m.id, m]),
) as Record<MissionId, StarportMissionDef>;

const VALID_MISSION_SET = new Set<string>(ALL_MISSION_IDS);

export function isMissionId(value: unknown): value is MissionId {
  return typeof value === 'string' && VALID_MISSION_SET.has(value);
}

export function getMissionDef(id: MissionId): StarportMissionDef {
  return STARPORT_MISSION_MAP[id] ?? STARPORT_MISSIONS[0];
}

/**
 * Formats mission progress for compact HUD / Starport bounty card display.
 */
export function formatMissionProgress(def: StarportMissionDef, rawProgress: number): string {
  const clamped = Math.max(0, Math.min(def.target, Math.floor(rawProgress)));
  const scale = def.displayScale ?? 1;
  const shownCur = clamped * scale;
  const shownTarget = def.target * scale;
  return `${shownCur} / ${shownTarget} ${def.unitLabel}`;
}
