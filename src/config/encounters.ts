import type { CurseId, RelicRarity } from './relics.ts';
import type { SeededRng } from './modes.ts';
import type { RGBA } from './themes.ts';

/* ==================== 5 Sector Chapters (五大星域章节) ==================== */

export type SectorChapterId =
  | 'outer_rim'
  | 'refract_corridor'
  | 'fission_fault'
  | 'singularity_well'
  | 'abyssal_throne';

export interface SectorColorShift {
  /** Subtle multiplicative RGB factor applied to background nebula & grid. */
  readonly bgMul: readonly [number, number, number];
  /** Subtle additive RGB haze offset applied to arena atmosphere (-0.08..0.08). */
  readonly bgAdd: readonly [number, number, number];
  /** Subtle hue drift in degrees for chapter accent harmonization. */
  readonly hueShiftDeg: number;
  /** Grid pulse brightness multiplier. */
  readonly gridPulseMult: number;
  /** Starfield parallax drift speed multiplier. */
  readonly starDriftMult: number;
  /** Chapter signature CSS color for HUD badges and banners. */
  readonly accentHex: string;
  /** Chapter signature RGBA (0..1) for WebGL/Canvas2D tinting. */
  readonly accentRgba: RGBA;
}

export interface SectorChapterDef {
  readonly id: SectorChapterId;
  readonly index: number;
  readonly code: string;
  readonly name: string;
  readonly shortName: string;
  readonly enName: string;
  readonly waveStart: number;
  /** Inclusive wave end (`null` means wave 13+ through endless). */
  readonly waveEnd: number | null;
  readonly environmentTrait: string;
  readonly hazardNote: string;
  readonly ambientBrief: string;
  readonly colorShift: SectorColorShift;
}

export const SECTOR_CHAPTERS: readonly SectorChapterDef[] = [
  {
    id: 'outer_rim',
    index: 0,
    code: 'SEC-01',
    name: '初棱外环',
    shortName: '初棱',
    enName: 'OUTER PRISM RIM',
    waveStart: 1,
    waveEnd: 3,
    environmentTrait: '低折射率航标区，星港轨道补给仍可直投。',
    hazardNote: '先锋方阵与掠袭锋刃试探性合围，第 3 波迎战外环巨核。',
    ambientBrief: '失联警戒网的冷青余波还在外环漂浮，星尘浓度稳定，适合趁早拉起主炮雏形。',
    colorShift: {
      bgMul: [0.96, 1.03, 1.04],
      bgAdd: [0.0, 0.012, 0.016],
      hueShiftDeg: 0,
      gridPulseMult: 0.95,
      starDriftMult: 1.0,
      accentHex: '#20e3d0',
      accentRgba: [0.13, 0.89, 0.82, 1.0],
    },
  },
  {
    id: 'refract_corridor',
    index: 1,
    code: 'SEC-02',
    name: '折光回廊',
    shortName: '折光',
    enName: 'REFRACTION CORRIDOR',
    waveStart: 4,
    waveEnd: 6,
    environmentTrait: '天然棱柱带拉升空间折射率，双极弹幕开始交错出现。',
    hazardNote: '布雷舰、圣盾五棱与狙击阵线接管中距走廊，侧翼盲区陡增。',
    ambientBrief: '星光在这里会被切出重影，卡好棱柱掩体与相位吸收节奏就能反手压制中排。',
    colorShift: {
      bgMul: [0.94, 1.0, 1.12],
      bgAdd: [0.008, 0.01, 0.032],
      hueShiftDeg: 10,
      gridPulseMult: 1.08,
      starDriftMult: 1.12,
      accentHex: '#38bdf8',
      accentRgba: [0.22, 0.74, 0.97, 1.0],
    },
  },
  {
    id: 'fission_fault',
    index: 2,
    code: 'SEC-03',
    name: '裂辉断层',
    shortName: '裂辉',
    enName: 'FISSION FAULTLINE',
    waveStart: 7,
    waveEnd: 9,
    environmentTrait: '高热裂变碎晶遍布断层，母巢与相移单位频繁切入近身。',
    hazardNote: '敌群密度跃升且精英词缀密集，火力未成型会被迅速压死走位空间。',
    ambientBrief: '十四号船坞的残骸被光潮熔进断层裂缝，整片空域透着过热紫红的焦躁读数。',
    colorShift: {
      bgMul: [1.1, 0.92, 1.06],
      bgAdd: [0.03, 0.004, 0.022],
      hueShiftDeg: -14,
      gridPulseMult: 1.18,
      starDriftMult: 1.24,
      accentHex: '#f472b6',
      accentRgba: [0.96, 0.45, 0.71, 1.0],
    },
  },
  {
    id: 'singularity_well',
    index: 3,
    code: 'SEC-04',
    name: '奇点深井',
    shortName: '奇点',
    enName: 'SINGULARITY WELL',
    waveStart: 10,
    waveEnd: 12,
    environmentTrait: '强引力井扭曲参照星图，空间裂隙与聚能信标同步起振。',
    hazardNote: '高危几何精英混编全频弹海，失误一次就会被牵引连段秒破护盾。',
    ambientBrief: '十二拍深井脉冲穿透舱壁，航道已经向核心坍缩，只剩极限融合构筑能撑住拉锯。',
    colorShift: {
      bgMul: [0.92, 0.9, 1.18],
      bgAdd: [0.018, 0.008, 0.045],
      hueShiftDeg: 18,
      gridPulseMult: 1.26,
      starDriftMult: 1.36,
      accentHex: '#a855f7',
      accentRgba: [0.66, 0.33, 0.97, 1.0],
    },
  },
  {
    id: 'abyssal_throne',
    index: 4,
    code: 'SEC-05',
    name: '圣渊王座',
    shortName: '圣渊',
    enName: 'ABYSSAL THRONE',
    waveStart: 13,
    waveEnd: null,
    environmentTrait: '光潮源头全空域校准场，一切杂散信号与残骸被高速重绘。',
    hazardNote: '第 15 波直面棱镜圣渊帝核，第 16 波起全十二领主进入无尽重构循环。',
    ambientBrief: '所有旧日坐标在此归零，金色网格铺满视界，只留最后一条通向帝核正面的窄门。',
    colorShift: {
      bgMul: [1.14, 1.02, 0.86],
      bgAdd: [0.036, 0.022, 0.004],
      hueShiftDeg: -20,
      gridPulseMult: 1.34,
      starDriftMult: 1.48,
      accentHex: '#ffd166',
      accentRgba: [1.0, 0.82, 0.4, 1.0],
    },
  },
];

export const SECTOR_CHAPTER_MAP: Record<SectorChapterId, SectorChapterDef> = Object.fromEntries(
  SECTOR_CHAPTERS.map((c) => [c.id, c]),
) as Record<SectorChapterId, SectorChapterDef>;

export function getSectorChapterIndex(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  if (w <= 3) return 0;
  if (w <= 6) return 1;
  if (w <= 9) return 2;
  if (w <= 12) return 3;
  return 4;
}

export function getSectorChapterForWave(wave: number): SectorChapterDef {
  return SECTOR_CHAPTERS[getSectorChapterIndex(wave)];
}

/* ==================== Sector Fork Route Nodes (星图分岔航道) ==================== */

export type SectorRouteNodeId =
  | 'mineral_vein'
  | 'resonance_hall'
  | 'prism_labyrinth'
  | 'elite_hunting'
  | 'void_breach'
  | 'anomaly_storm'
  | 'black_market'
  | 'mystery_signal'
  | 'slipstream_belt'
  | 'overclock_forge';

export type SectorRouteCategory = 'resource' | 'tactical' | 'high_risk' | 'event';

export type SectorRouteDangerTier = 'safe' | 'standard' | 'high_risk';

export type SectorRouteUiRisk = 'normal' | 'high' | 'mystery' | 'supply';

export interface SectorRouteEffectSpec {
  /** Immediately routes into shop or deep-space encounter before the next combat wave. */
  readonly immediateAction?: 'open_shop' | 'trigger_encounter';
  // Next-wave economy & clear rewards
  readonly dustGainMult?: number;
  readonly xpGainMult?: number;
  readonly clearBonusShards?: number;
  readonly clearBonusDust?: number;
  readonly clearRelicDraftCount?: number;
  // Next-wave arena landmark spawns
  readonly extraDropPods?: number;
  readonly extraBeacons?: number;
  readonly extraRefractPillars?: number;
  readonly extraVoidRifts?: number;
  readonly extraSlipstreams?: number;
  // Next-wave combat & polarity modifiers
  readonly refractDamageMult?: number;
  readonly eliteDensityMult?: number;
  readonly polarityDensityMult?: number;
  readonly polarityCounterDamageMult?: number;
  readonly dashCooldownReduce?: number;
  readonly waveTempoMult?: number;
  readonly startOverdriveFillPct?: number;
  readonly grazeChargeMult?: number;
  readonly enemyBulletSpeedMult?: number;
}

export interface SectorRouteNodeDef {
  readonly id: SectorRouteNodeId;
  readonly code: string;
  readonly name: string;
  readonly enName: string;
  readonly category: SectorRouteCategory;
  readonly dangerTier: SectorRouteDangerTier;
  readonly uiRisk: SectorRouteUiRisk;
  readonly badgeText: string;
  readonly rewardTag: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly minWave: number;
  readonly summary: string;
  readonly detailLines: readonly string[];
  readonly flavor: string;
  readonly effects: SectorRouteEffectSpec;
}

export const SECTOR_ROUTE_NODES: readonly SectorRouteNodeDef[] = [
  {
    id: 'mineral_vein',
    code: 'RT-01',
    name: '星尘富矿区',
    enName: 'STARDUST VEIN',
    category: 'resource',
    dangerTier: 'safe',
    uiRisk: 'supply',
    badgeText: '资源富集',
    rewardTag: '碎屑 +80% / 补给舱 ×2',
    glyph: '✦',
    accentColor: '#facc15',
    minWave: 1,
    summary: '[碎屑] 收益 {+80%}，开波必降 {2 座} 轨道补给舱',
    detailLines: [
      '下波星尘 [碎屑] 获取提升 {+80%}',
      '战区必定空投 {2 座} 满载星港补给舱，快速滚起商站预算',
    ],
    flavor: '碎裂矿带的富尘尾流还没散尽，先抢下来就是下一站开箱的底气。',
    effects: {
      dustGainMult: 1.8,
      extraDropPods: 2,
    },
  },
  {
    id: 'resonance_hall',
    code: 'RT-02',
    name: '谐振信标廊',
    enName: 'RESONANCE HALL',
    category: 'resource',
    dangerTier: 'standard',
    uiRisk: 'normal',
    badgeText: '经验加速',
    rewardTag: '共振信标 +2 / 经验 +35%',
    glyph: '▼',
    accentColor: '#2ee6a6',
    minWave: 1,
    summary: '额外部署 {2 座} 共振 [信标]，全波 [经验] 获取 {+35%}',
    detailLines: [
      '战区额外生成 {2 座} 棱镜共振 [信标]，占领即炸开清弹脉波',
      '下波全来源 [经验] 获取提升 {+35%}，加速逼近主炮分支进化等级',
    ],
    flavor: '旧航道留下的导航阵还在共振，把信标圈踩亮就能连吃两级协议。',
    effects: {
      extraBeacons: 2,
      xpGainMult: 1.35,
    },
  },
  {
    id: 'prism_labyrinth',
    code: 'RT-03',
    name: '折光棱柱阵',
    enName: 'PRISM LABYRINTH',
    category: 'tactical',
    dangerTier: 'standard',
    uiRisk: 'normal',
    badgeText: '阵地折射',
    rewardTag: '折光棱柱 ×5 / 折射 +45%',
    glyph: '⬨',
    accentColor: '#7dd3fc',
    minWave: 1,
    summary: '部署 {5 座} 折光 [棱柱]，穿柱 [折射] 光束 [伤害] {+45%}',
    detailLines: [
      '下波场内升起 {5 座} 折光 [棱柱] 掩体，遮挡敌方直线火力',
      '我方穿过棱柱分裂的 [折射] 光束 [伤害] 额外提高 {+45%}',
    ],
    flavor: '借五根棱柱搭起移动掩体网，既挡狙击线又把主炮拆成三倍扇面。',
    effects: {
      extraRefractPillars: 5,
      refractDamageMult: 1.45,
    },
  },
  {
    id: 'elite_hunting',
    code: 'RT-04',
    name: '精英猎场',
    enName: 'ELITE HUNTING GROUND',
    category: 'high_risk',
    dangerTier: 'high_risk',
    uiRisk: 'high',
    badgeText: '高危赏金',
    rewardTag: '清波必掉棱镜奇物 3 选 1',
    glyph: '⬡',
    accentColor: '#ff5d8f',
    minWave: 1,
    summary: '精英密度 {×2.2}，清波必掉 {1 件} 棱镜 [奇物] 3 选 1',
    detailLines: [
      '下波带词缀精英怪刷新密度暴涨至 {×2.2}',
      '扛过本波立刻弹出 {1 次} 棱镜 [奇物] 3 选 1 战利品',
    ],
    flavor: '整支禁卫小队都在这片空域巡航，打穿他们就能直接扒走高阶核心。',
    effects: {
      eliteDensityMult: 2.2,
      clearRelicDraftCount: 1,
    },
  },
  {
    id: 'void_breach',
    code: 'RT-05',
    name: '虚空裂隙带',
    enName: 'VOID BREACH BELT',
    category: 'high_risk',
    dangerTier: 'high_risk',
    uiRisk: 'high',
    badgeText: '高危裂隙',
    rewardTag: '清波 +65 潮晶 / +75 碎屑',
    glyph: '◉',
    accentColor: '#a855f7',
    minWave: 2,
    summary: '开启 {3 座} 虚空 [裂隙]，清波额外收获 {+65} [潮晶] 与 {+75} [碎屑]',
    detailLines: [
      '下波外环同时撕开 {3 座} 持续涌怪的虚空 [裂隙]',
      '清波直接额外入账 {+65} [潮晶] 与 {+75} 高额星尘 [碎屑]',
    ],
    flavor: '三道空间撕口同时渗血，顶住压力转火拆门，这趟赏金够升半页星港强化。',
    effects: {
      extraVoidRifts: 3,
      clearBonusShards: 65,
      clearBonusDust: 75,
    },
  },
  {
    id: 'anomaly_storm',
    code: 'RT-06',
    name: '双极风暴区',
    enName: 'BIPOLAR STORM ZONE',
    category: 'high_risk',
    dangerTier: 'high_risk',
    uiRisk: 'high',
    badgeText: '高危极性',
    rewardTag: '双极反击 ×1.6 / 经验 +45%',
    glyph: '⚡',
    accentColor: '#38e8ff',
    minWave: 1,
    summary: '双极弹幕高密度涌现，相位吸收反击 [伤害] {×1.6}、[经验] {+45%}',
    detailLines: [
      '下波阳极与阴极极性弹幕与能量源高密度涌现（{×1.85}）',
      '同极吸收触发的反击光矛 [伤害] 放大至 {×1.6}，全波 [经验] {+45%}',
    ],
    flavor: '对切相位就能把漫天弹幕吃成免费炮弹，切错颜色则会当场吃满爆伤。',
    effects: {
      polarityDensityMult: 1.85,
      polarityCounterDamageMult: 1.6,
      xpGainMult: 1.45,
    },
  },
  {
    id: 'black_market',
    code: 'RT-07',
    name: '走私中继站',
    enName: 'SMUGGLER RELAY',
    category: 'event',
    dangerTier: 'safe',
    uiRisk: 'supply',
    badgeText: '提前整备',
    rewardTag: '直接切入星界补给站',
    glyph: '⚒',
    accentColor: '#ff9f43',
    minWave: 2,
    summary: '跳过常规交火，立即提前切入星界补给站整备后再接下波',
    detailLines: [
      '不经小怪波次，直接停靠走私驳船开启星界商站与熔炉',
      '适合手里攥着大把 [碎屑] 或濒死急需修船、铸造 [融合] 时抢先整备',
    ],
    flavor: '黑市老板只在跃迁缝隙停三分钟，有货就立刻进舱，错过不候。',
    effects: {
      immediateAction: 'open_shop',
    },
  },
  {
    id: 'mystery_signal',
    code: 'RT-08',
    name: '失落黑匣子信号',
    enName: 'LOST BLACKBOX SIGNAL',
    category: 'event',
    dangerTier: 'standard',
    uiRisk: 'mystery',
    badgeText: '深空奇遇',
    rewardTag: '立即触发深空奇遇事件',
    glyph: '⌖',
    accentColor: '#c084fc',
    minWave: 1,
    summary: '追踪加密求救频段，立刻触发 {1 次} 星海深空奇遇事件',
    detailLines: [
      '切入未知深空坐标，在 2 至 3 项高博弈抉择中换取稀有增益或圣渊奇物',
      '处理完奇遇后无缝衔接下一波作战',
    ],
    flavor: '发报机在频谱底噪里断续闪了两下，坐标背后可能是遗落圣物，也可能是半截残骸。',
    effects: {
      immediateAction: 'trigger_encounter',
    },
  },
  {
    id: 'slipstream_belt',
    code: 'RT-09',
    name: '超导加速带',
    enName: 'SLIPSTREAM BELT',
    category: 'tactical',
    dangerTier: 'standard',
    uiRisk: 'normal',
    badgeText: '机动红利',
    rewardTag: '加速环 ×4 / 冲刺冷却 -25%',
    glyph: '»',
    accentColor: '#36f2b4',
    minWave: 1,
    summary: '部署 {4 座} 超导加速环，[冲刺冷却] {-25%}、波次节奏 {+20%}',
    detailLines: [
      '下波场内铺设 {4 座} 超导加速环，穿环立刷冲刺并进入狂热加速',
      '基础 [冲刺冷却] 额外 {-25%}，全波推进速度提升 {+20%}',
    ],
    flavor: '穿过磁流环就把推进器压进超频态，专克慢速重炮阵与包围网。',
    effects: {
      extraSlipstreams: 4,
      dashCooldownReduce: 0.25,
      waveTempoMult: 1.2,
    },
  },
  {
    id: 'overclock_forge',
    code: 'RT-10',
    name: '过载校准坞',
    enName: 'OVERCLOCK DOCK',
    category: 'tactical',
    dangerTier: 'standard',
    uiRisk: 'normal',
    badgeText: '过载爆发',
    rewardTag: '开波 75% 过载 / 擦弹 ×1.5',
    glyph: '❖',
    accentColor: '#fb7185',
    minWave: 2,
    summary: '开波 [过载] 槽直充 {75%}、[擦弹] 充能 {×1.5}，敌弹速 {+15%}',
    detailLines: [
      '进入下波即获得 {75%} [过载] 初始能量，[擦弹] 充能放大至 {×1.5}',
      '代价是本波敌方弹幕飞行提速 {+15%}，贴身起手即打爆发窗口',
    ],
    flavor: '把主电容预先顶到临界边缘，一进交战区就能直接按下终极过载。',
    effects: {
      startOverdriveFillPct: 0.75,
      grazeChargeMult: 1.5,
      enemyBulletSpeedMult: 1.15,
    },
  },
];

export const ALL_SECTOR_ROUTE_NODE_IDS: readonly SectorRouteNodeId[] = SECTOR_ROUTE_NODES.map(
  (n) => n.id,
);

export const SECTOR_ROUTE_NODE_MAP: Record<SectorRouteNodeId, SectorRouteNodeDef> =
  Object.fromEntries(
    SECTOR_ROUTE_NODES.map((n) => [n.id, n]),
  ) as Record<SectorRouteNodeId, SectorRouteNodeDef>;

export function getSectorRouteNodeDef(id: SectorRouteNodeId): SectorRouteNodeDef {
  return SECTOR_ROUTE_NODE_MAP[id] ?? SECTOR_ROUTE_NODE_MAP.mineral_vein;
}

/**
 * Rolls two stylistically distinct sector fork choices for the end of `wave`.
 * Guarantees:
 * 1. The two options always come from different categories (never duplicate style).
 * 2. Every 2 waves (and always on wave 1 and multiples of 2 or 3), at least one choice
 *    is a high-risk bounty route or a special event/supply route (`mystery_signal` / `black_market`).
 * 3. Avoids offering `black_market` directly on standard shop-cadence waves (`wave % 3 === 0`).
 */
export function rollSectorRouteChoices(
  wave: number,
  rng: SeededRng,
): [SectorRouteNodeDef, SectorRouteNodeDef] {
  const w = Math.max(1, Math.floor(wave));
  const eligible = SECTOR_ROUTE_NODES.filter((node) => {
    if (node.minWave > w) return false;
    if (node.id === 'black_market' && w % 3 === 0) return false;
    return true;
  });

  const steadyPool = eligible.filter(
    (n) => n.category === 'resource' || n.category === 'tactical',
  );
  const highRiskPool = eligible.filter((n) => n.category === 'high_risk');
  const eventPool = eligible.filter((n) => n.category === 'event');

  // Force a high-risk or special event option at least every 2 waves (and wave 1 for instant flavor)
  const mustIncludeSpicy = w === 1 || w % 2 === 0 || w % 3 === 0;

  let first: SectorRouteNodeDef;
  let second: SectorRouteNodeDef;

  if (mustIncludeSpicy || rng.chance(0.65)) {
    first = steadyPool.length > 0 ? rng.pick(steadyPool) : rng.pick(eligible);

    // Balance high-risk vs event routes (favor mystery_signal/black_market ~45%, high_risk ~55%)
    const pickEvent =
      eventPool.length > 0 && (highRiskPool.length === 0 || rng.chance(w === 1 ? 0.55 : 0.45));
    const spicyPool = pickEvent ? eventPool : highRiskPool;
    second = spicyPool.length > 0 ? rng.pick(spicyPool) : rng.pick(eligible);
  } else {
    // Pair a resource route against a tactical route so both still feel distinct
    const resPool = eligible.filter((n) => n.category === 'resource');
    const tacPool = eligible.filter((n) => n.category === 'tactical');
    first = resPool.length > 0 ? rng.pick(resPool) : rng.pick(eligible);
    second = tacPool.length > 0 ? rng.pick(tacPool) : rng.pick(eligible);
  }

  // Final safety guard against identical picks
  if (second.id === first.id) {
    const fallback = eligible.find((n) => n.id !== first.id && n.category !== first.category)
      ?? eligible.find((n) => n.id !== first.id)
      ?? SECTOR_ROUTE_NODES[1];
    second = fallback;
  }

  return rng.chance(0.5) ? [first, second] : [second, first];
}

/* ==================== 18 Deep-Space Encounters (18 个深空奇遇事件) ==================== */

export type EncounterId =
  | 'drifting_refract_ark'
  | 'twin_prism_obelisk'
  | 'smuggler_quantum_box'
  | 'rogue_auto_carrier'
  | 'stasis_time_bubble'
  | 'supernova_ember_altar'
  | 'wrecked_mech_will'
  | 'dark_matter_furnace'
  | 'bipolar_storm_core'
  | 'abandoned_starport_armory'
  | 'ghost_signal_relay'
  | 'crystal_parasite_pod'
  | 'gravity_well_salvager'
  | 'old_era_test_dummy'
  | 'refraction_mirror_hall'
  | 'overload_reactor_wreck'
  | 'void_observatory_log'
  | 'terminus_prophecy_terminal';

export type EncounterChoiceRiskTag = 'safe' | 'trade' | 'gamble' | 'curse';

export type EncounterChoiceTone = 'safe' | 'risk' | 'mystery';

export function getEncounterChoiceTone(riskTag: EncounterChoiceRiskTag): EncounterChoiceTone {
  if (riskTag === 'safe') return 'safe';
  if (riskTag === 'curse') return 'mystery';
  return 'risk';
}

/**
 * Concrete executable effect payload applied directly by Simulation.
 * Every choice in ENCOUNTER_DEFS sets at least one real field here.
 */
export interface EncounterEffectSpec {
  readonly dustDelta?: number;
  readonly shardsDelta?: number;
  /** Signed fraction of max HP (e.g. `+0.4` heals 40%, `-0.22` deals 22% non-lethal hull damage). */
  readonly hpPctDelta?: number;
  /** Signed fraction permanently modifying max HP (e.g. `+0.2` or `-0.15`). */
  readonly maxHpPctDelta?: number;
  readonly phaseShieldDelta?: number;
  readonly grantRandomRelicRarity?: RelicRarity;
  readonly grantCurse?: CurseId | 'random';
  readonly purgeCurse?: boolean;
  readonly rerollDelta?: number;
  readonly banishDelta?: number;
  /** Upgrades N random already-unlocked protocols by +1 level. */
  readonly upgradeRandomLevels?: number;
  /** Queues N immediate free upgrade draft picks. */
  readonly freeDraftCount?: number;
  /** Permanent run-wide all-damage bonus fraction (e.g. `0.15` => +15%). */
  readonly permDamagePct?: number;
  /** Permanent run-wide crit chance bonus fraction (e.g. `0.08` => +8%). */
  readonly permCritPct?: number;
  /** Permanent run-wide move speed bonus fraction (e.g. `0.10` => +10%). */
  readonly permSpeedPct?: number;
  /** Overdrive meter fill fraction (e.g. `1.0` fills to 100%). */
  readonly overdriveFillPct?: number;
  /** Permanent polarity absorption counter-lance damage bonus fraction. */
  readonly polarityCounterBonusPct?: number;
  /** Next-wave elite spawn density multiplier (e.g. `1.5` increases, `0.7` decreases). */
  readonly nextWaveEliteMult?: number;
}

export interface EncounterChoiceDef {
  readonly id: string;
  readonly label: string;
  readonly riskTag: EncounterChoiceRiskTag;
  /** Concise rich-text gain/cost readout using `[关键词]` and `{数值}` markup. */
  readonly hint: string;
  /** Short resolution line shown once the choice is executed. */
  readonly outcomeText: string;
  /** Optional minimum stardust required to enable this option in UI. */
  readonly minDustCost?: number;
  readonly effect: EncounterEffectSpec;
}

export interface EncounterDef {
  readonly id: EncounterId;
  readonly code: string;
  readonly title: string;
  readonly sectorTag: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly situation: string;
  readonly choices: readonly EncounterChoiceDef[];
}

export const ENCOUNTER_DEFS: readonly EncounterDef[] = [
  {
    id: 'drifting_refract_ark',
    code: 'SIG-01',
    title: '漂流折光方舟',
    sectorTag: '初棱外环',
    glyph: '◈',
    accentColor: '#38e8ff',
    situation:
      '一艘失联殖民方舟斜插在碎冰带里，外层折光罩仍在低频嗡鸣。货舱暗锁已经松脱，传感器标出了一枚高能奇物罐，但过道里满是泄漏的电弧。',
    choices: [
      {
        id: 'ark_breach_core',
        label: '强行切门抢走核心罐',
        riskTag: 'trade',
        hint: '获得 {1 件} 稀有 [奇物]，承受 {-22%} 最大生命灼伤',
        outcomeText: '电弧掀掉半块侧甲，但机械臂把那枚冷光奇物罐死死拖进了舱内。',
        effect: {
          grantRandomRelicRarity: 'rare',
          hpPctDelta: -0.22,
        },
      },
      {
        id: 'ark_strip_tanks',
        label: '拆解外罩星尘储罐',
        riskTag: 'safe',
        hint: '获得 {+95} [碎屑] 与 {+1 层} 相位 [护盾]',
        outcomeText: '外置晶粉储罐干净利落地脱离支架，顺手抽回一层备用相位膜。',
        effect: {
          dustDelta: 95,
          phaseShieldDelta: 1,
        },
      },
      {
        id: 'ark_med_bay',
        label: '接驳医疗舱应急管线',
        riskTag: 'safe',
        hint: '[生命回复] {+45%}，协议 [重随] {+1 次}',
        outcomeText: '纳米修补液沿着软管压入受损龙骨，顺便拷走一份火控校准表。',
        effect: {
          hpPctDelta: 0.45,
          rerollDelta: 1,
        },
      },
    ],
  },
  {
    id: 'twin_prism_obelisk',
    code: 'SIG-02',
    title: '双面棱镜圣碑',
    sectorTag: '折光回廊',
    glyph: '⬨',
    accentColor: '#ffd166',
    situation:
      '百米高的双面方尖碑悬在航标中央：阳面翻涌炽金光纹，阴面把附近星光吞得一干二净。碑座底部的旧纪元接口刚好能咬合你的主炮总线。',
    choices: [
      {
        id: 'obelisk_anode',
        label: '火控总线接入阳面',
        riskTag: 'trade',
        hint: '本局永久 [全伤害] {+16%}、[暴击率] {+6%}，下波精英密度 {×1.55}',
        outcomeText: '炮口瞬间亮起刺目金弧，同时整座圣碑向外环打出了高危应答波。',
        effect: {
          permDamagePct: 0.16,
          permCritPct: 0.06,
          nextWaveEliteMult: 1.55,
        },
      },
      {
        id: 'obelisk_cathode',
        label: '护盾回路对接阴面',
        riskTag: 'trade',
        hint: '双极反击光矛永久 {+30%}、[护盾] {+2 层}，[生命上限] {-10%}',
        outcomeText: '外装甲被削薄一截，但双极吸收电容的回击读数直接蹿过红线。',
        effect: {
          polarityCounterBonusPct: 0.3,
          phaseShieldDelta: 2,
          maxHpPctDelta: -0.1,
        },
      },
      {
        id: 'obelisk_scrape',
        label: '剥离表层析出的潮晶',
        riskTag: 'safe',
        hint: '收获 {+45} [潮晶]，[过载] 能量直接充至 {100%}',
        outcomeText: '不碰未知接口是最稳的活法，舱底多了半箱潮晶，反应炉也顶满了压。',
        effect: {
          shardsDelta: 45,
          overdriveFillPct: 1.0,
        },
      },
    ],
  },
  {
    id: 'smuggler_quantum_box',
    code: 'SIG-03',
    title: '走私商量子盲盒',
    sectorTag: '无主航道',
    glyph: '❖',
    accentColor: '#ff9f43',
    situation:
      '无标志驳船横在跃迁口，走私商隔着雪花屏推来两只铅封黑箱。「大的里头是圣渊真货，附带一段甩不掉的黑契；小的包你不亏，童叟无欺。」',
    choices: [
      {
        id: 'smuggler_abyssal_box',
        label: '买下震动不止的圣渊黑箱',
        riskTag: 'curse',
        hint: '消耗 {75} [碎屑]，必得 {1 件} 圣渊 [奇物] 并签下 {1 项} 随机 [契约]',
        outcomeText: '铅封裂开的瞬间黑契代码写入总线，但掌心里躺着货真价实的圣渊遗物。',
        minDustCost: 75,
        effect: {
          dustDelta: -75,
          grantRandomRelicRarity: 'abyssal',
          grantCurse: 'random',
        },
      },
      {
        id: 'smuggler_safe_box',
        label: '买下冷蓝封条的军规盲盒',
        riskTag: 'trade',
        hint: '消耗 {45} [碎屑]，获 {1 件} 常规 [奇物]、[重随] {+2}、[禁用] {+1}',
        outcomeText: '整套星港军规插栓和一件实用奇物码得整整齐齐，这笔买卖稳赚。',
        minDustCost: 45,
        effect: {
          dustDelta: -45,
          grantRandomRelicRarity: 'common',
          rerollDelta: 2,
          banishDelta: 1,
        },
      },
      {
        id: 'smuggler_hack_leave',
        label: '顺手刮走驳船尾舱碎屑',
        riskTag: 'gamble',
        hint: '抢得 {+65} [碎屑]，但引来追兵令下波精英密度 {×1.35}',
        outcomeText: '驳船骂骂咧咧放出追踪信标，你的磁吸舱已经吃饱先一步跃迁。',
        effect: {
          dustDelta: 65,
          nextWaveEliteMult: 1.35,
        },
      },
    ],
  },
  {
    id: 'rogue_auto_carrier',
    code: 'SIG-04',
    title: '失控自律母舰',
    sectorTag: '裂辉断层',
    glyph: '⛨',
    accentColor: '#5eead4',
    situation:
      '第七护航舰队的自律母舰正在原地空转，敞开的机库不停吐出崭新的战术协议盘，两侧近防炮却把你的识别码错判成了光潮先锋。',
    choices: [
      {
        id: 'carrier_dive_bay',
        label: '顶着近防炮冲进机库抢盘',
        riskTag: 'gamble',
        hint: '立刻触发 {2 次} [免费自选] 协议，承受 {-25%} 最大生命炮击',
        outcomeText: '护板被机炮啃出两道火星槽，但机库里最贵的两张战术盘已归你所有。',
        effect: {
          freeDraftCount: 2,
          hpPctDelta: -0.25,
        },
      },
      {
        id: 'carrier_remote_salvage',
        label: '远程触发弹射舱打捞',
        riskTag: 'safe',
        hint: '随机强化 {1 项} 已有 [协议] {+1 级}，收获 {+55} [碎屑]',
        outcomeText: '避开近防射界截获一只漂流弹射舱，顺手给现役模组做完热升星。',
        effect: {
          upgradeRandomLevels: 1,
          dustDelta: 55,
        },
      },
      {
        id: 'carrier_jam_relay',
        label: '截断母舰的敌我广播',
        riskTag: 'safe',
        hint: '下波精英刷新降至 {×0.7}，补满 {+1 层} 相位 [护盾]',
        outcomeText: '失控的诱饵频段归于沉寂，前路巡逻的精英编队少了一大截。',
        effect: {
          nextWaveEliteMult: 0.7,
          phaseShieldDelta: 1,
        },
      },
    ],
  },
  {
    id: 'stasis_time_bubble',
    code: 'SIG-05',
    title: '静止时间泡',
    sectorTag: '奇点深井',
    glyph: '◔',
    accentColor: '#818cf8',
    situation:
      '银白色球形场把整场三秒前的交火冻成琥珀，爆开的弹片与断裂战舰悬在真空里纹丝不动。边缘的时滞剪切力正把船体铆钉震得发响。',
    choices: [
      {
        id: 'stasis_extract_core',
        label: '伸入探针榨取凝滞高能',
        riskTag: 'trade',
        hint: '随机强化 {2 项} [协议] {+1 级}、[过载] 充至 {100%}，[生命上限] {-12%}',
        outcomeText: '外层龙骨在剪切面下发生永久形变，武器协议却瞬间跳升两阶。',
        effect: {
          upgradeRandomLevels: 2,
          overdriveFillPct: 1.0,
          maxHpPctDelta: -0.12,
        },
      },
      {
        id: 'stasis_rewind_hull',
        label: '将受损舱段送入回溯区',
        riskTag: 'safe',
        hint: '[生命回复] {+65%}，额外生成 {+1 层} 相位 [护盾]',
        outcomeText: '烧焦的装甲接缝倒放般重新闭合，连报警灯都安静了下来。',
        effect: {
          hpPctDelta: 0.65,
          phaseShieldDelta: 1,
        },
      },
      {
        id: 'stasis_harvest_edge',
        label: '撬下外缘时序晶块',
        riskTag: 'safe',
        hint: '本局永久 [移速] {+10%}，收获 {+40} [潮晶]',
        outcomeText: '把零惯性晶屑接进姿态喷口后，转向与急停轻快了一大截。',
        effect: {
          permSpeedPct: 0.1,
          shardsDelta: 40,
        },
      },
    ],
  },
  {
    id: 'supernova_ember_altar',
    code: 'SIG-06',
    title: '超新星余烬祭坛',
    sectorTag: '圣渊王座',
    glyph: '☀',
    accentColor: '#ff7b2e',
    situation:
      '六条折光锁链把一颗垂死星核钉在碎石环中央，炽白日珥在真空里无声舔舐。靠近两百米，舱内警报就开始尖叫。',
    choices: [
      {
        id: 'ember_temper_gun',
        label: '主炮抵近余烬高温淬火',
        riskTag: 'trade',
        hint: '本局永久 [全伤害] {+22%}、[暴击率] {+8%}，[生命上限] {-18%}',
        outcomeText: '热屏蔽层当场熔穿两层，主炮膛线却烧出了近乎超导的耀斑光泽。',
        effect: {
          permDamagePct: 0.22,
          permCritPct: 0.08,
          maxHpPctDelta: -0.18,
        },
      },
      {
        id: 'ember_burn_curse',
        label: '借恒星余热烧毁禁忌黑契',
        riskTag: 'safe',
        hint: '剥离 {1 项} 已有 [契约]，并触发 [生命回复] {+30%}',
        outcomeText: '盘踞在总线里的黑契脚本在高温脉冲下汽化，系统压力骤减。',
        effect: {
          purgeCurse: true,
          hpPctDelta: 0.3,
        },
      },
      {
        id: 'ember_collect_slag',
        label: '远距拖拽冷却炉渣',
        riskTag: 'safe',
        hint: '收获 {+80} [碎屑] 与 {+35} [潮晶]',
        outcomeText: '外围结壳里全是高纯星尘与结晶碎块，不用拿船壳去赌命。',
        effect: {
          dustDelta: 80,
          shardsDelta: 35,
        },
      },
    ],
  },
  {
    id: 'wrecked_mech_will',
    code: 'SIG-07',
    title: '残破机甲遗愿',
    sectorTag: '裂辉断层',
    glyph: '☤',
    accentColor: '#fb7185',
    situation:
      '半截重型棱镜机甲卡在陨石断面上，胸甲黑匣子还在顽固循环：「能源只剩三分钟。谁路过就把我的火控核拔走，替我打穿前面那道闸。」',
    choices: [
      {
        id: 'mech_take_core',
        label: '完整移植遗留火控核心',
        riskTag: 'trade',
        hint: '获得 {1 件} 稀有 [奇物] 与永久 [全伤害] {+10%}，下波精英密度 {×1.45}',
        outcomeText: '核心接通时自动继承了它的仇恨识别码，前方精英编队立刻调转炮口。',
        effect: {
          grantRandomRelicRarity: 'rare',
          permDamagePct: 0.1,
          nextWaveEliteMult: 1.45,
        },
      },
      {
        id: 'mech_salvage_armor',
        label: '拆焊重甲板与矢量推进组',
        riskTag: 'safe',
        hint: '[生命上限] {+18%}、[生命回复] {+30%}、永久 [移速] {+6%}',
        outcomeText: '厚重的机甲外衬贴合到主龙骨上，船体变得既抗揍又灵巧。',
        effect: {
          maxHpPctDelta: 0.18,
          hpPctDelta: 0.3,
          permSpeedPct: 0.06,
        },
      },
      {
        id: 'mech_copy_chart',
        label: '拷走战术星图并静默致哀',
        riskTag: 'safe',
        hint: '[重随] {+3 次}、[禁用] {+2 次}，收获 {+30} [潮晶]',
        outcomeText: '芯片里标满了前人踩过的坑，接下来的协议挑选不再盲摸。',
        effect: {
          rerollDelta: 3,
          banishDelta: 2,
          shardsDelta: 30,
        },
      },
    ],
  },
  {
    id: 'dark_matter_furnace',
    code: 'SIG-08',
    title: '暗物质共振炉',
    sectorTag: '奇点深井',
    glyph: '◉',
    accentColor: '#c084fc',
    situation:
      '无人值守的暗物质精炼炉已经越过临界气压，紫黑色波纹贴着炉壁打颤。泄压阀旁挂着三组尚未启封的高级共振模块。',
    choices: [
      {
        id: 'furnace_overpull',
        label: '强拉泄压阀榨干峰值出力',
        riskTag: 'gamble',
        hint: '随机强化 {3 项} 已有 [协议] {+1 级}，承受 {-28%} 最大生命反噬',
        outcomeText: '暗物质浪头把护盾震得粉碎，但三条武器管线同时跃升一个档次。',
        effect: {
          upgradeRandomLevels: 3,
          hpPctDelta: -0.28,
        },
      },
      {
        id: 'furnace_scrape_dust',
        label: '刮净炉膛沉积的高纯暗尘',
        riskTag: 'trade',
        hint: '收获 {+120} [碎屑]，共振噪音引来下波精英密度 {×1.4}',
        outcomeText: '货舱瞬间堆满发烫的高纯碎屑，警报声也把附近的巡逻队招了过来。',
        effect: {
          dustDelta: 120,
          nextWaveEliteMult: 1.4,
        },
      },
      {
        id: 'furnace_stabilize',
        label: '关闭共振泵导流稳压',
        riskTag: 'safe',
        hint: '获得 {+2 层} 相位 [护盾]，[过载] 充能 {+60%}',
        outcomeText: '炉压平缓回落，溢出的稳态能量正好替护盾与主电容补了一大口。',
        effect: {
          phaseShieldDelta: 2,
          overdriveFillPct: 0.6,
        },
      },
    ],
  },
  {
    id: 'bipolar_storm_core',
    code: 'SIG-09',
    title: '双极磁暴核心',
    sectorTag: '折光回廊',
    glyph: '⚡',
    accentColor: '#38f6ff',
    situation:
      '阳极金浆与阴极青弧在残破磁环里高速对撞，每次极性翻转都甩出弧形电鞭。你的相位切换器开始自行共鸣。',
    choices: [
      {
        id: 'bipolar_direct_wire',
        label: '直连双极电容改写反击回路',
        riskTag: 'trade',
        hint: '双极反击光矛永久 {+45%}、[过载] 充至 {100%}，承受 {-18%} 生命电击',
        outcomeText: '仪表盘冒出一缕焦烟，但每次同极吸收后的反击光矛威力已近乎翻倍。',
        effect: {
          polarityCounterBonusPct: 0.45,
          overdriveFillPct: 1.0,
          hpPctDelta: -0.18,
        },
      },
      {
        id: 'bipolar_safe_tap',
        label: '借外环缓流同步相位频率',
        riskTag: 'safe',
        hint: '双极反击光矛永久 {+20%}，补充 {+2 层} 相位 [护盾]',
        outcomeText: '稳妥截下两段谐振波，护盾表面镀上了一层清晰的双极光纹。',
        effect: {
          polarityCounterBonusPct: 0.2,
          phaseShieldDelta: 2,
        },
      },
      {
        id: 'bipolar_loot_ring',
        label: '回收磁环崩落的晶屑',
        riskTag: 'safe',
        hint: '收获 {+75} [碎屑] 与 {+30} [潮晶]',
        outcomeText: '避开高压中心绕外圈收渣，满载星尘与潮晶全身而退。',
        effect: {
          dustDelta: 75,
          shardsDelta: 30,
        },
      },
    ],
  },
  {
    id: 'abandoned_starport_armory',
    code: 'SIG-10',
    title: '废弃星港军械库',
    sectorTag: '初棱外环',
    glyph: '⊞',
    accentColor: '#36f2b4',
    situation:
      '四号前哨撤离前用工业焊枪封死了军械库闸门。热成像透出门板：主货架还立着制式协议箱，旁边是成排未拆封的相位盾电池。',
    choices: [
      {
        id: 'armory_blast_door',
        label: '爆破主闸横扫核心货架',
        riskTag: 'trade',
        hint: '立刻触发 {1 次} [免费自选] 并获 {1 件} 常规 [奇物]，下波精英密度 {×1.3}',
        outcomeText: '炸门巨响传出十几公里，但你怀里已经抱稳了核心芯片与奇物盒。',
        effect: {
          freeDraftCount: 1,
          grantRandomRelicRarity: 'common',
          nextWaveEliteMult: 1.3,
        },
      },
      {
        id: 'armory_vent_supply',
        label: '钻维修风道搬空战备耗材',
        riskTag: 'safe',
        hint: '[护盾] {+2 层}、[重随] {+2}、[禁用] {+2}、[生命回复] {+25%}',
        outcomeText: '悄无声息把耗材架搬了个精光，续航与抽卡底牌一下子宽裕许多。',
        effect: {
          phaseShieldDelta: 2,
          rerollDelta: 2,
          banishDelta: 2,
          hpPctDelta: 0.25,
        },
      },
      {
        id: 'armory_vault',
        label: '撬开后勤结算保险柜',
        riskTag: 'safe',
        hint: '收获 {+110} [碎屑] 与 {+25} [潮晶]',
        outcomeText: '前哨站没来得及运走的军费全进了你的星界商站账户。',
        effect: {
          dustDelta: 110,
          shardsDelta: 25,
        },
      },
    ],
  },
  {
    id: 'ghost_signal_relay',
    code: 'SIG-11',
    title: '幽灵信号中继器',
    sectorTag: '折光回廊',
    glyph: '↯',
    accentColor: '#f472ff',
    situation:
      '一座断电三年的中继塔仍在规律闪烁，切入频道瞬间，一段没有署名的超频固件自动涌进了火控缓存，同时试图改写安全协议。',
    choices: [
      {
        id: 'ghost_flash_firmware',
        label: '强行刷入幽灵超频固件',
        riskTag: 'curse',
        hint: '永久 [暴击率] {+14%}、[移速] {+10%}，附签 {1 项} 随机 [契约]',
        outcomeText: '火控时钟直接跳过原厂红线，代价是一道甩不掉的禁忌锁死代码。',
        effect: {
          permCritPct: 0.14,
          permSpeedPct: 0.1,
          grantCurse: 'random',
        },
      },
      {
        id: 'ghost_purge_bus',
        label: '借逆向频段清洗船载黑契',
        riskTag: 'safe',
        hint: '剥离 {1 项} 已有 [契约]，协议 [重随] {+1 次}',
        outcomeText: '把中继塔当成消磁线圈反扫一遍，总线里的非法契约干净脱落。',
        effect: {
          purgeCurse: true,
          rerollDelta: 1,
        },
      },
      {
        id: 'ghost_strip_crystal',
        label: '拆走高增益晶振模块',
        riskTag: 'safe',
        hint: '收获 {+70} [碎屑]，随机强化 {1 项} [协议] {+1 级}',
        outcomeText: '拒绝未知脚本，直接把值钱的硬件拆下来塞进武器槽。',
        effect: {
          dustDelta: 70,
          upgradeRandomLevels: 1,
        },
      },
    ],
  },
  {
    id: 'crystal_parasite_pod',
    code: 'SIG-12',
    title: '晶体寄生舱',
    sectorTag: '裂辉断层',
    glyph: '♥',
    accentColor: '#ff477e',
    situation:
      '半透明晶脉缠满了一具失事逃生舱，像活体血管般缓慢搏动。脉络深处裹着一枚罕见的完好奇物核，而外层晶丝正向你的船壳伸来。',
    choices: [
      {
        id: 'parasite_graft',
        label: '允许晶脉嫁接进船体龙骨',
        riskTag: 'trade',
        hint: '[生命上限] {+30%}、永久 [全伤害] {+15%}，当前承受 {-25%} 生命侵蚀',
        outcomeText: '剧烈的晶化反应撕开旧伤，但愈合后的船壳硬度和出力都肉眼可见地暴涨。',
        effect: {
          maxHpPctDelta: 0.3,
          permDamagePct: 0.15,
          hpPctDelta: -0.25,
        },
      },
      {
        id: 'parasite_excise_relic',
        label: '高温剥离晶脉挖出核心',
        riskTag: 'trade',
        hint: '获得 {1 件} 稀有 [奇物]，[生命上限] {-10%}',
        outcomeText: '切离时的酸雾蚀掉一层衬甲，但那件稀有奇物完好落袋。',
        effect: {
          grantRandomRelicRarity: 'rare',
          maxHpPctDelta: -0.1,
        },
      },
      {
        id: 'parasite_incinerate',
        label: '远程焚毁荚果收割残晶',
        riskTag: 'safe',
        hint: '收获 {+50} [潮晶]，[过载] 充能 {+80%}',
        outcomeText: '一发过热脉冲将活体晶脉烧成粉末，余能顺带灌满大半管过载槽。',
        effect: {
          shardsDelta: 50,
          overdriveFillPct: 0.8,
        },
      },
    ],
  },
  {
    id: 'gravity_well_salvager',
    code: 'SIG-13',
    title: '引力井打捞船',
    sectorTag: '奇点深井',
    glyph: '◎',
    accentColor: '#60a5fa',
    situation:
      '重型打捞船的牵引钢缆正被重力井拉得火星四溅，船尾捆着三只满载星尘与奇物的货运箱，再过十秒整艘船就会滑进视界。',
    choices: [
      {
        id: 'salvager_full_haul',
        label: '冲进重力边缘硬拽整组货箱',
        riskTag: 'gamble',
        hint: '收获 {+145} [碎屑] 与 {1 件} 常规 [奇物]，承受 {-20%} 生命结构过载',
        outcomeText: '龙骨发出刺耳呻吟，但你在视界闭合前一秒把整组货箱硬拉了出来。',
        effect: {
          dustDelta: 145,
          grantRandomRelicRarity: 'common',
          hpPctDelta: -0.2,
        },
      },
      {
        id: 'salvager_snipe_cable',
        label: '点断钢缆截获漂出的协议箱',
        riskTag: 'safe',
        hint: '立刻触发 {1 次} [免费自选] 协议，顺手捞走 {+40} [碎屑]',
        outcomeText: '精准一发切断尾缆，最轻的协议箱借着离心力正好甩到机头前。',
        effect: {
          freeDraftCount: 1,
          dustDelta: 40,
        },
      },
      {
        id: 'salvager_slingshot',
        label: '弃货借引力弹弓校直喷口',
        riskTag: 'safe',
        hint: '本局永久 [移速] {+12%}，补充 {+1 层} 相位 [护盾]',
        outcomeText: '贴着重力井外弧甩出一条漂亮切线，推进器推重比重新校准到巅峰。',
        effect: {
          permSpeedPct: 0.12,
          phaseShieldDelta: 1,
        },
      },
    ],
  },
  {
    id: 'old_era_test_dummy',
    code: 'SIG-14',
    title: '旧纪元测试桩',
    sectorTag: '初棱外环',
    glyph: '⌖',
    accentColor: '#fde047',
    situation:
      '锈迹斑驳的王牌演习靶桩还在按百年旧表运转，只要在三秒内打穿它的校准靶心，底层芯片就会吐出整套极限调校参数。',
    choices: [
      {
        id: 'dummy_full_salvo',
        label: '全功率齐射打穿高危靶心',
        riskTag: 'trade',
        hint: '永久 [全伤害] {+14%}、[暴击率] {+6%}，演习信标令下波精英密度 {×1.35}',
        outcomeText: '靶心炸开全息绿灯，火控参数写入的同时靶桩也播报了实弹演习警报。',
        effect: {
          permDamagePct: 0.14,
          permCritPct: 0.06,
          nextWaveEliteMult: 1.35,
        },
      },
      {
        id: 'dummy_bipolar_drill',
        label: '跑一轮双极反射演习程序',
        riskTag: 'safe',
        hint: '双极反击光矛永久 {+25%}，协议 [重随] {+2 次}',
        outcomeText: '跟着靶桩节拍连吞六发模拟弹，相位切换延迟被压低到肌肉记忆。',
        effect: {
          polarityCounterBonusPct: 0.25,
          rerollDelta: 2,
        },
      },
      {
        id: 'dummy_strip_plate',
        label: '直接拆走靶桩的备用装甲',
        riskTag: 'safe',
        hint: '[生命上限] {+15%}，[生命回复] {+25%}',
        outcomeText: '旧纪元的复合靶甲厚得离谱，割下来补在机腹正合适。',
        effect: {
          maxHpPctDelta: 0.15,
          hpPctDelta: 0.25,
        },
      },
    ],
  },
  {
    id: 'refraction_mirror_hall',
    code: 'SIG-15',
    title: '折射镜像回廊',
    sectorTag: '折光回廊',
    glyph: '⟐',
    accentColor: '#7dd3fc',
    situation:
      '六面巨型折光镜围成一道迷宫，镜中倒影竟比你快半拍抬起主炮。传感器确认那不是全息戏法，而是回廊在拷贝你的构筑。',
    choices: [
      {
        id: 'mirror_duel',
        label: '与镜像对射抢夺高频回波',
        riskTag: 'trade',
        hint: '随机强化 {2 项} [协议] {+1 级}，承受 {-18%} 生命折射反伤',
        outcomeText: '吃了一发自己的折射尾波，却从崩碎的镜像里吞回双份谐振增益。',
        effect: {
          upgradeRandomLevels: 2,
          hpPctDelta: -0.18,
        },
      },
      {
        id: 'mirror_shatter_core',
        label: '砸碎主镜硬夺圣渊镜芯',
        riskTag: 'gamble',
        hint: '获得 {1 件} 圣渊 [奇物]，[生命上限] {-20%} 且下波精英密度 {×1.5}',
        outcomeText: '整座回廊坍成满天玻璃雨，你拖着受损船壳抢下了那枚圣渊镜芯。',
        effect: {
          grantRandomRelicRarity: 'abyssal',
          maxHpPctDelta: -0.2,
          nextWaveEliteMult: 1.5,
        },
      },
      {
        id: 'mirror_bypass',
        label: '沿背面暗槽稳步绕出',
        riskTag: 'safe',
        hint: '获得 {+2 层} 相位 [护盾] 与 {+55} [碎屑]',
        outcomeText: '贴着无反射背板潜行脱身，顺手刮下一袋碎屑与两层稳态护盾。',
        effect: {
          phaseShieldDelta: 2,
          dustDelta: 55,
        },
      },
    ],
  },
  {
    id: 'overload_reactor_wreck',
    code: 'SIG-16',
    title: '过载反应堆残骸',
    sectorTag: '裂辉断层',
    glyph: '✹',
    accentColor: '#ff6b4a',
    situation:
      '半截护卫舰主堆在临爆前被液氮紧急锁死，裂缝里渗出的青白电浆还在跳动，足够把你的主炮或护盾直接顶上新台阶。',
    choices: [
      {
        id: 'reactor_siphon_peak',
        label: '加固管线虹吸主堆峰值出力',
        riskTag: 'trade',
        hint: '消耗 {55} [碎屑]，[过载] 充至 {100%} 且永久 [全伤害] {+15%}',
        outcomeText: '用高纯星尘封住导流口，整股护卫舰级的峰值电流稳稳灌进武器炉。',
        minDustCost: 55,
        effect: {
          dustDelta: -55,
          overdriveFillPct: 1.0,
          permDamagePct: 0.15,
        },
      },
      {
        id: 'reactor_pull_aux',
        label: '硬扯辅机护盾芯与协议盘',
        riskTag: 'trade',
        hint: '[护盾] {+3 层}、触发 {1 次} [免费自选]，承受 {-15%} 生命辐射',
        outcomeText: '辐射警报响了五秒，换回三层厚实相位盾和一整套战术模组。',
        effect: {
          phaseShieldDelta: 3,
          freeDraftCount: 1,
          hpPctDelta: -0.15,
        },
      },
      {
        id: 'reactor_detonate_path',
        label: '引爆残骸顺手清扫前路',
        riskTag: 'safe',
        hint: '下波精英刷新降至 {×0.75}，收获 {+45} [潮晶]',
        outcomeText: '炽白闪光掀翻了半个扇区的埋伏队，你在余波边缘捡满潮晶。',
        effect: {
          nextWaveEliteMult: 0.75,
          shardsDelta: 45,
        },
      },
    ],
  },
  {
    id: 'void_observatory_log',
    code: 'SIG-17',
    title: '虚空观测站日志',
    sectorTag: '奇点深井',
    glyph: '✧',
    accentColor: '#a78bfa',
    situation:
      '裂隙边缘的观测穹顶早已失压，主终端却仍亮着最后一份圣渊潮汐表。键盘旁压着密封奇物盒与一段标注「禁阅」的火控算法。',
    choices: [
      {
        id: 'obs_forbidden_algo',
        label: '全盘拷入禁阅观测算法',
        riskTag: 'curse',
        hint: '触发 {2 次} [免费自选]、永久 [暴击率] {+10%}，附签 {1 项} 随机 [契约]',
        outcomeText: '算法看穿了光潮弹道规律，同时锁死了一项无法擅改的船体限制。',
        effect: {
          freeDraftCount: 2,
          permCritPct: 0.1,
          grantCurse: 'random',
        },
      },
      {
        id: 'obs_sealed_box',
        label: '拿走密封盒并清空日志',
        riskTag: 'safe',
        hint: '获得 {1 件} 常规 [奇物]、[重随] {+3}、[禁用] {+2}',
        outcomeText: '观测员把保命家当全封在盒子里，足够你把接下来的卡池修剪干净。',
        effect: {
          grantRandomRelicRarity: 'common',
          rerollDelta: 3,
          banishDelta: 2,
        },
      },
      {
        id: 'obs_follow_tidechart',
        label: '按潮汐表切入安全盲区',
        riskTag: 'safe',
        hint: '下波精英密度降至 {×0.65}，[生命回复] {+35%}',
        outcomeText: '顺着潮汐表避开了主力巡逻带，趁喘息窗口把船体修回安全线。',
        effect: {
          nextWaveEliteMult: 0.65,
          hpPctDelta: 0.35,
        },
      },
    ],
  },
  {
    id: 'terminus_prophecy_terminal',
    code: 'SIG-18',
    title: '终焉预言终端',
    sectorTag: '圣渊王座',
    glyph: '♛',
    accentColor: '#ffd166',
    situation:
      '一台没有供电线的黑曜终端矗立在光潮风眼，屏幕上正实时演算你的阵亡概率，并亮出三条允许覆写本局走向的终局指令。',
    choices: [
      {
        id: 'terminus_overclock',
        label: '覆写指令：极限超频',
        riskTag: 'gamble',
        hint: '获 {1 件} 圣渊 [奇物]、永久 [全伤害] {+18%}，承受 {-30%} 生命且下波精英 {×1.65}',
        outcomeText: '终端将所有生存冗余折算成极限锋芒，前方空域瞬间拉响最高警报。',
        effect: {
          grantRandomRelicRarity: 'abyssal',
          permDamagePct: 0.18,
          hpPctDelta: -0.3,
          nextWaveEliteMult: 1.65,
        },
      },
      {
        id: 'terminus_rewind',
        label: '覆写指令：逆转因果',
        riskTag: 'safe',
        hint: '剥离 {1 项} [契约]、[生命回复] {+50%}、补充 {+2 层} 相位 [护盾]',
        outcomeText: '时间线向稳妥侧轻偏半格，身上的黑契与伤痕随之淡去。',
        effect: {
          purgeCurse: true,
          hpPctDelta: 0.5,
          phaseShieldDelta: 2,
        },
      },
      {
        id: 'terminus_plunder',
        label: '覆写指令：掠夺星穹',
        riskTag: 'safe',
        hint: '收获 {+130} [碎屑]、{+85} [潮晶]，随机强化 {1 项} [协议] {+1 级}',
        outcomeText: '一串未知折跃坐标把成箱碎屑与潮晶直接送进你的牵引圈。',
        effect: {
          dustDelta: 130,
          shardsDelta: 85,
          upgradeRandomLevels: 1,
        },
      },
    ],
  },
];

export const ALL_ENCOUNTER_IDS: readonly EncounterId[] = ENCOUNTER_DEFS.map((e) => e.id);

export const ENCOUNTER_MAP: Record<EncounterId, EncounterDef> = Object.fromEntries(
  ENCOUNTER_DEFS.map((e) => [e.id, e]),
) as Record<EncounterId, EncounterDef>;

export function getEncounterDef(id: EncounterId): EncounterDef {
  return ENCOUNTER_MAP[id] ?? ENCOUNTER_DEFS[0];
}

/**
 * Picks a deterministic deep-space encounter, preferring unseen events and subtly weighting
 * encounters whose `sectorTag` matches the current wave's sector chapter.
 */
export function rollEncounter(
  wave: number,
  rng: SeededRng,
  seenIds?: ReadonlySet<EncounterId> | readonly EncounterId[],
): EncounterDef {
  const seen =
    seenIds instanceof Set ? seenIds : seenIds ? new Set<EncounterId>(seenIds) : null;
  const unseen = seen ? ENCOUNTER_DEFS.filter((e) => !seen.has(e.id)) : ENCOUNTER_DEFS;
  const pool = unseen.length > 0 ? unseen : ENCOUNTER_DEFS;

  const chapterName = getSectorChapterForWave(wave).name;
  const chapterMatched = pool.filter((e) => e.sectorTag === chapterName);
  if (chapterMatched.length > 0 && rng.chance(0.45)) {
    return rng.pick(chapterMatched);
  }
  return rng.pick(pool);
}
