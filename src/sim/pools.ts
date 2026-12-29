export const MAX_ENEMIES = 24576;
export const MAX_BULLETS = 4096;
export const MAX_PARTICLES = 16384;
export const MAX_SHOCKWAVES = 160;
export const MAX_PICKUPS = 4096;
export const MAX_GROUND_MEDKITS = 6;
export const MAX_GROUND_XP_ORBS = 90;
export const MAX_TRAILS = 48;
export const MAX_ENEMY_TETHERS = 256;
export const MAX_PRISM_MINES = 96;

// Original 6 + Mite + Sniper
export const ENEMY_STANDARD = 0; // 游弋方阵 (Square Swarm)
export const ENEMY_FAST = 1; // 掠袭锋刃 (Dart Striker)
export const ENEMY_HEAVY = 2; // 重甲壁垒 (Hex Bastion)
export const ENEMY_CORE = 3; // 巨型首领核心 (Wave Boss)
export const ENEMY_SPLITTER = 4; // 裂变母晶 (Splitter Matrix)
export const ENEMY_PULSE = 5; // 引力脉动环 (Pulse Vortex)
export const ENEMY_MITE = 6; // 裂变碎屑 (Fast Homing Shard-Mite)
export const ENEMY_SNIPER = 7; // 棱镜狙击手 (Prism Sniper)

// 6 Brand-New Geometric Enemy Archetypes (12 Total Distinct Shapes!)
export const ENEMY_STEALTH_KITE = 8; // 隐翼幽楔 (Elongated Kite - Cloaked Burst)
export const ENEMY_AEGIS_PENTAGON = 9; // 圣盾五棱 (Pentagon - Projects Ally Shield Links)
export const ENEMY_SPIRAL_CROSS = 10; // 涡轮星梭 (Rotating 4-Blade Cross - Spiral Orbs)
export const ENEMY_OCTO_HIVE = 11; // 裂巢八面 (Octagon Carrier - Hatches Triangle Swarmers)
export const ENEMY_SAW_CHARGER = 12; // 锯齿爆楔 (Spiked Star Wheel - Line Charge + Death Ring)
export const ENEMY_TWIN_ORBIT = 13; // 双星连体 (Twin Linked Diamonds - Orbiting Laser Tether)

// +4 Brand-New Geometric Enemies (17 Total Non-Boss Archetypes!)
export const ENEMY_PRISM_MINELAYER = 14; // 棱晶布雷舰 (Diamond Wing Carrier - Lays Prism Mines)
export const ENEMY_PHASE_BLINKER = 15; // 相移跃迁体 (Dual-Ring Phase Jumper - Telegraph Blink + 3-Bolt Burst)
export const ENEMY_GRAV_ANCHOR = 16; // 引力锚核 (12-Edge Gravity Pillar - Golden Pull Field + Reverse Blast)
export const ENEMY_NOVA_BEACON = 17; // 超新星信标 (4-Point Star Pylon - Charges 8-Way Volley, 3x Bonus Drop)

export const FLAG_INFECTED = 1;
export const FLAG_AEGIS_SHIELDED = 2;

// Elite enemy affix kinds (stored in EnemyPool.eliteAffix)
export const ELITE_AFFIX_NONE = 0; // 无词缀
export const ELITE_AFFIX_FRENZY = 1; // 狂暴加速 (Frenzy Haste)
export const ELITE_AFFIX_FORTIFIED = 2; // 护盾增厚 (Fortified Shield)
export const ELITE_AFFIX_SPLITTER = 3; // 分裂核心 (Splitter Core)
export const ELITE_AFFIX_BOUNTY = 4; // 赏金裂晶 (Bounty Crystal)

// Bipolar phase polarity constants (stored in EnemyPool.polarity & EnemyBulletPool.polarity)
export const POLARITY_NONE = 0; // 无极性常规单位/弹幕
export const POLARITY_SOLAR = 1; // 阳极·炽光相：暖金/炽红
export const POLARITY_ASTRAL = 2; // 阴极·寒晶相：冰青/星蓝

export const BULLET_NEEDLE = 0;
export const BULLET_PIERCE = 1;

// Player weapon projectile kinds (stored in BulletPool.weaponKind)
export const WEAPON_NEEDLE = 0; // 标准折光针 (Standard Prism Needle)
export const WEAPON_SCATTER = 1; // 霰弹弹丸 (Scatter Pellet)
export const WEAPON_CANNON = 2; // 聚能重炮 (Charged Heavy Cannon)
export const WEAPON_BOOMERANG = 3; // 回旋光轮 (Boomerang Chakram)
export const WEAPON_BLADE_WAVE = 4; // 刃波 (Crescent Blade Wave)
export const WEAPON_REFRACT_BEAM = 5; // 折光反弹束 (Refracted Prism Beam)
export const WEAPON_COUNTER_LANCE = 6; // 双极反击光矛 (Homing Bipolar Counter-Lance)

// BulletPool.flags bitmask
export const BULLET_FLAG_REFRACTED = 1; // Bit 0: already refracted by a Refract Pillar
export const BULLET_FLAG_RETURNING = 2; // Bit 1: boomerang returning toward player
export const BULLET_FLAG_CRIT = 4; // Bit 2: critical-hit projectile
export const BULLET_FLAG_HOMING = 8; // Bit 3: lightweight auto-homing steering

export const PARTICLE_SHARD = 0;
export const PARTICLE_SPARK = 1;
export const PARTICLE_GLOW = 2;
export const PARTICLE_DEBRIS = 3; // 旋飞几何甲片残骸 (Rotating Armor Plate Debris)

export const TETHER_AEGIS = 0; // Pale cyan shield link from Aegis Pentagon to ally
export const TETHER_TWIN = 1; // Dangerous crimson-magenta laser between Twin Orbit pair

export class EnemyTetherPool {
  count = 0;
  readonly x1 = new Float32Array(MAX_ENEMY_TETHERS);
  readonly y1 = new Float32Array(MAX_ENEMY_TETHERS);
  readonly x2 = new Float32Array(MAX_ENEMY_TETHERS);
  readonly y2 = new Float32Array(MAX_ENEMY_TETHERS);
  readonly kind = new Uint8Array(MAX_ENEMY_TETHERS);

  clear(): void {
    this.count = 0;
  }

  push(x1: number, y1: number, x2: number, y2: number, kind: number): void {
    if (this.count >= MAX_ENEMY_TETHERS) return;
    const i = this.count++;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.x2[i] = x2;
    this.y2[i] = y2;
    this.kind[i] = kind;
  }
}

export class PrismMinePool {
  count = 0;
  readonly x = new Float32Array(MAX_PRISM_MINES);
  readonly y = new Float32Array(MAX_PRISM_MINES);
  readonly fuse = new Float32Array(MAX_PRISM_MINES);
  readonly maxFuse = new Float32Array(MAX_PRISM_MINES);
  readonly radius = new Float32Array(MAX_PRISM_MINES);
  readonly ownerId = new Int32Array(MAX_PRISM_MINES);

  clear(): void {
    this.count = 0;
  }

  spawn(x: number, y: number, fuse: number, radius: number, ownerId: number): number {
    const i = this.count < MAX_PRISM_MINES ? this.count++ : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.fuse[i] = fuse;
    this.maxFuse[i] = fuse;
    this.radius[i] = radius;
    this.ownerId[i] = ownerId;
    return i;
  }

  swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.fuse[i] = this.fuse[last];
    this.maxFuse[i] = this.maxFuse[last];
    this.radius[i] = this.radius[last];
    this.ownerId[i] = this.ownerId[last];
  }
}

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
  readonly corePulseTimer = new Float32Array(MAX_ENEMIES); // shared action cooldown
  readonly actionState = new Float32Array(MAX_ENEMIES); // telegraph/lunge/cloak state
  readonly partnerId = new Int32Array(MAX_ENEMIES); // linked partner ID for ENEMY_TWIN_ORBIT (-1 if none)
  readonly aegisTimer = new Float32Array(MAX_ENEMIES); // active ally shield reduction timer
  readonly kind = new Uint8Array(MAX_ENEMIES);
  readonly flags = new Uint8Array(MAX_ENEMIES);
  readonly isElite = new Uint8Array(MAX_ENEMIES); // 0=normal, 1=elite
  readonly eliteAffix = new Uint8Array(MAX_ENEMIES); // ELITE_AFFIX_* (0..4)
  readonly shieldHp = new Float32Array(MAX_ENEMIES); // active Boss phase shield or elite shield HP
  readonly polarity = new Uint8Array(MAX_ENEMIES); // POLARITY_* (0=none, 1=solar, 2=astral)

  clear(): void {
    this.count = 0;
    this.isElite.fill(0);
    this.eliteAffix.fill(0);
    this.shieldHp.fill(0);
    this.polarity.fill(POLARITY_NONE);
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
    partnerId = -1,
    isElite = 0,
    eliteAffix = ELITE_AFFIX_NONE,
    shieldHp = 0,
    polarity = POLARITY_NONE,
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
    } else if (kind === ENEMY_STEALTH_KITE) {
      this.corePulseTimer[i] = 1.1 + Math.random() * 1.2;
    } else if (kind === ENEMY_AEGIS_PENTAGON) {
      this.corePulseTimer[i] = 0.6 + Math.random() * 0.8;
    } else if (kind === ENEMY_SPIRAL_CROSS) {
      this.corePulseTimer[i] = 1.6 + Math.random() * 1.4;
    } else if (kind === ENEMY_OCTO_HIVE) {
      this.corePulseTimer[i] = 2.8 + Math.random() * 1.6;
    } else if (kind === ENEMY_SAW_CHARGER) {
      this.corePulseTimer[i] = 1.5 + Math.random() * 1.6;
    } else if (kind === ENEMY_TWIN_ORBIT) {
      this.corePulseTimer[i] = Math.random() * Math.PI * 2; // orbit phase
    } else if (kind === ENEMY_PRISM_MINELAYER) {
      this.corePulseTimer[i] = 1.6 + Math.random() * 1.2;
    } else if (kind === ENEMY_PHASE_BLINKER) {
      this.corePulseTimer[i] = 1.4 + Math.random() * 1.2;
    } else if (kind === ENEMY_GRAV_ANCHOR) {
      this.corePulseTimer[i] = 0.8 + Math.random() * 0.8;
    } else if (kind === ENEMY_NOVA_BEACON) {
      this.corePulseTimer[i] = 2.6 + Math.random() * 1.4;
    } else {
      this.corePulseTimer[i] = 0;
    }
    this.actionState[i] = kind === ENEMY_STEALTH_KITE ? 0.25 : 0; // stealth starts cloaked (0.25 alpha)
    this.partnerId[i] = partnerId;
    this.aegisTimer[i] = 0;
    this.kind[i] = kind;
    this.flags[i] = 0;
    this.isElite[i] = isElite;
    this.eliteAffix[i] = eliteAffix;
    this.shieldHp[i] = shieldHp;
    this.polarity[i] = polarity;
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
    this.partnerId[i] = this.partnerId[last];
    this.aegisTimer[i] = this.aegisTimer[last];
    this.kind[i] = this.kind[last];
    this.flags[i] = this.flags[last];
    this.isElite[i] = this.isElite[last];
    this.eliteAffix[i] = this.eliteAffix[last];
    this.shieldHp[i] = this.shieldHp[last];
    this.polarity[i] = this.polarity[last];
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
  readonly weaponKind = new Uint8Array(MAX_BULLETS); // WEAPON_* (0..6)
  readonly flags = new Uint8Array(MAX_BULLETS); // BULLET_FLAG_* bitmask
  readonly lastHitId = new Int32Array(MAX_BULLETS);

  clear(): void {
    this.count = 0;
    this.weaponKind.fill(0);
    this.flags.fill(0);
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
    weaponKind = WEAPON_NEEDLE,
    flags = 0,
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
    this.weaponKind[i] = weaponKind;
    this.flags[i] = flags;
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
    this.weaponKind[i] = this.weaponKind[last];
    this.flags[i] = this.flags[last];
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
  medkitCount = 0;
  xpOrbCount = 0;

  readonly x = new Float32Array(MAX_PICKUPS);
  readonly y = new Float32Array(MAX_PICKUPS);
  readonly vx = new Float32Array(MAX_PICKUPS);
  readonly vy = new Float32Array(MAX_PICKUPS);
  readonly value = new Float32Array(MAX_PICKUPS);
  readonly life = new Float32Array(MAX_PICKUPS);
  readonly kind = new Uint8Array(MAX_PICKUPS); // 0=xp, 1=rich xp, 2=heal

  countMedkits(): number {
    return this.medkitCount;
  }

  clear(): void {
    this.count = 0;
    this.medkitCount = 0;
    this.xpOrbCount = 0;
  }

  spawn(x: number, y: number, vx: number, vy: number, value: number, kind: number): void {
    // Hard cap ground medkits at MAX_GROUND_MEDKITS (6) to prevent full-screen green cross flooding
    if (kind === 2) {
      if (this.medkitCount >= MAX_GROUND_MEDKITS || this.count >= MAX_PICKUPS) {
        return;
      }
      const i = this.count++;
      this.x[i] = x;
      this.y[i] = y;
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.value[i] = value;
      this.life[i] = 16; // Medkits despawn after 16s if untouched
      this.kind[i] = 2;
      this.medkitCount++;
      return;
    }

    // Aggregate XP orbs once ground XP crystal count exceeds MAX_GROUND_XP_ORBS (90)
    if (this.xpOrbCount >= MAX_GROUND_XP_ORBS || this.count >= MAX_PICKUPS) {
      let bestRichIdx = -1;
      let bestRichDistSq = Infinity;
      let bestAnyIdx = -1;
      let bestAnyDistSq = Infinity;
      for (let k = 0; k < this.count; k++) {
        const pkKind = this.kind[k];
        if (pkKind === 2) continue;
        const dx = this.x[k] - x;
        const dy = this.y[k] - y;
        const dSq = dx * dx + dy * dy;
        if (pkKind === 1) {
          if (dSq < bestRichDistSq) {
            bestRichDistSq = dSq;
            bestRichIdx = k;
          }
        }
        if (dSq < bestAnyDistSq) {
          bestAnyDistSq = dSq;
          bestAnyIdx = k;
        }
      }
      const targetIdx = bestRichIdx >= 0 ? bestRichIdx : bestAnyIdx;
      if (targetIdx >= 0) {
        this.value[targetIdx] += value;
        this.kind[targetIdx] = 1;
        if (this.life[targetIdx] < 20) this.life[targetIdx] = 20;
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
    this.xpOrbCount++;
  }

  swapRemove(i: number): void {
    if (this.kind[i] === 2) {
      if (this.medkitCount > 0) this.medkitCount--;
    } else if (this.xpOrbCount > 0) {
      this.xpOrbCount--;
    }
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
