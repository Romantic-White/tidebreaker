import { ALL_BOSS_TEMPLATES, BossDef, BossVisualShape } from './bosses.ts';
import {
  FUSION_UPGRADE_DEFS,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  UpgradeArchetype,
  UpgradeDef,
  UpgradeId,
  UpgradeTag,
  UpgradeTrack,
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

/**
 * All 17 regular (non-boss) geometric enemy archetypes matching `src/sim/pools.ts`
 * and live AI behaviors in `src/sim/simulation.ts` & `src/sim/enemyProjectiles.ts`.
 * Distances use in-game units (1.0 = 50 world units).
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
    summary: '成群涌进的基础棱镜单元，对 [传染] 传导高度敏感，击破后极易引爆周边密集集群。',
    counterTip: '优先引爆阵列中心目标触发 [传染] 与 [殉爆]，快速叠加 [连锁] 倍率。',
  },
  {
    kind: ENEMY_FAST,
    name: '掠袭锋刃',
    callsign: 'DART STRIKER',
    shapeTag: '尖楔',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#ff6b6b',
    summary: '进入距离 {3.3 ~ 8.8} 后亮起 {0.45 秒} 红色预警线，随后沿直线发动 {3.15 倍} 极速 [冲锋]。',
    counterTip: '看到红线锁定立刻向垂直方向侧移或交 [冲刺] 脱离突刺轴线，切忌沿直线后退。',
  },
  {
    kind: ENEMY_HEAVY,
    name: '重甲壁垒',
    callsign: 'HEX BASTION',
    shapeTag: '六棱重甲',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#ff9f43',
    summary: '高耐久且抗击退，正面覆盖方向性 [护盾]（未破盾前减伤 {30%}），并加速邻近小型敌潮。',
    counterTip: '绕至侧后方输出，或用 [贯穿] 与 [破甲] 强行压碎正面护盾弧。',
  },
  {
    kind: ENEMY_SPLITTER,
    name: '裂变母晶',
    callsign: 'SPLITTER MATRIX',
    shapeTag: '裂纹菱晶',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#f472b6',
    summary: '被击破时会短暂膨胀并向四周 [分裂] 出 {4~5 只} 高速追踪的裂变碎屑继续围攻。',
    counterTip: '保持中远距离提前击破，配合 [旋刃]、[电弧] 或 [冰环] 一并清理子体。',
  },
  {
    kind: ENEMY_PULSE,
    name: '引力脉动环',
    callsign: 'PULSE VORTEX',
    shapeTag: '双环脉核',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#a855f7',
    summary: '周期释放震荡波推挤周围敌群并伤及近距 {1.7} 内战舰；被击破时产生可伤敌军的范围 [爆破]。',
    counterTip: '切忌贴脸缠斗，远程点爆它可借死亡震波白嫖一波周边敌群清理。',
  },
  {
    kind: ENEMY_MITE,
    name: '裂变碎屑',
    callsign: 'SHARD-MITE',
    shapeTag: '微型裂片',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起（分裂/孵化）',
    accentColor: '#fb7185',
    summary: '由裂变母晶 [分裂] 或裂巢八面孵化出的小型高速单元，转向敏捷、追猎极具粘性。',
    counterTip: '不要放任残存碎屑聚堆；利用 [旋刃] 护体或 [溅射] / [电弧] 顺手扫除。',
  },
  {
    kind: ENEMY_SNIPER,
    name: '棱镜狙击手',
    callsign: 'PRISM SNIPER',
    shapeTag: '环瞄棱菱',
    unlockWave: 1,
    unlockWaveLabel: '第 1 波起',
    accentColor: '#e879f9',
    summary: '维持距离 {6.4 ~ 9.2} 绕圈游走，亮起 {0.65 秒} 瞄准 [激光] 后射出高速菱形狙击弹。',
    counterTip: '瞄准线即将结束时横向变向即可规避弹道，并用 [导弹] 或长程 [贯穿] 优先点杀。',
  },
  {
    kind: ENEMY_STEALTH_KITE,
    name: '隐翼幽楔',
    callsign: 'STEALTH KITE',
    shapeTag: '幽影风筝',
    unlockWave: 3,
    unlockWaveLabel: '第 3 波起',
    accentColor: '#94b8ff',
    summary: '以半透明 [隐身] 形态潜行贴近，进入距离 {6.8} 后闪光显形并发动 {2.55 倍} 短距 [冲锋]。',
    counterTip: '警惕视野边缘淡淡菱影；显形瞬间斜向 [冲刺]，或靠 [冰环] / [时停] 提前逼出。',
  },
  {
    kind: ENEMY_SAW_CHARGER,
    name: '锯齿爆楔',
    callsign: 'SAW CHARGER',
    shapeTag: '十六齿星轮',
    unlockWave: 3,
    unlockWaveLabel: '第 3 波起',
    accentColor: '#ff485c',
    summary: '红闪锁定 {0.48 秒} 后直线高速 [冲锋]；被击破瞬间会在半径 {2.0} 内引爆致命冲击环 [爆破]。',
    counterTip: '错位躲开突刺后拉开至少 {2.2} 距离再补刀击杀，避免贴脸吃亡语爆环。',
  },
  {
    kind: ENEMY_AEGIS_PENTAGON,
    name: '圣盾五棱',
    callsign: 'AEGIS PENTAGON',
    shapeTag: '五棱圣盾',
    unlockWave: 4,
    unlockWaveLabel: '第 4 波起',
    accentColor: '#62f2ff',
    summary: '持续向半径 {3.7} 内最多 {3 名} 友军投射青色 [护盾] [连线]，令受庇护目标所受伤害降低 {40%}。',
    counterTip: '顺着青色 [连线] 锁定五棱本体并优先集火，击毁后整组减伤盾立即瓦解。',
  },
  {
    kind: ENEMY_PRISM_MINELAYER,
    name: '棱晶布雷舰',
    callsign: 'PRISM MINELAYER',
    shapeTag: '菱翼母艇',
    unlockWave: 4,
    unlockWaveLabel: '第 4 波起',
    accentColor: '#56f0fa',
    summary: '沿航路周期布设倒计时脉冲菱雷，超时或靠近即触发 [爆破] 并向四周迸射 {6 向} 光弹封锁走位。',
    counterTip: '绕开倒计时雷区并优先集火击毁母艇，布雷舰陨落会提前安全清雷并触发空间涟漪。',
  },
  {
    kind: ENEMY_SPIRAL_CROSS,
    name: '涡轮星梭',
    callsign: 'SPIRAL CROSS',
    shapeTag: '四翼星轮',
    unlockWave: 5,
    unlockWaveLabel: '第 5 波起',
    accentColor: '#ff9e3e',
    summary: '持续旋转并沿四翼方向周期喷射交叉螺旋光弹，多只同场时会迅速封锁中场空间。',
    counterTip: '沿弹幕旋转方向外绕拉扯，并借助 [导弹] / [电弧] 等自动索敌火力尽快清理。',
  },
  {
    kind: ENEMY_PHASE_BLINKER,
    name: '相移跃迁体',
    callsign: 'PHASE BLINKER',
    shapeTag: '双环折跃体',
    unlockWave: 5,
    unlockWaveLabel: '第 5 波起',
    accentColor: '#e06cff',
    summary: '先放出折跃警示线锁定落点，随后瞬移切入玩家侧翼并齐射三连高速短狙光弹。',
    counterTip: '紧盯折跃警示线方向提前错位侧移，利用 [冲刺] 或 [时停] 避开三连短狙扇面后立刻反打。',
  },
  {
    kind: ENEMY_TWIN_ORBIT,
    name: '双星连体',
    callsign: 'TWIN ORBIT',
    shapeTag: '双星连体',
    unlockWave: 6,
    unlockWaveLabel: '第 6 波起',
    accentColor: '#ff58d2',
    summary: '成对生成并互绕公转，两体间拉出持续高伤炽红 [激光] [连线]，横扫路径压缩走位。',
    counterTip: '切勿强行穿越中间 [连线]；只需集中火力击破任意一只，即可永久切断双星激光。',
  },
  {
    kind: ENEMY_GRAV_ANCHOR,
    name: '引力锚核',
    callsign: 'GRAV ANCHOR',
    shapeTag: '十二棱重力柱',
    unlockWave: 6,
    unlockWaveLabel: '第 6 波起',
    accentColor: '#ffd248',
    summary: '展开半径 {5.4} 的金色 [引力] 环持续牵引战舰，并令重力圈内友军移速提升 {+22%}。',
    counterTip: '切忌在重力圈内久留；用 [破甲] 或远程火力速拆锚核，击破后会引爆反向斥力波推开周围敌潮。',
  },
  {
    kind: ENEMY_OCTO_HIVE,
    name: '裂巢八面',
    callsign: 'OCTO HIVE',
    shapeTag: '八棱母巢',
    unlockWave: 7,
    unlockWaveLabel: '第 7 波起',
    accentColor: '#4ef5a4',
    summary: '高血量八边形母巢，在视野内每隔 {4.2 ~ 5.6 秒} 孵化 {2~3 只} 高速微型追踪碎屑。',
    counterTip: '拖延越久压力越重，见到母巢立即倾泻 [破甲]、[重炮] 或 [激光] 第一时间拆毁。',
  },
  {
    kind: ENEMY_NOVA_BEACON,
    name: '超新星信标',
    callsign: 'NOVA BEACON',
    shapeTag: '四芒聚能塔',
    unlockWave: 7,
    unlockWaveLabel: '第 7 波起',
    accentColor: '#ffa848',
    summary: '远程定锚并展开聚能环蓄力，蓄满后向全图放射 {8 向} 旋转高能光波压制战场。',
    counterTip: '趁其蓄力期优先集火击破，不仅可打断全图光波，还能掉落 {3 倍} 高额 [经验] 结晶！',
  },
];

export const CODEX_ENEMY_BY_KIND: Readonly<Record<number, CodexEnemyEntry>> = Object.fromEntries(
  CODEX_ENEMIES.map((e) => [e.kind, e]),
);

const BOSS_TACTICS: Record<string, { readonly summary: string; readonly counterTip: string }> = {
  boss_w3_prism: {
    summary: '半血转阶段提速；循环释放 {10 发} 螺旋折射光弹、双发高速狙击弹，并召唤 {8 只} 掠袭锋刃 [冲锋] 阵列。',
    counterTip: '绕大圈规避扇面折射弹与锋刃红线，利用 [贯穿] 或 [电弧] 在清小怪的同时持续压低本体血量。',
  },
  twin_seraph: {
    summary: '双菱同步镜像齐射 {10 发} 光弹与 {2 道} 预警 [激光]，并召唤 {2 组} 带伤害 [连线] 的双星连体护卫夹击。',
    counterTip: '优先拆掉护卫中的单侧双星切断 [连线]，预警激光亮起时垂直侧移并保留 [冲刺] 过弹墙。',
  },
  boss_w6_bulwark: {
    summary: '{66% / 33%} 两度转阶段，携带 {6 层} 旋转 [护盾]；释放 {2 道} 交错预警 [激光] 与重甲壁垒方阵。',
    counterTip: '携带 [破甲] 或 [贯穿] 迅速剥离护盾层，趁激光扫描后的空窗绕开重甲盾弧集火核心。',
  },
  gear_emperor: {
    summary: '八翼巨锯高速自转，喷射密集 {14 发} 旋锯弹涡与 {2 道} [激光]，并向四周抛射 {6 只} 锯齿爆楔 [冲锋]。',
    counterTip: '切忌与召唤出的锯齿爆楔近身换血，远距清理爆楔避开死亡 [爆破] 环再贴近输出本体。',
  },
  boss_w9_fission: {
    summary: '具备 {8 层} [护盾] 与三段阶段节奏；发射 {3 道} 交叉预警 [激光]、{4 连} 狙击弹并召唤 {6 只} 裂变母晶 [分裂]。',
    counterTip: '务必配齐 [旋刃] / [冰环] / [电弧] 等清杂手段，防止裂变碎屑淹没走位走廊。',
  },
  prism_serpent: {
    summary: '九节游弋高机动龙躯，持续扭动突进；释放 {3 道} [激光]、{14 发} 螺旋弹幕并部署 {5 只} 涡轮星梭压场。',
    counterTip: '不要被高速蛇躯逼入竞技场边缘，借助 [减速] / [时停] 压制其游弋速度并优先清除星梭。',
  },
  boss_w12_singularity: {
    summary: '{75% / 50% / 25%} 三次破盾提速，拥有 {10 层} [护盾]；施放 {4 道} 预警 [激光] 与引力脉动环护卫潮。',
    counterTip: '借击破引力脉动环触发的友伤 [爆破] 削弱周边敌群，保留 [过载] 在破盾阶段打满爆发。',
  },
  void_tesseract: {
    summary: '双重嵌套四维方阵，发射 {4 道} 十字高能 [激光] 与 {16 发} 密集弹幕，并同时部署圣盾五棱与 [隐身] 隐翼幽楔。',
    counterTip: '第一时间打断圣盾五棱的 [护盾] [连线]，同时留意近身幽楔显形突袭，利用大范围 [爆破] 清场。',
  },
  boss_w15_abyss: {
    summary: '终焉帝核拥有 {12 层} [护盾] 与四阶段全频狂潮，连发 {6 道} 圣渊预警 [激光]、{18 发} 光弹与混合精英大阵。',
    counterTip: '高阶 [融合] 构筑与满充 [过载] 是破局关键；紧盯激光预警缝隙，利用 [冲刺] 无敌帧穿弹反打。',
  },
  cryo_sovereign: {
    summary: '六芒雪花晶皇拥有 {6 层} [护盾] 与三段阶段；施放 {3 道} 旋转寒霜 [激光] 与双层交错晶碎环齐射，并召唤圣盾五棱与重甲壁垒护域。',
    counterTip: '优先打断圣盾五棱 [连线] 并借 [破甲] 压低护盾层，沿六芒弹隙外绕躲避交错寒霜射线。',
  },
  photon_valkyrie: {
    summary: '高机动翼矛巨舰具备 {8 层} [护盾]；频繁拉出纵横光矛 [激光] 走廊进行侧翼突袭，同步倾泻 {5 连} 狙击弹并召唤 {5 只} 相移跃迁体夹击。',
    counterTip: '紧盯侧翼光矛预警线垂直闪避，并用 [减速] / [时停] 或自动索敌 [导弹] 压制其高速机动与跃迁护卫。',
  },
  omega_throne: {
    summary: '嵌套十二环神座拥有 {12 层} [护盾] 与四阶段；展开 {6 道} 光牢 [激光] 与反向双旋 [引力] 弹幕，同时部署引力锚核、超新星信标与棱晶布雷舰联合作战。',
    counterTip: '第一时间速拆引力锚核与蓄力中的超新星信标以免走位被锁死，保留 [冲刺] 与 [过载] 趁破盾窗口猛攻。',
  },
};

function buildBossEntry(def: BossDef): CodexBossEntry {
  const tactic = BOSS_TACTICS[def.id] ?? {
    summary: def.subtitle,
    counterTip: '留意预警 [激光] 与阶段破盾节点，保持大范围机动持续消耗。',
  };
  return {
    id: def.id,
    name: def.shortName,
    fullTitle: def.title,
    subtitle: def.subtitle,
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
 * All 12 distinct Multi-Shape Bosses derived directly from `ALL_BOSS_TEMPLATES`,
 * ordered cleanly by campaign appearance wave (3 → 6 → 9 → 12 → 15).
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
 * All base/support/special upgrades + infinite overclocks derived directly from `UPGRADE_DEFS`.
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
 * All 8 dual-skill fusion evolutions derived directly from `FUSION_UPGRADE_DEFS`.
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

export const CODEX_TOTAL_ENTRIES =
  CODEX_ENEMIES.length + CODEX_BOSSES.length + CODEX_UPGRADES.length + CODEX_FUSIONS.length;
