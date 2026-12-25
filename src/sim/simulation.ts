import { SoundSynth } from '../audio/synth.ts';
import { getPhaseConfig, TOTAL_CORES_TO_WIN } from '../config/phases.ts';
import { ThemePalette } from '../config/themes.ts';
import { UPGRADE_DEFS, UpgradeId } from '../config/upgrades.ts';
import {
  BULLET_NEEDLE,
  BULLET_PIERCE,
  BulletPool,
  ENEMY_CORE,
  ENEMY_FAST,
  ENEMY_HEAVY,
  ENEMY_STANDARD,
  EnemyPool,
  FLAG_INFECTED,
  MAX_ENEMIES,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  ParticlePool,
  PickupPool,
  ShockwavePool,
  TrailPool,
} from './pools.ts';
import { GRID_MASK, GRID_SHIFT, SpatialHashGrid } from './spatialHash.ts';

export const ARENA_RADIUS = 2150;
export const PLAYER_RADIUS = 13;

export type GameMode = 'title' | 'playing' | 'levelup' | 'paused' | 'victory' | 'gameover';

export interface InputState {
  moveX: number;
  moveY: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  useMouseAim: boolean;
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

export interface BuildLevels {
  contagion: number;
  pierce: number;
  blades: number;
  chainAmp: number;
  multishot: number;
  fireRate: number;
  dashWave: number;
  magnet: number;
  hull: number;
  overdrive: number;
}

const MAX_DETONATIONS_PER_FRAME = 140;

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
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  viewHalfW = 640;
  viewHalfH = 360;

  // Progression
  level = 1;
  xp = 0;
  xpToNext = 55;
  kills = 0;
  phaseIndex = 0;
  coresDestroyed = 0;
  coreCountdown = 38;
  activeCoreIndex = -1;

  // Chain & Overdrive
  chainCount = 0;
  maxChain = 0;
  chainTimer = 0;
  chainMaxTimer = 3.2;
  overdriveCharge = 0; // 0..100
  overdriveActive = false;
  overdriveTimer = 0;
  overdriveDuration = 10;

  // Spawning accumulators
  private spawnAccum = 0;
  private wallTimer = 3.0;
  private demoDashTimer = 3.2;
  private demoAimAngle = 0;
  private pendingCorePulse = false;
  private pendingCorePulseX = 0;
  private pendingCorePulseY = 0;

  // Event callbacks for UI
  onLevelUpChoices: ((choices: UpgradeId[]) => void) | null = null;
  onRunEnded: ((won: boolean) => void) | null = null;
  onBanner: ((title: string, subtitle: string) => void) | null = null;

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

  readonly build: BuildLevels = {
    contagion: 1,
    pierce: 1,
    blades: 1,
    chainAmp: 0,
    multishot: 0,
    fireRate: 0,
    dashWave: 0,
    magnet: 0,
    hull: 0,
    overdrive: 0,
  };

  // Fixed-capacity pools & spatial hash
  readonly grid = new SpatialHashGrid(MAX_ENEMIES);
  readonly enemies = new EnemyPool();
  readonly bullets = new BulletPool();
  readonly particles = new ParticlePool();
  readonly shockwaves = new ShockwavePool();
  readonly pickups = new PickupPool();
  readonly trails = new TrailPool();

  // Pre-allocated scratch buffers (zero GC)
  private readonly detonateQueue = new Int32Array(MAX_DETONATIONS_PER_FRAME);
  private readonly bladeX = new Float32Array(12);
  private readonly bladeY = new Float32Array(12);
  private bladeCountActive = 0;
  private bladeRadiusActive = 76;

  private readonly audio: SoundSynth;
  private theme: ThemePalette;

  constructor(audio: SoundSynth, initialTheme: ThemePalette) {
    this.audio = audio;
    this.theme = initialTheme;
    this.startTitleDemo();
  }

  setTheme(theme: ThemePalette): void {
    this.theme = theme;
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

  startTitleDemo(): void {
    this.resetCommon();
    this.mode = 'title';
    this.build.contagion = 1;
    this.build.pierce = 2;
    this.build.blades = 3;
    this.build.multishot = 1;
    this.build.fireRate = 1;
    this.overdriveCharge = 68;
    this.wallTimer = 1.8;
    // Seed a rich surrounding neon tidal swarm visible immediately around the title card
    this.seedInitialSwarm(1800, 170, 960);
  }

  startNewRun(): void {
    this.resetCommon();
    this.mode = 'playing';
    this.wallTimer = 2.6;
    this.seedInitialSwarm(480, 260, 820);
    this.onBanner?.('01 初潮', '破冰行动启动 · 击破五枚潮核');
  }

  continueEndless(): void {
    this.endless = true;
    this.mode = 'playing';
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
    this.player.invulnTimer = 1.6;
    const phase = getPhaseConfig(this.phaseIndex);
    this.coreCountdown = phase.coreDelay;
    this.onBanner?.(phase.label, '进入无尽深潜 · 潮群密度无上限攀升');
  }

  private resetCommon(): void {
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
    this.xpToNext = 52;
    this.kills = 0;
    this.phaseIndex = 0;
    this.coresDestroyed = 0;
    this.coreCountdown = getPhaseConfig(0).coreDelay;
    this.activeCoreIndex = -1;

    this.chainCount = 0;
    this.maxChain = 0;
    this.chainTimer = 0;
    this.chainMaxTimer = 3.2;
    this.overdriveCharge = 0;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.overdriveDuration = 10;

    this.spawnAccum = 0;
    this.wallTimer = 4.5;
    this.pendingCorePulse = false;

    this.player.x = 0;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = -Math.PI * 0.5;
    this.player.hp = 100;
    this.player.maxHp = 100;
    this.player.invulnTimer = 1.2;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashMaxCooldown = 2.2;
    this.player.dashDirX = 1;
    this.player.dashDirY = 0;
    this.player.fireTimer = 0;
    this.player.bladeAngle = 0;
    this.player.trailTimer = 0;
    this.player.hitFlash = 0;

    this.build.contagion = 1;
    this.build.pierce = 1;
    this.build.blades = 1;
    this.build.chainAmp = 0;
    this.build.multishot = 0;
    this.build.fireRate = 0;
    this.build.dashWave = 0;
    this.build.magnet = 0;
    this.build.hull = 0;
    this.build.overdrive = 0;

    this.enemies.clear();
    this.bullets.clear();
    this.particles.clear();
    this.shockwaves.clear();
    this.pickups.clear();
    this.trails.clear();
    this.grid.clear();
  }

  private seedInitialSwarm(count: number, minR: number, maxR: number): void {
    const phase = getPhaseConfig(this.phaseIndex);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const roll = Math.random();
      let kind = ENEMY_STANDARD;
      let size = 10 + Math.random() * 4.5;
      let hp = phase.enemyHp;
      let spd = phase.enemySpeed * (0.9 + Math.random() * 0.25);
      if (roll < phase.fastChance) {
        kind = ENEMY_FAST;
        size = 8.5 + Math.random() * 2.5;
        hp *= 0.72;
        spd *= 1.32;
      } else if (roll < phase.fastChance + phase.heavyChance) {
        kind = ENEMY_HEAVY;
        size = 15.5 + Math.random() * 3;
        hp *= 2.3;
        spd *= 0.78;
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
        (Math.random() - 0.5) * 3.2,
      );
    }
  }

  applyUpgrade(id: UpgradeId): void {
    this.build[id] += 1;
    if (id === 'hull') {
      this.player.maxHp += 25;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
    } else if (id === 'dashWave') {
      this.player.dashMaxCooldown = Math.max(0.95, 2.2 * Math.pow(0.85, this.build.dashWave));
    } else if (id === 'chainAmp') {
      this.chainMaxTimer = 3.2 + this.build.chainAmp * 0.7;
    } else if (id === 'overdrive') {
      this.overdriveDuration = 10 + this.build.overdrive * 1.8;
    }
    if (this.mode === 'levelup') {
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
    this.shockwaves.spawn(this.player.x, this.player.y, 20, 420, 26, 0.48, c[0], c[1], c[2], 1.0);
    this.carveShockwave(this.player.x, this.player.y, 340, 42 + this.level * 5, 580, true);
    this.onBanner?.('深潜过载', '潮涌倍增 · 全武器超频与传染扩容');
    return true;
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
    }

    // 1. Spawn tidal waves & Tide Core before building the spatial hash
    this.updateSpawning(dt, isDemo);

    // 2. Rebuild spatial hash grid from all live enemies (remains 100% valid through step 9)
    this.rebuildSpatialHash();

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

    // 6. Bullets & collision
    this.updateBullets(dt);

    // 7. Contagion fuse detonation pass
    this.updateContagionDetonations(dt);

    // 8. Spread contagion from freshly killed enemies (spatial hash still valid!)
    this.spreadContagionFromDead(isDemo);

    // 9. Move live enemies with fluid separation & player collision (spatial hash still valid!)
    this.updateEnemiesMovement(dt, isDemo);

    // 10. Compact dead enemies, award kills/XP/cores & spawn bursts
    this.sweepDeadEnemies(isDemo);

    // 11. Spawn any deferred Tide Core escort rings safely after compaction
    if (this.pendingCorePulse) {
      this.pendingCorePulse = false;
      const phase = getPhaseConfig(this.phaseIndex);
      for (let esc = 0; esc < 14; esc++) {
        const ea = (esc / 14) * Math.PI * 2 + this.simTime;
        this.spawnSingleEnemy(
          this.pendingCorePulseX + Math.cos(ea) * 76,
          this.pendingCorePulseY + Math.sin(ea) * 76,
          phase,
        );
      }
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
      this.carveShockwave(p.x, p.y, 190, 48, 520, true);
    }

    p.trailTimer -= dt;
    if (p.trailTimer <= 0) {
      p.trailTimer = 0.032;
      this.trails.spawn(p.x, p.y, p.angle, 14, 0.28, 0);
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
      const sw = this.theme.playerGlow;
      const waveR = 135 + this.build.dashWave * 36;
      this.shockwaves.spawn(p.x, p.y, 14, waveR, 14, 0.28, sw[0], sw[1], sw[2], 0.92);
      this.carveShockwave(
        p.x,
        p.y,
        waveR,
        (28 + this.build.dashWave * 18) * this.getChainDamageBonus(),
        520,
        this.build.dashWave >= 1,
      );
    }

    const baseSpeed = (305 + this.build.hull * 10) * (this.overdriveActive ? 1.18 : 1.0);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = 980;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      this.carveShockwave(
        p.x,
        p.y,
        74 + this.build.dashWave * 14,
        (22 + this.build.dashWave * 14) * this.getChainDamageBonus(),
        460,
        this.build.dashWave >= 2,
      );

      // Dash exit shockwave
      if (p.dashTimer <= 0) {
        const endR = 165 + this.build.dashWave * 42;
        const c = this.theme.shockwaveColor;
        this.shockwaves.spawn(p.x, p.y, 16, endR, 16, 0.32, c[0], c[1], c[2], 0.95);
        this.carveShockwave(
          p.x,
          p.y,
          endR,
          (32 + this.build.dashWave * 22) * this.getChainDamageBonus(),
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

    // Aiming: mouse cursor if active, otherwise smart auto-aim
    if (input.useMouseAim) {
      const adx = input.mouseWorldX - p.x;
      const ady = input.mouseWorldY - p.y;
      if (adx * adx + ady * ady > 9) {
        p.angle = Math.atan2(ady, adx);
      }
    } else {
      p.angle = this.findAutoAimAngle(p.x, p.y, p.angle);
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
        p.dashTimer > 0 ? 18 : 13,
        p.dashTimer > 0 ? 0.3 : 0.22,
        p.dashTimer > 0 ? 1 : 0,
      );
    }
  }

  private findAutoAimAngle(px: number, py: number, fallbackAngle: number): number {
    // Prioritize active Tide Core if within range, otherwise nearest enemy
    const n = this.enemies.count;
    if (n === 0) return fallbackAngle;

    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const kind = this.enemies.kind;

    if (this.activeCoreIndex >= 0 && this.activeCoreIndex < n && kind[this.activeCoreIndex] === ENEMY_CORE) {
      const cdx = ex[this.activeCoreIndex] - px;
      const cdy = ey[this.activeCoreIndex] - py;
      if (cdx * cdx + cdy * cdy < 720 * 720) {
        return Math.atan2(cdy, cdx);
      }
    }

    let bestDistSq = 680 * 680;
    let bestAngle = fallbackAngle;
    // Sample stride so even with 20k enemies auto-aim takes microseconds
    const stride = n > 1200 ? (n / 600) | 0 : 1;
    for (let i = 0; i < n; i += stride) {
      const dx = ex[i] - px;
      const dy = ey[i] - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestAngle = Math.atan2(dy, dx);
      }
    }
    return bestAngle;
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
    const phase = getPhaseConfig(isDemo ? 2 : this.phaseIndex);

    // Tide Core countdown (active game only)
    if (!isDemo && this.activeCoreIndex < 0) {
      this.coreCountdown -= dt;
      if (this.coreCountdown <= 0) {
        this.spawnTideCore(phase.coreHp, phase.coreSpeed);
      }
    }

    const densityBoost = this.overdriveActive ? 1.85 : 1.0;
    const targetCap = Math.min(
      MAX_ENEMIES - 256,
      isDemo ? 3800 : Math.round(phase.targetCount * densityBoost),
    );

    if (this.enemies.count < targetCap) {
      const rate = (isDemo ? 480 : phase.spawnPerSec) * (this.overdriveActive ? 2.15 : 1.0);
      this.spawnAccum += rate * dt;
      const toSpawn = Math.min(220, this.spawnAccum | 0);
      if (toSpawn > 0) {
        this.spawnAccum -= toSpawn;
        this.spawnEdgeCluster(toSpawn, phase);
      }
    }

    // Periodic Tidal Wall surges
    this.wallTimer -= dt * (this.overdriveActive ? 1.65 : 1.0);
    if (this.wallTimer <= 0) {
      this.wallTimer = isDemo ? 3.2 : phase.wallInterval;
      const count = Math.min(
        MAX_ENEMIES - 128 - this.enemies.count,
        Math.round((isDemo ? 420 : phase.wallCount) * (this.overdriveActive ? 1.45 : 1.0)),
      );
      if (count > 24) {
        this.spawnTidalWall(count, phase);
      }
    }
  }

  private spawnEdgeCluster(count: number, phase: ReturnType<typeof getPhaseConfig>): void {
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
      this.spawnSingleEnemy(sx, sy, phase);
    }
  }

  private spawnTidalWall(count: number, phase: ReturnType<typeof getPhaseConfig>): void {
    const dirAngle = Math.random() * Math.PI * 2;
    const baseDist = Math.hypot(this.viewHalfW, this.viewHalfH) + 160;
    const rows = 5;
    const cols = Math.max(12, Math.floor(count / rows));
    const arcWidth = 1.25;

    for (let r = 0; r < rows; r++) {
      const dist = baseDist + r * 26;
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
        this.spawnSingleEnemy(sx, sy, phase);
      }
    }
  }

  private spawnSingleEnemy(x: number, y: number, phase: ReturnType<typeof getPhaseConfig>): void {
    const roll = Math.random();
    let kind = ENEMY_STANDARD;
    let size = 10 + Math.random() * 4.5;
    let hp = phase.enemyHp;
    let spd = phase.enemySpeed * (0.9 + Math.random() * 0.25);

    if (roll < phase.fastChance) {
      kind = ENEMY_FAST;
      size = 8.4 + Math.random() * 2.4;
      hp *= 0.72;
      spd *= 1.34;
    } else if (roll < phase.fastChance + phase.heavyChance) {
      kind = ENEMY_HEAVY;
      size = 15.5 + Math.random() * 3.2;
      hp *= 2.35;
      spd *= 0.78;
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
      (Math.random() - 0.5) * 3.6,
    );
  }

  private spawnTideCore(coreHp: number, coreSpeed: number): void {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.hypot(this.viewHalfW, this.viewHalfH) + 140;
    let sx = this.player.x + Math.cos(a) * dist;
    let sy = this.player.y + Math.sin(a) * dist;
    const d = Math.hypot(sx, sy);
    if (d > ARENA_RADIUS - 110) {
      const s = (ARENA_RADIUS - 110) / d;
      sx *= s;
      sy *= s;
    }

    const idx = this.enemies.spawn(
      sx,
      sy,
      0,
      0,
      54,
      coreHp,
      coreSpeed,
      ENEMY_CORE,
      0.5,
      0,
      0.9,
    );
    if (idx >= 0) {
      this.activeCoreIndex = idx;
      this.audio.playCoreSpawn();
      this.addTrauma(0.32);
      const c = this.theme.coreOuter;
      this.shockwaves.spawn(sx, sy, 28, 340, 22, 0.65, c[0], c[1], c[2], 1.0);
      const phase = getPhaseConfig(this.phaseIndex);
      this.onBanner?.('潮核降临', `${phase.label} 装甲潮核已切入战区`);
    }
  }

  private updateWeapons(dt: number, _input: InputState, isDemo: boolean): void {
    const p = this.player;

    // 1. Primary neon needle & piercing beam volleys
    const rateMult =
      Math.pow(1.2, this.build.fireRate) *
      (this.overdriveActive ? 1.6 + this.build.overdrive * 0.08 : 1.0);
    const fireInterval = Math.max(0.055, 0.21 / rateMult);

    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      p.fireTimer = fireInterval;
      this.fireVolley(isDemo);
    }

    // 2. Orbiting plasma spinning blades
    const blades = this.build.blades;
    this.bladeCountActive = Math.min(12, blades);
    if (blades > 0) {
      const orbitR = 76 + Math.min(64, (blades - 1) * 9);
      this.bladeRadiusActive = orbitR;
      const rotSpeed = (3.4 + blades * 0.34) * (this.overdriveActive ? 1.35 : 1.0);
      p.bladeAngle += rotSpeed * dt;

      const bladeHitR = 24 + blades * 1.4;
      const bladeDmg = (34 + blades * 15) * this.getChainDamageBonus() * dt * 11;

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
    const count = 1 + this.build.multishot * 2;
    const spreadStep = count > 1 ? Math.min(0.14, 0.42 / count) : 0;
    const speed = (1080 + this.build.fireRate * 90 + this.build.pierce * 45) * (this.overdriveActive ? 1.15 : 1.0);
    const pierceLv = this.build.pierce;
    const isHeavyBeam = pierceLv >= 3 || this.overdriveActive;
    const pierceCount = 1 + pierceLv * 2 + (pierceLv >= 4 ? (pierceLv - 3) : 0) + (this.overdriveActive ? 3 : 0);
    const baseDmg = (18 + pierceLv * 5 + this.level * 1.4) * this.getChainDamageBonus();
    const coreBonus = 1 + pierceLv * 0.22;
    const length = isHeavyBeam ? 44 + pierceLv * 4 : 30 + pierceLv * 2;
    const width = isHeavyBeam ? 6.2 + pierceLv * 0.55 : 4.4;

    const half = (count - 1) * 0.5;
    for (let i = 0; i < count; i++) {
      const a = p.angle + (i - half) * spreadStep;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = p.x + ca * 18;
      const sy = p.y + sa * 18;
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
      this.audio.playShot(isHeavyBeam);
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

      // Check 2 sample points along fast bullet segment (midpoint + tip)
      const bWidth = b.width[i] * 0.75;
      let removed = false;

      for (let sub = 0; sub < 2 && !removed; sub++) {
        const px = sub === 0 ? (prevX + nx) * 0.5 : nx;
        const py = sub === 0 ? (prevY + ny) * 0.5 : ny;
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
                const hitR = esize[e] * 0.78 + bWidth;
                const dx = ex[e] - px;
                const dy = ey[e] - py;
                if (dx * dx + dy * dy <= hitR * hitR) {
                  const dmg =
                    ekind[e] === ENEMY_CORE ? b.damage[i] * b.coreBonus[i] : b.damage[i];
                  ehp[e] -= dmg;
                  eflash[e] = 1.0;
                  b.lastHitId[i] = eid[e];

                  // Crisp impact sparks
                  if (this.particles.count < 14000) {
                    const col =
                      b.kind[i] === BULLET_PIERCE
                        ? this.theme.bulletPierce
                        : this.theme.bulletPrimary;
                    const a = b.angle[i] + (Math.random() - 0.5) * 1.4;
                    const spd = 120 + Math.random() * 180;
                    this.particles.spawn(
                      px,
                      py,
                      Math.cos(a) * spd,
                      Math.sin(a) * spd,
                      a,
                      0,
                      5.5,
                      0.18,
                      col[0],
                      col[1],
                      col[2],
                      0.95,
                      PARTICLE_SPARK,
                    );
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
                evx[e] += dx * invD * knockback;
                evy[e] += dy * invD * knockback;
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
    const baseBlast = (26 + this.build.contagion * 16 + this.level * 2.2) * this.getChainDamageBonus();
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
      (64 + this.build.contagion * 12) * (this.overdriveActive ? 1.38 : 1.0);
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
        this.audio.playContagionPop(gen);
      }
    }
  }

  private spreadContagionFromDead(isDemo: boolean): void {
    if (this.build.contagion <= 0) return;
    const e = this.enemies;
    const n = e.count;
    const spreadR =
      (58 + this.build.contagion * 11) * (this.overdriveActive ? 1.38 : 1.0);
    const spreadR2 = spreadR * spreadR;
    const spreadLimit = Math.min(5, 1 + this.build.contagion);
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

      killsThisFrame++;

      // Burst shards (budgeted so 500-kill chain cascades stay crisp at 60fps)
      if (particleBudget > 0) {
        const shards = kind === ENEMY_CORE ? 42 : wasInfected ? 4 : 2;
        const col =
          kind === ENEMY_CORE
            ? this.theme.coreInner
            : wasInfected
              ? this.theme.enemyInfected
              : e.colorMix[i] > 0.5
                ? this.theme.enemySecondary
                : this.theme.enemyPrimary;
        for (let s = 0; s < shards && particleBudget > 0; s++) {
          particleBudget--;
          const a = Math.random() * Math.PI * 2;
          const spd = (kind === ENEMY_CORE ? 220 : 90) + Math.random() * 240;
          this.particles.spawn(
            x,
            y,
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            Math.random() * Math.PI * 2,
            (Math.random() - 0.5) * 10,
            kind === ENEMY_CORE ? 11 : 4.5 + Math.random() * 3.5,
            kind === ENEMY_CORE ? 0.62 : 0.28 + Math.random() * 0.16,
            col[0],
            col[1],
            col[2],
            0.95,
            s % 2 === 0 ? PARTICLE_SHARD : PARTICLE_SPARK,
          );
        }
      }

      if (!isDemo) {
        if (kind === ENEMY_CORE) {
          coreShattered = true;
          coreX = x;
          coreY = y;
        } else {
          // Drop XP crystals (aggregate slightly when enemy counts are huge)
          const dropChance = e.count > 4000 ? 0.22 : e.count > 1500 ? 0.42 : 0.65;
          if (Math.random() < dropChance) {
            const xpVal = (kind === ENEMY_HEAVY ? 14 : 6) / dropChance;
            const a = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 65;
            this.pickups.spawn(
              x,
              y,
              Math.cos(a) * spd,
              Math.sin(a) * spd,
              xpVal,
              kind === ENEMY_HEAVY ? 1 : 0,
            );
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
      const chainGain = killsThisFrame * (this.overdriveActive ? 2 : 1);
      this.chainCount += chainGain;
      if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
      this.chainTimer = this.chainMaxTimer;

      if (!isDemo) {
        this.audio.playChainPop(this.chainCount);
        if (!this.overdriveActive) {
          const chargeRate =
            (0.42 + this.build.chainAmp * 0.08) * Math.pow(1.24, this.build.overdrive);
          this.overdriveCharge = Math.min(100, this.overdriveCharge + killsThisFrame * chargeRate);
        }
      }
    }

    if (coreShattered && !isDemo) {
      this.handleCoreShattered(coreX, coreY);
    }
  }

  private handleCoreShattered(cx: number, cy: number): void {
    this.coresDestroyed += 1;
    this.phaseIndex += 1;
    this.hitStopTimer = 0.068;
    this.addTrauma(0.68);
    this.audio.playCoreShatter();

    const c1 = this.theme.coreOuter;
    const c2 = this.theme.coreInner;
    this.shockwaves.spawn(cx, cy, 30, 560, 28, 0.58, c1[0], c1[1], c1[2], 1.0);
    this.shockwaves.spawn(cx, cy, 14, 340, 18, 0.42, c2[0], c2[1], c2[2], 1.0);

    // Push & damage surrounding swarm on core explosion (direct linear scan post-compaction)
    this.carveLinearRadius(cx, cy, 360, 120 + this.phaseIndex * 35, 680, true);

    // Shower of rich XP + repair crystal
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 140;
      this.pickups.spawn(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd, 22, 1);
    }
    this.pickups.spawn(cx, cy, 0, 0, 26, 2);

    if (!this.endless && this.coresDestroyed >= TOTAL_CORES_TO_WIN) {
      this.mode = 'victory';
      this.onRunEnded?.(true);
      return;
    }

    const nextPhase = getPhaseConfig(this.phaseIndex);
    this.coreCountdown = nextPhase.coreDelay;
    this.onBanner?.(nextPhase.label, `潮核击破 (${this.coresDestroyed}/${TOTAL_CORES_TO_WIN}) · 下一潮汐逼近`);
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

    let tookDamage = 0;

    for (let i = 0; i < n; i++) {
      if (ehp[i] <= 0) continue;

      if (eflash[i] > 0) {
        const nf = eflash[i] - dt * 6;
        eflash[i] = nf > 0 ? nf : 0;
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
      const targetSpd = espd[i] * surgeSpeedMult;

      // Subtle oceanic swirl component makes hordes move like living currents
      const swirl = kind === ENEMY_CORE ? 0.06 : 0.22 * swirlDir;
      const desVx = (nx - ny * swirl) * targetSpd;
      const desVy = (ny + nx * swirl) * targetSpd;

      let vx = evx[i] * damp + (desVx - evx[i] * damp) * steerBlend;
      let vy = evy[i] * damp + (desVy - evy[i] * damp) * steerBlend;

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

      vx += sepX * dt * 16;
      vy += sepY * dt * 16;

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
      eang[i] += eav[i] * dt;

      // Tide Core periodic pulse & deferred escort spawn
      if (kind === ENEMY_CORE && !isDemo) {
        e.corePulseTimer[i] -= dt;
        if (e.corePulseTimer[i] <= 0) {
          e.corePulseTimer[i] = 4.6;
          const col = this.theme.coreOuter;
          this.shockwaves.spawn(nxPos, nyPos, 48, 280, 14, 0.45, col[0], col[1], col[2], 0.9);
          this.pendingCorePulse = true;
          this.pendingCorePulseX = nxPos;
          this.pendingCorePulseY = nyPos;
        }
      }

      // Player collision check
      if (!isDemo && this.player.invulnTimer <= 0) {
        const hitDist = PLAYER_RADIUS + mySize * 0.52;
        if (d2 < hitDist * hitDist) {
          tookDamage = Math.max(tookDamage, kind === ENEMY_CORE ? 22 : kind === ENEMY_HEAVY ? 14 : 9);
        }
      }
    }

    if (tookDamage > 0 && !isDemo) {
      this.damagePlayer(tookDamage);
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.72;
    p.hitFlash = 1.0;
    this.addTrauma(0.45);
    this.audio.playPlayerHit();

    // Chain penalty on getting hit
    this.chainCount = Math.floor(this.chainCount * 0.5);

    // Defensive knockback wave so player isn't trapped inside a solid wall
    const sw = this.theme.overdriveAura;
    this.shockwaves.spawn(p.x, p.y, 14, 185, 14, 0.28, sw[0], sw[1], sw[2], 0.9);
    this.carveShockwave(p.x, p.y, 175, 18, 620, false);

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
    const magnetR = 135 * Math.pow(1.38, this.build.magnet);
    const magnetR2 = magnetR * magnetR;
    const xpMult = Math.pow(1.15, this.build.magnet);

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
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + pk.value[i]);
        } else {
          this.addXp(pk.value[i] * xpMult);
        }
        this.audio.playPickup();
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
      this.xpToNext = Math.round(52 * Math.pow(1.24, this.level - 1) + this.level * 18);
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

  private rollUpgradeChoices(): UpgradeId[] {
    const eligible = UPGRADE_DEFS.filter((u) => this.build[u.id] < u.maxLevel);
    if (eligible.length <= 3) {
      return eligible.map((u) => u.id);
    }

    // Guarantee at least 1 core build path card if any core path is still upgradable
    const cores = eligible.filter((u) => u.track === 'core');
    const chosen: UpgradeId[] = [];

    if (cores.length > 0) {
      const pick = cores[(Math.random() * cores.length) | 0];
      chosen.push(pick.id);
    }

    const pool = eligible.filter((u) => !chosen.includes(u.id));
    while (chosen.length < 3 && pool.length > 0) {
      const idx = (Math.random() * pool.length) | 0;
      chosen.push(pool[idx].id);
      pool.splice(idx, 1);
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
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);
      const mag = this.shakeTrauma * this.shakeTrauma * 14;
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
