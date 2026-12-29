import { SoundSynth } from '../audio/synth.ts';
import { ThemePalette } from '../config/themes.ts';
import { ExtendedBuildLevels } from '../config/upgrades.ts';
import {
  ELEMENTAL_PALETTES,
  SPECTRUM_TRIAD,
  sampleTriadColor,
} from '../render/vfxRendererExt.ts';
import { EnemyBulletPool } from './enemyProjectiles.ts';
import {
  BULLET_FLAG_REFRACTED,
  BULLET_NEEDLE,
  BULLET_PIERCE,
  BulletPool,
  ENEMY_AEGIS_PENTAGON,
  ENEMY_CORE,
  ENEMY_GRAV_ANCHOR,
  ENEMY_HEAVY,
  ENEMY_NOVA_BEACON,
  ENEMY_OCTO_HIVE,
  EnemyPool,
  MAX_ENEMIES,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  ParticlePool,
  ShockwavePool,
  WEAPON_REFRACT_BEAM,
} from './pools.ts';
import { GRID_CELL_SIZE, GRID_MASK, GRID_SHIFT, SpatialHashGrid } from './spatialHash.ts';

// ==================== Pool Capacities (Zero-GC Fixed TypedArrays) ====================
export const MAX_LIGHTNING_SEGMENTS = 640;
export const MAX_LIGHTNING_NODES = 224;
export const MAX_ORBITAL_LASERS = 28;
export const MAX_SINGULARITIES = 12;
export const MAX_HOMING_MISSILES = 144;
export const MISSILE_TRAIL_LEN = 8;
export const MAX_FROST_NOVAS = 28;
export const MAX_FROST_MARKS = 512;
export const MAX_PLASMA_WAKE = 200;
export const MAX_WINGMAN_DRONES = 7;
export const MAX_DRONE_BEAMS = 64;
export const MAX_CRESCENTS = 64;
export const MAX_STARBURSTS = 160;
export const MAX_CONTAGION_LINKS = 256;

// Base Skills + Fusion Beam Pools
export const MAX_BOOMERANGS = 40;
export const BOOMERANG_TRAIL_LEN = 7;
export const MAX_MORTAR_SHELLS = 28;
export const MAX_MORTAR_ZONES = 28;
export const MAX_MIRROR_TURRETS = 14;
export const MAX_MIRAGE_CLONES = 6;
export const MAX_MIRROR_BEAMS = 128;
export const MAX_CHRONO_NOVAS = 16;
export const MAX_PHOTON_WAVES = 28;
export const MAX_PRISM_METEORS = 20;
export const MAX_RESONANCE_RINGS = 16;
export const MAX_SPECTRUM_BEAMS = 16;
export const MAX_AURORA_NODES = 120;

const TWO_PI = Math.PI * 2;
const MAX_SPLITS_PER_FRAME = 20;
const MAX_LIGHTNING_CHAINS_PER_FRAME = 16;
const MAX_CRIT_SPLASHES_PER_FRAME = 20;
const MAX_CRYO_SHATTERS_PER_FRAME = 12;

export type VfxDamageSource =
  | 'chainLightning'
  | 'orbitalLaser'
  | 'singularity'
  | 'homingMissile'
  | 'frostNova'
  | 'plasmaWake'
  | 'wingmanDrone'
  | 'supernovaSlash'
  | 'critStarburst'
  | 'splitPrism'
  | 'prismBoomerang'
  | 'prismMortar'
  | 'mirrorTurret'
  | 'chronoNova'
  | 'prismMeteor'
  | 'resonanceRing'
  | 'spectrumCannon'
  | 'auroraRibbon'
  | 'railSpike'
  | 'gravityWell'
  | 'solarFlare'
  | 'phaseTurret'
  | 'voidScythe'
  | 'aegisPulse'
  | 'fusionPermafrostStorm'
  | 'fusionStellarCollapse'
  | 'fusionSwarmPrismBurst'
  | 'fusionSolarBladeTide'
  | 'fusionStarRingArray'
  | 'fusionAnnihilationStar'
  | 'fusionKaleidoBlades'
  | 'fusionChronoJudgement'
  | 'fusionMeteorStorm'
  | 'fusionHarmonicTide'
  | 'fusionSevenRaySever'
  | 'fusionAuroraCascade'
  | 'fusionRailStorm'
  | 'fusionCryoSingularity'
  | 'fusionSolarReaper'
  | 'fusionAegisCitadel'
  | 'weaponEvolution'
  | 'hullOverdrive'
  | 'tacticalPulse'
  | 'primary'
  | 'fusion';

export interface VfxPlayerView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angle: number;
  readonly dashTimer: number;
}

export interface VfxBladePositionsView {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly count: number;
}

export interface VfxUpdateContext {
  readonly player: VfxPlayerView;
  readonly enemies: EnemyPool;
  readonly grid: SpatialHashGrid;
  readonly particles: ParticlePool;
  readonly shockwaves: ShockwavePool;
  readonly bullets: BulletPool;
  readonly build: ExtendedBuildLevels;
  readonly damageMult: number;
  readonly primaryDamage?: number;
  readonly critChance: number;
  readonly critMult: number;
  readonly vfxAmp: number;
  readonly damageEnemy: (
    enemyIdx: number,
    damage: number,
    isCrit: boolean,
    source: VfxDamageSource,
  ) => void;
  readonly infectEnemy?: (enemyIdx: number, gen: number) => void;
  readonly enemyBullets?: EnemyBulletPool;
  readonly blades?: VfxBladePositionsView;
  readonly audio?: SoundSynth;
  readonly onChroma?: (amount: number) => void;
  readonly onSpaceRipple?: (
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength: number,
    hue: number,
  ) => void;
  readonly theme?: ThemePalette;
  readonly simTime?: number;
  readonly overdriveActive?: boolean;
  readonly isDemo?: boolean;
  // Zero-GC Relic, Anomaly & Synergy Scalar Extensions
  readonly arcChainBonus?: number;
  readonly pullRadiusMult?: number;
  readonly relicCryoShatter?: number;
  readonly relicArcCrit?: boolean;
  readonly relicDoubleEchoChance?: number;
  readonly relicFusionDmgMult?: number;
  readonly relicFusionCdMult?: number;
  readonly relicGravityEatBullets?: boolean;
  readonly synergyFrostTier?: number;
  readonly synergyLightningTier?: number;
  readonly synergyBeamTier?: number;
  readonly synergyBlastTier?: number;
  readonly synergyBladeTier?: number;
  readonly synergyBarrageTier?: number;
  readonly synergySurvivalTier?: number;
  // Additional zero-GC hull & combat bridge callbacks/scalars
  readonly extraDroneCount?: number;
  readonly droneDamageMult?: number;
  readonly skillRadiusMult?: number;
  readonly visibleTargetRange?: number;
  readonly forceArcCrit?: boolean;
  readonly onAegisShieldGain?: (amount: number) => void;
  readonly onOverdriveEnergyGain?: (amount: number) => void;
  // Zero-GC 64-slot shared DPS telemetry buffers
  readonly damageBySource?: Float64Array;
  readonly killsBySource?: Uint32Array;
}

export type VfxContext = VfxUpdateContext;

export function getCritBonusFromBuild(build: ExtendedBuildLevels): {
  critChanceBonus: number;
  critMultBonus: number;
} {
  const lv = build.critStarburst;
  return {
    critChanceBonus: lv * 0.06,
    critMultBonus: lv * 0.2,
  };
}

// ==================== Fixed-Capacity TypedArray VFX Pools ====================

export class LightningSegmentPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly y1 = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly x2 = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly y2 = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly width = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly life = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly maxLife = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly r = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly g = new Float32Array(MAX_LIGHTNING_SEGMENTS);
  readonly b = new Float32Array(MAX_LIGHTNING_SEGMENTS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    life: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const i =
      this.count < MAX_LIGHTNING_SEGMENTS
        ? this.count++
        : (Math.random() * MAX_LIGHTNING_SEGMENTS) | 0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.width[i] = width;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x1[i] = this.x1[last];
    this.y1[i] = this.y1[last];
    this.x2[i] = this.x2[last];
    this.y2[i] = this.y2[last];
    this.width[i] = this.width[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
  }
}

export class LightningNodePool {
  count = 0;
  readonly x = new Float32Array(MAX_LIGHTNING_NODES);
  readonly y = new Float32Array(MAX_LIGHTNING_NODES);
  readonly radius = new Float32Array(MAX_LIGHTNING_NODES);
  readonly life = new Float32Array(MAX_LIGHTNING_NODES);
  readonly maxLife = new Float32Array(MAX_LIGHTNING_NODES);
  readonly r = new Float32Array(MAX_LIGHTNING_NODES);
  readonly g = new Float32Array(MAX_LIGHTNING_NODES);
  readonly b = new Float32Array(MAX_LIGHTNING_NODES);

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, radius: number, life: number, r: number, g: number, b: number): void {
    const i =
      this.count < MAX_LIGHTNING_NODES ? this.count++ : (Math.random() * MAX_LIGHTNING_NODES) | 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = radius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
  }
}

export class OrbitalLaserPool {
  count = 0;
  readonly originX = new Float32Array(MAX_ORBITAL_LASERS);
  readonly originY = new Float32Array(MAX_ORBITAL_LASERS);
  readonly angle = new Float32Array(MAX_ORBITAL_LASERS);
  readonly angVel = new Float32Array(MAX_ORBITAL_LASERS);
  readonly length = new Float32Array(MAX_ORBITAL_LASERS);
  readonly width = new Float32Array(MAX_ORBITAL_LASERS);
  readonly life = new Float32Array(MAX_ORBITAL_LASERS);
  readonly maxLife = new Float32Array(MAX_ORBITAL_LASERS);
  readonly tickTimer = new Float32Array(MAX_ORBITAL_LASERS);
  readonly damage = new Float32Array(MAX_ORBITAL_LASERS);
  readonly r = new Float32Array(MAX_ORBITAL_LASERS);
  readonly g = new Float32Array(MAX_ORBITAL_LASERS);
  readonly b = new Float32Array(MAX_ORBITAL_LASERS);
  readonly followPlayer = new Uint8Array(MAX_ORBITAL_LASERS); // 1=follows player, 0=anchored (e.g. singularity fusion)

  clear(): void {
    this.count = 0;
  }

  spawn(
    originX: number,
    originY: number,
    angle: number,
    angVel: number,
    length: number,
    width: number,
    life: number,
    damage: number,
    r: number,
    g: number,
    b: number,
    followPlayer = 1,
  ): void {
    const i = this.count < MAX_ORBITAL_LASERS ? this.count++ : 0;
    this.originX[i] = originX;
    this.originY[i] = originY;
    this.angle[i] = angle;
    this.angVel[i] = angVel;
    this.length[i] = length;
    this.width[i] = width;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tickTimer[i] = 0.02;
    this.damage[i] = damage;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
    this.followPlayer[i] = followPlayer;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.originX[i] = this.originX[last];
    this.originY[i] = this.originY[last];
    this.angle[i] = this.angle[last];
    this.angVel[i] = this.angVel[last];
    this.length[i] = this.length[last];
    this.width[i] = this.width[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.damage[i] = this.damage[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
    this.followPlayer[i] = this.followPlayer[last];
  }
}

export class SingularityPool {
  count = 0;
  readonly x = new Float32Array(MAX_SINGULARITIES);
  readonly y = new Float32Array(MAX_SINGULARITIES);
  readonly vx = new Float32Array(MAX_SINGULARITIES);
  readonly vy = new Float32Array(MAX_SINGULARITIES);
  readonly radius = new Float32Array(MAX_SINGULARITIES);
  readonly coreRadius = new Float32Array(MAX_SINGULARITIES);
  readonly spinAngle = new Float32Array(MAX_SINGULARITIES);
  readonly life = new Float32Array(MAX_SINGULARITIES);
  readonly maxLife = new Float32Array(MAX_SINGULARITIES);
  readonly tickTimer = new Float32Array(MAX_SINGULARITIES);
  readonly pullStrength = new Float32Array(MAX_SINGULARITIES);
  readonly damage = new Float32Array(MAX_SINGULARITIES);
  readonly isStellar = new Uint8Array(MAX_SINGULARITIES); // 1 = fusionStellarCollapse
  readonly wellMode = new Uint8Array(MAX_SINGULARITIES); // 0=singularity, 1=gravityWell, 2=fusionCryoSingularity
  readonly slowFactor = new Float32Array(MAX_SINGULARITIES);
  readonly isEventHorizon = new Uint8Array(MAX_SINGULARITIES); // 1 = Nova-X super blackhole overdrive

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    coreRadius: number,
    life: number,
    pullStrength: number,
    damage: number,
    isStellar = 0,
    wellMode = 0,
    slowFactor = 0.45,
    isEventHorizon = 0,
  ): void {
    const i = this.count < MAX_SINGULARITIES ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.radius[i] = radius;
    this.coreRadius[i] = coreRadius;
    this.spinAngle[i] = Math.random() * TWO_PI;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tickTimer[i] = 0.14;
    this.pullStrength[i] = pullStrength;
    this.damage[i] = damage;
    this.isStellar[i] = isStellar;
    this.wellMode[i] = wellMode;
    this.slowFactor[i] = slowFactor;
    this.isEventHorizon[i] = isEventHorizon;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.radius[i] = this.radius[last];
    this.coreRadius[i] = this.coreRadius[last];
    this.spinAngle[i] = this.spinAngle[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.pullStrength[i] = this.pullStrength[last];
    this.damage[i] = this.damage[last];
    this.isStellar[i] = this.isStellar[last];
    this.wellMode[i] = this.wellMode[last];
    this.slowFactor[i] = this.slowFactor[last];
    this.isEventHorizon[i] = this.isEventHorizon[last];
  }
}

export class HomingMissilePool {
  count = 0;
  readonly x = new Float32Array(MAX_HOMING_MISSILES);
  readonly y = new Float32Array(MAX_HOMING_MISSILES);
  readonly vx = new Float32Array(MAX_HOMING_MISSILES);
  readonly vy = new Float32Array(MAX_HOMING_MISSILES);
  readonly angle = new Float32Array(MAX_HOMING_MISSILES);
  readonly speed = new Float32Array(MAX_HOMING_MISSILES);
  readonly turnRate = new Float32Array(MAX_HOMING_MISSILES);
  readonly life = new Float32Array(MAX_HOMING_MISSILES);
  readonly maxLife = new Float32Array(MAX_HOMING_MISSILES);
  readonly damage = new Float32Array(MAX_HOMING_MISSILES);
  readonly splashRadius = new Float32Array(MAX_HOMING_MISSILES);
  readonly targetIdx = new Int32Array(MAX_HOMING_MISSILES);
  readonly targetId = new Int32Array(MAX_HOMING_MISSILES);
  readonly r = new Float32Array(MAX_HOMING_MISSILES);
  readonly g = new Float32Array(MAX_HOMING_MISSILES);
  readonly b = new Float32Array(MAX_HOMING_MISSILES);
  readonly isSub = new Uint8Array(MAX_HOMING_MISSILES); // 1 = refracted sub-missile from fusionSwarmPrismBurst

  readonly trailX = new Float32Array(MAX_HOMING_MISSILES * MISSILE_TRAIL_LEN);
  readonly trailY = new Float32Array(MAX_HOMING_MISSILES * MISSILE_TRAIL_LEN);
  readonly trailHead = new Uint8Array(MAX_HOMING_MISSILES);
  readonly trailCount = new Uint8Array(MAX_HOMING_MISSILES);
  readonly trailTimer = new Float32Array(MAX_HOMING_MISSILES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    angle: number,
    speed: number,
    turnRate: number,
    life: number,
    damage: number,
    splashRadius: number,
    r: number,
    g: number,
    b: number,
    isSub = 0,
  ): number {
    if (this.count >= MAX_HOMING_MISSILES) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.angle[i] = angle;
    this.speed[i] = speed;
    this.vx[i] = Math.cos(angle) * speed;
    this.vy[i] = Math.sin(angle) * speed;
    this.turnRate[i] = turnRate;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.damage[i] = damage;
    this.splashRadius[i] = splashRadius;
    this.targetIdx[i] = -1;
    this.targetId[i] = -1;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
    this.isSub[i] = isSub;

    const base = i * MISSILE_TRAIL_LEN;
    this.trailX[base] = x;
    this.trailY[base] = y;
    this.trailHead[i] = 0;
    this.trailCount[i] = 1;
    this.trailTimer[i] = 0.022;
    return i;
  }

  pushTrailPoint(i: number, x: number, y: number): void {
    const nextHead = (this.trailHead[i] + 1) % MISSILE_TRAIL_LEN;
    const base = i * MISSILE_TRAIL_LEN;
    this.trailX[base + nextHead] = x;
    this.trailY[base + nextHead] = y;
    this.trailHead[i] = nextHead;
    if (this.trailCount[i] < MISSILE_TRAIL_LEN) {
      this.trailCount[i]++;
    }
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.angle[i] = this.angle[last];
    this.speed[i] = this.speed[last];
    this.turnRate[i] = this.turnRate[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.damage[i] = this.damage[last];
    this.splashRadius[i] = this.splashRadius[last];
    this.targetIdx[i] = this.targetIdx[last];
    this.targetId[i] = this.targetId[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
    this.isSub[i] = this.isSub[last];
    this.trailHead[i] = this.trailHead[last];
    this.trailCount[i] = this.trailCount[last];
    this.trailTimer[i] = this.trailTimer[last];
    const dstBase = i * MISSILE_TRAIL_LEN;
    const srcBase = last * MISSILE_TRAIL_LEN;
    for (let k = 0; k < MISSILE_TRAIL_LEN; k++) {
      this.trailX[dstBase + k] = this.trailX[srcBase + k];
      this.trailY[dstBase + k] = this.trailY[srcBase + k];
    }
  }
}

export class FrostNovaPool {
  count = 0;
  readonly x = new Float32Array(MAX_FROST_NOVAS);
  readonly y = new Float32Array(MAX_FROST_NOVAS);
  readonly radius = new Float32Array(MAX_FROST_NOVAS);
  readonly prevRadius = new Float32Array(MAX_FROST_NOVAS);
  readonly maxRadius = new Float32Array(MAX_FROST_NOVAS);
  readonly life = new Float32Array(MAX_FROST_NOVAS);
  readonly maxLife = new Float32Array(MAX_FROST_NOVAS);
  readonly damage = new Float32Array(MAX_FROST_NOVAS);
  readonly slowDuration = new Float32Array(MAX_FROST_NOVAS);
  readonly slowFactor = new Float32Array(MAX_FROST_NOVAS);
  readonly freezeDuration = new Float32Array(MAX_FROST_NOVAS);
  readonly rot = new Float32Array(MAX_FROST_NOVAS);
  readonly stormTriggered = new Uint8Array(MAX_FROST_NOVAS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    damage: number,
    slowDuration: number,
    slowFactor: number,
    freezeDuration = 0,
  ): void {
    const i = this.count < MAX_FROST_NOVAS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = 18;
    this.prevRadius[i] = 0;
    this.maxRadius[i] = maxRadius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.damage[i] = damage;
    this.slowDuration[i] = slowDuration;
    this.slowFactor[i] = slowFactor;
    this.freezeDuration[i] = freezeDuration;
    this.rot[i] = Math.random() * (Math.PI / 3);
    this.stormTriggered[i] = 0;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.prevRadius[i] = this.prevRadius[last];
    this.maxRadius[i] = this.maxRadius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.damage[i] = this.damage[last];
    this.slowDuration[i] = this.slowDuration[last];
    this.slowFactor[i] = this.slowFactor[last];
    this.freezeDuration[i] = this.freezeDuration[last];
    this.rot[i] = this.rot[last];
    this.stormTriggered[i] = this.stormTriggered[last];
  }
}

export class FrostMarkPool {
  count = 0;
  readonly x = new Float32Array(MAX_FROST_MARKS);
  readonly y = new Float32Array(MAX_FROST_MARKS);
  readonly size = new Float32Array(MAX_FROST_MARKS);
  readonly alpha = new Float32Array(MAX_FROST_MARKS);
  readonly rot = new Float32Array(MAX_FROST_MARKS);

  clear(): void {
    this.count = 0;
  }

  push(x: number, y: number, size: number, alpha: number, rot: number): void {
    if (this.count >= MAX_FROST_MARKS) return;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.size[i] = size;
    this.alpha[i] = alpha;
    this.rot[i] = rot;
  }
}

export class PlasmaWakePool {
  count = 0;
  readonly x = new Float32Array(MAX_PLASMA_WAKE);
  readonly y = new Float32Array(MAX_PLASMA_WAKE);
  readonly radius = new Float32Array(MAX_PLASMA_WAKE);
  readonly life = new Float32Array(MAX_PLASMA_WAKE);
  readonly maxLife = new Float32Array(MAX_PLASMA_WAKE);
  readonly tickTimer = new Float32Array(MAX_PLASMA_WAKE);
  readonly damage = new Float32Array(MAX_PLASMA_WAKE);
  readonly heat = new Float32Array(MAX_PLASMA_WAKE);
  readonly spin = new Float32Array(MAX_PLASMA_WAKE);

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, radius: number, life: number, damage: number, heat: number): void {
    const i = this.count < MAX_PLASMA_WAKE ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = radius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tickTimer[i] = 0.05;
    this.damage[i] = damage;
    this.heat[i] = heat;
    this.spin[i] = Math.random() * TWO_PI;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.damage[i] = this.damage[last];
    this.heat[i] = this.heat[last];
    this.spin[i] = this.spin[last];
  }
}

export class WingmanDronePool {
  count = 0;
  readonly orbitAngle = new Float32Array(MAX_WINGMAN_DRONES);
  readonly x = new Float32Array(MAX_WINGMAN_DRONES);
  readonly y = new Float32Array(MAX_WINGMAN_DRONES);
  readonly aimAngle = new Float32Array(MAX_WINGMAN_DRONES);
  readonly fireTimer = new Float32Array(MAX_WINGMAN_DRONES);
  readonly muzzleFlash = new Float32Array(MAX_WINGMAN_DRONES);

  clear(): void {
    this.count = 0;
    this.orbitAngle.fill(0);
    this.fireTimer.fill(0);
    this.muzzleFlash.fill(0);
  }
}

export class DroneBeamPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_DRONE_BEAMS);
  readonly y1 = new Float32Array(MAX_DRONE_BEAMS);
  readonly x2 = new Float32Array(MAX_DRONE_BEAMS);
  readonly y2 = new Float32Array(MAX_DRONE_BEAMS);
  readonly life = new Float32Array(MAX_DRONE_BEAMS);
  readonly maxLife = new Float32Array(MAX_DRONE_BEAMS);
  readonly width = new Float32Array(MAX_DRONE_BEAMS);

  clear(): void {
    this.count = 0;
  }

  spawn(x1: number, y1: number, x2: number, y2: number, width: number, life: number): void {
    const i = this.count < MAX_DRONE_BEAMS ? this.count++ : 0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.width[i] = width;
    this.life[i] = life;
    this.maxLife[i] = life;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x1[i] = this.x1[last];
    this.y1[i] = this.y1[last];
    this.x2[i] = this.x2[last];
    this.y2[i] = this.y2[last];
    this.width[i] = this.width[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
  }
}

export class CrescentSlashPool {
  count = 0;
  readonly x = new Float32Array(MAX_CRESCENTS);
  readonly y = new Float32Array(MAX_CRESCENTS);
  readonly vx = new Float32Array(MAX_CRESCENTS);
  readonly vy = new Float32Array(MAX_CRESCENTS);
  readonly angle = new Float32Array(MAX_CRESCENTS);
  readonly radius = new Float32Array(MAX_CRESCENTS);
  readonly arcWidth = new Float32Array(MAX_CRESCENTS);
  readonly life = new Float32Array(MAX_CRESCENTS);
  readonly maxLife = new Float32Array(MAX_CRESCENTS);
  readonly damage = new Float32Array(MAX_CRESCENTS);
  readonly tickTimer = new Float32Array(MAX_CRESCENTS);
  readonly wakeTimer = new Float32Array(MAX_CRESCENTS);
  readonly isSolar = new Uint8Array(MAX_CRESCENTS); // 1 = fusionSolarBladeTide
  readonly r = new Float32Array(MAX_CRESCENTS);
  readonly g = new Float32Array(MAX_CRESCENTS);
  readonly b = new Float32Array(MAX_CRESCENTS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    angle: number,
    speed: number,
    radius: number,
    arcWidth: number,
    life: number,
    damage: number,
    r: number,
    g: number,
    b: number,
    isSolar = 0,
  ): void {
    const i = this.count < MAX_CRESCENTS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.angle[i] = angle;
    this.vx[i] = Math.cos(angle) * speed;
    this.vy[i] = Math.sin(angle) * speed;
    this.radius[i] = radius;
    this.arcWidth[i] = arcWidth;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.damage[i] = damage;
    this.tickTimer[i] = 0.015;
    this.wakeTimer[i] = 0.04;
    this.isSolar[i] = isSolar;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.angle[i] = this.angle[last];
    this.radius[i] = this.radius[last];
    this.arcWidth[i] = this.arcWidth[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.damage[i] = this.damage[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.wakeTimer[i] = this.wakeTimer[last];
    this.isSolar[i] = this.isSolar[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
  }
}

export class StarburstPool {
  count = 0;
  readonly x = new Float32Array(MAX_STARBURSTS);
  readonly y = new Float32Array(MAX_STARBURSTS);
  readonly scale = new Float32Array(MAX_STARBURSTS);
  readonly maxScale = new Float32Array(MAX_STARBURSTS);
  readonly rot = new Float32Array(MAX_STARBURSTS);
  readonly life = new Float32Array(MAX_STARBURSTS);
  readonly maxLife = new Float32Array(MAX_STARBURSTS);
  readonly r = new Float32Array(MAX_STARBURSTS);
  readonly g = new Float32Array(MAX_STARBURSTS);
  readonly b = new Float32Array(MAX_STARBURSTS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    maxScale: number,
    rot: number,
    life: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const i = this.count < MAX_STARBURSTS ? this.count++ : (Math.random() * MAX_STARBURSTS) | 0;
    this.x[i] = x;
    this.y[i] = y;
    this.scale[i] = maxScale * 0.25;
    this.maxScale[i] = maxScale;
    this.rot[i] = rot;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.scale[i] = this.scale[last];
    this.maxScale[i] = this.maxScale[last];
    this.rot[i] = this.rot[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
  }
}

export class ContagionLinkPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_CONTAGION_LINKS);
  readonly y1 = new Float32Array(MAX_CONTAGION_LINKS);
  readonly x2 = new Float32Array(MAX_CONTAGION_LINKS);
  readonly y2 = new Float32Array(MAX_CONTAGION_LINKS);
  readonly life = new Float32Array(MAX_CONTAGION_LINKS);
  readonly maxLife = new Float32Array(MAX_CONTAGION_LINKS);
  readonly pulsePhase = new Float32Array(MAX_CONTAGION_LINKS);

  clear(): void {
    this.count = 0;
  }

  spawn(x1: number, y1: number, x2: number, y2: number, life = 0.34): void {
    const i =
      this.count < MAX_CONTAGION_LINKS ? this.count++ : (Math.random() * MAX_CONTAGION_LINKS) | 0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.pulsePhase[i] = Math.random() * TWO_PI;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x1[i] = this.x1[last];
    this.y1[i] = this.y1[last];
    this.x2[i] = this.x2[last];
    this.y2[i] = this.y2[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.pulsePhase[i] = this.pulsePhase[last];
  }
}

// ==================== 4 Brand-New Base Skill Pools ====================

export class BoomerangPool {
  count = 0;
  readonly x = new Float32Array(MAX_BOOMERANGS);
  readonly y = new Float32Array(MAX_BOOMERANGS);
  readonly vx = new Float32Array(MAX_BOOMERANGS);
  readonly vy = new Float32Array(MAX_BOOMERANGS);
  readonly spin = new Float32Array(MAX_BOOMERANGS);
  readonly curveDir = new Float32Array(MAX_BOOMERANGS); // +1 or -1 arc side
  readonly age = new Float32Array(MAX_BOOMERANGS);
  readonly outDuration = new Float32Array(MAX_BOOMERANGS);
  readonly maxAge = new Float32Array(MAX_BOOMERANGS);
  readonly radius = new Float32Array(MAX_BOOMERANGS);
  readonly damage = new Float32Array(MAX_BOOMERANGS);
  readonly tickTimer = new Float32Array(MAX_BOOMERANGS);
  readonly refractCd = new Float32Array(MAX_BOOMERANGS);
  readonly boomKind = new Uint8Array(MAX_BOOMERANGS); // 0=prismBoomerang, 1=voidScythe, 2=fusionSolarReaper
  readonly executeBonus = new Float32Array(MAX_BOOMERANGS);
  readonly flameTimer = new Float32Array(MAX_BOOMERANGS);

  // Zero-GC circular ribbon trail history
  readonly trailX = new Float32Array(MAX_BOOMERANGS * BOOMERANG_TRAIL_LEN);
  readonly trailY = new Float32Array(MAX_BOOMERANGS * BOOMERANG_TRAIL_LEN);
  readonly trailHead = new Uint8Array(MAX_BOOMERANGS);
  readonly trailCount = new Uint8Array(MAX_BOOMERANGS);
  readonly trailTimer = new Float32Array(MAX_BOOMERANGS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    angle: number,
    speed: number,
    curveDir: number,
    radius: number,
    damage: number,
    boomKind = 0,
    executeBonus = 0,
  ): void {
    const i = this.count < MAX_BOOMERANGS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = Math.cos(angle) * speed;
    this.vy[i] = Math.sin(angle) * speed;
    this.spin[i] = angle;
    this.curveDir[i] = curveDir;
    this.age[i] = 0;
    this.outDuration[i] = boomKind >= 1 ? 0.68 : 0.56;
    this.maxAge[i] = boomKind >= 1 ? 1.95 : 1.65;
    this.radius[i] = radius;
    this.damage[i] = damage;
    this.tickTimer[i] = 0.02;
    this.refractCd[i] = 0;
    this.boomKind[i] = boomKind;
    this.executeBonus[i] = executeBonus;
    this.flameTimer[i] = 0.08;

    const base = i * BOOMERANG_TRAIL_LEN;
    this.trailX[base] = x;
    this.trailY[base] = y;
    this.trailHead[i] = 0;
    this.trailCount[i] = 1;
    this.trailTimer[i] = 0.018;
  }

  pushTrailPoint(i: number, x: number, y: number): void {
    const nextHead = (this.trailHead[i] + 1) % BOOMERANG_TRAIL_LEN;
    const base = i * BOOMERANG_TRAIL_LEN;
    this.trailX[base + nextHead] = x;
    this.trailY[base + nextHead] = y;
    this.trailHead[i] = nextHead;
    if (this.trailCount[i] < BOOMERANG_TRAIL_LEN) {
      this.trailCount[i]++;
    }
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.spin[i] = this.spin[last];
    this.curveDir[i] = this.curveDir[last];
    this.age[i] = this.age[last];
    this.outDuration[i] = this.outDuration[last];
    this.maxAge[i] = this.maxAge[last];
    this.radius[i] = this.radius[last];
    this.damage[i] = this.damage[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.refractCd[i] = this.refractCd[last];
    this.boomKind[i] = this.boomKind[last];
    this.executeBonus[i] = this.executeBonus[last];
    this.flameTimer[i] = this.flameTimer[last];
    this.trailHead[i] = this.trailHead[last];
    this.trailCount[i] = this.trailCount[last];
    this.trailTimer[i] = this.trailTimer[last];
    const dstBase = i * BOOMERANG_TRAIL_LEN;
    const srcBase = last * BOOMERANG_TRAIL_LEN;
    for (let k = 0; k < BOOMERANG_TRAIL_LEN; k++) {
      this.trailX[dstBase + k] = this.trailX[srcBase + k];
      this.trailY[dstBase + k] = this.trailY[srcBase + k];
    }
  }
}

export class MortarShellPool {
  count = 0;
  readonly startX = new Float32Array(MAX_MORTAR_SHELLS);
  readonly startY = new Float32Array(MAX_MORTAR_SHELLS);
  readonly targetX = new Float32Array(MAX_MORTAR_SHELLS);
  readonly targetY = new Float32Array(MAX_MORTAR_SHELLS);
  readonly x = new Float32Array(MAX_MORTAR_SHELLS);
  readonly y = new Float32Array(MAX_MORTAR_SHELLS);
  readonly progress = new Float32Array(MAX_MORTAR_SHELLS); // 0..1
  readonly flightTime = new Float32Array(MAX_MORTAR_SHELLS);
  readonly blastRadius = new Float32Array(MAX_MORTAR_SHELLS);
  readonly damage = new Float32Array(MAX_MORTAR_SHELLS);
  readonly isChrono = new Uint8Array(MAX_MORTAR_SHELLS); // 1 = fusionChronoJudgement

  clear(): void {
    this.count = 0;
  }

  spawn(
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    flightTime: number,
    blastRadius: number,
    damage: number,
    isChrono = 0,
  ): void {
    const i = this.count < MAX_MORTAR_SHELLS ? this.count++ : 0;
    this.startX[i] = sx;
    this.startY[i] = sy;
    this.targetX[i] = tx;
    this.targetY[i] = ty;
    this.x[i] = sx;
    this.y[i] = sy;
    this.progress[i] = 0;
    this.flightTime[i] = Math.max(0.25, flightTime);
    this.blastRadius[i] = blastRadius;
    this.damage[i] = damage;
    this.isChrono[i] = isChrono;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.startX[i] = this.startX[last];
    this.startY[i] = this.startY[last];
    this.targetX[i] = this.targetX[last];
    this.targetY[i] = this.targetY[last];
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.progress[i] = this.progress[last];
    this.flightTime[i] = this.flightTime[last];
    this.blastRadius[i] = this.blastRadius[last];
    this.damage[i] = this.damage[last];
    this.isChrono[i] = this.isChrono[last];
  }
}

export class MortarZonePool {
  count = 0;
  readonly x = new Float32Array(MAX_MORTAR_ZONES);
  readonly y = new Float32Array(MAX_MORTAR_ZONES);
  readonly radius = new Float32Array(MAX_MORTAR_ZONES);
  readonly life = new Float32Array(MAX_MORTAR_ZONES);
  readonly maxLife = new Float32Array(MAX_MORTAR_ZONES);
  readonly tickTimer = new Float32Array(MAX_MORTAR_ZONES);
  readonly damage = new Float32Array(MAX_MORTAR_ZONES);
  readonly isChrono = new Uint8Array(MAX_MORTAR_ZONES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    radius: number,
    life: number,
    damage: number,
    isChrono = 0,
  ): void {
    const i = this.count < MAX_MORTAR_ZONES ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = radius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tickTimer[i] = 0.14;
    this.damage[i] = damage;
    this.isChrono[i] = isChrono;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.damage[i] = this.damage[last];
    this.isChrono[i] = this.isChrono[last];
  }
}

export class MirrorTurretPool {
  count = 0;
  readonly x = new Float32Array(MAX_MIRROR_TURRETS);
  readonly y = new Float32Array(MAX_MIRROR_TURRETS);
  readonly angle = new Float32Array(MAX_MIRROR_TURRETS);
  readonly fireTimer = new Float32Array(MAX_MIRROR_TURRETS);
  readonly pulse = new Float32Array(MAX_MIRROR_TURRETS);
  readonly turretKind = new Uint8Array(MAX_MIRROR_TURRETS); // 0=mirrorTurret, 1=phaseTurret

  clear(): void {
    this.count = 0;
    this.x.fill(0);
    this.y.fill(0);
    this.fireTimer.fill(0);
    this.pulse.fill(0);
    this.turretKind.fill(0);
  }
}

export class MirrorBeamPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_MIRROR_BEAMS);
  readonly y1 = new Float32Array(MAX_MIRROR_BEAMS);
  readonly x2 = new Float32Array(MAX_MIRROR_BEAMS);
  readonly y2 = new Float32Array(MAX_MIRROR_BEAMS);
  readonly width = new Float32Array(MAX_MIRROR_BEAMS);
  readonly life = new Float32Array(MAX_MIRROR_BEAMS);
  readonly maxLife = new Float32Array(MAX_MIRROR_BEAMS);
  readonly r = new Float32Array(MAX_MIRROR_BEAMS);
  readonly g = new Float32Array(MAX_MIRROR_BEAMS);
  readonly b = new Float32Array(MAX_MIRROR_BEAMS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    life: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const i =
      this.count < MAX_MIRROR_BEAMS ? this.count++ : (Math.random() * MAX_MIRROR_BEAMS) | 0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.width[i] = width;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x1[i] = this.x1[last];
    this.y1[i] = this.y1[last];
    this.x2[i] = this.x2[last];
    this.y2[i] = this.y2[last];
    this.width[i] = this.width[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
  }
}

export class ChronoNovaPool {
  count = 0;
  readonly x = new Float32Array(MAX_CHRONO_NOVAS);
  readonly y = new Float32Array(MAX_CHRONO_NOVAS);
  readonly radius = new Float32Array(MAX_CHRONO_NOVAS);
  readonly prevRadius = new Float32Array(MAX_CHRONO_NOVAS);
  readonly maxRadius = new Float32Array(MAX_CHRONO_NOVAS);
  readonly life = new Float32Array(MAX_CHRONO_NOVAS);
  readonly maxLife = new Float32Array(MAX_CHRONO_NOVAS);
  readonly damage = new Float32Array(MAX_CHRONO_NOVAS);
  readonly vulnBonus = new Float32Array(MAX_CHRONO_NOVAS);
  readonly rot = new Float32Array(MAX_CHRONO_NOVAS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    damage: number,
    vulnBonus: number,
  ): void {
    const i = this.count < MAX_CHRONO_NOVAS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = 24;
    this.prevRadius[i] = 0;
    this.maxRadius[i] = maxRadius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.damage[i] = damage;
    this.vulnBonus[i] = vulnBonus;
    this.rot[i] = Math.random() * TWO_PI;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.prevRadius[i] = this.prevRadius[last];
    this.maxRadius[i] = this.maxRadius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.damage[i] = this.damage[last];
    this.vulnBonus[i] = this.vulnBonus[last];
    this.rot[i] = this.rot[last];
  }
}

export class PhotonWavePool {
  count = 0;
  readonly x = new Float32Array(MAX_PHOTON_WAVES);
  readonly y = new Float32Array(MAX_PHOTON_WAVES);
  readonly radius = new Float32Array(MAX_PHOTON_WAVES);
  readonly maxRadius = new Float32Array(MAX_PHOTON_WAVES);
  readonly life = new Float32Array(MAX_PHOTON_WAVES);
  readonly maxLife = new Float32Array(MAX_PHOTON_WAVES);
  readonly r = new Float32Array(MAX_PHOTON_WAVES);
  readonly g = new Float32Array(MAX_PHOTON_WAVES);
  readonly b = new Float32Array(MAX_PHOTON_WAVES);
  readonly harmonics = new Float32Array(MAX_PHOTON_WAVES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    r: number,
    g: number,
    b: number,
    harmonics = 3.0,
  ): void {
    const i = this.count < MAX_PHOTON_WAVES ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = 16;
    this.maxRadius[i] = maxRadius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
    this.harmonics[i] = harmonics;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.maxRadius[i] = this.maxRadius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
    this.harmonics[i] = this.harmonics[last];
  }
}

export class PrismMeteorPool {
  count = 0;
  readonly x = new Float32Array(MAX_PRISM_METEORS);
  readonly y = new Float32Array(MAX_PRISM_METEORS);
  readonly progress = new Float32Array(MAX_PRISM_METEORS);
  readonly duration = new Float32Array(MAX_PRISM_METEORS);
  readonly radius = new Float32Array(MAX_PRISM_METEORS);
  readonly damage = new Float32Array(MAX_PRISM_METEORS);
  readonly isStorm = new Uint8Array(MAX_PRISM_METEORS);
  readonly hue = new Float32Array(MAX_PRISM_METEORS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    duration: number,
    radius: number,
    damage: number,
    isStorm: number,
    hue: number,
  ): void {
    const i = this.count < MAX_PRISM_METEORS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.progress[i] = 0;
    this.duration[i] = Math.max(0.24, duration);
    this.radius[i] = radius;
    this.damage[i] = damage;
    this.isStorm[i] = isStorm;
    this.hue[i] = hue;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.progress[i] = this.progress[last];
    this.duration[i] = this.duration[last];
    this.radius[i] = this.radius[last];
    this.damage[i] = this.damage[last];
    this.isStorm[i] = this.isStorm[last];
    this.hue[i] = this.hue[last];
  }
}

export class ResonanceRingPool {
  count = 0;
  readonly x = new Float32Array(MAX_RESONANCE_RINGS);
  readonly y = new Float32Array(MAX_RESONANCE_RINGS);
  readonly radius = new Float32Array(MAX_RESONANCE_RINGS);
  readonly prevRadius = new Float32Array(MAX_RESONANCE_RINGS);
  readonly maxRadius = new Float32Array(MAX_RESONANCE_RINGS);
  readonly life = new Float32Array(MAX_RESONANCE_RINGS);
  readonly maxLife = new Float32Array(MAX_RESONANCE_RINGS);
  readonly damage = new Float32Array(MAX_RESONANCE_RINGS);
  readonly vulnBonus = new Float32Array(MAX_RESONANCE_RINGS);
  readonly isHarmonicTide = new Uint8Array(MAX_RESONANCE_RINGS);
  readonly secondBlastDone = new Uint8Array(MAX_RESONANCE_RINGS);
  readonly ringKind = new Uint8Array(MAX_RESONANCE_RINGS); // 0=resonanceRing, 1=aegisPulse, 2=fusionAegisCitadel
  readonly bulletsCleared = new Int16Array(MAX_RESONANCE_RINGS);
  readonly shieldPer4 = new Float32Array(MAX_RESONANCE_RINGS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    damage: number,
    vulnBonus: number,
    isHarmonicTide: number,
    ringKind = 0,
    shieldPer4 = 0,
  ): void {
    const i = this.count < MAX_RESONANCE_RINGS ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = 20;
    this.prevRadius[i] = 0;
    this.maxRadius[i] = maxRadius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.damage[i] = damage;
    this.vulnBonus[i] = vulnBonus;
    this.isHarmonicTide[i] = isHarmonicTide;
    this.secondBlastDone[i] = 0;
    this.ringKind[i] = ringKind;
    this.bulletsCleared[i] = 0;
    this.shieldPer4[i] = shieldPer4;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.prevRadius[i] = this.prevRadius[last];
    this.maxRadius[i] = this.maxRadius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.damage[i] = this.damage[last];
    this.vulnBonus[i] = this.vulnBonus[last];
    this.isHarmonicTide[i] = this.isHarmonicTide[last];
    this.secondBlastDone[i] = this.secondBlastDone[last];
    this.ringKind[i] = this.ringKind[last];
    this.bulletsCleared[i] = this.bulletsCleared[last];
    this.shieldPer4[i] = this.shieldPer4[last];
  }
}

export class SpectrumBeamPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly y1 = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly x2 = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly y2 = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly width = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly life = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly maxLife = new Float32Array(MAX_SPECTRUM_BEAMS);
  readonly hueShift = new Float32Array(MAX_SPECTRUM_BEAMS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    life: number,
    hueShift: number,
  ): void {
    const i = this.count < MAX_SPECTRUM_BEAMS ? this.count++ : 0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.width[i] = width;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.hueShift[i] = hueShift;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x1[i] = this.x1[last];
    this.y1[i] = this.y1[last];
    this.x2[i] = this.x2[last];
    this.y2[i] = this.y2[last];
    this.width[i] = this.width[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.hueShift[i] = this.hueShift[last];
  }
}

export class AuroraNodePool {
  count = 0;
  readonly x = new Float32Array(MAX_AURORA_NODES);
  readonly y = new Float32Array(MAX_AURORA_NODES);
  readonly radius = new Float32Array(MAX_AURORA_NODES);
  readonly life = new Float32Array(MAX_AURORA_NODES);
  readonly maxLife = new Float32Array(MAX_AURORA_NODES);
  readonly tickTimer = new Float32Array(MAX_AURORA_NODES);
  readonly damage = new Float32Array(MAX_AURORA_NODES);
  readonly hue = new Float32Array(MAX_AURORA_NODES);

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, radius: number, life: number, damage: number, hue: number): void {
    const i = this.count < MAX_AURORA_NODES ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = radius;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tickTimer[i] = 0.06;
    this.damage[i] = damage;
    this.hue[i] = hue;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.tickTimer[i] = this.tickTimer[last];
    this.damage[i] = this.damage[last];
    this.hue[i] = this.hue[last];
  }
}

// ==================== Main Zero-GC VFX Simulation Manager ====================

export class VfxSystemManager {
  readonly lightningSegments = new LightningSegmentPool();
  readonly lightningNodes = new LightningNodePool();
  readonly orbitalLasers = new OrbitalLaserPool();
  readonly singularities = new SingularityPool();
  readonly homingMissiles = new HomingMissilePool();
  readonly frostNovas = new FrostNovaPool();
  readonly frostMarks = new FrostMarkPool();
  readonly plasmaWake = new PlasmaWakePool();
  readonly wingmanDrones = new WingmanDronePool();
  readonly droneBeams = new DroneBeamPool();
  readonly crescents = new CrescentSlashPool();
  readonly starbursts = new StarburstPool();
  readonly contagionLinks = new ContagionLinkPool();

  // Base Skill Pools + Fusion Laser Web Pool + Expanding Photon Wavefronts
  readonly boomerangs = new BoomerangPool();
  readonly mortarShells = new MortarShellPool();
  readonly mortarZones = new MortarZonePool();
  readonly mirrorTurrets = new MirrorTurretPool();
  readonly mirrorBeams = new MirrorBeamPool();
  readonly chronoNovas = new ChronoNovaPool();
  readonly photonWaves = new PhotonWavePool();

  // Mega-Content 4 New High-Spectacle Active Skill Pools
  readonly prismMeteors = new PrismMeteorPool();
  readonly resonanceRings = new ResonanceRingPool();
  readonly spectrumBeams = new SpectrumBeamPool();
  readonly auroraNodes = new AuroraNodePool();

  // Enemy chill, hard-freeze, burn & chrono vulnerability tracking parallel to EnemyPool (validated by enemy id)
  private readonly chillTimer = new Float32Array(MAX_ENEMIES);
  private readonly chillSlow = new Float32Array(MAX_ENEMIES);
  private readonly chillEnemyId = new Int32Array(MAX_ENEMIES);
  private readonly freezeTimer = new Float32Array(MAX_ENEMIES);
  private readonly freezeEnemyId = new Int32Array(MAX_ENEMIES);
  private readonly burnTimer = new Float32Array(MAX_ENEMIES);
  private readonly burnDps = new Float32Array(MAX_ENEMIES);
  private readonly burnTick = new Float32Array(MAX_ENEMIES);
  private readonly burnEnemyId = new Int32Array(MAX_ENEMIES);
  private readonly vulnTimer = new Float32Array(MAX_ENEMIES);
  private readonly vulnBonus = new Float32Array(MAX_ENEMIES);
  private readonly vulnEnemyId = new Int32Array(MAX_ENEMIES);

  // Periodic skill timers
  private orbitalLaserTimer = 1.4;
  private singularityTimer = 2.6;
  private missileTimer = 1.2;
  private frostNovaTimer = 1.8;
  private slashTimer = 1.6;
  private boomerangTimer = 1.3;
  private mortarTimer = 1.9;
  private chronoTimer = 2.4;
  private meteorTimer = 1.7;
  private resonanceTimer = 2.1;
  private spectrumTimer = 2.3;
  private auroraSlashTimer = 1.6;
  // 6 Brand-New High-Energy Skill Timers
  private railSpikeTimer = 1.4;
  private gravityWellTimer = 2.4;
  private solarFlareTimer = 2.0;
  private voidScytheTimer = 1.8;
  private aegisPulseTimer = 2.6;
  private aegisCitadelAutoTimer = 2.2;
  // Synergy & Relic Aux Timers / Counters
  private blastCounter = 0;
  private beamResonanceTimer = 0.6;
  private bladeParryTimer = 0;
  private auroraDistAccum = 0;
  private mirrorLinkTimer = 0.12;
  private starRingTickTimer = 0.1;
  private wakeDistAccum = 0;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private hasLastPlayerPos = false;
  private droneOrbitBase = 0;
  private turretOrbitBase = 0;
  private elapsedTime = 0;

  // Per-frame rate limiters & Internal Cooldowns (ICDs)
  private splitsThisFrame = 0;
  private lightningChainsThisFrame = 0;
  private critSplashesThisFrame = 0;
  private cryoShattersThisFrame = 0;
  private critStarburstIcd = 0;
  private chainLightningIcd = 0;
  private splitPrismIcd = 0;
  private contagionDetonateIcd = 0;
  private lastVfxRippleAt = -10;

  // Pre-allocated scratch arrays (zero GC)
  private readonly chainVisitedIds = new Int32Array(32);
  private readonly beamHitIds = new Int32Array(64);

  // Mirage-N deployed stationary clone turret sub-pool (synced zero-GC into mirrorTurrets!)
  private mirageCount = 0;
  private readonly mirageX = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageY = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageAngle = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageLife = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageMaxLife = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageFireTimer = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly miragePulse = new Float32Array(MAX_MIRAGE_CLONES);
  private readonly mirageIsOverdrive = new Uint8Array(MAX_MIRAGE_CLONES);
  private mirageLatticeTimer = 0.14;
  private mirageVolleyIcd = 0;

  reset(): void {
    this.lightningSegments.clear();
    this.lightningNodes.clear();
    this.orbitalLasers.clear();
    this.singularities.clear();
    this.homingMissiles.clear();
    this.frostNovas.clear();
    this.frostMarks.clear();
    this.plasmaWake.clear();
    this.wingmanDrones.clear();
    this.droneBeams.clear();
    this.crescents.clear();
    this.starbursts.clear();
    this.contagionLinks.clear();
    this.boomerangs.clear();
    this.mortarShells.clear();
    this.mortarZones.clear();
    this.mirrorTurrets.clear();
    this.mirrorBeams.clear();
    this.chronoNovas.clear();
    this.photonWaves.clear();
    this.prismMeteors.clear();
    this.resonanceRings.clear();
    this.spectrumBeams.clear();
    this.auroraNodes.clear();
    this.lastVfxRippleAt = -10;

    this.chillTimer.fill(0);
    this.chillSlow.fill(0);
    this.chillEnemyId.fill(-1);
    this.freezeTimer.fill(0);
    this.freezeEnemyId.fill(-1);
    this.burnTimer.fill(0);
    this.burnDps.fill(0);
    this.burnTick.fill(0);
    this.burnEnemyId.fill(-1);
    this.vulnTimer.fill(0);
    this.vulnBonus.fill(0);
    this.vulnEnemyId.fill(-1);

    this.orbitalLaserTimer = 1.4;
    this.singularityTimer = 2.6;
    this.missileTimer = 1.2;
    this.frostNovaTimer = 1.8;
    this.slashTimer = 1.6;
    this.boomerangTimer = 1.3;
    this.mortarTimer = 1.9;
    this.chronoTimer = 2.4;
    this.meteorTimer = 1.7;
    this.resonanceTimer = 2.1;
    this.spectrumTimer = 2.3;
    this.auroraSlashTimer = 1.6;
    this.railSpikeTimer = 1.4;
    this.gravityWellTimer = 2.4;
    this.solarFlareTimer = 2.0;
    this.voidScytheTimer = 1.8;
    this.aegisPulseTimer = 2.6;
    this.aegisCitadelAutoTimer = 2.2;
    this.blastCounter = 0;
    this.beamResonanceTimer = 0.6;
    this.bladeParryTimer = 0;
    this.auroraDistAccum = 0;
    this.mirrorLinkTimer = 0.12;
    this.starRingTickTimer = 0.1;
    this.wakeDistAccum = 0;
    this.lastPlayerX = 0;
    this.lastPlayerY = 0;
    this.hasLastPlayerPos = false;
    this.droneOrbitBase = 0;
    this.turretOrbitBase = 0;
    this.elapsedTime = 0;
    this.splitsThisFrame = 0;
    this.lightningChainsThisFrame = 0;
    this.critSplashesThisFrame = 0;
    this.cryoShattersThisFrame = 0;
    this.critStarburstIcd = 0;
    this.chainLightningIcd = 0;
    this.splitPrismIcd = 0;
    this.contagionDetonateIcd = 0;
    this.mirageCount = 0;
    this.mirageLatticeTimer = 0.14;
    this.mirageVolleyIcd = 0;
  }

  /**
   * Zero-GC vulnerability / armor-shred application shared by Shatter Prism relic, Rail Spike,
   * Valkyrie-S carrier marks, Tactical Pulse, and Lightning Shock Synergy.
   */
  applyArmorShredVuln(enemyIdx: number, enemyId: number, duration: number, bonus: number): void {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES) return;
    if (this.vulnEnemyId[enemyIdx] !== enemyId || this.vulnTimer[enemyIdx] <= 0) {
      this.vulnEnemyId[enemyIdx] = enemyId;
      this.vulnTimer[enemyIdx] = duration;
      this.vulnBonus[enemyIdx] = bonus;
    } else {
      if (this.vulnTimer[enemyIdx] < duration) this.vulnTimer[enemyIdx] = duration;
      if (this.vulnBonus[enemyIdx] < bonus) this.vulnBonus[enemyIdx] = bonus;
    }
  }

  /**
   * Zero-GC true hard-freeze application (reduces enemy speed to 8% & pauses attack timers).
   */
  applyFreeze(enemyIdx: number, enemyId: number, duration: number): void {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES || duration <= 0) return;
    if (this.freezeEnemyId[enemyIdx] !== enemyId || this.freezeTimer[enemyIdx] < duration) {
      this.freezeEnemyId[enemyIdx] = enemyId;
      this.freezeTimer[enemyIdx] = duration;
    }
  }

  isEnemyFrozen(enemyIdx: number, enemyId: number): boolean {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES) return false;
    return this.freezeEnemyId[enemyIdx] === enemyId && this.freezeTimer[enemyIdx] > 0;
  }

  /**
   * Zero-GC burning DoT application (Plasma Wake & Blast 4-tier High-Heat Armor Break).
   */
  applyBurn(enemyIdx: number, enemyId: number, duration: number, dps: number): void {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES || duration <= 0 || dps <= 0) return;
    if (this.burnEnemyId[enemyIdx] !== enemyId || this.burnTimer[enemyIdx] <= 0) {
      this.burnEnemyId[enemyIdx] = enemyId;
      this.burnTimer[enemyIdx] = duration;
      this.burnDps[enemyIdx] = dps;
      this.burnTick[enemyIdx] = 0.25;
    } else {
      if (this.burnTimer[enemyIdx] < duration) this.burnTimer[enemyIdx] = duration;
      if (this.burnDps[enemyIdx] < dps) this.burnDps[enemyIdx] = dps;
    }
  }

  /**
   * Public trigger for Abyssal Relic `chronoWarper` (auto 8s time-dilation & bullet-clear pulse).
   */
  triggerChronoPulse(
    x: number,
    y: number,
    radius: number,
    clearBullets: boolean,
    ctx: VfxUpdateContext,
  ): void {
    const chP = ELEMENTAL_PALETTES.chrono.primary;
    this.chronoNovas.spawn(x, y, radius, 0.62, 16 * ctx.damageMult, 0.22);
    if (clearBullets && ctx.enemyBullets) {
      ctx.enemyBullets.clearRadius(x, y, radius);
    }
    this.emitRateLimitedRipple(x, y, radius, 0.72, 0.57, chP[0], chP[1], chP[2], ctx, 0.4);
    if (!ctx.isDemo) ctx.audio?.playChronoNova(x);
  }

  /**
   * Public trigger for Lightning Synergy 6-tier: every 15 chain hits drops a high-voltage skybolt.
   */
  triggerSkybolt(x: number, y: number, damage: number, ctx: VfxUpdateContext): void {
    const amp = Math.max(0.5, ctx.vfxAmp);
    const ltP = ELEMENTAL_PALETTES.lightning.primary;
    this.lightningSegments.spawn(x, y - 420, x, y, 14 * amp, 0.28, ltP[0], ltP[1], ltP[2]);
    this.lightningNodes.spawn(x, y, 42 * amp, 0.28, ltP[0], ltP[1], ltP[2]);
    this.starbursts.spawn(x, y, 108 * amp, Math.random() * Math.PI, 0.3, ltP[0], ltP[1], ltP[2]);
    ctx.shockwaves.spawn(x, y, 12, 140, 14, 0.3, ltP[0], ltP[1], ltP[2], 0.96);
    this.damageInRadius(x, y, 140, damage, true, 'chainLightning', -1, ctx);
    this.triggerChainLightning(x, y, -1, Math.max(2, ctx.build.chainLightning), ctx, amp, false);
    if (!ctx.isDemo) ctx.audio?.playLightning(x);
  }

  /**
   * Zero-GC hull-innate chain lightning for Tempest-R (`arcRail` hits, dash lightning storm,
   * and `sky_thunder_array` overdrive). Works even at `build.chainLightning === 0` and stays
   * strictly inside the visible tactical viewport (660px around the player).
   */
  triggerHullArcChain(
    startX: number,
    startY: number,
    firstEnemyIdx: number,
    jumps: number,
    baseDamage: number,
    forceCrit: boolean,
    source: VfxDamageSource,
    ctx: VfxUpdateContext,
  ): void {
    if (jumps <= 0) return;
    const e = ctx.enemies;
    const grid = ctx.grid;
    const p = ctx.player;
    const amp = Math.max(0.5, ctx.vfxAmp);
    const maxAllowed = this.chainVisitedIds.length - 1;
    const totalJumps = Math.min(maxAllowed, Math.floor(jumps));
    const jumpRadius = 235;
    const jumpRadSq = jumpRadius * jumpRadius;

    let visitedCount = 0;
    if (firstEnemyIdx >= 0 && firstEnemyIdx < e.count) {
      this.chainVisitedIds[visitedCount++] = e.id[firstEnemyIdx];
    }

    let curX = startX;
    let curY = startY;
    let dmg = baseDamage;
    const ltTier = ctx.synergyLightningTier ?? 0;
    const guaranteedCrit = forceCrit || Boolean(ctx.forceArcCrit);
    const arcCritBonus = (ctx.relicArcCrit ? 0.15 : 0) + (ltTier >= 2 ? 0.15 : 0);
    const arcCritMult = ctx.critMult + (ctx.relicArcCrit ? 0.35 : 0) + (ltTier >= 3 ? 0.65 : 0);

    this.lightningNodes.spawn(curX, curY, 24 * amp, 0.22, 0.22, 0.78, 1.0);

    for (let step = 0; step < totalJumps; step++) {
      const nextIdx = this.findNearestUnvisitedEnemy(
        curX,
        curY,
        jumpRadius,
        jumpRadSq,
        p.x,
        p.y,
        660 * 660,
        e,
        grid,
        visitedCount,
      );
      if (nextIdx < 0) break;

      const nx = e.x[nextIdx];
      const ny = e.y[nextIdx];
      if (visitedCount < this.chainVisitedIds.length) {
        this.chainVisitedIds[visitedCount++] = e.id[nextIdx];
      }

      const eid = e.id[nextIdx];
      if (ltTier >= 2) {
        this.applyArmorShredVuln(nextIdx, eid, 3.0, 0.18);
      }

      const isCrit = guaranteedCrit || Math.random() < Math.min(0.98, ctx.critChance + arcCritBonus);
      const finalDmg = isCrit ? dmg * arcCritMult : dmg;
      ctx.damageEnemy(nextIdx, finalDmg, isCrit, source);

      const segs = 4;
      const dx = nx - curX;
      const dy = ny - curY;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const jitterAmp = Math.min(26, dist * 0.18);

      let px = curX;
      let py = curY;
      const isGoldArc = guaranteedCrit && (step & 1) === 1;
      const boltR = isGoldArc ? 1.0 : 0.22;
      const boltG = isGoldArc ? 0.86 : 0.78;
      const boltB = isGoldArc ? 0.26 : 1.0;

      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const j = s === segs ? 0 : (Math.random() - 0.5) * 2 * jitterAmp;
        const qx = curX + dx * t + perpX * j;
        const qy = curY + dy * t + perpY * j;
        this.lightningSegments.spawn(px, py, qx, qy, (guaranteedCrit ? 8.0 : 6.0) * amp, 0.22, boltR, boltG, boltB);
        px = qx;
        py = qy;
      }

      this.lightningNodes.spawn(nx, ny, 22 * amp, 0.22, boltR, boltG, boltB);
      if (isCrit) {
        this.starbursts.spawn(nx, ny, 48 * amp, Math.random() * Math.PI, 0.22, boltR, boltG, boltB);
      }

      curX = nx;
      curY = ny;
      dmg *= 0.92;
    }
  }

  /**
   * Zero-GC vertical sky-thunder strike for Tempest-R dash storm & `sky_thunder_array` overdrive.
   */
  triggerHullSkyBolt(
    x: number,
    y: number,
    damage: number,
    chainJumps: number,
    forceCrit: boolean,
    source: VfxDamageSource,
    ctx: VfxUpdateContext,
  ): void {
    const amp = Math.max(0.5, ctx.vfxAmp);
    const ltP = ELEMENTAL_PALETTES.lightning.primary;
    const solP = ELEMENTAL_PALETTES.solar.primary;
    const segs = 5;
    let px = x + (Math.random() - 0.5) * 34;
    let py = y - 440;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const qx = s === segs ? x : x + (Math.random() - 0.5) * 44;
      const qy = y - 440 * (1 - t);
      this.lightningSegments.spawn(
        px,
        py,
        qx,
        qy,
        (forceCrit ? 15 : 11.5) * amp,
        0.28,
        (s & 1) === 0 ? solP[0] : ltP[0],
        (s & 1) === 0 ? solP[1] : ltP[1],
        (s & 1) === 0 ? solP[2] : ltP[2],
      );
      px = qx;
      py = qy;
    }
    this.lightningNodes.spawn(x, y, 42 * amp, 0.28, ltP[0], ltP[1], ltP[2]);
    this.starbursts.spawn(x, y, 108 * amp, Math.random() * Math.PI, 0.28, solP[0], solP[1], solP[2]);
    ctx.shockwaves.spawn(x, y, 12, 138, 14, 0.28, ltP[0], ltP[1], ltP[2], 0.96);

    const e = ctx.enemies;
    const grid = ctx.grid;
    const rad = 138;
    const radSq = rad * rad;
    const minCx = grid.cellX(x - rad);
    const maxCx = grid.cellX(x + rad);
    const minCy = grid.cellY(y - rad);
    const maxCy = grid.cellY(y + rad);
    const strikeDmg = forceCrit ? damage * ctx.critMult : damage;
    let primaryVictim = -1;
    let bestD2 = radSq;
    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = grid.head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const dx = e.x[idx] - x;
            const dy = e.y[idx] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= radSq) {
              if (d2 < bestD2) {
                bestD2 = d2;
                primaryVictim = idx;
              }
              const isCrit = forceCrit || Math.random() < ctx.critChance;
              ctx.damageEnemy(idx, isCrit ? strikeDmg : damage, isCrit, source);
            }
          }
          idx = grid.next[idx];
        }
      }
    }

    if (chainJumps > 0) {
      this.triggerHullArcChain(x, y, primaryVictim, chainJumps, damage * 0.72, forceCrit, source, ctx);
    }
    if (!ctx.isDemo) ctx.audio?.playLightning(x);
  }

  /**
   * Zero-GC stationary refracting mirage clone turret deployment for Mirage-N
   * (dash clone & `mirage_kaleidoscope` triangle lattice).
   */
  spawnMirageTurret(
    x: number,
    y: number,
    duration: number,
    isOverdrive: boolean,
    ctx?: VfxUpdateContext,
  ): void {
    let slot: number;
    if (this.mirageCount < MAX_MIRAGE_CLONES) {
      slot = this.mirageCount++;
    } else {
      let oldestIdx = 0;
      let minLife = this.mirageLife[0];
      for (let k = 1; k < MAX_MIRAGE_CLONES; k++) {
        if (this.mirageLife[k] < minLife) {
          minLife = this.mirageLife[k];
          oldestIdx = k;
        }
      }
      slot = oldestIdx;
    }
    this.mirageX[slot] = x;
    this.mirageY[slot] = y;
    this.mirageAngle[slot] = Math.random() * TWO_PI;
    this.mirageLife[slot] = Math.max(0.5, duration);
    this.mirageMaxLife[slot] = Math.max(0.5, duration);
    this.mirageFireTimer[slot] = 0.08;
    this.miragePulse[slot] = 1.0;
    this.mirageIsOverdrive[slot] = isOverdrive ? 1 : 0;

    this.starbursts.spawn(x, y, isOverdrive ? 96 : 68, 0, 0.28, 0.91, 0.48, 0.98);
    if (ctx) {
      ctx.shockwaves.spawn(x, y, 10, isOverdrive ? 118 : 82, 10, 0.26, 0.91, 0.48, 0.98, 0.92);
      if (!ctx.isDemo) ctx.audio?.playMirrorRefract(x);
    }
  }

  /**
   * Synchronized cross-lattice volley fired by all active Mirage-N turrets toward the
   * player's aim convergence point during `mirage_kaleidoscope` Overdrive.
   */
  fireMirageCrossVolley(
    aimX: number,
    aimY: number,
    baseDmg: number,
    isOverdrive: boolean,
    ctx: VfxUpdateContext,
  ): void {
    if (this.mirageCount <= 0 || this.mirageVolleyIcd > 0) return;
    this.mirageVolleyIcd = isOverdrive ? 0.2 : 0.34;
    const amp = Math.max(0.5, ctx.vfxAmp);
    const dmg = baseDmg * (isOverdrive ? 1.25 : 0.72);
    const src: VfxDamageSource = isOverdrive ? 'hullOverdrive' : 'primary';

    for (let m = 0; m < this.mirageCount; m++) {
      const mx = this.mirageX[m];
      const my = this.mirageY[m];
      const dx = aimX - mx;
      const dy = aimY - my;
      const dist = Math.hypot(dx, dy);
      if (dist < 12) continue;
      const cosA = dx / dist;
      const sinA = dy / dist;
      const beamLen = Math.min(580, Math.max(260, dist + 140));
      const isAlt = (m & 1) === 1;
      const r = isAlt ? 0.22 : 0.91;
      const g = isAlt ? 0.91 : 0.48;
      const b = isAlt ? 1.0 : 0.98;
      this.miragePulse[m] = 1.0;
      this.mirrorBeams.spawn(mx, my, mx + cosA * beamLen, my + sinA * beamLen, (isOverdrive ? 11.5 : 8.2) * amp, 0.18, r, g, b);
      this.damageAlongRay(mx, my, cosA, sinA, beamLen, isOverdrive ? 15 : 11, dmg, src, r, g, b, ctx, amp);
    }
  }

  /**
   * Forces any active Nova-X Event Horizon super-blackhole to detonate on the next VFX update.
   */
  collapseEventHorizons(): void {
    const sing = this.singularities;
    for (let i = 0; i < sing.count; i++) {
      if (sing.isEventHorizon[i] !== 0 && sing.life[i] > 0.001) {
        sing.life[i] = 0.001;
      }
    }
  }

  /**
   * Fusion 16 (`fusionAegisCitadel`): whenever player shield blocks a hit or Aegis Pulse clears bullets,
   * all deployed turrets immediately unleash a synchronized high-damage counter-laser barrage!
   */
  onPlayerShieldHit(ctx: VfxUpdateContext): void {
    if (ctx.build.fusionAegisCitadel <= 0) return;
    this.fireAegisCitadelCounterVolley(ctx, Math.max(0.5, ctx.vfxAmp));
  }

  /**
   * Hook called from Simulation when an enemy dies so Cryo Shatter Core / Frost 6-tier /
   * Fusion 14 (`fusionCryoSingularity`) triggers ice shatter explosions.
   */
  onEnemyKilled(
    idx: number,
    enemyId: number,
    x: number,
    y: number,
    maxHp: number,
    ctx: VfxUpdateContext,
  ): void {
    const isFrozen = this.freezeEnemyId[idx] === enemyId && this.freezeTimer[idx] > 0;
    const isChilled = isFrozen || (this.chillEnemyId[idx] === enemyId && this.chillTimer[idx] > 0);
    const frostTier = ctx.synergyFrostTier ?? 0;
    const relicShatter = ctx.relicCryoShatter ?? 0;
    const hasCryoSing = ctx.build.fusionCryoSingularity > 0;
    if (
      isChilled &&
      (relicShatter > 0 || frostTier >= 3 || hasCryoSing) &&
      this.cryoShattersThisFrame < MAX_CRYO_SHATTERS_PER_FRAME
    ) {
      this.cryoShattersThisFrame++;
      const amp = Math.max(0.5, ctx.vfxAmp);
      const rad =
        Math.max(
          hasCryoSing ? 165 : 0,
          relicShatter > 0 ? 145 : 0,
          frostTier >= 3 ? 130 : 0,
        ) * (ctx.skillRadiusMult ?? 1);
      const pct = hasCryoSing
        ? 0.22
        : relicShatter > 0
          ? relicShatter >= 1
            ? 0.22
            : relicShatter
          : 0.18;
      const fusionMult = hasCryoSing ? (ctx.relicFusionDmgMult ?? 1.0) : 1.0;
      const dmg =
        Math.max(24 * ctx.damageMult, Math.min(maxHp * pct, 950 * ctx.damageMult)) * fusionMult;
      const frP = ELEMENTAL_PALETTES.frost.primary;
      ctx.shockwaves.spawn(x, y, 10, rad, hasCryoSing ? 14 : 11, 0.28, frP[0], frP[1], frP[2], 0.92);
      this.spawnIceShatter(x, y, ctx.particles, amp);
      this.damageInRadius(
        x,
        y,
        rad,
        dmg,
        true,
        hasCryoSing ? 'fusionCryoSingularity' : 'frostNova',
        idx,
        ctx,
      );
      // Spread chill (and mini-freeze if Cryo Singularity) to nearby survivors
      const e = ctx.enemies;
      const grid = ctx.grid;
      const rSq = rad * rad;
      const minCx = grid.cellX(x - rad);
      const maxCx = grid.cellX(x + rad);
      const minCy = grid.cellY(y - rad);
      const maxCy = grid.cellY(y + rad);
      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let j = grid.head[row | gx];
          while (j !== -1) {
            if (j !== idx && e.hp[j] > 0) {
              const dx = e.x[j] - x;
              const dy = e.y[j] - y;
              if (dx * dx + dy * dy <= rSq) {
                this.chillEnemyId[j] = e.id[j];
                if (this.chillTimer[j] < 2.2) this.chillTimer[j] = 2.2;
                if (this.chillSlow[j] < 0.42) this.chillSlow[j] = 0.42;
              }
            }
            j = grid.next[j];
          }
        }
      }
    }
  }

  spawnPhotonWave(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    r: number,
    g: number,
    b: number,
    harmonics = 3.0,
  ): void {
    this.photonWaves.spawn(x, y, maxRadius, life, r, g, b, harmonics);
  }

  private emitRateLimitedRipple(
    x: number,
    y: number,
    maxRadius: number,
    strength: number,
    hue: number,
    r: number,
    g: number,
    b: number,
    ctx: VfxUpdateContext,
    minInterval = 0.52,
  ): void {
    if (this.elapsedTime - this.lastVfxRippleAt < minInterval) return;
    this.lastVfxRippleAt = this.elapsedTime;
    this.photonWaves.spawn(x, y, maxRadius, Math.min(0.95, 0.48 + maxRadius / 820), r, g, b, 3.0);
    ctx.onSpaceRipple?.(x, y, maxRadius, strength, hue);
  }

  getEnemyChillIntensity(enemyIdx: number, enemyId: number): number {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES) return 0;
    if (this.chillEnemyId[enemyIdx] !== enemyId) return 0;
    const t = this.chillTimer[enemyIdx];
    return t > 0 ? Math.min(1, t * 0.65) : 0;
  }

  /**
   * Returns total damage multiplier (1.0 = normal, >1.0 = Chrono Nova vulnerable).
   */
  getEnemyVulnMultiplier(enemyIdx: number, enemyId: number): number {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES) return 1.0;
    if (this.vulnEnemyId[enemyIdx] !== enemyId || this.vulnTimer[enemyIdx] <= 0) return 1.0;
    return 1.0 + this.vulnBonus[enemyIdx];
  }

  update(dt: number, ctx: VfxUpdateContext): void {
    this.elapsedTime = ctx.simTime !== undefined ? ctx.simTime : this.elapsedTime + dt;
    this.splitsThisFrame = 0;
    this.lightningChainsThisFrame = 0;
    this.critSplashesThisFrame = 0;
    this.cryoShattersThisFrame = 0;
    if (this.critStarburstIcd > 0) this.critStarburstIcd = Math.max(0, this.critStarburstIcd - dt);
    if (this.chainLightningIcd > 0) this.chainLightningIcd = Math.max(0, this.chainLightningIcd - dt);
    if (this.splitPrismIcd > 0) this.splitPrismIcd = Math.max(0, this.splitPrismIcd - dt);
    if (this.contagionDetonateIcd > 0) {
      this.contagionDetonateIcd = Math.max(0, this.contagionDetonateIcd - dt);
    }
    if (this.mirageVolleyIcd > 0) {
      this.mirageVolleyIcd = Math.max(0, this.mirageVolleyIcd - dt);
    }
    if (this.beamResonanceTimer > 0) this.beamResonanceTimer -= dt;
    if (this.bladeParryTimer > 0) this.bladeParryTimer -= dt;

    // Blade Synergy 6-tier: every 6s automatically parry 1 enemy bullet touching the blade ring!
    if ((ctx.synergyBladeTier ?? 0) >= 3 && this.bladeParryTimer <= 0 && ctx.enemyBullets && ctx.enemyBullets.count > 0) {
      const eb = ctx.enemyBullets;
      const p = ctx.player;
      const parryRad = 135;
      const parrySq = parryRad * parryRad;
      for (let b = eb.count - 1; b >= 0; b--) {
        if (eb.reflected[b] !== 0) continue;
        const dx = eb.x[b] - p.x;
        const dy = eb.y[b] - p.y;
        if (dx * dx + dy * dy <= parrySq) {
          const bx = eb.x[b];
          const by = eb.y[b];
          eb.swapRemove(b);
          this.bladeParryTimer = 6.0;
          const blP = ELEMENTAL_PALETTES.blade.primary;
          this.starbursts.spawn(bx, by, 54, Math.atan2(dy, dx), 0.24, blP[0], blP[1], blP[2]);
          ctx.shockwaves.spawn(bx, by, 8, 62, 8, 0.2, blP[0], blP[1], blP[2], 0.9);
          if (!ctx.isDemo) ctx.audio?.playShieldBlock(bx);
          break;
        }
      }
    }

    const amp = Math.max(0.5, ctx.vfxAmp);
    const build = ctx.build;
    const p = ctx.player;

    if (!this.hasLastPlayerPos) {
      this.lastPlayerX = p.x;
      this.lastPlayerY = p.y;
      this.hasLastPlayerPos = true;
    }

    // 1. Periodic emitters driven by upgrade levels
    this.updatePeriodicTriggers(dt, ctx, amp);

    // 2. Plasma wake & Aurora ribbon emission from movement
    const movedX = p.x - this.lastPlayerX;
    const movedY = p.y - this.lastPlayerY;
    const moved = Math.hypot(movedX, movedY);
    if (build.plasmaWake > 0 && moved > 0.1 && moved < 400) {
      this.wakeDistAccum += moved;
      const spacing = p.dashTimer > 0 ? 18 : 28;
      if (this.wakeDistAccum >= spacing) {
        this.wakeDistAccum %= spacing;
        const lv = build.plasmaWake;
        const isDash = p.dashTimer > 0 ? 1 : 0;
        const rad = (38 + lv * 7 + isDash * 14) * Math.min(1.35, 0.9 + amp * 0.15);
        const life = 2.4 + lv * 0.55 + isDash * 0.8;
        const dmg = (22 + lv * 11) * ctx.damageMult * (isDash ? 1.45 : 1.0);
        this.plasmaWake.spawn(p.x, p.y, rad, life, dmg, isDash);
      }
    }
    if (build.auroraRibbon > 0 && moved > 0.1 && moved < 400) {
      this.auroraDistAccum += moved;
      const spacing = p.dashTimer > 0 ? 16 : 24;
      if (this.auroraDistAccum >= spacing) {
        this.auroraDistAccum %= spacing;
        const lv = build.auroraRibbon;
        const isCascade = build.fusionAuroraCascade > 0;
        const fusionDmg = isCascade ? (ctx.relicFusionDmgMult ?? 1.0) : 1.0;
        const rad = (36 + lv * 7) * (isCascade ? 1.25 : 1.0) * Math.min(1.35, 0.9 + amp * 0.14);
        const life = 2.8 + lv * 0.45 + (isCascade ? 0.65 : 0);
        const dmg = (24 + lv * 12) * ctx.damageMult * (isCascade ? 1.55 * fusionDmg : 1.0);
        const hue = (this.elapsedTime * 0.35 + p.x * 0.0012 + p.y * 0.0012) % 1;
        this.auroraNodes.spawn(p.x, p.y, rad, life, dmg, hue < 0 ? hue + 1 : hue);
      }
    }
    this.lastPlayerX = p.x;
    this.lastPlayerY = p.y;

    // 3. Active simulation pools (all base skills + 16 fusion synergies)
    this.updateOrbitalLasers(dt, ctx, amp);
    this.updateSingularities(dt, ctx, amp);
    this.updateHomingMissiles(dt, ctx, amp);
    this.updateFrostNovasAndChill(dt, ctx, amp);
    this.updatePlasmaWake(dt, ctx, amp);
    this.updateBurns(dt, ctx, amp);
    this.updateWingmanDrones(dt, ctx, amp);
    this.updateCrescents(dt, ctx, amp);
    this.updateBoomerangs(dt, ctx, amp);
    this.updateMortars(dt, ctx, amp);
    this.updateMirrorTurrets(dt, ctx, amp);
    this.updateChronoNovasAndVuln(dt, ctx, amp);
    this.updatePrismMeteors(dt, ctx, amp);
    this.updateResonanceRings(dt, ctx, amp);
    this.updateAuroraNodes(dt, ctx, amp);

    // Fusion 16 (`fusionAegisCitadel`): deployed turrets actively fire pulse counter-volleys every 2.2s!
    if (build.fusionAegisCitadel > 0 && this.mirrorTurrets.count > 0) {
      const fusionCd = ctx.relicFusionCdMult ?? 1.0;
      this.aegisCitadelAutoTimer -= dt * (ctx.overdriveActive ? 1.35 : 1.0);
      if (this.aegisCitadelAutoTimer <= 0) {
        this.aegisCitadelAutoTimer = Math.max(0.95, 2.2 * fusionCd);
        this.fireAegisCitadelCounterVolley(ctx, amp);
      }
    }

    // 4. Visual-only decay pools
    this.updateLightningPools(dt);
    this.updateDroneBeams(dt);
    this.updateMirrorBeams(dt);
    this.updateSpectrumBeams(dt);
    this.updateStarbursts(dt);
    this.updateContagionLinks(dt);
    this.updatePhotonWaves(dt);
  }

  onBulletHit(
    x: number,
    y: number,
    dirAngle: number,
    enemyIdx: number,
    isCrit: boolean,
    ctx: VfxUpdateContext,
    allowSplit = true,
  ): void {
    const build = ctx.build;
    const amp = Math.max(0.5, ctx.vfxAmp);

    // A. Crit Starburst Flare + AoE Star Shard Shower (+ Fusion 6: Annihilation Star)
    // Strictly gated by 0.12s ICD; AoE damage calls ctx.damageEnemy directly and allows crit!
    if (isCrit && this.critStarburstIcd <= 0) {
      this.critStarburstIcd = 0.12;
      const lv = build.critStarburst;
      const isAnnih = build.fusionAnnihilationStar > 0;
      const fusionDmg = isAnnih ? (ctx.relicFusionDmgMult ?? 1.0) : 1.0;
      const starCol = isAnnih ? ELEMENTAL_PALETTES.contagion.primary : ELEMENTAL_PALETTES.solar.primary;
      const starScale = (44 + lv * 14 + (isAnnih ? 24 : 0)) * Math.min(1.4, 0.85 + amp * 0.2);
      this.starbursts.spawn(
        x,
        y,
        starScale,
        dirAngle + Math.PI * 0.25,
        0.28 + lv * 0.03,
        starCol[0],
        starCol[1],
        starCol[2],
      );

      if (!ctx.isDemo && lv > 0) {
        ctx.audio?.playCritSnap(x);
        ctx.onChroma?.(isAnnih ? 0.0065 : 0.0038);
      }

      const shardCount = Math.min(14, Math.round((4 + lv * 2) * amp));
      const secCol = isAnnih ? ELEMENTAL_PALETTES.contagion.secondary : ELEMENTAL_PALETTES.solar.secondary;
      for (let k = 0; k < shardCount; k++) {
        const a = (k / shardCount) * TWO_PI + (Math.random() - 0.5) * 0.22;
        const spd = 160 + Math.random() * 240;
        const alt = (k & 1) === 0;
        ctx.particles.spawn(
          x,
          y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          a,
          (Math.random() - 0.5) * 14,
          4.5 + lv * 0.5,
          0.26 + Math.random() * 0.16,
          alt ? starCol[0] : secCol[0],
          alt ? starCol[1] : secCol[1],
          alt ? starCol[2] : secCol[2],
          0.98,
          alt ? PARTICLE_SPARK : PARTICLE_SHARD,
        );
      }

      if (lv > 0 && this.critSplashesThisFrame < MAX_CRIT_SPLASHES_PER_FRAME) {
        this.critSplashesThisFrame++;
        const splashRad = (68 + lv * 14) * (isAnnih ? 1.38 : 1.0);
        const splashDmg = (28 + lv * 14) * ctx.damageMult * (isAnnih ? 1.55 * fusionDmg : 1.0);
        ctx.shockwaves.spawn(
          x,
          y,
          8,
          splashRad,
          isAnnih ? 11 : 7,
          0.24,
          starCol[0],
          starCol[1],
          starCol[2],
          0.86,
        );
        this.damageInRadius(
          x,
          y,
          splashRad,
          splashDmg,
          true,
          isAnnih ? 'fusionAnnihilationStar' : 'critStarburst',
          enemyIdx,
          ctx,
          isAnnih,
        );
      }
    }

    // B. Chain Lightning Arcs (0.05s steady ICD)
    if (
      build.chainLightning > 0 &&
      this.chainLightningIcd <= 0 &&
      this.lightningChainsThisFrame < MAX_LIGHTNING_CHAINS_PER_FRAME
    ) {
      const lv = build.chainLightning;
      const triggerChance = Math.min(0.95, 0.34 + lv * 0.11 + (ctx.overdriveActive ? 0.2 : 0));
      if (Math.random() < triggerChance) {
        this.chainLightningIcd = 0.05;
        this.lightningChainsThisFrame++;
        this.triggerChainLightning(x, y, enemyIdx, lv, ctx, amp, false);
        if (!ctx.isDemo) ctx.audio?.playLightning(x);
      }
    }

    // C. Split Prism Refracted Secondary Bolts (0.06s ICD, inherits primaryDamage * (0.42 + lv * 0.08))
    if (allowSplit && build.splitPrism > 0 && this.splitPrismIcd <= 0 && this.splitsThisFrame < MAX_SPLITS_PER_FRAME) {
      const lv = build.splitPrism;
      const splitChance = Math.min(0.92, 0.42 + lv * 0.11 + (ctx.overdriveActive ? 0.15 : 0));
      if (Math.random() < splitChance) {
        this.splitPrismIcd = 0.06;
        this.splitsThisFrame++;
        this.triggerSplitPrism(x, y, dirAngle, enemyIdx, lv, ctx, amp);
        if (!ctx.isDemo) ctx.audio?.playSplitBurst(x);
      }
    }
  }

  onContagionSpread(fromX: number, fromY: number, toX: number, toY: number): void {
    this.contagionLinks.spawn(fromX, fromY, toX, toY, 0.32 + Math.random() * 0.1);
  }

  /**
   * Fusion 6 (`fusionAnnihilationStar`): Contagion detonation triggers a secondary cascading Starburst Supernova!
   * Strictly gated by 0.12s ICD and visual ripple matches exact AoE radius `rad`.
   */
  onContagionDetonate(x: number, y: number, ctx: VfxUpdateContext): void {
    if (ctx.build.fusionAnnihilationStar <= 0) return;
    if (this.contagionDetonateIcd > 0) return;
    if (this.critSplashesThisFrame >= MAX_CRIT_SPLASHES_PER_FRAME) return;
    this.contagionDetonateIcd = 0.12;
    this.critSplashesThisFrame++;
    const amp = Math.max(0.5, ctx.vfxAmp);
    const lv = Math.max(1, ctx.build.critStarburst);
    const fusionDmg = ctx.relicFusionDmgMult ?? 1.0;
    const rad = 115 + lv * 16;
    const dmg = (54 + lv * 20) * ctx.damageMult * fusionDmg;
    const cP = ELEMENTAL_PALETTES.contagion.primary;
    this.starbursts.spawn(x, y, 98 * amp, Math.random() * Math.PI, 0.34, cP[0], cP[1], cP[2]);
    ctx.shockwaves.spawn(x, y, 10, rad, 11, 0.28, cP[0], cP[1], cP[2], 0.92);
    this.emitRateLimitedRipple(x, y, rad, 0.72, 0.88, cP[0], cP[1], cP[2], ctx, 0.65);
    this.damageInRadius(x, y, rad, dmg, true, 'fusionAnnihilationStar', -1, ctx, false);
    if (!ctx.isDemo) ctx.audio?.playStarburstPop(x);
  }

  onPlayerDash(x: number, y: number, dirAngle: number, ctx: VfxUpdateContext): void {
    const build = ctx.build;
    const amp = Math.max(0.5, ctx.vfxAmp);
    const solP = ELEMENTAL_PALETTES.solar.primary;
    const solS = ELEMENTAL_PALETTES.solar.secondary;

    if (build.plasmaWake > 0) {
      const lv = build.plasmaWake;
      const rad = (54 + lv * 9) * Math.min(1.3, 0.9 + amp * 0.12);
      const dmg = (26 + lv * 12) * ctx.damageMult;
      const cosA = Math.cos(dirAngle);
      const sinA = Math.sin(dirAngle);
      for (let k = 0; k < 3; k++) {
        const back = k * 24;
        this.plasmaWake.spawn(x - cosA * back, y - sinA * back, rad - k * 4, 3.2 + lv * 0.6, dmg, 1);
      }
      ctx.shockwaves.spawn(x, y, 10, rad, 11, 0.28, solP[0], solP[1], solP[2], 0.88);
      if (!ctx.isDemo) ctx.audio?.playMoltenSizzle(x);
    }

    if (build.supernovaSlash > 0) {
      // Blade Synergy: dashing refreshes Supernova Slash cooldown immediately!
      if ((ctx.synergyBladeTier ?? 0) >= 2) {
        this.slashTimer = Math.min(this.slashTimer, 0.15);
      }
      const lv = build.supernovaSlash;
      const isSolar = build.fusionSolarBladeTide > 0 ? 1 : 0;
      const bladeWidthMult = (ctx.synergyBladeTier ?? 0) >= 1 ? 1.18 : 1.0;
      const fusionDmgMult = isSolar ? (ctx.relicFusionDmgMult ?? 1) : 1;
      const rad = (128 + lv * 22) * (isSolar ? 1.32 : 1.0) * bladeWidthMult;
      const dmg = (34 + lv * 16) * ctx.damageMult * (isSolar ? 1.52 : 1.0) * fusionDmgMult;
      this.crescents.spawn(
        x,
        y,
        dirAngle,
        640 + lv * 35,
        rad,
        isSolar ? 1.75 : 1.45,
        0.52 + lv * 0.04,
        dmg,
        isSolar ? solS[0] : solP[0],
        isSolar ? solS[1] : solP[1],
        isSolar ? solS[2] : solP[2],
        isSolar,
      );
      if (!ctx.isDemo) ctx.audio?.playCrescentSlash(x);
      if (lv >= 4) {
        this.crescents.spawn(
          x,
          y,
          dirAngle + Math.PI,
          520,
          rad * 0.82,
          1.25,
          0.38,
          dmg * 0.72,
          solS[0],
          solS[1],
          solS[2],
          isSolar,
        );
      }
    } else if (build.dashWave >= 2) {
      const dmg = (14 + build.dashWave * 6) * ctx.damageMult;
      const blP = ELEMENTAL_PALETTES.blade.primary;
      this.crescents.spawn(x, y, dirAngle, 560, 96, 1.25, 0.34, dmg, blP[0], blP[1], blP[2]);
    }

    const swc = ctx.theme ? ctx.theme.playerTrim : ([0.42, 0.95, 1.0, 1.0] as const);
    this.starbursts.spawn(x, y, 56 * amp, dirAngle, 0.24, swc[0], swc[1], swc[2]);
  }

  onOverdrivePulse(x: number, y: number, ctx: VfxUpdateContext): void {
    const amp = Math.max(0.5, ctx.vfxAmp);
    const build = ctx.build;
    const isSolar = build.fusionSolarBladeTide > 0 ? 1 : 0;
    const count = build.supernovaSlash > 0 ? 8 : 6;
    const rad = 115 + build.supernovaSlash * 18 + build.overdrive * 12;
    const dmg = (30 + build.overdrive * 12 + build.supernovaSlash * 12) * ctx.damageMult;
    const aura = ctx.theme ? ctx.theme.overdriveAura : ([1.0, 0.34, 0.68, 1.0] as const);
    const solP = ELEMENTAL_PALETTES.solar.primary;
    const solS = ELEMENTAL_PALETTES.solar.secondary;

    for (let k = 0; k < count; k++) {
      const a = (k / count) * TWO_PI + this.elapsedTime * 0.4;
      const isAlt = (k & 1) === 1;
      this.crescents.spawn(
        x,
        y,
        a,
        560,
        rad,
        1.35,
        0.56,
        dmg,
        isAlt ? solP[0] : solS[0],
        isAlt ? solP[1] : solS[1],
        isAlt ? solP[2] : solS[2],
        isSolar,
      );
    }

    this.starbursts.spawn(x, y, 145 * Math.min(1.4, 0.9 + amp * 0.2), 0, 0.44, solP[0], solP[1], solP[2]);
    this.starbursts.spawn(
      x,
      y,
      112 * Math.min(1.4, 0.9 + amp * 0.2),
      Math.PI * 0.25,
      0.36,
      aura[0],
      aura[1],
      aura[2],
    );

    if (build.frostNova > 0) {
      const lv = build.frostNova;
      this.frostNovas.spawn(
        x,
        y,
        240 + lv * 44,
        0.65,
        (42 + lv * 22) * ctx.damageMult,
        3.2 + lv * 0.5,
        Math.min(0.76, 0.36 + lv * 0.08),
        0.8 + lv * 0.15,
      );
    }
  }

  // ==================== Private Trigger & Update Loops ====================

  private updatePeriodicTriggers(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const build = ctx.build;
    const p = ctx.player;
    const odSpeed = ctx.overdriveActive ? 1.35 : 1.0;
    const echoChance = ctx.relicDoubleEchoChance ?? 0;
    const fusionDmg = ctx.relicFusionDmgMult ?? 1.0;
    const fusionCd = ctx.relicFusionCdMult ?? 1.0;
    const pullMult = ctx.pullRadiusMult ?? 1.0;
    const radMult = ctx.skillRadiusMult ?? 1.0;
    const beamRangeMult = (ctx.synergyBeamTier ?? 0) >= 1 ? 1.18 : 1.0;
    const blastRadMult = (ctx.synergyBlastTier ?? 0) >= 1 ? 1.18 : 1.0;
    const blastDmgMult = (ctx.synergyBlastTier ?? 0) >= 1 ? 1.15 : 1.0;
    const bladeSpdMult = (ctx.synergyBladeTier ?? 0) >= 1 ? 1.22 : 1.0;
    const bladeWidMult = (ctx.synergyBladeTier ?? 0) >= 1 ? 1.18 : 1.0;
    const frostDurMult = (ctx.synergyFrostTier ?? 0) >= 1 ? 1.35 : 1.0;
    const frostSlowAdd = (ctx.synergyFrostTier ?? 0) >= 1 ? 0.12 : 0;

    // 1. Orbital Sweeping Lasers (range widened to 760px, Lv.2=2 / Lv.4=3 beams)
    if (build.orbitalLaser > 0) {
      this.orbitalLaserTimer -= dt * odSpeed;
      if (this.orbitalLaserTimer <= 0) {
        const lv = build.orbitalLaser;
        this.orbitalLaserTimer = Math.max(2.0, 4.6 - lv * 0.46);
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          const beamCount = lv >= 4 ? 3 : lv >= 2 ? 2 : 1;
          const length = Math.min(760, (520 + lv * 48) * beamRangeMult);
          const width = (24 + lv * 4) * Math.min(1.3, 0.9 + amp * 0.12);
          const dur = 1.65 + lv * 0.24;
          const dmg = (34 + lv * 16) * ctx.damageMult;
          const baseAng = p.angle - 0.65 + c * 0.55;
          const angVel = (1.65 + lv * 0.16) * (c === 0 ? (Math.random() < 0.5 ? 1 : -1) : -1);
          const col = ELEMENTAL_PALETTES.solar.primary;

          for (let b = 0; b < beamCount; b++) {
            const a = baseAng + (b / beamCount) * TWO_PI;
            this.orbitalLasers.spawn(p.x, p.y, a, angVel, length, width, dur, dmg, col[0], col[1], col[2], 1);
          }
          ctx.shockwaves.spawn(p.x, p.y, 12, 64, 9, 0.24, col[0], col[1], col[2], 0.85);
        }
        if (!ctx.isDemo) ctx.audio?.playOrbitalLaser(p.x);
      }
    }

    // 2. Singularity Black Hole (+ Fusion 2: Stellar Collapse -25% CD & 4.8x collapse!)
    if (build.singularity > 0) {
      this.singularityTimer -= dt * odSpeed;
      if (this.singularityTimer <= 0) {
        const lv = build.singularity;
        const isStellar = build.fusionStellarCollapse > 0 ? 1 : 0;
        const baseCd = Math.max(3.2, 6.4 - lv * 0.62);
        this.singularityTimer = isStellar ? Math.max(2.0, baseCd * 0.75 * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const singSearch = Math.min(760, Math.max(520, (ctx.visibleTargetRange ?? 640) * 0.85));
        for (let c = 0; c < casts; c++) {
          const target = this.findNearestEnemy(p.x, p.y, singSearch, ctx.enemies, ctx.grid);
          const launchAngle =
            (target >= 0 ? Math.atan2(ctx.enemies.y[target] - p.y, ctx.enemies.x[target] - p.x) : p.angle) +
            c * 0.75;
          const launchSpeed = 300;
          const radius = (185 + lv * 28) * (isStellar ? 1.2 : 1.0) * pullMult * blastRadMult;
          const coreRad = 30 + lv * 4 + (isStellar ? 6 : 0);
          const life = 2.6 + lv * 0.32 + (isStellar ? 0.45 : 0);
          const pull = (540 + lv * 105) * pullMult;
          const dmg =
            (42 + lv * 20) *
            ctx.damageMult *
            blastDmgMult *
            (isStellar ? 1.42 * fusionDmg : 1.0);
          this.singularities.spawn(
            p.x + Math.cos(launchAngle) * 28,
            p.y + Math.sin(launchAngle) * 28,
            Math.cos(launchAngle) * launchSpeed,
            Math.sin(launchAngle) * launchSpeed,
            radius,
            coreRad,
            life,
            pull,
            dmg,
            isStellar,
            0,
            0,
          );
        }
        if (!ctx.isDemo) ctx.audio?.playSingularity(p.x);
      }
    }

    // 3. Homing Prism Missiles (Warm Coral-Orange #ff6e42 + Warm Gold)
    if (build.homingMissiles > 0) {
      this.missileTimer -= dt * odSpeed;
      if (this.missileTimer <= 0) {
        const lv = build.homingMissiles;
        const hasSwarm = build.fusionSwarmPrismBurst > 0;
        const baseCd = Math.max(0.95, 2.3 - lv * 0.24);
        this.missileTimer = hasSwarm ? Math.max(0.75, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const volley = (2 + lv) * casts;
        const speed = 520 + lv * 34;
        const dmg = (38 + lv * 18) * ctx.damageMult * blastDmgMult * (hasSwarm ? 1.15 * fusionDmg : 1.0);
        const splash = (82 + lv * 12) * blastRadMult * radMult;
        const msP = ELEMENTAL_PALETTES.missile.primary;
        const msS = ELEMENTAL_PALETTES.missile.secondary;
        for (let m = 0; m < volley; m++) {
          const frac = volley === 1 ? 0 : m / (volley - 1) - 0.5;
          const sideSign = (m & 1) === 0 ? 1 : -1;
          const fanAng = p.angle + frac * 1.9 + sideSign * 0.42;
          const alt = (m & 1) === 1;
          const col = alt ? msS : msP;
          this.homingMissiles.spawn(
            p.x + Math.cos(fanAng) * 18,
            p.y + Math.sin(fanAng) * 18,
            fanAng,
            speed,
            5.8 + lv * 0.45,
            1.85,
            dmg,
            splash,
            col[0],
            col[1],
            col[2],
            0,
          );
        }
        if (!ctx.isDemo) ctx.audio?.playMissileLaunch(p.x);
      }
    }

    // 4. Frost Nova Hex Pulse (Glacial Ice-Cyan + true hard freeze 0.8 + lv*0.15s!)
    if (build.frostNova > 0) {
      this.frostNovaTimer -= dt * odSpeed;
      if (this.frostNovaTimer <= 0) {
        const lv = build.frostNova;
        const hasPerma = build.fusionPermafrostStorm > 0;
        const hasFusion = hasPerma || build.fusionCryoSingularity > 0;
        const baseCd = Math.max(1.8, 4.2 - lv * 0.45);
        this.frostNovaTimer = hasPerma
          ? Math.max(1.25, baseCd * 0.75 * fusionCd)
          : hasFusion
            ? Math.max(1.35, baseCd * fusionCd)
            : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const freezeDur = (0.8 + lv * 0.15) * frostDurMult;
        for (let c = 0; c < casts; c++) {
          const maxRad = (210 + lv * 42) * radMult * (c === 1 ? 1.18 : 1.0);
          const dmg = (42 + lv * 22) * ctx.damageMult * (hasFusion ? fusionDmg : 1.0);
          const slowDur = (3.0 + lv * 0.55) * frostDurMult;
          const slowFactor = Math.min(0.84, 0.34 + lv * 0.08 + frostSlowAdd);
          this.frostNovas.spawn(p.x, p.y, maxRad, 0.62 + c * 0.14, dmg, slowDur, slowFactor, freezeDur);
        }
        if (!ctx.isDemo) ctx.audio?.playFrostNova(p.x);
      }
    }

    // 5. Supernova Crescent Slash (Lv.2=2 slashes, Lv.4+ or Solar Blade Tide=3 slashes!)
    if (build.supernovaSlash > 0) {
      this.slashTimer -= dt * odSpeed;
      if (this.slashTimer <= 0) {
        const lv = build.supernovaSlash;
        const isSolar = build.fusionSolarBladeTide > 0 ? 1 : 0;
        const baseCd = Math.max(3.6 * 0.42, 3.6 - lv * 0.36);
        this.slashTimer = isSolar ? Math.max(1.1, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          const rad = (120 + lv * 22) * (isSolar ? 1.38 : 1.0) * bladeWidMult;
          const dmg = (34 + lv * 16) * ctx.damageMult * (isSolar ? 1.52 * fusionDmg : 1.0);
          const solP = ELEMENTAL_PALETTES.solar.primary;
          const solS = ELEMENTAL_PALETTES.solar.secondary;
          const angOff = c === 1 ? Math.PI : 0;
          if (lv >= 4 || isSolar) {
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff,
              (610 + lv * 30) * bladeSpdMult,
              rad,
              (isSolar ? 1.75 : 1.4) * bladeWidMult,
              0.52 + lv * 0.04,
              dmg,
              isSolar ? solS[0] : solP[0],
              isSolar ? solS[1] : solP[1],
              isSolar ? solS[2] : solP[2],
              isSolar,
            );
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff + 0.38,
              (570 + lv * 25) * bladeSpdMult,
              rad * 0.86,
              1.28 * bladeWidMult,
              0.46,
              dmg * 0.82,
              solP[0],
              solP[1],
              solP[2],
              isSolar,
            );
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff - 0.38,
              (570 + lv * 25) * bladeSpdMult,
              rad * 0.86,
              1.28 * bladeWidMult,
              0.46,
              dmg * 0.82,
              solS[0],
              solS[1],
              solS[2],
              isSolar,
            );
          } else if (lv >= 2) {
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff - 0.2,
              (610 + lv * 30) * bladeSpdMult,
              rad,
              1.4 * bladeWidMult,
              0.52 + lv * 0.04,
              dmg,
              solP[0],
              solP[1],
              solP[2],
              0,
            );
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff + 0.2,
              (610 + lv * 30) * bladeSpdMult,
              rad,
              1.4 * bladeWidMult,
              0.52 + lv * 0.04,
              dmg,
              solS[0],
              solS[1],
              solS[2],
              0,
            );
          } else {
            this.crescents.spawn(
              p.x,
              p.y,
              p.angle + angOff,
              (610 + lv * 30) * bladeSpdMult,
              rad,
              1.4 * bladeWidMult,
              0.52 + lv * 0.04,
              dmg,
              solP[0],
              solP[1],
              solP[2],
              0,
            );
          }
        }
        if (!ctx.isDemo) ctx.audio?.playCrescentSlash(p.x);
      }
    }

    // 6. Quantum Prism Boomerang (量子棱刃: Lv.1起 2 枚 -> 2/2/3/3/4/4, radius 42+lv*4.5)
    if (build.prismBoomerang > 0) {
      this.boomerangTimer -= dt * odSpeed;
      if (this.boomerangTimer <= 0) {
        const lv = build.prismBoomerang;
        const hasKaleido = build.fusionKaleidoBlades > 0;
        const baseCd = Math.max(2.7 * 0.42, 2.7 - lv * 0.24);
        this.boomerangTimer = hasKaleido ? Math.max(0.85, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const count = (lv >= 5 ? 4 : lv >= 3 ? 3 : 2) * casts;
        const speed = (640 + lv * 35) * bladeSpdMult;
        const rad = (42 + lv * 4.5) * Math.min(1.3, 0.92 + amp * 0.12);
        const dmg = (36 + lv * 16) * ctx.damageMult * (hasKaleido ? 1.38 * fusionDmg : 1.0);
        const half = (count - 1) * 0.5;
        for (let k = 0; k < count; k++) {
          const ang = p.angle + (k - half) * 0.48;
          const curveDir = (k & 1) === 0 ? 1 : -1;
          this.boomerangs.spawn(p.x, p.y, ang, speed, curveDir, rad, dmg, 0, 0);
        }
        if (!ctx.isDemo) ctx.audio?.playBoomerang(p.x);
      }
    }

    // 7. Star-Abyss Mortar (星渊重炮: Lv.2=2 / Lv.4=3 / Lv.6=4 shells)
    if (build.prismMortar > 0) {
      this.mortarTimer -= dt * odSpeed;
      if (this.mortarTimer <= 0) {
        const lv = build.prismMortar;
        this.mortarTimer = Math.max(1.4, 3.1 - lv * 0.28);
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const shells = (lv >= 6 ? 4 : lv >= 4 ? 3 : lv >= 2 ? 2 : 1) * casts;
        const blastRad = (125 + lv * 18) * blastRadMult * radMult * Math.min(1.35, 0.9 + amp * 0.14);
        const dmg = (64 + lv * 28) * ctx.damageMult * blastDmgMult;
        const mortarSearch = Math.min(820, Math.max(560, (ctx.visibleTargetRange ?? 640) * 0.92));
        for (let s = 0; s < shells; s++) {
          const targetIdx = this.findDenseClusterEnemy(p.x, p.y, mortarSearch, ctx.enemies, s * 17);
          let tx = p.x + Math.cos(p.angle + s * 0.5) * 280;
          let ty = p.y + Math.sin(p.angle + s * 0.5) * 280;
          if (targetIdx >= 0) {
            tx = ctx.enemies.x[targetIdx] + (Math.random() - 0.5) * 42;
            ty = ctx.enemies.y[targetIdx] + (Math.random() - 0.5) * 42;
          }
          this.mortarShells.spawn(p.x, p.y, tx, ty, 0.54 + s * 0.08, blastRad, dmg, 0);
        }
      }
    }

    // 8. Chrono Nova (时停脉波 + Fusion 8: Chrono Judgement drops 4 mortars!)
    if (build.chronoNova > 0) {
      this.chronoTimer -= dt * odSpeed;
      if (this.chronoTimer <= 0) {
        const lv = build.chronoNova;
        const hasJudge = build.fusionChronoJudgement > 0;
        const baseCd = Math.max(2.4, 4.8 - lv * 0.46);
        this.chronoTimer = hasJudge ? Math.max(1.6, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const maxRad = (240 + lv * 36) * radMult * Math.min(1.35, 0.9 + amp * 0.12);
        const dmg = (46 + lv * 22) * ctx.damageMult;
        const vuln = 0.22 + lv * 0.06;
        const chP = ELEMENTAL_PALETTES.chrono.primary;
        for (let c = 0; c < casts; c++) {
          this.chronoNovas.spawn(p.x, p.y, maxRad * (c === 1 ? 1.15 : 1.0), 0.78 + c * 0.16, dmg, vuln);
        }
        this.emitRateLimitedRipple(p.x, p.y, maxRad, 0.78, 0.57, chP[0], chP[1], chP[2], ctx, 0.5);
        if (!ctx.isDemo) ctx.audio?.playChronoNova(p.x);

        if (hasJudge) {
          const mLv = Math.max(1, build.prismMortar);
          const blastRad = (140 + mLv * 20) * blastRadMult * radMult * Math.min(1.35, 0.9 + amp * 0.14);
          const mDmg = (68 + mLv * 28) * ctx.damageMult * blastDmgMult * fusionDmg;
          for (let k = 0; k < 4; k++) {
            const tIdx = this.findDenseClusterEnemy(p.x, p.y, maxRad * 0.95, ctx.enemies, k * 23);
            const fallbackA = p.angle + (k / 4) * TWO_PI;
            const tx = tIdx >= 0 ? ctx.enemies.x[tIdx] : p.x + Math.cos(fallbackA) * (maxRad * 0.55);
            const ty = tIdx >= 0 ? ctx.enemies.y[tIdx] : p.y + Math.sin(fallbackA) * (maxRad * 0.55);
            this.mortarShells.spawn(p.x, p.y, tx, ty, 0.4 + k * 0.11, blastRad, mDmg, 1);
          }
        }
      }
    }

    // 9. Prism Meteor (棱镜光雨 + Fusion 9: fusionMeteorStorm 星瀑雷狱!)
    if (build.prismMeteor > 0) {
      this.meteorTimer -= dt * odSpeed;
      if (this.meteorTimer <= 0) {
        const lv = build.prismMeteor;
        const isStorm = build.fusionMeteorStorm > 0 ? 1 : 0;
        const baseCd = Math.max(1.4, 3.3 - lv * 0.32);
        this.meteorTimer = isStorm ? Math.max(1.0, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const count = Math.min(8, (2 + Math.floor(lv * 0.7)) * casts);
        const rad = (108 + lv * 18) * (isStorm ? 1.35 : 1.0) * blastRadMult * radMult * Math.min(1.35, 0.9 + amp * 0.14);
        const dmg = (56 + lv * 24) * ctx.damageMult * blastDmgMult * (isStorm ? 1.45 * fusionDmg : 1.0);
        const meteorSearch = Math.min(820, Math.max(560, (ctx.visibleTargetRange ?? 640) * 0.92));
        for (let m = 0; m < count; m++) {
          const tIdx = this.findDenseClusterEnemy(p.x, p.y, meteorSearch, ctx.enemies, m * 31 + ((this.elapsedTime * 10) | 0));
          const fallbackA = p.angle + (m / count) * TWO_PI;
          const tx =
            tIdx >= 0
              ? ctx.enemies.x[tIdx] + (Math.random() - 0.5) * 46
              : p.x + Math.cos(fallbackA) * Math.min(460, 175 + m * 42);
          const ty =
            tIdx >= 0
              ? ctx.enemies.y[tIdx] + (Math.random() - 0.5) * 46
              : p.y + Math.sin(fallbackA) * Math.min(460, 175 + m * 42);
          const hue = isStorm ? 0.63 : 0.11;
          this.prismMeteors.spawn(tx, ty, 0.36 + m * 0.08, rad, dmg, isStorm, hue);
        }
      }
    }

    // 10. Resonance Ring (脉冲共鸣环 + Fusion 10: fusionHarmonicTide)
    if (build.resonanceRing > 0) {
      this.resonanceTimer -= dt * odSpeed;
      if (this.resonanceTimer <= 0) {
        const lv = build.resonanceRing;
        const isTide = build.fusionHarmonicTide > 0 ? 1 : 0;
        const baseCd = Math.max(1.8, 3.8 - lv * 0.38);
        this.resonanceTimer = isTide ? Math.max(1.25, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const maxRad = (235 + lv * 38) * (isTide ? 1.24 : 1.0) * radMult * Math.min(1.35, 0.9 + amp * 0.14);
        const dmg = (50 + lv * 24) * ctx.damageMult * (isTide ? 1.48 * fusionDmg : 1.0);
        const vuln = 0.2 + lv * 0.06 + (isTide ? 0.12 : 0);
        for (let c = 0; c < casts; c++) {
          this.resonanceRings.spawn(p.x, p.y, maxRad * (c === 1 ? 1.16 : 1.0), 0.72 + c * 0.15, dmg, vuln, isTide, 0, 0);
        }
        const rCol = isTide ? ELEMENTAL_PALETTES.frost.primary : ELEMENTAL_PALETTES.chrono.primary;
        this.emitRateLimitedRipple(p.x, p.y, maxRad, isTide ? 0.96 : 0.72, isTide ? 0.52 : 0.57, rCol[0], rCol[1], rCol[2], ctx, 0.42);
        if (!ctx.isDemo) ctx.audio?.playChronoNova(p.x);
      }
    }

    // 11. Spectrum Cannon (折射光谱炮 + Fusion 11: fusionSevenRaySever)
    if (build.spectrumCannon > 0) {
      this.spectrumTimer -= dt * odSpeed;
      if (this.spectrumTimer <= 0) {
        const lv = build.spectrumCannon;
        const isSeven = build.fusionSevenRaySever > 0;
        const baseCd = Math.max(1.6, 3.6 - lv * 0.36);
        this.spectrumTimer = isSeven ? Math.max(1.15, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          const tIdx = this.findDenseClusterEnemy(p.x, p.y, 580, ctx.enemies, ((this.elapsedTime * 13) | 0) + c * 19);
          const ang =
            (tIdx >= 0
              ? Math.atan2(ctx.enemies.y[tIdx] - p.y, ctx.enemies.x[tIdx] - p.x)
              : p.angle) + (c === 1 ? 0.28 : 0);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const len = Math.min(720, 600 * beamRangeMult);
          const width = (32 + lv * 6) * (isSeven ? 1.25 : 1.0) * Math.min(1.3, 0.9 + amp * 0.12);
          const dmg = (78 + lv * 34) * ctx.damageMult * (isSeven ? 1.45 * fusionDmg : 1.0);
          const endX = p.x + ca * len;
          const endY = p.y + sa * len;
          this.spectrumBeams.spawn(p.x + ca * 18, p.y + sa * 18, endX, endY, width, 0.46, (this.elapsedTime * 0.4) % 1);
          this.damageAlongRay(p.x, p.y, ca, sa, len, width * 0.72, dmg, isSeven ? 'fusionSevenRaySever' : 'spectrumCannon', SPECTRUM_TRIAD.a[0], SPECTRUM_TRIAD.a[1], SPECTRUM_TRIAD.a[2], ctx, amp);

          const impactDist = tIdx >= 0 ? Math.min(len * 0.85, Math.hypot(ctx.enemies.x[tIdx] - p.x, ctx.enemies.y[tIdx] - p.y)) : 300;
          const ix = p.x + ca * impactDist;
          const iy = p.y + sa * impactDist;
          const beamSplitBonus = (ctx.synergyBeamTier ?? 0) >= 2 ? 1 : 0;
          const splits = Math.min(6, 2 + Math.ceil(lv * 0.6) + (isSeven ? 1 : 0) + beamSplitBonus);
          const splitLen = Math.min(380, 320 * beamRangeMult);
          const splitDmg = dmg * 0.72;
          for (let s = 0; s < splits; s++) {
            const frac = splits === 1 ? 0 : s / (splits - 1) - 0.5;
            const sAng = ang + frac * 1.48;
            const sca = Math.cos(sAng);
            const ssa = Math.sin(sAng);
            const col = sampleTriadColor(SPECTRUM_TRIAD, s / Math.max(1, splits - 1));
            this.mirrorBeams.spawn(ix, iy, ix + sca * splitLen, iy + ssa * splitLen, 13, 0.32, col[0], col[1], col[2]);
            this.damageAlongRay(ix, iy, sca, ssa, splitLen, 16, splitDmg, isSeven ? 'fusionSevenRaySever' : 'spectrumCannon', col[0], col[1], col[2], ctx, amp);
          }
          this.starbursts.spawn(ix, iy, 128 * amp, ang, 0.34, SPECTRUM_TRIAD.b[0], SPECTRUM_TRIAD.b[1], SPECTRUM_TRIAD.b[2]);
          this.starbursts.spawn(ix, iy, 90 * amp, ang + Math.PI * 0.25, 0.28, SPECTRUM_TRIAD.a[0], SPECTRUM_TRIAD.a[1], SPECTRUM_TRIAD.a[2]);

          if (isSeven) {
            const bLv = Math.max(1, build.prismBoomerang);
            const bDmg = (42 + bLv * 16) * ctx.damageMult * 1.35 * fusionDmg;
            for (let k = 0; k < 3; k++) {
              const distAlong = 140 + k * 140;
              const bx = p.x + ca * distAlong;
              const by = p.y + sa * distAlong;
              const bAng = ang + (k - 1) * 0.72;
              this.boomerangs.spawn(bx, by, bAng, 680 * bladeSpdMult, k === 1 ? 1 : -1, 42 + bLv * 4, bDmg, 0, 0);
            }
          }
        }
        if (!ctx.isDemo) {
          ctx.audio?.playOrbitalLaser(p.x);
          ctx.onChroma?.(isSeven ? 0.0085 : 0.0055);
        }
      }
    }

    // 12. Aurora Ribbon periodic light-wave slashes (auto-locks nearest cluster + Fusion 12 real 165px starburst blast!)
    if (build.auroraRibbon > 0) {
      this.auroraSlashTimer -= dt * odSpeed;
      if (this.auroraSlashTimer <= 0) {
        const lv = build.auroraRibbon;
        const isCascade = build.fusionAuroraCascade > 0;
        const baseCd = Math.max(2.5 * 0.42, 2.5 - lv * 0.25);
        this.auroraSlashTimer = isCascade ? Math.max(0.85, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          const rad = (108 + lv * 18) * (isCascade ? 1.32 : 1.0) * bladeWidMult;
          const dmg = (42 + lv * 18) * ctx.damageMult * (isCascade ? 1.55 * fusionDmg : 1.0);
          const clusterIdx = this.findDenseClusterEnemy(p.x, p.y, 540, ctx.enemies, ((this.elapsedTime * 11) | 0) + c * 17);
          const aimAng =
            clusterIdx >= 0
              ? Math.atan2(ctx.enemies.y[clusterIdx] - p.y, ctx.enemies.x[clusterIdx] - p.x)
              : p.angle;
          const slashCount = isCascade ? 3 : 1;
          for (let k = 0; k < slashCount; k++) {
            const offset = slashCount === 1 ? 0 : (k - 1) * 0.52;
            const a = aimAng + offset + c * 0.35;
            const col = k === 0 ? SPECTRUM_TRIAD.a : k === 1 ? SPECTRUM_TRIAD.b : SPECTRUM_TRIAD.c;
            this.crescents.spawn(
              p.x,
              p.y,
              a,
              (560 + lv * 26) * bladeSpdMult,
              rad,
              (isCascade ? 1.55 : 1.3) * bladeWidMult,
              0.48,
              dmg,
              col[0],
              col[1],
              col[2],
              isCascade ? 2 : 5,
            );
          }
          if (isCascade) {
            const bx = clusterIdx >= 0 ? ctx.enemies.x[clusterIdx] : p.x;
            const by = clusterIdx >= 0 ? ctx.enemies.y[clusterIdx] : p.y;
            const burstRad = 165 * radMult;
            this.starbursts.spawn(bx, by, 138 * amp, aimAng, 0.34, SPECTRUM_TRIAD.b[0], SPECTRUM_TRIAD.b[1], SPECTRUM_TRIAD.b[2]);
            ctx.shockwaves.spawn(bx, by, 14, burstRad, 14, 0.3, SPECTRUM_TRIAD.a[0], SPECTRUM_TRIAD.a[1], SPECTRUM_TRIAD.a[2], 0.94);
            this.damageInRadius(bx, by, burstRad, dmg * 1.6, true, 'fusionAuroraCascade', -1, ctx);
          }
        }
        if (!ctx.isDemo) ctx.audio?.playCrescentSlash(p.x);
      }
    }

    // ==================== 6 Brand-New High-Energy Skills + 4 New Dual-Skill Fusions ====================

    // 13. NEW SKILL: Rail Spike (磁轨穿刺针 + Fusion 13: fusionRailStorm)
    if (build.railSpike > 0) {
      this.railSpikeTimer -= dt * odSpeed;
      if (this.railSpikeTimer <= 0) {
        const lv = build.railSpike;
        const isRailStorm = build.fusionRailStorm > 0;
        const baseCd = Math.max(1.0, 2.2 - lv * 0.2);
        this.railSpikeTimer = isRailStorm ? Math.max(0.7, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const spikes = (lv >= 5 ? 4 : lv >= 3 ? 3 : 2) * casts;
        const railLen = Math.min(680, (500 + lv * 30) * beamRangeMult);
        const armorMult = 1.3 + lv * 0.12;
        const baseDmg = (52 + lv * 24) * ctx.damageMult * (isRailStorm ? 1.35 * fusionDmg : 1.0);
        const half = (spikes - 1) * 0.5;
        const railCol = ELEMENTAL_PALETTES.frost.primary;

        const railSearch = Math.min(780, Math.max(560, (ctx.visibleTargetRange ?? 640) * 0.88));
        for (let s = 0; s < spikes; s++) {
          const tIdx = s === 0 ? this.findNearestEnemy(p.x, p.y, railSearch, ctx.enemies, ctx.grid) : -1;
          const aimBase =
            tIdx >= 0 ? Math.atan2(ctx.enemies.y[tIdx] - p.y, ctx.enemies.x[tIdx] - p.x) : p.angle;
          const ang = aimBase + (s - half) * 0.14;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const ox = p.x + ca * 22;
          const oy = p.y + sa * 22;

          this.orbitalLasers.spawn(
            ox,
            oy,
            ang,
            0,
            railLen,
            (11 + lv * 1.6) * Math.min(1.3, 0.9 + amp * 0.12),
            0.16,
            0,
            isRailStorm ? 0.48 : railCol[0],
            isRailStorm ? 0.42 : railCol[1],
            1.0,
            0,
          );
          this.mirrorBeams.spawn(ox, oy, ox + ca * railLen, oy + sa * railLen, 10 + lv, 0.2, 0.22, 0.88, 1.0);
          this.fireRailSpikeRay(ox, oy, ca, sa, railLen, 16 + lv * 1.5, baseDmg, armorMult, isRailStorm, ctx, amp);
        }
        this.starbursts.spawn(p.x, p.y, 58 * amp, p.angle, 0.2, 0.32, 0.96, 1.0);
        if (!ctx.isDemo) ctx.audio?.playShot(true, p.x);
      }
    }

    // 14. NEW SKILL: Gravity Well (脉冲牵引雷 + Fusion 14: fusionCryoSingularity)
    if (build.gravityWell > 0) {
      this.gravityWellTimer -= dt * odSpeed;
      if (this.gravityWellTimer <= 0) {
        const lv = build.gravityWell;
        const isCryoAbyss = build.fusionCryoSingularity > 0;
        const baseCd = Math.max(2.4, 4.5 - lv * 0.42);
        this.gravityWellTimer = isCryoAbyss ? Math.max(1.6, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          const tIdx = this.findDenseClusterEnemy(p.x, p.y, 520, ctx.enemies, ((this.elapsedTime * 11) | 0) + c * 29);
          const ang =
            (tIdx >= 0 ? Math.atan2(ctx.enemies.y[tIdx] - p.y, ctx.enemies.x[tIdx] - p.x) : p.angle) +
            c * 0.65;
          const radius =
            (170 + lv * 26) *
            pullMult *
            radMult *
            blastRadMult *
            (isCryoAbyss ? 1.35 : 1.0);
          const dmg =
            (46 + lv * 20) *
            ctx.damageMult *
            blastDmgMult *
            (isCryoAbyss ? 1.55 * fusionDmg : 1.0);
          const slowFactor = Math.min(0.84, 0.38 + lv * 0.07 + frostSlowAdd + (isCryoAbyss ? 0.15 : 0));
          this.singularities.spawn(
            p.x + Math.cos(ang) * 28,
            p.y + Math.sin(ang) * 28,
            Math.cos(ang) * 420,
            Math.sin(ang) * 420,
            radius,
            22 + lv * 3,
            1.4,
            (620 + lv * 95) * pullMult * (isCryoAbyss ? 1.25 : 1.0),
            dmg,
            0,
            isCryoAbyss ? 2 : 1,
            slowFactor,
          );
        }
        if (!ctx.isDemo) ctx.audio?.playSingularity(p.x);
      }
    }

    // 15. NEW SKILL: Solar Flare (耀斑日珥炮: 0.45x scorched earth)
    if (build.solarFlare > 0) {
      this.solarFlareTimer -= dt * odSpeed;
      if (this.solarFlareTimer <= 0) {
        const lv = build.solarFlare;
        const hasReaper = build.fusionSolarReaper > 0;
        const baseCd = Math.max(1.6, 3.4 - lv * 0.3);
        this.solarFlareTimer = hasReaper ? Math.max(1.05, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const solP = ELEMENTAL_PALETTES.solar.primary;
        const solS = ELEMENTAL_PALETTES.solar.secondary;

        for (let c = 0; c < casts; c++) {
          const tIdx = this.findDenseClusterEnemy(p.x, p.y, 520, ctx.enemies, ((this.elapsedTime * 17) | 0) + c * 23);
          const ang =
            (tIdx >= 0 ? Math.atan2(ctx.enemies.y[tIdx] - p.y, ctx.enemies.x[tIdx] - p.x) : p.angle) +
            (c === 1 ? 0.35 : 0);
          const range = (240 + lv * 32) * radMult * blastRadMult;
          const dmg = (62 + lv * 26) * ctx.damageMult * blastDmgMult * (hasReaper ? 1.35 * fusionDmg : 1.0);
          const tx =
            tIdx >= 0 && c === 0
              ? ctx.enemies.x[tIdx]
              : p.x + Math.cos(ang) * Math.min(360, range * 0.85);
          const ty =
            tIdx >= 0 && c === 0
              ? ctx.enemies.y[tIdx]
              : p.y + Math.sin(ang) * Math.min(360, range * 0.85);

          this.crescents.spawn(
            p.x,
            p.y,
            ang,
            560 + lv * 26,
            (115 + lv * 18) * radMult,
            1.45,
            0.44,
            dmg * 0.72,
            solS[0],
            solS[1],
            solS[2],
            3,
          );
          this.mortarShells.spawn(p.x, p.y, tx, ty, 0.36 + c * 0.08, (124 + lv * 16) * blastRadMult * radMult, dmg, 0);
          this.plasmaWake.spawn(
            p.x + Math.cos(ang) * 110,
            p.y + Math.sin(ang) * 110,
            (58 + lv * 8) * blastRadMult,
            2.4 + lv * 0.4,
            dmg * 0.45,
            1,
          );
          this.starbursts.spawn(p.x + Math.cos(ang) * 32, p.y + Math.sin(ang) * 32, 82 * amp, ang, 0.24, solP[0], solP[1], solP[2]);
        }
        if (!ctx.isDemo) ctx.audio?.playMortarBoom(p.x);
      }
    }

    // 16. NEW SKILL: Void Scythe (虚空回旋镰: Lv.2=2 / Lv.4+=3, 35% execute!)
    if (build.voidScythe > 0) {
      this.voidScytheTimer -= dt * odSpeed;
      if (this.voidScytheTimer <= 0) {
        const lv = build.voidScythe;
        const isSolarReaper = build.fusionSolarReaper > 0;
        const baseCd = Math.max(1.35, 2.9 - lv * 0.26);
        this.voidScytheTimer = isSolarReaper ? Math.max(0.85, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const count = (lv >= 4 ? 3 : lv >= 2 ? 2 : 1) * casts;
        const speed = (680 + lv * 34) * bladeSpdMult;
        const rad = (44 + lv * 4.5) * bladeWidMult * Math.min(1.35, 0.92 + amp * 0.14);
        const dmg =
          (46 + lv * 20) *
          ctx.damageMult *
          (isSolarReaper ? 1.48 * fusionDmg : 1.0);
        const execBonus = 0.35 + lv * 0.1;
        const half = (count - 1) * 0.5;
        const vdP = ELEMENTAL_PALETTES.void.primary;
        const solS = ELEMENTAL_PALETTES.solar.secondary;

        for (let k = 0; k < count; k++) {
          const ang = p.angle + (k - half) * 0.65;
          const curveDir = (k & 1) === 0 ? 1 : -1;
          this.boomerangs.spawn(
            p.x,
            p.y,
            ang,
            speed,
            curveDir,
            rad,
            dmg,
            isSolarReaper ? 2 : 1,
            execBonus,
          );
          this.crescents.spawn(
            p.x,
            p.y,
            ang,
            520 * bladeSpdMult,
            (96 + lv * 14) * bladeWidMult,
            1.35 * bladeWidMult,
            0.34,
            dmg * 0.65,
            isSolarReaper ? solS[0] : vdP[0],
            isSolarReaper ? solS[1] : vdP[1],
            isSolarReaper ? solS[2] : vdP[2],
            isSolarReaper ? 4 : 6,
          );
        }
        if (!ctx.isDemo) ctx.audio?.playBoomerang(p.x);
      }
    }

    // 17. NEW SKILL: Aegis Pulse (相位反震环: guaranteed +(6+lv*3) temp shield + 3 shield per bullet cleared!)
    if (build.aegisPulse > 0) {
      this.aegisPulseTimer -= dt * odSpeed;
      if (this.aegisPulseTimer <= 0) {
        const lv = build.aegisPulse;
        const isCitadel = build.fusionAegisCitadel > 0;
        const baseCd = Math.max(2.6, 5.2 - lv * 0.5);
        this.aegisPulseTimer = isCitadel ? Math.max(1.6, baseCd * fusionCd) : baseCd;
        const casts = echoChance > 0 && Math.random() < echoChance ? 2 : 1;
        const maxRad = (195 + lv * 28) * radMult * (isCitadel ? 1.18 : 1.0);
        const dmg = (52 + lv * 22) * ctx.damageMult * (isCitadel ? 1.4 * fusionDmg : 1.0);
        const blP = ELEMENTAL_PALETTES.blade.primary;

        // Guaranteed base temp shield on every Aegis Pulse cast!
        ctx.onAegisShieldGain?.((6 + lv * 3) * casts);

        for (let c = 0; c < casts; c++) {
          this.resonanceRings.spawn(
            p.x,
            p.y,
            maxRad * (c === 1 ? 1.15 : 1.0),
            0.58 + c * 0.12,
            dmg,
            0.16 + lv * 0.04,
            0,
            isCitadel ? 2 : 1,
            3,
          );
        }
        this.emitRateLimitedRipple(p.x, p.y, maxRad, 0.82, 0.42, blP[0], blP[1], blP[2], ctx, 0.38);

        if (isCitadel && this.mirrorTurrets.count > 0) {
          for (let t = 0; t < this.mirrorTurrets.count; t++) {
            const tx = this.mirrorTurrets.x[t];
            const ty = this.mirrorTurrets.y[t];
            this.resonanceRings.spawn(tx, ty, 138 * radMult, 0.44, dmg * 0.72, 0.16, 0, 2, 3);
          }
        }
        if (!ctx.isDemo) ctx.audio?.playShieldBlock(p.x);
      }
    }
  }

  /**
   * Rail Spike piercing ray with armor-shred & Fusion 13 (`fusionRailStorm`) refraction splits!
   */
  private fireRailSpikeRay(
    ox: number,
    oy: number,
    cosA: number,
    sinA: number,
    len: number,
    halfW: number,
    baseDmg: number,
    armorMult: number,
    isRailStorm: boolean,
    ctx: VfxUpdateContext,
    amp: number,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    let hitCount = 0;
    let stormSplitsSpawned = 0;
    const stepDist = GRID_CELL_SIZE * 0.85;
    const steps = Math.max(1, Math.ceil(len / stepDist));
    let prevCell = -1;
    const ang = Math.atan2(sinA, cosA);
    const beamStepBonus = (ctx.synergyBeamTier ?? 0) >= 2 ? 0.08 : 0;

    for (let s = 1; s <= steps; s++) {
      const d = Math.min(len, s * stepDist);
      const sx = ox + cosA * d;
      const sy = oy + sinA * d;
      const cx = grid.cellX(sx);
      const cy = grid.cellY(sy);
      const centerCell = (cy << GRID_SHIFT) | cx;
      if (centerCell === prevCell) continue;
      prevCell = centerCell;

      const minCx = cx > 0 ? cx - 1 : 0;
      const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
      const minCy = cy > 0 ? cy - 1 : 0;
      const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const ex = e.x[idx] - ox;
              const ey = e.y[idx] - oy;
              const proj = ex * cosA + ey * sinA;
              if (proj >= 8 && proj <= len + e.size[idx] * 0.5) {
                const perp = Math.abs(-ex * sinA + ey * cosA);
                if (perp <= halfW + e.size[idx] * 0.5) {
                  const eid = e.id[idx];
                  let dup = false;
                  for (let h = 0; h < hitCount; h++) {
                    if (this.beamHitIds[h] === eid) {
                      dup = true;
                      break;
                    }
                  }
                  if (!dup) {
                    if (hitCount < this.beamHitIds.length) {
                      this.beamHitIds[hitCount++] = eid;
                    }
                    const k = e.kind[idx];
                    const isArmored =
                      e.isElite[idx] !== 0 ||
                      k === ENEMY_CORE ||
                      k === ENEMY_HEAVY ||
                      k === ENEMY_OCTO_HIVE ||
                      k === ENEMY_AEGIS_PENTAGON ||
                      k === ENEMY_GRAV_ANCHOR ||
                      k === ENEMY_NOVA_BEACON;
                    const pierceRamp = 1 + Math.min(0.48, (hitCount - 1) * beamStepBonus);
                    const isCrit = Math.random() < ctx.critChance;
                    let dmg = baseDmg * (isArmored ? armorMult : 1.0) * pierceRamp;
                    if (isCrit) dmg *= ctx.critMult;
                    ctx.damageEnemy(idx, dmg, isCrit, isRailStorm ? 'fusionRailStorm' : 'railSpike');
                    // Armor shred mark for 3.5s
                    this.applyArmorShredVuln(idx, eid, 3.5, 0.18);

                    // Fusion 13 (`fusionRailStorm`): refract 4 high-speed split bolts behind pierced targets!
                    if (isRailStorm && stormSplitsSpawned < 4) {
                      stormSplitsSpawned++;
                      const hx = e.x[idx];
                      const hy = e.y[idx];
                      const splitDmg = baseDmg * 0.7;
                      for (let sp = 0; sp < 4; sp++) {
                        const sa = ang + ((sp / 3) - 0.5) * 0.95;
                        const bIdx = ctx.bullets.spawn(
                          hx + Math.cos(sa) * 10,
                          hy + Math.sin(sa) * 10,
                          Math.cos(sa) * 1120,
                          Math.sin(sa) * 1120,
                          sa,
                          32,
                          5.6,
                          splitDmg,
                          armorMult,
                          0.68,
                          3,
                          BULLET_PIERCE,
                          WEAPON_REFRACT_BEAM,
                          BULLET_FLAG_REFRACTED,
                        );
                        if (bIdx >= 0) ctx.bullets.lastHitId[bIdx] = eid;
                      }
                      this.starbursts.spawn(hx, hy, 54 * amp, ang, 0.2, 0.35, 0.96, 1.0);
                    }
                  }
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }
    }
  }

  private fireAegisCitadelCounterVolley(ctx: VfxUpdateContext, amp: number): void {
    const turrets = this.mirrorTurrets;
    if (turrets.count <= 0) return;
    const fusionDmg = ctx.relicFusionDmgMult ?? 1.0;
    const droneMult = ctx.droneDamageMult ?? 1.0;
    const dmg =
      (52 + ctx.build.phaseTurret * 18 + ctx.build.aegisPulse * 14) *
      ctx.damageMult *
      droneMult *
      fusionDmg;
    const maxPlayerDist = ctx.visibleTargetRange ?? 640;
    for (let t = 0; t < turrets.count; t++) {
      const tx = turrets.x[t];
      const ty = turrets.y[t];
      const targetIdx = this.findNearestEnemyNearPlayer(tx, ty, 520, ctx.player.x, ctx.player.y, maxPlayerDist, ctx.enemies, ctx.grid);
      if (targetIdx < 0) continue;
      const ex = ctx.enemies.x[targetIdx];
      const ey = ctx.enemies.y[targetIdx];
      turrets.pulse[t] = 1.0;
      const dx = ex - tx;
      const dy = ey - ty;
      const dist = Math.hypot(dx, dy) || 1;
      this.mirrorBeams.spawn(tx, ty, ex, ey, 14 * amp, 0.22, 1.0, 0.78, 0.22);
      this.damageAlongRay(tx, ty, dx / dist, dy / dist, Math.min(540, dist + 80), 16, dmg, 'fusionAegisCitadel', 1.0, 0.78, 0.22, ctx, amp);
    }
    if (!ctx.isDemo) ctx.audio?.playMirrorRefract(ctx.player.x);
  }

  private triggerChainLightning(
    startX: number,
    startY: number,
    firstEnemyIdx: number,
    lv: number,
    ctx: VfxUpdateContext,
    amp: number,
    isPermafrostStorm: boolean,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    const extraArc = Math.max(0, Math.floor(ctx.arcChainBonus ?? 0));
    const maxAllowed = this.chainVisitedIds.length - 1;
    const jumps = Math.min(maxAllowed, (isPermafrostStorm ? 8 : 2 + lv) + extraArc);
    const jumpRadius = Math.min(
      isPermafrostStorm ? 290 : 240,
      (155 + lv * 22) * (isPermafrostStorm ? 1.42 : 1.0),
    );
    const jumpRadSq = jumpRadius * jumpRadius;

    let visitedCount = 0;
    if (firstEnemyIdx >= 0 && firstEnemyIdx < e.count) {
      this.chainVisitedIds[visitedCount++] = e.id[firstEnemyIdx];
    }

    let curX = startX;
    let curY = startY;
    const fusionDmg = isPermafrostStorm ? (ctx.relicFusionDmgMult ?? 1.0) : 1.0;
    let dmg = (24 + lv * 11) * ctx.damageMult * (isPermafrostStorm ? 1.65 * fusionDmg : 1.0);
    const ltTier = ctx.synergyLightningTier ?? 0;
    const arcCritBonus = (ctx.relicArcCrit ? 0.15 : 0) + (ltTier >= 2 ? 0.15 : 0);
    const arcCritMult = ctx.critMult + (ctx.relicArcCrit ? 0.35 : 0) + (ltTier >= 3 ? 0.65 : 0);

    this.lightningNodes.spawn(
      curX,
      curY,
      (isPermafrostStorm ? 30 : 22) * amp,
      0.24,
      isPermafrostStorm ? 0.52 : 0.32,
      0.95,
      1.0,
    );

    const pxCenter = ctx.player.x;
    const pyCenter = ctx.player.y;
    const maxPlayerDistSq = 660 * 660;

    for (let step = 0; step < jumps; step++) {
      const nextIdx = this.findNearestUnvisitedEnemy(
        curX,
        curY,
        jumpRadius,
        jumpRadSq,
        pxCenter,
        pyCenter,
        maxPlayerDistSq,
        e,
        grid,
        visitedCount,
      );
      if (nextIdx < 0) break;

      const nx = e.x[nextIdx];
      const ny = e.y[nextIdx];
      if (visitedCount < this.chainVisitedIds.length) {
        this.chainVisitedIds[visitedCount++] = e.id[nextIdx];
      }

      const eid = e.id[nextIdx];
      // Lightning Synergy 4-tier: apply +18% shock vulnerability for 3s
      if (ltTier >= 2) {
        this.applyArmorShredVuln(nextIdx, eid, 3.0, 0.18);
      }

      const isChilled = this.getEnemyChillIntensity(nextIdx, eid) > 0;
      const shatterMult = isPermafrostStorm && isChilled ? 2.0 : 1.0;
      const isCrit =
        Boolean(ctx.forceArcCrit) || Math.random() < Math.min(0.98, ctx.critChance + arcCritBonus);
      const finalDmg = (isCrit ? dmg * arcCritMult : dmg) * shatterMult;
      ctx.damageEnemy(nextIdx, finalDmg, isCrit || shatterMult > 1.5, isPermafrostStorm ? 'fusionPermafrostStorm' : 'chainLightning');

      if (shatterMult > 1.5 && e.hp[nextIdx] <= 0) {
        this.spawnIceShatter(nx, ny, ctx.particles, amp);
      }

      const segs = 4;
      const dx = nx - curX;
      const dy = ny - curY;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const jitterAmp = Math.min(28, dist * 0.18);

      let px = curX;
      let py = curY;
      // Vivid electric indigo-violet vs frost-cyan arcs (avoid near-white washout)
      const boltR = isPermafrostStorm ? 0.18 : (step & 1) === 0 ? 0.48 : 0.28;
      const boltG = isPermafrostStorm ? 0.88 : (step & 1) === 0 ? 0.36 : 0.64;
      const boltB = 1.0;

      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const j = s === segs ? 0 : (Math.random() - 0.5) * 2 * jitterAmp;
        const qx = curX + dx * t + perpX * j;
        const qy = curY + dy * t + perpY * j;
        this.lightningSegments.spawn(
          px,
          py,
          qx,
          qy,
          (isPermafrostStorm ? 8.2 : 5.8 + lv * 0.6) * amp,
          0.22 + lv * 0.015,
          boltR,
          boltG,
          boltB,
        );
        px = qx;
        py = qy;
      }

      this.lightningNodes.spawn(nx, ny, (20 + lv * 2) * amp, 0.22, boltR, boltG, boltB);

      if (isCrit || shatterMult > 1.5) {
        this.starbursts.spawn(nx, ny, 48 * amp, Math.random() * Math.PI, 0.24, boltR, boltG, boltB);
      }

      const sparks = Math.min(4, Math.max(2, Math.round(2 * amp)));
      for (let sp = 0; sp < sparks; sp++) {
        const sa = Math.random() * TWO_PI;
        const ss = 120 + Math.random() * 190;
        ctx.particles.spawn(
          nx,
          ny,
          Math.cos(sa) * ss,
          Math.sin(sa) * ss,
          sa,
          0,
          3.6,
          0.18 + Math.random() * 0.1,
          boltR,
          boltG,
          boltB,
          0.96,
          PARTICLE_SPARK,
        );
      }

      curX = nx;
      curY = ny;
      dmg *= 0.9;
    }
  }

  private triggerSplitPrism(
    x: number,
    y: number,
    dirAngle: number,
    enemyIdx: number,
    lv: number,
    ctx: VfxUpdateContext,
    amp: number,
  ): void {
    const bolts = lv >= 4 ? 4 : lv >= 2 ? 3 : 2;
    const speed = 780 + lv * 45;
    const dmg =
      ctx.primaryDamage !== undefined
        ? ctx.primaryDamage * (0.42 + lv * 0.08)
        : (20 + lv * 8) * ctx.damageMult;
    const enemyId = enemyIdx >= 0 && enemyIdx < ctx.enemies.count ? ctx.enemies.id[enemyIdx] : -1;

    for (let k = 0; k < bolts; k++) {
      const t = k / (bolts - 1) - 0.5;
      const spread = t * 1.65 + (Math.random() - 0.5) * 0.18;
      const ang = dirAngle + spread;
      // Cap split bolt life strictly <= 0.46 (< 0.47 allowSplit threshold) so split bolts NEVER re-split and stay in viewport!
      const splitLife = Math.min(0.46, 0.34 + lv * 0.025);
      const bIdx = ctx.bullets.spawn(
        x + Math.cos(ang) * 10,
        y + Math.sin(ang) * 10,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed,
        ang,
        24 + lv * 2,
        4.6 + lv * 0.35,
        dmg,
        1.15,
        splitLife,
        lv >= 4 ? 2 : 1,
        lv >= 3 ? BULLET_PIERCE : BULLET_NEEDLE,
      );
      if (bIdx >= 0) {
        ctx.bullets.lastHitId[bIdx] = enemyId;
      }

      const sCol = sampleTriadColor(SPECTRUM_TRIAD, k / Math.max(1, bolts));
      ctx.particles.spawn(
        x,
        y,
        Math.cos(ang) * (200 + Math.random() * 140),
        Math.sin(ang) * (200 + Math.random() * 140),
        ang,
        0,
        4.2 * amp,
        0.22,
        sCol[0],
        sCol[1],
        sCol[2],
        0.95,
        PARTICLE_SPARK,
      );
    }

    this.starbursts.spawn(x, y, 30 * amp, dirAngle, 0.16, SPECTRUM_TRIAD.a[0], SPECTRUM_TRIAD.a[1], SPECTRUM_TRIAD.a[2]);
  }

  private updateOrbitalLasers(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const lasers = this.orbitalLasers;
    const p = ctx.player;

    for (let i = lasers.count - 1; i >= 0; i--) {
      lasers.life[i] -= dt;
      if (lasers.life[i] <= 0) {
        lasers.swapRemove(i);
        continue;
      }

      if (lasers.followPlayer[i] !== 0) {
        lasers.originX[i] = p.x;
        lasers.originY[i] = p.y;
      }
      lasers.angle[i] += lasers.angVel[i] * dt;
      lasers.tickTimer[i] -= dt;

      const ox = lasers.originX[i];
      const oy = lasers.originY[i];
      const ang = lasers.angle[i];
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const len = lasers.length[i];
      const halfW = lasers.width[i] * 0.55;

      if (Math.random() < 0.65 * amp) {
        const tipX = ox + cosA * len;
        const tipY = oy + sinA * len;
        const sa =
          ang + Math.PI * 0.5 * (lasers.angVel[i] >= 0 ? -1 : 1) + (Math.random() - 0.5) * 0.9;
        const ss = 120 + Math.random() * 200;
        ctx.particles.spawn(
          tipX,
          tipY,
          Math.cos(sa) * ss,
          Math.sin(sa) * ss,
          sa,
          0,
          4.2,
          0.22,
          lasers.r[i],
          lasers.g[i],
          lasers.b[i],
          0.95,
          PARTICLE_SPARK,
        );
      }

      if (lasers.tickTimer[i] > 0) continue;
      lasers.tickTimer[i] = 0.085;
      if (lasers.damage[i] <= 0) continue; // instant rail spike visual-only beam

      this.damageAlongRay(
        ox,
        oy,
        cosA,
        sinA,
        len,
        halfW,
        lasers.damage[i],
        'orbitalLaser',
        lasers.r[i],
        lasers.g[i],
        lasers.b[i],
        ctx,
        amp,
      );
    }
  }

  private damageAlongRay(
    ox: number,
    oy: number,
    cosA: number,
    sinA: number,
    len: number,
    halfW: number,
    baseDmg: number,
    source: VfxDamageSource,
    cr: number,
    cg: number,
    cb: number,
    ctx: VfxUpdateContext,
    amp: number,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    let hitCount = 0;
    const stepDist = GRID_CELL_SIZE * 0.85;
    const steps = Math.max(1, Math.ceil(len / stepDist));
    let prevCell = -1;
    const ang = Math.atan2(sinA, cosA);

    for (let s = 1; s <= steps; s++) {
      const d = Math.min(len, s * stepDist);
      const sx = ox + cosA * d;
      const sy = oy + sinA * d;
      const cx = grid.cellX(sx);
      const cy = grid.cellY(sy);
      const centerCell = (cy << GRID_SHIFT) | cx;
      if (centerCell === prevCell) continue;
      prevCell = centerCell;

      const minCx = cx > 0 ? cx - 1 : 0;
      const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
      const minCy = cy > 0 ? cy - 1 : 0;
      const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const ex = e.x[idx] - ox;
              const ey = e.y[idx] - oy;
              const proj = ex * cosA + ey * sinA;
              if (proj >= 8 && proj <= len + e.size[idx] * 0.5) {
                const perp = Math.abs(-ex * sinA + ey * cosA);
                if (perp <= halfW + e.size[idx] * 0.5) {
                  const eid = e.id[idx];
                  let dup = false;
                  for (let h = 0; h < hitCount; h++) {
                    if (this.beamHitIds[h] === eid) {
                      dup = true;
                      break;
                    }
                  }
                  if (!dup) {
                    if (hitCount < this.beamHitIds.length) {
                      this.beamHitIds[hitCount++] = eid;
                    }
                    const beamTier = ctx.synergyBeamTier ?? 0;
                    const pierceStep = beamTier >= 2 ? 1 + Math.min(0.48, (hitCount - 1) * 0.08) : 1.0;
                    const isCrit = Math.random() < ctx.critChance;
                    const sevenRayCritBonus =
                      ctx.build.fusionSevenRaySever > 0 &&
                      (source === 'orbitalLaser' ||
                        source === 'spectrumCannon' ||
                        source === 'fusionSevenRaySever' ||
                        source === 'mirrorTurret' ||
                        source === 'fusionStarRingArray' ||
                        source === 'fusionKaleidoBlades' ||
                        source === 'fusionStellarCollapse' ||
                        source === 'fusionAegisCitadel')
                        ? 0.45
                        : 0;
                    const dmg =
                      (isCrit ? baseDmg * (ctx.critMult + sevenRayCritBonus) : baseDmg) * pierceStep;
                    ctx.damageEnemy(idx, dmg, isCrit, source);
                    // Beam Synergy 6-tier: every 0.6s trigger an armor-shredding prism resonance burst on laser target
                    if (beamTier >= 3 && this.beamResonanceTimer <= 0 && (source === 'orbitalLaser' || source === 'spectrumCannon')) {
                      this.beamResonanceTimer = 0.6;
                      this.applyArmorShredVuln(idx, eid, 3.0, 0.2);
                      ctx.shockwaves.spawn(e.x[idx], e.y[idx], 8, 92, 9, 0.22, cr, cg, cb, 0.88);
                      this.damageInRadius(e.x[idx], e.y[idx], 92, baseDmg * 0.75, false, source, idx, ctx);
                    }
                    if (isCrit) {
                      this.starbursts.spawn(e.x[idx], e.y[idx], 38 * amp, ang, 0.2, cr, cg, cb);
                    }
                    if (Math.random() < 0.3 * amp) {
                      const sa = ang + (Math.random() - 0.5) * 1.4;
                      ctx.particles.spawn(
                        e.x[idx],
                        e.y[idx],
                        Math.cos(sa) * 180,
                        Math.sin(sa) * 180,
                        sa,
                        0,
                        3.6,
                        0.18,
                        cr,
                        cg,
                        cb,
                        0.95,
                        PARTICLE_SPARK,
                      );
                    }
                  }
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }
    }
  }

  private updateSingularities(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const sing = this.singularities;
    const e = ctx.enemies;
    const grid = ctx.grid;

    for (let i = sing.count - 1; i >= 0; i--) {
      sing.life[i] -= dt;
      const drag = Math.exp(-3.4 * dt);
      sing.vx[i] *= drag;
      sing.vy[i] *= drag;
      sing.x[i] += sing.vx[i] * dt;
      sing.y[i] += sing.vy[i] * dt;
      sing.spinAngle[i] += 5.2 * dt;
      sing.tickTimer[i] -= dt;

      const isStellar = sing.isStellar[i] !== 0;
      const isEventHorizon = sing.isEventHorizon[i] !== 0;
      const wellMode = sing.wellMode[i]; // 0=singularity, 1=gravityWell, 2=fusionCryoSingularity

      // Nova-X Event Horizon gently tracks in front of the ship so it stays in the combat center
      if (isEventHorizon) {
        const targetX = ctx.player.x + Math.cos(ctx.player.angle) * 235;
        const targetY = ctx.player.y + Math.sin(ctx.player.angle) * 235;
        const followLerp = Math.min(1, dt * 1.45);
        sing.x[i] += (targetX - sing.x[i]) * followLerp;
        sing.y[i] += (targetY - sing.y[i]) * followLerp;
      }

      const sx = sing.x[i];
      const sy = sing.y[i];
      const rad = sing.radius[i];
      const radSq = rad * rad;
      const coreRad = sing.coreRadius[i];

      // Abyssal Relic `singularityHeart` OR Nova-X Event Horizon: devour hostile enemy bullets!
      if ((ctx.relicGravityEatBullets || isEventHorizon) && ctx.enemyBullets && ctx.enemyBullets.count > 0) {
        const eb = ctx.enemyBullets;
        for (let b = eb.count - 1; b >= 0; b--) {
          if (eb.reflected[b] !== 0) continue;
          const bdx = sx - eb.x[b];
          const bdy = sy - eb.y[b];
          const bdSq = bdx * bdx + bdy * bdy;
          if (bdSq <= radSq) {
            if (bdSq <= (coreRad + (isEventHorizon ? 46 : 28)) * (coreRad + (isEventHorizon ? 46 : 28))) {
              ctx.particles.spawn(eb.x[b], eb.y[b], 0, 0, 0, 0, isEventHorizon ? 6.4 : 5.2, 0.2, 0.75, 0.35, 1.0, 0.96, PARTICLE_GLOW);
              eb.swapRemove(b);
              if (!isEventHorizon) {
                ctx.onOverdriveEnergyGain?.(2.5);
              }
            } else {
              const inv = 1 / Math.sqrt(bdSq);
              const pullB = isEventHorizon ? 1320 : 920;
              eb.vx[b] += bdx * inv * pullB * dt;
              eb.vy[b] += bdy * inv * pullB * dt;
            }
          }
        }
      }

      if (Math.random() < 0.85 * amp) {
        const a = Math.random() * TWO_PI;
        const r = rad * (0.45 + Math.random() * 0.5);
        const px = sx + Math.cos(a) * r;
        const py = sy + Math.sin(a) * r;
        const swirl = a + Math.PI * 0.72;
        ctx.particles.spawn(
          px,
          py,
          Math.cos(swirl) * 190,
          Math.sin(swirl) * 190,
          swirl,
          0,
          3.4,
          0.26,
          isStellar ? 1.0 : 0.72,
          isStellar ? 0.86 : 0.34,
          isStellar ? 0.42 : 1.0,
          0.9,
          PARTICLE_SPARK,
        );
      }

      const doTick = sing.tickTimer[i] <= 0;
      if (doTick) sing.tickTimer[i] = 0.14;

      // Fusion 2 (`fusionStellarCollapse`): rotating dual molten-gold star-killer laser beams from the black hole!
      if (isStellar && doTick) {
        const beamLen = rad * 1.95;
        const beamDmg = sing.damage[i] * 0.65;
        for (let b = 0; b < 2; b++) {
          const bAng = sing.spinAngle[i] * 0.55 + b * Math.PI;
          const cosB = Math.cos(bAng);
          const sinB = Math.sin(bAng);
          this.mirrorBeams.spawn(
            sx,
            sy,
            sx + cosB * beamLen,
            sy + sinB * beamLen,
            18,
            0.16,
            1.0,
            0.72,
            0.18,
          );
          this.damageAlongRay(sx, sy, cosB, sinB, beamLen, 16, beamDmg, 'fusionStellarCollapse', 1.0, 0.72, 0.18, ctx, amp);
        }
      }

      const minCx = grid.cellX(sx - rad);
      const maxCx = grid.cellX(sx + rad);
      const minCy = grid.cellY(sy - rad);
      const maxCy = grid.cellY(sy + rad);
      const pull = sing.pullStrength[i];
      const tickDmg = sing.damage[i] * 0.42;

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = sx - e.x[idx];
              const dy = sy - e.y[idx];
              const dSq = dx * dx + dy * dy;
              if (dSq < radSq && dSq > 1) {
                const d = Math.sqrt(dSq);
                const nx = dx / d;
                const ny = dy / d;
                const falloff = 1 - d / rad;
                const resist = e.kind[idx] === ENEMY_CORE ? 0.12 : 1.0;
                const force = pull * (0.45 + 0.9 * falloff) * resist * dt;
                e.vx[idx] += (nx * 1.15 - ny * 0.58) * force;
                e.vy[idx] += (ny * 1.15 + nx * 0.58) * force;

                if (doTick && d < coreRad * (isEventHorizon ? 3.4 : 2.4)) {
                  const isCrit = Math.random() < ctx.critChance;
                  ctx.damageEnemy(
                    idx,
                    isCrit ? tickDmg * ctx.critMult : tickDmg,
                    isCrit,
                    isEventHorizon
                      ? 'hullOverdrive'
                      : wellMode === 3
                        ? 'weaponEvolution'
                        : wellMode === 2
                          ? 'fusionCryoSingularity'
                          : wellMode === 1
                            ? 'gravityWell'
                            : isStellar
                              ? 'fusionStellarCollapse'
                              : 'singularity',
                  );
                }
                if (wellMode === 1 || wellMode === 2) {
                  const eid = e.id[idx];
                  this.chillEnemyId[idx] = eid;
                  if (this.chillTimer[idx] < 1.6) this.chillTimer[idx] = 1.6;
                  if (this.chillSlow[idx] < sing.slowFactor[i]) this.chillSlow[idx] = sing.slowFactor[i];
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }

      // Supernova Collapse / Cryo Gravity Detonation / Micro-Vortex Pop when singularity expires
      if (sing.life[i] <= 0) {
        if (wellMode === 3) {
          // Weapon Evolution (`evo_vortex_shell`) compact violet micro-vortex collapse
          const vdP = ELEMENTAL_PALETTES.void.primary;
          ctx.shockwaves.spawn(sx, sy, 8, rad * 0.9, 10, 0.24, vdP[0], vdP[1], vdP[2], 0.9);
          this.damageInRadius(sx, sy, rad * 0.85, sing.damage[i], false, 'weaponEvolution', -1, ctx);
          sing.swapRemove(i);
          continue;
        }
        if (wellMode === 1 || wellMode === 2) {
          // Gravity Well or Fusion 14 (`fusionCryoSingularity`) Cryo Pulse Collapse!
          const isCryoAbyss = wellMode >= 2;
          const frostRad = rad * (isCryoAbyss ? 1.85 : 1.18);
          const frostDmg = sing.damage[i] * (isCryoAbyss ? 2.8 : 2.2);
          const frP = ELEMENTAL_PALETTES.frost.primary;
          this.frostNovas.spawn(
            sx,
            sy,
            frostRad,
            isCryoAbyss ? 0.72 : 0.56,
            frostDmg,
            isCryoAbyss ? 4.8 : 3.4,
            sing.slowFactor[i],
            isCryoAbyss ? 1.6 : 1.1,
          );
          ctx.shockwaves.spawn(sx, sy, coreRad * 0.4, frostRad, isCryoAbyss ? 24 : 16, 0.42, frP[0], frP[1], frP[2], 0.98);
          this.starbursts.spawn(sx, sy, (isCryoAbyss ? 168 : 112) * amp, sing.spinAngle[i], 0.38, frP[0], frP[1], frP[2]);
          if (isCryoAbyss) {
            // Apply +45% Cryo Abyss vulnerability to all enemies inside frostRad
            const minCx2 = grid.cellX(sx - frostRad);
            const maxCx2 = grid.cellX(sx + frostRad);
            const minCy2 = grid.cellY(sy - frostRad);
            const maxCy2 = grid.cellY(sy + frostRad);
            const fSq = frostRad * frostRad;
            for (let gy = minCy2; gy <= maxCy2; gy++) {
              const row = gy << GRID_SHIFT;
              for (let gx = minCx2; gx <= maxCx2; gx++) {
                let k = grid.head[row | gx];
                while (k !== -1) {
                  if (e.hp[k] > 0) {
                    const dx2 = e.x[k] - sx;
                    const dy2 = e.y[k] - sy;
                    if (dx2 * dx2 + dy2 * dy2 <= fSq) {
                      this.applyArmorShredVuln(k, e.id[k], 5.0, 0.45);
                    }
                  }
                  k = grid.next[k];
                }
              }
            }
            this.emitRateLimitedRipple(sx, sy, frostRad, 1.05, 0.52, frP[0], frP[1], frP[2], ctx, 0.35);
          }
          this.checkBlastMegaNova(sx, sy, frostRad, frostDmg, ctx, amp);
          if (!ctx.isDemo) ctx.audio?.playFrostNova(sx);
          sing.swapRemove(i);
          continue;
        }

        const blastRad = isEventHorizon ? Math.max(460, rad * 1.28) : rad * (isStellar ? 1.52 : 1.18);
        const blastDmg = sing.damage[i] * (isEventHorizon ? 5.2 : isStellar ? 4.8 : 3.4);
        const vdP = ELEMENTAL_PALETTES.void.primary;
        const vdS = ELEMENTAL_PALETTES.void.secondary;
        const solP = ELEMENTAL_PALETTES.solar.primary;
        ctx.shockwaves.spawn(sx, sy, coreRad * 0.5, blastRad, isEventHorizon ? 34 : isStellar ? 28 : 22, isEventHorizon ? 0.56 : 0.48, vdP[0], vdP[1], vdP[2], 1.0);
        ctx.shockwaves.spawn(sx, sy, coreRad * 0.2, blastRad * 0.72, 16, 0.34, isStellar || isEventHorizon ? solP[0] : vdS[0], isStellar || isEventHorizon ? solP[1] : vdS[1], isStellar || isEventHorizon ? solP[2] : vdS[2], 0.95);
        if (isEventHorizon) {
          ctx.shockwaves.spawn(sx, sy, coreRad * 0.1, blastRad * 0.48, 12, 0.28, 1.0, 0.36, 0.56, 0.98);
          ctx.enemyBullets?.clearRadius(sx, sy, blastRad + 60);
          this.emitRateLimitedRipple(sx, sy, blastRad, 1.28, 0.78, vdP[0], vdP[1], vdP[2], ctx, 0.2);
          if (!ctx.isDemo) {
            ctx.audio?.playCoreShatter(sx);
            ctx.onChroma?.(0.015);
          }
        } else if (isStellar) {
          this.emitRateLimitedRipple(sx, sy, blastRad, 1.12, 0.12, solP[0], solP[1], solP[2], ctx, 0.35);
          if (!ctx.isDemo) {
            ctx.audio?.playMortarBoom(sx);
            ctx.onChroma?.(0.011);
          }
        } else {
          this.emitRateLimitedRipple(sx, sy, blastRad, 0.85, 0.76, vdP[0], vdP[1], vdP[2], ctx, 0.45);
          if (!ctx.isDemo) {
            ctx.onChroma?.(0.007);
          }
        }
        this.starbursts.spawn(sx, sy, (isEventHorizon ? 210 : isStellar ? 175 : 132) * amp, sing.spinAngle[i], 0.48, vdP[0], vdP[1], vdP[2]);
        this.starbursts.spawn(
          sx,
          sy,
          (isEventHorizon ? 156 : isStellar ? 128 : 92) * amp,
          sing.spinAngle[i] + Math.PI * 0.25,
          0.38,
          isStellar || isEventHorizon ? solP[0] : vdS[0],
          isStellar || isEventHorizon ? solP[1] : vdS[1],
          isStellar || isEventHorizon ? solP[2] : vdS[2],
        );

        const burstParticles = Math.min(36, Math.round((isEventHorizon ? 36 : isStellar ? 30 : 22) * amp));
        for (let k = 0; k < burstParticles; k++) {
          const a = (k / burstParticles) * TWO_PI + (Math.random() - 0.5) * 0.2;
          const spd = 210 + Math.random() * 340;
          const bright = (k & 1) === 0;
          ctx.particles.spawn(
            sx,
            sy,
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            a,
            (Math.random() - 0.5) * 12,
            isEventHorizon ? 6.6 : 5.4,
            0.38 + Math.random() * 0.22,
            bright ? 0.82 : 1.0,
            bright ? 0.42 : 0.85,
            bright ? 1.0 : 0.38,
            1.0,
            bright ? PARTICLE_SPARK : PARTICLE_GLOW,
          );
        }

        this.damageInRadius(
          sx,
          sy,
          blastRad,
          blastDmg,
          true,
          isEventHorizon ? 'hullOverdrive' : isStellar ? 'fusionStellarCollapse' : 'singularity',
          -1,
          ctx,
        );
        this.checkBlastMegaNova(sx, sy, blastRad, blastDmg, ctx, amp);
        sing.swapRemove(i);
      }
    }
  }

  private updateHomingMissiles(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const ms = this.homingMissiles;
    const e = ctx.enemies;
    const grid = ctx.grid;

    for (let i = ms.count - 1; i >= 0; i--) {
      ms.life[i] -= dt;
      if (ms.life[i] <= 0) {
        this.detonateMissile(i, ctx, amp);
        ms.swapRemove(i);
        continue;
      }

      let tIdx = ms.targetIdx[i];
      if (tIdx < 0 || tIdx >= e.count || e.id[tIdx] !== ms.targetId[i] || e.hp[tIdx] <= 0) {
        const maxPlayerDist = ctx.visibleTargetRange ?? 640;
        tIdx = this.findNearestEnemyNearPlayer(ms.x[i], ms.y[i], Math.max(500, maxPlayerDist * 0.82), ctx.player.x, ctx.player.y, maxPlayerDist, e, grid);
        ms.targetIdx[i] = tIdx;
        ms.targetId[i] = tIdx >= 0 ? e.id[tIdx] : -1;
      }

      if (tIdx >= 0) {
        const desired = Math.atan2(e.y[tIdx] - ms.y[i], e.x[tIdx] - ms.x[i]);
        let diff = desired - ms.angle[i];
        while (diff > Math.PI) diff -= TWO_PI;
        while (diff < -Math.PI) diff += TWO_PI;
        const maxTurn = ms.turnRate[i] * dt;
        if (diff > maxTurn) diff = maxTurn;
        else if (diff < -maxTurn) diff = -maxTurn;
        ms.angle[i] += diff;
      }

      const spd = ms.speed[i];
      ms.vx[i] = Math.cos(ms.angle[i]) * spd;
      ms.vy[i] = Math.sin(ms.angle[i]) * spd;
      ms.x[i] += ms.vx[i] * dt;
      ms.y[i] += ms.vy[i] * dt;

      ms.trailTimer[i] -= dt;
      if (ms.trailTimer[i] <= 0) {
        ms.trailTimer[i] = 0.022;
        ms.pushTrailPoint(i, ms.x[i], ms.y[i]);
      }

      const mx = ms.x[i];
      const my = ms.y[i];
      const cx = grid.cellX(mx);
      const cy = grid.cellY(my);
      const minCx = cx > 0 ? cx - 1 : 0;
      const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
      const minCy = cy > 0 ? cy - 1 : 0;
      const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;

      let hit = false;
      for (let gy = minCy; gy <= maxCy && !hit; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx && !hit; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - mx;
              const dy = e.y[idx] - my;
              const hitR = e.size[idx] * 0.55 + 14;
              if (dx * dx + dy * dy <= hitR * hitR) {
                hit = true;
                break;
              }
            }
            idx = grid.next[idx];
          }
        }
      }

      if (hit) {
        this.detonateMissile(i, ctx, amp);
        ms.swapRemove(i);
      }
    }
  }

  private detonateMissile(i: number, ctx: VfxUpdateContext, amp: number): void {
    const ms = this.homingMissiles;
    const x = ms.x[i];
    const y = ms.y[i];
    const rad = ms.splashRadius[i];
    const r = ms.r[i];
    const g = ms.g[i];
    const b = ms.b[i];
    const subKind = ms.isSub[i];
    const wasSub = subKind === 1;
    const isOverdriveSwarm = subKind === 2;
    const dmg = ms.damage[i];
    const ang = ms.angle[i];

    ctx.shockwaves.spawn(x, y, 8, rad, wasSub ? 8 : 11, 0.26, r, g, b, 0.95);
    this.starbursts.spawn(x, y, (wasSub ? 32 : 44) * amp, ang, 0.22, r, g, b);

    const sparks = Math.min(10, Math.round((wasSub ? 4 : 6) * amp));
    for (let k = 0; k < sparks; k++) {
      const a = (k / sparks) * TWO_PI + Math.random() * 0.4;
      const s = 140 + Math.random() * 190;
      ctx.particles.spawn(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        a,
        0,
        4.0,
        0.24 + Math.random() * 0.14,
        r,
        g,
        b,
        0.95,
        PARTICLE_SPARK,
      );
    }

    const src: VfxDamageSource = isOverdriveSwarm
      ? 'hullOverdrive'
      : wasSub
        ? 'fusionSwarmPrismBurst'
        : 'homingMissile';
    this.damageInRadius(x, y, rad, dmg, true, src, -1, ctx);

    // Fusion 3 (`fusionSwarmPrismBurst`): primary missile splits into 4 coral-orange/gold homing prism bolts!
    if (subKind === 0 && ctx.build.fusionSwarmPrismBurst > 0) {
      const msP = ELEMENTAL_PALETTES.missile.primary;
      const msS = ELEMENTAL_PALETTES.missile.secondary;
      for (let k = 0; k < 4; k++) {
        const subAng = ang + (k / 4) * TWO_PI + 0.35;
        const sc = (k & 1) === 0 ? msP : msS;
        ms.spawn(
          x + Math.cos(subAng) * 16,
          y + Math.sin(subAng) * 16,
          subAng,
          620,
          7.6,
          1.25,
          dmg * 0.72,
          rad * 0.78,
          sc[0],
          sc[1],
          sc[2],
          1,
        );
      }
      if (!ctx.isDemo) ctx.audio?.playSplitBurst(x);
    }
  }

  private updateFrostNovasAndChill(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const novas = this.frostNovas;
    const e = ctx.enemies;
    const grid = ctx.grid;
    const hasPermafrost = ctx.build.fusionPermafrostStorm > 0;

    for (let i = novas.count - 1; i >= 0; i--) {
      novas.life[i] -= dt;
      if (novas.life[i] <= 0) {
        novas.swapRemove(i);
        continue;
      }

      const progress = 1 - novas.life[i] / novas.maxLife[i];
      const eased = 1 - (1 - progress) * (1 - progress);
      novas.prevRadius[i] = novas.radius[i];
      novas.radius[i] = 18 + (novas.maxRadius[i] - 18) * eased;
      novas.rot[i] += 0.45 * dt;

      const nx = novas.x[i];
      const ny = novas.y[i];
      const rInner = Math.max(0, novas.prevRadius[i] - 18);
      const rOuter = novas.radius[i] + 18;
      const rInnerSq = rInner * rInner;
      const rOuterSq = rOuter * rOuter;

      // Frost Synergy 4-tier: enemy bullets inside frost ring are slowed by 25%
      if ((ctx.synergyFrostTier ?? 0) >= 2 && ctx.enemyBullets && ctx.enemyBullets.count > 0) {
        const eb = ctx.enemyBullets;
        const slowScale = Math.exp(-2.6 * dt);
        for (let b = 0; b < eb.count; b++) {
          if (eb.reflected[b] !== 0) continue;
          const bdx = eb.x[b] - nx;
          const bdy = eb.y[b] - ny;
          if (bdx * bdx + bdy * bdy <= rOuterSq) {
            const spdSq = eb.vx[b] * eb.vx[b] + eb.vy[b] * eb.vy[b];
            if (spdSq > 110 * 110) {
              eb.vx[b] *= slowScale;
              eb.vy[b] *= slowScale;
            }
          }
        }
      }

      const minCx = grid.cellX(nx - rOuter);
      const maxCx = grid.cellX(nx + rOuter);
      const minCy = grid.cellY(ny - rOuter);
      const maxCy = grid.cellY(ny + rOuter);
      const dmg = novas.damage[i];
      const slowDur = novas.slowDuration[i];
      const slowFactor = novas.slowFactor[i];
      const freezeDur = novas.freezeDuration[i];

      let stormBoltsLeft = hasPermafrost && novas.stormTriggered[i] < 4 ? 2 : 0;

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - nx;
              const dy = e.y[idx] - ny;
              const dSq = dx * dx + dy * dy;
              if (dSq >= rInnerSq && dSq <= rOuterSq) {
                const eid = e.id[idx];
                const wasChilled = this.chillEnemyId[idx] === eid && this.chillTimer[idx] > 0;
                this.chillEnemyId[idx] = eid;
                if (this.chillTimer[idx] < slowDur) this.chillTimer[idx] = slowDur;
                if (this.chillSlow[idx] < slowFactor) this.chillSlow[idx] = slowFactor;
                if (freezeDur > 0 && e.kind[idx] !== ENEMY_CORE) {
                  this.applyFreeze(idx, eid, freezeDur);
                }

                const isCrit = Math.random() < ctx.critChance;
                const shatterBonus = hasPermafrost ? 2.0 : wasChilled ? 1.25 : 1.0;
                const finalDmg = (isCrit ? dmg * ctx.critMult : dmg) * shatterBonus;
                ctx.damageEnemy(idx, finalDmg, isCrit || hasPermafrost, hasPermafrost ? 'fusionPermafrostStorm' : 'frostNova');

                // Fusion 1 (`fusionPermafrostStorm`): trigger full-screen ice-blue chain lightning from frozen wave!
                if (stormBoltsLeft > 0) {
                  stormBoltsLeft--;
                  novas.stormTriggered[i]++;
                  this.triggerChainLightning(
                    e.x[idx],
                    e.y[idx],
                    idx,
                    Math.max(2, ctx.build.chainLightning),
                    ctx,
                    amp,
                    true,
                  );
                  const frP = ELEMENTAL_PALETTES.frost.primary;
                  this.emitRateLimitedRipple(nx, ny, novas.maxRadius[i], 0.86, 0.52, frP[0], frP[1], frP[2], ctx, 0.55);
                  if (!ctx.isDemo) ctx.audio?.playLightning(e.x[idx]);
                }

                if (e.hp[idx] <= 0) {
                  this.spawnIceShatter(e.x[idx], e.y[idx], ctx.particles, amp);
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }
    }

    this.frostMarks.clear();
    const eCount = e.count;
    const p = ctx.player;
    for (let i = 0; i < eCount; i++) {
      // Decay hard-freeze timer in parallel with chill
      const ft = this.freezeTimer[i];
      let frozenNow = false;
      if (ft > 0) {
        if (this.freezeEnemyId[i] !== e.id[i] || e.hp[i] <= 0) {
          this.freezeTimer[i] = 0;
        } else {
          const nextFt = ft - dt;
          this.freezeTimer[i] = nextFt > 0 ? nextFt : 0;
          frozenNow = nextFt > 0;
        }
      }

      const t = this.chillTimer[i];
      if (t <= 0 && !frozenNow) continue;

      if (t > 0 && this.chillEnemyId[i] !== e.id[i]) {
        this.chillTimer[i] = 0;
        this.chillSlow[i] = 0;
        if (!frozenNow) continue;
      }

      if (e.hp[i] <= 0) {
        this.spawnIceShatter(e.x[i], e.y[i], ctx.particles, amp);
        this.chillTimer[i] = 0;
        this.freezeTimer[i] = 0;
        continue;
      }

      let nextT = 0;
      if (t > 0) {
        nextT = t - dt;
        this.chillTimer[i] = nextT > 0 ? nextT : 0;
      }

      if (frozenNow) {
        const freezeDamp = Math.exp(-16 * dt);
        e.vx[i] *= freezeDamp;
        e.vy[i] *= freezeDamp;
      } else {
        const slow = this.chillSlow[i] * (e.kind[i] === ENEMY_CORE ? 0.35 : 1.0);
        const damp = Math.max(0.25, 1 - slow * Math.min(1, dt * 8));
        e.vx[i] *= damp;
        e.vy[i] *= damp;
      }

      const dx = e.x[i] - p.x;
      const dy = e.y[i] - p.y;
      if (dx * dx + dy * dy < 980 * 980) {
        const alpha = frozenNow ? 1.0 : Math.min(1, nextT * 0.7);
        this.frostMarks.push(e.x[i], e.y[i], e.size[i] * (frozenNow ? 1.15 : 1.0), alpha, e.angle[i]);
      }
    }
  }

  private spawnIceShatter(x: number, y: number, particles: ParticlePool, amp: number): void {
    const count = Math.min(8, Math.max(3, Math.round(5 * amp)));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TWO_PI + Math.random() * 0.35;
      const spd = 130 + Math.random() * 190;
      particles.spawn(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        a,
        (Math.random() - 0.5) * 16,
        4.4,
        0.3 + Math.random() * 0.16,
        0.45,
        0.94,
        1.0,
        0.96,
        PARTICLE_SHARD,
      );
    }
  }

  private updatePlasmaWake(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const wake = this.plasmaWake;
    for (let i = wake.count - 1; i >= 0; i--) {
      wake.life[i] -= dt;
      if (wake.life[i] <= 0) {
        wake.swapRemove(i);
        continue;
      }

      wake.spin[i] += 3.8 * dt;
      wake.tickTimer[i] -= dt;

      if (Math.random() < 0.14 * amp) {
        const a = Math.random() * TWO_PI;
        const r = wake.radius[i] * 0.55 * Math.random();
        ctx.particles.spawn(
          wake.x[i] + Math.cos(a) * r,
          wake.y[i] + Math.sin(a) * r,
          (Math.random() - 0.5) * 60,
          -40 - Math.random() * 70,
          a,
          0,
          3.2,
          0.26,
          1.0,
          wake.heat[i] > 0.5 ? 0.38 : 0.62,
          0.16,
          0.88,
          PARTICLE_SPARK,
        );
      }

      if (wake.tickTimer[i] <= 0) {
        wake.tickTimer[i] = 0.18;
        const fade = Math.min(1, (wake.life[i] / wake.maxLife[i]) * 1.4);
        const effRad = wake.radius[i] * (0.65 + 0.35 * fade);
        const wakeDmg = wake.damage[i];
        const e = ctx.enemies;
        const grid = ctx.grid;
        const radSq = effRad * effRad;
        const wx = wake.x[i];
        const wy = wake.y[i];
        const minCx = grid.cellX(wx - effRad);
        const maxCx = grid.cellX(wx + effRad);
        const minCy = grid.cellY(wy - effRad);
        const maxCy = grid.cellY(wy + effRad);
        for (let gy = minCy; gy <= maxCy; gy++) {
          const row = gy << GRID_SHIFT;
          for (let gx = minCx; gx <= maxCx; gx++) {
            let idx = grid.head[row | gx];
            while (idx !== -1) {
              if (e.hp[idx] > 0) {
                const dx = e.x[idx] - wx;
                const dy = e.y[idx] - wy;
                if (dx * dx + dy * dy <= radSq) {
                  const isCrit = Math.random() < ctx.critChance;
                  ctx.damageEnemy(idx, isCrit ? wakeDmg * ctx.critMult : wakeDmg, isCrit, 'plasmaWake');
                  this.applyBurn(idx, e.id[idx], 2.0, wakeDmg * 1.15);
                }
              }
              idx = grid.next[idx];
            }
          }
        }
      }
    }
  }

  private updateBurns(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const e = ctx.enemies;
    const eCount = e.count;
    for (let i = 0; i < eCount; i++) {
      const bt = this.burnTimer[i];
      if (bt <= 0) continue;
      if (this.burnEnemyId[i] !== e.id[i] || e.hp[i] <= 0) {
        this.burnTimer[i] = 0;
        continue;
      }
      const nextBt = bt - dt;
      this.burnTimer[i] = nextBt > 0 ? nextBt : 0;
      this.burnTick[i] -= dt;
      if (this.burnTick[i] <= 0) {
        this.burnTick[i] = 0.25;
        const tickDmg = this.burnDps[i] * 0.25;
        const isCrit = Math.random() < ctx.critChance;
        ctx.damageEnemy(i, isCrit ? tickDmg * ctx.critMult : tickDmg, isCrit, 'plasmaWake');
        if (ctx.particles.count < 14500 && Math.random() < 0.35 * amp) {
          ctx.particles.spawn(
            e.x[i],
            e.y[i],
            (Math.random() - 0.5) * 45,
            -55 - Math.random() * 55,
            0,
            0,
            3.2,
            0.22,
            1.0,
            0.48,
            0.14,
            0.88,
            PARTICLE_SPARK,
          );
        }
      }
    }
  }

  private updateWingmanDrones(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const drones = this.wingmanDrones;
    const lv = ctx.build.wingmanDrones;
    const extraDrones = Math.max(0, Math.floor(ctx.extraDroneCount ?? 0));
    const skillDrones = lv > 0 ? Math.min(5, 1 + lv) : 0;
    const desiredCount = Math.min(MAX_WINGMAN_DRONES, skillDrones + extraDrones);
    drones.count = desiredCount;
    if (desiredCount <= 0) return;

    const effLv = Math.max(1, lv);
    const p = ctx.player;
    this.droneOrbitBase += (1.75 + effLv * 0.2) * dt;
    const orbitRad = 66 + desiredCount * 5;
    const fireInterval = Math.max(0.2, 0.48 - effLv * 0.055) / (ctx.overdriveActive ? 1.4 : 1.0);
    const droneMult = ctx.droneDamageMult ?? 1.0;
    const beamRangeMult = (ctx.synergyBeamTier ?? 0) >= 1 ? 1.18 : 1.0;
    const dmg = (26 + effLv * 12) * ctx.damageMult * droneMult;
    const maxPierce = effLv >= 3 ? 3 : 2;
    const maxBeamRange = Math.min(540, 460 * beamRangeMult);

    for (let i = 0; i < desiredCount; i++) {
      const ang = this.droneOrbitBase + (i / desiredCount) * TWO_PI;
      drones.orbitAngle[i] = ang;
      const targetX = p.x + Math.cos(ang) * orbitRad;
      const targetY = p.y + Math.sin(ang) * orbitRad;
      if (drones.x[i] === 0 && drones.y[i] === 0) {
        drones.x[i] = targetX;
        drones.y[i] = targetY;
      } else {
        const lerp = 1 - Math.exp(-14 * dt);
        drones.x[i] += (targetX - drones.x[i]) * lerp;
        drones.y[i] += (targetY - drones.y[i]) * lerp;
      }

      if (drones.muzzleFlash[i] > 0) {
        drones.muzzleFlash[i] = Math.max(0, drones.muzzleFlash[i] - dt * 6);
      }

      drones.fireTimer[i] -= dt;
      if (drones.fireTimer[i] <= 0) {
        const maxPlayerDist = ctx.visibleTargetRange ?? 640;
        const tIdx = this.findNearestEnemyNearPlayer(
          drones.x[i],
          drones.y[i],
          Math.max(maxBeamRange, Math.min(620, maxPlayerDist * 0.78)),
          p.x,
          p.y,
          maxPlayerDist,
          ctx.enemies,
          ctx.grid,
        );
        if (tIdx >= 0) {
          const ox = drones.x[i];
          const oy = drones.y[i];
          const tx = ctx.enemies.x[tIdx];
          const ty = ctx.enemies.y[tIdx];
          const aim = Math.atan2(ty - oy, tx - ox);
          const cosA = Math.cos(aim);
          const sinA = Math.sin(aim);
          drones.aimAngle[i] = aim;
          drones.fireTimer[i] = fireInterval;
          drones.muzzleFlash[i] = 1.0;

          // Piercing wingman beam hits primary target + up to (maxPierce - 1) enemies lined behind it!
          const e = ctx.enemies;
          const grid = ctx.grid;
          let hits = 0;
          let farX = tx;
          let farY = ty;
          let farProj = Math.hypot(tx - ox, ty - oy);

          const isCritPrimary = Math.random() < ctx.critChance;
          ctx.damageEnemy(tIdx, isCritPrimary ? dmg * ctx.critMult : dmg, isCritPrimary, 'wingmanDrone');
          this.beamHitIds[hits++] = e.id[tIdx];
          if (isCritPrimary) {
            this.starbursts.spawn(tx, ty, 38 * amp, aim, 0.2, 0.36, 0.98, 0.88);
          }

          if (maxPierce > 1) {
            const pierceLen = Math.min(maxBeamRange, farProj + 210);
            const steps = Math.max(2, Math.ceil(pierceLen / (GRID_CELL_SIZE * 0.85)));
            let prevCell = -1;
            for (let s = 1; s <= steps && hits < maxPierce; s++) {
              const d = (s / steps) * pierceLen;
              const sx = ox + cosA * d;
              const sy = oy + sinA * d;
              const cx = grid.cellX(sx);
              const cy = grid.cellY(sy);
              const cellKey = (cy << GRID_SHIFT) | cx;
              if (cellKey === prevCell) continue;
              prevCell = cellKey;
              const minCx = cx > 0 ? cx - 1 : 0;
              const maxCx = cx < GRID_MASK ? cx + 1 : GRID_MASK;
              const minCy = cy > 0 ? cy - 1 : 0;
              const maxCy = cy < GRID_MASK ? cy + 1 : GRID_MASK;
              for (let gy = minCy; gy <= maxCy && hits < maxPierce; gy++) {
                const row = gy << GRID_SHIFT;
                for (let gx = minCx; gx <= maxCx && hits < maxPierce; gx++) {
                  let idx = grid.head[row | gx];
                  while (idx !== -1 && hits < maxPierce) {
                    if (e.hp[idx] > 0) {
                      const eid = e.id[idx];
                      let dup = false;
                      for (let h = 0; h < hits; h++) {
                        if (this.beamHitIds[h] === eid) {
                          dup = true;
                          break;
                        }
                      }
                      if (!dup) {
                        const ex = e.x[idx] - ox;
                        const ey = e.y[idx] - oy;
                        const proj = ex * cosA + ey * sinA;
                        if (proj >= 10 && proj <= pierceLen + e.size[idx] * 0.5) {
                          const perp = Math.abs(-ex * sinA + ey * cosA);
                          if (perp <= 16 + e.size[idx] * 0.5) {
                            this.beamHitIds[hits++] = eid;
                            const isCrit = Math.random() < ctx.critChance;
                            ctx.damageEnemy(idx, isCrit ? dmg * ctx.critMult : dmg, isCrit, 'wingmanDrone');
                            if (proj > farProj) {
                              farProj = proj;
                              farX = e.x[idx];
                              farY = e.y[idx];
                            }
                          }
                        }
                      }
                    }
                    idx = grid.next[idx];
                  }
                }
              }
            }
          }

          this.droneBeams.spawn(ox, oy, farX, farY, (5.2 + effLv * 0.6) * amp, 0.14);
          if (!ctx.isDemo) ctx.audio?.playDroneChirp(ox);

          ctx.particles.spawn(
            farX,
            farY,
            Math.cos(aim + Math.PI) * 140 + (Math.random() - 0.5) * 90,
            Math.sin(aim + Math.PI) * 140 + (Math.random() - 0.5) * 90,
            aim,
            0,
            3.5,
            0.18,
            0.38,
            0.98,
            0.88,
            0.95,
            PARTICLE_SPARK,
          );
        } else {
          drones.aimAngle[i] = p.angle;
          drones.fireTimer[i] = 0.08;
        }
      }
    }

    // Fusion 5 (`fusionStarRingArray`): continuous laser tangents connecting drones & blades + 260px outward light spears!
    if (ctx.build.fusionStarRingArray > 0 && ctx.blades && ctx.blades.count > 0) {
      this.starRingTickTimer -= dt;
      const doDamage = this.starRingTickTimer <= 0;
      if (doDamage) this.starRingTickTimer = 0.1;

      const bCount = ctx.blades.count;
      const fusionDmg = ctx.relicFusionDmgMult ?? 1.0;
      const webDmg = (34 + lv * 14 + ctx.build.blades * 8) * ctx.damageMult * fusionDmg;
      for (let d = 0; d < desiredCount; d++) {
        const dx0 = drones.x[d];
        const dy0 = drones.y[d];
        const bIdx1 = d % bCount;
        const bIdx2 = (d + Math.max(1, Math.floor(bCount / 2))) % bCount;
        const targets = bCount > 1 ? 2 : 1;
        for (let t = 0; t < targets; t++) {
          const bi = t === 0 ? bIdx1 : bIdx2;
          const bx = ctx.blades.x[bi];
          const by = ctx.blades.y[bi];
          const segDx = bx - dx0;
          const segDy = by - dy0;
          const segLen = Math.hypot(segDx, segDy);
          if (segLen < 8) continue;
          if (doDamage) {
            const nx = segDx / segLen;
            const ny = segDy / segLen;
            this.mirrorBeams.spawn(dx0, dy0, bx, by, 8.2, 0.13, 1.0, 0.78, 0.34);
            this.damageAlongRay(
              dx0,
              dy0,
              nx,
              ny,
              segLen,
              13,
              webDmg,
              'fusionStarRingArray',
              1.0,
              0.78,
              0.34,
              ctx,
              amp,
            );
            // 260px outward light-spear tangent ray from each drone-blade link!
            if (t === 0) {
              const outLen = 260;
              this.mirrorBeams.spawn(bx, by, bx + nx * outLen, by + ny * outLen, 9.0, 0.14, 0.38, 0.96, 1.0);
              this.damageAlongRay(
                bx,
                by,
                nx,
                ny,
                outLen,
                14,
                webDmg * 0.9,
                'fusionStarRingArray',
                0.38,
                0.96,
                1.0,
                ctx,
                amp,
              );
            }
          }
        }
      }
    }
  }

  private updateCrescents(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const cr = this.crescents;
    const e = ctx.enemies;
    const grid = ctx.grid;

    for (let i = cr.count - 1; i >= 0; i--) {
      cr.life[i] -= dt;
      if (cr.life[i] <= 0) {
        cr.swapRemove(i);
        continue;
      }

      cr.x[i] += cr.vx[i] * dt;
      cr.y[i] += cr.vy[i] * dt;
      cr.radius[i] += 48 * dt;
      cr.tickTimer[i] -= dt;

      // Fusion 4 / Solar Flare / Aurora Cascade / Solar Reaper: leave persistent burning molten wake bands!
      const cMode = cr.isSolar[i];
      if (cMode >= 1 && cMode <= 4) {
        cr.wakeTimer[i] -= dt;
        if (cr.wakeTimer[i] <= 0) {
          cr.wakeTimer[i] = 0.075;
          const wakeLv = Math.max(1, ctx.build.plasmaWake);
          const fusionMult = cMode === 1 || cMode === 2 || cMode === 4 ? (ctx.relicFusionDmgMult ?? 1.0) : 1.0;
          const wakeDmg = (26 + wakeLv * 12) * ctx.damageMult * fusionMult;
          this.plasmaWake.spawn(cr.x[i], cr.y[i], 52 + wakeLv * 7, 2.8, wakeDmg, 1);
        }
      }

      if (cr.tickTimer[i] > 0) continue;
      cr.tickTimer[i] = 0.065;

      const cx0 = cr.x[i];
      const cy0 = cr.y[i];
      const rad = cr.radius[i];
      const radSq = rad * rad;
      const cosA = Math.cos(cr.angle[i]);
      const sinA = Math.sin(cr.angle[i]);
      const minCos = Math.cos(cr.arcWidth[i] * 0.58);

      const minCx = grid.cellX(cx0 - rad);
      const maxCx = grid.cellX(cx0 + rad);
      const minCy = grid.cellY(cy0 - rad);
      const maxCy = grid.cellY(cy0 + rad);

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - cx0;
              const dy = e.y[idx] - cy0;
              const dSq = dx * dx + dy * dy;
              if (dSq <= radSq) {
                const d = Math.sqrt(dSq) || 1;
                const dot = (dx * cosA + dy * sinA) / d;
                if (dot >= minCos || d < rad * 0.35) {
                  const isCrit = Math.random() < ctx.critChance;
                  const dmg = isCrit ? cr.damage[i] * ctx.critMult : cr.damage[i];
                  const cSrc: VfxDamageSource =
                    cMode === 1
                      ? 'fusionSolarBladeTide'
                      : cMode === 2
                        ? 'fusionAuroraCascade'
                        : cMode === 3
                          ? 'solarFlare'
                          : cMode === 4
                            ? 'fusionSolarReaper'
                            : cMode === 5
                              ? 'auroraRibbon'
                              : cMode === 6
                                ? 'voidScythe'
                                : cMode === 7
                                  ? 'tacticalPulse'
                                  : cMode === 8
                                    ? 'hullOverdrive'
                                    : 'supernovaSlash';
                  ctx.damageEnemy(idx, dmg, isCrit, cSrc);
                  const kb = e.kind[idx] === ENEMY_CORE ? 40 : 210;
                  e.vx[idx] += cosA * kb;
                  e.vy[idx] += sinA * kb;

                  if (isCrit) {
                    this.starbursts.spawn(
                      e.x[idx],
                      e.y[idx],
                      44 * amp,
                      cr.angle[i],
                      0.22,
                      cr.r[i],
                      cr.g[i],
                      cr.b[i],
                    );
                  }
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }
    }
  }

  // ==================== 4 New Base Skill Update Loops ====================

  private updateBoomerangs(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const bm = this.boomerangs;
    const p = ctx.player;
    const hasKaleido = ctx.build.fusionKaleidoBlades > 0;
    const turrets = this.mirrorTurrets;

    for (let i = bm.count - 1; i >= 0; i--) {
      bm.age[i] += dt;
      if (bm.age[i] >= bm.maxAge[i]) {
        bm.swapRemove(i);
        continue;
      }

      bm.spin[i] += 18.5 * dt;
      if (bm.refractCd[i] > 0) bm.refractCd[i] -= dt;

      const outDur = bm.outDuration[i];
      if (bm.age[i] < outDur) {
        // Outward curved arc
        const perpAccel = bm.curveDir[i] * 380 * dt;
        const speed = Math.hypot(bm.vx[i], bm.vy[i]) || 1;
        const nx = bm.vx[i] / speed;
        const ny = bm.vy[i] / speed;
        bm.vx[i] += -ny * perpAccel;
        bm.vy[i] += nx * perpAccel;
        const drag = Math.exp(-1.55 * dt);
        bm.vx[i] *= drag;
        bm.vy[i] *= drag;
      } else {
        // Smooth high-speed return sweep back toward player
        const dx = p.x - bm.x[i];
        const dy = p.y - bm.y[i];
        const dist = Math.hypot(dx, dy);
        if (dist < 32 && bm.age[i] > outDur + 0.16) {
          bm.swapRemove(i);
          continue;
        }
        const inv = dist > 1 ? 1 / dist : 0;
        const retSpeed = 760;
        bm.vx[i] += (dx * inv * retSpeed - bm.vx[i]) * Math.min(1, dt * 8.5);
        bm.vy[i] += (dy * inv * retSpeed - bm.vy[i]) * Math.min(1, dt * 8.5);
      }

      bm.x[i] += bm.vx[i] * dt;
      bm.y[i] += bm.vy[i] * dt;

      bm.trailTimer[i] -= dt;
      if (bm.trailTimer[i] <= 0) {
        bm.trailTimer[i] = 0.018;
        bm.pushTrailPoint(i, bm.x[i], bm.y[i]);
      }

      // Trailing emerald-mint prism sparks
      if (Math.random() < 0.45 * amp) {
        const blP = ELEMENTAL_PALETTES.blade.primary;
        ctx.particles.spawn(
          bm.x[i],
          bm.y[i],
          -bm.vx[i] * 0.22 + (Math.random() - 0.5) * 90,
          -bm.vy[i] * 0.22 + (Math.random() - 0.5) * 90,
          bm.spin[i],
          8,
          3.8,
          0.18,
          blP[0],
          blP[1],
          blP[2],
          0.92,
          PARTICLE_SPARK,
        );
      }

      // Fusion 7 (`fusionKaleidoBlades`): passing within 150px of a Mirror Turret refracts 3 piercing beams!
      if (hasKaleido && bm.refractCd[i] <= 0 && turrets.count > 0) {
        for (let t = 0; t < turrets.count; t++) {
          const dx = bm.x[i] - turrets.x[t];
          const dy = bm.y[i] - turrets.y[t];
          if (dx * dx + dy * dy <= 150 * 150) {
            bm.refractCd[i] = 0.24;
            const baseA = Math.atan2(bm.vy[i], bm.vx[i]);
            const beamLen = 560;
            const beamDmg = bm.damage[i] * 1.35;
            const blP = ELEMENTAL_PALETTES.blade.primary;
            const blS = ELEMENTAL_PALETTES.blade.secondary;
            for (let b = -1; b <= 1; b++) {
              const a = baseA + b * 0.36;
              const ca = Math.cos(a);
              const sa = Math.sin(a);
              const bCol = b === 0 ? blP : blS;
              this.mirrorBeams.spawn(
                turrets.x[t],
                turrets.y[t],
                turrets.x[t] + ca * beamLen,
                turrets.y[t] + sa * beamLen,
                14,
                0.22,
                bCol[0],
                bCol[1],
                bCol[2],
              );
              this.damageAlongRay(
                turrets.x[t],
                turrets.y[t],
                ca,
                sa,
                beamLen,
                16,
                beamDmg,
                'fusionKaleidoBlades',
                bCol[0],
                bCol[1],
                bCol[2],
                ctx,
                amp,
              );
            }
            this.starbursts.spawn(turrets.x[t], turrets.y[t], 84 * amp, baseA, 0.28, blP[0], blP[1], blP[2]);
            if (!ctx.isDemo) ctx.audio?.playMirrorRefract(turrets.x[t]);
            break;
          }
        }
      }

      bm.tickTimer[i] -= dt;
      const bKind = bm.boomKind[i]; // 0=prismBoomerang, 1=voidScythe, 2=fusionSolarReaper

      // Fusion 15 (`fusionSolarReaper`): trail scorching solar explosions & plasma wake along scythe path!
      if (bKind === 2) {
        bm.flameTimer[i] -= dt;
        if (bm.flameTimer[i] <= 0) {
          bm.flameTimer[i] = 0.16;
          const solS = ELEMENTAL_PALETTES.solar.secondary;
          this.plasmaWake.spawn(bm.x[i], bm.y[i], 56, 2.2, bm.damage[i] * 0.5, 1);
          ctx.shockwaves.spawn(bm.x[i], bm.y[i], 10, 82, 9, 0.22, solS[0], solS[1], solS[2], 0.88);
          this.damageInRadius(bm.x[i], bm.y[i], 82, bm.damage[i] * 0.65, true, 'fusionSolarReaper', -1, ctx);
        }
      }

      if (bm.tickTimer[i] <= 0) {
        bm.tickTimer[i] = 0.055;
        const returnMult = bm.age[i] >= outDur ? 1.35 : 1.0;
        if (bKind >= 1) {
          // Void Scythe / Fusion 15 Solar Reaper: bonus execute damage to low-HP enemies!
          const e = ctx.enemies;
          const grid = ctx.grid;
          const bx = bm.x[i];
          const by = bm.y[i];
          const rad = bm.radius[i];
          const radSq = rad * rad;
          const minCx = grid.cellX(bx - rad);
          const maxCx = grid.cellX(bx + rad);
          const minCy = grid.cellY(by - rad);
          const maxCy = grid.cellY(by + rad);
          const execThreshold = bKind === 2 ? 0.4 : 0.35;
          const execMult = 1 + bm.executeBonus[i];
          const bladeTier = ctx.synergyBladeTier ?? 0;
          const critBonus = bladeTier >= 2 ? 0.18 : 0;
          let hitAny = false;
          for (let gy = minCy; gy <= maxCy; gy++) {
            const row = gy << GRID_SHIFT;
            for (let gx = minCx; gx <= maxCx; gx++) {
              let idx = grid.head[row | gx];
              while (idx !== -1) {
                if (e.hp[idx] > 0) {
                  const dx = e.x[idx] - bx;
                  const dy = e.y[idx] - by;
                  if (dx * dx + dy * dy <= radSq) {
                    hitAny = true;
                    const hpRatio = e.hp[idx] / Math.max(1, e.maxHp[idx]);
                    const isExec = hpRatio <= execThreshold;
                    const isCrit = Math.random() < Math.min(0.98, ctx.critChance + critBonus);
                    let dmg = bm.damage[i] * returnMult * (isExec ? execMult : 1.0);
                    if (isCrit) dmg *= ctx.critMult;
                    ctx.damageEnemy(idx, dmg, isCrit || isExec, bKind === 2 ? 'fusionSolarReaper' : 'voidScythe');
                    if (isExec && bKind === 2 && e.hp[idx] <= 0) {
                      // Solar Reaper refunds 20% voidScythe cooldown on execute kill!
                      this.voidScytheTimer = Math.max(0.12, this.voidScytheTimer * 0.8);
                    }
                  }
                }
                idx = grid.next[idx];
              }
            }
          }
          if (hitAny && bladeTier >= 2) {
            ctx.onOverdriveEnergyGain?.(1.2);
          }
        } else {
          this.damageInRadius(
            bm.x[i],
            bm.y[i],
            bm.radius[i],
            bm.damage[i] * returnMult,
            true,
            'prismBoomerang',
            -1,
            ctx,
          );
          if ((ctx.synergyBladeTier ?? 0) >= 2) {
            ctx.onOverdriveEnergyGain?.(0.8);
          }
        }
      }
    }
  }

  private updateMortars(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const shells = this.mortarShells;
    for (let i = shells.count - 1; i >= 0; i--) {
      shells.progress[i] += dt / shells.flightTime[i];
      const t = Math.min(1, shells.progress[i]);
      // Smooth ballistic arc (visual lift along -Y)
      const lx = shells.startX[i] + (shells.targetX[i] - shells.startX[i]) * t;
      const ly = shells.startY[i] + (shells.targetY[i] - shells.startY[i]) * t;
      const arcLift = Math.sin(t * Math.PI) * 115;
      shells.x[i] = lx;
      shells.y[i] = ly - arcLift;

      if (t >= 1) {
        const tx = shells.targetX[i];
        const ty = shells.targetY[i];
        const rad = shells.blastRadius[i];
        const dmg = shells.damage[i];
        const isChrono = shells.isChrono[i];

        // Dual starburst + dual shockwave impact detonation (exact AoE radius `rad`!)
        const solP = ELEMENTAL_PALETTES.solar.primary;
        const solS = ELEMENTAL_PALETTES.solar.secondary;
        const chP = ELEMENTAL_PALETTES.chrono.primary;
        const r = isChrono ? chP[0] : solP[0];
        const g = isChrono ? chP[1] : solP[1];
        const b = isChrono ? chP[2] : solP[2];
        ctx.shockwaves.spawn(tx, ty, 12, rad, 18, 0.38, r, g, b, 0.96);
        ctx.shockwaves.spawn(tx, ty, 8, rad * 0.66, 12, 0.28, isChrono ? 0.42 : solS[0], isChrono ? 0.62 : solS[1], isChrono ? 1.0 : solS[2], 0.95);
        this.starbursts.spawn(tx, ty, 120 * amp, Math.random() * Math.PI, 0.36, r, g, b);
        this.starbursts.spawn(tx, ty, 80 * amp, Math.random() * Math.PI, 0.26, isChrono ? 0.42 : solS[0], isChrono ? 0.62 : solS[1], isChrono ? 1.0 : solS[2]);

        const sparks = Math.min(20, Math.round(14 * amp));
        for (let k = 0; k < sparks; k++) {
          const a = (k / sparks) * TWO_PI + Math.random() * 0.3;
          const spd = 180 + Math.random() * 260;
          ctx.particles.spawn(
            tx,
            ty,
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            a,
            0,
            5.0,
            0.3 + Math.random() * 0.16,
            r,
            g,
            b,
            0.98,
            PARTICLE_SPARK,
          );
        }

        this.damageInRadius(tx, ty, rad, dmg, true, isChrono ? 'fusionChronoJudgement' : 'prismMortar', -1, ctx);
        this.checkBlastMegaNova(tx, ty, rad, dmg, ctx, amp);
        this.mortarZones.spawn(tx, ty, rad * 0.78, 2.5, dmg * 0.3, isChrono);
        this.emitRateLimitedRipple(
          tx,
          ty,
          rad,
          isChrono ? 0.92 : 0.74,
          isChrono ? 0.57 : 0.11,
          r,
          g,
          b,
          ctx,
          0.55,
        );
        if (!ctx.isDemo) {
          ctx.audio?.playMortarBoom(tx);
          ctx.onChroma?.(isChrono ? 0.0095 : 0.0065);
        }
        shells.swapRemove(i);
      }
    }

    const zones = this.mortarZones;
    for (let i = zones.count - 1; i >= 0; i--) {
      zones.life[i] -= dt;
      if (zones.life[i] <= 0) {
        zones.swapRemove(i);
        continue;
      }
      zones.tickTimer[i] -= dt;
      if (zones.tickTimer[i] <= 0) {
        zones.tickTimer[i] = 0.22;
        this.damageInRadius(
          zones.x[i],
          zones.y[i],
          zones.radius[i],
          zones.damage[i],
          true,
          zones.isChrono[i] ? 'fusionChronoJudgement' : 'prismMortar',
          -1,
          ctx,
        );
      }
    }
  }

  private updateMirrorTurrets(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const turrets = this.mirrorTurrets;
    const mirrorLv = ctx.build.mirrorTurret;
    const phaseLv = ctx.build.phaseTurret;
    const mirrorCount = mirrorLv <= 0 ? 0 : Math.min(4, 1 + Math.floor((mirrorLv + 1) / 2));
    const phaseCount = phaseLv <= 0 ? 0 : phaseLv >= 4 ? 3 : phaseLv >= 2 ? 2 : 1;
    const baseDesired = Math.min(MAX_MIRROR_TURRETS - MAX_MIRAGE_CLONES, mirrorCount + phaseCount);
    if (baseDesired <= 0 && this.mirageCount <= 0) {
      turrets.count = 0;
      return;
    }

    const p = ctx.player;
    this.turretOrbitBase += 0.75 * dt;
    const droneMult = ctx.droneDamageMult ?? 1.0;
    const beamRangeMult = (ctx.synergyBeamTier ?? 0) >= 1 ? 1.18 : 1.0;
    const mirrorCd = Math.max(0.28, 0.72 - mirrorLv * 0.08) / (ctx.overdriveActive ? 1.35 : 1.0);
    const phaseCd = Math.max(0.28, 0.66 - phaseLv * 0.075) / (ctx.overdriveActive ? 1.35 : 1.0);
    const mirrorDmg = (32 + mirrorLv * 14) * ctx.damageMult * droneMult;
    const phaseDmg = (34 + phaseLv * 15) * ctx.damageMult * droneMult;
    const extraArc = Math.max(0, Math.floor(ctx.arcChainBonus ?? 0));

    for (let i = 0; i < baseDesired; i++) {
      const isPhase = i >= mirrorCount;
      turrets.turretKind[i] = isPhase ? 1 : 0;
      const ringIndex = isPhase ? i - mirrorCount : i;
      const ringTotal = isPhase ? phaseCount : mirrorCount;
      const orbitR = isPhase ? 215 + phaseCount * 14 : 165 + mirrorCount * 16;
      const spinDir = isPhase ? -1.15 : 1.0;
      const targetA = this.turretOrbitBase * spinDir + (ringIndex / Math.max(1, ringTotal)) * TWO_PI;
      const desiredX = p.x + Math.cos(targetA) * orbitR;
      const desiredY = p.y + Math.sin(targetA) * orbitR;
      if (turrets.x[i] === 0 && turrets.y[i] === 0) {
        turrets.x[i] = desiredX;
        turrets.y[i] = desiredY;
      } else {
        const distSq = (desiredX - turrets.x[i]) ** 2 + (desiredY - turrets.y[i]) ** 2;
        const speed = distSq > 480 * 480 ? 8.0 : 2.6;
        const lerp = 1 - Math.exp(-speed * dt);
        turrets.x[i] += (desiredX - turrets.x[i]) * lerp;
        turrets.y[i] += (desiredY - turrets.y[i]) * lerp;
      }

      turrets.angle[i] += (isPhase ? -2.2 : 1.6) * dt;
      if (turrets.pulse[i] > 0) turrets.pulse[i] = Math.max(0, turrets.pulse[i] - dt * 3.5);

      turrets.fireTimer[i] -= dt;
      if (turrets.fireTimer[i] <= 0) {
        const maxPlayerDist = ctx.visibleTargetRange ?? 640;
        const range = Math.min(540, (isPhase ? 460 : 410) * beamRangeMult);
        const tIdx = this.findNearestEnemyNearPlayer(turrets.x[i], turrets.y[i], range, p.x, p.y, maxPlayerDist, ctx.enemies, ctx.grid);
        if (tIdx >= 0) {
          const tx = ctx.enemies.x[tIdx];
          const ty = ctx.enemies.y[tIdx];
          turrets.fireTimer[i] = isPhase ? phaseCd : mirrorCd;
          turrets.pulse[i] = 1.0;

          if (isPhase) {
            // Phase Turret (折光追踪塔): violet-cyan beam + refracting arc bounce (2 + floor(lv/2) + extraArc)!
            const isCrit = Math.random() < (ctx.critChance + (ctx.relicArcCrit ? 0.15 : 0));
            ctx.damageEnemy(tIdx, isCrit ? phaseDmg * ctx.critMult : phaseDmg, isCrit, 'phaseTurret');
            this.mirrorBeams.spawn(turrets.x[i], turrets.y[i], tx, ty, 8.8 * amp, 0.18, 0.66, 0.54, 1.0);
            const jumps = 2 + Math.floor(phaseLv / 2) + extraArc;
            this.triggerHullArcChain(tx, ty, tIdx, jumps, phaseDmg * 0.85, false, 'phaseTurret', ctx);
            if (!ctx.isDemo) ctx.audio?.playLightning(turrets.x[i]);
          } else {
            // Mirror Turret (光棱折镜): point shot + 1 refraction bounce to nearest neighbor within 260px!
            const sevenRayBonus = ctx.build.fusionSevenRaySever > 0 ? 0.45 : 0;
            const isCrit = Math.random() < ctx.critChance;
            ctx.damageEnemy(
              tIdx,
              isCrit ? mirrorDmg * (ctx.critMult + sevenRayBonus) : mirrorDmg,
              isCrit,
              'mirrorTurret',
            );
            const blP = ELEMENTAL_PALETTES.blade.primary;
            this.mirrorBeams.spawn(turrets.x[i], turrets.y[i], tx, ty, 7.8 * amp, 0.16, blP[0], blP[1], blP[2]);
            // Refract 1 bounce to another enemy within 260px
            this.chainVisitedIds[0] = ctx.enemies.id[tIdx];
            const bounceCap = (ctx.visibleTargetRange ?? 640) + 40;
            const bounceIdx = this.findNearestUnvisitedEnemy(
              tx,
              ty,
              260,
              260 * 260,
              p.x,
              p.y,
              bounceCap * bounceCap,
              ctx.enemies,
              ctx.grid,
              1,
            );
            if (bounceIdx >= 0) {
              const bx = ctx.enemies.x[bounceIdx];
              const by = ctx.enemies.y[bounceIdx];
              const isBounceCrit = Math.random() < ctx.critChance;
              const bounceDmg = mirrorDmg * 0.85;
              ctx.damageEnemy(
                bounceIdx,
                isBounceCrit ? bounceDmg * (ctx.critMult + sevenRayBonus) : bounceDmg,
                isBounceCrit,
                'mirrorTurret',
              );
              const blS = ELEMENTAL_PALETTES.blade.secondary;
              this.mirrorBeams.spawn(tx, ty, bx, by, 6.4 * amp, 0.15, blS[0], blS[1], blS[2]);
            }
            if (!ctx.isDemo) ctx.audio?.playMirrorRefract(turrets.x[i]);
          }
        } else {
          turrets.fireTimer[i] = 0.12;
        }
      }
    }

    // Update Mirage-N deployed stationary clone turrets & sync into mirrorTurrets render pool (zero-GC!)
    const mirageCd = ctx.overdriveActive ? 0.24 : 0.36;
    const mirageShotDmg = (22 + Math.max(1, ctx.build.pierce) * 5) * ctx.damageMult * droneMult;
    for (let m = this.mirageCount - 1; m >= 0; m--) {
      this.mirageLife[m] -= dt;
      if (this.mirageLife[m] <= 0) {
        const last = --this.mirageCount;
        if (m !== last) {
          this.mirageX[m] = this.mirageX[last];
          this.mirageY[m] = this.mirageY[last];
          this.mirageAngle[m] = this.mirageAngle[last];
          this.mirageLife[m] = this.mirageLife[last];
          this.mirageMaxLife[m] = this.mirageMaxLife[last];
          this.mirageFireTimer[m] = this.mirageFireTimer[last];
          this.miragePulse[m] = this.miragePulse[last];
          this.mirageIsOverdrive[m] = this.mirageIsOverdrive[last];
        }
        continue;
      }

      this.mirageAngle[m] += 2.8 * dt;
      if (this.miragePulse[m] > 0) this.miragePulse[m] = Math.max(0, this.miragePulse[m] - dt * 3.8);

      this.mirageFireTimer[m] -= dt;
      if (this.mirageFireTimer[m] <= 0) {
        const mx = this.mirageX[m];
        const my = this.mirageY[m];
        const maxPlayerDist = ctx.visibleTargetRange ?? 640;
        const tIdx = this.findNearestEnemyNearPlayer(mx, my, Math.max(500, maxPlayerDist * 0.78), p.x, p.y, maxPlayerDist, ctx.enemies, ctx.grid);
        if (tIdx >= 0) {
          const tx = ctx.enemies.x[tIdx];
          const ty = ctx.enemies.y[tIdx];
          const isOdClone = this.mirageIsOverdrive[m] !== 0;
          const isCrit = Math.random() < ctx.critChance;
          const dmg = mirageShotDmg * (isOdClone ? 1.25 : 1.0);
          this.mirageFireTimer[m] = mirageCd;
          this.miragePulse[m] = 1.0;
          ctx.damageEnemy(tIdx, isCrit ? dmg * ctx.critMult : dmg, isCrit, isOdClone ? 'hullOverdrive' : 'primary');
          const r = isOdClone ? 0.91 : 0.22;
          const g = isOdClone ? 0.48 : 0.91;
          const b = isOdClone ? 0.98 : 1.0;
          this.mirrorBeams.spawn(mx, my, tx, ty, (isOdClone ? 9.5 : 7.8) * amp, 0.16, r, g, b);
          if (isCrit) {
            this.starbursts.spawn(tx, ty, 44 * amp, Math.atan2(ty - my, tx - mx), 0.2, r, g, b);
          }
        } else {
          this.mirageFireTimer[m] = 0.1;
        }
      }
    }

    // Sync active Mirage clones into trailing slots of mirrorTurrets for automatic WebGL/Canvas2D rendering!
    let totalActive = baseDesired;
    for (let m = 0; m < this.mirageCount && totalActive < MAX_MIRROR_TURRETS; m++) {
      turrets.x[totalActive] = this.mirageX[m];
      turrets.y[totalActive] = this.mirageY[m];
      turrets.angle[totalActive] = this.mirageAngle[m];
      turrets.pulse[totalActive] = this.miragePulse[m];
      turrets.turretKind[totalActive] = 1; // violet prism crystal turret look
      totalActive++;
    }
    turrets.count = totalActive;

    // Mirage-N Cross-Lattice Optical Web connecting mirage clones (and player during overdrive!)
    if (this.mirageCount >= 2 || (ctx.overdriveActive && this.mirageCount >= 1)) {
      this.mirageLatticeTimer -= dt;
      if (this.mirageLatticeTimer <= 0) {
        this.mirageLatticeTimer = 0.15;
        const latticeDmg = mirageShotDmg * (ctx.overdriveActive ? 0.95 : 0.65);
        const latticeSrc: VfxDamageSource = ctx.overdriveActive ? 'hullOverdrive' : 'primary';
        for (let a = 0; a < this.mirageCount; a++) {
          const ax = this.mirageX[a];
          const ay = this.mirageY[a];
          // Connect clone-to-clone
          for (let b = a + 1; b < this.mirageCount; b++) {
            const bx = this.mirageX[b];
            const by = this.mirageY[b];
            const dx = bx - ax;
            const dy = by - ay;
            const dist = Math.hypot(dx, dy);
            if (dist > 18 && dist < 560) {
              this.mirrorBeams.spawn(ax, ay, bx, by, 7.6, 0.17, 0.91, 0.48, 0.98);
              this.damageAlongRay(ax, ay, dx / dist, dy / dist, dist, 13, latticeDmg, latticeSrc, 0.91, 0.48, 0.98, ctx, amp);
            }
          }
          // Connect player-to-overdrive-clone during `mirage_kaleidoscope`
          if (ctx.overdriveActive && this.mirageIsOverdrive[a] !== 0) {
            const dx = ax - p.x;
            const dy = ay - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 18 && dist < 540) {
              this.mirrorBeams.spawn(p.x, p.y, ax, ay, 7.0, 0.17, 0.22, 0.91, 1.0);
              this.damageAlongRay(p.x, p.y, dx / dist, dy / dist, dist, 12, latticeDmg, 'hullOverdrive', 0.22, 0.91, 1.0, ctx, amp);
            }
          }
        }
      }
    }

    // Refracted laser lattice linking adjacent mirror turrets (Emerald-Mint + Crystal Teal)!
    if (mirrorCount >= 2) {
      this.mirrorLinkTimer -= dt;
      if (this.mirrorLinkTimer <= 0) {
        this.mirrorLinkTimer = 0.12;
        const linkDmg = (22 + mirrorLv * 11) * ctx.damageMult * droneMult;
        const blS = ELEMENTAL_PALETTES.blade.secondary;
        for (let i = 0; i < mirrorCount; i++) {
          const j = (i + 1) % mirrorCount;
          if (mirrorCount === 2 && i === 1) break;
          const x1 = turrets.x[i];
          const y1 = turrets.y[i];
          const x2 = turrets.x[j];
          const y2 = turrets.y[j];
          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy);
          if (dist > 16 && dist < 460) {
            this.mirrorBeams.spawn(x1, y1, x2, y2, 6.2, 0.16, blS[0], blS[1], blS[2]);
            this.damageAlongRay(x1, y1, dx / dist, dy / dist, dist, 11, linkDmg, 'mirrorTurret', blS[0], blS[1], blS[2], ctx, amp);
          }
        }
      }
    }
  }

  private updateChronoNovasAndVuln(dt: number, ctx: VfxUpdateContext, _amp: number): void {
    const novas = this.chronoNovas;
    const e = ctx.enemies;
    const grid = ctx.grid;
    const eb = ctx.enemyBullets;

    for (let i = novas.count - 1; i >= 0; i--) {
      novas.life[i] -= dt;
      if (novas.life[i] <= 0) {
        novas.swapRemove(i);
        continue;
      }

      const progress = 1 - novas.life[i] / novas.maxLife[i];
      const eased = 1 - (1 - progress) * (1 - progress);
      novas.prevRadius[i] = novas.radius[i];
      novas.radius[i] = 24 + (novas.maxRadius[i] - 24) * eased;
      novas.rot[i] -= 0.7 * dt;

      const nx = novas.x[i];
      const ny = novas.y[i];
      const rOuter = novas.radius[i] + 18;
      const rOuterSq = rOuter * rOuter;
      const rInner = Math.max(0, novas.prevRadius[i] - 18);
      const rInnerSq = rInner * rInner;

      // Time-dilate enemy projectiles inside the active Chrono field!
      if (eb && eb.count > 0) {
        const slowFactor = Math.exp(-3.6 * dt);
        for (let b = 0; b < eb.count; b++) {
          const bdx = eb.x[b] - nx;
          const bdy = eb.y[b] - ny;
          if (bdx * bdx + bdy * bdy <= rOuterSq) {
            const spdSq = eb.vx[b] * eb.vx[b] + eb.vy[b] * eb.vy[b];
            if (spdSq > 95 * 95) {
              eb.vx[b] *= slowFactor;
              eb.vy[b] *= slowFactor;
            }
          }
        }
      }

      const minCx = grid.cellX(nx - rOuter);
      const maxCx = grid.cellX(nx + rOuter);
      const minCy = grid.cellY(ny - rOuter);
      const maxCy = grid.cellY(ny + rOuter);
      const dmg = novas.damage[i];
      const vuln = novas.vulnBonus[i];

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - nx;
              const dy = e.y[idx] - ny;
              const dSq = dx * dx + dy * dy;
              if (dSq >= rInnerSq && dSq <= rOuterSq) {
                const eid = e.id[idx];
                // Apply heavy slow + vulnerability mark
                this.chillEnemyId[idx] = eid;
                if (this.chillTimer[idx] < 4.0) this.chillTimer[idx] = 4.0;
                if (this.chillSlow[idx] < 0.65) this.chillSlow[idx] = 0.65;

                this.vulnEnemyId[idx] = eid;
                if (this.vulnTimer[idx] < 4.8) this.vulnTimer[idx] = 4.8;
                if (this.vulnBonus[idx] < vuln) this.vulnBonus[idx] = vuln;

                const isCrit = Math.random() < ctx.critChance;
                ctx.damageEnemy(idx, isCrit ? dmg * ctx.critMult : dmg, isCrit, 'chronoNova');
              }
            }
            idx = grid.next[idx];
          }
        }
      }
    }

    // Decay vulnerability timers
    const eCount = e.count;
    for (let i = 0; i < eCount; i++) {
      const vt = this.vulnTimer[i];
      if (vt <= 0) continue;
      if (this.vulnEnemyId[i] !== e.id[i]) {
        this.vulnTimer[i] = 0;
        this.vulnBonus[i] = 0;
        continue;
      }
      const nextT = vt - dt;
      this.vulnTimer[i] = nextT > 0 ? nextT : 0;
    }
  }

  private updateLightningPools(dt: number): void {
    const segs = this.lightningSegments;
    for (let i = segs.count - 1; i >= 0; i--) {
      segs.life[i] -= dt;
      if (segs.life[i] <= 0) segs.swapRemove(i);
    }

    const nodes = this.lightningNodes;
    for (let i = nodes.count - 1; i >= 0; i--) {
      nodes.life[i] -= dt;
      if (nodes.life[i] <= 0) nodes.swapRemove(i);
    }
  }

  private updateDroneBeams(dt: number): void {
    const beams = this.droneBeams;
    for (let i = beams.count - 1; i >= 0; i--) {
      beams.life[i] -= dt;
      if (beams.life[i] <= 0) beams.swapRemove(i);
    }
  }

  private updateMirrorBeams(dt: number): void {
    const beams = this.mirrorBeams;
    for (let i = beams.count - 1; i >= 0; i--) {
      beams.life[i] -= dt;
      if (beams.life[i] <= 0) beams.swapRemove(i);
    }
  }

  private updateStarbursts(dt: number): void {
    const sb = this.starbursts;
    for (let i = sb.count - 1; i >= 0; i--) {
      sb.life[i] -= dt;
      if (sb.life[i] <= 0) {
        sb.swapRemove(i);
        continue;
      }
      const prog = 1 - sb.life[i] / sb.maxLife[i];
      const expand = prog < 0.35 ? 0.35 + (prog / 0.35) * 0.65 : 1.0 - ((prog - 0.35) / 0.65) * 0.25;
      sb.scale[i] = sb.maxScale[i] * expand;
      sb.rot[i] += 1.4 * dt;
    }
  }

  private updateContagionLinks(dt: number): void {
    const links = this.contagionLinks;
    for (let i = links.count - 1; i >= 0; i--) {
      links.life[i] -= dt;
      if (links.life[i] <= 0) links.swapRemove(i);
    }
  }

  private updatePhotonWaves(dt: number): void {
    const pw = this.photonWaves;
    for (let i = pw.count - 1; i >= 0; i--) {
      pw.life[i] -= dt;
      if (pw.life[i] <= 0) {
        pw.swapRemove(i);
        continue;
      }
      const prog = 1 - pw.life[i] / pw.maxLife[i];
      const eased = 1 - Math.pow(1 - prog, 2.4);
      pw.radius[i] = 16 + (pw.maxRadius[i] - 16) * eased;
    }
  }

  private updatePrismMeteors(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const ms = this.prismMeteors;
    for (let i = ms.count - 1; i >= 0; i--) {
      ms.progress[i] += dt / ms.duration[i];
      if (ms.progress[i] < 1) continue;

      const x = ms.x[i];
      const y = ms.y[i];
      const rad = ms.radius[i];
      const dmg = ms.damage[i];
      const isStorm = ms.isStorm[i] !== 0;
      // Elemental Signature: Meteor Storm = Electric Cobalt #5298ff + Arc Silver-White #d8ecff;
      // Prism Meteor = Molten Amber-Gold #ffaa33 + Crimson Flame #ff4d2e (exact AoE radius `rad`!)
      const ltP = ELEMENTAL_PALETTES.lightning.primary;
      const ltS = ELEMENTAL_PALETTES.lightning.secondary;
      const solP = ELEMENTAL_PALETTES.solar.primary;
      const solS = ELEMENTAL_PALETTES.solar.secondary;
      const r = isStorm ? ltP[0] : solP[0];
      const g = isStorm ? ltP[1] : solP[1];
      const b = isStorm ? ltP[2] : solP[2];
      const secR = isStorm ? ltS[0] : solS[0];
      const secG = isStorm ? ltS[1] : solS[1];
      const secB = isStorm ? ltS[2] : solS[2];

      // Multi-ring elemental diffraction flare + 8-ray starburst matching exact real AoE radius `rad`!
      ctx.shockwaves.spawn(x, y, 12, rad, 18, 0.4, r, g, b, 0.98);
      ctx.shockwaves.spawn(x, y, 8, rad * 0.7, 12, 0.3, secR, secG, secB, 0.96);
      ctx.shockwaves.spawn(x, y, 6, rad * 0.42, 8, 0.22, isStorm ? 0.52 : 1.0, isStorm ? 0.38 : 0.46, isStorm ? 1.0 : 0.14, 0.92);
      this.starbursts.spawn(x, y, 138 * amp, Math.random() * Math.PI, 0.38, r, g, b);
      this.starbursts.spawn(x, y, 92 * amp, Math.random() * Math.PI + 0.4, 0.28, secR, secG, secB);
      this.damageInRadius(x, y, rad, dmg, true, isStorm ? 'fusionMeteorStorm' : 'prismMeteor', -1, ctx);
      this.checkBlastMegaNova(x, y, rad, dmg, ctx, amp);

      const sparks = Math.min(18, Math.round(12 * amp));
      for (let k = 0; k < sparks; k++) {
        const a = (k / sparks) * TWO_PI + Math.random() * 0.25;
        const spd = 190 + Math.random() * 250;
        const alt = (k & 1) === 1;
        ctx.particles.spawn(
          x,
          y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          a,
          0,
          4.8,
          0.28 + Math.random() * 0.14,
          alt ? secR : r,
          alt ? secG : g,
          alt ? secB : b,
          0.98,
          PARTICLE_SPARK,
        );
      }

      if (isStorm) {
        const boltLv = Math.max(2, ctx.build.chainLightning);
        this.triggerChainLightning(x, y, -1, boltLv, ctx, amp, false);
        this.emitRateLimitedRipple(x, y, rad, 0.96, 0.63, ltP[0], ltP[1], ltP[2], ctx, 0.38);
      } else {
        this.emitRateLimitedRipple(x, y, rad, 0.74, 0.11, solP[0], solP[1], solP[2], ctx, 0.5);
      }

      if (!ctx.isDemo) {
        ctx.audio?.playMortarBoom(x);
        ctx.onChroma?.(isStorm ? 0.0085 : 0.005);
      }
      ms.swapRemove(i);
    }
  }

  private updateResonanceRings(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const rr = this.resonanceRings;
    const e = ctx.enemies;
    const grid = ctx.grid;
    const eb = ctx.enemyBullets;

    for (let i = rr.count - 1; i >= 0; i--) {
      rr.life[i] -= dt;
      if (rr.life[i] <= 0) {
        rr.swapRemove(i);
        continue;
      }

      const prog = 1 - rr.life[i] / rr.maxLife[i];
      const eased = 1 - (1 - prog) * (1 - prog);
      rr.prevRadius[i] = rr.radius[i];
      rr.radius[i] = 20 + (rr.maxRadius[i] - 20) * eased;

      const nx = rr.x[i];
      const ny = rr.y[i];
      const rOuter = rr.radius[i] + 20;
      const rOuterSq = rOuter * rOuter;
      const rInner = Math.max(0, rr.prevRadius[i] - 20);
      const rInnerSq = rInner * rInner;
      const isTide = rr.isHarmonicTide[i] !== 0;
      const ringKind = rr.ringKind[i]; // 0=resonanceRing, 1=aegisPulse, 2=fusionAegisCitadel
      const isAegis = ringKind >= 1;

      // Vaporize enemy projectiles inside the harmonic / Aegis wavefront sweep!
      let clearedThisTick = 0;
      if (eb && eb.count > 0) {
        for (let b = eb.count - 1; b >= 0; b--) {
          if (eb.reflected[b] !== 0) continue;
          if (!isAegis && eb.kind[b] === 2) continue; // normal resonance keeps boss lances; Aegis Pulse clears all
          const bdx = eb.x[b] - nx;
          const bdy = eb.y[b] - ny;
          const dSq = bdx * bdx + bdy * bdy;
          if (dSq >= rInnerSq && dSq <= rOuterSq) {
            ctx.particles.spawn(
              eb.x[b],
              eb.y[b],
              0,
              0,
              0,
              0,
              5.5,
              0.2,
              isAegis ? 0.22 : 0.35,
              0.98,
              isAegis ? 0.76 : 1.0,
              0.95,
              PARTICLE_GLOW,
            );
            eb.swapRemove(b);
            clearedThisTick++;
          }
        }
      }

      if (isAegis && clearedThisTick > 0) {
        rr.bulletsCleared[i] += clearedThisTick;
        // +3 temp shield per enemy bullet cleared!
        ctx.onAegisShieldGain?.(clearedThisTick * 3);
        // Fusion 16 (`fusionAegisCitadel`): clearing bullets triggers synchronized turret counter-laser salvo!
        if (ringKind === 2) {
          this.fireAegisCitadelCounterVolley(ctx, amp);
        }
      }

      const minCx = grid.cellX(nx - rOuter);
      const maxCx = grid.cellX(nx + rOuter);
      const minCy = grid.cellY(ny - rOuter);
      const maxCy = grid.cellY(ny + rOuter);
      const dmg = rr.damage[i];
      const vuln = rr.vulnBonus[i];

      for (let gy = minCy; gy <= maxCy; gy++) {
        const row = gy << GRID_SHIFT;
        for (let gx = minCx; gx <= maxCx; gx++) {
          let idx = grid.head[row | gx];
          while (idx !== -1) {
            if (e.hp[idx] > 0) {
              const dx = e.x[idx] - nx;
              const dy = e.y[idx] - ny;
              const dSq = dx * dx + dy * dy;
              if (dSq >= rInnerSq && dSq <= rOuterSq) {
                const eid = e.id[idx];
                this.vulnEnemyId[idx] = eid;
                if (this.vulnTimer[idx] < 4.5) this.vulnTimer[idx] = 4.5;
                if (this.vulnBonus[idx] < vuln) this.vulnBonus[idx] = vuln;
                if (isTide) {
                  this.chillEnemyId[idx] = eid;
                  if (this.chillTimer[idx] < 4.2) this.chillTimer[idx] = 4.2;
                  if (this.chillSlow[idx] < 0.68) this.chillSlow[idx] = 0.68;
                }
                if (isAegis && e.kind[idx] !== ENEMY_CORE && dSq > 1) {
                  const inv = 1 / Math.sqrt(dSq);
                  e.vx[idx] += dx * inv * 440;
                  e.vy[idx] += dy * inv * 440;
                }
                const isCrit = Math.random() < ctx.critChance;
                ctx.damageEnemy(
                  idx,
                  isCrit ? dmg * ctx.critMult : dmg,
                  isCrit,
                  isTide ? 'fusionHarmonicTide' : ringKind === 2 ? 'fusionAegisCitadel' : isAegis ? 'aegisPulse' : 'resonanceRing',
                );
              }
            }
            idx = grid.next[idx];
          }
        }
      }

      // Fusion 10 (`fusionHarmonicTide`): trigger secondary full-ring harmonic blast at exact maxRadius!
      if (isTide && rr.secondBlastDone[i] === 0 && prog >= 0.78) {
        rr.secondBlastDone[i] = 1;
        const frP = ELEMENTAL_PALETTES.frost.primary;
        this.damageInRadius(nx, ny, rr.maxRadius[i], dmg * 1.4, true, 'fusionHarmonicTide', -1, ctx);
        ctx.shockwaves.spawn(nx, ny, 24, rr.maxRadius[i], 16, 0.36, frP[0], frP[1], frP[2], 0.96);
        this.starbursts.spawn(nx, ny, 124 * amp, this.elapsedTime, 0.34, frP[0], frP[1], frP[2]);
        this.emitRateLimitedRipple(nx, ny, rr.maxRadius[i], 0.9, 0.52, frP[0], frP[1], frP[2], ctx, 0.35);
      }
    }
  }

  private updateSpectrumBeams(dt: number): void {
    const sb = this.spectrumBeams;
    for (let i = sb.count - 1; i >= 0; i--) {
      sb.life[i] -= dt;
      if (sb.life[i] <= 0) sb.swapRemove(i);
    }
  }

  private updateAuroraNodes(dt: number, ctx: VfxUpdateContext, _amp: number): void {
    const an = this.auroraNodes;
    for (let i = an.count - 1; i >= 0; i--) {
      an.life[i] -= dt;
      if (an.life[i] <= 0) {
        an.swapRemove(i);
        continue;
      }
      an.tickTimer[i] -= dt;
      if (an.tickTimer[i] <= 0) {
        an.tickTimer[i] = 0.18;
        this.damageInRadius(
          an.x[i],
          an.y[i],
          an.radius[i],
          an.damage[i],
          true,
          ctx.build.fusionAuroraCascade > 0 ? 'fusionAuroraCascade' : 'auroraRibbon',
          -1,
          ctx,
        );
      }
    }
  }

  // ==================== Spatial Hash Helpers (Zero-GC) ====================

  /**
   * Blast Synergy 6-tier: every 4th blast triggers a double-radius mega nova clearing small enemy bullets!
   */
  private checkBlastMegaNova(
    x: number,
    y: number,
    baseRadius: number,
    baseDamage: number,
    ctx: VfxUpdateContext,
    amp: number,
  ): void {
    if ((ctx.synergyBlastTier ?? 0) < 3) return;
    this.blastCounter++;
    if (this.blastCounter < 4) return;
    this.blastCounter = 0;
    const megaR = Math.min(460, baseRadius * 1.85);
    const solP = ELEMENTAL_PALETTES.solar.primary;
    ctx.shockwaves.spawn(x, y, 18, megaR, 24, 0.44, solP[0], solP[1], solP[2], 0.98);
    this.starbursts.spawn(x, y, 155 * amp, Math.random() * Math.PI, 0.38, solP[0], solP[1], solP[2]);
    this.damageInRadius(x, y, megaR, baseDamage * 0.9, true, 'fusion', -1, ctx);
    if (ctx.enemyBullets && ctx.enemyBullets.count > 0) {
      const eb = ctx.enemyBullets;
      const coreSq = (megaR * 0.65) * (megaR * 0.65);
      for (let b = eb.count - 1; b >= 0; b--) {
        if (eb.kind[b] === 2 || eb.reflected[b] !== 0) continue;
        const dx = eb.x[b] - x;
        const dy = eb.y[b] - y;
        if (dx * dx + dy * dy <= coreSq) {
          eb.swapRemove(b);
        }
      }
    }
  }

  private damageInRadius(
    x: number,
    y: number,
    radius: number,
    damage: number,
    allowCrit: boolean,
    source: VfxDamageSource,
    excludeIdx: number,
    ctx: VfxUpdateContext,
    alsoInfect = false,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    const radSq = radius * radius;
    const minCx = grid.cellX(x - radius);
    const maxCx = grid.cellX(x + radius);
    const minCy = grid.cellY(y - radius);
    const maxCy = grid.cellY(y + radius);

    const checkChronoMortarVuln =
      ctx.build.fusionChronoJudgement > 0 &&
      (source === 'prismMortar' || source === 'fusionChronoJudgement');

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = grid.head[row | gx];
        while (idx !== -1) {
          if (idx !== excludeIdx && e.hp[idx] > 0) {
            const dx = e.x[idx] - x;
            const dy = e.y[idx] - y;
            if (dx * dx + dy * dy <= radSq) {
              const isCrit = allowCrit && Math.random() < ctx.critChance;
              let hitDmg = isCrit ? damage * ctx.critMult : damage;
              if (checkChronoMortarVuln && this.getEnemyVulnMultiplier(idx, e.id[idx]) > 1.0) {
                hitDmg *= 1.4;
              }
              ctx.damageEnemy(idx, hitDmg, isCrit, source);
              if (alsoInfect && ctx.infectEnemy) {
                ctx.infectEnemy(idx, 1);
              }
            }
          }
          idx = grid.next[idx];
        }
      }
    }
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxDist: number,
    e: EnemyPool,
    grid: SpatialHashGrid,
  ): number {
    let bestIdx = -1;
    let bestDistSq = maxDist * maxDist;
    const minCx = grid.cellX(x - maxDist);
    const maxCx = grid.cellX(x + maxDist);
    const minCy = grid.cellY(y - maxDist);
    const maxCy = grid.cellY(y + maxDist);

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = grid.head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const dx = e.x[idx] - x;
            const dy = e.y[idx] - y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = idx;
            }
          }
          idx = grid.next[idx];
        }
      }
    }
    return bestIdx;
  }

  /**
   * Zero-GC target search constrained both to `maxDist` from `(x, y)` AND to
   * `maxPlayerDist` from the player `(px, py)` so off-hand skills never snipe off-screen enemies.
   */
  private findNearestEnemyNearPlayer(
    x: number,
    y: number,
    maxDist: number,
    px: number,
    py: number,
    maxPlayerDist: number,
    e: EnemyPool,
    grid: SpatialHashGrid,
  ): number {
    let bestIdx = -1;
    let bestDistSq = maxDist * maxDist;
    const maxPlayerSq = maxPlayerDist * maxPlayerDist;
    const minCx = grid.cellX(x - maxDist);
    const maxCx = grid.cellX(x + maxDist);
    const minCy = grid.cellY(y - maxDist);
    const maxCy = grid.cellY(y + maxDist);

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = grid.head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const ex = e.x[idx];
            const ey = e.y[idx];
            const pdx = ex - px;
            const pdy = ey - py;
            if (pdx * pdx + pdy * pdy <= maxPlayerSq) {
              const dx = ex - x;
              const dy = ey - y;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = idx;
              }
            }
          }
          idx = grid.next[idx];
        }
      }
    }
    return bestIdx;
  }

  /**
   * Picks a target enemy within range biased toward dense enemy clusters (zero-GC sampled search).
   */
  private findDenseClusterEnemy(
    px: number,
    py: number,
    maxDist: number,
    e: EnemyPool,
    seedOffset: number,
  ): number {
    const n = e.count;
    if (n === 0) return -1;
    const maxDistSq = maxDist * maxDist;
    let bestIdx = -1;
    let bestScore = -1;
    const stride = Math.max(1, Math.floor(n / 48));
    const start = seedOffset % stride;

    for (let i = start; i < n; i += stride) {
      if (e.hp[i] <= 0) continue;
      const dx = e.x[i] - px;
      const dy = e.y[i] - py;
      const dSq = dx * dx + dy * dy;
      if (dSq > maxDistSq) continue;
      // Favor mid-range clusters and bosses
      const bossWeight = e.kind[i] === ENEMY_CORE ? 4 : 1;
      const score = bossWeight + (1 - dSq / maxDistSq);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private findNearestUnvisitedEnemy(
    x: number,
    y: number,
    maxDist: number,
    maxDistSq: number,
    px: number,
    py: number,
    maxPlayerDistSq: number,
    e: EnemyPool,
    grid: SpatialHashGrid,
    visitedCount: number,
  ): number {
    let bestIdx = -1;
    let bestDistSq = maxDistSq;
    const minCx = grid.cellX(x - maxDist);
    const maxCx = grid.cellX(x + maxDist);
    const minCy = grid.cellY(y - maxDist);
    const maxCy = grid.cellY(y + maxDist);

    for (let gy = minCy; gy <= maxCy; gy++) {
      const row = gy << GRID_SHIFT;
      for (let gx = minCx; gx <= maxCx; gx++) {
        let idx = grid.head[row | gx];
        while (idx !== -1) {
          if (e.hp[idx] > 0) {
            const pdx = e.x[idx] - px;
            const pdy = e.y[idx] - py;
            if (pdx * pdx + pdy * pdy <= maxPlayerDistSq) {
              const eid = e.id[idx];
              let seen = false;
              for (let v = 0; v < visitedCount; v++) {
                if (this.chainVisitedIds[v] === eid) {
                  seen = true;
                  break;
                }
              }
              if (!seen) {
                const dx = e.x[idx] - x;
                const dy = e.y[idx] - y;
                const dSq = dx * dx + dy * dy;
                if (dSq < bestDistSq) {
                  bestDistSq = dSq;
                  bestIdx = idx;
                }
              }
            }
          }
          idx = grid.next[idx];
        }
      }
    }
    return bestIdx;
  }
}
