/**
 * Zero-GC World-Space Floating Damage Number Pool for 《棱镜狂潮 · Prism Surge》.
 *
 * Uses fixed-capacity SoA TypedArrays (256 slots) with swap-remove compaction,
 * oldest-entry recycling when full, and spatial-temporal aggregation of normal hits
 * (within 68px and 0.22s) and dense crits (within 48px and 0.10s) to keep dense swarm
 * combat readable without GC allocations.
 */

export const MAX_DAMAGE_NUMBERS = 256;

// Damage number display kinds (stored in DamageNumberPool.kind)
export const DMG_NUM_NORMAL = 0; // 普通伤害
export const DMG_NUM_CRIT = 1; // 暴击
export const DMG_NUM_SHIELD_BREAK = 2; // 破盾/重击
export const DMG_NUM_HEAL = 3; // 治疗
export const DMG_NUM_GRAZE = 4; // 擦弹/过载
export const DMG_NUM_EXECUTE = 5; // 处决/超级暴击
export const DMG_NUM_SHARD = 6; // 碎屑/潮晶
export const DMG_NUM_PERFECT_DASH = 7; // 极限完美闪避
export const DMG_NUM_STAGGER = 8; // Boss 核心虚弱暴露

const NORMAL_MERGE_RADIUS_SQ = 68 * 68;
const NORMAL_MERGE_WINDOW_SEC = 0.22;
const CRIT_MERGE_RADIUS_SQ = 48 * 48;
const CRIT_MERGE_WINDOW_SEC = 0.10;
const VELOCITY_DRAG_RATE = 4.2;

/**
 * Fixed-capacity pool (256) for world-space floating combat numbers.
 */
export class DamageNumberPool {
  count = 0;

  readonly x = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly y = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly vx = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly vy = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly life = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly maxLife = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly scale = new Float32Array(MAX_DAMAGE_NUMBERS);
  readonly value = new Int32Array(MAX_DAMAGE_NUMBERS);
  readonly kind = new Uint8Array(MAX_DAMAGE_NUMBERS);

  // Monotonic spawn sequence enables exact oldest-slot eviction even within single-frame AoE bursts.
  private readonly spawnSeq = new Int32Array(MAX_DAMAGE_NUMBERS);
  private nextSeq = 1;
  private rngState = 0x9e3779b9;

  clear(): void {
    this.count = 0;
    this.nextSeq = 1;
  }

  /**
   * Spawns a floating combat number, or merges into the nearest normal-damage entry within
   * 68px (0.22s) or crit entry within 48px (0.10s). When full, overwrites the oldest slot.
   *
   * @returns Pool index written or merged.
   */
  spawn(x: number, y: number, value: number, kind = DMG_NUM_NORMAL): number {
    let intVal = Math.round(value);
    if (value > 0 && intVal === 0) {
      intVal = 1;
    }

    // Aggregate dense normal hits (68px / 0.22s) and dense multi-hit crits (48px / 0.10s)
    if ((kind === DMG_NUM_NORMAL || kind === DMG_NUM_CRIT) && intVal > 0) {
      const mergeRadSq = kind === DMG_NUM_CRIT ? CRIT_MERGE_RADIUS_SQ : NORMAL_MERGE_RADIUS_SQ;
      const mergeWin = kind === DMG_NUM_CRIT ? CRIT_MERGE_WINDOW_SEC : NORMAL_MERGE_WINDOW_SEC;
      let bestIdx = -1;
      let bestDistSq = mergeRadSq;
      for (let i = 0; i < this.count; i++) {
        if (this.kind[i] !== kind) continue;
        if (this.maxLife[i] - this.life[i] > mergeWin) continue;
        const dx = this.x[i] - x;
        const dy = this.y[i] - y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        this.value[bestIdx] += intVal;
        this.x[bestIdx] = this.x[bestIdx] * 0.7 + x * 0.3;
        this.y[bestIdx] = this.y[bestIdx] * 0.7 + y * 0.3;
        const cap = kind === DMG_NUM_CRIT ? 1.66 : 1.42;
        const boosted = this.scale[bestIdx] + 0.06;
        this.scale[bestIdx] = boosted < cap ? boosted : cap;
        return bestIdx;
      }
    }

    let i: number;
    if (this.count < MAX_DAMAGE_NUMBERS) {
      i = this.count++;
    } else {
      // Overwrite the oldest spawned slot
      let oldestIdx = 0;
      let minSeq = this.spawnSeq[0];
      for (let k = 1; k < MAX_DAMAGE_NUMBERS; k++) {
        if (this.spawnSeq[k] < minSeq) {
          minSeq = this.spawnSeq[k];
          oldestIdx = k;
        }
      }
      i = oldestIdx;
    }

    const jitter = this.nextSignedUnit();
    let maxLife: number;
    let scale: number;
    let vx: number;
    let vy: number;

    switch (kind) {
      case DMG_NUM_CRIT:
        maxLife = 0.78;
        scale = 1.28;
        vx = jitter * 42;
        vy = -104;
        break;
      case DMG_NUM_SHIELD_BREAK:
        maxLife = 0.88;
        scale = 1.36;
        vx = jitter * 34;
        vy = -114;
        break;
      case DMG_NUM_HEAL:
        maxLife = 0.82;
        scale = 1.08;
        vx = jitter * 18;
        vy = -76;
        break;
      case DMG_NUM_GRAZE:
        maxLife = 0.64;
        scale = 1.02;
        vx = jitter * 36;
        vy = -88;
        break;
      case DMG_NUM_EXECUTE:
        maxLife = 1.05;
        scale = 1.62;
        vx = jitter * 24;
        vy = -128;
        break;
      case DMG_NUM_SHARD:
        maxLife = 0.72;
        scale = 0.98;
        vx = jitter * 22;
        vy = -82;
        break;
      case DMG_NUM_PERFECT_DASH:
        maxLife = 0.94;
        scale = 1.46;
        vx = jitter * 20;
        vy = -120;
        break;
      case DMG_NUM_STAGGER:
        maxLife = 1.15;
        scale = 1.68;
        vx = jitter * 16;
        vy = -134;
        break;
      default:
        maxLife = 0.58;
        scale = 0.92;
        vx = jitter * 28;
        vy = -70;
        break;
    }

    this.x[i] = x + jitter * 6;
    this.y[i] = y - 6;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = maxLife;
    this.maxLife[i] = maxLife;
    this.scale[i] = scale;
    this.value[i] = intVal;
    this.kind[i] = kind;
    this.spawnSeq[i] = this.nextSeq++;
    return i;
  }

  /**
   * Advances lifetimes, integrates rising velocity with smooth exponential drag,
   * and compacts expired entries via swap-remove.
   */
  update(dt: number): void {
    if (this.count === 0) return;
    const drag = Math.exp(-VELOCITY_DRAG_RATE * dt);

    for (let i = this.count - 1; i >= 0; i--) {
      const rem = this.life[i] - dt;
      if (rem <= 0) {
        this.swapRemove(i);
        continue;
      }
      this.life[i] = rem;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.vx[i] *= drag;
      this.vy[i] *= drag;
    }
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.scale[i] = this.scale[last];
    this.value[i] = this.value[last];
    this.kind[i] = this.kind[last];
    this.spawnSeq[i] = this.spawnSeq[last];
  }

  /** Fast xorshift32 PRNG returning a uniform scalar in `[-1, 1]`. */
  private nextSignedUnit(): number {
    let s = this.rngState | 0;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.rngState = s;
    return ((s >>> 0) / 0x80000000) - 1;
  }
}
