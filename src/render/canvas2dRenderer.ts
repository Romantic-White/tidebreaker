import { HullId } from '../config/challenges.ts';
import { getSectorChapterIndex, SECTOR_CHAPTERS } from '../config/encounters.ts';
import { RGBA, ThemePalette } from '../config/themes.ts';
import { VisualIntensity } from '../storage/records.ts';
import {
  computeEffectiveCameraZoom,
  DEFAULT_VISUAL_SETTINGS,
  sanitizeVisualSettings,
  VISUAL_PRESETS,
  VisualSettings,
} from '../storage/visualSettings.ts';
import {
  ArenaFeaturePool,
  FEATURE_BEACON,
  FEATURE_DROP_POD,
  FEATURE_FLAG_HIT_FLASH,
  FEATURE_FLAG_PLAYER_INSIDE,
  FEATURE_REFRACT_PILLAR,
  FEATURE_SLIPSTREAM,
  FEATURE_STATE_ACTIVE,
  FEATURE_STATE_COOLDOWN,
  FEATURE_STATE_TELEGRAPH,
  FEATURE_VOID_RIFT,
} from '../sim/arenaFeatures.ts';
import { DamageNumberPool } from '../sim/damageNumbers.ts';
import {
  BULLET_FLAG_RETURNING,
  BULLET_PIERCE,
  ELITE_AFFIX_BOUNTY,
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
  ENEMY_STEALTH_KITE,
  ENEMY_TWIN_ORBIT,
  FLAG_INFECTED,
  PARTICLE_DEBRIS,
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  POLARITY_ASTRAL,
  POLARITY_NONE,
  POLARITY_SOLAR,
  TETHER_TWIN,
  WEAPON_BLADE_WAVE,
  WEAPON_BOOMERANG,
  WEAPON_CANNON,
  WEAPON_COUNTER_LANCE,
  WEAPON_REFRACT_BEAM,
  WEAPON_SCATTER,
} from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { renderDamageOverlayToContext } from './damageOverlay.ts';
import { IRenderer } from './renderer.ts';
import { ELEMENTAL_PALETTES, renderVfxCanvas2D, resolveElementalRippleColor } from './vfxRendererExt.ts';
import {
  buildHarmonizedEnemyPalette,
  ELITE_AFFIX_RGB,
  RenderableEnemyBullets,
  RenderableTelegraphs,
  RenderExtras,
} from './webglRenderer.ts';

type SimulationWithRenderExtras = GameSimulation & {
  enemyTelegraphs?: RenderableTelegraphs;
  enemyBullets?: RenderableEnemyBullets;
  arenaFeatures?: ArenaFeaturePool;
  damageNumbers?: DamageNumberPool;
  bossIntroTimer?: number;
  bossIntroMax?: number;
  bossIntroX?: number;
  bossIntroY?: number;
  bossDeathTimer?: number;
  bossDeathX?: number;
  bossDeathY?: number;
  phaseShieldLayers?: number;
  grazeFlashTimer?: number;
  musicBeatPhase?: number;
  playerPolarity?: number;
  polarityShiftFlashTimer?: number;
  activeChapterIndex?: number;
  muzzleFlashTimer?: number;
  perfectDashFlashTimer?: number;
  bossStaggerTimer?: number;
};

type VisualSettingsWithDamageToggle = VisualSettings & {
  showDamageNumbers?: boolean;
};

const ELITE_AFFIX_CSS: readonly string[] = Array.from({ length: 5 }, (_, idx) => {
  const o = idx * 3;
  return `rgba(${(ELITE_AFFIX_RGB[o] * 255) | 0},${(ELITE_AFFIX_RGB[o + 1] * 255) | 0},${(ELITE_AFFIX_RGB[o + 2] * 255) | 0},0.96)`;
});

function rgbaStr(c: RGBA, alphaOverride?: number): string {
  const a = alphaOverride !== undefined ? alphaOverride : c[3];
  return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a.toFixed(3)})`;
}

function rgbFloatStr(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.min(255, Math.max(0, (r * 255) | 0))},${Math.min(255, Math.max(0, (g * 255) | 0))},${Math.min(255, Math.max(0, (b * 255) | 0))},${a.toFixed(3)})`;
}

function traceHullSilhouette(ctx: CanvasRenderingContext2D, hullId: HullId, simTime: number): void {
  if (hullId === 'auroraX') {
    // Forward-Swept Twin-Crescent Stealth Scythe (+X forward)
    ctx.beginPath();
    ctx.moveTo(16, 0); // recessed stealth nose cleft
    ctx.lineTo(5, 7);
    ctx.lineTo(10, 15);
    ctx.lineTo(33, 14.5); // razor forward-swept scythe blade tip (past nose!)
    ctx.lineTo(9, 28);
    ctx.lineTo(-10, 30);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-32, 12); // swept rear tail stabilizer
    ctx.lineTo(-29, 2);
    ctx.lineTo(-31, 0);
    ctx.lineTo(-29, -2);
    ctx.lineTo(-32, -12);
    ctx.lineTo(-15, -6);
    ctx.lineTo(-10, -30);
    ctx.lineTo(9, -28);
    ctx.lineTo(33, -14.5);
    ctx.lineTo(10, -15);
    ctx.lineTo(5, -7);
    ctx.closePath();
    return;
  }

  if (hullId === 'heliosV') {
    // Broad Armored Twin-Railgun Catamaran Dreadnought
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(9, 9);
    ctx.lineTo(31, 9); // right railgun inner channel
    ctx.lineTo(35, 12); // right railgun chamfered muzzle
    ctx.lineTo(30, 17);
    ctx.lineTo(11, 17);
    ctx.lineTo(2, 32); // broad hexagonal armored wing shoulder
    ctx.lineTo(-19, 32);
    ctx.lineTo(-30, 22);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-22, 11.5);
    ctx.lineTo(-29, 0);
    ctx.lineTo(-22, -11.5);
    ctx.lineTo(-24, -15);
    ctx.lineTo(-30, -22);
    ctx.lineTo(-19, -32);
    ctx.lineTo(2, -32);
    ctx.lineTo(11, -17);
    ctx.lineTo(30, -17);
    ctx.lineTo(35, -12);
    ctx.lineTo(31, -9);
    ctx.lineTo(9, -9);
    ctx.closePath();
    return;
  }

  if (hullId === 'hyperOmega') {
    // Central faceted star-octahedron + 2 detached levitating crystal wing-fins
    const breath = 1.55 * Math.sin(simTime * 3.8);
    const bx = 0.88 * Math.cos(simTime * 3.8);
    ctx.beginPath();
    // Central star-octahedron
    ctx.moveTo(34, 0);
    ctx.lineTo(4, 14);
    ctx.lineTo(-31, 0);
    ctx.lineTo(4, -14);
    ctx.closePath();
    // Detached bottom floating crystal wing-fin
    ctx.moveTo(20.5 + bx, 23 + breath);
    ctx.lineTo(-2 + bx, 35 + breath);
    ctx.lineTo(-28.5 + bx, 23.5 + breath);
    ctx.lineTo(-1.5 + bx, 18.5 + breath);
    ctx.closePath();
    // Detached top floating crystal wing-fin
    ctx.moveTo(20.5 + bx, -(23 + breath));
    ctx.lineTo(-1.5 + bx, -(18.5 + breath));
    ctx.lineTo(-28.5 + bx, -(23.5 + breath));
    ctx.lineTo(-2 + bx, -(35 + breath));
    ctx.closePath();
    return;
  }

  if (hullId === 'valkyrieS') {
    // VALKYRIE-S: Wide Twin-Hull Open Catamaran Drone Carrier Deck
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(5, 11);
    ctx.lineTo(30, 11); // right catapult flight deck inner bay wall
    ctx.lineTo(35, 14);
    ctx.lineTo(28, 23);
    ctx.lineTo(12, 23);
    ctx.lineTo(1, 35); // outer swept carrier wing
    ctx.lineTo(-16, 34);
    ctx.lineTo(-27, 23);
    ctx.lineTo(-31, 16);
    ctx.lineTo(-24, 11);
    ctx.lineTo(-27, 6);
    ctx.lineTo(-27, -6);
    ctx.lineTo(-24, -11);
    ctx.lineTo(-31, -16);
    ctx.lineTo(-27, -23);
    ctx.lineTo(-16, -34);
    ctx.lineTo(1, -35);
    ctx.lineTo(12, -23);
    ctx.lineTo(28, -23);
    ctx.lineTo(35, -14);
    ctx.lineTo(30, -11);
    ctx.lineTo(5, -11);
    ctx.closePath();
    return;
  }

  if (hullId === 'chronosK') {
    // CHRONOS-K: Floating Astrolabe Ring + Central Temporal Needle Crystal
    const rot = simTime * 0.85;
    ctx.beginPath();
    // Central temporal needle
    ctx.moveTo(34, 0);
    ctx.lineTo(9, 8.5);
    ctx.lineTo(-13, 9.5);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-13, -9.5);
    ctx.lineTo(9, -8.5);
    ctx.closePath();
    // 4 floating outer astrolabe arc segments
    for (let k = 0; k < 4; k++) {
      const a0 = rot + k * (Math.PI * 0.5) + 0.24;
      const a1 = a0 + Math.PI * 0.5 - 0.48;
      ctx.moveTo(Math.cos(a0) * 31, Math.sin(a0) * 31);
      ctx.arc(0, 0, 31, a0, a1);
      ctx.arc(0, 0, 25, a1, a0, true);
      ctx.closePath();
    }
    return;
  }

  if (hullId === 'reaperV') {
    // REAPER-V: Forward-Swept Twin Serrated Scythe Cleaver Wings
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(3, 9.5);
    ctx.lineTo(13, 16);
    ctx.lineTo(35, 14.5); // razor forward-swept scythe tip
    ctx.lineTo(16, 29);
    ctx.lineTo(-6, 33);
    ctx.lineTo(-16, 31);
    ctx.lineTo(-17, 7.5);
    ctx.lineTo(-26, 23); // swept rear predator fin
    ctx.lineTo(-34, 20);
    ctx.lineTo(-29, 6);
    ctx.lineTo(-34, 0);
    ctx.lineTo(-29, -6);
    ctx.lineTo(-34, -20);
    ctx.lineTo(-26, -23);
    ctx.lineTo(-17, -7.5);
    ctx.lineTo(-16, -31);
    ctx.lineTo(-6, -33);
    ctx.lineTo(16, -29);
    ctx.lineTo(35, -14.5);
    ctx.lineTo(13, -16);
    ctx.lineTo(3, -9.5);
    ctx.closePath();
    return;
  }

  if (hullId === 'tempestR') {
    // TEMPEST-R: Forward Twin-Rail Lightning Fork + Swept Chrome-Blue Storm Wings
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(1.5, 8);
    ctx.lineTo(29, 6.5);
    ctx.lineTo(35, 8);
    ctx.lineTo(26, 14.5);
    ctx.lineTo(12, 14.5);
    ctx.lineTo(-5, 33);
    ctx.lineTo(-20, 31.5);
    ctx.lineTo(-27, 20);
    ctx.lineTo(-18, 12);
    ctx.lineTo(-27, 15);
    ctx.lineTo(-34, 12);
    ctx.lineTo(-29, 4);
    ctx.lineTo(-33, 0);
    ctx.lineTo(-29, -4);
    ctx.lineTo(-34, -12);
    ctx.lineTo(-27, -15);
    ctx.lineTo(-18, -12);
    ctx.lineTo(-27, -20);
    ctx.lineTo(-20, -31.5);
    ctx.lineTo(-5, -33);
    ctx.lineTo(12, -14.5);
    ctx.lineTo(26, -14.5);
    ctx.lineTo(35, -8);
    ctx.lineTo(29, -6.5);
    ctx.lineTo(1.5, -8);
    ctx.closePath();
    return;
  }

  if (hullId === 'bastionM') {
    // BASTION-M: Wide-Body Heavy Octagonal Twin-Wing Fortress + 4 Protruding Turret Barrels
    ctx.beginPath();
    ctx.moveTo(25, 0);
    ctx.lineTo(25, 9.5);
    ctx.lineTo(35, 9.5); // inner lower cannon barrel
    ctx.lineTo(35, 16);
    ctx.lineTo(23, 16);
    ctx.lineTo(15, 22);
    ctx.lineTo(29, 24); // outer wing-sponson cannon barrel
    ctx.lineTo(29, 30.5);
    ctx.lineTo(16, 30.5);
    ctx.lineTo(11, 35);
    ctx.lineTo(-14, 36);
    ctx.lineTo(-24, 27);
    ctx.lineTo(-21, 19);
    ctx.lineTo(-29, 13);
    ctx.lineTo(-29, -13);
    ctx.lineTo(-21, -19);
    ctx.lineTo(-24, -27);
    ctx.lineTo(-14, -36);
    ctx.lineTo(11, -35);
    ctx.lineTo(16, -30.5);
    ctx.lineTo(29, -30.5);
    ctx.lineTo(29, -24);
    ctx.lineTo(15, -22);
    ctx.lineTo(23, -16);
    ctx.lineTo(35, -16);
    ctx.lineTo(35, -9.5);
    ctx.lineTo(25, -9.5);
    ctx.closePath();
    return;
  }

  if (hullId === 'mirageN') {
    // MIRAGE-N: Symmetrical Butterfly Twin-Mirror Refracting Wings + Floating Light Rhombi
    const fy = 1.2 * Math.sin(simTime * 4.2);
    const fx = 0.8 * Math.cos(simTime * 4.2);
    ctx.beginPath();
    // Central prism-needle fuselage + symmetrical butterfly wings
    ctx.moveTo(34, 0);
    ctx.lineTo(7, 8);
    ctx.lineTo(20, 17);
    ctx.lineTo(12, 33);
    ctx.lineTo(-6.5, 29.5);
    ctx.lineTo(-9.5, 9.5);
    ctx.lineTo(-12.5, 25);
    ctx.lineTo(-31, 21.5);
    ctx.lineTo(-25, 8.5);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-25, -8.5);
    ctx.lineTo(-31, -21.5);
    ctx.lineTo(-12.5, -25);
    ctx.lineTo(-9.5, -9.5);
    ctx.lineTo(-6.5, -29.5);
    ctx.lineTo(12, -33);
    ctx.lineTo(20, -17);
    ctx.lineTo(7, -8);
    ctx.closePath();
    // Detached floating refracting light-rhombi
    for (const sign of [-1, 1]) {
      const rx = 26.5 + fx;
      const ry = sign * (26 + fy);
      ctx.moveTo(rx + 7, ry);
      ctx.lineTo(rx, ry + 5);
      ctx.lineTo(rx - 7, ry);
      ctx.lineTo(rx, ry - 5);
      ctx.closePath();
    }
    return;
  }

  if (hullId === 'novaX') {
    // NOVA-X: Encircling Eclipse Gravitational Outer Ring + Crown Prow + Suspended Central Accretion Hub
    ctx.beginPath();
    // Outer eclipse ring + prow & rear stabilizer silhouette
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.moveTo(26, 0);
    ctx.arc(0, 0, 26, 0, Math.PI * 2, true);
    // Forward eclipse crown prow
    ctx.moveTo(37, 0);
    ctx.lineTo(27, 10.5);
    ctx.lineTo(22, 6.5);
    ctx.lineTo(23.5, 0);
    ctx.lineTo(22, -6.5);
    ctx.lineTo(27, -10.5);
    ctx.closePath();
    // Swept aft eclipse fins (both clockwise to match outer ring winding)
    ctx.moveTo(-13, 28.5);
    ctx.lineTo(-27, 35.5);
    ctx.lineTo(-36.5, 23.5);
    ctx.lineTo(-28.5, 16.5);
    ctx.closePath();
    ctx.moveTo(-13, -28.5);
    ctx.lineTo(-28.5, -16.5);
    ctx.lineTo(-36.5, -23.5);
    ctx.lineTo(-27, -35.5);
    ctx.closePath();
    // Suspended central obsidian accretion hub
    ctx.moveTo(15.5, 0);
    ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
    return;
  }

  // PRISM-01 Classic Balanced Delta Needle Dart
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(4, 9);
  ctx.lineTo(-22, 22);
  ctx.lineTo(-26, 20);
  ctx.lineTo(-15, 8);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-15, -8);
  ctx.lineTo(-26, -20);
  ctx.lineTo(-22, -22);
  ctx.lineTo(4, -9);
  ctx.closePath();
}

function darkFillStr(c: RGBA, scale: number, alpha: number): string {
  const r = Math.min(255, ((c[0] * scale + 0.015) * 255) | 0);
  const g = Math.min(255, ((c[1] * scale + 0.02) * 255) | 0);
  const b = Math.min(255, ((c[2] * scale + 0.03) * 255) | 0);
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Lightweight Canvas2D fallback renderer when WebGL2 is unavailable.
 */
export class Canvas2DRenderer implements IRenderer {
  readonly backend = 'canvas2d' as const;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cssWidth = 1280;
  private cssHeight = 720;
  private dpr = 1;
  private chromaFlash = 0;
  private settings: VisualSettingsWithDamageToggle = { ...DEFAULT_VISUAL_SETTINGS };
  private lastSimTime = 0;
  private readonly enemyMainRgb = new Float32Array(18 * 3);
  private readonly enemyAccentRgb = new Float32Array(18 * 3);
  private readonly enemyStrokeCss: string[] = new Array(18).fill('#ffffff');
  private readonly enemyMobStrokeCss: string[] = new Array(18).fill('#cccccc');
  private readonly enemyFillCss: string[] = new Array(18).fill('rgba(24,24,36,0.9)');
  private readonly enemyMobFillCss: string[] = new Array(18).fill('rgba(18,18,28,0.9)');
  private readonly enemyAccentCss: string[] = new Array(18).fill('#ffffff');
  private cachedThemeId = '';

  // Zero-GC 10-slot Space-Time Ripple ring buffer for Canvas2D fallback
  private readonly ripX = new Float32Array(10);
  private readonly ripY = new Float32Array(10);
  private readonly ripMaxR = new Float32Array(10);
  private readonly ripAge = new Float32Array(10);
  private readonly ripMaxAge = new Float32Array(10);
  private readonly ripStrength = new Float32Array(10);
  private readonly ripR = new Float32Array(10);
  private readonly ripG = new Float32Array(10);
  private readonly ripB = new Float32Array(10);
  private readonly ripActive = new Uint8Array(10);
  private ripCursor = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas2D context unavailable');
    this.ctx = ctx;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    this.dpr = dpr;
    const pxW = Math.max(1, Math.round(this.cssWidth * dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
  }

  triggerDistortion(worldX: number, worldY: number, radius: number, strength = 0.044): void {
    this.triggerSpaceRipple(worldX, worldY, radius, Math.min(1.2, strength * 16), 0.55);
  }

  triggerSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength = 0.9,
    hue = 0.55,
  ): void {
    if (this.settings.rippleStrength <= 0.001) return;
    const i = this.ripCursor;
    this.ripCursor = (this.ripCursor + 1) % 10;
    const rgb = resolveElementalRippleColor(hue);
    this.ripX[i] = worldX;
    this.ripY[i] = worldY;
    this.ripMaxR[i] = Math.max(90, Math.min(900, maxRadius));
    this.ripAge[i] = 0;
    this.ripMaxAge[i] = Math.max(0.55, Math.min(1.2, 0.45 + maxRadius / 780));
    this.ripStrength[i] = Math.max(0.2, Math.min(1.4, strength));
    this.ripR[i] = rgb[0];
    this.ripG[i] = rgb[1];
    this.ripB[i] = rgb[2];
    this.ripActive[i] = 1;
  }

  /**
   * Lightweight radial edge-flash fallback for chromatic aberration bursts.
   */
  triggerChroma(amount: number): void {
    if (amount > 0) {
      this.chromaFlash = Math.min(0.45, Math.max(this.chromaFlash, amount * 28));
    }
  }

  setVisualIntensity(level: VisualIntensity): void {
    const preset =
      level === 'surge'
        ? VISUAL_PRESETS.spectacle.settings
        : level === 'radiant'
          ? VISUAL_PRESETS.balanced.settings
          : VISUAL_PRESETS.clarity.settings;
    this.settings = { ...preset, showDamageNumbers: this.settings.showDamageNumbers ?? true };
  }

  setVisualSettings(settings: VisualSettings): void {
    const ext = settings as VisualSettingsWithDamageToggle;
    const showDmg =
      typeof ext.showDamageNumbers === 'boolean'
        ? ext.showDamageNumbers
        : this.settings.showDamageNumbers ?? true;
    this.settings = { ...sanitizeVisualSettings(settings), showDamageNumbers: showDmg };
  }

  setShowDamageNumbers(enabled: boolean): void {
    this.settings.showDamageNumbers = enabled;
  }

  private ensureThemeCache(theme: ThemePalette): void {
    if (this.cachedThemeId === theme.id) return;
    this.cachedThemeId = theme.id;
    buildHarmonizedEnemyPalette(theme, this.enemyMainRgb, this.enemyAccentRgb);
    const fillScale = theme.wireframeEnemies ? 0.085 : 0.22;
    for (let k = ENEMY_SNIPER; k <= ENEMY_NOVA_BEACON; k++) {
      const o = k * 3;
      const r = this.enemyMainRgb[o];
      const g = this.enemyMainRgb[o + 1];
      const b = this.enemyMainRgb[o + 2];
      this.enemyStrokeCss[k] = rgbFloatStr(r, g, b, 0.98);
      this.enemyMobStrokeCss[k] = rgbFloatStr(r * 0.76, g * 0.76, b * 0.76, 0.98);
      this.enemyFillCss[k] = rgbFloatStr(r * fillScale + 0.015, g * fillScale + 0.02, b * fillScale + 0.03, 0.92);
      this.enemyMobFillCss[k] = rgbFloatStr(r * 0.76 * fillScale + 0.012, g * 0.76 * fillScale + 0.016, b * 0.76 * fillScale + 0.024, 0.92);
      this.enemyAccentCss[k] = rgbFloatStr(
        this.enemyAccentRgb[o],
        this.enemyAccentRgb[o + 1],
        this.enemyAccentRgb[o + 2],
        0.74,
      );
    }
  }

  render(sim: GameSimulation, theme: ThemePalette, input: InputState, extras?: RenderExtras): void {
    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    const zoom = computeEffectiveCameraZoom(w, h, this.settings.cameraZoom);
    const halfW = (w * 0.5) / zoom;
    const halfH = (h * 0.5) / zoom;
    sim.viewHalfW = halfW;
    sim.viewHalfH = halfH;

    const camX = sim.camX + sim.shakeOffsetX;
    const camY = sim.camY + sim.shakeOffsetY;
    const dt =
      sim.simTime >= this.lastSimTime
        ? Math.min(0.05, Math.max(0.001, sim.simTime - this.lastSimTime))
        : 1 / 60;
    this.lastSimTime = sim.simTime;
    const s = this.settings;
    this.ensureThemeCache(theme);

    const simExt = sim as SimulationWithRenderExtras;
    const arenaFeatures = extras?.arenaFeatures !== undefined ? extras.arenaFeatures : (simExt.arenaFeatures ?? null);
    const bossIntroTimer = extras?.bossIntroTimer ?? simExt.bossIntroTimer ?? 0;
    const bossIntroMax = Math.max(0.1, extras?.bossIntroMax ?? simExt.bossIntroMax ?? 1.6);
    const bossIntroX = extras?.bossIntroX ?? simExt.bossIntroX ?? sim.player.x;
    const bossIntroY = extras?.bossIntroY ?? simExt.bossIntroY ?? sim.player.y;
    const bossDeathTimer = extras?.bossDeathTimer ?? simExt.bossDeathTimer ?? 0;
    const bossDeathX = extras?.bossDeathX ?? simExt.bossDeathX ?? 0;
    const bossDeathY = extras?.bossDeathY ?? simExt.bossDeathY ?? 0;
    const phaseShieldLayers = Math.max(0, Math.min(8, Math.floor(extras?.phaseShieldLayers ?? simExt.phaseShieldLayers ?? 0)));
    const grazeFlashTimer = Math.max(0, extras?.grazeFlashTimer ?? simExt.grazeFlashTimer ?? 0);
    const playerPolarity = extras?.playerPolarity ?? simExt.playerPolarity ?? POLARITY_NONE;
    const polarityShiftFlashTimer = Math.max(
      0,
      extras?.polarityShiftFlashTimer ?? simExt.polarityShiftFlashTimer ?? 0,
    );
    const muzzleFlashTimer = Math.max(0, extras?.muzzleFlashTimer ?? simExt.muzzleFlashTimer ?? 0);
    const perfectDashFlashTimer = Math.max(
      0,
      extras?.perfectDashFlashTimer ?? simExt.perfectDashFlashTimer ?? 0,
    );
    const bossStaggerTimer = Math.max(0, extras?.bossStaggerTimer ?? simExt.bossStaggerTimer ?? 0);
    const rawChapterIdx =
      extras?.activeChapterIndex ?? simExt.activeChapterIndex ?? getSectorChapterIndex(sim.wave);
    const activeChapterIndex = Math.max(
      0,
      Math.min(SECTOR_CHAPTERS.length - 1, Math.floor(rawChapterIdx)),
    );
    const chapterDef = SECTOR_CHAPTERS[activeChapterIndex];

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = theme.css.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle 5-Chapter Sector atmospheric radial nebula wash (keeps backdrop deep & crisp)
    const chBg = chapterDef.colorShift.accentRgba;
    const chGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
    chGrad.addColorStop(0, rgbFloatStr(chBg[0], chBg[1], chBg[2], 0.085));
    chGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = chGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle 0.45x parallax optical compass backdrop in screen space
    ctx.save();
    ctx.translate(w * 0.5 - camX * 0.45 * zoom, h * 0.5 - camY * 0.45 * zoom);
    ctx.strokeStyle = rgbaStr(theme.gridColor, 0.12);
    ctx.lineWidth = 1;
    for (let r = 460; r <= 1380; r += 460) {
      ctx.beginPath();
      ctx.arc(0, 0, r * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    // Precision Dual-Rail Proximity-Reactive Arena Boundary (restrained 0.25 idle opacity + 15-deg ticks + local proximity glow)
    ctx.strokeStyle = rgbaStr(theme.boundaryColor, 0.24);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS - 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let t = 0; t < 24; t++) {
      const a = (t / 24) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const innerR = t % 3 === 0 ? ARENA_RADIUS - 26 : ARENA_RADIUS - 18;
      ctx.moveTo(ca * innerR, sa * innerR);
      ctx.lineTo(ca * (ARENA_RADIUS + 12), sa * (ARENA_RADIUS + 12));
    }
    ctx.stroke();

    const pDistOrigin = Math.hypot(sim.player.x, sim.player.y);
    const pEdgeDist = ARENA_RADIUS - pDistOrigin;
    if (pEdgeDist < 320 && pDistOrigin > 1) {
      const prox = Math.max(0, Math.min(1, 1 - (pEdgeDist - 28) / 292));
      const pAng = Math.atan2(sim.player.y, sim.player.x);
      const arcHalf = 0.14 + prox * 0.1;
      ctx.strokeStyle = rgbaStr(theme.boundaryColor, 0.35 + prox * 0.6);
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS, pAng - arcHalf, pAng + arcHalf);
      ctx.stroke();
    }

    const minX = camX - halfW - 90;
    const maxX = camX + halfW + 90;
    const minY = camY - halfH - 90;
    const maxY = camY + halfH + 90;

    // 5 Dynamic Arena Features (Beacon, Refract Pillar, Void Rift, Slipstream, Drop Pod)
    if (arenaFeatures && arenaFeatures.count > 0) {
      this.renderArenaFeatures2D(ctx, arenaFeatures, sim.simTime, minX, maxX, minY, maxY);
    }

    // Enemies (L2 hierarchy: regular mobs gently toned to 0.76x, reserving 100% full brightness for Elites, Bosses & hit-flash!)
    const e = sim.enemies;
    const colNormal = rgbaStr(theme.enemyPrimary, 0.96);
    const colNormalMob = rgbFloatStr(theme.enemyPrimary[0] * 0.76, theme.enemyPrimary[1] * 0.76, theme.enemyPrimary[2] * 0.76, 0.96);
    const fillNormal = darkFillStr(theme.enemyPrimary, theme.wireframeEnemies ? 0.09 : 0.22, 0.88);
    const fillNormalMob = darkFillStr(theme.enemyPrimary, theme.wireframeEnemies ? 0.07 : 0.17, 0.88);
    const colFast = rgbaStr(theme.enemySecondary, 0.98);
    const colFastMob = rgbFloatStr(theme.enemySecondary[0] * 0.76, theme.enemySecondary[1] * 0.76, theme.enemySecondary[2] * 0.76, 0.98);
    const fillFast = darkFillStr(theme.enemySecondary, theme.wireframeEnemies ? 0.09 : 0.22, 0.9);
    const fillFastMob = darkFillStr(theme.enemySecondary, theme.wireframeEnemies ? 0.07 : 0.17, 0.9);
    const colHeavy = rgbaStr(theme.enemyHeavy, 0.98);
    const colHeavyMob = rgbFloatStr(theme.enemyHeavy[0] * 0.76, theme.enemyHeavy[1] * 0.76, theme.enemyHeavy[2] * 0.76, 0.98);
    const fillHeavy = darkFillStr(theme.enemyHeavy, theme.wireframeEnemies ? 0.08 : 0.2, 0.92);
    const fillHeavyMob = darkFillStr(theme.enemyHeavy, theme.wireframeEnemies ? 0.06 : 0.15, 0.92);
    const colSplitter = rgbaStr(theme.enemySplitter, 0.98);
    const colSplitterMob = rgbFloatStr(theme.enemySplitter[0] * 0.76, theme.enemySplitter[1] * 0.76, theme.enemySplitter[2] * 0.76, 0.98);
    const fillSplitter = darkFillStr(theme.enemySplitter, theme.wireframeEnemies ? 0.09 : 0.22, 0.9);
    const fillSplitterMob = darkFillStr(theme.enemySplitter, theme.wireframeEnemies ? 0.07 : 0.17, 0.9);
    const colPulse = rgbaStr(theme.enemyPulse, 0.98);
    const colPulseMob = rgbFloatStr(theme.enemyPulse[0] * 0.76, theme.enemyPulse[1] * 0.76, theme.enemyPulse[2] * 0.76, 0.98);
    const fillPulse = darkFillStr(theme.enemyPulse, theme.wireframeEnemies ? 0.08 : 0.2, 0.9);
    const fillPulseMob = darkFillStr(theme.enemyPulse, theme.wireframeEnemies ? 0.06 : 0.15, 0.9);
    const colInf = rgbaStr(theme.enemyInfected, 1.0);
    const fillInf = darkFillStr(theme.enemyInfected, 0.3, 0.92);
    const colCore = rgbaStr(theme.coreOuter, 1.0);

    for (let i = 0; i < e.count; i++) {
      const x = e.x[i];
      const y = e.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const sz = e.size[i];
      const half = sz * 0.5;
      const kind = e.kind[i];
      const hpFrac = Math.max(0.15, Math.min(1, e.hp[i] / e.maxHp[i]));

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(e.angle[i]);
      if (kind === ENEMY_CORE) {
        const bossCol = sim.activeBossDef ? sim.activeBossDef.accentColor : colCore;
        const bossShape = sim.activeBossDef ? sim.activeBossDef.visualShape : 'hex_core';
        ctx.fillStyle = darkFillStr(theme.coreOuter, 0.18, 0.92);
        ctx.strokeStyle = bossCol;
        ctx.lineWidth = 4.5;

        if (bossShape === 'prism_serpent' && sim.bossSerpentCount === 9) {
          ctx.restore();
          ctx.save();
          ctx.strokeStyle = bossCol;
          ctx.fillStyle = 'rgba(18, 52, 42, 0.92)';
          ctx.lineWidth = 3.2;
          for (let s = 8; s >= 0; s--) {
            const frac = 1 - s / 9;
            const r = sz * (0.28 + 0.42 * frac);
            ctx.beginPath();
            ctx.arc(sim.bossSerpentX[s], sim.bossSerpentY[s], r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (bossShape === 'twin_seraph') {
          const orb = sz * 0.52;
          ctx.beginPath();
          ctx.moveTo(-orb, 0);
          ctx.lineTo(orb, 0);
          ctx.stroke();
          for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sign * orb + sz * 0.45, 0);
            ctx.lineTo(sign * orb, sz * 0.36);
            ctx.lineTo(sign * orb - sz * 0.45, 0);
            ctx.lineTo(sign * orb, -sz * 0.36);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (bossShape === 'gear_emperor') {
          ctx.beginPath();
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const r = (k & 1) === 0 ? sz * 0.94 : sz * 0.66;
            const gx = Math.cos(a) * r;
            const gy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'void_tesseract') {
          ctx.strokeRect(-sz * 0.78, -sz * 0.78, sz * 1.56, sz * 1.56);
          ctx.rotate(Math.PI * 0.25);
          ctx.strokeStyle = '#7dd3fc';
          ctx.strokeRect(-sz * 0.56, -sz * 0.56, sz * 1.12, sz * 1.12);
        } else if (bossShape === 'cryo_sovereign') {
          ctx.strokeStyle = '#7ef9ff';
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * sz * 0.96, Math.sin(a) * sz * 0.96);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'photon_valkyrie') {
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(sz * 1.05, 0);
          ctx.lineTo(-sz * 0.62, sz * 0.78);
          ctx.lineTo(-sz * 0.32, 0);
          ctx.lineTo(-sz * 0.62, -sz * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (bossShape === 'omega_throne') {
          ctx.beginPath();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const ox = Math.cos(a) * sz * 0.98;
            const oy = Math.sin(a) * sz * 0.98;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#38f6ff';
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * sz * 0.84;
            const hy = Math.sin(a) * sz * 0.84;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = rgbaStr(theme.coreInner, 0.9);
          const innerSz = sz * 0.44 * (0.45 + 0.55 * hpFrac);
          ctx.fillRect(-innerSz * 0.5, -innerSz * 0.5, innerSz, innerSz);
        }

        // L4 Boss Stagger Exposed Armor Fracture Cracks
        if (bossStaggerTimer > 0.004) {
          const stBlink = 0.65 + 0.35 * Math.sin(sim.simTime * 26.0);
          ctx.strokeStyle = `rgba(255, 224, 96, ${stBlink.toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.58, -sz * 0.34);
          ctx.lineTo(sz * 0.06, sz * 0.1);
          ctx.lineTo(sz * 0.52, sz * 0.46);
          ctx.moveTo(sz * 0.48, -sz * 0.42);
          ctx.lineTo(-sz * 0.14, sz * 0.22);
          ctx.lineTo(-sz * 0.5, sz * 0.52);
          ctx.stroke();
        }
      } else {
        const infected = (e.flags[i] & FLAG_INFECTED) !== 0;
        const flash = e.hitFlash[i] > 0.3;
        const isElite = e.isElite[i] > 0;
        const lateStrokeArr = isElite ? this.enemyStrokeCss : this.enemyMobStrokeCss;
        const lateFillArr = isElite ? this.enemyFillCss : this.enemyMobFillCss;
        const strokeCol = flash
          ? '#ffffff'
          : infected
            ? colInf
            : kind === ENEMY_HEAVY
              ? (isElite ? colHeavy : colHeavyMob)
              : kind === ENEMY_FAST
                ? (isElite ? colFast : colFastMob)
                : kind === ENEMY_SPLITTER || kind === ENEMY_MITE
                  ? (isElite ? colSplitter : colSplitterMob)
                  : kind === ENEMY_SNIPER
                    ? lateStrokeArr[kind]
                    : kind === ENEMY_PULSE
                      ? (isElite ? colPulse : colPulseMob)
                      : (isElite ? colNormal : colNormalMob);
        const bodyFill = flash
          ? 'rgba(255,255,255,0.65)'
          : infected
            ? fillInf
            : kind === ENEMY_HEAVY
              ? (isElite ? fillHeavy : fillHeavyMob)
              : kind === ENEMY_FAST
                ? (isElite ? fillFast : fillFastMob)
                : kind === ENEMY_SPLITTER || kind === ENEMY_MITE
                  ? (isElite ? fillSplitter : fillSplitterMob)
                  : kind === ENEMY_SNIPER
                    ? lateFillArr[kind]
                    : kind === ENEMY_PULSE
                      ? (isElite ? fillPulse : fillPulseMob)
                      : (isElite ? fillNormal : fillNormalMob);

        ctx.fillStyle = bodyFill;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = kind === ENEMY_HEAVY ? 3.2 : 2.4;

        if (kind === ENEMY_FAST) {
          ctx.beginPath();
          ctx.moveTo(sz * 0.72, 0);
          ctx.lineTo(-sz * 0.62, sz * 0.48);
          ctx.lineTo(-sz * 0.38, 0);
          ctx.lineTo(-sz * 0.62, -sz * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Forward energy chevron
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sz * 0.28, 0);
          ctx.lineTo(-sz * 0.08, sz * 0.2);
          ctx.moveTo(sz * 0.28, 0);
          ctx.lineTo(-sz * 0.08, -sz * 0.2);
          ctx.stroke();
        } else if (kind === ENEMY_HEAVY) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.12;
            const hy = Math.sin(a) * half * 1.12;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Concentric inner hex ring
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 0.62;
            const hy = Math.sin(a) * half * 0.62;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();

          // Outer rotating hexagonal energy shield ring around ENEMY_HEAVY
          ctx.save();
          ctx.rotate(-e.angle[i] * 1.65 + sim.simTime * 0.9);
          ctx.strokeStyle = flash
            ? 'rgba(220,252,255,0.92)'
            : `rgba(110,235,255,${(0.32 + 0.45 * hpFrac).toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.44;
            const hy = Math.sin(a) * half * 1.44;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        } else if (kind === ENEMY_SNIPER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = flash ? 'rgba(255,255,255,0.65)' : infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          ctx.moveTo(half * 1.4, 0);
          ctx.lineTo(0, half * 0.78);
          ctx.lineTo(-half * 1.4, 0);
          ctx.lineTo(0, -half * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = this.enemyAccentCss[kind];
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.32, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === ENEMY_SPLITTER || kind === ENEMY_MITE) {
          ctx.beginPath();
          ctx.moveTo(half * 1.24, 0);
          ctx.lineTo(0, half * 0.94);
          ctx.lineTo(-half * 1.24, 0);
          ctx.lineTo(0, -half * 0.94);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Split-seam fracture cross
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-half * 0.9, 0);
          ctx.lineTo(half * 0.9, 0);
          ctx.moveTo(0, -half * 0.68);
          ctx.lineTo(0, half * 0.68);
          ctx.stroke();
        } else if (kind === ENEMY_PULSE) {
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.02, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = strokeCol;
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.26, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === ENEMY_STEALTH_KITE) {
          ctx.globalAlpha = Math.max(0.24, Math.min(1, e.actionState[i] || 0.28));
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          ctx.moveTo(half * 1.45, 0);
          ctx.lineTo(half * 0.2, half * 0.72);
          ctx.lineTo(-half * 1.25, 0);
          ctx.lineTo(half * 0.2, -half * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_AEGIS_PENTAGON) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            const px = Math.cos(a) * half * 1.12;
            const py = Math.sin(a) * half * 1.12;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_SPIRAL_CROSS) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(-half * 1.15, 0);
          ctx.lineTo(half * 1.15, 0);
          ctx.moveTo(0, -half * 1.15);
          ctx.lineTo(0, half * 1.15);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_OCTO_HIVE) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            const ox = Math.cos(a) * half * 1.14;
            const oy = Math.sin(a) * half * 1.14;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_SAW_CHARGER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const r = (k & 1) === 0 ? half * 1.24 : half * 0.78;
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_TWIN_ORBIT) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          ctx.moveTo(half * 1.28, 0);
          ctx.lineTo(0, half * 0.88);
          ctx.lineTo(-half * 1.28, 0);
          ctx.lineTo(0, -half * 0.88);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_PRISM_MINELAYER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          ctx.moveTo(half * 1.3, 0);
          ctx.lineTo(0, half * 1.15);
          ctx.lineTo(-half * 1.1, 0);
          ctx.lineTo(0, -half * 1.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === ENEMY_PHASE_BLINKER) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = this.enemyAccentCss[kind];
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.32, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === ENEMY_GRAV_ANCHOR) {
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const gx = Math.cos(a) * half * 1.16;
            const gy = Math.sin(a) * half * 1.16;
            if (k === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = this.enemyAccentCss[kind];
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 270, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === ENEMY_NOVA_BEACON) {
          const ch = Math.max(0, Math.min(1, e.actionState[i]));
          ctx.strokeStyle = flash ? '#ffffff' : infected ? colInf : lateStrokeArr[kind];
          ctx.fillStyle = infected ? fillInf : lateFillArr[kind];
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const r = (k & 1) === 0 ? half * 1.32 : half * 0.48;
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (ch > 0.04) {
            ctx.strokeStyle = this.enemyAccentCss[kind];
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, half * (1.5 + ch), 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          ctx.fillRect(-half, -half, sz, sz);
          ctx.strokeRect(-half, -half, sz, sz);
          const pip = sz * (0.22 + 0.12 * hpFrac);
          ctx.fillStyle = strokeCol;
          ctx.fillRect(-pip * 0.5, -pip * 0.5, pip, pip);
        }

        // Armor damage fracture lines when enemy HP < 55%
        if (hpFrac < 0.55) {
          ctx.strokeStyle = 'rgba(255,250,235,0.78)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-half * 0.52, -half * 0.35);
          ctx.lineTo(half * 0.05, half * 0.08);
          ctx.lineTo(half * 0.48, half * 0.42);
          if (hpFrac < 0.32) {
            ctx.moveTo(half * 0.42, -half * 0.38);
            ctx.lineTo(-half * 0.12, half * 0.25);
          }
          ctx.stroke();
        }
      }
      ctx.restore();

      // World-space Boss HP/Phase/Shield Ring, Elite Affix Corner Frame & Active shieldHp Hex Barrier
      if (kind === ENEMY_CORE) {
        const bossCol = sim.activeBossDef ? sim.activeBossDef.accentColor : colCore;
        const ringR = sz * 1.34;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = bossCol;
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.arc(x, y, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, Math.min(1, e.hp[i] / Math.max(1, e.maxHp[i]))));
        ctx.stroke();
        if (sim.bossShieldSegments > 0) {
          const segs = sim.bossShieldSegments;
          const step = (Math.PI * 2) / segs;
          ctx.strokeStyle = 'rgba(116,244,255,0.75)';
          ctx.lineWidth = 3.4;
          for (let k = 0; k < segs; k++) {
            const a0 = -sim.simTime * 0.45 + k * step + 0.08;
            ctx.beginPath();
            ctx.arc(x, y, ringR + 10, a0, a0 + step - 0.16);
            ctx.stroke();
          }
        }
        // L4 Boss Stagger Exposed Weak-Point Crosshair Ring (bossStaggerTimer > 0)
        if (bossStaggerTimer > 0.004) {
          const stFade = Math.min(1, bossStaggerTimer * 2.5);
          const stBlink = 0.62 + 0.38 * Math.sin(sim.simTime * 28.0);
          const wkR = sz * 1.24 + stBlink * 5;
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 208, 46, ${(0.95 * stFade * stBlink).toFixed(2)})`;
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.arc(x, y, wkR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 148, 30, ${(0.88 * stFade).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          const inR = sz * (0.86 - 0.06 * stBlink);
          const outR = sz * (1.44 - 0.06 * stBlink);
          ctx.moveTo(x - outR, y);
          ctx.lineTo(x - inR, y);
          ctx.moveTo(x + inR, y);
          ctx.lineTo(x + outR, y);
          ctx.moveTo(x, y - outR);
          ctx.lineTo(x, y - inR);
          ctx.moveTo(x, y + inR);
          ctx.lineTo(x, y + outR);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        if (e.isElite[i] > 0) {
          const aff = e.eliteAffix[i] <= ELITE_AFFIX_BOUNTY ? e.eliteAffix[i] : 0;
          const er = half * 1.55;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(sim.simTime * 0.9 + i * 0.3);
          ctx.strokeStyle = ELITE_AFFIX_CSS[aff];
          ctx.lineWidth = 2.2;
          for (let c = 0; c < 4; c++) {
            ctx.rotate(Math.PI * 0.5);
            ctx.beginPath();
            ctx.moveTo(er * 0.45, er);
            ctx.lineTo(er, er);
            ctx.lineTo(er, er * 0.45);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (e.shieldHp[i] > 0) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(sim.simTime * 1.1 + i * 0.5);
          ctx.strokeStyle = 'rgba(92,242,255,0.82)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.58;
            const hy = Math.sin(a) * half * 1.58;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        const ePol = e.polarity ? e.polarity[i] : POLARITY_NONE;
        if (ePol === POLARITY_SOLAR) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(sim.simTime * 1.4 + i * 0.4);
          ctx.strokeStyle = 'rgba(255, 190, 48, 0.92)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.82, 0.2, Math.PI - 0.2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, half * 1.82, Math.PI + 0.2, Math.PI * 2 - 0.2);
          ctx.stroke();
          ctx.restore();
        } else if (ePol === POLARITY_ASTRAL) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(-sim.simTime * 1.2 + i * 0.4);
          ctx.strokeStyle = 'rgba(46, 224, 255, 0.92)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * half * 1.86;
            const hy = Math.sin(a) * half * 1.86;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Enemy Tethers (Aegis Shield Links + Twin Orbit Dangerous Laser Links)
    const tethers = sim.enemyTethers;
    if (tethers.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < tethers.count; i++) {
        const isTwin = tethers.kind[i] === TETHER_TWIN;
        ctx.strokeStyle = isTwin ? 'rgba(255,46,158,0.9)' : 'rgba(108,240,255,0.65)';
        ctx.lineWidth = isTwin ? 4.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(tethers.x1[i], tethers.y1[i]);
        ctx.lineTo(tethers.x2[i], tethers.y2[i]);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwaves (obey vfxOpacity)
    const sw = sim.shockwaves;
    for (let i = 0; i < sw.count; i++) {
      const a = (sw.life[i] / sw.maxLife[i]) * sw.a[i] * s.vfxOpacity;
      ctx.strokeStyle = `rgba(${(sw.r[i] * 255) | 0},${(sw.g[i] * 255) | 0},${(sw.b[i] * 255) | 0},${a.toFixed(2)})`;
      ctx.lineWidth = Math.max(2, sw.thickness[i] * 0.4);
      ctx.beginPath();
      ctx.arc(sw.x[i], sw.y[i], sw.radius[i], 0, Math.PI * 2);
      ctx.stroke();
    }

    // Per-Element 2-Tone Space-Time Ripples (Canvas2D fallback)
    if (s.rippleStrength > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        if (this.ripActive[i] === 0) continue;
        this.ripAge[i] += dt;
        if (this.ripAge[i] >= this.ripMaxAge[i]) {
          this.ripActive[i] = 0;
          continue;
        }
        const prog = this.ripAge[i] / this.ripMaxAge[i];
        const rad = 18 + (this.ripMaxR[i] - 18) * (1 - Math.pow(1 - prog, 2.3));
        const fade = Math.pow(1 - prog, 1.35) * this.ripStrength[i] * s.rippleStrength * s.vfxOpacity;
        const aOuter = Math.min(0.85, fade * 0.72);
        const aInner = Math.min(0.75, fade * 0.56);
        const rr = Math.min(255, (this.ripR[i] * 255) | 0);
        const gg = Math.min(255, (this.ripG[i] * 255) | 0);
        const bb = Math.min(255, (this.ripB[i] * 255) | 0);

        ctx.strokeStyle = `rgba(${rr},${gg},${bb},${aOuter.toFixed(3)})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(this.ripX[i], this.ripY[i], rad + 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,252,246,${aInner.toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(this.ripX[i], this.ripY[i], Math.max(4, rad - 4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bullets — 7 distinct weapon silhouettes (including Bipolar Counter-Lance!)
    const bl = sim.bullets;
    const colB1 = rgbaStr(theme.bulletPrimary, 1);
    const colB2 = rgbaStr(theme.bulletPierce, 1);
    for (let i = 0; i < bl.count; i++) {
      const x = bl.x[i];
      const y = bl.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const wKind = bl.weaponKind[i];
      const bLen = bl.length[i];
      const bWid = bl.width[i];
      ctx.save();
      ctx.translate(x, y);
      if (wKind === WEAPON_COUNTER_LANCE) {
        // 6: Bipolar Homing Counter-Lance — Slender Dual-Tone Aurora Prism Spear + Colorful Tail!
        const isSolarPol = playerPolarity === POLARITY_SOLAR;
        const primary = isSolarPol ? '#ffae2b' : '#2ee8ff';
        const secondary = isSolarPol ? '#ff3a5c' : '#a855ff';
        const core = isSolarPol ? '#ffe980' : '#a8fff8';
        const spearLen = Math.max(24, bLen * 0.85);
        const spearW = Math.max(4.5, bWid * 1.05);
        ctx.rotate(bl.angle[i]);
        // Colorful dual-tone ribbon tail
        ctx.strokeStyle = secondary;
        ctx.lineWidth = spearW * 1.1;
        ctx.beginPath();
        ctx.moveTo(-spearLen * 1.35, 0);
        ctx.lineTo(spearLen * 0.15, 0);
        ctx.stroke();
        // Sleek prism lance spearhead
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.moveTo(spearLen * 0.95, 0);
        ctx.lineTo(0, spearW * 0.85);
        ctx.lineTo(-spearLen * 0.65, 0);
        ctx.lineTo(0, -spearW * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.moveTo(spearLen * 0.62, 0);
        ctx.lineTo(0, spearW * 0.36);
        ctx.lineTo(-spearLen * 0.32, 0);
        ctx.lineTo(0, -spearW * 0.36);
        ctx.closePath();
        ctx.fill();
      } else if (wKind === WEAPON_CANNON) {
        const rad = Math.max(6, bWid * 1.45);
        ctx.fillStyle = '#ff5a18';
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (wKind === WEAPON_BOOMERANG) {
        const isRet = (bl.flags[i] & BULLET_FLAG_RETURNING) !== 0;
        const r = Math.max(10, bLen * 0.52);
        ctx.rotate(bl.angle[i] + sim.simTime * (isRet ? -18 : 14));
        ctx.strokeStyle = isRet ? '#ff46a8' : '#28d8ff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (wKind === WEAPON_BLADE_WAVE) {
        const r = Math.max(16, bLen * 0.72);
        ctx.rotate(bl.angle[i]);
        ctx.strokeStyle = '#ff2688';
        ctx.lineWidth = Math.max(3.5, bWid * 0.85);
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.78, 0.78);
        ctx.stroke();
        ctx.strokeStyle = '#ffa8d8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, -0.62, 0.62);
        ctx.stroke();
      } else if (wKind === WEAPON_SCATTER) {
        ctx.rotate(bl.angle[i]);
        ctx.fillStyle = bl.kind[i] === BULLET_PIERCE ? colB2 : colB1;
        ctx.beginPath();
        ctx.moveTo(bLen * 0.65, 0);
        ctx.lineTo(0, bWid * 0.75);
        ctx.lineTo(-bLen * 0.45, 0);
        ctx.lineTo(0, -bWid * 0.75);
        ctx.closePath();
        ctx.fill();
      } else if (wKind === WEAPON_REFRACT_BEAM) {
        ctx.rotate(bl.angle[i]);
        ctx.fillStyle = colB2;
        ctx.fillRect(-bLen * 0.55, -bWid * 0.55, bLen * 1.1, bWid * 1.1);
        ctx.fillStyle = '#ffe688';
        ctx.fillRect(-bLen * 0.48, -bWid * 0.22, bLen * 0.96, bWid * 0.44);
      } else {
        ctx.rotate(bl.angle[i]);
        ctx.fillStyle = bl.kind[i] === BULLET_PIERCE ? colB2 : colB1;
        ctx.fillRect(-bLen * 0.5, -bWid * 0.5, bLen, bWid);
      }
      ctx.restore();
    }

    // Spinning blades (Emerald-Mint #2ef2b8)
    const blades = sim.getActiveBladePositions();
    const blP = ELEMENTAL_PALETTES.blade.primary;
    ctx.fillStyle = `rgba(${(blP[0] * 255) | 0},${(blP[1] * 255) | 0},${(blP[2] * 255) | 0},0.95)`;
    for (let i = 0; i < blades.count; i++) {
      ctx.beginPath();
      ctx.arc(blades.x[i], blades.y[i], 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render all VFX Systems + Expanding Photon Wavefronts in world space
    renderVfxCanvas2D(ctx, sim.vfx, theme, sim.simTime, s.vfxOpacity, s.lightWaveStrength);

    // Velocity-stretched light-needle sparks & glowing particles
    const pt = sim.particles;
    if (pt.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s.vfxOpacity;
      ctx.lineCap = 'round';
      for (let i = 0; i < pt.count; i++) {
        const x = pt.x[i];
        const y = pt.y[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;
        const t = pt.life[i] / pt.maxLife[i];
        const alpha = Math.max(0, Math.min(1, t * pt.a[i]));
        const sz = pt.size[i] * (0.45 + 0.55 * t);
        const shape = pt.shape[i];
        const rr = Math.min(255, (pt.r[i] * 255) | 0);
        const gg = Math.min(255, (pt.g[i] * 255) | 0);
        const bb = Math.min(255, (pt.b[i] * 255) | 0);

        if (shape === PARTICLE_SPARK || shape === PARTICLE_SHARD) {
          const vx = pt.vx[i];
          const vy = pt.vy[i];
          const speed = Math.hypot(vx, vy);
          if (speed > 20 || shape === PARTICLE_SPARK) {
            const len = Math.max(sz * 2.4, Math.min(64, sz * 1.8 + speed * 0.08)) * (0.5 + 0.5 * t);
            const dx = speed > 10 ? vx / speed : Math.cos(pt.angle[i]);
            const dy = speed > 10 ? vy / speed : Math.sin(pt.angle[i]);
            const tx = x - dx * len;
            const ty = y - dy * len;
            ctx.strokeStyle = `rgba(${rr},${gg},${bb},${(alpha * 0.85).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.8, sz * 0.62);
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(${Math.min(255, rr + 64)},${Math.min(255, gg + 64)},${Math.min(255, bb + 56)},${(alpha * 0.74).toFixed(2)})`;
            ctx.lineWidth = Math.max(1, sz * 0.24);
            ctx.beginPath();
            ctx.moveTo(x - dx * len * 0.65, y - dy * len * 0.65);
            ctx.lineTo(x, y);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(${rr},${gg},${bb},${alpha.toFixed(2)})`;
            ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
          }
        } else if (shape === PARTICLE_DEBRIS) {
          // 3D-tumbling geometric armor plate shard with bright dispersive bevel edge
          const tumble = 0.45 + 0.55 * Math.abs(Math.cos(sim.simTime * 9.5 + i * 1.7));
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.translate(x, y);
          ctx.rotate(pt.angle[i]);
          ctx.scale(1, tumble);
          ctx.fillStyle = `rgba(${(rr * 0.26) | 0},${(gg * 0.26) | 0},${(bb * 0.26) | 0},${(alpha * 0.78).toFixed(2)})`;
          ctx.strokeStyle = `rgba(${rr},${gg},${bb},${alpha.toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          if ((i & 1) === 0) {
            ctx.moveTo(sz * 0.9, 0);
            ctx.lineTo(-sz * 0.7, sz * 0.65);
            ctx.lineTo(-sz * 0.7, -sz * 0.65);
          } else {
            ctx.moveTo(sz * 0.85, 0);
            ctx.lineTo(0, sz * 0.62);
            ctx.lineTo(-sz * 0.85, 0);
            ctx.lineTo(0, -sz * 0.62);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (shape === PARTICLE_GLOW) {
          ctx.fillStyle = `rgba(${rr},${gg},${bb},${(alpha * 0.5).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, sz * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Boss Intro Rift Convergence & Boss Multi-Stage Death Detonation Choreography
    if (bossIntroTimer > 0) {
      const prog = 1 - Math.max(0, Math.min(1, bossIntroTimer / bossIntroMax));
      const bCol = sim.activeBossDef ? sim.activeBossDef.accentColor : theme.css.danger;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const ph = (prog + k * 0.28) % 1;
        const rad = 24 + (1 - ph) * 195;
        ctx.strokeStyle = bCol;
        ctx.globalAlpha = ph * 0.85;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(bossIntroX, bossIntroY, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = bCol;
      ctx.globalAlpha = 0.5 + prog * 0.5;
      ctx.lineWidth = 2 + prog * 3;
      const rLen = 140 + (1 - prog) * 210;
      for (let aIdx = 0; aIdx < 4; aIdx++) {
        const a = aIdx * (Math.PI * 0.25) + (1 - prog) * 0.5;
        ctx.beginPath();
        ctx.moveTo(bossIntroX - Math.cos(a) * rLen, bossIntroY - Math.sin(a) * rLen);
        ctx.lineTo(bossIntroX + Math.cos(a) * rLen, bossIntroY + Math.sin(a) * rLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (bossDeathTimer > 0) {
      const bCol = sim.activeBossDef ? sim.activeBossDef.accentColor : theme.css.danger;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const cyc = (sim.simTime * 2.6 + k * 0.333) % 1;
        ctx.strokeStyle = bCol;
        ctx.globalAlpha = (1 - cyc) * 0.9;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.arc(bossDeathX, bossDeathY, 26 + cyc * 230, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Optional Enemy Warning Lasers, Live High-Energy Boss Beams & Knife-Sharp Dark-Outlined Enemy Bullets
    const simCombat = sim as SimulationWithRenderExtras;
    const telegraphs = extras?.enemyTelegraphs ?? simCombat.enemyTelegraphs ?? null;
    if (telegraphs && telegraphs.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < telegraphs.count; i++) {
        const x1 = telegraphs.x1[i];
        const y1 = telegraphs.y1[i];
        const x2 = telegraphs.x2[i];
        const y2 = telegraphs.y2[i];
        let charge = 0.5;
        if (telegraphs.progress) {
          charge = telegraphs.progress[i];
        } else if (telegraphs.timer && telegraphs.maxTimer && telegraphs.maxTimer[i] > 0.0001) {
          charge = 1 - telegraphs.timer[i] / telegraphs.maxTimer[i];
        } else if (telegraphs.life && telegraphs.maxLife && telegraphs.maxLife[i] > 0.0001) {
          charge = 1 - telegraphs.life[i] / telegraphs.maxLife[i];
        }
        charge = Math.max(0, Math.min(1, charge));
        const isFiring =
          (telegraphs.phase ? telegraphs.phase[i] === 1 : false) ||
          (telegraphs.firing ? telegraphs.firing[i] !== 0 : false);
        const baseW = telegraphs.width ? telegraphs.width[i] : 20;
        const rr = telegraphs.r ? Math.min(255, (telegraphs.r[i] * 255) | 0) : 255;
        const gg = telegraphs.g ? Math.min(255, (telegraphs.g[i] * 255) | 0) : 44;
        const bb = telegraphs.b ? Math.min(255, (telegraphs.b[i] * 255) | 0) : 112;

        if (isFiring) {
          ctx.strokeStyle = `rgba(${rr},${gg},${bb},0.42)`;
          ctx.lineWidth = baseW * 2.35;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(${rr},${gg},${bb},0.88)`;
          ctx.lineWidth = baseW * 1.25;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,248,252,0.98)';
          ctx.lineWidth = Math.max(3, baseW * 0.44);
          ctx.stroke();
        } else {
          const warnW = Math.max(3, baseW * (1.5 - 1.05 * charge));
          ctx.strokeStyle = `rgba(${rr},${gg},${bb},${(0.28 + 0.55 * charge).toFixed(2)})`;
          ctx.lineWidth = warnW;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,235,248,${(0.35 + 0.65 * charge * charge).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.2, 3.0 * charge);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const enemyBullets = extras?.enemyBullets ?? simCombat.enemyBullets ?? null;
    if (enemyBullets && enemyBullets.count > 0) {
      const ebPolarity = enemyBullets.polarity;
      ctx.save();
      for (let i = 0; i < enemyBullets.count; i++) {
        const x = enemyBullets.x[i];
        const y = enemyBullets.y[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;
        const isRef = enemyBullets.reflected ? enemyBullets.reflected[i] !== 0 : false;
        const bPol = !isRef && ebPolarity ? ebPolarity[i] : POLARITY_NONE;
        const bKind = enemyBullets.kind ? enemyBullets.kind[i] : 0;
        const r = enemyBullets.radius ? enemyBullets.radius[i] : enemyBullets.size ? enemyBullets.size[i] * 0.55 : 7.5;
        const spin = (enemyBullets.angle ? enemyBullets.angle[i] : 0) + sim.simTime * 7.5 + i * 1.17;

        ctx.save();
        ctx.translate(x, y);
        if (bPol === POLARITY_SOLAR) {
          // POLARITY_SOLAR: pitch-black contour + crimson/molten-gold solar dual-prism ring + warm amber core
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = 'rgba(8,3,4,0.98)';
          ctx.fillStyle = '#e82420';
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.rotate(sim.simTime * 4.5 + i);
          ctx.strokeStyle = '#ffbe28';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(r * 0.96, 0);
          ctx.lineTo(0, r * 0.96);
          ctx.lineTo(-r * 0.96, 0);
          ctx.lineTo(0, -r * 0.96);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = '#ffe878';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
          ctx.fill();
        } else if (bPol === POLARITY_ASTRAL) {
          // POLARITY_ASTRAL: pitch-black contour + star-blue/aurora ice-cyan hex crystal ring + frost core
          ctx.rotate(-sim.simTime * 3.8 + i);
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = 'rgba(3,8,20,0.98)';
          ctx.fillStyle = '#2068ff';
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * r * 1.32;
            const hy = Math.sin(a) * r * 1.32;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#28ecff';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#b4ffff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rr = isRef ? 88 : enemyBullets.r ? Math.min(255, (enemyBullets.r[i] * 255) | 0) : 255;
          const gg = isRef ? 240 : enemyBullets.g ? Math.min(255, (enemyBullets.g[i] * 255) | 0) : bKind === 1 ? 48 : 148;
          const bb = isRef ? 255 : enemyBullets.b ? Math.min(255, (enemyBullets.b[i] * 255) | 0) : bKind === 1 ? 124 : 36;

          ctx.rotate(bKind === 1 ? 0 : spin);
          ctx.lineWidth = 3.0;
          ctx.strokeStyle = isRef ? 'rgba(6,24,42,0.96)' : 'rgba(6,4,10,0.98)';
          ctx.fillStyle = `rgba(${rr},${gg},${bb},0.98)`;
          ctx.beginPath();
          if (bKind === 1 && !isRef) {
            ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
          } else {
            ctx.moveTo(r * 1.38, 0);
            ctx.lineTo(0, r * 1.25);
            ctx.lineTo(-r * 1.38, 0);
            ctx.lineTo(0, -r * 1.25);
            ctx.closePath();
          }
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isRef ? '#b4ffff' : '#ffe9b8';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // Pulsing Stationary Prism Mines
    const mines = sim.prismMines;
    if (mines.count > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < mines.count; i++) {
        const mx = mines.x[i];
        const my = mines.y[i];
        if (mx < minX || mx > maxX || my < minY || my > maxY) continue;
        const frac = Math.max(0, Math.min(1, mines.fuse[i] / mines.maxFuse[i]));
        const rad = mines.radius[i];
        ctx.strokeStyle = `rgba(255, 86, 160, ${(0.48 + (1 - frac) * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(mx, my, rad * (0.35 + 0.65 * frac), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 110, 195, 0.92)';
        ctx.beginPath();
        ctx.moveTo(mx + rad * 0.55, my);
        ctx.lineTo(mx, my + rad * 0.55);
        ctx.lineTo(mx - rad * 0.55, my);
        ctx.lineTo(mx, my - rad * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // L1 Refined Ground Pickups (17px Crisp Emerald Medkits + 7.5px/11.5px Soft XP Pearls)
    const pk = sim.pickups;
    if (pk.count > 0) {
      const pkCol = rgbaStr(theme.pickupColor, 0.46);
      ctx.save();
      for (let i = 0; i < pk.count; i++) {
        const px = pk.x[i];
        const py = pk.y[i];
        if (px < minX || px > maxX || py < minY || py > maxY) continue;
        const pKind = pk.kind[i];
        if (pKind === 2) {
          // L1 Refined Medkit: crisp 17px emerald circle + pure-white '+' cross + restrained 0.62 outer ring
          const breath = 0.5 + 0.5 * Math.sin(sim.simTime * 6.0 + i);
          ctx.save();
          ctx.translate(px, py);
          ctx.strokeStyle = `rgba(52, 240, 152, ${(0.42 + 0.2 * breath).toFixed(2)})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, 10.5 + breath * 1.4, sim.simTime * 2.0, sim.simTime * 2.0 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#064e3b';
          ctx.strokeStyle = '#30dc8e';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1.6, -5.0, 3.2, 10.0);
          ctx.fillRect(-5.0, -1.6, 10.0, 3.2);
          ctx.restore();
        } else if (pKind === 1) {
          // High-value rich stardust: refined 11.5px warm-gold crystal, alpha 0.68
          ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
          ctx.beginPath();
          ctx.arc(px, py, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 232, 138, 0.68)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(px - 5.6, py);
          ctx.lineTo(px + 5.6, py);
          ctx.moveTo(px, py - 5.6);
          ctx.lineTo(px, py + 5.6);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 243, 176, 0.68)';
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Regular XP stardust: receded 7.5px soft pearl, alpha 0.46
          ctx.fillStyle = 'rgba(84, 240, 224, 0.14)';
          ctx.beginPath();
          ctx.arc(px, py, 3.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pkCol;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Theme-Curated 4-Ghost Afterimages matching the active hull's exact silhouette!
    const hullId = sim.activeHullDef.id;
    if (sim.player.dashTimer > 0 || sim.overdriveActive) {
      const tr = sim.trails;
      const ghostPalettes: readonly RGBA[] = [
        theme.playerTrim,
        theme.playerGlow,
        theme.overdriveAura,
        theme.playerColor,
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      let gCount = 0;
      for (let i = tr.count - 1; i >= 0 && gCount < 4; i--) {
        const alpha = (tr.life[i] / tr.maxLife[i]) * (0.48 - gCount * 0.08) * s.vfxOpacity;
        ctx.save();
        ctx.translate(tr.x[i], tr.y[i]);
        ctx.rotate(tr.angle[i]);
        ctx.strokeStyle = rgbaStr(ghostPalettes[gCount], alpha);
        ctx.lineWidth = 2.4;
        traceHullSilhouette(ctx, hullId, sim.simTime);
        ctx.stroke();
        ctx.restore();
        gCount++;
      }
      ctx.restore();
    }

    // Aim guide & mouse reticle
    if (sim.mode === 'playing') {
      const p = sim.player;
      ctx.strokeStyle = rgbaStr(theme.playerGlow, 0.35);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.angle) * 26, p.y + Math.sin(p.angle) * 26);
      ctx.lineTo(p.x + Math.cos(p.angle) * 168, p.y + Math.sin(p.angle) * 168);
      ctx.stroke();
      ctx.setLineDash([]);

      if (input.autoAim) {
        if (sim.autoTargetActive) {
          const r = Math.max(18, sim.autoTargetRadius * 1.25);
          ctx.strokeStyle = rgbaStr(theme.playerTrim, 0.82);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sim.autoTargetX, sim.autoTargetY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (input.useMouseAim) {
        ctx.strokeStyle = rgbaStr(theme.playerGlow, 0.75);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(input.mouseWorldX, input.mouseWorldY, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Enlarged Multi-Layered Player Icebreaker Craft
    const p = sim.player;
    const speedNorm = Math.min(1, Math.hypot(p.vx, p.vy) / 340);
    const plumeLen = 16 + speedNorm * 18 + (p.dashTimer > 0 ? 18 : 0);

    // Overdrive Prism Star-Gate Halo around ship
    if (sim.overdriveActive && sim.overdriveTimer > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(sim.simTime * 1.35);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, s.vfxOpacity * s.vfxBrightness);
      ctx.strokeStyle = rgbaStr(theme.overdriveAura, 0.72);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * 68;
        const hy = Math.sin(a) * 68;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
        ctx.lineTo(Math.cos(a) * 82, Math.sin(a) * 82);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    // L4 Hero Escort Dark Spotlight Cushion (64px radius soft deep-black pad so Hero & Polarity Rings stay 100% locked!)
    const escortGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 64);
    escortGrad.addColorStop(0, 'rgba(4, 5, 10, 0.72)');
    escortGrad.addColorStop(0.55, 'rgba(4, 5, 10, 0.34)');
    escortGrad.addColorStop(1, 'rgba(4, 5, 10, 0)');
    ctx.fillStyle = escortGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(p.angle);

    // Bipolar Phase Twin-Arc Ring around Player Craft + Phase-Shift Flash Wave
    if (playerPolarity === POLARITY_SOLAR || playerPolarity === POLARITY_ASTRAL) {
      const isSolar = playerPolarity === POLARITY_SOLAR;
      const polSpin = sim.simTime * (isSolar ? 1.35 : -1.35);
      ctx.save();
      ctx.rotate(-p.angle);
      ctx.strokeStyle = isSolar ? 'rgba(255, 186, 46, 0.88)' : 'rgba(42, 232, 255, 0.88)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 44, polSpin + 0.16, polSpin + Math.PI - 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 44, polSpin + Math.PI + 0.16, polSpin + Math.PI * 2 - 0.16);
      ctx.stroke();
      ctx.fillStyle = isSolar ? '#ffe478' : '#a8fff8';
      for (let k = 0; k < 2; k++) {
        const ta = polSpin + k * Math.PI;
        ctx.beginPath();
        ctx.arc(Math.cos(ta) * 44, Math.sin(ta) * 44, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (polarityShiftFlashTimer > 0.004) {
      const prog = Math.max(0, Math.min(1, 1 - polarityShiftFlashTimer / 0.34));
      const fade = Math.max(0, Math.min(1, polarityShiftFlashTimer * 3.2));
      const isSolar = playerPolarity === POLARITY_SOLAR;
      const waveR = 38 + prog * 88;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-p.angle);
      ctx.strokeStyle = isSolar
        ? `rgba(255, 192, 52, ${(fade * 0.92).toFixed(2)})`
        : `rgba(42, 232, 255, ${(fade * 0.92).toFixed(2)})`;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(0, 0, waveR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = isSolar
        ? `rgba(46, 224, 255, ${(fade * 0.72).toFixed(2)})`
        : `rgba(255, 92, 46, ${(fade * 0.72).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, waveR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Phase Shield Layers Ring & Orbiting Diamond Ward Pips
    if (phaseShieldLayers > 0) {
      ctx.save();
      ctx.rotate(-p.angle);
      ctx.strokeStyle = 'rgba(116, 245, 255, 0.58)';
      ctx.lineWidth = 2.2;
      const step = (Math.PI * 2) / phaseShieldLayers;
      for (let k = 0; k < phaseShieldLayers; k++) {
        const a0 = -sim.simTime * 0.85 + k * step + 0.1;
        ctx.beginPath();
        ctx.arc(0, 0, 48, a0, a0 + step - 0.2);
        ctx.stroke();
        const wa = sim.simTime * 1.55 + k * step;
        ctx.fillStyle = '#bffbff';
        ctx.beginPath();
        ctx.arc(Math.cos(wa) * 48, Math.sin(wa) * 48, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Graze Instantaneous High-Voltage Arc Flash
    if (grazeFlashTimer > 0.005) {
      const gf = Math.min(1, grazeFlashTimer * 4.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 224, 102, ${(gf * 0.92).toFixed(2)})`;
      ctx.lineWidth = 3.2;
      const ga = sim.simTime * 12;
      ctx.beginPath();
      ctx.arc(0, 0, 38 + (1 - gf) * 14, ga, ga + 1.4);
      ctx.stroke();
      ctx.strokeStyle = `rgba(102, 240, 255, ${(gf * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 38 + (1 - gf) * 14, ga + Math.PI, ga + Math.PI + 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // L4 Perfect Dash Visual Climax (perfectDashFlashTimer > 0): dual cyan-gold prism rings + aurora starburst!
    if (perfectDashFlashTimer > 0.004) {
      const pdFade = Math.min(1, perfectDashFlashTimer / 0.22);
      const pdProg = 1 - Math.min(1, perfectDashFlashTimer / 0.36);
      const outerR = 38 + pdProg * 72;
      const innerR = 29 + pdProg * 56;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-p.angle);
      ctx.strokeStyle = `rgba(56, 245, 255, ${(pdFade * 0.95).toFixed(2)})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 214, 72, ${(pdFade * 0.92).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = -sim.simTime * 5.0 + (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * innerR;
        const hy = Math.sin(a) * innerR;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // Brief high-contrast aurora starburst
      const sbR = 46 + (1 - pdFade) * 16;
      ctx.fillStyle = `rgba(116, 250, 255, ${(pdFade * pdFade * 0.85).toFixed(2)})`;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = (k & 1) === 0 ? sbR : sbR * 0.16;
        const a = sim.simTime * 4.5 + (k * Math.PI) / 4;
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Pulsing invulnerability protective shield ring
    if (p.invulnTimer > 0) {
      const shieldPulse = 0.5 + 0.5 * Math.sin(sim.simTime * 22.0);
      const fadeOut = Math.min(1, p.invulnTimer * 3.2);
      ctx.strokeStyle = `rgba(110, 245, 255, ${(0.72 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 40 + shieldPulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Layer 1: Hull-Specific Propulsion Exhaust Plumes & Charge Coils
    if (hullId === 'auroraX') {
      // Twin angled cyan-violet ion vernier plumes
      ctx.fillStyle = p.dashTimer > 0 ? 'rgba(132,245,255,0.92)' : 'rgba(84,228,255,0.85)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-14, sign * 12);
        ctx.lineTo(-14 - plumeLen * 1.1, sign * 16.5);
        ctx.lineTo(-14, sign * 18);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hullId === 'heliosV') {
      // Heavy triple molten-gold exhaust thrusters + amber railgun charge coils
      ctx.fillStyle = p.dashTimer > 0 ? 'rgba(255,224,102,0.94)' : 'rgba(255,176,56,0.88)';
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(-24 - plumeLen * 1.25, 0);
      ctx.lineTo(-24, 6);
      ctx.closePath();
      ctx.fill();
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-22, sign * 17);
        ctx.lineTo(-22 - plumeLen * 0.9, sign * 20);
        ctx.lineTo(-22, sign * 23);
        ctx.closePath();
        ctx.fill();
      }
      // Pulsing amber charge coils between twin railgun prongs
      ctx.strokeStyle = 'rgba(255,190,62,0.92)';
      ctx.lineWidth = 2.4;
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const cx = 13 + cIdx * 7.5;
        ctx.beginPath();
        ctx.moveTo(cx, -8.5);
        ctx.lineTo(cx, 8.5);
        ctx.stroke();
      }
    } else if (hullId === 'hyperOmega') {
      // Geometric plasma wake + energy tethers linking central core to floating crystal fins
      const breath = 1.55 * Math.sin(sim.simTime * 3.8);
      ctx.fillStyle = 'rgba(196,158,255,0.86)';
      ctx.beginPath();
      ctx.moveTo(-26, -5.5);
      ctx.lineTo(-26 - plumeLen * 1.15, 0);
      ctx.lineTo(-26, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,162,255,0.72)';
      ctx.lineWidth = 2.0;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, sign * 12);
        ctx.lineTo(0, sign * (19.5 + breath));
        ctx.stroke();
      }
    } else if (hullId === 'valkyrieS') {
      // VALKYRIE-S: Twin broad catamaran ion-teal carrier engines
      ctx.fillStyle = 'rgba(94,234,212,0.88)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-26, sign * 13);
        ctx.lineTo(-26 - plumeLen * 1.12, sign * 17);
        ctx.lineTo(-26, sign * 21);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hullId === 'chronosK') {
      // CHRONOS-K: Focused sapphire-ice chronometric tail plume
      ctx.fillStyle = 'rgba(103,232,249,0.88)';
      ctx.beginPath();
      ctx.moveTo(-26, -5);
      ctx.lineTo(-26 - plumeLen * 1.14, 0);
      ctx.lineTo(-26, 5);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'reaperV') {
      // REAPER-V: Aggressive twin crimson-gold berserk afterburners
      ctx.fillStyle = 'rgba(255,72,108,0.92)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-24, sign * 8.5);
        ctx.lineTo(-24 - plumeLen * 1.24, sign * 12.5);
        ctx.lineTo(-24, sign * 16.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hullId === 'tempestR') {
      // TEMPEST-R: Twin high-voltage storm-blue/violet thrusters + crackling fork arc bridge
      ctx.fillStyle = 'rgba(56,189,248,0.92)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-24, sign * 9.5);
        ctx.lineTo(-24 - plumeLen * 1.2, sign * 13.5);
        ctx.lineTo(-24, sign * 17.5);
        ctx.closePath();
        ctx.fill();
      }
      const j = Math.sin(sim.simTime * 46) * 2.5;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(16, -6.5);
      ctx.lineTo(18 + j, 0);
      ctx.lineTo(16, 6.5);
      ctx.moveTo(25, -6.5);
      ctx.lineTo(23 - j, 0);
      ctx.lineTo(25, 6.5);
      ctx.stroke();
    } else if (hullId === 'bastionM') {
      // BASTION-M: Broad central golden fortress booster + twin emerald wing-sponson thrusters
      ctx.fillStyle = 'rgba(251,191,36,0.9)';
      ctx.beginPath();
      ctx.moveTo(-28, -7);
      ctx.lineTo(-28 - plumeLen * 1.12, 0);
      ctx.lineTo(-28, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(52,211,153,0.88)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-22, sign * 21);
        ctx.lineTo(-22 - plumeLen * 0.88, sign * 25);
        ctx.lineTo(-22, sign * 29);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hullId === 'mirageN') {
      // MIRAGE-N: Twin violet-cyan holographic refractive plumes
      ctx.fillStyle = 'rgba(232,121,249,0.86)';
      ctx.beginPath();
      ctx.moveTo(-24, 7.5);
      ctx.lineTo(-24 - plumeLen * 1.12, 11.5);
      ctx.lineTo(-24, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(56,232,255,0.86)';
      ctx.beginPath();
      ctx.moveTo(-24, -7.5);
      ctx.lineTo(-24 - plumeLen * 1.12, -11.5);
      ctx.lineTo(-24, -14.5);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'novaX') {
      // NOVA-X: Royal violet-magenta singularity main drive plume
      ctx.fillStyle = 'rgba(168,85,247,0.92)';
      ctx.beginPath();
      ctx.moveTo(-30, -6.5);
      ctx.lineTo(-30 - plumeLen * 1.24, 0);
      ctx.lineTo(-30, 6.5);
      ctx.closePath();
      ctx.fill();
    } else {
      // PRISM-01 twin thruster plumes
      ctx.fillStyle = rgbaStr(p.dashTimer > 0 ? theme.playerCore : theme.playerTrim, 0.85);
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-14, sign * 7);
        ctx.lineTo(-14 - plumeLen, sign * 10);
        ctx.lineTo(-14, sign * 13);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Layers 2 & 3: Rich Metallic / Crystalline 3D Gradient Armor + Signature Bevel Trim (All 11 Hulls)
    const bodyGrad = ctx.createLinearGradient(-32, -26, 34, 26);
    const trimGrad = ctx.createLinearGradient(-32, -24, 34, 24);
    if (hullId === 'auroraX') {
      bodyGrad.addColorStop(0, '#13122a');
      bodyGrad.addColorStop(0.55, '#241c4a');
      bodyGrad.addColorStop(1, '#182b46');
      trimGrad.addColorStop(0, '#b86bff');
      trimGrad.addColorStop(0.55, '#64c6ff');
      trimGrad.addColorStop(1, '#36f2ff');
    } else if (hullId === 'heliosV') {
      bodyGrad.addColorStop(0, '#1e1613');
      bodyGrad.addColorStop(0.55, '#3a291e');
      bodyGrad.addColorStop(1, '#4c3422');
      trimGrad.addColorStop(0, '#ff8c2b');
      trimGrad.addColorStop(0.55, '#ffcb57');
      trimGrad.addColorStop(1, '#ffe694');
    } else if (hullId === 'hyperOmega') {
      bodyGrad.addColorStop(0, '#171128');
      bodyGrad.addColorStop(0.5, '#2d1a4b');
      bodyGrad.addColorStop(1, '#182c48');
      trimGrad.addColorStop(0, '#ff52d4');
      trimGrad.addColorStop(0.5, '#c486ff');
      trimGrad.addColorStop(1, '#52f0ff');
    } else if (hullId === 'valkyrieS') {
      bodyGrad.addColorStop(0, '#14202e');
      bodyGrad.addColorStop(0.55, '#263e54');
      bodyGrad.addColorStop(1, '#355870');
      trimGrad.addColorStop(0, '#38bdf8');
      trimGrad.addColorStop(0.55, '#5eead4');
      trimGrad.addColorStop(1, '#e6faff');
    } else if (hullId === 'chronosK') {
      bodyGrad.addColorStop(0, '#141538');
      bodyGrad.addColorStop(0.55, '#282262');
      bodyGrad.addColorStop(1, '#1d365c');
      trimGrad.addColorStop(0, '#818cf8');
      trimGrad.addColorStop(0.55, '#67e8f9');
      trimGrad.addColorStop(1, '#fde68a');
    } else if (hullId === 'reaperV') {
      bodyGrad.addColorStop(0, '#0f080e');
      bodyGrad.addColorStop(0.55, '#27101b');
      bodyGrad.addColorStop(1, '#3b1420');
      trimGrad.addColorStop(0, '#e11d48');
      trimGrad.addColorStop(0.6, '#fb7185');
      trimGrad.addColorStop(1, '#facc15');
    } else if (hullId === 'tempestR') {
      bodyGrad.addColorStop(0, '#0d1e38');
      bodyGrad.addColorStop(0.55, '#1d3e6a');
      bodyGrad.addColorStop(1, '#265688');
      trimGrad.addColorStop(0, '#818cf8');
      trimGrad.addColorStop(0.55, '#38bdf8');
      trimGrad.addColorStop(1, '#fde047');
    } else if (hullId === 'bastionM') {
      bodyGrad.addColorStop(0, '#171b24');
      bodyGrad.addColorStop(0.55, '#2b3242');
      bodyGrad.addColorStop(1, '#3b4456');
      trimGrad.addColorStop(0, '#d97706');
      trimGrad.addColorStop(0.55, '#fbbf24');
      trimGrad.addColorStop(1, '#fef08a');
    } else if (hullId === 'mirageN') {
      bodyGrad.addColorStop(0, '#160c2b');
      bodyGrad.addColorStop(0.55, '#311a5c');
      bodyGrad.addColorStop(1, '#1c3b5c');
      trimGrad.addColorStop(0, '#e879f9');
      trimGrad.addColorStop(0.55, '#a855f7');
      trimGrad.addColorStop(1, '#38e8ff');
    } else if (hullId === 'novaX') {
      bodyGrad.addColorStop(0, '#080412');
      bodyGrad.addColorStop(0.55, '#1e0e38');
      bodyGrad.addColorStop(1, '#33124a');
      trimGrad.addColorStop(0, '#a855f7');
      trimGrad.addColorStop(0.55, '#ff5d8f');
      trimGrad.addColorStop(1, '#ffd166');
    } else {
      bodyGrad.addColorStop(0, '#111c2a');
      bodyGrad.addColorStop(0.55, '#1f344c');
      bodyGrad.addColorStop(1, '#26445f');
      trimGrad.addColorStop(0, '#38c8ff');
      trimGrad.addColorStop(0.6, '#52f4ff');
      trimGrad.addColorStop(1, '#dcffff');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = trimGrad;
    ctx.lineWidth = 2.8;
    traceHullSilhouette(ctx, hullId, sim.simTime);
    ctx.fill();
    ctx.stroke();

    // Layer 4: Signature Hull Canopy, Structural Highlights & Glowing Reactor Core
    if (hullId === 'auroraX') {
      ctx.fillStyle = 'rgba(202,232,255,0.92)';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-2, 4.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-2, -4.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#36f2ff';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-2, 3.8);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-2, -3.8);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'heliosV') {
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(0, 11.2, 28, 3.4);
      ctx.fillRect(0, -14.6, 28, 3.4);

      ctx.strokeStyle = '#ffcb57';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-5, 0, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(-5, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'hyperOmega') {
      ctx.save();
      ctx.rotate(sim.simTime * 1.15);
      ctx.strokeStyle = 'rgba(186,136,255,0.92)';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(1, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(1, 7.5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(1, -7.5);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'valkyrieS') {
      // Twin flight deck launch strips + central drone landing pad circle & teal core
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(-10, 14.5, 36, 2.8);
      ctx.fillRect(-10, -17.3, 36, 2.8);
      ctx.strokeStyle = '#e6faff';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(-8, 0, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38f2e6';
      ctx.beginPath();
      ctx.arc(-8, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'chronosK') {
      // Counter-rotating inner temporal astrolabe ring + ice-white crystal core
      ctx.save();
      ctx.rotate(-sim.simTime * 1.4);
      ctx.strokeStyle = 'rgba(253,230,138,0.88)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-10, 0);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'reaperV') {
      // Crimson predatory visor + pulsing blood-gold core
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(2, 5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(2, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-4, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'tempestR') {
      // Chrome-blue storm canopy + high-voltage gold prong tips + electric core
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-1, 4.8);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-1, -4.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(28, 7.5, 5, 3);
      ctx.fillRect(28, -10.5, 5, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-4, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'bastionM') {
      // 4 bright gold cannon muzzle tips + unmistakable central emerald shield core & guard ring
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(32, 10.5, 4, 4);
      ctx.fillRect(32, -14.5, 4, 4);
      ctx.fillRect(26, 25, 4, 4);
      ctx.fillRect(26, -29, 4, 4);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-2, 0, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(-2, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (hullId === 'mirageN') {
      // Dichroic mirror wing fold lines + iridescent orchid-cyan core
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(15, 16);
      ctx.lineTo(-4, 24);
      ctx.moveTo(15, -16);
      ctx.lineTo(-4, -24);
      ctx.stroke();
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(1, 5.2);
      ctx.lineTo(-8, 0);
      ctx.lineTo(1, -5.2);
      ctx.closePath();
      ctx.fill();
    } else if (hullId === 'novaX') {
      // Rotating molten-gold/magenta event horizon ring + pitch-black singularity pit
      ctx.save();
      ctx.rotate(sim.simTime * 2.8);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#05020a';
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#d8ffff';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(0, 5.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, -5.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#48f8e0';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-3, 6.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-3, -6.5);
      ctx.closePath();
      ctx.fill();
    }

    // L4 Sharp Muzzle Flash Starburst right in front of gun prow (muzzleFlashTimer > 0)
    if (muzzleFlashTimer > 0.003) {
      const mf = Math.min(1, muzzleFlashTimer / 0.065);
      const isSolarPol = playerPolarity === POLARITY_SOLAR;
      const isAstralPol = playerPolarity === POLARITY_ASTRAL;
      const mfStroke = isSolarPol
        ? `rgba(255, 204, 68, ${(0.95 * mf).toFixed(2)})`
        : isAstralPol
          ? `rgba(60, 240, 255, ${(0.95 * mf).toFixed(2)})`
          : rgbaStr(theme.playerTrim, 0.95 * mf);
      const mfCore = isSolarPol
        ? `rgba(255, 246, 198, ${(0.92 * mf).toFixed(2)})`
        : isAstralPol
          ? `rgba(216, 255, 255, ${(0.92 * mf).toFixed(2)})`
          : rgbaStr(theme.playerCore, 0.92 * mf);
      const mx = 33;
      const starR = 11 + 11 * mf;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = mfStroke;
      ctx.beginPath();
      ctx.moveTo(mx + starR * 1.6, 0);
      ctx.lineTo(mx + starR * 0.2, starR * 0.22);
      ctx.lineTo(mx, starR * 0.95);
      ctx.lineTo(mx - starR * 0.2, starR * 0.22);
      ctx.lineTo(mx - starR * 0.65, 0);
      ctx.lineTo(mx - starR * 0.2, -starR * 0.22);
      ctx.lineTo(mx, -starR * 0.95);
      ctx.lineTo(mx + starR * 0.2, -starR * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mfCore;
      ctx.beginPath();
      ctx.moveTo(mx + starR * 1.1, 0);
      ctx.lineTo(mx, starR * 0.36);
      ctx.lineTo(mx - starR * 0.32, 0);
      ctx.lineTo(mx, -starR * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();

    // Foreground Screen-Space Damage Numbers & Off-Screen Tactical Edge Pointers (shared zero-GC helper)
    renderDamageOverlayToContext(ctx, {
      sim: simExt,
      theme,
      camX,
      camY,
      zoom,
      cssWidth: w,
      cssHeight: h,
      showDamageNumbers: this.settings.showDamageNumbers ?? true,
      damageNumbersOverride: extras?.damageNumbers,
      arenaFeaturesOverride: extras?.arenaFeatures,
    });

    // Note: Zero screen-edge border flash (all optical spectacle renders strictly in-world!)
    if (this.chromaFlash > 0.005) {
      this.chromaFlash *= 0.84;
      if (this.chromaFlash < 0.005) this.chromaFlash = 0;
    }
  }

  private renderArenaFeatures2D(
    ctx: CanvasRenderingContext2D,
    features: ArenaFeaturePool,
    simTime: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < features.count; i++) {
      const x = features.x[i];
      const y = features.y[i];
      const rad = features.radius[i];
      if (x + rad * 1.4 < minX || x - rad * 1.4 > maxX || y + rad * 1.4 < minY || y - Math.max(rad * 1.4, 240) > maxY) continue;

      const kind = features.kind[i];
      const st = features.state[i];
      const flags = features.flags[i];
      const inside = (flags & FEATURE_FLAG_PLAYER_INSIDE) !== 0;
      const hitFlash = (flags & FEATURE_FLAG_HIT_FLASH) !== 0;
      const prog = Math.max(0, Math.min(1, features.progress[i]));
      const col = rgbFloatStr(features.colorR[i], features.colorG[i], features.colorB[i], 0.92);

      ctx.save();
      ctx.translate(x, y);
      if (kind === FEATURE_BEACON) {
        // L1 Restrained Landmark Ring: fine lines & 0.38~0.55 idle opacity (brightening up to 0.85 when player enters!)
        ctx.fillStyle = inside ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.05)';
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();

        const inwardCycle = (simTime * 0.72 + i * 0.31) % 1.0;
        const inwardR = rad * (1.0 - inwardCycle * 0.66);
        const inwardAlpha = Math.sin(inwardCycle * Math.PI) * (inside ? 0.72 : 0.42);
        ctx.strokeStyle = `rgba(52, 245, 178, ${inwardAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, inwardR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = inside ? 'rgba(74, 222, 128, 0.85)' : 'rgba(44, 242, 194, 0.42)';
        ctx.lineWidth = inside ? 2.0 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();

        if (prog > 0.005) {
          ctx.strokeStyle = inside ? 'rgba(184, 255, 246, 0.85)' : 'rgba(52, 245, 184, 0.54)';
          ctx.lineWidth = inside ? 3.2 : 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, rad + 4, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
          ctx.stroke();
        }
        const pylonR = Math.max(14, rad * 0.2);
        ctx.fillStyle = 'rgba(10, 38, 34, 0.88)';
        ctx.strokeStyle = inside ? 'rgba(52, 245, 184, 0.85)' : 'rgba(52, 245, 184, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = simTime * 0.35 + (k / 8) * Math.PI * 2;
          const px = Math.cos(a) * pylonR;
          const py = Math.sin(a) * pylonR;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind === FEATURE_REFRACT_PILLAR) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hitFlash ? 'rgba(200,252,255,0.62)' : 'rgba(20, 52, 66, 0.82)';
        ctx.strokeStyle = hitFlash ? '#ffffff' : rgbFloatStr(features.colorR[i], features.colorG[i], features.colorB[i], 0.52);
        ctx.lineWidth = hitFlash ? 3.0 : 1.8;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind === FEATURE_VOID_RIFT) {
        // Hostile 16-tooth crimson-dark-purple serrated sawtooth hazard outer ring
        ctx.save();
        ctx.rotate(-simTime * 1.35 + i);
        ctx.fillStyle = 'rgba(128, 12, 56, 0.18)';
        ctx.strokeStyle = hitFlash ? '#ffffff' : '#ff2255';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 32; k++) {
          const a = (k / 32) * Math.PI * 2;
          const tr = (k & 1) === 0 ? rad * 1.36 : rad * 1.12;
          const tx = Math.cos(a) * tr;
          const ty = Math.sin(a) * tr;
          if (k === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(16, 4, 28, 0.94)';
        ctx.strokeStyle = hitFlash ? '#ffffff' : col;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const hpFrac =
          features.maxHp[i] > 0.001
            ? Math.max(0, Math.min(1, features.hp[i] / features.maxHp[i]))
            : Math.max(0, Math.min(1, features.timer[i] / Math.max(0.01, features.maxTimer[i])));
        ctx.strokeStyle = 'rgba(255, 59, 114, 0.82)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.06, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpFrac);
        ctx.stroke();
      } else if (kind === FEATURE_SLIPSTREAM) {
        if (st === FEATURE_STATE_COOLDOWN) {
          ctx.strokeStyle = 'rgba(110, 152, 174, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(32, 236, 176, 0.06)';
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 248, 204, 0.52)';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, rad, simTime * 2, simTime * 2 + Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.46)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.78, -simTime * 2.5, -simTime * 2.5 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (kind === FEATURE_DROP_POD) {
        if (st === FEATURE_STATE_TELEGRAPH) {
          ctx.fillStyle = 'rgba(255, 209, 102, 0.06)';
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 214, 102, 0.48)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.52)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, rad * (1 - prog * 0.75), 0, Math.PI * 2);
          ctx.stroke();
        } else if (st === FEATURE_STATE_ACTIVE) {
          // Restrained warm-gold/emerald ground ring (0.44~0.54) + slim golden supply pillar
          const pillarPulse = 0.82 + 0.18 * Math.sin(simTime * 5.5 + i);
          const beamGrad = ctx.createLinearGradient(0, 0, 0, -210);
          beamGrad.addColorStop(0, `rgba(255, 209, 102, ${(0.36 * pillarPulse).toFixed(2)})`);
          beamGrad.addColorStop(0.65, `rgba(255, 214, 102, ${(0.14 * pillarPulse).toFixed(2)})`);
          beamGrad.addColorStop(1, 'rgba(255, 214, 102, 0)');
          ctx.fillStyle = beamGrad;
          ctx.fillRect(-9, -210, 18, 210);

          ctx.strokeStyle = `rgba(74, 222, 128, ${(0.46 * pillarPulse).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.24, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(54, 42, 14, 0.9)';
          ctx.strokeStyle = hitFlash ? '#ffffff' : 'rgba(255, 209, 102, 0.72)';
          ctx.lineWidth = 2.2;
          const rPod = Math.max(18, rad * 0.85);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k / 6) * Math.PI * 2;
            const px = Math.cos(a) * rPod;
            const py = Math.sin(a) * rPod;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  dispose(): void {
    // Nothing to release for Canvas2D
  }
}
