export const MAX_ENEMIES = 24576;
export const MAX_BULLETS = 4096;
export const MAX_PARTICLES = 16384;
export const MAX_SHOCKWAVES = 160;
export const MAX_PICKUPS = 4096;
export const MAX_TRAILS = 48;

export const ENEMY_STANDARD = 0; // 游弋方阵 (Square Swarm)
export const ENEMY_FAST = 1; // 掠袭锋刃 (Dart Striker)
export const ENEMY_HEAVY = 2; // 重甲壁垒 (Hex Bastion)
export const ENEMY_CORE = 3; // 巨型首领核心 (Wave Boss)
export const ENEMY_SPLITTER = 4; // 裂变母晶 (Splitter Matrix)
export const ENEMY_PULSE = 5; // 引力脉动环 (Pulse Vortex)
export const ENEMY_MITE = 6; // 裂变碎屑 (Fast Homing Shard-Mite)
export const ENEMY_SNIPER = 7; // 棱镜狙击手 (Prism Sniper)

export const FLAG_INFECTED = 1;

export const BULLET_NEEDLE = 0;
export const BULLET_PIERCE = 1;

export const PARTICLE_SHARD = 0;
export const PARTICLE_SPARK = 1;
export const PARTICLE_GLOW = 2;

export class EnemyPool {
  count = 0;
  nextId = 1;

  readonly id = new Int32Array(MAX_ENEMIES);
  readonly x = new Float32Array(MAX_ENEMIES);
  readonly y = new Float32Array(MAX_ENEMIES);
  readonly vx = new Float32Array(MAX_ENEMIES);
  readonly vy = new Float32Array(MAX_ENEMIES);
  readonly angle = new Float32Array(MAX_ENEMIES);
  readonly angVel = new Float32Array(MAX_ENEMIES);
  readonly size = new Float32Array(MAX_ENEMIES);
  readonly hp = new Float32Array(MAX_ENEMIES);
  readonly maxHp = new Float32Array(MAX_ENEMIES);
  readonly speed = new Float32Array(MAX_ENEMIES);
  readonly hitFlash = new Float32Array(MAX_ENEMIES);
  readonly infectedTimer = new Float32Array(MAX_ENEMIES);
  readonly infectedDamage = new Float32Array(MAX_ENEMIES);
  readonly infectedGen = new Uint8Array(MAX_ENEMIES);
  readonly colorMix = new Float32Array(MAX_ENEMIES);
  readonly corePulseTimer = new Float32Array(MAX_ENEMIES); // shared action cooldown (Core pulse / Dart lunge / Pulse orb ring)
  readonly actionState = new Float32Array(MAX_ENEMIES); // Dart telegraph/lunge timer or Pulse telegraph
  readonly kind = new Uint8Array(MAX_ENEMIES);
  readonly flags = new Uint8Array(MAX_ENEMIES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    hp: number,
    speed: number,
    kind: number,
    colorMix: number,
    angle: number,
    angVel: number,
  ): number {
    if (this.count >= MAX_ENEMIES) return -1;
    const i = this.count++;
    this.id[i] = this.nextId++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.angle[i] = angle;
    this.angVel[i] = angVel;
    this.size[i] = size;
    this.hp[i] = hp;
    this.maxHp[i] = hp;
    this.speed[i] = speed;
    this.hitFlash[i] = 0;
    this.infectedTimer[i] = 0;
    this.infectedDamage[i] = 0;
    this.infectedGen[i] = 0;
    this.colorMix[i] = colorMix;
    if (kind === ENEMY_CORE) {
      this.corePulseTimer[i] = 4.2;
    } else if (kind === ENEMY_FAST) {
      this.corePulseTimer[i] = 1.6 + Math.random() * 1.8;
    } else if (kind === ENEMY_SNIPER) {
      this.corePulseTimer[i] = 1.4 + Math.random() * 1.6;
    } else if (kind === ENEMY_PULSE) {
      this.corePulseTimer[i] = 2.0 + Math.random() * 1.6;
    } else {
      this.corePulseTimer[i] = 0;
    }
    this.actionState[i] = 0;
    this.kind[i] = kind;
    this.flags[i] = 0;
    return i;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.id[i] = this.id[last];
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.angle[i] = this.angle[last];
    this.angVel[i] = this.angVel[last];
    this.size[i] = this.size[last];
    this.hp[i] = this.hp[last];
    this.maxHp[i] = this.maxHp[last];
    this.speed[i] = this.speed[last];
    this.hitFlash[i] = this.hitFlash[last];
    this.infectedTimer[i] = this.infectedTimer[last];
    this.infectedDamage[i] = this.infectedDamage[last];
    this.infectedGen[i] = this.infectedGen[last];
    this.colorMix[i] = this.colorMix[last];
    this.corePulseTimer[i] = this.corePulseTimer[last];
    this.actionState[i] = this.actionState[last];
    this.kind[i] = this.kind[last];
    this.flags[i] = this.flags[last];
  }
}

export class BulletPool {
  count = 0;

  readonly x = new Float32Array(MAX_BULLETS);
  readonly y = new Float32Array(MAX_BULLETS);
  readonly vx = new Float32Array(MAX_BULLETS);
  readonly vy = new Float32Array(MAX_BULLETS);
  readonly angle = new Float32Array(MAX_BULLETS);
  readonly length = new Float32Array(MAX_BULLETS);
  readonly width = new Float32Array(MAX_BULLETS);
  readonly damage = new Float32Array(MAX_BULLETS);
  readonly coreBonus = new Float32Array(MAX_BULLETS);
  readonly life = new Float32Array(MAX_BULLETS);
  readonly maxLife = new Float32Array(MAX_BULLETS);
  readonly pierceLeft = new Int16Array(MAX_BULLETS);
  readonly kind = new Uint8Array(MAX_BULLETS);
  readonly lastHitId = new Int32Array(MAX_BULLETS);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    angle: number,
    length: number,
    width: number,
    damage: number,
    coreBonus: number,
    life: number,
    pierceLeft: number,
    kind: number,
  ): number {
    if (this.count >= MAX_BULLETS) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.angle[i] = angle;
    this.length[i] = length;
    this.width[i] = width;
    this.damage[i] = damage;
    this.coreBonus[i] = coreBonus;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.pierceLeft[i] = pierceLeft;
    this.kind[i] = kind;
    this.lastHitId[i] = -1;
    return i;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.angle[i] = this.angle[last];
    this.length[i] = this.length[last];
    this.width[i] = this.width[last];
    this.damage[i] = this.damage[last];
    this.coreBonus[i] = this.coreBonus[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.pierceLeft[i] = this.pierceLeft[last];
    this.kind[i] = this.kind[last];
    this.lastHitId[i] = this.lastHitId[last];
  }
}

export class ParticlePool {
  count = 0;

  readonly x = new Float32Array(MAX_PARTICLES);
  readonly y = new Float32Array(MAX_PARTICLES);
  readonly vx = new Float32Array(MAX_PARTICLES);
  readonly vy = new Float32Array(MAX_PARTICLES);
  readonly angle = new Float32Array(MAX_PARTICLES);
  readonly angVel = new Float32Array(MAX_PARTICLES);
  readonly size = new Float32Array(MAX_PARTICLES);
  readonly life = new Float32Array(MAX_PARTICLES);
  readonly maxLife = new Float32Array(MAX_PARTICLES);
  readonly r = new Float32Array(MAX_PARTICLES);
  readonly g = new Float32Array(MAX_PARTICLES);
  readonly b = new Float32Array(MAX_PARTICLES);
  readonly a = new Float32Array(MAX_PARTICLES);
  readonly shape = new Uint8Array(MAX_PARTICLES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    angle: number,
    angVel: number,
    size: number,
    life: number,
    r: number,
    g: number,
    b: number,
    a: number,
    shape: number,
  ): void {
    let i: number;
    if (this.count < MAX_PARTICLES) {
      i = this.count++;
    } else {
      // Recycle pseudo-randomly when saturated so bursts stay crisp without allocation
      i = (Math.random() * MAX_PARTICLES) | 0;
    }
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.angle[i] = angle;
    this.angVel[i] = angVel;
    this.size[i] = size;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
    this.a[i] = a;
    this.shape[i] = shape;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.angle[i] = this.angle[last];
    this.angVel[i] = this.angVel[last];
    this.size[i] = this.size[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
    this.a[i] = this.a[last];
    this.shape[i] = this.shape[last];
  }
}

export class ShockwavePool {
  count = 0;

  readonly x = new Float32Array(MAX_SHOCKWAVES);
  readonly y = new Float32Array(MAX_SHOCKWAVES);
  readonly radius = new Float32Array(MAX_SHOCKWAVES);
  readonly maxRadius = new Float32Array(MAX_SHOCKWAVES);
  readonly thickness = new Float32Array(MAX_SHOCKWAVES);
  readonly life = new Float32Array(MAX_SHOCKWAVES);
  readonly maxLife = new Float32Array(MAX_SHOCKWAVES);
  readonly r = new Float32Array(MAX_SHOCKWAVES);
  readonly g = new Float32Array(MAX_SHOCKWAVES);
  readonly b = new Float32Array(MAX_SHOCKWAVES);
  readonly a = new Float32Array(MAX_SHOCKWAVES);

  clear(): void {
    this.count = 0;
  }

  spawn(
    x: number,
    y: number,
    startRadius: number,
    maxRadius: number,
    thickness: number,
    life: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ): void {
    let i: number;
    if (this.count < MAX_SHOCKWAVES) {
      i = this.count++;
    } else {
      i = 0;
    }
    this.x[i] = x;
    this.y[i] = y;
    this.radius[i] = startRadius;
    this.maxRadius[i] = maxRadius;
    this.thickness[i] = thickness;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
    this.a[i] = a;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.radius[i] = this.radius[last];
    this.maxRadius[i] = this.maxRadius[last];
    this.thickness[i] = this.thickness[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.r[i] = this.r[last];
    this.g[i] = this.g[last];
    this.b[i] = this.b[last];
    this.a[i] = this.a[last];
  }
}

export class PickupPool {
  count = 0;

  readonly x = new Float32Array(MAX_PICKUPS);
  readonly y = new Float32Array(MAX_PICKUPS);
  readonly vx = new Float32Array(MAX_PICKUPS);
  readonly vy = new Float32Array(MAX_PICKUPS);
  readonly value = new Float32Array(MAX_PICKUPS);
  readonly life = new Float32Array(MAX_PICKUPS);
  readonly kind = new Uint8Array(MAX_PICKUPS); // 0=xp, 1=rich xp, 2=heal

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, vx: number, vy: number, value: number, kind: number): void {
    if (this.count >= MAX_PICKUPS) {
      // Merge value into an existing nearby slot so XP is never wasted
      const idx = (Math.random() * this.count) | 0;
      if (this.kind[idx] === 0 && kind === 0) {
        this.value[idx] += value;
        this.kind[idx] = 1;
      }
      return;
    }
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.value[i] = value;
    this.life[i] = 24;
    this.kind[i] = kind;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.value[i] = this.value[last];
    this.life[i] = this.life[last];
    this.kind[i] = this.kind[last];
  }
}

export class TrailPool {
  count = 0;

  readonly x = new Float32Array(MAX_TRAILS);
  readonly y = new Float32Array(MAX_TRAILS);
  readonly angle = new Float32Array(MAX_TRAILS);
  readonly size = new Float32Array(MAX_TRAILS);
  readonly life = new Float32Array(MAX_TRAILS);
  readonly maxLife = new Float32Array(MAX_TRAILS);
  readonly isDash = new Uint8Array(MAX_TRAILS);

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, angle: number, size: number, life: number, isDash: number): void {
    let i: number;
    if (this.count < MAX_TRAILS) {
      i = this.count++;
    } else {
      i = 0;
    }
    this.x[i] = x;
    this.y[i] = y;
    this.angle[i] = angle;
    this.size[i] = size;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.isDash[i] = isDash;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.angle[i] = this.angle[last];
    this.size[i] = this.size[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.isDash[i] = this.isDash[last];
  }
}
