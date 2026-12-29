/**
 * Zero-GC Enemy Telegraph Laser & Projectile Pools + 6-Archetype AI Behavior Configs
 * for 《棱镜狂潮 · Prism Surge》.
 *
 * All runtime state uses fixed-capacity SoA TypedArrays with swap-remove compaction.
 * No temporary objects or arrays are allocated inside per-frame update paths.
 */

export const MAX_ENEMY_TELEGRAPHS = 128;
export const MAX_ENEMY_BULLETS = 512;

// Telegraph laser lock-on kinds
export const TELEGRAPH_DART_DASH = 0; // Dart Striker crimson dash lock-on
export const TELEGRAPH_SNIPER_AIM = 1; // Prism Sniper violet/amber aim sightline
export const TELEGRAPH_BOSS_BEAM = 2; // Boss cataclysm beam warning -> live fire

// Telegraph lifecycle phases (stored in EnemyTelegraphPool.phase)
export const TELEGRAPH_PHASE_WARN = 0; // 预警蓄力
export const TELEGRAPH_PHASE_FIRE = 1; // 真实激光扫射释放中

export const BEAM_DEFAULT_DAMAGE = 20;
export const BEAM_DEFAULT_FIRE_DURATION = 0.36;
export const BEAM_HIT_COOLDOWN = 0.22; // Minimum seconds between repeated hits from an active beam

// Enemy projectile kinds
export const ENEMY_BULLET_SNIPER = 0; // Fast glowing diamond sniper bolt
export const ENEMY_BULLET_BOSS_ORB = 1; // Boss radial prism orb
export const ENEMY_BULLET_BOSS_LANCE = 2; // Boss cataclysm lance shard

export type TelegraphBeamFireCallback = (idx: number) => void;

export type EnemyBulletHitCallback = (
  damage: number,
  hitX: number,
  hitY: number,
  kind: number,
) => void;

export type EnemyBulletAbsorbCallback = (
  x: number,
  y: number,
  polarity: number,
) => void;

/**
 * Pure zero-GC helper: squared Euclidean distance from point `(px, py)` to segment `(x1, y1)-(x2, y2)`.
 */
export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-6) {
    return wx * wx + wy * wy;
  }
  let t = (wx * vx + wy * vy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = x1 + vx * t - px;
  const dy = y1 + vy * t - py;
  return dx * dx + dy * dy;
}

function defaultTelegraphWidth(kind: number): number {
  if (kind === TELEGRAPH_BOSS_BEAM) return 26;
  if (kind === TELEGRAPH_SNIPER_AIM) return 3.2;
  return 4.5;
}

/**
 * Fixed-capacity pool (128) for active enemy warning lasers, lock-on sightlines,
 * and live Boss beam firing phases.
 */
export class EnemyTelegraphPool {
  count = 0;

  readonly x1 = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly y1 = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly x2 = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly y2 = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly life = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly maxLife = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly width = new Float32Array(MAX_ENEMY_TELEGRAPHS);
  readonly ownerId = new Int32Array(MAX_ENEMY_TELEGRAPHS);
  readonly kind = new Uint8Array(MAX_ENEMY_TELEGRAPHS);
  readonly phase = new Uint8Array(MAX_ENEMY_TELEGRAPHS); // 0=warning charge, 1=live firing beam
  /** Zero-copy alias of `phase` matching `RenderableTelegraphs.firing` in WebGL/Canvas2D renderers. */
  readonly firing: Uint8Array = this.phase;
  readonly fireDuration = new Float32Array(MAX_ENEMY_TELEGRAPHS); // live beam duration in seconds
  readonly damage = new Float32Array(MAX_ENEMY_TELEGRAPHS); // damage dealt per beam hit
  readonly hitCooldown = new Float32Array(MAX_ENEMY_TELEGRAPHS); // remaining hit lockout in seconds

  /** World position of the closest beam point from the last hit returned by `checkActiveBeamsHitPlayer`. */
  lastBeamHitX = 0;
  lastBeamHitY = 0;

  clear(): void {
    this.count = 0;
    this.phase.fill(0);
    this.hitCooldown.fill(0);
    this.lastBeamHitX = 0;
    this.lastBeamHitY = 0;
  }

  spawn(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    life: number,
    kind: number,
    width = defaultTelegraphWidth(kind),
    ownerId = -1,
    damage = BEAM_DEFAULT_DAMAGE,
    fireDuration = BEAM_DEFAULT_FIRE_DURATION,
  ): number {
    let i: number;
    if (this.count < MAX_ENEMY_TELEGRAPHS) {
      i = this.count++;
    } else {
      // Protect live firing beams (+200) and boss warnings (+100) before recycling expiring slots
      let recycleIdx = 0;
      let minWeight = Infinity;
      for (let k = 0; k < MAX_ENEMY_TELEGRAPHS; k++) {
        let weight = this.life[k];
        if (this.phase[k] === TELEGRAPH_PHASE_FIRE) {
          weight += 200;
        } else if (this.kind[k] === TELEGRAPH_BOSS_BEAM) {
          weight += 100;
        }
        if (weight < minWeight) {
          minWeight = weight;
          recycleIdx = k;
        }
      }
      i = recycleIdx;
    }

    const clampedLife = life > 0.01 ? life : 0.01;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.life[i] = clampedLife;
    this.maxLife[i] = clampedLife;
    this.width[i] = width;
    this.ownerId[i] = ownerId;
    this.kind[i] = kind;
    this.phase[i] = TELEGRAPH_PHASE_WARN;
    this.fireDuration[i] = fireDuration > 0 ? fireDuration : 0;
    this.damage[i] = damage;
    this.hitCooldown[i] = 0;
    return i;
  }

  /**
   * Advances telegraph timers. When a `TELEGRAPH_BOSS_BEAM` finishes warning (`phase === 0`),
   * it transitions into live firing (`phase = 1`, `life = maxLife = fireDuration`) and invokes
   * optional `onBeamFire(idx)` for audio/VFX triggers; it is removed once the firing phase expires.
   */
  update(dt: number, onBeamFire?: TelegraphBeamFireCallback): void {
    for (let i = this.count - 1; i >= 0; i--) {
      const rem = this.life[i] - dt;
      if (rem > 0) {
        this.life[i] = rem;
        continue;
      }

      if (
        this.kind[i] === TELEGRAPH_BOSS_BEAM &&
        this.phase[i] === TELEGRAPH_PHASE_WARN &&
        this.fireDuration[i] > 0.001
      ) {
        const fireDur = this.fireDuration[i];
        this.phase[i] = TELEGRAPH_PHASE_FIRE;
        this.life[i] = fireDur;
        this.maxLife[i] = fireDur;
        this.hitCooldown[i] = 0;
        if (onBeamFire) {
          onBeamFire(i);
        }
      } else {
        this.swapRemove(i);
      }
    }
  }

  /**
   * Tests all active firing beams (`phase === TELEGRAPH_PHASE_FIRE`) against the player circle
   * using exact point-to-segment distance. Decrements `hitCooldown` by `dt` and returns the
   * highest damage among beams that hit while off cooldown (locking hitting beams for 0.22s).
   * Returns 0 if no beam deals damage this tick.
   */
  checkActiveBeamsHitPlayer(px: number, py: number, playerRadius: number, dt: number): number {
    let maxDamage = 0;
    const effectivePlayerR = playerRadius * 0.85;

    for (let i = 0; i < this.count; i++) {
      if (this.phase[i] !== TELEGRAPH_PHASE_FIRE) continue;

      let cd = this.hitCooldown[i];
      if (cd > 0) {
        cd -= dt;
        if (cd < 0) cd = 0;
        this.hitCooldown[i] = cd;
      }
      if (cd > 0) continue;

      const x1 = this.x1[i];
      const y1 = this.y1[i];
      const x2 = this.x2[i];
      const y2 = this.y2[i];
      const hitR = this.width[i] * 0.5 + effectivePlayerR;
      const vx = x2 - x1;
      const vy = y2 - y1;
      const wx = px - x1;
      const wy = py - y1;
      const lenSq = vx * vx + vy * vy;
      let t = 0;
      if (lenSq > 1e-6) {
        t = (wx * vx + wy * vy) / lenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }
      const cx = x1 + vx * t;
      const cy = y1 + vy * t;
      const dx = cx - px;
      const dy = cy - py;

      if (dx * dx + dy * dy <= hitR * hitR) {
        this.hitCooldown[i] = BEAM_HIT_COOLDOWN;
        const dmg = this.damage[i];
        if (dmg > maxDamage) {
          maxDamage = dmg;
          this.lastBeamHitX = cx;
          this.lastBeamHitY = cy;
        }
      }
    }

    return maxDamage;
  }

  updateByOwner(ownerId: number, x1: number, y1: number, x2: number, y2: number): boolean {
    if (ownerId < 0) return false;
    let updated = false;
    for (let i = 0; i < this.count; i++) {
      if (this.ownerId[i] === ownerId) {
        this.x1[i] = x1;
        this.y1[i] = y1;
        this.x2[i] = x2;
        this.y2[i] = y2;
        updated = true;
      }
    }
    return updated;
  }

  removeByOwner(ownerId: number): void {
    if (ownerId < 0) return;
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.ownerId[i] === ownerId) {
        this.swapRemove(i);
      }
    }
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
    this.width[i] = this.width[last];
    this.ownerId[i] = this.ownerId[last];
    this.kind[i] = this.kind[last];
    this.phase[i] = this.phase[last];
    this.fireDuration[i] = this.fireDuration[last];
    this.damage[i] = this.damage[last];
    this.hitCooldown[i] = this.hitCooldown[last];
  }
}

/**
 * Fixed-capacity pool (512) for enemy projectiles (Prism Sniper diamond bolts & Boss prism orbs).
 */
export class EnemyBulletPool {
  count = 0;

  readonly x = new Float32Array(MAX_ENEMY_BULLETS);
  readonly y = new Float32Array(MAX_ENEMY_BULLETS);
  readonly vx = new Float32Array(MAX_ENEMY_BULLETS);
  readonly vy = new Float32Array(MAX_ENEMY_BULLETS);
  readonly angle = new Float32Array(MAX_ENEMY_BULLETS);
  readonly radius = new Float32Array(MAX_ENEMY_BULLETS);
  readonly damage = new Float32Array(MAX_ENEMY_BULLETS);
  readonly life = new Float32Array(MAX_ENEMY_BULLETS);
  readonly maxLife = new Float32Array(MAX_ENEMY_BULLETS);
  readonly kind = new Uint8Array(MAX_ENEMY_BULLETS);
  readonly grazed = new Uint8Array(MAX_ENEMY_BULLETS); // 0=not grazed, 1=already grazed
  readonly reflected = new Uint8Array(MAX_ENEMY_BULLETS); // 0=hostile, 1=reflected/chrono-reversed
  readonly polarity = new Uint8Array(MAX_ENEMY_BULLETS); // 0=none, 1=solar, 2=astral

  /** World coordinates of the most recently grazed bullet (valid when `checkGraze` returns > 0). */
  lastGrazeX = 0;
  lastGrazeY = 0;

  clear(): void {
    this.count = 0;
    this.grazed.fill(0);
    this.reflected.fill(0);
    this.polarity.fill(0);
    this.lastGrazeX = 0;
    this.lastGrazeY = 0;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    life: number,
    kind: number,
    polarity = 0,
  ): number {
    let i: number;
    if (this.count < MAX_ENEMY_BULLETS) {
      i = this.count++;
    } else {
      // Recycle lowest-remaining-life projectile so new boss/sniper volleys stay responsive
      let recycleIdx = 0;
      let minLife = this.life[0];
      for (let k = 1; k < MAX_ENEMY_BULLETS; k++) {
        if (this.life[k] < minLife) {
          minLife = this.life[k];
          recycleIdx = k;
        }
      }
      i = recycleIdx;
    }

    const clampedLife = life > 0.05 ? life : 0.05;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.angle[i] = Math.atan2(vy, vx);
    this.radius[i] = radius;
    this.damage[i] = damage;
    this.life[i] = clampedLife;
    this.maxLife[i] = clampedLife;
    this.kind[i] = kind;
    this.grazed[i] = 0;
    this.reflected[i] = 0;
    this.polarity[i] = polarity;
    return i;
  }

  /**
   * Advances all active enemy projectiles, culls expired/out-of-arena shots, absorbs
   * matching-polarity projectiles entering `playerRadius + bulletRadius + 16`, and tests
   * circle collision against the player. Once a hit connects in a tick, `invuln` flips true
   * locally so overlapping projectiles in the same frame cannot stack unfair multi-hits.
   * Projectiles marked `reflected[i] !== 0` bypass player collision and absorption.
   *
   * @returns Number of projectiles that hit the player during this step.
   */
  update(
    dt: number,
    playerX: number,
    playerY: number,
    playerRadius: number,
    playerInvuln: boolean,
    arenaRadius: number,
    onPlayerHit: EnemyBulletHitCallback,
    playerPolarity = 0,
    onPolarityAbsorb?: EnemyBulletAbsorbCallback,
  ): number {
    let hits = 0;
    let invuln = playerInvuln;
    const bound = arenaRadius + 140;
    const boundSq = bound * bound;

    for (let i = this.count - 1; i >= 0; i--) {
      const rem = this.life[i] - dt;
      if (rem <= 0) {
        this.swapRemove(i);
        continue;
      }
      this.life[i] = rem;

      const nx = this.x[i] + this.vx[i] * dt;
      const ny = this.y[i] + this.vy[i] * dt;
      this.x[i] = nx;
      this.y[i] = ny;

      if (nx * nx + ny * ny > boundSq) {
        this.swapRemove(i);
        continue;
      }

      if (this.reflected[i] !== 0) {
        continue;
      }

      const br = this.radius[i];
      const dx = nx - playerX;
      const dy = ny - playerY;
      const distSq = dx * dx + dy * dy;

      const pol = this.polarity[i];
      if (pol !== 0 && pol === playerPolarity) {
        const absorbR = playerRadius + br + 16;
        if (distSq <= absorbR * absorbR) {
          this.swapRemove(i);
          if (onPolarityAbsorb) {
            onPolarityAbsorb(nx, ny, pol);
          }
        }
        continue;
      }

      const hitR = br + playerRadius * 0.86;
      if (distSq <= hitR * hitR) {
        if (!invuln) {
          const dmg = this.damage[i];
          const kind = this.kind[i];
          this.swapRemove(i);
          hits++;
          invuln = true;
          onPlayerHit(dmg, nx, ny, kind);
        } else {
          // Player is dashing / invulnerable: phase cleanly through enemy fire
          continue;
        }
      }
    }

    return hits;
  }

  /**
   * Checks un-grazed hostile projectiles passing through the annular graze ring
   * `(innerRadius + bulletRadius, grazeRadius + bulletRadius]` around `(px, py)`.
   * Marks newly grazed slots (`grazed[i] = 1`) and stores the latest grazed bullet position
   * in `(lastGrazeX, lastGrazeY)` for audio and spark VFX.
   *
   * @returns Number of newly grazed projectiles on this frame.
   */
  checkGraze(px: number, py: number, innerRadius: number, grazeRadius: number): number {
    if (grazeRadius <= innerRadius) return 0;
    let grazedCount = 0;

    for (let i = 0; i < this.count; i++) {
      if (this.grazed[i] !== 0 || this.reflected[i] !== 0) continue;
      const bx = this.x[i];
      const by = this.y[i];
      const dx = bx - px;
      const dy = by - py;
      const distSq = dx * dx + dy * dy;
      const br = this.radius[i];
      const outerR = grazeRadius + br;
      if (distSq > outerR * outerR) continue;
      const innerR = innerRadius + br;
      if (distSq <= innerR * innerR) continue;

      this.grazed[i] = 1;
      this.lastGrazeX = bx;
      this.lastGrazeY = by;
      grazedCount++;
    }

    return grazedCount;
  }

  /**
   * Zero-GC Phase Shift Snap helper: absorbs all non-reflected enemy projectiles matching
   * `playerPolarity` within `radius` around `(px, py)` and invokes `onAbsorb(bx, by, pol)`.
   *
   * @returns Total number of absorbed projectiles.
   */
  absorbMatchingBulletsInRadius(
    px: number,
    py: number,
    radius: number,
    playerPolarity: number,
    onAbsorb?: EnemyBulletAbsorbCallback,
  ): number {
    if (playerPolarity === 0 || radius <= 0) return 0;
    let absorbed = 0;
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.reflected[i] !== 0) continue;
      const pol = this.polarity[i];
      if (pol !== playerPolarity) continue;
      const bx = this.x[i];
      const by = this.y[i];
      const dx = bx - px;
      const dy = by - py;
      const reach = radius + this.radius[i];
      if (dx * dx + dy * dy <= reach * reach) {
        this.swapRemove(i);
        absorbed++;
        if (onAbsorb) {
          onAbsorb(bx, by, pol);
        }
      }
    }
    return absorbed;
  }

  /**
   * Clears enemy projectiles within a circular blast (e.g. Prism Dash shockwave or Boss defeat).
   * Returns number of cleared projectiles.
   */
  clearRadius(cx: number, cy: number, radius: number): number {
    const rSq = radius * radius;
    let cleared = 0;
    for (let i = this.count - 1; i >= 0; i--) {
      const dx = this.x[i] - cx;
      const dy = this.y[i] - cy;
      if (dx * dx + dy * dy <= rSq) {
        this.swapRemove(i);
        cleared++;
      }
    }
    return cleared;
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
    this.damage[i] = this.damage[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.kind[i] = this.kind[last];
    this.grazed[i] = this.grazed[last];
    this.reflected[i] = this.reflected[last];
    this.polarity[i] = this.polarity[last];
  }
}

/**
 * Differentiated AI behavior parameters for all 6 Prism Surge enemy archetypes.
 */
export const ENEMY_BEHAVIOR_CONFIG = {
  /** 1. 游弋方阵 (Square): swarm flow + contagion chain conductor */
  square: {
    zhName: '游弋方阵',
    separationWeight: 1.0,
    contagionRangeMult: 1.12,
    contagionDamageMult: 1.08,
    flankJitter: 0.14,
  },

  /** 2. 掠袭锋刃 (Dart Striker / Triangle): 0.45s crimson laser lock -> supersonic piercing lunge */
  dartStriker: {
    zhName: '掠袭锋刃',
    triggerMinDist: 165,
    triggerMaxDist: 440,
    telegraphDuration: 0.45,
    telegraphKind: TELEGRAPH_DART_DASH,
    telegraphLength: 520,
    lungeDuration: 0.34,
    lungeSpeedMult: 3.15,
    cooldownMin: 1.85,
    cooldownMax: 3.1,
    ribbonTrailInterval: 0.024,
    contactDamageMult: 1.2,
  },

  /** 3. 棱镜狙击手 (Prism Sniper / Orbiting Diamond): 320-460px orbit, 0.65s aim laser -> diamond bolt */
  prismSniper: {
    zhName: '棱镜狙击手',
    orbitMinRange: 320,
    orbitMaxRange: 460,
    preferredRange: 390,
    strafeSpeedFactor: 0.86,
    telegraphDuration: 0.65,
    telegraphKind: TELEGRAPH_SNIPER_AIM,
    telegraphLength: 620,
    cooldownMin: 2.35,
    cooldownMax: 3.45,
    bulletSpeed: 540,
    bulletRadius: 7.5,
    bulletDamageBase: 11,
    bulletDamagePerWave: 0.95,
    bulletLife: 2.15,
    bulletKind: ENEMY_BULLET_SNIPER,
  },

  /** 4. 重甲壁垒 (Hex Bastion): directional shield (30% DR until cracked) + haste aura + shatter blast */
  hexBastion: {
    zhName: '重甲壁垒',
    frontArcHalfAngle: Math.PI * 0.46,
    shieldDamageReduction: 0.3,
    shieldHpRatio: 0.45,
    shatterShockwaveRadius: 150,
    shatterKnockback: 260,
    hasteAuraRadius: 155,
    hasteAuraSpeedMult: 1.24,
  },

  /** 5. 裂变母晶 (Splitter Matrix): 0.22s swell-flash telegraph -> bursts into 4-5 homing rainbow shard-mites */
  splitterMatrix: {
    zhName: '裂变母晶',
    preBurstDuration: 0.22,
    swellScaleMax: 1.38,
    miteCountMin: 4,
    miteCountMax: 5,
    miteBurstSpeedMin: 230,
    miteBurstSpeedMax: 335,
    miteHomingTurnRate: 4.8,
    miteHpRatio: 0.38,
    miteSpeedMult: 1.5,
  },

  /** 6. 引力脉动环 (Pulse Vortex): space-warping distortion rings + friendly chain-blast on detonation */
  pulseVortex: {
    zhName: '引力脉动环',
    pulseCooldownMin: 2.2,
    pulseCooldownMax: 3.5,
    pullRadius: 230,
    pullStrength: 185,
    distortionRingMaxRadius: 196,
    deathBlastRadius: 168,
    deathBlastFriendlyDamageBase: 26,
    deathBlastFriendlyDamagePerWave: 4.2,
    deathBlastKnockback: 390,
    deathChainTrigger: true,
  },
} as const;

/**
 * Pure zero-GC helper: checks whether an incoming hit from `(sourceX, sourceY)` strikes
 * within a Hex Bastion's frontal energy shield arc.
 */
export function isFrontShieldBlocking(
  enemyX: number,
  enemyY: number,
  enemyFacingAngle: number,
  sourceX: number,
  sourceY: number,
  frontArcHalfAngle = ENEMY_BEHAVIOR_CONFIG.hexBastion.frontArcHalfAngle,
): boolean {
  const dx = sourceX - enemyX;
  const dy = sourceY - enemyY;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return false;
  const invLen = 1 / Math.sqrt(lenSq);
  const dot = dx * invLen * Math.cos(enemyFacingAngle) + dy * invLen * Math.sin(enemyFacingAngle);
  return dot >= Math.cos(frontArcHalfAngle);
}

/**
 * Pure zero-GC helper: returns the desired steering angle (radians) for an orbiting Prism Sniper
 * to maintain `[orbitMinRange, orbitMaxRange]` while strafing smoothly around the player.
 */
export function computeSniperOrbitAngle(
  enemyX: number,
  enemyY: number,
  playerX: number,
  playerY: number,
  strafeSign: number,
): number {
  const dx = playerX - enemyX;
  const dy = playerY - enemyY;
  const dist = Math.hypot(dx, dy);
  const toPlayer = Math.atan2(dy, dx);
  const cfg = ENEMY_BEHAVIOR_CONFIG.prismSniper;

  if (dist > cfg.orbitMaxRange) {
    // Close distance diagonally while keeping slight tangential weave
    return toPlayer + strafeSign * 0.34;
  }
  if (dist < cfg.orbitMinRange) {
    // Backpedal diagonally away from the player
    return toPlayer + Math.PI - strafeSign * 0.42;
  }
  // Inside sweet-spot band: smooth circular orbit centered around preferredRange
  const radialBias = ((dist - cfg.preferredRange) / (cfg.orbitMaxRange - cfg.orbitMinRange)) * 0.55;
  return toPlayer + strafeSign * (Math.PI * 0.5) - radialBias * strafeSign * 0.35;
}

/**
 * Scales Prism Sniper diamond bolt damage cleanly by wave number.
 */
export function calcSniperBoltDamage(wave: number): number {
  const cfg = ENEMY_BEHAVIOR_CONFIG.prismSniper;
  return Math.round(cfg.bulletDamageBase + Math.max(0, wave - 1) * cfg.bulletDamagePerWave);
}

/**
 * Scales Pulse Vortex friendly detonation blast damage cleanly by wave number.
 */
export function calcPulseFriendlyBlastDamage(wave: number): number {
  const cfg = ENEMY_BEHAVIOR_CONFIG.pulseVortex;
  return cfg.deathBlastFriendlyDamageBase + Math.max(0, wave - 1) * cfg.deathBlastFriendlyDamagePerWave;
}
