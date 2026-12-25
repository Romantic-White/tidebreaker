import { ThemePalette } from '../config/themes.ts';
import { ExtendedBuildLevels } from '../config/upgrades.ts';
import {
  BULLET_NEEDLE,
  BULLET_PIERCE,
  BulletPool,
  ENEMY_CORE,
  EnemyPool,
  MAX_ENEMIES,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  ParticlePool,
  ShockwavePool,
} from './pools.ts';
import { GRID_CELL_SIZE, GRID_MASK, GRID_SHIFT, SpatialHashGrid } from './spatialHash.ts';

// ==================== Pool Capacities (Zero-GC Fixed TypedArrays) ====================
export const MAX_LIGHTNING_SEGMENTS = 512;
export const MAX_LIGHTNING_NODES = 192;
export const MAX_ORBITAL_LASERS = 12;
export const MAX_SINGULARITIES = 8;
export const MAX_HOMING_MISSILES = 96;
export const MISSILE_TRAIL_LEN = 8;
export const MAX_FROST_NOVAS = 24;
export const MAX_FROST_MARKS = 512;
export const MAX_PLASMA_WAKE = 160;
export const MAX_WINGMAN_DRONES = 4;
export const MAX_DRONE_BEAMS = 32;
export const MAX_CRESCENTS = 48;
export const MAX_STARBURSTS = 128;
export const MAX_CONTAGION_LINKS = 256;

const TWO_PI = Math.PI * 2;
const MAX_SPLITS_PER_FRAME = 18;
const MAX_LIGHTNING_CHAINS_PER_FRAME = 12;
const MAX_CRIT_SPLASHES_PER_FRAME = 20;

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
  | 'splitPrism';

export interface VfxPlayerView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angle: number;
  readonly dashTimer: number;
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
  readonly critChance: number;
  readonly critMult: number;
  readonly vfxAmp: number;
  readonly damageEnemy: (
    enemyIdx: number,
    damage: number,
    isCrit: boolean,
    source: VfxDamageSource,
  ) => void;
  readonly theme?: ThemePalette;
  readonly simTime?: number;
  readonly overdriveActive?: boolean;
  readonly isDemo?: boolean;
}

export function getCritBonusFromBuild(build: ExtendedBuildLevels): {
  critChanceBonus: number;
  critMultBonus: number;
} {
  const lv = build.critStarburst;
  return {
    critChanceBonus: lv * 0.08,
    critMultBonus: lv * 0.28,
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
    const i = this.count < MAX_LIGHTNING_SEGMENTS ? this.count++ : (Math.random() * MAX_LIGHTNING_SEGMENTS) | 0;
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
    const i = this.count < MAX_LIGHTNING_NODES ? this.count++ : (Math.random() * MAX_LIGHTNING_NODES) | 0;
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

  // Zero-GC circular trail history buffer per missile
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
  readonly rot = new Float32Array(MAX_FROST_NOVAS);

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
    this.rot[i] = Math.random() * (Math.PI / 3);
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
    this.rot[i] = this.rot[last];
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
  readonly heat = new Float32Array(MAX_PLASMA_WAKE); // 0=cruise, 1=dash superheated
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
    const i = this.count < MAX_CONTAGION_LINKS ? this.count++ : (Math.random() * MAX_CONTAGION_LINKS) | 0;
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

  // Enemy chill tracking parallel to EnemyPool (validated by enemy id)
  private readonly chillTimer = new Float32Array(MAX_ENEMIES);
  private readonly chillSlow = new Float32Array(MAX_ENEMIES);
  private readonly chillEnemyId = new Int32Array(MAX_ENEMIES);

  // Periodic skill timers
  private orbitalLaserTimer = 1.4;
  private singularityTimer = 2.6;
  private missileTimer = 1.2;
  private frostNovaTimer = 1.8;
  private slashTimer = 1.6;
  private wakeDistAccum = 0;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private hasLastPlayerPos = false;
  private droneOrbitBase = 0;
  private elapsedTime = 0;

  // Per-frame rate limiters (prevent runaway bursts at extreme fire-rate)
  private splitsThisFrame = 0;
  private lightningChainsThisFrame = 0;
  private critSplashesThisFrame = 0;

  // Pre-allocated scratch arrays (zero GC)
  private readonly chainVisitedIds = new Int32Array(16);
  private readonly beamHitIds = new Int32Array(64);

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

    this.chillTimer.fill(0);
    this.chillSlow.fill(0);
    this.chillEnemyId.fill(-1);

    this.orbitalLaserTimer = 1.4;
    this.singularityTimer = 2.6;
    this.missileTimer = 1.2;
    this.frostNovaTimer = 1.8;
    this.slashTimer = 1.6;
    this.wakeDistAccum = 0;
    this.lastPlayerX = 0;
    this.lastPlayerY = 0;
    this.hasLastPlayerPos = false;
    this.droneOrbitBase = 0;
    this.elapsedTime = 0;
    this.splitsThisFrame = 0;
    this.lightningChainsThisFrame = 0;
    this.critSplashesThisFrame = 0;
  }

  /**
   * Returns 0..1 chill intensity for a live enemy slot (useful for slow or shader tint).
   */
  getEnemyChillIntensity(enemyIdx: number, enemyId: number): number {
    if (enemyIdx < 0 || enemyIdx >= MAX_ENEMIES) return 0;
    if (this.chillEnemyId[enemyIdx] !== enemyId) return 0;
    const t = this.chillTimer[enemyIdx];
    return t > 0 ? Math.min(1, t * 0.65) : 0;
  }

  update(dt: number, ctx: VfxUpdateContext): void {
    this.elapsedTime = ctx.simTime !== undefined ? ctx.simTime : this.elapsedTime + dt;
    this.splitsThisFrame = 0;
    this.lightningChainsThisFrame = 0;
    this.critSplashesThisFrame = 0;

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

    // 2. Plasma wake emission from movement
    if (build.plasmaWake > 0) {
      const dx = p.x - this.lastPlayerX;
      const dy = p.y - this.lastPlayerY;
      const moved = Math.hypot(dx, dy);
      if (moved > 0.1 && moved < 400) {
        this.wakeDistAccum += moved;
        const spacing = p.dashTimer > 0 ? 18 : 28;
        if (this.wakeDistAccum >= spacing) {
          this.wakeDistAccum %= spacing;
          const lv = build.plasmaWake;
          const isDash = p.dashTimer > 0 ? 1 : 0;
          const rad = (38 + lv * 7 + isDash * 14) * Math.min(1.35, 0.9 + amp * 0.15);
          const life = 2.4 + lv * 0.55 + isDash * 0.8;
          const dmg = (10 + lv * 5.5) * ctx.damageMult * (isDash ? 1.45 : 1.0);
          this.plasmaWake.spawn(p.x, p.y, rad, life, dmg, isDash);
        }
      }
    }
    this.lastPlayerX = p.x;
    this.lastPlayerY = p.y;

    // 3. Active simulation pools
    this.updateOrbitalLasers(dt, ctx, amp);
    this.updateSingularities(dt, ctx, amp);
    this.updateHomingMissiles(dt, ctx, amp);
    this.updateFrostNovasAndChill(dt, ctx, amp);
    this.updatePlasmaWake(dt, ctx, amp);
    this.updateWingmanDrones(dt, ctx, amp);
    this.updateCrescents(dt, ctx, amp);

    // 4. Visual-only decay pools
    this.updateLightningPools(dt);
    this.updateDroneBeams(dt);
    this.updateStarbursts(dt);
    this.updateContagionLinks(dt);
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

    // A. Crit Starburst Flare + AoE Star Shard Shower
    if (isCrit) {
      const lv = build.critStarburst;
      const starScale = (44 + lv * 14) * Math.min(1.4, 0.85 + amp * 0.2);
      this.starbursts.spawn(x, y, starScale, dirAngle + Math.PI * 0.25, 0.28 + lv * 0.03, 1.0, 0.92, 0.34);

      const shardCount = Math.min(14, Math.round((4 + lv * 2) * amp));
      for (let k = 0; k < shardCount; k++) {
        const a = (k / shardCount) * TWO_PI + (Math.random() - 0.5) * 0.22;
        const spd = 160 + Math.random() * 240;
        const goldMix = (k & 1) === 0;
        ctx.particles.spawn(
          x,
          y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          a,
          (Math.random() - 0.5) * 14,
          4.5 + lv * 0.5,
          0.26 + Math.random() * 0.16,
          1.0,
          goldMix ? 0.88 : 0.45,
          goldMix ? 0.28 : 0.95,
          0.98,
          goldMix ? PARTICLE_SPARK : PARTICLE_SHARD,
        );
      }

      if (lv > 0 && this.critSplashesThisFrame < MAX_CRIT_SPLASHES_PER_FRAME) {
        this.critSplashesThisFrame++;
        const splashRad = 54 + lv * 13;
        const splashDmg = (10 + lv * 6.5) * ctx.damageMult;
        ctx.shockwaves.spawn(x, y, 8, splashRad, 7, 0.22, 1.0, 0.9, 0.35, 0.82);
        this.damageInRadius(x, y, splashRad, splashDmg, false, 'critStarburst', enemyIdx, ctx);
      }
    }

    // B. Chain Lightning Arcs
    if (build.chainLightning > 0 && this.lightningChainsThisFrame < MAX_LIGHTNING_CHAINS_PER_FRAME) {
      const lv = build.chainLightning;
      // Trigger chance scales up cleanly so early levels feel crisp and high levels electrify the whole horde
      const triggerChance = Math.min(0.95, 0.32 + lv * 0.11 + (ctx.overdriveActive ? 0.2 : 0));
      if (Math.random() < triggerChance) {
        this.lightningChainsThisFrame++;
        this.triggerChainLightning(x, y, enemyIdx, lv, ctx, amp);
      }
    }

    // C. Split Prism Refracted Secondary Bolts
    if (allowSplit && build.splitPrism > 0 && this.splitsThisFrame < MAX_SPLITS_PER_FRAME) {
      const lv = build.splitPrism;
      const splitChance = Math.min(0.92, 0.38 + lv * 0.11 + (ctx.overdriveActive ? 0.15 : 0));
      if (Math.random() < splitChance) {
        this.splitsThisFrame++;
        this.triggerSplitPrism(x, y, dirAngle, enemyIdx, lv, ctx, amp);
      }
    }
  }

  onContagionSpread(fromX: number, fromY: number, toX: number, toY: number): void {
    this.contagionLinks.spawn(fromX, fromY, toX, toY, 0.32 + Math.random() * 0.1);
  }

  onPlayerDash(x: number, y: number, dirAngle: number, ctx: VfxUpdateContext): void {
    const build = ctx.build;
    const amp = Math.max(0.5, ctx.vfxAmp);

    // Extra molten plasma wake burst behind dash origin
    if (build.plasmaWake > 0) {
      const lv = build.plasmaWake;
      const rad = (54 + lv * 9) * Math.min(1.3, 0.9 + amp * 0.12);
      const dmg = (16 + lv * 8) * ctx.damageMult;
      const cosA = Math.cos(dirAngle);
      const sinA = Math.sin(dirAngle);
      for (let k = 0; k < 3; k++) {
        const back = k * 24;
        this.plasmaWake.spawn(x - cosA * back, y - sinA * back, rad - k * 4, 3.2 + lv * 0.6, dmg, 1);
      }
      ctx.shockwaves.spawn(x, y, 10, 110 + lv * 14, 11, 0.28, 1.0, 0.56, 0.16, 0.88);
    }

    // Dash Supernova Crescent Slash
    if (build.supernovaSlash > 0) {
      const lv = build.supernovaSlash;
      const rad = 128 + lv * 22;
      const dmg = (28 + lv * 14) * ctx.damageMult;
      this.crescents.spawn(x, y, dirAngle, 640 + lv * 35, rad, 1.45, 0.48 + lv * 0.04, dmg, 1.0, 0.86, 0.24);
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
          1.0,
          0.45,
          0.85,
        );
      }
    } else if (build.dashWave >= 2) {
      // Bonus visual dash arc when dashWave is invested
      const dmg = (14 + build.dashWave * 6) * ctx.damageMult;
      this.crescents.spawn(x, y, dirAngle, 560, 96, 1.25, 0.34, dmg, 0.32, 0.92, 1.0);
    }

    // Dash launch starburst glint
    this.starbursts.spawn(x, y, 56 * amp, dirAngle, 0.24, 0.45, 0.95, 1.0);
  }

  onOverdrivePulse(x: number, y: number, ctx: VfxUpdateContext): void {
    const amp = Math.max(0.5, ctx.vfxAmp);
    const build = ctx.build;
    const count = build.supernovaSlash > 0 ? 8 : 6;
    const rad = 115 + build.supernovaSlash * 18 + build.overdrive * 12;
    const dmg = (30 + build.overdrive * 12 + build.supernovaSlash * 12) * ctx.damageMult;
    const aura = ctx.theme ? ctx.theme.overdriveAura : ([1.0, 0.34, 0.68, 1.0] as const);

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
        isAlt ? 1.0 : aura[0],
        isAlt ? 0.88 : aura[1],
        isAlt ? 0.32 : aura[2],
      );
    }

    // Center colossal starburst + frost/lightning accents if owned
    this.starbursts.spawn(x, y, 165 * Math.min(1.4, 0.9 + amp * 0.2), 0, 0.46, 1.0, 0.92, 0.42);
    this.starbursts.spawn(x, y, 128 * Math.min(1.4, 0.9 + amp * 0.2), Math.PI * 0.25, 0.38, aura[0], aura[1], aura[2]);

    if (build.frostNova > 0) {
      const lv = build.frostNova;
      this.frostNovas.spawn(
        x,
        y,
        240 + lv * 44,
        0.65,
        (22 + lv * 10) * ctx.damageMult,
        3.2 + lv * 0.5,
        Math.min(0.72, 0.36 + lv * 0.08),
      );
    }
  }

  // ==================== Private Trigger & Update Loops ====================

  private updatePeriodicTriggers(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const build = ctx.build;
    const p = ctx.player;
    const odSpeed = ctx.overdriveActive ? 1.45 : 1.0;

    // 1. Orbital Sweeping Lasers
    if (build.orbitalLaser > 0) {
      this.orbitalLaserTimer -= dt * odSpeed;
      if (this.orbitalLaserTimer <= 0) {
        const lv = build.orbitalLaser;
        this.orbitalLaserTimer = Math.max(2.6, 6.2 - lv * 0.58);
        const beamCount = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
        const length = 520 + lv * 75;
        const width = (24 + lv * 4) * Math.min(1.3, 0.9 + amp * 0.12);
        const dur = 1.55 + lv * 0.24;
        const dmg = (14 + lv * 7.5) * ctx.damageMult;
        const baseAng = p.angle - 0.65;
        const angVel = (1.65 + lv * 0.16) * (Math.random() < 0.5 ? 1 : -1);
        const col = ctx.theme ? ctx.theme.overdriveAura : ([1.0, 0.24, 0.46, 1.0] as const);

        for (let b = 0; b < beamCount; b++) {
          const a = baseAng + (b / beamCount) * TWO_PI;
          this.orbitalLasers.spawn(p.x, p.y, a, angVel, length, width, dur, dmg, col[0], col[1], col[2]);
        }
        ctx.shockwaves.spawn(p.x, p.y, 12, 92, 9, 0.26, col[0], col[1], col[2], 0.85);
      }
    }

    // 2. Singularity Black Hole
    if (build.singularity > 0) {
      this.singularityTimer -= dt * odSpeed;
      if (this.singularityTimer <= 0) {
        const lv = build.singularity;
        this.singularityTimer = Math.max(4.5, 9.5 - lv * 0.9);
        const target = this.findNearestEnemy(p.x, p.y, 580, ctx.enemies, ctx.grid);
        const launchAngle =
          target >= 0 ? Math.atan2(ctx.enemies.y[target] - p.y, ctx.enemies.x[target] - p.x) : p.angle;
        const launchSpeed = 340;
        const radius = 185 + lv * 28;
        const coreRad = 30 + lv * 4;
        const life = 2.6 + lv * 0.32;
        const pull = 540 + lv * 105;
        const dmg = (24 + lv * 13) * ctx.damageMult;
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
        );
      }
    }

    // 3. Homing Prism Missiles
    if (build.homingMissiles > 0) {
      this.missileTimer -= dt * odSpeed;
      if (this.missileTimer <= 0) {
        const lv = build.homingMissiles;
        this.missileTimer = Math.max(1.15, 2.8 - lv * 0.28);
        const volley = 2 + lv;
        const speed = 500 + lv * 32;
        const dmg = (22 + lv * 10) * ctx.damageMult;
        const splash = 58 + lv * 10;
        for (let m = 0; m < volley; m++) {
          const frac = volley === 1 ? 0 : m / (volley - 1) - 0.5;
          const sideSign = (m & 1) === 0 ? 1 : -1;
          const fanAng = p.angle + frac * 1.9 + sideSign * 0.42;
          // Rich prism palette cycling across warm orange, magenta, cyan, and gold
          const phase = (m / Math.max(1, volley)) * TWO_PI + this.elapsedTime;
          const r = 0.72 + 0.28 * Math.sin(phase);
          const g = 0.58 + 0.4 * Math.sin(phase + 2.1);
          const b = 0.62 + 0.38 * Math.sin(phase + 4.2);
          this.homingMissiles.spawn(
            p.x + Math.cos(fanAng) * 18,
            p.y + Math.sin(fanAng) * 18,
            fanAng,
            speed,
            5.8 + lv * 0.45,
            2.4,
            dmg,
            splash,
            r,
            g,
            b,
          );
        }
      }
    }

    // 4. Frost Nova Hex Pulse
    if (build.frostNova > 0) {
      this.frostNovaTimer -= dt * odSpeed;
      if (this.frostNovaTimer <= 0) {
        const lv = build.frostNova;
        this.frostNovaTimer = Math.max(2.4, 5.4 - lv * 0.55);
        const maxRad = 210 + lv * 42;
        const dmg = (18 + lv * 9) * ctx.damageMult;
        const slowDur = 3.0 + lv * 0.55;
        const slowFactor = Math.min(0.72, 0.34 + lv * 0.08);
        this.frostNovas.spawn(p.x, p.y, maxRad, 0.62, dmg, slowDur, slowFactor);
      }
    }

    // 5. Supernova Crescent Slash
    if (build.supernovaSlash > 0) {
      this.slashTimer -= dt * odSpeed;
      if (this.slashTimer <= 0) {
        const lv = build.supernovaSlash;
        this.slashTimer = Math.max(1.4, 3.6 - lv * 0.36);
        const rad = 120 + lv * 22;
        const dmg = (26 + lv * 13) * ctx.damageMult;
        this.crescents.spawn(p.x, p.y, p.angle, 610 + lv * 30, rad, 1.4, 0.5 + lv * 0.04, dmg, 1.0, 0.86, 0.22);
        if (lv >= 3) {
          this.crescents.spawn(
            p.x,
            p.y,
            p.angle + 0.38,
            570 + lv * 25,
            rad * 0.82,
            1.25,
            0.42,
            dmg * 0.72,
            1.0,
            0.46,
            0.86,
          );
          this.crescents.spawn(
            p.x,
            p.y,
            p.angle - 0.38,
            570 + lv * 25,
            rad * 0.82,
            1.25,
            0.42,
            dmg * 0.72,
            0.35,
            0.94,
            1.0,
          );
        }
      }
    }
  }

  private triggerChainLightning(
    startX: number,
    startY: number,
    firstEnemyIdx: number,
    lv: number,
    ctx: VfxUpdateContext,
    amp: number,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    const jumps = Math.min(8, 2 + lv);
    const jumpRadius = 150 + lv * 22;
    const jumpRadSq = jumpRadius * jumpRadius;

    let visitedCount = 0;
    if (firstEnemyIdx >= 0 && firstEnemyIdx < e.count) {
      this.chainVisitedIds[visitedCount++] = e.id[firstEnemyIdx];
    }

    let curX = startX;
    let curY = startY;
    let dmg = (14 + lv * 7.5) * ctx.damageMult;

    this.lightningNodes.spawn(curX, curY, 22 * amp, 0.22, 0.32, 0.92, 1.0);

    for (let step = 0; step < jumps; step++) {
      const nextIdx = this.findNearestUnvisitedEnemy(
        curX,
        curY,
        jumpRadius,
        jumpRadSq,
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

      const isCrit = Math.random() < ctx.critChance;
      const finalDmg = isCrit ? dmg * ctx.critMult : dmg;
      ctx.damageEnemy(nextIdx, finalDmg, isCrit, 'chainLightning');

      // Spawn jagged 4-segment electric arc
      const segs = 4;
      const dx = nx - curX;
      const dy = ny - curY;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const jitterAmp = Math.min(26, dist * 0.18);

      let px = curX;
      let py = curY;
      const boltR = (step & 1) === 0 ? 0.28 : 0.62;
      const boltG = (step & 1) === 0 ? 0.92 : 0.72;
      const boltB = 1.0;

      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const j = s === segs ? 0 : (Math.random() - 0.5) * 2 * jitterAmp;
        const qx = curX + dx * t + perpX * j;
        const qy = curY + dy * t + perpY * j;
        this.lightningSegments.spawn(px, py, qx, qy, (5.8 + lv * 0.6) * amp, 0.19 + lv * 0.015, boltR, boltG, boltB);
        px = qx;
        py = qy;
      }

      this.lightningNodes.spawn(nx, ny, (20 + lv * 2) * amp, 0.22, boltR, boltG, boltB);

      if (isCrit) {
        this.starbursts.spawn(nx, ny, 42 * amp, Math.random() * Math.PI, 0.22, 0.42, 0.95, 1.0);
      }

      // Crackling electric sparks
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
          3.4,
          0.18 + Math.random() * 0.1,
          0.4,
          0.95,
          1.0,
          0.95,
          PARTICLE_SPARK,
        );
      }

      curX = nx;
      curY = ny;
      dmg *= 0.88;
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
    const dmg = (14 + lv * 5.5) * ctx.damageMult;
    const enemyId = enemyIdx >= 0 && enemyIdx < ctx.enemies.count ? ctx.enemies.id[enemyIdx] : -1;

    for (let k = 0; k < bolts; k++) {
      const t = k / (bolts - 1) - 0.5;
      const spread = t * 1.65 + (Math.random() - 0.5) * 0.18;
      const ang = dirAngle + spread;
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
        0.58 + lv * 0.06,
        lv >= 4 ? 2 : 1,
        lv >= 3 ? BULLET_PIERCE : BULLET_NEEDLE,
      );
      if (bIdx >= 0) {
        ctx.bullets.lastHitId[bIdx] = enemyId;
      }

      // Prism rainbow refraction spark
      const phase = (k / bolts) * TWO_PI;
      ctx.particles.spawn(
        x,
        y,
        Math.cos(ang) * (200 + Math.random() * 140),
        Math.sin(ang) * (200 + Math.random() * 140),
        ang,
        0,
        4.2 * amp,
        0.22,
        0.65 + 0.35 * Math.sin(phase),
        0.65 + 0.35 * Math.sin(phase + 2.1),
        0.75 + 0.25 * Math.sin(phase + 4.2),
        0.95,
        PARTICLE_SPARK,
      );
    }

    this.starbursts.spawn(x, y, 30 * amp, dirAngle, 0.16, 1.0, 0.55, 0.92);
  }

  private updateOrbitalLasers(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const lasers = this.orbitalLasers;
    const p = ctx.player;
    const e = ctx.enemies;
    const grid = ctx.grid;

    for (let i = lasers.count - 1; i >= 0; i--) {
      lasers.life[i] -= dt;
      if (lasers.life[i] <= 0) {
        lasers.swapRemove(i);
        continue;
      }

      lasers.originX[i] = p.x;
      lasers.originY[i] = p.y;
      lasers.angle[i] += lasers.angVel[i] * dt;
      lasers.tickTimer[i] -= dt;

      const ang = lasers.angle[i];
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const len = lasers.length[i];
      const halfW = lasers.width[i] * 0.55;

      // Continuous scorch sparks at sweeping laser tip
      if (Math.random() < 0.65 * amp) {
        const tipX = p.x + cosA * len;
        const tipY = p.y + sinA * len;
        const sa = ang + Math.PI * 0.5 * (lasers.angVel[i] >= 0 ? -1 : 1) + (Math.random() - 0.5) * 0.9;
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

      // Sample cells along the beam ray and damage intersecting enemies (deduplicated via beamHitIds)
      let hitCount = 0;
      const stepDist = GRID_CELL_SIZE * 0.85;
      const steps = Math.ceil(len / stepDist);
      let prevCell = -1;

      for (let s = 1; s <= steps; s++) {
        const d = s * stepDist;
        const sx = p.x + cosA * d;
        const sy = p.y + sinA * d;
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
                const ex = e.x[idx] - p.x;
                const ey = e.y[idx] - p.y;
                const proj = ex * cosA + ey * sinA;
                if (proj >= 14 && proj <= len + e.size[idx] * 0.5) {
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
                      const isCrit = Math.random() < ctx.critChance;
                      const dmg = isCrit ? lasers.damage[i] * ctx.critMult : lasers.damage[i];
                      ctx.damageEnemy(idx, dmg, isCrit, 'orbitalLaser');
                      if (isCrit) {
                        this.starbursts.spawn(
                          e.x[idx],
                          e.y[idx],
                          38 * amp,
                          ang,
                          0.2,
                          lasers.r[i],
                          lasers.g[i],
                          lasers.b[i],
                        );
                      }
                      if (Math.random() < 0.35 * amp) {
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
                          1.0,
                          0.82,
                          0.45,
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
  }

  private updateSingularities(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const sing = this.singularities;
    const e = ctx.enemies;
    const grid = ctx.grid;

    for (let i = sing.count - 1; i >= 0; i--) {
      sing.life[i] -= dt;
      // Smooth aerodynamic braking into position
      const drag = Math.exp(-3.4 * dt);
      sing.vx[i] *= drag;
      sing.vy[i] *= drag;
      sing.x[i] += sing.vx[i] * dt;
      sing.y[i] += sing.vy[i] * dt;
      sing.spinAngle[i] += 5.2 * dt;
      sing.tickTimer[i] -= dt;

      const sx = sing.x[i];
      const sy = sing.y[i];
      const rad = sing.radius[i];
      const radSq = rad * rad;
      const coreRad = sing.coreRadius[i];

      // Ambient inward vortex sparks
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
          0.72,
          0.34,
          1.0,
          0.9,
          PARTICLE_SPARK,
        );
      }

      const doTick = sing.tickTimer[i] <= 0;
      if (doTick) sing.tickTimer[i] = 0.16;

      // Pull nearby enemies inward with tangential vortex swirl
      const minCx = grid.cellX(sx - rad);
      const maxCx = grid.cellX(sx + rad);
      const minCy = grid.cellY(sy - rad);
      const maxCy = grid.cellY(sy + rad);
      const pull = sing.pullStrength[i];
      const tickDmg = sing.damage[i] * 0.24;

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
                // Inward gravity + tangential spin swirl
                e.vx[idx] += (nx * 1.15 - ny * 0.58) * force;
                e.vy[idx] += (ny * 1.15 + nx * 0.58) * force;

                if (doTick && d < coreRad * 2.4) {
                  const isCrit = Math.random() < ctx.critChance;
                  ctx.damageEnemy(idx, isCrit ? tickDmg * ctx.critMult : tickDmg, isCrit, 'singularity');
                }
              }
            }
            idx = grid.next[idx];
          }
        }
      }

      // Supernova Collapse when singularity expires!
      if (sing.life[i] <= 0) {
        const blastRad = rad * 1.15;
        const blastDmg = sing.damage[i] * 2.6;
        ctx.shockwaves.spawn(sx, sy, coreRad * 0.5, blastRad, 22, 0.44, 0.72, 0.34, 1.0, 1.0);
        ctx.shockwaves.spawn(sx, sy, coreRad * 0.2, blastRad * 0.72, 14, 0.32, 1.0, 0.86, 0.42, 0.95);
        this.starbursts.spawn(sx, sy, 138 * amp, sing.spinAngle[i], 0.42, 0.84, 0.48, 1.0);
        this.starbursts.spawn(sx, sy, 96 * amp, sing.spinAngle[i] + Math.PI * 0.25, 0.32, 1.0, 0.92, 0.52);

        const burstParticles = Math.min(36, Math.round(22 * amp));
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
            5.4,
            0.38 + Math.random() * 0.22,
            bright ? 0.82 : 1.0,
            bright ? 0.42 : 0.85,
            bright ? 1.0 : 0.38,
            1.0,
            bright ? PARTICLE_SPARK : PARTICLE_GLOW,
          );
        }

        this.damageInRadius(sx, sy, blastRad, blastDmg, true, 'singularity', -1, ctx);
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

      // Validate or re-acquire homing target safely across EnemyPool swapRemove
      let tIdx = ms.targetIdx[i];
      if (tIdx < 0 || tIdx >= e.count || e.id[tIdx] !== ms.targetId[i] || e.hp[tIdx] <= 0) {
        tIdx = this.findNearestEnemy(ms.x[i], ms.y[i], 520, e, grid);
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

      // Record circular ribbon trail point
      ms.trailTimer[i] -= dt;
      if (ms.trailTimer[i] <= 0) {
        ms.trailTimer[i] = 0.022;
        ms.pushTrailPoint(i, ms.x[i], ms.y[i]);
      }

      // Check direct impact via spatial hash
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

    ctx.shockwaves.spawn(x, y, 8, rad, 11, 0.28, r, g, b, 0.95);
    this.starbursts.spawn(x, y, 42 * amp, ms.angle[i], 0.22, r, g, b);

    const sparks = Math.min(10, Math.round(6 * amp));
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

    this.damageInRadius(x, y, rad, ms.damage[i], false, 'homingMissile', -1, ctx);
  }

  private updateFrostNovasAndChill(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const novas = this.frostNovas;
    const e = ctx.enemies;
    const grid = ctx.grid;

    // 1. Expand hexagonal frost rings & apply chill + cold damage along wavefront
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

      const minCx = grid.cellX(nx - rOuter);
      const maxCx = grid.cellX(nx + rOuter);
      const minCy = grid.cellY(ny - rOuter);
      const maxCy = grid.cellY(ny + rOuter);
      const dmg = novas.damage[i];
      const slowDur = novas.slowDuration[i];
      const slowFactor = novas.slowFactor[i];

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

                const isCrit = Math.random() < ctx.critChance;
                const finalDmg = (isCrit ? dmg * ctx.critMult : dmg) * (wasChilled ? 1.25 : 1.0);
                ctx.damageEnemy(idx, finalDmg, isCrit, 'frostNova');

                // Ice shatter shards if enemy dies while chilled!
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

    // 2. Tick chill slow on live enemies & populate visual FrostMarkPool for renderer
    this.frostMarks.clear();
    const eCount = e.count;
    const p = ctx.player;
    for (let i = 0; i < eCount; i++) {
      const t = this.chillTimer[i];
      if (t <= 0) continue;

      if (this.chillEnemyId[i] !== e.id[i]) {
        this.chillTimer[i] = 0;
        this.chillSlow[i] = 0;
        continue;
      }

      if (e.hp[i] <= 0) {
        this.spawnIceShatter(e.x[i], e.y[i], ctx.particles, amp);
        this.chillTimer[i] = 0;
        continue;
      }

      const nextT = t - dt;
      this.chillTimer[i] = nextT > 0 ? nextT : 0;

      // Apply icy velocity damping (reduced on bosses)
      const slow = this.chillSlow[i] * (e.kind[i] === ENEMY_CORE ? 0.35 : 1.0);
      const damp = Math.max(0.25, 1 - slow * Math.min(1, dt * 8));
      e.vx[i] *= damp;
      e.vy[i] *= damp;

      // Record visual icy-cyan halo mark for nearby chilled enemies
      const dx = e.x[i] - p.x;
      const dy = e.y[i] - p.y;
      if (dx * dx + dy * dy < 980 * 980) {
        const alpha = Math.min(1, nextT * 0.7);
        this.frostMarks.push(e.x[i], e.y[i], e.size[i], alpha, e.angle[i]);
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
        wake.tickTimer[i] = 0.2;
        const fade = Math.min(1, (wake.life[i] / wake.maxLife[i]) * 1.4);
        this.damageInRadius(
          wake.x[i],
          wake.y[i],
          wake.radius[i] * (0.65 + 0.35 * fade),
          wake.damage[i],
          false,
          'plasmaWake',
          -1,
          ctx,
        );
      }
    }
  }

  private updateWingmanDrones(dt: number, ctx: VfxUpdateContext, amp: number): void {
    const drones = this.wingmanDrones;
    const lv = ctx.build.wingmanDrones;
    const desiredCount = Math.min(MAX_WINGMAN_DRONES, lv);
    drones.count = desiredCount;
    if (desiredCount <= 0) return;

    const p = ctx.player;
    this.droneOrbitBase += (1.75 + lv * 0.2) * dt;
    const orbitRad = 66 + desiredCount * 5;
    const fireInterval = Math.max(0.22, 0.52 - lv * 0.06) / (ctx.overdriveActive ? 1.4 : 1.0);
    const dmg = (15 + lv * 6.5) * ctx.damageMult;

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
        const tIdx = this.findNearestEnemy(drones.x[i], drones.y[i], 470, ctx.enemies, ctx.grid);
        if (tIdx >= 0) {
          const tx = ctx.enemies.x[tIdx];
          const ty = ctx.enemies.y[tIdx];
          const aim = Math.atan2(ty - drones.y[i], tx - drones.x[i]);
          drones.aimAngle[i] = aim;
          drones.fireTimer[i] = fireInterval;
          drones.muzzleFlash[i] = 1.0;

          const isCrit = Math.random() < ctx.critChance;
          const finalDmg = isCrit ? dmg * ctx.critMult : dmg;
          ctx.damageEnemy(tIdx, finalDmg, isCrit, 'wingmanDrone');
          this.droneBeams.spawn(drones.x[i], drones.y[i], tx, ty, (5.2 + lv * 0.6) * amp, 0.13);

          if (isCrit) {
            this.starbursts.spawn(tx, ty, 38 * amp, aim, 0.2, 0.36, 0.98, 0.88);
          }

          ctx.particles.spawn(
            tx,
            ty,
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
      // Gently expand as the wave sweeps forward
      cr.radius[i] += 48 * dt;
      cr.tickTimer[i] -= dt;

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
                  ctx.damageEnemy(idx, dmg, isCrit, 'supernovaSlash');
                  // Knockback along wave direction
                  const kb = e.kind[idx] === ENEMY_CORE ? 40 : 210;
                  e.vx[idx] += cosA * kb;
                  e.vy[idx] += sinA * kb;

                  if (isCrit) {
                    this.starbursts.spawn(e.x[idx], e.y[idx], 44 * amp, cr.angle[i], 0.22, cr.r[i], cr.g[i], cr.b[i]);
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

  private updateStarbursts(dt: number): void {
    const sb = this.starbursts;
    for (let i = sb.count - 1; i >= 0; i--) {
      sb.life[i] -= dt;
      if (sb.life[i] <= 0) {
        sb.swapRemove(i);
        continue;
      }
      const prog = 1 - sb.life[i] / sb.maxLife[i];
      // Fast snap-out flare, smooth decay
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

  // ==================== Spatial Hash Helpers (Zero-GC) ====================

  private damageInRadius(
    x: number,
    y: number,
    radius: number,
    damage: number,
    allowCrit: boolean,
    source: VfxDamageSource,
    excludeIdx: number,
    ctx: VfxUpdateContext,
  ): void {
    const e = ctx.enemies;
    const grid = ctx.grid;
    const radSq = radius * radius;
    const minCx = grid.cellX(x - radius);
    const maxCx = grid.cellX(x + radius);
    const minCy = grid.cellY(y - radius);
    const maxCy = grid.cellY(y + radius);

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
              ctx.damageEnemy(idx, isCrit ? damage * ctx.critMult : damage, isCrit, source);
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

  private findNearestUnvisitedEnemy(
    x: number,
    y: number,
    maxDist: number,
    maxDistSq: number,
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
          idx = grid.next[idx];
        }
      }
    }
    return bestIdx;
  }
}
