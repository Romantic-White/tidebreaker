import { SoundSynth } from '../audio/synth.ts';
import {
  ALL_BOSS_TEMPLATES,
  BossDef,
  getWaveConfig,
  WaveConfig,
} from '../config/bosses.ts';
import {
  ChallengeId,
  ChallengeModifiers,
  computeChallengeModifiers,
  getHullDef,
  getWeaponModDef,
  HullId,
  InterceptorHullDef,
  pickWaveAnomaly,
  WaveAnomalyDef,
  WeaponModDef,
  WeaponModId,
} from '../config/challenges.ts';
import {
  EncounterId,
  getEncounterDef,
  getSectorChapterForWave,
  getSectorChapterIndex,
  getSectorRouteNodeDef,
  rollEncounter,
  rollSectorRouteChoices,
  SectorRouteEffectSpec,
  SectorRouteNodeId,
} from '../config/encounters.ts';
import {
  ACTIVE_DAMAGE_SOURCE_COUNT,
  computeRunTitle,
  computeWeaponEvolutionAggregate,
  createDamageSourceBuffer,
  createEmptyWeaponEvolutionAggregate,
  DAMAGE_SOURCE_META,
  DMG_SRC_BLADES,
  DMG_SRC_CONTAGION,
  DMG_SRC_FUSION_GENERIC,
  DMG_SRC_HULL_OVERDRIVE,
  DMG_SRC_POLARITY_COUNTER,
  DMG_SRC_PRIMARY,
  DMG_SRC_REFRACT_PILLAR,
  DMG_SRC_RELIC_EFFECT,
  DMG_SRC_TACTICAL_PULSE,
  DMG_SRC_WEAPON_EVO,
  getDamageSourceIndex,
  getHullOverdriveSpec,
  getTacticalContractDef,
  getWeaponEvolutionDef,
  MAX_DAMAGE_SOURCES,
  rollTacticalContract,
  rollWeaponEvolutionChoices,
  RunTitleBadge,
  TacticalContractId,
  TacticalContractMetric,
  WEAPON_EVOLUTION_LEVELS,
  WeaponEvolutionAggregate,
  WeaponEvolutionId,
} from '../config/evolutions.ts';
import {
  computeMetaBonusesFromLevels,
  createDefaultMetaLevels,
  MetaBonuses,
} from '../config/metaUpgrades.ts';
import {
  buildDailyConfig,
  GameModeDef,
  GameModeId,
  getDailyDateKey,
  getGameModeDef,
  SeededRng,
} from '../config/modes.ts';
import {
  ALL_SYNERGY_IDS,
  computeCurseAggregate,
  computeRelicAggregate,
  computeSynergyBonuses,
  createEmptyCurseAggregate,
  createEmptyRelicAggregate,
  createEmptySynergyBonuses,
  CurseAggregateEffects,
  CurseId,
  FORGE_ACTION_MAP,
  ForgeActionId,
  getCurseDef,
  getForgeActionPrice,
  getRelicDef,
  getShopItemPrice,
  isCurseId,
  isRelicId,
  RelicAggregateEffects,
  RelicId,
  SHOP_ITEM_MAP,
  ShopItemId,
  SYNERGY_MAP,
  SynergyAggregateBonuses,
  SynergyId,
  SynergyPointsMap,
  SynergyTierLevel,
} from '../config/relics.ts';
import { ThemePalette } from '../config/themes.ts';
import {
  createInitialBuildLevels,
  ExtendedBuildLevels,
  getFusionHintForCandidate,
  isFusionUnlocked,
  resetBuildLevels,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  UpgradeId,
} from '../config/upgrades.ts';
import {
  computeHullMasteryBonuses,
  HullMasteryBonuses,
} from '../storage/mastery.ts';
import { calcRunShardsReward } from '../storage/meta.ts';
import { DEFAULT_VISUAL_SETTINGS } from '../storage/visualSettings.ts';
import {
  BannerVariant,
  BossHudState,
  HudActiveUpgrade,
  HudAnomalyState,
  HudCombatStats,
  HudSnapshot,
} from '../ui/hud.ts';
import {
  ArenaFeaturePool,
  FEATURE_BEACON,
  FEATURE_DROP_POD,
  FEATURE_REFRACT_PILLAR,
  FEATURE_SLIPSTREAM,
  FEATURE_VOID_RIFT,
} from './arenaFeatures.ts';
import {
  ArenaFeatureHost,
  awardDustNumber,
  buildShopOffers,
  createEmptyExtendedHudState,
  createEmptyRunAchievementDelta,
  ExtendedHudState,
  getArenaFeatureCap,
  handleEnemyBulletsVsPillars,
  handlePlayerBulletVsFeatures,
  pickRandomUnownedRelic,
  rollRelicChoices,
  rollShopCurseOffer,
  RunAchievementDelta,
  ShopActionResult,
  ShopOfferState,
  spawnDropPodFeature,
  spawnSafeArenaFeature,
  spawnWaveArenaFeatures,
  StartRunOptions,
  updateArenaFeatures,
} from './combatExtensions.ts';
import {
  DamageNumberPool,
  DMG_NUM_CRIT,
  DMG_NUM_EXECUTE,
  DMG_NUM_GRAZE,
  DMG_NUM_HEAL,
  DMG_NUM_NORMAL,
  DMG_NUM_PERFECT_DASH,
  DMG_NUM_SHIELD_BREAK,
  DMG_NUM_STAGGER,
} from './damageNumbers.ts';
import {
  calcPulseFriendlyBlastDamage,
  calcSniperBoltDamage,
  computeSniperOrbitAngle,
  ENEMY_BEHAVIOR_CONFIG,
  ENEMY_BULLET_BOSS_LANCE,
  ENEMY_BULLET_BOSS_ORB,
  ENEMY_BULLET_SNIPER,
  EnemyBulletAbsorbCallback,
  EnemyBulletHitCallback,
  EnemyBulletPool,
  EnemyTelegraphPool,
  isFrontShieldBlocking,
  TELEGRAPH_BOSS_BEAM,
  TELEGRAPH_DART_DASH,
  TELEGRAPH_SNIPER_AIM,
} from './enemyProjectiles.ts';
import {
  BULLET_FLAG_CRIT,
  BULLET_FLAG_HOMING,
  BULLET_FLAG_REFRACTED,
  BULLET_FLAG_RETURNING,
  BULLET_NEEDLE,
  BULLET_PIERCE,
  BulletPool,
  ELITE_AFFIX_BOUNTY,
  ELITE_AFFIX_FORTIFIED,
  ELITE_AFFIX_FRENZY,
  ELITE_AFFIX_NONE,
  ELITE_AFFIX_SPLITTER,
  ENEMY_AEGIS_PENTAGON,
  ENEMY_CORE,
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
  EnemyPool,
  EnemyTetherPool,
  FLAG_AEGIS_SHIELDED,
  FLAG_INFECTED,
  MAX_ENEMIES,
  PARTICLE_DEBRIS,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  ParticlePool,
  PickupPool,
  POLARITY_ASTRAL,
  POLARITY_NONE,
  POLARITY_SOLAR,
  PrismMinePool,
  ShockwavePool,
  TETHER_AEGIS,
  TETHER_TWIN,
  TrailPool,
  WEAPON_BLADE_WAVE,
  WEAPON_BOOMERANG,
  WEAPON_CANNON,
  WEAPON_COUNTER_LANCE,
  WEAPON_NEEDLE,
  WEAPON_REFRACT_BEAM,
  WEAPON_SCATTER,
} from './pools.ts';
import { GRID_MASK, GRID_SHIFT, SpatialHashGrid } from './spatialHash.ts';
import {
  VfxBladePositionsView,
  VfxDamageSource,
  VfxSystemManager,
} from './vfxSystems.ts';

export type {
  EncounterId,
  ExtendedHudState,
  RunAchievementDelta,
  RunTitleBadge,
  SectorRouteNodeId,
  ShopActionResult,
  ShopOfferState,
  StartRunOptions,
  TacticalContractId,
  WeaponEvolutionId,
};

export interface ActiveContractState {
  id: TacticalContractId;
  title: string;
  target: number;
  progress: number;
  timer: number;
  maxTimer: number;
  rewardLabel: string;
  completedFlash: number;
}

export interface DpsBreakdownItem {
  id: string;
  name: string;
  damage: number;
  kills: number;
  pct: number;
  color: string;
}

export type ContextualTipId =
  | 'beacon'
  | 'pillar'
  | 'rift'
  | 'slipstream'
  | 'dropPod'
  | 'polarityBullet'
  | 'dustEconomy'
  | 'evolutionSoon';

const TIP_BIT_BEACON = 1 << 0;
const TIP_BIT_PILLAR = 1 << 1;
const TIP_BIT_RIFT = 1 << 2;
const TIP_BIT_SLIPSTREAM = 1 << 3;
const TIP_BIT_DROP_POD = 1 << 4;
const TIP_BIT_POLARITY_BULLET = 1 << 5;
const TIP_BIT_DUST_ECONOMY = 1 << 6;
const TIP_BIT_EVOLUTION_SOON = 1 << 7;
const TIP_ALL_MASK = 0xff;

export const ARENA_RADIUS = 2150;
export const PLAYER_RADIUS = 18;

export type GameMode =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'relicPick'
  | 'shop'
  | 'routePick'
  | 'encounter'
  | 'evolutionPick'
  | 'paused'
  | 'gameover'
  | 'victory';
export type BuildLevels = ExtendedBuildLevels;

export interface InputState {
  moveX: number;
  moveY: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  useMouseAim: boolean;
  autoAim: boolean;
  dashPressed: boolean;
  overdrivePressed: boolean;
  primaryActionPressed?: boolean;
  polarityShiftPressed?: boolean;
  mouseDown?: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashDirX: number;
  dashDirY: number;
  fireTimer: number;
  bladeAngle: number;
  trailTimer: number;
  hitFlash: number;
}

const TWO_PI = Math.PI * 2;
const MAX_DETONATIONS_PER_FRAME = 140;
const MAX_SPLITS_PER_FRAME = 48;
const MAX_PULSE_DEATHS_PER_FRAME = 32;
const MAX_RIFT_SPAWN_QUEUE = 16;
const CHAIN_MILESTONES = [50, 150, 300, 600] as const;

// Module-level zero-GC color constants (vivid saturated hues, avoiding washed-out [1,1,1] white)
const COL_SHIELD_CYAN: readonly [number, number, number, number] = [0.22, 0.88, 1.0, 1.0];
const COL_SNIPER_VIOLET: readonly [number, number, number, number] = [0.88, 0.42, 1.0, 1.0];
const COL_AEGIS_CYAN: readonly [number, number, number, number] = [0.22, 0.9, 1.0, 1.0];
const COL_HIVE_GREEN: readonly [number, number, number, number] = [0.18, 0.94, 0.62, 1.0];
const COL_GOLD_SPARK: readonly [number, number, number, number] = [1.0, 0.78, 0.22, 1.0];
const COL_REAPER_RED: readonly [number, number, number, number] = [1.0, 0.2, 0.42, 1.0];
const COL_CHRONO_VIOLET: readonly [number, number, number, number] = [0.44, 0.62, 1.0, 1.0];
const COL_POLARITY_SOLAR: readonly [number, number, number, number] = [1.0, 0.62, 0.14, 1.0];
const COL_POLARITY_SOLAR_ALT: readonly [number, number, number, number] = [1.0, 0.28, 0.16, 1.0];
const COL_POLARITY_ASTRAL: readonly [number, number, number, number] = [0.16, 0.88, 1.0, 1.0];
const COL_POLARITY_ASTRAL_ALT: readonly [number, number, number, number] = [0.38, 0.54, 1.0, 1.0];
const COL_EVO_MAGENTA: readonly [number, number, number, number] = [0.96, 0.24, 0.86, 1.0];
const COL_EMERALD_SWARM: readonly [number, number, number, number] = [0.14, 0.94, 0.64, 1.0];

// Upper 4 unused bits of BulletPool.flags (swapped automatically by BulletPool.swapRemove — zero GC!)
const BULLET_FLAG_EVO_CHILD = 16;
const BULLET_FLAG_OVERDRIVE_RAY = 32;
const BULLET_RICOCHET_SHIFT = 6;
const BULLET_RICOCHET_MASK = 0xc0;

// Precomputed zero-GC map from VfxDamageSource -> DAMAGE_SOURCE_META slot index (0..63)
const VFX_SOURCE_INDEX: Readonly<Record<VfxDamageSource, number>> = {
  chainLightning: getDamageSourceIndex('chainLightning'),
  orbitalLaser: getDamageSourceIndex('orbitalLaser'),
  singularity: getDamageSourceIndex('singularity'),
  homingMissile: getDamageSourceIndex('homingMissiles'),
  frostNova: getDamageSourceIndex('frostNova'),
  plasmaWake: getDamageSourceIndex('plasmaWake'),
  wingmanDrone: getDamageSourceIndex('wingmanDrones'),
  supernovaSlash: getDamageSourceIndex('supernovaSlash'),
  critStarburst: getDamageSourceIndex('critStarburst'),
  splitPrism: getDamageSourceIndex('splitPrism'),
  prismBoomerang: getDamageSourceIndex('prismBoomerang'),
  prismMortar: getDamageSourceIndex('prismMortar'),
  mirrorTurret: getDamageSourceIndex('mirrorTurret'),
  chronoNova: getDamageSourceIndex('chronoNova'),
  prismMeteor: getDamageSourceIndex('prismMeteor'),
  resonanceRing: getDamageSourceIndex('resonanceRing'),
  spectrumCannon: getDamageSourceIndex('spectrumCannon'),
  auroraRibbon: getDamageSourceIndex('auroraRibbon'),
  railSpike: getDamageSourceIndex('railSpike'),
  gravityWell: getDamageSourceIndex('gravityWell'),
  solarFlare: getDamageSourceIndex('solarFlare'),
  phaseTurret: getDamageSourceIndex('phaseTurret'),
  voidScythe: getDamageSourceIndex('voidScythe'),
  aegisPulse: getDamageSourceIndex('aegisPulse'),
  fusionPermafrostStorm: getDamageSourceIndex('fusionPermafrostStorm'),
  fusionStellarCollapse: getDamageSourceIndex('fusionStellarCollapse'),
  fusionSwarmPrismBurst: getDamageSourceIndex('fusionSwarmPrismBurst'),
  fusionSolarBladeTide: getDamageSourceIndex('fusionSolarBladeTide'),
  fusionStarRingArray: getDamageSourceIndex('fusionStarRingArray'),
  fusionAnnihilationStar: getDamageSourceIndex('fusionAnnihilationStar'),
  fusionKaleidoBlades: getDamageSourceIndex('fusionKaleidoBlades'),
  fusionChronoJudgement: getDamageSourceIndex('fusionChronoJudgement'),
  fusionMeteorStorm: getDamageSourceIndex('fusionMeteorStorm'),
  fusionHarmonicTide: getDamageSourceIndex('fusionHarmonicTide'),
  fusionSevenRaySever: getDamageSourceIndex('fusionSevenRaySever'),
  fusionAuroraCascade: getDamageSourceIndex('fusionAuroraCascade'),
  fusionRailStorm: getDamageSourceIndex('fusionRailStorm'),
  fusionCryoSingularity: getDamageSourceIndex('fusionCryoSingularity'),
  fusionSolarReaper: getDamageSourceIndex('fusionSolarReaper'),
  fusionAegisCitadel: getDamageSourceIndex('fusionAegisCitadel'),
  weaponEvolution: DMG_SRC_WEAPON_EVO,
  hullOverdrive: DMG_SRC_HULL_OVERDRIVE,
  tacticalPulse: DMG_SRC_TACTICAL_PULSE,
  primary: DMG_SRC_PRIMARY,
  fusion: DMG_SRC_FUSION_GENERIC,
};

const DEFAULT_META_BONUSES: MetaBonuses = computeMetaBonusesFromLevels(createDefaultMetaLevels());

// Ordered upgrade list for bottom HUD badge strip (fusions, infinite overclocks & active skills displayed first)
const ORDERED_HUD_UPGRADES = [
  ...UPGRADE_DEFS.filter((u) => u.track === 'fusion'),
  ...UPGRADE_DEFS.filter((u) => u.track === 'infinite'),
  ...UPGRADE_DEFS.filter((u) => u.track === 'vfx'),
  ...UPGRADE_DEFS.filter((u) => u.track === 'core'),
  ...UPGRADE_DEFS.filter((u) => u.track === 'support'),
];

interface MutableVfxContext {
  player: PlayerState;
  enemies: EnemyPool;
  grid: SpatialHashGrid;
  particles: ParticlePool;
  shockwaves: ShockwavePool;
  bullets: BulletPool;
  build: ExtendedBuildLevels;
  damageMult: number;
  primaryDamage: number;
  critChance: number;
  critMult: number;
  vfxAmp: number;
  damageEnemy: (
    enemyIdx: number,
    damage: number,
    isCrit: boolean,
    source: VfxDamageSource,
  ) => void;
  infectEnemy: (enemyIdx: number, gen: number) => void;
  enemyBullets: EnemyBulletPool;
  blades: VfxBladePositionsView;
  audio: SoundSynth;
  onChroma: (amount: number) => void;
  onSpaceRipple: (
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength: number,
    hue: number,
  ) => void;
  theme: ThemePalette;
  simTime: number;
  overdriveActive: boolean;
  isDemo: boolean;
  arcChainBonus: number;
  pullRadiusMult: number;
  relicCryoShatter: number;
  relicArcCrit: boolean;
  relicDoubleEchoChance: number;
  relicFusionDmgMult: number;
  relicFusionCdMult: number;
  relicGravityEatBullets: boolean;
  synergyFrostTier: number;
  synergyLightningTier: number;
  synergyBeamTier: number;
  synergyBlastTier: number;
  synergyBladeTier: number;
  synergyBarrageTier: number;
  synergySurvivalTier: number;
  extraDroneCount: number;
  droneDamageMult: number;
  skillRadiusMult: number;
  visibleTargetRange: number;
  forceArcCrit: boolean;
  onAegisShieldGain: (amount: number) => void;
  onOverdriveEnergyGain: (amount: number) => void;
  damageBySource: Float64Array;
  killsBySource: Uint32Array;
}

interface MutableHudActiveUpgrade {
  id: UpgradeId;
  name: string;
  level: number;
  color: string;
}

interface MutableHudStats {
  damage: number;
  fireRate: number;
  critPct: number;
  speed: number;
}

interface MutableBossHudState {
  id: string;
  title: string;
  hp: number;
  maxHp: number;
  shieldSegments: number;
  maxShieldSegments: number;
  accentColor: string;
  phaseThresholds: readonly number[];
}

interface MutableHudAnomalyState {
  id: string;
  name: string;
  glyph: string;
  accentColor: string;
  plainSummary: string;
}

interface MutableHudSnapshot {
  wave: number;
  wavesUntilBoss: number;
  waveProgress: number;
  runTime: number;
  swarmCount: number;
  boss: BossHudState | null;
  hp: number;
  maxHp: number;
  hpRegen: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  shards: number;
  overdriveCharge: number;
  overdriveActive: boolean;
  overdriveTimer: number;
  dashReady: boolean;
  dashPct: number;
  dashCooldownSec: number;
  chainCount: number;
  chainMultiplier: number;
  chainPct: number;
  stats: HudCombatStats;
  activeUpgrades: readonly HudActiveUpgrade[];
  anomaly: HudAnomalyState | null;
}

function isMetaBonusesArg(value: unknown): value is MetaBonuses {
  return typeof value === 'object' && value !== null && 'maxHpBonus' in value;
}

export class GameSimulation {
  mode: GameMode = 'title';
  endless = false;
  simTime = 0;
  runTime = 0;
  hitStopTimer = 0;

  // ==================== Strict Shared Contract (Read by WebGL/Canvas2D Renderers & Wave 2B UI) ====================
  readonly arenaFeatures = new ArenaFeaturePool();
  readonly damageNumbers = new DamageNumberPool();
  bossIntroTimer = 0;
  bossIntroMax = 1.2;
  bossIntroX = 0;
  bossIntroY = 0;
  bossDeathTimer = 0;
  bossDeathX = 0;
  bossDeathY = 0;
  phaseShieldLayers = 0;
  phaseShieldMax = 0;
  grazeFlashTimer = 0;
  grazeCount = 0;
  grazeStreak = 0;
  tacticalPulseCooldown = 0;
  tacticalPulseMaxCooldown = 5.5;
  musicBeatPhase = 0;

  activeMode: GameModeId = 'campaign';
  activeWeaponMod: WeaponModId = 'calibrated';
  dailyDateKey: string | null = null;
  aetherDust = 0;
  ownedRelics: RelicId[] = [];
  activeCurses: CurseId[] = [];
  rerollsLeft = 0;
  banishesLeft = 0;
  skippedDraftCount = 0;
  rerolledThisWave = 0;

  readonly relicAgg: RelicAggregateEffects = createEmptyRelicAggregate();
  readonly curseAgg: CurseAggregateEffects = createEmptyCurseAggregate();
  readonly synergyBonuses: SynergyAggregateBonuses = createEmptySynergyBonuses();
  readonly synergyPoints: SynergyPointsMap = this.synergyBonuses.points;

  pendingRelicChoices: RelicId[] = [];
  shopOffers: ShopOfferState[] = [];
  shopRelicOffers: Array<{ relicId: RelicId; price: number; sold: boolean }> = [];
  shopPurchaseCounts: Record<string, number> = {};
  forgeUseCounts: Record<string, number> = {};
  shopPendingCurseOffer: CurseId | null = null;

  runBeaconsCaptured = 0;
  runRiftsDestroyed = 0;
  runElitesKilled = 0;
  runFusionsUnlocked = 0;
  runBossNoHitStreak = 0;
  runTookDamageThisBoss = false;
  runDropPodsOpened = 0;
  runSlipstreamsPassed = 0;
  runEncountersCompleted = 0;
  runShopRelicsBought = 0;
  runOverdriveActivations = 0;

  // ==================== Phase 2 Strict Shared Contract Fields ====================
  playerPolarity: 1 | 2 = POLARITY_SOLAR;
  polarityShiftCooldown = 0;
  polarityShiftSnapCooldown = 0;
  polarityShiftFlashTimer = 0;
  polarityAbsorbCount = 0;
  polarityAbsorbStreak = 0;
  polarityResonanceCounter = 0;

  // ==================== V5 Strict Shared Contract Scalars ====================
  bossStaggerTimer = 0;
  perfectDashFlashTimer = 0;
  muzzleFlashTimer = 0;
  ownedEvolutions: WeaponEvolutionId[] = [];
  pendingEvolutionChoices: WeaponEvolutionId[] = [];
  hullMasteryLevel = 1;
  activeChapterIndex = 0;
  activeRouteNodeId: SectorRouteNodeId | null = null;
  pendingRouteChoices: SectorRouteNodeId[] = [];
  pendingEncounterId: EncounterId | null = null;
  autoCruiseRoutes = false;
  activeContract: ActiveContractState | null = null;
  readonly damageBySource: Float64Array = createDamageSourceBuffer();
  readonly killsBySource: Uint32Array = new Uint32Array(MAX_DAMAGE_SOURCES);
  totalRunDamage = 0;

  // Camera & Trauma Shake
  camX = 0;
  camY = 0;
  shakeTrauma = 0;
  screenShakeScale = DEFAULT_VISUAL_SETTINGS.screenShake;
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  viewHalfW = 640;
  viewHalfH = 360;
  private spawnTmpX = 0;
  private spawnTmpY = 0;
  private lastNearWarpCueAt = -10;

  // Progression & Wave/Boss Cadence
  runSeed = 1;
  level = 1;
  xp = 0;
  xpToNext = 140;
  kills = 0;
  pendingLevelUps = 0;
  pendingEvolutionPicks = 0;
  autoOpenLevelUp = false;
  wave = 1;
  waveElapsed = 0;
  waveKills = 0;
  phaseIndex = 0;
  bossesDefeated = 0;
  coresDestroyed = 0;
  activeCoreIndex = -1;
  activeBossDef: BossDef | null = null;
  bossShieldSegments = 0;
  private bossShieldPerSegment = 0;
  private bossPhaseIdx = 0;
  private bossAttackTimer = 3.2;
  private bossVolleyTimer = 2.6;
  private bossVolleySpin = 0;
  private pendingBossDef: BossDef | null = null;
  private bossDeathPendingResolve = false;
  private bossDeathPopTimer = 0;
  private bossSlowMoTimer = 0;
  private perfectDashCooldown = 0;
  private perfectDashWindowTimer = 0;
  private perfectDashTriggeredThisDash = false;
  private perfectDashSlowMoTimer = 0;
  private waveClearMagnetTimer = 0;
  private bladeParryLanceIcd = 0;
  private beamApexPulseIcd = 0;
  private survivalApexPulseTimer = 4.5;
  private blastApexKillAccum = 0;
  private barrageApexSalvoCounter = 0;
  private pendingPostBossRelicPicks = 0;
  private pendingPostBossShop = false;
  private pendingWaveAdvanceAfterShop = false;
  private pendingWaveAdvancePending = false;
  private pendingRoutePickAfterIntermission = false;
  private pendingWaveAdvanceAfterEncounter = false;
  private bossRushOrder: BossDef[] = [];

  // Phase 2 internal zero-GC runtime state (polarity, hull overdrive, evolutions, routes, encounters, contracts)
  private readonly evoAgg: WeaponEvolutionAggregate = createEmptyWeaponEvolutionAggregate();
  private hullMasteryBonuses: HullMasteryBonuses = computeHullMasteryBonuses(1);
  private activeRouteEffects: SectorRouteEffectSpec | null = null;
  private polarityShiftBufferTimer = 0;
  private polarityAbsorbStreakTimer = 0;
  private overdriveShotCounter = 0;
  private overdriveCoronaTimer = 0;
  private overdriveAutoPulseTimer = 0;
  private overdriveSwarmTimer = 0;
  private overdriveChronoRingTimer = 0;
  private overdriveExtendUsed = 0;
  private reaperKillSlashIcd = 0;
  // V3 Wave B: 4 new hulls, tactical squad assault & contextual tip state (zero-GC)
  private tempestArcIcd = 0;
  private overdriveTempestTimer = 0;
  private readonly tempestTargets = new Int32Array(4);
  private bastionShieldRegenTimer = 12;
  private bastionAnchorTimer = 0;
  private bastionDeployed = false;
  private overdriveBastionTimer = 0;
  private overdriveBastionDomePulseTimer = 0;
  private overdriveBastionSpin = 0;
  private novaCollapseIcd = 0;
  private novaAbsorbBhIcd = 0;
  private tacticalSquadTimer = 6.5;
  private tacticalSquadIndex = 0;
  private contextualTipsShownMask = 0;
  private contextualTipScanTimer = 0.35;
  private contextualTipCooldown = 0;
  private evoSalvoCounter = 0;
  private evoPolarityToggle = false;
  private evoVortexIcd = 0;
  private evoRampStacks = 0;
  private evoRampDecayTimer = 0;
  private triggeredEvoAt5 = false;
  private triggeredEvoAt10 = false;
  private fusionPityMisses = 0;
  private readonly seenEncounterIdsThisRun = new Set<EncounterId>();
  private encounterDamagePctBonus = 0;
  private encounterCritPctBonus = 0;
  private encounterSpeedPctBonus = 0;
  private encounterMaxHpPctBonus = 0;
  private encounterPolarityCounterBonus = 0;
  private pendingNextWaveEliteMult = 1.0;
  private activeWaveEncounterEliteMult = 1.0;
  private activeContractMetric: TacticalContractMetric | null = null;
  private lastContractId: TacticalContractId | null = null;
  private nextContractWave = 1;
  private contractDelayTimer = 4.5;
  private contractsCompletedCount = 0;
  private pendingBonusXp = 0;
  private sandboxBossCycleIdx = 0;

  // Meta Bonuses, Loadout (Hull + Weapon Mod + Challenges), Wave Anomalies & Starter Drafts
  metaBonuses: MetaBonuses = DEFAULT_META_BONUSES;
  selectedHullId: HullId = 'prism01';
  activeHullDef: InterceptorHullDef = getHullDef('prism01');
  activeWeaponModDef: WeaponModDef = getWeaponModDef('calibrated');
  activeChallengeIds: ChallengeId[] = [];
  challengeMods: ChallengeModifiers = computeChallengeModifiers([]);
  activeAnomaly: WaveAnomalyDef | null = null;
  bonusRunShards = 0;
  private runRng = new SeededRng(1);
  private treasureCrystalId = -1;
  private treasureCrystalTimer = 0;
  private orbitalDropTimer = 0;
  private gravWarpRippleTimer = 0;
  private hyperOmegaWaveTimer = 3.2;
  private walletShards = 0;
  private pendingStarterDrafts = 0;
  isStarterDraftActive = false;
  private activeDraftChoices: UpgradeId[] = [];
  private readonly banishedUpgrades = new Set<UpgradeId>();

  // Temporary Shield, Input Buffers, Action Feel & Relic Runtime Timers
  tempShield = 0;
  private dashBufferTimer = 0;
  private overdriveBufferTimer = 0;
  private tacticalPulseBufferTimer = 0;
  private grazeStreakTimer = 0;
  private grazeHealCooldown = 0;
  private shieldBreakOverdriveCooldown = 0;
  private freeOverdriveActive = false;
  private revivesLeft = 0;
  private reviveUsedThisBoss = false;
  private reviveBossComebackCount = 0;
  private slipstreamHasteTimer = 0;
  private chainMilestoneBoostTimer = 0;
  private highestChainMilestone = 0;
  private chainSkyboltAccum = 0;
  private chronoWarperTimer = 0;
  private autoAegisTimer = 0;
  private xpSpearCounter = 0;
  private primaryShotCounter = 0;
  private stationaryChargeAccum = 0;
  private stationaryChargeStacks = 0;
  private levelUpsEarned = 0;
  private shopTotalPurchases = 0;
  private manualAimActiveNow = false;
  private manualAimOnlyRun = true;
  private bgmSyncTimer = 0;
  private lastMuffledState = false;
  private lastMusicState: 'title' | 'combat' | 'boss' | 'silent' = 'silent';

  // Auto-aim lock-on telemetry (zero GC)
  autoTargetActive = false;
  autoTargetX = 0;
  autoTargetY = 0;
  autoTargetRadius = 18;
  private autoTargetId = -1;

  // Chain & Overdrive
  chainCount = 0;
  maxChain = 0;
  chainTimer = 0;
  chainMaxTimer = 3.2;
  overdriveCharge = 0; // 0..100
  overdriveActive = false;
  overdriveTimer = 0;
  overdriveDuration = 10;
  private overdriveCooldownTimer = 0;

  // Cached WaveConfig (zero GC hot-path lookup)
  private cachedWaveCfg: WaveConfig = getWaveConfig(1, 1);
  private cachedWaveNum = 1;
  private cachedWaveSeed = 1;

  // Spawning & build accumulators
  private spawnAccum = 0;
  private wallTimer = 3.0;
  private vampKillAccum = 0;
  private vampHealCooldown = 0;
  private demoDashTimer = 3.2;
  private demoAimAngle = 0;
  private encounteredKindsMask = 0;
  private lastChainRippleAt = -10;
  private pendingBossAttack = false;
  private pendingBossAttackX = 0;
  private pendingBossAttackY = 0;
  private pendingBossVolley = false;
  private pendingBossVolleyX = 0;
  private pendingBossVolleyY = 0;
  private pendingBossVolleyId = -1;

  // Event callbacks for UI, Codex Discovery & HDR Post-FX
  onLevelUpChoices: ((choices: UpgradeId[], isStarterDraft?: boolean) => void) | null = null;
  onLevelUpBanked: ((pendingLevelUps: number, pendingEvolutions: number, newLevel: number) => void) | null = null;
  onRunEnded: ((won: boolean) => void) | null = null;
  onBanner: ((title: string, subtitle: string, variant?: BannerVariant) => void) | null = null;
  onDistortion: ((x: number, y: number, radius: number, strength: number) => void) | null = null;
  onSpaceRipple:
    | ((worldX: number, worldY: number, maxRadius: number, strength: number, hue: number) => void)
    | null = null;
  onChroma: ((amount: number) => void) | null = null;
  onEnemyEncounter: ((kind: number) => void) | null = null;
  onEnemyKill: ((kind: number) => void) | null = null;
  onBossEncounter: ((bossId: string) => void) | null = null;
  onBossKill: ((bossId: string) => void) | null = null;
  onAnomalyStart: ((anomaly: WaveAnomalyDef) => void) | null = null;
  onTreasureCrystalBroken: ((bonusShards: number) => void) | null = null;
  // Extended Wave 2B Callbacks
  onRelicChoices: ((choices: RelicId[]) => void) | null = null;
  onRelicAcquired: ((relicId: RelicId) => void) | null = null;
  onShopOpened: ((offers: ShopOfferState[], curseOffer: CurseId | null) => void) | null = null;
  onCurseAccepted: ((curseId: CurseId) => void) | null = null;
  onSynergyTierUp: ((synergyId: SynergyId, tier: SynergyTierLevel) => void) | null = null;
  onDraftRerolled: ((choices: UpgradeId[]) => void) | null = null;
  // Phase 2 Shared Callbacks
  onRouteChoices: ((nextWave: number, choices: readonly SectorRouteNodeId[]) => void) | null = null;
  onEncounterTriggered: ((encounterId: EncounterId) => void) | null = null;
  onEvolutionChoices: ((choices: readonly WeaponEvolutionId[]) => void) | null = null;
  onContractCompleted: ((contractId: TacticalContractId, rewardText: string) => void) | null = null;
  onPolarityChanged: ((polarity: 1 | 2) => void) | null = null;
  onContextualTip: ((tipId: ContextualTipId, headline: string, actionHint: string) => void) | null = null;

  readonly player: PlayerState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: 120,
    maxHp: 120,
    invulnTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 2.2,
    dashDirX: 1,
    dashDirY: 0,
    fireTimer: 0,
    bladeAngle: 0,
    trailTimer: 0,
    hitFlash: 0,
  };

  readonly build: ExtendedBuildLevels = createInitialBuildLevels();

  // Fixed-capacity pools, spatial hash & zero-GC VFX / Enemy Projectile managers
  readonly grid = new SpatialHashGrid(MAX_ENEMIES);
  readonly enemies = new EnemyPool();
  readonly bullets = new BulletPool();
  readonly particles = new ParticlePool();
  readonly shockwaves = new ShockwavePool();
  readonly pickups = new PickupPool();
  readonly trails = new TrailPool();
  readonly vfx = new VfxSystemManager();
  readonly enemyTelegraphs = new EnemyTelegraphPool();
  readonly enemyBullets = new EnemyBulletPool();
  readonly enemyTethers = new EnemyTetherPool();
  readonly prismMines = new PrismMinePool();

  // Articulated 9-segment trailing spine for Prism Serpent Boss (zero-GC)
  readonly bossSerpentX = new Float32Array(9);
  readonly bossSerpentY = new Float32Array(9);
  bossSerpentCount = 0;

  private readonly onEnemyBulletHit: EnemyBulletHitCallback;
  private readonly onPolarityAbsorbBound: EnemyBulletAbsorbCallback;
  private readonly onTelegraphBeamFireBound: (idx: number) => void;
  private readonly arenaFeatureHost: ArenaFeatureHost;

  // Pre-allocated scratch buffers (zero GC)
  private readonly detonateQueue = new Int32Array(MAX_DETONATIONS_PER_FRAME);
  private readonly splitQueueX = new Float32Array(MAX_SPLITS_PER_FRAME);
  private readonly splitQueueY = new Float32Array(MAX_SPLITS_PER_FRAME);
  private splitQueueCount = 0;
  private readonly hatchQueueX = new Float32Array(32);
  private readonly hatchQueueY = new Float32Array(32);
  private hatchQueueCount = 0;
  private readonly sawDeathX = new Float32Array(32);
  private readonly sawDeathY = new Float32Array(32);
  private sawDeathCount = 0;
  private readonly gravDeathX = new Float32Array(32);
  private readonly gravDeathY = new Float32Array(32);
  private gravDeathCount = 0;
  private readonly minelayerDeathX = new Float32Array(32);
  private readonly minelayerDeathY = new Float32Array(32);
  private readonly minelayerDeathId = new Int32Array(32);
  private minelayerDeathCount = 0;
  private readonly pulseDeathX = new Float32Array(MAX_PULSE_DEATHS_PER_FRAME);
  private readonly pulseDeathY = new Float32Array(MAX_PULSE_DEATHS_PER_FRAME);
  private pulseDeathCount = 0;
  private readonly riftSpawnX = new Float32Array(MAX_RIFT_SPAWN_QUEUE);
  private readonly riftSpawnY = new Float32Array(MAX_RIFT_SPAWN_QUEUE);
  private riftSpawnCount = 0;
  private readonly coronaHitIds = new Int32Array(128);

  // Blade ring buffers (expanded to 16 to support Twin-Ring Blueprint outer +3 blades!)
  private readonly bladeX = new Float32Array(16);
  private readonly bladeY = new Float32Array(16);
  private bladeCountActive = 0;
  private bladeRadiusActive = 94;
  private readonly vfxBladesView: { x: Float32Array; y: Float32Array; count: number };
  private readonly cachedBladePositions: {
    x: Float32Array;
    y: Float32Array;
    count: number;
    radius: number;
  };

  // Reusable zero-GC VFX context & HUD snapshot objects
  private readonly vfxCtx: MutableVfxContext;
  private readonly hudStats: MutableHudStats = { damage: 23, fireRate: 4.8, critPct: 5, speed: 305 };
  private readonly hudBoss: MutableBossHudState = {
    id: '',
    title: '',
    hp: 0,
    maxHp: 1,
    shieldSegments: 0,
    maxShieldSegments: 0,
    accentColor: '#ff4791',
    phaseThresholds: [],
  };
  private readonly cachedHudAnomaly: MutableHudAnomalyState = {
    id: '',
    name: '',
    glyph: '',
    accentColor: '#38e8ff',
    plainSummary: '',
  };
  private readonly hudActiveUpgrades: MutableHudActiveUpgrade[];
  private readonly hudSnapshot: MutableHudSnapshot;
  private readonly shardStatsBuf = {
    wave: 1,
    bossesDefeated: 0,
    kills: 0,
    maxChain: 0,
    shardGainMult: 1,
  };
  private readonly runAchievementDelta: RunAchievementDelta = createEmptyRunAchievementDelta();
  private readonly extendedHudState: ExtendedHudState;

  private readonly audio: SoundSynth;
  private theme: ThemePalette;

  constructor(audio: SoundSynth, initialTheme: ThemePalette) {
    this.audio = audio;
    this.theme = initialTheme;

    this.onEnemyBulletHit = (damage, hitX, hitY) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TWO_PI + Math.random() * 0.4;
        const spd = 220 + Math.random() * 240;
        this.particles.spawn(hitX, hitY, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.2, 0.24, 1.0, 0.36, 0.16, 0.98, PARTICLE_SPARK);
      }
      this.damagePlayer(damage);
    };

    this.onPolarityAbsorbBound = (bx: number, by: number, polarity: number) => {
      this.handlePolarityAbsorb(bx, by, polarity);
    };

    this.onTelegraphBeamFireBound = (idx: number) => {
      if (this.mode !== 'playing') return;
      const bx = this.enemyTelegraphs.x1[idx];
      const by = this.enemyTelegraphs.y1[idx];
      this.audio.playBossBeam(bx);
      this.addTrauma(0.32);
      this.onChroma?.(0.0085);
      this.shockwaves.spawn(bx, by, 18, 128, 12, 0.24, 1.0, 0.32, 0.56, 0.92);
    };

    this.vfxBladesView = { x: this.bladeX, y: this.bladeY, count: 0 };
    this.cachedBladePositions = { x: this.bladeX, y: this.bladeY, count: 0, radius: 94 };

    this.vfxCtx = {
      player: this.player,
      enemies: this.enemies,
      grid: this.grid,
      particles: this.particles,
      shockwaves: this.shockwaves,
      bullets: this.bullets,
      build: this.build,
      damageMult: 1,
      primaryDamage: 23,
      critChance: 0.05,
      critMult: 1.65,
      vfxAmp: 1,
      damageEnemy: (enemyIdx: number, damage: number, isCrit: boolean, source: VfxDamageSource) => {
        const isBlade =
          source === 'supernovaSlash' ||
          source === 'prismBoomerang' ||
          source === 'voidScythe' ||
          source === 'auroraRibbon' ||
          source === 'fusionSolarBladeTide' ||
          source === 'fusionKaleidoBlades' ||
          source === 'fusionAuroraCascade' ||
          source === 'fusionSolarReaper';
        const isCryo =
          source === 'frostNova' ||
          source === 'gravityWell' ||
          source === 'chronoNova' ||
          source === 'fusionPermafrostStorm' ||
          source === 'fusionCryoSingularity' ||
          source === 'fusionChronoJudgement' ||
          source === 'fusionHarmonicTide';
        const isBlast =
          source === 'singularity' ||
          source === 'homingMissile' ||
          source === 'prismMortar' ||
          source === 'prismMeteor' ||
          source === 'solarFlare' ||
          source === 'plasmaWake' ||
          source === 'fusionStellarCollapse' ||
          source === 'fusionSwarmPrismBurst' ||
          source === 'fusionMeteorStorm' ||
          source === 'fusionChronoJudgement' ||
          source === 'fusionSolarReaper';
        const srcIdx = VFX_SOURCE_INDEX[source] ?? DMG_SRC_PRIMARY;
        this.applyDamageToEnemy(
          enemyIdx,
          damage,
          isCrit,
          true,
          isBlade,
          isCryo,
          srcIdx,
          isBlast,
        );
      },
      infectEnemy: (enemyIdx: number, gen: number) => {
        if (enemyIdx >= 0 && enemyIdx < this.enemies.count && this.enemies.hp[enemyIdx] > 0) {
          this.infectEnemy(enemyIdx, gen);
        }
      },
      enemyBullets: this.enemyBullets,
      blades: this.vfxBladesView,
      audio: this.audio,
      onChroma: (amount: number) => this.onChroma?.(amount),
      onSpaceRipple: (wx: number, wy: number, maxR: number, str: number, hue: number) => {
        this.emitSpaceRipple(wx, wy, maxR, str, hue, false);
      },
      theme: initialTheme,
      simTime: 0,
      overdriveActive: false,
      isDemo: true,
      arcChainBonus: 0,
      pullRadiusMult: 1,
      relicCryoShatter: 0,
      relicArcCrit: false,
      relicDoubleEchoChance: 0,
      relicFusionDmgMult: 1,
      relicFusionCdMult: 1,
      relicGravityEatBullets: false,
      synergyFrostTier: 0,
      synergyLightningTier: 0,
      synergyBeamTier: 0,
      synergyBlastTier: 0,
      synergyBladeTier: 0,
      synergyBarrageTier: 0,
      synergySurvivalTier: 0,
      extraDroneCount: 0,
      droneDamageMult: 1,
      skillRadiusMult: 1,
      visibleTargetRange: 640,
      forceArcCrit: false,
      onAegisShieldGain: (amount: number) => {
        this.grantTempShield(amount);
      },
      onOverdriveEnergyGain: (amount: number) => {
        if (!this.overdriveActive && this.overdriveCooldownTimer <= 0 && amount > 0) {
          this.overdriveCharge = Math.min(100, this.overdriveCharge + amount);
        }
      },
      damageBySource: this.damageBySource,
      killsBySource: this.killsBySource,
    };

    const simRef = this;
    this.arenaFeatureHost = {
      get arenaRadius() { return ARENA_RADIUS; },
      get playerX() { return simRef.player.x; },
      get playerY() { return simRef.player.y; },
      get wave() { return simRef.wave; },
      get isDemo() { return simRef.mode === 'title'; },
      arenaFeatures: this.arenaFeatures,
      bullets: this.bullets,
      enemyBullets: this.enemyBullets,
      particles: this.particles,
      shockwaves: this.shockwaves,
      pickups: this.pickups,
      damageNumbers: this.damageNumbers,
      audio: this.audio,
      get metaBonuses() { return simRef.metaBonuses; },
      get challengeMods() { return simRef.challengeMods; },
      get activeAnomaly() { return simRef.activeAnomaly; },
      relicAgg: this.relicAgg,
      curseAgg: this.curseAgg,
      get damageMult() { return simRef.getGlobalDamageMult(); },
      get refractDamageMult() { return simRef.activeRouteEffects?.refractDamageMult ?? 1.0; },
      get polarityStormActive() { return (simRef.activeRouteEffects?.polarityDensityMult ?? 1.0) > 1.0; },
      awardAetherDust: (baseAmount, wx, wy) => this.awardAetherDust(baseAmount, wx, wy),
      onBeaconCaptured: (x, y, rad) => {
        this.runBeaconsCaptured += 1;
        this.advanceContractProgress('landmark_clear', 1);
        this.enemyBullets.clearRadius(x, y, rad);
        this.carveShockwave(x, y, rad, (54 + this.level * 6) * this.getGlobalDamageMult(), 620, true, DMG_SRC_TACTICAL_PULSE);
        this.emitSpaceRipple(x, y, rad, 0.92, 0.52, true);
        this.addTrauma(0.28);
        this.onBanner?.('共振信标已接管', '清屏电磁脉冲已释放 · 收获大量星尘与经验', 'default');
      },
      onRiftDestroyed: (x, y, bonusShards) => {
        this.runRiftsDestroyed += 1;
        this.advanceContractProgress('landmark_clear', 1);
        this.bonusRunShards += bonusShards;
        this.emitSpaceRipple(x, y, 220, 0.85, 0.88, true);
      },
      onSlipstreamBoost: (x, y) => {
        this.runSlipstreamsPassed += 1;
        this.player.dashCooldown = 0;
        this.slipstreamHasteTimer = 3.0;
        this.audio.playDash();
        this.emitSpaceRipple(x, y, 160, 0.65, 0.42, false);
      },
      onDropPodOpened: () => {
        this.runDropPodsOpened += 1;
      },
      queueRiftSpawn: (x, y) => {
        if (this.riftSpawnCount < MAX_RIFT_SPAWN_QUEUE) {
          this.riftSpawnX[this.riftSpawnCount] = x;
          this.riftSpawnY[this.riftSpawnCount] = y;
          this.riftSpawnCount++;
        }
      },
      addTrauma: (amount) => this.addTrauma(amount),
    };

    this.hudActiveUpgrades = ORDERED_HUD_UPGRADES.map((def) => ({
      id: def.id,
      name: def.shortName,
      level: 0,
      color: def.accentColor,
    }));

    this.hudSnapshot = {
      wave: 1,
      wavesUntilBoss: 2,
      waveProgress: 0,
      runTime: 0,
      swarmCount: 0,
      boss: null,
      hp: 120,
      maxHp: 120,
      hpRegen: 0,
      xp: 0,
      xpToNext: 140,
      level: 1,
      kills: 0,
      shards: 0,
      overdriveCharge: 0,
      overdriveActive: false,
      overdriveTimer: 0,
      dashReady: true,
      dashPct: 100,
      dashCooldownSec: 0,
      chainCount: 0,
      chainMultiplier: 1,
      chainPct: 0,
      stats: this.hudStats,
      activeUpgrades: this.hudActiveUpgrades,
      anomaly: null,
    };

    this.extendedHudState = createEmptyExtendedHudState(
      this.synergyPoints,
      this.synergyBonuses.tiers,
      this.ownedRelics,
      this.activeCurses,
      this.runAchievementDelta,
    );

    this.startTitleDemo();
  }

  /* ==================== Configuration & Loadout Setters ==================== */

  setTheme(theme: ThemePalette): void {
    this.theme = theme;
    this.vfxCtx.theme = theme;
  }

  setWalletShards(shards: number): void {
    this.walletShards = Math.max(0, Math.floor(shards));
  }

  setScreenShakeScale(scale: number): void {
    if (!Number.isFinite(scale)) return;
    this.screenShakeScale = Math.max(0, Math.min(1, scale));
  }

  setVisualSettings(settings: { screenShake?: number; autoOpenLevelUp?: boolean }): void {
    if (!settings || typeof settings !== 'object') return;
    if (typeof settings.screenShake === 'number' && Number.isFinite(settings.screenShake)) {
      this.setScreenShakeScale(settings.screenShake);
    }
    this.autoOpenLevelUp = Boolean(
      (settings as { autoOpenLevelUp?: boolean }).autoOpenLevelUp ?? false,
    );
  }

  setWeaponMod(modId: WeaponModId): void {
    this.activeWeaponMod = modId;
    this.activeWeaponModDef = getWeaponModDef(modId);
  }

  setGameMode(mode: GameModeId): void {
    this.activeMode = mode;
  }

  setRunLoadout(
    hullId: HullId,
    activeChallenges: readonly ChallengeId[],
    weaponModId?: WeaponModId,
  ): void {
    this.selectedHullId = hullId;
    this.activeHullDef = getHullDef(hullId);
    this.activeChallengeIds = [...activeChallenges];
    this.challengeMods = computeChallengeModifiers(this.activeChallengeIds);
    if (weaponModId !== undefined) {
      this.setWeaponMod(weaponModId);
    }
  }

  private getCachedWaveConfig(waveNumber: number): WaveConfig {
    const w = Math.max(1, Math.floor(waveNumber));
    if (this.cachedWaveNum !== w || this.cachedWaveSeed !== this.runSeed) {
      this.cachedWaveNum = w;
      this.cachedWaveSeed = this.runSeed;
      this.cachedWaveCfg = getWaveConfig(w, this.runSeed);
    }
    return this.cachedWaveCfg;
  }

  private getActiveModeDef(): GameModeDef {
    return getGameModeDef(this.activeMode);
  }

  getRunShardMultiplier(): number {
    return this.challengeMods.shardBonusMult * this.getActiveModeDef().rules.shardRewardMult;
  }

  getBonusRunShards(): number {
    return Math.max(0, Math.floor(this.bonusRunShards));
  }

  private isEffectiveBossWave(waveNumber: number): boolean {
    const modeRules = this.getActiveModeDef().rules;
    if (modeRules.bossEveryNWaves === 1) return true; // Boss Rush mode!
    const interval = Math.max(2, Math.min(modeRules.bossEveryNWaves, this.challengeMods.bossEveryNWaves));
    const w = Math.floor(waveNumber);
    return w >= interval && w % interval === 0;
  }

  private getEffectiveWavesUntilBoss(waveNumber: number): number {
    const modeRules = this.getActiveModeDef().rules;
    if (modeRules.bossEveryNWaves === 1) return 0;
    const interval = Math.max(2, Math.min(modeRules.bossEveryNWaves, this.challengeMods.bossEveryNWaves));
    const w = Math.max(1, Math.floor(waveNumber));
    if (this.isEffectiveBossWave(w)) return 0;
    return interval - (w % interval);
  }

  private getEffectiveBossForWave(waveNumber: number): BossDef | null {
    if (!this.isEffectiveBossWave(waveNumber)) return null;
    const modeRules = this.getActiveModeDef().rules;
    let boss: BossDef | null = null;

    if (this.activeMode === 'bossRush') {
      if (this.bossRushOrder.length === 0) {
        this.bossRushOrder = this.runRng.shuffle([...ALL_BOSS_TEMPLATES]);
      }
      const tmpl = this.bossRushOrder[(waveNumber - 1) % this.bossRushOrder.length];
      // Progressive Boss Rush HP curve across all 12 encounters
      const scaledHp = Math.round((1350 + (waveNumber - 1) * 1480 + Math.pow(waveNumber - 1, 1.8) * 180) * modeRules.enemyHpMult);
      boss = {
        ...tmpl,
        wave: waveNumber,
        hp: scaledHp,
      };
    } else {
      const baseCfg = this.getCachedWaveConfig(waveNumber);
      boss = baseCfg.boss;
      if (!boss) {
        // Boss Rush challenge protocol (`bossEveryNWaves = 2`) on non-multiple-of-3 waves
        const idx = Math.abs((waveNumber * 5 + this.runSeed) % ALL_BOSS_TEMPLATES.length);
        const tmpl = ALL_BOSS_TEMPLATES[idx];
        const hpScale = Math.max(0.75, waveNumber / Math.max(3, tmpl.wave));
        boss = {
          ...tmpl,
          wave: waveNumber,
          hp: Math.round(tmpl.hp * hpScale),
        };
      }
    }

    const totalHpMult = modeRules.enemyHpMult * (1 + this.curseAgg.bossHpBonus);
    const extraShields = this.challengeMods.bossExtraShields;
    if (totalHpMult !== 1 || extraShields > 0) {
      boss = {
        ...boss,
        hp: Math.round(boss.hp * totalHpMult),
        shieldSegments: boss.shieldSegments + extraShields,
      };
    }
    return boss;
  }

  /* ==================== Synergy, Relic & Curse Recalculation ==================== */

  private recomputeAggregates(notifySynergy = true): void {
    const prevTiers = notifySynergy
      ? { ...this.synergyBonuses.tiers }
      : null;

    computeRelicAggregate(this.ownedRelics, this.relicAgg);
    computeCurseAggregate(this.activeCurses, this.curseAgg);
    computeSynergyBonuses(this.build, this.relicAgg.synergyThresholdReduce, this.synergyBonuses);

    if (prevTiers) {
      for (let i = 0; i < ALL_SYNERGY_IDS.length; i++) {
        const synId = ALL_SYNERGY_IDS[i];
        const nextTier = this.synergyBonuses.tiers[synId];
        if (nextTier > prevTiers[synId]) {
          const def = SYNERGY_MAP[synId];
          const tierDef = def.tiers[nextTier - 1];
          this.onSynergyTierUp?.(synId, nextTier);
          this.onBanner?.(
            `✦ 羁绊激活 · ${def.name} ${tierDef.threshold}阶`,
            `${tierDef.title}已点亮！`,
            'fusion',
          );
          this.audio.playRelicAcquire();
        }
      }
    }

    // Recompute phase shield max & dash cooldown & chain grace & max HP cleanly
    this.recomputeDerivedPlayerCaps();
  }

  private recomputeDerivedPlayerCaps(): void {
    const encMaxHpMult = Math.max(0.35, 1 + this.encounterMaxHpPctBonus);
    const baseMaxHp = Math.max(
      25,
      Math.round(
        (120 +
          this.metaBonuses.maxHpBonus +
          this.activeHullDef.stats.maxHpBonus +
          this.build.hull * 25 +
          this.build.infHull * 30 +
          this.synergyBonuses.maxHpBonus) *
          this.challengeMods.playerHpMult *
          encMaxHpMult,
      ),
    );
    const lockedMaxHp = this.curseAgg.lockMaxHpTo !== null ? this.curseAgg.lockMaxHpTo : baseMaxHp;
    const prevMax = this.player.maxHp;
    this.player.maxHp = lockedMaxHp;
    if (lockedMaxHp < prevMax) {
      this.player.hp = Math.min(this.player.hp, lockedMaxHp);
    } else if (lockedMaxHp > prevMax && this.mode === 'playing') {
      this.player.hp = Math.min(lockedMaxHp, this.player.hp + (lockedMaxHp - prevMax));
    }

    const routeDashReduce = this.activeRouteEffects?.dashCooldownReduce ?? 0;
    const dashMult =
      this.metaBonuses.dashCooldownMult *
      this.activeHullDef.stats.dashCooldownMult *
      Math.pow(0.85, this.build.dashWave) *
      Math.max(0.35, 1 - this.relicAgg.dashCooldownReduce) *
      Math.max(0.35, 1 - this.curseAgg.dashCooldownReduce) *
      Math.max(0.35, 1 - routeDashReduce);
    this.player.dashMaxCooldown = Math.max(0.42, 2.2 * dashMult);

    this.chainMaxTimer =
      3.2 +
      this.build.chainAmp * 0.7 +
      this.relicAgg.chainGraceBonusSec +
      this.synergyBonuses.chainGraceBonusSec;

    this.overdriveDuration =
      (10 + this.build.overdrive * 1.8 + this.build.infOverdrive * 0.6) *
      this.activeHullDef.stats.overdriveDurationMult *
      this.hullMasteryBonuses.overdriveDurationMult;

    this.tacticalPulseMaxCooldown = Math.max(
      2.2,
      5.5 * Math.max(0.4, 1 - this.curseAgg.skillCooldownReduce),
    );

    const phaseShieldBonus =
      (this.build.phaseShield >= 3 ? 1 : 0) + (this.build.phaseShield >= 5 ? 1 : 0);
    const waveShields =
      this.relicAgg.wavePhaseShieldCharges +
      this.curseAgg.wavePhaseShieldCharges +
      this.synergyBonuses.autoAegisMaxStacks +
      phaseShieldBonus;
    const hullRegenShieldCap =
      (this.activeHullDef.stats.phaseShieldRegenSec ?? 0) > 0 ? 2 : 0;
    this.phaseShieldMax = Math.max(this.phaseShieldLayers, waveShields, hullRegenShieldCap);
  }

  private calcXpToNext(level: number): number {
    const lvIdx = Math.max(0, Math.floor(level) - 1);
    return Math.round(140 + lvIdx * 95 + Math.pow(lvIdx, 1.55) * 32);
  }

  private tryEmitContextualTip(
    bit: number,
    tipId: ContextualTipId,
    headline: string,
    actionHint: string,
  ): boolean {
    if (this.mode !== 'playing') return false;
    if ((this.contextualTipsShownMask & bit) !== 0) return false;
    this.contextualTipsShownMask |= bit;
    this.onContextualTip?.(tipId, headline, actionHint);
    return true;
  }

  private refreshWavePhaseShields(): void {
    const phaseShieldBonus =
      (this.build.phaseShield >= 3 ? 1 : 0) + (this.build.phaseShield >= 5 ? 1 : 0);
    const waveGrant =
      this.relicAgg.wavePhaseShieldCharges +
      this.curseAgg.wavePhaseShieldCharges +
      phaseShieldBonus;
    if (waveGrant > 0) {
      this.phaseShieldMax = Math.max(this.phaseShieldMax, waveGrant);
      if (this.phaseShieldLayers < waveGrant) {
        this.phaseShieldLayers = waveGrant;
      }
    }
  }

  private grantTempShield(amount: number): void {
    if (amount <= 0) return;
    const cap = Math.max(55, this.relicAgg.overhealShieldCap, Math.round(this.player.maxHp * 0.6));
    this.tempShield = Math.min(cap, this.tempShield + amount);
  }

  private awardAetherDust(baseAmount: number, worldX?: number, worldY?: number): number {
    if (baseAmount <= 0) return 0;
    const anomalyMult = this.activeAnomaly ? this.activeAnomaly.effects.xpAndDustMult : 1.0;
    const routeDustMult = this.activeRouteEffects?.dustGainMult ?? 1.0;
    const mult =
      (1 + this.relicAgg.stardustGainBonus) *
      this.curseAgg.stardustMult *
      anomalyMult *
      routeDustMult;
    const gained = Math.max(1, Math.round(baseAmount * mult));
    this.aetherDust += gained;
    if (worldX !== undefined && worldY !== undefined) {
      awardDustNumber(this.damageNumbers, worldX, worldY - 12, gained);
    }
    if (this.mode === 'playing' && gained > 0) {
      this.tryEmitContextualTip(
        TIP_BIT_DUST_ECONOMY,
        'dustEconomy',
        '收获局内货币·星尘碎屑',
        '击破精英、信标或裂隙掉星尘碎屑，波次结束后可在星尘商站买奇物与熔炉升星！',
      );
    }
    return gained;
  }

  /* ==================== Wave Anomaly & Feature Spawning ==================== */

  private maybeStartWaveAnomaly(waveNumber: number, isBossWave: boolean): void {
    this.activeAnomaly = null;
    this.treasureCrystalId = -1;
    this.treasureCrystalTimer = 0;
    this.orbitalDropTimer = 0;
    this.gravWarpRippleTimer = 0;
    if (this.mode !== 'playing') return;

    const always = this.challengeMods.alwaysAnomaly;
    let shouldTrigger = always;
    if (!shouldTrigger && !isBossWave && waveNumber >= 2) {
      const hash = ((waveNumber * 97 + this.runSeed * 13) >>> 0) % 100;
      if (waveNumber === 2 || hash < 60) {
        shouldTrigger = true;
      }
    }

    if (shouldTrigger) {
      const anomaly = pickWaveAnomaly(waveNumber, this.runSeed);
      this.activeAnomaly = anomaly;
      this.onAnomalyStart?.(anomaly);

      if (anomaly.effects.spawnTreasureCrystal) {
        this.spawnTreasureCrystal(waveNumber);
      }
      if (anomaly.effects.orbitalDropIntervalSec > 0) {
        this.orbitalDropTimer = anomaly.effects.orbitalDropIntervalSec;
      }
      if (anomaly.effects.rippleFreqMult > 1) {
        this.gravWarpRippleTimer = 2.4;
      }
    }

    // Spawn dynamic interactive arena features for this wave!
    spawnWaveArenaFeatures(
      this.arenaFeatures,
      waveNumber,
      this.player.x,
      this.player.y,
      ARENA_RADIUS,
      this.activeAnomaly,
      this.challengeMods,
      this.relicAgg,
      this.runRng,
      this.activeRouteNodeId,
    );
  }

  private spawnTreasureCrystal(waveNumber: number): void {
    const a = this.runRng.next() * TWO_PI;
    const dist = 340 + this.runRng.next() * 140;
    let sx = this.player.x + Math.cos(a) * dist;
    let sy = this.player.y + Math.sin(a) * dist;
    const d = Math.hypot(sx, sy);
    if (d > ARENA_RADIUS - 120) {
      const s = (ARENA_RADIUS - 120) / d;
      sx *= s;
      sy *= s;
    }
    const cfg = this.getCachedWaveConfig(waveNumber);
    const idx = this.enemies.spawn(
      sx,
      sy,
      0,
      0,
      46,
      Math.max(220, cfg.enemyHp * 11),
      cfg.enemySpeed * 0.45,
      ENEMY_NOVA_BEACON,
      0.95,
      0,
      2.4,
    );
    if (idx >= 0) {
      this.treasureCrystalId = this.enemies.id[idx];
      this.treasureCrystalTimer = 22.0; // 22s escape countdown!
      this.enemies.actionState[idx] = 0.65;
      this.shockwaves.spawn(sx, sy, 14, 72, 10, 0.36, 1.0, 0.84, 0.34, 0.92);
    }
  }

  private emitSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength: number,
    hue: number,
    priority = true,
  ): void {
    if (!priority && this.simTime - this.lastChainRippleAt < 0.55) return;
    if (!priority) this.lastChainRippleAt = this.simTime;
    this.onSpaceRipple?.(worldX, worldY, maxRadius, strength, hue);
  }

  private markEnemyEncountered(kind: number): void {
    if (this.mode !== 'playing' || kind < 0 || kind >= 30) return;
    const bit = 1 << kind;
    if ((this.encounteredKindsMask & bit) === 0) {
      this.encounteredKindsMask |= bit;
      this.onEnemyEncounter?.(kind);
    }
  }

  /* ==================== Stat & Telemetry Accessors (Zero-GC) ==================== */

  getActiveBladePositions(): { x: Float32Array; y: Float32Array; count: number; radius: number } {
    this.cachedBladePositions.count = this.bladeCountActive;
    this.cachedBladePositions.radius = this.bladeRadiusActive;
    return this.cachedBladePositions;
  }

  getChainMultiplier(): number {
    if (this.chainCount <= 0) return 1;
    return 1 + Math.floor(this.chainCount / 12);
  }

  getChainDamageBonus(): number {
    return (
      1 +
      Math.min(
        1.15 + this.build.chainAmp * 0.18,
        Math.log2(1 + this.chainCount / 18) * (0.16 + this.build.chainAmp * 0.04),
      )
    );
  }

  getGlobalDamageMult(): number {
    const anomalyDmg = this.activeAnomaly ? this.activeAnomaly.effects.playerDamageMult : 1.0;
    const skipBonus = this.skippedDraftCount * this.relicAgg.skipUpgradeDamageBonus;
    const bloodlustStacks =
      this.relicAgg.per100ChainDmgBonus > 0
        ? Math.min(
            this.relicAgg.per100ChainDmgCap,
            Math.floor(this.maxChain / 100) * this.relicAgg.per100ChainDmgBonus,
          )
        : 0;
    const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
    const missingRatio = Math.max(0, 1 - hpRatio);
    const reaperBerserk = missingRatio * this.activeHullDef.stats.lowHpBerserkMaxBonus;
    const curseBerserk = Math.floor(missingRatio * 10) * this.curseAgg.missingHp10PctDamageBonus;
    const monolithBonus = this.levelUpsEarned * this.curseAgg.perLevelUpDamageBonus;
    const shieldedBonus =
      this.phaseShieldLayers > 0 || this.tempShield > 0
        ? this.synergyBonuses.shieldedDamageBonus
        : 0;

    return (
      this.metaBonuses.damageMult *
      this.activeHullDef.stats.damageMult *
      this.hullMasteryBonuses.damageMult *
      this.challengeMods.playerDamageMult *
      anomalyDmg *
      (1 +
        this.build.infFirepower * 0.14 +
        this.build.infOverdrive * 0.1 +
        skipBonus +
        bloodlustStacks +
        reaperBerserk +
        curseBerserk +
        this.curseAgg.damageBonus +
        monolithBonus +
        shieldedBonus +
        this.encounterDamagePctBonus)
    );
  }

  getUpgradeChoiceCount(): number {
    const raw =
      3 +
      this.metaBonuses.upgradeChoiceBonus +
      this.build.choiceExpand +
      this.challengeMods.upgradeChoiceDelta +
      this.curseAgg.upgradeChoiceDelta;
    return Math.max(2, Math.min(6, raw));
  }

  getSkillRadiusMult(): number {
    const anomalyAoe = this.activeAnomaly ? this.activeAnomaly.effects.aoeRadiusMult : 1.0;
    return (
      this.metaBonuses.vfxRadiusMult *
      this.activeHullDef.stats.aoeRadiusMult *
      anomalyAoe *
      (1 + this.build.infResonance * 0.08 + this.relicAgg.blastAndBlackholeRadiusBonus)
    );
  }

  getShardGainMult(): number {
    return this.metaBonuses.shardGainMult * (1 + this.build.infResonance * 0.15);
  }

  exportBuildSnapshot(): Record<string, number> {
    const out: Record<string, number> = {};
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const id = UPGRADE_DEFS[i].id;
      const lv = this.build[id];
      if (lv > 0) out[id] = lv;
    }
    return out;
  }

  grantXp(amount: number): void {
    if (this.mode !== 'playing' || amount <= 0) return;
    this.addXp(amount);
  }

  private getRawCritChance(): number {
    const critStarBonus = this.build.critStarburst * 0.06;
    const anomalyCrit = this.activeAnomaly
      ? this.activeAnomaly.effects.critNovaBonusChance + this.activeAnomaly.effects.bonusCritChance
      : 0;
    const manualBonus = this.manualAimActiveNow
      ? 0.15 + this.relicAgg.manualAimCritBonus
      : 0;
    const rerollCrit = this.rerolledThisWave * this.relicAgg.rerollWaveCritBonus;
    const monolithCrit = this.levelUpsEarned * this.curseAgg.perLevelUpCritBonus;
    const evoRampCrit = this.evoRampStacks * this.evoAgg.rampCritPerStack;

    return (
      0.05 +
      this.metaBonuses.critChanceBonus +
      this.activeHullDef.stats.critChanceBonus +
      this.activeWeaponModDef.stats.critChanceBonus +
      critStarBonus +
      this.build.infCrit * 0.05 +
      anomalyCrit +
      manualBonus +
      rerollCrit +
      monolithCrit +
      evoRampCrit +
      this.encounterCritPctBonus
    );
  }

  getCritChance(): number {
    return Math.min(0.98, this.getRawCritChance());
  }

  getCritMult(): number {
    const critStarMult = this.build.critStarburst * 0.2;
    const rawCrit = this.getRawCritChance();
    const overcritBonus =
      rawCrit > 1.0 && this.relicAgg.overcritToCritDmgRatio > 0
        ? (rawCrit - 1.0) * this.relicAgg.overcritToCritDmgRatio
        : 0;
    const manualCurseCritDmg = this.manualAimActiveNow ? this.curseAgg.manualCritDamageBonus : 0;

    return (
      1.65 +
      this.metaBonuses.critDamageBonus +
      critStarMult +
      this.challengeMods.playerCritDamageBonus +
      this.build.armorBreaker * 0.14 +
      this.build.infFirepower * 0.15 +
      this.build.infCrit * 0.3 +
      overcritBonus +
      manualCurseCritDmg
    );
  }

  getFireInterval(): number {
    const anomalyTempo = this.activeAnomaly ? this.activeAnomaly.effects.playerTempoMult : 1.0;
    const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
    const curseFireRate = Math.floor(Math.max(0, 1 - hpRatio) * 10) * this.curseAgg.missingHp10PctFireRateBonus;
    const rerollRate = this.rerolledThisWave * this.relicAgg.rerollWaveFireRateBonus;
    const slipBoost = this.slipstreamHasteTimer > 0 ? 1.22 : 1.0;
    const milestoneBoost = this.chainMilestoneBoostTimer > 0 ? 1.12 : 1.0;
    const evoRampRate = this.evoRampStacks * this.evoAgg.rampFireRatePerStack;

    const rateMult =
      this.metaBonuses.fireRateMult *
      this.activeHullDef.stats.fireRateMult *
      this.activeWeaponModDef.stats.fireRateMult *
      this.challengeMods.tempoMult *
      anomalyTempo *
      slipBoost *
      milestoneBoost *
      (1 + this.build.fireRate * 0.16) *
      (1 + this.build.infHaste * 0.1 + this.synergyBonuses.fireRateBonus + rerollRate + curseFireRate + evoRampRate) *
      (this.overdriveActive ? 1.6 + this.build.overdrive * 0.08 : 1.0);
    return Math.max(0.048, 0.21 / rateMult);
  }

  getPrimaryDamage(): number {
    const bastionMult =
      this.bastionDeployed && (this.activeHullDef.stats.stationaryFirepowerBonus ?? 0) > 0
        ? 1 + (this.activeHullDef.stats.stationaryFirepowerBonus ?? 0)
        : 1.0;
    return (
      (18 + this.build.pierce * 5 + this.level * 1.4) *
      this.activeWeaponModDef.stats.damageMult *
      this.getGlobalDamageMult() *
      this.getChainDamageBonus() *
      bastionMult
    );
  }

  getMoveSpeed(): number {
    const anomalyTempo = this.activeAnomaly ? this.activeAnomaly.effects.playerTempoMult : 1.0;
    const slipBoost = this.slipstreamHasteTimer > 0 ? 1.32 : 1.0;
    const milestoneBoost = this.chainMilestoneBoostTimer > 0 ? 1.12 : 1.0;
    const shieldedSpd =
      this.phaseShieldLayers > 0 || this.tempShield > 0
        ? 1 + this.synergyBonuses.shieldedMoveSpeedBonus
        : 1.0;

    return (
      (305 + this.build.hull * 10 + this.build.infHaste * 12) *
      this.metaBonuses.moveSpeedMult *
      this.activeHullDef.stats.moveSpeedMult *
      this.challengeMods.tempoMult *
      anomalyTempo *
      slipBoost *
      milestoneBoost *
      shieldedSpd *
      (1 + this.curseAgg.moveSpeedBonus + this.encounterSpeedPctBonus) *
      (this.overdriveActive ? 1.18 : 1.0)
    );
  }

  getWaveProgress(): number {
    if (this.isEffectiveBossWave(this.wave)) {
      if (this.bossIntroTimer > 0) return 1;
      if (this.activeCoreIndex >= 0 && this.activeCoreIndex < this.enemies.count) {
        return Math.max(
          0,
          Math.min(1, this.enemies.hp[this.activeCoreIndex] / Math.max(1, this.enemies.maxHp[this.activeCoreIndex])),
        );
      }
      return 1;
    }
    const cfg = this.getCachedWaveConfig(this.wave);
    const durMult = this.getActiveModeDef().rules.waveDurationMult;
    const killFrac = cfg.killTarget > 0 ? Math.min(1, this.waveKills / cfg.killTarget) : 0;
    const effDuration =
      Math.max(cfg.minDurationSec, cfg.durationSec - (cfg.durationSec - cfg.minDurationSec) * killFrac) *
      durMult;
    return Math.max(0, Math.min(1, this.waveElapsed / Math.max(1, effDuration)));
  }

  getHudSnapshot(): HudSnapshot {
    const snap = this.hudSnapshot;
    const p = this.player;
    const chainMult = this.getChainMultiplier();

    snap.wave = this.wave;
    snap.wavesUntilBoss = this.getEffectiveWavesUntilBoss(this.wave);
    snap.waveProgress = this.getWaveProgress();
    snap.runTime = this.runTime;
    snap.swarmCount = this.enemies.count;
    if (this.activeAnomaly) {
      const a = this.cachedHudAnomaly;
      a.id = this.activeAnomaly.id;
      a.name = this.activeAnomaly.name;
      a.glyph = this.activeAnomaly.glyph;
      a.accentColor = this.activeAnomaly.accentColor;
      a.plainSummary = this.activeAnomaly.plainSummary;
      snap.anomaly = a;
    } else {
      snap.anomaly = null;
    }

    if (
      this.activeBossDef !== null &&
      this.activeCoreIndex >= 0 &&
      this.activeCoreIndex < this.enemies.count &&
      this.enemies.kind[this.activeCoreIndex] === ENEMY_CORE
    ) {
      const b = this.hudBoss;
      b.id = this.activeBossDef.id;
      b.title = this.activeBossDef.title;
      b.hp = Math.max(0, this.enemies.hp[this.activeCoreIndex]);
      b.maxHp = Math.max(1, this.enemies.maxHp[this.activeCoreIndex]);
      b.shieldSegments = this.bossShieldSegments;
      b.maxShieldSegments = this.activeBossDef.shieldSegments;
      b.accentColor = this.activeBossDef.accentColor;
      b.phaseThresholds = this.activeBossDef.phaseThresholds;
      snap.boss = b;
    } else {
      snap.boss = null;
    }

    snap.hp = p.hp;
    snap.maxHp = p.maxHp;
    const crisisDouble =
      this.synergyBonuses.lowHpDoubleRegen && p.maxHp > 0 && p.hp / p.maxHp < 0.35 ? 2 : 1;
    snap.hpRegen = (this.metaBonuses.hpRegenPerSec + this.synergyBonuses.hpRegenPerSec) * crisisDouble;
    snap.xp = this.xp;
    snap.xpToNext = this.xpToNext;
    snap.level = this.level;
    snap.kills = this.kills;
    let liveRunShards = 0;
    if (this.mode !== 'title') {
      const sb = this.shardStatsBuf;
      sb.wave = this.wave;
      sb.bossesDefeated = this.bossesDefeated;
      sb.kills = this.kills;
      sb.maxChain = this.maxChain;
      sb.shardGainMult = this.getShardGainMult() * this.getRunShardMultiplier();
      liveRunShards = calcRunShardsReward(sb) + this.getBonusRunShards();
    }
    snap.shards = this.walletShards + liveRunShards;
    snap.overdriveCharge = this.overdriveCharge;
    snap.overdriveActive = this.overdriveActive;
    snap.overdriveTimer = this.overdriveTimer;
    snap.dashReady = p.dashCooldown <= 0;
    snap.dashPct =
      p.dashCooldown <= 0 ? 100 : Math.max(0, Math.min(100, (1 - p.dashCooldown / p.dashMaxCooldown) * 100));
    snap.dashCooldownSec = Math.max(0, p.dashCooldown);
    snap.chainCount = this.chainCount;
    snap.chainMultiplier = chainMult;
    snap.chainPct =
      this.chainCount > 0 ? Math.max(0, Math.min(100, (this.chainTimer / this.chainMaxTimer) * 100)) : 0;

    this.hudStats.damage = Math.round(this.getPrimaryDamage() * 10) / 10;
    this.hudStats.fireRate = 1 / this.getFireInterval();
    this.hudStats.critPct = this.getCritChance() * 100;
    this.hudStats.speed = this.getMoveSpeed();

    for (let i = 0; i < this.hudActiveUpgrades.length; i++) {
      const entry = this.hudActiveUpgrades[i];
      entry.level = this.build[entry.id];
    }

    return snap;
  }

  /**
   * Returns a persistent, zero-GC snapshot of all extended systems (mode, Aether Dust,
   * relics, curses, 7 synergies, draft counters, shields, graze, tactical pulse, landmarks,
   * and live achievement stats delta) for Wave 2B HUD & modals.
   */
  getExtendedHudState(): ExtendedHudState {
    const ext = this.extendedHudState;
    const stats = this.runAchievementDelta;

    ext.mode = this.activeMode;
    ext.weaponModId = this.activeWeaponMod;
    ext.dailyDateKey = this.dailyDateKey;
    ext.aetherDust = this.aetherDust;
    ext.tempShield = Math.round(this.tempShield);
    ext.phaseShieldLayers = this.phaseShieldLayers;
    ext.phaseShieldMax = this.phaseShieldMax;
    ext.ownedRelics = this.ownedRelics;
    ext.activeCurses = this.activeCurses;
    ext.rerollsLeft = this.rerollsLeft;
    ext.banishesLeft = this.banishesLeft;
    ext.skippedDraftCount = this.skippedDraftCount;
    ext.rerolledThisWave = this.rerolledThisWave;
    ext.grazeCount = this.grazeCount;
    ext.grazeStreak = this.grazeStreak;
    ext.grazeFlashTimer = this.grazeFlashTimer;
    ext.tacticalPulseCooldown = Math.max(0, this.tacticalPulseCooldown);
    ext.tacticalPulseMaxCooldown = this.tacticalPulseMaxCooldown;
    ext.tacticalPulseReady = this.tacticalPulseCooldown <= 0;
    ext.activeFeatureCount = this.arenaFeatures.count;
    ext.activeBeaconCount = this.arenaFeatures.countByKind(FEATURE_BEACON);
    ext.activeRiftCount = this.arenaFeatures.countByKind(FEATURE_VOID_RIFT);
    ext.activePillarCount = this.arenaFeatures.countByKind(FEATURE_REFRACT_PILLAR);
    ext.activeDropPodCount = this.arenaFeatures.countByKind(FEATURE_DROP_POD);
    ext.stationaryChargeStacks = this.stationaryChargeStacks;
    ext.bossIntroActive = this.bossIntroTimer > 0;
    ext.bossIntroProgress =
      this.bossIntroTimer > 0 && this.bossIntroMax > 0
        ? Math.max(0, Math.min(1, 1 - this.bossIntroTimer / this.bossIntroMax))
        : 0;
    ext.slipstreamsPassed = this.runSlipstreamsPassed;
    ext.weaponEvolutionsCount = this.ownedEvolutions.length;
    ext.encountersCompleted = this.runEncountersCompleted;
    ext.shopRelicsBought = this.runShopRelicsBought;
    ext.overdriveActivations = this.runOverdriveActivations;
    ext.pendingLevelUps = this.pendingLevelUps;
    ext.pendingEvolutionPicks = this.pendingEvolutionPicks;

    let maxSynTier = 0;
    for (let i = 0; i < ALL_SYNERGY_IDS.length; i++) {
      const t = this.synergyBonuses.tiers[ALL_SYNERGY_IDS[i]];
      if (t > maxSynTier) maxSynTier = t;
    }
    let abyssalRelicCount = 0;
    for (let i = 0; i < this.ownedRelics.length; i++) {
      if (getRelicDef(this.ownedRelics[i]).rarity === 'abyssal') abyssalRelicCount++;
    }

    stats.kills = this.kills;
    stats.maxChain = this.maxChain;
    stats.grazes = this.grazeCount;
    stats.beaconsCaptured = this.runBeaconsCaptured;
    stats.riftsDestroyed = this.runRiftsDestroyed;
    stats.dropPodsOpened = this.runDropPodsOpened;
    stats.slipstreamsPassed = this.runSlipstreamsPassed;
    stats.weaponEvolutionsCount = this.ownedEvolutions.length;
    stats.encountersCompleted = this.runEncountersCompleted;
    stats.shopRelicsBought = this.runShopRelicsBought;
    stats.polarityAbsorbs = this.polarityAbsorbCount;
    stats.elitesKilled = this.runElitesKilled;
    stats.fusionsUnlocked = this.runFusionsUnlocked;
    stats.maxSynergyTierReached = maxSynTier;
    stats.shopPurchases = this.shopTotalPurchases;
    stats.relicCount = this.ownedRelics.length;
    stats.abyssalRelicCount = abyssalRelicCount;
    stats.skippedDraftCount = this.skippedDraftCount;
    stats.bossesDefeated = this.bossesDefeated;
    stats.bossNoHitStreak = this.runBossNoHitStreak;
    stats.overdriveActivations = this.runOverdriveActivations;
    stats.wave = this.wave;
    stats.curseCount = this.activeCurses.length;
    stats.challengeCount = this.activeChallengeIds.length;
    stats.manualAimOnly = this.manualAimOnlyRun;
    stats.reviveUsedThisBoss = this.reviveUsedThisBoss;
    stats.reviveBossComeback = this.reviveBossComebackCount;

    return ext;
  }

  /* ==================== Lifecycle: Title Demo, Start New Run, Endless ==================== */

  startTitleDemo(): void {
    this.resetCommon(DEFAULT_META_BONUSES);
    this.mode = 'title';
    this.setMusicStateSafe('title');
    this.setMusicMuffledSafe(false);
    // Showcase rich VFX arsenal in the live Title Hub background!
    this.build.contagion = 2;
    this.build.pierce = 2;
    this.build.blades = 3;
    this.build.multishot = 1;
    this.build.fireRate = 1;
    this.build.chainLightning = 2;
    this.build.homingMissiles = 2;
    this.build.frostNova = 1;
    this.build.supernovaSlash = 2;
    this.build.critStarburst = 2;
    this.build.wingmanDrones = 2;
    this.build.prismBoomerang = 2;
    this.build.mirrorTurret = 2;
    this.overdriveCharge = 68;
    this.wallTimer = 2.0;
    this.demoDashTimer = 4.2;
    this.seedInitialSwarm(680, 210, 940);
  }

  startNewRun(): void;
  startNewRun(opts: StartRunOptions): void;
  startNewRun(metaBonuses: MetaBonuses, walletShards?: number, opts?: StartRunOptions): void;
  startNewRun(
    first?: MetaBonuses | StartRunOptions,
    walletShards?: number,
    thirdOpts?: StartRunOptions,
  ): void {
    let bonuses: MetaBonuses = this.metaBonuses ?? DEFAULT_META_BONUSES;
    let opts: StartRunOptions | undefined;

    if (isMetaBonusesArg(first)) {
      bonuses = first;
      if (walletShards !== undefined) {
        this.walletShards = Math.max(0, Math.floor(walletShards));
      }
      opts = thirdOpts;
    } else if (first !== undefined) {
      opts = first;
      if (opts.metaBonuses) bonuses = opts.metaBonuses;
      if (opts.walletShards !== undefined) {
        this.walletShards = Math.max(0, Math.floor(opts.walletShards));
      }
    }

    const modeId: GameModeId = opts?.mode ?? this.activeMode ?? 'campaign';
    this.activeMode = modeId;
    const modeDef = getGameModeDef(modeId);
    const rules = modeDef.rules;

    if (modeId === 'daily') {
      const dateKey = opts?.dailyDateKey ?? getDailyDateKey();
      const daily = buildDailyConfig(dateKey);
      this.dailyDateKey = daily.dateKey;
      this.runSeed = daily.seed;
      this.setRunLoadout(daily.hullId, daily.challengeIds, daily.weaponModId);
    } else {
      this.dailyDateKey = null;
      if (opts?.hullId !== undefined || opts?.challengeIds !== undefined) {
        this.setRunLoadout(
          opts.hullId ?? this.selectedHullId,
          opts.challengeIds ?? this.activeChallengeIds,
          opts.weaponModId ?? this.activeWeaponMod,
        );
      } else if (opts?.weaponModId !== undefined) {
        this.setWeaponMod(opts.weaponModId);
      }
      this.runSeed =
        opts?.customSeed !== undefined
          ? (Math.floor(opts.customSeed) >>> 0) || 1
          : ((Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0) || 1;
    }

    this.runRng = new SeededRng(this.runSeed);
    if (opts?.hullMasteryLevel !== undefined) {
      this.hullMasteryLevel = Math.max(1, Math.min(10, Math.floor(opts.hullMasteryLevel)));
    }
    if (opts?.autoCruiseRoutes !== undefined) {
      this.autoCruiseRoutes = Boolean(opts.autoCruiseRoutes);
    }
    this.hullMasteryBonuses = computeHullMasteryBonuses(this.hullMasteryLevel);

    this.resetCommon(bonuses);
    this.mode = 'playing';
    this.endless = modeId === 'endless';
    this.wallTimer = 3.2;

    // Starting level, draft picks, reroll/banish quotas & starter relics + Hull Mastery bonuses
    this.level = Math.max(1, rules.startLevel);
    this.xpToNext = this.calcXpToNext(this.level);
    this.pendingStarterDrafts = bonuses.starterDraftPicks + rules.starterDraftPicks;
    this.rerollsLeft = 1 + bonuses.rerollCharges + this.hullMasteryBonuses.bonusRerolls;
    this.banishesLeft = bonuses.banishCharges;
    if (this.hullMasteryBonuses.startingDust > 0) {
      this.aetherDust += this.hullMasteryBonuses.startingDust;
    }
    if (modeId === 'sandbox') {
      this.aetherDust = Math.max(this.aetherDust, 999);
      this.rerollsLeft = Math.max(this.rerollsLeft, 99);
      this.banishesLeft = Math.max(this.banishesLeft, 20);
      this.triggeredEvoAt5 = true; // sandbox uses manual evolution console button or LV 10+
    } else if (modeId === 'bossRush' && this.level >= WEAPON_EVOLUTION_LEVELS[0]) {
      this.triggeredEvoAt5 = true;
      this.pendingEvolutionPicks = 1;
    }

    // Grant starter relics from Daily / Mode / Starport Meta Cargo
    if (modeId === 'daily' && this.dailyDateKey) {
      const daily = buildDailyConfig(this.dailyDateKey);
      this.grantRelicInternal(daily.starterRelicId, false);
    } else {
      const totalStarterRelics = rules.starterRelicCount + bonuses.starterRelicCount;
      for (let r = 0; r < totalStarterRelics; r++) {
        const guaranteeRare = r === 0 && bonuses.starterRareRelicGuarantee;
        const picked = pickRandomUnownedRelic(
          this.ownedRelics,
          this.runRng,
          guaranteeRare ? 'rare' : 'common',
        );
        if (picked) this.grantRelicInternal(picked, false);
      }
    }

    this.recomputeAggregates(false);
    this.revivesLeft = this.relicAgg.reviveCharges;
    this.refreshWavePhaseShields();
    if (this.hullMasteryBonuses.startingPhaseShields > 0) {
      this.phaseShieldLayers += this.hullMasteryBonuses.startingPhaseShields;
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }
    const hullRegenSec = this.activeHullDef.stats.phaseShieldRegenSec ?? 0;
    if (hullRegenSec > 0) {
      this.phaseShieldLayers = Math.max(this.phaseShieldLayers, 1);
      this.phaseShieldMax = Math.max(this.phaseShieldMax, 2, this.phaseShieldLayers);
      this.bastionShieldRegenTimer = hullRegenSec;
    }
    this.activeChapterIndex = getSectorChapterIndex(this.wave);

    // Seed initial swarm tightly near the visible viewport so enemies rush in immediately!
    if (modeId === 'bossRush') {
      this.bossRushOrder = this.runRng.shuffle([...ALL_BOSS_TEMPLATES]);
      this.seedInitialSwarm(64, 320, 620);
      this.setMusicStateSafe('boss');
    } else if (modeId === 'sandbox') {
      this.seedInitialSwarm(110, 320, 640);
      this.setMusicStateSafe('combat');
    } else {
      this.seedInitialSwarm(145, 320, 640);
      this.setMusicStateSafe('combat');
    }
    this.setMusicMuffledSafe(false);

    const waveCfg = this.getCachedWaveConfig(1);
    const bossEvery = Math.min(rules.bossEveryNWaves, this.challengeMods.bossEveryNWaves);
    const tierNote =
      this.challengeMods.activeCount > 0
        ? ` · ${this.challengeMods.difficultyTierLabel} ×${this.getRunShardMultiplier().toFixed(2)}`
        : '';
    this.onBanner?.(
      modeId === 'campaign' ? waveCfg.label : `${modeDef.name} · 第 1 波`,
      modeId === 'sandbox'
        ? `${this.activeHullDef.name} · 沙盒不死演武场已就绪 · 自由测试神装、双极弹幕与首领`
        : `${this.activeHullDef.name} [${this.activeWeaponModDef.name}]${tierNote} · 每 ${bossEvery} 波降临首领`,
      'default',
    );
    this.maybeStartWaveAnomaly(1, this.isEffectiveBossWave(1));
  }

  continueEndless(): void {
    this.endless = true;
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.advanceToWave(this.wave + 1, '进入无尽狂潮 · 光潮与首领强度持续攀升');
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 55);
    this.player.invulnTimer = 1.8;
  }

  private resetCommon(metaBonuses: MetaBonuses): void {
    this.metaBonuses = metaBonuses;
    this.endless = false;
    this.runTime = 0;
    this.hitStopTimer = 0;
    this.camX = 0;
    this.camY = 0;
    this.shakeTrauma = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;

    this.level = 1;
    this.xp = 0;
    this.xpToNext = this.calcXpToNext(1);
    this.kills = 0;
    this.pendingLevelUps = 0;
    this.fusionPityMisses = 0;
    this.wave = 1;
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.phaseIndex = 0;
    this.bossesDefeated = 0;
    this.coresDestroyed = 0;
    this.activeCoreIndex = -1;
    this.activeBossDef = null;
    this.bossShieldSegments = 0;
    this.bossShieldPerSegment = 0;
    this.bossPhaseIdx = 0;
    this.bossAttackTimer = 3.2;
    this.bossVolleyTimer = 2.6;
    this.bossVolleySpin = 0;
    this.bossIntroTimer = 0;
    this.bossIntroMax = 1.2;
    this.bossIntroX = 0;
    this.bossIntroY = 0;
    this.bossDeathTimer = 0;
    this.bossDeathX = 0;
    this.bossDeathY = 0;
    this.pendingBossDef = null;
    this.bossDeathPendingResolve = false;
    this.bossDeathPopTimer = 0;
    this.bossSlowMoTimer = 0;
    this.bossStaggerTimer = 0;
    this.perfectDashFlashTimer = 0;
    this.muzzleFlashTimer = 0;
    this.polarityResonanceCounter = 0;
    this.perfectDashCooldown = 0;
    this.perfectDashWindowTimer = 0;
    this.perfectDashTriggeredThisDash = false;
    this.perfectDashSlowMoTimer = 0;
    this.waveClearMagnetTimer = 0;
    this.bladeParryLanceIcd = 0;
    this.beamApexPulseIcd = 0;
    this.survivalApexPulseTimer = 4.5;
    this.blastApexKillAccum = 0;
    this.barrageApexSalvoCounter = 0;
    this.pendingPostBossRelicPicks = 0;
    this.pendingPostBossShop = false;
    this.pendingWaveAdvanceAfterShop = false;
    this.pendingWaveAdvancePending = false;
    this.pendingRoutePickAfterIntermission = false;
    this.pendingWaveAdvanceAfterEncounter = false;
    this.bossRushOrder = [];

    // Phase 2 systems reset (zero GC TypedArrays cleared in-place)
    this.playerPolarity = POLARITY_SOLAR;
    this.polarityShiftCooldown = 0;
    this.polarityShiftSnapCooldown = 0;
    this.polarityShiftFlashTimer = 0;
    this.polarityAbsorbCount = 0;
    this.polarityAbsorbStreak = 0;
    this.polarityShiftBufferTimer = 0;
    this.polarityAbsorbStreakTimer = 0;
    this.ownedEvolutions = [];
    this.pendingEvolutionChoices = [];
    computeWeaponEvolutionAggregate(this.ownedEvolutions, this.evoAgg);
    this.activeChapterIndex = 0;
    this.activeRouteNodeId = null;
    this.activeRouteEffects = null;
    this.pendingRouteChoices = [];
    this.pendingEncounterId = null;
    this.activeContract = null;
    this.activeContractMetric = null;
    this.lastContractId = null;
    this.nextContractWave = 1;
    this.contractDelayTimer = 4.5;
    this.contractsCompletedCount = 0;
    this.pendingBonusXp = 0;
    this.overdriveShotCounter = 0;
    this.overdriveCoronaTimer = 0;
    this.overdriveAutoPulseTimer = 0;
    this.overdriveSwarmTimer = 0;
    this.overdriveChronoRingTimer = 0;
    this.overdriveExtendUsed = 0;
    this.reaperKillSlashIcd = 0;
    this.tempestArcIcd = 0;
    this.overdriveTempestTimer = 0;
    this.bastionShieldRegenTimer = this.activeHullDef.stats.phaseShieldRegenSec || 12;
    this.bastionAnchorTimer = 0;
    this.bastionDeployed = false;
    this.overdriveBastionTimer = 0;
    this.overdriveBastionDomePulseTimer = 0;
    this.overdriveBastionSpin = 0;
    this.novaCollapseIcd = 0;
    this.novaAbsorbBhIcd = 0;
    this.tacticalSquadTimer = 6.5;
    this.tacticalSquadIndex = 0;
    this.contextualTipsShownMask = 0;
    this.contextualTipScanTimer = 0.35;
    this.contextualTipCooldown = 0;
    this.evoSalvoCounter = 0;
    this.evoPolarityToggle = false;
    this.evoVortexIcd = 0;
    this.evoRampStacks = 0;
    this.evoRampDecayTimer = 0;
    this.pendingEvolutionPicks = 0;
    this.triggeredEvoAt5 = false;
    this.triggeredEvoAt10 = false;
    this.seenEncounterIdsThisRun.clear();
    this.encounterDamagePctBonus = 0;
    this.encounterCritPctBonus = 0;
    this.encounterSpeedPctBonus = 0;
    this.encounterMaxHpPctBonus = 0;
    this.encounterPolarityCounterBonus = 0;
    this.pendingNextWaveEliteMult = 1.0;
    this.activeWaveEncounterEliteMult = 1.0;
    this.sandboxBossCycleIdx = 0;
    this.damageBySource.fill(0);
    this.killsBySource.fill(0);
    this.totalRunDamage = 0;

    this.pendingStarterDrafts = 0;
    this.isStarterDraftActive = false;
    this.activeDraftChoices = [];
    this.banishedUpgrades.clear();
    this.autoTargetActive = false;
    this.autoTargetId = -1;
    this.splitQueueCount = 0;
    this.hatchQueueCount = 0;
    this.sawDeathCount = 0;
    this.gravDeathCount = 0;
    this.minelayerDeathCount = 0;
    this.pulseDeathCount = 0;
    this.riftSpawnCount = 0;
    this.bossSerpentCount = 0;

    // Extended systems reset
    this.aetherDust = 0;
    this.ownedRelics = [];
    this.activeCurses = [];
    this.pendingRelicChoices = [];
    this.shopOffers = [];
    this.shopRelicOffers = [];
    this.shopPurchaseCounts = {};
    this.forgeUseCounts = {};
    this.shopPendingCurseOffer = null;
    this.rerollsLeft = 0;
    this.banishesLeft = 0;
    this.skippedDraftCount = 0;
    this.rerolledThisWave = 0;
    this.phaseShieldLayers = 0;
    this.phaseShieldMax = 0;
    this.tempShield = 0;
    this.grazeFlashTimer = 0;
    this.grazeCount = 0;
    this.grazeStreak = 0;
    this.grazeStreakTimer = 0;
    this.grazeHealCooldown = 0;
    this.tacticalPulseCooldown = 0;
    this.tacticalPulseMaxCooldown = 5.5;
    this.dashBufferTimer = 0;
    this.overdriveBufferTimer = 0;
    this.tacticalPulseBufferTimer = 0;
    this.shieldBreakOverdriveCooldown = 0;
    this.freeOverdriveActive = false;
    this.revivesLeft = 0;
    this.reviveUsedThisBoss = false;
    this.reviveBossComebackCount = 0;
    this.slipstreamHasteTimer = 0;
    this.chainMilestoneBoostTimer = 0;
    this.highestChainMilestone = 0;
    this.chainSkyboltAccum = 0;
    this.chronoWarperTimer = 8.0;
    this.autoAegisTimer = 22.0;
    this.xpSpearCounter = 0;
    this.primaryShotCounter = 0;
    this.stationaryChargeAccum = 0;
    this.stationaryChargeStacks = 0;
    this.levelUpsEarned = 0;
    this.shopTotalPurchases = 0;
    this.manualAimActiveNow = false;
    this.manualAimOnlyRun = true;
    this.bgmSyncTimer = 0;

    this.runBeaconsCaptured = 0;
    this.runRiftsDestroyed = 0;
    this.runElitesKilled = 0;
    this.runFusionsUnlocked = 0;
    this.runBossNoHitStreak = 0;
    this.runTookDamageThisBoss = false;
    this.runDropPodsOpened = 0;
    this.runSlipstreamsPassed = 0;
    this.runEncountersCompleted = 0;
    this.runShopRelicsBought = 0;
    this.runOverdriveActivations = 0;

    this.chainCount = 0;
    this.maxChain = 0;
    this.chainTimer = 0;
    this.chainMaxTimer = 3.2;
    this.overdriveCharge = 0;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.overdriveCooldownTimer = 0;
    this.overdriveDuration = 10 * this.activeHullDef.stats.overdriveDurationMult;
    this.activeAnomaly = null;
    this.bonusRunShards = 0;
    this.treasureCrystalId = -1;
    this.treasureCrystalTimer = 0;
    this.orbitalDropTimer = 0;
    this.gravWarpRippleTimer = 0;
    this.hyperOmegaWaveTimer = 3.2;

    this.spawnAccum = 0;
    this.wallTimer = 4.5;
    this.lastNearWarpCueAt = -10;
    this.vampKillAccum = 0;
    this.vampHealCooldown = 0;
    this.encounteredKindsMask = 0;
    this.lastChainRippleAt = -10;
    this.pendingBossAttack = false;
    this.pendingBossVolley = false;

    resetBuildLevels(this.build);
    this.recomputeAggregates(false);

    const startMaxHp = this.player.maxHp;
    this.player.x = 0;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = -Math.PI * 0.5;
    this.player.hp = startMaxHp;
    this.player.invulnTimer = 1.2;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashDirX = 1;
    this.player.dashDirY = 0;
    this.player.fireTimer = 0;
    this.player.bladeAngle = 0;
    this.player.trailTimer = 0;
    this.player.hitFlash = 0;

    this.enemies.clear();
    this.bullets.clear();
    this.particles.clear();
    this.shockwaves.clear();
    this.pickups.clear();
    this.trails.clear();
    this.grid.clear();
    this.vfx.reset();
    this.enemyTelegraphs.clear();
    this.enemyBullets.clear();
    this.enemyTethers.clear();
    this.prismMines.clear();
    this.arenaFeatures.clear();
    this.damageNumbers.clear();
  }

  private seedInitialSwarm(count: number, minR: number, maxR: number): void {
    const waveCfg = this.getCachedWaveConfig(this.mode === 'title' ? 7 : this.wave);
    const viewDiag = Math.hypot(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const outerCap = Math.min(ARENA_RADIUS - 120, Math.max(maxR, viewDiag * 1.04));
    const innerMin = Math.max(250, Math.min(minR, outerCap - 160));
    const midSplit = innerMin + (outerCap - innerMin) * 0.44;
    const nearCount = Math.floor(count * 0.36);

    for (let i = 0; i < count; i++) {
      const a = Math.random() * TWO_PI;
      let r: number;
      if (i < nearCount) {
        // Near-to-mid ring for immediate engagement
        r = innerMin + Math.random() * (midSplit - innerMin);
      } else {
        // Area-weighted distribution reaching all the way out to the live viewport corners/edges
        const edgeMax = Math.min(outerCap, Math.max(maxR, this.getViewportEdgeDist(a) + 75));
        const bandMin = Math.min(midSplit * 0.86, Math.max(innerMin, edgeMax - 220));
        const t = Math.sqrt(Math.random());
        r = bandMin + t * Math.max(60, edgeMax - bandMin);
      }
      this.resolveArenaSpawnPoint(a, r, 40);
      this.spawnSingleEnemy(this.spawnTmpX, this.spawnTmpY, waveCfg);
    }
  }

  /* ==================== Draft Controls: Apply, Reroll, Banish, Skip ==================== */

  applyUpgrade(id: UpgradeId): void {
    const def = UPGRADE_MAP[id];
    this.build[id] += 1;
    this.recomputeAggregates(true);

    if (id === 'hull') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
    } else if (id === 'infHull') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
    } else if (id === 'phaseShield' && (this.build.phaseShield === 3 || this.build.phaseShield === 5)) {
      this.phaseShieldLayers += 1;
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }

    if (def.isFusion) {
      this.runFusionsUnlocked += 1;
      this.audio.playSynergyFusion();
      this.addTrauma(0.32);
      this.onChroma?.(0.012);
      this.vfx.starbursts.spawn(this.player.x, this.player.y, 130, 0, 0.44, 1.0, 0.86, 0.32);
      this.vfx.starbursts.spawn(this.player.x, this.player.y, 92, Math.PI * 0.25, 0.36, 0.36, 0.94, 1.0);
      const pairNames = def.fusionPair
        ? `${UPGRADE_MAP[def.fusionPair[0]].name} × ${UPGRADE_MAP[def.fusionPair[1]].name}`
        : '双技协同高阶进化';
      this.onBanner?.(`✦ 融合进化 · ${def.name}`, `${pairNames} 已完成高阶融合！`, 'fusion');
    } else {
      this.audio.playCardSelect();
    }

    this.finishCurrentDraftStep();
  }

  getActiveDraftChoices(): readonly UpgradeId[] {
    return this.activeDraftChoices;
  }

  rerollDraft(): boolean {
    if (this.mode !== 'levelup' || this.rerollsLeft <= 0) return false;
    this.rerollsLeft -= 1;
    this.rerolledThisWave += 1;
    const prevSet = new Set<UpgradeId>(this.activeDraftChoices);
    const nextChoices = this.rollUpgradeChoices(prevSet);
    this.activeDraftChoices = nextChoices;
    this.audio.playReroll();
    this.onDraftRerolled?.(nextChoices);
    this.onLevelUpChoices?.(nextChoices, this.isStarterDraftActive);
    return true;
  }

  banishDraftOption(id: UpgradeId): boolean {
    if (this.mode !== 'levelup' || this.banishesLeft <= 0) return false;
    const idx = this.activeDraftChoices.indexOf(id);
    if (idx < 0) return false;
    this.banishesLeft -= 1;
    this.banishedUpgrades.add(id);

    // Replace banished card with 1 fresh candidate if available
    const exclude = new Set<UpgradeId>(this.activeDraftChoices);
    const replacement = this.rollUpgradeChoices(exclude, 1);
    if (replacement.length > 0) {
      this.activeDraftChoices[idx] = replacement[0];
    } else {
      this.activeDraftChoices.splice(idx, 1);
    }
    this.audio.playReroll();
    this.onDraftRerolled?.(this.activeDraftChoices);
    this.onLevelUpChoices?.(this.activeDraftChoices, this.isStarterDraftActive);
    return true;
  }

  skipDraftForDust(): number {
    if (this.mode !== 'levelup') return 0;
    this.skippedDraftCount += 1;
    const gained = this.awardAetherDust(25 + this.wave * 3, this.player.x, this.player.y);
    this.audio.playShopPurchase();
    this.finishCurrentDraftStep();
    return gained;
  }

  openBankedUpgrade(): boolean {
    if (this.mode !== 'playing') return false;

    if (this.pendingLevelUps > 0) {
      let choices = this.activeDraftChoices;
      if (choices.length === 0) {
        choices = this.rollUpgradeChoices();
        if (choices.length === 0) {
          this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
          this.healPlayer(30, true);
          this.onLevelUpBanked?.(this.pendingLevelUps, this.pendingEvolutionPicks, this.level);
          if (this.pendingEvolutionPicks > 0 && this.ownedEvolutions.length < 2) {
            return this.openBankedUpgrade();
          }
          return false;
        }
        this.activeDraftChoices = choices;
      }
      this.isStarterDraftActive = false;
      this.mode = 'levelup';
      this.setMusicMuffledSafe(true);
      this.onLevelUpChoices?.(choices, false);
      return true;
    }

    if (this.pendingEvolutionPicks > 0 && this.ownedEvolutions.length < 2) {
      if (this.pendingEvolutionChoices.length > 0) {
        this.mode = 'evolutionPick';
        this.setMusicMuffledSafe(true);
        this.onEvolutionChoices?.(this.pendingEvolutionChoices);
        return true;
      }
      return this.openWeaponEvolutionPick();
    }

    return false;
  }

  deferCurrentUpgrade(): boolean {
    if (this.mode !== 'levelup' && this.mode !== 'evolutionPick') return false;
    // If the player defers an open starter draft, preserve it in pendingLevelUps without losing the draft!
    if (this.mode === 'levelup' && this.isStarterDraftActive) {
      this.pendingLevelUps += 1;
      this.isStarterDraftActive = false;
    }
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
    if (this.pendingLevelUps > 0 || this.pendingEvolutionPicks > 0) {
      this.onLevelUpBanked?.(this.pendingLevelUps, this.pendingEvolutionPicks, this.level);
    }
    return true;
  }

  private finishCurrentDraftStep(): void {
    const wasStarter = this.isStarterDraftActive;
    if (!wasStarter) {
      this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
    }
    this.isStarterDraftActive = false;
    this.activeDraftChoices = [];
    if (this.mode === 'levelup') {
      if (this.pendingStarterDrafts > 0) {
        this.pendingStarterDrafts -= 1;
        this.isStarterDraftActive = true;
        const nextChoices = this.rollUpgradeChoices();
        if (nextChoices.length > 0) {
          this.activeDraftChoices = nextChoices;
          this.onLevelUpChoices?.(nextChoices, true);
          return;
        }
        this.isStarterDraftActive = false;
      }
      if (this.pendingLevelUps > 0) {
        const nextChoices = this.rollUpgradeChoices();
        if (nextChoices.length > 0) {
          this.activeDraftChoices = nextChoices;
          this.onLevelUpChoices?.(nextChoices, false);
          return;
        }
        this.pendingLevelUps = 0;
        this.healPlayer(30, true);
      }
      if (this.pendingEvolutionPicks > 0 && this.ownedEvolutions.length < 2) {
        if (this.pendingEvolutionChoices.length > 0) {
          this.mode = 'evolutionPick';
          this.setMusicMuffledSafe(true);
          this.onEvolutionChoices?.(this.pendingEvolutionChoices);
          return;
        }
        if (this.openWeaponEvolutionPick()) {
          return;
        }
      }
      this.mode = 'playing';
      this.setMusicMuffledSafe(false);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.75);
      const sw = this.theme.shockwaveColor;
      this.shockwaves.spawn(this.player.x, this.player.y, 14, 210, 14, 0.35, sw[0], sw[1], sw[2], 0.9);
    }
  }

  /* ==================== Relics, Curses & Intermission Astral Shop / Forge ==================== */

  private grantRelicInternal(relicId: RelicId, notify = true): boolean {
    if (!isRelicId(relicId) || this.ownedRelics.includes(relicId)) return false;
    const prevReviveCharges = this.relicAgg.reviveCharges;
    this.ownedRelics.push(relicId);
    this.recomputeAggregates(notify);
    const addedRevives = this.relicAgg.reviveCharges - prevReviveCharges;
    if (addedRevives > 0) {
      this.revivesLeft += addedRevives;
    }
    const def = getRelicDef(relicId);
    if (def.effects.wavePhaseShieldCharges) {
      this.phaseShieldLayers += def.effects.wavePhaseShieldCharges;
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }
    if (notify) {
      this.audio.playRelicAcquire();
      this.onRelicAcquired?.(relicId);
      this.onBanner?.(`⬡ 奇物入库 · ${def.name}`, def.flavor, 'fusion');
    }
    return true;
  }

  pickRelic(relicId: RelicId): boolean {
    if (this.mode !== 'relicPick') return false;
    if (this.pendingRelicChoices.length > 0 && !this.pendingRelicChoices.includes(relicId)) {
      return false;
    }
    if (!this.grantRelicInternal(relicId, true)) return false;
    this.pendingRelicChoices = [];
    this.pendingPostBossRelicPicks = Math.max(0, this.pendingPostBossRelicPicks - 1);
    this.beginNextPostWaveStep();
    return true;
  }

  skipRelicPick(): void {
    if (this.mode !== 'relicPick') return;
    this.pendingRelicChoices = [];
    this.pendingPostBossRelicPicks = Math.max(0, this.pendingPostBossRelicPicks - 1);
    this.awardAetherDust(35 + this.wave * 4, this.player.x, this.player.y);
    this.audio.playShopPurchase();
    this.beginNextPostWaveStep();
  }

  openIntermissionShop(): void {
    this.mode = 'shop';
    this.setMusicMuffledSafe(true);
    this.shopOffers = buildShopOffers(
      this.wave,
      this.shopPurchaseCounts,
      this.metaBonuses.forgeDiscountPct,
      this.ownedRelics,
    );
    const relicPicks = rollRelicChoices(
      this.ownedRelics,
      this.runRng,
      3,
      this.wave,
    );
    const discountMult = Math.max(0.55, 1 - this.metaBonuses.forgeDiscountPct);
    const waveFactor = 1 + Math.max(0, this.wave - 1) * 0.03;
    this.shopRelicOffers = relicPicks.map((relicId) => {
      const def = getRelicDef(relicId);
      return {
        relicId,
        price: Math.max(25, Math.round(def.shopPrice * waveFactor * discountMult)),
        sold: false,
      };
    });
    this.shopPendingCurseOffer = rollShopCurseOffer(this.activeCurses, this.runRng);
    this.onShopOpened?.(this.shopOffers, this.shopPendingCurseOffer);
  }

  buyShopRelic(relicId: RelicId): boolean {
    const offer = this.shopRelicOffers.find((o) => o.relicId === relicId);
    if (!offer || offer.sold) return false;
    if (this.ownedRelics.includes(relicId)) {
      offer.sold = true;
      return false;
    }
    if (this.aetherDust < offer.price) return false;
    this.aetherDust -= offer.price;
    offer.sold = true;
    this.runShopRelicsBought += 1;
    this.shopTotalPurchases += 1;
    this.grantRelicInternal(relicId, true);
    this.audio.playShopPurchase();
    return true;
  }

  buyShopItem(itemId: ShopItemId): ShopActionResult {
    const offer = this.shopOffers.find((o) => o.itemId === itemId);
    const def = SHOP_ITEM_MAP[itemId];
    if (!offer || !def) {
      return { ok: false, message: '该商品当前不在货架中' };
    }
    if (offer.remaining <= 0) {
      return { ok: false, message: '本轮补给已售罄' };
    }
    if (this.aetherDust < offer.price) {
      return { ok: false, message: `星尘碎屑不足（需要 ${offer.price}）` };
    }

    const p = def.payload;
    let acquiredRelicId: RelicId | undefined;

    if (p.relicRarity) {
      const picked = pickRandomUnownedRelic(this.ownedRelics, this.runRng, p.relicRarity);
      if (!picked) {
        return { ok: false, message: '该稀有度奇物已全部持有' };
      }
      this.aetherDust -= offer.price;
      this.grantRelicInternal(picked, true);
      this.runShopRelicsBought += 1;
      acquiredRelicId = picked;
    } else {
      this.aetherDust -= offer.price;
      if (p.healRatio && !this.curseAgg.disableHealPacks) {
        const healAmt = Math.round(this.player.maxHp * p.healRatio);
        this.healPlayer(healAmt, false);
      }
      if (p.phaseShieldCharges) {
        this.phaseShieldLayers += p.phaseShieldCharges;
        this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
      }
      if (p.rerollCharges) {
        this.rerollsLeft += p.rerollCharges;
      }
      if (p.banishCharges) {
        this.banishesLeft += p.banishCharges;
      }
      if (p.overdriveFill) {
        this.overdriveCharge = Math.min(100, this.overdriveCharge + p.overdriveFill * 100);
      }
      if (p.xpProgressRatio) {
        this.xp += Math.round(this.xpToNext * p.xpProgressRatio);
        let gainedLv = 0;
        while (this.xp >= this.xpToNext) {
          this.xp -= this.xpToNext;
          this.level += 1;
          this.levelUpsEarned += 1;
          this.xpToNext = this.calcXpToNext(this.level);
          this.pendingLevelUps += 1;
          gainedLv++;
          if (!this.triggeredEvoAt5 && this.level >= WEAPON_EVOLUTION_LEVELS[0] && this.ownedEvolutions.length < 2) {
            this.triggeredEvoAt5 = true;
            this.pendingEvolutionPicks += 1;
          }
          if (!this.triggeredEvoAt10 && this.level >= WEAPON_EVOLUTION_LEVELS[1] && this.ownedEvolutions.length < 2) {
            this.triggeredEvoAt10 = true;
            this.pendingEvolutionPicks += 1;
          }
        }
        if (gainedLv > 0) {
          this.onLevelUpBanked?.(this.pendingLevelUps, this.pendingEvolutionPicks, this.level);
        }
      }
      this.audio.playShopPurchase();
    }

    offer.remaining = Math.max(0, offer.remaining - 1);
    offer.boughtThisVisit += 1;
    this.shopPurchaseCounts[itemId] = (this.shopPurchaseCounts[itemId] ?? 0) + 1;
    this.shopTotalPurchases += 1;
    offer.price = getShopItemPrice(
      itemId,
      this.wave,
      this.shopPurchaseCounts[itemId],
      this.metaBonuses.forgeDiscountPct,
    );

    return {
      ok: true,
      message: acquiredRelicId
        ? `已获取奇物【${getRelicDef(acquiredRelicId).name}】`
        : `已购入【${def.name}】`,
      acquiredRelicId,
    };
  }

  useForgeAction(actionId: ForgeActionId, targetId?: string): ShopActionResult {
    const def = FORGE_ACTION_MAP[actionId];
    if (!def) return { ok: false, message: '未知熔炉操作' };
    if (this.wave < def.minWave) {
      return { ok: false, message: `需抵达第 ${def.minWave} 波解锁` };
    }
    const priorUses = this.forgeUseCounts[actionId] ?? 0;
    const price = getForgeActionPrice(actionId, this.wave, priorUses, this.metaBonuses.forgeDiscountPct);
    if (this.aetherDust < price) {
      return { ok: false, message: `星尘碎屑不足（需要 ${price}）` };
    }

    if (actionId === 'starUp') {
      const uid = targetId as UpgradeId | undefined;
      if (!uid || !UPGRADE_MAP[uid]) {
        return { ok: false, message: '请选择需要升星的已解锁协议' };
      }
      const uDef = UPGRADE_MAP[uid];
      if (uDef.isFusion || this.build[uid] <= 0 || this.build[uid] >= uDef.maxLevel) {
        return { ok: false, message: '该协议不可通过熔炉升星' };
      }
      this.aetherDust -= price;
      this.build[uid] += 1;
      if (uid === 'phaseShield' && (this.build.phaseShield === 3 || this.build.phaseShield === 5)) {
        this.phaseShieldLayers += 1;
        this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
      }
      this.recomputeAggregates(true);
      this.forgeUseCounts[actionId] = priorUses + 1;
      this.shopTotalPurchases += 1;
      this.audio.playShopPurchase();
      return { ok: true, message: `【${uDef.name}】已升至 LV ${this.build[uid]}`, upgradedId: uid };
    }

    if (actionId === 'targetedFusion') {
      const uid = targetId as UpgradeId | undefined;
      if (!uid || !UPGRADE_MAP[uid] || !isFusionUnlocked(uid, this.build)) {
        return { ok: false, message: '未满足该高阶融合的前置双技条件' };
      }
      this.aetherDust -= price;
      this.build[uid] = 1;
      this.runFusionsUnlocked += 1;
      this.recomputeAggregates(true);
      this.forgeUseCounts[actionId] = priorUses + 1;
      this.shopTotalPurchases += 1;
      this.audio.playSynergyFusion();
      return { ok: true, message: `✦ 已铸造高阶融合【${UPGRADE_MAP[uid].name}】`, upgradedId: uid };
    }

    if (actionId === 'relicReforge') {
      const sacrificeId =
        targetId && isRelicId(targetId) && this.ownedRelics.includes(targetId)
          ? targetId
          : this.ownedRelics.find((id) => getRelicDef(id).rarity === 'common');
      if (!sacrificeId || getRelicDef(sacrificeId).rarity !== 'common') {
        return { ok: false, message: '需要持有至少 1 件常规奇物作为熔铸材料' };
      }
      const upgraded = pickRandomUnownedRelic(this.ownedRelics, this.runRng, 'rare');
      if (!upgraded) {
        return { ok: false, message: '已无未拥有的高阶奇物可熔铸' };
      }
      this.aetherDust -= price;
      const rmIdx = this.ownedRelics.indexOf(sacrificeId);
      if (rmIdx >= 0) this.ownedRelics.splice(rmIdx, 1);
      this.grantRelicInternal(upgraded, true);
      this.forgeUseCounts[actionId] = priorUses + 1;
      this.shopTotalPurchases += 1;
      return {
        ok: true,
        message: `熔铸升阶成功 →【${getRelicDef(upgraded).name}】`,
        acquiredRelicId: upgraded,
      };
    }

    if (actionId === 'cursePurge') {
      const cid =
        targetId && isCurseId(targetId) && this.activeCurses.includes(targetId)
          ? targetId
          : this.activeCurses[0];
      if (!cid) {
        return { ok: false, message: '当前没有已签署的禁忌契约' };
      }
      this.aetherDust -= price;
      const rmIdx = this.activeCurses.indexOf(cid);
      if (rmIdx >= 0) this.activeCurses.splice(rmIdx, 1);
      this.recomputeAggregates(false);
      this.forgeUseCounts[actionId] = priorUses + 1;
      this.shopTotalPurchases += 1;
      this.audio.playShopPurchase();
      return { ok: true, message: `已剥离禁忌契约【${getCurseDef(cid).name}】`, purgedCurseId: cid };
    }

    return { ok: false, message: '操作不可用' };
  }

  acceptShopCurse(curseId: CurseId): boolean {
    if (!isCurseId(curseId) || this.activeCurses.includes(curseId)) return false;
    this.activeCurses.push(curseId);
    if (this.shopPendingCurseOffer === curseId) {
      this.shopPendingCurseOffer = null;
    }
    this.recomputeAggregates(false);
    const def = getCurseDef(curseId);
    if (def.upside.wavePhaseShieldCharges) {
      this.phaseShieldLayers += def.upside.wavePhaseShieldCharges;
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }
    // Signing bonus Aether Dust so taking a pact has instant shop buying power!
    this.awardAetherDust(55);
    this.audio.playCurseAccept();
    this.onCurseAccepted?.(curseId);
    return true;
  }

  closeIntermissionShop(): void {
    if (this.mode !== 'shop') return;
    if (this.activeRouteNodeId === 'black_market') {
      this.activeRouteNodeId = null;
    }
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.2);
    if (this.pendingWaveAdvanceAfterShop) {
      this.pendingWaveAdvanceAfterShop = false;
      this.pendingWaveAdvancePending = true;
      this.beginNextPostWaveStep();
    }
  }

  private beginNextPostWaveStep(): void {
    if (this.pendingPostBossRelicPicks > 0) {
      const choices = rollRelicChoices(this.ownedRelics, this.runRng, 3, this.wave);
      if (choices.length > 0) {
        this.pendingRelicChoices = choices;
        this.mode = 'relicPick';
        this.setMusicMuffledSafe(true);
        this.onRelicChoices?.(choices);
        return;
      }
      this.pendingPostBossRelicPicks = 0;
    }

    if (this.pendingPostBossShop) {
      this.pendingPostBossShop = false;
      this.pendingWaveAdvanceAfterShop = true;
      this.openIntermissionShop();
      return;
    }

    if (this.pendingRoutePickAfterIntermission) {
      this.pendingRoutePickAfterIntermission = false;
      const pair = rollSectorRouteChoices(this.wave, this.runRng);
      this.pendingRouteChoices = [pair[0].id, pair[1].id];
      this.mode = 'routePick';
      this.setMusicMuffledSafe(true);
      this.onRouteChoices?.(this.wave + 1, this.pendingRouteChoices);
      return;
    }

    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    if (this.pendingWaveAdvancePending) {
      this.pendingWaveAdvancePending = false;
      this.advanceToWave(this.wave + 1);
    }
  }

  /* ==================== Phase 2 Public APIs: Polarity, Evolutions, Routes, Encounters, Telemetry & Sandbox ==================== */

  togglePolarity(): boolean {
    if (this.mode !== 'playing' || this.polarityShiftCooldown > 0) return false;
    this.playerPolarity =
      this.playerPolarity === POLARITY_SOLAR ? POLARITY_ASTRAL : POLARITY_SOLAR;
    this.polarityShiftCooldown = 0.18;
    this.polarityShiftFlashTimer = 0.28;
    this.audio.playPolarityShift(this.playerPolarity);
    this.onPolarityChanged?.(this.playerPolarity);

    const p = this.player;
    const isSolar = this.playerPolarity === POLARITY_SOLAR;
    const colMain = isSolar ? COL_POLARITY_SOLAR : COL_POLARITY_ASTRAL;
    const colAlt = isSolar ? COL_POLARITY_SOLAR_ALT : COL_POLARITY_ASTRAL_ALT;

    // Crisp chromatic phase-flip ring & sparks
    this.shockwaves.spawn(p.x, p.y, 12, 74, 8, 0.2, colMain[0], colMain[1], colMain[2], 0.92);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TWO_PI + this.simTime;
      const spd = 150 + Math.random() * 140;
      const c = (k & 1) === 0 ? colMain : colAlt;
      this.particles.spawn(p.x, p.y, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 4.6, 0.22, c[0], c[1], c[2], 0.96, PARTICLE_SPARK);
    }

    // Phase Shift Snap (相移瞬爆): absorbs matching-polarity bullets within 155px on 2.0s CD!
    if (this.polarityShiftSnapCooldown <= 0) {
      this.polarityShiftSnapCooldown = 2.0;
      const absorbed = this.enemyBullets.absorbMatchingBulletsInRadius(
        p.x,
        p.y,
        155,
        this.playerPolarity,
        this.onPolarityAbsorbBound,
      );
      this.shockwaves.spawn(p.x, p.y, 18, 155, 14, 0.3, colMain[0], colMain[1], colMain[2], 0.98);
      this.shockwaves.spawn(p.x, p.y, 10, 118, 8, 0.24, colAlt[0], colAlt[1], colAlt[2], 0.9);
      this.emitSpaceRipple(p.x, p.y, 155, absorbed > 0 ? 0.85 : 0.48, isSolar ? 0.11 : 0.54, true);
      if (absorbed > 0) {
        this.vfx.starbursts.spawn(p.x, p.y, 92, p.angle, 0.26, colMain[0], colMain[1], colMain[2]);
        this.addTrauma(Math.min(0.32, 0.14 + absorbed * 0.03));
        this.onChroma?.(0.0065);
      }
    }

    return true;
  }

  private handlePolarityAbsorb(bx: number, by: number, polarity: number): void {
    this.polarityAbsorbCount += 1;
    this.polarityAbsorbStreak += 1;
    this.polarityAbsorbStreakTimer = 4.0;
    if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + 4.5);
    }
    this.audio.playPolarityAbsorb(this.polarityAbsorbStreak, bx);
    this.damageNumbers.spawn(bx, by - 12, this.polarityAbsorbStreak, DMG_NUM_GRAZE);
    this.advanceContractProgress('polarity_absorb', 1);

    const isSolar = polarity === POLARITY_SOLAR;
    const colMain = isSolar ? COL_POLARITY_SOLAR : COL_POLARITY_ASTRAL;
    const colAlt = isSolar ? COL_POLARITY_SOLAR_ALT : COL_POLARITY_ASTRAL_ALT;

    this.shockwaves.spawn(bx, by, 6, 48, 6, 0.2, colMain[0], colMain[1], colMain[2], 0.94);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TWO_PI + Math.random() * 0.4;
      const spd = 160 + Math.random() * 190;
      const c = (k & 1) === 0 ? colMain : colAlt;
      this.particles.spawn(bx, by, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 4.8, 0.24, c[0], c[1], c[2], 0.98, PARTICLE_SPARK);
    }

    this.fireCounterLance(bx, by);

    // Bipolar Resonance Surge: every 5 matching-polarity bullets absorbed erupts into a 320px dual-spectrum storm!
    this.polarityResonanceCounter += 1;
    if (this.polarityResonanceCounter >= 5) {
      this.polarityResonanceCounter = 0;
      this.triggerPolarityResonanceSurge(this.player.x, this.player.y);
    }

    // Nova-X (`polarityAbsorbMicroBlackhole`): absorbing a matching-polarity bullet unleashes a mini gravity collapse pulse / micro-blackhole!
    if (this.activeHullDef.stats.polarityAbsorbMicroBlackhole && this.novaAbsorbBhIcd <= 0) {
      this.novaAbsorbBhIcd = 0.28;
      const p = this.player;
      const fx = p.x + Math.cos(p.angle) * 145;
      const fy = p.y + Math.sin(p.angle) * 145;
      const pullR = 160 * this.getSkillRadiusMult();
      const bhDmg = this.getPrimaryDamage() * 1.15;
      this.vfx.singularities.spawn(fx, fy, 0, 0, pullR, 26, 1.15, 640, bhDmg, 0, 0, 0.35, 0);
      this.shockwaves.spawn(bx, by, 10, pullR * 0.72, 10, 0.28, 0.66, 0.28, 1.0, 0.94);
      this.applyGravityPullImpulse(bx, by, pullR * 0.8, 320);
      this.applyCircleDamage(bx, by, pullR * 0.7, bhDmg * 0.55, 0.9, 0, false, 0, false, DMG_SRC_POLARITY_COUNTER);
    }
  }

  private triggerPolarityResonanceSurge(cx: number, cy: number): void {
    const surgeRadius = 320;
    const cleared = this.enemyBullets.clearRadius(cx, cy, surgeRadius);
    if (cleared > 0) {
      this.polarityAbsorbCount += cleared;
    }

    // Dual-spectrum shockwaves, photon pulse & twin-polarity crystal sparks
    this.shockwaves.spawn(cx, cy, 18, surgeRadius, 20, 0.44, COL_POLARITY_SOLAR[0], COL_POLARITY_SOLAR[1], COL_POLARITY_SOLAR[2], 0.98);
    this.shockwaves.spawn(cx, cy, 12, surgeRadius * 0.84, 14, 0.36, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2], 0.96);
    this.vfx.spawnPhotonWave(cx, cy, surgeRadius, 0.68, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2], 3.8);
    this.vfx.starbursts.spawn(cx, cy, 136, this.player.angle, 0.34, COL_POLARITY_SOLAR[0], COL_POLARITY_SOLAR[1], COL_POLARITY_SOLAR[2]);
    this.emitSpaceRipple(cx, cy, surgeRadius, 0.92, 0.56, true);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TWO_PI + Math.random() * 0.25;
      const spd = 220 + Math.random() * 260;
      const c = (k & 1) === 0 ? COL_POLARITY_SOLAR : COL_POLARITY_ASTRAL;
      this.particles.spawn(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 6.2, 0.36, c[0], c[1], c[2], 0.98, PARTICLE_SPARK);
    }

    // Shockwave damage inside the 320px storm core
    const stormDmg = (this.getPrimaryDamage() * 2.1 + 40 + this.level * 5) * this.getChainDamageBonus();
    this.carveShockwave(cx, cy, surgeRadius, stormDmg, 520, true, DMG_SRC_POLARITY_COUNTER);

    // Fire 8 high-damage homing Counter-Lances fanning outward toward high-priority targets
    const routeCounterMult = this.activeRouteEffects?.polarityCounterDamageMult ?? 1.0;
    const lanceDmg =
      this.getPrimaryDamage() *
      2.75 *
      this.hullMasteryBonuses.absorbCounterDamageMult *
      routeCounterMult *
      (1 + this.encounterPolarityCounterBonus);
    const primaryTargetIdx = this.findHighPriorityEnemy(cx, cy, 780);
    const baseAngle =
      primaryTargetIdx >= 0
        ? Math.atan2(this.enemies.y[primaryTargetIdx] - cy, this.enemies.x[primaryTargetIdx] - cx)
        : this.player.angle;
    const lanceSpd = 1240;
    for (let k = 0; k < 8; k++) {
      const ang = baseAngle + (k / 8) * TWO_PI;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      this.bullets.spawn(
        cx + ca * 24,
        cy + sa * 24,
        ca * lanceSpd,
        sa * lanceSpd,
        ang,
        74,
        13,
        lanceDmg,
        1.7,
        1.4,
        4,
        BULLET_PIERCE,
        WEAPON_COUNTER_LANCE,
        BULLET_FLAG_HOMING | BULLET_FLAG_REFRACTED,
      );
    }

    (this.audio as unknown as { playPolaritySurge?: () => void }).playPolaritySurge?.();
    this.addTrauma(0.45);
    this.onChroma?.(0.011);
    this.onBanner?.('⚡ 双极共鸣风暴', '吸干 320px 弹幕 · 8 道追踪反击光矛齐射！', 'default');
  }

  private fireCounterLance(originX: number, originY: number): void {
    const p = this.player;
    const targetIdx = this.findHighPriorityEnemy(p.x, p.y, 640);
    const ang =
      targetIdx >= 0
        ? Math.atan2(this.enemies.y[targetIdx] - originY, this.enemies.x[targetIdx] - originX)
        : p.angle;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const routeCounterMult = this.activeRouteEffects?.polarityCounterDamageMult ?? 1.0;
    const dmg =
      this.getPrimaryDamage() *
      2.4 *
      this.hullMasteryBonuses.absorbCounterDamageMult *
      routeCounterMult *
      (1 + this.encounterPolarityCounterBonus);
    const spd = 1180;
    this.bullets.spawn(
      originX,
      originY,
      ca * spd,
      sa * spd,
      ang,
      68,
      12,
      dmg,
      1.6,
      1.25,
      3,
      BULLET_PIERCE,
      WEAPON_COUNTER_LANCE,
      BULLET_FLAG_HOMING | BULLET_FLAG_REFRACTED,
    );
    this.audio.playCounterLance(originX);
  }

  private findHighPriorityEnemy(px: number, py: number, maxDist: number): number {
    const e = this.enemies;
    if (e.count === 0) return -1;
    // Prefer active Boss if within range
    if (
      this.activeCoreIndex >= 0 &&
      this.activeCoreIndex < e.count &&
      e.hp[this.activeCoreIndex] > 0
    ) {
      const bdx = e.x[this.activeCoreIndex] - px;
      const bdy = e.y[this.activeCoreIndex] - py;
      if (bdx * bdx + bdy * bdy <= maxDist * maxDist) {
        return this.activeCoreIndex;
      }
    }

    let bestIdx = -1;
    let bestScore = Infinity;
    const minCx = this.grid.cellX(px - maxDist);
    const maxCx = this.grid.cellX(px + maxDist);
    const minCy = this.grid.cellY(py - maxDist);
    const maxCy = this.grid.cellY(py + maxDist);
    const maxSq = maxDist * maxDist;
    const head = this.grid.head;
    const next = this.grid.next;

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const dx = e.x[idx] - px;
            const dy = e.y[idx] - py;
            const d2 = dx * dx + dy * dy;
            if (d2 <= maxSq) {
              // Favor opposite-polarity enemies, elites, and dangerous ranged units
              let weight = 1.0;
              if (e.polarity[idx] !== POLARITY_NONE && e.polarity[idx] !== this.playerPolarity) {
                weight *= 0.42;
              }
              if (e.isElite[idx] !== 0) weight *= 0.55;
              const score = d2 * weight;
              if (score < bestScore) {
                bestScore = score;
                bestIdx = idx;
              }
            }
          }
          idx = next[idx];
        }
      }
    }
    return bestIdx;
  }

  private openWeaponEvolutionPick(): boolean {
    const choices = rollWeaponEvolutionChoices(this.ownedEvolutions, this.runRng, 3);
    if (choices.length === 0) return false;
    this.pendingEvolutionChoices = choices.map((c) => c.id);
    this.mode = 'evolutionPick';
    this.setMusicMuffledSafe(true);
    this.onEvolutionChoices?.(this.pendingEvolutionChoices);
    return true;
  }

  pickWeaponEvolution(id: WeaponEvolutionId): boolean {
    if (this.mode !== 'evolutionPick') return false;
    if (this.ownedEvolutions.includes(id)) return false;
    if (this.pendingEvolutionChoices.length > 0 && !this.pendingEvolutionChoices.includes(id)) {
      return false;
    }
    const def = getWeaponEvolutionDef(id);
    this.ownedEvolutions.push(id);
    computeWeaponEvolutionAggregate(this.ownedEvolutions, this.evoAgg);
    this.pendingEvolutionPicks = Math.max(0, this.pendingEvolutionPicks - 1);
    this.pendingEvolutionChoices = [];

    this.audio.playEvolutionUnlock();
    this.addTrauma(0.35);
    this.onChroma?.(0.011);
    this.vfx.starbursts.spawn(this.player.x, this.player.y, 136, 0, 0.44, COL_EVO_MAGENTA[0], COL_EVO_MAGENTA[1], COL_EVO_MAGENTA[2]);
    this.shockwaves.spawn(this.player.x, this.player.y, 16, 260, 18, 0.4, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.96);
    this.onBanner?.(`✧ 主炮进化 · ${def.name}`, def.flavor, 'fusion');

    if (this.pendingLevelUps > 0) {
      this.mode = 'playing';
      if (this.openBankedUpgrade()) return true;
    }
    if (this.pendingEvolutionPicks > 0 && this.ownedEvolutions.length < 2) {
      if (this.openWeaponEvolutionPick()) return true;
    }

    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);
    return true;
  }

  setAutoCruiseRoutes(enabled: boolean): void {
    this.autoCruiseRoutes = Boolean(enabled);
    if (this.autoCruiseRoutes && this.mode === 'routePick') {
      const autoPick = this.pendingRouteChoices[0] ?? 'mineral_vein';
      this.selectSectorRoute(autoPick);
    }
  }

  selectSectorRoute(routeId: SectorRouteNodeId): void {
    if (this.mode !== 'routePick') return;
    const def = getSectorRouteNodeDef(routeId);
    this.pendingRouteChoices = [];
    this.audio.playSectorWarp();

    if (def.effects.immediateAction === 'open_shop') {
      this.activeRouteNodeId = def.id;
      this.activeRouteEffects = null;
      this.pendingWaveAdvanceAfterShop = true;
      this.openIntermissionShop();
      return;
    }

    if (def.effects.immediateAction === 'trigger_encounter') {
      this.activeRouteNodeId = def.id;
      this.activeRouteEffects = null;
      this.pendingWaveAdvanceAfterEncounter = true;
      this.triggerDeepSpaceEncounter();
      return;
    }

    this.activeRouteNodeId = def.id;
    this.activeRouteEffects = def.effects;
    this.pendingWaveAdvancePending = false;
    this.recomputeDerivedPlayerCaps();
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.advanceToWave(this.wave + 1, `航道：${def.name} · ${def.rewardTag}`);
  }

  private grantActiveRouteClearRewards(): void {
    const eff = this.activeRouteEffects;
    if (eff) {
      if (eff.clearBonusShards && eff.clearBonusShards > 0) {
        this.bonusRunShards += eff.clearBonusShards;
      }
      if (eff.clearBonusDust && eff.clearBonusDust > 0) {
        this.awardAetherDust(eff.clearBonusDust, this.player.x, this.player.y);
      }
      if (eff.clearRelicDraftCount && eff.clearRelicDraftCount > 0) {
        this.pendingPostBossRelicPicks += eff.clearRelicDraftCount;
      }
    }
    this.activeRouteNodeId = null;
    this.activeRouteEffects = null;
    this.recomputeDerivedPlayerCaps();
  }

  private applyActiveRouteWaveStart(): void {
    const eff = this.activeRouteEffects;
    if (!eff) return;

    if (eff.extraDropPods && eff.extraDropPods > 0) {
      const cap = getArenaFeatureCap(FEATURE_DROP_POD, this.activeAnomaly, this.challengeMods, this.activeRouteNodeId);
      for (let k = 0; k < eff.extraDropPods && this.arenaFeatures.countByKind(FEATURE_DROP_POD) < cap; k++) {
        spawnDropPodFeature(this.arenaFeatures, this.wave, this.player.x, this.player.y, ARENA_RADIUS, this.runRng);
      }
    }
    if (eff.extraBeacons && eff.extraBeacons > 0) {
      const cap = getArenaFeatureCap(FEATURE_BEACON, this.activeAnomaly, this.challengeMods, this.activeRouteNodeId);
      for (let k = 0; k < eff.extraBeacons && this.arenaFeatures.countByKind(FEATURE_BEACON) < cap; k++) {
        spawnSafeArenaFeature(this.arenaFeatures, FEATURE_BEACON, this.player.x, this.player.y, 260, 680, ARENA_RADIUS, 96, 42, 0, this.runRng, 1);
      }
    }
    if (eff.extraRefractPillars && eff.extraRefractPillars > 0) {
      const cap = getArenaFeatureCap(FEATURE_REFRACT_PILLAR, this.activeAnomaly, this.challengeMods, this.activeRouteNodeId);
      const pillarHp = 260 + this.wave * 32;
      for (let k = 0; k < eff.extraRefractPillars && this.arenaFeatures.countByKind(FEATURE_REFRACT_PILLAR) < cap; k++) {
        spawnSafeArenaFeature(this.arenaFeatures, FEATURE_REFRACT_PILLAR, this.player.x, this.player.y, 220, 560, ARENA_RADIUS, 34, 58, pillarHp, this.runRng);
      }
    }
    if (eff.extraVoidRifts && eff.extraVoidRifts > 0) {
      const cap = getArenaFeatureCap(FEATURE_VOID_RIFT, this.activeAnomaly, this.challengeMods, this.activeRouteNodeId);
      const riftHp = 195 + this.wave * 36;
      for (let k = 0; k < eff.extraVoidRifts && this.arenaFeatures.countByKind(FEATURE_VOID_RIFT) < cap; k++) {
        spawnSafeArenaFeature(this.arenaFeatures, FEATURE_VOID_RIFT, this.player.x, this.player.y, 400, 780, ARENA_RADIUS, 44, 36, riftHp, this.runRng, 1, 2.5 + k * 0.8);
      }
    }
    if (eff.extraSlipstreams && eff.extraSlipstreams > 0) {
      const cap = getArenaFeatureCap(FEATURE_SLIPSTREAM, this.activeAnomaly, this.challengeMods, this.activeRouteNodeId);
      for (let k = 0; k < eff.extraSlipstreams && this.arenaFeatures.countByKind(FEATURE_SLIPSTREAM) < cap; k++) {
        spawnSafeArenaFeature(this.arenaFeatures, FEATURE_SLIPSTREAM, this.player.x, this.player.y, 240, 620, ARENA_RADIUS, 58, 54, 0, this.runRng);
      }
    }
    if (eff.startOverdriveFillPct && eff.startOverdriveFillPct > 0 && !this.overdriveActive) {
      this.overdriveCharge = Math.max(this.overdriveCharge, Math.min(100, eff.startOverdriveFillPct * 100));
    }
  }

  private triggerDeepSpaceEncounter(): void {
    const enc = rollEncounter(this.wave, this.runRng, this.seenEncounterIdsThisRun);
    this.seenEncounterIdsThisRun.add(enc.id);
    this.pendingEncounterId = enc.id;
    this.mode = 'encounter';
    this.setMusicMuffledSafe(true);
    this.onEncounterTriggered?.(enc.id);
  }

  resolveEncounterChoice(
    choiceIndex: number,
  ): { ok: boolean; summary: string; triggeredRelicPick?: boolean; triggeredShop?: boolean } {
    if (this.mode !== 'encounter' || !this.pendingEncounterId) {
      return { ok: false, summary: '当前没有待处理的深空奇遇' };
    }
    const enc = getEncounterDef(this.pendingEncounterId);
    const choice = enc.choices[choiceIndex];
    if (!choice) {
      return { ok: false, summary: '无效的奇遇抉择' };
    }
    if (choice.minDustCost && this.aetherDust < choice.minDustCost) {
      return { ok: false, summary: `星尘碎屑不足（需要 ${choice.minDustCost}）` };
    }

    const eff = choice.effect;
    const notes: string[] = [];

    if (eff.dustDelta) {
      if (eff.dustDelta < 0) {
        const cost = Math.abs(eff.dustDelta);
        if (this.aetherDust < cost) {
          return { ok: false, summary: `星尘碎屑不足（需要 ${cost}）` };
        }
        this.aetherDust -= cost;
      } else {
        this.awardAetherDust(eff.dustDelta);
      }
    }
    if (eff.shardsDelta) {
      this.bonusRunShards = Math.max(0, this.bonusRunShards + eff.shardsDelta);
    }
    if (eff.maxHpPctDelta) {
      this.encounterMaxHpPctBonus = Math.max(-0.55, this.encounterMaxHpPctBonus + eff.maxHpPctDelta);
      this.recomputeDerivedPlayerCaps();
    }
    if (eff.hpPctDelta) {
      if (eff.hpPctDelta > 0) {
        if (!this.curseAgg.disableHealPacks) {
          this.healPlayer(Math.round(this.player.maxHp * eff.hpPctDelta), true);
        }
      } else {
        const dmg = Math.round(this.player.maxHp * Math.abs(eff.hpPctDelta));
        this.player.hp = Math.max(1, this.player.hp - dmg);
      }
    }
    if (eff.phaseShieldDelta) {
      this.phaseShieldLayers = Math.max(0, this.phaseShieldLayers + eff.phaseShieldDelta);
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }
    if (eff.grantRandomRelicRarity) {
      const picked = pickRandomUnownedRelic(this.ownedRelics, this.runRng, eff.grantRandomRelicRarity);
      if (picked) {
        this.grantRelicInternal(picked, true);
        notes.push(`获得奇物【${getRelicDef(picked).name}】`);
      }
    }
    if (eff.grantCurse) {
      const cid: CurseId | null =
        eff.grantCurse === 'random'
          ? rollShopCurseOffer(this.activeCurses, this.runRng)
          : isCurseId(eff.grantCurse) && !this.activeCurses.includes(eff.grantCurse)
            ? eff.grantCurse
            : null;
      if (cid) {
        this.activeCurses.push(cid);
        this.recomputeAggregates(false);
        this.audio.playCurseAccept();
        this.onCurseAccepted?.(cid);
        notes.push(`签下契约【${getCurseDef(cid).name}】`);
      }
    }
    if (eff.purgeCurse && this.activeCurses.length > 0) {
      const removed = this.activeCurses.pop();
      this.recomputeAggregates(false);
      if (removed) {
        notes.push(`剥离契约【${getCurseDef(removed).name}】`);
      }
    }
    if (eff.rerollDelta) {
      this.rerollsLeft = Math.max(0, this.rerollsLeft + eff.rerollDelta);
    }
    if (eff.banishDelta) {
      this.banishesLeft = Math.max(0, this.banishesLeft + eff.banishDelta);
    }
    if (eff.upgradeRandomLevels && eff.upgradeRandomLevels > 0) {
      const upgradedNames: string[] = [];
      for (let k = 0; k < eff.upgradeRandomLevels; k++) {
        const ownedUpgradable = UPGRADE_DEFS.filter(
          (u) => !u.isFusion && !u.infinite && this.build[u.id] > 0 && this.build[u.id] < u.maxLevel,
        );
        const pool =
          ownedUpgradable.length > 0
            ? ownedUpgradable
            : UPGRADE_DEFS.filter(
                (u) => !u.isFusion && !u.infinite && this.build[u.id] < u.maxLevel,
              );
        if (pool.length === 0) break;
        const pick = this.runRng.pick(pool);
        this.build[pick.id] += 1;
        upgradedNames.push(`${pick.shortName} LV${this.build[pick.id]}`);
      }
      this.recomputeAggregates(true);
      if (upgradedNames.length > 0) {
        notes.push(`强化 ${upgradedNames.join(' / ')}`);
      }
    }
    if (eff.freeDraftCount && eff.freeDraftCount > 0) {
      this.pendingStarterDrafts += eff.freeDraftCount;
    }
    if (eff.permDamagePct) {
      this.encounterDamagePctBonus += eff.permDamagePct;
    }
    if (eff.permCritPct) {
      this.encounterCritPctBonus += eff.permCritPct;
    }
    if (eff.permSpeedPct) {
      this.encounterSpeedPctBonus += eff.permSpeedPct;
    }
    if (eff.overdriveFillPct && eff.overdriveFillPct > 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + eff.overdriveFillPct * 100);
    }
    if (eff.polarityCounterBonusPct) {
      this.encounterPolarityCounterBonus += eff.polarityCounterBonusPct;
    }
    if (eff.nextWaveEliteMult && eff.nextWaveEliteMult > 0) {
      this.pendingNextWaveEliteMult *= eff.nextWaveEliteMult;
    }

    this.runEncountersCompleted += 1;
    this.audio.playEncounterChoice();
    this.pendingEncounterId = null;
    if (this.activeRouteNodeId === 'mystery_signal') {
      this.activeRouteNodeId = null;
    }
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.0);

    if (this.pendingWaveAdvanceAfterEncounter) {
      this.pendingWaveAdvanceAfterEncounter = false;
      this.advanceToWave(this.wave + 1);
    }

    const summary =
      notes.length > 0 ? `${choice.outcomeText}（${notes.join(' · ')}）` : choice.outcomeText;
    return { ok: true, summary, triggeredRelicPick: false, triggeredShop: false };
  }

  private dispatchTacticalContract(): void {
    if (this.mode !== 'playing' || this.activeContract !== null) return;
    const def = rollTacticalContract(this.wave, this.runRng, this.lastContractId);
    this.lastContractId = def.id;
    this.activeContractMetric = def.metric;
    this.activeContract = {
      id: def.id,
      title: `${def.name} · ${def.objectiveText}`,
      target: def.target,
      progress: def.metric === 'combo_reach' ? Math.min(def.target, this.chainCount) : 0,
      timer: def.durationSec,
      maxTimer: def.durationSec,
      rewardLabel: def.rewardText,
      completedFlash: 0,
    };
    this.nextContractWave = this.wave + (this.runRng.chance(0.55) ? 1 : 2);
  }

  private advanceContractProgress(metric: TacticalContractMetric, delta: number, absoluteVal?: number): void {
    const c = this.activeContract;
    if (!c || c.completedFlash > 0 || this.activeContractMetric !== metric) return;
    if (absoluteVal !== undefined) {
      if (absoluteVal > c.progress) c.progress = Math.min(c.target, absoluteVal);
    } else {
      c.progress = Math.min(c.target, c.progress + delta);
    }
    if (c.progress >= c.target) {
      this.completeActiveContract();
    }
  }

  private completeActiveContract(): void {
    const c = this.activeContract;
    if (!c || c.completedFlash > 0) return;
    const def = getTacticalContractDef(c.id);
    c.progress = c.target;
    c.completedFlash = 2.4;
    this.contractsCompletedCount += 1;

    const r = def.reward;
    if (r.dust > 0) this.awardAetherDust(r.dust, this.player.x, this.player.y);
    if (r.shards > 0) this.bonusRunShards += r.shards;
    if (r.overdriveFillPct && r.overdriveFillPct > 0 && !this.overdriveActive) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + r.overdriveFillPct * 100);
    }
    if (r.phaseShieldCharges && r.phaseShieldCharges > 0) {
      this.phaseShieldLayers += r.phaseShieldCharges;
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    }
    if (r.xpRatio && r.xpRatio > 0) {
      this.pendingBonusXp += Math.round(this.xpToNext * r.xpRatio);
    }
    if (r.healPct && r.healPct > 0 && !this.curseAgg.disableHealPacks) {
      this.healPlayer(Math.round(this.player.maxHp * r.healPct), true);
    }

    this.audio.playContractComplete();
    this.shockwaves.spawn(this.player.x, this.player.y, 16, 220, 16, 0.38, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.96);
    this.vfx.starbursts.spawn(this.player.x, this.player.y, 118, 0, 0.36, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2]);
    this.onContractCompleted?.(def.id, def.rewardText);
    this.onBanner?.(`✦ 战术悬赏达成 · ${def.name}`, def.rewardText, 'fusion');
  }

  getDpsBreakdown(topN = 8): DpsBreakdownItem[] {
    const items: DpsBreakdownItem[] = [];
    let total = this.totalRunDamage;
    if (total <= 0) {
      let sum = 0;
      for (let i = 0; i < ACTIVE_DAMAGE_SOURCE_COUNT; i++) {
        sum += this.damageBySource[i];
      }
      total = sum;
    }

    for (let i = 0; i < ACTIVE_DAMAGE_SOURCE_COUNT; i++) {
      const dmg = this.damageBySource[i];
      const kills = this.killsBySource[i];
      if (dmg <= 0 && kills <= 0) continue;
      const meta = DAMAGE_SOURCE_META[i];
      items.push({
        id: meta.id,
        name: meta.name,
        damage: Math.round(dmg),
        kills,
        pct: total > 0 ? Math.round((dmg / total) * 1000) / 10 : 0,
        color: meta.accentColor,
      });
    }

    items.sort((a, b) => (b.damage !== a.damage ? b.damage - a.damage : b.kills - a.kills));
    const limit = Math.max(1, Math.floor(topN));
    return items.slice(0, limit);
  }

  computeCurrentRunTitle(): RunTitleBadge {
    return computeRunTitle({
      mode: this.activeMode,
      hullId: this.selectedHullId,
      wave: this.wave,
      kills: this.kills,
      won: this.mode === 'victory',
      grazes: this.grazeCount,
      polarityAbsorbs: this.polarityAbsorbCount,
      bossesDefeated: this.bossesDefeated,
      bossNoHitStreak: this.runBossNoHitStreak,
      fusionsUnlocked: this.runFusionsUnlocked,
      ownedRelics: this.ownedRelics,
      activeCurses: this.activeCurses,
      activeChallengesCount: this.activeChallengeIds.length,
      evolutionsPicked: this.ownedEvolutions,
      contractsCompleted: this.contractsCompletedCount,
      damageBySource: this.damageBySource,
    });
  }

  /* ==================== 8 Sandbox Training Console Methods ==================== */

  sandboxGrantLevels(levels = 5): void {
    if (this.mode === 'title') return;
    const count = Math.max(1, Math.floor(levels));
    this.level += count;
    this.xpToNext = this.calcXpToNext(this.level);

    // Level up regular/vfx protocols and auto-unlock eligible fusions for instant sandbox fireworks!
    for (let k = 0; k < count; k++) {
      const fusions = UPGRADE_DEFS.filter((u) => u.isFusion && isFusionUnlocked(u.id, this.build));
      if (fusions.length > 0 && k === count - 1) {
        const fp = this.runRng.pick(fusions);
        this.build[fp.id] = 1;
        this.runFusionsUnlocked += 1;
        continue;
      }
      const regulars = UPGRADE_DEFS.filter(
        (u) => !u.isFusion && !u.infinite && this.build[u.id] < u.maxLevel,
      );
      if (regulars.length > 0) {
        const pick = this.runRng.pick(regulars);
        this.build[pick.id] += 1;
      } else {
        this.build.infFirepower += 1;
      }
    }
    this.recomputeAggregates(true);
    this.audio.playLevelUp();
    this.vfx.starbursts.spawn(this.player.x, this.player.y, 128, 0, 0.36, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2]);
    this.onBanner?.(`⊞ 演武跃升 +${count} 级`, `当前 LV ${this.level} · 已随机灌注协议与融合火力`, 'fusion');
  }

  sandboxSpawnBoss(bossId?: string): void {
    if (this.mode === 'title') return;
    if (this.bossIntroTimer > 0 || this.activeCoreIndex >= 0) {
      this.onBanner?.('⊞ 场内已有巨核首领', '请先击破当前首领后再召唤下一位', 'default');
      return;
    }
    let tmpl = bossId
      ? ALL_BOSS_TEMPLATES.find((b) => b.id === bossId)
      : ALL_BOSS_TEMPLATES[this.sandboxBossCycleIdx % ALL_BOSS_TEMPLATES.length];
    if (!tmpl) tmpl = ALL_BOSS_TEMPLATES[0];
    this.sandboxBossCycleIdx = (this.sandboxBossCycleIdx + 1) % ALL_BOSS_TEMPLATES.length;
    this.mode = 'playing';
    this.setMusicMuffledSafe(false);
    this.startBossIntro({ ...tmpl, wave: Math.max(this.wave, tmpl.wave) });
  }

  sandboxOpenRelicPick(): void {
    if (this.mode === 'title') return;
    const choices = rollRelicChoices(this.ownedRelics, this.runRng, 3, Math.max(10, this.wave));
    if (choices.length === 0) {
      this.onBanner?.('⊞ 奇物已全收集', '全部 24 件棱镜奇物均已入库', 'default');
      return;
    }
    this.pendingRelicChoices = choices;
    this.pendingPostBossRelicPicks = 1;
    this.pendingPostBossShop = false;
    this.pendingRoutePickAfterIntermission = false;
    this.pendingWaveAdvancePending = false;
    this.mode = 'relicPick';
    this.setMusicMuffledSafe(true);
    this.onRelicChoices?.(choices);
  }

  sandboxOpenShop(): void {
    if (this.mode === 'title') return;
    this.aetherDust = Math.max(this.aetherDust, 800);
    this.pendingWaveAdvanceAfterShop = false;
    this.pendingWaveAdvancePending = false;
    this.openIntermissionShop();
  }

  sandboxTriggerEncounter(): void {
    if (this.mode === 'title') return;
    this.pendingWaveAdvanceAfterEncounter = false;
    this.triggerDeepSpaceEncounter();
  }

  sandboxTriggerEvolution(): void {
    if (this.mode === 'title') return;
    if (!this.openWeaponEvolutionPick()) {
      this.onBanner?.('⊞ 主炮进化已全收集', '全部 9 项代达罗斯主炮进化均已装填', 'default');
    }
  }

  sandboxRefillAll(): void {
    if (this.mode === 'title') return;
    this.player.hp = this.player.maxHp;
    this.tempShield = Math.round(this.player.maxHp * 0.6);
    this.phaseShieldLayers = Math.max(3, this.phaseShieldMax);
    this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
    this.overdriveCharge = 100;
    this.overdriveCooldownTimer = 0;
    this.player.dashCooldown = 0;
    this.tacticalPulseCooldown = 0;
    this.polarityShiftCooldown = 0;
    this.polarityShiftSnapCooldown = 0;
    this.aetherDust += 500;
    this.rerollsLeft = Math.max(this.rerollsLeft, 20);
    this.banishesLeft = Math.max(this.banishesLeft, 10);
    this.audio.playOverdrive();
    this.shockwaves.spawn(this.player.x, this.player.y, 16, 240, 16, 0.36, COL_EMERALD_SWARM[0], COL_EMERALD_SWARM[1], COL_EMERALD_SWARM[2], 0.96);
    this.onBanner?.('⊞ 演武状态全满', '生命/护盾/过载/技能冷却与 +500 碎屑已充能', 'default');
  }

  sandboxSpawnPolarityWave(): void {
    if (this.mode === 'title') return;
    const p = this.player;
    const waveCfg = this.getCachedWaveConfig(Math.max(5, this.wave));
    const ringCount = 12;
    const ringDist = Math.min(620, Math.max(400, Math.min(this.viewHalfW, this.viewHalfH) * 0.66));
    for (let k = 0; k < ringCount; k++) {
      const a = (k / ringCount) * TWO_PI + this.simTime * 0.3;
      const pol = (k & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL;
      let sx = p.x + Math.cos(a) * ringDist;
      let sy = p.y + Math.sin(a) * ringDist;
      const d = Math.hypot(sx, sy);
      if (d > ARENA_RADIUS - 80) {
        const s = (ARENA_RADIUS - 80) / d;
        sx *= s;
        sy *= s;
      }
      const kind = k % 3 === 0 ? ENEMY_SNIPER : k % 3 === 1 ? ENEMY_SPIRAL_CROSS : ENEMY_NOVA_BEACON;
      this.enemies.spawn(
        sx,
        sy,
        0,
        0,
        34,
        waveCfg.enemyHp * 3.0,
        waveCfg.enemySpeed * 0.9,
        kind,
        pol === POLARITY_SOLAR ? 0.15 : 0.85,
        a + Math.PI,
        1.6,
        -1,
        1,
        ELITE_AFFIX_FORTIFIED,
        waveCfg.enemyHp * 1.1,
        pol,
      );
    }

    // Immediate readable dual-polarity inward spiral barrage (Solar gold & Astral cyan bands!)
    const orbCount = 24;
    const orbDist = ringDist + 16;
    for (let k = 0; k < orbCount; k++) {
      const a = (k / orbCount) * TWO_PI;
      const pol = ((k / 4) | 0) % 2 === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL;
      const ox = p.x + Math.cos(a) * orbDist;
      const oy = p.y + Math.sin(a) * orbDist;
      const inward = a + Math.PI + 0.14;
      this.enemyBullets.spawn(
        ox,
        oy,
        Math.cos(inward) * 205,
        Math.sin(inward) * 205,
        8.2,
        10,
        3.2,
        ENEMY_BULLET_BOSS_ORB,
        pol,
      );
    }

    this.shockwaves.spawn(p.x, p.y, 32, 320, 14, 0.4, COL_POLARITY_SOLAR[0], COL_POLARITY_SOLAR[1], COL_POLARITY_SOLAR[2], 0.94);
    this.shockwaves.spawn(p.x, p.y, 20, 260, 12, 0.34, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2], 0.94);
    this.audio.playSectorWarp();
    this.onBanner?.('⚡ 双极演练波已投放', '按 Shift / 右键切换阳极与阴极，贴弹吸收释放追踪反击光矛！', 'default');
  }

  private advanceToWave(nextWaveNum: number, customSub?: string): void {
    const prevChapter = this.activeChapterIndex;
    this.wave = nextWaveNum;
    this.activeChapterIndex = getSectorChapterIndex(this.wave);
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.rerolledThisWave = 0;
    this.tacticalSquadTimer = 5.5;
    this.waveClearMagnetTimer = Math.max(this.waveClearMagnetTimer, 2.2);
    this.activeWaveEncounterEliteMult = this.pendingNextWaveEliteMult;
    this.pendingNextWaveEliteMult = 1.0;
    this.refreshWavePhaseShields();

    const nextCfg = this.getCachedWaveConfig(this.wave);
    const nextIsBoss = this.isEffectiveBossWave(this.wave);
    const nextBoss = nextIsBoss ? this.getEffectiveBossForWave(this.wave) : null;

    if (this.activeChapterIndex > prevChapter) {
      const chap = getSectorChapterForWave(this.wave);
      this.audio.playSectorWarp();
      if (!customSub) {
        customSub = `跃迁至 ${chap.code} ${chap.name} · ${chap.environmentTrait}`;
      }
    }

    if (nextBoss) {
      this.startBossIntro(nextBoss);
      this.maybeStartWaveAnomaly(this.wave, true);
    } else {
      this.setMusicStateSafe('combat');
      const sub = customSub ?? `距首领还剩 ${this.getEffectiveWavesUntilBoss(this.wave)} 波`;
      this.onBanner?.(nextCfg.label, sub, 'default');
      this.maybeStartWaveAnomaly(this.wave, false);
    }

    // Apply any active combat sector route landmarks & start-of-wave bonuses
    this.applyActiveRouteWaveStart();

    // Schedule next timed tactical contract every 1..2 waves
    if (this.activeContract === null && this.wave >= this.nextContractWave) {
      this.contractDelayTimer = 3.2;
    }
  }

  /* ==================== Active Skills: Overdrive & Tactical Pulse ==================== */

  triggerOverdrive(freeDurationSec = 0): boolean {
    if (this.mode !== 'playing') return false;
    const isFree = freeDurationSec > 0;
    if (!isFree && (this.overdriveActive || this.overdriveCharge < 100)) return false;

    this.overdriveActive = true;
    this.freeOverdriveActive = isFree;
    this.overdriveTimer = isFree ? Math.max(this.overdriveTimer, freeDurationSec) : this.overdriveDuration;
    if (!isFree) {
      this.overdriveCharge = 100;
      this.runOverdriveActivations += 1;
    }

    // Reset Hull Signature Overdrive timers & counters
    this.overdriveShotCounter = 0;
    this.overdriveCoronaTimer = 0.04;
    this.overdriveAutoPulseTimer = 0.9;
    this.overdriveSwarmTimer = 1.6;
    this.overdriveChronoRingTimer = 0.45;
    this.overdriveTempestTimer = 0.06;
    this.overdriveBastionTimer = 0.06;
    this.overdriveBastionDomePulseTimer = 0.02;
    this.overdriveBastionSpin = 0;
    this.overdriveExtendUsed = 0;
    this.reaperKillSlashIcd = 0;

    this.hitStopTimer = Math.max(this.hitStopTimer, 0.028);
    this.addTrauma(0.45);
    this.audio.playOverdrive();
    const spec = getHullOverdriveSpec(this.selectedHullId);
    const c = this.theme.overdriveAura;
    const odRad = 340 * this.getSkillRadiusMult();
    this.shockwaves.spawn(this.player.x, this.player.y, 20, odRad, 24, 0.48, c[0], c[1], c[2], 1.0);
    this.shockwaves.spawn(this.player.x, this.player.y, 12, odRad * 0.72, 14, 0.38, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.94);
    this.syncVfxContext(false);
    this.vfx.onOverdrivePulse(this.player.x, this.player.y, this.vfxCtx);
    this.carveShockwave(
      this.player.x,
      this.player.y,
      odRad,
      (42 + this.level * 5) * this.getGlobalDamageMult() * this.metaBonuses.vfxPowerMult,
      580,
      true,
      DMG_SRC_HULL_OVERDRIVE,
    );

    // Hull-specific immediate signature overdrive effects (all 11 hulls!)
    if (this.selectedHullId === 'auroraX') {
      this.player.dashCooldown = Math.min(this.player.dashCooldown, 0.35);
      this.shockwaves.spawn(this.player.x, this.player.y, 18, 280, 14, 0.34, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2], 0.96);
    } else if (this.selectedHullId === 'valkyrieS') {
      this.fireValkyrieSwarmSalvo(6);
    } else if (this.selectedHullId === 'chronosK') {
      this.reflectEnemyBulletsInRadius(this.player.x, this.player.y, 185);
      this.vfx.spawnPhotonWave(this.player.x, this.player.y, 320, 0.65, 0.24, 0.76, 1.0, 4.0);
    } else if (this.selectedHullId === 'reaperV') {
      const p = this.player;
      const slashDmg = this.getPrimaryDamage() * 1.4;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI + p.angle;
        this.vfx.crescents.spawn(p.x, p.y, a, 580, 150, 1.65, 0.46, slashDmg, COL_REAPER_RED[0], COL_REAPER_RED[1], COL_REAPER_RED[2], 8);
      }
    } else if (this.selectedHullId === 'tempestR') {
      // Sky Thunder Array: electric surge aura + instant storm begins on 0.06s tick
      this.shockwaves.spawn(this.player.x, this.player.y, 16, 300, 16, 0.34, 0.22, 0.78, 1.0, 0.98);
      this.vfx.spawnPhotonWave(this.player.x, this.player.y, 300, 0.56, 0.22, 0.78, 1.0, 4.0);
    } else if (this.selectedHullId === 'bastionM') {
      // Absolute Bastion: 195px 360° reflective energy dome!
      this.reflectEnemyBulletsInRadius(this.player.x, this.player.y, 195);
      this.shockwaves.spawn(this.player.x, this.player.y, 18, 195, 18, 0.36, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.98);
      this.vfx.spawnPhotonWave(this.player.x, this.player.y, 195, 0.62, 1.0, 0.78, 0.22, 4.0);
    } else if (this.selectedHullId === 'mirageN') {
      // Mirage Kaleidoscope: immediately deploy 3 cooperative mirage turrets in an equilateral triangle!
      const p = this.player;
      const triDist = 155;
      const dur = spec.params.mirageTurretDurationSec ?? 6.5;
      for (let k = 0; k < 3; k++) {
        const a = p.angle + (k / 3) * TWO_PI;
        let tx = p.x + Math.cos(a) * triDist;
        let ty = p.y + Math.sin(a) * triDist;
        const d = Math.hypot(tx, ty);
        if (d > ARENA_RADIUS - 40) {
          const s = (ARENA_RADIUS - 40) / d;
          tx *= s;
          ty *= s;
        }
        this.vfx.spawnMirageTurret(tx, ty, dur, true, this.vfxCtx);
      }
      this.vfx.spawnPhotonWave(p.x, p.y, 260, 0.58, 0.91, 0.48, 0.98, 3.5);
    } else if (this.selectedHullId === 'novaX') {
      // Event Horizon: tear open a giant super-blackhole ahead of the ship devouring enemies & bullets!
      const p = this.player;
      const offset = spec.params.blackholeForwardOffsetPx ?? 240;
      let bx = p.x + Math.cos(p.angle) * offset;
      let by = p.y + Math.sin(p.angle) * offset;
      const d = Math.hypot(bx, by);
      if (d > ARENA_RADIUS - 90) {
        const s = (ARENA_RADIUS - 90) / d;
        bx *= s;
        by *= s;
      }
      const pullR = Math.min(430, (spec.params.blackholePullRadiusPx ?? 380) * this.getSkillRadiusMult());
      const bhDmg = this.getPrimaryDamage() * (spec.params.blackholeDpsMult ?? 1.85);
      this.vfx.singularities.spawn(
        bx,
        by,
        0,
        0,
        pullR,
        62,
        Math.max(1.2, this.overdriveTimer),
        1060,
        bhDmg,
        0,
        0,
        0.55,
        1,
      );
      this.shockwaves.spawn(bx, by, 24, pullR, 22, 0.46, 0.66, 0.28, 1.0, 0.98);
      this.audio.playSingularity(bx);
    }

    if (this.selectedHullId !== 'chronosK' && this.selectedHullId !== 'bastionM') {
      this.enemyBullets.clearRadius(this.player.x, this.player.y, odRad);
    }
    this.emitSpaceRipple(this.player.x, this.player.y, odRad, 1.12, 0.12, true);
    this.onChroma?.(0.013);
    this.onBanner?.(
      isFree ? `反物质过载 · ${spec.name}` : spec.bannerTitle,
      spec.plainSummary,
      'default',
    );
    return true;
  }

  private fireValkyrieSwarmSalvo(count: number): void {
    const p = this.player;
    const dmg = this.getPrimaryDamage() * 1.25;
    const splash = 78 * this.getSkillRadiusMult();
    for (let m = 0; m < count; m++) {
      const a = p.angle + ((m / Math.max(1, count - 1)) - 0.5) * 2.1 + (m & 1 ? 0.25 : -0.25);
      const isAlt = (m & 1) === 1;
      this.vfx.homingMissiles.spawn(
        p.x + Math.cos(a) * 20,
        p.y + Math.sin(a) * 20,
        a,
        620,
        7.4,
        2.3,
        dmg,
        splash,
        isAlt ? 0.22 : COL_EMERALD_SWARM[0],
        isAlt ? 0.88 : COL_EMERALD_SWARM[1],
        isAlt ? 0.92 : COL_EMERALD_SWARM[2],
        2,
      );
    }
    this.shockwaves.spawn(p.x, p.y, 14, 118, 10, 0.26, COL_EMERALD_SWARM[0], COL_EMERALD_SWARM[1], COL_EMERALD_SWARM[2], 0.92);
    this.audio.playMissileLaunch(p.x);
  }

  private fireHeliosCoronaBeam(): void {
    const p = this.player;
    const ang = p.angle;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const len = 660;
    const halfW = 52;
    const ox = p.x + ca * 22;
    const oy = p.y + sa * 22;
    const dmg = this.getPrimaryDamage() * 1.65;

    // Vivid solar-gold blazing corona main beam visual (damage applied directly below to DMG_SRC_HULL_OVERDRIVE)
    this.vfx.orbitalLasers.spawn(ox, oy, ang, 0, len, 96, 0.28, 0, COL_POLARITY_SOLAR[0], COL_POLARITY_SOLAR[1], COL_POLARITY_SOLAR[2], 1);
    this.vfx.mirrorBeams.spawn(ox, oy, ox + ca * len, oy + sa * len, 32, 0.22, COL_POLARITY_SOLAR_ALT[0], COL_POLARITY_SOLAR_ALT[1], COL_POLARITY_SOLAR_ALT[2]);
    this.shockwaves.spawn(ox, oy, 12, 86, 10, 0.22, COL_POLARITY_SOLAR[0], COL_POLARITY_SOLAR[1], COL_POLARITY_SOLAR[2], 0.92);

    // Zero-GC ray sweep along the wide solar corridor using SpatialHashGrid + coronaHitIds dedup
    const e = this.enemies;
    const head = this.grid.head;
    const next = this.grid.next;
    const steps = 16;
    let prevCell = -1;
    let hitCount = 0;
    for (let s = 1; s <= steps; s++) {
      const d = (s / steps) * len;
      const sx = ox + ca * d;
      const sy = oy + sa * d;
      const cx = this.grid.cellX(sx);
      const cy = this.grid.cellY(sy);
      const cellKey = (cy << GRID_SHIFT) | cx;
      if (cellKey === prevCell) continue;
      prevCell = cellKey;

      const minCx = cx > 0 ? cx - 1 : 0;
      const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
      const minCy = cy > 0 ? cy - 1 : 0;
      const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;
      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const ex = e.x[idx] - ox;
              const ey = e.y[idx] - oy;
              const proj = ex * ca + ey * sa;
              if (proj >= 0 && proj <= len + e.size[idx] * 0.5) {
                const perp = Math.abs(-ex * sa + ey * ca);
                if (perp <= halfW + e.size[idx] * 0.5) {
                  const eid = e.id[idx];
                  let dup = false;
                  for (let h = 0; h < hitCount; h++) {
                    if (this.coronaHitIds[h] === eid) {
                      dup = true;
                      break;
                    }
                  }
                  if (!dup) {
                    if (hitCount < this.coronaHitIds.length) {
                      this.coronaHitIds[hitCount++] = eid;
                    }
                    const isCrit = Math.random() < this.vfxCtx.critChance;
                    this.applyDamageToEnemy(
                      idx,
                      isCrit ? dmg * this.vfxCtx.critMult : dmg,
                      isCrit,
                      true,
                      false,
                      false,
                      DMG_SRC_HULL_OVERDRIVE,
                    );
                    if (this.particles.count < 14500 && Math.random() < 0.45) {
                      const sa2 = ang + (Math.random() - 0.5) * 1.1;
                      this.particles.spawn(e.x[idx], e.y[idx], Math.cos(sa2) * 240, Math.sin(sa2) * 240, sa2, 0, 5.4, 0.22, COL_POLARITY_SOLAR_ALT[0], COL_POLARITY_SOLAR_ALT[1], COL_POLARITY_SOLAR_ALT[2], 0.96, PARTICLE_SPARK);
                    }
                  }
                }
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    this.audio.playOrbitalLaser(ox);
  }

  /**
   * Active Directional Tactical Pulse (Left-Click / E Key): 5.5s CD conic shockwave
   * that clears enemy bullets, knocks back enemies, and applies armor-shred focus mark.
   */
  triggerTacticalPulse(): boolean {
    if (this.mode !== 'playing' || this.tacticalPulseCooldown > 0) return false;
    const p = this.player;
    this.tacticalPulseCooldown = this.tacticalPulseMaxCooldown;

    const range = 360 * this.getSkillRadiusMult();
    const coneHalf = 0.64;
    const cosA = Math.cos(p.angle);
    const sinA = Math.sin(p.angle);
    const minCos = Math.cos(coneHalf);
    const dmg = (58 + this.level * 9) * this.getGlobalDamageMult() * this.getChainDamageBonus();

    // Clear enemy bullets in the directional cone + 130px personal safety zone
    const eb = this.enemyBullets;
    const rangeSq = range * range;
    const closeSq = 130 * 130;
    let clearedBullets = 0;
    for (let b = eb.count - 1; b >= 0; b--) {
      if (eb.reflected[b] !== 0) continue;
      const dx = eb.x[b] - p.x;
      const dy = eb.y[b] - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= closeSq) {
        eb.swapRemove(b);
        clearedBullets++;
      } else if (d2 <= rangeSq) {
        const inv = 1 / Math.sqrt(d2);
        if ((dx * cosA + dy * sinA) * inv >= minCos) {
          eb.swapRemove(b);
          clearedBullets++;
        }
      }
    }

    // Damage, knockback & armor-shred all enemies inside the forward cone
    const minX = this.grid.cellX(p.x - range);
    const maxX = this.grid.cellX(p.x + range);
    const minY = this.grid.cellY(p.y - range);
    const maxY = this.grid.cellY(p.y + range);
    const e = this.enemies;
    let pulseHits = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minX; gx <= maxX; gx++) {
        let idx = this.grid.head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const dx = e.x[idx] - p.x;
            const dy = e.y[idx] - p.y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= rangeSq) {
              const d = Math.sqrt(d2) || 1;
              const dot = (dx * cosA + dy * sinA) / d;
              if (dot >= minCos || d <= 96) {
                pulseHits++;
                this.vfx.applyArmorShredVuln(idx, e.id[idx], 3.5, 0.22);
                this.applyDamageToEnemy(idx, dmg, true, true, false, false, DMG_SRC_TACTICAL_PULSE);
                if (e.kind[idx] !== ENEMY_CORE) {
                  e.vx[idx] += (dx / d) * 560;
                  e.vy[idx] += (dy / d) * 560;
                }
              }
            }
          }
          idx = this.grid.next[idx];
        }
      }
    }
    if (pulseHits > 0) {
      this.advanceContractProgress('pulse_hits', pulseHits);
    }

    if (clearedBullets > 0 && !this.overdriveActive && this.overdriveCooldownTimer <= 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + Math.min(12, clearedBullets * 2.2));
    }

    this.vfx.crescents.spawn(p.x, p.y, p.angle, 720, range * 0.56, coneHalf * 2.1, 0.32, dmg * 0.35, 0.22, 0.9, 1.0, 7);
    this.shockwaves.spawn(p.x, p.y, 16, range * 0.65, 16, 0.3, 0.22, 0.9, 1.0, 0.94);
    this.vfx.spawnPhotonWave(p.x, p.y, range * 0.72, 0.45, 0.22, 0.9, 1.0, 3.0);
    this.emitSpaceRipple(p.x + cosA * 80, p.y + sinA * 80, range * 0.7, 0.85, 0.52, true);
    this.audio.playTacticalPulse(p.x);
    this.addTrauma(0.32);
    this.onChroma?.(0.008);
    return true;
  }

  /* ==================== Main Zero-GC VFX Context & Simulation Step ==================== */

  private syncVfxContext(isDemo: boolean): void {
    const ctx = this.vfxCtx;
    const vfxLevelScale =
      1 + Math.max(0, this.level - 1) * 0.11 + Math.max(0, this.wave - 1) * 0.06;
    ctx.damageMult =
      this.getGlobalDamageMult() *
      this.metaBonuses.vfxPowerMult *
      this.getChainDamageBonus() *
      vfxLevelScale;
    ctx.primaryDamage = this.getPrimaryDamage();
    ctx.critChance = this.getCritChance();
    ctx.critMult = this.getCritMult();
    ctx.vfxAmp = (this.metaBonuses.vfxPowerMult + this.getSkillRadiusMult()) * 0.5;
    ctx.theme = this.theme;
    ctx.simTime = this.simTime;
    ctx.overdriveActive = this.overdriveActive;
    ctx.isDemo = isDemo;

    // Wire anomaly + relic + synergy scalars cleanly into VFX (ZERO GC!)
    const anomalyArc = this.activeAnomaly ? this.activeAnomaly.effects.arcChainBonus : 0;
    const anomalyPull = this.activeAnomaly ? this.activeAnomaly.effects.pullRadiusMult : 1.0;
    ctx.arcChainBonus = anomalyArc + this.relicAgg.arcChainBonus + this.synergyBonuses.arcChainBonus;
    ctx.pullRadiusMult = anomalyPull * (1 + this.relicAgg.blastAndBlackholeRadiusBonus);
    ctx.relicCryoShatter = this.relicAgg.frostKillShatterHpPct;
    ctx.relicArcCrit = this.relicAgg.arcCanCrit;
    ctx.relicDoubleEchoChance = this.relicAgg.doubleTriggerChance;
    ctx.relicFusionDmgMult = 1 + this.relicAgg.fusionDamageBonus;
    ctx.relicFusionCdMult = Math.max(0.45, 1 - this.relicAgg.fusionCooldownReduce);
    ctx.relicGravityEatBullets = this.relicAgg.blackholeAbsorbBullets;

    ctx.synergyFrostTier = this.synergyBonuses.tiers.frost;
    ctx.synergyLightningTier = this.synergyBonuses.tiers.lightning;
    ctx.synergyBeamTier = this.synergyBonuses.tiers.beam;
    ctx.synergyBlastTier = this.synergyBonuses.tiers.blast;
    ctx.synergyBladeTier = this.synergyBonuses.tiers.blade;
    ctx.synergyBarrageTier = this.synergyBonuses.tiers.barrage;
    ctx.synergySurvivalTier = this.synergyBonuses.tiers.survival;

    ctx.extraDroneCount = this.activeHullDef.stats.baseDroneCount;
    ctx.droneDamageMult = this.activeHullDef.stats.droneDamageMult;
    ctx.skillRadiusMult = this.getSkillRadiusMult();
    ctx.visibleTargetRange = Math.min(
      860,
      Math.max(640, Math.hypot(this.viewHalfW, this.viewHalfH) * 0.76),
    );
    ctx.forceArcCrit = this.overdriveActive && this.selectedHullId === 'tempestR';

    this.vfxBladesView.count = this.bladeCountActive;
  }

  private setMusicStateSafe(state: 'title' | 'combat' | 'boss' | 'silent'): void {
    if (this.lastMusicState === state) return;
    this.lastMusicState = state;
    this.audio.setMusicState(state);
  }

  private setMusicMuffledSafe(muffled: boolean): void {
    if (this.lastMuffledState === muffled) return;
    this.lastMuffledState = muffled;
    this.audio.setMusicMuffled(muffled);
  }

  step(rawDt: number, input: InputState): void {
    const baseDt = Math.min(rawDt, 0.05);
    this.musicBeatPhase = this.audio.getBeatPhase();

    // Sync muffled BGM automatically if an external caller toggled pause/modals
    const shouldMuffle =
      this.mode === 'paused' ||
      this.mode === 'levelup' ||
      this.mode === 'relicPick' ||
      this.mode === 'shop' ||
      this.mode === 'routePick' ||
      this.mode === 'encounter' ||
      this.mode === 'evolutionPick';
    this.setMusicMuffledSafe(shouldMuffle);

    if (this.mode !== 'playing' && this.mode !== 'title') {
      this.updateShake(baseDt);
      return;
    }

    // Hit-stop freeze frame (keeps camera trauma shake alive during micro-pause!)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - baseDt);
      this.updateShake(baseDt);
      return;
    }

    // Boss death slow-mo (0.55s) & Perfect Dash bullet-time slow-mo (0.14s)
    let timeScale = 1.0;
    if (this.bossSlowMoTimer > 0) {
      this.bossSlowMoTimer = Math.max(0, this.bossSlowMoTimer - baseDt);
      const t = 1 - this.bossSlowMoTimer / 0.55;
      timeScale = Math.min(timeScale, 0.24 + 0.76 * (t * t));
    }
    if (this.perfectDashSlowMoTimer > 0) {
      this.perfectDashSlowMoTimer = Math.max(0, this.perfectDashSlowMoTimer - baseDt);
      const t = 1 - this.perfectDashSlowMoTimer / 0.14;
      timeScale = Math.min(timeScale, 0.28 + 0.72 * (t * t));
    }
    if (this.perfectDashFlashTimer > 0) {
      this.perfectDashFlashTimer = Math.max(0, this.perfectDashFlashTimer - baseDt);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - baseDt);
    }

    const dt = baseDt * timeScale;
    this.simTime += dt;
    const isDemo = this.mode === 'title';

    if (!isDemo) {
      this.runTime += dt;
      // Trigger queued starter free draft picks shortly after entering arena
      if (this.pendingStarterDrafts > 0 && this.runTime >= 0.14) {
        this.pendingStarterDrafts -= 1;
        this.isStarterDraftActive = true;
        const choices = this.rollUpgradeChoices();
        if (choices.length > 0) {
          this.activeDraftChoices = choices;
          this.mode = 'levelup';
          this.setMusicMuffledSafe(true);
          this.audio.playLevelUp();
          this.onLevelUpChoices?.(choices, true);
          return;
        }
      }

      // Passive hull armor & survival synergy self-regen
      const regenBase = this.metaBonuses.hpRegenPerSec + this.synergyBonuses.hpRegenPerSec;
      if (regenBase > 0 && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
        const crisisMult =
          this.synergyBonuses.lowHpDoubleRegen && this.player.hp / this.player.maxHp < 0.35 ? 2.0 : 1.0;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + regenBase * crisisMult * dt);
      }

      // Track manual aim achievement status
      const effectiveAutoAim = input.autoAim && !this.curseAgg.disableAutoAim;
      this.manualAimActiveNow = !effectiveAutoAim;
      if (effectiveAutoAim && this.runTime > 1.0) {
        this.manualAimOnlyRun = false;
      }

      // Boss Intro Convergence Countdown (1.2s)
      if (this.bossIntroTimer > 0) {
        this.bossIntroTimer -= baseDt;
        // Converging prism rift particles rushing inward toward (bossIntroX, bossIntroY)
        if (this.particles.count < 15000) {
          const col = this.pendingBossDef ? this.pendingBossDef.accentRgba : COL_GOLD_SPARK;
          for (let k = 0; k < 3; k++) {
            const a = Math.random() * TWO_PI;
            const r = 180 + Math.random() * 240;
            this.particles.spawn(
              this.bossIntroX + Math.cos(a) * r,
              this.bossIntroY + Math.sin(a) * r,
              -Math.cos(a) * (r * 2.2),
              -Math.sin(a) * (r * 2.2),
              a + Math.PI,
              0,
              6.0,
              0.32,
              col[0],
              col[1],
              col[2],
              0.96,
              PARTICLE_SPARK,
            );
          }
        }
        if (this.bossIntroTimer <= 0 && this.pendingBossDef) {
          this.bossIntroTimer = 0;
          const bossToSpawn = this.pendingBossDef;
          this.pendingBossDef = null;
          this.materializeBoss(bossToSpawn, this.bossIntroX, this.bossIntroY);
        }
      }

      // Boss Multi-Stage Death Detonation Countdown (1.0s)
      if (this.bossDeathTimer > 0) {
        this.bossDeathTimer -= baseDt;
        this.bossDeathPopTimer -= baseDt;
        if (this.bossDeathPopTimer <= 0) {
          this.bossDeathPopTimer = 0.18;
          const ox = this.bossDeathX + (Math.random() - 0.5) * 140;
          const oy = this.bossDeathY + (Math.random() - 0.5) * 140;
          this.shockwaves.spawn(ox, oy, 14, 185, 16, 0.34, 1.0, 0.84, 0.32, 0.96);
          this.vfx.starbursts.spawn(ox, oy, 118, Math.random() * Math.PI, 0.32, 1.0, 0.72, 0.32);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TWO_PI + Math.random() * 0.4;
            const spd = 220 + Math.random() * 280;
            this.particles.spawn(ox, oy, Math.cos(a) * spd, Math.sin(a) * spd, a, (Math.random() - 0.5) * 16, 9.2, 0.55, 1.0, 0.78, 0.34, 0.98, PARTICLE_DEBRIS);
          }
          this.addTrauma(0.32);
          this.audio.playMortarBoom(ox);
        }
        if (this.bossDeathTimer <= 0 && this.bossDeathPendingResolve) {
          this.bossDeathTimer = 0;
          this.bossDeathPendingResolve = false;
          this.resolvePostBossVictoryOrRewards();
          if (this.mode !== 'playing') {
            this.updateShake(baseDt);
            return;
          }
        }
      }
    }

    // 1. Spawn tidal waves & wave Boss before building the spatial hash
    this.audio.setListener(this.camX, this.viewHalfW);
    this.updateSpawning(dt, isDemo);

    // 2. Rebuild spatial hash grid from all live enemies (remains 100% valid through Stage 9!)
    this.rebuildSpatialHash();

    // Sync zero-GC VFX context before player/bullets/VFX run
    this.syncVfxContext(isDemo);

    // 3. Update player (or title autopilot) — dash/overdrive/pulse use valid grid
    if (isDemo) {
      this.updateDemoPlayer(dt);
    } else {
      this.updatePlayer(dt, input);
    }

    // 4. Update Overdrive, Chain decay, Relic/Synergy periodic timers & Anomaly events
    this.updateTimers(dt, isDemo);

    // 5. Weapons: 7-hull differentiated auto-fire & spinning blades (inner + optional twin outer ring)
    this.updateWeapons(dt, input, isDemo);

    // 6. Bullets & collision (refract pillars, void rifts, drop pods, enemies, Chronos-K boomerang, Helios-V splash)
    this.updateBullets(dt, isDemo);
    this.updateReflectedEnemyBullets(dt);

    // 6b. Update all Zero-GC VFX Systems + Enemy Warning Lasers (REAL Boss Beam damage!), Graze, Projectiles, Arena Features & Mines
    const curseCdRate = 1 / Math.max(0.38, 1 - this.curseAgg.skillCooldownReduce);
    const hyperOmegaOdMult = this.overdriveActive && this.selectedHullId === 'hyperOmega' ? 2.0 : 1.0;
    const rawHaste = this.activeHullDef.stats.skillTriggerRateMult * this.challengeMods.tempoMult * curseCdRate * hyperOmegaOdMult;
    const vfxDt = dt * Math.min(hyperOmegaOdMult > 1 ? 4.2 : 2.1, rawHaste);
    this.vfx.update(vfxDt, this.vfxCtx);

    // Hyper-Omega Hull innate functional damaging & bullet-clearing photon pulse
    if (!isDemo && this.activeHullDef.stats.innatePrismWave) {
      this.hyperOmegaWaveTimer -= dt * Math.min(1.85, this.challengeMods.tempoMult * curseCdRate);
      if (this.hyperOmegaWaveTimer <= 0) {
        this.hyperOmegaWaveTimer = this.overdriveActive ? 2.6 : 3.8;
        const rad = 250 * this.getSkillRadiusMult();
        this.vfx.spawnPhotonWave(this.player.x, this.player.y, rad, 0.68, 0.55, 0.9, 1.0, 3.2);
        this.emitSpaceRipple(this.player.x, this.player.y, rad, 0.76, 0.57, false);
        this.carveShockwave(this.player.x, this.player.y, rad, (22 + this.level * 2.5) * this.getGlobalDamageMult(), 360, false, DMG_SRC_HULL_OVERDRIVE);
        this.enemyBullets.clearRadius(this.player.x, this.player.y, rad);
      }
    }

    const chronosStasisScale = !isDemo && this.overdriveActive && this.selectedHullId === 'chronosK' ? 0.38 : 1.0;

    // Enemy Telegraph Beams: transition warning -> LIVE FIRE + real player beam hit check!
    this.enemyTelegraphs.update(dt * chronosStasisScale, this.onTelegraphBeamFireBound);
    if (!isDemo && this.player.invulnTimer <= 0) {
      const beamDmg = this.enemyTelegraphs.checkActiveBeamsHitPlayer(
        this.player.x,
        this.player.y,
        PLAYER_RADIUS,
        dt,
      );
      if (beamDmg > 0) {
        const hx = this.enemyTelegraphs.lastBeamHitX;
        const hy = this.enemyTelegraphs.lastBeamHitY;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TWO_PI + Math.random() * 0.3;
          this.particles.spawn(hx, hy, Math.cos(a) * 260, Math.sin(a) * 260, a, 0, 6.2, 0.28, 1.0, 0.28, 0.54, 0.98, PARTICLE_SPARK);
        }
        this.damagePlayer(beamDmg);
      }
    }

    // True Graze Detection (annular ring 16..48px around ship)
    if (!isDemo && this.player.dashTimer <= 0 && this.enemyBullets.count > 0) {
      const grazed = this.enemyBullets.checkGraze(this.player.x, this.player.y, 16, 48);
      if (grazed > 0) {
        this.handleGrazeEvent(grazed, this.enemyBullets.lastGrazeX, this.enemyBullets.lastGrazeY);
      }
    }

    // Refract Pillars block hostile enemy bullets
    handleEnemyBulletsVsPillars(this.arenaFeatures, this.enemyBullets, this.particles);

    const routeBulletSpdMult = this.activeRouteEffects?.enemyBulletSpeedMult ?? 1.0;
    this.enemyBullets.update(
      dt * this.challengeMods.enemyBulletSpeedMult * routeBulletSpdMult * chronosStasisScale,
      this.player.x,
      this.player.y,
      PLAYER_RADIUS,
      this.player.invulnTimer > 0 || isDemo,
      ARENA_RADIUS,
      this.onEnemyBulletHit,
      isDemo ? 0 : this.playerPolarity,
      isDemo ? undefined : this.onPolarityAbsorbBound,
    );

    // Interactive Arena Features (zero-GC; rift spawns queued for Stage 11)
    updateArenaFeatures(dt, this.arenaFeatureHost);

    this.updatePrismMines(dt * chronosStasisScale, isDemo);

    // 7. Contagion fuse detonation pass
    this.updateContagionDetonations(dt);

    // 8. Spread contagion & trigger Cryo Shatter from freshly killed enemies (spatial hash still 100% valid!)
    this.spreadContagionFromDead(isDemo);
    this.triggerOnDeathSynergiesFromDead();

    // 9. Move live enemies with fluid separation & player collision (spatial hash still 100% valid!)
    this.updateEnemiesMovement(dt * chronosStasisScale, isDemo);

    // 10. ONLY place performing enemies.swapRemove(): compact dead enemies, award kills/XP/dust/bosses
    this.sweepDeadEnemies(isDemo);

    // 11. Resolve deferred post-compaction spawns & AoE pulses safely
    this.flushPostCompactionQueues(isDemo);

    // 12. Pickups, floating damage numbers, visual pools, contextual tips, camera & adaptive BGM intensity
    this.updatePickups(dt, isDemo);
    this.damageNumbers.update(baseDt);
    this.updateVisualPools(dt);
    if (!isDemo) {
      this.updateContextualTips(baseDt);
    }
    this.updateCamera(baseDt);

    if (!isDemo) {
      this.bgmSyncTimer -= baseDt;
      if (this.bgmSyncTimer <= 0) {
        this.bgmSyncTimer = 0.16;
        const swarmFactor = Math.min(1, this.enemies.count / 1200);
        const chainFactor = Math.min(1, this.chainCount / 220);
        const lowHpFactor = this.player.maxHp > 0 && this.player.hp / this.player.maxHp < 0.35 ? 0.3 : 0;
        const intensity = Math.min(1, 0.22 + swarmFactor * 0.45 + chainFactor * 0.25 + lowHpFactor);
        this.audio.setMusicIntensity(intensity, this.overdriveActive);
      }
    }
  }

  private handleGrazeEvent(grazed: number, gx: number, gy: number): void {
    this.grazeCount += grazed;
    this.grazeStreak += grazed;
    this.grazeStreakTimer = 2.6;
    this.grazeFlashTimer = 0.16;
    this.audio.playGraze(this.grazeStreak, gx);
    this.advanceContractProgress('graze', grazed);

    const hullGrazeMult = this.selectedHullId === 'auroraX' ? 2.0 : 1.0;
    const routeGrazeMult = this.activeRouteEffects?.grazeChargeMult ?? 1.0;
    const odGain =
      2.8 *
      grazed *
      this.challengeMods.grazeChargeMult *
      routeGrazeMult *
      (1 + this.relicAgg.grazeOverdriveMultBonus) *
      hullGrazeMult;
    if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + odGain);
    }

    if (this.chainCount > 0) {
      this.chainTimer = Math.min(this.chainMaxTimer, this.chainTimer + 0.35 * grazed);
    }

    // Relic `grazeCapacitor`: heal 1.5 HP with 0.35s ICD
    if (
      this.relicAgg.grazeHealAmount > 0 &&
      this.grazeHealCooldown <= 0 &&
      !this.curseAgg.disableHealPacks
    ) {
      this.grazeHealCooldown = this.relicAgg.grazeHealCooldownSec || 0.35;
      this.healPlayer(this.relicAgg.grazeHealAmount, true);
    }

    this.damageNumbers.spawn(gx, gy - 10, grazed, DMG_NUM_GRAZE);
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * TWO_PI;
      const spd = 140 + Math.random() * 140;
      this.particles.spawn(gx, gy, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 4.0, 0.2, 0.45, 0.96, 1.0, 0.95, PARTICLE_SPARK);
    }
  }

  /**
   * Centralized zero-GC enemy damage handler covering vulnerability, chill synergy,
   * Boss/Fortified segmented shields + 0.032s shield-break hit-stop, shatterPrism armor shred,
   * astralReaperOrder execution, and floating damage numbers.
   */
  private applyDamageToEnemy(
    idx: number,
    rawDmg: number,
    isCrit: boolean,
    allowNumbers: boolean,
    isBlade: boolean,
    isCryo: boolean,
    sourceIdx = DMG_SRC_PRIMARY,
    isBlast = false,
  ): void {
    const e = this.enemies;
    if (idx < 0 || idx >= e.count || e.hp[idx] <= 0) return;

    const eid = e.id[idx];
    const kind = e.kind[idx];
    const prevHp = e.hp[idx];
    const prevShield = e.shieldHp[idx];
    const vuln = this.vfx.getEnemyVulnMultiplier(idx, eid);
    const chilled =
      this.vfx.getEnemyChillIntensity(idx, eid) > 0 || this.vfx.isEnemyFrozen(idx, eid);
    const frostBonus = chilled ? 1 + this.synergyBonuses.vsChilledDmgBonus : 1.0;

    // Bipolar Opposite-Phase Break Bonus: +35% damage & 1.8x shield shred against opposite polarity!
    const ePol = e.polarity[idx];
    const isOppositePolarity =
      this.mode === 'playing' && ePol !== POLARITY_NONE && ePol !== this.playerPolarity;
    const polarityDmgMult = isOppositePolarity ? 1.35 : 1.0;
    const polarityShieldMult = isOppositePolarity ? 1.8 : 1.0;

    let dmg = rawDmg * vuln * frostBonus * polarityDmgMult;

    // Boss Stagger Break Window: exposed core takes +60% burst damage!
    if (kind === ENEMY_CORE && this.bossStaggerTimer > 0) {
      dmg *= 1.6;
    }

    // Blast 4-tier synergy (`vsArmorShieldDmgBonus` + `blastApplyBurnSec`): applies +30% to BOTH shielded AND unshielded armored/elite/boss targets + 2.5s burn!
    const isArmoredOrShielded =
      prevShield > 0 ||
      e.isElite[idx] !== 0 ||
      kind === ENEMY_CORE ||
      kind === ENEMY_HEAVY ||
      kind === ENEMY_OCTO_HIVE ||
      kind === ENEMY_AEGIS_PENTAGON ||
      kind === ENEMY_GRAV_ANCHOR ||
      kind === ENEMY_NOVA_BEACON;
    if (isArmoredOrShielded && this.synergyBonuses.vsArmorShieldDmgBonus > 0) {
      dmg *= 1 + this.synergyBonuses.vsArmorShieldDmgBonus;
    }
    if (isBlast && this.synergyBonuses.blastApplyBurnSec > 0) {
      this.vfx.applyBurn(idx, eid, this.synergyBonuses.blastApplyBurnSec, Math.max(14, dmg * 0.28));
    }

    // Aegis ally shield DR (partially ignored by Barrage 6-tier Overdrive)
    if ((e.flags[idx] & FLAG_AEGIS_SHIELDED) !== 0) {
      const armorIgnore = this.overdriveActive ? this.synergyBonuses.overdriveArmorIgnorePct : 0;
      dmg *= 0.6 + 0.4 * armorIgnore;
    }

    // Active Boss Segmented Shield or Fortified Elite Shield (35% DR while shield holds!)
    if (prevShield > 0) {
      const armorIgnore = this.overdriveActive ? this.synergyBonuses.overdriveArmorIgnorePct : 0;
      const cryoBossBonus = isCryo && kind === ENEMY_CORE ? 1 + this.synergyBonuses.bossCryoShieldBonus : 1.0;
      const dr = Math.max(0.65, 0.65 + 0.35 * armorIgnore);
      const shieldDmg = dmg * dr * cryoBossBonus * polarityShieldMult;

      const remShield = prevShield - shieldDmg;
      e.shieldHp[idx] = remShield > 0 ? remShield : 0;

      // Bleed-through (35%) + any overflow goes to HP so Boss bar visibly responds
      const overflow = remShield < 0 ? -remShield : 0;
      e.hp[idx] -= shieldDmg * 0.35 + overflow;

      // Check shield segment break!
      if (kind === ENEMY_CORE && this.activeBossDef && this.bossShieldPerSegment > 0) {
        const nextSegs =
          e.shieldHp[idx] <= 0 ? 0 : Math.ceil(e.shieldHp[idx] / this.bossShieldPerSegment);
        if (nextSegs < this.bossShieldSegments) {
          this.bossShieldSegments = nextSegs;
          this.triggerShieldBreakFeedback(e.x[idx], e.y[idx], true);
        }
        // Full Boss shield depletion triggers Boss Stagger Break (+60% damage exposed core window for 3.5s!)
        if (prevShield > 0 && e.shieldHp[idx] <= 0) {
          this.triggerBossStaggerBreak(e.x[idx], e.y[idx]);
        }
      } else if (prevShield > 0 && e.shieldHp[idx] <= 0) {
        this.triggerShieldBreakFeedback(e.x[idx], e.y[idx], false);
      }
    } else {
      e.hp[idx] -= dmg;
    }

    // Vamp Core Boss/Elite sustain: every 15% HP threshold crossed triggers heal (0.5s ICD)!
    if (
      this.mode === 'playing' &&
      this.build.vampCore > 0 &&
      !this.curseAgg.disableHealPacks &&
      this.vampHealCooldown <= 0 &&
      (kind === ENEMY_CORE || e.isElite[idx] !== 0)
    ) {
      const maxHp = Math.max(1, e.maxHp[idx]);
      const prevBand = Math.floor(prevHp / maxHp / 0.15);
      const nextBand = Math.floor(Math.max(0, e.hp[idx]) / maxHp / 0.15);
      if (nextBand < prevBand) {
        this.vampHealCooldown = 0.5;
        this.healPlayer(4 + this.build.vampCore * 1.5, false);
      }
    }

    // Record zero-GC 64-slot DPS & kill telemetry
    if (this.mode === 'playing') {
      const hpLoss = prevHp - (e.hp[idx] > 0 ? e.hp[idx] : 0);
      const shieldLoss = prevShield - (e.shieldHp[idx] > 0 ? e.shieldHp[idx] : 0);
      const dealt = (hpLoss > 0 ? hpLoss : 0) + (shieldLoss > 0 ? shieldLoss : 0);
      if (dealt > 0) {
        const sIdx = sourceIdx >= 0 && sourceIdx < MAX_DAMAGE_SOURCES ? sourceIdx : DMG_SRC_PRIMARY;
        this.damageBySource[sIdx] += dealt;
        this.totalRunDamage += dealt;
        if (e.hp[idx] <= 0) {
          this.killsBySource[sIdx] += 1;
        }
      }
    }

    const flashAmt = isCrit ? 1.0 : 0.72;
    if (e.hitFlash[idx] < flashAmt) {
      e.hitFlash[idx] = flashAmt;
    }

    // Relic `shatterPrism`: crit applies +25% armor shred for 4s
    if (isCrit && this.relicAgg.critArmorShredBonus > 0) {
      this.vfx.applyArmorShredVuln(
        idx,
        eid,
        this.relicAgg.critArmorShredSec || 4.0,
        this.relicAgg.critArmorShredBonus,
      );
    }

    // Relic `astralReaperOrder`: execute low-HP enemies & spread contagion!
    if (e.hp[idx] > 0) {
      const execRatio =
        kind === ENEMY_CORE ? this.relicAgg.executeBossHpRatio : this.relicAgg.executeEnemyHpRatio;
      if (execRatio > 0 && e.hp[idx] / Math.max(1, e.maxHp[idx]) <= execRatio) {
        const execVal = Math.max(1, Math.round(e.hp[idx]));
        e.hp[idx] = 0;
        if (this.mode === 'playing') {
          this.damageBySource[DMG_SRC_RELIC_EFFECT] += execVal;
          this.totalRunDamage += execVal;
          this.killsBySource[DMG_SRC_RELIC_EFFECT] += 1;
          const isBigExecute = kind === ENEMY_CORE || e.isElite[idx] !== 0 || execVal >= 220;
          this.damageNumbers.spawn(
            e.x[idx],
            e.y[idx] - 12,
            execVal,
            isBigExecute ? DMG_NUM_EXECUTE : DMG_NUM_NORMAL,
          );
        }
        if (this.relicAgg.executeSpreadContagion) {
          this.infectEnemy(idx, 0);
        }
      }
    }

    // Beam Synergy 6-tier Apex Awakening: primary/refracted hits trigger cross-prism resonance starbursts!
    if (
      this.mode === 'playing' &&
      this.synergyBonuses.tiers.beam >= 3 &&
      this.beamApexPulseIcd <= 0 &&
      (sourceIdx === DMG_SRC_PRIMARY || sourceIdx === DMG_SRC_REFRACT_PILLAR)
    ) {
      this.beamApexPulseIcd = 0.28;
      const bx = e.x[idx];
      const by = e.y[idx];
      const pulseDmg = Math.max(dmg * 0.65, this.getPrimaryDamage() * 1.15);
      this.vfx.applyArmorShredVuln(idx, eid, 3.0, 0.22);
      this.vfx.starbursts.spawn(bx, by, 96, this.simTime * 1.5, 0.28, 0.96, 0.44, 1.0);
      this.shockwaves.spawn(bx, by, 10, 115, 11, 0.26, 0.96, 0.44, 1.0, 0.94);
      this.applyCircleDamage(bx, by, 115, pulseDmg, 1.05, 80, false, 0, false, DMG_SRC_REFRACT_PILLAR);
    }

    if (isBlade && this.synergyBonuses.bladeHitOverdriveGain > 0 && !this.overdriveActive && this.overdriveCooldownTimer <= 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + this.synergyBonuses.bladeHitOverdriveGain * 100);
    }

    if (allowNumbers && this.mode === 'playing') {
      if (isCrit) {
        this.damageNumbers.spawn(e.x[idx], e.y[idx] - 8, dmg, DMG_NUM_CRIT);
      } else if (kind === ENEMY_CORE || e.isElite[idx] !== 0 || dmg >= 14) {
        this.damageNumbers.spawn(e.x[idx], e.y[idx] - 4, dmg, DMG_NUM_NORMAL);
      }
    }
  }

  private triggerBossStaggerBreak(x: number, y: number): void {
    if (this.mode !== 'playing') return;
    this.bossStaggerTimer = 3.5;
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
    this.addTrauma(0.62);
    this.onChroma?.(0.014);
    (this.audio as unknown as { playBossStagger?: () => void }).playBossStagger?.();
    this.damageNumbers.spawn(x, y - 34, 60, DMG_NUM_STAGGER);
    this.shockwaves.spawn(x, y, 22, 290, 22, 0.44, 1.0, 0.84, 0.24, 0.98);
    this.shockwaves.spawn(x, y, 14, 220, 14, 0.36, 0.24, 0.96, 1.0, 0.95);
    this.vfx.starbursts.spawn(x, y, 165, 0, 0.42, 1.0, 0.84, 0.24);
    this.emitSpaceRipple(x, y, 300, 1.05, 0.14, true);
    this.onBanner?.(
      '护盾击破 · 核心暴露 3.5 秒（受伤害 +60%！）',
      '首领移速与攻频大幅骤降 · 抓准窗口按 T 开终极过载灌伤害！',
      'fusion',
    );
  }

  private triggerShieldBreakFeedback(x: number, y: number, isBoss: boolean): void {
    if (this.mode !== 'playing') return;
    this.hitStopTimer = Math.max(this.hitStopTimer, isBoss ? 0.032 : 0.02);
    this.addTrauma(isBoss ? 0.48 : 0.25);
    this.onChroma?.(isBoss ? 0.011 : 0.006);
    if (isBoss) {
      this.audio.playBossPhaseBreak(x);
    } else {
      this.audio.playShieldCrack(x);
    }
    this.damageNumbers.spawn(x, y - 22, 0, DMG_NUM_SHIELD_BREAK);
    const debrisCount = isBoss ? 18 : 10;
    for (let k = 0; k < debrisCount; k++) {
      const a = (k / debrisCount) * TWO_PI + Math.random() * 0.35;
      const spd = (isBoss ? 220 : 160) + Math.random() * 240;
      this.particles.spawn(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        a,
        (Math.random() - 0.5) * 18,
        isBoss ? 9.5 : 6.8,
        0.48 + Math.random() * 0.22,
        0.48,
        0.95,
        1.0,
        0.98,
        PARTICLE_DEBRIS,
      );
    }
    this.shockwaves.spawn(x, y, 18, isBoss ? 210 : 120, isBoss ? 16 : 11, 0.34, 0.45, 0.96, 1.0, 0.96);
  }

  private rebuildSpatialHash(): void {
    this.grid.clear();
    const n = this.enemies.count;
    const ex = this.enemies.x;
    const ey = this.enemies.y;
    for (let i = 0; i < n; i++) {
      this.grid.insert(i, ex[i], ey[i]);
    }
  }

  private updateDemoPlayer(dt: number): void {
    const p = this.player;
    const orbitA = this.simTime * 0.42;
    const targetX = Math.cos(orbitA) * 520 + Math.sin(orbitA * 2.1) * 180;
    const targetY = Math.sin(orbitA * 0.85) * 380;
    const dx = targetX - p.x;
    const dy = targetY - p.y;
    const len = Math.hypot(dx, dy) || 1;

    p.vx += ((dx / len) * 290 - p.vx) * Math.min(1, dt * 5);
    p.vy += ((dy / len) * 290 - p.vy) * Math.min(1, dt * 5);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    this.demoAimAngle = this.findAutoAimAngle(p.x, p.y, this.demoAimAngle + dt * 0.6);
    p.angle = this.demoAimAngle;

    this.demoDashTimer -= dt;
    if (this.demoDashTimer <= 0) {
      this.demoDashTimer = 3.4 + Math.random() * 1.4;
      const c = this.theme.shockwaveColor;
      this.shockwaves.spawn(p.x, p.y, 16, 210, 14, 0.34, c[0], c[1], c[2], 0.88);
      this.vfx.onPlayerDash(p.x, p.y, p.angle, this.vfxCtx);
      this.carveShockwave(p.x, p.y, 190, 48, 520, true);
    }

    p.trailTimer -= dt;
    if (p.trailTimer <= 0) {
      p.trailTimer = 0.036;
      this.trails.spawn(p.x, p.y, p.angle, 22, 0.28, 0);
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4.5);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (this.perfectDashCooldown > 0) {
      this.perfectDashCooldown = Math.max(0, this.perfectDashCooldown - dt);
    }
    if (this.perfectDashWindowTimer > 0) {
      this.perfectDashWindowTimer = Math.max(0, this.perfectDashWindowTimer - dt);
    }
    if (this.tacticalPulseCooldown > 0) {
      this.tacticalPulseCooldown = Math.max(0, this.tacticalPulseCooldown - dt);
    }
    if (this.polarityShiftCooldown > 0) {
      this.polarityShiftCooldown = Math.max(0, this.polarityShiftCooldown - dt);
    }
    if (this.polarityShiftSnapCooldown > 0) {
      this.polarityShiftSnapCooldown = Math.max(0, this.polarityShiftSnapCooldown - dt);
    }
    if (this.polarityShiftFlashTimer > 0) {
      this.polarityShiftFlashTimer = Math.max(0, this.polarityShiftFlashTimer - dt);
    }
    if (this.polarityAbsorbStreakTimer > 0) {
      this.polarityAbsorbStreakTimer -= dt;
      if (this.polarityAbsorbStreakTimer <= 0) this.polarityAbsorbStreak = 0;
    }

    // Input buffering (zero dropped inputs right as CD finishes!)
    if (input.dashPressed) this.dashBufferTimer = 0.14;
    else if (this.dashBufferTimer > 0) this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);

    if (input.overdrivePressed) this.overdriveBufferTimer = 0.15;
    else if (this.overdriveBufferTimer > 0) this.overdriveBufferTimer = Math.max(0, this.overdriveBufferTimer - dt);

    if (input.primaryActionPressed) this.tacticalPulseBufferTimer = 0.14;
    else if (this.tacticalPulseBufferTimer > 0) {
      this.tacticalPulseBufferTimer = Math.max(0, this.tacticalPulseBufferTimer - dt);
    }

    if (input.polarityShiftPressed) this.polarityShiftBufferTimer = 0.14;
    else if (this.polarityShiftBufferTimer > 0) {
      this.polarityShiftBufferTimer = Math.max(0, this.polarityShiftBufferTimer - dt);
    }

    if (this.polarityShiftBufferTimer > 0 && this.polarityShiftCooldown <= 0) {
      this.polarityShiftBufferTimer = 0;
      this.togglePolarity();
    }

    if (this.overdriveBufferTimer > 0 && !this.overdriveActive && this.overdriveCharge >= 100) {
      this.overdriveBufferTimer = 0;
      this.triggerOverdrive();
    }

    if (this.tacticalPulseBufferTimer > 0 && this.tacticalPulseCooldown <= 0) {
      this.tacticalPulseBufferTimer = 0;
      this.triggerTacticalPulse();
    }

    let mx = input.moveX;
    let my = input.moveY;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) {
      mx /= mLen;
      my /= mLen;
    }

    // Trigger Dash (supports buffered input!)
    if (this.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      p.dashTimer = 0.22;
      this.perfectDashWindowTimer = 0.26;
      this.perfectDashTriggeredThisDash = false;
      p.invulnTimer = Math.max(p.invulnTimer, 0.32 + this.relicAgg.dashInvulnBonusSec);
      const isAuroraOverdrive = this.overdriveActive && this.selectedHullId === 'auroraX';
      p.dashCooldown = isAuroraOverdrive ? 0.35 : p.dashMaxCooldown;
      if (mLen > 0.1) {
        p.dashDirX = mx;
        p.dashDirY = my;
      } else {
        p.dashDirX = Math.cos(p.angle);
        p.dashDirY = Math.sin(p.angle);
      }

      // Check Perfect Dash BEFORE departure shockwave clears nearby bullets!
      this.tryTriggerPerfectDash(p.x, p.y);

      // Aurora-X Hull: dashing immediately reloads primary shotgun volley!
      if (this.selectedHullId === 'auroraX') {
        p.fireTimer = 0;
      }
      // Bastion-M disengages anchored fortress stance when dashing
      this.bastionAnchorTimer = 0;
      this.bastionDeployed = false;

      // Mirage-N (`dashSpawnsMirageTurret`): deploy physical refracting mirage turret at departure point!
      if (this.activeHullDef.stats.dashSpawnsMirageTurret) {
        this.vfx.spawnMirageTurret(
          p.x,
          p.y,
          this.activeHullDef.stats.mirageTurretDurationSec || 4.5,
          false,
          this.vfxCtx,
        );
      }

      // Tempest-R (`dashLightningStorm`): call down 2 high-voltage lightning bolts at dash departure!
      if (this.activeHullDef.stats.dashLightningStorm) {
        this.triggerTempestDashStorm(p.x, p.y);
      }

      this.audio.playDash();
      this.addTrauma(0.24);
      this.onChroma?.(0.006);
      const sw = this.theme.playerGlow;
      const baseWaveR = (135 + this.build.dashWave * 36) * this.getSkillRadiusMult();
      const waveR =
        (this.activeHullDef.stats.dashAuroraRipple ? baseWaveR * 1.25 : baseWaveR) *
        (isAuroraOverdrive ? 1.45 : 1.0);
      this.shockwaves.spawn(p.x, p.y, 14, waveR, 14, 0.28, sw[0], sw[1], sw[2], 0.92);
      this.emitSpaceRipple(
        p.x,
        p.y,
        waveR,
        this.activeHullDef.stats.dashAuroraRipple ? 0.92 : 0.72,
        0.57,
        true,
      );
      if (this.activeHullDef.stats.dashAuroraRipple) {
        this.vfx.spawnPhotonWave(p.x, p.y, waveR, 0.52, 0.2, 0.9, 1.0, 3.2);
        if (isAuroraOverdrive) {
          // Aurora-X Signature Overdrive: double chromatic aurora wave burst!
          this.vfx.spawnPhotonWave(p.x, p.y, waveR * 1.32, 0.62, 0.72, 0.32, 1.0, 4.0);
          this.shockwaves.spawn(p.x, p.y, 20, waveR * 1.25, 16, 0.34, 0.96, 0.24, 0.78, 0.95);
        }
      }
      this.vfx.onPlayerDash(p.x, p.y, Math.atan2(p.dashDirY, p.dashDirX), this.vfxCtx);

      // Chronos-K Hull: Dash REFLECTS hostile enemy bullets within 240px back as high-damage retaliation shots!
      if (this.activeHullDef.stats.dashReflectBullets) {
        const reflected = this.reflectEnemyBulletsInRadius(p.x, p.y, 240);
        if (reflected > 0) {
          this.audio.playMirrorRefract(p.x);
          this.shockwaves.spawn(p.x, p.y, 18, 240, 14, 0.3, COL_CHRONO_VIOLET[0], COL_CHRONO_VIOLET[1], COL_CHRONO_VIOLET[2], 0.95);
          if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
            this.overdriveCharge = Math.min(100, this.overdriveCharge + Math.min(12, reflected * 2.5));
          }
        }
      } else {
        const cleared = this.enemyBullets.clearRadius(p.x, p.y, waveR);
        if (cleared > 0) {
          if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
            this.overdriveCharge = Math.min(
              100,
              this.overdriveCharge + Math.min(cleared, 6) * 1.8 * this.challengeMods.grazeChargeMult,
            );
          }
          const sparkCount = Math.min(18, cleared * 4);
          for (let k = 0; k < sparkCount; k++) {
            const a = (k / sparkCount) * TWO_PI + Math.random() * 0.4;
            const spd = 260 + Math.random() * 260;
            this.particles.spawn(p.x, p.y, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.4, 0.26, 0.24, 0.9, 1.0, 0.98, PARTICLE_SPARK);
          }
        }
      }

      const dashWaveDmg =
        (28 + this.build.dashWave * 18) *
        this.getGlobalDamageMult() *
        this.getChainDamageBonus() *
        (isAuroraOverdrive ? 2.0 : 1.0);
      this.carveShockwave(
        p.x,
        p.y,
        waveR,
        dashWaveDmg,
        520,
        this.build.dashWave >= 1 || isAuroraOverdrive,
        isAuroraOverdrive ? DMG_SRC_HULL_OVERDRIVE : DMG_SRC_TACTICAL_PULSE,
      );
    }

    const baseSpeed = this.getMoveSpeed();
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = 980 * this.metaBonuses.moveSpeedMult;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      // Check Perfect Dash along dash trajectory BEFORE clearing enemy bullets!
      this.tryTriggerPerfectDash(p.x, p.y);
      this.tryTriggerPerfectDash(p.x + p.vx * dt, p.y + p.vy * dt);
      if (this.activeHullDef.stats.dashReflectBullets) {
        this.reflectEnemyBulletsInRadius(p.x, p.y, 145);
      } else {
        this.enemyBullets.clearRadius(p.x, p.y, 82);
      }
      this.carveShockwave(
        p.x,
        p.y,
        (74 + this.build.dashWave * 14) * this.getSkillRadiusMult(),
        (22 + this.build.dashWave * 14) * this.getGlobalDamageMult() * this.getChainDamageBonus(),
        460,
        this.build.dashWave >= 2,
        DMG_SRC_TACTICAL_PULSE,
      );

      // Dash exit shockwave (+ Dash Aftershock relic + Aurora-X Overdrive double aurora wave!)
      if (p.dashTimer <= 0) {
        const isAuroraOd = this.overdriveActive && this.selectedHullId === 'auroraX';
        const endR = (165 + this.build.dashWave * 42) * this.getSkillRadiusMult() * (isAuroraOd ? 1.35 : 1.0);
        const c = this.theme.shockwaveColor;
        const aftershockExtra =
          this.relicAgg.dashShockwaveDamageMult > 0
            ? this.getPrimaryDamage() * this.relicAgg.dashShockwaveDamageMult
            : 0;
        this.shockwaves.spawn(p.x, p.y, 16, endR, 16, 0.32, c[0], c[1], c[2], 0.95);
        if (isAuroraOd) {
          this.shockwaves.spawn(p.x, p.y, 12, endR * 1.22, 12, 0.34, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2], 0.94);
        }
        this.carveShockwave(
          p.x,
          p.y,
          endR,
          ((32 + this.build.dashWave * 22) * this.getGlobalDamageMult() * this.getChainDamageBonus() + aftershockExtra) *
            (isAuroraOd ? 1.85 : 1.0),
          620,
          true,
          isAuroraOd ? DMG_SRC_HULL_OVERDRIVE : DMG_SRC_TACTICAL_PULSE,
        );

        // Tempest-R (`dashLightningStorm`): call down 2 high-voltage lightning bolts at dash arrival!
        if (this.activeHullDef.stats.dashLightningStorm) {
          this.triggerTempestDashStorm(p.x, p.y);
        }
      }
    } else {
      // Allow late golden-window Perfect Dash check during the remaining 0.04s grace after dashTimer ends
      if (this.perfectDashWindowTimer > 0) {
        this.tryTriggerPerfectDash(p.x, p.y);
      }
      const targetVx = mx * baseSpeed;
      const targetVy = my * baseSpeed;
      const accel = Math.min(1, dt * 13);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;

      const curSpeed = Math.hypot(p.vx, p.vy);
      // Helios-V Hull: low-speed movement automatically charges temporary shield!
      if (this.selectedHullId === 'heliosV' && curSpeed < baseSpeed * 0.42) {
        this.grantTempShield(3.5 * dt);
      }
      // Bastion-M Hull (`stationaryFirepowerBonus`): moving < 35% speed for >= 0.4s enters Fortress Deployed stance (+100% firepower + heavy knockback)!
      if ((this.activeHullDef.stats.stationaryFirepowerBonus ?? 0) > 0) {
        if (curSpeed < baseSpeed * 0.35) {
          this.bastionAnchorTimer += dt;
          if (!this.bastionDeployed && this.bastionAnchorTimer >= 0.4) {
            this.bastionDeployed = true;
            this.shockwaves.spawn(p.x, p.y, 12, 76, 9, 0.24, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.92);
            this.audio.playShieldBlock(p.x);
          }
        } else {
          this.bastionAnchorTimer = Math.max(0, this.bastionAnchorTimer - dt * 2.2);
          if (this.bastionAnchorTimer < 0.15) {
            this.bastionDeployed = false;
          }
        }
      } else {
        this.bastionDeployed = false;
      }
      // Relic `prismCapacitor`: moving below 35% max speed charges up to 3 burst stacks!
      if (this.relicAgg.stationaryChargeMaxStacks > 0) {
        const thresh = this.relicAgg.lowSpeedChargeThreshold || 0.35;
        if (curSpeed <= baseSpeed * thresh) {
          this.stationaryChargeAccum += dt;
          if (this.stationaryChargeAccum >= 1.0 && this.stationaryChargeStacks < this.relicAgg.stationaryChargeMaxStacks) {
            this.stationaryChargeAccum -= 1.0;
            this.stationaryChargeStacks += 1;
            this.shockwaves.spawn(p.x, p.y, 10, 56, 6, 0.22, 0.48, 0.9, 1.0, 0.85);
          }
        } else {
          this.stationaryChargeAccum = Math.max(0, this.stationaryChargeAccum - dt * 0.5);
        }
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Soft circular arena containment
    const dist = Math.hypot(p.x, p.y);
    const maxR = ARENA_RADIUS - 28;
    if (dist > maxR) {
      const s = maxR / dist;
      p.x *= s;
      p.y *= s;
    }

    // Aiming: Auto-Aim (unless Blind Hunter curse disables it or player toggles R)
    const useAutoAim = input.autoAim && !this.curseAgg.disableAutoAim;
    if (useAutoAim) {
      p.angle = this.findAutoAimAngle(p.x, p.y, p.angle, dt);
    } else {
      this.autoTargetActive = false;
      this.autoTargetId = -1;
      if (input.useMouseAim) {
        const adx = input.mouseWorldX - p.x;
        const ady = input.mouseWorldY - p.y;
        if (adx * adx + ady * ady > 9) {
          p.angle = Math.atan2(ady, adx);
        }
      }
    }

    // Thruster / dash ghost trail
    p.trailTimer -= dt;
    const trailInterval = p.dashTimer > 0 ? 0.014 : 0.036;
    if (p.trailTimer <= 0 && (p.dashTimer > 0 || p.vx * p.vx + p.vy * p.vy > 900)) {
      p.trailTimer = trailInterval;
      this.trails.spawn(
        p.x,
        p.y,
        p.angle,
        p.dashTimer > 0 ? 28 : 21,
        p.dashTimer > 0 ? 0.32 : 0.22,
        p.dashTimer > 0 ? 1 : 0,
      );
    }
  }

  private reflectEnemyBulletsInRadius(cx: number, cy: number, radius: number): number {
    const eb = this.enemyBullets;
    const rSq = radius * radius;
    let reflected = 0;
    for (let i = 0; i < eb.count; i++) {
      if (eb.reflected[i] !== 0) continue;
      const dx = eb.x[i] - cx;
      const dy = eb.y[i] - cy;
      if (dx * dx + dy * dy <= rSq) {
        eb.reflected[i] = 1;
        eb.vx[i] = -eb.vx[i] * 1.65;
        eb.vy[i] = -eb.vy[i] * 1.65;
        eb.angle[i] = Math.atan2(eb.vy[i], eb.vx[i]);
        eb.life[i] = Math.max(eb.life[i], 1.35);
        eb.maxLife[i] = Math.max(eb.maxLife[i], eb.life[i]);
        reflected++;
        this.particles.spawn(
          eb.x[i],
          eb.y[i],
          eb.vx[i] * 0.2,
          eb.vy[i] * 0.2,
          eb.angle[i],
          0,
          6.0,
          0.22,
          COL_CHRONO_VIOLET[0],
          COL_CHRONO_VIOLET[1],
          COL_CHRONO_VIOLET[2],
          0.96,
          PARTICLE_SPARK,
        );
      }
    }
    return reflected;
  }

  private updateReflectedEnemyBullets(dt: number): void {
    const eb = this.enemyBullets;
    if (eb.count === 0) return;
    const e = this.enemies;
    const head = this.grid.head;
    const next = this.grid.next;
    const dmgScale = 4.8 * this.getGlobalDamageMult();
    // Iterate backwards so swapRemove is safe
    for (let b = eb.count - 1; b >= 0; b--) {
      if (eb.reflected[b] === 0) continue;
      const bx = eb.x[b];
      const by = eb.y[b];
      const br = eb.radius[b] + 8;
      const cx = this.grid.cellX(bx);
      const cy = this.grid.cellY(by);
      const minX = cx > 0 ? cx - 1 : 0;
      const maxX = cx < GRID_MASK ? cx + 1 : GRID_MASK;
      const minY = cy > 0 ? cy - 1 : 0;
      const maxY = cy < GRID_MASK ? cy + 1 : GRID_MASK;

      let hit = false;
      for (let gy = minY; gy <= maxY && !hit; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minX; gx <= maxX && !hit; gx++) {
          let idx = head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - bx;
              const dy = e.y[idx] - by;
              const hr = e.size[idx] * 0.65 + br;
              if (dx * dx + dy * dy <= hr * hr) {
                const isBastionOd = this.overdriveActive && this.selectedHullId === 'bastionM';
                const retaliateDmg = Math.max(36, eb.damage[b] * dmgScale) * (isBastionOd ? 1.45 : 1.0);
                const src =
                  this.overdriveActive && (this.selectedHullId === 'chronosK' || this.selectedHullId === 'bastionM')
                    ? DMG_SRC_HULL_OVERDRIVE
                    : DMG_SRC_TACTICAL_PULSE;
                this.applyDamageToEnemy(idx, retaliateDmg, true, true, false, false, src);
                const rCol = isBastionOd ? COL_GOLD_SPARK : COL_CHRONO_VIOLET;
                this.shockwaves.spawn(bx, by, 8, 72, 8, 0.22, rCol[0], rCol[1], rCol[2], 0.92);
                eb.swapRemove(b);
                hit = true;
                break;
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    void dt;
  }

  private findAutoAimAngle(px: number, py: number, fallbackAngle: number, dt = 0.016): number {
    const n = this.enemies.count;
    if (n === 0) {
      this.autoTargetActive = false;
      this.autoTargetId = -1;
      return fallbackAngle;
    }

    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const esize = this.enemies.size;
    const ehp = this.enemies.hp;
    const eid = this.enemies.id;
    const kind = this.enemies.kind;

    const searchRad = Math.min(
      820,
      Math.max(560, Math.hypot(this.viewHalfW, this.viewHalfH) * 0.72),
    );
    const searchRadSq = searchRad * searchRad;
    let bestIdx = -1;
    let bestScoreSq = searchRadSq;

    const minCx = this.grid.cellX(px - searchRad);
    const maxCx = this.grid.cellX(px + searchRad);
    const minCy = this.grid.cellY(py - searchRad);
    const maxCy = this.grid.cellY(py + searchRad);
    const head = this.grid.head;
    const next = this.grid.next;
    const prevId = this.autoTargetId;

    let urgentIdx = -1;
    let urgentDistSq = 125 * 125;

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let i = head[row | gx];
        while (i !== -1) {
          if (ehp[i] > 0) {
            const dx = ex[i] - px;
            const dy = ey[i] - py;
            const d2 = dx * dx + dy * dy;
            if (d2 <= searchRadSq) {
              if (d2 < urgentDistSq) {
                urgentDistSq = d2;
                urgentIdx = i;
              }
              const score = eid[i] === prevId ? d2 * 0.72 : d2;
              if (score < bestScoreSq) {
                bestScoreSq = score;
                bestIdx = i;
              }
            }
          }
          i = next[i];
        }
      }
    }

    const bossLockRad = Math.min(980, searchRad + 180);
    if (
      urgentIdx < 0 &&
      this.activeCoreIndex >= 0 &&
      this.activeCoreIndex < n &&
      ehp[this.activeCoreIndex] > 0 &&
      kind[this.activeCoreIndex] === ENEMY_CORE
    ) {
      const cdx = ex[this.activeCoreIndex] - px;
      const cdy = ey[this.activeCoreIndex] - py;
      if (cdx * cdx + cdy * cdy <= bossLockRad * bossLockRad) {
        bestIdx = this.activeCoreIndex;
      }
    } else if (urgentIdx >= 0) {
      bestIdx = urgentIdx;
    }

    if (bestIdx < 0) {
      this.autoTargetActive = false;
      this.autoTargetId = -1;
      return fallbackAngle;
    }

    this.autoTargetActive = true;
    this.autoTargetX = ex[bestIdx];
    this.autoTargetY = ey[bestIdx];
    this.autoTargetRadius = esize[bestIdx] * 0.65;
    this.autoTargetId = eid[bestIdx];

    const targetAngle = Math.atan2(ey[bestIdx] - py, ex[bestIdx] - px);
    let diff = targetAngle - fallbackAngle;
    while (diff > Math.PI) diff -= TWO_PI;
    while (diff < -Math.PI) diff += TWO_PI;
    const maxStep = 22 * dt;
    if (Math.abs(diff) <= maxStep) return targetAngle;
    return fallbackAngle + Math.sign(diff) * maxStep;
  }

  private tryTriggerPerfectDash(px: number, py: number): boolean {
    if (
      this.mode !== 'playing' ||
      this.perfectDashTriggeredThisDash ||
      this.perfectDashCooldown > 0
    ) {
      return false;
    }

    // 1. Check hostile enemy projectiles within 52px of the dash path
    const eb = this.enemyBullets;
    for (let i = 0; i < eb.count; i++) {
      if (eb.reflected[i] !== 0) continue;
      const dx = eb.x[i] - px;
      const dy = eb.y[i] - py;
      const reach = 52 + eb.radius[i];
      if (dx * dx + dy * dy <= reach * reach) {
        this.triggerPerfectDash(px, py);
        return true;
      }
    }

    // 2. Check close-skimming an active/attacking Elite or Boss via SpatialHashGrid (zero GC)
    const searchR = 132;
    const minCx = this.grid.cellX(px - searchR);
    const maxCx = this.grid.cellX(px + searchR);
    const minCy = this.grid.cellY(py - searchR);
    const maxCy = this.grid.cellY(py + searchR);
    const head = this.grid.head;
    const next = this.grid.next;
    const e = this.enemies;

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0 && (e.isElite[idx] !== 0 || e.kind[idx] === ENEMY_CORE)) {
            const dx = e.x[idx] - px;
            const dy = e.y[idx] - py;
            const reach = 52 + e.size[idx] * 0.62;
            if (dx * dx + dy * dy <= reach * reach) {
              this.triggerPerfectDash(px, py);
              return true;
            }
          }
          idx = next[idx];
        }
      }
    }

    return false;
  }

  private triggerPerfectDash(px: number, py: number): void {
    this.perfectDashTriggeredThisDash = true;
    this.perfectDashCooldown = 1.6;
    this.perfectDashSlowMoTimer = 0.14;
    this.perfectDashFlashTimer = 0.35;
    this.onChroma?.(0.01);
    this.addTrauma(0.32);

    // Refund 50% dash cooldown + grant +12 Overdrive energy
    this.player.dashCooldown = Math.max(
      0,
      this.player.dashCooldown - this.player.dashMaxCooldown * 0.5,
    );
    if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
      this.overdriveCharge = Math.min(100, this.overdriveCharge + 12);
    }

    // 240px cyan-gold counter shockwave clearing bullets & blasting enemies
    const counterRad = 240;
    this.enemyBullets.clearRadius(px, py, counterRad);
    const counterDmg =
      (this.getPrimaryDamage() * 2.25 + 48 + this.level * 6) * this.getChainDamageBonus();
    this.carveShockwave(px, py, counterRad, counterDmg, 640, true, DMG_SRC_TACTICAL_PULSE);
    this.shockwaves.spawn(px, py, 16, counterRad, 18, 0.36, 0.18, 0.96, 0.92, 0.98);
    this.shockwaves.spawn(px, py, 10, counterRad * 0.8, 12, 0.3, 1.0, 0.84, 0.32, 0.94);
    this.vfx.starbursts.spawn(px, py, 114, this.player.angle, 0.28, 0.22, 0.96, 0.94);
    this.emitSpaceRipple(px, py, counterRad, 0.84, 0.52, true);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TWO_PI + Math.random() * 0.3;
      const spd = 230 + Math.random() * 240;
      const gold = (k & 1) === 1;
      this.particles.spawn(
        px,
        py,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        a,
        0,
        5.8,
        0.32,
        gold ? 1.0 : 0.2,
        gold ? 0.84 : 0.96,
        gold ? 0.32 : 0.92,
        0.98,
        PARTICLE_SPARK,
      );
    }

    this.damageNumbers.spawn(px, py - 24, 0, DMG_NUM_PERFECT_DASH);
    (this.audio as unknown as { playPerfectDash?: () => void }).playPerfectDash?.();
  }

  private updateTimers(dt: number, isDemo: boolean): void {
    if (this.bossStaggerTimer > 0) this.bossStaggerTimer = Math.max(0, this.bossStaggerTimer - dt);
    if (this.bladeParryLanceIcd > 0) this.bladeParryLanceIcd = Math.max(0, this.bladeParryLanceIcd - dt);
    if (this.beamApexPulseIcd > 0) this.beamApexPulseIcd = Math.max(0, this.beamApexPulseIcd - dt);
    if (this.vampHealCooldown > 0) this.vampHealCooldown = Math.max(0, this.vampHealCooldown - dt);
    if (this.overdriveCooldownTimer > 0) this.overdriveCooldownTimer = Math.max(0, this.overdriveCooldownTimer - dt);
    if (this.grazeFlashTimer > 0) this.grazeFlashTimer = Math.max(0, this.grazeFlashTimer - dt);
    if (this.grazeHealCooldown > 0) this.grazeHealCooldown = Math.max(0, this.grazeHealCooldown - dt);
    if (this.shieldBreakOverdriveCooldown > 0) {
      this.shieldBreakOverdriveCooldown = Math.max(0, this.shieldBreakOverdriveCooldown - dt);
    }
    if (this.slipstreamHasteTimer > 0) this.slipstreamHasteTimer = Math.max(0, this.slipstreamHasteTimer - dt);
    if (this.chainMilestoneBoostTimer > 0) {
      this.chainMilestoneBoostTimer = Math.max(0, this.chainMilestoneBoostTimer - dt);
    }
    if (this.grazeStreakTimer > 0) {
      this.grazeStreakTimer -= dt;
      if (this.grazeStreakTimer <= 0) this.grazeStreak = 0;
    }
    if (this.evoVortexIcd > 0) this.evoVortexIcd = Math.max(0, this.evoVortexIcd - dt);
    if (this.reaperKillSlashIcd > 0) this.reaperKillSlashIcd = Math.max(0, this.reaperKillSlashIcd - dt);
    if (this.tempestArcIcd > 0) this.tempestArcIcd = Math.max(0, this.tempestArcIcd - dt);
    if (this.novaCollapseIcd > 0) this.novaCollapseIcd = Math.max(0, this.novaCollapseIcd - dt);
    if (this.novaAbsorbBhIcd > 0) this.novaAbsorbBhIcd = Math.max(0, this.novaAbsorbBhIcd - dt);
    if (this.evoRampDecayTimer > 0) {
      this.evoRampDecayTimer -= dt;
      if (this.evoRampDecayTimer <= 0) this.evoRampStacks = 0;
    }

    // Tiered Chain Decay (drops 45% + 1.8s grace instead of harsh zeroing!)
    if (this.chainCount > 0) {
      const decayRate = Math.max(0.25, 1 - this.relicAgg.chainDecaySlowPct);
      this.chainTimer -= dt * decayRate;
      if (this.chainTimer <= 0) {
        if (this.chainCount < 12) {
          this.chainCount = 0;
          this.chainTimer = 0;
          this.highestChainMilestone = 0;
        } else {
          this.chainCount = Math.floor(this.chainCount * 0.55);
          this.chainTimer = 1.8;
          let nextHi = 0;
          for (let m = 0; m < CHAIN_MILESTONES.length; m++) {
            if (this.chainCount >= CHAIN_MILESTONES[m]) nextHi = CHAIN_MILESTONES[m];
          }
          this.highestChainMilestone = nextHi;
        }
      }
    }

    if (isDemo) return;

    // Overdrive timer + 7 Hull Signature Overdrives + `overdriveAfterglow` Relic expiry nova!
    if (this.overdriveActive) {
      this.overdriveTimer -= dt;
      if (!this.freeOverdriveActive) {
        this.overdriveCharge = Math.max(0, (this.overdriveTimer / this.overdriveDuration) * 100);
      }

      // Active per-hull signature overdrive behaviors
      if (this.selectedHullId === 'heliosV') {
        this.overdriveCoronaTimer -= dt;
        if (this.overdriveCoronaTimer <= 0) {
          this.overdriveCoronaTimer = 0.26;
          this.fireHeliosCoronaBeam();
        }
      } else if (this.selectedHullId === 'hyperOmega') {
        this.overdriveAutoPulseTimer -= dt;
        if (this.overdriveAutoPulseTimer <= 0) {
          this.overdriveAutoPulseTimer = 1.0;
          const pRad = 260 * this.getSkillRadiusMult();
          this.enemyBullets.clearRadius(this.player.x, this.player.y, pRad);
          this.carveShockwave(
            this.player.x,
            this.player.y,
            pRad,
            this.getPrimaryDamage() * 1.8,
            480,
            false,
            DMG_SRC_HULL_OVERDRIVE,
          );
          this.shockwaves.spawn(this.player.x, this.player.y, 16, pRad, 16, 0.34, 0.68, 0.28, 1.0, 0.96);
          this.vfx.spawnPhotonWave(this.player.x, this.player.y, pRad, 0.48, 0.18, 0.88, 1.0, 3.5);
          this.audio.playMirrorRefract(this.player.x);
        }
      } else if (this.selectedHullId === 'valkyrieS') {
        this.overdriveSwarmTimer -= dt;
        if (this.overdriveSwarmTimer <= 0) {
          this.overdriveSwarmTimer = 1.6;
          this.fireValkyrieSwarmSalvo(6);
        }
      } else if (this.selectedHullId === 'chronosK') {
        const reflected = this.reflectEnemyBulletsInRadius(this.player.x, this.player.y, 115);
        if (reflected > 0) {
          this.audio.playMirrorRefract(this.player.x);
          this.shockwaves.spawn(this.player.x, this.player.y, 14, 128, 10, 0.24, 0.22, 0.78, 1.0, 0.94);
          this.emitSpaceRipple(this.player.x, this.player.y, 140, 0.62, 0.56, false);
        }
        this.overdriveChronoRingTimer -= dt;
        if (this.overdriveChronoRingTimer <= 0) {
          this.overdriveChronoRingTimer = 0.85;
          this.shockwaves.spawn(this.player.x, this.player.y, 20, 185, 8, 0.42, 0.28, 0.74, 1.0, 0.72);
        }
      } else if (this.selectedHullId === 'tempestR') {
        // Sky Thunder Array: every 0.34s drop 3 guaranteed-crit high-voltage chained sky bolts inside viewport!
        this.overdriveTempestTimer -= dt;
        if (this.overdriveTempestTimer <= 0) {
          this.overdriveTempestTimer = 0.34;
          this.fireTempestOverdriveVolley();
        }
      } else if (this.selectedHullId === 'bastionM') {
        // Absolute Bastion: continuous 195px 360° reflective energy dome + 8-way heavy bombardment every 0.42s!
        const reflected = this.reflectEnemyBulletsInRadius(this.player.x, this.player.y, 195);
        if (reflected > 0) {
          this.audio.playMirrorRefract(this.player.x);
          this.shockwaves.spawn(this.player.x, this.player.y, 16, 195, 12, 0.24, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.94);
        }
        this.overdriveBastionDomePulseTimer -= dt;
        if (this.overdriveBastionDomePulseTimer <= 0) {
          this.overdriveBastionDomePulseTimer = 0.36;
          this.shockwaves.spawn(this.player.x, this.player.y, 180, 195, 10, 0.34, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.78);
        }
        this.overdriveBastionTimer -= dt;
        if (this.overdriveBastionTimer <= 0) {
          this.overdriveBastionTimer = 0.42;
          this.fireBastionOverdriveBombardment();
        }
      }

      if (this.overdriveTimer <= 0) {
        const wasFree = this.freeOverdriveActive;
        this.overdriveActive = false;
        this.freeOverdriveActive = false;
        this.overdriveTimer = 0;
        if (!wasFree) {
          this.overdriveCharge = 0;
          this.overdriveCooldownTimer = 3.0;
        }
        // Nova-X Event Horizon: trigger cataclysmic supernova collapse detonation on overdrive end!
        if (this.selectedHullId === 'novaX') {
          this.vfx.collapseEventHorizons();
        }
        // Relic `overdriveAfterglow`: 420px bullet-clearing nova dealing 240% primary damage!
        if (this.relicAgg.overdriveEndClearRadius > 0) {
          const rad = this.relicAgg.overdriveEndClearRadius;
          const dmg = this.getPrimaryDamage() * Math.max(1.5, this.relicAgg.overdriveEndNovaDamageMult);
          this.enemyBullets.clearRadius(this.player.x, this.player.y, rad);
          this.carveShockwave(this.player.x, this.player.y, rad, dmg, 620, true, DMG_SRC_RELIC_EFFECT);
          this.shockwaves.spawn(this.player.x, this.player.y, 18, rad, 20, 0.42, 1.0, 0.28, 0.58, 0.96);
          this.emitSpaceRipple(this.player.x, this.player.y, rad, 0.95, 0.88, true);
          this.audio.playMortarBoom(this.player.x);
        }
      }
    }

    // Timed Tactical Contracts lifecycle
    if (this.activeContract !== null) {
      if (this.activeContract.completedFlash > 0) {
        this.activeContract.completedFlash -= dt;
        if (this.activeContract.completedFlash <= 0) {
          this.activeContract = null;
          this.activeContractMetric = null;
        }
      } else {
        this.activeContract.timer -= dt;
        if (this.activeContract.timer <= 0) {
          this.activeContract = null;
          this.activeContractMetric = null;
        }
      }
    } else if (this.wave >= this.nextContractWave) {
      this.contractDelayTimer -= dt;
      if (this.contractDelayTimer <= 0) {
        this.dispatchTacticalContract();
      }
    }

    // Abyssal Relic `chronoWarper`: every 8s auto-release 260px chrono pulse!
    if (this.relicAgg.autoChronoPulseIntervalSec > 0) {
      this.chronoWarperTimer -= dt;
      if (this.chronoWarperTimer <= 0) {
        this.chronoWarperTimer = this.relicAgg.autoChronoPulseIntervalSec;
        this.vfx.triggerChronoPulse(
          this.player.x,
          this.player.y,
          this.relicAgg.autoChronoPulseRadius || 260,
          this.relicAgg.autoChronoClearBullets,
          this.vfxCtx,
        );
      }
    }

    // Bastion-M Hull (`phaseShieldRegenSec`): regenerate 1 Phase Shield layer every 12s (cap >= 2)
    const hullRegenSec = this.activeHullDef.stats.phaseShieldRegenSec ?? 0;
    if (hullRegenSec > 0) {
      const cap = Math.max(2, this.phaseShieldMax);
      if (this.phaseShieldLayers < cap) {
        this.bastionShieldRegenTimer -= dt;
        if (this.bastionShieldRegenTimer <= 0) {
          this.bastionShieldRegenTimer = hullRegenSec;
          this.phaseShieldLayers += 1;
          this.phaseShieldMax = Math.max(this.phaseShieldMax, cap, this.phaseShieldLayers);
          this.shockwaves.spawn(this.player.x, this.player.y, 12, 84, 9, 0.28, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.92);
          this.audio.playShieldBlock(this.player.x);
        }
      }
    }

    // Survival Synergy 4-tier: regenerate 1 Phase Shield every 22s up to autoAegisMaxStacks
    if (this.synergyBonuses.autoAegisIntervalSec > 0) {
      const cap = Math.max(this.phaseShieldMax, this.synergyBonuses.autoAegisMaxStacks);
      if (this.phaseShieldLayers < cap) {
        this.autoAegisTimer -= dt;
        if (this.autoAegisTimer <= 0) {
          this.autoAegisTimer = this.synergyBonuses.autoAegisIntervalSec;
          this.phaseShieldLayers += 1;
          this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
          this.shockwaves.spawn(this.player.x, this.player.y, 10, 74, 8, 0.26, 0.36, 0.95, 0.85, 0.9);
          this.audio.playShieldBlock(this.player.x);
        }
      }
    }

    // Survival Synergy 6-tier Apex Awakening: periodic 260px emerald aegis backlash pulse while shielded!
    if (
      this.synergyBonuses.tiers.survival >= 3 &&
      (this.phaseShieldLayers > 0 || this.tempShield > 0)
    ) {
      this.survivalApexPulseTimer -= dt;
      if (this.survivalApexPulseTimer <= 0) {
        this.survivalApexPulseTimer = 4.5;
        this.triggerSurvivalApexPulse(this.player.x, this.player.y, true);
      }
    }

    // Anomaly: Treasure Crystal 22s escape timer
    if (this.treasureCrystalId > 0 && this.treasureCrystalTimer > 0) {
      this.treasureCrystalTimer -= dt;
      if (this.treasureCrystalTimer <= 0) {
        // Locate and warp away crystal peacefully
        for (let i = 0; i < this.enemies.count; i++) {
          if (this.enemies.id[i] === this.treasureCrystalId) {
            this.shockwaves.spawn(this.enemies.x[i], this.enemies.y[i], 14, 110, 10, 0.32, 1.0, 0.84, 0.32, 0.85);
            this.enemies.hp[i] = -999999; // cleaned up in sweep without rewarding crystal break!
            this.treasureCrystalId = -1;
            this.onBanner?.('秘宝巨晶已跃迁逃逸', '下次留出过载或集火尽早击破', 'anomaly');
            break;
          }
        }
        this.treasureCrystalId = -1;
      }
    }

    // Anomaly: Orbital Drop Rain periodic drop pods (every 9s)
    if (this.activeAnomaly && this.activeAnomaly.effects.orbitalDropIntervalSec > 0) {
      this.orbitalDropTimer -= dt;
      if (this.orbitalDropTimer <= 0) {
        this.orbitalDropTimer = this.activeAnomaly.effects.orbitalDropIntervalSec;
        spawnDropPodFeature(
          this.arenaFeatures,
          this.wave,
          this.player.x,
          this.player.y,
          ARENA_RADIUS,
          this.runRng,
        );
      }
    }

    // Anomaly: Grav Warp periodic ambient ripples
    if (this.activeAnomaly && this.activeAnomaly.effects.rippleFreqMult > 1) {
      this.gravWarpRippleTimer -= dt * this.activeAnomaly.effects.rippleFreqMult;
      if (this.gravWarpRippleTimer <= 0) {
        this.gravWarpRippleTimer = 4.2;
        const a = Math.random() * TWO_PI;
        const r = 160 + Math.random() * 240;
        const wx = this.player.x + Math.cos(a) * r;
        const wy = this.player.y + Math.sin(a) * r;
        this.emitSpaceRipple(wx, wy, 240, 0.65, 0.76, false);
        this.vfx.spawnPhotonWave(wx, wy, 240, 0.56, 0.73, 0.42, 1.0, 3.0);
      }
    }
  }

  /* ==================== Spawning & Boss Intro ==================== */

  private updateSpawning(dt: number, isDemo: boolean): void {
    const waveCfg = this.getCachedWaveConfig(isDemo ? 8 : this.wave);
    this.phaseIndex = waveCfg.chapterIndex;
    this.activeChapterIndex = getSectorChapterIndex(isDemo ? 1 : this.wave);
    const modeRules = this.getActiveModeDef().rules;

    if (!isDemo) {
      const effectiveBossWave = this.isEffectiveBossWave(this.wave);
      if (effectiveBossWave) {
        if (
          this.pendingStarterDrafts <= 0 &&
          this.activeCoreIndex < 0 &&
          this.bossIntroTimer <= 0 &&
          !this.bossDeathPendingResolve
        ) {
          const bossDef = this.getEffectiveBossForWave(this.wave);
          if (bossDef) this.startBossIntro(bossDef);
        }
      } else {
        const anomalyWaveTempo = this.activeAnomaly ? this.activeAnomaly.effects.waveTempoMult : 1.0;
        const routeWaveTempo = this.activeRouteEffects?.waveTempoMult ?? 1.0;
        const killFrac = waveCfg.killTarget > 0 ? Math.min(1, this.waveKills / waveCfg.killTarget) : 0;
        const fastClearSprint =
          waveCfg.killTarget > 0 && this.waveKills >= waveCfg.killTarget ? 2.8 : 1.0;
        this.waveElapsed += dt * anomalyWaveTempo * routeWaveTempo * fastClearSprint;
        const effDuration =
          Math.max(
            waveCfg.minDurationSec,
            waveCfg.durationSec - (waveCfg.durationSec - waveCfg.minDurationSec) * killFrac,
          ) * modeRules.waveDurationMult;

        if (this.waveElapsed >= effDuration) {
          if (this.activeMode === 'sandbox') {
            this.waveElapsed = 0;
            this.waveKills = 0;
          } else {
            this.audio.playWaveClear();
            this.waveClearMagnetTimer = Math.max(this.waveClearMagnetTimer, 2.2);
            this.awardAetherDust(20 + this.wave * 3, this.player.x, this.player.y);
            this.grantActiveRouteClearRewards();
            this.pendingPostBossShop =
              modeRules.shopEveryNWaves > 0 && this.wave % modeRules.shopEveryNWaves === 0;
            this.pendingRoutePickAfterIntermission =
              (this.activeMode === 'campaign' || this.activeMode === 'endless') &&
              !this.autoCruiseRoutes;
            this.pendingWaveAdvancePending = true;
            this.beginNextPostWaveStep();
            return;
          }
        }
      }
    }

    const anomalySpawnMult = this.activeAnomaly ? this.activeAnomaly.effects.enemyFrenzySpawnMult : 1.0;
    const curseDensityMult = 1 + this.curseAgg.spawnDensityBonus;
    const densityBoost =
      (this.overdriveActive ? 1.85 : 1.0) *
      this.challengeMods.densityMult *
      modeRules.enemyDensityMult *
      curseDensityMult *
      anomalySpawnMult;
    // Mild FOV-area density scaling so zooming out (e.g. 60%) keeps the full screen lively without breaking balance
    const refArea = 640 * 360;
    const curArea = Math.max(refArea, this.viewHalfW * this.viewHalfH);
    const fovDensityScale = Math.min(
      1.38,
      1 + Math.max(0, Math.sqrt(curArea / refArea) - 1) * 0.42,
    );

    const bossCrowdFactor = !isDemo && this.isEffectiveBossWave(this.wave) ? 0.62 : 1.0;
    const targetCap = Math.min(
      MAX_ENEMIES - 256,
      isDemo ? 1750 : Math.round(waveCfg.targetCount * densityBoost * bossCrowdFactor * fovDensityScale),
    );

    if (this.enemies.count < targetCap) {
      const rate =
        (isDemo
          ? 240
          : waveCfg.spawnPerSec *
            bossCrowdFactor *
            this.challengeMods.spawnRateMult *
            modeRules.enemyDensityMult *
            curseDensityMult *
            anomalySpawnMult *
            fovDensityScale) * (this.overdriveActive ? 2.15 : 1.0);
      this.spawnAccum += rate * dt;
      const toSpawn = Math.min(140, this.spawnAccum | 0);
      if (toSpawn > 0) {
        this.spawnAccum -= toSpawn;
        this.spawnEdgeCluster(toSpawn, waveCfg);
      }
    }

    this.wallTimer -= dt * (this.overdriveActive ? 1.65 : 1.0);
    if (this.wallTimer <= 0) {
      this.wallTimer = isDemo ? 3.5 : waveCfg.wallInterval;
      const wallScale = Math.min(1.28, fovDensityScale);
      const count = Math.min(
        MAX_ENEMIES - 128 - this.enemies.count,
        Math.round(
          (isDemo ? 210 : waveCfg.wallCount * bossCrowdFactor * wallScale) *
            (this.overdriveActive ? 1.45 : 1.0),
        ),
      );
      if (count > 18) {
        this.spawnTidalWall(count, waveCfg);
      }
    }

    // Active-pressure Tactical Squad Assaults every 7.2~9.0s mid-wave (zero-GC!)
    if (!isDemo && this.bossIntroTimer <= 0 && this.enemies.count < MAX_ENEMIES - 128) {
      this.tacticalSquadTimer -= dt * (this.isEffectiveBossWave(this.wave) ? 0.65 : 1.0);
      if (this.tacticalSquadTimer <= 0) {
        this.tacticalSquadTimer = 7.2 + this.runRng.next() * 1.8;
        this.spawnTacticalSquad(waveCfg);
      }
    }
  }

  /**
   * Exact ray distance from camera/player center to the live visible viewport rectangle along `angle`.
   * Adapts seamlessly to ultrawide, 4:3, mobile portrait, and cameraZoom (0.60 .. 1.45).
   */
  private getViewportEdgeDist(angle: number): number {
    const hw = Math.max(360, this.viewHalfW);
    const hh = Math.max(240, this.viewHalfH);
    const absC = Math.abs(Math.cos(angle));
    const absS = Math.abs(Math.sin(angle));
    const dx = absC > 1e-4 ? hw / absC : 1e6;
    const dy = absS > 1e-4 ? hh / absS : 1e6;
    return Math.min(dx, dy, ARENA_RADIUS - 120);
  }

  /**
   * Resolves a zero-GC spawn coordinate into `(spawnTmpX, spawnTmpY)` inside `ARENA_RADIUS - margin`.
   * When the player hugs the arena wall, deflects out-of-bounds spawns inward toward valid arena arcs
   * instead of stacking all enemies onto a single wall point next to the player.
   */
  private resolveArenaSpawnPoint(angle: number, dist: number, margin = 34): void {
    const px = this.player.x;
    const py = this.player.y;
    const maxR = ARENA_RADIUS - margin;
    const maxRSq = maxR * maxR;
    let sx = px + Math.cos(angle) * dist;
    let sy = py + Math.sin(angle) * dist;
    let dSq = sx * sx + sy * sy;
    if (dSq > maxRSq) {
      const toCenter = Math.atan2(-py, -px);
      const altA = toCenter + (Math.random() - 0.5) * 1.95;
      const altDist = Math.min(dist, this.getViewportEdgeDist(altA) + 48);
      sx = px + Math.cos(altA) * altDist;
      sy = py + Math.sin(altA) * altDist;
      dSq = sx * sx + sy * sy;
      if (dSq > maxRSq) {
        const d = Math.sqrt(dSq) || 1;
        const s = maxR / d;
        sx *= s;
        sy *= s;
      }
    }
    this.spawnTmpX = sx;
    this.spawnTmpY = sy;
  }

  /**
   * Hybrid viewport-edge + near-player tactical spawning (zero-GC):
   * - Outer Viewport-Edge Band (62%~85%): pours inward from all 4 live screen edges & corners at any zoom.
   * - Near-Player Tactical Band (38% when zoomed out, 15% on close zoom): fills mid-near space (>= 390px)
   *   so zooming out leaves zero dead empty rings around the player while keeping instant combat pressure.
   */
  private spawnEdgeCluster(count: number, waveCfg: WaveConfig): void {
    const viewMinHalf = Math.min(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const viewDiag = Math.hypot(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const isWideView = viewDiag > 820;

    let nearCount = 0;
    if (isWideView) {
      nearCount = count >= 3 ? Math.max(1, Math.round(count * 0.36)) : Math.random() < 0.36 ? count : 0;
    } else if (count >= 6) {
      nearCount = Math.max(1, Math.round(count * 0.15));
    }
    const edgeCount = count - nearCount;

    // 1. Outer Viewport-Edge Tide (split across 2 sectors when zoomed out so edges fill evenly)
    if (edgeCount > 0) {
      const sectorCount = isWideView && edgeCount >= 6 ? 2 : 1;
      const baseAngle0 = Math.random() * TWO_PI;
      const baseAngle1 = baseAngle0 + Math.PI * (0.68 + Math.random() * 0.64);
      const arcSpan = isWideView ? 1.95 : 1.65;
      const firstHalf = sectorCount === 2 ? Math.ceil(edgeCount * 0.55) : edgeCount;

      for (let i = 0; i < edgeCount; i++) {
        const sectorBase = i < firstHalf ? baseAngle0 : baseAngle1;
        const a = sectorBase + (Math.random() - 0.5) * arcSpan;
        const edgeDist = this.getViewportEdgeDist(a);
        const r = Math.max(430, edgeDist + 24 + Math.random() * (isWideView ? 115 : 85));
        this.resolveArenaSpawnPoint(a, r, 32);
        this.spawnSingleEnemy(this.spawnTmpX, this.spawnTmpY, waveCfg);
      }
    }

    // 2. Near-Player Tactical Reinforcements (strictly >= 390px safe buffer from player)
    if (nearCount > 0) {
      const nearBaseAngle = Math.random() * TWO_PI;
      const nearArcSpan = isWideView ? 2.15 : 1.5;
      let cueSumX = 0;
      let cueSumY = 0;

      for (let i = 0; i < nearCount; i++) {
        const a = nearBaseAngle + (Math.random() - 0.5) * nearArcSpan;
        const edgeDist = this.getViewportEdgeDist(a);
        let r: number;
        if (isWideView) {
          const nearMin = Math.max(390, Math.min(480, viewMinHalf * 0.54));
          const nearMax = Math.max(nearMin + 135, Math.min(760, edgeDist * 0.8));
          r = nearMin + Math.random() * (nearMax - nearMin);
        } else {
          r = Math.max(415, edgeDist * (0.86 + Math.random() * 0.1));
        }
        this.resolveArenaSpawnPoint(a, r, 32);
        cueSumX += this.spawnTmpX;
        cueSumY += this.spawnTmpY;
        this.spawnSingleEnemy(this.spawnTmpX, this.spawnTmpY, waveCfg);
      }

      // Subtle, rate-limited phase-warp ring so near-player reinforcements read as intentional warp-ins
      if (isWideView && nearCount >= 2 && this.simTime - this.lastNearWarpCueAt >= 0.55) {
        this.lastNearWarpCueAt = this.simTime;
        const cx = cueSumX / nearCount;
        const cy = cueSumY / nearCount;
        this.shockwaves.spawn(cx, cy, 12, 68, 4.2, 0.24, 0.36, 0.86, 1.0, 0.38);
      }
    }
  }

  private spawnTidalWall(count: number, waveCfg: WaveConfig): void {
    const viewDiag = Math.hypot(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const isWideView = viewDiag > 920;
    const splitOpposite = viewDiag > 1040 && count >= 36;
    const mainCount = splitOpposite ? Math.ceil(count * 0.68) : count;
    const flankCount = count - mainCount;

    const dirAngle = Math.random() * TWO_PI;
    const spawnArcWall = (centerAngle: number, wallUnits: number, arcWidth: number): void => {
      const rows = 3;
      const cols = Math.max(8, Math.floor(wallUnits / rows));
      for (let r = 0; r < rows; r++) {
        const rowPad = 28 + r * 28;
        for (let c = 0; c < cols; c++) {
          const t = cols > 1 ? c / (cols - 1) - 0.5 : 0;
          const a = centerAngle + t * arcWidth + (Math.random() - 0.5) * 0.025;
          const dist = Math.max(450, this.getViewportEdgeDist(a) + rowPad);
          this.resolveArenaSpawnPoint(a, dist, 32);
          this.spawnSingleEnemy(this.spawnTmpX, this.spawnTmpY, waveCfg);
        }
      }
    };

    spawnArcWall(dirAngle, mainCount, isWideView ? 1.56 : 1.32);
    if (flankCount >= 12) {
      const oppositeAngle = dirAngle + Math.PI + (Math.random() - 0.5) * 0.7;
      spawnArcWall(oppositeAngle, flankCount, 1.05);
    }
  }

  /**
   * Zero-GC tactical squad assault formations adapting cleanly to camera zoom:
   * 0 = 360° Encirclement Ring (outer viewport-edge ring + inner near-player assault ring when zoomed out!)
   * 1 = Twin-Flank Spearhead (near-mid high-speed Dart Strikers + outer-edge Prism Snipers)
   * 2 = Shielded Phalanx (Hex Bastions + Aegis Pentagons vanguard + rear polarized Elite)
   */
  private spawnTacticalSquad(waveCfg: WaveConfig): void {
    const modeRules = this.getActiveModeDef().rules;
    const baseHp = waveCfg.enemyHp * modeRules.enemyHpMult;
    const baseSpd = waveCfg.enemySpeed;
    const px = this.player.x;
    const py = this.player.y;
    const formation = (this.tacticalSquadIndex++) % 3;
    const clampR = ARENA_RADIUS - 42;
    const viewMinHalf = Math.min(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const viewDiag = Math.hypot(Math.max(360, this.viewHalfW), Math.max(240, this.viewHalfH));
    const isWideView = viewDiag > 880;

    const spawnClamped = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      hp: number,
      spd: number,
      kind: number,
      ang: number,
      angVel: number,
      isElite = 0,
      affix = ELITE_AFFIX_NONE,
      shieldHp = 0,
      polarity = POLARITY_NONE,
    ): void => {
      let sx = x;
      let sy = y;
      const d = Math.hypot(sx, sy);
      if (d > clampR) {
        const s = clampR / d;
        sx *= s;
        sy *= s;
      }
      this.enemies.spawn(
        sx,
        sy,
        vx,
        vy,
        size,
        hp,
        spd,
        kind,
        Math.random(),
        ang,
        angVel,
        -1,
        isElite,
        affix,
        shieldHp,
        polarity,
      );
      this.markEnemyEncountered(kind);
    };

    if (formation === 0) {
      // 360° Encirclement Ring along live viewport edges (+ inner near-player ring when zoomed out!)
      const ringCount = Math.min(26, 14 + Math.floor(this.wave * 0.85) + (isWideView ? 4 : 0));
      const baseA = this.runRng.next() * TWO_PI;
      for (let k = 0; k < ringCount; k++) {
        const a = baseA + (k / ringCount) * TWO_PI;
        const r = Math.max(460, this.getViewportEdgeDist(a) + 22);
        const sx = px + Math.cos(a) * r;
        const sy = py + Math.sin(a) * r;
        const inward = a + Math.PI;
        const isFast = k % 3 === 0;
        const isPulse = this.wave >= 3 && k % 6 === 3;
        const kind = isPulse ? ENEMY_PULSE : isFast ? ENEMY_FAST : ENEMY_STANDARD;
        const sz = isPulse ? 30 : isFast ? 23.5 : 20;
        const hp = baseHp * (isPulse ? 2.1 : isFast ? 0.92 : 1.05);
        const spd = baseSpd * (isFast ? 1.44 : isPulse ? 0.96 : 1.12);
        spawnClamped(sx, sy, Math.cos(inward) * 95, Math.sin(inward) * 95, sz, hp, spd, kind, inward, isFast ? 0 : 1.8);
      }

      if (isWideView) {
        const innerCount = Math.max(6, Math.floor(ringCount * 0.42));
        const innerR = Math.max(410, Math.min(540, viewMinHalf * 0.62));
        for (let k = 0; k < innerCount; k++) {
          const a = baseA + ((k + 0.5) / innerCount) * TWO_PI;
          const sx = px + Math.cos(a) * innerR;
          const sy = py + Math.sin(a) * innerR;
          const inward = a + Math.PI;
          const isFast = (k & 1) === 0;
          const kind = isFast ? ENEMY_FAST : ENEMY_STANDARD;
          spawnClamped(
            sx,
            sy,
            Math.cos(inward) * 105,
            Math.sin(inward) * 105,
            isFast ? 23.5 : 20,
            baseHp * (isFast ? 0.92 : 1.02),
            baseSpd * (isFast ? 1.4 : 1.1),
            kind,
            inward,
            isFast ? 0 : 1.8,
          );
        }
      }
      return;
    }

    const moveSpd = Math.hypot(this.player.vx, this.player.vy);
    const approachA =
      moveSpd > 60
        ? Math.atan2(this.player.vy, this.player.vx) + (this.runRng.next() - 0.5) * 0.6
        : this.runRng.next() * TWO_PI;

    if (formation === 1) {
      // Twin-Flank Spearhead: near-mid Dart Strikers + outer-edge Prism Sniper crossfire
      for (let wing = -1; wing <= 1; wing += 2) {
        const wingA = approachA + wing * 0.58;
        const wingEdge = this.getViewportEdgeDist(wingA);
        const baseR = isWideView
          ? Math.max(450, Math.min(640, wingEdge * 0.72))
          : Math.max(460, Math.min(620, wingEdge + 18));
        const sniperBaseR = isWideView
          ? Math.max(baseR + 96, Math.min(940, wingEdge * 0.95))
          : baseR + 74;
        const ca = Math.cos(wingA);
        const sa = Math.sin(wingA);
        const perpX = -sa;
        const perpY = ca;
        const inward = wingA + Math.PI;

        // 4 Dart Strikers in a sharp spearhead V
        for (let dIdx = 0; dIdx < 4; dIdx++) {
          const rank = dIdx === 0 ? 0 : dIdx <= 2 ? 1 : 2;
          const lateral = dIdx === 0 ? 0 : dIdx === 1 ? -34 : dIdx === 2 ? 34 : 0;
          const dist = baseR + rank * 32;
          const sx = px + ca * dist + perpX * lateral;
          const sy = py + sa * dist + perpY * lateral;
          spawnClamped(
            sx,
            sy,
            Math.cos(inward) * 125,
            Math.sin(inward) * 125,
            23.5,
            baseHp * 0.92,
            baseSpd * 1.46,
            ENEMY_FAST,
            inward,
            0,
          );
        }

        // 2 Rear Prism Snipers laying down long-range crossfire sightlines near screen edge
        for (let sIdx = -1; sIdx <= 1; sIdx += 2) {
          const dist = sniperBaseR;
          const sx = px + ca * dist + perpX * (sIdx * 52);
          const sy = py + sa * dist + perpY * (sIdx * 52);
          const pol =
            this.wave >= 2
              ? ((wing > 0 ? sIdx > 0 : sIdx < 0) ? POLARITY_SOLAR : POLARITY_ASTRAL)
              : POLARITY_NONE;
          spawnClamped(
            sx,
            sy,
            Math.cos(inward) * 70,
            Math.sin(inward) * 70,
            25.5,
            baseHp * 1.5,
            baseSpd * 1.1,
            ENEMY_SNIPER,
            inward,
            0,
            0,
            ELITE_AFFIX_NONE,
            0,
            pol,
          );
        }
      }

      // Extra outer-edge pressure spearhead on wide zoomed-out view
      if (isWideView) {
        const outerEdge = this.getViewportEdgeDist(approachA) + 28;
        const ca = Math.cos(approachA);
        const sa = Math.sin(approachA);
        const perpX = -sa;
        const perpY = ca;
        const inward = approachA + Math.PI;
        for (let k = -1.5; k <= 1.5; k += 1) {
          spawnClamped(
            px + ca * outerEdge + perpX * (k * 58),
            py + sa * outerEdge + perpY * (k * 58),
            Math.cos(inward) * 130,
            Math.sin(inward) * 130,
            23.5,
            baseHp * 0.95,
            baseSpd * 1.44,
            ENEMY_FAST,
            inward,
            0,
          );
        }
      }
      return;
    }

    // Formation 2: Shielded Phalanx — Hex Bastions + Aegis Pentagons vanguard + rear polarized Elite!
    const approachEdge = this.getViewportEdgeDist(approachA);
    const baseR = isWideView
      ? Math.max(490, Math.min(860, approachEdge * 0.85))
      : Math.max(470, Math.min(640, approachEdge + 18));
    const ca = Math.cos(approachA);
    const sa = Math.sin(approachA);
    const perpX = -sa;
    const perpY = ca;
    const inward = approachA + Math.PI;

    const heavyCount = this.wave >= 2 ? 3 : 2;
    const heavyHalf = (heavyCount - 1) * 0.5;
    for (let h = 0; h < heavyCount; h++) {
      const lat = (h - heavyHalf) * 66;
      spawnClamped(
        px + ca * baseR + perpX * lat,
        py + sa * baseR + perpY * lat,
        Math.cos(inward) * 60,
        Math.sin(inward) * 60,
        39,
        baseHp * 3.6,
        baseSpd * 0.72,
        ENEMY_HEAVY,
        inward,
        0.6,
      );
    }

    const aegisCount = this.wave >= 2 ? 2 : 1;
    const aegisHalf = (aegisCount - 1) * 0.5;
    for (let a = 0; a < aegisCount; a++) {
      const lat = (a - aegisHalf) * 76;
      spawnClamped(
        px + ca * (baseR + 36) + perpX * lat,
        py + sa * (baseR + 36) + perpY * lat,
        Math.cos(inward) * 65,
        Math.sin(inward) * 65,
        32,
        baseHp * 2.5,
        baseSpd * 0.84,
        ENEMY_AEGIS_PENTAGON,
        inward,
        1.1,
      );
    }

    // Polarized Elite commander tucked safely behind the shield wall!
    const eliteCount = this.wave >= 6 ? 2 : 1;
    const eliteHalf = (eliteCount - 1) * 0.5;
    for (let eIdx = 0; eIdx < eliteCount; eIdx++) {
      const lat = (eIdx - eliteHalf) * 64;
      const eliteKind =
        this.wave >= 4 ? ENEMY_SPIRAL_CROSS : ENEMY_SNIPER;
      const elitePol = ((this.tacticalSquadIndex + eIdx) & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL;
      const eliteHp = baseHp * 3.4;
      spawnClamped(
        px + ca * (baseR + 74) + perpX * lat,
        py + sa * (baseR + 74) + perpY * lat,
        Math.cos(inward) * 70,
        Math.sin(inward) * 70,
        35,
        eliteHp,
        baseSpd * 0.96,
        eliteKind,
        inward,
        eliteKind === ENEMY_SPIRAL_CROSS ? 3.6 : 0,
        1,
        ELITE_AFFIX_FORTIFIED,
        eliteHp * 0.45,
        elitePol,
      );
    }

    // 6 Flanking Escorts
    for (let f = 0; f < 6; f++) {
      const side = (f & 1) === 0 ? -1 : 1;
      const rowOff = Math.floor(f / 2) * 32;
      const lat = side * (95 + rowOff * 0.45);
      spawnClamped(
        px + ca * (baseR + rowOff) + perpX * lat,
        py + sa * (baseR + rowOff) + perpY * lat,
        Math.cos(inward) * 85,
        Math.sin(inward) * 85,
        20,
        baseHp * 1.0,
        baseSpd * 1.08,
        ENEMY_STANDARD,
        inward,
        1.6,
      );
    }
  }

  private spawnSingleEnemy(x: number, y: number, waveCfg: WaveConfig): void {
    const modeRules = this.getActiveModeDef().rules;
    const eliteChanceBias = this.challengeMods.eliteSpawnMult;
    const roll = Math.random();
    let kind = ENEMY_STANDARD;
    let size = 18.5 + Math.random() * 4.5;
    let hp = waveCfg.enemyHp * modeRules.enemyHpMult;
    let spd = waveCfg.enemySpeed * (0.9 + Math.random() * 0.22);
    let angVel = (Math.random() - 0.5) * 3.0;

    // Scale special enemy weights modestly when `eliteSwarm` challenge is active
    const spBoost = eliteChanceBias > 1 ? 1.25 : 1.0;
    const cFast = waveCfg.fastChance;
    const cSniper = cFast + waveCfg.sniperChance * spBoost;
    const cHeavy = cSniper + waveCfg.heavyChance * spBoost;
    const cSplit = cHeavy + waveCfg.splitterChance * spBoost;
    const cPulse = cSplit + waveCfg.pulseChance * spBoost;
    const cStealth = cPulse + waveCfg.stealthKiteChance * spBoost;
    const cAegis = cStealth + waveCfg.aegisPentagonChance * spBoost;
    const cSpiral = cAegis + waveCfg.spiralCrossChance * spBoost;
    const cHive = cSpiral + waveCfg.octoHiveChance * spBoost;
    const cSaw = cHive + waveCfg.sawChargerChance * spBoost;
    const cTwin = cSaw + waveCfg.twinOrbitChance;
    const cMine = cTwin + waveCfg.minelayerChance * spBoost;
    const cBlink = cMine + waveCfg.phaseBlinkerChance * spBoost;
    const cGrav = cBlink + waveCfg.gravAnchorChance * spBoost;
    const cBeacon = cGrav + waveCfg.novaBeaconChance * spBoost;

    if (roll < cFast) {
      kind = ENEMY_FAST;
      size = 22.5 + Math.random() * 3.8;
      hp *= 0.85;
      spd *= 1.38;
      angVel = 0;
    } else if (roll < cSniper) {
      kind = ENEMY_SNIPER;
      size = 24.5 + Math.random() * 3.5;
      hp *= 1.45;
      spd *= 1.08;
      angVel = 0;
    } else if (roll < cHeavy) {
      kind = ENEMY_HEAVY;
      size = 38 + Math.random() * 6.5;
      hp *= 3.8;
      spd *= 0.68;
      angVel = (Math.random() - 0.5) * 1.0;
    } else if (roll < cSplit) {
      kind = ENEMY_SPLITTER;
      size = 30 + Math.random() * 4.5;
      hp *= 1.85;
      spd *= 0.96;
      angVel = (Math.random() - 0.5) * 2.0;
    } else if (roll < cPulse) {
      kind = ENEMY_PULSE;
      size = 29.5 + Math.random() * 4.5;
      hp *= 2.1;
      spd *= 0.88;
      angVel = (Math.random() - 0.5) * 1.6;
    } else if (roll < cStealth) {
      kind = ENEMY_STEALTH_KITE;
      size = 25 + Math.random() * 3.5;
      hp *= 1.1;
      spd *= 1.32;
      angVel = 0;
    } else if (roll < cAegis) {
      kind = ENEMY_AEGIS_PENTAGON;
      size = 31 + Math.random() * 4.0;
      hp *= 2.65;
      spd *= 0.84;
      angVel = (Math.random() - 0.5) * 1.4;
    } else if (roll < cSpiral) {
      kind = ENEMY_SPIRAL_CROSS;
      size = 29 + Math.random() * 4.0;
      hp *= 1.9;
      spd *= 0.94;
      angVel = 3.8 * (Math.random() < 0.5 ? 1 : -1);
    } else if (roll < cHive) {
      kind = ENEMY_OCTO_HIVE;
      size = 42 + Math.random() * 5.0;
      hp *= 4.8;
      spd *= 0.56;
      angVel = (Math.random() - 0.5) * 0.7;
    } else if (roll < cSaw) {
      kind = ENEMY_SAW_CHARGER;
      size = 27 + Math.random() * 3.8;
      hp *= 1.75;
      spd *= 1.12;
      angVel = 6.2 * (Math.random() < 0.5 ? 1 : -1);
    } else if (roll < cTwin) {
      const twinHp = hp * 1.65;
      const twinSpd = spd * 1.05;
      const twinSz = 23.5 + Math.random() * 3.0;
      const a0 = Math.random() * TWO_PI;
      const off = 42;
      const idxA = this.enemies.spawn(
        x + Math.cos(a0) * off,
        y + Math.sin(a0) * off,
        0,
        0,
        twinSz,
        twinHp,
        twinSpd,
        ENEMY_TWIN_ORBIT,
        0.2,
        a0,
        2.4,
      );
      const idxB = this.enemies.spawn(
        x - Math.cos(a0) * off,
        y - Math.sin(a0) * off,
        0,
        0,
        twinSz,
        twinHp,
        twinSpd,
        ENEMY_TWIN_ORBIT,
        0.8,
        a0 + Math.PI,
        -2.4,
      );
      if (idxA >= 0 && idxB >= 0) {
        this.enemies.partnerId[idxA] = this.enemies.id[idxB];
        this.enemies.partnerId[idxB] = this.enemies.id[idxA];
        this.enemies.corePulseTimer[idxA] = a0;
        this.enemies.corePulseTimer[idxB] = a0 + Math.PI;
        this.markEnemyEncountered(ENEMY_TWIN_ORBIT);
      }
      return;
    } else if (roll < cMine) {
      kind = ENEMY_PRISM_MINELAYER;
      size = 31 + Math.random() * 4.0;
      hp *= 2.35;
      spd *= 0.92;
      angVel = 0;
    } else if (roll < cBlink) {
      kind = ENEMY_PHASE_BLINKER;
      size = 26 + Math.random() * 3.5;
      hp *= 1.65;
      spd *= 1.16;
      angVel = 2.6 * (Math.random() < 0.5 ? 1 : -1);
    } else if (roll < cGrav) {
      kind = ENEMY_GRAV_ANCHOR;
      size = 38 + Math.random() * 4.5;
      hp *= 3.9;
      spd *= 0.62;
      angVel = 1.15 * (Math.random() < 0.5 ? 1 : -1);
    } else if (roll < cBeacon) {
      kind = ENEMY_NOVA_BEACON;
      size = 33 + Math.random() * 4.0;
      hp *= 2.8;
      spd *= 0.78;
      angVel = 1.9 * (Math.random() < 0.5 ? 1 : -1);
    }

    // Roll Elite Affix promotion (Wave 2+, or Wave 1 with eliteSwarm/route/encounter boost)
    const routeEliteMult = this.activeRouteEffects?.eliteDensityMult ?? 1.0;
    const totalEliteMult = eliteChanceBias * routeEliteMult * this.activeWaveEncounterEliteMult;
    const routePolarityMult = this.activeRouteEffects?.polarityDensityMult ?? 1.0;
    let isElite = 0;
    let eliteAffix = ELITE_AFFIX_NONE;
    let shieldHp = 0;
    let polarity = POLARITY_NONE;
    if (this.mode === 'playing' && (this.wave >= 2 || totalEliteMult > 1.05)) {
      const eliteChance = Math.min(0.28, (0.018 + this.wave * 0.0055) * totalEliteMult);
      if (Math.random() < eliteChance) {
        isElite = 1;
        eliteAffix = 1 + ((Math.random() * 4) | 0); // 1..4 (FRENZY / FORTIFIED / SPLITTER / BOUNTY)
        size *= 1.35;
        hp *= 2.6;
        if (eliteAffix === ELITE_AFFIX_FRENZY) {
          spd *= 1.32;
        } else if (eliteAffix === ELITE_AFFIX_FORTIFIED) {
          shieldHp = hp * 0.48;
        }
        // Wave 2+: ~35% of elites carry Solar or Astral polarity (amplified on anomaly_storm route!)
        if (this.wave >= 2 || routePolarityMult > 1) {
          const polChance = Math.min(0.85, 0.35 * routePolarityMult);
          if (Math.random() < polChance) {
            polarity = Math.random() < 0.5 ? POLARITY_SOLAR : POLARITY_ASTRAL;
          }
        }
      }
    }
    if (
      this.mode === 'playing' &&
      polarity === POLARITY_NONE &&
      routePolarityMult > 1 &&
      (kind === ENEMY_SNIPER || kind === ENEMY_SPIRAL_CROSS || kind === ENEMY_NOVA_BEACON || kind === ENEMY_PHASE_BLINKER) &&
      Math.random() < 0.48
    ) {
      polarity = Math.random() < 0.5 ? POLARITY_SOLAR : POLARITY_ASTRAL;
    }

    this.enemies.spawn(
      x,
      y,
      0,
      0,
      size,
      hp,
      spd,
      kind,
      Math.random(),
      Math.random() * TWO_PI,
      angVel,
      -1,
      isElite,
      eliteAffix,
      shieldHp,
      polarity,
    );
    this.markEnemyEncountered(kind);
  }

  /**
   * Starts the 1.2s Boss Convergence Rift intro animation before materializing the Boss!
   */
  private startBossIntro(bossDef: BossDef): void {
    const a = this.runRng.next() * TWO_PI;
    const dist = Math.min(580, Math.max(360, Math.min(this.viewHalfW, this.viewHalfH) * 0.72));
    let sx = this.player.x + Math.cos(a) * dist;
    let sy = this.player.y + Math.sin(a) * dist;
    const d = Math.hypot(sx, sy);
    if (d > ARENA_RADIUS - 140) {
      const s = (ARENA_RADIUS - 140) / d;
      sx *= s;
      sy *= s;
    }

    this.pendingBossDef = bossDef;
    this.bossIntroX = sx;
    this.bossIntroY = sy;
    this.bossIntroMax = 1.2;
    this.bossIntroTimer = 1.2;
    this.runTookDamageThisBoss = false;
    this.reviveUsedThisBoss = false;

    this.setMusicStateSafe('boss');
    this.audio.playCoreSpawn(sx);
    this.addTrauma(0.32);
    this.onBanner?.(`♛ ${bossDef.title}`, bossDef.loreQuote, 'boss');
  }

  private materializeBoss(bossDef: BossDef, sx: number, sy: number): void {
    const segs = Math.max(1, bossDef.shieldSegments);
    const totalShieldHp = Math.round(bossDef.hp * 0.28);

    const idx = this.enemies.spawn(
      sx,
      sy,
      0,
      0,
      bossDef.radius * 1.48,
      bossDef.hp,
      bossDef.speed,
      ENEMY_CORE,
      0.5,
      0,
      0.85,
      -1,
      0,
      ELITE_AFFIX_NONE,
      totalShieldHp,
    );
    if (idx >= 0) {
      this.activeCoreIndex = idx;
      this.activeBossDef = bossDef;
      this.bossStaggerTimer = 0;
      this.bossShieldSegments = segs;
      this.bossShieldPerSegment = totalShieldHp / segs;
      this.bossPhaseIdx = 0;
      this.bossAttackTimer = 3.2;
      this.bossVolleyTimer = Math.max(1.8, bossDef.volley.attackInterval * 0.72);
      this.bossVolleySpin = 0;
      if (bossDef.visualShape === 'prism_serpent') {
        const a = Math.atan2(sy - this.player.y, sx - this.player.x);
        this.bossSerpentCount = 9;
        for (let s = 0; s < 9; s++) {
          this.bossSerpentX[s] = sx - Math.cos(a) * s * 36;
          this.bossSerpentY[s] = sy - Math.sin(a) * s * 36;
        }
      } else {
        this.bossSerpentCount = 0;
      }
      this.addTrauma(0.48);
      this.onChroma?.(0.012);
      const c = bossDef.accentRgba;
      this.shockwaves.spawn(sx, sy, bossDef.radius * 0.6, bossDef.radius * 2.4, 20, 0.48, c[0], c[1], c[2], 0.98);
      this.vfx.starbursts.spawn(sx, sy, bossDef.radius * 2.2, 0, 0.42, c[0], c[1], c[2]);
      this.emitSpaceRipple(sx, sy, 320, 0.95, 0.88, true);
      this.onBossEncounter?.(bossDef.id);
    }
  }

  private fireBossVolley(boss: BossDef, bx: number, by: number, bossId: number): void {
    const v = boss.volley;
    const c = boss.accentRgba;
    this.bossVolleySpin += v.spiralStepRad;

    const orbCount = Math.round(
      (v.orbCount + this.bossPhaseIdx * 2) * this.challengeMods.enemyBulletDensityMult,
    );
    const bandSize = Math.max(2, Math.floor(orbCount / 4));
    for (let k = 0; k < orbCount; k++) {
      const a = this.bossVolleySpin + (k / orbCount) * TWO_PI;
      const sx = bx + Math.cos(a) * (boss.radius * 0.92);
      const sy = by + Math.sin(a) * (boss.radius * 0.92);
      const orbPolarity =
        (((Math.floor(k / bandSize) + this.bossPhaseIdx) & 1) === 0)
          ? POLARITY_SOLAR
          : POLARITY_ASTRAL;
      this.enemyBullets.spawn(
        sx,
        sy,
        Math.cos(a) * v.orbSpeed,
        Math.sin(a) * v.orbSpeed,
        v.orbRadius,
        v.orbDamage,
        v.orbLife,
        ENEMY_BULLET_BOSS_ORB,
        orbPolarity,
      );
    }

    if (v.sniperSalvoCount > 0) {
      const aimBase = Math.atan2(this.player.y - by, this.player.x - bx);
      const count = v.sniperSalvoCount;
      const spread = 0.22;
      const half = (count - 1) * 0.5;
      for (let s = 0; s < count; s++) {
        const a = aimBase + (s - half) * spread;
        const salvoPol = ((s + this.bossPhaseIdx) & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.95),
          by + Math.sin(a) * (boss.radius * 0.95),
          Math.cos(a) * v.sniperBoltSpeed,
          Math.sin(a) * v.sniperBoltSpeed,
          8.2,
          v.orbDamage + 2,
          2.6,
          ENEMY_BULLET_BOSS_LANCE,
          salvoPol,
        );
      }
    }

    // Real Boss Beam warning -> LIVE FIRE with `v.beamDamage` & 0.36s live beam duration!
    if (v.beamCount > 0) {
      const baseA = Math.atan2(this.player.y - by, this.player.x - bx) + this.bossVolleySpin * 0.4;
      for (let b = 0; b < v.beamCount; b++) {
        const a = baseA + (b / v.beamCount) * TWO_PI;
        const ex2 = bx + Math.cos(a) * v.beamLength;
        const ey2 = by + Math.sin(a) * v.beamLength;
        this.enemyTelegraphs.spawn(
          bx,
          by,
          ex2,
          ey2,
          v.beamTelegraphSec,
          TELEGRAPH_BOSS_BEAM,
          24,
          bossId,
          v.beamDamage,
          0.36,
        );
      }
    }

    if (boss.attackPattern === 'cryo_sovereign') {
      const count2 = 8 + this.bossPhaseIdx * 2;
      for (let k = 0; k < count2; k++) {
        const a = -this.bossVolleySpin * 0.8 + (k / count2) * TWO_PI;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.9),
          by + Math.sin(a) * (boss.radius * 0.9),
          Math.cos(a) * (v.orbSpeed * 0.82),
          Math.sin(a) * (v.orbSpeed * 0.82),
          v.orbRadius * 0.9,
          v.orbDamage,
          v.orbLife + 0.5,
          ENEMY_BULLET_SNIPER,
          POLARITY_ASTRAL,
        );
      }
    } else if (boss.attackPattern === 'photon_valkyrie') {
      if (this.activeCoreIndex >= 0 && this.activeCoreIndex < this.enemies.count) {
        const toP = Math.atan2(this.player.y - by, this.player.x - bx);
        const flankA = toP + ((this.bossVolleySpin > 0 ? 1 : -1) * 0.42);
        this.enemyTelegraphs.spawn(
          bx,
          by,
          bx + Math.cos(flankA) * 560,
          by + Math.sin(flankA) * 560,
          0.6,
          TELEGRAPH_BOSS_BEAM,
          22,
          bossId,
          v.beamDamage,
          0.34,
        );
        this.enemies.vx[this.activeCoreIndex] = Math.cos(flankA) * 620;
        this.enemies.vy[this.activeCoreIndex] = Math.sin(flankA) * 620;
      }
    } else if (boss.attackPattern === 'omega_throne') {
      const spiralCount = 10 + this.bossPhaseIdx * 2;
      for (let k = 0; k < spiralCount; k++) {
        const a = -this.bossVolleySpin * 1.4 + (k / spiralCount) * TWO_PI;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.95),
          by + Math.sin(a) * (boss.radius * 0.95),
          Math.cos(a) * (v.orbSpeed * 0.74),
          Math.sin(a) * (v.orbSpeed * 0.74),
          v.orbRadius * 1.05,
          v.orbDamage,
          v.orbLife + 0.8,
          ENEMY_BULLET_BOSS_ORB,
          (k & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL,
        );
      }
    }

    this.shockwaves.spawn(bx, by, boss.radius * 0.75, boss.radius * 1.45, 10, 0.28, c[0], c[1], c[2], 0.8);
  }

  private spawnBossAttackFormation(boss: BossDef, bx: number, by: number, waveCfg: WaveConfig): void {
    const c = boss.accentRgba;
    this.shockwaves.spawn(bx, by, boss.radius * 0.8, 320, 16, 0.48, c[0], c[1], c[2], 0.94);

    if (boss.attackPattern === 'prism_volley') {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TWO_PI + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 36),
          by + Math.sin(a) * (boss.radius + 36),
          Math.cos(a) * 280,
          Math.sin(a) * 280,
          23,
          waveCfg.enemyHp * 0.85,
          waveCfg.enemySpeed * 1.42,
          ENEMY_FAST,
          Math.random(),
          a,
          0,
        );
      }
      return;
    }

    if (boss.attackPattern === 'hex_bulwark') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TWO_PI + this.simTime * 0.6;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 48),
          by + Math.sin(a) * (boss.radius + 48),
          Math.cos(a) * 140,
          Math.sin(a) * 140,
          38,
          waveCfg.enemyHp * 2.8,
          waveCfg.enemySpeed * 0.72,
          ENEMY_HEAVY,
          Math.random(),
          a,
          0.8,
        );
      }
      return;
    }

    if (boss.attackPattern === 'fission_nova') {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 42),
          by + Math.sin(a) * (boss.radius + 42),
          Math.cos(a) * 220,
          Math.sin(a) * 220,
          31,
          waveCfg.enemyHp * 1.5,
          waveCfg.enemySpeed,
          ENEMY_SPLITTER,
          Math.random(),
          a,
          1.8,
        );
      }
      return;
    }

    if (boss.attackPattern === 'singularity_pulse') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TWO_PI + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 46),
          by + Math.sin(a) * (boss.radius + 46),
          Math.cos(a) * 190,
          Math.sin(a) * 190,
          30,
          waveCfg.enemyHp * 1.7,
          waveCfg.enemySpeed * 0.9,
          ENEMY_PULSE,
          Math.random(),
          a,
          1.4,
        );
      }
      return;
    }

    if (boss.attackPattern === 'twin_seraph') {
      for (let pair = 0; pair < 2; pair++) {
        const a = this.simTime + pair * Math.PI;
        const cx = bx + Math.cos(a) * (boss.radius + 64);
        const cy = by + Math.sin(a) * (boss.radius + 64);
        const idxA = this.enemies.spawn(cx + 34, cy, Math.cos(a) * 180, Math.sin(a) * 180, 24, waveCfg.enemyHp * 1.45, waveCfg.enemySpeed * 1.15, ENEMY_TWIN_ORBIT, 0.2, a, 2.6);
        const idxB = this.enemies.spawn(cx - 34, cy, Math.cos(a) * 180, Math.sin(a) * 180, 24, waveCfg.enemyHp * 1.45, waveCfg.enemySpeed * 1.15, ENEMY_TWIN_ORBIT, 0.8, a + Math.PI, -2.6);
        if (idxA >= 0 && idxB >= 0) {
          this.enemies.partnerId[idxA] = this.enemies.id[idxB];
          this.enemies.partnerId[idxB] = this.enemies.id[idxA];
        }
      }
      return;
    }

    if (boss.attackPattern === 'gear_emperor') {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI + this.simTime;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 46), by + Math.sin(a) * (boss.radius + 46), Math.cos(a) * 240, Math.sin(a) * 240, 28, waveCfg.enemyHp * 1.5, waveCfg.enemySpeed * 1.18, ENEMY_SAW_CHARGER, Math.random(), a, 7.0);
      }
      return;
    }

    if (boss.attackPattern === 'prism_serpent') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TWO_PI + this.simTime;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 48), by + Math.sin(a) * (boss.radius + 48), Math.cos(a) * 210, Math.sin(a) * 210, 29, waveCfg.enemyHp * 1.65, waveCfg.enemySpeed, ENEMY_SPIRAL_CROSS, Math.random(), a, 4.2);
      }
      return;
    }

    if (boss.attackPattern === 'void_tesseract') {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TWO_PI + this.simTime * 0.5;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 54), by + Math.sin(a) * (boss.radius + 54), Math.cos(a) * 160, Math.sin(a) * 160, 32, waveCfg.enemyHp * 2.3, waveCfg.enemySpeed * 0.9, ENEMY_AEGIS_PENTAGON, Math.random(), a, 1.2);
        const ka = a + Math.PI * 0.25;
        this.enemies.spawn(bx + Math.cos(ka) * (boss.radius + 44), by + Math.sin(ka) * (boss.radius + 44), Math.cos(ka) * 250, Math.sin(ka) * 250, 25, waveCfg.enemyHp * 1.15, waveCfg.enemySpeed * 1.38, ENEMY_STEALTH_KITE, Math.random(), ka, 0);
      }
      return;
    }

    if (boss.attackPattern === 'cryo_sovereign') {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI + this.simTime * 0.4;
        const kind = (k & 1) === 0 ? ENEMY_AEGIS_PENTAGON : ENEMY_HEAVY;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 54), by + Math.sin(a) * (boss.radius + 54), Math.cos(a) * 150, Math.sin(a) * 150, kind === ENEMY_HEAVY ? 36 : 31, waveCfg.enemyHp * (kind === ENEMY_HEAVY ? 2.6 : 2.1), waveCfg.enemySpeed * 0.82, kind, Math.random(), a, 1.2);
      }
      return;
    }

    if (boss.attackPattern === 'photon_valkyrie') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TWO_PI + this.simTime;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 52), by + Math.sin(a) * (boss.radius + 52), Math.cos(a) * 230, Math.sin(a) * 230, 26, waveCfg.enemyHp * 1.5, waveCfg.enemySpeed * 1.2, ENEMY_PHASE_BLINKER, Math.random(), a, 2.8);
      }
      return;
    }

    if (boss.attackPattern === 'omega_throne') {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI + this.simTime * 0.5;
        const kind = k % 3 === 0 ? ENEMY_GRAV_ANCHOR : k % 3 === 1 ? ENEMY_NOVA_BEACON : ENEMY_PRISM_MINELAYER;
        this.enemies.spawn(bx + Math.cos(a) * (boss.radius + 60), by + Math.sin(a) * (boss.radius + 60), Math.cos(a) * 170, Math.sin(a) * 170, kind === ENEMY_GRAV_ANCHOR ? 38 : 32, waveCfg.enemyHp * (kind === ENEMY_GRAV_ANCHOR ? 3.2 : 2.2), waveCfg.enemySpeed * 0.82, kind, Math.random(), a, 1.5);
      }
      return;
    }

    // abyss_cataclysm
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TWO_PI + this.simTime;
      const rx = bx + Math.cos(a) * (boss.radius + 54);
      const ry = by + Math.sin(a) * (boss.radius + 54);
      const kind = k % 3 === 0 ? ENEMY_HEAVY : k % 3 === 1 ? ENEMY_FAST : ENEMY_SPLITTER;
      const sz = kind === ENEMY_HEAVY ? 39 : kind === ENEMY_FAST ? 24 : 31;
      const hpMult = kind === ENEMY_HEAVY ? 2.6 : kind === ENEMY_FAST ? 0.9 : 1.5;
      this.enemies.spawn(rx, ry, Math.cos(a) * 210, Math.sin(a) * 210, sz, waveCfg.enemyHp * hpMult, waveCfg.enemySpeed * (kind === ENEMY_FAST ? 1.4 : 0.9), kind, Math.random(), a, kind === ENEMY_FAST ? 0 : 1.2);
    }
  }

  /* ==================== 7-Hull Differentiated Weapons + Dual-Ring Blades ==================== */

  private updateWeapons(dt: number, _input: InputState, isDemo: boolean): void {
    const p = this.player;

    // 1. Primary Volley
    const fireInterval = this.getFireInterval();
    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      p.fireTimer = fireInterval;
      this.fireVolley(isDemo, false);

      // Barrage Synergy 4-tier: every 10th shot fires a free bonus overload salvo!
      this.primaryShotCounter++;
      if (this.synergyBonuses.every10thShotOverloadSalvo && this.primaryShotCounter >= 10) {
        this.primaryShotCounter = 0;
        this.fireVolley(isDemo, true);
      }
    }

    // 2. Orbiting Plasma Spinning Blades (+ Twin-Ring Blueprint Relic!)
    const blades = this.build.blades;
    const innerCount = Math.min(10, blades);
    const outerCount =
      blades > 0 && this.relicAgg.dualCounterSpinBlades
        ? Math.min(6, 2 + this.relicAgg.outerBladeBonusCount)
        : 0;
    this.bladeCountActive = Math.min(16, innerCount + outerCount);

    if (innerCount > 0) {
      const reaperBladeMult = this.overdriveActive && this.selectedHullId === 'reaperV' ? 1.7 : 1.0;
      const orbitR = (94 + Math.min(68, (innerCount - 1) * 9)) * (reaperBladeMult > 1 ? 1.32 : 1.0);
      this.bladeRadiusActive = orbitR;
      const bladeSpdBoost = 1 + this.synergyBonuses.bladeSpeedBonus;
      const rotSpeed = (3.4 + innerCount * 0.34) * bladeSpdBoost * (this.overdriveActive ? 1.35 : 1.0);
      p.bladeAngle += rotSpeed * dt;

      const bladeHitR = (28 + innerCount * 1.5) * this.getSkillRadiusMult() * reaperBladeMult;
      const bladeLevelScale = 1 + Math.max(0, this.level - 1) * 0.06;
      const bladeDmg =
        (34 + innerCount * 15) *
        bladeLevelScale *
        this.getGlobalDamageMult() *
        this.getChainDamageBonus() *
        dt *
        5.2;

      const bladeParryActive = !isDemo && this.synergyBonuses.tiers.blade >= 3 && this.enemyBullets.count > 0;
      for (let b = 0; b < innerCount; b++) {
        const a = p.bladeAngle + (b / innerCount) * TWO_PI;
        const bx = p.x + Math.cos(a) * orbitR;
        const by = p.y + Math.sin(a) * orbitR;
        this.bladeX[b] = bx;
        this.bladeY[b] = by;
        this.applyCircleDamage(bx, by, bladeHitR, bladeDmg, 1.0, 220, false, 0, true, DMG_SRC_BLADES);
        if (bladeParryActive) {
          this.tryBladeParryCounterSword(bx, by, bladeHitR + 10);
        }
      }

      if (outerCount > 0) {
        const outerR = orbitR * 1.5;
        for (let ob = 0; ob < outerCount; ob++) {
          const a = -p.bladeAngle * 0.85 + (ob / outerCount) * TWO_PI;
          const bx = p.x + Math.cos(a) * outerR;
          const by = p.y + Math.sin(a) * outerR;
          const slot = innerCount + ob;
          if (slot < 16) {
            this.bladeX[slot] = bx;
            this.bladeY[slot] = by;
          }
          this.applyCircleDamage(bx, by, bladeHitR * 1.12, bladeDmg * 0.9, 1.0, 240, false, 0, true, DMG_SRC_BLADES);
          if (bladeParryActive) {
            this.tryBladeParryCounterSword(bx, by, bladeHitR * 1.12 + 10);
          }
        }
      }
    }
  }

  /**
   * Blade Synergy 6-tier Apex Awakening: spinning blades slice hostile projectiles and launch
   * a high-damage homing counter-blade toward the nearest threat!
   */
  private tryBladeParryCounterSword(bx: number, by: number, reach: number): void {
    const eb = this.enemyBullets;
    if (eb.count === 0) return;
    let sliced = 0;
    for (let i = eb.count - 1; i >= 0; i--) {
      if (eb.reflected[i] !== 0) continue;
      const dx = eb.x[i] - bx;
      const dy = eb.y[i] - by;
      const r = reach + eb.radius[i];
      if (dx * dx + dy * dy <= r * r) {
        const sx = eb.x[i];
        const sy = eb.y[i];
        eb.swapRemove(i);
        sliced++;
        if (this.bladeParryLanceIcd <= 0) {
          this.bladeParryLanceIcd = 0.14;
          const tIdx = this.findHighPriorityEnemy(sx, sy, 620);
          const ang =
            tIdx >= 0
              ? Math.atan2(this.enemies.y[tIdx] - sy, this.enemies.x[tIdx] - sx)
              : Math.atan2(sy - this.player.y, sx - this.player.x);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const swordDmg = this.getPrimaryDamage() * 2.15;
          this.bullets.spawn(
            sx,
            sy,
            ca * 1140,
            sa * 1140,
            ang,
            56,
            18,
            swordDmg,
            1.4,
            0.92,
            4,
            BULLET_PIERCE,
            WEAPON_BLADE_WAVE,
            BULLET_FLAG_HOMING | BULLET_FLAG_REFRACTED,
          );
          this.shockwaves.spawn(sx, sy, 6, 56, 8, 0.2, 0.24, 0.98, 0.76, 0.95);
          this.particles.spawn(sx, sy, ca * 220, sa * 220, ang, 0, 5.4, 0.22, 1.0, 0.44, 0.78, 0.98, PARTICLE_SPARK);
        }
        if (sliced >= 2) break;
      }
    }
  }

  private fireVolley(isDemo: boolean, isBonusOverloadSalvo: boolean): void {
    const p = this.player;
    this.muzzleFlashTimer = 0.065;
    const hull = this.activeHullDef;
    const mod = this.activeWeaponModDef.stats;
    const archetype = hull.weaponArchetype;

    const extraSplit =
      hull.stats.splitProjectileBonus +
      mod.extraProjectiles +
      (this.activeAnomaly ? this.activeAnomaly.effects.splitProjectileBonus : 0) +
      (this.overdriveActive && this.synergyBonuses.overdriveGuaranteedSplit ? 1 : 0);

    let count = 1 + this.build.multishot + extraSplit + (isBonusOverloadSalvo ? 2 : 0);
    let spreadStep = count > 1 ? Math.min(0.115, 0.34 / count) : 0;
    let speed =
      (1080 + this.build.fireRate * 85 + this.build.pierce * 45) *
      mod.bulletSpeedMult *
      (1 + this.synergyBonuses.bulletSpeedBonus) *
      (this.manualAimActiveNow ? 1 + this.relicAgg.manualAimBulletSpeedBonus : 1.0) *
      (this.overdriveActive ? 1.15 : 1.0);
    const pierceLv = this.build.pierce;
    const isHeavyBeam = pierceLv >= 3 || this.overdriveActive || archetype === 'beam';
    let pierceCount =
      1 +
      pierceLv * 2 +
      hull.stats.pierceBonus +
      mod.pierceBonus +
      this.curseAgg.pierceBonus +
      this.synergyBonuses.pierceBonus +
      (pierceLv >= 4 ? pierceLv - 3 : 0) +
      (this.overdriveActive ? 3 : 0);

    let baseDmg = this.getPrimaryDamage();
    // Relic `prismCapacitor`: discharge accumulated low-speed burst stacks!
    if (this.stationaryChargeStacks > 0 && !isBonusOverloadSalvo) {
      baseDmg *= 1 + this.stationaryChargeStacks * this.relicAgg.stationaryChargeNextShotBonus;
      this.stationaryChargeStacks = 0;
      this.stationaryChargeAccum = 0;
      this.vfx.starbursts.spawn(p.x, p.y, 68, p.angle, 0.22, 0.48, 0.9, 1.0);
    }

    const coreBonus = (1 + pierceLv * 0.22) * (1 + this.build.armorBreaker * 0.18);
    let length = isHeavyBeam ? 64 + pierceLv * 5 : 44 + pierceLv * 3.5;
    let width = isHeavyBeam ? 12.5 + pierceLv * 0.9 : 9.2 + pierceLv * 0.6;
    let life = 0.68 * hull.stats.weaponRangeMult;
    let bulletKind = isHeavyBeam ? BULLET_PIERCE : BULLET_NEEDLE;
    let weaponKind = WEAPON_NEEDLE;

    // 11 Hull Primary Weapon Archetype Differentiation!
    if (archetype === 'shotgun') {
      // Aurora-X: Wide-fan phase scatter shotgun
      weaponKind = WEAPON_SCATTER;
      count += 3;
      spreadStep = Math.max(0.065, 0.56 / Math.max(2, count - 1));
      baseDmg *= 0.68;
      life = 0.5 * hull.stats.weaponRangeMult;
      length = 34 + pierceLv * 2;
      width = 8.4;
      speed *= 0.96;
    } else if (archetype === 'cannon') {
      // Helios-V: Heavy charged solar cannon with AoE splash + knockback on hit
      weaponKind = WEAPON_CANNON;
      bulletKind = BULLET_PIERCE;
      baseDmg *= 1.32;
      speed *= 0.78;
      length = 54 + pierceLv * 4;
      width = 18.5 + pierceLv * 1.1;
      life = 0.84 * hull.stats.weaponRangeMult;
    } else if (archetype === 'beam') {
      // Hyper-Omega: High-pierce refractive beam
      weaponKind = WEAPON_REFRACT_BEAM;
      bulletKind = BULLET_PIERCE;
      pierceCount += 2;
      length = 82 + pierceLv * 5;
      width = 13.5 + pierceLv * 0.9;
      speed *= 1.2;
      life = 0.58 * hull.stats.weaponRangeMult;
    } else if (archetype === 'carrier') {
      // Valkyrie-S: Marker darts that paint targets for innate drone swarm
      weaponKind = WEAPON_NEEDLE;
      speed *= 1.1;
      length = 48;
      width = 8.6;
      life = 0.62 * hull.stats.weaponRangeMult;
    } else if (archetype === 'chakram') {
      // Chronos-K: Returning boomerang chakram (+45% damage on return leg!)
      weaponKind = WEAPON_BOOMERANG;
      bulletKind = BULLET_PIERCE;
      speed *= 0.76;
      life = 1.08;
      pierceCount += 3;
      length = 38 + pierceLv * 2.5;
      width = 16.5 + pierceLv * 0.8;
    } else if (archetype === 'scythe') {
      // Reaper-V: Short-range wide high-frequency cleaving blade wave (1.7x range during Crimson Overdrive!)
      const reaperBoost = this.overdriveActive && this.selectedHullId === 'reaperV' ? 1.7 : 1.0;
      weaponKind = WEAPON_BLADE_WAVE;
      bulletKind = BULLET_PIERCE;
      speed *= 0.84;
      life = 0.44 * reaperBoost;
      pierceCount += 4;
      length = (36 + pierceLv * 2.5) * (reaperBoost > 1 ? 1.35 : 1.0);
      width = (28 + pierceLv * 2.4) * reaperBoost;
    } else if (archetype === 'arcRail') {
      // Tempest-R: High-pierce electric-blue magnetic rail beam (auto-chains 3+ arcs on hit!)
      weaponKind = WEAPON_REFRACT_BEAM;
      bulletKind = BULLET_PIERCE;
      pierceCount += 2;
      speed *= 1.22;
      length = 66 + pierceLv * 5;
      width = 10.6 + pierceLv * 0.7;
      life = 0.62 * hull.stats.weaponRangeMult;
    } else if (archetype === 'fortress') {
      // Bastion-M: Quad-mount symmetric heavy wing cannons (2x firepower + heavy knockback when deployed!)
      weaponKind = WEAPON_CANNON;
      bulletKind = BULLET_PIERCE;
      count = Math.max(4, count + 3);
      if ((count & 1) === 1) count += 1; // keep left/right wing mounts strictly symmetric
      baseDmg *= 0.36;
      speed *= 0.92;
      length = 46 + pierceLv * 3.5;
      width = (14.5 + pierceLv * 0.85) * (this.bastionDeployed ? 1.26 : 1.0);
      life = 0.7 * hull.stats.weaponRangeMult;
    } else if (archetype === 'prismTwin') {
      // Mirage-N: Intersecting double-helix refracting twin beams (high pierce & crit!)
      weaponKind = WEAPON_REFRACT_BEAM;
      bulletKind = BULLET_PIERCE;
      count = Math.max(2, count + 1);
      if ((count & 1) === 1) count += 1;
      pierceCount += 2;
      baseDmg *= 0.64;
      speed *= 1.08;
      length = 60 + pierceLv * 4;
      width = 10.2 + pierceLv * 0.7;
      life = 0.66 * hull.stats.weaponRangeMult;
    } else if (archetype === 'singularityGun') {
      // Nova-X: Dark-violet gravity-collapse cannon orbs (micro-pull + collapse detonation on impact!)
      weaponKind = WEAPON_CANNON;
      bulletKind = BULLET_PIERCE;
      baseDmg *= 1.15;
      speed *= 0.86;
      length = 50 + pierceLv * 4;
      width = 16.5 + pierceLv * 1.0;
      life = 0.72 * hull.stats.weaponRangeMult;
    }

    // Apply Daedalus Primary Weapon Evolutions (firing-stage modifiers)
    const evo = this.evoAgg;
    if (evo.rangeBonusPct > 0) {
      life *= 1 + evo.rangeBonusPct;
    }
    if (evo.bulletScaleMult > 1) {
      width *= evo.bulletScaleMult;
      length *= 1 + (evo.bulletScaleMult - 1) * 0.55;
    }
    if (evo.alternatingPolarityBurst) {
      this.evoPolarityToggle = !this.evoPolarityToggle;
    }

    let baseFlags = 0;
    if (evo.homingTurnRateRadPerSec > 0) {
      baseFlags |= BULLET_FLAG_HOMING;
    }
    if (evo.ricochetCount > 0) {
      baseFlags |= (Math.min(3, evo.ricochetCount) << BULLET_RICOCHET_SHIFT) & BULLET_RICOCHET_MASK;
    }

    // Apply weapon mod spread adjustment + Barrage Synergy 2-tier spread tightening
    spreadStep = Math.max(0.02, (spreadStep + mod.spreadRadBonus * 0.25) * (1 - this.synergyBonuses.spreadTightenPct));

    const fwdCos = Math.cos(p.angle);
    const fwdSin = Math.sin(p.angle);
    const perpX = -fwdSin;
    const perpY = fwdCos;
    const half = (count - 1) * 0.5;
    const helixWave = archetype === 'prismTwin' ? Math.sin(this.simTime * 11.5) * 5.5 : 0;

    for (let i = 0; i < count; i++) {
      const slotOffset = i - half;
      let a = p.angle + slotOffset * spreadStep;
      let sx = p.x + Math.cos(a) * 28;
      let sy = p.y + Math.sin(a) * 28;

      if (archetype === 'fortress') {
        // Symmetric dual-wing quad cannons (left wing 2 barrels, right wing 2 barrels)
        const wingSign = slotOffset < 0 ? -1 : 1;
        const wingRank = Math.abs(slotOffset) - 0.5;
        const lateral = wingSign * (11 + wingRank * 11.5);
        a = p.angle + slotOffset * (this.bastionDeployed ? 0.028 : 0.042);
        sx = p.x + fwdCos * 24 + perpX * lateral;
        sy = p.y + fwdSin * 24 + perpY * lateral;
      } else if (archetype === 'prismTwin') {
        // Double-helix intersecting prism twin beams crossing at mid-range!
        const pairSign = (i & 1) === 0 ? -1 : 1;
        const pairRank = Math.floor(i / 2) - (Math.floor(count / 2) - 1) * 0.5;
        const lateral = pairSign * (15 + helixWave) + pairRank * 10;
        a = p.angle + pairRank * spreadStep - pairSign * 0.062;
        sx = p.x + fwdCos * 26 + perpX * lateral;
        sy = p.y + fwdSin * 26 + perpY * lateral;
      }

      const ca = Math.cos(a);
      const sa = Math.sin(a);
      this.bullets.spawn(
        sx,
        sy,
        ca * speed,
        sa * speed,
        a,
        length,
        width,
        baseDmg,
        coreBonus,
        life,
        pierceCount,
        bulletKind,
        weaponKind,
        baseFlags,
      );
    }

    // Mirage-N Signature Overdrive (`mirage_kaleidoscope`): deployed mirage turrets synchronize cross-lattice laser beams with primary fire!
    if (!isDemo && this.selectedHullId === 'mirageN' && this.overdriveActive) {
      const focusX = p.x + fwdCos * 280;
      const focusY = p.y + fwdSin * 280;
      this.vfx.fireMirageCrossVolley(focusX, focusY, baseDmg * 1.15, true, this.vfxCtx);
    }

    // Evolution 5 (`evo_overcharge_burst`): every 4th salvo fires a 240% damage piercing mega-beam!
    if (!isBonusOverloadSalvo && evo.burstEveryNSalvos > 0) {
      this.evoSalvoCounter++;
      if (this.evoSalvoCounter >= evo.burstEveryNSalvos) {
        this.evoSalvoCounter = 0;
        const ca = Math.cos(p.angle);
        const sa = Math.sin(p.angle);
        const megaSpeed = Math.max(1240, speed * 1.2);
        this.bullets.spawn(
          p.x + ca * 30,
          p.y + sa * 30,
          ca * megaSpeed,
          sa * megaSpeed,
          p.angle,
          length * 1.85,
          width * 1.85,
          baseDmg * evo.burstBeamDamageMult,
          coreBonus * 1.2,
          life * 1.15,
          pierceCount + evo.burstBeamPierceBonus,
          BULLET_PIERCE,
          WEAPON_REFRACT_BEAM,
          BULLET_FLAG_EVO_CHILD | BULLET_FLAG_REFRACTED,
        );
        this.vfx.starbursts.spawn(p.x + ca * 30, p.y + sa * 30, 62, p.angle, 0.2, 1.0, 0.26, 0.56);
        if (!isDemo) this.audio.playShot(true, p.x);
      }
    }

    // Prism-01 Signature Overdrive (`prism_rain`): every 3rd primary salvo refracts 6 omni-directional spectrum rays!
    if (!isDemo && !isBonusOverloadSalvo && this.overdriveActive && this.selectedHullId === 'prism01') {
      this.overdriveShotCounter++;
      if (this.overdriveShotCounter >= 3) {
        this.overdriveShotCounter = 0;
        const rayDmg = baseDmg * 0.65;
        const raySpd = 1120;
        const baseA = p.angle + this.simTime * 0.55;
        for (let k = 0; k < 6; k++) {
          const ra = baseA + (k / 6) * TWO_PI;
          const rca = Math.cos(ra);
          const rsa = Math.sin(ra);
          this.bullets.spawn(
            p.x + rca * 24,
            p.y + rsa * 24,
            rca * raySpd,
            rsa * raySpd,
            ra,
            66,
            11,
            rayDmg,
            coreBonus,
            0.78,
            Math.max(4, pierceCount),
            BULLET_PIERCE,
            WEAPON_REFRACT_BEAM,
            BULLET_FLAG_REFRACTED | BULLET_FLAG_OVERDRIVE_RAY,
          );
          if (this.particles.count < 14500) {
            const pCol =
              k % 3 === 0 ? COL_POLARITY_ASTRAL : k % 3 === 1 ? COL_GOLD_SPARK : COL_EVO_MAGENTA;
            this.particles.spawn(p.x + rca * 24, p.y + rsa * 24, rca * 280, rsa * 280, ra, 0, 5.2, 0.22, pCol[0], pCol[1], pCol[2], 0.96, PARTICLE_SPARK);
          }
        }
        this.vfx.starbursts.spawn(p.x, p.y, 74, baseA, 0.22, COL_POLARITY_ASTRAL[0], COL_POLARITY_ASTRAL[1], COL_POLARITY_ASTRAL[2]);
        this.audio.playMirrorRefract(p.x);
      }
    }

    // Barrage Synergy 6-tier Apex Awakening: during Overdrive (or every 5th salvo), wing emitters unleash 4 homing prism bolts!
    if (!isDemo && !isBonusOverloadSalvo && this.synergyBonuses.tiers.barrage >= 3) {
      this.barrageApexSalvoCounter++;
      if (this.overdriveActive || this.barrageApexSalvoCounter >= 5) {
        this.barrageApexSalvoCounter = 0;
        const wingDmg = baseDmg * 0.82;
        const wingSpd = Math.max(1140, speed * 1.08);
        for (let w = 0; w < 4; w++) {
          const side = w < 2 ? -1 : 1;
          const rank = (w & 1) === 0 ? 1 : 2;
          const wa = p.angle + side * (0.24 + rank * 0.16);
          const ca = Math.cos(wa);
          const sa = Math.sin(wa);
          this.bullets.spawn(
            p.x + fwdCos * 18 + perpX * side * (16 + rank * 7),
            p.y + fwdSin * 18 + perpY * side * (16 + rank * 7),
            ca * wingSpd,
            sa * wingSpd,
            wa,
            52,
            9.5,
            wingDmg,
            coreBonus,
            0.82,
            Math.max(2, pierceCount),
            BULLET_PIERCE,
            WEAPON_REFRACT_BEAM,
            BULLET_FLAG_HOMING | BULLET_FLAG_REFRACTED | BULLET_FLAG_EVO_CHILD,
          );
        }
      }
    }

    if (!isDemo) {
      this.audio.playShot(isHeavyBeam, p.x);
    }
  }

  private updateBullets(dt: number, isDemo: boolean): void {
    const b = this.bullets;
    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const esize = this.enemies.size;
    const ehp = this.enemies.hp;
    const eid = this.enemies.id;
    const ekind = this.enemies.kind;
    const head = this.grid.head;
    const next = this.grid.next;
    const pxPlayer = this.player.x;
    const pyPlayer = this.player.y;
    const isCarrier = this.selectedHullId === 'valkyrieS';

    for (let i = b.count - 1; i >= 0; i--) {
      b.life[i] -= dt;
      if (b.life[i] <= 0) {
        b.swapRemove(i);
        continue;
      }

      const wKind = b.weaponKind[i];
      const bFlags = b.flags[i];

      // Zero-GC Auto-Homing steering for Bipolar Counter-Lances & `evo_homing_arc` primary bolts
      if ((bFlags & BULLET_FLAG_HOMING) !== 0 && wKind !== WEAPON_BOOMERANG) {
        const isCounterLance = wKind === WEAPON_COUNTER_LANCE;
        const searchR = isCounterLance ? 580 : 340;
        const turnRate = isCounterLance
          ? 9.5
          : Math.max(4.0, this.evoAgg.homingTurnRateRadPerSec);
        const tIdx = this.findNearestEnemyExcluding(b.x[i], b.y[i], searchR, b.lastHitId[i]);
        if (tIdx >= 0) {
          const desired = Math.atan2(ey[tIdx] - b.y[i], ex[tIdx] - b.x[i]);
          let diff = desired - b.angle[i];
          while (diff > Math.PI) diff -= TWO_PI;
          while (diff < -Math.PI) diff += TWO_PI;
          const maxStep = turnRate * dt;
          if (diff > maxStep) diff = maxStep;
          else if (diff < -maxStep) diff = -maxStep;
          const nextAng = b.angle[i] + diff;
          const spd = Math.hypot(b.vx[i], b.vy[i]) || 980;
          b.angle[i] = nextAng;
          b.vx[i] = Math.cos(nextAng) * spd;
          b.vy[i] = Math.sin(nextAng) * spd;
        }
      }

      // Chronos-K Boomerang Chakram: after 0.45s outward flight, reverse & home toward player for 2nd piercing pass!
      if (wKind === WEAPON_BOOMERANG) {
        const elapsed = b.maxLife[i] - b.life[i];
        if ((b.flags[i] & BULLET_FLAG_RETURNING) === 0 && elapsed >= 0.45) {
          b.flags[i] |= BULLET_FLAG_RETURNING;
          b.lastHitId[i] = -1; // reset so returning chakram hits every enemy a second time!
          b.damage[i] *= this.activeHullDef.stats.chakramReturnDamageMult;
          b.pierceLeft[i] = Math.max(b.pierceLeft[i], 6);
        }
        if ((b.flags[i] & BULLET_FLAG_RETURNING) !== 0) {
          const rdx = pxPlayer - b.x[i];
          const rdy = pyPlayer - b.y[i];
          const rDist = Math.hypot(rdx, rdy);
          if (rDist < 28 && elapsed > 0.62) {
            b.swapRemove(i);
            continue;
          }
          const inv = rDist > 1 ? 1 / rDist : 0;
          const retSpd = 940;
          b.vx[i] += (rdx * inv * retSpd - b.vx[i]) * Math.min(1, dt * 11);
          b.vy[i] += (rdy * inv * retSpd - b.vy[i]) * Math.min(1, dt * 11);
          b.angle[i] = Math.atan2(b.vy[i], b.vx[i]);
        } else {
          // Gentle deceleration before apex
          const drag = Math.exp(-1.8 * dt);
          b.vx[i] *= drag;
          b.vy[i] *= drag;
        }
      }

      const prevX = b.x[i];
      const prevY = b.y[i];
      const nx = prevX + b.vx[i] * dt;
      const ny = prevY + b.vy[i] * dt;
      b.x[i] = nx;
      b.y[i] = ny;

      if (nx * nx + ny * ny > (ARENA_RADIUS + 180) * (ARENA_RADIUS + 180)) {
        b.swapRemove(i);
        continue;
      }

      // Check interactive Arena Features (Refract Pillar 3-beam split, Void Rift & Drop Pod damage)
      if (this.arenaFeatures.count > 0 && handlePlayerBulletVsFeatures(i, this.arenaFeatureHost)) {
        continue;
      }

      // Check 3 sample points along fast bullet segment with generous hit radius
      const bWidth = b.width[i] * 0.9 + 3.2;
      let removed = false;

      for (let sub = 0; sub < 3 && !removed; sub++) {
        const frac = (sub + 1) / 3;
        const px = prevX + (nx - prevX) * frac;
        const py = prevY + (ny - prevY) * frac;
        const cx = this.grid.cellX(px);
        const cy = this.grid.cellY(py);
        const minX = cx > 0 ? cx - 1 : 0;
        const maxX = cx < GRID_MASK ? cx + 1 : GRID_MASK;
        const minY = cy > 0 ? cy - 1 : 0;
        const maxY = cy < GRID_MASK ? cy + 1 : GRID_MASK;

        for (let gy = minY; gy <= maxY && !removed; gy++) {
          const row = gy << GRID_SHIFT;
          for (let gx = minX; gx <= maxX && !removed; gx++) {
            let e = head[row | gx];
            while (e !== -1) {
              if (ehp[e] > 0 && eid[e] !== b.lastHitId[i]) {
                const hitR = esize[e] * 0.84 + bWidth;
                const dx = ex[e] - px;
                const dy = ey[e] - py;
                if (dx * dx + dy * dy <= hitR * hitR) {
                  const isArmored =
                    this.enemies.isElite[e] !== 0 ||
                    ekind[e] === ENEMY_CORE ||
                    ekind[e] === ENEMY_HEAVY ||
                    ekind[e] === ENEMY_OCTO_HIVE ||
                    ekind[e] === ENEMY_AEGIS_PENTAGON ||
                    ekind[e] === ENEMY_GRAV_ANCHOR ||
                    ekind[e] === ENEMY_NOVA_BEACON;
                  const critRollChance =
                    wKind === WEAPON_BLADE_WAVE
                      ? Math.min(0.98, this.vfxCtx.critChance + this.synergyBonuses.meleeCritBonus)
                      : this.vfxCtx.critChance;
                  const isCrit = Math.random() < critRollChance;
                  let dmg = isArmored ? b.damage[i] * b.coreBonus[i] : b.damage[i];
                  if (isCrit) {
                    const sevenRayBonus = this.build.fusionSevenRaySever > 0 ? 0.45 : 0;
                    dmg *= this.vfxCtx.critMult + sevenRayBonus;
                    b.flags[i] |= BULLET_FLAG_CRIT;
                  }

                  let shieldBlocked = (this.enemies.flags[e] & FLAG_AEGIS_SHIELDED) !== 0;
                  if (
                    ekind[e] === ENEMY_HEAVY &&
                    ehp[e] > this.enemies.maxHp[e] * ENEMY_BEHAVIOR_CONFIG.hexBastion.shieldHpRatio &&
                    isFrontShieldBlocking(
                      ex[e],
                      ey[e],
                      Math.atan2(pyPlayer - ey[e], pxPlayer - ex[e]),
                      prevX,
                      prevY,
                    )
                  ) {
                    const ignore = this.overdriveActive ? this.synergyBonuses.overdriveArmorIgnorePct : 0;
                    dmg *= 1 - ENEMY_BEHAVIOR_CONFIG.hexBastion.shieldDamageReduction * (1 - ignore);
                    shieldBlocked = true;
                  }

                  // Valkyrie-S carrier marks struck target (+15% vulnerability for drones!)
                  if (isCarrier) {
                    this.vfx.applyArmorShredVuln(e, eid[e], 2.5, 0.15);
                  }

                  const bCurFlags = b.flags[i];
                  const isEvoChild = (bCurFlags & BULLET_FLAG_EVO_CHILD) !== 0;
                  const isOverdriveRay = (bCurFlags & BULLET_FLAG_OVERDRIVE_RAY) !== 0;
                  const isCounterLance = wKind === WEAPON_COUNTER_LANCE;
                  const isPrimaryBullet = !isEvoChild && !isOverdriveRay && !isCounterLance;

                  // Resolve exact zero-GC DPS source slot
                  const bulletSrcIdx = isCounterLance
                    ? DMG_SRC_POLARITY_COUNTER
                    : isOverdriveRay
                      ? DMG_SRC_HULL_OVERDRIVE
                      : isEvoChild
                        ? DMG_SRC_WEAPON_EVO
                        : wKind === WEAPON_REFRACT_BEAM && (bCurFlags & BULLET_FLAG_REFRACTED) !== 0
                          ? DMG_SRC_REFRACT_PILLAR
                          : b.maxLife[i] <= 0.47 && wKind === WEAPON_NEEDLE && this.build.splitPrism > 0
                            ? VFX_SOURCE_INDEX.splitPrism
                            : DMG_SRC_PRIMARY;

                  const evo = this.evoAgg;
                  // Evolution 4 (`evo_polarity_twin`): +55% bonus damage vs polarized targets!
                  if (
                    isPrimaryBullet &&
                    evo.polarityTargetDamageBonus > 0 &&
                    this.enemies.polarity[e] !== POLARITY_NONE
                  ) {
                    dmg *= 1 + evo.polarityTargetDamageBonus;
                  }

                  this.applyDamageToEnemy(
                    e,
                    dmg,
                    isCrit,
                    true,
                    wKind === WEAPON_BLADE_WAVE,
                    false,
                    bulletSrcIdx,
                    wKind === WEAPON_CANNON,
                  );
                  b.lastHitId[i] = eid[e];

                  // Contagion primary bullet infection roll (0.25 + lv * 0.07)
                  if (
                    this.build.contagion > 0 &&
                    (this.enemies.flags[e] & FLAG_INFECTED) === 0 &&
                    Math.random() < 0.25 + this.build.contagion * 0.07
                  ) {
                    this.infectEnemy(e, 0);
                  }

                  // Tactile hit micro-knockback (+ Bastion-M Fortress Deployed strong knockback + Evolution 3 `evo_heavy_shatter`!)
                  if (ekind[e] !== ENEMY_CORE) {
                    let kb = wKind === WEAPON_CANNON ? 165 : wKind === WEAPON_BLADE_WAVE ? 85 : 36;
                    if (this.selectedHullId === 'bastionM' && this.bastionDeployed && isPrimaryBullet) {
                      kb += 155;
                    }
                    if (isPrimaryBullet && evo.knockbackForce > 0) {
                      kb += evo.knockbackForce;
                    }
                    const kbResist = ekind[e] === ENEMY_HEAVY ? 0.25 : 1.0;
                    const ca = Math.cos(b.angle[i]);
                    const sa = Math.sin(b.angle[i]);
                    this.enemies.vx[e] += ca * kb * kbResist;
                    this.enemies.vy[e] += sa * kb * kbResist;
                  }
                  if (isPrimaryBullet && evo.armorShredBonus > 0) {
                    this.vfx.applyArmorShredVuln(
                      e,
                      eid[e],
                      evo.armorShredSec || 4.0,
                      evo.armorShredBonus,
                    );
                  }

                  // Evolution 9 (`evo_tempo_ramp`): stack fire-rate & crit frenzy on primary hits!
                  if (isPrimaryBullet && evo.rampMaxStacks > 0) {
                    if (this.evoRampStacks < evo.rampMaxStacks) {
                      this.evoRampStacks += 1;
                    }
                    this.evoRampDecayTimer = evo.rampDecaySec || 2.2;
                  }

                  // Evolution 4 (`evo_polarity_twin`): alternating Solar/Astral bipolar micro-pop!
                  if (isPrimaryBullet && evo.alternatingPolarityBurst) {
                    const pCol = this.evoPolarityToggle ? COL_POLARITY_SOLAR : COL_POLARITY_ASTRAL;
                    this.shockwaves.spawn(px, py, 6, 58, 7, 0.18, pCol[0], pCol[1], pCol[2], 0.88);
                    this.applyCircleDamage(px, py, 58, dmg * 0.28, 0.8, 65, false, 0, false, DMG_SRC_WEAPON_EVO);
                  }

                  // Evolution 1 (`evo_prism_split`): on-hit 2 refracted side bolts inheriting 55% damage!
                  if (
                    isPrimaryBullet &&
                    (bCurFlags & BULLET_FLAG_REFRACTED) === 0 &&
                    evo.onHitSplitCount > 0
                  ) {
                    const splitDmg = b.damage[i] * (evo.onHitSplitDamageRatio || 0.55);
                    const splitSpd = Math.max(920, Math.hypot(b.vx[i], b.vy[i]) * 0.95);
                    const splitCount = Math.min(4, evo.onHitSplitCount);
                    for (let sk = 0; sk < splitCount; sk++) {
                      const side = splitCount === 2 ? (sk === 0 ? -1 : 1) : (sk / (splitCount - 1) - 0.5) * 2;
                      const sa2 = b.angle[i] + side * 0.42;
                      const sbIdx = this.bullets.spawn(
                        px + Math.cos(sa2) * 10,
                        py + Math.sin(sa2) * 10,
                        Math.cos(sa2) * splitSpd,
                        Math.sin(sa2) * splitSpd,
                        sa2,
                        32,
                        7.2,
                        splitDmg,
                        b.coreBonus[i],
                        0.52,
                        1,
                        BULLET_NEEDLE,
                        WEAPON_REFRACT_BEAM,
                        BULLET_FLAG_EVO_CHILD | BULLET_FLAG_REFRACTED,
                      );
                      if (sbIdx >= 0) this.bullets.lastHitId[sbIdx] = eid[e];
                    }
                  }

                  // Evolution 7 (`evo_execute_core`): execute non-Boss targets below 28% HP + micro-blast!
                  if (
                    isPrimaryBullet &&
                    evo.executeHpRatio > 0 &&
                    ekind[e] !== ENEMY_CORE &&
                    ehp[e] > 0 &&
                    ehp[e] / Math.max(1, this.enemies.maxHp[e]) <= evo.executeHpRatio
                  ) {
                    const execHp = Math.max(1, Math.round(ehp[e]));
                    ehp[e] = 0;
                    if (this.mode === 'playing') {
                      this.damageBySource[DMG_SRC_WEAPON_EVO] += execHp;
                      this.totalRunDamage += execHp;
                      this.killsBySource[DMG_SRC_WEAPON_EVO] += 1;
                      const isBigExec = this.enemies.isElite[e] !== 0 || execHp >= 220;
                      this.damageNumbers.spawn(
                        ex[e],
                        ey[e] - 12,
                        execHp,
                        isBigExec ? DMG_NUM_EXECUTE : DMG_NUM_NORMAL,
                      );
                    }
                    const blastR = evo.executeBlastRadiusPx || 95;
                    const blastD = b.damage[i] * (evo.executeBlastDamageMult || 1.35);
                    this.shockwaves.spawn(ex[e], ey[e], 10, blastR, 12, 0.26, COL_REAPER_RED[0], COL_REAPER_RED[1], COL_REAPER_RED[2], 0.94);
                    this.vfx.starbursts.spawn(ex[e], ey[e], 68, b.angle[i], 0.22, COL_REAPER_RED[0], COL_REAPER_RED[1], COL_REAPER_RED[2]);
                    this.applyCircleDamage(ex[e], ey[e], blastR, blastD, 0.85, 220, false, 0, false, DMG_SRC_WEAPON_EVO);
                  }

                  // Evolution 8 (`evo_vortex_shell`): crit spawns 0.6s micro-vortex pulling enemies in 130px!
                  if (
                    isPrimaryBullet &&
                    isCrit &&
                    evo.critVortexDurationSec > 0 &&
                    this.evoVortexIcd <= 0 &&
                    this.vfx.singularities.count < 8
                  ) {
                    this.evoVortexIcd = 0.22;
                    this.vfx.singularities.spawn(
                      px,
                      py,
                      0,
                      0,
                      evo.critVortexRadiusPx || 130,
                      18,
                      evo.critVortexDurationSec,
                      520,
                      b.damage[i] * 0.45,
                      0,
                      3,
                      0,
                    );
                  }

                  if (!isDemo) {
                    if (shieldBlocked) {
                      this.audio.playShieldBlock(ex[e]);
                    } else if (isCrit) {
                      this.audio.playCritSnap(ex[e]);
                    } else {
                      this.audio.playHitTick(ex[e]);
                    }
                  }

                  // Heavy Cannon impact behaviors: Nova-X gravity collapse / Bastion-M fortress blast / Helios-V solar splash
                  if (wKind === WEAPON_CANNON) {
                    if (this.activeHullDef.stats.gravityCollapseShot && isPrimaryBullet) {
                      if (this.novaCollapseIcd <= 0) {
                        this.novaCollapseIcd = 0.1;
                        const pullR = 135 * this.getSkillRadiusMult();
                        const blastR = 112 * this.getSkillRadiusMult();
                        this.applyGravityPullImpulse(px, py, pullR, 300);
                        this.shockwaves.spawn(px, py, 10, blastR, 11, 0.25, 0.66, 0.28, 1.0, 0.94);
                        this.applyCircleDamage(px, py, blastR, dmg * 0.48, 0.9, 0, false, 0, false, DMG_SRC_PRIMARY);
                      }
                    } else if (this.selectedHullId === 'bastionM') {
                      const splashR = (this.bastionDeployed ? 72 : 54) * this.getSkillRadiusMult();
                      this.shockwaves.spawn(px, py, 8, splashR, 9, 0.2, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.88);
                      this.applyCircleDamage(px, py, splashR, dmg * 0.36, 0.85, this.bastionDeployed ? 280 : 180, false, 0, false, bulletSrcIdx);
                    } else {
                      const splashR = 78 * this.getSkillRadiusMult();
                      this.shockwaves.spawn(px, py, 8, splashR, 10, 0.22, 1.0, 0.56, 0.16, 0.9);
                      this.applyCircleDamage(px, py, splashR, dmg * 0.55, 0.85, 240, false, 0, false, bulletSrcIdx);
                    }
                  }

                  // Tempest-R (`arcChainOnHit`): auto-trigger 3-jump high-voltage arc chain on primary hit (stacks with chainLightning!)
                  if (
                    isPrimaryBullet &&
                    (this.activeHullDef.stats.arcChainOnHit ?? 0) > 0 &&
                    this.tempestArcIcd <= 0
                  ) {
                    this.tempestArcIcd = 0.06;
                    const anomalyArc = this.activeAnomaly ? this.activeAnomaly.effects.arcChainBonus : 0;
                    const totalJumps =
                      (this.activeHullDef.stats.arcChainOnHit ?? 3) +
                      this.build.chainLightning +
                      anomalyArc +
                      this.relicAgg.arcChainBonus +
                      this.synergyBonuses.arcChainBonus;
                    const forceCrit = this.overdriveActive && this.selectedHullId === 'tempestR';
                    this.vfx.triggerHullArcChain(
                      px,
                      py,
                      e,
                      totalJumps,
                      b.damage[i] * 0.64,
                      forceCrit,
                      this.build.chainLightning > 0 ? 'chainLightning' : 'primary',
                      this.vfxCtx,
                    );
                    if (!isDemo) this.audio.playLightning(px);
                  }

                  // Trigger Crit Starburst, Chain Lightning & Split Prism VFX
                  const allowSplit =
                    (b.maxLife[i] > 0.47 || wKind === WEAPON_BLADE_WAVE) &&
                    (bCurFlags & (BULLET_FLAG_REFRACTED | BULLET_FLAG_EVO_CHILD)) === 0;
                  this.vfx.onBulletHit(px, py, b.angle[i], e, isCrit, this.vfxCtx, allowSplit);

                  if (this.particles.count < 14500) {
                    const sparkCount = isCrit ? 3 : shieldBlocked ? 2 : 1;
                    const col = shieldBlocked
                      ? COL_SHIELD_CYAN
                      : isCounterLance
                        ? (this.playerPolarity === POLARITY_SOLAR ? COL_POLARITY_SOLAR : COL_POLARITY_ASTRAL)
                        : wKind === WEAPON_BLADE_WAVE
                          ? COL_REAPER_RED
                          : b.kind[i] === BULLET_PIERCE
                            ? this.theme.bulletPierce
                            : this.theme.bulletPrimary;
                    for (let sp = 0; sp < sparkCount; sp++) {
                      const a =
                        (shieldBlocked ? b.angle[i] + Math.PI : b.angle[i]) + (Math.random() - 0.5) * 1.55;
                      const spd = (isCrit ? 260 : 180) + Math.random() * 240;
                      this.particles.spawn(
                        px,
                        py,
                        Math.cos(a) * spd,
                        Math.sin(a) * spd,
                        a,
                        0,
                        isCrit ? 6.2 : 5.4,
                        isCrit ? 0.26 : 0.2,
                        col[0],
                        col[1],
                        col[2],
                        0.98,
                        PARTICLE_SPARK,
                      );
                    }
                  }

                  // Evolution 6 (`evo_ricochet_wall`): bounce toward nearest enemy within 240px!
                  const ricLeft = (b.flags[i] & BULLET_RICOCHET_MASK) >> BULLET_RICOCHET_SHIFT;
                  if (ricLeft > 0) {
                    const ricR = evo.ricochetRadiusPx || 240;
                    const nextTarget = this.findNearestEnemyExcluding(px, py, ricR, eid[e]);
                    if (nextTarget >= 0) {
                      const nextRic = ricLeft - 1;
                      b.flags[i] =
                        (b.flags[i] & ~BULLET_RICOCHET_MASK) |
                        ((nextRic << BULLET_RICOCHET_SHIFT) & BULLET_RICOCHET_MASK);
                      const bounceAng = Math.atan2(ey[nextTarget] - py, ex[nextTarget] - px);
                      const spd = Math.hypot(b.vx[i], b.vy[i]) || 1050;
                      b.x[i] = px;
                      b.y[i] = py;
                      b.angle[i] = bounceAng;
                      b.vx[i] = Math.cos(bounceAng) * spd;
                      b.vy[i] = Math.sin(bounceAng) * spd;
                      b.life[i] = Math.max(b.life[i], 0.36);
                      this.particles.spawn(px, py, Math.cos(bounceAng) * 240, Math.sin(bounceAng) * 240, bounceAng, 0, 5.2, 0.18, 0.24, 0.86, 1.0, 0.96, PARTICLE_SPARK);
                      removed = true; // stop sub-stepping this bullet on this frame without removing it
                      break;
                    }
                  }

                  b.pierceLeft[i] -= 1;
                  if (b.pierceLeft[i] <= 0) {
                    b.swapRemove(i);
                    removed = true;
                    break;
                  }
                }
              }
              e = next[e];
            }
          }
        }
      }
    }
  }

  private findNearestEnemyExcluding(x: number, y: number, maxDist: number, excludeId: number): number {
    const e = this.enemies;
    if (e.count === 0) return -1;
    let bestIdx = -1;
    let bestD2 = maxDist * maxDist;
    const minCx = this.grid.cellX(x - maxDist);
    const maxCx = this.grid.cellX(x + maxDist);
    const minCy = this.grid.cellY(y - maxDist);
    const maxCy = this.grid.cellY(y + maxDist);
    const head = this.grid.head;
    const next = this.grid.next;
    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0 && e.id[idx] !== excludeId) {
            const dx = e.x[idx] - x;
            const dy = e.y[idx] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestIdx = idx;
            }
          }
          idx = next[idx];
        }
      }
    }
    return bestIdx;
  }

  private applyCircleDamage(
    cxWorld: number,
    cyWorld: number,
    radius: number,
    damage: number,
    coreMult: number,
    knockback: number,
    infect: boolean,
    contagionGen = 0,
    isBlade = false,
    sourceIdx = DMG_SRC_PRIMARY,
    excludeIdx = -1,
  ): void {
    const r2 = radius * radius;
    const minX = this.grid.cellX(cxWorld - radius);
    const maxX = this.grid.cellX(cxWorld + radius);
    const minY = this.grid.cellY(cyWorld - radius);
    const maxY = this.grid.cellY(cyWorld + radius);

    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const evx = this.enemies.vx;
    const evy = this.enemies.vy;
    const esize = this.enemies.size;
    const ehp = this.enemies.hp;
    const ekind = this.enemies.kind;
    const eflags = this.enemies.flags;
    const egen = this.enemies.infectedGen;
    const head = this.grid.head;
    const next = this.grid.next;

    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minX; gx <= maxX; gx++) {
        let e = head[row | gx];
        while (e !== -1) {
          if (e !== excludeIdx && ehp[e] > 0) {
            const dx = ex[e] - cxWorld;
            const dy = ey[e] - cyWorld;
            const pad = esize[e] * 0.55;
            const d2 = dx * dx + dy * dy;
            const effR = radius + pad;
            if (d2 <= effR * effR) {
              const finalDmg = ekind[e] === ENEMY_CORE ? damage * coreMult : damage;
              const isBladeCrit = isBlade && Math.random() < this.synergyBonuses.meleeCritBonus;
              this.applyDamageToEnemy(
                e,
                isBladeCrit ? finalDmg * this.vfxCtx.critMult : finalDmg,
                isBladeCrit,
                isBladeCrit,
                isBlade,
                false,
                sourceIdx,
              );
              if (contagionGen > 0 && egen[e] < contagionGen) {
                egen[e] = contagionGen;
              }
              if (knockback > 0 && ekind[e] !== ENEMY_CORE && d2 > 0.1) {
                const invD = 1 / Math.sqrt(d2);
                const kbResist = ekind[e] === ENEMY_HEAVY ? 0.22 : ekind[e] === ENEMY_PULSE ? 0.65 : 1.0;
                evx[e] += dx * invD * knockback * kbResist;
                evy[e] += dy * invD * knockback * kbResist;
              }
              if (infect && (eflags[e] & FLAG_INFECTED) === 0 && d2 <= r2) {
                this.infectEnemy(e, 1);
              }
            }
          }
          e = next[e];
        }
      }
    }
  }

  private carveShockwave(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    knockback: number,
    infect: boolean,
    sourceIdx = DMG_SRC_TACTICAL_PULSE,
  ): void {
    this.applyCircleDamage(cx, cy, radius, damage, 1.35, knockback, infect, 0, false, sourceIdx);
  }

  private infectEnemy(idx: number, generation: number): void {
    const e = this.enemies;
    if ((e.flags[idx] & FLAG_INFECTED) !== 0) return;
    e.flags[idx] |= FLAG_INFECTED;
    e.infectedTimer[idx] = 0.28 + Math.random() * 0.14;
    e.infectedGen[idx] = generation;
    const vfxLevelScale =
      1 + Math.max(0, this.level - 1) * 0.11 + Math.max(0, this.wave - 1) * 0.06;
    const baseBlast =
      (20 + this.build.contagion * 10) *
      vfxLevelScale *
      this.getGlobalDamageMult() *
      this.metaBonuses.vfxPowerMult *
      this.getChainDamageBonus();
    e.infectedDamage[idx] = baseBlast;
  }

  private updateContagionDetonations(dt: number): void {
    const e = this.enemies;
    const n = e.count;
    let qCount = 0;

    for (let i = 0; i < n; i++) {
      if ((e.flags[i] & FLAG_INFECTED) !== 0 && e.hp[i] > 0) {
        e.infectedTimer[i] -= dt;
        if (e.infectedTimer[i] <= 0 && qCount < MAX_DETONATIONS_PER_FRAME) {
          this.detonateQueue[qCount++] = i;
        }
      }
    }

    if (qCount === 0) return;

    const blastR =
      (64 + this.build.contagion * 12) *
      this.getSkillRadiusMult() *
      (this.overdriveActive ? 1.38 : 1.0);
    const infCol = this.theme.enemyInfected;
    const ltCritBonus = this.synergyBonuses.lightningCritBonus;

    for (let q = 0; q < qCount; q++) {
      const idx = this.detonateQueue[q];
      if (e.hp[idx] <= 0) continue;
      const dx0 = e.x[idx];
      const dy0 = e.y[idx];
      let dmg = e.infectedDamage[idx];
      if (ltCritBonus > 0 && Math.random() < ltCritBonus) {
        dmg *= this.vfxCtx.critMult;
      }
      const gen = e.infectedGen[idx];

      this.applyDamageToEnemy(idx, dmg * (e.kind[idx] === ENEMY_CORE ? 1.35 : 1.15), false, false, false, false, DMG_SRC_CONTAGION);
      // Clear FLAG_INFECTED only on survivors so enemies killed by contagion still propagate in Stage 8!
      if (e.hp[idx] > 0) {
        e.flags[idx] &= ~FLAG_INFECTED;
      }

      // Exclude self `idx` so detonating host never double-dips 2.15x damage!
      this.applyCircleDamage(dx0, dy0, blastR, dmg, 0.9, 260, false, gen, false, DMG_SRC_CONTAGION, idx);
      this.vfx.onContagionDetonate(dx0, dy0, this.vfxCtx);

      if (q < 18) {
        this.shockwaves.spawn(dx0, dy0, 10, blastR, 7, 0.22, infCol[0], infCol[1], infCol[2], 0.82);
      }
      if (q === 0 && this.mode === 'playing') {
        this.audio.playContagionPop(gen, dx0);
      }
    }
  }

  private spreadContagionFromDead(isDemo: boolean): void {
    if (this.build.contagion <= 0) return;
    const e = this.enemies;
    const n = e.count;
    const spreadR =
      (58 + this.build.contagion * 11) *
      this.getSkillRadiusMult() *
      (this.overdriveActive ? 1.38 : 1.0);
    const spreadR2 = spreadR * spreadR;
    const spreadLimit = Math.min(4, 1 + Math.ceil(this.build.contagion * 0.6));
    const maxGen = 1 + Math.min(2, Math.floor(this.build.contagion * 0.5));
    const head = this.grid.head;
    const next = this.grid.next;
    const px = this.player.x;
    const py = this.player.y;
    const visibleRangeSq = 660 * 660;

    let spreadBudget = isDemo ? 10 : Math.min(28, 12 + this.build.contagion * 2);
    for (let i = 0; i < n && spreadBudget > 0; i++) {
      if (e.hp[i] > 0) continue;
      // Only enemies that actually carried FLAG_INFECTED propagate contagion on death!
      if ((e.flags[i] & FLAG_INFECTED) === 0) continue;
      const prevGen = e.infectedGen[i];
      if (prevGen >= maxGen) continue;

      const x0 = e.x[i];
      const y0 = e.y[i];
      // Keep contagion chains strictly inside visible tactical range so enemies never chain-die 3 screens off-screen!
      const pdx = x0 - px;
      const pdy = y0 - py;
      if (pdx * pdx + pdy * pdy > visibleRangeSq) continue;
      const minX = this.grid.cellX(x0 - spreadR);
      const maxX = this.grid.cellX(x0 + spreadR);
      const minY = this.grid.cellY(y0 - spreadR);
      const maxY = this.grid.cellY(y0 + spreadR);

      let infectedNow = 0;
      for (let gy = minY; gy <= maxY && infectedNow < spreadLimit; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minX; gx <= maxX && infectedNow < spreadLimit; gx++) {
          let j = head[row | gx];
          while (j !== -1 && infectedNow < spreadLimit) {
            if (e.hp[j] > 0 && (e.flags[j] & FLAG_INFECTED) === 0) {
              const dx = e.x[j] - x0;
              const dy = e.y[j] - y0;
              if (dx * dx + dy * dy <= spreadR2) {
                this.infectEnemy(j, prevGen + 1);
                this.vfx.onContagionSpread(x0, y0, e.x[j], e.y[j]);
                infectedNow++;
                spreadBudget--;
              }
            }
            j = next[j];
          }
        }
      }
    }
  }

  /**
   * Stage 8.5 (while SpatialHashGrid is STILL 100% valid!): trigger Cryo Shatter Core /
   * Frost 6-tier explosions & Blade 6-tier wave slashes from freshly killed enemies!
   */
  private triggerOnDeathSynergiesFromDead(): void {
    const frostApex = this.synergyBonuses.tiers.frost >= 3;
    const needCryo =
      this.relicAgg.frostKillShatterHpPct > 0 ||
      frostApex ||
      this.build.fusionCryoSingularity > 0;
    const needBladeWave = this.synergyBonuses.bladeKillWaveSlash;
    if (!needCryo && !needBladeWave) return;

    const e = this.enemies;
    const n = e.count;
    let bladeWavesSpawned = 0;
    let frostNovasSpawned = 0;
    const maxBladeWaves = this.synergyBonuses.tiers.blade >= 3 ? 4 : 2;

    for (let i = 0; i < n; i++) {
      if (e.hp[i] > 0) continue;
      if (needCryo) {
        const wasFrozenOrChilled =
          frostApex &&
          frostNovasSpawned < 4 &&
          (this.vfx.isEnemyFrozen(i, e.id[i]) || this.vfx.getEnemyChillIntensity(i, e.id[i]) > 0);
        this.vfx.onEnemyKilled(i, e.id[i], e.x[i], e.y[i], e.maxHp[i], this.vfxCtx);
        // Frost 6-tier Apex Awakening: chilled/frozen enemy deaths chain-shatter into 145px cryo novas!
        if (wasFrozenOrChilled) {
          frostNovasSpawned++;
          const fx = e.x[i];
          const fy = e.y[i];
          const novaR = 145;
          const shatterDmg = Math.max(this.getPrimaryDamage() * 1.4, e.maxHp[i] * 0.32);
          this.shockwaves.spawn(fx, fy, 10, novaR, 12, 0.3, 0.42, 0.94, 1.0, 0.96);
          this.vfx.starbursts.spawn(fx, fy, 86, i * 0.7, 0.26, 0.42, 0.94, 1.0);
          const minCx = this.grid.cellX(fx - novaR);
          const maxCx = this.grid.cellX(fx + novaR);
          const minCy = this.grid.cellY(fy - novaR);
          const maxCy = this.grid.cellY(fy + novaR);
          const head = this.grid.head;
          const next = this.grid.next;
          const r2 = novaR * novaR;
          for (let gy = minCy; gy <= maxCy; gy++) {
            const row = gy << GRID_SHIFT;
            for (let gx = minCx; gx <= maxCx; gx++) {
              let j = head[row | gx];
              while (j !== -1) {
                if (j !== i && e.hp[j] > 0) {
                  const dx = e.x[j] - fx;
                  const dy = e.y[j] - fy;
                  if (dx * dx + dy * dy <= r2) {
                    this.applyDamageToEnemy(j, shatterDmg, false, false, false, true, DMG_SRC_PRIMARY, true);
                    if (e.hp[j] > 0 && e.kind[j] !== ENEMY_CORE) {
                      this.vfx.applyFreeze(j, e.id[j], 1.1);
                    }
                  }
                }
                j = next[j];
              }
            }
          }
        }
      }
      if (needBladeWave && bladeWavesSpawned < maxBladeWaves) {
        const dx = e.x[i] - this.player.x;
        const dy = e.y[i] - this.player.y;
        if (dx * dx + dy * dy <= 280 * 280) {
          bladeWavesSpawned++;
          const ang = Math.atan2(dy, dx);
          this.vfx.crescents.spawn(
            e.x[i],
            e.y[i],
            ang,
            560,
            94,
            1.28,
            0.32,
            this.getPrimaryDamage() * 1.45,
            0.18,
            0.95,
            0.72,
            0,
          );
        }
      }
    }
  }

  /* ==================== Stage 10: Compact Dead Enemies ==================== */

  private sweepDeadEnemies(isDemo: boolean): void {
    const e = this.enemies;
    let killsThisFrame = 0;
    let bonusOverdrive = 0;
    let coreShattered = false;
    let coreX = 0;
    let coreY = 0;
    let blastApexTriggered = false;
    let blastApexX = 0;
    let blastApexY = 0;
    let particleBudget = 96;
    const isReaper = this.selectedHullId === 'reaperV';
    const reaperShieldGain = this.activeHullDef.stats.executeShieldGain;

    for (let i = e.count - 1; i >= 0; i--) {
      if (e.hp[i] > 0) continue;

      const x = e.x[i];
      const y = e.y[i];
      const kind = e.kind[i];
      const wasInfected = (e.flags[i] & FLAG_INFECTED) !== 0;
      const isElite = e.isElite[i] !== 0;
      const affix = e.eliteAffix[i];
      const escapedCrystal = e.hp[i] <= -900000;

      this.enemyTelegraphs.removeByOwner(e.id[i]);

      if (!escapedCrystal) {
        killsThisFrame++;
        if (!isDemo) {
          this.onEnemyKill?.(kind);
          // Reaper-V: close-range kills restore temp shield; during Overdrive every kill restores shield & extends duration (+0.05s, cap +5s)!
          if (isReaper) {
            const dxp = x - this.player.x;
            const dyp = y - this.player.y;
            if (this.overdriveActive) {
              this.grantTempShield(Math.max(3, reaperShieldGain));
              if (this.overdriveExtendUsed < 5.0) {
                const addSec = Math.min(0.05, 5.0 - this.overdriveExtendUsed);
                this.overdriveExtendUsed += addSec;
                this.overdriveTimer += addSec;
              }
              if (this.reaperKillSlashIcd <= 0) {
                this.reaperKillSlashIcd = 0.22;
                const ang = Math.atan2(y - this.player.y, x - this.player.x);
                this.vfx.crescents.spawn(x, y, ang, 460, 125, 1.5, 0.34, this.getPrimaryDamage() * 1.1, COL_REAPER_RED[0], COL_REAPER_RED[1], COL_REAPER_RED[2], 8);
              }
            } else if (dxp * dxp + dyp * dyp <= 240 * 240 && reaperShieldGain > 0) {
              this.grantTempShield(reaperShieldGain);
            }
            if (isElite || kind === ENEMY_CORE) {
              this.phaseShieldLayers = Math.min(Math.max(2, this.phaseShieldMax + 1), this.phaseShieldLayers + 1);
              this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
            }
          }
        }
      }

      // Elite Affix Death Rewards & Behaviors
      if (!escapedCrystal && !isDemo && isElite) {
        this.runElitesKilled += 1;
        this.advanceContractProgress('elite_kills', 1);
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.018);
        const bountyMult = affix === ELITE_AFFIX_BOUNTY ? 1.65 : 1.0;
        this.awardAetherDust(Math.round((6 + Math.floor(this.wave * 0.8)) * bountyMult), x, y);
        if (this.synergyBonuses.tiers.blast >= 3) {
          blastApexTriggered = true;
          blastApexX = x;
          blastApexY = y;
        }
        const xpOrbs = affix === ELITE_AFFIX_BOUNTY ? 5 : 3;
        for (let o = 0; o < xpOrbs; o++) {
          const oa = (o / xpOrbs) * TWO_PI + Math.random() * 0.4;
          this.pickups.spawn(x, y, Math.cos(oa) * 95, Math.sin(oa) * 95, 22, 1);
        }
        if (affix === ELITE_AFFIX_SPLITTER && this.splitQueueCount < MAX_SPLITS_PER_FRAME) {
          this.splitQueueX[this.splitQueueCount] = x;
          this.splitQueueY[this.splitQueueCount] = y;
          this.splitQueueCount++;
        }
        for (let d = 0; d < 8; d++) {
          const da = (d / 8) * TWO_PI + Math.random() * 0.4;
          this.particles.spawn(x, y, Math.cos(da) * 210, Math.sin(da) * 210, da, (Math.random() - 0.5) * 16, 7.6, 0.44, 1.0, 0.82, 0.34, 0.98, PARTICLE_DEBRIS);
        }
      }

      // Archetype on-death special behaviors (queued cleanly for Stage 11)
      if (!escapedCrystal) {
        if (kind === ENEMY_SPLITTER && this.splitQueueCount < MAX_SPLITS_PER_FRAME) {
          this.splitQueueX[this.splitQueueCount] = x;
          this.splitQueueY[this.splitQueueCount] = y;
          this.splitQueueCount++;
        } else if (kind === ENEMY_PULSE && this.pulseDeathCount < MAX_PULSE_DEATHS_PER_FRAME) {
          this.pulseDeathX[this.pulseDeathCount] = x;
          this.pulseDeathY[this.pulseDeathCount] = y;
          this.pulseDeathCount++;
        } else if (kind === ENEMY_SAW_CHARGER && this.sawDeathCount < 32) {
          this.sawDeathX[this.sawDeathCount] = x;
          this.sawDeathY[this.sawDeathCount] = y;
          this.sawDeathCount++;
        } else if (kind === ENEMY_GRAV_ANCHOR && this.gravDeathCount < 32) {
          this.gravDeathX[this.gravDeathCount] = x;
          this.gravDeathY[this.gravDeathCount] = y;
          this.gravDeathCount++;
          bonusOverdrive += 3.8;
          if (!isDemo) this.audio.playShieldCrack(x);
        } else if (kind === ENEMY_PRISM_MINELAYER && this.minelayerDeathCount < 32) {
          this.minelayerDeathX[this.minelayerDeathCount] = x;
          this.minelayerDeathY[this.minelayerDeathCount] = y;
          this.minelayerDeathId[this.minelayerDeathCount] = e.id[i];
          this.minelayerDeathCount++;
          bonusOverdrive += 2.6;
        } else if (kind === ENEMY_NOVA_BEACON) {
          bonusOverdrive += 3.4;
          if (!isDemo && this.treasureCrystalId > 0 && e.id[i] === this.treasureCrystalId) {
            this.treasureCrystalId = -1;
            this.treasureCrystalTimer = 0;
            const baseReward = this.activeAnomaly?.effects.crystalShardReward || 14;
            const xpBurstMult = this.activeAnomaly?.effects.crystalXpBurstMult || 1.6;
            const rewardShards = Math.round(baseReward * this.challengeMods.anomalyRewardMult);
            this.bonusRunShards += rewardShards;
            this.awardAetherDust(28 + this.wave * 4, x, y);
            for (let b = 0; b < 12; b++) {
              const ba = (b / 12) * TWO_PI + Math.random() * 0.3;
              this.pickups.spawn(x, y, Math.cos(ba) * 135, Math.sin(ba) * 135, Math.round(28 * xpBurstMult), 1);
            }
            this.vfx.starbursts.spawn(x, y, 140, 0, 0.44, 1.0, 0.86, 0.3);
            this.shockwaves.spawn(x, y, 16, 130, 12, 0.36, 1.0, 0.84, 0.3, 0.95);
            this.onTreasureCrystalBroken?.(rewardShards);
          } else if (!isDemo && e.actionState[i] > 0.2) {
            for (let b = 0; b < 3; b++) {
              const ba = (b / 3) * TWO_PI + Math.random() * 0.4;
              this.pickups.spawn(x, y, Math.cos(ba) * 95, Math.sin(ba) * 95, 24, 1);
            }
            if (Math.random() < 0.28) this.awardAetherDust(3 + (this.wave >= 6 ? 1 : 0), x, y);
            this.vfx.starbursts.spawn(x, y, 88, 0, 0.34, 1.0, 0.92, 0.34);
            this.shockwaves.spawn(x, y, 12, 130, 10, 0.28, 1.0, 0.88, 0.32, 0.94);
          }
        } else if (kind === ENEMY_HEAVY || kind === ENEMY_AEGIS_PENTAGON || kind === ENEMY_OCTO_HIVE) {
          bonusOverdrive += kind === ENEMY_OCTO_HIVE ? 4.2 : 3.2;
          if (!isDemo) {
            this.audio.playShieldCrack(x);
            if (Math.random() < 0.08) this.awardAetherDust(3 + (this.wave >= 6 ? 1 : 0), x, y);
          }
          const hb = ENEMY_BEHAVIOR_CONFIG.hexBastion;
          const hCol =
            kind === ENEMY_AEGIS_PENTAGON
              ? COL_AEGIS_CYAN
              : kind === ENEMY_OCTO_HIVE
                ? COL_HIVE_GREEN
                : this.theme.enemyHeavy;
          this.shockwaves.spawn(x, y, 16, hb.shatterShockwaveRadius, 12, 0.34, hCol[0], hCol[1], hCol[2], 0.92);
          this.onDistortion?.(x, y, hb.shatterShockwaveRadius * 1.1, 0.036);
          this.onChroma?.(0.0055);
        }
      }

      if (particleBudget > 0 && !escapedCrystal) {
        const shards =
          kind === ENEMY_CORE
            ? 48
            : kind === ENEMY_HEAVY
              ? 12
              : kind === ENEMY_SPLITTER || kind === ENEMY_PULSE || kind === ENEMY_SNIPER
                ? 8
                : wasInfected
                  ? 5
                  : 3;
        const col =
          kind === ENEMY_CORE
            ? this.theme.coreInner
            : wasInfected
              ? this.theme.enemyInfected
              : kind === ENEMY_HEAVY
                ? this.theme.enemyHeavy
                : kind === ENEMY_SNIPER
                  ? COL_SNIPER_VIOLET
                  : kind === ENEMY_SPLITTER
                    ? this.theme.enemySplitter
                    : kind === ENEMY_PULSE
                      ? this.theme.enemyPulse
                      : e.colorMix[i] > 0.5
                        ? this.theme.enemySecondary
                        : this.theme.enemyPrimary;
        for (let s = 0; s < shards && particleBudget > 0; s++) {
          particleBudget--;
          const a = Math.random() * TWO_PI;
          const spd = (kind === ENEMY_CORE ? 320 : 165) + Math.random() * 310;
          this.particles.spawn(
            x,
            y,
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            a,
            (Math.random() - 0.5) * 10,
            kind === ENEMY_CORE ? 11.5 : 5.4 + Math.random() * 3.8,
            kind === ENEMY_CORE ? 0.62 : 0.3 + Math.random() * 0.18,
            col[0],
            col[1],
            col[2],
            0.98,
            s % 3 === 0 ? PARTICLE_SHARD : PARTICLE_SPARK,
          );
        }
      }

      if (!isDemo && !escapedCrystal) {
        if (kind === ENEMY_CORE) {
          coreShattered = true;
          coreX = x;
          coreY = y;
        } else if (kind === ENEMY_HEAVY || kind === ENEMY_OCTO_HIVE || kind === ENEMY_AEGIS_PENTAGON || kind === ENEMY_GRAV_ANCHOR) {
          const a = Math.random() * TWO_PI;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, kind === ENEMY_OCTO_HIVE || kind === ENEMY_GRAV_ANCHOR ? 28 : 22, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.6 ? 0.32 : 0.16;
          if (this.canDropMedkit(healChance)) {
            const ha = a + Math.PI * 0.75;
            this.pickups.spawn(x, y, Math.cos(ha) * 70, Math.sin(ha) * 70, 10, 2);
          }
        } else if (
          kind === ENEMY_PULSE ||
          kind === ENEMY_SPIRAL_CROSS ||
          kind === ENEMY_SAW_CHARGER ||
          kind === ENEMY_PRISM_MINELAYER ||
          kind === ENEMY_PHASE_BLINKER ||
          kind === ENEMY_NOVA_BEACON
        ) {
          const a = Math.random() * TWO_PI;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, 16, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.6 ? 0.18 : 0.08;
          if (this.canDropMedkit(healChance)) {
            const ha = a + Math.PI * 0.75;
            this.pickups.spawn(x, y, Math.cos(ha) * 65, Math.sin(ha) * 65, 8, 2);
          }
        } else if (kind === ENEMY_SPLITTER) {
          const a = Math.random() * TWO_PI;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, 14, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.6 ? 0.18 : 0.08;
          if (this.canDropMedkit(healChance)) {
            const ha = a + Math.PI * 0.75;
            this.pickups.spawn(x, y, Math.cos(ha) * 65, Math.sin(ha) * 65, 8, 2);
          }
        } else if (kind === ENEMY_MITE) {
          if (Math.random() < 0.16) {
            const a = Math.random() * TWO_PI;
            this.pickups.spawn(x, y, Math.cos(a) * 45, Math.sin(a) * 45, 2.5, 0);
          }
        } else {
          const dropChance = e.count > 2200 ? 0.11 : e.count > 900 ? 0.16 : 0.21;
          if (Math.random() < dropChance) {
            const a = Math.random() * TWO_PI;
            const spd = 40 + Math.random() * 65;
            this.pickups.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 3.8, 0);
          }
        }
      }

      const lastIdx = e.count - 1;
      if (this.activeCoreIndex === i) {
        this.activeCoreIndex = -1;
      } else if (this.activeCoreIndex === lastIdx) {
        this.activeCoreIndex = i;
      }

      e.swapRemove(i);
    }

    if (killsThisFrame > 0) {
      this.kills += killsThisFrame;
      if (!isDemo && this.activeBossDef === null) {
        this.waveKills += killsThisFrame;
      }
      const chainGain = killsThisFrame * (this.overdriveActive ? 2 : 1);
      this.chainCount += chainGain;
      if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
      this.chainTimer = this.chainMaxTimer;

      // Check Chain Milestones (50 / 150 / 300 / 600) & Timed Contracts
      if (!isDemo) {
        this.advanceContractProgress('no_hit_kills', killsThisFrame);
        this.advanceContractProgress('combo_reach', 0, this.chainCount);
        for (let m = 0; m < CHAIN_MILESTONES.length; m++) {
          const ms = CHAIN_MILESTONES[m];
          if (this.chainCount >= ms && this.highestChainMilestone < ms) {
            this.highestChainMilestone = ms;
            this.chainMilestoneBoostTimer = 2.0;
            this.shockwaves.spawn(this.player.x, this.player.y, 16, 180, 12, 0.3, 1.0, 0.84, 0.32, 0.9);
            this.onBanner?.(`∞ ${ms} 连锁达成`, '弦音共振 · 移速与射速短时飙升！', 'default');
          }
        }

        // Lightning Synergy 6-tier Apex Awakening: high-combo rapid Skybolt barrage (every 10 chain, double bolts at 100+ chain!)
        if (this.synergyBonuses.chain15Skybolt && this.enemies.count > 0) {
          this.chainSkyboltAccum += chainGain;
          const threshold = this.synergyBonuses.tiers.lightning >= 3 ? 10 : 15;
          if (this.chainSkyboltAccum >= threshold) {
            this.chainSkyboltAccum %= threshold;
            const bolts = this.synergyBonuses.tiers.lightning >= 3 && this.chainCount >= 100 ? 2 : 1;
            const skyDmg = (72 + this.level * 12) * this.getGlobalDamageMult();
            for (let sb = 0; sb < bolts; sb++) {
              const tIdx = this.findNearestLiveEnemyLinear(
                this.player.x + (sb === 1 ? (Math.random() - 0.5) * 260 : 0),
                this.player.y + (sb === 1 ? (Math.random() - 0.5) * 260 : 0),
                620,
              );
              if (tIdx >= 0 && this.enemies.hp[tIdx] > 0) {
                const tx = this.enemies.x[tIdx];
                const ty = this.enemies.y[tIdx];
                this.vfx.triggerSkybolt(tx, ty, skyDmg, this.vfxCtx);
                this.vfx.starbursts.spawn(tx, ty, 98, sb * 0.8, 0.28, 0.24, 0.9, 1.0);
                this.shockwaves.spawn(tx, ty, 12, 130, 12, 0.28, 0.34, 0.86, 1.0, 0.94);
                this.infectEnemy(tIdx, 0);
              }
            }
          }
        }

        // Blast Synergy 6-tier Apex Awakening: Elite kills or every 8 kills detonate a 240px Solar Collapse Nova!
        if (this.synergyBonuses.tiers.blast >= 3) {
          this.blastApexKillAccum += killsThisFrame;
          if (blastApexTriggered || this.blastApexKillAccum >= 8) {
            this.blastApexKillAccum = 0;
            const nx = blastApexTriggered ? blastApexX : this.player.x + Math.cos(this.player.angle) * 180;
            const ny = blastApexTriggered ? blastApexY : this.player.y + Math.sin(this.player.angle) * 180;
            this.enemyBullets.clearRadius(nx, ny, 200);
            this.carveLinearRadius(
              nx,
              ny,
              240,
              (this.getPrimaryDamage() * 2.4 + 45 + this.level * 6) * this.getChainDamageBonus(),
              560,
              true,
            );
            this.shockwaves.spawn(nx, ny, 16, 240, 18, 0.38, 1.0, 0.56, 0.16, 0.96);
            this.shockwaves.spawn(nx, ny, 10, 175, 12, 0.3, 1.0, 0.86, 0.28, 0.94);
            this.vfx.starbursts.spawn(nx, ny, 128, this.simTime, 0.32, 1.0, 0.54, 0.18);
          }
        }

        if (this.build.vampCore > 0 && !this.curseAgg.disableHealPacks) {
          this.vampKillAccum += killsThisFrame;
          if (this.vampKillAccum >= 20 && this.vampHealCooldown <= 0) {
            this.vampKillAccum -= 20;
            this.vampHealCooldown = 0.5;
            this.healPlayer(4 + this.build.vampCore * 1.5, false);
          }
        }

        this.audio.playChainPop(this.chainCount, this.player.x, killsThisFrame);
        if (!this.overdriveActive && this.overdriveCooldownTimer <= 0) {
          const anomalyOdMult = this.activeAnomaly ? this.activeAnomaly.effects.overdriveChargeMult : 1.0;
          const cappedKills = Math.min(killsThisFrame, 10);
          const chargeRate =
            (0.28 + this.build.chainAmp * 0.05) *
            (1 + this.build.overdrive * 0.18) *
            (1 + this.build.infOverdrive * 0.15) *
            anomalyOdMult;
          this.overdriveCharge = Math.min(
            100,
            this.overdriveCharge + cappedKills * chargeRate + Math.min(bonusOverdrive, 6),
          );
        }
      }
    }

    if (coreShattered && !isDemo) {
      this.handleCoreShattered(coreX, coreY);
    }
  }

  private canDropMedkit(baseChance: number): boolean {
    if (this.curseAgg.disableHealPacks) return false;
    const groundCount = this.pickups.countMedkits();
    if (groundCount >= 6) return false;
    const hpRatio = this.player.hp / Math.max(1, this.player.maxHp);
    if (hpRatio >= 0.92) {
      if (groundCount >= 3) return false;
      return Math.random() < baseChance * 0.2;
    }
    if (hpRatio < 0.6) {
      return Math.random() < baseChance;
    }
    if (groundCount >= 5) return false;
    return Math.random() < baseChance * 0.65;
  }

  private findNearestLiveEnemyLinear(px: number, py: number, maxDist: number): number {
    const e = this.enemies;
    const maxSq = maxDist * maxDist;
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < e.count; i++) {
      if (e.hp[i] <= 0) continue;
      const dx = e.x[i] - px;
      const dy = e.y[i] - py;
      const d2 = dx * dx + dy * dy;
      if (d2 > maxSq) continue;
      const priority = e.kind[i] === ENEMY_CORE ? 0.3 : e.isElite[i] !== 0 ? 0.5 : 1.0;
      const score = d2 * priority;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private flushPostCompactionQueues(isDemo: boolean): void {
    const waveCfg = this.getCachedWaveConfig(isDemo ? 7 : this.wave);

    if (this.pulseDeathCount > 0) {
      const pCol = this.theme.enemyPulse;
      const pvCfg = ENEMY_BEHAVIOR_CONFIG.pulseVortex;
      const pulseDmg =
        calcPulseFriendlyBlastDamage(this.wave) * this.getGlobalDamageMult() * this.getChainDamageBonus();
      for (let p = 0; p < this.pulseDeathCount; p++) {
        const px = this.pulseDeathX[p];
        const py = this.pulseDeathY[p];
        this.shockwaves.spawn(px, py, 14, pvCfg.deathBlastRadius, 14, 0.38, pCol[0], pCol[1], pCol[2], 0.96);
        this.carveLinearRadius(px, py, pvCfg.deathBlastRadius, pulseDmg, pvCfg.deathBlastKnockback, pvCfg.deathChainTrigger);
        this.onDistortion?.(px, py, pvCfg.deathBlastRadius * 1.2, 0.048);
        if (p === 0) this.onChroma?.(0.007);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TWO_PI + Math.random() * 0.3;
          const spd = 240 + Math.random() * 260;
          this.particles.spawn(px, py, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.5, 0.3, pCol[0], pCol[1], pCol[2], 0.98, PARTICLE_SPARK);
        }
      }
      this.pulseDeathCount = 0;
    }

    if (this.splitQueueCount > 0) {
      const smCfg = ENEMY_BEHAVIOR_CONFIG.splitterMatrix;
      for (let s = 0; s < this.splitQueueCount; s++) {
        const sx = this.splitQueueX[s];
        const sy = this.splitQueueY[s];
        const mites = smCfg.miteCountMin + (s & 1);
        for (let m = 0; m < mites; m++) {
          const ma = (m / mites) * TWO_PI + Math.random() * 0.45;
          const burst = smCfg.miteBurstSpeedMin + Math.random() * (smCfg.miteBurstSpeedMax - smCfg.miteBurstSpeedMin);
          this.enemies.spawn(
            sx + Math.cos(ma) * 14,
            sy + Math.sin(ma) * 14,
            Math.cos(ma) * burst,
            Math.sin(ma) * burst,
            13.4 + Math.random() * 2.2,
            Math.max(6, waveCfg.enemyHp * smCfg.miteHpRatio),
            waveCfg.enemySpeed * smCfg.miteSpeedMult,
            ENEMY_MITE,
            Math.random(),
            ma,
            (Math.random() - 0.5) * 7.0,
          );
          const sp = this.theme.enemySplitter;
          this.particles.spawn(sx, sy, Math.cos(ma) * (burst * 1.15), Math.sin(ma) * (burst * 1.15), ma, 0, 5.0, 0.26, sp[0], sp[1], sp[2], 0.96, PARTICLE_SPARK);
        }
      }
      this.splitQueueCount = 0;
    }

    if (this.hatchQueueCount > 0) {
      for (let h = 0; h < this.hatchQueueCount; h++) {
        const hx = this.hatchQueueX[h];
        const hy = this.hatchQueueY[h];
        const brood = 2 + (h & 1);
        for (let m = 0; m < brood; m++) {
          const a = (m / brood) * TWO_PI + Math.random() * 0.6;
          this.enemies.spawn(hx + Math.cos(a) * 20, hy + Math.sin(a) * 20, Math.cos(a) * 240, Math.sin(a) * 240, 14.2, Math.max(7, waveCfg.enemyHp * 0.42), waveCfg.enemySpeed * 1.52, ENEMY_MITE, Math.random(), a, (Math.random() - 0.5) * 6);
        }
        this.shockwaves.spawn(hx, hy, 12, 68, 7, 0.24, 0.36, 0.96, 0.72, 0.78);
      }
      this.hatchQueueCount = 0;
    }

    if (this.riftSpawnCount > 0) {
      for (let r = 0; r < this.riftSpawnCount; r++) {
        const rx = this.riftSpawnX[r];
        const ry = this.riftSpawnY[r];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TWO_PI + Math.random() * 0.5;
          this.enemies.spawn(rx + Math.cos(a) * 24, ry + Math.sin(a) * 24, Math.cos(a) * 210, Math.sin(a) * 210, 21, waveCfg.enemyHp * 0.9, waveCfg.enemySpeed * 1.32, ENEMY_FAST, Math.random(), a, 0);
        }
      }
      this.riftSpawnCount = 0;
    }

    if (this.sawDeathCount > 0) {
      for (let s = 0; s < this.sawDeathCount; s++) {
        const sx = this.sawDeathX[s];
        const sy = this.sawDeathY[s];
        this.shockwaves.spawn(sx, sy, 10, 118, 12, 0.3, 1.0, 0.34, 0.28, 0.94);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TWO_PI;
          this.particles.spawn(sx, sy, Math.cos(a) * 260, Math.sin(a) * 260, a, 8, 5.2, 0.26, 1.0, 0.42, 0.22, 0.96, PARTICLE_SPARK);
        }
        if (!isDemo && this.player.invulnTimer <= 0) {
          const dx = this.player.x - sx;
          const dy = this.player.y - sy;
          if (dx * dx + dy * dy <= 102 * 102) {
            this.damagePlayer(10);
          }
        }
      }
      this.sawDeathCount = 0;
    }

    if (this.gravDeathCount > 0) {
      const blastDmg = (34 + this.wave * 4) * this.getGlobalDamageMult() * this.getChainDamageBonus();
      for (let g = 0; g < this.gravDeathCount; g++) {
        const gx = this.gravDeathX[g];
        const gy = this.gravDeathY[g];
        this.shockwaves.spawn(gx, gy, 18, 235, 16, 0.42, 1.0, 0.67, 0.2, 0.96);
        this.vfx.spawnPhotonWave(gx, gy, 235, 0.6, 1.0, 0.67, 0.2, 3.0);
        this.emitSpaceRipple(gx, gy, 235, 0.88, 0.12, false);
        this.carveLinearRadius(gx, gy, 235, blastDmg, 580, false);
      }
      this.gravDeathCount = 0;
    }

    if (this.minelayerDeathCount > 0) {
      const mines = this.prismMines;
      for (let m = 0; m < this.minelayerDeathCount; m++) {
        const mx = this.minelayerDeathX[m];
        const my = this.minelayerDeathY[m];
        const mid = this.minelayerDeathId[m];
        let popped = 0;
        for (let k = mines.count - 1; k >= 0; k--) {
          const dx = mines.x[k] - mx;
          const dy = mines.y[k] - my;
          if (mines.ownerId[k] === mid || dx * dx + dy * dy <= 280 * 280) {
            this.shockwaves.spawn(mines.x[k], mines.y[k], 8, 72, 8, 0.24, 0.36, 0.91, 1.0, 0.88);
            this.vfx.starbursts.spawn(mines.x[k], mines.y[k], 52, 0, 0.24, 0.36, 0.91, 1.0);
            mines.swapRemove(k);
            popped++;
          }
        }
        const disarmR = popped > 0 ? 280 : 130;
        this.shockwaves.spawn(mx, my, 12, disarmR, 12, 0.32, 0.36, 0.91, 1.0, 0.92);
        if (popped > 0) {
          this.emitSpaceRipple(mx, my, disarmR, 0.78, 0.52, false);
        }
      }
      this.minelayerDeathCount = 0;
    }

    if (this.pendingBossAttack && this.activeBossDef) {
      this.pendingBossAttack = false;
      this.spawnBossAttackFormation(
        this.activeBossDef,
        this.pendingBossAttackX,
        this.pendingBossAttackY,
        waveCfg,
      );
    }

    if (this.pendingBossVolley && this.activeBossDef) {
      this.pendingBossVolley = false;
      this.fireBossVolley(
        this.activeBossDef,
        this.pendingBossVolleyX,
        this.pendingBossVolleyY,
        this.pendingBossVolleyId,
      );
    }
  }

  /* ==================== Boss Death Slow-Mo Multi-Stage Detonation ==================== */

  private handleCoreShattered(cx: number, cy: number): void {
    const defeatedBoss = this.activeBossDef;
    this.activeBossDef = null;
    this.bossStaggerTimer = 0;
    this.bossShieldSegments = 0;
    this.bossShieldPerSegment = 0;
    this.bossSerpentCount = 0;
    this.bossesDefeated += 1;
    this.coresDestroyed += 1;
    this.waveClearMagnetTimer = Math.max(this.waveClearMagnetTimer, 2.2);

    if (!this.runTookDamageThisBoss) {
      this.runBossNoHitStreak += 1;
    }
    if (this.reviveUsedThisBoss) {
      this.reviveBossComebackCount += 1;
    }
    this.runTookDamageThisBoss = false;
    this.reviveUsedThisBoss = false;

    // 0.55s Boss Death Slow-Mo + 1.0s multi-stage chain detonation!
    this.bossSlowMoTimer = 0.55;
    this.bossDeathTimer = 1.0;
    this.bossDeathX = cx;
    this.bossDeathY = cy;
    this.bossDeathPopTimer = 0.14;
    this.bossDeathPendingResolve = true;

    this.addTrauma(0.85);
    this.audio.playCoreShatter(cx);
    this.enemyBullets.clearRadius(cx, cy, 2600);
    this.enemyTelegraphs.clear();
    this.emitSpaceRipple(cx, cy, 420, 1.3, 0.12, true);
    this.onChroma?.(0.016);

    if (defeatedBoss) {
      const shardMult = this.challengeMods.bossShardDropMult * this.curseAgg.bossShardMult;
      if (shardMult > 1) {
        this.bonusRunShards += Math.round(defeatedBoss.shardReward * (shardMult - 1));
      }
      this.awardAetherDust(65 + this.wave * 8, cx, cy);
      this.onBossKill?.(defeatedBoss.id);
    }

    const c1 = defeatedBoss ? defeatedBoss.accentRgba : this.theme.coreOuter;
    const c2 = this.theme.coreInner;
    this.shockwaves.spawn(cx, cy, 30, 380, 28, 0.56, c1[0], c1[1], c1[2], 1.0);
    this.shockwaves.spawn(cx, cy, 14, 260, 18, 0.42, c2[0], c2[1], c2[2], 1.0);
    this.vfx.spawnPhotonWave(cx, cy, 380, 0.85, c1[0], c1[1], c1[2], 4.0);
    this.vfx.starbursts.spawn(cx, cy, 185, 0, 0.52, c1[0], c1[1], c1[2]);
    this.vfx.starbursts.spawn(cx, cy, 130, Math.PI * 0.25, 0.42, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2]);

    // 40 spinning armor plate debris shards bursting outward from the shattered Boss!
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TWO_PI + (Math.random() - 0.5) * 0.18;
      const spd = 210 + Math.random() * 380;
      const alt = (k & 1) === 0;
      this.particles.spawn(
        cx,
        cy,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        a,
        (Math.random() - 0.5) * 18,
        9.0 + Math.random() * 5.0,
        0.72 + Math.random() * 0.36,
        alt ? c1[0] : c2[0],
        alt ? c1[1] : c2[1],
        alt ? c1[2] : c2[2],
        1.0,
        PARTICLE_DEBRIS,
      );
    }

    this.carveLinearRadius(cx, cy, 380, (120 + this.wave * 18) * this.getGlobalDamageMult(), 680, true);

    const bossTotalXp = Math.max(512, Math.round(this.xpToNext * 0.65));
    const bossOrbXp = Math.max(32, Math.ceil(bossTotalXp / 16));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TWO_PI + Math.random() * 0.2;
      const spd = 120 + Math.random() * 155;
      this.pickups.spawn(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd, bossOrbXp, 1);
    }
    if (!this.curseAgg.disableHealPacks) {
      this.pickups.spawn(cx - 24, cy, -65, -30, 28, 2);
      this.pickups.spawn(cx + 24, cy, 65, 30, 28, 2);
    }
  }

  private resolvePostBossVictoryOrRewards(): void {
    if (this.activeMode === 'sandbox') {
      this.awardAetherDust(120, this.player.x, this.player.y);
      this.mode = 'playing';
      this.setMusicStateSafe('combat');
      this.setMusicMuffledSafe(false);
      this.onBanner?.('⊞ 演武首领已击破', '随时可从控制台继续召唤下一位巨核首领', 'fusion');
      return;
    }

    const modeRules = this.getActiveModeDef().rules;
    if (!this.endless && modeRules.victoryWave !== null && this.wave >= modeRules.victoryWave) {
      this.mode = 'victory';
      this.setMusicStateSafe('title');
      this.setMusicMuffledSafe(false);
      this.onRunEnded?.(true);
      return;
    }

    if (!this.curseAgg.disableHealPacks) {
      this.healPlayer(18, false);
    }
    this.grantActiveRouteClearRewards();
    this.pendingPostBossRelicPicks += 1 + this.curseAgg.bossExtraRelicDrops;
    this.pendingPostBossShop =
      modeRules.shopEveryNWaves > 0 && this.wave % modeRules.shopEveryNWaves === 0;
    this.pendingRoutePickAfterIntermission = false;
    this.pendingWaveAdvancePending = true;
    this.beginNextPostWaveStep();
  }

  private carveLinearRadius(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    knockback: number,
    infect: boolean,
  ): void {
    const e = this.enemies;
    const r2 = radius * radius;
    for (let i = 0; i < e.count; i++) {
      if (e.hp[i] <= 0) continue;
      const dx = e.x[i] - cx;
      const dy = e.y[i] - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) {
        e.hp[i] -= e.kind[i] === ENEMY_CORE ? damage * 0.9 : damage;
        e.hitFlash[i] = 1.0;
        if (knockback > 0 && e.kind[i] !== ENEMY_CORE && d2 > 0.1) {
          const invD = 1 / Math.sqrt(d2);
          e.vx[i] += dx * invD * knockback;
          e.vy[i] += dy * invD * knockback;
        }
        if (infect && (e.flags[i] & FLAG_INFECTED) === 0) {
          this.infectEnemy(i, 1);
        }
      }
    }
  }

  /* ==================== Enemy Movement & AI ==================== */

  private updateEnemiesMovement(dt: number, isDemo: boolean): void {
    const e = this.enemies;
    const n = e.count;
    const ex = e.x;
    const ey = e.y;
    const evx = e.vx;
    const evy = e.vy;
    const eang = e.angle;
    const eav = e.angVel;
    const esize = e.size;
    const espd = e.speed;
    const ekind = e.kind;
    const ehp = e.hp;
    const eflash = e.hitFlash;
    const head = this.grid.head;
    const next = this.grid.next;
    const cellOf = this.grid.cellOf;

    const px = this.player.x;
    const py = this.player.y;
    const anomalySpeedMult = this.activeAnomaly ? this.activeAnomaly.effects.enemyFrenzySpeedMult : 1.0;
    const curseSpeedMult = 1 + this.curseAgg.enemySpeedBonus;
    const surgeSpeedMult = (this.overdriveActive ? 1.24 : 1.0) * anomalySpeedMult * curseSpeedMult;
    const swirlDir = Math.sin(this.simTime * 0.25) >= 0 ? 1 : -1;
    const damp = Math.max(0, 1 - dt * 5.2);
    const steerBlend = Math.min(1, dt * 4.8);
    const maxArenaSq = (ARENA_RADIUS - 14) * (ARENA_RADIUS - 14);
    const maxArena = ARENA_RADIUS - 14;

    this.enemyTethers.clear();

    let tookDamage = 0;
    let bossBounceX = 0;
    let bossBounceY = 0;
    let hitBoss = false;

    for (let i = 0; i < n; i++) {
      if (ehp[i] <= 0) continue;

      if (eflash[i] > 0) {
        const nf = eflash[i] - dt * 6;
        eflash[i] = nf > 0 ? nf : 0;
      }

      if (e.aegisTimer[i] > 0) {
        const nt = e.aegisTimer[i] - dt;
        e.aegisTimer[i] = nt > 0 ? nt : 0;
        if (nt > 0) e.flags[i] |= FLAG_AEGIS_SHIELDED;
        else e.flags[i] &= ~FLAG_AEGIS_SHIELDED;
      } else {
        e.flags[i] &= ~FLAG_AEGIS_SHIELDED;
      }

      const x = ex[i];
      const y = ey[i];
      const dx = px - x;
      const dy = py - y;
      const d2 = dx * dx + dy * dy;
      const invD = d2 > 1 ? 1 / Math.sqrt(d2) : 0;
      const nx = dx * invD;
      const ny = dy * invD;

      const kind = ekind[i];
      const isFrozen = kind !== ENEMY_CORE && this.vfx.isEnemyFrozen(i, e.id[i]);
      const chillAmt = this.vfx.getEnemyChillIntensity(i, e.id[i]);
      const chillFactor = isFrozen
        ? 0.08
        : chillAmt > 0
          ? Math.max(0.32, 1 - chillAmt * (kind === ENEMY_CORE ? 0.22 : 0.52))
          : 1.0;
      const bossStaggerMoveScale = kind === ENEMY_CORE && this.bossStaggerTimer > 0 ? 0.35 : 1.0;
      const targetSpd = espd[i] * surgeSpeedMult * chillFactor * this.challengeMods.tempoMult * bossStaggerMoveScale;

      const swirl =
        kind === ENEMY_CORE || kind === ENEMY_HEAVY
          ? 0.06
          : kind === ENEMY_FAST
            ? 0.34 * swirlDir
            : 0.22 * swirlDir;
      let desVx = (nx - ny * swirl) * targetSpd;
      let desVy = (ny + nx * swirl) * targetSpd;

      if (isFrozen) {
        // Hard-frozen enemies drop to 8% speed and pause all attack / charge timers!
      } else if (kind === ENEMY_FAST) {
        const dsCfg = ENEMY_BEHAVIOR_CONFIG.dartStriker;
        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.25;
          desVy *= 0.25;
          eflash[i] = Math.max(eflash[i], 0.58);
          const lockAng = eang[i];
          this.enemyTelegraphs.updateByOwner(
            e.id[i],
            x,
            y,
            x + Math.cos(lockAng) * dsCfg.telegraphLength,
            y + Math.sin(lockAng) * dsCfg.telegraphLength,
          );
          const nextAct = act + dt;
          if (nextAct >= 0) {
            this.enemyTelegraphs.removeByOwner(e.id[i]);
            e.actionState[i] = dsCfg.lungeDuration;
            evx[i] = Math.cos(lockAng) * targetSpd * dsCfg.lungeSpeedMult;
            evy[i] = Math.sin(lockAng) * targetSpd * dsCfg.lungeSpeedMult;
          } else {
            e.actionState[i] = nextAct;
          }
        } else if (act > 0) {
          e.actionState[i] = Math.max(0, act - dt);
          desVx = Math.cos(eang[i]) * targetSpd * dsCfg.lungeSpeedMult;
          desVy = Math.sin(eang[i]) * targetSpd * dsCfg.lungeSpeedMult;
          if (this.particles.count < 14500 && Math.random() < 0.65) {
            const backA = eang[i] + Math.PI + (Math.random() - 0.5) * 0.45;
            this.particles.spawn(x, y, Math.cos(backA) * 190, Math.sin(backA) * 190, backA, 0, 4.6, 0.2, 1.0, 0.24, 0.52, 0.92, PARTICLE_SPARK);
          }
        } else {
          e.corePulseTimer[i] -= dt;
          const minD2 = dsCfg.triggerMinDist * dsCfg.triggerMinDist;
          const maxD2 = dsCfg.triggerMaxDist * dsCfg.triggerMaxDist;
          if (e.corePulseTimer[i] <= 0 && d2 < maxD2 && d2 > minD2) {
            e.corePulseTimer[i] = dsCfg.cooldownMin + Math.random() * (dsCfg.cooldownMax - dsCfg.cooldownMin);
            e.actionState[i] = -dsCfg.telegraphDuration;
            const lockAng = Math.atan2(dy, dx);
            eang[i] = lockAng;
            this.enemyTelegraphs.spawn(x, y, x + Math.cos(lockAng) * dsCfg.telegraphLength, y + Math.sin(lockAng) * dsCfg.telegraphLength, dsCfg.telegraphDuration, TELEGRAPH_DART_DASH, 5.2, e.id[i]);
          }
        }
      } else if (kind === ENEMY_SNIPER) {
        const snCfg = ENEMY_BEHAVIOR_CONFIG.prismSniper;
        const strafeSign = (e.id[i] & 1) === 0 ? 1 : -1;
        const orbitAng = computeSniperOrbitAngle(x, y, px, py, strafeSign);
        desVx = Math.cos(orbitAng) * targetSpd * snCfg.strafeSpeedFactor;
        desVy = Math.sin(orbitAng) * targetSpd * snCfg.strafeSpeedFactor;

        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.35;
          desVy *= 0.35;
          eflash[i] = Math.max(eflash[i], 0.45);
          if (act < -0.25) eang[i] = Math.atan2(dy, dx);
          const aimA = eang[i];
          this.enemyTelegraphs.updateByOwner(e.id[i], x, y, x + Math.cos(aimA) * snCfg.telegraphLength, y + Math.sin(aimA) * snCfg.telegraphLength);
          const nextAct = act + dt;
          if (nextAct >= 0) {
            e.actionState[i] = 0;
            this.enemyTelegraphs.removeByOwner(e.id[i]);
            const sniperPol =
              e.polarity[i] !== POLARITY_NONE
                ? e.polarity[i]
                : (this.activeRouteEffects?.polarityDensityMult ?? 1) > 1
                  ? ((e.id[i] & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL)
                  : POLARITY_NONE;
            this.enemyBullets.spawn(
              x + Math.cos(aimA) * 18,
              y + Math.sin(aimA) * 18,
              Math.cos(aimA) * snCfg.bulletSpeed,
              Math.sin(aimA) * snCfg.bulletSpeed,
              snCfg.bulletRadius,
              calcSniperBoltDamage(this.wave),
              snCfg.bulletLife,
              ENEMY_BULLET_SNIPER,
              sniperPol,
            );
            for (let k = 0; k < 4; k++) {
              const sa = aimA + (Math.random() - 0.5) * 0.7;
              this.particles.spawn(x, y, Math.cos(sa) * 240, Math.sin(sa) * 240, sa, 0, 4.4, 0.2, 1.0, 0.68, 0.18, 0.96, PARTICLE_SPARK);
            }
          } else {
            e.actionState[i] = nextAct;
          }
        } else {
          eang[i] = Math.atan2(dy, dx);
          e.corePulseTimer[i] -= dt;
          const onScreen = Math.abs(x - this.camX) < this.viewHalfW + 80 && Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (e.corePulseTimer[i] <= 0 && onScreen && d2 < 640 * 640 && d2 > 140 * 140) {
            e.corePulseTimer[i] = snCfg.cooldownMin + Math.random() * (snCfg.cooldownMax - snCfg.cooldownMin);
            e.actionState[i] = -snCfg.telegraphDuration;
            const aimA = Math.atan2(dy, dx);
            eang[i] = aimA;
            this.enemyTelegraphs.spawn(x, y, x + Math.cos(aimA) * snCfg.telegraphLength, y + Math.sin(aimA) * snCfg.telegraphLength, snCfg.telegraphDuration, TELEGRAPH_SNIPER_AIM, 3.8, e.id[i]);
          }
        }
      } else if (kind === ENEMY_STEALTH_KITE) {
        e.corePulseTimer[i] -= dt;
        const distSqTrigger = 340 * 340;
        if (e.corePulseTimer[i] < 0) {
          e.actionState[i] = 1.0;
          desVx = Math.cos(eang[i]) * targetSpd * 2.55;
          desVy = Math.sin(eang[i]) * targetSpd * 2.55;
          if (e.corePulseTimer[i] <= -0.36) e.corePulseTimer[i] = 2.0 + Math.random() * 1.1;
        } else if (d2 < distSqTrigger && e.corePulseTimer[i] < 0.35) {
          e.actionState[i] = Math.min(1.0, e.actionState[i] + dt * 4.0);
          eang[i] = Math.atan2(dy, dx);
          eflash[i] = Math.max(eflash[i], 0.45);
          if (e.corePulseTimer[i] <= 0.04) e.corePulseTimer[i] = -0.001;
        } else {
          e.actionState[i] = Math.max(0.24, e.actionState[i] - dt * 1.8);
          eang[i] = Math.atan2(dy, dx);
        }
      } else if (kind === ENEMY_SAW_CHARGER) {
        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.18;
          desVy *= 0.18;
          eflash[i] = Math.max(eflash[i], 0.72);
          const lockAng = e.colorMix[i] * TWO_PI;
          this.enemyTelegraphs.updateByOwner(e.id[i], x, y, x + Math.cos(lockAng) * 440, y + Math.sin(lockAng) * 440);
          const nextAct = act + dt;
          if (nextAct >= 0) {
            this.enemyTelegraphs.removeByOwner(e.id[i]);
            e.actionState[i] = 0.44;
            evx[i] = Math.cos(lockAng) * targetSpd * 2.85;
            evy[i] = Math.sin(lockAng) * targetSpd * 2.85;
          } else {
            e.actionState[i] = nextAct;
          }
        } else if (act > 0) {
          e.actionState[i] = Math.max(0, act - dt);
          const lockAng = e.colorMix[i] * TWO_PI;
          desVx = Math.cos(lockAng) * targetSpd * 2.85;
          desVy = Math.sin(lockAng) * targetSpd * 2.85;
        } else {
          e.corePulseTimer[i] -= dt;
          if (e.corePulseTimer[i] <= 0 && d2 < 460 * 460 && d2 > 120 * 120) {
            e.corePulseTimer[i] = 2.6 + Math.random() * 1.4;
            e.actionState[i] = -0.48;
            const lockAng = Math.atan2(dy, dx);
            e.colorMix[i] = ((lockAng / TWO_PI) % 1 + 1) % 1;
            this.enemyTelegraphs.spawn(x, y, x + Math.cos(lockAng) * 440, y + Math.sin(lockAng) * 440, 0.48, TELEGRAPH_DART_DASH, 6.5, e.id[i]);
          }
        }
      } else if (kind === ENEMY_TWIN_ORBIT && e.partnerId[i] > 0) {
        const pid = e.partnerId[i];
        let pIdx = -1;
        const cx = this.grid.cellX(x);
        const cy = this.grid.cellY(y);
        const minCx = cx > 0 ? cx - 1 : 0;
        const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
        const minCy = cy > 0 ? cy - 1 : 0;
        const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;
        for (let gy = minCy; gy <= maxCy && pIdx < 0; gy++) {
          const row = gy << GRID_SHIFT;
          for (let gx = minCx; gx <= maxCx && pIdx < 0; gx++) {
            let k = head[row | gx];
            while (k !== -1) {
              if (e.id[k] === pid && ehp[k] > 0) {
                pIdx = k;
                break;
              }
              k = next[k];
            }
          }
        }
        if (pIdx >= 0) {
          const mx = (x + ex[pIdx]) * 0.5;
          const my = (y + ey[pIdx]) * 0.5;
          const relX = x - mx;
          const relY = y - my;
          const relD = Math.hypot(relX, relY) || 1;
          const spring = (54 - relD) * 4.5;
          desVx += (-relY / relD) * 145 + (relX / relD) * spring;
          desVy += (relX / relD) * 145 + (relY / relD) * spring;

          if (i < pIdx) {
            const x2 = ex[pIdx];
            const y2 = ey[pIdx];
            this.enemyTethers.push(x, y, x2, y2, TETHER_TWIN);
            if (!isDemo && this.player.invulnTimer <= 0) {
              const ldx = x2 - x;
              const ldy = y2 - y;
              const lLenSq = ldx * ldx + ldy * ldy;
              if (lLenSq > 4) {
                const tProj = Math.max(0, Math.min(1, ((px - x) * ldx + (py - y) * ldy) / lLenSq));
                const pdx = px - (x + ldx * tProj);
                const pdy = py - (y + ldy * tProj);
                if (pdx * pdx + pdy * pdy < (PLAYER_RADIUS + 6) * (PLAYER_RADIUS + 6)) {
                  tookDamage = Math.max(tookDamage, 10);
                }
              }
            }
          }
        } else {
          e.partnerId[i] = -1;
        }
      } else if (kind === ENEMY_PRISM_MINELAYER) {
        const strafeSign = (e.id[i] & 1) === 0 ? 1 : -1;
        desVx = (nx * 0.35 - ny * 0.92 * strafeSign) * targetSpd;
        desVy = (ny * 0.35 + nx * 0.92 * strafeSign) * targetSpd;
        eang[i] = Math.atan2(desVy, desVx);
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 2.6 + Math.random() * 1.0;
          const onScreen = Math.abs(x - this.camX) < this.viewHalfW + 80 && Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (onScreen && this.prismMines.count < 80) {
            this.prismMines.spawn(x, y, 3.2, 26, e.id[i]);
            this.shockwaves.spawn(x, y, 8, 44, 5, 0.2, 0.38, 0.95, 1.0, 0.75);
          }
        }
      } else if (kind === ENEMY_PHASE_BLINKER) {
        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.25;
          desVy *= 0.25;
          eflash[i] = Math.max(eflash[i], 0.55);
          const flankAng = e.colorMix[i] * TWO_PI;
          const tx = Math.max(-maxArena + 40, Math.min(maxArena - 40, px + Math.cos(flankAng) * 215));
          const ty = Math.max(-maxArena + 40, Math.min(maxArena - 40, py + Math.sin(flankAng) * 215));
          this.enemyTelegraphs.updateByOwner(e.id[i], x, y, tx, ty);
          const nextAct = act + dt;
          if (nextAct >= 0) {
            this.enemyTelegraphs.removeByOwner(e.id[i]);
            e.actionState[i] = 0;
            ex[i] = tx;
            ey[i] = ty;
            evx[i] = 0;
            evy[i] = 0;
            this.vfx.starbursts.spawn(tx, ty, 64, flankAng, 0.26, 0.96, 0.38, 1.0);
            const aimA = Math.atan2(py - ty, px - tx);
            const blinkStorm = (this.activeRouteEffects?.polarityDensityMult ?? 1) > 1;
            for (let b = -1; b <= 1; b++) {
              const ba = aimA + b * 0.24;
              const bPol =
                e.polarity[i] !== POLARITY_NONE
                  ? e.polarity[i]
                  : blinkStorm
                    ? ((b + 1) & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL
                    : POLARITY_NONE;
              this.enemyBullets.spawn(tx + Math.cos(ba) * 16, ty + Math.sin(ba) * 16, Math.cos(ba) * 340, Math.sin(ba) * 340, 6.6, calcSniperBoltDamage(this.wave), 2.3, ENEMY_BULLET_SNIPER, bPol);
            }
            continue;
          } else {
            e.actionState[i] = nextAct;
          }
        } else {
          e.corePulseTimer[i] -= dt;
          const onScreen = Math.abs(x - this.camX) < this.viewHalfW + 80 && Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (e.corePulseTimer[i] <= 0 && onScreen && d2 < 560 * 560 && d2 > 140 * 140) {
            e.corePulseTimer[i] = 3.2 + Math.random() * 1.4;
            e.actionState[i] = -0.62;
            const flankAng = Math.atan2(y - py, x - px) + (Math.random() < 0.5 ? 1.15 : -1.15);
            e.colorMix[i] = ((flankAng / TWO_PI) % 1 + 1) % 1;
            const tx = Math.max(-maxArena + 40, Math.min(maxArena - 40, px + Math.cos(flankAng) * 215));
            const ty = Math.max(-maxArena + 40, Math.min(maxArena - 40, py + Math.sin(flankAng) * 215));
            this.enemyTelegraphs.spawn(x, y, tx, ty, 0.62, TELEGRAPH_SNIPER_AIM, 3.6, e.id[i]);
          }
        }
      } else if (kind === ENEMY_GRAV_ANCHOR) {
        const gravR = 270;
        if (!isDemo && d2 < gravR * gravR && d2 > 36 * 36) {
          const pull = (1 - Math.sqrt(d2) / gravR) * 145 * dt;
          this.player.vx -= nx * pull;
          this.player.vy -= ny * pull;
        }
      } else if (kind === ENEMY_NOVA_BEACON) {
        if (d2 < 340 * 340) {
          desVx = -nx * targetSpd * 0.6;
          desVy = -ny * targetSpd * 0.6;
        } else if (d2 < 480 * 480) {
          desVx *= 0.22;
          desVy *= 0.22;
        }
        const onScreen = Math.abs(x - this.camX) < this.viewHalfW + 80 && Math.abs(y - this.camY) < this.viewHalfH + 80;
        if (onScreen && d2 < 620 * 620) {
          const nextCharge = e.actionState[i] + dt / 3.1;
          if (nextCharge >= 1.0) {
            e.actionState[i] = 0;
            const baseA = eang[i];
            const beaconStorm = (this.activeRouteEffects?.polarityDensityMult ?? 1) > 1;
            for (let b = 0; b < 8; b++) {
              const ba = baseA + (b / 8) * TWO_PI;
              const bPol =
                e.polarity[i] !== POLARITY_NONE
                  ? e.polarity[i]
                  : beaconStorm
                    ? (b & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL
                    : POLARITY_NONE;
              this.enemyBullets.spawn(x + Math.cos(ba) * 18, y + Math.sin(ba) * 18, Math.cos(ba) * 265, Math.sin(ba) * 265, 7.0, 9 + Math.floor(this.wave * 0.45), 2.6, ENEMY_BULLET_BOSS_ORB, bPol);
            }
            this.shockwaves.spawn(x, y, 14, 118, 10, 0.3, 1.0, 0.86, 0.32, 0.9);
          } else {
            e.actionState[i] = nextCharge;
          }
        }
      }

      const localSteer = kind === ENEMY_MITE ? Math.min(1, dt * 8.5) : steerBlend;
      let vx = evx[i] * damp + (desVx - evx[i] * damp) * localSteer;
      let vy = evy[i] * damp + (desVy - evy[i] * damp) * localSteer;

      const cell = cellOf[i];
      let j = head[cell];
      let checks = 0;
      let sepX = 0;
      let sepY = 0;
      const mySize = esize[i];
      while (j !== -1 && checks < 6) {
        if (j !== i && ehp[j] > 0) {
          const sx = x - ex[j];
          const sy = y - ey[j];
          const sd2 = sx * sx + sy * sy;
          const minSep = (mySize + esize[j]) * 0.56;
          if (sd2 > 0.01 && sd2 < minSep * minSep) {
            const inv = 1 / Math.sqrt(sd2);
            const push = (minSep - sd2 * inv) * 5.2;
            sepX += sx * inv * push;
            sepY += sy * inv * push;
          }
          checks++;
        }
        j = next[j];
      }

      const sepWeight = kind === ENEMY_HEAVY ? 0.35 : 1.0;
      vx += sepX * dt * 16 * sepWeight;
      vy += sepY * dt * 16 * sepWeight;

      let nxPos = x + vx * dt;
      let nyPos = y + vy * dt;

      const r2 = nxPos * nxPos + nyPos * nyPos;
      if (r2 > maxArenaSq) {
        const s = maxArena / Math.sqrt(r2);
        nxPos *= s;
        nyPos *= s;
      }

      ex[i] = nxPos;
      ey[i] = nyPos;
      evx[i] = vx;
      evy[i] = vy;
      if (kind === ENEMY_FAST) {
        if (e.actionState[i] >= 0 && vx * vx + vy * vy > 40) eang[i] = Math.atan2(vy, vx);
      } else if (kind !== ENEMY_SNIPER && kind !== ENEMY_STEALTH_KITE && kind !== ENEMY_PRISM_MINELAYER) {
        eang[i] += eav[i] * dt;
      }

      if (kind === ENEMY_GRAV_ANCHOR) {
        let g = head[cell];
        let gChecks = 0;
        while (g !== -1 && gChecks < 8) {
          if (g !== i && ehp[g] > 0 && ekind[g] !== ENEMY_CORE && ekind[g] !== ENEMY_GRAV_ANCHOR) {
            evx[g] *= 1 + 0.22 * dt * 4;
            evy[g] *= 1 + 0.22 * dt * 4;
            gChecks++;
          }
          g = next[g];
        }
      }

      if (kind === ENEMY_AEGIS_PENTAGON) {
        const onScreen = Math.abs(nxPos - this.camX) < this.viewHalfW + 140 && Math.abs(nyPos - this.camY) < this.viewHalfH + 140;
        let linked = 0;
        let aIdx = head[cell];
        let checksA = 0;
        while (aIdx !== -1 && linked < 3 && checksA < 12) {
          if (aIdx !== i && ehp[aIdx] > 0 && ekind[aIdx] !== ENEMY_AEGIS_PENTAGON && ekind[aIdx] !== ENEMY_CORE) {
            const adx = ex[aIdx] - nxPos;
            const ady = ey[aIdx] - nyPos;
            if (adx * adx + ady * ady <= 185 * 185) {
              e.aegisTimer[aIdx] = 0.28;
              e.flags[aIdx] |= FLAG_AEGIS_SHIELDED;
              if (onScreen) this.enemyTethers.push(nxPos, nyPos, ex[aIdx], ey[aIdx], TETHER_AEGIS);
              linked++;
            }
          }
          checksA++;
          aIdx = next[aIdx];
        }
      }

      if (!isFrozen && kind === ENEMY_SPIRAL_CROSS) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 2.6 + Math.random() * 1.1;
          const onScreen = Math.abs(nxPos - this.camX) < this.viewHalfW + 60 && Math.abs(nyPos - this.camY) < this.viewHalfH + 60;
          if (onScreen && d2 < 580 * 580) {
            const baseA = eang[i];
            const crossStorm = (this.activeRouteEffects?.polarityDensityMult ?? 1) > 1;
            for (let b = 0; b < 4; b++) {
              const ba = baseA + b * Math.PI * 0.5;
              const bPol =
                e.polarity[i] !== POLARITY_NONE
                  ? e.polarity[i]
                  : crossStorm
                    ? (b & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL
                    : POLARITY_NONE;
              this.enemyBullets.spawn(nxPos + Math.cos(ba) * 16, nyPos + Math.sin(ba) * 16, Math.cos(ba) * 255, Math.sin(ba) * 255, 6.8, 9 + Math.floor(this.wave * 0.4), 2.4, ENEMY_BULLET_BOSS_ORB, bPol);
            }
          }
        }
      }

      if (!isFrozen && kind === ENEMY_OCTO_HIVE) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 4.2 + Math.random() * 1.4;
          const onScreen = Math.abs(nxPos - this.camX) < this.viewHalfW + 140 && Math.abs(nyPos - this.camY) < this.viewHalfH + 140;
          if (onScreen && this.enemies.count < MAX_ENEMIES - 160 && this.hatchQueueCount < 32) {
            this.hatchQueueX[this.hatchQueueCount] = nxPos;
            this.hatchQueueY[this.hatchQueueCount] = nyPos;
            this.hatchQueueCount++;
          }
        }
      }

      if (kind === ENEMY_HEAVY) {
        let h = head[cell];
        let hChecks = 0;
        while (h !== -1 && hChecks < 6) {
          if (h !== i && ehp[h] > 0 && (ekind[h] === ENEMY_STANDARD || ekind[h] === ENEMY_MITE)) {
            evx[h] *= 1 + 0.18 * dt * 4;
            evy[h] *= 1 + 0.18 * dt * 4;
            hChecks++;
          }
          h = next[h];
        }
      }

      if (!isFrozen && kind === ENEMY_PULSE) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 3.2 + Math.random() * 1.1;
          const onScreen = Math.abs(nxPos - this.camX) < this.viewHalfW + 120 && Math.abs(nyPos - this.camY) < this.viewHalfH + 120;
          if (onScreen) {
            const pc = this.theme.enemyPulse;
            this.shockwaves.spawn(nxPos, nyPos, mySize * 0.7, 136, 9, 0.4, pc[0], pc[1], pc[2], 0.82);
            this.onDistortion?.(nxPos, nyPos, 180, 0.028);
            let k = head[cell];
            let pChecks = 0;
            while (k !== -1 && pChecks < 10) {
              if (k !== i && ehp[k] > 0 && ekind[k] !== ENEMY_CORE) {
                const pdx = ex[k] - nxPos;
                const pdy = ey[k] - nyPos;
                const pd2 = pdx * pdx + pdy * pdy;
                if (pd2 > 1 && pd2 < 120 * 120) {
                  const inv = 1 / Math.sqrt(pd2);
                  evx[k] += pdx * inv * 190;
                  evy[k] += pdy * inv * 190;
                }
                pChecks++;
              }
              k = next[k];
            }
          }
          if (!isDemo && this.player.invulnTimer <= 0 && d2 < 86 * 86) {
            tookDamage = Math.max(tookDamage, 8);
          }
        }
      }

      if (kind === ENEMY_CORE && !isDemo && this.activeBossDef) {
        const boss = this.activeBossDef;
        if (boss.visualShape === 'prism_serpent' && this.bossSerpentCount === 9) {
          const weave = Math.sin(this.simTime * 3.4) * 62 * dt;
          nxPos += -ny * weave;
          nyPos += nx * weave;
          ex[i] = nxPos;
          ey[i] = nyPos;
          this.bossSerpentX[0] = nxPos;
          this.bossSerpentY[0] = nyPos;
          for (let s = 1; s < 9; s++) {
            const sdx = this.bossSerpentX[s] - this.bossSerpentX[s - 1];
            const sdy = this.bossSerpentY[s] - this.bossSerpentY[s - 1];
            const sd = Math.hypot(sdx, sdy) || 1;
            this.bossSerpentX[s] = this.bossSerpentX[s - 1] + (sdx / sd) * 36;
            this.bossSerpentY[s] = this.bossSerpentY[s - 1] + (sdy / sd) * 36;
          }
        }
        const hpRatio = ehp[i] / Math.max(1, e.maxHp[i]);
        while (
          this.bossPhaseIdx < boss.phaseThresholds.length &&
          hpRatio <= boss.phaseThresholds[this.bossPhaseIdx]
        ) {
          this.bossPhaseIdx += 1;
          espd[i] = boss.speed * (1 + this.bossPhaseIdx * 0.12);
          const col = boss.accentRgba;
          this.audio.playBossPhaseBreak(nxPos);
          this.onChroma?.(0.01);
          this.shockwaves.spawn(nxPos, nyPos, boss.radius * 0.8, boss.radius * 1.9, 16, 0.42, col[0], col[1], col[2], 1.0);
          this.vfx.starbursts.spawn(nxPos, nyPos, boss.radius * 1.5, 0, 0.38, col[0], col[1], col[2]);
          this.pendingBossAttack = true;
          this.pendingBossAttackX = nxPos;
          this.pendingBossAttackY = nyPos;
        }

        const bossTempoScale = this.bossStaggerTimer > 0 ? 0.35 : 1.0;
        this.bossAttackTimer -= dt * bossTempoScale;
        if (this.bossAttackTimer <= 0) {
          this.bossAttackTimer = Math.max(3.2, 5.0 - this.bossPhaseIdx * 0.5);
          this.pendingBossAttack = true;
          this.pendingBossAttackX = nxPos;
          this.pendingBossAttackY = nyPos;
        }

        this.bossVolleyTimer -= dt * bossTempoScale;
        if (this.bossVolleyTimer <= 0) {
          const tempo = 1 + this.bossPhaseIdx * (boss.volley.phaseTempoBoost - 1);
          this.bossVolleyTimer = Math.max(1.35, boss.volley.attackInterval / tempo);
          this.pendingBossVolley = true;
          this.pendingBossVolleyX = nxPos;
          this.pendingBossVolleyY = nyPos;
          this.pendingBossVolleyId = e.id[i];
        }
      }

      if (!isDemo && this.player.invulnTimer <= 0) {
        const hitDist = PLAYER_RADIUS + mySize * 0.52;
        if (d2 < hitDist * hitDist) {
          const baseContactDmg =
            kind === ENEMY_CORE
              ? 16
              : kind === ENEMY_HEAVY
                ? 12
                : kind === ENEMY_SPLITTER || kind === ENEMY_PULSE
                  ? 10
                  : kind === ENEMY_FAST
                    ? 8
                    : 6;
          const waveContactMult = 1 + Math.max(0, this.wave - 1) * 0.055;
          const contactDmg = Math.round(baseContactDmg * waveContactMult);
          tookDamage = Math.max(tookDamage, contactDmg);
          if (kind === ENEMY_CORE) {
            hitBoss = true;
            bossBounceX = nxPos;
            bossBounceY = nyPos;
          }
        }
      }
    }

    if (tookDamage > 0 && !isDemo) {
      if (hitBoss) {
        const bdx = this.player.x - bossBounceX;
        const bdy = this.player.y - bossBounceY;
        const bLen = Math.hypot(bdx, bdy) || 1;
        const bnx = bdx / bLen;
        const bny = bdy / bLen;
        this.player.vx = bnx * 540;
        this.player.vy = bny * 540;
        this.player.x += bnx * 24;
        this.player.y += bny * 24;
      }
      this.damagePlayer(tookDamage);
    }
  }

  private updatePrismMines(dt: number, isDemo: boolean): void {
    const mines = this.prismMines;
    const px = this.player.x;
    const py = this.player.y;
    for (let i = mines.count - 1; i >= 0; i--) {
      mines.fuse[i] -= dt;
      const mx = mines.x[i];
      const my = mines.y[i];
      const rad = mines.radius[i];

      if (!isDemo && this.player.invulnTimer <= 0) {
        const dx = px - mx;
        const dy = py - my;
        const hitR = PLAYER_RADIUS + rad * 0.72;
        if (dx * dx + dy * dy <= hitR * hitR) {
          this.shockwaves.spawn(mx, my, 10, 96, 10, 0.28, 1.0, 0.36, 0.62, 0.94);
          this.damagePlayer(10);
          mines.swapRemove(i);
          continue;
        }
      }

      if (mines.fuse[i] <= 0) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TWO_PI + this.simTime * 0.5;
          this.enemyBullets.spawn(mx + Math.cos(a) * 12, my + Math.sin(a) * 12, Math.cos(a) * 245, Math.sin(a) * 245, 6.8, 8 + Math.floor(this.wave * 0.4), 2.4, ENEMY_BULLET_BOSS_ORB);
        }
        this.shockwaves.spawn(mx, my, 8, 92, 9, 0.28, 1.0, 0.45, 0.72, 0.92);
        mines.swapRemove(i);
      }
    }
  }

  /* ==================== Player Damage, Healing, Phase Shields & Revive ==================== */

  private healPlayer(rawAmount: number, allowOverhealShield: boolean): void {
    if (rawAmount <= 0 || this.player.hp <= 0) return;
    const prevHp = this.player.hp;
    const nextHp = Math.min(this.player.maxHp, prevHp + rawAmount);
    const actualHeal = nextHp - prevHp;
    this.player.hp = nextHp;

    if (actualHeal >= 0.5 && this.mode === 'playing') {
      this.damageNumbers.spawn(this.player.x, this.player.y - 20, Math.round(actualHeal), DMG_NUM_HEAL);
    }

    if (allowOverhealShield && this.relicAgg.overhealToShieldRatio > 0) {
      const overflow = rawAmount - actualHeal;
      if (overflow > 0) {
        this.grantTempShield(overflow * this.relicAgg.overhealToShieldRatio);
      }
    }
  }

  private triggerSurvivalApexPulse(px: number, py: number, grantShield: boolean): void {
    const rad = 260 * this.getSkillRadiusMult();
    this.enemyBullets.clearRadius(px, py, rad);
    const dmg = (this.getPrimaryDamage() * 1.85 + 36 + this.level * 5) * this.getChainDamageBonus();
    this.carveLinearRadius(px, py, rad, dmg, 580, false);
    this.shockwaves.spawn(px, py, 14, rad, 16, 0.38, 0.22, 0.96, 0.72, 0.95);
    this.vfx.spawnPhotonWave(px, py, rad, 0.52, 0.22, 0.96, 0.72, 3.2);
    if (grantShield) {
      this.grantTempShield(6);
    }
  }

  private onPlayerShieldBroken(px: number, py: number): void {
    this.shockwaves.spawn(px, py, 14, 180, 14, 0.32, 0.45, 0.96, 1.0, 0.96);
    this.vfx.onPlayerShieldHit(this.vfxCtx);

    // Survival Synergy 6-tier Apex Awakening: shield impact erupts with a 260px emerald aegis counter-pulse!
    if (this.synergyBonuses.tiers.survival >= 3) {
      this.triggerSurvivalApexPulse(px, py, false);
    }

    // Relic `antimatterShield`: shield break grants 4s free Overdrive (10s ICD)!
    if (
      this.relicAgg.shieldBreakFreeOverdriveSec > 0 &&
      this.shieldBreakOverdriveCooldown <= 0
    ) {
      this.shieldBreakOverdriveCooldown = this.relicAgg.shieldBreakCooldownSec || 10;
      this.triggerOverdrive(this.relicAgg.shieldBreakFreeOverdriveSec);
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    const shieldLv = this.build.phaseShield;
    let dmgMult = Math.max(0.55, 1 - shieldLv * 0.08) * this.challengeMods.incomingDamageMult;
    if (this.overdriveActive && this.challengeMods.overdriveDamageReduceBonus > 0) {
      dmgMult *= 1 - this.challengeMods.overdriveDamageReduceBonus;
    }
    if (
      this.synergyBonuses.lowHpCrisisDamageReduce > 0 &&
      p.maxHp > 0 &&
      p.hp / p.maxHp < 0.35
    ) {
      dmgMult *= 1 - this.synergyBonuses.lowHpCrisisDamageReduce;
    }
    let finalDmg = Math.max(1, Math.round(amount * dmgMult));

    // 1. Phase Shield Layer completely absorbs 1 hit (no hull damage -> preserves flawless boss!)
    if (this.phaseShieldLayers > 0) {
      this.phaseShieldLayers -= 1;
      p.invulnTimer = Math.max(p.invulnTimer, 0.85);
      p.hitFlash = 0.65;
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.022);
      this.addTrauma(0.28);
      this.audio.playShieldBlock(p.x);
      this.enemyBullets.clearRadius(p.x, p.y, 175);
      this.onPlayerShieldBroken(p.x, p.y);
      return;
    }

    // 2. Temporary Shield absorbs damage before Hull HP
    if (this.tempShield > 0) {
      if (this.tempShield >= finalDmg) {
        this.tempShield -= finalDmg;
        p.invulnTimer = Math.max(p.invulnTimer, 0.6);
        this.audio.playShieldBlock(p.x);
        if (this.tempShield <= 0) {
          this.tempShield = 0;
          this.onPlayerShieldBroken(p.x, p.y);
        }
        return;
      } else {
        finalDmg -= Math.floor(this.tempShield);
        this.tempShield = 0;
        this.onPlayerShieldBroken(p.x, p.y);
      }
    }

    // 3. Hull HP damage
    this.runTookDamageThisBoss = true;
    if (this.activeContract && this.activeContract.completedFlash <= 0) {
      if (getTacticalContractDef(this.activeContract.id).failOnHit) {
        this.activeContract = null;
        this.activeContractMetric = null;
      }
    }
    p.hp = Math.max(0, p.hp - finalDmg);
    const invulnBase = 1.15 + shieldLv * 0.18 + this.synergyBonuses.hitInvulnBonusSec;
    p.invulnTimer = Math.max(
      0.24,
      invulnBase * this.challengeMods.hitInvulnMult * this.curseAgg.hitInvulnMult,
    );
    p.hitFlash = 1.0;
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.035);
    this.addTrauma(0.45);
    this.audio.playPlayerHit();

    this.chainCount = Math.floor(this.chainCount * 0.7);

    const sw = this.theme.overdriveAura;
    const shieldRadius = 240 * (1 + shieldLv * 0.15);
    this.shockwaves.spawn(p.x, p.y, 16, shieldRadius + 14, 16, 0.34, sw[0], sw[1], sw[2], 0.94);
    this.carveShockwave(p.x, p.y, shieldRadius, 22 + shieldLv * 8, 860, false);
    this.enemyBullets.clearRadius(p.x, p.y, 180 + shieldLv * 25);
    this.onDistortion?.(p.x, p.y, shieldRadius + 20, 0.046);
    this.onChroma?.(0.011);

    // 4. Sandbox Immortality Auto-Reset OR Relic `emergencyEject`
    if (p.hp <= 0 && this.activeMode === 'sandbox') {
      p.hp = p.maxHp;
      p.invulnTimer = Math.max(p.invulnTimer, 2.0);
      this.phaseShieldLayers = Math.max(this.phaseShieldLayers, 2);
      this.phaseShieldMax = Math.max(this.phaseShieldMax, this.phaseShieldLayers);
      this.enemyBullets.clearRadius(p.x, p.y, 440);
      this.shockwaves.spawn(p.x, p.y, 18, 420, 22, 0.46, COL_EMERALD_SWARM[0], COL_EMERALD_SWARM[1], COL_EMERALD_SWARM[2], 1.0);
      this.audio.playOverdrive();
      this.addTrauma(0.35);
      this.onBanner?.('⊞ 演武护盾重置', '沙盒模式生命已自动回满并清除周围弹幕', 'default');
      return;
    }

    if (p.hp <= 0 && this.revivesLeft > 0) {
      this.revivesLeft -= 1;
      if (this.activeBossDef !== null) {
        this.reviveUsedThisBoss = true;
      }
      const restoreRatio = Math.max(0.35, this.relicAgg.reviveHealRatio);
      p.hp = Math.max(1, Math.round(p.maxHp * restoreRatio));
      p.invulnTimer = Math.max(p.invulnTimer, this.relicAgg.reviveInvulnSec || 2.5);
      if (this.relicAgg.reviveClearBullets) {
        this.enemyBullets.clearRadius(p.x, p.y, 2600);
      }
      this.shockwaves.spawn(p.x, p.y, 18, 420, 22, 0.5, 1.0, 0.44, 0.68, 1.0);
      this.audio.playOverdrive();
      this.addTrauma(0.6);
      this.onBanner?.('✚ 应急弹射启动', '紧急相移免死 · 已清空全屏敌弹并恢复生命', 'fusion');
      return;
    }

    if (p.hp <= 0) {
      this.mode = 'gameover';
      this.setMusicStateSafe('title');
      this.setMusicMuffledSafe(false);
      this.onRunEnded?.(false);
    }
  }

  /* ==================== Pickups, XP Light Spear & Level Up ==================== */

  private updatePickups(dt: number, isDemo: boolean): void {
    if (isDemo) return;
    const pk = this.pickups;
    const px = this.player.x;
    const py = this.player.y;
    const magnetR =
      175 *
      this.metaBonuses.pickupRadiusMult *
      Math.pow(1.38, this.build.magnet) *
      (1 + this.relicAgg.pickupRadiusBonus + this.synergyBonuses.pickupRadiusBonus);
    const magnetR2 = magnetR * magnetR;
    const flyMult = 1 + this.relicAgg.pickupFlySpeedBonus;
    const anomalyXp = this.activeAnomaly ? this.activeAnomaly.effects.xpAndDustMult : 1.0;
    const routeXpMult = this.activeRouteEffects?.xpGainMult ?? 1.0;
    const waveXpScale = 1 + Math.max(0, this.wave - 1) * 0.14;
    const xpMult =
      this.metaBonuses.xpGainMult *
      this.challengeMods.xpBonusMult *
      this.curseAgg.xpMult *
      anomalyXp *
      routeXpMult *
      waveXpScale *
      Math.pow(1.15, this.build.magnet);
    const despawnCap = this.curseAgg.lootDespawnSec;
    const waveSweepActive = this.waveClearMagnetTimer > 0;
    if (waveSweepActive) {
      this.waveClearMagnetTimer = Math.max(0, this.waveClearMagnetTimer - dt);
    }

    for (let i = pk.count - 1; i >= 0; i--) {
      if (despawnCap > 0 && pk.life[i] > despawnCap) {
        pk.life[i] = despawnCap;
      }
      pk.life[i] -= dt;
      if (pk.life[i] <= 0) {
        pk.swapRemove(i);
        continue;
      }

      const dx = px - pk.x[i];
      const dy = py - pk.y[i];
      const d2 = dx * dx + dy * dy;

      if (d2 < 24 * 24) {
        this.advanceContractProgress('pickups_collected', 1);
        if (pk.kind[i] === 2) {
          if (!this.curseAgg.disableHealPacks) {
            const healVal =
              pk.value[i] * (1 + this.build.vampCore * 0.18) * this.relicAgg.healPackMult;
            // Full-HP touch automatically converts medkit into +10 temporary shield (never left littering the floor!)
            if (this.player.hp >= this.player.maxHp - 0.5) {
              const overhealRelicShield =
                this.relicAgg.overhealToShieldRatio > 0
                  ? healVal * this.relicAgg.overhealToShieldRatio
                  : 0;
              const shieldGain = Math.max(10, Math.round(overhealRelicShield));
              this.grantTempShield(shieldGain);
              this.damageNumbers.spawn(px, py - 20, shieldGain, DMG_NUM_HEAL);
            } else {
              this.healPlayer(healVal, true);
            }
            this.audio.playHealPickup(pk.x[i]);
          }
        } else {
          this.addXp(pk.value[i] * xpMult);
          this.audio.playPickup(pk.x[i]);
          // Relic `xpLightSpear`: every 12 XP orbs fires a piercing high-damage Light Spear!
          if (this.relicAgg.xpOrbSpearThreshold > 0) {
            this.xpSpearCounter += 1;
            if (this.xpSpearCounter >= this.relicAgg.xpOrbSpearThreshold) {
              this.xpSpearCounter = 0;
              this.fireXpLightSpear();
            }
          }
        }
        pk.swapRemove(i);
        continue;
      }

      const isXpOrb = pk.kind[i] !== 2;
      if (waveSweepActive && isXpOrb && d2 > 0.1) {
        // Wave-clear 2.2s full-arena magnetic harvest pulls every remaining XP crystal cleanly into the ship
        const inv = 1 / Math.sqrt(d2);
        const pull = 1580 * flyMult;
        pk.vx[i] += (dx * inv * pull - pk.vx[i]) * Math.min(1, dt * 15);
        pk.vy[i] += (dy * inv * pull - pk.vy[i]) * Math.min(1, dt * 15);
      } else if (d2 < magnetR2 && d2 > 0.1) {
        const inv = 1 / Math.sqrt(d2);
        const pull = (680 + (1 - Math.sqrt(d2) / magnetR) * 520) * flyMult;
        pk.vx[i] += (dx * inv * pull - pk.vx[i]) * Math.min(1, dt * 11 * flyMult);
        pk.vy[i] += (dy * inv * pull - pk.vy[i]) * Math.min(1, dt * 11 * flyMult);
      } else {
        const damp = Math.max(0, 1 - dt * 5);
        pk.vx[i] *= damp;
        pk.vy[i] *= damp;
      }

      pk.x[i] += pk.vx[i] * dt;
      pk.y[i] += pk.vy[i] * dt;
    }

    // Safely drain deferred tactical-contract bonus XP after Stage 10/11 compaction!
    if (this.pendingBonusXp > 0 && this.mode === 'playing') {
      const grant = this.pendingBonusXp;
      this.pendingBonusXp = 0;
      this.addXp(grant);
    }
  }

  private fireXpLightSpear(): void {
    const p = this.player;
    let targetAng = p.angle;
    if (this.activeCoreIndex >= 0 && this.activeCoreIndex < this.enemies.count && this.enemies.hp[this.activeCoreIndex] > 0) {
      targetAng = Math.atan2(this.enemies.y[this.activeCoreIndex] - p.y, this.enemies.x[this.activeCoreIndex] - p.x);
    } else if (this.autoTargetActive) {
      targetAng = Math.atan2(this.autoTargetY - p.y, this.autoTargetX - p.x);
    }
    const ca = Math.cos(targetAng);
    const sa = Math.sin(targetAng);
    const dmg = this.getPrimaryDamage() * Math.max(2.5, this.relicAgg.xpSpearDamageMult);
    const pierce = Math.max(6, this.relicAgg.xpSpearPierce);
    this.bullets.spawn(
      p.x + ca * 26,
      p.y + sa * 26,
      ca * 1380,
      sa * 1380,
      targetAng,
      92,
      14,
      dmg,
      1.6,
      0.78,
      pierce,
      BULLET_PIERCE,
      WEAPON_REFRACT_BEAM,
      BULLET_FLAG_REFRACTED,
    );
    this.vfx.starbursts.spawn(p.x + ca * 26, p.y + sa * 26, 48, targetAng, 0.2, 0.65, 1.0, 0.35);
  }

  private addXp(amount: number): void {
    this.xp += amount;
    let leveledCount = 0;

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.levelUpsEarned += 1;
      this.xpToNext = this.calcXpToNext(this.level);
      this.pendingLevelUps += 1;
      leveledCount++;

      // Contextual tip at LV 4 previewing upcoming LV 5 Daedalus Primary Weapon Evolution!
      if (this.level === 4 && this.ownedEvolutions.length < 2) {
        this.tryEmitContextualTip(
          TIP_BIT_EVOLUTION_SOON,
          'evolutionSoon',
          '下级解锁·主炮分支进化',
          '再升 1 级（LV 5）即可 3 选 1 永久改造主炮形态，打造专属终极弹道！',
        );
      }

      // Queue LV 5 & LV 10 Daedalus Primary Weapon Evolution drafts (max 2 per standard run)
      if (!this.triggeredEvoAt5 && this.level >= WEAPON_EVOLUTION_LEVELS[0] && this.ownedEvolutions.length < 2) {
        this.triggeredEvoAt5 = true;
        this.pendingEvolutionPicks += 1;
      }
      if (!this.triggeredEvoAt10 && this.level >= WEAPON_EVOLUTION_LEVELS[1] && this.ownedEvolutions.length < 2) {
        this.triggeredEvoAt10 = true;
        this.pendingEvolutionPicks += 1;
      }

      // Challenge `ironDraft`: level-up heals 10% max HP!
      if (this.challengeMods.levelUpHealRatio > 0 && !this.curseAgg.disableHealPacks) {
        this.healPlayer(Math.round(this.player.maxHp * this.challengeMods.levelUpHealRatio), true);
      }
    }

    if (leveledCount > 0) {
      const sw = this.theme.shockwaveColor;
      this.shockwaves.spawn(
        this.player.x,
        this.player.y,
        14,
        245,
        16,
        0.38,
        sw[0],
        sw[1],
        sw[2],
        0.95,
      );
      this.audio.playLevelUp();

      if (this.autoOpenLevelUp && this.mode === 'playing') {
        this.openBankedUpgrade();
      } else {
        this.onLevelUpBanked?.(this.pendingLevelUps, this.pendingEvolutionPicks, this.level);
      }
    }
  }

  /* ==================== Weighted Affinity Upgrade Rolling (Slot Cap + Star-Up + Fusion Pity) ==================== */

  private countOwnedActiveVfx(): number {
    let count = 0;
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const u = UPGRADE_DEFS[i];
      if (u.track === 'vfx' && this.build[u.id] > 0) {
        count++;
      }
    }
    return count;
  }

  private areAllOwnedVfxMaxed(): boolean {
    let hasOwned = false;
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const u = UPGRADE_DEFS[i];
      if (u.track === 'vfx' && this.build[u.id] > 0) {
        hasOwned = true;
        if (this.build[u.id] < u.maxLevel) return false;
      }
    }
    return hasOwned;
  }

  private computeUpgradeWeight(id: UpgradeId, ownedVfx: number): number {
    const def = UPGRADE_MAP[id];
    const lv = this.build[id];
    let weight = 1.0;

    // 1. Owned star-up boost (lv >= 1 -> 2.2x; near max -> 2.6x)
    if (!def.isFusion && !def.infinite) {
      if (lv >= 1 && lv === def.maxLevel - 1) {
        weight *= 2.6;
      } else if (lv >= 1 && lv < def.maxLevel) {
        weight *= 2.2;
      }
    }

    const fusionHint =
      !def.isFusion && !def.infinite ? getFusionHintForCandidate(id, this.build) : null;

    // 2. Active VFX soft slot cap (4..5 owned): dilute unlearned Lv.0 new VFX to 0.35x unless it completes a fusion pair (1.6x)!
    if (def.track === 'vfx' && lv === 0 && ownedVfx >= 4 && ownedVfx <= 5) {
      weight *= fusionHint !== null ? 1.6 : 0.35;
    }

    // 3. Archetype affinity INCLUDING self: 1 + min(1.35, 0.45 * archetypeOwnedCount)
    let archetypeOwnedCount = 0;
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const other = UPGRADE_DEFS[i];
      if (!other.infinite && other.archetype === def.archetype && this.build[other.id] > 0) {
        archetypeOwnedCount++;
      }
    }
    if (archetypeOwnedCount > 0) {
      weight *= 1 + Math.min(1.35, 0.45 * archetypeOwnedCount);
    }

    // 4. Fusion pair component boost (2.4x; 3.2x if partner >= Lv.2)
    if (fusionHint !== null) {
      weight *= this.build[fusionHint.partnerId] >= 2 ? 3.2 : 2.4;
    }

    // 5. Unlocked fusion card boost
    if (def.isFusion) {
      weight *= 3.5;
    }

    return weight;
  }

  private pickWeightedWithoutReplacement(pool: UpgradeId[], ownedVfx: number): UpgradeId | null {
    if (pool.length === 0) return null;
    let totalWeight = 0;
    for (let i = 0; i < pool.length; i++) {
      totalWeight += this.computeUpgradeWeight(pool[i], ownedVfx);
    }
    let roll = this.runRng.next() * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      roll -= this.computeUpgradeWeight(pool[i], ownedVfx);
      if (roll <= 0) {
        const picked = pool[i];
        pool.splice(i, 1);
        return picked;
      }
    }
    return pool.pop() ?? null;
  }

  rollUpgradeChoices(excludeSet?: ReadonlySet<UpgradeId>, overrideCount?: number): UpgradeId[] {
    const MAX_ACTIVE_VFX = 6;
    const targetCount = overrideCount ?? this.getUpgradeChoiceCount();
    const ownedVfx = this.countOwnedActiveVfx();
    const blockNewVfx = ownedVfx >= MAX_ACTIVE_VFX && !this.areAllOwnedVfxMaxed();

    const unlockedFusions: UpgradeId[] = [];
    const regularEligible: UpgradeId[] = [];
    const infiniteEligible: UpgradeId[] = [];

    const collect = (respectExclude: boolean, respectVfxCap: boolean): void => {
      unlockedFusions.length = 0;
      regularEligible.length = 0;
      infiniteEligible.length = 0;
      for (let i = 0; i < UPGRADE_DEFS.length; i++) {
        const u = UPGRADE_DEFS[i];
        if (this.banishedUpgrades.has(u.id)) continue;
        if (respectExclude && excludeSet && excludeSet.has(u.id)) continue;
        if (u.infinite) {
          if (this.build[u.id] < u.maxLevel) infiniteEligible.push(u.id);
        } else if (u.isFusion) {
          if (isFusionUnlocked(u.id, this.build)) unlockedFusions.push(u.id);
        } else {
          if (this.build[u.id] >= u.maxLevel) continue;
          if (u.id === 'choiceExpand' && this.getUpgradeChoiceCount() >= 6) continue;
          if (respectVfxCap && blockNewVfx && u.track === 'vfx' && this.build[u.id] === 0) continue;
          regularEligible.push(u.id);
        }
      }
    };

    collect(true, true);
    if (unlockedFusions.length + regularEligible.length + infiniteEligible.length < targetCount && excludeSet) {
      collect(false, true);
    }
    if (unlockedFusions.length + regularEligible.length + infiniteEligible.length < targetCount && blockNewVfx) {
      collect(false, false);
    }

    const chosen: UpgradeId[] = [];
    const combinedPool: UpgradeId[] = [...unlockedFusions, ...regularEligible];

    const removeFromCombined = (id: UpgradeId): void => {
      const idx = combinedPool.indexOf(id);
      if (idx >= 0) combinedPool.splice(idx, 1);
    };

    if (combinedPool.length >= targetCount) {
      // Independent Fusion Pity Slot (level >= 4, 65% direct roll, 100% guaranteed after 1 miss!)
      if (overrideCount === undefined && unlockedFusions.length > 0 && this.level >= 4) {
        const guaranteed = this.fusionPityMisses >= 1;
        if (guaranteed || this.runRng.next() < 0.65) {
          const fusionPick = this.pickWeightedWithoutReplacement([...unlockedFusions], ownedVfx);
          if (fusionPick) {
            chosen.push(fusionPick);
            removeFromCombined(fusionPick);
            this.fusionPityMisses = 0;
          }
        } else {
          this.fusionPityMisses += 1;
        }
      }

      if (overrideCount === undefined && this.level <= 5) {
        // Early game (LV <= 5): Slot 1 guarantees core/support (if not fusion), Slot 2 guarantees vfx, Slot 3+ weighted free
        if (chosen.length === 0) {
          const coreSupPool = combinedPool.filter((id) => {
            const tr = UPGRADE_MAP[id].track;
            return tr === 'core' || tr === 'support';
          });
          const pick = this.pickWeightedWithoutReplacement(coreSupPool, ownedVfx);
          if (pick) {
            chosen.push(pick);
            removeFromCombined(pick);
          }
        }
        if (chosen.length < targetCount) {
          const vfxPool = combinedPool.filter((id) => UPGRADE_MAP[id].track === 'vfx');
          const pick = this.pickWeightedWithoutReplacement(vfxPool, ownedVfx);
          if (pick) {
            chosen.push(pick);
            removeFromCombined(pick);
          }
        }
      } else if (overrideCount === undefined && this.level >= 6) {
        // Mid/late game (LV >= 6): guarantee >=1 owned star-up + >=1 high-weight VFX or fusion-pair slot
        if (chosen.length < targetCount) {
          const starUpPool = combinedPool.filter((id) => {
            const def = UPGRADE_MAP[id];
            return !def.isFusion && !def.infinite && this.build[id] >= 1 && this.build[id] < def.maxLevel;
          });
          const pick = this.pickWeightedWithoutReplacement(starUpPool, ownedVfx);
          if (pick) {
            chosen.push(pick);
            removeFromCombined(pick);
          }
        }
        if (chosen.length < targetCount) {
          const vfxOrPairPool = combinedPool.filter((id) => {
            const def = UPGRADE_MAP[id];
            return def.track === 'vfx' || (!def.isFusion && !def.infinite && getFusionHintForCandidate(id, this.build) !== null);
          });
          const pick = this.pickWeightedWithoutReplacement(vfxOrPairPool, ownedVfx);
          if (pick) {
            chosen.push(pick);
            removeFromCombined(pick);
          }
        }
      }

      while (chosen.length < targetCount && combinedPool.length > 0) {
        const pick = this.pickWeightedWithoutReplacement(combinedPool, ownedVfx);
        if (!pick) break;
        chosen.push(pick);
      }

      // Infinite Overclock delayed until level >= 18 or regularEligible <= 5 (20% last slot, never replacing fusion!)
      if (
        overrideCount === undefined &&
        (this.level >= 18 || regularEligible.length <= 5) &&
        infiniteEligible.length > 0 &&
        this.runRng.next() < 0.2 &&
        chosen.length === targetCount &&
        !UPGRADE_MAP[chosen[targetCount - 1]].isFusion
      ) {
        const infPick = this.pickWeightedWithoutReplacement(infiniteEligible, ownedVfx);
        if (infPick) chosen[targetCount - 1] = infPick;
      }
      return chosen;
    }

    for (let i = 0; i < combinedPool.length; i++) {
      chosen.push(combinedPool[i]);
    }
    while (chosen.length < targetCount && infiniteEligible.length > 0) {
      const pick = this.pickWeightedWithoutReplacement(infiniteEligible, ownedVfx);
      if (!pick) break;
      chosen.push(pick);
    }
    return chosen;
  }

  /* ==================== Visual Pools, Punchy Trauma Shake & Camera ==================== */

  private updateVisualPools(dt: number): void {
    const pt = this.particles;
    const pDamp = Math.max(0, 1 - dt * 4.5);
    for (let i = pt.count - 1; i >= 0; i--) {
      pt.life[i] -= dt;
      if (pt.life[i] <= 0) {
        pt.swapRemove(i);
        continue;
      }
      pt.x[i] += pt.vx[i] * dt;
      pt.y[i] += pt.vy[i] * dt;
      pt.vx[i] *= pDamp;
      pt.vy[i] *= pDamp;
      pt.angle[i] += pt.angVel[i] * dt;
    }

    const sw = this.shockwaves;
    for (let i = sw.count - 1; i >= 0; i--) {
      sw.life[i] -= dt;
      if (sw.life[i] <= 0) {
        sw.swapRemove(i);
        continue;
      }
      const progress = 1 - sw.life[i] / sw.maxLife[i];
      const eased = 1 - Math.pow(1 - progress, 3);
      sw.radius[i] = eased * sw.maxRadius[i];
    }

    const tr = this.trails;
    for (let i = tr.count - 1; i >= 0; i--) {
      tr.life[i] -= dt;
      if (tr.life[i] <= 0) {
        tr.swapRemove(i);
      }
    }

    if (this.overdriveActive && this.particles.count < 15000) {
      const c = this.theme.overdriveAura;
      const a = Math.random() * TWO_PI;
      const r = 18 + Math.random() * 26;
      this.particles.spawn(
        this.player.x + Math.cos(a) * r,
        this.player.y + Math.sin(a) * r,
        Math.cos(a) * 60,
        Math.sin(a) * 60,
        a,
        0,
        6,
        0.24,
        c[0],
        c[1],
        c[2],
        0.85,
        PARTICLE_GLOW,
      );
    }
  }

  private addTrauma(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private updateShake(dt: number): void {
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 3.8);
      // Tactile Trauma Shake amplitude scaled to 14.5px peak (controlled by screenShakeScale!)
      const mag = this.shakeTrauma * this.shakeTrauma * 14.5 * this.screenShakeScale;
      this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
      this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const lookX = p.x + p.vx * 0.12;
    const lookY = p.y + p.vy * 0.12;
    const smooth = Math.min(1, dt * 7.5);
    this.camX += (lookX - this.camX) * smooth;
    this.camY += (lookY - this.camY) * smooth;
    this.updateShake(dt);
  }

  /* ==================== V3 Wave B Helpers: New 4 Hulls & Contextual Tips (Zero-GC) ==================== */

  private triggerTempestDashStorm(cx: number, cy: number): void {
    const boltDmg = this.getPrimaryDamage() * 1.15;
    const forceCrit = this.overdriveActive && this.selectedHullId === 'tempestR';
    const src: VfxDamageSource = forceCrit ? 'hullOverdrive' : 'tacticalPulse';
    let excludeId = -1;
    for (let k = 0; k < 2; k++) {
      const tIdx = this.findNearestEnemyExcluding(cx, cy, 310, excludeId);
      let tx: number;
      let ty: number;
      if (tIdx >= 0) {
        tx = this.enemies.x[tIdx];
        ty = this.enemies.y[tIdx];
        excludeId = this.enemies.id[tIdx];
      } else {
        const a = this.player.angle + (k === 0 ? -0.9 : 0.9);
        tx = cx + Math.cos(a) * 115;
        ty = cy + Math.sin(a) * 115;
      }
      this.vfx.triggerHullSkyBolt(tx, ty, boltDmg, 2, forceCrit, src, this.vfxCtx);
    }
  }

  private fireTempestOverdriveVolley(): void {
    const p = this.player;
    const e = this.enemies;
    const maxRange = 580;
    const maxRangeSq = maxRange * maxRange;
    const boltCount = 3;
    let found = 0;

    // Prioritize Boss if visible, then elites / high-threat enemies within 580px (zero-GC!)
    if (
      this.activeCoreIndex >= 0 &&
      this.activeCoreIndex < e.count &&
      e.hp[this.activeCoreIndex] > 0
    ) {
      const dx = e.x[this.activeCoreIndex] - p.x;
      const dy = e.y[this.activeCoreIndex] - p.y;
      if (dx * dx + dy * dy <= 700 * 700) {
        this.tempestTargets[found++] = this.activeCoreIndex;
      }
    }

    const minCx = this.grid.cellX(p.x - maxRange);
    const maxCx = this.grid.cellX(p.x + maxRange);
    const minCy = this.grid.cellY(p.y - maxRange);
    const maxCy = this.grid.cellY(p.y + maxRange);
    const head = this.grid.head;
    const next = this.grid.next;

    while (found < boltCount) {
      let bestIdx = -1;
      let bestScore = Infinity;
      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              let used = false;
              for (let u = 0; u < found; u++) {
                if (this.tempestTargets[u] === idx) {
                  used = true;
                  break;
                }
              }
              if (!used) {
                const dx = e.x[idx] - p.x;
                const dy = e.y[idx] - p.y;
                const d2 = dx * dx + dy * dy;
                if (d2 <= maxRangeSq) {
                  const weight = e.isElite[idx] !== 0 ? 0.35 : e.kind[idx] === ENEMY_HEAVY ? 0.65 : 1.0;
                  const score = d2 * weight;
                  if (score < bestScore) {
                    bestScore = score;
                    bestIdx = idx;
                  }
                }
              }
            }
            idx = next[idx];
          }
        }
      }
      if (bestIdx < 0) break;
      this.tempestTargets[found++] = bestIdx;
    }

    const strikeDmg = this.getPrimaryDamage() * 1.45;
    for (let k = 0; k < boltCount; k++) {
      let tx: number;
      let ty: number;
      if (k < found) {
        const ti = this.tempestTargets[k];
        tx = e.x[ti];
        ty = e.y[ti];
      } else {
        const a = p.angle + (k / boltCount) * TWO_PI + this.simTime * 1.7;
        tx = p.x + Math.cos(a) * (170 + k * 55);
        ty = p.y + Math.sin(a) * (170 + k * 55);
      }
      this.vfx.triggerHullSkyBolt(tx, ty, strikeDmg, 4, true, 'hullOverdrive', this.vfxCtx);
    }
  }

  private fireBastionOverdriveBombardment(): void {
    const p = this.player;
    this.overdriveBastionSpin += 0.22;
    const shellDmg = this.getPrimaryDamage() * 1.35;
    const coreBonus = (1 + this.build.pierce * 0.22) * (1 + this.build.armorBreaker * 0.18);
    const speed = 780;
    for (let k = 0; k < 8; k++) {
      const a = this.overdriveBastionSpin + (k / 8) * TWO_PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      this.bullets.spawn(
        p.x + ca * 26,
        p.y + sa * 26,
        ca * speed,
        sa * speed,
        a,
        54,
        18,
        shellDmg,
        coreBonus,
        0.78,
        Math.max(4, 3 + this.build.pierce),
        BULLET_PIERCE,
        WEAPON_CANNON,
        BULLET_FLAG_OVERDRIVE_RAY | BULLET_FLAG_REFRACTED,
      );
    }
    this.shockwaves.spawn(p.x, p.y, 18, 125, 12, 0.24, COL_GOLD_SPARK[0], COL_GOLD_SPARK[1], COL_GOLD_SPARK[2], 0.92);
    this.audio.playShot(true, p.x);
  }

  private applyGravityPullImpulse(cx: number, cy: number, radius: number, pullSpeed: number): void {
    const e = this.enemies;
    const r2 = radius * radius;
    const minX = this.grid.cellX(cx - radius);
    const maxX = this.grid.cellX(cx + radius);
    const minY = this.grid.cellY(cy - radius);
    const maxY = this.grid.cellY(cy + radius);
    const head = this.grid.head;
    const next = this.grid.next;

    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minX; gx <= maxX; gx++) {
        let idx = head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0 && e.kind[idx] !== ENEMY_CORE) {
            const dx = cx - e.x[idx];
            const dy = cy - e.y[idx];
            const d2 = dx * dx + dy * dy;
            if (d2 > 16 && d2 <= r2) {
              const d = Math.sqrt(d2);
              const strength = pullSpeed * (0.45 + 0.55 * (1 - d / radius));
              const resist = e.kind[idx] === ENEMY_HEAVY ? 0.35 : 1.0;
              e.vx[idx] += (dx / d) * strength * resist;
              e.vy[idx] += (dy / d) * strength * resist;
            }
          }
          idx = next[idx];
        }
      }
    }
  }

  /**
   * Zero-GC viewport scanner emitting at most 1 first-sight contextual tip per cooldown
   * when landmarks or polarized bullets first enter the visible screen.
   */
  private updateContextualTips(dt: number): void {
    if (this.contextualTipsShownMask === TIP_ALL_MASK || !this.onContextualTip) return;
    if (this.contextualTipCooldown > 0) {
      this.contextualTipCooldown = Math.max(0, this.contextualTipCooldown - dt);
      return;
    }
    this.contextualTipScanTimer -= dt;
    if (this.contextualTipScanTimer > 0) return;
    this.contextualTipScanTimer = 0.25;

    const visW = this.viewHalfW + 32;
    const visH = this.viewHalfH + 32;
    const cx = this.camX;
    const cy = this.camY;

    // 0. Fallback check for LV 4 evolution preview if player hit LV 4 via shop
    if (this.level === 4 && this.ownedEvolutions.length < 2) {
      if (
        this.tryEmitContextualTip(
          TIP_BIT_EVOLUTION_SOON,
          'evolutionSoon',
          '下级解锁·主炮分支进化',
          '再升 1 级（LV 5）即可 3 选 1 永久改造主炮形态，打造专属终极弹道！',
        )
      ) {
        this.contextualTipCooldown = 1.2;
        return;
      }
    }

    // 1. Scan visible interactive arena landmarks
    const af = this.arenaFeatures;
    for (let i = 0; i < af.count; i++) {
      const fx = af.x[i];
      const fy = af.y[i];
      if (Math.abs(fx - cx) > visW || Math.abs(fy - cy) > visH) continue;
      const k = af.kind[i];
      if (k === FEATURE_BEACON) {
        if (
          this.tryEmitContextualTip(
            TIP_BIT_BEACON,
            'beacon',
            '发现友方·共振信标',
            '飞进青绿光圈停留 4 秒即可占领：全屏清弹 + 爆大量星尘碎屑！',
          )
        ) {
          this.contextualTipCooldown = 1.2;
          return;
        }
      } else if (k === FEATURE_REFRACT_PILLAR) {
        if (
          this.tryEmitContextualTip(
            TIP_BIT_PILLAR,
            'pillar',
            '发现掩体·折光棱柱',
            '躲在晶柱后挡住敌弹，我方主炮穿过晶柱会分裂成 3 道增伤折射束！',
          )
        ) {
          this.contextualTipCooldown = 1.2;
          return;
        }
      } else if (k === FEATURE_VOID_RIFT) {
        if (
          this.tryEmitContextualTip(
            TIP_BIT_RIFT,
            'rift',
            '发现敌方·虚空裂隙',
            '集中火力打爆红紫漩涡可阻止刷怪，并直接掉落潮晶与星尘碎屑！',
          )
        ) {
          this.contextualTipCooldown = 1.2;
          return;
        }
      } else if (k === FEATURE_SLIPSTREAM) {
        if (
          this.tryEmitContextualTip(
            TIP_BIT_SLIPSTREAM,
            'slipstream',
            '发现友方·超导加速环',
            '穿过青绿加速环立即刷新冲刺冷却，并获得 3 秒移速射速爆发！',
          )
        ) {
          this.contextualTipCooldown = 1.2;
          return;
        }
      } else if (k === FEATURE_DROP_POD) {
        if (
          this.tryEmitContextualTip(
            TIP_BIT_DROP_POD,
            'dropPod',
            '发现空投·星港补给舱',
            '靠近或击碎金色补给舱，直接爆出回血晶球、大量经验与星尘碎屑！',
          )
        ) {
          this.contextualTipCooldown = 1.2;
          return;
        }
      }
    }

    // 2. Scan visible polarized enemy projectiles
    if ((this.contextualTipsShownMask & TIP_BIT_POLARITY_BULLET) === 0) {
      const eb = this.enemyBullets;
      for (let b = 0; b < eb.count; b++) {
        if (eb.reflected[b] !== 0 || eb.polarity[b] === POLARITY_NONE) continue;
        if (Math.abs(eb.x[b] - cx) <= visW && Math.abs(eb.y[b] - cy) <= visH) {
          if (
            this.tryEmitContextualTip(
              TIP_BIT_POLARITY_BULLET,
              'polarityBullet',
              '发现双极极性弹幕',
              '按 Q 切到相同颜色（炽金/冰青）直接吃弹充能并发射追踪反击光矛！',
            )
          ) {
            this.contextualTipCooldown = 1.2;
            return;
          }
        }
      }
    }
  }
}
