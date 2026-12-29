/**
 * Zero-GC Dynamic Arena Feature Pool for 《棱镜狂潮 · Prism Surge》.
 *
 * Manages up to 64 interactive world landmarks (beacons, refracting crystal pillars,
 * void spawner rifts, slipstream booster rings, orbital drop pods) using fixed-capacity
 * SoA TypedArrays with swap-remove compaction and zero per-frame allocations.
 */

export const MAX_ARENA_FEATURES = 64;

// Arena feature kinds (stored in ArenaFeaturePool.kind)
export const FEATURE_BEACON = 0; // 棱镜共振信标 (4.0s capture ring -> EMP bullet clear + XP/shards)
export const FEATURE_REFRACT_PILLAR = 1; // 折光棱柱掩体 (blocks enemy shots, splits player shots into 3 beams)
export const FEATURE_VOID_RIFT = 2; // 虚空裂隙 (destructible timed enemy portal -> bonus loot if closed early)
export const FEATURE_SLIPSTREAM = 3; // 超导加速环 (dash reset + 3s frenzy haste, 6s per-ring cooldown)
export const FEATURE_DROP_POD = 4; // 星港补给舱 (drop telegraph -> landed supply crate)

// Arena feature lifecycle states (stored in ArenaFeaturePool.state)
export const FEATURE_STATE_TELEGRAPH = 0; // 降落/展开预警阶段
export const FEATURE_STATE_ACTIVE = 1; // 活跃可交互状态
export const FEATURE_STATE_COOLDOWN = 2; // 触发后冷却中（如加速环 6s 冷却）
export const FEATURE_STATE_COMPLETED = 3; // 已占领/击破/开启，等待收尾消散

// Arena feature bitmask flags (stored in ArenaFeaturePool.flags)
export const FEATURE_FLAG_PLAYER_INSIDE = 1; // Bit 0: player is currently inside interaction radius
export const FEATURE_FLAG_HIT_FLASH = 2; // Bit 1: hit flash pulse active for renderer feedback
export const FEATURE_FLAG_HIGH_VALUE = 4; // Bit 2: high-value / elite reward variant

function defaultFeatureColorR(kind: number): number {
  switch (kind) {
    case FEATURE_BEACON:
      return 0.18;
    case FEATURE_REFRACT_PILLAR:
      return 0.62;
    case FEATURE_VOID_RIFT:
      return 0.96;
    case FEATURE_SLIPSTREAM:
      return 0.26;
    case FEATURE_DROP_POD:
      return 1.0;
    default:
      return 0.85;
  }
}

function defaultFeatureColorG(kind: number): number {
  switch (kind) {
    case FEATURE_BEACON:
      return 0.92;
    case FEATURE_REFRACT_PILLAR:
      return 0.88;
    case FEATURE_VOID_RIFT:
      return 0.18;
    case FEATURE_SLIPSTREAM:
      return 1.0;
    case FEATURE_DROP_POD:
      return 0.78;
    default:
      return 0.85;
  }
}

function defaultFeatureColorB(kind: number): number {
  switch (kind) {
    case FEATURE_BEACON:
      return 1.0;
    case FEATURE_REFRACT_PILLAR:
      return 1.0;
    case FEATURE_VOID_RIFT:
      return 0.56;
    case FEATURE_SLIPSTREAM:
      return 0.72;
    case FEATURE_DROP_POD:
      return 0.24;
    default:
      return 1.0;
  }
}

/**
 * Fixed-capacity SoA pool (64) for interactive arena landmarks.
 */
export class ArenaFeaturePool {
  count = 0;
  nextId = 1;

  readonly id = new Int32Array(MAX_ARENA_FEATURES);
  readonly x = new Float32Array(MAX_ARENA_FEATURES);
  readonly y = new Float32Array(MAX_ARENA_FEATURES);
  readonly radius = new Float32Array(MAX_ARENA_FEATURES);
  readonly hp = new Float32Array(MAX_ARENA_FEATURES);
  readonly maxHp = new Float32Array(MAX_ARENA_FEATURES);
  readonly progress = new Float32Array(MAX_ARENA_FEATURES); // 0..1 capture / descent / charge ratio
  readonly timer = new Float32Array(MAX_ARENA_FEATURES); // remaining lifetime or phase timer (seconds)
  readonly maxTimer = new Float32Array(MAX_ARENA_FEATURES); // total lifetime or phase duration (seconds)
  readonly auxTimer = new Float32Array(MAX_ARENA_FEATURES); // auxiliary cooldown / spawn cadence / flash timer (seconds)
  readonly colorR = new Float32Array(MAX_ARENA_FEATURES);
  readonly colorG = new Float32Array(MAX_ARENA_FEATURES);
  readonly colorB = new Float32Array(MAX_ARENA_FEATURES);
  readonly kind = new Uint8Array(MAX_ARENA_FEATURES);
  readonly state = new Uint8Array(MAX_ARENA_FEATURES);
  readonly flags = new Uint8Array(MAX_ARENA_FEATURES);

  clear(): void {
    this.count = 0;
    this.progress.fill(0);
    this.state.fill(0);
    this.flags.fill(0);
  }

  /**
   * Allocates a new arena feature slot. Returns the pool index, or `-1` when full.
   */
  spawn(
    kind: number,
    x: number,
    y: number,
    radius: number,
    maxTimer: number,
    maxHp = 0,
    state = kind === FEATURE_DROP_POD ? FEATURE_STATE_TELEGRAPH : FEATURE_STATE_ACTIVE,
    colorR = defaultFeatureColorR(kind),
    colorG = defaultFeatureColorG(kind),
    colorB = defaultFeatureColorB(kind),
    flags = 0,
    auxTimer = 0,
  ): number {
    if (this.count >= MAX_ARENA_FEATURES) return -1;
    const i = this.count++;
    const clampedTimer = maxTimer > 0.01 ? maxTimer : 0.01;
    const clampedHp = maxHp > 0 ? maxHp : 0;

    this.id[i] = this.nextId++;
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = radius;
    this.hp[i] = clampedHp;
    this.maxHp[i] = clampedHp;
    this.progress[i] = 0;
    this.timer[i] = clampedTimer;
    this.maxTimer[i] = clampedTimer;
    this.auxTimer[i] = auxTimer;
    this.colorR[i] = colorR;
    this.colorG[i] = colorG;
    this.colorB[i] = colorB;
    this.kind[i] = kind;
    this.state[i] = state;
    this.flags[i] = flags;
    return i;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.id[i] = this.id[last];
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.hp[i] = this.hp[last];
    this.maxHp[i] = this.maxHp[last];
    this.progress[i] = this.progress[last];
    this.timer[i] = this.timer[last];
    this.maxTimer[i] = this.maxTimer[last];
    this.auxTimer[i] = this.auxTimer[last];
    this.colorR[i] = this.colorR[last];
    this.colorG[i] = this.colorG[last];
    this.colorB[i] = this.colorB[last];
    this.kind[i] = this.kind[last];
    this.state[i] = this.state[last];
    this.flags[i] = this.flags[last];
  }

  /**
   * Returns the index of the first feature of `targetKind` overlapping circle `(px, py, hitRadius)`,
   * or `-1` if none overlaps. When `activeOnly` is true, only `FEATURE_STATE_ACTIVE` slots match.
   */
  findHitByKind(
    px: number,
    py: number,
    hitRadius: number,
    targetKind: number,
    activeOnly = true,
  ): number {
    for (let i = 0; i < this.count; i++) {
      if (this.kind[i] !== targetKind) continue;
      if (activeOnly && this.state[i] !== FEATURE_STATE_ACTIVE) continue;
      const dx = px - this.x[i];
      const dy = py - this.y[i];
      const r = this.radius[i] + hitRadius;
      if (dx * dx + dy * dy <= r * r) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Returns the index of the first active Refract Pillar (`FEATURE_REFRACT_PILLAR` with `hp > 0`)
   * overlapping `(px, py, hitRadius)`, used for enemy shot blocking and player shot refraction.
   */
  findRefractPillarHit(px: number, py: number, hitRadius: number): number {
    for (let i = 0; i < this.count; i++) {
      if (
        this.kind[i] !== FEATURE_REFRACT_PILLAR ||
        this.state[i] !== FEATURE_STATE_ACTIVE ||
        this.hp[i] <= 0
      ) {
        continue;
      }
      const dx = px - this.x[i];
      const dy = py - this.y[i];
      const r = this.radius[i] + hitRadius;
      if (dx * dx + dy * dy <= r * r) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Returns the index of the first active destructible feature (`hp > 0`, e.g. Void Rift,
   * Refract Pillar, or landed Drop Pod) overlapping `(px, py, hitRadius)`, or `-1`.
   */
  findDamageableHit(px: number, py: number, hitRadius: number): number {
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== FEATURE_STATE_ACTIVE || this.hp[i] <= 0) continue;
      const dx = px - this.x[i];
      const dy = py - this.y[i];
      const r = this.radius[i] + hitRadius;
      if (dx * dx + dy * dy <= r * r) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Counts currently pooled features matching `targetKind` (across all non-removed slots).
   */
  countByKind(targetKind: number): number {
    let total = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.kind[i] === targetKind) total++;
    }
    return total;
  }

  /**
   * Returns true if `(px, py)` falls within `radius[i] + minSpacing` of any existing feature,
   * preventing overlapping landmark spawns.
   */
  isTooClose(px: number, py: number, minSpacing: number): boolean {
    for (let i = 0; i < this.count; i++) {
      const dx = px - this.x[i];
      const dy = py - this.y[i];
      const minDist = this.radius[i] + minSpacing;
      if (dx * dx + dy * dy < minDist * minDist) {
        return true;
      }
    }
    return false;
  }

  /**
   * Looks up a feature slot by its stable `id`, returning `-1` if no longer present.
   */
  findById(featureId: number): number {
    if (featureId <= 0) return -1;
    for (let i = 0; i < this.count; i++) {
      if (this.id[i] === featureId) return i;
    }
    return -1;
  }
}
