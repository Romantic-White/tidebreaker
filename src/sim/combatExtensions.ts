/**
 * Zero-GC Combat Extensions for 《棱镜狂潮 · Prism Surge》:
 * - 5 Interactive Arena Features (Beacons, Refract Pillars, Void Rifts, Slipstream Rings, Drop Pods)
 * - Deterministic Relic Drafting, Forbidden Curses, Astral Shop & Forge Stock Helpers
 * - Reusable Extended HUD Snapshot & Run Achievement Telemetry Contracts
 */

import { SoundSynth } from '../audio/synth.ts';
import {
  ChallengeModifiers,
  WaveAnomalyDef,
  WeaponModId,
} from '../config/challenges.ts';
import { SectorRouteNodeId } from '../config/encounters.ts';
import { MetaBonuses } from '../config/metaUpgrades.ts';
import { GameModeId, SeededRng } from '../config/modes.ts';
import {
  ALL_CURSE_IDS,
  CurseAggregateEffects,
  CurseId,
  getShopItemPrice,
  RELIC_BY_RARITY,
  RelicAggregateEffects,
  RelicId,
  RelicRarity,
  SHOP_ITEM_DEFS,
  ShopItemId,
  SynergyPointsMap,
  SynergyTierLevelsMap,
} from '../config/relics.ts';
import { UpgradeId } from '../config/upgrades.ts';
import {
  ArenaFeaturePool,
  FEATURE_BEACON,
  FEATURE_DROP_POD,
  FEATURE_FLAG_HIGH_VALUE,
  FEATURE_FLAG_HIT_FLASH,
  FEATURE_FLAG_PLAYER_INSIDE,
  FEATURE_REFRACT_PILLAR,
  FEATURE_SLIPSTREAM,
  FEATURE_STATE_ACTIVE,
  FEATURE_STATE_COMPLETED,
  FEATURE_STATE_COOLDOWN,
  FEATURE_STATE_TELEGRAPH,
  FEATURE_VOID_RIFT,
} from './arenaFeatures.ts';
import {
  DamageNumberPool,
  DMG_NUM_GRAZE,
  DMG_NUM_SHARD,
} from './damageNumbers.ts';
import {
  ENEMY_BULLET_BOSS_ORB,
  EnemyBulletPool,
} from './enemyProjectiles.ts';
import {
  BULLET_FLAG_REFRACTED,
  BULLET_PIERCE,
  BulletPool,
  PARTICLE_DEBRIS,
  PARTICLE_GLOW,
  PARTICLE_SPARK,
  ParticlePool,
  PickupPool,
  POLARITY_ASTRAL,
  POLARITY_NONE,
  POLARITY_SOLAR,
  ShockwavePool,
  WEAPON_REFRACT_BEAM,
} from './pools.ts';

const TWO_PI = Math.PI * 2;

export interface StartRunOptions {
  readonly mode?: GameModeId;
  readonly weaponModId?: WeaponModId;
  readonly dailyDateKey?: string;
  readonly customSeed?: number;
  readonly metaBonuses?: MetaBonuses;
  readonly walletShards?: number;
  readonly hullId?: import('../config/challenges.ts').HullId;
  readonly challengeIds?: readonly import('../config/challenges.ts').ChallengeId[];
  readonly hullMasteryLevel?: number;
  readonly autoCruiseRoutes?: boolean;
}

export interface ShopOfferState {
  readonly itemId: ShopItemId;
  price: number;
  remaining: number;
  boughtThisVisit: number;
}

export interface ShopActionResult {
  readonly ok: boolean;
  readonly message: string;
  readonly acquiredRelicId?: RelicId;
  readonly upgradedId?: UpgradeId;
  readonly purgedCurseId?: CurseId;
}

export interface RunAchievementDelta {
  kills: number;
  maxChain: number;
  grazes: number;
  beaconsCaptured: number;
  riftsDestroyed: number;
  dropPodsOpened: number;
  slipstreamsPassed: number;
  weaponEvolutionsCount: number;
  encountersCompleted: number;
  shopRelicsBought: number;
  polarityAbsorbs: number;
  elitesKilled: number;
  fusionsUnlocked: number;
  maxSynergyTierReached: number;
  shopPurchases: number;
  relicCount: number;
  abyssalRelicCount: number;
  skippedDraftCount: number;
  bossesDefeated: number;
  bossNoHitStreak: number;
  overdriveActivations: number;
  wave: number;
  curseCount: number;
  challengeCount: number;
  manualAimOnly: boolean;
  reviveUsedThisBoss: boolean;
  reviveBossComeback: number;
}

export interface ExtendedHudState {
  mode: GameModeId;
  weaponModId: WeaponModId;
  dailyDateKey: string | null;
  aetherDust: number;
  tempShield: number;
  phaseShieldLayers: number;
  phaseShieldMax: number;
  ownedRelics: readonly RelicId[];
  activeCurses: readonly CurseId[];
  synergyPoints: Readonly<SynergyPointsMap>;
  synergyTiers: Readonly<SynergyTierLevelsMap>;
  rerollsLeft: number;
  banishesLeft: number;
  skippedDraftCount: number;
  rerolledThisWave: number;
  grazeCount: number;
  grazeStreak: number;
  grazeFlashTimer: number;
  tacticalPulseCooldown: number;
  tacticalPulseMaxCooldown: number;
  tacticalPulseReady: boolean;
  activeFeatureCount: number;
  activeBeaconCount: number;
  activeRiftCount: number;
  activePillarCount: number;
  activeDropPodCount: number;
  stationaryChargeStacks: number;
  bossIntroActive: boolean;
  bossIntroProgress: number;
  slipstreamsPassed: number;
  weaponEvolutionsCount: number;
  encountersCompleted: number;
  shopRelicsBought: number;
  overdriveActivations: number;
  pendingLevelUps: number;
  pendingEvolutionPicks: number;
  runStats: Readonly<RunAchievementDelta>;
}

export function createEmptyRunAchievementDelta(): RunAchievementDelta {
  return {
    kills: 0,
    maxChain: 0,
    grazes: 0,
    beaconsCaptured: 0,
    riftsDestroyed: 0,
    dropPodsOpened: 0,
    slipstreamsPassed: 0,
    weaponEvolutionsCount: 0,
    encountersCompleted: 0,
    shopRelicsBought: 0,
    polarityAbsorbs: 0,
    elitesKilled: 0,
    fusionsUnlocked: 0,
    maxSynergyTierReached: 0,
    shopPurchases: 0,
    relicCount: 0,
    abyssalRelicCount: 0,
    skippedDraftCount: 0,
    bossesDefeated: 0,
    bossNoHitStreak: 0,
    overdriveActivations: 0,
    wave: 1,
    curseCount: 0,
    challengeCount: 0,
    manualAimOnly: true,
    reviveUsedThisBoss: false,
    reviveBossComeback: 0,
  };
}

export function createEmptyExtendedHudState(
  synergyPoints: SynergyPointsMap,
  synergyTiers: SynergyTierLevelsMap,
  ownedRelics: readonly RelicId[],
  activeCurses: readonly CurseId[],
  runStats: RunAchievementDelta,
): ExtendedHudState {
  return {
    mode: 'campaign',
    weaponModId: 'calibrated',
    dailyDateKey: null,
    aetherDust: 0,
    tempShield: 0,
    phaseShieldLayers: 0,
    phaseShieldMax: 0,
    ownedRelics,
    activeCurses,
    synergyPoints,
    synergyTiers,
    rerollsLeft: 0,
    banishesLeft: 0,
    skippedDraftCount: 0,
    rerolledThisWave: 0,
    grazeCount: 0,
    grazeStreak: 0,
    grazeFlashTimer: 0,
    tacticalPulseCooldown: 0,
    tacticalPulseMaxCooldown: 5.5,
    tacticalPulseReady: true,
    activeFeatureCount: 0,
    activeBeaconCount: 0,
    activeRiftCount: 0,
    activePillarCount: 0,
    activeDropPodCount: 0,
    stationaryChargeStacks: 0,
    bossIntroActive: false,
    bossIntroProgress: 0,
    slipstreamsPassed: 0,
    weaponEvolutionsCount: 0,
    encountersCompleted: 0,
    shopRelicsBought: 0,
    overdriveActivations: 0,
    pendingLevelUps: 0,
    pendingEvolutionPicks: 0,
    runStats,
  };
}

/* ==================== Arena Features Host & Zero-GC Logic ==================== */

export interface ArenaFeatureHost {
  readonly arenaRadius: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly wave: number;
  readonly isDemo: boolean;
  readonly arenaFeatures: ArenaFeaturePool;
  readonly bullets: BulletPool;
  readonly enemyBullets: EnemyBulletPool;
  readonly particles: ParticlePool;
  readonly shockwaves: ShockwavePool;
  readonly pickups: PickupPool;
  readonly damageNumbers: DamageNumberPool;
  readonly audio: SoundSynth;
  readonly metaBonuses: MetaBonuses;
  readonly challengeMods: ChallengeModifiers;
  readonly activeAnomaly: WaveAnomalyDef | null;
  readonly relicAgg: RelicAggregateEffects;
  readonly curseAgg: CurseAggregateEffects;
  readonly damageMult: number;
  readonly refractDamageMult?: number;
  readonly polarityStormActive?: boolean;
  readonly awardAetherDust: (baseAmount: number, worldX: number, worldY: number) => number;
  readonly onBeaconCaptured: (x: number, y: number, radius: number) => void;
  readonly onRiftDestroyed: (x: number, y: number, bonusShards: number) => void;
  readonly onSlipstreamBoost: (x: number, y: number) => void;
  readonly onDropPodOpened: (x: number, y: number) => void;
  readonly queueRiftSpawn: (x: number, y: number) => void;
  readonly addTrauma: (amount: number) => void;
}

export function spawnSafeArenaFeature(
  pool: ArenaFeaturePool,
  kind: number,
  centerX: number,
  centerY: number,
  minDist: number,
  maxDist: number,
  arenaRadius: number,
  radius: number,
  maxTimer: number,
  maxHp: number,
  rng: SeededRng,
  flags = 0,
  auxTimer = 0,
): number {
  const maxArena = arenaRadius - 150;
  for (let attempt = 0; attempt < 16; attempt++) {
    const a = rng.next() * TWO_PI;
    const dist = minDist + rng.next() * Math.max(20, maxDist - minDist);
    let sx = centerX + Math.cos(a) * dist;
    let sy = centerY + Math.sin(a) * dist;
    const r = Math.hypot(sx, sy);
    if (r > maxArena) {
      const s = maxArena / r;
      sx *= s;
      sy *= s;
    }
    if (!pool.isTooClose(sx, sy, radius + 95)) {
      const initState = kind === FEATURE_DROP_POD ? FEATURE_STATE_TELEGRAPH : FEATURE_STATE_ACTIVE;
      return pool.spawn(kind, sx, sy, radius, maxTimer, maxHp, initState, undefined, undefined, undefined, flags, auxTimer);
    }
  }
  return -1;
}

export function getArenaFeatureCap(
  kind: number,
  anomaly: WaveAnomalyDef | null,
  challengeMods: ChallengeModifiers,
  routeNodeId: SectorRouteNodeId | null = null,
): number {
  switch (kind) {
    case FEATURE_BEACON:
      return 1;
    case FEATURE_SLIPSTREAM:
      return 1;
    case FEATURE_DROP_POD:
      return 1;
    case FEATURE_REFRACT_PILLAR:
      return anomaly?.id === 'prismMaze' ||
        anomaly?.effects.spawnPrismPillars ||
        routeNodeId === 'prism_labyrinth'
        ? 4
        : 2;
    case FEATURE_VOID_RIFT:
      return challengeMods.riftPortalCount > 0 || routeNodeId === 'void_breach' ? 2 : 1;
    default:
      return 1;
  }
}

export function spawnWaveArenaFeatures(
  pool: ArenaFeaturePool,
  wave: number,
  playerX: number,
  playerY: number,
  arenaRadius: number,
  anomaly: WaveAnomalyDef | null,
  challengeMods: ChallengeModifiers,
  relicAgg: RelicAggregateEffects,
  rng: SeededRng,
  routeNodeId: SectorRouteNodeId | null = null,
): void {
  // Wave-transition cleanup: remove completed landmarks and uncaptured leftovers from the previous wave
  // so total active world landmarks stay crisp (2~4 high-clarity objectives) instead of piling up.
  for (let i = pool.count - 1; i >= 0; i--) {
    const k = pool.kind[i];
    const st = pool.state[i];
    if (st === FEATURE_STATE_COMPLETED) {
      pool.swapRemove(i);
      continue;
    }
    if (k === FEATURE_REFRACT_PILLAR || k === FEATURE_SLIPSTREAM) {
      pool.swapRemove(i);
      continue;
    }
    if (k === FEATURE_BEACON && pool.progress[i] <= 0.05) {
      pool.swapRemove(i);
      continue;
    }
    if (k === FEATURE_VOID_RIFT && (pool.progress[i] <= 0.05 || pool.timer[i] <= pool.maxTimer[i] * 0.5)) {
      pool.swapRemove(i);
      continue;
    }
    if (k === FEATURE_DROP_POD && st === FEATURE_STATE_ACTIVE && pool.hp[i] >= pool.maxHp[i] * 0.95) {
      pool.swapRemove(i);
    }
  }

  // 1. Refract Pillars: capped at 2 normally, 4 for prismMaze anomaly or prism_labyrinth route
  const pillarCap = getArenaFeatureCap(FEATURE_REFRACT_PILLAR, anomaly, challengeMods, routeNodeId);
  if (anomaly?.effects.spawnPrismPillars || routeNodeId === 'prism_labyrinth') {
    const targetPillars = Math.min(pillarCap, Math.max(4, anomaly?.effects.prismPillarCount ?? 4));
    const pillarHp = 260 + wave * 34;
    const ringR = 320;
    const baseAngle = rng.next() * TWO_PI;
    for (let k = 0; k < targetPillars && pool.countByKind(FEATURE_REFRACT_PILLAR) < pillarCap; k++) {
      const a = baseAngle + (k / targetPillars) * TWO_PI;
      let px = playerX + Math.cos(a) * ringR;
      let py = playerY + Math.sin(a) * ringR;
      const d = Math.hypot(px, py);
      if (d > arenaRadius - 140) {
        const s = (arenaRadius - 140) / d;
        px *= s;
        py *= s;
      }
      if (!pool.isTooClose(px, py, 34 + 95)) {
        pool.spawn(FEATURE_REFRACT_PILLAR, px, py, 34, 58, pillarHp, FEATURE_STATE_ACTIVE);
      }
    }
  } else if (wave >= 2) {
    const desiredPillars = Math.min(pillarCap, wave >= 6 ? 2 : 1);
    const pillarHp = 220 + wave * 28;
    while (pool.countByKind(FEATURE_REFRACT_PILLAR) < desiredPillars) {
      if (
        spawnSafeArenaFeature(
          pool,
          FEATURE_REFRACT_PILLAR,
          playerX,
          playerY,
          220,
          480,
          arenaRadius,
          34,
          52,
          pillarHp,
          rng,
        ) < 0
      ) {
        break;
      }
    }
  }

  // 2. Resonance Beacon: strictly capped at 1 arena-wide
  const beaconCap = getArenaFeatureCap(FEATURE_BEACON, anomaly, challengeMods, routeNodeId);
  const hasBonusBeacon = relicAgg.extraBeaconsPerWave > 0 || (anomaly ? anomaly.effects.extraBeacons > 0 : false);
  if (pool.countByKind(FEATURE_BEACON) < beaconCap) {
    spawnSafeArenaFeature(
      pool,
      FEATURE_BEACON,
      playerX,
      playerY,
      250,
      540,
      arenaRadius,
      96,
      40,
      0,
      rng,
      hasBonusBeacon ? FEATURE_FLAG_HIGH_VALUE : 0,
    );
  }

  // 3. Slipstream Booster Ring: strictly capped at 1 arena-wide
  const slipCap = getArenaFeatureCap(FEATURE_SLIPSTREAM, anomaly, challengeMods, routeNodeId);
  if (pool.countByKind(FEATURE_SLIPSTREAM) < slipCap) {
    spawnSafeArenaFeature(pool, FEATURE_SLIPSTREAM, playerX, playerY, 240, 520, arenaRadius, 58, 52, 0, rng);
  }

  // 4. Void Spawner Rifts: capped at 1 normally, 2 for riftSurge protocol or void_breach route
  const riftCap = getArenaFeatureCap(FEATURE_VOID_RIFT, anomaly, challengeMods, routeNodeId);
  const desiredRifts = Math.min(
    riftCap,
    challengeMods.riftPortalCount > 0 || routeNodeId === 'void_breach' ? 2 : wave >= 3 ? 1 : 0,
  );
  const riftHp = 195 + wave * 36;
  let spawnedRifts = 0;
  while (pool.countByKind(FEATURE_VOID_RIFT) < desiredRifts) {
    if (
      spawnSafeArenaFeature(
        pool,
        FEATURE_VOID_RIFT,
        playerX,
        playerY,
        360,
        580,
        arenaRadius,
        44,
        34,
        riftHp,
        rng,
        challengeMods.riftPortalCount > 0 ? FEATURE_FLAG_HIGH_VALUE : 0,
        2.6 + spawnedRifts * 0.9,
      ) < 0
    ) {
      break;
    }
    spawnedRifts++;
  }

  // 5. Orbital Supply Drop Pod: strictly capped at 1 arena-wide
  if (wave >= 2 || relicAgg.extraBeaconsPerWave > 0) {
    spawnDropPodFeature(pool, wave, playerX, playerY, arenaRadius, rng);
  }
}

export function spawnDropPodFeature(
  pool: ArenaFeaturePool,
  wave: number,
  playerX: number,
  playerY: number,
  arenaRadius: number,
  rng: SeededRng,
): number {
  if (pool.countByKind(FEATURE_DROP_POD) >= 1) return -1;
  const podHp = 115 + wave * 16;
  return spawnSafeArenaFeature(
    pool,
    FEATURE_DROP_POD,
    playerX,
    playerY,
    230,
    520,
    arenaRadius,
    42,
    1.6, // 1.6s orbital descent telegraph
    podHp,
    rng,
    0,
    0,
  );
}

/**
 * Updates all active Arena Features in-place with zero heap allocations.
 * Never removes enemies or spawns enemies directly (queues rift spawns for Stage 11).
 */
export function updateArenaFeatures(dt: number, host: ArenaFeatureHost): void {
  const pool = host.arenaFeatures;
  if (pool.count === 0) return;

  const px = host.playerX;
  const py = host.playerY;
  const isDemo = host.isDemo;

  for (let i = pool.count - 1; i >= 0; i--) {
    const kind = pool.kind[i];
    const state = pool.state[i];
    const fx = pool.x[i];
    const fy = pool.y[i];
    const rad = pool.radius[i];

    // Clear single-frame hit flash flag when auxTimer pulse decays
    if ((pool.flags[i] & FEATURE_FLAG_HIT_FLASH) !== 0 && kind !== FEATURE_VOID_RIFT && kind !== FEATURE_SLIPSTREAM) {
      pool.auxTimer[i] -= dt;
      if (pool.auxTimer[i] <= 0) {
        pool.flags[i] &= ~FEATURE_FLAG_HIT_FLASH;
      }
    }

    if (state === FEATURE_STATE_COMPLETED) {
      pool.timer[i] -= dt;
      if (pool.timer[i] <= 0) {
        pool.swapRemove(i);
      }
      continue;
    }

    // Drop Pod descent telegraph -> landed active supply crate
    if (kind === FEATURE_DROP_POD && state === FEATURE_STATE_TELEGRAPH) {
      pool.timer[i] -= dt;
      pool.progress[i] = Math.max(0, Math.min(1, 1 - pool.timer[i] / pool.maxTimer[i]));
      if (pool.timer[i] <= 0) {
        pool.state[i] = FEATURE_STATE_ACTIVE;
        pool.timer[i] = 28;
        pool.maxTimer[i] = 28;
        pool.progress[i] = 1;
        host.shockwaves.spawn(fx, fy, 12, 125, 12, 0.34, 1.0, 0.82, 0.28, 0.94);
        host.addTrauma(0.18);
        if (!isDemo) host.audio.playMortarBoom(fx);
      }
      continue;
    }

    // Active / Cooldown lifetime countdown
    pool.timer[i] -= dt;
    if (pool.timer[i] <= 0) {
      pool.swapRemove(i);
      continue;
    }

    const dx = px - fx;
    const dy = py - fy;
    const dSq = dx * dx + dy * dy;

    if (kind === FEATURE_BEACON) {
      const inside = !isDemo && dSq <= (rad + 14) * (rad + 14);
      if (inside) {
        pool.flags[i] |= FEATURE_FLAG_PLAYER_INSIDE;
        const speedMult = host.metaBonuses.beaconCaptureSpeedMult;
        pool.progress[i] += (dt / 4.0) * speedMult;
        if (pool.progress[i] >= 1.0) {
          pool.progress[i] = 1.0;
          pool.state[i] = FEATURE_STATE_COMPLETED;
          pool.timer[i] = 0.35;
          const empRadius = 420;
          const baseDust = Math.round((38 + host.wave * 4) * host.metaBonuses.beaconRewardMult);
          host.awardAetherDust(baseDust, fx, fy);
          const xpCount = Math.round(6 * host.metaBonuses.beaconRewardMult);
          for (let k = 0; k < xpCount; k++) {
            const a = (k / xpCount) * TWO_PI + Math.random() * 0.25;
            host.pickups.spawn(fx, fy, Math.cos(a) * 110, Math.sin(a) * 110, 22, 1);
          }
          host.shockwaves.spawn(fx, fy, 16, empRadius, 18, 0.44, 0.22, 0.96, 1.0, 0.96);
          host.audio.playBeaconCapture(fx);
          host.onBeaconCaptured(fx, fy, empRadius);
        }
      } else {
        pool.flags[i] &= ~FEATURE_FLAG_PLAYER_INSIDE;
        if (pool.progress[i] > 0) {
          pool.progress[i] = Math.max(0, pool.progress[i] - dt * 0.08);
        }
      }
    } else if (kind === FEATURE_SLIPSTREAM) {
      if (state === FEATURE_STATE_COOLDOWN) {
        pool.auxTimer[i] -= dt;
        pool.progress[i] = Math.max(0, Math.min(1, 1 - pool.auxTimer[i] / 6.0));
        if (pool.auxTimer[i] <= 0) {
          pool.state[i] = FEATURE_STATE_ACTIVE;
          pool.progress[i] = 1;
        }
      } else if (!isDemo && dSq <= (rad + 14) * (rad + 14)) {
        pool.state[i] = FEATURE_STATE_COOLDOWN;
        pool.auxTimer[i] = 6.0;
        pool.progress[i] = 0;
        host.shockwaves.spawn(fx, fy, 14, 148, 12, 0.32, 0.24, 1.0, 0.72, 0.95);
        host.damageNumbers.spawn(fx, fy - 18, 3, DMG_NUM_GRAZE);
        host.onSlipstreamBoost(fx, fy);
      }
    } else if (kind === FEATURE_DROP_POD) {
      // Player approaches landed drop pod OR shoots it open
      if ((!isDemo && dSq <= (rad + 32) * (rad + 32)) || pool.hp[i] <= 0) {
        openDropPod(i, host);
      }
    } else if (kind === FEATURE_VOID_RIFT) {
      if (pool.hp[i] <= 0) {
        destroyVoidRift(i, host);
        continue;
      }
      if ((pool.flags[i] & FEATURE_FLAG_HIT_FLASH) !== 0) {
        pool.flags[i] &= ~FEATURE_FLAG_HIT_FLASH;
      }
      pool.auxTimer[i] -= dt;
      pool.progress[i] = Math.max(0, Math.min(1, 1 - pool.auxTimer[i] / 4.2));
      if (pool.auxTimer[i] <= 0) {
        pool.auxTimer[i] = host.challengeMods.riftPortalCount > 0 ? 3.8 : 4.5;
        host.queueRiftSpawn(fx, fy);
        // Emit 6 dodgeable magenta orbs from the pulsing rift
        if (!isDemo) {
          const orbSpd = 230 * host.challengeMods.enemyBulletSpeedMult;
          const orbDmg = 9 + Math.floor(host.wave * 0.45);
          const usePolarity = Boolean(host.polarityStormActive);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TWO_PI + pool.timer[i];
            const pol = usePolarity ? ((k & 1) === 0 ? POLARITY_SOLAR : POLARITY_ASTRAL) : POLARITY_NONE;
            host.enemyBullets.spawn(
              fx + Math.cos(a) * 18,
              fy + Math.sin(a) * 18,
              Math.cos(a) * orbSpd,
              Math.sin(a) * orbSpd,
              7.2,
              orbDmg,
              2.5,
              ENEMY_BULLET_BOSS_ORB,
              pol,
            );
          }
          host.shockwaves.spawn(fx, fy, 12, 118, 10, 0.3, 0.96, 0.22, 0.62, 0.9);
        }
      }
    } else if (kind === FEATURE_REFRACT_PILLAR) {
      if (pool.hp[i] <= 0) {
        // Pillar shatters into crystal debris
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TWO_PI + Math.random() * 0.3;
          const spd = 140 + Math.random() * 190;
          host.particles.spawn(fx, fy, Math.cos(a) * spd, Math.sin(a) * spd, a, (Math.random() - 0.5) * 14, 7.5, 0.45, 0.62, 0.92, 1.0, 0.96, PARTICLE_DEBRIS);
        }
        host.shockwaves.spawn(fx, fy, 10, 110, 10, 0.28, 0.62, 0.92, 1.0, 0.9);
        pool.swapRemove(i);
      }
    }
  }
}

function openDropPod(i: number, host: ArenaFeatureHost): void {
  const pool = host.arenaFeatures;
  const fx = pool.x[i];
  const fy = pool.y[i];
  pool.state[i] = FEATURE_STATE_COMPLETED;
  pool.timer[i] = 0.25;

  const baseDust = Math.round((32 + host.wave * 4) * host.metaBonuses.beaconRewardMult);
  host.awardAetherDust(baseDust, fx, fy);

  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TWO_PI + Math.random() * 0.3;
    host.pickups.spawn(fx, fy, Math.cos(a) * 105, Math.sin(a) * 105, 24, 1);
  }
  if (!host.curseAgg.disableHealPacks) {
    host.pickups.spawn(fx - 20, fy, -65, -24, 22, 2);
    host.pickups.spawn(fx + 20, fy, 65, 24, 22, 2);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TWO_PI;
    host.particles.spawn(fx, fy, Math.cos(a) * 210, Math.sin(a) * 210, a, 8, 6.2, 0.36, 1.0, 0.84, 0.32, 0.98, PARTICLE_SPARK);
  }
  host.shockwaves.spawn(fx, fy, 14, 155, 14, 0.34, 1.0, 0.84, 0.3, 0.96);
  host.audio.playBeaconCapture(fx);
  host.onDropPodOpened(fx, fy);
}

function destroyVoidRift(i: number, host: ArenaFeatureHost): void {
  const pool = host.arenaFeatures;
  const fx = pool.x[i];
  const fy = pool.y[i];
  const highVal = (pool.flags[i] & FEATURE_FLAG_HIGH_VALUE) !== 0;
  pool.state[i] = FEATURE_STATE_COMPLETED;
  pool.timer[i] = 0.3;

  const baseDust = Math.round((35 + host.wave * 4) * (highVal ? 1.25 : 1.0));
  host.awardAetherDust(baseDust, fx, fy);
  const bonusShards = highVal ? 8 : 3;

  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TWO_PI + Math.random() * 0.25;
    host.pickups.spawn(fx, fy, Math.cos(a) * 115, Math.sin(a) * 115, 26, 1);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TWO_PI + Math.random() * 0.2;
    const spd = 180 + Math.random() * 240;
    host.particles.spawn(fx, fy, Math.cos(a) * spd, Math.sin(a) * spd, a, (Math.random() - 0.5) * 14, 8.2, 0.44, 0.98, 0.24, 0.68, 0.98, PARTICLE_DEBRIS);
  }
  host.shockwaves.spawn(fx, fy, 16, 210, 16, 0.4, 0.98, 0.24, 0.68, 0.98);
  host.enemyBullets.clearRadius(fx, fy, 260);
  host.audio.playRiftDestroy(fx);
  host.addTrauma(0.32);
  host.onRiftDestroyed(fx, fy, bonusShards);
}

/**
 * Checks hostile enemy projectiles against active Refract Pillars (blocks enemy shots cleanly).
 */
export function handleEnemyBulletsVsPillars(
  features: ArenaFeaturePool,
  enemyBullets: EnemyBulletPool,
  particles: ParticlePool,
): void {
  if (features.count === 0 || enemyBullets.count === 0) return;
  for (let b = enemyBullets.count - 1; b >= 0; b--) {
    if (enemyBullets.reflected[b] !== 0) continue;
    const pIdx = features.findRefractPillarHit(enemyBullets.x[b], enemyBullets.y[b], enemyBullets.radius[b]);
    if (pIdx >= 0) {
      const bx = enemyBullets.x[b];
      const by = enemyBullets.y[b];
      features.hp[pIdx] -= 4;
      features.flags[pIdx] |= FEATURE_FLAG_HIT_FLASH;
      features.auxTimer[pIdx] = 0.1;
      particles.spawn(bx, by, -enemyBullets.vx[b] * 0.25, -enemyBullets.vy[b] * 0.25, enemyBullets.angle[b] + Math.PI, 0, 5.2, 0.2, 0.55, 0.94, 1.0, 0.95, PARTICLE_SPARK);
      enemyBullets.swapRemove(b);
    }
  }
}

/**
 * Checks player bullet at index `bIdx` against interactive arena features:
 * - Refract Pillar: splits un-refracted player shot into 3 high-damage `WEAPON_REFRACT_BEAM` rays!
 * - Void Rift / Landed Drop Pod: damages the landmark directly!
 * Returns `true` if the original bullet was consumed.
 */
export function handlePlayerBulletVsFeatures(
  bIdx: number,
  host: ArenaFeatureHost,
): boolean {
  const features = host.arenaFeatures;
  if (features.count === 0) return false;
  const b = host.bullets;
  const bx = b.x[bIdx];
  const by = b.y[bIdx];
  const hitR = b.width[bIdx] * 0.7 + 4;

  // 1. Refract Pillar: refract un-refracted bullet into 3 high-damage beams!
  if ((b.flags[bIdx] & BULLET_FLAG_REFRACTED) === 0) {
    const pillarIdx = features.findRefractPillarHit(bx, by, hitR);
    if (pillarIdx >= 0) {
      const baseAngle = b.angle[bIdx];
      const speed = Math.max(980, Math.hypot(b.vx[bIdx], b.vy[bIdx]) * 1.15);
      const bonus = host.activeAnomaly ? host.activeAnomaly.effects.prismWallRefractDmgBonus : 0;
      const routeRefractMult = host.refractDamageMult ?? 1.0;
      const dmg = b.damage[bIdx] * (1.25 + bonus) * routeRefractMult;
      const coreBonus = b.coreBonus[bIdx];
      const pierce = Math.max(3, b.pierceLeft[bIdx] + 2);
      const px = features.x[pillarIdx];
      const py = features.y[pillarIdx];
      const exitOffset = features.radius[pillarIdx] + 10;

      features.flags[pillarIdx] |= FEATURE_FLAG_HIT_FLASH;
      features.auxTimer[pillarIdx] = 0.12;

      for (let k = -1; k <= 1; k++) {
        const ang = baseAngle + k * 0.28;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        b.spawn(
          px + ca * exitOffset,
          py + sa * exitOffset,
          ca * speed,
          sa * speed,
          ang,
          62,
          10.5,
          dmg,
          coreBonus,
          0.76,
          pierce,
          BULLET_PIERCE,
          WEAPON_REFRACT_BEAM,
          BULLET_FLAG_REFRACTED,
        );
      }

      host.particles.spawn(px, py, 0, 0, baseAngle, 0, 18, 0.18, 0.58, 0.96, 1.0, 0.95, PARTICLE_GLOW);
      if (!host.isDemo) host.audio.playMirrorRefract(px);
      b.swapRemove(bIdx);
      return true;
    }
  }

  // 2. Destructible landmarks (Void Rift & Landed Drop Pod — NOT Refract Pillars)
  for (let f = 0; f < features.count; f++) {
    const k = features.kind[f];
    if (k !== FEATURE_VOID_RIFT && k !== FEATURE_DROP_POD) continue;
    if (features.state[f] !== FEATURE_STATE_ACTIVE || features.hp[f] <= 0) continue;
    const dx = bx - features.x[f];
    const dy = by - features.y[f];
    const r = features.radius[f] + hitR;
    if (dx * dx + dy * dy <= r * r) {
      features.hp[f] -= b.damage[bIdx];
      features.flags[f] |= FEATURE_FLAG_HIT_FLASH;
      features.auxTimer[f] = 0.08;
      host.particles.spawn(bx, by, -b.vx[bIdx] * 0.18, -b.vy[bIdx] * 0.18, b.angle[bIdx], 0, 5.0, 0.18, 1.0, 0.52, 0.82, 0.95, PARTICLE_SPARK);
      b.pierceLeft[bIdx] -= 1;
      if (b.pierceLeft[bIdx] <= 0) {
        b.swapRemove(bIdx);
        return true;
      }
      return false;
    }
  }

  return false;
}

/* ==================== Relics, Curses & Astral Shop Helpers ==================== */

export function pickRandomUnownedRelic(
  owned: readonly RelicId[],
  rng: SeededRng,
  preferredRarity?: RelicRarity,
): RelicId | null {
  const ownedSet = new Set<RelicId>(owned);
  const rarityOrder: RelicRarity[] = preferredRarity
    ? preferredRarity === 'abyssal'
      ? ['abyssal', 'rare', 'common']
      : preferredRarity === 'rare'
        ? ['rare', 'common', 'abyssal']
        : ['common', 'rare', 'abyssal']
    : ['common', 'rare', 'abyssal'];

  for (let r = 0; r < rarityOrder.length; r++) {
    const pool = RELIC_BY_RARITY[rarityOrder[r]].filter((def) => !ownedSet.has(def.id));
    if (pool.length > 0) {
      return rng.pick(pool).id;
    }
  }
  return null;
}

export function rollRelicChoices(
  owned: readonly RelicId[],
  rng: SeededRng,
  count = 3,
  wave = 1,
): RelicId[] {
  const chosen: RelicId[] = [];
  const excluded = new Set<RelicId>(owned);

  // Rarity probabilities escalate smoothly across campaign & endless waves
  const abyssalProb = wave >= 10 ? 0.24 : wave >= 6 ? 0.14 : 0.06;
  const rareProb = wave >= 10 ? 0.46 : wave >= 6 ? 0.42 : 0.3;

  for (let slot = 0; slot < count; slot++) {
    const roll = rng.next();
    let targetRarity: RelicRarity = 'common';
    if (roll < abyssalProb) {
      targetRarity = 'abyssal';
    } else if (roll < abyssalProb + rareProb) {
      targetRarity = 'rare';
    }

    const pick = pickRandomUnownedRelic([...excluded], rng, targetRarity);
    if (!pick) break;
    chosen.push(pick);
    excluded.add(pick);
  }
  return chosen;
}

export function buildShopOffers(
  wave: number,
  purchaseCounts: Readonly<Record<string, number>>,
  forgeDiscountPct: number,
  ownedRelics: readonly RelicId[],
): ShopOfferState[] {
  const offers: ShopOfferState[] = [];
  const ownedSet = new Set<RelicId>(ownedRelics);

  for (let i = 0; i < SHOP_ITEM_DEFS.length; i++) {
    const def = SHOP_ITEM_DEFS[i];
    if (wave < def.minWave) continue;
    // Skip relic crate if all relics of that rarity are already owned
    if (def.payload.relicRarity) {
      const avail = RELIC_BY_RARITY[def.payload.relicRarity].some((r) => !ownedSet.has(r.id));
      if (!avail) continue;
    }
    const prior = purchaseCounts[def.id] ?? 0;
    offers.push({
      itemId: def.id,
      price: getShopItemPrice(def.id, wave, prior, forgeDiscountPct),
      remaining: def.maxPerVisit > 0 ? def.maxPerVisit : 99,
      boughtThisVisit: 0,
    });
  }
  return offers;
}

export function rollShopCurseOffer(
  activeCurses: readonly CurseId[],
  rng: SeededRng,
): CurseId | null {
  const activeSet = new Set<CurseId>(activeCurses);
  const avail = ALL_CURSE_IDS.filter((id) => !activeSet.has(id));
  if (avail.length === 0) return null;
  return rng.pick(avail);
}

export function awardDustNumber(
  damageNumbers: DamageNumberPool,
  x: number,
  y: number,
  amount: number,
): void {
  if (amount <= 0) return;
  damageNumbers.spawn(x, y, amount, DMG_NUM_SHARD);
}
