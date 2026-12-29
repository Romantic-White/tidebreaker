import { ALL_BOSS_TEMPLATES, type BossDef, type BossVisualShape } from './bosses.ts';
import {
  type AnomalyId,
  type HullId,
  INTERCEPTOR_HULLS,
  type InterceptorHullDef,
  type PrimaryWeaponKind,
  WAVE_ANOMALIES,
  type WaveAnomalyDef,
} from './challenges.ts';
import {
  CURSE_DEFS,
  type CurseDef,
  type CurseId,
  RELIC_DEFS,
  RELIC_RARITY_LABELS,
  type RelicDef,
  type RelicId,
  type RelicRarity,
} from './relics.ts';
import {
  FUSION_UPGRADE_DEFS,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  type UpgradeArchetype,
  type UpgradeDef,
  type UpgradeId,
  type UpgradeTag,
  type UpgradeTrack,
} from './upgrades.ts';
import {
  ENEMY_AEGIS_PENTAGON,
  ENEMY_FAST,
  ENEMY_GRAV_ANCHOR,
  ENEMY_HEAVY,
  ENEMY_MITE,
  ENEMY_NOVA_BEACON,
  ENEMY_OCTO_HIVE,
  ENEMY_PHASE_BLINKER,
  ENEMY_PRISM_MINELAYER,
  ENEMY_PULSE,
  ENEMY_SAW_CHARGER,
  ENEMY_SNIPER,
  ENEMY_SPIRAL_CROSS,
  ENEMY_SPLITTER,
  ENEMY_STANDARD,
  ENEMY_STEALTH_KITE,
  ENEMY_TWIN_ORBIT,
} from '../sim/pools.ts';

export type CodexCategoryId =
  | 'enemy'
  | 'boss'
  | 'upgrade'
  | 'fusion'
  | 'relic'
  | 'curse'
  | 'hull'
  | 'anomaly';

export interface CodexEnemyEntry {
  readonly kind: number;
  readonly name: string;
  readonly callsign: string;
  readonly shapeTag: string;
  readonly unlockWave: number;
  readonly unlockWaveLabel: string;
  readonly accentColor: string;
  readonly summary: string;
  readonly counterTip: string;
}

export interface CodexBossEntry {
  readonly id: string;
  readonly name: string;
  readonly fullTitle: string;
  readonly subtitle: string;
  readonly loreQuote: string;
  readonly signatureMoves: readonly string[];
  readonly wave: number;
  readonly tier: number;
  readonly shape: BossVisualShape;
  readonly accentHex: string;
  readonly shieldLayers: number;
  readonly phaseCount: number;
  readonly baseHp: number;
  readonly shardReward: number;
  readonly summary: string;
  readonly counterTip: string;
}

export type CodexUpgradeCategory = '核心构筑' | '战术辅助' | '高能特技' | '无限超频';

export interface CodexUpgradeEntry {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly glyph: string;
  readonly track: Exclude<UpgradeTrack, 'fusion'>;
  readonly category: CodexUpgradeCategory;
  readonly tag: UpgradeTag;
  readonly archetype: UpgradeArchetype;
  readonly accentColor: string;
  readonly maxLevel: number;
  readonly infinite: boolean;
  readonly effectLines: readonly string[];
}

export interface CodexFusionEntry {
  readonly id: UpgradeId;
  readonly name: string;
  readonly shortName: string;
  readonly glyph: string;
  readonly archetype: UpgradeArchetype;
  readonly accentColor: string;
  readonly requiredPair: readonly [UpgradeId, UpgradeId];
  readonly pairNames: readonly [string, string];
  readonly pairGlyphs: readonly [string, string];
  readonly pairColors: readonly [string, string];
  readonly effectLines: readonly string[];
}

export interface CodexRelicEntry {
  readonly id: RelicId;
  readonly name: string;
  readonly enName: string;
  readonly rarity: RelicRarity;
  readonly rarityLabel: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly shopPrice: number;
  readonly summary: string;
  readonly effectLines: readonly string[];
  readonly flavor: string;
}

export interface CodexCurseEntry {
  readonly id: CurseId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly upsideText: string;
  readonly downsideText: string;
  readonly flavor: string;
}

export interface CodexHullEntry {
  readonly id: HullId;
  readonly name: string;
  readonly code: string;
  readonly displayName: string;
  readonly roleTag: string;
  readonly weaponArchetype: PrimaryWeaponKind;
  readonly weaponName: string;
  readonly signatureTag: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly secondaryColor: string;
  readonly shardCost: number;
  readonly unlockHint: string;
  readonly summary: string;
  readonly traitLines: readonly string[];
  readonly flavor: string;
}

export interface CodexAnomalyEntry {
  readonly id: AnomalyId;
  readonly name: string;
  readonly enName: string;
  readonly glyph: string;
  readonly accentColor: string;
  readonly summary: string;
  readonly plainSummary: string;
  readonly counterTip: string;
}

/**
 * All 17 regular (non-boss) geometric enemy archetypes matching `src/sim/pools.ts`.
 * Distances use in-game meters (1.0 = 50 world units).
 */
export const CODEX_ENEMIES: readonly CodexEnemyEntry[] = [
  {
    kind: ENEMY_STANDARD,
    name: '游弋方阵',
    callsign: 'SQUARE SWARM',
    shapeTag: '四方阵',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#20e3d0',
    summary: '成群压境的基础棱镜单元，对 [传染] 传导极敏感，击破极易引爆整片集群。',
    counterTip: '瞄准集群中心先点爆传染链，可迅速拉起 [连锁] 倍率。',
  },
  {
    kind: ENEMY_FAST,
    name: '掠袭锋刃',
    callsign: 'DART STRIKER',
    shapeTag: '尖楔',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#ff6b6b',
    summary: '进入 {3.3 ~ 8.8} 距离亮起 {0.45 秒} 红线锁定，随后沿直线发动 {3.15 倍} 极速 [冲锋]。',
    counterTip: '见红线立刻向垂直方向侧移或交 [冲刺]，切忌沿直线后退。',
  },
  {
    kind: ENEMY_HEAVY,
    name: '重甲壁垒',
    callsign: 'HEX BASTION',
    shapeTag: '六棱重甲',
    unlockWave: 2,
    unlockWaveLabel: '第 2 波起',
    accentColor: '#ff9f43',
    summary: '高血量且抗击退，正面覆盖方向性 [护盾]（减伤 {30%}），同时加速邻近小型敌潮。',
    counterTip: '绕到侧后方打背，或用 [贯穿] 与 [破甲] 强拆正面护盾弧。',
  },
  {
    kind: ENEMY_SPLITTER,
    name: '裂变母晶',
    callsign: 'SPLITTER MATRIX',
    shapeTag: '裂纹菱晶',
    unlockWave: 2,
    unlockWaveLabel: '第 2 波起',
    accentColor: '#f472b6',
    summary: '被击破时膨胀并向四周 [分裂] 出 {4~5 只} 高速追踪的裂变碎屑围堵走位。',
    counterTip: '中远距提前击破，配合 [旋刃]、[电弧] 或 [冰环] 顺手收掉子体。',
  },
  {
    kind: ENEMY_PULSE,
    name: '引力脉动环',
    callsign: 'PULSE VORTEX',
    shapeTag: '双环脉核',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#a855f7',
    summary: '周期推挤周围敌群并灼伤 {1.7} 米内贴身战舰；被击破时炸出可伤敌军的范围 [爆破]。',
    counterTip: '拉开距离远程引爆，借死亡震波白赚一片周边敌群清理。',
  },
  {
    kind: ENEMY_MITE,
    name: '裂变碎屑',
    callsign: 'SHARD-MITE',
    shapeTag: '微型裂片',
    unlockWave: 2,
    unlockWaveLabel: '第 2 波起（分裂或孵化）',
    accentColor: '#fb7185',
    summary: '由裂变母晶 [分裂] 或裂巢八面孵出的小型高速单位，转向刁钻紧咬尾流。',
    counterTip: '别让残余碎屑成群贴背，靠 [旋刃] 或 [电弧] 顺手扫净。',
  },
  {
    kind: ENEMY_SNIPER,
    name: '棱镜狙击手',
    callsign: 'PRISM SNIPER',
    shapeTag: '环瞄棱菱',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#e879f9',
    summary: '保持 {6.4 ~ 9.2} 绕圈游走，亮起 {0.65 秒} 瞄准 [激光] 后发射高速狙击弹。',
    counterTip: '瞄准线收紧瞬间横向变向规避，用 [导弹] 或长程 [贯穿] 优先点掉。',
  },
  {
    kind: ENEMY_STEALTH_KITE,
    name: '隐翼幽楔',
    callsign: 'STEALTH KITE',
    shapeTag: '幽影风筝',
    unlockWave: 2,
    unlockWaveLabel: '第 2 波起',
    accentColor: '#94b8ff',
    summary: '半透明 [隐身] 潜行贴近，进入 {6.8} 内显形并发动 {2.55 倍} 短距 [冲锋]。',
    counterTip: '留意边缘淡影，显形瞬间斜向 [冲刺]，或靠 [冰环] 与 [时停] 提前逼出。',
  },
  {
    kind: ENEMY_SAW_CHARGER,
    name: '锯齿爆楔',
    callsign: 'SAW CHARGER',
    shapeTag: '十六齿星轮',
    unlockWave: 3,
    unlockWaveLabel: '第 3 波起',
    accentColor: '#ff485c',
    summary: '红闪锁定 {0.48 秒} 后直线 [冲锋]；阵亡瞬间在半径 {2.0} 内引爆高伤冲击环 [爆破]。',
    counterTip: '闪开突刺后拉开至少 {2.2} 再补刀，切忌贴脸吃亡语自爆环。',
  },
  {
    kind: ENEMY_AEGIS_PENTAGON,
    name: '圣盾五棱',
    callsign: 'AEGIS PENTAGON',
    shapeTag: '五棱圣盾',
    unlockWave: 2,
    unlockWaveLabel: '第 2 波起',
    accentColor: '#62f2ff',
    summary: '向半径 {3.7} 内最多 {3 名} 友军拉出青色 [护盾] [连线]，令其承受伤害降低 {40%}。',
    counterTip: '顺着青色 [连线] 先拆五棱本体，击毁后整组减伤盾立刻失效。',
  },
  {
    kind: ENEMY_PRISM_MINELAYER,
    name: '棱晶布雷舰',
    callsign: 'PRISM MINELAYER',
    shapeTag: '菱翼母艇',
    unlockWave: 3,
    unlockWaveLabel: '第 3 波起',
    accentColor: '#56f0fa',
    summary: '沿航路投设倒计时脉冲菱雷，超时或贴近引爆 [爆破] 并喷射 {6 向} 封路光弹。',
    counterTip: '绕开雷区优先拆母艇，母艇击毁会连带提前安全清雷。',
  },
  {
    kind: ENEMY_SPIRAL_CROSS,
    name: '涡轮星梭',
    callsign: 'SPIRAL CROSS',
    shapeTag: '四翼星轮',
    unlockWave: 4,
    unlockWaveLabel: '第 4 波起',
    accentColor: '#ff9e3e',
    summary: '持续自转并沿四翼周期喷射交叉螺旋光弹，多只同场会迅速锁死中场。',
    counterTip: '顺弹幕旋转方向外绕拉扯，用自动索敌火力第一时间清掉。',
  },
  {
    kind: ENEMY_PHASE_BLINKER,
    name: '相移跃迁体',
    callsign: 'PHASE BLINKER',
    shapeTag: '双环折跃体',
    unlockWave: 4,
    unlockWaveLabel: '第 4 波起',
    accentColor: '#e06cff',
    summary: '放出折跃警示线锁定落点，瞬移切入侧翼后齐射三连高速短狙光弹。',
    counterTip: '看清落点警示线提前错开轴线，交 [冲刺] 避开三连狙立刻反打。',
  },
  {
    kind: ENEMY_TWIN_ORBIT,
    name: '双星连体',
    callsign: 'TWIN ORBIT',
    shapeTag: '双星连体',
    unlockWave: 3,
    unlockWaveLabel: '第 3 波起',
    accentColor: '#ff58d2',
    summary: '成对公转并在两体间拉出炽红高伤 [激光] [连线]，横扫中场压缩路线。',
    counterTip: '切忌硬穿激光绳，集火秒掉任意一只即可永久切断连线。',
  },
  {
    kind: ENEMY_GRAV_ANCHOR,
    name: '引力锚核',
    callsign: 'GRAV ANCHOR',
    shapeTag: '十二棱重力柱',
    unlockWave: 5,
    unlockWaveLabel: '第 5 波起',
    accentColor: '#ffd248',
    summary: '展开半径 {5.4} 金色 [引力] 环拉拽战舰，并令圈内友军移速提升 {+22%}。',
    counterTip: '别在重力圈里硬扛，远程 [破甲] 速拆后还能靠斥力波弹开追兵。',
  },
  {
    kind: ENEMY_OCTO_HIVE,
    name: '裂巢八面',
    callsign: 'OCTO HIVE',
    shapeTag: '八棱母巢',
    unlockWave: 5,
    unlockWaveLabel: '第 5 波起',
    accentColor: '#4ef5a4',
    summary: '高耐久八边形母巢，每隔 {4.2 ~ 5.6 秒} 孵出 {2~3 只} 高速微型追踪碎屑。',
    counterTip: '拖越久压力越滚越大，见母巢优先倾泻 [破甲]、[重炮] 或 [激光] 速拆。',
  },
  {
    kind: ENEMY_NOVA_BEACON,
    name: '超新星信标',
    callsign: 'NOVA BEACON',
    shapeTag: '四芒聚能塔',
    unlockWave: 5,
    unlockWaveLabel: '第 5 波起',
    accentColor: '#ffa848',
    summary: '远程定锚聚能，蓄满后向全图放射 {8 向} 旋转高能光波压制战场。',
    counterTip: '蓄力期集火打断不仅能免吃全图光波，还会掉落 {3 倍} 高额 [经验] 结晶。',
  },
];

export const CODEX_ENEMY_BY_KIND: Readonly<Record<number, CodexEnemyEntry>> = Object.fromEntries(
  CODEX_ENEMIES.map((e) => [e.kind, e]),
);

const BOSS_TACTICS: Record<string, { readonly summary: string; readonly counterTip: string }> = {
  boss_w3_prism: {
    summary: '半血转阶段提速，循环发射 {10 发} 螺旋折射弹与双发狙击弹，并召唤 {8 只} 掠袭锋刃 [冲锋]。',
    counterTip: '绕大圈躲扇面弹与锋刃红线，用 [贯穿] 或 [电弧] 清杂同时压低本体。',
  },
  twin_seraph: {
    summary: '双菱镜像齐射 {10 发} 光弹与 {2 道} 预警 [激光]，并召唤 {2 组} 带激光 [连线] 的双星护卫。',
    counterTip: '优先点杀单侧双星切断 [连线]，预警激光亮起时垂直侧移，留 [冲刺] 穿弹墙。',
  },
  boss_w6_bulwark: {
    summary: '{66% / 33%} 两度转阶段，携带 {6 层} 旋转 [护盾]，施放 {2 道} 交错预警 [激光] 与重甲壁垒方阵。',
    counterTip: '靠 [破甲] 或 [贯穿] 迅速剥盾，趁激光扫过后绕开正面盾弧集火核心。',
  },
  gear_emperor: {
    summary: '八翼巨锯自转喷射 {14 发} 旋锯弹涡与 {2 道} [激光]，向四周抛射 {6 只} 锯齿爆楔 [冲锋]。',
    counterTip: '远离召唤出的爆楔再远程清理，躲开亡语 [爆破] 环后切回输出本体。',
  },
  boss_w9_fission: {
    summary: '携带 {8 层} [护盾] 与三段阶段；射出 {3 道} 交叉预警 [激光]、{4 连} 狙弹并投放 {6 只} 裂变母晶。',
    counterTip: '提前配齐 [旋刃]、[冰环] 或 [电弧] 清杂，防止碎屑群堵死外圈通道。',
  },
  prism_serpent: {
    summary: '九节高机动蛇躯反复突进，释放 {3 道} [激光]、{14 发} 螺旋弹幕并部署 {5 只} 涡轮星梭。',
    counterTip: '切忌被蛇躯挤进场边，利用 [减速] 与 [时停] 锁速并优先清掉星梭。',
  },
  boss_w12_singularity: {
    summary: '{75% / 50% / 25%} 三次破盾提速，携带 {10 层} [护盾]，施放 {4 道} 预警 [激光] 与脉动环护卫潮。',
    counterTip: '借击爆脉动环的友伤 [爆破] 削弱周边敌群，留 [过载] 在破盾窗口打满。',
  },
  void_tesseract: {
    summary: '双重嵌套方阵射出 {4 道} 十字 [激光] 与 {16 发} 密集弹幕，同步部署圣盾五棱与隐翼幽楔。',
    counterTip: '第一时间打断圣盾五棱 [连线]，同时防备幽楔近身显形突刺。',
  },
  boss_w15_abyss: {
    summary: '终焉帝核拥有 {12 层} [护盾] 与四阶段狂潮，连发 {6 道} 圣渊预警 [激光]、{18 发} 光弹与精英大阵。',
    counterTip: '依靠高阶 [融合] 与满槽 [过载] 压低盾层，盯紧激光缝隙交 [冲刺] 无敌帧穿弹。',
  },
  cryo_sovereign: {
    summary: '六芒雪花晶皇携带 {6 层} [护盾] 与三段阶段，发射 {3 道} 旋转寒霜 [激光] 与双层交错晶碎环。',
    counterTip: '优先打断护域圣盾五棱 [连线]，沿六芒弹隙外绕躲避旋转寒霜射线。',
  },
  photon_valkyrie: {
    summary: '高机动翼矛巨舰具备 {8 层} [护盾]，高频拉出纵横光矛 [激光] 走廊并齐射 {5 连} 狙弹与相移跃迁体。',
    counterTip: '盯紧侧翼光矛红线垂直闪避，用 [减速]、[时停] 或追踪 [导弹] 压制其机动。',
  },
  omega_throne: {
    summary: '嵌套十二环神座拥有 {12 层} [护盾] 与四阶段，展开 {6 道} 光牢 [激光] 与引力锚核、超新星信标联防。',
    counterTip: '优先速拆引力锚核与蓄力中的超新星信标避免被锁死走位，趁破盾窗口猛攻。',
  },
};

function buildBossEntry(def: BossDef): CodexBossEntry {
  const tactic = BOSS_TACTICS[def.id] ?? {
    summary: def.subtitle,
    counterTip: '盯紧预警 [激光] 与破盾阶段，保持外圈机动持续压血。',
  };
  return {
    id: def.id,
    name: def.shortName,
    fullTitle: def.title,
    subtitle: def.subtitle,
    loreQuote: def.loreQuote,
    signatureMoves: def.signatureMoves,
    wave: def.wave,
    tier: def.tier,
    shape: def.visualShape,
    accentHex: def.accentColor,
    shieldLayers: def.shieldSegments,
    phaseCount: def.phaseThresholds.length + 1,
    baseHp: def.hp,
    shardReward: def.shardReward,
    summary: tactic.summary,
    counterTip: tactic.counterTip,
  };
}

/**
 * All 12 distinct Multi-Shape Bosses derived from `ALL_BOSS_TEMPLATES`.
 */
export const CODEX_BOSSES: readonly CodexBossEntry[] = ALL_BOSS_TEMPLATES.slice()
  .sort((a, b) => (a.wave !== b.wave ? a.wave - b.wave : a.tier - b.tier))
  .map(buildBossEntry);

export const CODEX_BOSS_BY_ID: Readonly<Record<string, CodexBossEntry>> = Object.fromEntries(
  CODEX_BOSSES.map((b) => [b.id, b]),
);

const TRACK_CATEGORY_LABELS: Record<Exclude<UpgradeTrack, 'fusion'>, CodexUpgradeCategory> = {
  core: '核心构筑',
  support: '战术辅助',
  vfx: '高能特技',
  infinite: '无限超频',
};

const TRACK_SORT_ORDER: Record<Exclude<UpgradeTrack, 'fusion'>, number> = {
  core: 0,
  vfx: 1,
  support: 2,
  infinite: 3,
};

function buildUpgradeEntry(def: UpgradeDef): CodexUpgradeEntry {
  const track = def.track as Exclude<UpgradeTrack, 'fusion'>;
  return {
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    glyph: def.glyph,
    track,
    category: TRACK_CATEGORY_LABELS[track],
    tag: def.tag,
    archetype: def.archetype,
    accentColor: def.accentColor,
    maxLevel: def.maxLevel,
    infinite: Boolean(def.infinite),
    effectLines: def.getEffectLines(1),
  };
}

/**
 * All 44 non-fusion upgrades & infinite overclocks derived from `UPGRADE_DEFS`.
 */
export const CODEX_UPGRADES: readonly CodexUpgradeEntry[] = UPGRADE_DEFS.filter((u) => !u.isFusion)
  .slice()
  .sort((a, b) => {
    const ta = TRACK_SORT_ORDER[a.track as Exclude<UpgradeTrack, 'fusion'>];
    const tb = TRACK_SORT_ORDER[b.track as Exclude<UpgradeTrack, 'fusion'>];
    return ta - tb;
  })
  .map(buildUpgradeEntry);

export const CODEX_UPGRADE_BY_ID: Readonly<Record<string, CodexUpgradeEntry>> = Object.fromEntries(
  CODEX_UPGRADES.map((u) => [u.id, u]),
);

/**
 * All 16 dual-skill fusion evolutions derived from `FUSION_UPGRADE_DEFS`.
 */
export const CODEX_FUSIONS: readonly CodexFusionEntry[] = FUSION_UPGRADE_DEFS.map((def) => {
  const pair = def.fusionPair!;
  const defA = UPGRADE_MAP[pair[0]];
  const defB = UPGRADE_MAP[pair[1]];
  return {
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    glyph: def.glyph,
    archetype: def.archetype,
    accentColor: def.accentColor,
    requiredPair: pair,
    pairNames: [defA.name, defB.name] as const,
    pairGlyphs: [defA.glyph, defB.glyph] as const,
    pairColors: [defA.accentColor, defB.accentColor] as const,
    effectLines: def.getEffectLines(1),
  };
});

export const CODEX_FUSION_BY_ID: Readonly<Record<string, CodexFusionEntry>> = Object.fromEntries(
  CODEX_FUSIONS.map((f) => [f.id, f]),
);

/* ==================== 4 Expanded Codex Categories: Relics (28), Curses (8), Hulls (11), Anomalies (8) ==================== */

function buildRelicEntry(def: RelicDef): CodexRelicEntry {
  return {
    id: def.id,
    name: def.name,
    enName: def.enName,
    rarity: def.rarity,
    rarityLabel: RELIC_RARITY_LABELS[def.rarity],
    glyph: def.glyph,
    accentColor: def.accentColor,
    shopPrice: def.shopPrice,
    summary: def.summary,
    effectLines: def.effectLines,
    flavor: def.flavor,
  };
}

export const CODEX_RELICS: readonly CodexRelicEntry[] = RELIC_DEFS.map(buildRelicEntry);

export const CODEX_RELIC_BY_ID: Readonly<Record<RelicId, CodexRelicEntry>> = Object.fromEntries(
  CODEX_RELICS.map((r) => [r.id, r]),
) as Record<RelicId, CodexRelicEntry>;

function buildCurseEntry(def: CurseDef): CodexCurseEntry {
  return {
    id: def.id,
    name: def.name,
    enName: def.enName,
    glyph: def.glyph,
    accentColor: def.accentColor,
    upsideText: def.upsideText,
    downsideText: def.downsideText,
    flavor: def.flavor,
  };
}

export const CODEX_CURSES: readonly CodexCurseEntry[] = CURSE_DEFS.map(buildCurseEntry);

export const CODEX_CURSE_BY_ID: Readonly<Record<CurseId, CodexCurseEntry>> = Object.fromEntries(
  CODEX_CURSES.map((c) => [c.id, c]),
) as Record<CurseId, CodexCurseEntry>;

function buildHullEntry(def: InterceptorHullDef): CodexHullEntry {
  return {
    id: def.id,
    name: def.name,
    code: def.code,
    displayName: def.displayName,
    roleTag: def.roleTag,
    weaponArchetype: def.weaponArchetype,
    weaponName: def.weaponName,
    signatureTag: def.signatureTag,
    glyph: def.glyph,
    accentColor: def.accentColor,
    secondaryColor: def.secondaryColor,
    shardCost: def.shardCost,
    unlockHint: def.unlockHint,
    summary: def.summary,
    traitLines: def.traitLines,
    flavor: def.flavor,
  };
}

export const CODEX_HULLS: readonly CodexHullEntry[] = INTERCEPTOR_HULLS.map(buildHullEntry);

export const CODEX_HULL_BY_ID: Readonly<Record<HullId, CodexHullEntry>> = Object.fromEntries(
  CODEX_HULLS.map((h) => [h.id, h]),
) as Record<HullId, CodexHullEntry>;

function buildAnomalyEntry(def: WaveAnomalyDef): CodexAnomalyEntry {
  return {
    id: def.id,
    name: def.name,
    enName: def.enName,
    glyph: def.glyph,
    accentColor: def.accentColor,
    summary: def.summary,
    plainSummary: def.plainSummary,
    counterTip: def.counterTip,
  };
}

export const CODEX_ANOMALIES: readonly CodexAnomalyEntry[] = WAVE_ANOMALIES.map(buildAnomalyEntry);

export const CODEX_ANOMALY_BY_ID: Readonly<Record<AnomalyId, CodexAnomalyEntry>> = Object.fromEntries(
  CODEX_ANOMALIES.map((a) => [a.id, a]),
) as Record<AnomalyId, CodexAnomalyEntry>;

/**
 * Total Codex Entries:
 * 17 enemies + 12 bosses + 44 upgrades + 16 fusions + 28 relics + 8 curses + 11 hulls + 8 anomalies = 144
 */
export const CODEX_TOTAL_ENTRIES =
  CODEX_ENEMIES.length +
  CODEX_BOSSES.length +
  CODEX_UPGRADES.length +
  CODEX_FUSIONS.length +
  CODEX_RELICS.length +
  CODEX_CURSES.length +
  CODEX_HULLS.length +
  CODEX_ANOMALIES.length;

/* ==================== Plain-Language Category Acquisition & Usage Guides ==================== */

export interface CodexCategoryGuide {
  readonly whereToGet: string;
  readonly howToUse: string;
}

/**
 * Direct plain-language guidance for each Codex category explaining where to obtain it
 * and where/how it takes effect in runs.
 */
export const CODEX_CATEGORY_GUIDES: Record<CodexCategoryId, CodexCategoryGuide> = {
  enemy: {
    whereToGet: '推进战役或无尽波次自动遭遇（第 1~5 波陆续解锁全部 17 种几何敌机），首次遇见或击破即自动收录',
    howToUse: '点开条目可看弱点与反制思路，遇到圣盾五棱、引力锚核、狙击手等高危怪优先转火先拆',
  },
  boss: {
    whereToGet: '标准战役每 3 波（第 3/6/9/12/15 波）降临巨核首领，无尽深潜与【首领连战】可集齐全部 12 位',
    howToUse: '提前看清护盾层数、转阶段节点与激光招式，预留终极过载与相位盾在破盾窗口集中爆发',
  },
  upgrade: {
    whereToGet: '战区击杀敌机拾取经验升级时 3 选 1 获得，也可在首领后【星界补给站】升星强化',
    howToUse: '同流派凑齐 2/4/6 阶自动激活羁绊加成；常规协议满级后可继续拿无限超频持续叠输出',
  },
  fusion: {
    whereToGet: '把配方里的两项基础协议都升到满级（Lv.5）后，下次升级必出融合卡；也可在补给站【棱镜熔炉】花星尘碎屑直接定向铸造',
    howToUse: '不占额外槽位，点亮后立刻产生质变联动火力，是突破第 12~15 波与高难协议的核心终局手段',
  },
  relic: {
    whereToGet: '击败每 3 波首领必掉 3 选 1，或在首领后【星界补给站】花星尘碎屑购买，或选择【精英猎场】航道清波获得（无尽/首领连战开局也会附赠）',
    howToUse: '入手后整局自动生效、不用手动按，叠加多件奇物能直接改写擦弹、暴击、护盾与连击机制',
  },
  curse: {
    whereToGet: '在首领后补给站【禁忌祭坛】或【失落黑匣子信号】深空奇遇中主动签署',
    howToUse: '签下立刻生效高额正面爆发与负面代价，适合构筑成型后以险换命，扛不住时可在【棱镜熔炉】花碎屑净化解除',
  },
  hull: {
    whereToGet: '在主界面【机库与战备】达成对应局外里程碑免费解锁，或直接花潮晶提前购入；每天还提供 1 架免费轮换试飞战舰，出击 1 次即收录',
    howToUse: '出击前在机库切换战舰，每架都有独立主炮、机身机制与专属终极过载，反复出击升熟练度还能解锁 Lv.1~10 永久加成',
  },
  anomaly: {
    whereToGet: '进入常规波次时随机触发，启用【异象频发】挑战协议则每波必定出现，遭遇后自动收录',
    howToUse: '开波看一眼顶部横幅顺势打（如借折光棱柱挡弹增伤、抢打金色秘宝巨晶或借磁暴快速蓄满过载）',
  },
};

export function getCodexCategoryGuide(category: CodexCategoryId): CodexCategoryGuide {
  return CODEX_CATEGORY_GUIDES[category];
}

/* ==================== Codex Collection Milestones (25% / 50% / 75% / 100%) ==================== */

export interface CodexMilestoneBonus {
  readonly xpGainBonus: number;
  readonly damageBonus: number;
  readonly critDamageBonus: number;
  readonly maxHpBonus: number;
  readonly moveSpeedBonus: number;
}

export interface CodexMilestoneDef {
  readonly id: 'codex_25' | 'codex_50' | 'codex_75' | 'codex_100';
  readonly pct: 25 | 50 | 75 | 100;
  readonly requiredCount: number;
  readonly title: string;
  readonly badgeGlyph: string;
  readonly accentColor: string;
  readonly shardReward: number;
  readonly perkSummary: string;
  readonly bonus: CodexMilestoneBonus;
}

export const CODEX_MILESTONES: readonly CodexMilestoneDef[] = [
  {
    id: 'codex_25',
    pct: 25,
    requiredCount: Math.ceil(CODEX_TOTAL_ENTRIES * 0.25),
    title: '外环测绘徽章',
    badgeGlyph: '◎',
    accentColor: '#38e8ff',
    shardReward: 120,
    perkSummary: '一次性领取 {120} [潮晶]，永久获得 [经验] 获取 {+3%}',
    bonus: {
      xpGainBonus: 0.03,
      damageBonus: 0,
      critDamageBonus: 0,
      maxHpBonus: 0,
      moveSpeedBonus: 0,
    },
  },
  {
    id: 'codex_50',
    pct: 50,
    requiredCount: Math.ceil(CODEX_TOTAL_ENTRIES * 0.5),
    title: '星海博物徽章',
    badgeGlyph: '◈',
    accentColor: '#67e8f9',
    shardReward: 260,
    perkSummary: '一次性领取 {260} [潮晶]，永久获得 [全伤害] {+4%}',
    bonus: {
      xpGainBonus: 0,
      damageBonus: 0.04,
      critDamageBonus: 0,
      maxHpBonus: 0,
      moveSpeedBonus: 0,
    },
  },
  {
    id: 'codex_75',
    pct: 75,
    requiredCount: Math.ceil(CODEX_TOTAL_ENTRIES * 0.75),
    title: '棱镜解析徽章',
    badgeGlyph: '⬨',
    accentColor: '#c084fc',
    shardReward: 480,
    perkSummary: '一次性领取 {480} [潮晶]，永久获得 [暴击伤害] {+12%}',
    bonus: {
      xpGainBonus: 0,
      damageBonus: 0,
      critDamageBonus: 0.12,
      maxHpBonus: 0,
      moveSpeedBonus: 0,
    },
  },
  {
    id: 'codex_100',
    pct: 100,
    requiredCount: CODEX_TOTAL_ENTRIES,
    title: '全谱主宰徽章',
    badgeGlyph: '✦',
    accentColor: '#ffd166',
    shardReward: 900,
    perkSummary: '一次性领取 {900} [潮晶]，永久获得 [全伤害] {+5%}、[生命上限] {+15}、[移速] {+5%}',
    bonus: {
      xpGainBonus: 0,
      damageBonus: 0.05,
      critDamageBonus: 0,
      maxHpBonus: 15,
      moveSpeedBonus: 0.05,
    },
  },
];

export function computeCodexMilestoneBonuses(discoveredCount: number): CodexMilestoneBonus {
  const count = Math.max(0, Math.floor(discoveredCount));
  let xpGainBonus = 0;
  let damageBonus = 0;
  let critDamageBonus = 0;
  let maxHpBonus = 0;
  let moveSpeedBonus = 0;

  for (let i = 0; i < CODEX_MILESTONES.length; i++) {
    const m = CODEX_MILESTONES[i];
    if (count < m.requiredCount) continue;
    xpGainBonus += m.bonus.xpGainBonus;
    damageBonus += m.bonus.damageBonus;
    critDamageBonus += m.bonus.critDamageBonus;
    maxHpBonus += m.bonus.maxHpBonus;
    moveSpeedBonus += m.bonus.moveSpeedBonus;
  }

  return {
    xpGainBonus: Number(xpGainBonus.toFixed(4)),
    damageBonus: Number(damageBonus.toFixed(4)),
    critDamageBonus: Number(critDamageBonus.toFixed(4)),
    maxHpBonus,
    moveSpeedBonus: Number(moveSpeedBonus.toFixed(4)),
  };
}

export interface CodexCatalog {
  readonly enemies: readonly CodexEnemyEntry[];
  readonly bosses: readonly CodexBossEntry[];
  readonly upgrades: readonly CodexUpgradeEntry[];
  readonly fusions: readonly CodexFusionEntry[];
  readonly relics: readonly CodexRelicEntry[];
  readonly curses: readonly CodexCurseEntry[];
  readonly hulls: readonly CodexHullEntry[];
  readonly anomalies: readonly CodexAnomalyEntry[];
  readonly totalEntries: number;
  readonly milestones: readonly CodexMilestoneDef[];
  readonly categoryGuides: Readonly<Record<CodexCategoryId, CodexCategoryGuide>>;
}

export const CODEX_CATALOG: CodexCatalog = {
  enemies: CODEX_ENEMIES,
  bosses: CODEX_BOSSES,
  upgrades: CODEX_UPGRADES,
  fusions: CODEX_FUSIONS,
  relics: CODEX_RELICS,
  curses: CODEX_CURSES,
  hulls: CODEX_HULLS,
  anomalies: CODEX_ANOMALIES,
  totalEntries: CODEX_TOTAL_ENTRIES,
  milestones: CODEX_MILESTONES,
  categoryGuides: CODEX_CATEGORY_GUIDES,
};
