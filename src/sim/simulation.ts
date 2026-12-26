import { SoundSynth } from '../audio/synth.ts';
import {
  ALL_BOSS_TEMPLATES,
  BossDef,
  CAMPAIGN_FINAL_WAVE,
  getWaveConfig,
  WaveConfig,
} from '../config/bosses.ts';
import {
  ChallengeId,
  ChallengeModifiers,
  computeChallengeModifiers,
  getHullDef,
  HullId,
  InterceptorHullDef,
  pickWaveAnomaly,
  WaveAnomalyDef,
} from '../config/challenges.ts';
import {
  computeMetaBonusesFromLevels,
  createDefaultMetaLevels,
  MetaBonuses,
} from '../config/metaUpgrades.ts';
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
  BULLET_NEEDLE,
  BULLET_PIERCE,
  BulletPool,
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
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  ParticlePool,
  PickupPool,
  PrismMinePool,
  ShockwavePool,
  TETHER_AEGIS,
  TETHER_TWIN,
  TrailPool,
} from './pools.ts';
import {
  calcPulseFriendlyBlastDamage,
  calcSniperBoltDamage,
  computeSniperOrbitAngle,
  ENEMY_BEHAVIOR_CONFIG,
  ENEMY_BULLET_BOSS_LANCE,
  ENEMY_BULLET_BOSS_ORB,
  ENEMY_BULLET_SNIPER,
  EnemyBulletHitCallback,
  EnemyBulletPool,
  EnemyTelegraphPool,
  isFrontShieldBlocking,
  TELEGRAPH_BOSS_BEAM,
  TELEGRAPH_DART_DASH,
  TELEGRAPH_SNIPER_AIM,
} from './enemyProjectiles.ts';
import { GRID_MASK, GRID_SHIFT, SpatialHashGrid } from './spatialHash.ts';
import {
  getCritBonusFromBuild,
  VfxBladePositionsView,
  VfxDamageSource,
  VfxSystemManager,
} from './vfxSystems.ts';

export const ARENA_RADIUS = 2150;
export const PLAYER_RADIUS = 18;

export type GameMode = 'title' | 'playing' | 'levelup' | 'paused' | 'victory' | 'gameover';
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

const MAX_DETONATIONS_PER_FRAME = 140;
const MAX_SPLITS_PER_FRAME = 48;
const MAX_PULSE_DEATHS_PER_FRAME = 32;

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

export class GameSimulation {
  mode: GameMode = 'title';
  endless = false;
  simTime = 0;
  runTime = 0;
  hitStopTimer = 0;

  // Camera
  camX = 0;
  camY = 0;
  shakeTrauma = 0;
  screenShakeScale = DEFAULT_VISUAL_SETTINGS.screenShake;
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  viewHalfW = 640;
  viewHalfH = 360;

  // Progression & Wave/Boss Cadence
  runSeed = 1;
  level = 1;
  xp = 0;
  xpToNext = 115;
  kills = 0;
  wave = 1;
  waveElapsed = 0;
  waveKills = 0;
  phaseIndex = 0;
  bossesDefeated = 0;
  coresDestroyed = 0;
  activeCoreIndex = -1;
  activeBossDef: BossDef | null = null;
  bossShieldSegments = 0;
  private bossPhaseIdx = 0;
  private bossAttackTimer = 3.2;
  private bossVolleyTimer = 2.6;
  private bossVolleySpin = 0;

  // Meta Bonuses, Loadout (Hull + Challenge Protocols), Wave Anomalies & Starter Drafts
  metaBonuses: MetaBonuses = DEFAULT_META_BONUSES;
  selectedHullId: HullId = 'prism01';
  activeHullDef: InterceptorHullDef = getHullDef('prism01');
  activeChallengeIds: ChallengeId[] = [];
  challengeMods: ChallengeModifiers = computeChallengeModifiers([]);
  activeAnomaly: WaveAnomalyDef | null = null;
  bonusRunShards = 0;
  private treasureCrystalId = -1;
  private hyperOmegaWaveTimer = 3.2;
  private gravWarpRippleTimer = 2.4;
  private walletShards = 0;
  private pendingStarterDrafts = 0;
  isStarterDraftActive = false;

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

  // Spawning & build accumulators
  private spawnAccum = 0;
  private wallTimer = 3.0;
  private vampKillAccum = 0;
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

  readonly player: PlayerState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: 100,
    maxHp: 100,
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
  private readonly bladeX = new Float32Array(12);
  private readonly bladeY = new Float32Array(12);
  private bladeCountActive = 0;
  private bladeRadiusActive = 94;
  private readonly vfxBladesView: { x: Float32Array; y: Float32Array; count: number };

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
  private readonly hudActiveUpgrades: MutableHudActiveUpgrade[];
  private readonly hudSnapshot: MutableHudSnapshot;

  private readonly audio: SoundSynth;
  private theme: ThemePalette;

  constructor(audio: SoundSynth, initialTheme: ThemePalette) {
    this.audio = audio;
    this.theme = initialTheme;

    this.onEnemyBulletHit = (damage, hitX, hitY) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 220 + Math.random() * 240;
        this.particles.spawn(hitX, hitY, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.2, 0.24, 1.0, 0.45, 0.2, 0.98, PARTICLE_SPARK);
      }
      this.damagePlayer(damage);
    };

    this.vfxBladesView = { x: this.bladeX, y: this.bladeY, count: 0 };

    this.vfxCtx = {
      player: this.player,
      enemies: this.enemies,
      grid: this.grid,
      particles: this.particles,
      shockwaves: this.shockwaves,
      bullets: this.bullets,
      build: this.build,
      damageMult: 1,
      critChance: 0.05,
      critMult: 1.65,
      vfxAmp: 1,
      damageEnemy: (enemyIdx: number, damage: number, isCrit: boolean) => {
        if (enemyIdx < 0 || enemyIdx >= this.enemies.count) return;
        if (this.enemies.hp[enemyIdx] <= 0) return;
        const vuln = this.vfx.getEnemyVulnMultiplier(enemyIdx, this.enemies.id[enemyIdx]);
        const shieldMult = (this.enemies.flags[enemyIdx] & FLAG_AEGIS_SHIELDED) !== 0 ? 0.6 : 1.0;
        this.enemies.hp[enemyIdx] -= damage * vuln * shieldMult;
        const flashAmt = isCrit ? 1.0 : 0.72;
        if (this.enemies.hitFlash[enemyIdx] < flashAmt) {
          this.enemies.hitFlash[enemyIdx] = flashAmt;
        }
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
      hp: 100,
      maxHp: 100,
      hpRegen: 0,
      xp: 0,
      xpToNext: 115,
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

    this.startTitleDemo();
  }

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

  setRunLoadout(hullId: HullId, activeChallenges: readonly ChallengeId[]): void {
    this.selectedHullId = hullId;
    this.activeHullDef = getHullDef(hullId);
    this.activeChallengeIds = [...activeChallenges];
    this.challengeMods = computeChallengeModifiers(this.activeChallengeIds);
  }

  getRunShardMultiplier(): number {
    return this.challengeMods.shardBonusMult;
  }

  getBonusRunShards(): number {
    return Math.max(0, Math.floor(this.bonusRunShards));
  }

  private isEffectiveBossWave(waveNumber: number): boolean {
    const interval = Math.max(2, this.challengeMods.bossEveryNWaves);
    const w = Math.floor(waveNumber);
    return w >= interval && w % interval === 0;
  }

  private getEffectiveWavesUntilBoss(waveNumber: number): number {
    const interval = Math.max(2, this.challengeMods.bossEveryNWaves);
    const w = Math.max(1, Math.floor(waveNumber));
    if (this.isEffectiveBossWave(w)) return 0;
    return interval - (w % interval);
  }

  private getEffectiveBossForWave(waveNumber: number): BossDef | null {
    if (!this.isEffectiveBossWave(waveNumber)) return null;
    const baseCfg = getWaveConfig(waveNumber, this.runSeed);
    let boss = baseCfg.boss;
    if (!boss) {
      // Boss Rush (`bossEveryNWaves = 2`) on non-multiple-of-3 waves: synthesize tier-scaled boss!
      const idx = Math.abs((waveNumber * 5 + this.runSeed) % ALL_BOSS_TEMPLATES.length);
      const tmpl = ALL_BOSS_TEMPLATES[idx];
      const hpScale = Math.max(0.75, waveNumber / Math.max(3, tmpl.wave));
      boss = {
        ...tmpl,
        wave: waveNumber,
        hp: Math.round(tmpl.hp * hpScale),
      };
    }
    if (this.challengeMods.bossExtraShields > 0) {
      boss = {
        ...boss,
        shieldSegments: boss.shieldSegments + this.challengeMods.bossExtraShields,
      };
    }
    return boss;
  }

  private maybeStartWaveAnomaly(waveNumber: number, isBossWave: boolean): void {
    this.activeAnomaly = null;
    this.treasureCrystalId = -1;
    if (this.mode !== 'playing') return;

    const always = this.challengeMods.alwaysAnomaly;
    if (!always && (isBossWave || waveNumber < 2)) return;

    if (!always) {
      const hash = ((waveNumber * 97 + this.runSeed * 13) >>> 0) % 100;
      if (waveNumber !== 2 && hash >= 55) return;
    }

    const anomaly = pickWaveAnomaly(waveNumber, this.runSeed);
    this.activeAnomaly = anomaly;
    this.gravWarpRippleTimer = 1.6;
    this.onAnomalyStart?.(anomaly);

    if (anomaly.effects.spawnTreasureCrystal) {
      this.spawnTreasureCrystal(waveNumber);
    }
  }

  private spawnTreasureCrystal(waveNumber: number): void {
    const a = Math.random() * Math.PI * 2;
    const dist = 340 + Math.random() * 140;
    let sx = this.player.x + Math.cos(a) * dist;
    let sy = this.player.y + Math.sin(a) * dist;
    const d = Math.hypot(sx, sy);
    if (d > ARENA_RADIUS - 120) {
      const s = (ARENA_RADIUS - 120) / d;
      sx *= s;
      sy *= s;
    }
    const cfg = getWaveConfig(waveNumber, this.runSeed);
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
      this.enemies.actionState[idx] = 0.65;
      this.shockwaves.spawn(sx, sy, 18, 220, 14, 0.45, 1.0, 0.84, 0.34, 0.96);
      this.vfx.spawnPhotonWave(sx, sy, 260, 0.72, 1.0, 0.84, 0.34, 3.5);
      this.emitSpaceRipple(sx, sy, 320, 0.92, 0.13, true);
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

  getActiveBladePositions(): { x: Float32Array; y: Float32Array; count: number; radius: number } {
    return {
      x: this.bladeX,
      y: this.bladeY,
      count: this.bladeCountActive,
      radius: this.bladeRadiusActive,
    };
  }

  getChainMultiplier(): number {
    if (this.chainCount <= 0) return 1;
    const step = 12;
    return 1 + Math.floor(this.chainCount / step);
  }

  getChainDamageBonus(): number {
    const mult = this.getChainMultiplier();
    const perTier = 0.065 + this.build.chainAmp * 0.025;
    return 1 + Math.min(2.6, (mult - 1) * perTier);
  }

  getGlobalDamageMult(): number {
    return (
      this.metaBonuses.damageMult *
      this.activeHullDef.stats.damageMult *
      this.challengeMods.playerDamageMult *
      (1 + this.build.infFirepower * 0.14 + this.build.infOverdrive * 0.1)
    );
  }

  getUpgradeChoiceCount(): number {
    return Math.min(6, 3 + this.metaBonuses.upgradeChoiceBonus + this.build.choiceExpand);
  }

  getSkillRadiusMult(): number {
    const anomalyAoe = this.activeAnomaly ? this.activeAnomaly.effects.aoeRadiusMult : 1.0;
    return (
      this.metaBonuses.vfxRadiusMult *
      this.activeHullDef.stats.aoeRadiusMult *
      anomalyAoe *
      (1 + this.build.infResonance * 0.08)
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

  getCritChance(): number {
    const buildBonus = getCritBonusFromBuild(this.build);
    const anomalyCrit = this.activeAnomaly ? this.activeAnomaly.effects.critNovaBonusChance : 0;
    return Math.min(
      0.98,
      0.05 +
        this.metaBonuses.critChanceBonus +
        buildBonus.critChanceBonus +
        this.build.infCrit * 0.05 +
        anomalyCrit,
    );
  }

  getCritMult(): number {
    const buildBonus = getCritBonusFromBuild(this.build);
    return (
      1.65 +
      this.metaBonuses.critDamageBonus +
      buildBonus.critMultBonus +
      this.challengeMods.playerCritDamageBonus +
      this.build.armorBreaker * 0.14 +
      this.build.infFirepower * 0.15 +
      this.build.infCrit * 0.3
    );
  }

  getFireInterval(): number {
    const anomalyTempo = this.activeAnomaly ? this.activeAnomaly.effects.playerTempoMult : 1.0;
    const rateMult =
      this.metaBonuses.fireRateMult *
      this.challengeMods.tempoMult *
      anomalyTempo *
      Math.pow(1.2, this.build.fireRate) *
      (1 + this.build.infHaste * 0.1) *
      (this.overdriveActive ? 1.6 + this.build.overdrive * 0.08 : 1.0);
    return Math.max(0.032, 0.21 / rateMult);
  }

  getPrimaryDamage(): number {
    return (
      (18 + this.build.pierce * 5 + this.level * 1.4) *
      this.getGlobalDamageMult() *
      this.getChainDamageBonus()
    );
  }

  getMoveSpeed(): number {
    const anomalyTempo = this.activeAnomaly ? this.activeAnomaly.effects.playerTempoMult : 1.0;
    return (
      (305 + this.build.hull * 10 + this.build.infHaste * 12) *
      this.metaBonuses.moveSpeedMult *
      this.activeHullDef.stats.moveSpeedMult *
      this.challengeMods.tempoMult *
      anomalyTempo *
      (this.overdriveActive ? 1.18 : 1.0)
    );
  }

  getWaveProgress(): number {
    const cfg = getWaveConfig(this.wave);
    if (this.isEffectiveBossWave(this.wave)) {
      if (this.activeCoreIndex >= 0 && this.activeCoreIndex < this.enemies.count) {
        return Math.max(0, Math.min(1, this.enemies.hp[this.activeCoreIndex] / Math.max(1, this.enemies.maxHp[this.activeCoreIndex])));
      }
      return 1;
    }
    const killFrac = cfg.killTarget > 0 ? Math.min(1, this.waveKills / cfg.killTarget) : 0;
    const effDuration = Math.max(
      cfg.minDurationSec,
      cfg.durationSec - (cfg.durationSec - cfg.minDurationSec) * killFrac,
    );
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
    snap.anomaly = this.activeAnomaly
      ? {
          id: this.activeAnomaly.id,
          name: this.activeAnomaly.name,
          glyph: this.activeAnomaly.glyph,
          accentColor: this.activeAnomaly.accentColor,
          plainSummary: this.activeAnomaly.plainSummary,
        }
      : null;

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
    snap.hpRegen = this.metaBonuses.hpRegenPerSec;
    snap.xp = this.xp;
    snap.xpToNext = this.xpToNext;
    snap.level = this.level;
    snap.kills = this.kills;
    const liveRunShards =
      this.mode === 'title'
        ? 0
        : calcRunShardsReward({
            wave: this.wave,
            bossesDefeated: this.bossesDefeated,
            kills: this.kills,
            maxChain: this.maxChain,
            shardGainMult: this.getShardGainMult() * this.getRunShardMultiplier(),
          }) + this.getBonusRunShards();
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

  startTitleDemo(): void {
    this.resetCommon(DEFAULT_META_BONUSES);
    this.mode = 'title';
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

  startNewRun(metaBonuses: MetaBonuses = DEFAULT_META_BONUSES, walletShards?: number): void {
    if (walletShards !== undefined) {
      this.walletShards = Math.max(0, Math.floor(walletShards));
    }
    this.runSeed = ((Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0) || 1;
    this.resetCommon(metaBonuses);
    this.mode = 'playing';
    this.wallTimer = 3.2;
    this.pendingStarterDrafts = metaBonuses.starterDraftPicks;
    this.seedInitialSwarm(145, 320, 920);
    const waveCfg = getWaveConfig(1, this.runSeed);
    const bossEvery = this.challengeMods.bossEveryNWaves;
    const tierNote =
      this.challengeMods.activeCount > 0
        ? ` · ${this.challengeMods.difficultyTierLabel} ×${this.challengeMods.shardBonusMult.toFixed(2)}`
        : '';
    this.onBanner?.(
      waveCfg.label,
      `${this.activeHullDef.name}${tierNote} · 每 ${bossEvery} 波降临首领`,
      'default',
    );
    this.maybeStartWaveAnomaly(1, false);
  }

  continueEndless(): void {
    this.endless = true;
    this.mode = 'playing';
    this.wave += 1;
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 55);
    this.player.invulnTimer = 1.8;
    const waveCfg = getWaveConfig(this.wave, this.runSeed);
    this.onBanner?.(waveCfg.label, '进入无尽狂潮 · 光潮与首领强度持续攀升', 'default');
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
    this.xpToNext = 115;
    this.kills = 0;
    this.wave = 1;
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.phaseIndex = 0;
    this.bossesDefeated = 0;
    this.coresDestroyed = 0;
    this.activeCoreIndex = -1;
    this.activeBossDef = null;
    this.bossShieldSegments = 0;
    this.bossPhaseIdx = 0;
    this.bossAttackTimer = 3.2;
    this.bossVolleyTimer = 2.6;
    this.bossVolleySpin = 0;
    this.pendingStarterDrafts = 0;
    this.isStarterDraftActive = false;
    this.autoTargetActive = false;
    this.autoTargetId = -1;
    this.splitQueueCount = 0;
    this.hatchQueueCount = 0;
    this.sawDeathCount = 0;
    this.gravDeathCount = 0;
    this.minelayerDeathCount = 0;
    this.pulseDeathCount = 0;
    this.bossSerpentCount = 0;

    this.chainCount = 0;
    this.maxChain = 0;
    this.chainTimer = 0;
    this.chainMaxTimer = 3.2;
    this.overdriveCharge = 0;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.overdriveDuration = 10 * this.activeHullDef.stats.overdriveDurationMult;
    this.activeAnomaly = null;
    this.bonusRunShards = 0;
    this.treasureCrystalId = -1;
    this.hyperOmegaWaveTimer = 3.2;
    this.gravWarpRippleTimer = 2.4;

    this.spawnAccum = 0;
    this.wallTimer = 4.5;
    this.vampKillAccum = 0;
    this.encounteredKindsMask = 0;
    this.lastChainRippleAt = -10;
    this.pendingBossAttack = false;
    this.pendingBossVolley = false;

    const startMaxHp = Math.max(
      25,
      Math.round(
        (100 + metaBonuses.maxHpBonus + this.activeHullDef.stats.maxHpBonus) *
          this.challengeMods.playerHpMult,
      ),
    );
    this.player.x = 0;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = -Math.PI * 0.5;
    this.player.hp = startMaxHp;
    this.player.maxHp = startMaxHp;
    this.player.invulnTimer = 1.2;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashMaxCooldown = Math.max(
      0.55,
      2.2 * metaBonuses.dashCooldownMult * this.activeHullDef.stats.dashCooldownMult,
    );
    this.player.dashDirX = 1;
    this.player.dashDirY = 0;
    this.player.fireTimer = 0;
    this.player.bladeAngle = 0;
    this.player.trailTimer = 0;
    this.player.hitFlash = 0;

    resetBuildLevels(this.build);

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
  }

  private seedInitialSwarm(count: number, minR: number, maxR: number): void {
    const waveCfg = getWaveConfig(this.mode === 'title' ? 7 : this.wave, this.runSeed);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      this.spawnSingleEnemy(x, y, waveCfg);
    }
  }

  applyUpgrade(id: UpgradeId): void {
    const def = UPGRADE_MAP[id];
    this.build[id] += 1;
    if (id === 'hull') {
      this.player.maxHp += 25;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
    } else if (id === 'infHull') {
      this.player.maxHp += 30;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
    } else if (id === 'dashWave') {
      this.player.dashMaxCooldown = Math.max(
        0.55,
        2.2 *
          this.metaBonuses.dashCooldownMult *
          this.activeHullDef.stats.dashCooldownMult *
          Math.pow(0.85, this.build.dashWave),
      );
    } else if (id === 'chainAmp') {
      this.chainMaxTimer = 3.2 + this.build.chainAmp * 0.7;
    } else if (id === 'overdrive') {
      this.overdriveDuration =
        (10 + this.build.overdrive * 1.8) * this.activeHullDef.stats.overdriveDurationMult;
    }

    if (def.isFusion) {
      this.audio.playSynergyFusion();
      this.addTrauma(0.36);
      this.onChroma?.(0.014);
      // Glorious 3-ring prismatic radial fusion burst (Cyan / Gold / Magenta) + gravitational space ripple
      this.shockwaves.spawn(this.player.x, this.player.y, 18, 420, 24, 0.54, 1.0, 0.86, 0.28, 1.0);
      this.shockwaves.spawn(this.player.x, this.player.y, 12, 330, 18, 0.44, 0.28, 0.96, 1.0, 0.96);
      this.shockwaves.spawn(this.player.x, this.player.y, 8, 250, 14, 0.36, 1.0, 0.28, 0.88, 0.94);
      this.vfx.spawnPhotonWave(this.player.x, this.player.y, 460, 0.84, 1.0, 0.86, 0.32, 4.0);
      this.emitSpaceRipple(this.player.x, this.player.y, 480, 1.08, 0.14, true);
      this.vfx.starbursts.spawn(this.player.x, this.player.y, 210, 0, 0.52, 1.0, 0.92, 0.38);
      this.vfx.starbursts.spawn(this.player.x, this.player.y, 150, Math.PI * 0.25, 0.42, 0.36, 0.96, 1.0);
      const pairNames = def.fusionPair
        ? `${UPGRADE_MAP[def.fusionPair[0]].name} × ${UPGRADE_MAP[def.fusionPair[1]].name}`
        : '双技协同高阶进化';
      this.onBanner?.(`✦ 融合进化 · ${def.name}`, `${pairNames} 已完成高阶融合！`, 'fusion');
    } else {
      this.audio.playCardSelect();
    }
    this.isStarterDraftActive = false;
    if (this.mode === 'levelup') {
      if (this.pendingStarterDrafts > 0) {
        this.pendingStarterDrafts -= 1;
        this.isStarterDraftActive = true;
        const nextChoices = this.rollUpgradeChoices();
        if (nextChoices.length > 0) {
          this.onLevelUpChoices?.(nextChoices, true);
          return;
        }
      }
      this.mode = 'playing';
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.75);
      const sw = this.theme.shockwaveColor;
      this.shockwaves.spawn(this.player.x, this.player.y, 14, 210, 14, 0.35, sw[0], sw[1], sw[2], 0.9);
    }
  }

  triggerOverdrive(): boolean {
    if (this.mode !== 'playing') return false;
    if (this.overdriveActive || this.overdriveCharge < 100) return false;
    this.overdriveActive = true;
    this.overdriveTimer = this.overdriveDuration;
    this.overdriveCharge = 100;
    this.addTrauma(0.42);
    this.audio.playOverdrive();
    const c = this.theme.overdriveAura;
    // Prismatic 3-ring radial Overdrive surge across the arena
    this.shockwaves.spawn(this.player.x, this.player.y, 24, 520, 28, 0.54, c[0], c[1], c[2], 1.0);
    this.shockwaves.spawn(this.player.x, this.player.y, 14, 390, 20, 0.44, 0.34, 0.96, 1.0, 0.96);
    this.shockwaves.spawn(this.player.x, this.player.y, 8, 280, 14, 0.36, 1.0, 0.88, 0.34, 0.94);
    this.syncVfxContext(false);
    this.vfx.onOverdrivePulse(this.player.x, this.player.y, this.vfxCtx);
    this.carveShockwave(
      this.player.x,
      this.player.y,
      340 * this.getSkillRadiusMult(),
      (42 + this.level * 5) * this.getGlobalDamageMult() * this.metaBonuses.vfxPowerMult,
      580,
      true,
    );
    this.enemyBullets.clearRadius(this.player.x, this.player.y, 420);
    this.onDistortion?.(this.player.x, this.player.y, 480, 0.072);
    this.emitSpaceRipple(this.player.x, this.player.y, 560, 1.18, 0.88, true);
    this.onChroma?.(0.013);
    this.onBanner?.('棱镜过载', '潮涌倍增 · 全武器超频与特技爆发', 'default');
    return true;
  }

  private syncVfxContext(isDemo: boolean): void {
    const ctx = this.vfxCtx;
    ctx.damageMult = this.getGlobalDamageMult() * this.metaBonuses.vfxPowerMult * this.getChainDamageBonus();
    ctx.critChance = this.getCritChance();
    ctx.critMult = this.getCritMult();
    ctx.vfxAmp = (this.metaBonuses.vfxPowerMult + this.getSkillRadiusMult()) * 0.5;
    ctx.theme = this.theme;
    ctx.simTime = this.simTime;
    ctx.overdriveActive = this.overdriveActive;
    ctx.isDemo = isDemo;
    this.vfxBladesView.count = this.bladeCountActive;
  }

  step(rawDt: number, input: InputState): void {
    const dt = Math.min(rawDt, 0.05);
    this.simTime += dt;

    if (this.mode !== 'playing' && this.mode !== 'title') {
      this.updateShake(dt);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateShake(dt);
      return;
    }

    const isDemo = this.mode === 'title';
    if (!isDemo) {
      this.runTime += dt;
      // Trigger queued Vanguard starter free draft picks shortly after entering arena
      if (this.pendingStarterDrafts > 0 && this.runTime >= 0.14) {
        this.pendingStarterDrafts -= 1;
        this.isStarterDraftActive = true;
        const choices = this.rollUpgradeChoices();
        if (choices.length > 0) {
          this.mode = 'levelup';
          this.audio.playLevelUp();
          this.onLevelUpChoices?.(choices, true);
          return;
        }
      }
      // Passive hull armor self-regen from Starport meta upgrade
      if (this.metaBonuses.hpRegenPerSec > 0 && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.metaBonuses.hpRegenPerSec * dt);
      }
    }

    // 1. Spawn tidal waves & wave Boss before building the spatial hash
    this.audio.setListener(this.camX, this.viewHalfW);
    this.updateSpawning(dt, isDemo);

    // 2. Rebuild spatial hash grid from all live enemies (remains 100% valid through step 9)
    this.rebuildSpatialHash();

    // Sync zero-GC VFX context before player/bullets/VFX run
    this.syncVfxContext(isDemo);

    // 3. Update player (or title autopilot) — dash/overdrive shockwaves use valid grid
    if (isDemo) {
      this.updateDemoPlayer(dt);
    } else {
      this.updatePlayer(dt, input);
    }

    // 4. Update Overdrive & Chain decay
    this.updateTimers(dt, isDemo);

    // 5. Weapons: auto-fire & spinning blades
    this.updateWeapons(dt, input, isDemo);

    // 6. Bullets & collision (triggers crit starburst, chain lightning, split prism)
    this.updateBullets(dt);

    // 6b. Update all Zero-GC VFX Systems + Enemy Warning Lasers, Projectiles & Prism Mines
    const vfxDt = dt * this.activeHullDef.stats.skillTriggerRateMult * this.challengeMods.tempoMult;
    this.vfx.update(vfxDt, this.vfxCtx);

    // Hyper-Omega Hull innate periodic optical photon wavefront!
    if (!isDemo && this.activeHullDef.stats.innatePrismWave) {
      this.hyperOmegaWaveTimer -= dt * this.challengeMods.tempoMult;
      if (this.hyperOmegaWaveTimer <= 0) {
        this.hyperOmegaWaveTimer = this.overdriveActive ? 2.2 : 3.6;
        const rad = 250 * this.getSkillRadiusMult();
        this.vfx.spawnPhotonWave(this.player.x, this.player.y, rad, 0.68, 1.0, 0.36, 0.84, 3.5);
        this.emitSpaceRipple(this.player.x, this.player.y, rad * 1.15, 0.76, 0.88, false);
        this.carveShockwave(this.player.x, this.player.y, rad, (22 + this.level * 2.5) * this.getGlobalDamageMult(), 360, false);
        this.enemyBullets.clearRadius(this.player.x, this.player.y, rad * 0.7);
      }
    }

    // GravWarp Wave Anomaly: periodic arena space-time ripples!
    if (!isDemo && this.activeAnomaly && this.activeAnomaly.effects.rippleFreqMult > 1.05) {
      this.gravWarpRippleTimer -= dt;
      if (this.gravWarpRippleTimer <= 0) {
        this.gravWarpRippleTimer = 2.6;
        const a = Math.random() * Math.PI * 2;
        const rx = this.player.x + Math.cos(a) * (160 + Math.random() * 200);
        const ry = this.player.y + Math.sin(a) * (160 + Math.random() * 200);
        this.vfx.spawnPhotonWave(rx, ry, 320, 0.78, 0.73, 0.42, 1.0, 3.5);
        this.emitSpaceRipple(rx, ry, 360, 0.88, 0.74, false);
      }
    }

    this.enemyTelegraphs.update(dt);
    this.enemyBullets.update(
      dt * this.challengeMods.enemyBulletSpeedMult,
      this.player.x,
      this.player.y,
      PLAYER_RADIUS,
      this.player.invulnTimer > 0 || isDemo,
      ARENA_RADIUS,
      this.onEnemyBulletHit,
    );
    this.updatePrismMines(dt, isDemo);

    // 7. Contagion fuse detonation pass
    this.updateContagionDetonations(dt);

    // 8. Spread contagion from freshly killed enemies (spatial hash still valid!)
    this.spreadContagionFromDead(isDemo);

    // 9. Move live enemies with fluid separation & player collision (spatial hash still valid!)
    this.updateEnemiesMovement(dt, isDemo);

    // 10. Compact dead enemies, award kills/XP/bosses & spawn bursts
    this.sweepDeadEnemies(isDemo);

    // 11. Resolve deferred post-compaction spawns & AoE pulses safely
    if (this.pulseDeathCount > 0) {
      const pCol = this.theme.enemyPulse;
      const pvCfg = ENEMY_BEHAVIOR_CONFIG.pulseVortex;
      const pulseDmg =
        calcPulseFriendlyBlastDamage(this.wave) * this.getGlobalDamageMult() * this.getChainDamageBonus();
      for (let p = 0; p < this.pulseDeathCount; p++) {
        const px = this.pulseDeathX[p];
        const py = this.pulseDeathY[p];
        this.shockwaves.spawn(px, py, 14, pvCfg.deathBlastRadius, 14, 0.38, pCol[0], pCol[1], pCol[2], 0.96);
        this.carveLinearRadius(
          px,
          py,
          pvCfg.deathBlastRadius,
          pulseDmg,
          pvCfg.deathBlastKnockback,
          pvCfg.deathChainTrigger,
        );
        this.onDistortion?.(px, py, pvCfg.deathBlastRadius * 1.2, 0.048);
        if (p === 0) this.onChroma?.(0.007);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 240 + Math.random() * 260;
          this.particles.spawn(px, py, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.5, 0.3, pCol[0], pCol[1], pCol[2], 0.98, PARTICLE_SPARK);
        }
      }
      this.pulseDeathCount = 0;
    }

    if (this.splitQueueCount > 0) {
      const waveCfg = getWaveConfig(isDemo ? 7 : this.wave, this.runSeed);
      const smCfg = ENEMY_BEHAVIOR_CONFIG.splitterMatrix;
      for (let s = 0; s < this.splitQueueCount; s++) {
        const sx = this.splitQueueX[s];
        const sy = this.splitQueueY[s];
        const mites = smCfg.miteCountMin + (s & 1); // 4 or 5 fast homing shard-mites
        for (let m = 0; m < mites; m++) {
          const ma = (m / mites) * Math.PI * 2 + Math.random() * 0.45;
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
          this.particles.spawn(
            sx,
            sy,
            Math.cos(ma) * (burst * 1.15),
            Math.sin(ma) * (burst * 1.15),
            ma,
            0,
            5.0,
            0.26,
            sp[0],
            sp[1],
            sp[2],
            0.96,
            PARTICLE_SPARK,
          );
        }
      }
      this.splitQueueCount = 0;
    }

    // Octo Hive periodic hatching of 2-3 fast miniature triangle swarmers
    if (this.hatchQueueCount > 0) {
      const waveCfg = getWaveConfig(isDemo ? 7 : this.wave, this.runSeed);
      for (let h = 0; h < this.hatchQueueCount; h++) {
        const hx = this.hatchQueueX[h];
        const hy = this.hatchQueueY[h];
        const brood = 2 + (h & 1);
        for (let m = 0; m < brood; m++) {
          const a = (m / brood) * Math.PI * 2 + Math.random() * 0.6;
          this.enemies.spawn(
            hx + Math.cos(a) * 20,
            hy + Math.sin(a) * 20,
            Math.cos(a) * 240,
            Math.sin(a) * 240,
            14.2,
            Math.max(7, waveCfg.enemyHp * 0.42),
            waveCfg.enemySpeed * 1.52,
            ENEMY_MITE,
            Math.random(),
            a,
            (Math.random() - 0.5) * 6,
          );
        }
        this.shockwaves.spawn(hx, hy, 12, 68, 7, 0.24, 0.36, 0.96, 0.72, 0.78);
      }
      this.hatchQueueCount = 0;
    }

    // Saw Charger death short-range ring blast
    if (this.sawDeathCount > 0) {
      for (let s = 0; s < this.sawDeathCount; s++) {
        const sx = this.sawDeathX[s];
        const sy = this.sawDeathY[s];
        this.shockwaves.spawn(sx, sy, 10, 118, 12, 0.3, 1.0, 0.34, 0.28, 0.94);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          this.particles.spawn(
            sx,
            sy,
            Math.cos(a) * 260,
            Math.sin(a) * 260,
            a,
            8,
            5.2,
            0.26,
            1.0,
            0.42,
            0.22,
            0.96,
            PARTICLE_SPARK,
          );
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

    // Grav Anchor death: reverse knockback shockwave + bright space ripple!
    if (this.gravDeathCount > 0) {
      const blastDmg = (34 + this.wave * 4) * this.getGlobalDamageMult() * this.getChainDamageBonus();
      for (let g = 0; g < this.gravDeathCount; g++) {
        const gx = this.gravDeathX[g];
        const gy = this.gravDeathY[g];
        this.shockwaves.spawn(gx, gy, 18, 250, 16, 0.42, 1.0, 0.84, 0.34, 0.96);
        this.vfx.spawnPhotonWave(gx, gy, 260, 0.62, 1.0, 0.84, 0.34, 3.0);
        this.emitSpaceRipple(gx, gy, 320, 0.88, 0.12, false);
        this.carveLinearRadius(gx, gy, 235, blastDmg, 580, false);
      }
      this.gravDeathCount = 0;
    }

    // Prism Minelayer death: safely disarm/pop nearby prism mines + bright space ripple!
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
            this.shockwaves.spawn(mines.x[k], mines.y[k], 8, 72, 8, 0.24, 0.42, 0.96, 1.0, 0.88);
            this.vfx.starbursts.spawn(mines.x[k], mines.y[k], 52, 0, 0.24, 0.42, 0.96, 1.0);
            mines.swapRemove(k);
            popped++;
          }
        }
        this.shockwaves.spawn(mx, my, 12, popped > 0 ? 185 : 130, 12, 0.32, 0.42, 0.96, 1.0, 0.92);
        this.emitSpaceRipple(mx, my, popped > 0 ? 290 : 210, 0.78, 0.54, false);
      }
      this.minelayerDeathCount = 0;
    }

    if (this.pendingBossAttack && this.activeBossDef) {
      this.pendingBossAttack = false;
      this.spawnBossAttackFormation(
        this.activeBossDef,
        this.pendingBossAttackX,
        this.pendingBossAttackY,
        getWaveConfig(this.wave, this.runSeed),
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

    // 12. Pickups, particles, shockwaves, trails, camera
    this.updatePickups(dt, isDemo);
    this.updateVisualPools(dt);
    this.updateCamera(dt);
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

    if (input.overdrivePressed) {
      this.triggerOverdrive();
    }

    let mx = input.moveX;
    let my = input.moveY;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) {
      mx /= mLen;
      my /= mLen;
    }

    // Trigger Dash
    if (input.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = 0.22;
      p.invulnTimer = Math.max(p.invulnTimer, 0.32);
      p.dashCooldown = p.dashMaxCooldown;
      if (mLen > 0.1) {
        p.dashDirX = mx;
        p.dashDirY = my;
      } else {
        p.dashDirX = Math.cos(p.angle);
        p.dashDirY = Math.sin(p.angle);
      }
      this.audio.playDash();
      this.addTrauma(0.2);
      this.onChroma?.(0.0055);
      const sw = this.theme.playerGlow;
      const waveR = (135 + this.build.dashWave * 36) * this.getSkillRadiusMult();
      this.shockwaves.spawn(p.x, p.y, 14, waveR, 14, 0.28, sw[0], sw[1], sw[2], 0.92);
      this.emitSpaceRipple(
        p.x,
        p.y,
        Math.max(240, waveR * (this.activeHullDef.stats.dashAuroraRipple ? 1.85 : 1.45)),
        this.activeHullDef.stats.dashAuroraRipple ? 0.96 : 0.72,
        0.54,
        true,
      );
      if (this.activeHullDef.stats.dashAuroraRipple) {
        this.vfx.spawnPhotonWave(p.x, p.y, waveR * 1.45, 0.56, 0.24, 0.94, 1.0, 3.5);
      }
      this.vfx.onPlayerDash(p.x, p.y, Math.atan2(p.dashDirY, p.dashDirX), this.vfxCtx);
      // Prism Dash shatters nearby enemy sniper & boss projectiles into glowing sparks!
      const cleared = this.enemyBullets.clearRadius(p.x, p.y, 145);
      if (cleared > 0) {
        if (!this.overdriveActive) {
          this.overdriveCharge = Math.min(
            100,
            this.overdriveCharge + cleared * 2.2 * this.challengeMods.grazeChargeMult,
          );
        }
        const sparkCount = Math.min(18, cleared * 4);
        for (let k = 0; k < sparkCount; k++) {
          const a = (k / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 260 + Math.random() * 260;
          this.particles.spawn(p.x, p.y, Math.cos(a) * spd, Math.sin(a) * spd, a, 0, 5.4, 0.26, 0.45, 0.96, 1.0, 0.98, PARTICLE_SPARK);
        }
      }
      this.carveShockwave(
        p.x,
        p.y,
        waveR,
        (28 + this.build.dashWave * 18) * this.getGlobalDamageMult() * this.getChainDamageBonus(),
        520,
        this.build.dashWave >= 1,
      );
    }

    const baseSpeed = this.getMoveSpeed();
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = 980 * this.metaBonuses.moveSpeedMult;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      this.enemyBullets.clearRadius(p.x, p.y, 82);
      this.carveShockwave(
        p.x,
        p.y,
        (74 + this.build.dashWave * 14) * this.getSkillRadiusMult(),
        (22 + this.build.dashWave * 14) * this.getGlobalDamageMult() * this.getChainDamageBonus(),
        460,
        this.build.dashWave >= 2,
      );

      // Dash exit shockwave
      if (p.dashTimer <= 0) {
        const endR = (165 + this.build.dashWave * 42) * this.getSkillRadiusMult();
        const c = this.theme.shockwaveColor;
        this.shockwaves.spawn(p.x, p.y, 16, endR, 16, 0.32, c[0], c[1], c[2], 0.95);
        this.carveShockwave(
          p.x,
          p.y,
          endR,
          (32 + this.build.dashWave * 22) * this.getGlobalDamageMult() * this.getChainDamageBonus(),
          600,
          true,
        );
      }
    } else {
      const targetVx = mx * baseSpeed;
      const targetVy = my * baseSpeed;
      const accel = Math.min(1, dt * 13);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;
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

    // Aiming: Dedicated Auto-Aim (ON by default so player focuses purely on movement/dodging)
    // or Manual Mouse Aim when toggled off (R)
    if (input.autoAim) {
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

    let bestIdx = -1;
    let bestScoreSq = 760 * 760;

    // 1. Check nearby spatial hash cells for immediate threats & closest enemies (zero GC)
    const searchRad = 520;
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
            if (d2 < urgentDistSq) {
              urgentDistSq = d2;
              urgentIdx = i;
            }
            // Slight stickiness bonus for currently locked target to prevent jitter
            const score = eid[i] === prevId ? d2 * 0.72 : d2;
            if (score < bestScoreSq) {
              bestScoreSq = score;
              bestIdx = i;
            }
          }
          i = next[i];
        }
      }
    }

    // 2. Prioritize active Boss if within comfortable engagement range (unless an enemy is right in player's face!)
    if (
      urgentIdx < 0 &&
      this.activeCoreIndex >= 0 &&
      this.activeCoreIndex < n &&
      ehp[this.activeCoreIndex] > 0 &&
      kind[this.activeCoreIndex] === ENEMY_CORE
    ) {
      const cdx = ex[this.activeCoreIndex] - px;
      const cdy = ey[this.activeCoreIndex] - py;
      if (cdx * cdx + cdy * cdy < 780 * 780) {
        bestIdx = this.activeCoreIndex;
      }
    } else if (urgentIdx >= 0) {
      bestIdx = urgentIdx;
    }

    // 3. Fallback wide stride scan if no enemies within 520px
    if (bestIdx < 0) {
      let farDistSq = 980 * 980;
      const stride = n > 1200 ? (n / 600) | 0 : 1;
      for (let i = 0; i < n; i += stride) {
        if (ehp[i] <= 0) continue;
        const dx = ex[i] - px;
        const dy = ey[i] - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < farDistSq) {
          farDistSq = d2;
          bestIdx = i;
        }
      }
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
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxStep = 22 * dt;
    if (Math.abs(diff) <= maxStep) return targetAngle;
    return fallbackAngle + Math.sign(diff) * maxStep;
  }

  private updateTimers(dt: number, isDemo: boolean): void {
    if (this.chainCount > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) {
        this.chainCount = 0;
        this.chainTimer = 0;
      }
    }

    if (!isDemo && this.overdriveActive) {
      this.overdriveTimer -= dt;
      this.overdriveCharge = Math.max(0, (this.overdriveTimer / this.overdriveDuration) * 100);
      if (this.overdriveTimer <= 0) {
        this.overdriveActive = false;
        this.overdriveTimer = 0;
        this.overdriveCharge = 0;
      }
    }
  }

  private updateSpawning(dt: number, isDemo: boolean): void {
    const waveCfg = getWaveConfig(isDemo ? 8 : this.wave, this.runSeed);
    this.phaseIndex = waveCfg.chapterIndex;

    // Structured Wave -> Boss cadence (active game only, respects Boss Rush protocol & Wave Anomalies!)
    if (!isDemo) {
      const effectiveBossWave = this.isEffectiveBossWave(this.wave);
      if (effectiveBossWave) {
        if (this.activeCoreIndex < 0) {
          const bossDef = this.getEffectiveBossForWave(this.wave);
          if (bossDef) this.spawnBoss(bossDef);
        }
      } else {
        const anomalyWaveTempo = this.activeAnomaly ? this.activeAnomaly.effects.waveTempoMult : 1.0;
        this.waveElapsed += dt * anomalyWaveTempo;
        const killFrac = waveCfg.killTarget > 0 ? Math.min(1, this.waveKills / waveCfg.killTarget) : 0;
        const effDuration = Math.max(
          waveCfg.minDurationSec,
          waveCfg.durationSec - (waveCfg.durationSec - waveCfg.minDurationSec) * killFrac,
        );
        if (this.waveElapsed >= effDuration) {
          this.wave += 1;
          this.waveElapsed = 0;
          this.waveKills = 0;
          this.audio.playWaveClear();
          const nextCfg = getWaveConfig(this.wave, this.runSeed);
          const nextIsBoss = this.isEffectiveBossWave(this.wave);
          const nextBoss = nextIsBoss ? this.getEffectiveBossForWave(this.wave) : null;
          if (nextBoss) {
            this.spawnBoss(nextBoss);
            this.maybeStartWaveAnomaly(this.wave, true);
          } else {
            this.onBanner?.(
              nextCfg.label,
              `距首领还剩 ${this.getEffectiveWavesUntilBoss(this.wave)} 波`,
              'default',
            );
            this.maybeStartWaveAnomaly(this.wave, false);
          }
        }
      }
    }

    const densityBoost = (this.overdriveActive ? 1.85 : 1.0) * this.challengeMods.densityMult;
    const bossCrowdFactor = !isDemo && this.isEffectiveBossWave(this.wave) ? 0.68 : 1.0;
    const targetCap = Math.min(
      MAX_ENEMIES - 256,
      isDemo ? 1750 : Math.round(waveCfg.targetCount * densityBoost * bossCrowdFactor),
    );

    if (this.enemies.count < targetCap) {
      const rate =
        (isDemo ? 240 : waveCfg.spawnPerSec * bossCrowdFactor * this.challengeMods.spawnRateMult) *
        (this.overdriveActive ? 2.15 : 1.0);
      this.spawnAccum += rate * dt;
      const toSpawn = Math.min(140, this.spawnAccum | 0);
      if (toSpawn > 0) {
        this.spawnAccum -= toSpawn;
        this.spawnEdgeCluster(toSpawn, waveCfg);
      }
    }

    // Periodic Tidal Wall surges
    this.wallTimer -= dt * (this.overdriveActive ? 1.65 : 1.0);
    if (this.wallTimer <= 0) {
      this.wallTimer = isDemo ? 3.5 : waveCfg.wallInterval;
      const count = Math.min(
        MAX_ENEMIES - 128 - this.enemies.count,
        Math.round((isDemo ? 210 : waveCfg.wallCount * bossCrowdFactor) * (this.overdriveActive ? 1.45 : 1.0)),
      );
      if (count > 18) {
        this.spawnTidalWall(count, waveCfg);
      }
    }
  }

  private spawnEdgeCluster(count: number, waveCfg: WaveConfig): void {
    const spawnDist = Math.hypot(this.viewHalfW, this.viewHalfH) + 120;
    const baseAngle = Math.random() * Math.PI * 2;
    const arcSpan = 1.6;

    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * arcSpan;
      const r = spawnDist + Math.random() * 260;
      let sx = this.player.x + Math.cos(a) * r;
      let sy = this.player.y + Math.sin(a) * r;
      const d = Math.hypot(sx, sy);
      if (d > ARENA_RADIUS - 30) {
        const s = (ARENA_RADIUS - 30) / d;
        sx *= s;
        sy *= s;
      }
      this.spawnSingleEnemy(sx, sy, waveCfg);
    }
  }

  private spawnTidalWall(count: number, waveCfg: WaveConfig): void {
    const dirAngle = Math.random() * Math.PI * 2;
    const baseDist = Math.hypot(this.viewHalfW, this.viewHalfH) + 160;
    const rows = 4;
    const cols = Math.max(10, Math.floor(count / rows));
    const arcWidth = 1.32;

    for (let r = 0; r < rows; r++) {
      const dist = baseDist + r * 42;
      for (let c = 0; c < cols; c++) {
        const t = cols > 1 ? c / (cols - 1) - 0.5 : 0;
        const a = dirAngle + t * arcWidth + (Math.random() - 0.5) * 0.025;
        let sx = this.player.x + Math.cos(a) * dist;
        let sy = this.player.y + Math.sin(a) * dist;
        const d = Math.hypot(sx, sy);
        if (d > ARENA_RADIUS - 30) {
          const s = (ARENA_RADIUS - 30) / d;
          sx *= s;
          sy *= s;
        }
        this.spawnSingleEnemy(sx, sy, waveCfg);
      }
    }
  }

  private spawnSingleEnemy(x: number, y: number, waveCfg: WaveConfig): void {
    const roll = Math.random();
    let kind = ENEMY_STANDARD;
    let size = 18.5 + Math.random() * 4.5;
    let hp = waveCfg.enemyHp;
    let spd = waveCfg.enemySpeed * (0.9 + Math.random() * 0.22);
    let angVel = (Math.random() - 0.5) * 3.0;

    const cFast = waveCfg.fastChance;
    const cSniper = cFast + waveCfg.sniperChance;
    const cHeavy = cSniper + waveCfg.heavyChance;
    const cSplit = cHeavy + waveCfg.splitterChance;
    const cPulse = cSplit + waveCfg.pulseChance;
    const cStealth = cPulse + waveCfg.stealthKiteChance;
    const cAegis = cStealth + waveCfg.aegisPentagonChance;
    const cSpiral = cAegis + waveCfg.spiralCrossChance;
    const cHive = cSpiral + waveCfg.octoHiveChance;
    const cSaw = cHive + waveCfg.sawChargerChance;
    const cTwin = cSaw + waveCfg.twinOrbitChance;
    const cMine = cTwin + waveCfg.minelayerChance;
    const cBlink = cMine + waveCfg.phaseBlinkerChance;
    const cGrav = cBlink + waveCfg.gravAnchorChance;
    const cBeacon = cGrav + waveCfg.novaBeaconChance;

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
      // Spawn linked Twin Orbit pair!
      const twinHp = hp * 1.65;
      const twinSpd = spd * 1.05;
      const twinSz = 23.5 + Math.random() * 3.0;
      const a0 = Math.random() * Math.PI * 2;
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
      Math.random() * Math.PI * 2,
      angVel,
    );
    this.markEnemyEncountered(kind);
  }

  private spawnBoss(bossDef: BossDef): void {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.min(540, Math.hypot(this.viewHalfW, this.viewHalfH) * 0.72);
    let sx = this.player.x + Math.cos(a) * dist;
    let sy = this.player.y + Math.sin(a) * dist;
    const d = Math.hypot(sx, sy);
    if (d > ARENA_RADIUS - 140) {
      const s = (ARENA_RADIUS - 140) / d;
      sx *= s;
      sy *= s;
    }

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
    );
    if (idx >= 0) {
      this.activeCoreIndex = idx;
      this.activeBossDef = bossDef;
      this.bossShieldSegments = bossDef.shieldSegments;
      this.bossPhaseIdx = 0;
      this.bossAttackTimer = 3.2;
      this.bossVolleyTimer = Math.max(1.8, bossDef.volley.attackInterval * 0.72);
      this.bossVolleySpin = 0;
      if (bossDef.visualShape === 'prism_serpent') {
        this.bossSerpentCount = 9;
        for (let s = 0; s < 9; s++) {
          this.bossSerpentX[s] = sx - Math.cos(a) * s * 36;
          this.bossSerpentY[s] = sy - Math.sin(a) * s * 36;
        }
      } else {
        this.bossSerpentCount = 0;
      }
      this.audio.playCoreSpawn(sx);
      this.addTrauma(0.38);
      const c = bossDef.accentRgba;
      this.shockwaves.spawn(sx, sy, 32, 380, 24, 0.68, c[0], c[1], c[2], 1.0);
      this.vfx.spawnPhotonWave(sx, sy, 480, 0.92, c[0], c[1], c[2], 4.0);
      this.onDistortion?.(sx, sy, 420, 0.056);
      this.emitSpaceRipple(sx, sy, 520, 1.05, 0.92, true);
      this.onBossEncounter?.(bossDef.id);
    }
  }

  private fireBossVolley(boss: BossDef, bx: number, by: number, bossId: number): void {
    const v = boss.volley;
    const c = boss.accentRgba;
    this.bossVolleySpin += v.spiralStepRad;

    // 1. Radial dodgeable spinning prism orb ring (scaled by Bullet Storm protocol!)
    const orbCount = Math.round(
      (v.orbCount + this.bossPhaseIdx * 2) * this.challengeMods.enemyBulletDensityMult,
    );
    for (let k = 0; k < orbCount; k++) {
      const a = this.bossVolleySpin + (k / orbCount) * Math.PI * 2;
      const sx = bx + Math.cos(a) * (boss.radius * 0.92);
      const sy = by + Math.sin(a) * (boss.radius * 0.92);
      this.enemyBullets.spawn(
        sx,
        sy,
        Math.cos(a) * v.orbSpeed,
        Math.sin(a) * v.orbSpeed,
        v.orbRadius,
        v.orbDamage,
        v.orbLife,
        ENEMY_BULLET_BOSS_ORB,
      );
    }

    // 2. Aimed solar lance salvo fan toward player (fairly spaced for dodging / Prism Dash)
    if (v.sniperSalvoCount > 0) {
      const aimBase = Math.atan2(this.player.y - by, this.player.x - bx);
      const count = v.sniperSalvoCount;
      const spread = 0.22;
      const half = (count - 1) * 0.5;
      for (let s = 0; s < count; s++) {
        const a = aimBase + (s - half) * spread;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.95),
          by + Math.sin(a) * (boss.radius * 0.95),
          Math.cos(a) * v.sniperBoltSpeed,
          Math.sin(a) * v.sniperBoltSpeed,
          8.2,
          v.orbDamage + 2,
          2.6,
          ENEMY_BULLET_BOSS_LANCE,
        );
      }
    }

    // 3. Boss beam warning lasers (Wave 6+ Bosses)
    if (v.beamCount > 0) {
      const baseA = Math.atan2(this.player.y - by, this.player.x - bx) + this.bossVolleySpin * 0.4;
      for (let b = 0; b < v.beamCount; b++) {
        const a = baseA + (b / v.beamCount) * Math.PI * 2;
        const ex2 = bx + Math.cos(a) * v.beamLength;
        const ey2 = by + Math.sin(a) * v.beamLength;
        this.enemyTelegraphs.spawn(bx, by, ex2, ey2, v.beamTelegraphSec, TELEGRAPH_BOSS_BEAM, 22, bossId);
      }
    }

    // 4. Special Boss Volley Signatures for the 3 New Mega-Bosses
    if (boss.attackPattern === 'cryo_sovereign') {
      // Secondary staggered ice crystal radial ring
      const count2 = 8 + this.bossPhaseIdx * 2;
      for (let k = 0; k < count2; k++) {
        const a = -this.bossVolleySpin * 0.8 + (k / count2) * Math.PI * 2;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.9),
          by + Math.sin(a) * (boss.radius * 0.9),
          Math.cos(a) * (v.orbSpeed * 0.82),
          Math.sin(a) * (v.orbSpeed * 0.82),
          v.orbRadius * 0.9,
          v.orbDamage,
          v.orbLife + 0.5,
          ENEMY_BULLET_SNIPER,
        );
      }
      this.vfx.spawnPhotonWave(bx, by, 380, 0.72, 0.48, 0.96, 1.0, 3.0);
    } else if (boss.attackPattern === 'photon_valkyrie') {
      // High-speed flank dash with luminous corridor telegraph!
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
          20,
          bossId,
        );
        this.enemies.vx[this.activeCoreIndex] = Math.cos(flankA) * 620;
        this.enemies.vy[this.activeCoreIndex] = Math.sin(flankA) * 620;
        this.emitSpaceRipple(bx, by, 300, 0.78, 0.88, false);
      }
    } else if (boss.attackPattern === 'omega_throne') {
      // Double-spiral counter-rotating gravity orbs + grand optical light wave & space-time ripple!
      const spiralCount = 10 + this.bossPhaseIdx * 2;
      for (let k = 0; k < spiralCount; k++) {
        const a = -this.bossVolleySpin * 1.4 + (k / spiralCount) * Math.PI * 2;
        this.enemyBullets.spawn(
          bx + Math.cos(a) * (boss.radius * 0.95),
          by + Math.sin(a) * (boss.radius * 0.95),
          Math.cos(a) * (v.orbSpeed * 0.74),
          Math.sin(a) * (v.orbSpeed * 0.74),
          v.orbRadius * 1.05,
          v.orbDamage,
          v.orbLife + 0.8,
          ENEMY_BULLET_BOSS_ORB,
        );
      }
      this.vfx.spawnPhotonWave(bx, by, 540, 0.92, 0.88, 0.56, 1.0, 4.5);
      this.emitSpaceRipple(bx, by, 480, 0.96, 0.78, false);
    }

    this.shockwaves.spawn(bx, by, boss.radius * 0.75, 220, 12, 0.34, c[0], c[1], c[2], 0.85);
    this.onDistortion?.(bx, by, 260, 0.035);
  }

  private spawnBossAttackFormation(boss: BossDef, bx: number, by: number, waveCfg: WaveConfig): void {
    const c = boss.accentRgba;
    this.shockwaves.spawn(bx, by, boss.radius * 0.8, 320, 16, 0.48, c[0], c[1], c[2], 0.94);

    if (boss.attackPattern === 'prism_volley') {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + this.simTime;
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
        const a = (k / 5) * Math.PI * 2 + this.simTime * 0.6;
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
        const a = (k / 6) * Math.PI * 2 + this.simTime;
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
        const a = (k / 5) * Math.PI * 2 + this.simTime;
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
      // Twin Seraph summons 2 linked Twin Orbit pairs flanking the player
      for (let pair = 0; pair < 2; pair++) {
        const a = this.simTime + pair * Math.PI;
        const cx = bx + Math.cos(a) * (boss.radius + 64);
        const cy = by + Math.sin(a) * (boss.radius + 64);
        const idxA = this.enemies.spawn(
          cx + 34,
          cy,
          Math.cos(a) * 180,
          Math.sin(a) * 180,
          24,
          waveCfg.enemyHp * 1.45,
          waveCfg.enemySpeed * 1.15,
          ENEMY_TWIN_ORBIT,
          0.2,
          a,
          2.6,
        );
        const idxB = this.enemies.spawn(
          cx - 34,
          cy,
          Math.cos(a) * 180,
          Math.sin(a) * 180,
          24,
          waveCfg.enemyHp * 1.45,
          waveCfg.enemySpeed * 1.15,
          ENEMY_TWIN_ORBIT,
          0.8,
          a + Math.PI,
          -2.6,
        );
        if (idxA >= 0 && idxB >= 0) {
          this.enemies.partnerId[idxA] = this.enemies.id[idxB];
          this.enemies.partnerId[idxB] = this.enemies.id[idxA];
        }
      }
      return;
    }

    if (boss.attackPattern === 'gear_emperor') {
      // Gear Emperor launches radial Saw Chargers
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 46),
          by + Math.sin(a) * (boss.radius + 46),
          Math.cos(a) * 240,
          Math.sin(a) * 240,
          28,
          waveCfg.enemyHp * 1.5,
          waveCfg.enemySpeed * 1.18,
          ENEMY_SAW_CHARGER,
          Math.random(),
          a,
          7.0,
        );
      }
      return;
    }

    if (boss.attackPattern === 'prism_serpent') {
      // Prism Serpent deploys Spiral Cross escorts
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 48),
          by + Math.sin(a) * (boss.radius + 48),
          Math.cos(a) * 210,
          Math.sin(a) * 210,
          29,
          waveCfg.enemyHp * 1.65,
          waveCfg.enemySpeed * 1.0,
          ENEMY_SPIRAL_CROSS,
          Math.random(),
          a,
          4.2,
        );
      }
      return;
    }

    if (boss.attackPattern === 'void_tesseract') {
      // Void Tesseract deploys Aegis Pentagons + Stealth Kites
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + this.simTime * 0.5;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 54),
          by + Math.sin(a) * (boss.radius + 54),
          Math.cos(a) * 160,
          Math.sin(a) * 160,
          32,
          waveCfg.enemyHp * 2.3,
          waveCfg.enemySpeed * 0.9,
          ENEMY_AEGIS_PENTAGON,
          Math.random(),
          a,
          1.2,
        );
        const ka = a + Math.PI * 0.25;
        this.enemies.spawn(
          bx + Math.cos(ka) * (boss.radius + 44),
          by + Math.sin(ka) * (boss.radius + 44),
          Math.cos(ka) * 250,
          Math.sin(ka) * 250,
          25,
          waveCfg.enemyHp * 1.15,
          waveCfg.enemySpeed * 1.38,
          ENEMY_STEALTH_KITE,
          Math.random(),
          ka,
          0,
        );
      }
      return;
    }

    if (boss.attackPattern === 'cryo_sovereign') {
      // Cryo Sovereign spawns protective cryo-hex shields (Aegis Pentagons + Hex Bastions)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + this.simTime * 0.4;
        const kind = (k & 1) === 0 ? ENEMY_AEGIS_PENTAGON : ENEMY_HEAVY;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 54),
          by + Math.sin(a) * (boss.radius + 54),
          Math.cos(a) * 150,
          Math.sin(a) * 150,
          kind === ENEMY_HEAVY ? 36 : 31,
          waveCfg.enemyHp * (kind === ENEMY_HEAVY ? 2.6 : 2.1),
          waveCfg.enemySpeed * 0.82,
          kind,
          Math.random(),
          a,
          1.2,
        );
      }
      return;
    }

    if (boss.attackPattern === 'photon_valkyrie') {
      // Photon Valkyrie summons flanking Phase Blinkers + prism lance fans
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + this.simTime;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 52),
          by + Math.sin(a) * (boss.radius + 52),
          Math.cos(a) * 230,
          Math.sin(a) * 230,
          26,
          waveCfg.enemyHp * 1.5,
          waveCfg.enemySpeed * 1.2,
          ENEMY_PHASE_BLINKER,
          Math.random(),
          a,
          2.8,
        );
      }
      return;
    }

    if (boss.attackPattern === 'omega_throne') {
      // Omega Throne deploys Grav Anchors + Nova Beacons + Prism Minelayers!
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + this.simTime * 0.5;
        const kind = k % 3 === 0 ? ENEMY_GRAV_ANCHOR : k % 3 === 1 ? ENEMY_NOVA_BEACON : ENEMY_PRISM_MINELAYER;
        this.enemies.spawn(
          bx + Math.cos(a) * (boss.radius + 60),
          by + Math.sin(a) * (boss.radius + 60),
          Math.cos(a) * 170,
          Math.sin(a) * 170,
          kind === ENEMY_GRAV_ANCHOR ? 38 : 32,
          waveCfg.enemyHp * (kind === ENEMY_GRAV_ANCHOR ? 3.2 : 2.2),
          waveCfg.enemySpeed * 0.82,
          kind,
          Math.random(),
          a,
          1.5,
        );
      }
      return;
    }

    // abyss_cataclysm: mixed elite formation
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + this.simTime;
      const rx = bx + Math.cos(a) * (boss.radius + 54);
      const ry = by + Math.sin(a) * (boss.radius + 54);
      const kind = k % 3 === 0 ? ENEMY_HEAVY : k % 3 === 1 ? ENEMY_FAST : ENEMY_SPLITTER;
      const sz = kind === ENEMY_HEAVY ? 39 : kind === ENEMY_FAST ? 24 : 31;
      const hpMult = kind === ENEMY_HEAVY ? 2.6 : kind === ENEMY_FAST ? 0.9 : 1.5;
      this.enemies.spawn(
        rx,
        ry,
        Math.cos(a) * 210,
        Math.sin(a) * 210,
        sz,
        waveCfg.enemyHp * hpMult,
        waveCfg.enemySpeed * (kind === ENEMY_FAST ? 1.4 : 0.9),
        kind,
        Math.random(),
        a,
        kind === ENEMY_FAST ? 0 : 1.2,
      );
    }
  }

  private updateWeapons(dt: number, _input: InputState, isDemo: boolean): void {
    const p = this.player;

    // 1. Primary neon needle & piercing beam volleys
    const fireInterval = this.getFireInterval();

    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      p.fireTimer = fireInterval;
      this.fireVolley(isDemo);
    }

    // 2. Orbiting plasma spinning blades
    const blades = this.build.blades;
    this.bladeCountActive = Math.min(12, blades);
    if (blades > 0) {
      const orbitR = 94 + Math.min(68, (blades - 1) * 9);
      this.bladeRadiusActive = orbitR;
      const rotSpeed = (3.4 + blades * 0.34) * (this.overdriveActive ? 1.35 : 1.0);
      p.bladeAngle += rotSpeed * dt;

      const bladeHitR = (28 + blades * 1.5) * this.getSkillRadiusMult();
      const bladeDmg =
        (34 + blades * 15) * this.getGlobalDamageMult() * this.getChainDamageBonus() * dt * 11;

      for (let b = 0; b < this.bladeCountActive; b++) {
        const a = p.bladeAngle + (b / this.bladeCountActive) * Math.PI * 2;
        const bx = p.x + Math.cos(a) * orbitR;
        const by = p.y + Math.sin(a) * orbitR;
        this.bladeX[b] = bx;
        this.bladeY[b] = by;
        this.applyCircleDamage(bx, by, bladeHitR, bladeDmg, 1.0, 220, false);
      }
    }
  }

  private fireVolley(isDemo: boolean): void {
    const p = this.player;
    const extraSplit =
      this.activeHullDef.stats.splitProjectileBonus +
      (this.activeAnomaly ? this.activeAnomaly.effects.splitProjectileBonus : 0);
    const count = 1 + this.build.multishot * 2 + extraSplit;
    const spreadStep = count > 1 ? Math.min(0.14, 0.42 / count) : 0;
    const speed = (1080 + this.build.fireRate * 90 + this.build.pierce * 45) * (this.overdriveActive ? 1.15 : 1.0);
    const pierceLv = this.build.pierce;
    const isHeavyBeam = pierceLv >= 3 || this.overdriveActive;
    const pierceCount =
      1 +
      pierceLv * 2 +
      this.activeHullDef.stats.pierceBonus +
      (pierceLv >= 4 ? pierceLv - 3 : 0) +
      (this.overdriveActive ? 3 : 0);
    const baseDmg = this.getPrimaryDamage();
    const coreBonus = (1 + pierceLv * 0.22) * (1 + this.build.armorBreaker * 0.18);
    const length = isHeavyBeam ? 64 + pierceLv * 5 : 44 + pierceLv * 3.5;
    const width = isHeavyBeam ? 12.5 + pierceLv * 0.9 : 9.2 + pierceLv * 0.6;

    const half = (count - 1) * 0.5;
    for (let i = 0; i < count; i++) {
      const a = p.angle + (i - half) * spreadStep;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = p.x + ca * 28;
      const sy = p.y + sa * 28;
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
        0.92,
        pierceCount,
        isHeavyBeam ? BULLET_PIERCE : BULLET_NEEDLE,
      );
    }

    if (!isDemo) {
      this.audio.playShot(isHeavyBeam, p.x);
    }
  }

  private updateBullets(dt: number): void {
    const b = this.bullets;
    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const esize = this.enemies.size;
    const ehp = this.enemies.hp;
    const eid = this.enemies.id;
    const ekind = this.enemies.kind;
    const eflash = this.enemies.hitFlash;
    const head = this.grid.head;
    const next = this.grid.next;

    for (let i = b.count - 1; i >= 0; i--) {
      b.life[i] -= dt;
      if (b.life[i] <= 0) {
        b.swapRemove(i);
        continue;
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
                    ekind[e] === ENEMY_CORE ||
                    ekind[e] === ENEMY_HEAVY ||
                    ekind[e] === ENEMY_OCTO_HIVE ||
                    ekind[e] === ENEMY_AEGIS_PENTAGON ||
                    ekind[e] === ENEMY_GRAV_ANCHOR ||
                    ekind[e] === ENEMY_NOVA_BEACON;
                  const isCrit = Math.random() < this.vfxCtx.critChance;
                  let dmg = isArmored ? b.damage[i] * b.coreBonus[i] : b.damage[i];
                  if (isCrit) dmg *= this.vfxCtx.critMult;
                  dmg *= this.vfx.getEnemyVulnMultiplier(e, eid[e]);
                  let shieldBlocked = false;
                  if ((this.enemies.flags[e] & FLAG_AEGIS_SHIELDED) !== 0) {
                    dmg *= 0.6;
                    shieldBlocked = true;
                  }
                  if (
                    ekind[e] === ENEMY_HEAVY &&
                    ehp[e] > this.enemies.maxHp[e] * ENEMY_BEHAVIOR_CONFIG.hexBastion.shieldHpRatio &&
                    isFrontShieldBlocking(
                      ex[e],
                      ey[e],
                      Math.atan2(this.player.y - ey[e], this.player.x - ex[e]),
                      prevX,
                      prevY,
                    )
                  ) {
                    dmg *= 1 - ENEMY_BEHAVIOR_CONFIG.hexBastion.shieldDamageReduction;
                    shieldBlocked = true;
                  }
                  ehp[e] -= dmg;
                  eflash[e] = 1.0;
                  b.lastHitId[i] = eid[e];
                  if (shieldBlocked && this.mode === 'playing') {
                    this.audio.playShieldBlock(ex[e]);
                  }

                  // Trigger Crit Starburst, Chain Lightning & Split Prism VFX
                  const allowSplit = b.maxLife[i] > 0.85;
                  this.vfx.onBulletHit(px, py, b.angle[i], e, isCrit, this.vfxCtx, allowSplit);

                  // Crisp HDR velocity-stretched light-needle impact sparks
                  if (this.particles.count < 14500) {
                    const sparkCount = isCrit ? 3 : shieldBlocked ? 2 : 1;
                    const col = shieldBlocked
                      ? ([0.42, 0.96, 1.0, 1.0] as const)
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

  private applyCircleDamage(
    cxWorld: number,
    cyWorld: number,
    radius: number,
    damage: number,
    coreMult: number,
    knockback: number,
    infect: boolean,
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
    const eflash = this.enemies.hitFlash;
    const eflags = this.enemies.flags;
    const head = this.grid.head;
    const next = this.grid.next;

    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minX; gx <= maxX; gx++) {
        let e = head[row | gx];
        while (e !== -1) {
          if (ehp[e] > 0) {
            const dx = ex[e] - cxWorld;
            const dy = ey[e] - cyWorld;
            const pad = esize[e] * 0.55;
            const d2 = dx * dx + dy * dy;
            const effR = radius + pad;
            if (d2 <= effR * effR) {
              ehp[e] -= ekind[e] === ENEMY_CORE ? damage * coreMult : damage;
              eflash[e] = 1.0;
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
  ): void {
    this.applyCircleDamage(cx, cy, radius, damage, 1.35, knockback, infect);
  }

  private infectEnemy(idx: number, generation: number): void {
    const e = this.enemies;
    if ((e.flags[idx] & FLAG_INFECTED) !== 0) return;
    e.flags[idx] |= FLAG_INFECTED;
    e.infectedTimer[idx] = 0.15 + Math.random() * 0.15;
    e.infectedGen[idx] = generation;
    const baseBlast =
      (26 + this.build.contagion * 16 + this.level * 2.2) *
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

    for (let q = 0; q < qCount; q++) {
      const idx = this.detonateQueue[q];
      if (e.hp[idx] <= 0) continue;
      const dx0 = e.x[idx];
      const dy0 = e.y[idx];
      const dmg = e.infectedDamage[idx];
      const gen = e.infectedGen[idx];

      // Detonate self (non-core squares shatter immediately; cores take heavy blast damage)
      if (e.kind[idx] === ENEMY_CORE) {
        e.hp[idx] -= dmg * 1.4;
        e.flags[idx] &= ~FLAG_INFECTED;
        e.hitFlash[idx] = 1.0;
      } else {
        e.hp[idx] = 0;
      }

      // Contagion propagation is governed cleanly by spreadContagionFromDead's cap
      this.applyCircleDamage(dx0, dy0, blastR, dmg, 0.9, 260, false);
      // Fusion 6 (`fusionAnnihilationStar`): contagion detonation triggers secondary starburst supernova!
      this.vfx.onContagionDetonate(dx0, dy0, this.vfxCtx);

      if (q < 18) {
        this.shockwaves.spawn(
          dx0,
          dy0,
          10,
          blastR * 0.92,
          7,
          0.22,
          infCol[0],
          infCol[1],
          infCol[2],
          0.82,
        );
      }
      if (q === 0 && this.mode === 'playing') {
        this.audio.playContagionPop(gen, dx0);
        if (qCount >= 6) {
          this.emitSpaceRipple(dx0, dy0, Math.min(360, blastR * 2.4), 0.72, 0.86, false);
        }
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
    const spreadLimit = Math.min(6, 1 + this.build.contagion);
    const maxGen = 1 + Math.min(4, Math.floor(this.build.contagion * 0.7));
    const head = this.grid.head;
    const next = this.grid.next;

    let spreadBudget = isDemo ? 24 : 96;
    for (let i = 0; i < n && spreadBudget > 0; i++) {
      if (e.hp[i] > 0) continue;
      const prevGen = (e.flags[i] & FLAG_INFECTED) !== 0 ? e.infectedGen[i] : 0;
      if (prevGen >= maxGen) continue;

      const x0 = e.x[i];
      const y0 = e.y[i];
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

  private sweepDeadEnemies(isDemo: boolean): void {
    const e = this.enemies;
    let killsThisFrame = 0;
    let bonusOverdrive = 0;
    let coreShattered = false;
    let coreX = 0;
    let coreY = 0;
    let particleBudget = 96;

    for (let i = e.count - 1; i >= 0; i--) {
      if (e.hp[i] > 0) continue;

      const x = e.x[i];
      const y = e.y[i];
      const kind = e.kind[i];
      const wasInfected = (e.flags[i] & FLAG_INFECTED) !== 0;

      // Immediately clear any active warning laser owned by this dead enemy
      this.enemyTelegraphs.removeByOwner(e.id[i]);

      killsThisFrame++;
      if (!isDemo) {
        this.onEnemyKill?.(kind);
      }

      // Archetype on-death special behaviors (queued cleanly for post-compaction pass)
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
        // Treasure Monolith Crystal Anomaly special kill reward!
        if (!isDemo && this.treasureCrystalId > 0 && e.id[i] === this.treasureCrystalId) {
          this.treasureCrystalId = -1;
          const baseReward = this.activeAnomaly?.effects.crystalShardReward || 36;
          const rewardShards = Math.round(baseReward * this.challengeMods.anomalyRewardMult);
          this.bonusRunShards += rewardShards;
          for (let b = 0; b < 10; b++) {
            const ba = (b / 10) * Math.PI * 2 + Math.random() * 0.3;
            this.pickups.spawn(x, y, Math.cos(ba) * 135, Math.sin(ba) * 135, 32, 1);
          }
          this.vfx.starbursts.spawn(x, y, 165, 0, 0.48, 1.0, 0.88, 0.3);
          this.vfx.spawnPhotonWave(x, y, 420, 0.85, 1.0, 0.86, 0.32, 4.0);
          this.shockwaves.spawn(x, y, 16, 320, 18, 0.48, 1.0, 0.84, 0.3, 1.0);
          this.emitSpaceRipple(x, y, 440, 1.05, 0.13, true);
          this.onTreasureCrystalBroken?.(rewardShards);
        } else if (!isDemo && e.actionState[i] > 0.2) {
          // Killing regular Nova Beacon mid-charge rewards 3x bonus high-value XP/shard crystals!
          for (let b = 0; b < 3; b++) {
            const ba = (b / 3) * Math.PI * 2 + Math.random() * 0.4;
            this.pickups.spawn(x, y, Math.cos(ba) * 95, Math.sin(ba) * 95, 24, 1);
          }
          this.vfx.starbursts.spawn(x, y, 88, 0, 0.34, 1.0, 0.92, 0.34);
          this.shockwaves.spawn(x, y, 12, 130, 10, 0.28, 1.0, 0.88, 0.32, 0.94);
        }
      } else if (kind === ENEMY_HEAVY || kind === ENEMY_AEGIS_PENTAGON || kind === ENEMY_OCTO_HIVE) {
        bonusOverdrive += kind === ENEMY_OCTO_HIVE ? 4.2 : 3.2;
        if (!isDemo) this.audio.playShieldCrack(x);
        const hb = ENEMY_BEHAVIOR_CONFIG.hexBastion;
        const hCol =
          kind === ENEMY_AEGIS_PENTAGON
            ? ([0.42, 0.94, 1.0, 1.0] as const)
            : kind === ENEMY_OCTO_HIVE
              ? ([0.32, 0.96, 0.68, 1.0] as const)
              : this.theme.enemyHeavy;
        this.shockwaves.spawn(x, y, 16, hb.shatterShockwaveRadius, 12, 0.34, hCol[0], hCol[1], hCol[2], 0.92);
        this.onDistortion?.(x, y, hb.shatterShockwaveRadius * 1.1, 0.036);
        this.onChroma?.(0.0055);
      }

      // High-energy HDR light-needle & shard bursts (budgeted so 500-kill cascades stay 60fps)
      if (particleBudget > 0) {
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
                  ? ([0.98, 0.64, 1.0, 1.0] as const)
                  : kind === ENEMY_SPLITTER
                    ? this.theme.enemySplitter
                    : kind === ENEMY_PULSE
                      ? this.theme.enemyPulse
                      : e.colorMix[i] > 0.5
                        ? this.theme.enemySecondary
                        : this.theme.enemyPrimary;
        for (let s = 0; s < shards && particleBudget > 0; s++) {
          particleBudget--;
          const a = Math.random() * Math.PI * 2;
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

      if (!isDemo) {
        if (kind === ENEMY_CORE) {
          coreShattered = true;
          coreX = x;
          coreY = y;
        } else if (kind === ENEMY_HEAVY || kind === ENEMY_OCTO_HIVE || kind === ENEMY_AEGIS_PENTAGON || kind === ENEMY_GRAV_ANCHOR) {
          const a = Math.random() * Math.PI * 2;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, kind === ENEMY_OCTO_HIVE || kind === ENEMY_GRAV_ANCHOR ? 28 : 22, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.7 ? 0.32 : 0.18;
          if (Math.random() < healChance) {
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
          const a = Math.random() * Math.PI * 2;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, 16, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.65 ? 0.18 : 0.09;
          if (Math.random() < healChance) {
            const ha = a + Math.PI * 0.75;
            this.pickups.spawn(x, y, Math.cos(ha) * 65, Math.sin(ha) * 65, 8, 2);
          }
        } else if (kind === ENEMY_SPLITTER) {
          const a = Math.random() * Math.PI * 2;
          this.pickups.spawn(x, y, Math.cos(a) * 55, Math.sin(a) * 55, 14, 1);
          const healChance = this.player.hp < this.player.maxHp * 0.65 ? 0.18 : 0.09;
          if (Math.random() < healChance) {
            const ha = a + Math.PI * 0.75;
            this.pickups.spawn(x, y, Math.cos(ha) * 65, Math.sin(ha) * 65, 8, 2);
          }
        } else if (kind === ENEMY_MITE) {
          if (Math.random() < 0.16) {
            const a = Math.random() * Math.PI * 2;
            this.pickups.spawn(x, y, Math.cos(a) * 45, Math.sin(a) * 45, 2.5, 0);
          }
        } else {
          // Balanced XP crystal drops for brisk early leveling without flooding the floor
          const dropChance = e.count > 2200 ? 0.13 : e.count > 900 ? 0.19 : 0.25;
          if (Math.random() < dropChance) {
            const a = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 65;
            this.pickups.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 4.4, 0);
          }
        }
      }

      // Keep activeCoreIndex accurate across swapRemove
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

      if (!isDemo) {
        if (this.build.vampCore > 0) {
          this.vampKillAccum += killsThisFrame;
          const vampHeal = 3 + this.build.vampCore;
          while (this.vampKillAccum >= 28) {
            this.vampKillAccum -= 28;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + vampHeal);
          }
        }
        this.audio.playChainPop(this.chainCount);
        if (!this.overdriveActive) {
          const anomalyOdMult = this.activeAnomaly ? this.activeAnomaly.effects.overdriveChargeMult : 1.0;
          const chargeRate =
            (0.48 + this.build.chainAmp * 0.1) *
            Math.pow(1.24, this.build.overdrive) *
            (1 + this.build.infOverdrive * 0.18) *
            anomalyOdMult;
          this.overdriveCharge = Math.min(
            100,
            this.overdriveCharge + killsThisFrame * chargeRate + bonusOverdrive,
          );
        }
      }
    }

    if (coreShattered && !isDemo) {
      this.handleCoreShattered(coreX, coreY);
    }
  }

  private handleCoreShattered(cx: number, cy: number): void {
    const defeatedBoss = this.activeBossDef;
    this.activeBossDef = null;
    this.bossShieldSegments = 0;
    this.bossSerpentCount = 0;
    this.bossesDefeated += 1;
    this.coresDestroyed += 1;
    this.hitStopTimer = 0.035;
    this.addTrauma(0.75);
    this.audio.playCoreShatter(cx);
    this.enemyBullets.clearRadius(cx, cy, 2400);
    this.onDistortion?.(cx, cy, 560, 0.082);
    this.emitSpaceRipple(cx, cy, 680, 1.32, 0.12, true);
    this.onChroma?.(0.015);
    if (defeatedBoss) {
      if (this.challengeMods.bossShardDropMult > 1) {
        this.bonusRunShards += Math.round(
          defeatedBoss.shardReward * (this.challengeMods.bossShardDropMult - 1),
        );
      }
      this.onBossKill?.(defeatedBoss.id);
    }

    const c1 = defeatedBoss ? defeatedBoss.accentRgba : this.theme.coreOuter;
    const c2 = this.theme.coreInner;
    this.shockwaves.spawn(cx, cy, 30, 580, 30, 0.62, c1[0], c1[1], c1[2], 1.0);
    this.shockwaves.spawn(cx, cy, 14, 360, 20, 0.45, c2[0], c2[1], c2[2], 1.0);
    this.vfx.spawnPhotonWave(cx, cy, 620, 1.05, c1[0], c1[1], c1[2], 4.5);
    this.vfx.spawnPhotonWave(cx, cy, 420, 0.78, 1.0, 0.92, 0.45, 3.0);
    this.vfx.starbursts.spawn(cx, cy, 200, 0, 0.55, c1[0], c1[1], c1[2]);
    this.vfx.starbursts.spawn(cx, cy, 145, Math.PI * 0.25, 0.44, 1.0, 0.96, 0.8);

    // Push & damage surrounding swarm on boss explosion (direct linear scan post-compaction)
    this.carveLinearRadius(cx, cy, 380, (120 + this.wave * 18) * this.getGlobalDamageMult(), 680, true);

    // Generous shower of rich XP + twin repair crystals on Boss kill
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 155;
      this.pickups.spawn(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd, 32, 1);
    }
    this.pickups.spawn(cx - 24, cy, -65, -30, 28, 2);
    this.pickups.spawn(cx + 24, cy, 65, 30, 28, 2);

    if (!this.endless && this.wave >= CAMPAIGN_FINAL_WAVE) {
      this.mode = 'victory';
      this.onRunEnded?.(true);
      return;
    }

    this.wave += 1;
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 18);
    const nextWave = getWaveConfig(this.wave, this.runSeed);
    this.onBanner?.(
      nextWave.label,
      `首领【${defeatedBoss?.shortName ?? '潮核'}】已击破 · 距下一首领 ${this.getEffectiveWavesUntilBoss(this.wave)} 波`,
      'default',
    );
    this.maybeStartWaveAnomaly(this.wave, this.isEffectiveBossWave(this.wave));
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
    const surgeSpeedMult = this.overdriveActive ? 1.24 : 1.0;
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

      // Decay Aegis Pentagon ally shield timer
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
      const chillAmt = this.vfx.getEnemyChillIntensity(i, e.id[i]);
      const chillFactor = chillAmt > 0 ? Math.max(0.32, 1 - chillAmt * (kind === ENEMY_CORE ? 0.22 : 0.52)) : 1.0;
      const targetSpd = espd[i] * surgeSpeedMult * chillFactor * this.challengeMods.tempoMult;

      // Subtle oceanic swirl component makes hordes move like living currents
      const swirl =
        kind === ENEMY_CORE || kind === ENEMY_HEAVY
          ? 0.06
          : kind === ENEMY_FAST
            ? 0.34 * swirlDir
            : 0.22 * swirlDir;
      let desVx = (nx - ny * swirl) * targetSpd;
      let desVy = (ny + nx * swirl) * targetSpd;

      // 2. 掠袭锋刃 (Dart Striker): 0.45s crimson warning laser -> blazing 3.15x supersonic dash-lunge
      if (kind === ENEMY_FAST) {
        const dsCfg = ENEMY_BEHAVIOR_CONFIG.dartStriker;
        const act = e.actionState[i];
        if (act < 0) {
          // Telegraph phase: brake & maintain locked crimson laser sightline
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
          // Supersonic piercing lunge trailing HDR light-needle sparks
          e.actionState[i] = Math.max(0, act - dt);
          desVx = Math.cos(eang[i]) * targetSpd * dsCfg.lungeSpeedMult;
          desVy = Math.sin(eang[i]) * targetSpd * dsCfg.lungeSpeedMult;
          if (this.particles.count < 14500 && Math.random() < 0.65) {
            const backA = eang[i] + Math.PI + (Math.random() - 0.5) * 0.45;
            this.particles.spawn(
              x,
              y,
              Math.cos(backA) * 190,
              Math.sin(backA) * 190,
              backA,
              0,
              4.6,
              0.2,
              1.0,
              0.24,
              0.52,
              0.92,
              PARTICLE_SPARK,
            );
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
            this.enemyTelegraphs.spawn(
              x,
              y,
              x + Math.cos(lockAng) * dsCfg.telegraphLength,
              y + Math.sin(lockAng) * dsCfg.telegraphLength,
              dsCfg.telegraphDuration,
              TELEGRAPH_DART_DASH,
              5.2,
              e.id[i],
            );
          }
        }
      } else if (kind === ENEMY_SNIPER) {
        // 3. 棱镜狙击手 (Prism Sniper): 320-460px orbit strafing + 0.65s aim laser -> fast diamond bolt
        const snCfg = ENEMY_BEHAVIOR_CONFIG.prismSniper;
        const strafeSign = (e.id[i] & 1) === 0 ? 1 : -1;
        const orbitAng = computeSniperOrbitAngle(x, y, px, py, strafeSign);
        desVx = Math.cos(orbitAng) * targetSpd * snCfg.strafeSpeedFactor;
        desVy = Math.sin(orbitAng) * targetSpd * snCfg.strafeSpeedFactor;

        const act = e.actionState[i];
        if (act < 0) {
          // Aiming telegraph: brake smoothly, track during first 0.4s then lock final 0.25s
          desVx *= 0.35;
          desVy *= 0.35;
          eflash[i] = Math.max(eflash[i], 0.45);
          if (act < -0.25) {
            eang[i] = Math.atan2(dy, dx);
          }
          const aimA = eang[i];
          this.enemyTelegraphs.updateByOwner(
            e.id[i],
            x,
            y,
            x + Math.cos(aimA) * snCfg.telegraphLength,
            y + Math.sin(aimA) * snCfg.telegraphLength,
          );
          const nextAct = act + dt;
          if (nextAct >= 0) {
            e.actionState[i] = 0;
            this.enemyTelegraphs.removeByOwner(e.id[i]);
            this.enemyBullets.spawn(
              x + Math.cos(aimA) * 18,
              y + Math.sin(aimA) * 18,
              Math.cos(aimA) * snCfg.bulletSpeed,
              Math.sin(aimA) * snCfg.bulletSpeed,
              snCfg.bulletRadius,
              calcSniperBoltDamage(this.wave),
              snCfg.bulletLife,
              ENEMY_BULLET_SNIPER,
            );
            for (let k = 0; k < 4; k++) {
              const sa = aimA + (Math.random() - 0.5) * 0.7;
              this.particles.spawn(x, y, Math.cos(sa) * 240, Math.sin(sa) * 240, sa, 0, 4.4, 0.2, 1.0, 0.72, 0.22, 0.96, PARTICLE_SPARK);
            }
          } else {
            e.actionState[i] = nextAct;
          }
        } else {
          eang[i] = Math.atan2(dy, dx);
          e.corePulseTimer[i] -= dt;
          const onScreen =
            Math.abs(x - this.camX) < this.viewHalfW + 80 &&
            Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (e.corePulseTimer[i] <= 0 && onScreen && d2 < 640 * 640 && d2 > 140 * 140) {
            e.corePulseTimer[i] = snCfg.cooldownMin + Math.random() * (snCfg.cooldownMax - snCfg.cooldownMin);
            e.actionState[i] = -snCfg.telegraphDuration;
            const aimA = Math.atan2(dy, dx);
            eang[i] = aimA;
            this.enemyTelegraphs.spawn(
              x,
              y,
              x + Math.cos(aimA) * snCfg.telegraphLength,
              y + Math.sin(aimA) * snCfg.telegraphLength,
              snCfg.telegraphDuration,
              TELEGRAPH_SNIPER_AIM,
              3.8,
              e.id[i],
            );
          }
        }
      } else if (kind === ENEMY_STEALTH_KITE) {
        // 7. 隐翼幽楔 (Stealth Kite): approaches semi-transparent, uncloaks & bursts forward!
        e.corePulseTimer[i] -= dt;
        const distSqTrigger = 340 * 340;
        if (e.corePulseTimer[i] < 0) {
          // Uncloaked short-range burst dash (-0.36s..0)
          e.actionState[i] = 1.0;
          desVx = Math.cos(eang[i]) * targetSpd * 2.55;
          desVy = Math.sin(eang[i]) * targetSpd * 2.55;
          if (e.corePulseTimer[i] <= -0.36) {
            e.corePulseTimer[i] = 2.0 + Math.random() * 1.1;
          }
        } else if (d2 < distSqTrigger && e.corePulseTimer[i] < 0.35) {
          // Flash uncloak before dashing
          e.actionState[i] = Math.min(1.0, e.actionState[i] + dt * 4.0);
          eang[i] = Math.atan2(dy, dx);
          eflash[i] = Math.max(eflash[i], 0.45);
          if (e.corePulseTimer[i] <= 0.04) {
            e.corePulseTimer[i] = -0.001;
          }
        } else {
          // Cloaked stealth approach (low alpha ~0.24)
          e.actionState[i] = Math.max(0.24, e.actionState[i] - dt * 1.8);
          eang[i] = Math.atan2(dy, dx);
        }
      } else if (kind === ENEMY_SAW_CHARGER) {
        // 11. 锯齿爆楔 (Saw Charger): red-flash telegraph -> straight-line high-speed charge
        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.18;
          desVy *= 0.18;
          eflash[i] = Math.max(eflash[i], 0.72);
          const lockAng = e.colorMix[i] * Math.PI * 2;
          this.enemyTelegraphs.updateByOwner(
            e.id[i],
            x,
            y,
            x + Math.cos(lockAng) * 440,
            y + Math.sin(lockAng) * 440,
          );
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
          const lockAng = e.colorMix[i] * Math.PI * 2;
          desVx = Math.cos(lockAng) * targetSpd * 2.85;
          desVy = Math.sin(lockAng) * targetSpd * 2.85;
        } else {
          e.corePulseTimer[i] -= dt;
          if (e.corePulseTimer[i] <= 0 && d2 < 460 * 460 && d2 > 120 * 120) {
            e.corePulseTimer[i] = 2.6 + Math.random() * 1.4;
            e.actionState[i] = -0.48;
            const lockAng = Math.atan2(dy, dx);
            e.colorMix[i] = ((lockAng / (Math.PI * 2)) % 1 + 1) % 1;
            this.enemyTelegraphs.spawn(
              x,
              y,
              x + Math.cos(lockAng) * 440,
              y + Math.sin(lockAng) * 440,
              0.48,
              TELEGRAPH_DART_DASH,
              6.5,
              e.id[i],
            );
          }
        }
      } else if (kind === ENEMY_TWIN_ORBIT && e.partnerId[i] > 0) {
        // 12. 双星连体 (Twin Orbit): paired diamonds orbiting each other with a dangerous laser link!
        const pid = e.partnerId[i];
        let pIdx = -1;
        // Fast spatial check in 3x3 cells around self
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
          // Tangential orbit + gentle tether spring to hold ~54px half-separation
          const desiredR = 54;
          const spring = (desiredR - relD) * 4.5;
          const tx = -relY / relD;
          const ty = relX / relD;
          desVx += tx * 145 + (relX / relD) * spring;
          desVy += ty * 145 + (relY / relD) * spring;

          // Emit single laser tether & test player crossing (only from lower index to avoid duplicates)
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
                const closestX = x + ldx * tProj;
                const closestY = y + ldy * tProj;
                const pdx = px - closestX;
                const pdy = py - closestY;
                if (pdx * pdx + pdy * pdy < (PLAYER_RADIUS + 6) * (PLAYER_RADIUS + 6)) {
                  tookDamage = Math.max(tookDamage, 10);
                }
              }
            }
          }
        } else {
          // Partner destroyed: sever link permanently!
          e.partnerId[i] = -1;
        }
      } else if (kind === ENEMY_PRISM_MINELAYER) {
        // 14. 棱晶布雷舰 (Prism Minelayer): drifts across combat lanes dropping pulsing prism mines
        const strafeSign = (e.id[i] & 1) === 0 ? 1 : -1;
        desVx = (nx * 0.35 - ny * 0.92 * strafeSign) * targetSpd;
        desVy = (ny * 0.35 + nx * 0.92 * strafeSign) * targetSpd;
        eang[i] = Math.atan2(desVy, desVx);
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 2.6 + Math.random() * 1.0;
          const onScreen =
            Math.abs(x - this.camX) < this.viewHalfW + 80 &&
            Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (onScreen && this.prismMines.count < 80) {
            this.prismMines.spawn(x, y, 3.2, 26, e.id[i]);
            this.shockwaves.spawn(x, y, 8, 44, 5, 0.2, 0.38, 0.95, 1.0, 0.75);
          }
        }
      } else if (kind === ENEMY_PHASE_BLINKER) {
        // 15. 相移跃迁体 (Phase Blinker): telegraphs thin cyan-magenta warp line to player flank -> blinks + fires 3-bolt fan!
        const act = e.actionState[i];
        if (act < 0) {
          desVx *= 0.25;
          desVy *= 0.25;
          eflash[i] = Math.max(eflash[i], 0.55);
          const flankAng = e.colorMix[i] * Math.PI * 2;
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
            this.emitSpaceRipple(tx, ty, 170, 0.52, 0.84, false);
            const aimA = Math.atan2(py - ty, px - tx);
            for (let b = -1; b <= 1; b++) {
              const ba = aimA + b * 0.24;
              this.enemyBullets.spawn(
                tx + Math.cos(ba) * 16,
                ty + Math.sin(ba) * 16,
                Math.cos(ba) * 340,
                Math.sin(ba) * 340,
                6.6,
                calcSniperBoltDamage(this.wave),
                2.3,
                ENEMY_BULLET_SNIPER,
              );
            }
            continue;
          } else {
            e.actionState[i] = nextAct;
          }
        } else {
          e.corePulseTimer[i] -= dt;
          const onScreen =
            Math.abs(x - this.camX) < this.viewHalfW + 80 &&
            Math.abs(y - this.camY) < this.viewHalfH + 80;
          if (e.corePulseTimer[i] <= 0 && onScreen && d2 < 560 * 560 && d2 > 140 * 140) {
            e.corePulseTimer[i] = 3.2 + Math.random() * 1.4;
            e.actionState[i] = -0.62;
            const flankAng = Math.atan2(y - py, x - px) + (Math.random() < 0.5 ? 1.15 : -1.15);
            e.colorMix[i] = ((flankAng / (Math.PI * 2)) % 1 + 1) % 1;
            const tx = Math.max(-maxArena + 40, Math.min(maxArena - 40, px + Math.cos(flankAng) * 215));
            const ty = Math.max(-maxArena + 40, Math.min(maxArena - 40, py + Math.sin(flankAng) * 215));
            this.enemyTelegraphs.spawn(x, y, tx, ty, 0.62, TELEGRAPH_SNIPER_AIM, 3.6, e.id[i]);
          }
        }
      } else if (kind === ENEMY_GRAV_ANCHOR) {
        // 16. 引力锚核 (Grav Anchor): golden gravity ring gently pulls player & speeds nearby allies!
        const gravR = 270;
        if (!isDemo && d2 < gravR * gravR && d2 > 36 * 36) {
          const pull = (1 - Math.sqrt(d2) / gravR) * 145 * dt;
          this.player.vx -= nx * pull;
          this.player.vy -= ny * pull;
        }
      } else if (kind === ENEMY_NOVA_BEACON) {
        // 17. 超新星信标 (Nova Beacon): anchors at medium range, charges halo 0->1, fires 8-way rotating photon volley!
        if (d2 < 340 * 340) {
          desVx = -nx * targetSpd * 0.6;
          desVy = -ny * targetSpd * 0.6;
        } else if (d2 < 480 * 480) {
          desVx *= 0.22;
          desVy *= 0.22;
        }
        const onScreen =
          Math.abs(x - this.camX) < this.viewHalfW + 80 &&
          Math.abs(y - this.camY) < this.viewHalfH + 80;
        if (onScreen && d2 < 620 * 620) {
          const nextCharge = e.actionState[i] + dt / 3.1;
          if (nextCharge >= 1.0) {
            e.actionState[i] = 0;
            const baseA = eang[i];
            for (let b = 0; b < 8; b++) {
              const ba = baseA + (b / 8) * Math.PI * 2;
              this.enemyBullets.spawn(
                x + Math.cos(ba) * 18,
                y + Math.sin(ba) * 18,
                Math.cos(ba) * 265,
                Math.sin(ba) * 265,
                7.0,
                9 + Math.floor(this.wave * 0.45),
                2.6,
                ENEMY_BULLET_BOSS_ORB,
              );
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

      // Bounded local crowd separation via Spatial Hash (O(1) per enemy, capped at 6 checks)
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
        if (e.actionState[i] >= 0 && vx * vx + vy * vy > 40) {
          eang[i] = Math.atan2(vy, vx);
        }
      } else if (kind !== ENEMY_SNIPER && kind !== ENEMY_STEALTH_KITE && kind !== ENEMY_PRISM_MINELAYER) {
        eang[i] += eav[i] * dt;
      }

      // 16b. 引力锚核 (Grav Anchor): hastens nearby allies (+22%)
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

      // 8. 圣盾五棱 (Aegis Pentagon): projects pale-cyan shield links to up to 3 nearby allies!
      if (kind === ENEMY_AEGIS_PENTAGON) {
        const onScreen =
          Math.abs(nxPos - this.camX) < this.viewHalfW + 140 &&
          Math.abs(nyPos - this.camY) < this.viewHalfH + 140;
        let linked = 0;
        let aIdx = head[cell];
        let checksA = 0;
        while (aIdx !== -1 && linked < 3 && checksA < 12) {
          if (
            aIdx !== i &&
            ehp[aIdx] > 0 &&
            ekind[aIdx] !== ENEMY_AEGIS_PENTAGON &&
            ekind[aIdx] !== ENEMY_CORE
          ) {
            const adx = ex[aIdx] - nxPos;
            const ady = ey[aIdx] - nyPos;
            if (adx * adx + ady * ady <= 185 * 185) {
              e.aegisTimer[aIdx] = 0.28;
              e.flags[aIdx] |= FLAG_AEGIS_SHIELDED;
              if (onScreen) {
                this.enemyTethers.push(nxPos, nyPos, ex[aIdx], ey[aIdx], TETHER_AEGIS);
              }
              linked++;
            }
          }
          checksA++;
          aIdx = next[aIdx];
        }
      }

      // 9. 涡轮星梭 (Spiral Cross): fires 4-wing spiral geometric orbs around itself
      if (kind === ENEMY_SPIRAL_CROSS) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 2.6 + Math.random() * 1.1;
          const onScreen =
            Math.abs(nxPos - this.camX) < this.viewHalfW + 60 &&
            Math.abs(nyPos - this.camY) < this.viewHalfH + 60;
          if (onScreen && d2 < 580 * 580) {
            const baseA = eang[i];
            for (let b = 0; b < 4; b++) {
              const ba = baseA + (b * Math.PI) * 0.5;
              this.enemyBullets.spawn(
                nxPos + Math.cos(ba) * 16,
                nyPos + Math.sin(ba) * 16,
                Math.cos(ba) * 255,
                Math.sin(ba) * 255,
                6.8,
                9 + Math.floor(this.wave * 0.4),
                2.4,
                ENEMY_BULLET_BOSS_ORB,
              );
            }
          }
        }
      }

      // 10. 裂巢八面 (Octo Hive): periodically hatches 2-3 fast miniature triangle swarmers
      if (kind === ENEMY_OCTO_HIVE) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 4.2 + Math.random() * 1.4;
          const onScreen =
            Math.abs(nxPos - this.camX) < this.viewHalfW + 140 &&
            Math.abs(nyPos - this.camY) < this.viewHalfH + 140;
          if (onScreen && this.enemies.count < MAX_ENEMIES - 160 && this.hatchQueueCount < 32) {
            this.hatchQueueX[this.hatchQueueCount] = nxPos;
            this.hatchQueueY[this.hatchQueueCount] = nyPos;
            this.hatchQueueCount++;
          }
        }
      }

      // 4. 重甲壁垒 (Hex Bastion): softly hastes nearby small swarmers (+18%)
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

      // 6. 引力脉动环 (Pulse Vortex): periodic expanding distortion ring that pushes nearby swarm
      if (kind === ENEMY_PULSE) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 3.2 + Math.random() * 1.1;
          const onScreen =
            Math.abs(nxPos - this.camX) < this.viewHalfW + 120 &&
            Math.abs(nyPos - this.camY) < this.viewHalfH + 120;
          if (onScreen) {
            const pc = this.theme.enemyPulse;
            this.shockwaves.spawn(nxPos, nyPos, mySize * 0.7, 136, 9, 0.4, pc[0], pc[1], pc[2], 0.82);
            this.onDistortion?.(nxPos, nyPos, 180, 0.028);
            // Push nearby enemies lightly outward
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
          // Close-range pulse threatens player if very near
          if (!isDemo && this.player.invulnTimer <= 0 && d2 < 86 * 86) {
            tookDamage = Math.max(tookDamage, 8);
          }
        }
      }

      // Boss periodic themed attack, Serpent body trail & phase threshold shifts
      if (kind === ENEMY_CORE && !isDemo && this.activeBossDef) {
        const boss = this.activeBossDef;
        // Update articulated 9-segment spine for Prism Serpent Boss
        if (boss.visualShape === 'prism_serpent' && this.bossSerpentCount === 9) {
          // Subtle serpentine weave perpendicular to approach vector
          const weave = Math.sin(this.simTime * 3.4) * 62 * dt;
          nxPos += -ny * weave;
          nyPos += nx * weave;
          ex[i] = nxPos;
          ey[i] = nyPos;
          this.bossSerpentX[0] = nxPos;
          this.bossSerpentY[0] = nyPos;
          const segSpacing = 36;
          for (let s = 1; s < 9; s++) {
            const sdx = this.bossSerpentX[s] - this.bossSerpentX[s - 1];
            const sdy = this.bossSerpentY[s] - this.bossSerpentY[s - 1];
            const sd = Math.hypot(sdx, sdy) || 1;
            this.bossSerpentX[s] = this.bossSerpentX[s - 1] + (sdx / sd) * segSpacing;
            this.bossSerpentY[s] = this.bossSerpentY[s - 1] + (sdy / sd) * segSpacing;
          }
        }
        const hpRatio = ehp[i] / Math.max(1, e.maxHp[i]);
        while (
          this.bossPhaseIdx < boss.phaseThresholds.length &&
          hpRatio <= boss.phaseThresholds[this.bossPhaseIdx]
        ) {
          this.bossPhaseIdx += 1;
          this.bossShieldSegments = Math.max(
            0,
            Math.round(boss.shieldSegments * (1 - this.bossPhaseIdx / (boss.phaseThresholds.length + 1))),
          );
          espd[i] = boss.speed * (1 + this.bossPhaseIdx * 0.12);
          const col = boss.accentRgba;
          this.audio.playBossPhaseBreak(nxPos);
          this.onChroma?.(0.012);
          this.emitSpaceRipple(nxPos, nyPos, 460, 1.05, 0.06, true);
          this.vfx.spawnPhotonWave(nxPos, nyPos, 420, 0.74, col[0], col[1], col[2], 3.5);
          this.shockwaves.spawn(nxPos, nyPos, boss.radius, 340, 20, 0.52, col[0], col[1], col[2], 1.0);
          this.shockwaves.spawn(nxPos, nyPos, boss.radius * 0.6, 240, 14, 0.38, 1.0, 0.92, 0.42, 0.96);
          this.pendingBossAttack = true;
          this.pendingBossAttackX = nxPos;
          this.pendingBossAttackY = nyPos;
        }

        this.bossAttackTimer -= dt;
        if (this.bossAttackTimer <= 0) {
          this.bossAttackTimer = Math.max(3.2, 5.0 - this.bossPhaseIdx * 0.5);
          this.pendingBossAttack = true;
          this.pendingBossAttackX = nxPos;
          this.pendingBossAttackY = nyPos;
        }

        this.bossVolleyTimer -= dt;
        if (this.bossVolleyTimer <= 0) {
          const tempo = 1 + this.bossPhaseIdx * (boss.volley.phaseTempoBoost - 1);
          this.bossVolleyTimer = Math.max(1.35, boss.volley.attackInterval / tempo);
          this.pendingBossVolley = true;
          this.pendingBossVolleyX = nxPos;
          this.pendingBossVolleyY = nyPos;
          this.pendingBossVolleyId = e.id[i];
        }
      }

      // Player collision check
      if (!isDemo && this.player.invulnTimer <= 0) {
        const hitDist = PLAYER_RADIUS + mySize * 0.52;
        if (d2 < hitDist * hitDist) {
          const contactDmg =
            kind === ENEMY_CORE
              ? 16
              : kind === ENEMY_HEAVY
                ? 12
                : kind === ENEMY_SPLITTER || kind === ENEMY_PULSE
                  ? 10
                  : kind === ENEMY_FAST
                    ? 8
                    : 6;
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
        // Gently bounce the player outward away from immovable Boss so they never get trapped inside its hitbox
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

      // Player direct touch detonates the mine early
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
        // Countdown expired -> burst into 6 radial dodgeable prism orbs!
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + this.simTime * 0.5;
          this.enemyBullets.spawn(
            mx + Math.cos(a) * 12,
            my + Math.sin(a) * 12,
            Math.cos(a) * 245,
            Math.sin(a) * 245,
            6.8,
            8 + Math.floor(this.wave * 0.4),
            2.4,
            ENEMY_BULLET_BOSS_ORB,
          );
        }
        this.shockwaves.spawn(mx, my, 8, 92, 9, 0.28, 1.0, 0.45, 0.72, 0.92);
        mines.swapRemove(i);
      }
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    const shieldLv = this.build.phaseShield;
    const dmgReduction = Math.max(0.55, 1 - shieldLv * 0.08);
    const finalDmg = Math.max(1, Math.round(amount * dmgReduction));
    p.hp = Math.max(0, p.hp - finalDmg);
    p.invulnTimer = 1.15 + shieldLv * 0.18;
    p.hitFlash = 1.0;
    this.addTrauma(0.38);
    this.audio.playPlayerHit();

    // Chain penalty on getting hit
    this.chainCount = Math.floor(this.chainCount * 0.5);

    // Strong defensive knockback wave so player always gets clean breathing room after a hit
    const sw = this.theme.overdriveAura;
    const shieldRadius = 240 * (1 + shieldLv * 0.15);
    this.shockwaves.spawn(p.x, p.y, 16, shieldRadius + 14, 16, 0.34, sw[0], sw[1], sw[2], 0.94);
    this.carveShockwave(p.x, p.y, shieldRadius, 22 + shieldLv * 8, 860, false);
    this.enemyBullets.clearRadius(p.x, p.y, 180 + shieldLv * 25);
    this.onDistortion?.(p.x, p.y, shieldRadius + 20, 0.046);
    this.onChroma?.(0.011);

    if (p.hp <= 0) {
      this.mode = 'gameover';
      this.onRunEnded?.(false);
    }
  }

  private updatePickups(dt: number, isDemo: boolean): void {
    if (isDemo) return;
    const pk = this.pickups;
    const px = this.player.x;
    const py = this.player.y;
    const magnetR = 175 * this.metaBonuses.pickupRadiusMult * Math.pow(1.38, this.build.magnet);
    const magnetR2 = magnetR * magnetR;
    const xpMult = this.metaBonuses.xpGainMult * Math.pow(1.15, this.build.magnet);

    for (let i = pk.count - 1; i >= 0; i--) {
      pk.life[i] -= dt;
      if (pk.life[i] <= 0) {
        pk.swapRemove(i);
        continue;
      }

      const dx = px - pk.x[i];
      const dy = py - pk.y[i];
      const d2 = dx * dx + dy * dy;

      if (d2 < 24 * 24) {
        if (pk.kind[i] === 2) {
          const healVal = pk.value[i] * (1 + this.build.vampCore * 0.18);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + healVal);
          this.audio.playHealPickup(pk.x[i]);
        } else {
          this.addXp(pk.value[i] * xpMult);
          this.audio.playPickup(pk.x[i]);
        }
        pk.swapRemove(i);
        continue;
      }

      if (d2 < magnetR2 && d2 > 0.1) {
        const inv = 1 / Math.sqrt(d2);
        const pull = 680 + (1 - Math.sqrt(d2) / magnetR) * 520;
        pk.vx[i] += (dx * inv * pull - pk.vx[i]) * Math.min(1, dt * 11);
        pk.vy[i] += (dy * inv * pull - pk.vy[i]) * Math.min(1, dt * 11);
      } else {
        const damp = Math.max(0, 1 - dt * 5);
        pk.vx[i] *= damp;
        pk.vy[i] *= damp;
      }

      pk.x[i] += pk.vx[i] * dt;
      pk.y[i] += pk.vy[i] * dt;
    }
  }

  private addXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= this.xpToNext && this.mode === 'playing') {
      this.xp -= this.xpToNext;
      this.level += 1;
      const lvIdx = this.level - 1;
      this.xpToNext = Math.round(115 + lvIdx * 72 + lvIdx * lvIdx * 18);
      this.audio.playLevelUp();
      const choices = this.rollUpgradeChoices();
      if (choices.length > 0) {
        this.mode = 'levelup';
        this.onLevelUpChoices?.(choices);
      } else {
        // Fallback if all maxed: grant hull heal & damage boost
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      }
    }
  }

  /**
   * Weighted Affinity Upgrade Pool (no longer pure uniform random!):
   * - Base weight: 1.0
   * - Same-archetype affinity boost: * (1 + min(0.85, 0.32 * matchingOwnedCount))
   * - Missing fusion partner boost: * 1.75
   * - Unlocked Synergy Fusion card: * 3.2
   */
  private computeUpgradeWeight(id: UpgradeId): number {
    const def = UPGRADE_MAP[id];
    let weight = 1.0;

    // Count owned upgrades sharing this archetype
    let matchingOwnedCount = 0;
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const other = UPGRADE_DEFS[i];
      if (other.id !== id && !other.infinite && other.archetype === def.archetype && this.build[other.id] > 0) {
        matchingOwnedCount++;
      }
    }
    if (matchingOwnedCount > 0) {
      weight *= 1 + Math.min(0.85, 0.32 * matchingOwnedCount);
    }

    // Missing fusion partner boost (* 1.75)
    if (!def.isFusion && !def.infinite && getFusionHintForCandidate(id, this.build) !== null) {
      weight *= 1.75;
    }

    // Unlocked Synergy Fusion card boost (* 3.2)
    if (def.isFusion) {
      weight *= 3.2;
    }

    return weight;
  }

  private pickWeightedWithoutReplacement(pool: UpgradeId[]): UpgradeId | null {
    if (pool.length === 0) return null;
    let totalWeight = 0;
    for (let i = 0; i < pool.length; i++) {
      totalWeight += this.computeUpgradeWeight(pool[i]);
    }
    let roll = Math.random() * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      roll -= this.computeUpgradeWeight(pool[i]);
      if (roll <= 0) {
        const picked = pool[i];
        pool.splice(i, 1);
        return picked;
      }
    }
    return pool.pop() ?? null;
  }

  rollUpgradeChoices(): UpgradeId[] {
    const targetCount = this.getUpgradeChoiceCount();

    const unlockedFusions: UpgradeId[] = [];
    const regularEligible: UpgradeId[] = [];
    const infiniteEligible: UpgradeId[] = [];

    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const u = UPGRADE_DEFS[i];
      if (u.infinite) {
        if (this.build[u.id] < u.maxLevel) infiniteEligible.push(u.id);
      } else if (u.isFusion) {
        if (isFusionUnlocked(u.id, this.build)) unlockedFusions.push(u.id);
      } else {
        if (this.build[u.id] < u.maxLevel && !(u.id === 'choiceExpand' && targetCount >= 6)) {
          regularEligible.push(u.id);
        }
      }
    }

    const chosen: UpgradeId[] = [];
    const combinedPool: UpgradeId[] = [...unlockedFusions, ...regularEligible];

    if (combinedPool.length >= targetCount) {
      // If any Synergy Fusion is unlocked, roll from weighted pool with strong fusion priority
      const vfxAndFusionPool = combinedPool.filter((id) => {
        const tr = UPGRADE_MAP[id].track;
        return tr === 'vfx' || tr === 'fusion';
      });
      const desiredVfx =
        targetCount >= 5 ? (Math.random() < 0.72 ? 3 : 2) : Math.random() < 0.7 ? 2 : 1;
      const vfxQuota = Math.min(vfxAndFusionPool.length, desiredVfx);

      for (let k = 0; k < vfxQuota; k++) {
        const pick = this.pickWeightedWithoutReplacement(vfxAndFusionPool);
        if (!pick) break;
        chosen.push(pick);
        const rmIdx = combinedPool.indexOf(pick);
        if (rmIdx >= 0) combinedPool.splice(rmIdx, 1);
      }

      while (chosen.length < targetCount && combinedPool.length > 0) {
        const pick = this.pickWeightedWithoutReplacement(combinedPool);
        if (!pick) break;
        chosen.push(pick);
      }

      // From LV 12+, small chance (~26%) to weave 1 Infinite Overclock card (never replacing a Fusion card)
      if (
        this.level >= 12 &&
        infiniteEligible.length > 0 &&
        Math.random() < 0.26 &&
        chosen.length === targetCount &&
        !UPGRADE_MAP[chosen[targetCount - 1]].isFusion
      ) {
        const infPick = this.pickWeightedWithoutReplacement(infiniteEligible);
        if (infPick) chosen[targetCount - 1] = infPick;
      }
      return chosen;
    }

    // Regular builds nearly or fully maxed: include remaining regular/fusion builds, then fill with Infinite Overclock Protocols!
    for (let i = 0; i < combinedPool.length; i++) {
      chosen.push(combinedPool[i]);
    }
    while (chosen.length < targetCount && infiniteEligible.length > 0) {
      const pick = this.pickWeightedWithoutReplacement(infiniteEligible);
      if (!pick) break;
      chosen.push(pick);
    }
    return chosen;
  }

  private updateVisualPools(dt: number): void {
    // Particles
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

    // Shockwaves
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

    // Trails
    const tr = this.trails;
    for (let i = tr.count - 1; i >= 0; i--) {
      tr.life[i] -= dt;
      if (tr.life[i] <= 0) {
        tr.swapRemove(i);
      }
    }

    // Ambient overdrive sparkles around player
    if (this.overdriveActive && this.particles.count < 15000) {
      const c = this.theme.overdriveAura;
      const a = Math.random() * Math.PI * 2;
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
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 4.2);
      const mag = this.shakeTrauma * this.shakeTrauma * 4.5 * this.screenShakeScale;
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
}
