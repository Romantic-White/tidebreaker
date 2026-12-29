import { getSectorChapterIndex, SECTOR_CHAPTERS } from '../config/encounters.ts';
import { ThemePalette } from '../config/themes.ts';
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
  FEATURE_FLAG_HIGH_VALUE,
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
  BULLET_FLAG_CRIT,
  BULLET_FLAG_REFRACTED,
  BULLET_FLAG_RETURNING,
  BULLET_PIERCE,
  ELITE_AFFIX_BOUNTY,
  ELITE_AFFIX_FORTIFIED,
  ELITE_AFFIX_FRENZY,
  ELITE_AFFIX_SPLITTER,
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
  FLAG_AEGIS_SHIELDED,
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
import { DamageOverlayRenderer } from './damageOverlay.ts';
import { PostProcessPipeline, PostProcessState } from './postProcess.ts';
import { IRenderer } from './renderer.ts';
import {
  ELEMENTAL_PALETTES,
  getThemeOpticalTriad,
  pushVfxInstances,
  pushVfxOpaqueInstances,
  VFX_EXTRA_SDF_GLSL,
  VFX_SHAPE_BOOMERANG,
  VFX_SHAPE_CRESCENT,
  VFX_SHAPE_HEX_RING,
  VFX_SHAPE_STARBURST,
} from './vfxRendererExt.ts';

export type { PostProcessState } from './postProcess.ts';

/**
 * Optional zero-GC read-only view for enemy warning lasers & live firing beams.
 * Automatically read from `(sim as any).enemyTelegraphs` or passed via `render(..., extras)`.
 */
export interface RenderableTelegraphs {
  readonly count: number;
  readonly x1: Float32Array;
  readonly y1: Float32Array;
  readonly x2: Float32Array;
  readonly y2: Float32Array;
  readonly width?: Float32Array;
  readonly timer?: Float32Array;
  readonly maxTimer?: Float32Array;
  readonly life?: Float32Array;
  readonly maxLife?: Float32Array;
  readonly progress?: Float32Array;
  readonly phase?: Uint8Array;
  readonly firing?: Uint8Array;
  readonly kind?: Uint8Array;
  readonly r?: Float32Array;
  readonly g?: Float32Array;
  readonly b?: Float32Array;
}

/**
 * Optional zero-GC read-only view for enemy projectiles & sniper diamond bolts.
 * Automatically read from `(sim as any).enemyBullets` or passed via `render(..., extras)`.
 */
export interface RenderableEnemyBullets {
  readonly count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx?: Float32Array;
  readonly vy?: Float32Array;
  readonly angle?: Float32Array;
  readonly radius?: Float32Array;
  readonly size?: Float32Array;
  readonly life?: Float32Array;
  readonly maxLife?: Float32Array;
  readonly kind?: Uint8Array;
  readonly grazed?: Uint8Array;
  readonly reflected?: Uint8Array;
  readonly polarity?: Uint8Array;
  readonly r?: Float32Array;
  readonly g?: Float32Array;
  readonly b?: Float32Array;
}

/**
 * Shared Wave 2A/V2 render extras contract (also defensively read directly from `sim`).
 */
export interface RenderExtras {
  readonly enemyTelegraphs?: RenderableTelegraphs | null;
  readonly enemyBullets?: RenderableEnemyBullets | null;
  readonly arenaFeatures?: ArenaFeaturePool | null;
  readonly damageNumbers?: DamageNumberPool | null;
  readonly bossIntroTimer?: number;
  readonly bossIntroMax?: number;
  readonly bossIntroX?: number;
  readonly bossIntroY?: number;
  readonly bossDeathTimer?: number;
  readonly bossDeathX?: number;
  readonly bossDeathY?: number;
  readonly phaseShieldLayers?: number;
  readonly grazeFlashTimer?: number;
  readonly musicBeatPhase?: number;
  readonly playerPolarity?: number;
  readonly polarityShiftFlashTimer?: number;
  readonly activeChapterIndex?: number;
  readonly muzzleFlashTimer?: number;
  readonly perfectDashFlashTimer?: number;
  readonly bossStaggerTimer?: number;
}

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

const MAX_INSTANCES = 48000;
const FLOATS_PER_INSTANCE = 12; // posSize(4) + rotShapeParamFlash(4) + rgba(4)

const SHAPE_LIGHT_NEEDLE = 17.0;
const SHAPE_ENEMY_LASER = 18.0;
const SHAPE_ENEMY_BOLT = 19.0;
const SHAPE_HEX_SHIELD = 20.0;
const SHAPE_KITE = 21.0;
const SHAPE_PENTAGON = 22.0;
const SHAPE_SPIRAL_CROSS = 23.0;
const SHAPE_OCTAGON = 24.0;
const SHAPE_SAW_STAR = 25.0;
const SHAPE_MINELAYER = 28.0;
const SHAPE_DODECAGON = 29.0;
const SHAPE_STAR_PYLON = 30.0;
const SHAPE_SNOWFLAKE = 31.0;
const SHAPE_HULL_PRISM = 11.0;
const SHAPE_HULL_AURORA = 32.0;
const SHAPE_HULL_HELIOS = 33.0;
const SHAPE_HULL_OMEGA = 34.0;
const SHAPE_HULL_VALKYRIE = 35.0;
const SHAPE_HULL_CHRONOS = 36.0;
const SHAPE_HULL_REAPER = 37.0;
const SHAPE_DEBRIS = 38.0;
const SHAPE_ELITE_FRAME = 39.0;
const SHAPE_PROGRESS_ARC = 40.0;
const SHAPE_VOID_SWIRL = 41.0;
// Note: 42.0 (VFX_SHAPE_HONEYCOMB_RING) and 43.0 (VFX_SHAPE_ACCRETION_VORTEX) are owned by vfxRendererExt.ts
const SHAPE_HULL_TEMPEST = 44.0;
const SHAPE_HULL_BASTION = 45.0;
const SHAPE_HULL_MIRAGE = 46.0;
const SHAPE_HULL_NOVA = 47.0;
const SHAPE_MEDKIT_CROSS = 48.0;
const SHAPE_XP_GEM = 49.0;
const SHAPE_RIFT_HAZARD_RING = 50.0;

// Zero-GC Elite affix RGB lookup (index 0..4 => [r, g, b])
export const ELITE_AFFIX_RGB = new Float32Array([
  1.0, 0.88, 0.56, // 0: generic elite ivory-gold
  1.0, 0.24, 0.32, // 1: FRENZY blazing crimson
  0.28, 0.94, 1.0, // 2: FORTIFIED crystalline cyan
  1.0, 0.72, 0.22, // 3: SPLITTER molten amber
  1.0, 0.92, 0.34, // 4: BOUNTY pure liquid gold
]);

// Base identity hues for enemy kinds 7..17 before 35% theme color harmonization (non-UMBRA)
const ENEMY_RAW_RGB = new Float32Array(18 * 3);
// Populate once at module init (zero per-frame allocations)
{
  const setRaw = (k: number, r: number, g: number, b: number): void => {
    const o = k * 3;
    ENEMY_RAW_RGB[o] = r;
    ENEMY_RAW_RGB[o + 1] = g;
    ENEMY_RAW_RGB[o + 2] = b;
  };
  setRaw(ENEMY_SNIPER, 0.96, 0.56, 1.0);
  setRaw(ENEMY_STEALTH_KITE, 0.58, 0.74, 1.0);
  setRaw(ENEMY_AEGIS_PENTAGON, 0.36, 0.95, 1.0);
  setRaw(ENEMY_SPIRAL_CROSS, 1.0, 0.62, 0.24);
  setRaw(ENEMY_OCTO_HIVE, 0.3, 0.96, 0.64);
  setRaw(ENEMY_SAW_CHARGER, 1.0, 0.28, 0.36);
  setRaw(ENEMY_TWIN_ORBIT, 1.0, 0.34, 0.82);
  setRaw(ENEMY_PRISM_MINELAYER, 0.34, 0.94, 0.98);
  setRaw(ENEMY_PHASE_BLINKER, 0.88, 0.42, 1.0);
  setRaw(ENEMY_GRAV_ANCHOR, 1.0, 0.82, 0.28);
  setRaw(ENEMY_NOVA_BEACON, 1.0, 0.56, 0.28);
}

// Curated luxury Obsidian-Gold / Ivory / Molten-Copper palette for UMBRA wireframe theme (kinds 7..17)
const ENEMY_UMBRA_RGB = new Float32Array(18 * 3);
{
  const setU = (k: number, r: number, g: number, b: number): void => {
    const o = k * 3;
    ENEMY_UMBRA_RGB[o] = r;
    ENEMY_UMBRA_RGB[o + 1] = g;
    ENEMY_UMBRA_RGB[o + 2] = b;
  };
  setU(ENEMY_SNIPER, 1.0, 0.94, 0.74); // Starlight champagne ivory
  setU(ENEMY_STEALTH_KITE, 0.88, 0.86, 0.78); // Smoked silver-ivory
  setU(ENEMY_AEGIS_PENTAGON, 0.98, 0.95, 0.84); // Brushed platinum-ivory
  setU(ENEMY_SPIRAL_CROSS, 1.0, 0.64, 0.26); // Forged molten copper
  setU(ENEMY_OCTO_HIVE, 0.94, 0.78, 0.4); // Antique imperial brass
  setU(ENEMY_SAW_CHARGER, 1.0, 0.48, 0.2); // Scorched ember copper
  setU(ENEMY_TWIN_ORBIT, 1.0, 0.84, 0.34); // Liquid eclipse gold
  setU(ENEMY_PRISM_MINELAYER, 0.96, 0.88, 0.56); // Pale gilded brass
  setU(ENEMY_PHASE_BLINKER, 0.99, 0.96, 0.88); // Crisp lunar ivory
  setU(ENEMY_GRAV_ANCHOR, 1.0, 0.76, 0.24); // Deep solar bullion
  setU(ENEMY_NOVA_BEACON, 1.0, 0.88, 0.44); // Radiant white-gold
}

export function buildHarmonizedEnemyPalette(
  theme: ThemePalette,
  outMain: Float32Array,
  outAccent: Float32Array,
): void {
  const isUmbra = theme.wireframeEnemies;
  const p1 = theme.enemyPrimary;
  const p2 = theme.enemySecondary;
  const ph = theme.enemyHeavy;
  const ps = theme.enemySplitter;
  const pp = theme.enemyPulse;

  const write = (k: number, r: number, g: number, b: number, ar: number, ag: number, ab: number): void => {
    const o = k * 3;
    outMain[o] = r;
    outMain[o + 1] = g;
    outMain[o + 2] = b;
    outAccent[o] = ar;
    outAccent[o + 1] = ag;
    outAccent[o + 2] = ab;
  };

  for (let k = ENEMY_SNIPER; k <= ENEMY_NOVA_BEACON; k++) {
    const o = k * 3;
    if (isUmbra) {
      const ur = ENEMY_UMBRA_RGB[o];
      const ug = ENEMY_UMBRA_RGB[o + 1];
      const ub = ENEMY_UMBRA_RGB[o + 2];
      // Refined gold/ivory secondary rings in UMBRA
      const ar = k === ENEMY_GRAV_ANCHOR || k === ENEMY_NOVA_BEACON ? 1.0 : 0.98;
      const ag = k === ENEMY_PHASE_BLINKER ? 0.94 : 0.8;
      const ab = k === ENEMY_PHASE_BLINKER ? 0.8 : 0.34;
      write(k, ur, ug, ub, ar, ag, ab);
    } else {
      const rr = ENEMY_RAW_RGB[o];
      const rg = ENEMY_RAW_RGB[o + 1];
      const rb = ENEMY_RAW_RGB[o + 2];
      // Anchor each archetype to a complementary theme tone (35% blend for unified art direction)
      const anchor =
        k === ENEMY_SNIPER || k === ENEMY_PHASE_BLINKER || k === ENEMY_TWIN_ORBIT
          ? pp
          : k === ENEMY_OCTO_HIVE || k === ENEMY_AEGIS_PENTAGON || k === ENEMY_PRISM_MINELAYER
            ? ph
            : k === ENEMY_GRAV_ANCHOR || k === ENEMY_NOVA_BEACON
              ? ps
              : k === ENEMY_SAW_CHARGER
                ? p1
                : p2;
      const mr = rr * 0.65 + anchor[0] * 0.35;
      const mg = rg * 0.65 + anchor[1] * 0.35;
      const mb = rb * 0.65 + anchor[2] * 0.35;
      const ar =
        k === ENEMY_SNIPER
          ? 1.0 * 0.65 + theme.playerTrim[0] * 0.35
          : k === ENEMY_PHASE_BLINKER
            ? 0.36 * 0.65 + theme.playerCore[0] * 0.35
            : mr;
      const ag =
        k === ENEMY_SNIPER
          ? 0.76 * 0.65 + theme.playerTrim[1] * 0.35
          : k === ENEMY_PHASE_BLINKER
            ? 0.96 * 0.65 + theme.playerCore[1] * 0.35
            : mg;
      const ab =
        k === ENEMY_SNIPER
          ? 0.24 * 0.65 + theme.playerTrim[2] * 0.35
          : k === ENEMY_PHASE_BLINKER
            ? 1.0 * 0.65 + theme.playerCore[2] * 0.35
            : mb;
      write(k, mr, mg, mb, ar, ag, ab);
    }
  }
}

const BG_VERT = `#version 300 es
precision highp float;
out vec2 v_ndc;
void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  v_ndc = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const MAX_GRID_IMPULSES = 16;
const MAX_BG_WORLD_RIPPLES = 6;

const BG_FRAG = `#version 300 es
precision highp float;

in vec2 v_ndc;
out vec4 fragColor;

uniform vec2 u_camPos;
uniform vec2 u_viewHalf;
uniform float u_time;
uniform float u_arenaRadius;
uniform float u_overdrive;
uniform float u_styleMode;
uniform float u_chainEnergy;
uniform float u_vfxIntensity;
uniform float u_lightWaveStrength;
uniform float u_vfxBrightness;
uniform float u_vfxOpacity;
uniform float u_threatClarity;
uniform vec2 u_playerPos;
uniform vec2 u_playerVel;
uniform float u_beatPhase;
uniform vec4 u_bgInner;
uniform vec4 u_bgOuter;
uniform vec4 u_gridColor;
uniform vec4 u_boundaryColor;
uniform vec4 u_overdriveColor;
uniform vec3 u_waveColA;
uniform vec3 u_waveColB;
uniform vec3 u_waveColC;
uniform vec3 u_chapterTint;
uniform vec3 u_chapterAdd;
uniform int u_impulseCount;
uniform vec4 u_impulses[16];      // x, y, radius, strength
uniform vec4 u_impulseColors[16]; // r, g, b, mode (<0 blackhole pull, >0 outward ripple)
uniform int u_worldRippleCount;
uniform vec4 u_worldRipplesA[6];  // wx, wy, radius, thickness
uniform vec4 u_worldRipplesB[6];  // r, g, b, strengthFade

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Fast 2-octave value noise for zero-overhead domain-warped deep-space nebula
float fbm2(vec2 p) {
  float n = vNoise(p) * 0.66;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  n += vNoise(rot * p * 2.08 + vec2(11.3, 5.7)) * 0.34;
  return n;
}

// Crisp twinkling deep-space starfield dust on a sparse parallax hash grid
float starLayer(vec2 p, float cellScale, float density, float t) {
  vec2 gv = p / cellScale;
  vec2 id = floor(gv);
  vec2 f = fract(gv) - 0.5;
  float rnd = hash21(id);
  if (rnd < density) return 0.0;
  vec2 jitter = (vec2(hash21(id + 17.3), hash21(id + 41.7)) - 0.5) * 0.68;
  float d = length(f - jitter);
  float starR = mix(0.022, 0.052, fract(rnd * 31.7));
  float core = smoothstep(starR, 0.0, d);
  float twinkle = 0.58 + 0.42 * sin(t * (1.6 + fract(rnd * 13.1) * 3.4) + rnd * 62.83);
  return core * twinkle;
}

void main() {
  vec2 screenOffset = vec2(v_ndc.x * u_viewHalf.x, -v_ndc.y * u_viewHalf.y);
  vec2 rawWorldPos = u_camPos + screenOffset;
  float screenR = length(v_ndc * vec2(1.0, u_viewHalf.y / max(u_viewHalf.x, 1.0)));

  float warpGain = u_vfxIntensity;
  float clarityScale = u_threatClarity > 0.5 ? 0.84 : 1.0;
  float opticalGain = u_vfxBrightness * (0.42 + 0.58 * u_vfxOpacity) * clarityScale;
  float backdropGain = (0.74 + 0.26 * u_lightWaveStrength) * (u_threatClarity > 0.5 ? 0.92 : 1.0);

  // ==================== LAYER 0 (0.18x PARALLAX): Deep-Space Optical Sanctuary + 5 Sector Chapter Atmosphere ====================
  vec2 pDeep = u_camPos * 0.18 + screenOffset;
  vec3 col = mix(u_bgInner.rgb, u_bgOuter.rgb, clamp(screenR * 1.12, 0.0, 1.0));
  // Smooth 5-chapter atmospheric color evolution (keeps backdrop dark & jewel-contrasting)
  col = max(vec3(0.0), col * u_chapterTint + u_chapterAdd * (0.55 + 0.45 * (1.0 - clamp(screenR, 0.0, 1.0))));

  // 2-Octave Domain-Warped Deep Nebula Veil
  vec2 nebUv = pDeep * 0.00115;
  float drift = u_time * 0.028;
  vec2 qWarp = vec2(
    fbm2(nebUv + vec2(drift, -drift * 0.6)),
    fbm2(nebUv + vec2(3.7 - drift * 0.5, 1.9 + drift * 0.4))
  );
  float neb = fbm2(nebUv + qWarp * 1.15);
  float nebBand = smoothstep(0.28, 0.88, neb);
  vec3 nebCol = mix(u_bgInner.rgb * 1.65, mix(u_waveColA, u_waveColB, qWarp.x), 0.38) * u_chapterTint + u_chapterAdd * 1.6;
  col += nebCol * (nebBand * 0.19 * backdropGain);

  // 4 Theme-Distinct Monumental Deep-Space Backdrops (0.18x parallax, harmonized with active Sector Chapter)
  if (u_styleMode < 0.5) {
    // 01 BLOOM: Sweeping Silk Neon Aurora Curtains
    float curWave = sin(pDeep.x * 0.0022 + qWarp.y * 3.4 + u_time * 0.24)
                  + 0.55 * sin(pDeep.x * 0.0048 - pDeep.y * 0.0014 + u_time * 0.16);
    float curtain = exp(-abs(curWave) * 2.4) * smoothstep(0.24, 0.82, fbm2(pDeep * 0.0014 + vec2(0.0, u_time * 0.05)));
    vec3 auroraCol = mix(u_waveColA, u_waveColB, clamp(0.5 + 0.5 * sin(pDeep.x * 0.0015 + qWarp.x * 2.0), 0.0, 1.0)) * u_chapterTint;
    col += auroraCol * (curtain * 0.18 * backdropGain);
  } else if (u_styleMode < 1.5) {
    // 02 CORONA: Colossal Solar Corona Radiation Vault & Prominence Arcs
    float deepR = length(pDeep);
    float deepAng = atan(pDeep.y, pDeep.x);
    float solarPlume = pow(max(0.0001, 0.5 + 0.5 * sin(deepAng * 9.0 + qWarp.x * 2.6 + u_time * 0.14)), 4.0);
    float coronaArc = exp(-abs(fract(deepR / 580.0 - u_time * 0.012) - 0.5) * 9.0);
    float radialFade = exp(-deepR * 0.00055);
    vec3 coronaCol = mix(u_waveColB, u_waveColA, clamp(0.35 + 0.65 * nebBand, 0.0, 1.0)) * u_chapterTint;
    col += coronaCol * ((solarPlume * 0.12 + coronaArc * 0.10) * (0.45 + 0.55 * radialFade) * backdropGain);
  } else if (u_styleMode < 2.5) {
    // 03 UMBRA: Monumental Inclined Obsidian-Gold Architectural Megastructure Columns + Eclipsed Halo
    vec2 slant = mat2(0.848, -0.53, 0.53, 0.848) * pDeep;
    float colPhase = fract(slant.x / 220.0);
    float pillarBody = smoothstep(0.14, 0.22, colPhase) * (1.0 - smoothstep(0.68, 0.78, colPhase));
    float goldEdge = smoothstep(0.026, 0.004, abs(colPhase - 0.18))
                   + smoothstep(0.022, 0.004, abs(colPhase - 0.73)) * 0.65;
    float flute = 0.55 + 0.45 * sin(slant.y * 0.006 + u_time * 0.12);
    float eclipseR = length(pDeep);
    float eclipseHalo = exp(-abs(eclipseR - 460.0) * 0.012) * 0.17;
    col *= (1.0 - pillarBody * 0.22);
    col += (u_waveColA * u_chapterTint) * (goldEdge * 0.105 * flute + eclipseHalo) * backdropGain;
  } else {
    // 04 FIBRE: Deep-Sea Abyssal Optical Caustic Interference Filaments
    vec2 cUv1 = pDeep * 0.0042 + vec2(u_time * 0.09, -u_time * 0.06);
    vec2 cUv2 = (mat2(0.76, -0.65, 0.65, 0.76) * pDeep) * 0.0048 + vec2(-u_time * 0.07, u_time * 0.08);
    float w1 = sin(cUv1.x + sin(cUv1.y * 1.4 + qWarp.x * 2.0));
    float w2 = sin(cUv2.x + cos(cUv2.y * 1.3 + qWarp.y * 2.0));
    float caustic = pow(max(0.0001, 1.0 - abs(w1 + w2) * 0.52), 5.0);
    vec3 causticCol = mix(u_waveColA, u_waveColB, clamp(nebBand * 0.75, 0.0, 1.0)) * u_chapterTint;
    col += causticCol * (caustic * 0.16 * backdropGain);
  }

  // Fine Twinkling Deep-Space Starfield Dust (2 sparse parallax scales)
  float starA = starLayer(pDeep, 165.0, 0.72, u_time);
  float starB = starLayer(pDeep + vec2(73.0, -41.0), 92.0, 0.83, u_time * 1.35);
  vec3 starCol = mix(vec3(0.86, 0.93, 1.0), u_waveColC, 0.42);
  col += starCol * ((starA * 0.58 + starB * 0.34) * (0.65 + 0.35 * clarityScale));

  // ==================== LAYER 1 (0.45x PARALLAX): Rez Geometric Instrument Compass ====================
  vec2 pMid = u_camPos * 0.45 + screenOffset;
  float midR = length(pMid);
  float midAng = atan(pMid.y, pMid.x);
  float midRingCell = abs(fract(midR / 460.0 + 0.5) - 0.5) * 460.0;
  float midArcGap = smoothstep(-0.22, 0.12, sin(midAng * 6.0 + floor(midR / 460.0 + 0.5) * 1.1));
  float midRing = smoothstep(1.85, 0.35, midRingCell) * (0.35 + 0.65 * midArcGap);

  // Azimuth 15-degree minor ticks & 45-degree major bearing ticks mounted along mid-layer rings
  float tick15 = smoothstep(0.026, 0.006, abs(fract(midAng / 0.26179939 + 0.5) - 0.5))
               * smoothstep(12.0, 2.0, midRingCell);
  float tick45 = smoothstep(0.018, 0.004, abs(fract(midAng / 0.78539816 + 0.5) - 0.5))
               * smoothstep(26.0, 4.0, midRingCell);

  // Subtle giant compass axes & 45-degree bearing sightlines
  float midCross = smoothstep(1.6, 0.3, min(abs(pMid.x), abs(pMid.y))) * 0.48;
  float diagDist = min(abs(pMid.x + pMid.y), abs(pMid.x - pMid.y)) * 0.70710678;
  float midDiag = smoothstep(1.4, 0.3, diagDist) * 0.26;
  float dashMask = 0.55 + 0.45 * smoothstep(-0.1, 0.2, sin(midR * 0.055));

  float compassMask = clamp(midRing * 0.68 + tick15 * 0.55 + tick45 * 0.85 + (midCross + midDiag) * dashMask, 0.0, 1.0);
  vec3 compassCol = mix(u_gridColor.rgb, u_waveColA, 0.36);
  col += compassCol * (compassMask * 0.115 * backdropGain);

  // ==================== LAYER 2 (1.0x WORLD SPACE): Reactive Space-Time Lattice ====================
  vec2 warpOffset = vec2(0.0);
  vec3 impulseCaustic = vec3(0.0);
  float impulseLineBoost = 0.0;

  // Player micro gravitational-lens dimple + soft optical slipstream wake (wakes u_playerPos!)
  vec2 dPlayer = rawWorldPos - u_playerPos;
  float pDist = length(dPlayer);
  float playerWakeMask = 0.0;
  if (pDist < 260.0) {
    float pLens = exp(-(pDist * pDist) / (128.0 * 128.0));
    vec2 pDir = pDist > 0.001 ? (dPlayer / pDist) : vec2(0.0);
    float pSpeed = length(u_playerVel);
    float speedFactor = clamp(pSpeed / 320.0, 0.0, 1.0);
    // Subtle inward gravity dimple under the craft
    warpOffset += pDir * (pLens * (3.2 + 3.4 * speedFactor) * (0.55 + 0.45 * warpGain));
    // Soft luminous wake stretched slightly behind movement direction
    float wakeBoost = pLens * (0.45 + 0.55 * speedFactor);
    if (pSpeed > 24.0) {
      vec2 velDir = u_playerVel / pSpeed;
      float behind = max(0.0, dot(-dPlayer, velDir));
      float lateral = abs(dPlayer.x * (-velDir.y) + dPlayer.y * velDir.x);
      float wakeTrail = exp(-behind / 145.0) * exp(-(lateral * lateral) / (46.0 * 46.0)) * smoothstep(0.0, 18.0, behind);
      wakeBoost += wakeTrail * speedFactor * 0.85;
    }
    playerWakeMask = wakeBoost;
  }

  // Interactive Geometry-Wars Reactive Space-Time Lattice (combat shockwaves, black holes & boss intro rifts!)
  for (int i = 0; i < 16; i++) {
    if (i >= u_impulseCount) break;
    vec4 imp = u_impulses[i];
    vec4 ic = u_impulseColors[i];
    vec2 d = rawWorldPos - imp.xy;
    float dist = length(d);
    float rad = max(imp.z, 24.0);
    if (dist > rad * 1.65) continue;

    vec2 dir = dist > 0.001 ? (d / dist) : vec2(0.0);
    if (ic.w < 0.0) {
      // Singularity Black Hole / Boss Intro Gravity Well: pulls space-time lattice INWARD
      float pullT = exp(-dist / (rad * 0.65));
      float disp = min(24.0, imp.w * 28.0 * pullT * max(0.45, warpGain));
      warpOffset += dir * disp;
      float rim = exp(-abs(dist - rad * 0.28) * 0.032) * imp.w;
      impulseCaustic += ic.rgb * (pullT * 0.62 + rim * 1.55) * max(0.45, warpGain) * opticalGain;
      impulseLineBoost += (pullT * 0.95 + rim * 1.5) * max(0.45, warpGain);
    } else {
      // Shockwave / Frost / Chrono / Explosion: sharp outward elastic ripple ring
      float band = abs(dist - rad);
      float bandWidth = max(26.0, rad * 0.24);
      float wave = exp(-(band * band) / (bandWidth * bandWidth)) * imp.w;
      float disp = min(20.0, wave * 18.0 * warpGain);
      warpOffset -= dir * disp;
      vec3 waveCol = mix(ic.rgb, vec3(1.0, 0.94, 0.78), wave * 0.22);
      impulseCaustic += waveCol * wave * 1.18 * warpGain * opticalGain;
      impulseLineBoost += wave * 1.8 * warpGain;
    }
  }

  // Functional World-Space Space-Time Ripples
  vec3 rippleGridCaustic = vec3(0.0);
  if (u_worldRippleCount > 0 && warpGain > 0.005) {
    for (int i = 0; i < 6; i++) {
      if (i >= u_worldRippleCount) break;
      vec4 ra = u_worldRipplesA[i];
      vec4 rb = u_worldRipplesB[i];
      float strengthFade = rb.w;
      vec2 d = rawWorldPos - ra.xy;
      float dist = length(d);
      float r = ra.z;
      float thick = max(ra.w, 34.0);
      float diff = dist - r;
      if (abs(diff) > thick * 2.6) continue;

      float normD = diff / thick;
      float band = exp(-(normD * normD));
      float sinWave = sin((diff / (thick * 0.44)) * 3.14159265) * band * strengthFade * warpGain;
      vec2 dir = dist > 0.001 ? (d / dist) : vec2(0.0);
      warpOffset -= dir * clamp(sinWave * 24.0, -24.0, 24.0);

      vec3 crestCol = rb.rgb;
      float crispX = diff / (thick * 0.28);
      float echoX = (diff + thick * 0.62) / (thick * 0.24);
      float crispRidge = exp(-(crispX * crispX));
      float echoRidge = exp(-(echoX * echoX)) * 0.48;
      vec3 hotCrest = mix(crestCol, vec3(1.0, 0.93, 0.76), crispRidge * 0.34);
      rippleGridCaustic += (hotCrest * crispRidge * 1.32 + crestCol * echoRidge) * strengthFade * warpGain * opticalGain;
      impulseLineBoost += (crispRidge * 2.0 + echoRidge) * strengthFade * warpGain;
    }
  }

  // Clamp total lattice warp so geometry stays crisp and readable
  float warpLen = length(warpOffset);
  if (warpLen > 28.0) {
    warpOffset *= (28.0 / warpLen);
  }

  vec2 worldPos = rawWorldPos + warpOffset;
  float distOrigin = length(worldPos);

  vec2 latticeCell = abs(fract(worldPos / 110.0 + 0.5) - 0.5) * 110.0;
  float latticeLine = smoothstep(2.0, 0.3, min(latticeCell.x, latticeCell.y));
  float latticeNode = smoothstep(4.5, 0.8, length(latticeCell));

  float patternMask = 0.0;
  if (u_styleMode < 0.5) {
    // 01 BLOOM: Luminous dot matrix + reactive lattice
    vec2 cell = fract(worldPos / 90.0) - 0.5;
    float dotMask = smoothstep(0.084, 0.02, length(cell));
    patternMask = dotMask * 0.72 + latticeLine * 0.30;
  } else if (u_styleMode < 1.5) {
    // 02 CORONA: Solar corona arcs + radial rays + reactive lattice
    float ang = atan(worldPos.y, worldPos.x);
    float rays = pow(max(0.0001, abs(sin(ang * 12.0 + u_time * 0.12))), 14.0) * 0.26;
    float rings = smoothstep(0.965, 1.0, cos(distOrigin * 0.022));
    patternMask = rays + rings * 0.58 + latticeLine * 0.34;
  } else if (u_styleMode < 2.5) {
    // 03 UMBRA: Golden eclipse concentric rings + fine meridian axes + reactive lattice
    float ringDist = abs(fract(distOrigin / 260.0 + 0.5) - 0.5) * 260.0;
    float eclipseRings = smoothstep(2.4, 0.4, ringDist);
    float axisLine = smoothstep(2.0, 0.3, min(abs(worldPos.x), abs(worldPos.y))) * 0.42;
    patternMask = eclipseRings * 0.78 + axisLine + latticeLine * 0.30;
  } else {
    // 04 FIBRE: Woven geometric fibre lattice + deep sonar rings
    vec2 g = abs(fract(worldPos / 110.0 + 0.5) - 0.5) * 110.0;
    float gridLine = smoothstep(1.85, 0.3, min(g.x, g.y));
    float sonar = smoothstep(2.8, 0.4, abs(fract(distOrigin / 420.0 + 0.5) - 0.5) * 420.0);
    patternMask = gridLine * 0.56 + sonar * 0.42;
  }

  col += u_gridColor.rgb * (u_gridColor.a * patternMask);

  // Wake u_playerPos: soft optical wake glow strictly on nearby lattice lines & nodes
  if (playerWakeMask > 0.005) {
    vec3 wakeCol = mix(u_waveColA, u_waveColB, 0.42);
    col += wakeCol * (latticeLine * 0.46 + latticeNode * 0.88 + 0.04) * playerWakeMask * 0.36 * clarityScale;
  }

  // Wake u_chainEnergy + u_beatPhase + u_lightWaveStrength: rhythmic node pulse on high combo chains
  float beatHit = exp(-fract(u_beatPhase) * 4.8);
  float chainPulse = u_chainEnergy * (0.35 + 0.65 * beatHit) * (0.35 + 0.65 * u_lightWaveStrength) * clarityScale;
  if (chainPulse > 0.005) {
    float harmonic = 0.5 + 0.5 * sin(distOrigin * 0.011 - u_time * 3.2);
    vec3 beatCol = mix(u_waveColA, u_waveColB, harmonic);
    col += beatCol * (latticeNode * 0.72 + latticeLine * 0.16) * chainPulse * 0.52;
  }

  // Wake u_overdrive & u_overdriveColor: restrained overdrive lattice edge sheen (capped by clarityScale)
  if (u_overdrive > 0.01) {
    float odBreath = 0.75 + 0.25 * sin(u_time * 7.5 + distOrigin * 0.008);
    col += u_overdriveColor.rgb * (latticeLine * 0.24 + latticeNode * 0.48) * u_overdrive * odBreath * 0.34 * clarityScale;
  }

  // Energy-reactive elemental caustic flare on grid lines & nodes warped by real combat impulses/ripples
  col += impulseCaustic * (latticeLine * 0.92 + latticeNode * 1.35 + 0.08);
  col += rippleGridCaustic * (latticeLine * 1.28 + latticeNode * 1.85 + 0.11);
  col += u_gridColor.rgb * (latticeLine * 0.32 + latticeNode * 0.52) * impulseLineBoost * 0.35;

  // ==================== PRECISION DUAL-RAIL PROXIMITY-REACTIVE ARENA BOUNDARY ====================
  float edgeDelta = distOrigin - u_arenaRadius;
  float edgeAng = atan(worldPos.y, worldPos.x);

  // Ultra-fine twin optical rails (at R - 10 and R + 10) + crisp 15-degree radial scale ticks
  float innerRail = smoothstep(2.1, 0.45, abs(edgeDelta + 10.0));
  float outerRail = smoothstep(2.4, 0.5, abs(edgeDelta - 10.0));
  float tickBand15 = smoothstep(18.0, 14.0, abs(edgeDelta + 2.0));
  float tick15Mark = smoothstep(0.022, 0.005, abs(fract(edgeAng / 0.26179939 + 0.5) - 0.5)) * tickBand15;
  float tickBand45 = smoothstep(28.0, 22.0, abs(edgeDelta + 4.0));
  float tick45Mark = smoothstep(0.016, 0.004, abs(fract(edgeAng / 0.78539816 + 0.5) - 0.5)) * tickBand45;

  float baseBoundary = clamp(innerRail * 0.85 + outerRail + tick15Mark * 0.75 + tick45Mark, 0.0, 1.0);
  // Restrained idle visibility (0.25 max) — NEVER slices the screen in half with a blinding neon slab!
  col += u_boundaryColor.rgb * (baseBoundary * 0.25);

  // Proximity-triggered local arc barrier + animated diagonal warning chevrons (only when player < 320px from boundary!)
  float playerToEdge = u_arenaRadius - length(u_playerPos);
  float nearBoundary = 1.0 - smoothstep(28.0, 320.0, playerToEdge);
  if (nearBoundary > 0.005 && abs(edgeDelta) < 130.0) {
    float arcD = length(worldPos - u_playerPos) / 290.0;
    float localArc = exp(-(arcD * arcD));
    float warnGain = nearBoundary * localArc;
    if (warnGain > 0.005) {
      float inChannel = smoothstep(11.5, 8.5, abs(edgeDelta));
      float chevronPhase = sin(edgeAng * 128.0 + edgeDelta * 0.28 - u_time * 6.5);
      float chevrons = smoothstep(0.35, 0.78, chevronPhase) * inChannel;
      float softGlow = exp(-abs(edgeDelta) * 0.028) * 0.48;
      vec3 warnCol = mix(u_boundaryColor.rgb, vec3(1.0, 0.94, 0.84), 0.28 * warnGain);
      col += warnCol * (baseBoundary * 0.95 + chevrons * 0.72 + softGlow) * warnGain;
    }
  }

  // Darken cleanly outside the arena outer rail
  if (edgeDelta > 10.0) {
    float outside = clamp((edgeDelta - 10.0) / 240.0, 0.0, 0.86);
    col *= (1.0 - outside * 0.72);
  }

  fragColor = vec4(col, 1.0);
}
`;

const INST_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_quad;
layout(location = 1) in vec4 a_posSize;   // world x, y, sx, sy
layout(location = 2) in vec4 a_rotShape;  // angle, shapeType, param, flash
layout(location = 3) in vec4 a_color;     // r, g, b, a

uniform vec2 u_camPos;
uniform vec2 u_invViewHalf;

out vec2 v_uv;
out vec4 v_color;
out vec3 v_meta; // shapeType, param, flash

void main() {
  float c = cos(a_rotShape.x);
  float s = sin(a_rotShape.x);
  vec2 scaled = a_quad * a_posSize.zw;
  vec2 rotated = vec2(
    scaled.x * c - scaled.y * s,
    scaled.x * s + scaled.y * c
  );
  vec2 world = a_posSize.xy + rotated;
  vec2 delta = (world - u_camPos) * u_invViewHalf;
  gl_Position = vec4(delta.x, -delta.y, 0.0, 1.0);

  v_uv = a_quad * 2.0; // -1..1
  v_color = a_color;
  v_meta = a_rotShape.yzw;
}
`;

const INST_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec4 v_color;
in vec3 v_meta; // x=shapeType, y=param, z=flash

uniform float u_time;

out vec4 fragColor;

// Signed distance to a counter-clockwise convex polygon half-plane edge (outward normal right of a->b)
float sdEdge(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  vec2 n = normalize(vec2(e.y, -e.x));
  return dot(p - a, n);
}

// Sharp glowing prismatic armor fracture cracks when enemy hpFrac < 0.55
float damageFracture(vec2 uv, float hpFrac, float edgeNorm) {
  if (hpFrac >= 0.55) return 0.0;
  float sev = clamp((0.55 - hpFrac) / 0.43, 0.0, 1.0);
  float jitter = 0.011 * sev * sin(u_time * 38.0 + uv.y * 14.0);
  vec2 p = uv + vec2(jitter, -jitter * 0.65);
  float c1 = abs(p.x * 0.84 - p.y * 0.54 + 0.068 * sin(p.y * 11.5 + 1.1));
  float c2 = abs(p.x * 0.44 + p.y * 0.90 - 0.058 * cos(p.x * 13.0 - 0.8));
  float c3 = abs(p.y - 0.12 - 0.082 * sin(p.x * 9.2 + 2.3));
  float w = mix(0.018, 0.044, sev);
  float r = length(p);
  float l1 = smoothstep(w, w * 0.2, c1) * smoothstep(0.95, 0.15, r);
  float l2 = smoothstep(w * 0.9, w * 0.18, c2) * smoothstep(0.28, 0.72, sev) * smoothstep(0.9, 0.12, r);
  float l3 = smoothstep(w * 0.85, w * 0.18, c3) * smoothstep(0.54, 0.96, sev) * smoothstep(0.86, 0.08, r);
  float inside = smoothstep(0.95, 0.75, edgeNorm);
  float shimmer = 0.82 + 0.18 * sin(u_time * 20.0 + hpFrac * 18.0);
  return clamp(max(l1, max(l2, l3)) * inside * (0.48 + 0.62 * sev) * shimmer, 0.0, 1.0);
}

// Luminous hue-shifted tinted core helper: lifts highlights toward a vivid adjacent pastel
// (warm amber-gold for warm hues, frost aqua for cool hues, rose-orchid for violet/magenta) — NEVER dead white!
vec3 tintedCore(vec3 col, float lift) {
  vec3 warmHi = vec3(1.0, 0.91, 0.52);
  vec3 coolHi = vec3(0.68, 0.98, 1.0);
  vec3 roseHi = vec3(1.0, 0.74, 0.92);
  float warmW = clamp(col.r - col.b * 0.75, 0.0, 1.0);
  float roseW = clamp(min(col.r, col.b) - col.g * 0.6, 0.0, 1.0);
  vec3 neighbor = mix(coolHi, warmHi, warmW);
  neighbor = mix(neighbor, roseHi, roseW * 0.85);
  return mix(col * 1.15, neighbor, clamp(lift, 0.0, 0.52));
}

// Thin-film spectral rainbow prism interference palette for lasers, spectrum cannons & aurora ribbons
vec3 spectralPrism(float phase) {
  return clamp(0.54 + 0.46 * cos(6.2831853 * (phase + vec3(0.0, 0.333, 0.667))), 0.0, 1.0);
}

void main() {
  float shape = v_meta.x;
  float param = v_meta.y;
  float flash = v_meta.z;

  if (shape < 0.5) {
    // 0: Layered Chamfered Geometric Square (deep matte fill + thick luminous stroke + HP-scaled core pip)
    vec2 a = abs(v_uv);
    float edge = max(max(a.x, a.y), (a.x + a.y) * 0.56);
    if (edge > 1.0) discard;

    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float outerAA = smoothstep(1.0, 0.9, edge);
    float crack = damageFracture(v_uv, hpFrac, edge);

    if (isWire) {
      // UMBRA: obsidian dark interior + razor-sharp luminous double frame + inner core pip
      float frame = smoothstep(0.75, 0.84, edge) * outerAA;
      float innerLine = smoothstep(0.56, 0.61, edge) * (1.0 - smoothstep(0.64, 0.69, edge)) * 0.45;
      float pipR = 0.22 + 0.1 * hpFrac;
      float pip = smoothstep(pipR + 0.05, pipR - 0.03, max(a.x, a.y));
      vec3 darkFill = vec3(0.03, 0.03, 0.038) + v_color.rgb * 0.08;
      vec3 brightEdge = v_color.rgb * 1.24 + vec3(0.22) * smoothstep(0.84, 0.94, edge);
      vec3 c = mix(darkFill, brightEdge, clamp(frame + innerLine + pip * 0.78, 0.0, 1.0));
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.85);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
      float alpha = v_color.a * outerAA * clamp(0.68 + frame * 0.32 + pip * 0.25 + crack * 0.3 + flash * 0.3, 0.0, 1.0);
      fragColor = vec4(c, alpha);
    } else {
      // Two-tone layered geometric tile: dark matte tinted interior + thick neon border + crisp center pip
      float stroke = smoothstep(0.68, 0.78, edge);
      float rimHighlight = smoothstep(0.83, 0.93, edge) * (1.0 - smoothstep(0.95, 1.0, edge));
      float innerBevel = smoothstep(0.52, 0.57, edge) * (1.0 - smoothstep(0.6, 0.65, edge));
      float pipR = 0.22 + 0.12 * hpFrac;
      float pip = smoothstep(pipR + 0.05, pipR - 0.03, max(a.x, a.y));

      vec3 fillCol = v_color.rgb * (0.21 + 0.13 * (1.0 - hpFrac)) + vec3(0.015, 0.02, 0.03);
      vec3 strokeCol = v_color.rgb * 1.18 + vec3(0.26) * rimHighlight;
      vec3 pipCol = mix(v_color.rgb * 1.15, vec3(1.0), 0.32);

      vec3 c = fillCol + v_color.rgb * innerBevel * 0.22;
      c = mix(c, pipCol, pip * 0.9);
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
      c = mix(c, strokeCol, stroke);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
      fragColor = vec4(c, v_color.a * outerAA);
    }
    return;
  }

  if (shape < 1.5) {
    // 1: Contagion-Infected Host (blazing neon chamfered frame + pulsing inner hazard diamond & cross)
    vec2 a = abs(v_uv);
    float edge = max(max(a.x, a.y), (a.x + a.y) * 0.56);
    if (edge > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.9, edge);
    float pulse = 0.5 + 0.5 * sin(u_time * 18.0 + param * 6.283);
    float stroke = smoothstep(0.66, 0.78, edge);
    float diamond = a.x + a.y;
    float coreDiamond = smoothstep(0.58 + pulse * 0.14, 0.38, diamond);
    float crossHair = max(
      smoothstep(0.09, 0.02, a.x) * smoothstep(0.68, 0.2, a.y),
      smoothstep(0.09, 0.02, a.y) * smoothstep(0.68, 0.2, a.x)
    );
    vec3 fillCol = v_color.rgb * (0.28 + 0.16 * pulse);
    vec3 c = mix(fillCol, v_color.rgb * 1.32 + vec3(0.25), stroke);
    c += mix(v_color.rgb, vec3(1.0, 0.72, 0.96), 0.52) * clamp(coreDiamond * 0.68 + crossHair * 0.42, 0.0, 1.0);
    c = mix(c, tintedCore(v_color.rgb, 0.5) * 1.16, flash * 0.56);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape < 2.5) {
    // 2: Multi-Mode Artistic Energy Beam / Prism Spectral Ribbon / Jagged Electric Lightning Arc!
    // param >= 2.7: Jagged Electric Lightning Arc (deep indigo rim -> electric violet -> sky cyan)
    // param >= 1.5: Prismatic Spectral Beam (flowing internal plasma waves + real thin-film rainbow edges!)
    // param <  1.5: 3-Band Chromatic Optical Beam (deep rim -> vibrant body -> tinted luminous core!)
    vec2 a = abs(v_uv);
    float taper = pow(max(0.0001, 1.0 - pow(max(0.0001, a.x), 2.8)), 0.55);
    float halfW = max(0.08, taper);

    if (param >= 2.7) {
      // Jagged high-voltage electric arc with animated sawtooth bolt offset along beam length
      float jag = 0.19 * sin(v_uv.x * 26.0 + u_time * 52.0)
                + 0.11 * sin(v_uv.x * 58.0 - u_time * 74.0);
      float distY = abs(v_uv.y - jag * taper) / halfW;
      if (distY > 1.0 || a.x > 1.0) discard;
      float outerHalo = pow(max(0.0001, 1.0 - distY), 1.55);
      float boltBody = smoothstep(0.68, 0.16, distY);
      float sparkCore = smoothstep(0.32, 0.02, distY);
      float pulse = 0.78 + 0.22 * sin(v_uv.x * 34.0 - u_time * 62.0);
      vec3 deepRim = mix(vec3(0.165, 0.18, 1.0), v_color.rgb * 0.65, 0.35);
      vec3 skyCore = mix(v_color.rgb, vec3(0.659, 0.941, 1.0), 0.52);
      vec3 c = deepRim * (outerHalo * 0.95)
             + v_color.rgb * (boltBody * 1.08 * pulse)
             + skyCore * (sparkCore * 1.12);
      float alpha = v_color.a * clamp(outerHalo * 0.88 + boltBody * 0.55, 0.0, 1.0);
      fragColor = vec4(c, alpha);
      return;
    }

    float distY = a.y / halfW;
    if (distY > 1.0 || a.x > 1.0) discard;
    float outerHalo = pow(max(0.0001, 1.0 - distY), 1.42) * (1.0 - a.x * 0.12);
    float body = smoothstep(0.84, 0.24, distY) * (1.0 - a.x * 0.08);
    float core = smoothstep(0.46, 0.04, distY) * (1.0 - a.x * 0.16);
    float flowWave = 0.78 + 0.22 * sin(v_uv.x * 18.0 - u_time * 26.0 + distY * 6.0);

    if (param >= 1.5) {
      // Prismatic Spectral Ribbon: flowing cyan-gold energy interior + iridescent rainbow thin-film dispersion edges!
      float edgeBand = smoothstep(0.48, 0.76, distY) * smoothstep(1.0, 0.84, distY);
      float rainbowPhase = v_uv.y * 0.52 + v_uv.x * 0.24 - u_time * 0.85 + (param > 2.2 ? 0.18 : 0.0);
      vec3 prismEdge = spectralPrism(rainbowPhase);
      vec3 midGrad = mix(v_color.rgb * 1.06, mix(v_color.rgb, vec3(1.0, 0.84, 0.38), 0.38), body * (0.45 + 0.35 * sin(v_uv.x * 12.0 - u_time * 18.0)));
      vec3 lumCore = tintedCore(v_color.rgb, 0.44);
      vec3 c = midGrad * (outerHalo * 0.88 + body * 0.76) * flowWave
             + prismEdge * (edgeBand * 1.28)
             + lumCore * (core * 0.96);
      float alpha = v_color.a * clamp(outerHalo * 0.88 + body * 0.52 + edgeBand * 0.55, 0.0, 1.0);
      fragColor = vec4(c, alpha);
      return;
    }

    // Standard 3-Band Optical Beam (Deep Rim -> Vibrant Body -> Tinted Core, ZERO dead white!)
    float edgeRim = smoothstep(0.54, 0.78, distY) * smoothstep(1.0, 0.84, distY) * (param > 0.5 ? 0.95 : 0.42);
    vec3 deepEdge = v_color.rgb * vec3(0.84, 0.72, 1.15);
    vec3 lumCore = tintedCore(v_color.rgb, 0.42);
    vec3 c = v_color.rgb * (outerHalo * 0.96 + body * 0.72) * flowWave
           + deepEdge * (edgeRim * 0.72)
           + lumCore * (core * 0.92);
    float alpha = v_color.a * clamp(outerHalo * 0.9 + body * 0.5 + edgeRim * 0.35, 0.0, 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 3.5) {
    // 3: Multi-Mode Artistic Ring / Shockwave
    // param < -0.35: Chrono Golden Clock-Dial Tick Ring (12 major + 36 minor golden ticks + sapphire rim)
    // param < -0.05: Solar Flame Heat-Wave Ring (turbulent wavy crest + crimson rim -> orange -> amber gold)
    // param >= 0.0:  Crisp Faceted Dual-Color Caustic Ring (deep outer rim -> vibrant mid -> tinted core!)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);

    if (param < -0.35) {
      // Chrono Golden Clock-Dial Ring
      float outerBand = smoothstep(0.88, 0.925, r) * smoothstep(1.0, 0.965, r);
      float innerDial = smoothstep(0.76, 0.79, r) * (1.0 - smoothstep(0.80, 0.83, r)) * 0.72;
      float tick12 = smoothstep(0.085, 0.02, abs(sin(ang * 6.0))) * smoothstep(0.78, 0.82, r) * smoothstep(0.99, 0.95, r);
      float tick36 = smoothstep(0.06, 0.015, abs(sin(ang * 18.0))) * smoothstep(0.86, 0.89, r) * smoothstep(0.98, 0.95, r) * 0.68;
      float ticks = max(tick12, tick36);
      float alpha = v_color.a * clamp(outerBand + innerDial + ticks * 0.95, 0.0, 1.0);
      if (alpha < 0.012) discard;
      vec3 deepBlue = vec3(0.14, 0.22, 0.82);
      vec3 clockGold = vec3(1.0, 0.89, 0.46);
      vec3 c = mix(deepBlue, v_color.rgb * 1.12, outerBand) + clockGold * (ticks * 1.18 + innerDial * 0.65);
      fragColor = vec4(c, alpha);
      return;
    }

    if (param < -0.05) {
      // Solar Rolling Flame Heat-Wave Ring
      float flameWobble = 0.026 * sin(ang * 10.0 + u_time * 11.0) + 0.014 * cos(ang * 17.0 - u_time * 15.0);
      float rw = r + flameWobble;
      float band = smoothstep(0.80, 0.89, rw) * smoothstep(1.0, 0.93, rw);
      float innerEmber = smoothstep(0.68, 0.76, rw) * (1.0 - smoothstep(0.78, 0.86, rw)) * 0.62;
      float hotCrest = smoothstep(0.85, 0.91, rw) * smoothstep(0.98, 0.92, rw);
      float alpha = v_color.a * clamp(band + innerEmber, 0.0, 1.0);
      if (alpha < 0.012) discard;
      vec3 crimsonRim = vec3(0.784, 0.094, 0.157);
      vec3 orangeBody = vec3(1.0, 0.353, 0.094);
      vec3 amberCore = vec3(1.0, 0.878, 0.4);
      vec3 c = mix(crimsonRim, orangeBody, band) * (0.95 + 0.25 * sin(ang * 12.0 - u_time * 14.0))
             + amberCore * (hotCrest * 0.88 + innerEmber * 0.42);
      fragColor = vec4(c, alpha);
      return;
    }

    float thickness = clamp(param, 0.015, 0.14);
    float facetWave = 0.008 * cos(ang * 12.0 + u_time * 3.0);
    float rf = r + facetWave;
    float innerEdge = 1.0 - thickness;
    float aa = 0.016;
    float outerBand = smoothstep(innerEdge - aa, innerEdge + aa * 0.5, rf) * smoothstep(1.0, 1.0 - aa * 1.1, rf);
    float hotCore = smoothstep(innerEdge + thickness * 0.26, innerEdge + thickness * 0.56, rf) * smoothstep(1.0, innerEdge + thickness * 0.74, rf);
    float echoPos = max(0.25, innerEdge - max(0.044, thickness * 0.72));
    float echoBand = smoothstep(echoPos - 0.015, echoPos - 0.003, rf) * (1.0 - smoothstep(echoPos + 0.003, echoPos + 0.015, rf)) * 0.62;
    float alpha = v_color.a * clamp(outerBand + echoBand, 0.0, 1.0);
    if (alpha < 0.01) discard;
    vec3 deepRim = v_color.rgb * vec3(0.76, 0.68, 1.12);
    vec3 coreTint = tintedCore(v_color.rgb, 0.44);
    vec3 ringCol = mix(deepRim, v_color.rgb * 1.18, outerBand) * outerBand
                 + deepRim * (echoBand * 0.92)
                 + coreTint * (hotCore * 0.72);
    fragColor = vec4(ringCol, alpha);
    return;
  }

  if (shape < 4.5) {
    // 4: Crisp Directional Chevron Indicator
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float outer = (x + 0.95) * 0.44 + ay - 0.85;
    float backCap = smoothstep(-0.98, -0.92, x);
    float notchDist = ay - (-0.22 - x) * 1.12;
    float wingMask = smoothstep(-0.05, 0.05, notchDist);
    float mask = smoothstep(0.06, -0.04, outer) * wingMask * backCap;
    if (mask < 0.02) discard;
    float rim = smoothstep(-0.22, -0.02, outer) * mask;
    vec3 c = mix(v_color.rgb * 0.9, tintedCore(v_color.rgb, 0.48), rim * 0.62 + flash * 0.6);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape < 5.5) {
    // 5: Faceted Jewel Diamond / Blade Crystal (Rich 3-band facet shading, zero flat white!)
    vec2 a = abs(v_uv);
    float d = a.x * 0.72 + a.y * 1.15;
    if (d > 1.0) discard;
    float mask = smoothstep(1.0, 0.82, d);
    float core = smoothstep(0.52, 0.1, d);
    float facet = 0.86 + 0.18 * sign(v_uv.x * v_uv.y);
    vec3 c = v_color.rgb * (1.08 * facet) + tintedCore(v_color.rgb, 0.45) * (core * 0.65);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape < 6.5) {
    // 6: Soft Radial Glow Orb
    float r = length(v_uv);
    if (r > 1.0) discard;
    float g = pow(max(0.0001, 1.0 - r), 2.2);
    fragColor = vec4(v_color.rgb, v_color.a * g);
    return;
  }

  if (shape < 7.5) {
    // 7: Layered Dart Triangle (锋刃三角, points along +X, dark matte body + neon stroke + forward energy chevron)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float side = (x + 0.88) * 0.473 + ay - 0.88;
    float rear = -0.54 - x - ay * 0.38;
    float d = max(side, rear);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.065, edgeDist);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, clamp(1.0 - edgeDist * 1.2, 0.0, 1.0));

    float stroke = 1.0 - smoothstep(0.14, 0.22, edgeDist);
    float rimHot = 1.0 - smoothstep(0.05, 0.12, edgeDist);
    // Forward energy chevron etched inside fuselage
    float chev = smoothstep(0.08, 0.02, abs(x + ay * 1.25 - 0.36))
               * smoothstep(-0.26, -0.08, x)
               * smoothstep(0.16, 0.24, edgeDist);
    float spine = smoothstep(0.06, 0.015, ay) * smoothstep(-0.22, 0.05, x) * smoothstep(0.55, 0.25, x);

    if (isWire) {
      vec3 darkFill = vec3(0.03, 0.03, 0.038) + v_color.rgb * 0.09;
      vec3 bright = v_color.rgb * 1.25 + vec3(0.24) * rimHot;
      vec3 c = mix(darkFill, bright, clamp(stroke + chev * 0.85 + spine * 0.6, 0.0, 1.0));
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + stroke * 0.28 + chev * 0.22 + crack * 0.25, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.2 + 0.12 * (1.0 - hpFrac)) + vec3(0.015, 0.02, 0.03);
      vec3 strokeCol = v_color.rgb * 1.2 + vec3(0.28) * rimHot;
      vec3 chevCol = mix(v_color.rgb * 1.25, vec3(1.0), 0.45);
      vec3 c = mix(fillCol, chevCol, clamp(chev * 0.92 + spine * 0.55, 0.0, 1.0));
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
      c = mix(c, strokeCol, stroke);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
      fragColor = vec4(c, v_color.a * outerAA);
    }
    return;
  }

  if (shape < 8.5) {
    // 8: Armored Hex Bastion (重甲六棱, dark plated hex + thick outer armor + concentric inner hex ring + ribs)
    vec2 a = abs(v_uv);
    float hex = max(a.x * 0.8660254 + a.y * 0.5, a.y);
    float normHex = hex / 0.96;
    if (normHex > 1.0) discard;

    float outerAA = smoothstep(1.0, 0.91, normHex);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, normHex);

    float outerStroke = smoothstep(0.74, 0.83, normHex);
    float rimHot = smoothstep(0.86, 0.94, normHex) * (1.0 - smoothstep(0.96, 1.0, normHex));
    float innerRing = smoothstep(0.45, 0.51, normHex) * (1.0 - smoothstep(0.56, 0.62, normHex));
    float centerCore = smoothstep(0.28, 0.18, normHex);
    // 6 subtle radial armor ribs linking inner ring to outer bastion wall
    float ribLine = max(
      smoothstep(0.042, 0.012, a.y),
      smoothstep(0.042, 0.012, abs(a.x * 0.8660254 - a.y * 0.5))
    ) * smoothstep(0.54, 0.6, normHex) * (1.0 - smoothstep(0.76, 0.82, normHex));

    if (isWire) {
      vec3 darkFill = vec3(0.025, 0.028, 0.036) + v_color.rgb * 0.08;
      vec3 bright = v_color.rgb * 1.24 + vec3(0.22) * rimHot;
      float structure = clamp(outerStroke + innerRing * (0.55 + 0.45 * hpFrac) + ribLine * 0.65 + centerCore * 0.85, 0.0, 1.0);
      vec3 c = mix(darkFill, bright, structure);
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.88);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + structure * 0.28 + crack * 0.25, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.18 + 0.12 * (1.0 - hpFrac)) + vec3(0.015, 0.02, 0.032);
      vec3 armorCol = v_color.rgb * 1.18 + vec3(0.26) * rimHot;
      vec3 ringCol = mix(v_color.rgb * 1.1, vec3(1.0), 0.25) * (0.55 + 0.45 * hpFrac);
      vec3 c = fillCol;
      c = mix(c, ringCol, clamp(innerRing * 0.92 + ribLine * 0.6, 0.0, 1.0));
      c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.45), centerCore * 0.95);
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.88);
      c = mix(c, armorCol, outerStroke);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
      fragColor = vec4(c, v_color.a * outerAA);
    }
    return;
  }

  if (shape < 9.5) {
    // 9: Faceted Splitter Diamond (裂变菱晶, crystalline facets + glowing split-seam fracture cross + core)
    vec2 a = abs(v_uv);
    float d = a.x * 0.84 + a.y * 1.08;
    if (d > 1.0) discard;

    float outerAA = smoothstep(1.0, 0.9, d);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, d);

    float stroke = smoothstep(0.72, 0.82, d);
    float rimHot = smoothstep(0.85, 0.94, d) * (1.0 - smoothstep(0.96, 1.0, d));
    float seamShimmer = 0.72 + 0.28 * sin(u_time * 9.0 + d * 4.0);
    float seam = max(
      smoothstep(0.075, 0.018, a.x) * smoothstep(0.85, 0.12, a.y),
      smoothstep(0.075, 0.018, a.y) * smoothstep(0.92, 0.12, a.x)
    ) * (1.0 - smoothstep(0.78, 0.88, d));
    float core = smoothstep(0.32, 0.14, d);
    // Subtle crystalline facet shading across quadrants
    float facet = 0.88 + 0.16 * sign(v_uv.x * v_uv.y);

    if (isWire) {
      vec3 darkFill = vec3(0.028, 0.03, 0.04) + v_color.rgb * 0.09;
      vec3 bright = v_color.rgb * 1.26 + vec3(0.24) * rimHot;
      float structure = clamp(stroke + seam * 0.82 * seamShimmer + core * 0.9, 0.0, 1.0);
      vec3 c = mix(darkFill, bright, structure);
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.16, flash * 0.64 + core * 0.22);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + structure * 0.28 + crack * 0.24, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.21 + 0.11 * (1.0 - hpFrac)) * facet + vec3(0.015, 0.02, 0.03);
      vec3 seamCol = mix(v_color.rgb * 1.25, vec3(1.0), 0.55) * seamShimmer;
      vec3 strokeCol = v_color.rgb * 1.2 + vec3(0.28) * rimHot;
      vec3 c = mix(fillCol, seamCol, clamp(seam * 0.88 + core * 0.92, 0.0, 1.0));
      c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
      c = mix(c, strokeCol, stroke);
      c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
      fragColor = vec4(c, v_color.a * outerAA);
    }
    return;
  }

  if (shape < 10.5) {
    // 10: Dual-Ring Harmonic Pulse Orb (脉动圆环)
    float pr = length(v_uv);
    if (pr > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.91, pr);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float wave = 0.5 + 0.5 * sin(u_time * 6.5 + hpFrac * 6.283);
    float crack = damageFracture(v_uv, hpFrac, pr);

    float outerRing = smoothstep(0.74, 0.83, pr);
    float rimHot = smoothstep(0.86, 0.94, pr) * (1.0 - smoothstep(0.96, 1.0, pr));
    float midR = 0.46 + 0.11 * wave;
    float midRing = smoothstep(midR - 0.06, midR - 0.015, pr) * (1.0 - smoothstep(midR + 0.015, midR + 0.06, pr));
    float nucleus = smoothstep(0.27 + 0.04 * wave, 0.16, pr);

    vec3 darkFill = isWire
      ? (vec3(0.028, 0.03, 0.038) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.19 + vec3(0.015, 0.02, 0.032));
    vec3 ringCol = v_color.rgb * 1.2 + vec3(0.26) * rimHot;
    vec3 midCol = mix(v_color.rgb * 1.15, vec3(1.0), 0.35);
    vec3 nucCol = mix(v_color.rgb * 1.2, vec3(1.0), 0.55 + 0.25 * wave);

    vec3 pc = darkFill;
    pc = mix(pc, midCol, midRing * 0.88);
    pc = mix(pc, nucCol, nucleus * 0.95);
    pc = mix(pc, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    pc = mix(pc, ringCol, outerRing);
    pc = mix(pc, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.68 + outerRing * 0.32 + midRing * 0.24 + nucleus * 0.3 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(pc, alpha);
    return;
  }

  if (shape < 11.5) {
    // 11: PRISM-01 Classic Balanced Delta Needle Dart (+X forward) — 3D Faceted Anodized Slate-Titanium + Silver-Cyan Bevel
    float x = v_uv.x;
    float ay = abs(v_uv.y);

    // Central lance prow fuselage + chunky swept armored twin delta wings
    float dLance = max(max((x - 1.0) * 0.4 + ay, ay - 0.38), -0.62 - x);
    float leadWing = (x - 0.56) * 0.68 + ay;
    float wingBack = (-0.56 - ay * 0.42) - x;
    float dWings = max(max(leadWing, wingBack), max(ay - 0.9, -0.94 - x));
    float dShip = min(dLance, dWings);
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.04, edgeDist);

    if (param < -0.5) {
      // Ghost trail hollow silhouette (Pass 3 Additive)
      float outline = outerAA * (1.0 - smoothstep(0.08, 0.16, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.25, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    // 3D directional facet lighting across Y=0 spine + nose-to-tail sheen
    float sideLit = smoothstep(-0.10, 0.12, v_uv.y);
    float noseGrad = clamp((x + 0.9) * 0.52, 0.0, 1.0);
    float bevelAO = smoothstep(0.04, 0.19, edgeDist);

    if (param < 0.5) {
      // Deep anodized slate-obsidian (#121d2b -> #223952) with crisp 3D left/right facet ridge & subtle theme echo
      vec3 shadowArmor = vec3(0.065, 0.108, 0.168);
      vec3 litArmor = vec3(0.145, 0.238, 0.345);
      vec3 baseArmor = mix(shadowArmor, litArmor, sideLit * 0.68 + noseGrad * 0.32);
      baseArmor = mix(baseArmor, baseArmor * 0.72 + v_color.rgb * 0.28, 0.24);
      // Recessed inner armor groove & specular ridge along spine
      float wingFold = smoothstep(0.045, 0.012, abs(ay - 0.38)) * smoothstep(-0.66, -0.45, x) * smoothstep(0.26, 0.02, x);
      float spineRidge = smoothstep(0.055, 0.008, ay) * smoothstep(-0.45, 0.75, x);
      vec3 c = baseArmor * (0.78 + 0.32 * bevelAO) + vec3(0.10, 0.24, 0.34) * wingFold + vec3(0.18, 0.34, 0.44) * spineRidge * 0.55;
      c = mix(c, vec3(1.0), flash * 0.82);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Crisp metallic silver-cyan bevel trim (#52f4ff -> #e2ffff) with directional specular glint
    float outerRim = outerAA * (1.0 - smoothstep(0.075, 0.14, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.022, 0.062, edgeDist));
    float lanceEdge = outerAA * smoothstep(0.24, 0.78, x) * (1.0 - smoothstep(0.11, 0.22, edgeDist));
    float wingSeam = smoothstep(0.042, 0.012, abs(ay - 0.38))
                   * smoothstep(-0.66, -0.46, x)
                   * smoothstep(0.26, 0.04, x)
                   * smoothstep(0.06, 0.13, edgeDist);
    float mask = clamp(outerRim + lanceEdge * 0.68 + wingSeam * 0.88, 0.0, 1.0);
    if (mask < 0.02) discard;
    vec3 trimDark = mix(vec3(0.16, 0.72, 0.92), v_color.rgb, 0.22);
    vec3 trimBright = vec3(0.84, 0.99, 1.0);
    vec3 c = mix(trimDark, trimBright, clamp(sideLit * 0.45 + noseGrad * 0.45 + rimSpec * 0.55, 0.0, 1.0)) * 1.18;
    c += vec3(0.28, 0.36, 0.4) * (rimSpec + lanceEdge * 0.45);
    c = mix(c, vec3(1.0), flash * 0.85);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape < 12.5) {
    // 12: Dynamic Twin Thruster Plasma Plume (3-band color gradient: deep tail -> vibrant mid -> tinted nozzle core)
    float t = clamp((1.0 - v_uv.x) * 0.5, 0.0, 1.0);
    float flicker = 0.84 + 0.16 * sin(u_time * 42.0 + param * 11.0);
    float halfW = max(0.04, pow(max(0.0001, 1.0 - t), 0.78) * flicker);
    float dy = abs(v_uv.y) / halfW;
    if (dy > 1.0 || abs(v_uv.x) > 1.0) discard;
    float outerFlame = pow(max(0.0001, 1.0 - dy), 1.4) * (1.0 - t * 0.72);
    float hotCore = smoothstep(0.52, 0.08, dy) * smoothstep(0.72, 0.05, t);
    vec3 tailCol = v_color.rgb * vec3(0.86, 0.68, 1.12);
    vec3 bodyCol = mix(v_color.rgb * 1.12, tailCol, t);
    vec3 c = bodyCol * outerFlame + tintedCore(v_color.rgb, 0.46) * (hotCore * 0.82);
    float alpha = v_color.a * clamp(outerFlame * 0.95 + hotCore * 0.42, 0.0, 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 13.5) {
    // 13: Crisp Thin Segmented Geometric Halo Ring (6 razor-sharp rotating vector arcs)
    float hr = length(v_uv);
    if (hr > 1.0 || hr < 0.84) discard;
    float hBand = smoothstep(0.875, 0.905, hr) * smoothstep(1.0, 0.97, hr);
    float hang = atan(v_uv.y, v_uv.x);
    float seg = smoothstep(-0.04, 0.12, cos(hang * 6.0));
    float hAlpha = v_color.a * hBand * seg;
    if (hAlpha < 0.01) discard;
    fragColor = vec4(v_color.rgb * 1.08, hAlpha);
    return;
  }

  if (shape > 16.5 && shape < 17.5) {
    // 17: Velocity-Stretched Starlight-Firework Spark (Rich Head-to-Tail Warm/Cool Color Gradient — ZERO white snow!)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float headDist = max(0.0, (x - 0.62) / 0.38);
    float tailFrac = clamp((x + 1.0) / 1.62, 0.0, 1.0);
    float profile = (x > 0.62)
      ? pow(max(0.0001, 1.0 - headDist * headDist), 0.65)
      : pow(max(0.0001, tailFrac), 0.72);
    float halfW = max(0.035, profile);
    float dy = ay / halfW;
    if (dy > 1.0 || abs(x) > 1.0) discard;

    float boost = clamp(param, 0.5, 1.35);
    float outerSheath = pow(max(0.0001, 1.0 - dy), 1.6) * (0.28 + 0.72 * tailFrac);
    float hotCore = smoothstep(0.34, 0.0, dy) * smoothstep(-0.78, 0.58, x) * (1.0 - headDist * 0.45);
    float tipGlint = smoothstep(0.52, 0.0, length(vec2((x - 0.58) * 1.6, ay * 2.2)));

    // Rich chromatic head-to-tail shift: cooler/deeper ember tail -> saturated body -> luminous tinted head!
    vec3 tailHue = vec3(v_color.r * 0.72 + v_color.b * 0.25, v_color.g * 0.62, min(1.0, v_color.b * 1.18 + v_color.r * 0.18));
    vec3 gradBody = mix(tailHue, v_color.rgb * 1.24, tailFrac);
    vec3 headTint = tintedCore(v_color.rgb, 0.46);
    vec3 c = gradBody * (outerSheath * (1.12 + boost * 0.26))
           + headTint * (hotCore * (0.72 + boost * 0.28) + tipGlint * 0.78);
    float alpha = v_color.a * clamp(outerSheath * 0.94 + hotCore * 0.68, 0.0, 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 17.5 && shape < 18.5) {
    // 18: Enemy Warning Laser Sightline (param in 0..1 = charging tightening beam; param > 1.5 = active firing beam)
    float ay = abs(v_uv.y);
    float ax = abs(v_uv.x);
    if (ay > 1.0 || ax > 1.0) discard;
    float endFade = smoothstep(1.0, 0.94, ax);

    if (param > 1.5) {
      float sheath = pow(max(0.0001, 1.0 - ay), 1.35);
      float outerThermal = smoothstep(0.95, 0.56, ay) * (0.65 + 0.35 * sin(v_uv.x * 22.0 - u_time * 42.0));
      float core = smoothstep(0.46, 0.04, ay);
      float ripple = 0.86 + 0.14 * sin(v_uv.x * 46.0 - u_time * 58.0);
      vec3 c = v_color.rgb * ((sheath * 1.55 + outerThermal * 0.68) * ripple) + tintedCore(v_color.rgb, 0.5) * (core * 1.35);
      float alpha = v_color.a * clamp(sheath * 0.98 + core * 0.65, 0.0, 1.0) * endFade;
      fragColor = vec4(c, alpha);
      return;
    }

    float charge = clamp(param, 0.0, 1.0);
    float pulseFreq = 16.0 + charge * 40.0;
    float warnPulse = 0.62 + 0.38 * sin(u_time * pulseFreq);
    float halfBand = mix(0.88, 0.22, charge * charge);
    float corridor = smoothstep(halfBand, halfBand * 0.25, ay) * (0.28 + 0.52 * charge);
    float railEdge = smoothstep(0.11, 0.02, abs(ay - halfBand * 0.86)) * (1.0 - charge * 0.65);
    float dash = 0.55 + 0.45 * sin(v_uv.x * 26.0 - u_time * (14.0 + charge * 26.0));
    float centerRazor = smoothstep(mix(0.16, 0.07, charge), 0.0, ay) * (0.45 + 1.15 * charge * charge);

    vec3 warnCol = mix(v_color.rgb, vec3(1.0, 0.32, 0.65), charge * 0.45);
    vec3 c = warnCol * ((corridor * dash + railEdge * 0.8) * (1.05 + charge * 0.72) * warnPulse)
           + tintedCore(warnCol, 0.5) * (centerRazor * (0.55 + 1.15 * charge));
    float alpha = v_color.a * clamp(corridor * 0.75 + railEdge * 0.65 + centerRazor * 0.9, 0.0, 1.0) * endFade;
    if (alpha < 0.01) discard;
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 18.5 && shape < 19.5) {
    // 19: Hyper-Crisp Ikaruga/Bipolar Enemy Bullet (pitch-black contour + vibrant ring + tinted nucleus)
    // param encodes projectile form:
    //   0 = sniper diamond, 1 = boss orb, 2 = boss lance, 3 = reflected ally crystal
    //   4 = POLARITY_SOLAR (blazing molten-gold/crimson twin-prism fire ring + warm gold core)
    //   5 = POLARITY_ASTRAL (deep star-blue/aurora ice-cyan crystal ring + glacial ice-cyan core)
    vec2 a = abs(v_uv);
    float bKind = floor(abs(param) + 0.5);
    float d;
    if (bKind < 0.5) {
      d = a.x * 0.86 + a.y * 1.04;
    } else if (bKind < 1.5) {
      d = length(v_uv);
    } else if (bKind < 2.5) {
      float fwd = (v_uv.x + 0.15) * 0.62 + a.y * 1.16;
      float aft = (-v_uv.x + 0.12) * 0.84 + a.y * 1.16;
      d = max(fwd, aft);
    } else if (bKind < 3.5) {
      d = a.x * 0.92 + a.y * 0.92;
    } else if (bKind < 4.5) {
      // POLARITY_SOLAR: circular dark contour with inscribed twin solar prism diamonds
      d = length(v_uv);
    } else {
      // POLARITY_ASTRAL: hexagonal crystal dark contour
      d = max(a.x * 0.8660254 + a.y * 0.5, a.y) / 0.96;
    }
    if (d > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.86, d);
    float pulse = 0.9 + 0.1 * sin(u_time * 22.0 + flash * 6.283);

    if (bKind > 3.5 && bKind < 4.5) {
      // POLARITY_SOLAR (Fire Phase): Black razor border + crimson outer ring + molten gold twin-prism ring + warm amber core!
      float innerMask = smoothstep(0.80, 0.70, d);
      float diamond = a.x * 0.96 + a.y * 0.96;
      float prismRing = smoothstep(0.74, 0.64, diamond) * smoothstep(0.36, 0.48, diamond);
      float warmCore = smoothstep(0.42, 0.14, d);
      vec3 c = mix(vec3(0.02, 0.006, 0.008), vec3(0.96, 0.16, 0.14) * (1.28 * pulse), innerMask);
      c = mix(c, vec3(1.0, 0.72, 0.16) * 1.38, prismRing);
      c = mix(c, vec3(1.0, 0.92, 0.48) * 1.35, warmCore);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    if (bKind > 4.5) {
      // POLARITY_ASTRAL (Ice Phase): Black razor border + deep star-blue ring + aurora ice-cyan hex crystal ring + frost core!
      float innerMask = smoothstep(0.80, 0.70, d);
      float crystalBand = smoothstep(0.68, 0.58, d) * smoothstep(0.34, 0.46, d);
      float frostCore = smoothstep(0.40, 0.14, d);
      vec3 c = mix(vec3(0.006, 0.014, 0.036), vec3(0.14, 0.44, 1.0) * (1.32 * pulse), innerMask);
      c = mix(c, vec3(0.18, 0.92, 1.0) * 1.36, crystalBand);
      c = mix(c, vec3(0.72, 1.0, 0.99) * 1.35, frostCore);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Standard razor pitch-black outer outline (d in 0.72..1.0) + vibrant ring + tinted luminous nucleus
    float innerMask = smoothstep(0.76, 0.66, d);
    float hotCore = smoothstep(0.44, 0.14, d);
    vec3 darkBorder = bKind > 2.5 ? vec3(0.02, 0.09, 0.16) : vec3(0.015, 0.008, 0.024);
    vec3 rimCol = v_color.rgb * (1.38 * pulse);
    vec3 coreCol = bKind > 2.5 ? vec3(0.74, 0.99, 1.0) * 1.38 : tintedCore(v_color.rgb, 0.5) * 1.38;
    vec3 c = mix(darkBorder, rimCol, innerMask);
    c = mix(c, coreCol, hotCore);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 19.5 && shape < 20.5) {
    // 20: Crisp Heavy Enemy Hexagonal Energy Shield Border (param = hpFrac 0.12..1.0, flash = hit flare)
    vec2 a = abs(v_uv);
    float hex = max(a.x * 0.8660254 + a.y * 0.5, a.y) / 0.96;
    if (hex > 1.01 || hex < 0.82) discard;
    float hpFrac = clamp(param, 0.12, 1.0);
    float band = smoothstep(0.885, 0.92, hex) * smoothstep(1.0, 0.965, hex);
    float innerEcho = smoothstep(0.835, 0.85, hex) * (1.0 - smoothstep(0.86, 0.875, hex)) * 0.22;
    float ang = atan(v_uv.y, v_uv.x);
    // 6-sector arc breaks open progressively as heavy armor is damaged
    float sectorWave = cos(ang * 6.0);
    float gapCutoff = mix(0.32, -0.78, hpFrac);
    float arcMask = smoothstep(gapCutoff - 0.12, gapCutoff + 0.12, sectorWave);
    float vertexNode = pow(max(0.0001, sectorWave), 12.0) * band;
    float scanShimmer = 0.88 + 0.12 * sin(u_time * 8.0 + ang * 3.0);

    float alpha = v_color.a * clamp((band + innerEcho) * arcMask + vertexNode * 0.35, 0.0, 1.0);
    if (alpha < 0.012) discard;
    vec3 shieldCol = mix(v_color.rgb, vec3(0.55, 0.94, 1.0), 0.25 + flash * 0.38);
    vec3 c = shieldCol * ((1.02 + flash * 0.55) * scanShimmer) + vec3(0.95, 0.98, 1.0) * (vertexNode * 0.42 + flash * 0.45);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 20.5 && shape < 21.5) {
    // 21: Elongated Stealth Kite (+X prow, long swept tail toward -X) — full wireframe & damage fracture support
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float front = (x + 0.18) * 0.85 + ay * 1.15 - 1.0;
    float rear = (-x - 0.18) * 0.52 + ay * 1.15 - 0.52;
    float d = max(front, rear);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.06, edgeDist);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, clamp(1.0 - edgeDist * 1.35, 0.0, 1.0));
    float stroke = 1.0 - smoothstep(0.14, 0.24, edgeDist);
    float spine = smoothstep(0.06, 0.015, ay) * smoothstep(-0.78, 0.65, x);
    vec3 fillCol = isWire
      ? (vec3(0.028, 0.03, 0.038) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.22 + vec3(0.02, 0.02, 0.04));
    vec3 c = mix(fillCol, v_color.rgb * 1.25 + vec3(0.28), clamp(stroke + spine * 0.72, 0.0, 1.0));
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.7 + stroke * 0.3 + spine * 0.2 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 21.5 && shape < 22.5) {
    // 22: Armored Regular Pentagon (Aegis Shield Bastion) — full wireframe & damage fracture support
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 1.25663706; // 2*PI/5
    float localA = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
    float pent = length(v_uv) * cos(localA) / 0.8;
    if (pent > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.9, pent);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, pent);
    float stroke = smoothstep(0.72, 0.82, pent);
    float innerRing = smoothstep(0.42, 0.48, pent) * (1.0 - smoothstep(0.54, 0.6, pent));
    float core = smoothstep(0.26, 0.14, pent);
    vec3 fillCol = isWire
      ? (vec3(0.026, 0.028, 0.036) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.2 + vec3(0.015, 0.03, 0.045));
    vec3 c = fillCol;
    c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.35), clamp(innerRing * 0.88 + core * 0.9, 0.0, 1.0));
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, v_color.rgb * 1.24 + vec3(0.22), stroke);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.7 + stroke * 0.3 + innerRing * 0.25 + core * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 22.5 && shape < 23.5) {
    // 23: Rotating 4-Blade Spiral Cross / Turbine Shuriken — full wireframe & damage fracture support
    vec2 a = abs(v_uv);
    float r = length(v_uv);
    if (r > 1.0) discard;
    float armX = max(a.x - 0.96, a.y - mix(0.24, 0.08, a.x));
    float armY = max(a.y - 0.96, a.x - mix(0.24, 0.08, a.y));
    float hub = r - 0.36;
    float d = min(min(armX, armY), hub);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.05, edgeDist);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, r);
    float stroke = 1.0 - smoothstep(0.08, 0.14, edgeDist);
    float core = smoothstep(0.22, 0.08, r);
    vec3 fillCol = isWire
      ? (vec3(0.026, 0.028, 0.036) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.25 + vec3(0.02, 0.02, 0.035));
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.26), stroke);
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, tintedCore(v_color.rgb, 0.45), core * 0.85);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + core * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 23.5 && shape < 24.5) {
    // 24: Armored Octagon Hive Carrier & Resonance Beacon Base — full wireframe & damage fracture support
    vec2 a = abs(v_uv);
    float oct = max(max(a.x, a.y), (a.x + a.y) * 0.70710678) / 0.94;
    if (oct > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.91, oct);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, oct);
    float stroke = smoothstep(0.75, 0.84, oct);
    float innerOct = smoothstep(0.46, 0.52, oct) * (1.0 - smoothstep(0.57, 0.63, oct));
    float hiveCells = smoothstep(0.18, 0.07, length(fract(v_uv * 2.4 + 0.5) - 0.5)) * smoothstep(0.55, 0.2, oct);
    vec3 fillCol = isWire
      ? (vec3(0.025, 0.028, 0.036) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.2 + vec3(0.015, 0.028, 0.024));
    vec3 c = fillCol;
    c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.35), clamp(innerOct * 0.85 + hiveCells * 0.85, 0.0, 1.0));
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, v_color.rgb * 1.22 + vec3(0.2), stroke);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + innerOct * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 24.5 && shape < 25.5) {
    // 25: Spiked 8-Tooth Saw Star Wheel (Saw Charger & Gear Emperor Boss) — full wireframe & damage fracture support
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float tooth = 0.72 + 0.28 * pow(max(0.0, cos(ang * 8.0) * 0.5 + 0.5), 1.6);
    float d = r - tooth;
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.055, edgeDist);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, clamp(r / max(tooth, 0.1), 0.0, 1.0));
    float stroke = 1.0 - smoothstep(0.11, 0.19, edgeDist);
    float innerRing = smoothstep(0.38, 0.44, r) * (1.0 - smoothstep(0.49, 0.55, r));
    float core = smoothstep(0.24, 0.1, r);
    vec3 fillCol = isWire
      ? (vec3(0.028, 0.028, 0.036) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.22 + vec3(0.03, 0.015, 0.02));
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.3), clamp(stroke + innerRing * 0.85, 0.0, 1.0));
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, vec3(1.0, 0.88, 0.54), core * 0.9);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + innerRing * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 25.5 && shape < 26.5) {
    // 26: 3-Blade Quantum Boomerang (Deep Shadow Hub -> Neon Blade -> Luminous Tinted Specular Edge!)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 2.0943951; // 2*PI/3
    float localA = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
    float tri = r * cos(localA) / 0.52;
    float innerCut = smoothstep(0.28, 0.5, r);
    float blade = smoothstep(1.0, 0.82, tri) * innerCut;
    float centerHub = smoothstep(0.28, 0.08, r);
    float alpha = v_color.a * clamp(blade + centerHub, 0.0, 1.0);
    if (alpha < 0.02) discard;
    float rim = smoothstep(0.62, 0.92, tri) * blade;
    float sheen = 0.5 + 0.5 * cos(ang * 3.0 + u_time * 8.0);
    vec3 deepShadow = v_color.rgb * vec3(0.42, 0.25, 0.78);
    vec3 edgeCore = tintedCore(v_color.rgb, 0.48);
    vec3 c = mix(deepShadow, v_color.rgb * 1.18, clamp(rim * 0.85 + 0.35, 0.0, 1.0))
           + edgeCore * (rim * (0.65 + sheen * 0.35) + centerHub * 0.95);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 26.5 && shape < 27.5) {
    // 27: Multi-Harmonic Jewel Photon Wavefront (Dual-Color Harmonics + Prismatic Glint Nodes!)
    float r = length(v_uv);
    if (r > 1.0 || r < 0.2) discard;
    float harms = max(2.0, param);
    float cOutX = (r - 0.955) / 0.028;
    float cCorX = (r - 0.935) / 0.018;
    float eRngX = (r - 0.79) / 0.02;
    float crestOuter = exp(-(cOutX * cOutX));
    float crestCore = exp(-(cCorX * cCorX));
    float echoRing = exp(-(eRngX * eRngX)) * 0.65;
    float innerEnv = smoothstep(0.26, 0.88, r) * (1.0 - smoothstep(0.88, 0.96, r));
    float harmonic = pow(max(0.0001, 0.5 + 0.5 * sin((1.0 - r) * harms * 6.2831853 - u_time * 8.5)), 3.6) * innerEnv * 0.64;
    float ang = atan(v_uv.y, v_uv.x);
    float glint = pow(max(0.0001, abs(cos(ang * 4.0))), 16.0) * (crestCore * 1.05 + echoRing * 0.62);

    float alpha = v_color.a * clamp(max(crestOuter, crestCore) + echoRing * 0.8 + harmonic + glint * 0.52, 0.0, 1.0);
    if (alpha < 0.012) discard;
    vec3 deepHarmonic = v_color.rgb * vec3(0.75, 0.64, 1.18);
    vec3 coreTint = tintedCore(v_color.rgb, 0.44);
    vec3 c = v_color.rgb * (crestOuter * 1.24 + harmonic * 1.05)
           + deepHarmonic * (echoRing * 0.95)
           + coreTint * (crestCore * 0.74 + glint * 0.95);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 27.5 && shape < 28.5) {
    // 28: Diamond Wing Minelayer Carrier (+X prow, broad diamond wings, glowing mine bay)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float hull = max((x + 0.1) * 0.72 + ay * 0.92 - 0.92, (-x + 0.1) * 0.72 + ay * 0.92 - 0.92);
    float wings = max(abs(x + 0.15) - 0.36, ay - 0.96);
    float d = min(hull, wings);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.055, edgeDist);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, clamp(1.0 - edgeDist * 1.3, 0.0, 1.0));
    float stroke = 1.0 - smoothstep(0.12, 0.2, edgeDist);
    float bay = smoothstep(0.3, 0.16, length(v_uv));
    vec3 fillCol = isWire
      ? (vec3(0.026, 0.028, 0.036) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.22 + vec3(0.02, 0.03, 0.045));
    vec3 bayCol = isWire ? mix(v_color.rgb * 1.35, vec3(1.0, 0.96, 0.86), 0.55) : vec3(1.0, 0.52, 0.85);
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.26), stroke);
    c = mix(c, bayCol, bay * 0.9);
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.62);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + bay * 0.22 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 28.5 && shape < 29.5) {
    // 29: 12-Edge Gravity Pillar Dodecagon (Grav Anchor & Omega Throne)
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 0.52359878; // 2*PI/12
    float localA = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
    float dodec = length(v_uv) * cos(localA) / 0.92;
    if (dodec > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.91, dodec);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, dodec);
    float stroke = smoothstep(0.76, 0.85, dodec);
    float innerRing = smoothstep(0.46, 0.52, dodec) * (1.0 - smoothstep(0.57, 0.63, dodec));
    float core = smoothstep(0.28, 0.12, dodec);
    vec3 fillCol = isWire
      ? (vec3(0.025, 0.026, 0.034) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.18 + vec3(0.025, 0.02, 0.035));
    vec3 c = mix(fillCol, mix(v_color.rgb * 1.25, vec3(1.0, 0.95, 0.72), 0.45), clamp(innerRing * 0.9 + core * 0.95, 0.0, 1.0));
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, v_color.rgb * 1.25 + vec3(0.22), stroke);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + innerRing * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 29.5 && shape < 30.5) {
    // 30: 4-Point Star Pylon (Nova Beacon)
    vec2 a = abs(v_uv);
    float r = length(v_uv);
    if (r > 1.0) discard;
    float star = (pow(max(0.0001, a.x), 0.68) + pow(max(0.0001, a.y), 0.68));
    if (star > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.88, star);
    bool isWire = param < -0.005;
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, star);
    float stroke = smoothstep(0.68, 0.82, star);
    float core = smoothstep(0.32, 0.1, r);
    vec3 fillCol = isWire
      ? (vec3(0.026, 0.026, 0.034) + v_color.rgb * 0.08)
      : (v_color.rgb * 0.24 + vec3(0.03, 0.02, 0.04));
    vec3 c = mix(fillCol, v_color.rgb * 1.32 + vec3(0.3), stroke);
    c = mix(c, tintedCore(v_color.rgb, 0.48), crack * 0.86);
    c = mix(c, vec3(1.0, 0.9, 0.56), core * 0.88);
    c = mix(c, tintedCore(v_color.rgb, 0.52) * 1.18, flash * 0.64);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.72 + stroke * 0.28 + core * 0.25 + crack * 0.25, 0.0, 1.0) : 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 30.5 && shape < 31.5) {
    // 31: 6-Point Crystalline Snowflake (Cryo Sovereign Boss)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 1.04719755; // 2*PI/6
    float localA = abs(mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5);
    float arm = r * sin(localA) - mix(0.16, 0.04, r);
    float hexHub = max(abs(v_uv.x) * 0.8660254 + abs(v_uv.y) * 0.5, abs(v_uv.y)) - 0.52;
    float d = min(arm, hexHub);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.05, edgeDist);
    float hpFrac = abs(param) < 0.005 ? 1.0 : clamp(abs(param), 0.12, 1.0);
    float crack = damageFracture(v_uv, hpFrac, r);
    float stroke = 1.0 - smoothstep(0.08, 0.15, edgeDist);
    float core = smoothstep(0.32, 0.12, r);
    vec3 fillCol = v_color.rgb * 0.26 + vec3(0.04, 0.08, 0.12);
    vec3 c = mix(fillCol, vec3(0.86, 0.98, 1.0) * 1.32, clamp(stroke + core * 0.85, 0.0, 1.0));
    c = mix(c, vec3(1.0, 0.98, 0.92), crack * 0.9);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 31.5 && shape < 32.5) {
    // 32: AURORA-X Forward-Swept Stealth Scythe (+X forward) — Midnight-Indigo Stealth Armor + Cyan-to-Violet Swept Blade Gradient
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dFuse = max(
      sdEdge(p, vec2(0.48, 0.0), vec2(0.14, 0.22)),
      max(
        sdEdge(p, vec2(0.14, 0.22), vec2(-0.82, 0.08)),
        sdEdge(p, vec2(-0.82, 0.08), vec2(-0.92, 0.0))
      )
    );
    float dTail = max(
      sdEdge(p, vec2(-0.44, 0.08), vec2(-0.94, 0.36)),
      max(
        sdEdge(p, vec2(-0.94, 0.36), vec2(-0.86, 0.04)),
        sdEdge(p, vec2(-0.86, 0.04), vec2(-0.44, 0.08))
      )
    );
    float dSpar = max(
      max(
        sdEdge(p, vec2(0.12, 0.16), vec2(-0.08, 0.88)),
        sdEdge(p, vec2(-0.08, 0.88), vec2(-0.34, 0.90))
      ),
      max(
        sdEdge(p, vec2(-0.34, 0.90), vec2(-0.42, 0.14)),
        sdEdge(p, vec2(-0.42, 0.14), vec2(0.12, 0.16))
      )
    );
    float dScythe = max(
      max(
        sdEdge(p, vec2(0.98, 0.44), vec2(0.26, 0.84)),
        sdEdge(p, vec2(0.26, 0.84), vec2(-0.24, 0.92))
      ),
      max(
        sdEdge(p, vec2(-0.24, 0.92), vec2(-0.08, 0.54)),
        max(
          sdEdge(p, vec2(-0.08, 0.54), vec2(0.28, 0.46)),
          sdEdge(p, vec2(0.28, 0.46), vec2(0.98, 0.44))
        )
      )
    );

    float dShip = min(min(dFuse, dTail), min(dSpar, dScythe));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.038, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.075, 0.15, edgeDist));
      float fill = outerAA * 0.13;
      fragColor = vec4(v_color.rgb * 1.28, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.12, 0.14, v_uv.y);
    float fwdGrad = clamp((p.x + 0.85) * 0.55, 0.0, 1.0);
    float bevelAO = smoothstep(0.035, 0.17, edgeDist);

    if (param < 0.5) {
      // Deep midnight-indigo stealth armor (#15142c -> #2a2054) with 3D facet split & anodized violet-cyan wing sheen
      vec3 shadowIndigo = vec3(0.075, 0.072, 0.172);
      vec3 litIndigo = vec3(0.178, 0.142, 0.345);
      vec3 c = mix(shadowIndigo, litIndigo, sideLit * 0.62 + fwdGrad * 0.38);
      // Forward scythe blade catches cool electric-cyan sheen; swept flanks catch violet reflection
      vec3 bladeSheen = mix(vec3(0.18, 0.09, 0.34), vec3(0.08, 0.34, 0.42), fwdGrad);
      float wingZone = smoothstep(0.22, 0.52, p.y);
      c = mix(c, c + bladeSheen * 0.65, wingZone);
      float scytheRidge = smoothstep(0.04, 0.01, abs(dScythe - dSpar)) * smoothstep(0.18, 0.65, p.y);
      c = c * (0.76 + 0.34 * bevelAO) + vec3(0.18, 0.42, 0.58) * scytheRidge;
      c = mix(c, vec3(1.0), flash * 0.82);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Luminous Electric-Cyan (#36f2ff) leading tips -> Vivid Violet-Magenta (#b86bff) swept flanks & tail!
    float outerRim = outerAA * (1.0 - smoothstep(0.072, 0.135, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.02, 0.058, edgeDist));
    float scytheBladeGlow = outerAA * smoothstep(0.18, 0.90, p.x) * smoothstep(0.32, 0.48, p.y) * (1.0 - smoothstep(0.11, 0.24, edgeDist));
    float canopySeam = smoothstep(0.034, 0.01, abs(p.y - 0.16)) * smoothstep(-0.46, -0.22, p.x) * smoothstep(0.36, 0.12, p.x);
    float mask = clamp(outerRim + scytheBladeGlow * 0.82 + canopySeam * 0.78, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 flankViolet = vec3(0.72, 0.42, 1.0); // #b86bff
    vec3 tipCyan = vec3(0.21, 0.95, 1.0);     // #36f2ff
    float gradT = clamp(fwdGrad * 0.82 + sideLit * 0.18, 0.0, 1.0);
    vec3 trimCol = mix(flankViolet, tipCyan, gradT);
    vec3 c = trimCol * 1.24 + vec3(0.45, 0.56, 0.62) * (rimSpec + scytheBladeGlow * 0.55);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 32.5 && shape < 33.5) {
    // 33: HELIOS-V Heavy Twin-Railgun Catamaran Dreadnought — Forged Gunmetal-Bronze Armor + Brushed Solar-Gold Bevels
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dCore = max(
      sdEdge(p, vec2(0.24, 0.0), vec2(0.24, 0.34)),
      max(
        sdEdge(p, vec2(0.24, 0.34), vec2(-0.62, 0.34)),
        sdEdge(p, vec2(-0.62, 0.34), vec2(-0.80, 0.0))
      )
    );
    float dRail = max(
      max(
        sdEdge(p, vec2(0.98, 0.34), vec2(0.84, 0.50)),
        sdEdge(p, vec2(0.84, 0.50), vec2(-0.58, 0.50))
      ),
      max(
        sdEdge(p, vec2(-0.58, 0.50), vec2(-0.68, 0.25)),
        max(
          sdEdge(p, vec2(-0.68, 0.25), vec2(0.86, 0.25)),
          sdEdge(p, vec2(0.86, 0.25), vec2(0.98, 0.34))
        )
      )
    );
    float dShoulder = max(
      max(
        sdEdge(p, vec2(0.30, 0.48), vec2(0.04, 0.94)),
        sdEdge(p, vec2(0.04, 0.94), vec2(-0.52, 0.94))
      ),
      max(
        sdEdge(p, vec2(-0.52, 0.94), vec2(-0.82, 0.64)),
        max(
          sdEdge(p, vec2(-0.82, 0.64), vec2(-0.66, 0.44)),
          sdEdge(p, vec2(-0.66, 0.44), vec2(0.30, 0.48))
        )
      )
    );

    float dShip = min(dCore, min(dRail, dShoulder));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.038, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.078, 0.155, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.25, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.14, 0.16, v_uv.y);
    float fwdGrad = clamp((p.x + 0.82) * 0.56, 0.0, 1.0);
    float bevelAO = smoothstep(0.04, 0.19, edgeDist);

    if (param < 0.5) {
      // Dark forged gunmetal-bronze heavy armor (#201815 -> #3d2c20) with stepped plate depth & warm metallic highlights
      vec3 shadowGunmetal = vec3(0.115, 0.088, 0.078);
      vec3 litBronze = vec3(0.265, 0.192, 0.135);
      vec3 c = mix(shadowGunmetal, litBronze, sideLit * 0.55 + fwdGrad * 0.45);
      // Raised outer shoulder plate bevel + recessed inner railgun channel contrast
      float isShoulder = smoothstep(0.47, 0.53, p.y);
      c = mix(c, c * 1.22 + vec3(0.04, 0.025, 0.01), isShoulder);
      // Warm orange-gold plasma bounce illumination on inner prongs facing the charge coils
      float coilBounce = smoothstep(0.34, 0.25, p.y) * smoothstep(0.15, 0.85, p.x);
      float railGroove = smoothstep(0.036, 0.008, abs(p.y - 0.375)) * smoothstep(-0.42, 0.82, p.x);
      c = c * (0.76 + 0.34 * bevelAO) + vec3(0.45, 0.22, 0.04) * (coilBounce * 0.55 + railGroove * 0.45);
      c = mix(c, vec3(1.0), flash * 0.82);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Metallic Brushed Solar-Gold (#ffcb57) -> Molten Forged Amber-Orange (#ff8c2b) bevels + glowing railgun channels
    float outerRim = outerAA * (1.0 - smoothstep(0.078, 0.142, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.022, 0.062, edgeDist));
    float railChannel = smoothstep(0.038, 0.01, abs(p.y - 0.375)) * smoothstep(-0.35, -0.15, p.x) * smoothstep(0.88, 0.72, p.x);
    float shoulderSeam = smoothstep(0.04, 0.012, abs(p.y - 0.50)) * smoothstep(-0.62, -0.45, p.x) * smoothstep(0.28, 0.08, p.x);
    float mask = clamp(outerRim + railChannel * 0.92 + shoulderSeam * 0.86, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 deepAmber = vec3(1.0, 0.54, 0.16);   // #ff8c2b
    vec3 solarGold = vec3(1.0, 0.82, 0.34);   // #ffcb57
    vec3 trimCol = mix(deepAmber, solarGold, clamp(fwdGrad * 0.58 + sideLit * 0.42, 0.0, 1.0));
    vec3 c = trimCol * 1.24 + vec3(0.55, 0.46, 0.22) * (rimSpec + railChannel * 0.85);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 33.5 && shape < 34.5) {
    // 34: HYPER-OMEGA Floating Transcendental Prism Core — Cosmic Obsidian Facets + Iridescent Magenta-Violet <-> Ice-Cyan Crystal Bevels
    vec2 p = vec2(v_uv.x, abs(v_uv.y));
    float breath = 0.042 * sin(u_time * 3.8);
    float bx = 0.024 * cos(u_time * 3.8);

    float dCenter = max(
      sdEdge(p, vec2(0.94, 0.0), vec2(0.10, 0.38)),
      sdEdge(p, vec2(0.10, 0.38), vec2(-0.84, 0.0))
    );
    vec2 f0 = vec2(0.56 + bx, 0.62 + breath);
    vec2 f1 = vec2(-0.06 + bx, 0.95 + breath);
    vec2 f2 = vec2(-0.78 + bx, 0.64 + breath);
    vec2 f3 = vec2(-0.04 + bx, 0.50 + breath);
    float dFin = max(
      max(sdEdge(p, f0, f1), sdEdge(p, f1, f2)),
      max(sdEdge(p, f2, f3), sdEdge(p, f3, f0))
    );

    float dShip = min(dCenter, dFin);
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.036, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.072, 0.145, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.32, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.06, 0.08, v_uv.y);
    float fwdGrad = clamp((p.x + 0.85) * 0.54, 0.0, 1.0);
    float bevelAO = smoothstep(0.035, 0.16, edgeDist);

    if (param < 0.5) {
      // Deep cosmic obsidian faceted crystal (#171128 -> #2e1b4d) with opposing cyan/magenta prism reflections across Y=0!
      vec3 leftFacet = vec3(0.095, 0.072, 0.195);
      vec3 rightFacet = vec3(0.195, 0.115, 0.335);
      vec3 c = mix(leftFacet, rightFacet, sideLit * 0.65 + fwdGrad * 0.35);
      vec3 prismReflect = mix(vec3(0.32, 0.08, 0.34), vec3(0.08, 0.32, 0.42), sideLit);
      c = (c + prismReflect * (0.28 + 0.25 * fwdGrad)) * (0.76 + 0.36 * bevelAO);
      float centerSpine = smoothstep(0.038, 0.008, p.y) * smoothstep(-0.65, 0.78, p.x);
      c += vec3(0.36, 0.32, 0.54) * centerSpine * 0.65;
      c = mix(c, vec3(1.0), flash * 0.84);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Iridescent Magenta-Violet (#ff52d4) <-> Ice-Cyan (#52f0ff) crystalline bevel facets + razor white vertex gleam
    float outerRim = outerAA * (1.0 - smoothstep(0.072, 0.138, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.02, 0.06, edgeDist));
    float innerFacet = smoothstep(0.032, 0.01, abs(edgeDist - 0.155)) * 0.76;
    float mask = clamp(outerRim + innerFacet, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 prismMagenta = vec3(1.0, 0.32, 0.83); // #ff52d4
    vec3 prismCyan = vec3(0.32, 0.94, 1.0);    // #52f0ff
    float prismMix = clamp(fwdGrad * 0.58 + sideLit * 0.42, 0.0, 1.0);
    vec3 trimCol = mix(prismMagenta, prismCyan, prismMix);
    vec3 c = trimCol * 1.28 + vec3(0.54, 0.52, 0.62) * (rimSpec + innerFacet * 0.55);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 34.5 && shape < 35.5) {
    // 35: VALKYRIE-S Twin-Hull Open Drone Carrier (+X forward) — Pearl-Titanium Flight Decks + Silver-White/Ice-Teal Bevels
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dPad = max(
      max(sdEdge(p, vec2(0.22, 0.0), vec2(0.14, 0.36)), sdEdge(p, vec2(0.14, 0.36), vec2(-0.54, 0.38))),
      max(sdEdge(p, vec2(-0.54, 0.38), vec2(-0.74, 0.16)), sdEdge(p, vec2(-0.74, 0.16), vec2(-0.74, 0.0)))
    );
    float dDeck = max(
      max(sdEdge(p, vec2(0.96, 0.38), vec2(0.76, 0.62)), sdEdge(p, vec2(0.76, 0.62), vec2(-0.68, 0.66))),
      max(
        max(sdEdge(p, vec2(-0.68, 0.66), vec2(-0.84, 0.44)), sdEdge(p, vec2(-0.84, 0.44), vec2(-0.66, 0.30))),
        max(sdEdge(p, vec2(-0.66, 0.30), vec2(0.82, 0.30)), sdEdge(p, vec2(0.82, 0.30), vec2(0.96, 0.38)))
      )
    );
    float dWing = max(
      max(sdEdge(p, vec2(0.34, 0.60), vec2(0.04, 0.96)), sdEdge(p, vec2(0.04, 0.96), vec2(-0.44, 0.94))),
      max(
        sdEdge(p, vec2(-0.44, 0.94), vec2(-0.72, 0.64)),
        max(sdEdge(p, vec2(-0.72, 0.64), vec2(-0.56, 0.56)), sdEdge(p, vec2(-0.56, 0.56), vec2(0.34, 0.60)))
      )
    );

    float dShip = min(dPad, min(dDeck, dWing));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.036, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.075, 0.15, edgeDist));
      float fill = outerAA * 0.13;
      fragColor = vec4(v_color.rgb * 1.26, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.14, 0.16, v_uv.y);
    float fwdGrad = clamp((p.x + 0.84) * 0.55, 0.0, 1.0);
    float bevelAO = smoothstep(0.035, 0.17, edgeDist);

    if (param < 0.5) {
      // Brushed Pearl-Titanium & Cold Naval Slate Twin Flight Decks (#152230 -> #33526c)
      vec3 shadowHull = vec3(0.088, 0.138, 0.195);
      vec3 litTitanium = vec3(0.225, 0.345, 0.445);
      vec3 c = mix(shadowHull, litTitanium, sideLit * 0.58 + fwdGrad * 0.42);
      // Recessed drone catapult deck tracks + central helipad circle markings
      float deckLane = smoothstep(0.032, 0.008, abs(p.y - 0.46)) * smoothstep(-0.52, 0.82, p.x);
      float padR = length(v_uv - vec2(-0.22, 0.0));
      float padMark = smoothstep(0.028, 0.008, abs(padR - 0.24)) * step(dPad, 0.0);
      float wingFold = smoothstep(0.036, 0.01, abs(p.y - 0.62)) * smoothstep(-0.62, 0.24, p.x);
      c = c * (0.78 + 0.32 * bevelAO)
        + vec3(0.18, 0.66, 0.72) * (deckLane * 0.55 + padMark * 0.75)
        + vec3(0.35, 0.52, 0.62) * wingFold * 0.45;
      c = mix(c, vec3(1.0), flash * 0.82);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Crisp Silver-White (#e6faff) -> Ice-Teal (#5eead4) -> Sky-Cyan (#38bdf8) bevel trim & flight deck guide ticks
    float outerRim = outerAA * (1.0 - smoothstep(0.072, 0.138, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.02, 0.056, edgeDist));
    float runwayTick = smoothstep(0.036, 0.01, abs(p.y - 0.46))
                     * smoothstep(-0.48, 0.84, p.x)
                     * smoothstep(0.2, 0.7, sin(p.x * 22.0 - u_time * 9.0));
    float bayLip = smoothstep(0.04, 0.01, abs(p.y - 0.30)) * smoothstep(0.14, 0.86, p.x);
    float mask = clamp(outerRim + runwayTick * 0.85 + bayLip * 0.88, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 iceTeal = vec3(0.37, 0.92, 0.83);
    vec3 silverWhite = vec3(0.9, 0.99, 1.0);
    vec3 trimCol = mix(iceTeal, silverWhite, clamp(fwdGrad * 0.55 + sideLit * 0.45, 0.0, 1.0));
    vec3 c = trimCol * 1.24 + vec3(0.32, 0.54, 0.62) * (rimSpec + runwayTick * 0.75);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 35.5 && shape < 36.5) {
    // 36: CHRONOS-K Floating Astrolabe Weaver (+X forward) — Counter-Rotating Spacetime Twin Rings + Sapphire/Violet-Gold Crystal
    vec2 p = vec2(v_uv.x, abs(v_uv.y));
    float r = length(v_uv);
    float ang = atan(v_uv.y, v_uv.x);

    float dNeedle = max(
      max(sdEdge(p, vec2(0.96, 0.0), vec2(0.26, 0.24)), sdEdge(p, vec2(0.26, 0.24), vec2(-0.36, 0.26))),
      sdEdge(p, vec2(-0.36, 0.26), vec2(-0.84, 0.0))
    );
    float dPylon = max(
      max(sdEdge(p, vec2(0.14, 0.24), vec2(0.04, 0.56)), sdEdge(p, vec2(0.04, 0.56), vec2(-0.18, 0.54))),
      max(sdEdge(p, vec2(-0.18, 0.54), vec2(-0.24, 0.24)), sdEdge(p, vec2(-0.24, 0.24), vec2(0.14, 0.24)))
    );
    // Counter-rotating segmented floating outer & inner spacetime astrolabe rings
    float dOuterRing = max(abs(r - 0.82) - 0.095, 0.22 - abs(sin((ang + u_time * 0.85) * 2.0)) * 0.64);
    float dInnerRing = max(abs(r - 0.52) - 0.068, 0.20 - abs(cos((ang - u_time * 1.25) * 1.5)) * 0.58);

    float dShip = min(min(dNeedle, dPylon), min(dOuterRing, dInnerRing));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.034, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.068, 0.14, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.3, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.08, 0.10, v_uv.y);
    float fwdGrad = clamp((p.x + 0.86) * 0.54, 0.0, 1.0);
    float bevelAO = smoothstep(0.028, 0.14, edgeDist);

    if (param < 0.5) {
      // Deep Royal-Indigo Sapphire Crystal (#141538 -> #2d266c) + subtle celestial gold/cyan ring sheen
      vec3 deepSapphire = vec3(0.082, 0.088, 0.225);
      vec3 litViolet = vec3(0.205, 0.165, 0.44);
      vec3 c = mix(deepSapphire, litViolet, sideLit * 0.62 + fwdGrad * 0.38);
      float isRing = step(min(dOuterRing, dInnerRing), min(dNeedle, dPylon));
      float dialNotch = smoothstep(0.04, 0.01, abs(sin(ang * 12.0 + u_time * 1.2))) * isRing;
      float spineGleam = smoothstep(0.036, 0.008, p.y) * smoothstep(-0.68, 0.82, p.x);
      c = c * (0.76 + 0.34 * bevelAO)
        + vec3(0.24, 0.62, 0.82) * spineGleam * 0.6
        + vec3(0.75, 0.64, 0.28) * dialNotch * 0.52;
      c = mix(c, vec3(1.0), flash * 0.84);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Ice-Cyan (#67e8f9) <-> Astral Periwinkle-Violet (#818cf8) <-> Pale Gold calibration bevels
    float outerRim = outerAA * (1.0 - smoothstep(0.064, 0.125, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.018, 0.052, edgeDist));
    float dialTick = smoothstep(0.035, 0.008, abs(sin(ang * 12.0 + u_time * 0.85))) * step(dOuterRing, 0.0);
    float mask = clamp(outerRim + dialTick * 0.72, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 iceBlue = vec3(0.40, 0.91, 0.98);
    vec3 astralViolet = vec3(0.55, 0.56, 1.0);
    vec3 chronoGold = vec3(1.0, 0.86, 0.48);
    vec3 trimCol = mix(astralViolet, iceBlue, clamp(fwdGrad * 0.65 + sideLit * 0.35, 0.0, 1.0));
    trimCol = mix(trimCol, chronoGold, dialTick * 0.78);
    vec3 c = trimCol * 1.26 + vec3(0.42, 0.52, 0.64) * rimSpec;
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 36.5 && shape < 37.5) {
    // 37: REAPER-V Forward-Swept Twin Serrated Scythes (+X forward) — Volcanic Obsidian Hull + Blazing Crimson-Gold Blades
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dBody = max(
      max(sdEdge(p, vec2(0.58, 0.0), vec2(0.08, 0.26)), sdEdge(p, vec2(0.08, 0.26), vec2(-0.72, 0.22))),
      sdEdge(p, vec2(-0.72, 0.22), vec2(-0.94, 0.0))
    );
    float dRearFin = max(
      max(sdEdge(p, vec2(-0.34, 0.20), vec2(-0.72, 0.64)), sdEdge(p, vec2(-0.72, 0.64), vec2(-0.94, 0.56))),
      max(sdEdge(p, vec2(-0.94, 0.56), vec2(-0.80, 0.16)), sdEdge(p, vec2(-0.80, 0.16), vec2(-0.34, 0.20)))
    );
    float dShoulder = max(
      max(sdEdge(p, vec2(0.14, 0.22), vec2(-0.06, 0.88)), sdEdge(p, vec2(-0.06, 0.88), vec2(-0.42, 0.86))),
      max(sdEdge(p, vec2(-0.42, 0.86), vec2(-0.48, 0.20)), sdEdge(p, vec2(-0.48, 0.20), vec2(0.14, 0.22)))
    );
    float dSickle = max(
      max(sdEdge(p, vec2(0.98, 0.40), vec2(0.46, 0.82)), sdEdge(p, vec2(0.46, 0.82), vec2(-0.18, 0.94))),
      max(
        sdEdge(p, vec2(-0.18, 0.94), vec2(-0.12, 0.58)),
        max(sdEdge(p, vec2(-0.12, 0.58), vec2(0.34, 0.46)), sdEdge(p, vec2(0.34, 0.46), vec2(0.98, 0.40)))
      )
    );
    // Razor saw-tooth serrations carved into the inner reaping edges of the forward scythes
    float serration = 0.04 * sin(p.x * 26.0)
                    * smoothstep(0.02, 0.22, p.x)
                    * smoothstep(0.94, 0.72, p.x)
                    * smoothstep(0.64, 0.44, p.y);
    dSickle += serration;

    float dShip = min(min(dBody, dRearFin), min(dShoulder, dSickle));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.036, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.075, 0.15, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.28, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.12, 0.14, v_uv.y);
    float fwdGrad = clamp((p.x + 0.88) * 0.54, 0.0, 1.0);
    float bevelAO = smoothstep(0.035, 0.17, edgeDist);

    if (param < 0.5) {
      // Dark Volcanic Obsidian-Carbon Deck (#0e090e -> #28111c) + red-hot thermal vent gills
      vec3 obsidian = vec3(0.062, 0.038, 0.056);
      vec3 litCrimsonArmor = vec3(0.195, 0.082, 0.125);
      vec3 c = mix(obsidian, litCrimsonArmor, sideLit * 0.56 + fwdGrad * 0.44);
      float ventSlits = smoothstep(0.68, 0.92, sin(p.x * 28.0))
                      * smoothstep(0.22, 0.48, p.y)
                      * smoothstep(0.76, 0.56, p.y)
                      * smoothstep(-0.42, 0.08, p.x)
                      * smoothstep(0.18, -0.02, p.x);
      float spineRidge = smoothstep(0.042, 0.01, p.y) * smoothstep(-0.64, 0.48, p.x);
      c = c * (0.76 + 0.34 * bevelAO)
        + vec3(0.92, 0.18, 0.32) * ventSlits * 0.82
        + vec3(0.36, 0.16, 0.22) * spineRidge * 0.55;
      c = mix(c, vec3(1.0), flash * 0.84);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Blazing Crimson (#ff2e55 / #fb7185) serrated scythe blades heating to Molten Gold (#facc15) at the tips!
    float outerRim = outerAA * (1.0 - smoothstep(0.072, 0.138, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.02, 0.056, edgeDist));
    float bladeEdgeHot = outerAA * smoothstep(0.12, 0.92, p.x) * smoothstep(0.34, 0.46, p.y) * (1.0 - smoothstep(0.12, 0.26, edgeDist));
    float mask = clamp(outerRim + bladeEdgeHot * 0.88, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 crimsonRose = vec3(1.0, 0.24, 0.42);
    vec3 solarTip = vec3(1.0, 0.82, 0.24);
    float tipHeat = clamp(smoothstep(0.32, 0.96, p.x) * 0.72 + rimSpec * 0.28, 0.0, 1.0);
    vec3 trimCol = mix(crimsonRose, solarTip, tipHeat);
    vec3 c = trimCol * 1.28 + vec3(0.56, 0.34, 0.24) * (rimSpec + bladeEdgeHot * 0.65);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 37.5 && shape < 38.5) {
    // 38: PARTICLE_DEBRIS — 3D-Tumbling Semi-Transparent Geometric Armor Plates with Dispersive Prism Bevel Edges
    float tumble = 0.44 + 0.56 * abs(cos(u_time * 9.5 + param * 6.2831));
    vec2 q = vec2(v_uv.x, v_uv.y / max(0.32, tumble));
    float d;
    if (fract(param * 7.3) < 0.55) {
      // Razor sheared armor triangle
      float e1 = (q.x + 0.76) * 0.52 + abs(q.y) - 0.86;
      float e2 = -0.72 - q.x;
      d = max(e1, e2);
    } else {
      // Beveled diamond armor plate
      vec2 a = abs(q);
      d = a.x * 0.82 + a.y * 1.05 - 0.94;
    }
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.075, edgeDist);
    float rim = 1.0 - smoothstep(0.11, 0.24, edgeDist);
    float glint = smoothstep(0.08, 0.0, edgeDist) * smoothstep(-0.2, 0.8, q.x + q.y);
    // Subtle chromatic dispersion across sheared chamfer edge
    vec3 dispEdge = vec3(
      v_color.r * 1.24 + (q.x > 0.0 ? 0.22 : 0.0),
      v_color.g * 1.14,
      v_color.b * 1.24 + (q.x <= 0.0 ? 0.26 : 0.0)
    );
    vec3 metallicCore = v_color.rgb * 0.28 + vec3(0.025, 0.03, 0.048);
    vec3 c = mix(metallicCore, dispEdge, rim) + tintedCore(v_color.rgb, 0.45) * (glint * 0.82);
    float alpha = v_color.a * outerAA * (0.68 + rim * 0.32);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 38.5 && shape < 39.5) {
    // 39: Elite Unit Prism Corner-Bracket Frame (4 razor-sharp octagonal/diamond corner brackets + luminous nodes)
    vec2 a = abs(v_uv);
    float box = max(a.x, a.y);
    float chamf = (a.x + a.y) * 0.68;
    float shell = max(box, chamf);
    if (shell > 1.0 || shell < 0.76) discard;
    float band = smoothstep(0.84, 0.89, shell) * smoothstep(1.0, 0.955, shell);
    // Keep only the 4 crisp prism corners (open middle of each side so enemy silhouette stays uncluttered)
    float cornerMask = smoothstep(0.32, 0.48, min(a.x, a.y));
    float cornerPip = smoothstep(0.16, 0.04, length(a - vec2(0.74, 0.74)));
    float pulse = 0.84 + 0.16 * sin(u_time * 9.0 + param * 6.283);
    float alpha = v_color.a * clamp(band * cornerMask * 0.95 + cornerPip * 0.85, 0.0, 1.0);
    if (alpha < 0.015) discard;
    vec3 c = v_color.rgb * (1.35 * pulse) + vec3(1.0, 0.98, 0.92) * (cornerPip * 0.95 + flash * 0.6);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 39.5 && shape < 40.5) {
    // 40: World-Space Tactical Progress Arc (param >= 0: clockwise 0..1 progress arc; param < 0: N discrete shield segments!)
    float r = length(v_uv);
    if (r > 1.0 || r < 0.78) discard;
    float band = smoothstep(0.84, 0.885, r) * smoothstep(1.0, 0.955, r);
    float track = smoothstep(0.865, 0.895, r) * smoothstep(0.975, 0.945, r);
    // Angle starting at 12 o'clock (-Y in world/UV) sweeping clockwise in [0..1)
    float ang = atan(v_uv.x, -v_uv.y);
    float normAng = fract(ang / 6.2831853);

    if (param < -0.5) {
      // Discrete N-segment armored shield ring (e.g., Boss phase shields!)
      float segs = clamp(floor(-param + 0.5), 1.0, 16.0);
      float cell = fract(normAng * segs);
      float segMask = smoothstep(0.06, 0.13, cell) * smoothstep(0.94, 0.87, cell);
      float alpha = v_color.a * band * segMask;
      if (alpha < 0.015) discard;
      float edgeGlow = smoothstep(0.88, 0.94, r);
      vec3 c = v_color.rgb * 1.32 + vec3(1.0, 0.98, 0.94) * (edgeGlow * 0.45 + flash * 0.6);
      fragColor = vec4(c, alpha);
      return;
    }

    float prog = clamp(param, 0.0, 1.0);
    float fillMask = prog > 0.002 ? smoothstep(prog + 0.012, prog - 0.006, normAng) : 0.0;
    float headDelta = (normAng - prog) / 0.018;
    float headTick = prog > 0.01 && prog < 0.995
      ? exp(-(headDelta * headDelta)) * band
      : 0.0;
    float alpha = v_color.a * clamp(track * 0.22 + band * fillMask + headTick * 0.95, 0.0, 1.0);
    if (alpha < 0.012) discard;
    vec3 c = mix(v_color.rgb * 0.55, v_color.rgb * 1.38, fillMask) + vec3(1.0, 0.98, 0.94) * (headTick * 1.35 + flash * 0.65);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 40.5 && shape < 41.5) {
    // 41: Void Rift / Boss Intro Twisted Spatial Tear Vortex
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float twist = ang + (1.0 - r) * 5.2 - u_time * (3.2 + param * 2.4);
    float arms = pow(max(0.0001, 0.5 + 0.5 * sin(twist * 4.0)), 2.4);
    float coreAbyss = smoothstep(0.36, 0.14, r);
    float tearX = (r - 0.52 - 0.1 * sin(ang * 3.0 + u_time * 4.0)) / 0.13;
    float tearRim = exp(-(tearX * tearX));
    float outerFade = smoothstep(1.0, 0.42, r);
    float energy = clamp((arms * 0.72 + tearRim * 1.15) * outerFade, 0.0, 1.2);
    vec3 abyssCol = vec3(0.03, 0.01, 0.06);
    vec3 rimCol = v_color.rgb * (1.45 + flash * 0.65) + vec3(1.0, 0.88, 1.0) * (tearRim * 0.65);
    vec3 c = mix(abyssCol, rimCol, clamp(energy * (1.0 - coreAbyss * 0.85), 0.0, 1.0));
    float alpha = v_color.a * clamp(coreAbyss * 0.92 + energy * 0.95, 0.0, 1.0) * smoothstep(1.0, 0.86, r);
    if (alpha < 0.015) discard;
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 43.5 && shape < 44.5) {
    // 44: TEMPEST-R Forward Twin-Rail Lightning Fork Interceptor (+X forward) — Chrome-Blue Angled Deck + High-Voltage Arc Bridge
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dFuse = max(
      max(sdEdge(p, vec2(0.26, 0.0), vec2(0.04, 0.24)), sdEdge(p, vec2(0.04, 0.24), vec2(-0.64, 0.22))),
      sdEdge(p, vec2(-0.64, 0.22), vec2(-0.92, 0.0))
    );
    float dProng = max(
      max(sdEdge(p, vec2(0.98, 0.22), vec2(0.72, 0.40)), sdEdge(p, vec2(0.72, 0.40), vec2(-0.42, 0.42))),
      max(
        sdEdge(p, vec2(-0.42, 0.42), vec2(-0.54, 0.22)),
        max(sdEdge(p, vec2(-0.54, 0.22), vec2(0.82, 0.18)), sdEdge(p, vec2(0.82, 0.18), vec2(0.98, 0.22)))
      )
    );
    float dWing = max(
      max(sdEdge(p, vec2(0.34, 0.36), vec2(-0.14, 0.92)), sdEdge(p, vec2(-0.14, 0.92), vec2(-0.56, 0.88))),
      max(
        sdEdge(p, vec2(-0.56, 0.88), vec2(-0.76, 0.56)),
        max(sdEdge(p, vec2(-0.76, 0.56), vec2(-0.42, 0.34)), sdEdge(p, vec2(-0.42, 0.34), vec2(0.34, 0.36)))
      )
    );
    float dTailFin = max(
      max(sdEdge(p, vec2(-0.50, 0.16), vec2(-0.74, 0.42)), sdEdge(p, vec2(-0.74, 0.42), vec2(-0.94, 0.34))),
      max(sdEdge(p, vec2(-0.94, 0.34), vec2(-0.82, 0.12)), sdEdge(p, vec2(-0.82, 0.12), vec2(-0.50, 0.16)))
    );

    float dShip = min(min(dFuse, dProng), min(dWing, dTailFin));

    // High-frequency blue-violet plasma arc bridge crackling across the open twin-fork gap in trim pass!
    if (dShip > 0.0) {
      if (param >= 0.5 && p.x > 0.20 && p.x < 0.88 && p.y < 0.21) {
        float jag1 = 0.055 * sin(v_uv.y * 30.0 + u_time * 52.0) + 0.025 * cos(v_uv.y * 62.0 - u_time * 74.0);
        float jag2 = 0.048 * cos(v_uv.y * 34.0 - u_time * 48.0) + 0.022 * sin(v_uv.y * 58.0 + u_time * 68.0);
        float arcA = smoothstep(0.068, 0.012, abs(v_uv.x - (0.44 + jag1)));
        float arcB = smoothstep(0.062, 0.010, abs(v_uv.x - (0.72 + jag2)));
        float arcIntensity = max(arcA, arcB) * smoothstep(0.21, 0.14, p.y);
        if (arcIntensity < 0.03) discard;
        vec3 arcCol = mix(vec3(0.46, 0.38, 1.0), vec3(0.42, 0.94, 1.0), arcB);
        vec3 cArc = arcCol * 1.32 + vec3(0.86, 0.96, 1.0) * (arcIntensity * 0.85);
        fragColor = vec4(cArc, v_color.a * clamp(arcIntensity * 1.1, 0.0, 1.0));
        return;
      }
      discard;
    }

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.036, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.072, 0.145, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.28, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.12, 0.14, v_uv.y);
    float fwdGrad = clamp((p.x + 0.86) * 0.54, 0.0, 1.0);
    float bevelAO = smoothstep(0.035, 0.17, edgeDist);

    if (param < 0.5) {
      // Chrome-Blue Slanted Metallic Armor Deck (#0e1f3a -> #255282) + inner-fork electric plasma bounce light
      vec3 shadowSteel = vec3(0.068, 0.128, 0.238);
      vec3 litChromeBlue = vec3(0.168, 0.345, 0.535);
      vec3 c = mix(shadowSteel, litChromeBlue, sideLit * 0.62 + fwdGrad * 0.38);
      float wingFold = smoothstep(0.038, 0.01, abs(p.y - 0.38)) * smoothstep(-0.55, 0.35, p.x);
      float innerForkGlow = smoothstep(0.28, 0.18, p.y) * smoothstep(0.18, 0.88, p.x);
      float deckSlash = smoothstep(0.032, 0.008, abs(p.x * 0.6 + p.y - 0.52)) * smoothstep(0.36, 0.82, p.y);
      c = c * (0.76 + 0.34 * bevelAO)
        + vec3(0.34, 0.56, 1.0) * (innerForkGlow * 0.68 + wingFold * 0.55)
        + vec3(0.55, 0.88, 1.0) * deckSlash * 0.45;
      c = mix(c, vec3(1.0), flash * 0.84);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Razor Electric Sky-Blue (#38bdf8) -> Chrome Silver (#e0f2fe) -> High-Voltage Storm Gold (#fde047) Fork Tip Bevels
    float outerRim = outerAA * (1.0 - smoothstep(0.070, 0.135, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.020, 0.056, edgeDist));
    float railConduit = smoothstep(0.034, 0.008, abs(p.y - 0.29)) * smoothstep(-0.28, 0.88, p.x);
    float mask = clamp(outerRim + railConduit * 0.86, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 stormBlue = vec3(0.22, 0.74, 0.98);
    vec3 arcViolet = vec3(0.62, 0.48, 1.0);
    vec3 stormGold = vec3(0.99, 0.88, 0.28);
    vec3 trimCol = mix(arcViolet, stormBlue, clamp(fwdGrad * 0.7 + sideLit * 0.3, 0.0, 1.0));
    trimCol = mix(trimCol, stormGold, smoothstep(0.66, 0.96, p.x) * 0.85);
    vec3 c = trimCol * 1.26 + vec3(0.45, 0.58, 0.68) * (rimSpec + railConduit * 0.55);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 44.5 && shape < 45.5) {
    // 45: BASTION-M Heavy Octagonal Twin-Wing Fortress (+X forward) — Sacred Gold/Dark Slate Chamfered Armor + 4 Turret Nodes + Emerald Core
    vec2 p = vec2(v_uv.x, abs(v_uv.y));

    float dCitadel = max(
      max(
        sdEdge(p, vec2(0.68, 0.0), vec2(0.68, 0.28)),
        sdEdge(p, vec2(0.68, 0.28), vec2(0.38, 0.62))
      ),
      max(
        sdEdge(p, vec2(0.38, 0.62), vec2(-0.44, 0.62)),
        max(
          sdEdge(p, vec2(-0.44, 0.62), vec2(-0.78, 0.34)),
          sdEdge(p, vec2(-0.78, 0.34), vec2(-0.78, 0.0))
        )
      )
    );
    float dSponson = max(
      max(sdEdge(p, vec2(0.52, 0.56), vec2(0.32, 0.92)), sdEdge(p, vec2(0.32, 0.92), vec2(-0.38, 0.96))),
      max(
        sdEdge(p, vec2(-0.38, 0.96), vec2(-0.64, 0.72)),
        max(sdEdge(p, vec2(-0.64, 0.72), vec2(-0.54, 0.52)), sdEdge(p, vec2(-0.54, 0.52), vec2(0.52, 0.56)))
      )
    );
    // 4 protruding external turret cannon barrels (2 inner at y=+-0.34, 2 outer wing-mounted at y=+-0.74)
    vec2 bIn = abs(p - vec2(0.76, 0.34)) - vec2(0.20, 0.085);
    float dInnerBarrel = max(bIn.x, bIn.y);
    vec2 bOut = abs(p - vec2(0.62, 0.74)) - vec2(0.22, 0.085);
    float dOuterBarrel = max(bOut.x, bOut.y);

    float dShip = min(min(dCitadel, dSponson), min(dInnerBarrel, dOuterBarrel));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.036, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.078, 0.155, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.25, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.16, 0.18, v_uv.y);
    float fwdGrad = clamp((p.x + 0.80) * 0.55, 0.0, 1.0);
    float bevelAO = smoothstep(0.04, 0.20, edgeDist);

    if (param < 0.5) {
      // Heavy Dark Slate-Graphite Bunker Armor (#181c24 -> #384050) + raised sponson armor plates + emerald shield reactor recess
      vec3 darkSlate = vec3(0.102, 0.118, 0.152);
      vec3 litGraphite = vec3(0.245, 0.275, 0.335);
      vec3 c = mix(darkSlate, litGraphite, sideLit * 0.55 + fwdGrad * 0.45);
      float isSponson = smoothstep(0.55, 0.62, p.y);
      c = mix(c, c * 1.18 + vec3(0.045, 0.035, 0.015), isSponson);
      // Chamfered bunker armor plate seams
      float plateH = smoothstep(0.034, 0.008, abs(p.y - 0.58)) * smoothstep(-0.56, 0.44, p.x);
      float plateV = smoothstep(0.032, 0.008, abs(p.x - 0.16)) * smoothstep(0.84, 0.26, p.y);
      // Central emerald shield core socket glow
      float coreDist = length(v_uv - vec2(-0.04, 0.0));
      float emeraldWell = smoothstep(0.36, 0.18, coreDist);
      c = c * (0.76 + 0.34 * bevelAO)
        + vec3(0.45, 0.34, 0.12) * (plateH * 0.55 + plateV * 0.42)
        + vec3(0.08, 0.72, 0.48) * emeraldWell * 0.85;
      c = mix(c, vec3(1.0), flash * 0.82);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Thick Chamfered Sacred Gold (#fbbf24 -> #fef08a) Fortress Armor Bevels + Emerald Shield Conduits
    float outerRim = outerAA * (1.0 - smoothstep(0.082, 0.148, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.022, 0.062, edgeDist));
    float armorRib = smoothstep(0.038, 0.010, abs(p.y - 0.58)) * smoothstep(-0.52, 0.46, p.x);
    float coreDist = length(v_uv - vec2(-0.04, 0.0));
    float shieldRim = smoothstep(0.32, 0.28, coreDist) * smoothstep(0.20, 0.24, coreDist);
    float mask = clamp(outerRim + armorRib * 0.88 + shieldRim * 0.96, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 deepGold = vec3(0.92, 0.62, 0.14);
    vec3 sacredGold = vec3(1.0, 0.86, 0.38);
    vec3 emeraldGlow = vec3(0.20, 0.94, 0.64);
    vec3 trimCol = mix(deepGold, sacredGold, clamp(fwdGrad * 0.52 + sideLit * 0.48, 0.0, 1.0));
    trimCol = mix(trimCol, emeraldGlow, shieldRim * 0.92);
    vec3 c = trimCol * 1.24 + vec3(0.46, 0.42, 0.22) * (rimSpec + armorRib * 0.45);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 45.5 && shape < 46.5) {
    // 46: MIRAGE-N Symmetrical Butterfly Twin-Mirror Refractor (+X forward) — Dichroic Violet-Cyan Thin-Film Prism + Floating Light Rhombi
    vec2 p = vec2(v_uv.x, abs(v_uv.y));
    float floatY = 0.032 * sin(u_time * 4.2);
    float floatX = 0.022 * cos(u_time * 4.2);

    float dBody = max(
      max(sdEdge(p, vec2(0.94, 0.0), vec2(0.18, 0.22)), sdEdge(p, vec2(0.18, 0.22), vec2(-0.34, 0.22))),
      sdEdge(p, vec2(-0.34, 0.22), vec2(-0.82, 0.0))
    );
    float dForeWing = max(
      max(sdEdge(p, vec2(0.56, 0.48), vec2(0.34, 0.90)), sdEdge(p, vec2(0.34, 0.90), vec2(-0.18, 0.80))),
      max(
        sdEdge(p, vec2(-0.18, 0.80), vec2(-0.26, 0.26)),
        max(sdEdge(p, vec2(-0.26, 0.26), vec2(0.22, 0.24)), sdEdge(p, vec2(0.22, 0.24), vec2(0.56, 0.48)))
      )
    );
    float dHindWing = max(
      max(sdEdge(p, vec2(-0.18, 0.24), vec2(-0.34, 0.68)), sdEdge(p, vec2(-0.34, 0.68), vec2(-0.86, 0.58))),
      max(sdEdge(p, vec2(-0.86, 0.58), vec2(-0.70, 0.24)), sdEdge(p, vec2(-0.70, 0.24), vec2(-0.18, 0.24)))
    );
    vec2 cRhomb = vec2(0.74 + floatX, 0.72 + floatY);
    vec2 dR = abs(p - cRhomb);
    float dFloatRhomb = dR.x * 0.78 + dR.y * 1.15 - 0.17;

    float dShip = min(min(dBody, dFloatRhomb), min(dForeWing, dHindWing));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.034, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.070, 0.145, edgeDist));
      float fill = outerAA * 0.15;
      fragColor = vec4(v_color.rgb * 1.32, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.08, 0.10, v_uv.y);
    float fwdGrad = clamp((p.x + 0.84) * 0.54, 0.0, 1.0);
    float bevelAO = smoothstep(0.032, 0.15, edgeDist);

    if (param < 0.5) {
      // Iridescent Thin-Film Amethyst-Cyan Dichroic Mirror Facets (#170d2c -> #351b5e + live spectral interference!)
      vec3 deepViolet = vec3(0.095, 0.056, 0.205);
      vec3 litOrchid = vec3(0.245, 0.128, 0.395);
      vec3 c = mix(deepViolet, litOrchid, sideLit * 0.58 + fwdGrad * 0.42);
      float filmPhase = p.x * 0.48 + p.y * 0.72 + sideLit * 0.22 - u_time * 0.35;
      vec3 film = mix(vec3(0.91, 0.47, 0.98), vec3(0.22, 0.91, 1.0), 0.5 + 0.5 * sin(filmPhase * 6.283));
      vec3 prism = spectralPrism(filmPhase);
      float mirrorFacet = smoothstep(0.032, 0.008, abs((p.x - 0.12) * 0.75 - (p.y - 0.52) * 0.65)) * step(dForeWing, 0.0);
      c = (c + mix(film, prism, 0.35) * (0.28 + 0.22 * bevelAO)) * (0.76 + 0.34 * bevelAO)
        + vec3(0.62, 0.92, 1.0) * mirrorFacet * 0.72;
      c = mix(c, vec3(1.0), flash * 0.85);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Holographic Orchid-Magenta (#e879f9) <-> Electric Prism-Cyan (#38e8ff) Mirror Bevels + Crisp Prism Facet Lines
    float outerRim = outerAA * (1.0 - smoothstep(0.068, 0.132, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.018, 0.054, edgeDist));
    float innerPrismCut = smoothstep(0.028, 0.008, abs(edgeDist - 0.145)) * 0.78;
    float mask = clamp(outerRim + innerPrismCut, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 miragePink = vec3(0.91, 0.48, 0.98);
    vec3 mirageCyan = vec3(0.22, 0.91, 1.0);
    float mixT = clamp(fwdGrad * 0.55 + sideLit * 0.45 + 0.15 * sin(u_time * 3.0 + p.y * 4.0), 0.0, 1.0);
    vec3 trimCol = mix(miragePink, mirageCyan, mixT);
    vec3 c = trimCol * 1.28 + vec3(0.52, 0.58, 0.66) * (rimSpec + innerPrismCut * 0.6);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 46.5 && shape < 47.5) {
    // 47: NOVA-X Endgame Singularity Eclipse Flagship (+X forward) — Encircling Eclipse Ring + Obsidian Accretion Hub + Rotating Event Horizon
    vec2 p = vec2(v_uv.x, abs(v_uv.y));
    float r = length(v_uv);
    float ang = atan(v_uv.y, v_uv.x);

    // Encircling eclipse gravitational outer ring with subtle dorsal/ventral aperture notches
    float dRing = abs(r - 0.79) - 0.095;
    float dProw = max(
      sdEdge(p, vec2(0.98, 0.0), vec2(0.72, 0.28)),
      max(sdEdge(p, vec2(0.72, 0.28), vec2(0.58, 0.18)), sdEdge(p, vec2(0.58, 0.18), vec2(0.62, 0.0)))
    );
    float dRearCrown = max(
      max(sdEdge(p, vec2(-0.34, 0.76), vec2(-0.72, 0.94)), sdEdge(p, vec2(-0.72, 0.94), vec2(-0.96, 0.62))),
      max(sdEdge(p, vec2(-0.96, 0.62), vec2(-0.76, 0.44)), sdEdge(p, vec2(-0.76, 0.44), vec2(-0.34, 0.76)))
    );
    float dHub = r - 0.42;

    float dShip = min(min(dRing, dHub), min(dProw, dRearCrown));
    if (dShip > 0.0) discard;

    float edgeDist = -dShip;
    float outerAA = smoothstep(0.0, 0.034, edgeDist);

    if (param < -0.5) {
      float outline = outerAA * (1.0 - smoothstep(0.068, 0.14, edgeDist));
      float fill = outerAA * 0.14;
      fragColor = vec4(v_color.rgb * 1.32, v_color.a * clamp(outline + fill, 0.0, 1.0));
      return;
    }

    float sideLit = smoothstep(-0.10, 0.12, v_uv.y);
    float fwdGrad = clamp((p.x + 0.92) * 0.52, 0.0, 1.0);
    float bevelAO = smoothstep(0.032, 0.15, edgeDist);
    bool inHub = dHub <= 0.0;

    if (param < 0.5) {
      if (inHub) {
        // Obsidian-Black Singularity Core + Blazing Rotating Gold/Magenta Event Horizon Accretion Swirl!
        float swirl = ang + r * 6.5 - u_time * 5.2;
        float armA = pow(max(0.0001, 0.5 + 0.5 * sin(swirl * 3.0)), 2.0);
        float armB = pow(max(0.0001, 0.5 + 0.5 * cos(swirl * 3.0 + 1.2)), 2.2);
        float pit = smoothstep(0.24, 0.17, r);
        float pD = (r - 0.245) / 0.042;
        float photonRing = exp(-(pD * pD));
        vec3 accCol = vec3(1.0, 0.72, 0.18) * (armA * 1.15) + vec3(1.0, 0.22, 0.58) * (armB * 1.08);
        vec3 hubCol = mix(vec3(0.04, 0.015, 0.09), accCol, smoothstep(0.42, 0.25, r));
        hubCol += vec3(1.0, 0.88, 0.44) * photonRing * 1.35;
        hubCol = mix(hubCol, vec3(0.012, 0.004, 0.025), pit);
        hubCol = mix(hubCol, vec3(1.0), flash * 0.84);
        fragColor = vec4(hubCol, v_color.a * outerAA);
        return;
      }
      // Deep Obsidian-Violet Eclipse Outer Ring Armor (#090514 -> #23123d) + gravitational azimuth etchings
      vec3 obsidian = vec3(0.042, 0.024, 0.088);
      vec3 royalViolet = vec3(0.185, 0.095, 0.315);
      vec3 c = mix(obsidian, royalViolet, sideLit * 0.56 + fwdGrad * 0.44);
      float ringGroove = smoothstep(0.028, 0.008, abs(r - 0.79));
      float innerLensing = smoothstep(0.75, 0.695, r);
      c = c * (0.76 + 0.34 * bevelAO)
        + vec3(0.78, 0.32, 0.96) * ringGroove * 0.58
        + vec3(1.0, 0.62, 0.22) * innerLensing * 0.72;
      c = mix(c, vec3(1.0), flash * 0.84);
      fragColor = vec4(c, v_color.a * outerAA);
      return;
    }

    // Eclipse Gold (#ffd166) <-> Supernova Magenta (#ff4d94) <-> Imperial Violet (#a855f7) Razor Bevel Trim
    float outerRim = outerAA * (1.0 - smoothstep(0.064, 0.126, edgeDist));
    float rimSpec = outerAA * (1.0 - smoothstep(0.018, 0.052, edgeDist));
    float ptD = (r - 0.245) / 0.036;
    float photonTrim = inHub ? exp(-(ptD * ptD)) : 0.0;
    float mask = clamp(outerRim + photonTrim * 0.95, 0.0, 1.0);
    if (mask < 0.02) discard;

    vec3 novaViolet = vec3(0.66, 0.34, 0.98);
    vec3 novaMagenta = vec3(1.0, 0.32, 0.60);
    vec3 eclipseGold = vec3(1.0, 0.84, 0.36);
    vec3 trimCol = mix(novaViolet, novaMagenta, clamp(fwdGrad * 0.65 + sideLit * 0.35, 0.0, 1.0));
    trimCol = mix(trimCol, eclipseGold, clamp(photonTrim * 0.92 + smoothstep(0.64, 0.96, p.x) * 0.85, 0.0, 1.0));
    vec3 c = trimCol * 1.28 + vec3(0.56, 0.42, 0.48) * (rimSpec + photonTrim * 0.6);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape > 47.5 && shape < 48.5) {
    // 48: SHAPE_MEDKIT_CROSS — L1 Refined Repair Medkit (Crisp 17px Solid Emerald Medallion + Pure-White '+' + Restrained 0.62 Outer Ring)
    float r = length(v_uv);
    if (r > 1.0) discard;
    vec2 a = abs(v_uv);
    float ang = atan(v_uv.y, v_uv.x);
    float pulse = 0.90 + 0.10 * sin(u_time * 6.5 + param * 6.283);

    // Restrained rotating emerald outer ring (r in 0.85..0.99, capped at soft 0.62 alpha)
    float outerBand = smoothstep(0.85, 0.90, r) * smoothstep(1.0, 0.95, r);
    float rotArc = smoothstep(-0.18, 0.22, cos((ang - u_time * 2.0) * 4.0));
    float ringMask = outerBand * (0.45 + 0.55 * rotArc);

    // Solid deep-emerald circular medallion (r <= 0.77)
    float diskAA = smoothstep(0.78, 0.71, r);
    float diskBorder = smoothstep(0.62, 0.70, r) * diskAA;

    // Sharp upright medical cross '+'
    float crossV = smoothstep(0.19, 0.13, a.x) * smoothstep(0.51, 0.44, a.y);
    float crossH = smoothstep(0.19, 0.13, a.y) * smoothstep(0.51, 0.44, a.x);
    float crossMask = max(crossV, crossH) * diskAA;
    float crossInner = max(
      smoothstep(0.12, 0.05, a.x) * smoothstep(0.44, 0.36, a.y),
      smoothstep(0.12, 0.05, a.y) * smoothstep(0.44, 0.36, a.x)
    ) * diskAA;

    float totalAlpha = v_color.a * clamp(max(diskAA, ringMask * 0.62), 0.0, 1.0);
    if (totalAlpha < 0.015) discard;

    vec3 deepEmerald = vec3(0.025, 0.26, 0.15);
    vec3 brightEmerald = vec3(0.16, 0.88, 0.56) * pulse;
    vec3 pureCross = mix(vec3(0.84, 1.0, 0.92), vec3(1.0, 1.0, 1.0), crossInner);

    vec3 diskCol = mix(deepEmerald, brightEmerald, diskBorder * 0.88);
    diskCol = mix(diskCol, pureCross * 1.06, crossMask);
    vec3 c = mix(brightEmerald * 0.96, diskCol, diskAA);
    fragColor = vec4(c, totalAlpha);
    return;
  }

  if (shape > 48.5 && shape < 49.5) {
    // 49: SHAPE_XP_GEM — L1 Soft Ground Collectible Pearl (Receded to visual floor, ZERO enemy/bullet confusion!)
    // param < 0.5: standard stardust orb (7.5px, 0.46a); param >= 0.5: high-value warm-gold starlight orb (11.5px, 0.68a)
    float r = length(v_uv);
    if (r > 1.0) discard;
    vec2 a = abs(v_uv);
    float softHalo = pow(max(0.0001, 1.0 - r), 2.05);
    float pearlBody = smoothstep(0.66, 0.24, r);
    float pearlCore = smoothstep(0.36, 0.06, r);

    if (param >= 0.5) {
      // High-value rich stardust: gentle warm-gold 4-point starlight rays + glowing golden pearl core
      float starCross = max(
        smoothstep(0.16, 0.02, a.y) * pow(max(0.0001, 1.0 - a.x), 1.6),
        smoothstep(0.16, 0.02, a.x) * pow(max(0.0001, 1.0 - a.y), 1.6)
      ) * 0.72;
      float alpha = v_color.a * clamp(softHalo * 0.52 + pearlBody * 0.88 + starCross * 0.65, 0.0, 1.0);
      if (alpha < 0.015) discard;
      vec3 warmGold = vec3(0.96, 0.78, 0.24);
      vec3 softCore = vec3(1.0, 0.94, 0.72);
      vec3 c = warmGold * (softHalo * 0.82 + pearlBody * 0.96 + starCross * 0.88) + softCore * (pearlCore * 0.74);
      fragColor = vec4(c, alpha);
      return;
    }

    float alpha = v_color.a * clamp(softHalo * 0.48 + pearlBody * 0.84, 0.0, 1.0);
    if (alpha < 0.015) discard;
    vec3 c = v_color.rgb * (softHalo * 0.76 + pearlBody * 0.92) + tintedCore(v_color.rgb, 0.42) * (pearlCore * 0.68);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 49.5 && shape < 50.5) {
    // 50: SHAPE_RIFT_HAZARD_RING — Hostile Void Rift 16-Tooth Crimson-Violet Serrated Danger Ring
    float r = length(v_uv);
    if (r > 1.0 || r < 0.68) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float toothWave = abs(fract((ang + 3.14159265) / 0.39269908) * 2.0 - 1.0); // 16 sharp outward saw teeth
    float outerR = 0.84 + 0.15 * toothWave;
    float innerR = 0.74 + 0.03 * toothWave;
    float mask = smoothstep(outerR, outerR - 0.035, r) * smoothstep(innerR - 0.03, innerR + 0.02, r);
    if (mask < 0.015) discard;
    float tipHot = smoothstep(0.65, 0.98, toothWave) * smoothstep(0.84, 0.95, r);
    float warnPulse = 0.82 + 0.18 * sin(u_time * 11.0 + ang * 4.0);
    vec3 darkViolet = vec3(0.42, 0.05, 0.48);
    vec3 hazardCrimson = vec3(1.0, 0.14, 0.34);
    vec3 c = mix(darkViolet, hazardCrimson, smoothstep(0.75, 0.92, r)) * (1.28 * warnPulse)
           + vec3(1.0, 0.62, 0.78) * (tipHot * 0.72 + flash * 0.5);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }
${VFX_EXTRA_SDF_GLSL}
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Failed to create WebGL program');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

export class WebGL2Renderer implements IRenderer {
  readonly backend = 'webgl2' as const;

  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly post: PostProcessPipeline;

  private readonly bgProgram: WebGLProgram;
  private readonly bgVao: WebGLVertexArrayObject;
  private readonly bgLoc: {
    camPos: WebGLUniformLocation | null;
    viewHalf: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    arenaRadius: WebGLUniformLocation | null;
    overdrive: WebGLUniformLocation | null;
    styleMode: WebGLUniformLocation | null;
    chainEnergy: WebGLUniformLocation | null;
    vfxIntensity: WebGLUniformLocation | null;
    lightWaveStrength: WebGLUniformLocation | null;
    vfxBrightness: WebGLUniformLocation | null;
    vfxOpacity: WebGLUniformLocation | null;
    threatClarity: WebGLUniformLocation | null;
    playerPos: WebGLUniformLocation | null;
    playerVel: WebGLUniformLocation | null;
    beatPhase: WebGLUniformLocation | null;
    bgInner: WebGLUniformLocation | null;
    bgOuter: WebGLUniformLocation | null;
    gridColor: WebGLUniformLocation | null;
    boundaryColor: WebGLUniformLocation | null;
    overdriveColor: WebGLUniformLocation | null;
    waveColA: WebGLUniformLocation | null;
    waveColB: WebGLUniformLocation | null;
    waveColC: WebGLUniformLocation | null;
    chapterTint: WebGLUniformLocation | null;
    chapterAdd: WebGLUniformLocation | null;
    impulseCount: WebGLUniformLocation | null;
    impulses: WebGLUniformLocation | null;
    impulseColors: WebGLUniformLocation | null;
    worldRippleCount: WebGLUniformLocation | null;
    worldRipplesA: WebGLUniformLocation | null;
    worldRipplesB: WebGLUniformLocation | null;
  };

  private readonly instProgram: WebGLProgram;
  private readonly instVao: WebGLVertexArrayObject;
  private readonly quadVbo: WebGLBuffer;
  private readonly instVbo: WebGLBuffer;
  private readonly instLoc: {
    camPos: WebGLUniformLocation | null;
    invViewHalf: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
  };

  // Single pre-allocated typed arrays (zero per-frame allocations)
  private readonly instanceData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INSTANCE);
  private readonly impulseData = new Float32Array(MAX_GRID_IMPULSES * 4);
  private readonly impulseColorData = new Float32Array(MAX_GRID_IMPULSES * 4);
  private readonly bgWorldRipplesA = new Float32Array(MAX_BG_WORLD_RIPPLES * 4);
  private readonly bgWorldRipplesB = new Float32Array(MAX_BG_WORLD_RIPPLES * 4);
  private readonly enemyMainRgb = new Float32Array(18 * 3);
  private readonly enemyAccentRgb = new Float32Array(18 * 3);
  private readonly curChapterTint = new Float32Array([1.0, 1.0, 1.0]);
  private readonly curChapterAdd = new Float32Array([0.0, 0.0, 0.0]);
  private cachedPaletteThemeId = '';

  private settings: VisualSettingsWithDamageToggle = { ...DEFAULT_VISUAL_SETTINGS };
  private damageOverlay: DamageOverlayRenderer | null = null;
  private ownsDamageOverlay = false;
  private activeAlphaScale = 1.0;
  private activeRgbScale = 1.0;
  private instanceCount = 0;
  private currentTime = 0;
  private readonly pushInstBound = this.pushInstance.bind(this);

  private cssWidth = 1280;
  private cssHeight = 720;
  private dpr = 1;
  private pxWidth = 1280;
  private pxHeight = 720;
  private lastSimTime = 0;
  private hasPrevFrame = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    if (!gl) {
      throw new Error('WebGL2 context not available');
    }
    this.gl = gl;

    this.bgProgram = linkProgram(gl, BG_VERT, BG_FRAG);
    const bgVao = gl.createVertexArray();
    if (!bgVao) throw new Error('Failed to create background VAO');
    this.bgVao = bgVao;

    this.bgLoc = {
      camPos: gl.getUniformLocation(this.bgProgram, 'u_camPos'),
      viewHalf: gl.getUniformLocation(this.bgProgram, 'u_viewHalf'),
      time: gl.getUniformLocation(this.bgProgram, 'u_time'),
      arenaRadius: gl.getUniformLocation(this.bgProgram, 'u_arenaRadius'),
      overdrive: gl.getUniformLocation(this.bgProgram, 'u_overdrive'),
      styleMode: gl.getUniformLocation(this.bgProgram, 'u_styleMode'),
      chainEnergy: gl.getUniformLocation(this.bgProgram, 'u_chainEnergy'),
      vfxIntensity: gl.getUniformLocation(this.bgProgram, 'u_vfxIntensity'),
      lightWaveStrength: gl.getUniformLocation(this.bgProgram, 'u_lightWaveStrength'),
      vfxBrightness: gl.getUniformLocation(this.bgProgram, 'u_vfxBrightness'),
      vfxOpacity: gl.getUniformLocation(this.bgProgram, 'u_vfxOpacity'),
      threatClarity: gl.getUniformLocation(this.bgProgram, 'u_threatClarity'),
      playerPos: gl.getUniformLocation(this.bgProgram, 'u_playerPos'),
      playerVel: gl.getUniformLocation(this.bgProgram, 'u_playerVel'),
      beatPhase: gl.getUniformLocation(this.bgProgram, 'u_beatPhase'),
      bgInner: gl.getUniformLocation(this.bgProgram, 'u_bgInner'),
      bgOuter: gl.getUniformLocation(this.bgProgram, 'u_bgOuter'),
      gridColor: gl.getUniformLocation(this.bgProgram, 'u_gridColor'),
      boundaryColor: gl.getUniformLocation(this.bgProgram, 'u_boundaryColor'),
      overdriveColor: gl.getUniformLocation(this.bgProgram, 'u_overdriveColor'),
      waveColA: gl.getUniformLocation(this.bgProgram, 'u_waveColA'),
      waveColB: gl.getUniformLocation(this.bgProgram, 'u_waveColB'),
      waveColC: gl.getUniformLocation(this.bgProgram, 'u_waveColC'),
      chapterTint: gl.getUniformLocation(this.bgProgram, 'u_chapterTint'),
      chapterAdd: gl.getUniformLocation(this.bgProgram, 'u_chapterAdd'),
      impulseCount: gl.getUniformLocation(this.bgProgram, 'u_impulseCount'),
      impulses: gl.getUniformLocation(this.bgProgram, 'u_impulses[0]'),
      impulseColors: gl.getUniformLocation(this.bgProgram, 'u_impulseColors[0]'),
      worldRippleCount: gl.getUniformLocation(this.bgProgram, 'u_worldRippleCount'),
      worldRipplesA: gl.getUniformLocation(this.bgProgram, 'u_worldRipplesA[0]'),
      worldRipplesB: gl.getUniformLocation(this.bgProgram, 'u_worldRipplesB[0]'),
    };

    this.instProgram = linkProgram(gl, INST_VERT, INST_FRAG);
    this.instLoc = {
      camPos: gl.getUniformLocation(this.instProgram, 'u_camPos'),
      invViewHalf: gl.getUniformLocation(this.instProgram, 'u_invViewHalf'),
      time: gl.getUniformLocation(this.instProgram, 'u_time'),
    };

    const instVao = gl.createVertexArray();
    const quadVbo = gl.createBuffer();
    const instVbo = gl.createBuffer();
    if (!instVao || !quadVbo || !instVbo) {
      throw new Error('Failed to create instancing WebGL buffers');
    }
    this.instVao = instVao;
    this.quadVbo = quadVbo;
    this.instVbo = instVbo;

    gl.bindVertexArray(instVao);

    // Unit quad triangle strip
    const quadVerts = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Dynamic instance buffer
    const strideBytes = FLOATS_PER_INSTANCE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.STREAM_DRAW);

    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, strideBytes, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, strideBytes, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, strideBytes, 32);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);

    this.post = new PostProcessPipeline(gl);

    // Automatically attach lightweight transparent foreground overlay for damage numbers & edge pointers
    const autoOverlay = new DamageOverlayRenderer(canvas);
    if (autoOverlay.isAvailable) {
      this.damageOverlay = autoOverlay;
      this.ownsDamageOverlay = true;
    }
  }

  getDamageOverlay(): DamageOverlayRenderer | null {
    return this.damageOverlay;
  }

  setDamageOverlay(overlay: DamageOverlayRenderer | null): void {
    if (this.ownsDamageOverlay && this.damageOverlay && this.damageOverlay !== overlay) {
      this.damageOverlay.dispose();
    }
    this.damageOverlay = overlay;
    this.ownsDamageOverlay = false;
    if (overlay) {
      overlay.resize(this.cssWidth, this.cssHeight, this.dpr);
      overlay.setShowDamageNumbers(this.settings.showDamageNumbers ?? true);
    }
  }

  setShowDamageNumbers(enabled: boolean): void {
    this.settings.showDamageNumbers = enabled;
    this.damageOverlay?.setShowDamageNumbers(enabled);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    this.dpr = Math.max(1, dpr);
    const pxW = Math.max(1, Math.round(this.cssWidth * this.dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * this.dpr));
    this.pxWidth = pxW;
    this.pxHeight = pxH;
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.gl.viewport(0, 0, pxW, pxH);
    this.post.resize(pxW, pxH);
    this.damageOverlay?.resize(this.cssWidth, this.cssHeight, this.dpr);
  }

  /**
   * Trigger a world-space shockwave space-refraction ripple ring.
   */
  triggerDistortion(worldX: number, worldY: number, radius: number, strength = 0.044): void {
    this.post.triggerShockwaveDistortion(worldX, worldY, radius, strength);
  }

  /**
   * Trigger a next-gen expanding Space-Time Ripple Wave in the 10-slot ring buffer.
   */
  triggerSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength = 0.9,
    hue = 0.55,
  ): void {
    this.post.triggerSpaceRipple(worldX, worldY, maxRadius, strength, hue);
  }

  /**
   * Trigger a radial RGB chromatic aberration burst (typical range 0.004..0.014).
   */
  triggerChroma(amount: number): void {
    this.post.triggerChromaBurst(amount);
  }

  setVisualIntensity(level: VisualIntensity): void {
    const preset =
      level === 'surge'
        ? VISUAL_PRESETS.spectacle.settings
        : level === 'radiant'
          ? VISUAL_PRESETS.balanced.settings
          : VISUAL_PRESETS.clarity.settings;
    const prevDmg = this.settings.showDamageNumbers;
    this.settings = { ...preset, showDamageNumbers: prevDmg };
    this.post.setVisualIntensity(level);
  }

  setVisualSettings(settings: VisualSettings): void {
    const ext = settings as VisualSettingsWithDamageToggle;
    const showDmg =
      typeof ext.showDamageNumbers === 'boolean'
        ? ext.showDamageNumbers
        : this.settings.showDamageNumbers ?? true;
    this.settings = { ...sanitizeVisualSettings(settings), showDamageNumbers: showDmg };
    this.post.setVisualSettings(this.settings);
    this.damageOverlay?.setShowDamageNumbers(showDmg);
  }

  /**
   * Read-only diagnostic snapshot of HDR bloom & post-process state.
   */
  getPostProcessState(): PostProcessState {
    return this.post.getState();
  }

  private pushInstance(
    x: number,
    y: number,
    sx: number,
    sy: number,
    angle: number,
    shape: number,
    param: number,
    flash: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ): void {
    if (this.instanceCount >= MAX_INSTANCES) return;
    let o = this.instanceCount * FLOATS_PER_INSTANCE;
    const d = this.instanceData;
    d[o++] = x;
    d[o++] = y;
    d[o++] = sx;
    d[o++] = sy;
    d[o++] = angle;
    d[o++] = shape;
    d[o++] = param;
    d[o++] = flash;
    d[o++] = r * this.activeRgbScale;
    d[o++] = g * this.activeRgbScale;
    d[o++] = b * this.activeRgbScale;
    d[o] = a * this.activeAlphaScale;
    this.instanceCount++;
  }

  private flushInstances(camX: number, camY: number, invHalfW: number, invHalfH: number, additive: boolean): void {
    const count = this.instanceCount;
    if (count === 0) return;

    const gl = this.gl;
    if (additive) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    } else {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    gl.useProgram(this.instProgram);
    gl.uniform2f(this.instLoc.camPos, camX, camY);
    gl.uniform2f(this.instLoc.invViewHalf, invHalfW, invHalfH);
    gl.uniform1f(this.instLoc.time, this.currentTime);

    gl.bindVertexArray(this.instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData, 0, count * FLOATS_PER_INSTANCE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

    this.instanceCount = 0;
  }

  render(sim: GameSimulation, theme: ThemePalette, input: InputState, extras?: RenderExtras): void {
    const gl = this.gl;
    const zoom = computeEffectiveCameraZoom(this.cssWidth, this.cssHeight, this.settings.cameraZoom);
    const halfW = (this.cssWidth * 0.5) / zoom;
    const halfH = (this.cssHeight * 0.5) / zoom;
    sim.viewHalfW = halfW;
    sim.viewHalfH = halfH;

    // Ensure post-processing targets are allocated even if render is called before resize
    if (!this.post.isEnabled && this.pxWidth > 1 && this.pxHeight > 1) {
      this.post.resize(this.pxWidth, this.pxHeight);
    }

    const camX = sim.camX + sim.shakeOffsetX;
    const camY = sim.camY + sim.shakeOffsetY;
    const invHalfW = 1 / halfW;
    const invHalfH = 1 / halfH;
    this.currentTime = sim.simTime;

    if (this.cachedPaletteThemeId !== theme.id) {
      buildHarmonizedEnemyPalette(theme, this.enemyMainRgb, this.enemyAccentRgb);
      this.cachedPaletteThemeId = theme.id;
    }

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
    const musicBeatPhase = extras?.musicBeatPhase ?? simExt.musicBeatPhase ?? ((sim.simTime * 2.0) % 1.0);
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

    let dt = 0;
    if (!this.hasPrevFrame || sim.simTime < this.lastSimTime - 0.1) {
      this.post.clearTrails();
      this.hasPrevFrame = true;
      dt = 1 / 60;
    } else {
      dt = Math.max(0, Math.min(0.05, sim.simTime - this.lastSimTime));
    }
    this.lastSimTime = sim.simTime;
    this.activeAlphaScale = 1.0;
    this.activeRgbScale = 1.0;

    // Begin Scene HDR FBO (Pass 1 Background + Pass 2 Entities)
    this.post.beginScene();

    // Gather up to 16 live world-space Space-Time Lattice impulses (zero GC!)
    let impCount = 0;
    const impBuf = this.impulseData;
    const impCol = this.impulseColorData;

    // 0. Boss Intro Negative Gravity Well & Boss Death Detonation Ripple
    if (bossIntroTimer > 0 && impCount < MAX_GRID_IMPULSES) {
      const introProg = 1 - Math.max(0, Math.min(1, bossIntroTimer / bossIntroMax));
      const bCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : theme.coreOuter;
      const o = impCount * 4;
      impBuf[o] = bossIntroX;
      impBuf[o + 1] = bossIntroY;
      impBuf[o + 2] = 240 + (1 - introProg) * 260;
      impBuf[o + 3] = 0.65 + introProg * 0.95;
      impCol[o] = bCol[0];
      impCol[o + 1] = bCol[1];
      impCol[o + 2] = bCol[2];
      impCol[o + 3] = -1.0;
      impCount++;
    }
    if (bossDeathTimer > 0 && impCount < MAX_GRID_IMPULSES) {
      const cycle = (sim.simTime * 2.4) % 1.0;
      const bCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : theme.coreOuter;
      const o = impCount * 4;
      impBuf[o] = bossDeathX;
      impBuf[o + 1] = bossDeathY;
      impBuf[o + 2] = 70 + cycle * 420;
      impBuf[o + 3] = (1 - cycle) * 1.15;
      impCol[o] = bCol[0];
      impCol[o + 1] = bCol[1];
      impCol[o + 2] = bCol[2];
      impCol[o + 3] = 1.0;
      impCount++;
    }

    // 1. Singularity Black Holes (inward gravity pull!)
    const singPool = sim.vfx.singularities;
    for (let i = 0; i < singPool.count && impCount < MAX_GRID_IMPULSES; i++) {
      const o = impCount * 4;
      const isStellar = singPool.isStellar[i] !== 0;
      impBuf[o] = singPool.x[i];
      impBuf[o + 1] = singPool.y[i];
      impBuf[o + 2] = singPool.radius[i];
      impBuf[o + 3] = 1.0;
      impCol[o] = isStellar ? 1.0 : 0.72;
      impCol[o + 1] = isStellar ? 0.82 : 0.32;
      impCol[o + 2] = isStellar ? 0.36 : 1.0;
      impCol[o + 3] = -1.0;
      impCount++;
    }

    // 2. Frost & Chrono Novas (outward crystalline lattice pulse!)
    const frostPool = sim.vfx.frostNovas;
    for (let i = 0; i < frostPool.count && impCount < MAX_GRID_IMPULSES; i++) {
      const o = impCount * 4;
      const t = frostPool.life[i] / frostPool.maxLife[i];
      impBuf[o] = frostPool.x[i];
      impBuf[o + 1] = frostPool.y[i];
      impBuf[o + 2] = frostPool.radius[i];
      impBuf[o + 3] = t * 0.95;
      impCol[o] = 0.36;
      impCol[o + 1] = 0.94;
      impCol[o + 2] = 1.0;
      impCol[o + 3] = 1.0;
      impCount++;
    }

    const chronoPool = sim.vfx.chronoNovas;
    for (let i = 0; i < chronoPool.count && impCount < MAX_GRID_IMPULSES; i++) {
      const o = impCount * 4;
      const t = chronoPool.life[i] / chronoPool.maxLife[i];
      impBuf[o] = chronoPool.x[i];
      impBuf[o + 1] = chronoPool.y[i];
      impBuf[o + 2] = chronoPool.radius[i];
      impBuf[o + 3] = t * 1.0;
      impCol[o] = 0.54;
      impCol[o + 1] = 0.58;
      impCol[o + 2] = 1.0;
      impCol[o + 3] = 1.0;
      impCount++;
    }

    // 3. Shockwaves (explosions, mortars, crits, dash ripples, fusions, Boss shocks)
    const swBg = sim.shockwaves;
    for (let i = swBg.count - 1; i >= 0 && impCount < MAX_GRID_IMPULSES; i--) {
      if (swBg.maxRadius[i] < 64) continue;
      const o = impCount * 4;
      const t = swBg.life[i] / swBg.maxLife[i];
      impBuf[o] = swBg.x[i];
      impBuf[o + 1] = swBg.y[i];
      impBuf[o + 2] = swBg.radius[i];
      impBuf[o + 3] = t * Math.min(1.1, swBg.maxRadius[i] / 210);
      impCol[o] = swBg.r[i];
      impCol[o + 1] = swBg.g[i];
      impCol[o + 2] = swBg.b[i];
      impCol[o + 3] = 1.0;
      impCount++;
    }

    // 4. Sweeping Orbital Laser impact tips
    const olBg = sim.vfx.orbitalLasers;
    for (let i = 0; i < olBg.count && impCount < MAX_GRID_IMPULSES; i++) {
      const o = impCount * 4;
      const tipX = olBg.originX[i] + Math.cos(olBg.angle[i]) * olBg.length[i] * 0.65;
      const tipY = olBg.originY[i] + Math.sin(olBg.angle[i]) * olBg.length[i] * 0.65;
      impBuf[o] = tipX;
      impBuf[o + 1] = tipY;
      impBuf[o + 2] = 95;
      impBuf[o + 3] = 0.65;
      impCol[o] = olBg.r[i];
      impCol[o + 1] = olBg.g[i];
      impCol[o + 2] = olBg.b[i];
      impCol[o + 3] = 1.0;
      impCount++;
    }

    const chainEnergy = Math.min(1.0, Math.max(0.0, (sim.chainCount - 16) / 184));
    const s = this.settings;
    const vfxGridScale = Math.max(0, s.rippleStrength) * (s.threatClarity ? 0.82 : 1.0);

    // Pass 1: Background, Deep-Field Optical Light Waves & Interactive Space-Time Lattice
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProgram);
    gl.bindVertexArray(this.bgVao);
    gl.uniform2f(this.bgLoc.camPos, camX, camY);
    gl.uniform2f(this.bgLoc.viewHalf, halfW, halfH);
    gl.uniform1f(this.bgLoc.time, sim.simTime);
    gl.uniform1f(this.bgLoc.arenaRadius, ARENA_RADIUS);
    gl.uniform1f(this.bgLoc.overdrive, sim.overdriveActive ? 1.0 : 0.0);
    gl.uniform1f(this.bgLoc.styleMode, theme.styleMode);
    gl.uniform1f(this.bgLoc.chainEnergy, chainEnergy);
    gl.uniform1f(this.bgLoc.vfxIntensity, vfxGridScale);
    gl.uniform1f(this.bgLoc.lightWaveStrength, s.lightWaveStrength);
    gl.uniform1f(this.bgLoc.vfxBrightness, s.vfxBrightness);
    gl.uniform1f(this.bgLoc.vfxOpacity, s.vfxOpacity);
    gl.uniform1f(this.bgLoc.threatClarity, s.threatClarity ? 1.0 : 0.0);
    gl.uniform2f(this.bgLoc.playerPos, sim.player.x, sim.player.y);
    gl.uniform2f(this.bgLoc.playerVel, sim.player.vx, sim.player.vy);
    gl.uniform1f(this.bgLoc.beatPhase, musicBeatPhase);
    gl.uniform4f(this.bgLoc.bgInner, theme.bgInner[0], theme.bgInner[1], theme.bgInner[2], 1.0);
    gl.uniform4f(this.bgLoc.bgOuter, theme.bgOuter[0], theme.bgOuter[1], theme.bgOuter[2], 1.0);
    gl.uniform4f(this.bgLoc.gridColor, theme.gridColor[0], theme.gridColor[1], theme.gridColor[2], theme.gridColor[3]);
    gl.uniform4f(
      this.bgLoc.boundaryColor,
      theme.boundaryColor[0],
      theme.boundaryColor[1],
      theme.boundaryColor[2],
      theme.boundaryColor[3],
    );
    const triad = getThemeOpticalTriad(theme);
    gl.uniform4f(
      this.bgLoc.overdriveColor,
      theme.overdriveAura[0],
      theme.overdriveAura[1],
      theme.overdriveAura[2],
      1.0,
    );
    gl.uniform3f(this.bgLoc.waveColA, triad.a[0], triad.a[1], triad.a[2]);
    gl.uniform3f(this.bgLoc.waveColB, triad.b[0], triad.b[1], triad.b[2]);
    gl.uniform3f(this.bgLoc.waveColC, triad.c[0], triad.c[1], triad.c[2]);
    // Smoothly interpolate 5-Chapter Sector atmospheric tint & nebula drift
    const chShift = SECTOR_CHAPTERS[activeChapterIndex].colorShift;
    const chLerp = Math.min(1.0, dt * 2.6 + (this.hasPrevFrame ? 0 : 1));
    this.curChapterTint[0] += (chShift.bgMul[0] - this.curChapterTint[0]) * chLerp;
    this.curChapterTint[1] += (chShift.bgMul[1] - this.curChapterTint[1]) * chLerp;
    this.curChapterTint[2] += (chShift.bgMul[2] - this.curChapterTint[2]) * chLerp;
    this.curChapterAdd[0] += (chShift.bgAdd[0] - this.curChapterAdd[0]) * chLerp;
    this.curChapterAdd[1] += (chShift.bgAdd[1] - this.curChapterAdd[1]) * chLerp;
    this.curChapterAdd[2] += (chShift.bgAdd[2] - this.curChapterAdd[2]) * chLerp;
    gl.uniform3f(
      this.bgLoc.chapterTint,
      this.curChapterTint[0],
      this.curChapterTint[1],
      this.curChapterTint[2],
    );
    gl.uniform3f(
      this.bgLoc.chapterAdd,
      this.curChapterAdd[0],
      this.curChapterAdd[1],
      this.curChapterAdd[2],
    );
    gl.uniform1i(this.bgLoc.impulseCount, impCount);
    if (impCount > 0) {
      gl.uniform4fv(this.bgLoc.impulses, impBuf);
      gl.uniform4fv(this.bgLoc.impulseColors, impCol);
    }
    const worldRippleCount = this.post.packActiveWorldRipples(
      this.bgWorldRipplesA,
      this.bgWorldRipplesB,
      MAX_BG_WORLD_RIPPLES,
    );
    gl.uniform1i(this.bgLoc.worldRippleCount, worldRippleCount);
    if (worldRippleCount > 0) {
      gl.uniform4fv(this.bgLoc.worldRipplesA, this.bgWorldRipplesA);
      gl.uniform4fv(this.bgLoc.worldRipplesB, this.bgWorldRipplesB);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);

    // Viewport culling window
    const minX = camX - halfW - 96;
    const maxX = camX + halfW + 96;
    const minY = camY - halfH - 96;
    const maxY = camY + halfH + 96;

    // Pass 2: Alpha-blended Arena Landmarks, Layered Geometric Enemies, Armor Debris & Armored Tide Cores
    this.instanceCount = 0;

    if (arenaFeatures && arenaFeatures.count > 0) {
      this.pushArenaFeatureOpaque(arenaFeatures, theme, sim.simTime, minX, maxX, minY, maxY);
    }

    const e = sim.enemies;
    const eCount = e.count;
    const ex = e.x;
    const ey = e.y;
    const esize = e.size;
    const eang = e.angle;
    const ekind = e.kind;
    const eflags = e.flags;
    const eflash = e.hitFlash;
    const emix = e.colorMix;
    const ehp = e.hp;
    const emaxHp = e.maxHp;
    const eIsElite = e.isElite;
    const eAffix = e.eliteAffix;
    const eShieldHp = e.shieldHp;
    const mainRgb = this.enemyMainRgb;
    const accRgb = this.enemyAccentRgb;

    const p1 = theme.enemyPrimary;
    const p2 = theme.enemySecondary;
    const ph = theme.enemyHeavy;
    const ps = theme.enemySplitter;
    const pp = theme.enemyPulse;
    const pi = theme.enemyInfected;
    const co = theme.coreOuter;
    const ci = theme.coreInner;
    const wireSign = theme.wireframeEnemies ? -1.0 : 1.0;
    const pulse = 0.5 + 0.5 * Math.sin(sim.simTime * 16.0);

    for (let i = 0; i < eCount; i++) {
      const x = ex[i];
      const y = ey[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;

      const kind = ekind[i];
      const sz = esize[i];
      const flash = eflash[i];
      const infected = (eflags[i] & FLAG_INFECTED) !== 0;
      const hpRatio = ehp[i] / emaxHp[i];
      const hpParam = hpRatio < 0.12 ? 0.12 : hpRatio > 1.0 ? 1.0 : hpRatio;

      if (kind === ENEMY_CORE) {
        // Multi-layered armored rotating Wave Boss fortress (9 distinct Boss silhouettes! Always L2/L4 100% brightness)
        const bossCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : co;
        const bossShape = sim.activeBossDef ? sim.activeBossDef.visualShape : 'hex_core';
        const isStaggered = bossStaggerTimer > 0.004;
        const staggerPulse = isStaggered ? 0.5 + 0.5 * Math.sin(sim.simTime * 26.0) : 0;
        // Expose vivid glowing armor fracture cracks across the Boss hull during stagger window!
        const bossHpParam = isStaggered ? Math.min(hpParam, 0.16) : hpParam;
        const bossFlash = isStaggered ? Math.max(flash, 0.22 + staggerPulse * 0.34) : flash;

        // Outer protective ring + rotating shield segment ring when shields remain
        this.pushInstance(x, y, sz * 2.38, sz * 2.38, 0, 3.0, 0.08, 0, bossCol[0], bossCol[1], bossCol[2], 0.56);
        if (sim.bossShieldSegments > 0) {
          this.pushInstance(
            x,
            y,
            sz * 2.12,
            sz * 2.12,
            -eang[i] * 0.75,
            13.0,
            0,
            0,
            bossCol[0],
            bossCol[1],
            bossCol[2],
            0.72,
          );
        }

        if (bossShape === 'twin_seraph') {
          // 双子圣核 · 双菱镜像: Twin orbiting mirrored diamond cores + luminous connecting bridge
          const orbR = sz * 0.54;
          const ox = Math.cos(eang[i] * 1.4) * orbR;
          const oy = Math.sin(eang[i] * 1.4) * orbR;
          this.pushInstance(x, y, orbR * 2.1, 14, eang[i] * 1.4, 2.0, 0, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.92);
          this.pushInstance(x + ox, y + oy, sz * 0.96, sz * 0.78, eang[i] * 1.4, 9.0, bossHpParam * wireSign, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x - ox, y - oy, sz * 0.96, sz * 0.78, eang[i] * 1.4 + Math.PI, 9.0, bossHpParam * wireSign, bossFlash, ci[0], ci[1], ci[2], 0.98);
          this.pushInstance(x, y, sz * 0.42, sz * 0.42, -eang[i] * 2.0, 5.0, 0, bossFlash, 1.0, 0.98, 0.92, 1.0);
        } else if (bossShape === 'prism_serpent') {
          // 九节棱蛇 · 多段折光巨兽: 9 articulated refracting segments tapering from head to tail!
          const segCount = sim.bossSerpentCount;
          for (let s = segCount - 1; s >= 1; s--) {
            const frac = 1 - s / Math.max(1, segCount);
            const segSz = sz * (0.48 + 0.62 * frac);
            const segAng = Math.atan2(
              sim.bossSerpentY[s - 1] - sim.bossSerpentY[s],
              sim.bossSerpentX[s - 1] - sim.bossSerpentX[s],
            );
            this.pushInstance(
              sim.bossSerpentX[s],
              sim.bossSerpentY[s],
              segSz * 1.15,
              segSz * 0.85,
              segAng,
              9.0,
              bossHpParam * wireSign,
              bossFlash * 0.7,
              bossCol[0] * (0.7 + 0.3 * frac),
              bossCol[1],
              bossCol[2] * (0.65 + 0.35 * frac),
              0.94,
            );
          }
          // Armored serpent head crest
          this.pushInstance(x, y, sz * 1.48, sz * 1.08, eang[i], 7.0, bossHpParam * wireSign, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 0.62, sz * 0.62, -eang[i] * 2.0, 5.0, 0, bossFlash, ci[0], ci[1], ci[2], 1.0);
        } else if (bossShape === 'gear_emperor') {
          // 星轮巨锯 · 八翼旋转齿轮皇: Colossal counter-rotating 8-tooth spiked saw wheels!
          this.pushInstance(x, y, sz * 1.88, sz * 1.88, eang[i] * 1.9, SHAPE_SAW_STAR, bossHpParam, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.24, sz * 1.24, -eang[i] * 2.6, SHAPE_SAW_STAR, bossHpParam, bossFlash, ci[0], ci[1], ci[2], 0.94);
          this.pushInstance(x, y, sz * 0.66, sz * 0.66, eang[i], 8.0, bossHpParam, bossFlash, 1.0, 0.85, 0.42, 0.98);
        } else if (bossShape === 'void_tesseract') {
          // 虚空超立方 · 双重嵌套方阵: Dual nested counter-rotating hypercube frames + inner core!
          this.pushInstance(x, y, sz * 1.72, sz * 1.72, eang[i] * 0.85, 0.0, -bossHpParam, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.22, sz * 1.22, eang[i] * 0.85 + Math.PI * 0.25, 0.0, -bossHpParam, bossFlash, 0.45, 0.92, 1.0, 0.95);
          this.pushInstance(x, y, sz * 0.78, sz * 0.78, -eang[i] * 1.6, 0.0, bossHpParam, bossFlash, ci[0], ci[1], ci[2], 0.96);
          this.pushInstance(x, y, sz * 0.42, sz * 0.42, eang[i] * 2.4, 5.0, 0, bossFlash, 1.0, 0.95, 1.0, 1.0);
        } else if (bossShape === 'cryo_sovereign') {
          // 霜蚀晶皇 · 六棱雪晶: Crystalline 6-point snowflake + counter-rotating frost hex core
          this.pushInstance(x, y, sz * 1.96, sz * 1.96, eang[i] * 1.1, SHAPE_SNOWFLAKE, bossHpParam, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 1.12, sz * 1.12, -eang[i] * 1.7, 8.0, bossHpParam, bossFlash, 0.78, 0.98, 1.0, 0.96);
          this.pushInstance(x, y, sz * 0.56, sz * 0.56, eang[i] * 2.2, SHAPE_STAR_PYLON, 1.0, bossFlash, 1.0, 1.0, 1.0, 1.0);
        } else if (bossShape === 'photon_valkyrie') {
          // 光澜女武神 · 黄金翼矛: Radiant gold-magenta winged lance + twin swept prism wings
          const aimA = Math.atan2(sim.player.y - y, sim.player.x - x);
          const perpX = -Math.sin(aimA) * (sz * 0.58);
          const perpY = Math.cos(aimA) * (sz * 0.58);
          this.pushInstance(x + perpX, y + perpY, sz * 1.25, sz * 0.62, aimA + 0.52, 7.0, bossHpParam, bossFlash, 1.0, 0.44, 0.82, 0.95);
          this.pushInstance(x - perpX, y - perpY, sz * 1.25, sz * 0.62, aimA - 0.52, 7.0, bossHpParam, bossFlash, 1.0, 0.44, 0.82, 0.95);
          this.pushInstance(x, y, sz * 1.92, sz * 1.02, aimA, 7.0, bossHpParam, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 0.54, sz * 0.54, -eang[i] * 2.4, 5.0, 0, bossFlash, 1.0, 0.96, 0.82, 1.0);
        } else if (bossShape === 'omega_throne') {
          // 终焉棱镜神座 · 十二环虹光王座: Grand nested 12-edge iridescent prism throne!
          this.pushInstance(x, y, sz * 2.02, sz * 2.02, eang[i] * 0.75, SHAPE_DODECAGON, bossHpParam, bossFlash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.54, sz * 1.54, -eang[i] * 1.35, SHAPE_SNOWFLAKE, bossHpParam, bossFlash, 0.36, 0.95, 1.0, 0.94);
          this.pushInstance(x, y, sz * 1.08, sz * 1.08, eang[i] * 1.9, SHAPE_STAR_PYLON, 1.0, bossFlash, 1.0, 0.84, 0.34, 0.96);
          this.pushInstance(x, y, sz * 0.52, sz * 0.52, -eang[i] * 2.6, 5.0, 0, bossFlash, 1.0, 0.98, 1.0, 1.0);
        } else {
          // Classic multi-layered Hex Fortress Bosses
          this.pushInstance(
            x,
            y,
            sz * 1.66,
            sz * 1.66,
            eang[i],
            8.0,
            bossHpParam * wireSign,
            bossFlash,
            bossCol[0],
            bossCol[1],
            bossCol[2],
            0.98,
          );
          this.pushInstance(
            x,
            y,
            sz * 0.98,
            sz * 0.98,
            -eang[i] * 1.4,
            0.0,
            bossHpParam,
            bossFlash,
            ci[0],
            ci[1],
            ci[2],
            0.96,
          );
          this.pushInstance(
            x,
            y,
            sz * 0.5 * (0.42 + 0.58 * hpParam),
            sz * 0.5 * (0.42 + 0.58 * hpParam),
            eang[i] * 2.2,
            5.0,
            0.0,
            bossFlash,
            ci[0],
            ci[1],
            ci[2],
            1.0,
          );
        }
        continue;
      }

      // L2 Threat Hierarchy: regular mobs softly toned to 0.76x (snapping to 1.0x on hit flash), reserving 100% full luminance for Elites, Bosses & Hero!
      const l2Scale = eIsElite[i] > 0 ? 1.0 : 0.76 + flash * 0.24;

      if (kind === ENEMY_FAST) {
        // 锋刃三角 (Dart Triangle): layered swept spear-dart pointing along velocity
        const col = infected ? pi : p2;
        const dartFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.48,
          sz * 1.08,
          eang[i],
          7.0,
          infected ? hpParam : hpParam * wireSign,
          dartFlash,
          col[0] * l2Scale,
          col[1] * l2Scale,
          col[2] * l2Scale,
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_HEAVY) {
        // 重甲六棱 (Hex Bastion): monumental double-ring armored hexagon
        const col = infected ? pi : ph;
        const hexFlash = infected ? Math.max(flash, 0.22 + pulse * 0.32) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.16,
          sz * 1.16,
          eang[i],
          8.0,
          infected ? hpParam : hpParam * wireSign,
          hexFlash,
          col[0] * l2Scale,
          col[1] * l2Scale,
          col[2] * l2Scale,
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_SPLITTER) {
        // 裂变菱晶 (Splitter Diamond): radiant faceted split-seam crystal
        const col = infected ? pi : ps;
        const spFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.32,
          sz * 1.08,
          eang[i],
          9.0,
          infected ? hpParam : hpParam * wireSign,
          spFlash,
          col[0] * l2Scale,
          col[1] * l2Scale,
          col[2] * l2Scale,
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_PULSE) {
        // 脉动圆环 (Pulse Orb): dual harmonic rings + pulsing nucleus + damage fracture
        const col = infected ? pi : pp;
        const pFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.16,
          sz * 1.16,
          eang[i],
          10.0,
          infected ? hpParam : hpParam * wireSign,
          pFlash,
          col[0] * l2Scale,
          col[1] * l2Scale,
          col[2] * l2Scale,
          col[3],
        );
        continue;
      }

      if (infected) {
        this.pushInstance(x, y, sz * 1.16, sz * 1.16, eang[i], 1.0, emix[i], flash, pi[0] * l2Scale, pi[1] * l2Scale, pi[2] * l2Scale, 1.0);
        continue;
      }

      if (kind === ENEMY_MITE) {
        // Fast splitter shard-mite (crisp faceted mini-diamond)
        this.pushInstance(
          x,
          y,
          sz * 1.24,
          sz * 1.02,
          eang[i],
          9.0,
          hpParam * wireSign,
          flash,
          ps[0] * l2Scale,
          ps[1] * l2Scale,
          ps[2] * l2Scale,
          0.98,
        );
        continue;
      }

      if (kind >= ENEMY_SNIPER && kind <= ENEMY_NOVA_BEACON) {
        // Zero-GC theme-harmonized late 11 archetypes (strict Black-Gold/Ivory/Copper wireframe in UMBRA; 35% theme-blended elsewhere!)
        const cOff = kind * 3;
        const cr = mainRgb[cOff] * l2Scale;
        const cg = mainRgb[cOff + 1] * l2Scale;
        const cb = mainRgb[cOff + 2] * l2Scale;
        const ar = accRgb[cOff] * l2Scale;
        const ag = accRgb[cOff + 1] * l2Scale;
        const ab = accRgb[cOff + 2] * l2Scale;
        const wireHp = hpParam * wireSign;

        if (kind === ENEMY_SNIPER) {
          this.pushInstance(x, y, sz * 1.44, sz * 0.94, eang[i], 9.0, wireHp, flash, cr, cg, cb, 0.98);
          this.pushInstance(x, y, sz * 1.56, sz * 1.56, -sim.simTime * 2.2 + i, 13.0, 0, flash, ar, ag, ab, 0.74);
        } else if (kind === ENEMY_STEALTH_KITE) {
          const cloakAlpha = Math.max(0.24, Math.min(1.0, e.actionState[i] || 0.28));
          this.pushInstance(x, y, sz * 1.56, sz * 0.92, eang[i], SHAPE_KITE, wireHp, flash, cr, cg, cb, cloakAlpha);
        } else if (kind === ENEMY_AEGIS_PENTAGON) {
          this.pushInstance(x, y, sz * 1.22, sz * 1.22, eang[i], SHAPE_PENTAGON, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_SPIRAL_CROSS) {
          this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_SPIRAL_CROSS, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_OCTO_HIVE) {
          this.pushInstance(x, y, sz * 1.2, sz * 1.2, eang[i], SHAPE_OCTAGON, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_SAW_CHARGER) {
          this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_SAW_STAR, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_TWIN_ORBIT) {
          this.pushInstance(x, y, sz * 1.32, sz * 0.96, eang[i], 9.0, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_PRISM_MINELAYER) {
          this.pushInstance(x, y, sz * 1.34, sz * 1.18, eang[i], SHAPE_MINELAYER, wireHp, flash, cr, cg, cb, 0.98);
        } else if (kind === ENEMY_PHASE_BLINKER) {
          this.pushInstance(x, y, sz * 1.24, sz * 1.24, eang[i], 10.0, wireHp, flash, cr, cg, cb, 0.98);
          this.pushInstance(x, y, sz * 1.56, sz * 1.56, -eang[i] * 1.4, 13.0, 0, flash, ar, ag, ab, 0.78);
        } else if (kind === ENEMY_GRAV_ANCHOR) {
          this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_DODECAGON, wireHp, flash, cr, cg, cb, 0.98);
          this.pushInstance(x, y, 540, 540, 0, 3.0, 0.016, 0, ar, ag, ab, 0.28);
        } else {
          // ENEMY_NOVA_BEACON
          const charge = Math.max(0, Math.min(1, e.actionState[i]));
          const boostG = Math.min(1.0, cg + charge * 0.34);
          this.pushInstance(x, y, sz * 1.38, sz * 1.38, eang[i], SHAPE_STAR_PYLON, wireHp, flash, cr, boostG, cb, 0.98);
          if (charge > 0.04) {
            const haloDia = sz * (1.7 + charge * 1.1);
            this.pushInstance(x, y, haloDia, haloDia, -sim.simTime * 3.0, 3.0, 0.06, 0, ar, Math.min(1.0, ag + 0.14), ab, 0.35 + charge * 0.6);
          }
        }
        continue;
      }

      const m = emix[i];
      const r = (p1[0] + (p2[0] - p1[0]) * m) * l2Scale;
      const g = (p1[1] + (p2[1] - p1[1]) * m) * l2Scale;
      const b = (p1[2] + (p2[2] - p1[2]) * m) * l2Scale;
      this.pushInstance(x, y, sz, sz, eang[i], 0.0, hpParam * wireSign, flash, r, g, b, p1[3]);
    }

    // PARTICLE_DEBRIS: 3D-Tumbling Semi-Transparent Geometric Armor Plates (Alpha-Blended so metallic armor plates feel solid & chunky!)
    const ptPass2 = sim.particles;
    for (let i = 0; i < ptPass2.count; i++) {
      if (ptPass2.shape[i] !== PARTICLE_DEBRIS) continue;
      const x = ptPass2.x[i];
      const y = ptPass2.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const t = ptPass2.life[i] / ptPass2.maxLife[i];
      const sz = ptPass2.size[i] * (0.62 + 0.38 * t);
      const alpha = Math.min(1, t * 1.4) * ptPass2.a[i];
      this.pushInstance(
        x,
        y,
        sz * 1.65,
        sz * 1.45,
        ptPass2.angle[i],
        SHAPE_DEBRIS,
        (i * 0.371) % 1.0,
        0,
        ptPass2.r[i],
        ptPass2.g[i],
        ptPass2.b[i],
        alpha,
      );
    }

    // Dark pitch-black event horizon cores for active Singularity Black Holes
    pushVfxOpaqueInstances(sim.vfx, theme, sim.simTime, this.pushInstBound);

    // L1 Refined Friendly Medkits (pickup.kind === 2): Crisp 17px Solid Emerald Circle + Pure White '+' + Restrained 0.62 Outer Ring
    const pkOpaque = sim.pickups;
    for (let i = 0; i < pkOpaque.count; i++) {
      if (pkOpaque.kind[i] !== 2) continue;
      const x = pkOpaque.x[i];
      const y = pkOpaque.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      this.pushInstance(x, y, 17, 17, 0, SHAPE_MEDKIT_CROSS, (i * 0.27) % 1.0, 0, 0.16, 0.9, 0.56, 0.94);
    }

    // L4 Hero Escort Dark Spotlight Cushion (64px radius -> 128px diameter soft deep-black pad beneath hero craft)
    this.pushInstance(
      sim.player.x,
      sim.player.y,
      128,
      128,
      0,
      6.0,
      0,
      0,
      0.01,
      0.012,
      0.022,
      0.72,
    );

    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Begin Dedicated HDR Emissive FBO (feeds 4-Level Dual-Kawase Bloom + Anamorphic Streaks + Ripple Lensing)
    this.post.beginEmissivePass();
    // Apply real-time VisualSettings opacity & balanced chromatic brightness so additive stacking stays jewel-pure!
    this.activeAlphaScale = s.vfxOpacity;
    this.activeRgbScale = 0.56 + 0.42 * s.vfxBrightness;

    // Pass 3: Additive HDR Emissive Layer (L1 Soft Pickups, Trails, Shockwaves, Hex Shields, Bullets, Blades, Light-Needle Sparks, L3 VFX, Thrusters)
    // L1 Pickups: Receded, refined ground collectibles (never competing with Hero, Elites, or Enemy Bullets!)
    const pk = sim.pickups;
    const pkCol = theme.pickupColor;
    for (let i = 0; i < pk.count; i++) {
      const x = pk.x[i];
      const y = pk.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const pKind = pk.kind[i];
      if (pKind === 2) {
        // Medkit restrained subtle emerald aura + thin soft breathing ring (never a glaring green lightbulb!)
        const breath = 0.5 + 0.5 * Math.sin(sim.simTime * 6.0 + i);
        this.pushInstance(x, y, 22 + breath * 3, 22 + breath * 3, 0, 6.0, 0, 0, 0.14, 0.92, 0.58, 0.14);
        this.pushInstance(x, y, 21 + breath * 3.5, 21 + breath * 3.5, 0, 3.0, 0.04, 0, 0.22, 0.94, 0.64, 0.34 * (1.0 - breath * 0.3));
      } else if (pKind === 1) {
        // High-value rich stardust: refined 11.5px warm-gold crystal, alpha 0.68
        this.pushInstance(x, y, 11.5, 11.5, sim.simTime * 1.4 + i, SHAPE_XP_GEM, 1.0, 0, 0.98, 0.8, 0.28, 0.68);
        this.pushInstance(x, y, 14.5, 14.5, 0, 6.0, 0, 0, 0.96, 0.74, 0.24, 0.12);
      } else {
        // Regular XP stardust: receded 7.5px soft pearl, alpha 0.46
        this.pushInstance(
          x,
          y,
          7.5,
          7.5,
          0,
          SHAPE_XP_GEM,
          0.0,
          0,
          pkCol[0] * 0.65 + 0.16,
          pkCol[1] * 0.65 + 0.24,
          pkCol[2] * 0.65 + 0.24,
          0.46,
        );
      }
    }

    // Heavy Enemy Hex Shields + Aegis-Shielded Ally Halos + Elite Prism Frames (4 Affix Colors) + Active shieldHp + Bipolar Polarity Rings
    const ePolarity = e.polarity;
    for (let i = 0; i < eCount; i++) {
      const k = ekind[i];
      const isAegisBuffed = (eflags[i] & FLAG_AEGIS_SHIELDED) !== 0;
      const isElite = eIsElite[i] > 0;
      const hasShieldHp = eShieldHp[i] > 0;
      const ePol = ePolarity ? ePolarity[i] : POLARITY_NONE;
      if (k !== ENEMY_HEAVY && !isAegisBuffed && !isElite && !hasShieldHp && ePol === POLARITY_NONE) continue;
      const x = ex[i];
      const y = ey[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const sz = esize[i];
      const flash = eflash[i];

      if (ePol === POLARITY_SOLAR) {
        // Polarity Solar Elite/Host: Blazing Molten-Gold / Crimson Twin-Arc Solar Ring
        const polDia = sz * 1.92;
        this.pushInstance(x, y, polDia, polDia, sim.simTime * 1.45 + i * 0.4, SHAPE_PROGRESS_ARC, -2, flash * 0.5, 1.0, 0.74, 0.18, 0.88);
        this.pushInstance(x, y, polDia * 0.9, polDia * 0.9, -sim.simTime * 1.1, 3.0, 0.05, 0, 1.0, 0.28, 0.14, 0.62);
      } else if (ePol === POLARITY_ASTRAL) {
        // Polarity Astral Elite/Host: Star-Blue / Aurora Ice-Cyan Crystal Hex Ring
        const polDia = sz * 1.94;
        this.pushInstance(x, y, polDia, polDia, -sim.simTime * 1.25 + i * 0.4, VFX_SHAPE_HEX_RING, 0.12, flash * 0.4, 0.18, 0.86, 1.0, 0.86);
        this.pushInstance(x, y, polDia * 1.08, polDia * 1.08, sim.simTime * 1.35 + i * 0.4, SHAPE_PROGRESS_ARC, -2, 0, 0.24, 0.56, 1.0, 0.72);
      }

      if (k === ENEMY_HEAVY) {
        const hpRatio = Math.max(0.12, Math.min(1.0, ehp[i] / emaxHp[i]));
        const infected = (eflags[i] & FLAG_INFECTED) !== 0;
        const sc = infected ? pi : ph;
        this.pushInstance(
          x,
          y,
          sz * 1.44,
          sz * 1.44,
          -eang[i] * 0.65 + sim.simTime * 0.9,
          SHAPE_HEX_SHIELD,
          hpRatio,
          flash,
          sc[0],
          sc[1],
          sc[2],
          0.58 + flash * 0.3,
        );
      } else if (isAegisBuffed) {
        this.pushInstance(x, y, sz * 1.48, sz * 1.48, 0, 3.0, 0.08, 0, 0.45, 0.95, 1.0, 0.62);
      }

      if (isElite) {
        const aff = eAffix[i];
        const aIdx = aff <= ELITE_AFFIX_BOUNTY ? aff : 0;
        const ao = aIdx * 3;
        const er = ELITE_AFFIX_RGB[ao];
        const eg = ELITE_AFFIX_RGB[ao + 1];
        const eb = ELITE_AFFIX_RGB[ao + 2];
        const frameDia = sz * 1.72;
        this.pushInstance(
          x,
          y,
          frameDia,
          frameDia,
          sim.simTime * (aIdx === ELITE_AFFIX_FRENZY ? 1.85 : 0.85) + i * 0.3,
          SHAPE_ELITE_FRAME,
          (i * 0.23) % 1.0,
          flash,
          er * 1.25,
          eg * 1.25,
          eb * 1.25,
          0.86,
        );
        if (aIdx === ELITE_AFFIX_BOUNTY || aIdx === ELITE_AFFIX_SPLITTER) {
          this.pushInstance(x, y, frameDia * 1.12, frameDia * 1.12, -sim.simTime * 0.7, 13.0, 0, flash, er, eg, eb, 0.38);
        }
      }

      if (hasShieldHp && k !== ENEMY_CORE) {
        const shFrac = Math.max(0.2, Math.min(1.0, eShieldHp[i] / Math.max(1, emaxHp[i] * 0.55)));
        const isFort = eAffix[i] === ELITE_AFFIX_FORTIFIED;
        const sr = isFort ? 0.3 : 0.46;
        const sg = isFort ? 0.94 : 0.96;
        const sb = 1.0;
        this.pushInstance(
          x,
          y,
          sz * 1.58,
          sz * 1.58,
          sim.simTime * 1.15 + i * 0.5,
          SHAPE_HEX_SHIELD,
          shFrac,
          flash,
          sr * 1.22,
          sg * 1.22,
          sb * 1.25,
          0.78 + flash * 0.22,
        );
      }
    }

    // Arena Features Emissive Layer (Capture Progress Arcs, Refract Glow, Void Rift Halos, Slipstream Chevrons, Drop Pod Reticles)
    if (arenaFeatures && arenaFeatures.count > 0) {
      this.pushArenaFeatureEmissive(arenaFeatures, theme, sim.simTime, minX, maxX, minY, maxY);
    }

    // Boss Intro Rift Convergence & Boss Multi-Stage Death Detonation Choreography
    if (bossIntroTimer > 0 || bossDeathTimer > 0) {
      this.pushBossCinematics(
        sim,
        theme,
        bossIntroTimer,
        bossIntroMax,
        bossIntroX,
        bossIntroY,
        bossDeathTimer,
        bossDeathX,
        bossDeathY,
      );
    }

    // Enemy Tethers: Aegis Pentagon Pale-Cyan Shield Links + Twin Orbit Dangerous Laser Links
    const tethers = sim.enemyTethers;
    for (let i = 0; i < tethers.count; i++) {
      const x1 = tethers.x1[i];
      const y1 = tethers.y1[i];
      const x2 = tethers.x2[i];
      const y2 = tethers.y2[i];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) continue;
      const ang = Math.atan2(dy, dx);
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      if (tethers.kind[i] === TETHER_TWIN) {
        // Dangerous Twin Orbit crimson-magenta beam
        this.pushInstance(mx, my, dist, 11.5, ang, 2.0, 0, 0, 1.0, 0.18, 0.62, 0.88);
        this.pushInstance(mx, my, dist, 4.2, ang, 2.0, 0, 0, 1.0, 0.88, 0.96, 0.96);
      } else {
        // Aegis Pentagon pale-cyan shield tether
        this.pushInstance(mx, my, dist, 6.4, ang, 2.0, 0, 0, 0.42, 0.94, 1.0, 0.62);
      }
    }

    // Player Ghost Trails + Tapered Glowing Thruster Plasma Ribbon + 4-Ghost Active-Hull Prism Afterimages (All 11 Hulls!)
    const hullId = sim.activeHullDef.id;
    const hullShape =
      hullId === 'auroraX'
        ? SHAPE_HULL_AURORA
        : hullId === 'heliosV'
          ? SHAPE_HULL_HELIOS
          : hullId === 'hyperOmega'
            ? SHAPE_HULL_OMEGA
            : hullId === 'valkyrieS'
              ? SHAPE_HULL_VALKYRIE
              : hullId === 'chronosK'
                ? SHAPE_HULL_CHRONOS
                : hullId === 'reaperV'
                  ? SHAPE_HULL_REAPER
                  : hullId === 'tempestR'
                    ? SHAPE_HULL_TEMPEST
                    : hullId === 'bastionM'
                      ? SHAPE_HULL_BASTION
                      : hullId === 'mirageN'
                        ? SHAPE_HULL_MIRAGE
                        : hullId === 'novaX'
                          ? SHAPE_HULL_NOVA
                          : SHAPE_HULL_PRISM;
    const craftW =
      hullId === 'novaX'
        ? 76
        : hullId === 'hyperOmega' || hullId === 'valkyrieS' || hullId === 'bastionM'
          ? 74
          : hullId === 'heliosV' ||
              hullId === 'chronosK' ||
              hullId === 'reaperV' ||
              hullId === 'tempestR' ||
              hullId === 'mirageN'
            ? 72
            : hullId === 'auroraX'
              ? 68
              : 64;
    const craftH =
      hullId === 'bastionM' || hullId === 'novaX'
        ? 76
        : hullId === 'hyperOmega' || hullId === 'valkyrieS' || hullId === 'mirageN'
          ? 74
          : hullId === 'chronosK'
            ? 72
            : hullId === 'reaperV'
              ? 70
              : hullId === 'heliosV' || hullId === 'tempestR'
                ? 68
                : hullId === 'auroraX'
                  ? 66
                  : 56;
    const ghostW = craftW * 0.9;
    const ghostH = craftH * 0.9;

    const tr = sim.trails;
    const pTrim = theme.playerTrim;
    const pCore = theme.playerCore;
    let prevTrX = sim.player.x;
    let prevTrY = sim.player.y;
    const showPrismGhosts = sim.player.dashTimer > 0 || sim.overdriveActive;
    let ghostIdx = 0;
    for (let i = tr.count - 1; i >= 0; i--) {
      const lifeFrac = tr.life[i] / tr.maxLife[i];
      const isDash = tr.isDash[i] !== 0;
      const tx = tr.x[i];
      const ty = tr.y[i];
      const dx = prevTrX - tx;
      const dy = prevTrY - ty;
      const dist = Math.hypot(dx, dy);
      if (dist > 2 && dist < 180) {
        const segAng = Math.atan2(dy, dx);
        const mx = (prevTrX + tx) * 0.5;
        const my = (prevTrY + ty) * 0.5;
        const ribCol = isDash ? pCore : sim.overdriveActive ? theme.overdriveAura : pTrim;
        const ribW = (isDash ? 15.0 : 8.5) * lifeFrac;
        this.pushInstance(mx, my, dist + 4, ribW, segAng, 2.0, 1.0, 0, ribCol[0] * 1.15, ribCol[1] * 1.15, ribCol[2] * 1.2, lifeFrac * (isDash ? 0.72 : 0.42));
      }
      prevTrX = tx;
      prevTrY = ty;

      if (showPrismGhosts && ghostIdx < 4) {
        const alpha = lifeFrac * (0.56 - ghostIdx * 0.1);
        const scale = (tr.size[i] / 21) * (0.86 + 0.18 * lifeFrac);
        // Active Theme-Curated 4-Ghost Afterimages matching the active hull's exact silhouette!
        const gc =
          ghostIdx === 0
            ? theme.playerTrim
            : ghostIdx === 1
              ? theme.playerGlow
              : ghostIdx === 2
                ? theme.overdriveAura
                : theme.playerColor;
        this.pushInstance(
          tx,
          ty,
          ghostW * scale,
          ghostH * scale,
          tr.angle[i],
          hullShape,
          -1.0,
          0,
          gc[0] * 1.28,
          gc[1] * 1.28,
          gc[2] * 1.28,
          alpha,
        );
        ghostIdx++;
      } else if (isDash) {
        const alpha = lifeFrac * 0.44;
        const scale = (tr.size[i] / 21) * (0.78 + 0.22 * lifeFrac);
        this.pushInstance(tx, ty, ghostW * 0.92 * scale, ghostH * 0.92 * scale, tr.angle[i], hullShape, -1.0, 0, pCore[0] * 1.25, pCore[1] * 1.25, pCore[2] * 1.25, alpha);
      }
    }

    // Overdrive Star-Gate Halo (rotating crystalline hex star-gate + 6 radial light spokes in active theme triad!)
    if (sim.overdriveActive && sim.overdriveTimer > 0) {
      const px = sim.player.x;
      const py = sim.player.y;
      const odSpin = sim.simTime * 1.35;
      const odCol = theme.overdriveAura;
      const innerCol = theme.playerTrim;
      const spokeCol = theme.playerColor;
      this.pushInstance(px, py, 148, 148, odSpin, VFX_SHAPE_HEX_RING, 0.11, 0.4, odCol[0] * 1.28, odCol[1] * 1.28, odCol[2] * 1.28, 0.72);
      this.pushInstance(px, py, 118, 118, -odSpin * 1.4 + 0.5236, VFX_SHAPE_HEX_RING, 0.08, 0.3, innerCol[0] * 1.22, innerCol[1] * 1.22, innerCol[2] * 1.22, 0.58);
      for (let sp = 0; sp < 6; sp++) {
        const sa = odSpin + (sp / 6) * Math.PI * 2;
        const sx = px + Math.cos(sa) * 66;
        const sy = py + Math.sin(sa) * 66;
        this.pushInstance(sx, sy, 36, 4.8, sa, 2.0, 1.0, 0, spokeCol[0] * 1.25, spokeCol[1] * 1.25, spokeCol[2] * 1.25, 0.66);
      }
    }

    // Shockwaves (Prismatic RGB-Separated Double Caustic Rings)
    const sw = sim.shockwaves;
    for (let i = 0; i < sw.count; i++) {
      const x = sw.x[i];
      const y = sw.y[i];
      const rad = sw.radius[i];
      if (x + rad < minX || x - rad > maxX || y + rad < minY || y - rad > maxY) continue;
      const life = sw.life[i];
      const maxLife = sw.maxLife[i];
      const alpha = (life / maxLife) * sw.a[i] * 0.92;
      const thickNorm = Math.min(0.088, Math.max(0.018, (sw.thickness[i] * 0.44) / Math.max(rad, 24)));
      this.pushInstance(
        x,
        y,
        rad * 2,
        rad * 2,
        0,
        3.0,
        thickNorm,
        0,
        sw.r[i] * 1.25,
        sw.g[i] * 1.25,
        sw.b[i] * 1.25,
        alpha,
      );
    }

    // Player Bullets — 7 Distinct Weapon Projectile Silhouettes & 3-Band Color Tiers!
    const bl = sim.bullets;
    const blWKind = bl.weaponKind;
    const blFlags = bl.flags;
    const b1 = theme.bulletPrimary;
    const b2 = theme.bulletPierce;
    const bBlade = theme.bladeColor;
    for (let i = 0; i < bl.count; i++) {
      const x = bl.x[i];
      const y = bl.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const wKind = blWKind[i];
      const bFlag = blFlags[i];
      const isPierce = bl.kind[i] === BULLET_PIERCE;
      const isCrit = (bFlag & BULLET_FLAG_CRIT) !== 0;
      const isRefracted = (bFlag & BULLET_FLAG_REFRACTED) !== 0;
      const isReturning = (bFlag & BULLET_FLAG_RETURNING) !== 0;
      const critGain = isCrit ? 1.18 : 1.0;
      const fade = Math.min(1, bl.life[i] * 4);
      const bLen = bl.length[i];
      const bWid = bl.width[i];
      const bAng = bl.angle[i];

      if (wKind === WEAPON_COUNTER_LANCE) {
        // 6: Bipolar Homing Counter-Lance — Slender Dual-Tone Aurora Prism Spear + Spectral Ribbon Tail!
        const isSolarPol = playerPolarity === POLARITY_SOLAR;
        const isAstralPol = playerPolarity === POLARITY_ASTRAL;
        const r = (isSolarPol ? 1.0 : isAstralPol ? 0.18 : 0.36) * critGain;
        const g = (isSolarPol ? 0.68 : isAstralPol ? 0.88 : 0.92) * critGain;
        const b = (isSolarPol ? 0.18 : isAstralPol ? 1.0 : 1.0) * critGain;
        const accentR = isSolarPol ? 1.0 : 0.86;
        const accentG = isSolarPol ? 0.24 : 0.38;
        const accentB = isSolarPol ? 0.42 : 1.0;
        const cosB = Math.cos(bAng);
        const sinB = Math.sin(bAng);
        const spearLen = Math.max(36, bLen * 1.42);
        const spearWid = Math.max(8, bWid * 2.35);
        // Trailing dual-tone aurora prism ribbon (param = 2.0 enables rainbow dispersion edges!)
        this.pushInstance(
          x - cosB * (spearLen * 0.42),
          y - sinB * (spearLen * 0.42),
          spearLen * 1.38,
          spearWid * 0.88,
          bAng,
          2.0,
          2.0,
          isCrit ? 0.35 : 0.15,
          accentR,
          accentG,
          accentB,
          fade * 0.88,
        );
        // Sleek tapered colorful light-needle wake
        this.pushInstance(
          x - cosB * (spearLen * 0.62),
          y - sinB * (spearLen * 0.62),
          spearLen * 1.15,
          spearWid * 0.56,
          bAng,
          SHAPE_LIGHT_NEEDLE,
          1.05,
          0,
          r,
          g,
          b,
          fade * 0.85,
        );
        // Razor elongated dual-tone prism spearhead
        this.pushInstance(
          x + cosB * (spearLen * 0.22),
          y + sinB * (spearLen * 0.22),
          spearLen * 0.86,
          spearWid * 0.74,
          bAng,
          5.0,
          0,
          isCrit ? 0.45 : 0.2,
          r,
          g,
          b,
          fade,
        );
      } else if (wKind === WEAPON_SCATTER) {
        // 1: High-velocity faceted prism scatter pellet / dart
        const col = isPierce ? b2 : b1;
        const hdr = 1.12 * critGain;
        this.pushInstance(x, y, bLen * 1.05, bWid * 2.45, bAng, 5.0, 0, isCrit ? 0.35 : 0, col[0] * hdr, col[1] * hdr, col[2] * hdr, fade);
        this.pushInstance(x, y, bLen * 1.32, bWid * 1.25, bAng, SHAPE_LIGHT_NEEDLE, 0.82, 0, col[0] * 1.08, col[1] * 1.08, col[2] * 1.08, fade * 0.68);
      } else if (wKind === WEAPON_CANNON) {
        // 2: Heavy Charged Solar/Plasma Orb (crimson-orange outer shock + molten amber core + fiery wake)
        const orbDia = Math.max(bLen * 0.92, bWid * 3.4);
        const cr = (isCrit ? 1.0 : 0.98 * 0.68 + b1[0] * 0.32) * 1.18 * critGain;
        const cg = (isCrit ? 0.78 : 0.46 * 0.68 + b1[1] * 0.32) * 1.14 * critGain;
        const cb = (isCrit ? 0.28 : 0.14 * 0.68 + b1[2] * 0.32) * 1.12 * critGain;
        this.pushInstance(x, y, orbDia * 1.48, orbDia * 1.48, 0, 6.0, 0, 0, 0.82, 0.14, 0.16, fade * 0.42);
        this.pushInstance(x, y, orbDia * 1.16, orbDia * 1.16, bAng, 3.0, -0.22, 0, cr, cg, cb, fade * 0.75);
        this.pushInstance(x, y, orbDia * 0.92, orbDia * 0.92, bAng + sim.simTime * 5.0, 10.0, 0.92, isCrit ? 0.4 : 0.15, cr, cg, cb, fade);
        this.pushInstance(x - Math.cos(bAng) * (orbDia * 0.42), y - Math.sin(bAng) * (orbDia * 0.42), orbDia * 1.25, orbDia * 0.56, bAng, 2.0, 1.0, 0, cr, cg, cb, fade * 0.72);
      } else if (wKind === WEAPON_BOOMERANG) {
        // 3: Spinning Tri-Blade Chakram (ice-cyan outbound -> blazing violet-rose-gold on +45% return!)
        const chakDia = Math.max(24, bLen * 1.18, bWid * 3.2);
        const spin = bAng + sim.simTime * (isReturning ? -19.0 : 15.0) + i * 0.7;
        const r = (isReturning ? 0.98 : 0.22) * 1.14 * critGain;
        const g = (isReturning ? 0.28 : 0.86) * 1.14 * critGain;
        const b = (isReturning ? 0.78 : 1.0) * 1.18 * critGain;
        this.pushInstance(x, y, chakDia, chakDia, spin, VFX_SHAPE_BOOMERANG, 1.0, isReturning ? 0.35 : 0.18, r, g, b, fade);
        this.pushInstance(x, y, chakDia * 1.16, chakDia * 1.16, -spin * 0.7, 3.0, 0.06, 0, isReturning ? 1.0 : 0.42, isReturning ? 0.78 : 0.95, isReturning ? 0.34 : 1.0, fade * 0.66);
      } else if (wKind === WEAPON_BLADE_WAVE) {
        // 4: Sweeping Razor Crescent Cleaver Wave (shadow inner arc + neon magenta-crimson edge + rose-gold tip)
        const waveDia = Math.max(38, bLen * 1.65, bWid * 3.1);
        const r = (0.98 * 0.72 + bBlade[0] * 0.28) * 1.18 * critGain;
        const g = (0.18 * 0.72 + bBlade[1] * 0.28) * 1.14 * critGain;
        const b = (0.52 * 0.72 + bBlade[2] * 0.28) * 1.16 * critGain;
        this.pushInstance(x, y, waveDia, waveDia * 1.12, bAng, VFX_SHAPE_CRESCENT, 1.0, isCrit ? 0.4 : 0.2, r, g, b, fade);
        this.pushInstance(x, y, waveDia * 0.82, waveDia * 0.92, bAng, VFX_SHAPE_CRESCENT, 0.85, 0.25, 1.0, 0.76, 0.42, fade * 0.56);
      } else if (wKind === WEAPON_REFRACT_BEAM) {
        // 5: Refracted Prismatic Laser Thread (thin-film spectral rainbow edge + focal diamond glint!)
        const col = isRefracted ? b2 : theme.playerCore;
        const hdr = (isRefracted ? 1.24 : 1.14) * critGain;
        this.pushInstance(x, y, bLen * 1.24, bWid * 2.15, bAng, 2.0, 2.0, 0.18, col[0] * hdr, col[1] * hdr, col[2] * hdr, fade);
        this.pushInstance(x + Math.cos(bAng) * (bLen * 0.42), y + Math.sin(bAng) * (bLen * 0.42), bWid * 2.8, bWid * 1.7, bAng, 5.0, 0, 0.35, 1.0, 0.9, 0.62, fade * 0.86);
      } else {
        // 0: WEAPON_NEEDLE — crisp 3-band chromatic optical needle (spectral prism edge when piercing/refracted!)
        const col = isPierce || isRefracted ? b2 : b1;
        const hdr = (isPierce ? 1.18 : 1.08) * critGain;
        this.pushInstance(
          x,
          y,
          bLen,
          bWid * 2.3,
          bAng,
          2.0,
          isPierce || isRefracted ? 2.0 : 0.6,
          isCrit ? 0.28 : 0,
          col[0] * hdr,
          col[1] * hdr,
          col[2] * hdr,
          fade,
        );
      }
    }

    // Orbiting Spinning Blades + Faint Orbit Guide Ring (Blade/Void: Deep Violet Shadow -> Neon Magenta -> Rose-Gold!)
    const blades = sim.getActiveBladePositions();
    const blRim = ELEMENTAL_PALETTES.blade.rim;
    const blCol = ELEMENTAL_PALETTES.blade.primary;
    const blSec = ELEMENTAL_PALETTES.blade.core;
    if (blades.count > 0) {
      this.pushInstance(
        sim.player.x,
        sim.player.y,
        blades.radius * 2,
        blades.radius * 2,
        0,
        3.0,
        0.025,
        0,
        blRim[0],
        blRim[1],
        blRim[2],
        0.26,
      );
      for (let i = 0; i < blades.count; i++) {
        const a = sim.player.bladeAngle + (i / blades.count) * Math.PI * 2 + Math.PI * 0.5;
        this.pushInstance(
          blades.x[i],
          blades.y[i],
          40,
          40,
          0,
          6.0,
          0,
          0,
          blRim[0],
          blRim[1],
          blRim[2],
          0.34,
        );
        this.pushInstance(
          blades.x[i],
          blades.y[i],
          33,
          16.5,
          a,
          5.0,
          0,
          0,
          blCol[0],
          blCol[1],
          blCol[2],
          0.95,
        );
        this.pushInstance(
          blades.x[i],
          blades.y[i],
          20,
          9.5,
          a,
          5.0,
          0,
          0,
          blSec[0],
          blSec[1],
          blSec[2],
          0.86,
        );
      }
    }

    // Velocity-Stretched Light-Needle Sparks, Fast Crystal Shards & HDR Glow Orbs
    const pt = sim.particles;
    const ptx = pt.x;
    const pty = pt.y;
    const ptvx = pt.vx;
    const ptvy = pt.vy;
    const ptLife = pt.life;
    const ptMaxLife = pt.maxLife;
    const ptSize = pt.size;
    const ptShape = pt.shape;
    const ptAngle = pt.angle;
    const ptr = pt.r;
    const ptg = pt.g;
    const ptb = pt.b;
    const pta = pt.a;

    for (let i = 0; i < pt.count; i++) {
      const shape = ptShape[i];
      if (shape === PARTICLE_DEBRIS) continue; // Already rendered alpha-blended in Pass 2
      const x = ptx[i];
      const y = pty[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const t = ptLife[i] / ptMaxLife[i];
      const sz = ptSize[i] * (0.45 + 0.55 * t);
      const alpha = t * pta[i];

      if (shape === PARTICLE_SPARK) {
        const vx = ptvx[i];
        const vy = ptvy[i];
        const speedSq = vx * vx + vy * vy;
        const speed = speedSq > 1 ? Math.sqrt(speedSq) : 0;
        const velAngle = speed > 10 ? Math.atan2(vy, vx) : ptAngle[i];
        const needleLen = Math.max(sz * 3.4, Math.min(82, sz * 2.1 + speed * 0.095)) * (0.52 + 0.48 * t);
        const needleWid = Math.max(3.4, sz * 1.25);
        const invSpd = speed > 10 ? 1 / speed : 0;
        // Shift center slightly behind leading tip so sparks streak crisply outward
        const cx = speed > 10 ? x - vx * invSpd * (needleLen * 0.24) : x;
        const cy = speed > 10 ? y - vy * invSpd * (needleLen * 0.24) : y;
        const hdrBoost = 0.72 + Math.min(0.55, speed * 0.0014) + t * 0.25;
        this.pushInstance(
          cx,
          cy,
          needleLen,
          needleWid,
          velAngle,
          SHAPE_LIGHT_NEEDLE,
          hdrBoost,
          0,
          ptr[i],
          ptg[i],
          ptb[i],
          alpha,
        );
      } else if (shape === PARTICLE_GLOW) {
        this.pushInstance(x, y, sz * 2.5, sz * 2.5, 0, 6.0, 0, 0, ptr[i], ptg[i], ptb[i], alpha);
      } else if (shape === PARTICLE_SHARD) {
        const vx = ptvx[i];
        const vy = ptvy[i];
        const speedSq = vx * vx + vy * vy;
        if (speedSq > 3600) {
          const speed = Math.sqrt(speedSq);
          const velAngle = Math.atan2(vy, vx);
          const shardLen = Math.max(sz * 2.8, Math.min(64, sz * 1.85 + speed * 0.072)) * (0.55 + 0.45 * t);
          const shardWid = Math.max(4.0, sz * 1.18);
          const invSpd = 1 / speed;
          const cx = x - vx * invSpd * (shardLen * 0.18);
          const cy = y - vy * invSpd * (shardLen * 0.18);
          this.pushInstance(
            cx,
            cy,
            shardLen,
            shardWid,
            velAngle,
            SHAPE_LIGHT_NEEDLE,
            0.72 + t * 0.45,
            0,
            ptr[i],
            ptg[i],
            ptb[i],
            alpha,
          );
        } else {
          this.pushInstance(x, y, sz * 1.15, sz * 1.15, ptAngle[i], 5.0, 0, 0, ptr[i], ptg[i], ptb[i], alpha);
        }
      } else {
        this.pushInstance(x, y, sz, sz, ptAngle[i], 0.0, 0, 0, ptr[i], ptg[i], ptb[i], alpha);
      }
    }

    // All Zero-GC WebGL2 VFX Systems + Expanding Photon Wavefronts
    pushVfxInstances(sim.vfx, theme, sim.simTime, this.pushInstBound, s.lightWaveStrength);

    // When threatClarity is OFF, enemy telegraphs & bullets blend into emissive glow;
    // when threatClarity is ON, they render razor-sharp above all additive glare in Pass 5!
    if (!s.threatClarity) {
      this.activeAlphaScale = 1.0;
      this.activeRgbScale = 1.0;
      this.pushEnemyCombatInstances(sim, extras, minX, maxX, minY, maxY);
      this.activeAlphaScale = s.vfxOpacity;
      this.activeRgbScale = 0.52 + 0.48 * s.vfxBrightness;
    }

    // Player Under-Craft Energy: Crisp Twin Thruster Plumes & Forward Lance Shimmer (zero hazy fog blob)
    const p = sim.player;
    const pc = theme.playerColor;
    const pHull = theme.playerHull;
    const cosA = Math.cos(p.angle);
    const sinA = Math.sin(p.angle);
    const speedNorm = Math.min(1, Math.hypot(p.vx, p.vy) / 340);
    const isDashing = p.dashTimer > 0;
    const odFrac = sim.overdriveCharge * 0.01;
    const chainNorm = Math.min(1, sim.chainCount / 96);

    // Subtle forward lance shimmer when pierce build is upgraded or overdrive is active
    if (sim.build.pierce >= 2 || sim.overdriveActive) {
      const lx = p.x + cosA * 22;
      const ly = p.y + sinA * 22;
      const lanceCol = sim.overdriveActive ? theme.overdriveAura : theme.bulletPierce;
      this.pushInstance(lx, ly, 28, 7.2, p.angle, 2.0, 0, 0, lanceCol[0], lanceCol[1], lanceCol[2], 0.44);
    }

    // Hull-Specific Layer 1 (Additive): Dynamic Propulsion Exhaust Plumes, Charge Coils & Levitation Tethers
    const speedMag = Math.hypot(p.vx, p.vy);
    const dynamicFlutter = 1.0 + 0.09 * Math.sin(sim.simTime * 52.0) + 0.06 * Math.cos(sim.simTime * 31.0);
    const plumeLen = (22 + speedNorm * 28 + (isDashing ? 30 : 0) + (sim.overdriveActive ? 12 : 0)) * dynamicFlutter;
    const plumeWid = (10.0 + speedNorm * 3.0 + (isDashing ? 4.4 : 0)) * (0.94 + 0.06 * dynamicFlutter);
    const thrustAlpha = Math.min(1.0, 0.66 + speedNorm * 0.24 + (isDashing ? 0.16 : 0) + (speedMag > 10 ? 0.05 : 0));
    const corePulse = 0.5 + 0.5 * Math.sin(sim.simTime * (5.2 + chainNorm * 7.5 + (sim.overdriveActive ? 6.0 : 0)));
    const coreSz = 16.5 + corePulse * 3.0 + chainNorm * 2.4 + (sim.overdriveActive ? 2.2 : 0);
    let coreX = p.x - cosA * 3.2;
    let coreY = p.y - sinA * 3.2;

    if (hullId === 'auroraX') {
      // AURORA-X: Twin vibrant cyan-violet ion vernier plumes + subtle scythe tip bloom
      const engX = -15.5 - plumeLen * 0.44;
      const engY = 14.5;
      this.pushInstance(
        p.x + engX * cosA - engY * sinA,
        p.y + engX * sinA + engY * cosA,
        plumeLen * 1.12,
        plumeWid * 0.92,
        p.angle - 0.11,
        12.0,
        0.4,
        0,
        0.28,
        1.25,
        1.55,
        thrustAlpha,
      );
      this.pushInstance(
        p.x + engX * cosA + engY * sinA,
        p.y + engX * sinA - engY * cosA,
        plumeLen * 1.12,
        plumeWid * 0.92,
        p.angle + 0.11,
        12.0,
        1.9,
        0,
        0.78,
        0.52,
        1.55,
        thrustAlpha,
      );
      const midX = -27.5 - plumeLen * 0.28;
      this.pushInstance(
        p.x + midX * cosA,
        p.y + midX * sinA,
        plumeLen * 0.78,
        plumeWid * 0.62,
        p.angle,
        12.0,
        2.7,
        0,
        0.48,
        0.92,
        1.5,
        thrustAlpha * 0.88,
      );
      coreX = p.x - cosA * 1.8;
      coreY = p.y - sinA * 1.8;
    } else if (hullId === 'heliosV') {
      // HELIOS-V: Heavy triple molten-amber HDR thrusters + blazing orange-gold plasma railgun coils!
      const midEngX = -26.5 - plumeLen * 0.48;
      this.pushInstance(
        p.x + midEngX * cosA,
        p.y + midEngX * sinA,
        plumeLen * 1.24,
        plumeWid * 1.38,
        p.angle,
        12.0,
        0.3,
        0,
        1.55,
        0.92,
        0.24,
        thrustAlpha * 1.05,
      );
      const wingEngX = -24.0 - plumeLen * 0.38;
      const wingEngY = 20.5;
      this.pushInstance(
        p.x + wingEngX * cosA - wingEngY * sinA,
        p.y + wingEngX * sinA + wingEngY * cosA,
        plumeLen * 0.92,
        plumeWid * 0.96,
        p.angle,
        12.0,
        1.4,
        0,
        1.45,
        0.68,
        0.18,
        thrustAlpha * 0.96,
      );
      this.pushInstance(
        p.x + wingEngX * cosA + wingEngY * sinA,
        p.y + wingEngX * sinA - wingEngY * cosA,
        plumeLen * 0.92,
        plumeWid * 0.96,
        p.angle,
        12.0,
        2.6,
        0,
        1.45,
        0.68,
        0.18,
        thrustAlpha * 0.96,
      );
      // Blazing HDR orange-gold plasma railgun charge coils glowing vividly between the twin prongs!
      const coilPulse = 0.72 + 0.28 * Math.sin(sim.simTime * 14.0);
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const cxLocal = 14.0 + cIdx * 7.8;
        this.pushInstance(
          p.x + cxLocal * cosA,
          p.y + cxLocal * sinA,
          16.5,
          5.2,
          p.angle + Math.PI * 0.5,
          2.0,
          1.0,
          0,
          1.65,
          0.95,
          0.22,
          (0.75 + 0.25 * coilPulse) * (1 - cIdx * 0.06),
        );
      }
      // Subtle molten plasma channel glow between prongs
      this.pushInstance(
        p.x + 21.0 * cosA,
        p.y + 21.0 * sinA,
        24,
        11,
        p.angle,
        2.0,
        1.0,
        0,
        1.45,
        0.62,
        0.14,
        0.38 + 0.18 * coilPulse,
      );
      coreX = p.x - cosA * 5.2;
      coreY = p.y - sinA * 5.2;
    } else if (hullId === 'hyperOmega') {
      // HYPER-OMEGA: Iridescent magenta-cyan geometric plasma wake + glowing HDR levitation tethers!
      const breathPx = 1.55 * Math.sin(sim.simTime * 3.8);
      const wakeX = -27.0 - plumeLen * 0.44;
      this.pushInstance(
        p.x + wakeX * cosA,
        p.y + wakeX * sinA,
        plumeLen * 1.18,
        plumeWid * 1.14,
        p.angle,
        12.0,
        0.5,
        0,
        1.35,
        0.52,
        1.55,
        thrustAlpha * 0.98,
      );
      const tetherY = 17.2 + breathPx * 0.6;
      this.pushInstance(
        p.x - tetherY * sinA,
        p.y + tetherY * cosA,
        12.5,
        4.4,
        p.angle + Math.PI * 0.5,
        2.0,
        1.0,
        0,
        0.48,
        1.35,
        1.65,
        0.86,
      );
      this.pushInstance(
        p.x + tetherY * sinA,
        p.y - tetherY * cosA,
        12.5,
        4.4,
        p.angle + Math.PI * 0.5,
        2.0,
        1.0,
        0,
        1.55,
        0.48,
        1.35,
        0.86,
      );
      coreX = p.x + cosA * 1.2;
      coreY = p.y + sinA * 1.2;
    } else if (hullId === 'valkyrieS') {
      // VALKYRIE-S: Twin broad catamaran ion-teal carrier engines + pulsing forward catapult bay lights
      const engX = -27.5 - plumeLen * 0.44;
      const engY = 17.5;
      this.pushInstance(
        p.x + engX * cosA - engY * sinA,
        p.y + engX * sinA + engY * cosA,
        plumeLen * 1.12,
        plumeWid * 1.16,
        p.angle,
        12.0,
        0.4,
        0,
        0.34,
        1.42,
        1.32,
        thrustAlpha,
      );
      this.pushInstance(
        p.x + engX * cosA + engY * sinA,
        p.y + engX * sinA - engY * cosA,
        plumeLen * 1.12,
        plumeWid * 1.16,
        p.angle,
        12.0,
        1.8,
        0,
        0.34,
        1.42,
        1.32,
        thrustAlpha,
      );
      // Forward catapult guide ticks glowing down the open launch bay
      const bayTick = (sim.simTime * 3.0) % 1.0;
      for (let bIdx = 0; bIdx < 3; bIdx++) {
        const bx = 6.0 + bIdx * 8.5 + bayTick * 4.5;
        this.pushInstance(
          p.x + bx * cosA,
          p.y + bx * sinA,
          12.0,
          3.4,
          p.angle + Math.PI * 0.5,
          2.0,
          0,
          0,
          0.38,
          1.45,
          1.55,
          0.52 - bIdx * 0.1,
        );
      }
      coreX = p.x - cosA * 7.5;
      coreY = p.y - sinA * 7.5;
    } else if (hullId === 'chronosK') {
      // CHRONOS-K: Focused sapphire-ice chronometric tail plume + dual temporal ripple shimmer
      const engX = -27.0 - plumeLen * 0.42;
      this.pushInstance(
        p.x + engX * cosA,
        p.y + engX * sinA,
        plumeLen * 1.14,
        plumeWid * 0.96,
        p.angle,
        12.0,
        0.6,
        0,
        0.42,
        1.25,
        1.65,
        thrustAlpha,
      );
      this.pushInstance(
        p.x,
        p.y,
        66,
        66,
        sim.simTime * 1.4,
        13.0,
        0,
        0,
        0.58,
        0.66,
        1.55,
        0.42,
      );
      coreX = p.x;
      coreY = p.y;
    } else if (hullId === 'reaperV') {
      // REAPER-V: Aggressive twin crimson-gold berserk afterburners (intensify as HP drops!)
      const missingHpRatio = Math.max(0, Math.min(1, 1 - p.hp / Math.max(1, p.maxHp)));
      const rageBoost = 1.0 + missingHpRatio * 0.55;
      const engX = -25.0 - plumeLen * 0.46 * rageBoost;
      const engY = 12.5;
      this.pushInstance(
        p.x + engX * cosA - engY * sinA,
        p.y + engX * sinA + engY * cosA,
        plumeLen * 1.18 * rageBoost,
        plumeWid * (1.02 + missingHpRatio * 0.3),
        p.angle - 0.08,
        12.0,
        0.3,
        0,
        1.65,
        0.32 + missingHpRatio * 0.35,
        0.46,
        thrustAlpha * 1.06,
      );
      this.pushInstance(
        p.x + engX * cosA + engY * sinA,
        p.y + engX * sinA - engY * cosA,
        plumeLen * 1.18 * rageBoost,
        plumeWid * (1.02 + missingHpRatio * 0.3),
        p.angle + 0.08,
        12.0,
        1.7,
        0,
        1.65,
        0.32 + missingHpRatio * 0.35,
        0.46,
        thrustAlpha * 1.06,
      );
      coreX = p.x - cosA * 3.5;
      coreY = p.y - sinA * 3.5;
    } else if (hullId === 'tempestR') {
      // TEMPEST-R: Twin angled storm-blue/gold high-voltage plasma vernier plumes + crackling fork arc bridge!
      const engX = -24.0 - plumeLen * 0.45;
      const engY = 13.5;
      this.pushInstance(
        p.x + engX * cosA - engY * sinA,
        p.y + engX * sinA + engY * cosA,
        plumeLen * 1.18,
        plumeWid * 0.96,
        p.angle - 0.08,
        12.0,
        0.4,
        0,
        0.24,
        1.18,
        1.65,
        thrustAlpha * 1.04,
      );
      this.pushInstance(
        p.x + engX * cosA + engY * sinA,
        p.y + engX * sinA - engY * cosA,
        plumeLen * 1.18,
        plumeWid * 0.96,
        p.angle + 0.08,
        12.0,
        1.9,
        0,
        0.56,
        0.72,
        1.65,
        thrustAlpha * 1.04,
      );
      // Crackling electric plasma arc bridge jumping between twin forward prongs (param 2.8 = jagged electric arc!)
      this.pushInstance(
        p.x + 18.0 * cosA,
        p.y + 18.0 * sinA,
        16.5,
        7.5,
        p.angle + Math.PI * 0.5,
        2.0,
        2.85,
        0.35,
        0.42,
        0.86,
        1.65,
        0.88,
      );
      this.pushInstance(
        p.x + 26.5 * cosA,
        p.y + 26.5 * sinA,
        14.0,
        6.2,
        p.angle + Math.PI * 0.5,
        2.0,
        2.9,
        0.4,
        0.95,
        0.86,
        0.38,
        0.78,
      );
      coreX = p.x - cosA * 4.5;
      coreY = p.y - sinA * 4.5;
    } else if (hullId === 'bastionM') {
      // BASTION-M: Broad central golden fortress booster + twin armored sponson emerald-gold thrusters!
      const midEngX = -28.0 - plumeLen * 0.44;
      this.pushInstance(
        p.x + midEngX * cosA,
        p.y + midEngX * sinA,
        plumeLen * 1.12,
        plumeWid * 1.46,
        p.angle,
        12.0,
        0.25,
        0,
        1.52,
        1.08,
        0.28,
        thrustAlpha * 1.02,
      );
      const spEngX = -22.5 - plumeLen * 0.36;
      const spEngY = 25.0;
      this.pushInstance(
        p.x + spEngX * cosA - spEngY * sinA,
        p.y + spEngX * sinA + spEngY * cosA,
        plumeLen * 0.86,
        plumeWid * 0.96,
        p.angle,
        12.0,
        1.3,
        0,
        0.26,
        1.42,
        0.92,
        thrustAlpha * 0.95,
      );
      this.pushInstance(
        p.x + spEngX * cosA + spEngY * sinA,
        p.y + spEngX * sinA - spEngY * cosA,
        plumeLen * 0.86,
        plumeWid * 0.96,
        p.angle,
        12.0,
        2.4,
        0,
        0.26,
        1.42,
        0.92,
        thrustAlpha * 0.95,
      );
      coreX = p.x - cosA * 1.5;
      coreY = p.y - sinA * 1.5;
    } else if (hullId === 'mirageN') {
      // MIRAGE-N: Twin gossamer violet-cyan butterfly prism exhaust plumes + spectral wing refraction shimmer
      const engX = -24.5 - plumeLen * 0.44;
      const engY = 10.5;
      this.pushInstance(
        p.x + engX * cosA - engY * sinA,
        p.y + engX * sinA + engY * cosA,
        plumeLen * 1.12,
        plumeWid * 0.88,
        p.angle - 0.14,
        12.0,
        0.5,
        0,
        1.38,
        0.48,
        1.62,
        thrustAlpha,
      );
      this.pushInstance(
        p.x + engX * cosA + engY * sinA,
        p.y + engX * sinA - engY * cosA,
        plumeLen * 1.12,
        plumeWid * 0.88,
        p.angle + 0.14,
        12.0,
        2.0,
        0,
        0.34,
        1.38,
        1.62,
        thrustAlpha,
      );
      coreX = p.x + cosA * 1.5;
      coreY = p.y + sinA * 1.5;
    } else if (hullId === 'novaX') {
      // NOVA-X: Singularity eclipse violet-gold central drive plume + counter-rotating accretion corona halo!
      const engX = -30.0 - plumeLen * 0.48;
      this.pushInstance(
        p.x + engX * cosA,
        p.y + engX * sinA,
        plumeLen * 1.24,
        plumeWid * 1.28,
        p.angle,
        12.0,
        0.7,
        0,
        1.18,
        0.38,
        1.65,
        thrustAlpha * 1.06,
      );
      this.pushInstance(
        p.x,
        p.y,
        58,
        58,
        -sim.simTime * 2.2,
        13.0,
        0,
        0,
        1.55,
        0.48,
        0.82,
        0.64,
      );
      coreX = p.x;
      coreY = p.y;
    } else {
      // PRISM-01: Vibrant HDR cyan-silver twin plasma thrusters
      const engLocalX = -19.5 - plumeLen * 0.46;
      const engOffsetY = 12.2;
      this.pushInstance(
        p.x + engLocalX * cosA - engOffsetY * sinA,
        p.y + engLocalX * sinA + engOffsetY * cosA,
        plumeLen * 1.06,
        plumeWid,
        p.angle,
        12.0,
        0.2,
        0,
        0.35,
        1.32,
        1.55,
        thrustAlpha,
      );
      this.pushInstance(
        p.x + engLocalX * cosA + engOffsetY * sinA,
        p.y + engLocalX * sinA - engOffsetY * cosA,
        plumeLen * 1.06,
        plumeWid,
        p.angle,
        12.0,
        1.7,
        0,
        0.35,
        1.32,
        1.55,
        thrustAlpha,
      );
    }

    // Graze Instantaneous High-Voltage Arc Flash (grazeFlashTimer > 0)
    if (grazeFlashTimer > 0.005) {
      const gf = Math.min(1.0, grazeFlashTimer * 4.5);
      const grazeAng = sim.simTime * 12.0;
      this.pushInstance(p.x, p.y, 82 + (1 - gf) * 26, 82 + (1 - gf) * 26, grazeAng, VFX_SHAPE_CRESCENT, 1.0, gf, 1.45, 1.25, 0.42, gf * 0.92);
      this.pushInstance(p.x, p.y, 76 + (1 - gf) * 20, 76 + (1 - gf) * 20, grazeAng + Math.PI, VFX_SHAPE_CRESCENT, 1.0, gf, 0.48, 1.42, 1.65, gf * 0.84);
      this.pushInstance(p.x, p.y, 68 + (1 - gf) * 34, 68 + (1 - gf) * 34, 0, 3.0, 0.06, gf, 1.0, 0.94, 0.56, gf * 0.78);
    }

    // Crisp HDR Core Bloom Accent (hull-signature glowing core radiance!)
    const bloomCoreR =
      hullId === 'heliosV' || hullId === 'reaperV' || hullId === 'novaX'
        ? 1.58
        : hullId === 'hyperOmega' || hullId === 'mirageN'
          ? 1.45
          : hullId === 'chronosK'
            ? 0.62
            : hullId === 'bastionM'
              ? 0.34
              : 0.35;
    const bloomCoreG =
      hullId === 'reaperV' || hullId === 'novaX'
        ? 0.42
        : hullId === 'heliosV'
          ? 1.05
          : hullId === 'hyperOmega' || hullId === 'mirageN'
            ? 1.18
            : hullId === 'bastionM'
              ? 1.56
              : hullId === 'chronosK' || hullId === 'tempestR'
                ? 1.28
                : 1.42;
    const bloomCoreB =
      hullId === 'heliosV'
        ? 0.28
        : hullId === 'reaperV'
          ? 0.54
          : hullId === 'bastionM'
            ? 1.02
            : hullId === 'valkyrieS'
              ? 1.42
              : 1.65;
    this.pushInstance(
      coreX,
      coreY,
      20 + corePulse * 5,
      20 + corePulse * 5,
      0,
      6.0,
      0,
      0,
      bloomCoreR,
      bloomCoreG,
      bloomCoreB,
      0.38 + chainNorm * 0.14 + odFrac * 0.12,
    );

    this.flushInstances(camX, camY, invHalfW, invHalfH, true);

    // L4 Focus Cutout in Emissive FBO:
    // 1) Soft 64px-radius dark spotlight cushion under Hero so stacked ultimates/black holes NEVER wash out the Hero or twin polarity rings!
    // 2) Pitch-black contours for enemy bullets & mines slice cleanly above all overlapping explosions/lasers!
    this.activeAlphaScale = 1.0;
    this.activeRgbScale = 1.0;
    this.pushInstance(p.x, p.y, 128, 128, 0, 6.0, 0, 0, 0.008, 0.01, 0.018, 0.62);
    this.pushEnemyBulletSolids(sim, extras, minX, maxX, minY, maxY, true);
    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Return to Scene FBO for razor-sharp Hero Craft, Dark-Rimmed Enemy Bullets & crisp tactical rings/indicators
    this.post.resumeScene();

    // Pass 4: Alpha-Blended 3D Faceted Metallic/Crystalline Ship Skin (All 11 Hulls!) + Knife-Sharp Dark-Outlined Enemy Bullets
    // 4.0. Subtle 64px-radius dark escort spotlight directly under the Hero hull so overlapping enemies never camouflage the ship
    this.pushInstance(p.x, p.y, 128, 128, 0, 6.0, 0, 0, 0.008, 0.01, 0.018, 0.38);
    // 4a. Deep faceted metallic/crystalline armored hull body
    this.pushInstance(p.x, p.y, craftW, craftH, p.angle, hullShape, 0.0, p.hitFlash, pHull[0], pHull[1], pHull[2], 0.99);

    // 4b. Directional metallic/iridescent bevel trim & structural armor details
    this.pushInstance(p.x, p.y, craftW, craftH, p.angle, hullShape, 1.0, p.hitFlash, pTrim[0], pTrim[1], pTrim[2], 1.0);

    // 4c-4e. Hull-Specific Structural Canopy, Accents & Luminous Reactor Core
    if (hullId === 'auroraX') {
      // Elongated faceted metallic canopy + razor cyan scythe tip glints + electric-cyan core
      this.pushInstance(p.x + cosA * 3.0, p.y + sinA * 3.0, 26, 9.5, p.angle, 9.0, 1.0, p.hitFlash, 0.76, 0.88, 1.0, 0.96);
      const scX = craftW * 0.44;
      const scY = craftH * 0.22;
      this.pushInstance(p.x + scX * cosA - scY * sinA, p.y + scX * sinA + scY * cosA, 12, 5.4, p.angle, 5.0, 0, p.hitFlash, 0.34, 1.38, 1.55, 0.98);
      this.pushInstance(p.x + scX * cosA + scY * sinA, p.y + scX * sinA - scY * cosA, 12, 5.4, p.angle, 5.0, 0, p.hitFlash, 0.34, 1.38, 1.55, 0.98);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.18,
        coreSz * 0.72,
        p.angle,
        5.0,
        0,
        Math.max(p.hitFlash, 0.35 + corePulse * 0.3),
        0.48,
        1.42,
        1.65,
        1.0,
      );
    } else if (hullId === 'heliosV') {
      // Blazing orange-gold railgun strips + metallic shoulder chevrons + molten solar-gold reactor ring & white-gold core!
      const railY = craftH * 0.185;
      const railX = craftW * 0.16;
      this.pushInstance(p.x + railX * cosA - railY * sinA, p.y + railX * sinA + railY * cosA, 32, 4.8, p.angle, 2.0, 0, p.hitFlash, 1.55, 0.92, 0.22, 0.98);
      this.pushInstance(p.x + railX * cosA + railY * sinA, p.y + railX * sinA - railY * cosA, 32, 4.8, p.angle, 2.0, 0, p.hitFlash, 1.55, 0.92, 0.22, 0.98);
      const shX = -craftW * 0.14;
      const shY = craftH * 0.36;
      this.pushInstance(p.x + shX * cosA - shY * sinA, p.y + shX * sinA + shY * cosA, 12.5, 6.4, p.angle, 5.0, 0, p.hitFlash, 1.0, 0.78, 0.34, 0.95);
      this.pushInstance(p.x + shX * cosA + shY * sinA, p.y + shX * sinA - shY * cosA, 12.5, 6.4, p.angle, 5.0, 0, p.hitFlash, 1.0, 0.78, 0.34, 0.95);
      // Armored forged-gold central reactor ring + radiant white-gold core
      this.pushInstance(coreX, coreY, 23, 23, p.angle + sim.simTime * 0.9, 8.0, 1.0, p.hitFlash, 1.0, 0.72, 0.24, 0.98);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 0.98,
        coreSz * 0.98,
        -sim.simTime * 2.2,
        9.0,
        1.0,
        Math.max(p.hitFlash, 0.45 + corePulse * 0.32),
        1.65,
        1.32,
        0.58,
        1.0,
      );
    } else if (hullId === 'hyperOmega') {
      // Rotating iridescent halo ring + magenta/cyan crystal wing nodes + blinding incandescent white star-core!
      const breathPx = 1.55 * Math.sin(sim.simTime * 3.8);
      const bxPx = 0.88 * Math.cos(sim.simTime * 3.8);
      this.pushInstance(coreX, coreY, 45, 45, sim.simTime * 1.15, 13.0, 0, p.hitFlash, 1.15, 0.56, 1.45, 0.95);
      this.pushInstance(coreX, coreY, 35, 35, -sim.simTime * 0.85, 3.0, 0.055, p.hitFlash, 0.52, 1.38, 1.55, 0.86);
      const finX = -2.2 + bxPx;
      const finY = 26.2 + breathPx;
      this.pushInstance(p.x + finX * cosA - finY * sinA, p.y + finX * sinA + finY * cosA, 13, 6.5, p.angle, 5.0, 0, p.hitFlash, 0.42, 1.38, 1.55, 0.98);
      this.pushInstance(p.x + finX * cosA + finY * sinA, p.y + finX * sinA - finY * cosA, 13, 6.5, p.angle, 5.0, 0, p.hitFlash, 1.45, 0.42, 1.25, 0.98);
      // Blinding incandescent pure-white star-core
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.16,
        coreSz * 1.16,
        p.angle + sim.simTime * 1.8,
        9.0,
        1.0,
        Math.max(p.hitFlash, 0.65 + corePulse * 0.35),
        1.85,
        1.82,
        1.95,
        1.0,
      );
    } else if (hullId === 'valkyrieS') {
      // VALKYRIE-S: Central octagonal drone landing pad ring + dual deck beacon strips + sky-cyan command core
      const deckY = craftH * 0.23;
      const deckX = craftW * 0.14;
      this.pushInstance(p.x + deckX * cosA - deckY * sinA, p.y + deckX * sinA + deckY * cosA, 34, 4.4, p.angle, 2.0, 0, p.hitFlash, 0.42, 1.45, 1.38, 0.98);
      this.pushInstance(p.x + deckX * cosA + deckY * sinA, p.y + deckX * sinA - deckY * cosA, 34, 4.4, p.angle, 2.0, 0, p.hitFlash, 0.42, 1.45, 1.38, 0.98);
      this.pushInstance(coreX, coreY, 22, 22, p.angle + sim.simTime * 0.8, 13.0, 0, p.hitFlash, 0.88, 0.98, 1.0, 0.96);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 0.92,
        coreSz * 0.92,
        p.angle,
        8.0,
        1.0,
        Math.max(p.hitFlash, 0.38 + corePulse * 0.3),
        0.38,
        1.48,
        1.42,
        1.0,
      );
    } else if (hullId === 'chronosK') {
      // CHRONOS-K: Twin counter-rotating celestial astrolabe rings + ice-white temporal prism core
      this.pushInstance(coreX, coreY, 54, 54, sim.simTime * 1.05, 13.0, 0, p.hitFlash, 0.44, 1.35, 1.6, 0.92);
      this.pushInstance(coreX, coreY, 36, 36, -sim.simTime * 1.55, 13.0, 0, p.hitFlash, 1.0, 0.86, 0.48, 0.9);
      this.pushInstance(p.x + cosA * 18, p.y + sinA * 18, 18, 6.2, p.angle, 5.0, 0, p.hitFlash, 0.65, 1.45, 1.65, 0.98);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.08,
        coreSz * 1.08,
        p.angle + sim.simTime * 2.1,
        9.0,
        1.0,
        Math.max(p.hitFlash, 0.5 + corePulse * 0.35),
        1.25,
        1.55,
        1.85,
        1.0,
      );
    } else if (hullId === 'reaperV') {
      // REAPER-V: Crimson-gold scythe blade flares + angry obsidian visor + pulsing berserk blood-gold reactor core
      const tipX = craftW * 0.42;
      const tipY = craftH * 0.21;
      this.pushInstance(p.x + tipX * cosA - tipY * sinA, p.y + tipX * sinA + tipY * cosA, 15, 5.2, p.angle - 0.22, 5.0, 0, p.hitFlash, 1.65, 1.15, 0.28, 0.98);
      this.pushInstance(p.x + tipX * cosA + tipY * sinA, p.y + tipX * sinA - tipY * cosA, 15, 5.2, p.angle + 0.22, 5.0, 0, p.hitFlash, 1.65, 1.15, 0.28, 0.98);
      this.pushInstance(p.x + cosA * 7.5, p.y + sinA * 7.5, 22, 9.0, p.angle, 7.0, 0.95, p.hitFlash, 1.45, 0.26, 0.44, 0.98);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.06,
        coreSz * 1.06,
        -sim.simTime * 2.6,
        5.0,
        0,
        Math.max(p.hitFlash, 0.42 + corePulse * 0.36),
        1.72,
        0.34,
        0.48,
        1.0,
      );
    } else if (hullId === 'tempestR') {
      // TEMPEST-R: Twin energized fork tip nodes + chrome cockpit visor + crackling blue-gold storm core
      const tipX = craftW * 0.44;
      const tipY = craftH * 0.135;
      this.pushInstance(p.x + tipX * cosA - tipY * sinA, p.y + tipX * sinA + tipY * cosA, 13.5, 5.2, p.angle, 5.0, 0, p.hitFlash, 1.55, 1.38, 0.42, 0.98);
      this.pushInstance(p.x + tipX * cosA + tipY * sinA, p.y + tipX * sinA - tipY * cosA, 13.5, 5.2, p.angle, 5.0, 0, p.hitFlash, 1.55, 1.38, 0.42, 0.98);
      this.pushInstance(p.x + cosA * 3.5, p.y + sinA * 3.5, 22, 8.8, p.angle, 9.0, 1.0, p.hitFlash, 0.62, 0.94, 1.0, 0.96);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.05,
        coreSz * 0.85,
        p.angle + sim.simTime * 2.8,
        5.0,
        0,
        Math.max(p.hitFlash, 0.4 + corePulse * 0.32),
        0.42,
        1.38,
        1.72,
        1.0,
      );
    } else if (hullId === 'bastionM') {
      // BASTION-M: 4 glowing external gold turret muzzle nodes + armored octagonal emerald shield core & guard ring!
      const inX = craftW * 0.45;
      const inY = craftH * 0.17;
      const outX = craftW * 0.39;
      const outY = craftH * 0.37;
      this.pushInstance(p.x + inX * cosA - inY * sinA, p.y + inX * sinA + inY * cosA, 10, 5.6, p.angle, 5.0, 0, p.hitFlash, 1.65, 1.32, 0.42, 0.98);
      this.pushInstance(p.x + inX * cosA + inY * sinA, p.y + inX * sinA - inY * cosA, 10, 5.6, p.angle, 5.0, 0, p.hitFlash, 1.65, 1.32, 0.42, 0.98);
      this.pushInstance(p.x + outX * cosA - outY * sinA, p.y + outX * sinA + outY * cosA, 10, 5.6, p.angle, 5.0, 0, p.hitFlash, 1.65, 1.32, 0.42, 0.98);
      this.pushInstance(p.x + outX * cosA + outY * sinA, p.y + outX * sinA - outY * cosA, 10, 5.6, p.angle, 5.0, 0, p.hitFlash, 1.65, 1.32, 0.42, 0.98);
      this.pushInstance(coreX, coreY, 26, 26, p.angle + sim.simTime * 0.75, 8.0, 1.0, p.hitFlash, 0.24, 0.94, 0.64, 0.98);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 0.96,
        coreSz * 0.96,
        -sim.simTime * 1.4,
        9.0,
        1.0,
        Math.max(p.hitFlash, 0.42 + corePulse * 0.3),
        0.38,
        1.65,
        1.08,
        1.0,
      );
    } else if (hullId === 'mirageN') {
      // MIRAGE-N: Floating refracting light-rhombi glints + prism wing focal nodes + holographic orchid-cyan core
      const fY = 26.5 + 1.2 * Math.sin(sim.simTime * 4.2);
      const fX = 26.5 + 0.8 * Math.cos(sim.simTime * 4.2);
      this.pushInstance(p.x + fX * cosA - fY * sinA, p.y + fX * sinA + fY * cosA, 12.5, 7.2, p.angle, 5.0, 0, p.hitFlash, 0.36, 1.48, 1.68, 0.98);
      this.pushInstance(p.x + fX * cosA + fY * sinA, p.y + fX * sinA - fY * cosA, 12.5, 7.2, p.angle, 5.0, 0, p.hitFlash, 1.58, 0.56, 1.68, 0.98);
      this.pushInstance(p.x + cosA * 12, p.y + sinA * 12, 22, 6.8, p.angle, 9.0, 1.0, p.hitFlash, 0.88, 0.78, 1.0, 0.96);
      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.08,
        coreSz * 0.84,
        p.angle + sim.simTime * 1.6,
        5.0,
        0,
        Math.max(p.hitFlash, 0.46 + corePulse * 0.32),
        1.48,
        0.78,
        1.78,
        1.0,
      );
    } else if (hullId === 'novaX') {
      // NOVA-X: Blazing rotating gold-magenta event horizon ring + pitch-black singularity center pit + crown prow beacon!
      this.pushInstance(p.x + cosA * 31, p.y + sinA * 31, 13, 6.4, p.angle, 5.0, 0, p.hitFlash, 1.68, 1.36, 0.48, 0.98);
      this.pushInstance(coreX, coreY, 28, 28, sim.simTime * 2.8, 13.0, 0, p.hitFlash, 1.68, 1.24, 0.42, 0.96);
      this.pushInstance(coreX, coreY, 21, 21, -sim.simTime * 3.4, 3.0, 0.14, p.hitFlash, 1.62, 0.34, 0.72, 0.95);
      // Deep obsidian singularity event horizon center
      this.pushInstance(coreX, coreY, 13.5, 13.5, 0, 6.0, 0, p.hitFlash * 0.4, 0.02, 0.006, 0.04, 0.99);
    } else {
      // PRISM-01: Brushed metallic-white nose ridge + cyan-emerald wingtip nodes + glowing cyan-emerald crystal core
      const spineX = p.x + cosA * 6.0;
      const spineY = p.y + sinA * 6.0;
      this.pushInstance(spineX, spineY, 28, 15, p.angle, 7.0, 0.95, p.hitFlash, 0.82, 0.96, 1.0, 0.96);

      const tipLocalX = -22.5;
      const tipLocalY = 20.5;
      this.pushInstance(
        p.x + tipLocalX * cosA - tipLocalY * sinA,
        p.y + tipLocalX * sinA + tipLocalY * cosA,
        10.5,
        7.2,
        p.angle,
        5.0,
        0,
        p.hitFlash,
        0.32,
        1.32,
        1.18,
        0.98,
      );
      this.pushInstance(
        p.x + tipLocalX * cosA + tipLocalY * sinA,
        p.y + tipLocalX * sinA - tipLocalY * cosA,
        10.5,
        7.2,
        p.angle,
        5.0,
        0,
        p.hitFlash,
        0.32,
        1.32,
        1.18,
        0.98,
      );

      this.pushInstance(
        coreX,
        coreY,
        coreSz * 1.06,
        coreSz * 1.06,
        p.angle + sim.simTime * (1.4 + chainNorm * 2.8),
        9.0,
        1.0,
        Math.max(p.hitFlash, 0.32 + corePulse * 0.28),
        0.36,
        1.48,
        1.38,
        1.0,
      );
    }

    // Dark-Outlined Knife-Sharp Enemy Bullets & Prism Mine Cores (Alpha-Blended in Scene FBO for true black contour!)
    this.pushEnemyBulletSolids(sim, extras, minX, maxX, minY, maxY, false);

    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Pass 5: Crisp Geometric Rings & Tactical World Indicators (Build Halo, Phase Shield Layers, Invuln Double-Ring, Boss World Ring, Aim Ticks, Reticle & Live Lasers)
    const haloCol = sim.overdriveActive ? theme.overdriveAura : pTrim;
    const haloAlpha = sim.overdriveActive ? 0.5 : 0.22 + odFrac * 0.2;
    this.pushInstance(
      p.x,
      p.y,
      82,
      82,
      sim.simTime * 0.65,
      13.0,
      0,
      0,
      haloCol[0],
      haloCol[1],
      haloCol[2],
      haloAlpha,
    );
    if (sim.build.blades >= 2 || sim.overdriveActive) {
      this.pushInstance(
        p.x,
        p.y,
        96,
        96,
        -sim.simTime * 0.45,
        13.0,
        0,
        0,
        theme.bladeColor[0],
        theme.bladeColor[1],
        theme.bladeColor[2],
        sim.overdriveActive ? 0.38 : 0.2,
      );
    }

    // Bipolar Phase Twin-Arc Ring around Player Craft (POLARITY_SOLAR = Molten Gold / POLARITY_ASTRAL = Ice Cyan)
    if (playerPolarity === POLARITY_SOLAR || playerPolarity === POLARITY_ASTRAL) {
      const isSolar = playerPolarity === POLARITY_SOLAR;
      const polDia = 88;
      const polSpin = sim.simTime * (isSolar ? 1.35 : -1.35);
      const pr = isSolar ? 1.0 : 0.16;
      const pg = isSolar ? 0.68 : 0.88;
      const pb = isSolar ? 0.16 : 1.0;
      const sr = isSolar ? 1.0 : 0.22;
      const sg = isSolar ? 0.26 : 0.48;
      const sb = isSolar ? 0.14 : 1.0;
      // Outer crisp dual-arc phase ring
      this.pushInstance(p.x, p.y, polDia, polDia, polSpin, SHAPE_PROGRESS_ARC, -2, 0.28, pr, pg, pb, 0.82);
      // Inner subtle complementary sheen arc
      this.pushInstance(p.x, p.y, polDia * 0.86, polDia * 0.86, -polSpin * 1.2 + Math.PI * 0.5, SHAPE_PROGRESS_ARC, -2, 0.1, sr, sg, sb, 0.48);
      // Two opposing luminous phase crystal tips on the twin arcs
      const tipR = polDia * 0.47;
      for (let k = 0; k < 2; k++) {
        const ta = polSpin + k * Math.PI;
        this.pushInstance(
          p.x + Math.cos(ta) * tipR,
          p.y + Math.sin(ta) * tipR,
          12.0,
          8.5,
          ta + Math.PI * 0.5,
          5.0,
          0,
          0.3,
          pr,
          pg,
          pb,
          0.95,
        );
      }
    }

    // Bipolar Phase-Shift Instant Dual-Tone Refractive Ripple Wave (polarityShiftFlashTimer > 0)
    if (polarityShiftFlashTimer > 0.004) {
      const prog = Math.max(0, Math.min(1, 1 - polarityShiftFlashTimer / 0.34));
      const fade = Math.max(0, Math.min(1, polarityShiftFlashTimer * 3.2));
      const isSolar = playerPolarity === POLARITY_SOLAR;
      const waveDia = 76 + prog * 176;
      // Primary refractive wave in NEW polarity color
      this.pushInstance(
        p.x,
        p.y,
        waveDia,
        waveDia,
        sim.simTime * 3.0,
        3.0,
        0.072,
        0.35,
        isSolar ? 1.0 : 0.18,
        isSolar ? 0.76 : 0.9,
        isSolar ? 0.2 : 1.0,
        fade * 0.92,
      );
      // Inner dual-tone opposing-polarity refractive echo ring
      this.pushInstance(
        p.x,
        p.y,
        waveDia * 0.78,
        waveDia * 0.78,
        -sim.simTime * 3.6,
        3.0,
        0.048,
        0.2,
        isSolar ? 0.22 : 1.0,
        isSolar ? 0.84 : 0.38,
        isSolar ? 1.0 : 0.18,
        fade * 0.72,
      );
      // Two sharp opposing phase-shift crescent glints
      const ca = sim.simTime * 8.0;
      this.pushInstance(p.x, p.y, waveDia * 0.92, waveDia * 0.92, ca, VFX_SHAPE_CRESCENT, 1.0, fade * 0.4, isSolar ? 1.0 : 0.2, isSolar ? 0.65 : 0.88, isSolar ? 0.18 : 1.0, fade * 0.78);
      this.pushInstance(p.x, p.y, waveDia * 0.92, waveDia * 0.92, ca + Math.PI, VFX_SHAPE_CRESCENT, 1.0, fade * 0.4, isSolar ? 1.0 : 0.28, isSolar ? 0.28 : 0.52, isSolar ? 0.2 : 1.0, fade * 0.72);
    }

    // Phase Shield Layers Ring & Orbiting Crystalline Ward Pips (phaseShieldLayers > 0)
    if (phaseShieldLayers > 0) {
      const shDia = 98;
      this.pushInstance(
        p.x,
        p.y,
        shDia,
        shDia,
        -sim.simTime * 0.85,
        SHAPE_PROGRESS_ARC,
        -phaseShieldLayers,
        0.2,
        0.46,
        0.96,
        1.0,
        0.66,
      );
      const orbitR = shDia * 0.51;
      for (let k = 0; k < phaseShieldLayers; k++) {
        const wa = sim.simTime * 1.55 + (k / phaseShieldLayers) * Math.PI * 2;
        this.pushInstance(
          p.x + Math.cos(wa) * orbitR,
          p.y + Math.sin(wa) * orbitR,
          10.5,
          10.5,
          wa + Math.PI * 0.5,
          5.0,
          0,
          0.35,
          0.74,
          0.99,
          1.0,
          0.95,
        );
      }
    }

    if (p.invulnTimer > 0) {
      const shieldPulse = 0.5 + 0.5 * Math.sin(sim.simTime * 18.0);
      const fadeOut = Math.min(1, p.invulnTimer * 3.2);
      const sDia = 84 + shieldPulse * 4;
      // Crisp geometric double-ring invulnerability barrier (zero white fog obscuring the ship)
      this.pushInstance(
        p.x,
        p.y,
        sDia,
        sDia,
        0,
        3.0,
        0.042,
        0,
        0.48 + 0.32 * shieldPulse,
        0.95,
        1.0,
        (0.66 + 0.2 * shieldPulse) * fadeOut,
      );
      // Counter-rotating thin segmented inner energy shield lattice
      this.pushInstance(
        p.x,
        p.y,
        74,
        74,
        -sim.simTime * 3.0,
        13.0,
        0,
        0,
        pc[0],
        pc[1],
        pc[2],
        0.58 * fadeOut,
      );
    }

    // L4 Sharp Muzzle Flash Starburst (muzzleFlashTimer > 0): crisp short theme/polarity glint right at gun prow!
    if (muzzleFlashTimer > 0.003) {
      const mf = Math.min(1.0, muzzleFlashTimer / 0.065);
      const isSolarPol = playerPolarity === POLARITY_SOLAR;
      const isAstralPol = playerPolarity === POLARITY_ASTRAL;
      const mfR = isSolarPol ? 1.0 : isAstralPol ? 0.24 : pTrim[0];
      const mfG = isSolarPol ? 0.8 : isAstralPol ? 0.94 : pTrim[1];
      const mfB = isSolarPol ? 0.26 : isAstralPol ? 1.0 : pTrim[2];
      const coreR = isSolarPol ? 1.0 : isAstralPol ? 0.84 : pCore[0];
      const coreG = isSolarPol ? 0.96 : isAstralPol ? 1.0 : pCore[1];
      const coreB = isSolarPol ? 0.78 : isAstralPol ? 1.0 : pCore[2];
      const muzzleX = p.x + cosA * 33;
      const muzzleY = p.y + sinA * 33;
      const starSz = 18 + 20 * mf;
      this.pushInstance(muzzleX, muzzleY, starSz, starSz, p.angle + mf * 0.38, VFX_SHAPE_STARBURST, 1.45, mf * 0.5, mfR * 1.35, mfG * 1.35, mfB * 1.38, 0.95 * mf);
      this.pushInstance(
        p.x + cosA * (38 + 8 * mf),
        p.y + sinA * (38 + 8 * mf),
        24 + 26 * mf,
        5.5 + 5.5 * mf,
        p.angle,
        SHAPE_LIGHT_NEEDLE,
        1.15,
        0,
        coreR * 1.3,
        coreG * 1.3,
        coreB * 1.3,
        0.92 * mf,
      );
      this.pushInstance(muzzleX, muzzleY, 15 * mf, 8 * mf, p.angle + Math.PI * 0.5, 5.0, 0, mf * 0.4, coreR * 1.25, coreG * 1.25, coreB * 1.25, 0.86 * mf);
    }

    // L4 Perfect Dash Visual Climax (perfectDashFlashTimer > 0): sharp dual-layer cyan-gold prism expanding rings + aurora starburst!
    if (perfectDashFlashTimer > 0.004) {
      const pdFade = Math.min(1.0, perfectDashFlashTimer / 0.22);
      const pdProg = 1.0 - Math.min(1.0, perfectDashFlashTimer / 0.36);
      const outerDia = 76 + pdProg * 144;
      const innerDia = 58 + pdProg * 112;
      // Outer razor cyan prism expanding ring
      this.pushInstance(p.x, p.y, outerDia, outerDia, sim.simTime * 3.8, 3.0, 0.048, pdFade * 0.55, 0.22, 0.96, 1.0, pdFade * 0.95);
      // Inner counter-rotating gold hexagonal prism ring
      this.pushInstance(p.x, p.y, innerDia, innerDia, -sim.simTime * 5.0, VFX_SHAPE_HEX_RING, 0.11, pdFade * 0.45, 1.0, 0.84, 0.28, pdFade * 0.92);
      // High-contrast brief aurora starburst + inner golden cross-flare
      const sbAlpha = pdFade * pdFade;
      const sbDia = 94 + (1 - pdFade) * 34;
      this.pushInstance(p.x, p.y, sbDia, sbDia, sim.simTime * 4.5, VFX_SHAPE_STARBURST, 1.35, pdFade * 0.6, 0.42, 0.98, 1.0, sbAlpha * 0.92);
      this.pushInstance(p.x, p.y, sbDia * 0.68, sbDia * 0.68, -sim.simTime * 5.2 + Math.PI * 0.25, VFX_SHAPE_STARBURST, 1.4, pdFade * 0.5, 1.0, 0.9, 0.46, sbAlpha * 0.88);
      if (pdFade > 0.35) {
        const cAng = p.angle + sim.simTime * 7.0;
        this.pushInstance(p.x, p.y, innerDia * 0.95, innerDia * 0.95, cAng, VFX_SHAPE_CRESCENT, 1.0, pdFade * 0.5, 0.24, 0.96, 1.0, pdFade * 0.78);
        this.pushInstance(p.x, p.y, innerDia * 0.95, innerDia * 0.95, cAng + Math.PI, VFX_SHAPE_CRESCENT, 1.0, pdFade * 0.5, 1.0, 0.82, 0.26, pdFade * 0.76);
      }
    }

    // World-Space Boss Phase & Shield Segmented Ring + L4 Boss Stagger Exposed Weak-Point Crosshair Ring
    if (sim.activeCoreIndex >= 0 && sim.activeCoreIndex < eCount) {
      this.pushBossWorldRing(sim, theme, minX, maxX, minY, maxY, bossStaggerTimer);
    }

    // Faint directional aim guide ticks + crisp target-lock (auto-aim) or manual cursor reticle
    if (sim.mode === 'playing') {
      for (let t = 1; t <= 4; t++) {
        const dist = 48 + t * 34;
        const tickAlpha = input.autoAim ? 0.28 - t * 0.045 : 0.36 - t * 0.055;
        this.pushInstance(
          p.x + cosA * dist,
          p.y + sinA * dist,
          14 - t * 1.4,
          4.4,
          p.angle,
          2.0,
          0,
          0,
          pTrim[0],
          pTrim[1],
          pTrim[2],
          tickAlpha,
        );
      }

      if (input.autoAim) {
        if (sim.autoTargetActive) {
          const tx = sim.autoTargetX;
          const ty = sim.autoTargetY;
          const lockPulse = 1 + 0.08 * Math.sin(sim.simTime * 11.0);
          const lockDia = Math.max(40, sim.autoTargetRadius * 2.55) * lockPulse;
          this.pushInstance(tx, ty, lockDia, lockDia, sim.simTime * 2.2, 13.0, 0, 0, pTrim[0], pTrim[1], pTrim[2], 0.78);
          this.pushInstance(
            tx,
            ty,
            Math.max(18, sim.autoTargetRadius * 0.95),
            Math.max(18, sim.autoTargetRadius * 0.95),
            -sim.simTime * 2.6,
            9.0,
            -0.85,
            0,
            pCore[0],
            pCore[1],
            pCore[2],
            0.9,
          );
          this.pushInstance(tx, ty, 7.0, 7.0, 0, 6.0, 0, 0, pc[0], pc[1], pc[2], 0.88);
        }
      } else if (input.useMouseAim) {
        const rx = input.mouseWorldX;
        const ry = input.mouseWorldY;
        this.pushInstance(rx, ry, 32, 32, 0, 3.0, 0.11, 0, pTrim[0], pTrim[1], pTrim[2], 0.8);
        this.pushInstance(rx, ry, 15, 15, sim.simTime * 1.8, 9.0, -0.8, 0, pc[0], pc[1], pc[2], 0.88);
        this.pushInstance(rx, ry, 6.0, 6.0, 0, 6.0, 0, 0, pCore[0], pCore[1], pCore[2], 0.96);
      }
    }

    // Fallback Off-screen Boss Chevron (only when DamageOverlayRenderer is unavailable, preventing duplicate markers)
    if ((!this.damageOverlay || !this.damageOverlay.isAvailable) && sim.activeCoreIndex >= 0 && sim.activeCoreIndex < eCount) {
      const cx = ex[sim.activeCoreIndex];
      const cy = ey[sim.activeCoreIndex];
      const edgeMargin = 24 / zoom;
      if (
        cx < camX - halfW + edgeMargin ||
        cx > camX + halfW - edgeMargin ||
        cy < camY - halfH + edgeMargin ||
        cy > camY + halfH - edgeMargin
      ) {
        const ang = Math.atan2(cy - camY, cx - camX);
        const pad = 46 / zoom;
        const padX = Math.max(16, halfW - pad);
        const padY = Math.max(16, halfH - pad);
        const cosI = Math.cos(ang);
        const sinI = Math.sin(ang);
        const tx = Math.abs(cosI) > 0.001 ? padX / Math.abs(cosI) : 1e6;
        const ty = Math.abs(sinI) > 0.001 ? padY / Math.abs(sinI) : 1e6;
        const tEdge = Math.min(tx, ty);
        const ix = camX + cosI * tEdge;
        const iy = camY + sinI * tEdge;
        this.pushInstance(ix, iy, 30 / zoom, 24 / zoom, ang, 4.0, 0, 0.4, co[0], co[1], co[2], 0.94);
        this.pushInstance(ix, iy, 44 / zoom, 44 / zoom, 0, 3.0, 0.1, 0, ci[0], ci[1], ci[2], 0.68);
      }
    }

    // Threat-Clarity Guardrail: render enemy warning lasers, live Boss beams & projectile trails at 100% crisp contrast in Pass 5!
    if (s.threatClarity) {
      this.pushEnemyCombatInstances(sim, extras, minX, maxX, minY, maxY);
    }

    this.flushInstances(camX, camY, invHalfW, invHalfH, true);

    // Final Multi-Pass Composite: 4-Level Dual-Kawase HDR Bloom + Anamorphic Streaks + 10-Slot Space-Time Ripples (Theme Triad) + ACES Tonemap
    this.post.compositeToScreen(
      dt,
      sim.simTime,
      camX,
      camY,
      halfW * 2,
      halfH * 2,
      triad.a,
      triad.b,
      triad.c,
    );

    // Foreground 2D Transparent Overlay: Floating Combat Damage Numbers & Off-Screen Tactical Edge Pointers
    if (this.damageOverlay) {
      this.damageOverlay.render(
        simExt,
        theme,
        camX,
        camY,
        zoom,
        this.settings.showDamageNumbers ?? true,
        extras?.damageNumbers,
        extras?.arenaFeatures,
      );
    }
  }

  private pushArenaFeatureOpaque(
    features: ArenaFeaturePool,
    theme: ThemePalette,
    simTime: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    const count = features.count;
    const fx = features.x;
    const fy = features.y;
    const frad = features.radius;
    const fhp = features.hp;
    const fmaxHp = features.maxHp;
    const fkind = features.kind;
    const fstate = features.state;
    const fflags = features.flags;
    const fcr = features.colorR;
    const fcg = features.colorG;
    const fcb = features.colorB;
    const wireSign = theme.wireframeEnemies ? -1.0 : 1.0;

    for (let i = 0; i < count; i++) {
      const x = fx[i];
      const y = fy[i];
      const rad = frad[i];
      if (x + rad < minX || x - rad > maxX || y + rad < minY || y - rad > maxY) continue;

      const kind = fkind[i];
      const st = fstate[i];
      const hitFlash = (fflags[i] & FEATURE_FLAG_HIT_FLASH) !== 0 ? 0.78 : 0.0;
      const hpFrac = fmaxHp[i] > 0.001 ? Math.max(0.15, Math.min(1.0, fhp[i] / fmaxHp[i])) : 1.0;
      const r = fcr[i];
      const g = fcg[i];
      const b = fcb[i];

      if (kind === FEATURE_BEACON) {
        // Armored octagonal Resonance Beacon tower pylon + central crystal
        const pylonSz = Math.max(30, rad * 0.42);
        this.pushInstance(x, y, pylonSz, pylonSz, simTime * 0.35 + i, SHAPE_OCTAGON, wireSign * 0.95, hitFlash, r, g, b, 0.96);
        this.pushInstance(x, y, pylonSz * 0.48, pylonSz * 0.48, -simTime * 1.4, 5.0, 0, hitFlash, 0.92, 0.99, 1.0, 0.98);
      } else if (kind === FEATURE_REFRACT_PILLAR) {
        // High-refraction faceted hexagonal prism monolith (shows fracture when damaged!)
        const dia = rad * 2.02;
        this.pushInstance(x, y, dia, dia, i * 0.5236, 8.0, hpFrac * wireSign, hitFlash, r, g, b, 0.96);
        this.pushInstance(x, y, dia * 0.54, dia * 0.54, -simTime * 0.6 + i, 9.0, hpFrac, hitFlash * 0.9, 0.88, 0.98, 1.0, 0.94);
      } else if (kind === FEATURE_VOID_RIFT) {
        // Dark-violet swirling spatial tear vortex + hostile serrated crimson-violet hazard outer ring
        const dia = rad * 2.25;
        this.pushInstance(x, y, dia * 0.72, dia * 0.72, 0, 6.0, 0, 0, 0.03, 0.01, 0.06, 0.94);
        this.pushInstance(x, y, dia, dia, simTime * 0.6 + i, SHAPE_VOID_SWIRL, 0.65, hitFlash, r, g, b, 0.96);
        this.pushInstance(x, y, dia * 1.24, dia * 1.24, -simTime * 1.35 + i, SHAPE_RIFT_HAZARD_RING, 0, hitFlash, 1.0, 0.16, 0.38, 0.92);
      } else if (kind === FEATURE_DROP_POD && st === FEATURE_STATE_ACTIVE) {
        // Landed gold-white hexagonal Starport Supply Pod crate
        const dia = Math.max(40, rad * 1.75);
        this.pushInstance(x, y, dia, dia, Math.PI / 6, 8.0, hpFrac * wireSign, hitFlash, 1.0, 0.84, 0.34, 0.98);
        this.pushInstance(x, y, dia * 0.52, dia * 0.52, -simTime * 0.8, 0.0, hpFrac, hitFlash, 1.0, 0.97, 0.88, 0.96);
      }
    }
  }

  private pushArenaFeatureEmissive(
    features: ArenaFeaturePool,
    _theme: ThemePalette,
    simTime: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    const count = features.count;
    const fx = features.x;
    const fy = features.y;
    const frad = features.radius;
    const fhp = features.hp;
    const fmaxHp = features.maxHp;
    const fprog = features.progress;
    const ftimer = features.timer;
    const fmaxTimer = features.maxTimer;
    const faux = features.auxTimer;
    const fkind = features.kind;
    const fstate = features.state;
    const fflags = features.flags;
    const fcr = features.colorR;
    const fcg = features.colorG;
    const fcb = features.colorB;

    for (let i = 0; i < count; i++) {
      const x = fx[i];
      const y = fy[i];
      const rad = frad[i];
      if (x + rad * 1.8 < minX || x - rad * 1.8 > maxX || y + rad * 1.8 < minY || y - Math.max(rad * 1.8, 260) > maxY) continue;

      const kind = fkind[i];
      const st = fstate[i];
      const flags = fflags[i];
      const inside = (flags & FEATURE_FLAG_PLAYER_INSIDE) !== 0;
      const hitFlash = (flags & FEATURE_FLAG_HIT_FLASH) !== 0 ? 0.95 : 0.0;
      const highVal = (flags & FEATURE_FLAG_HIGH_VALUE) !== 0;
      const prog = Math.max(0, Math.min(1, fprog[i]));
      const r = fcr[i];
      const g = fcg[i];
      const b = fcb[i];

      if (kind === FEATURE_BEACON) {
        const zoneDia = rad * 2.0;
        const spinSpd = inside ? 2.6 : 0.75;
        // L1 Restrained Landmark Ring (0.38~0.55 idle, gracefully brightening up to 0.85 when player enters to capture!)
        this.pushInstance(x, y, zoneDia * 1.02, zoneDia * 1.02, 0, 6.0, 0, 0, 0.12, 0.94, 0.64, inside ? 0.22 : 0.08);
        const inwardCycle = (simTime * 0.72 + i * 0.31) % 1.0;
        const inwardDia = zoneDia * (1.0 - inwardCycle * 0.66);
        const inwardFade = Math.sin(inwardCycle * Math.PI);
        this.pushInstance(x, y, inwardDia, inwardDia, 0, 3.0, 0.022, 0, 0.24, 1.0, 0.74, (inside ? 0.74 : 0.42) * inwardFade);
        // Fine outer capture perimeter ring + real-time dual progress fill arc
        this.pushInstance(x, y, zoneDia, zoneDia, 0, 3.0, inside ? 0.03 : 0.018, 0, 0.22, 0.98, 0.78, inside ? 0.85 : 0.42);
        this.pushInstance(
          x,
          y,
          zoneDia * 1.05,
          zoneDia * 1.05,
          0,
          SHAPE_PROGRESS_ARC,
          prog,
          inside ? 0.4 : 0.08,
          inside ? 0.42 : 0.22,
          1.0,
          inside ? 0.76 : 0.86,
          inside ? 0.58 + prog * 0.27 : 0.38 + prog * 0.16,
        );
        this.pushInstance(x, y, zoneDia * 0.62, zoneDia * 0.62, simTime * spinSpd + i, 13.0, 0, 0, 0.28, 1.0, 0.78, inside ? 0.76 : 0.38);
        if (highVal) {
          this.pushInstance(x, y, 30, 30, simTime * 2.0, VFX_SHAPE_STARBURST, 1.3, 0, 1.0, 0.88, 0.38, inside ? 0.78 : 0.5);
        }
      } else if (kind === FEATURE_REFRACT_PILLAR) {
        const dia = rad * 2.12;
        const flare = Math.max(hitFlash, Math.min(1, faux[i] * 4.0));
        this.pushInstance(x, y, dia * 1.24, dia * 1.24, 0, 6.0, 0, 0, 0.34, 0.84, 1.0, 0.09 + flare * 0.18);
        this.pushInstance(x, y, dia, dia, i * 0.5236, VFX_SHAPE_HEX_RING, 0.085, flare, r * (1.05 + flare * 0.45), g * (1.05 + flare * 0.38), b * 1.18, 0.42 + flare * 0.43);
        if (flare > 0.08) {
          this.pushInstance(x, y, dia * 1.22, dia * 1.22, simTime * 6.0, VFX_SHAPE_STARBURST, 1.25, flare, 0.76, 0.98, 1.0, flare * 0.8);
        }
      } else if (kind === FEATURE_VOID_RIFT) {
        const dia = rad * 2.38;
        const hpOrTime =
          fmaxHp[i] > 0.001
            ? Math.max(0, Math.min(1, fhp[i] / fmaxHp[i]))
            : Math.max(0, Math.min(1, ftimer[i] / Math.max(0.01, fmaxTimer[i])));
        // Hostile crimson-violet serrated hazard ring + controlled dark purple warning aura
        this.pushInstance(x, y, dia * 1.28, dia * 1.28, 0, 6.0, 0, 0, 0.88, 0.08, 0.36, 0.22);
        this.pushInstance(x, y, dia * 1.22, dia * 1.22, -simTime * 1.35 + i, SHAPE_RIFT_HAZARD_RING, 0, hitFlash, 1.0, 0.16, 0.38, 0.78);
        this.pushInstance(x, y, dia, dia, simTime * 1.8 + i, 13.0, 0, hitFlash, r * 1.15, g * 1.08, b * 1.2, 0.56);
        this.pushInstance(x, y, dia * 1.34, dia * 1.34, 0, SHAPE_PROGRESS_ARC, hpOrTime, hitFlash, 1.0, 0.22, 0.48, 0.78);
      } else if (kind === FEATURE_SLIPSTREAM) {
        const dia = rad * 2.02;
        const onCooldown = st === FEATURE_STATE_COOLDOWN;
        if (onCooldown) {
          const cdProg = Math.max(0, Math.min(1, 1 - faux[i] / 6.0));
          this.pushInstance(x, y, dia, dia, 0, SHAPE_PROGRESS_ARC, cdProg, 0, 0.38, 0.64, 0.72, 0.34);
        } else {
          // L1 Restrained Slipstream Ring: fine dual counter-rotating rings (0.38~0.52 idle, zero glaring floor blob!)
          const pulse = 0.86 + 0.14 * Math.sin(simTime * 5.2 + i);
          this.pushInstance(x, y, dia * 1.14, dia * 1.14, 0, 6.0, 0, 0, 0.16, 0.96, 0.68, 0.1 * pulse);
          this.pushInstance(x, y, dia * 1.16, dia * 1.16, 0, 3.0, 0.02, 0, 0.28, 1.0, 0.72, 0.38 * pulse);
          this.pushInstance(x, y, dia, dia, simTime * 2.1 + i, 13.0, 0, 0, 0.24, 1.0, 0.82, 0.52);
          this.pushInstance(x, y, dia * 0.78, dia * 0.78, -simTime * 2.8 + i, 13.0, 0, 0, 1.0, 0.84, 0.32, 0.46);
          this.pushInstance(x, y, dia * 1.05, dia * 1.05, 0, 3.0, 0.022, 0, 0.34, 0.98, 0.88, 0.38);
          const chevR = rad * 0.56;
          for (let c = 0; c < 4; c++) {
            const ca = simTime * 2.4 + (c * Math.PI) * 0.5;
            this.pushInstance(
              x + Math.cos(ca) * chevR,
              y + Math.sin(ca) * chevR,
              13,
              10,
              ca + Math.PI * 0.5,
              4.0,
              0,
              0.2,
              c % 2 === 0 ? 0.36 : 1.0,
              c % 2 === 0 ? 1.0 : 0.86,
              c % 2 === 0 ? 0.86 : 0.34,
              0.54,
            );
          }
        }
      } else if (kind === FEATURE_DROP_POD) {
        const dia = rad * 2.08;
        if (st === FEATURE_STATE_TELEGRAPH) {
          // Orbital drop landing target reticle (restrained L1 0.40~0.55 rings)
          const pulse = 0.8 + 0.2 * Math.sin(simTime * 14.0);
          this.pushInstance(x, y, dia * 1.2, dia * 1.2, 0, 6.0, 0, 0, 1.0, 0.8, 0.26, 0.12 * pulse);
          this.pushInstance(x, y, dia, dia, 0, 3.0, 0.024, 0, 1.0, 0.84, 0.32, 0.44 * pulse);
          this.pushInstance(x, y, dia * 1.07, dia * 1.07, 0, SHAPE_PROGRESS_ARC, prog, 0.2, 1.0, 0.9, 0.44, 0.54);
          const lockDia = Math.max(18, dia * (1.0 - prog * 0.76));
          this.pushInstance(x, y, lockDia, lockDia, simTime * 3.2, 13.0, 0, 0, 0.45, 1.0, 0.68, 0.52);
          // Descending supply capsule light streak from orbit
          const dropY = y - (1.0 - prog) * 460;
          this.pushInstance(x, dropY - 90, 180, 11 + prog * 9, Math.PI * 0.5, 2.0, 1.0, 0, 1.0, 0.86, 0.4, 0.55);
          this.pushInstance(x, dropY, 22, 22, simTime * 8.0, VFX_SHAPE_STARBURST, 1.2, 0.3, 1.0, 0.96, 0.76, 0.72);
        } else if (st === FEATURE_STATE_ACTIVE) {
          const hpOrProg = fmaxHp[i] > 0.001 ? Math.max(0, Math.min(1, fhp[i] / fmaxHp[i])) : prog;
          const pillarPulse = 0.82 + 0.18 * Math.sin(simTime * 5.5 + i);
          // L1 Restrained Supply Pod: delicate ground ring (0.44~0.54) + slim translucent golden beacon pillar
          this.pushInstance(x, y, dia * 1.42, dia * 1.42, 0, 6.0, 0, 0, 1.0, 0.82, 0.28, 0.12 * pillarPulse);
          this.pushInstance(x, y, dia * 1.38, dia * 1.38, 0, 3.0, 0.022, 0, 0.36, 1.0, 0.66, 0.44 * pillarPulse);
          this.pushInstance(x, y - 116, 228, 18, Math.PI * 0.5, 2.0, 1.0, 0, 1.0, 0.82, 0.28, 0.36 * pillarPulse);
          this.pushInstance(x, y - 104, 200, 6.0, Math.PI * 0.5, 2.0, 0.0, 0, 1.0, 0.95, 0.62, 0.54 * pillarPulse);
          this.pushInstance(x, y, dia * 1.1, dia * 1.1, simTime * 1.4, 13.0, 0, hitFlash, 1.0, 0.86, 0.36, 0.5);
          this.pushInstance(x, y, dia * 1.24, dia * 1.24, 0, SHAPE_PROGRESS_ARC, hpOrProg, hitFlash, 0.45, 1.0, 0.68, 0.52);
          if (highVal) {
            this.pushInstance(x, y, 32, 32, -simTime * 2.5, VFX_SHAPE_STARBURST, 1.25, 0.25, 1.0, 0.92, 0.42, 0.56);
          }
        }
      }
    }
  }

  private pushBossCinematics(
    sim: GameSimulation,
    theme: ThemePalette,
    introTimer: number,
    introMax: number,
    introX: number,
    introY: number,
    deathTimer: number,
    deathX: number,
    deathY: number,
  ): void {
    const bossCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : theme.coreOuter;
    const ci = theme.coreInner;

    if (introTimer > 0) {
      const prog = 1 - Math.max(0, Math.min(1, introTimer / Math.max(0.1, introMax)));
      const inv = 1 - prog;
      // Swirling spatial tear core expanding as rings collapse inward
      this.pushInstance(introX, introY, 90 + prog * 110, 90 + prog * 110, sim.simTime * 2.2, SHAPE_VOID_SWIRL, 1.2, prog * 0.6, bossCol[0] * 1.3, bossCol[1] * 1.3, bossCol[2] * 1.3, 0.75 + prog * 0.25);

      // 3 rapidly collapsing nested prism convergence rings
      for (let k = 0; k < 3; k++) {
        const phase = (prog + k * 0.28) % 1.0;
        const ringDia = 48 + (1 - phase) * 390;
        this.pushInstance(introX, introY, ringDia, ringDia, sim.simTime * (k % 2 === 0 ? 1.8 : -2.2), k === 1 ? VFX_SHAPE_HEX_RING : 3.0, 0.055, prog, bossCol[0] * 1.35, bossCol[1] * 1.35, bossCol[2] * 1.35, phase * 0.92);
      }

      // Crosshair coordinate lock-on rays snapping inward to Boss spawn point
      const rayLen = 280 + inv * 440;
      const rayW = 5.0 + prog * 12.0;
      for (let aIdx = 0; aIdx < 4; aIdx++) {
        const ang = aIdx * (Math.PI * 0.25) + inv * 0.55;
        this.pushInstance(introX, introY, rayLen, rayW * (aIdx % 2 === 0 ? 1.0 : 0.55), ang, 2.0, 1.0, prog, bossCol[0] * 1.3, bossCol[1] * 1.3, bossCol[2] * 1.3, 0.42 + prog * 0.55);
      }

      // Blazing singularity flash right before Boss materializes
      if (prog > 0.65) {
        const f = (prog - 0.65) / 0.35;
        const flareDia = 60 + f * 180;
        this.pushInstance(introX, introY, flareDia, flareDia, sim.simTime * 7.0, VFX_SHAPE_STARBURST, 1.3, 0.6, ci[0] * 1.6, ci[1] * 1.6, ci[2] * 1.6, f);
      }
    }

    if (deathTimer > 0) {
      const tNorm = Math.max(0, Math.min(1, deathTimer / 1.8));
      const pulse = 0.7 + 0.3 * Math.sin(sim.simTime * 34.0);
      // Violent super-critical collapsing core
      const coreDia = (72 + (1 - tNorm) * 145) * pulse;
      this.pushInstance(deathX, deathY, coreDia * 1.6, coreDia * 1.6, 0, 6.0, 0, 0, bossCol[0] * 1.5, bossCol[1] * 1.4, bossCol[2] * 1.4, 0.78);
      this.pushInstance(deathX, deathY, coreDia, coreDia, sim.simTime * 6.5, VFX_SHAPE_STARBURST, 1.15, 0.8, 1.75, 1.68, 1.52, 0.96);

      // 3 staggered chain shockwave rings pulsing outward continuously
      for (let k = 0; k < 3; k++) {
        const cyc = (sim.simTime * 2.6 + k * 0.333) % 1.0;
        const dia = 54 + cyc * 460;
        this.pushInstance(deathX, deathY, dia, dia, 0, 3.0, 0.06, 0, bossCol[0] * 1.45, bossCol[1] * 1.45, bossCol[2] * 1.45, (1 - cyc) * 0.92);
      }

      // 5 deterministic off-center secondary hull detonation flashes (zero GC)
      const stepIdx = Math.floor(sim.simTime * 11.0);
      for (let b = 0; b < 5; b++) {
        const seed = stepIdx * 17 + b * 31;
        const ang = ((seed * 1.6180339) % 1) * Math.PI * 2;
        const rad = 26 + (((seed * 0.754877) % 1) * 92);
        const subCyc = ((sim.simTime * 11.0 + b * 0.21) % 1.0);
        const bx = deathX + Math.cos(ang) * rad;
        const by = deathY + Math.sin(ang) * rad;
        const bDia = (36 + (1 - subCyc) * 62);
        this.pushInstance(bx, by, bDia, bDia, ang + sim.simTime * 8.0, VFX_SHAPE_STARBURST, 1.25, 0.5, 1.55, 1.15, 0.52, (1 - subCyc) * 0.95);
        this.pushInstance(bx, by, bDia * 1.25, bDia * 1.25, 0, 3.0, 0.08, 0, bossCol[0] * 1.3, bossCol[1] * 1.3, bossCol[2] * 1.3, (1 - subCyc) * 0.72);
      }
    }
  }

  private pushBossWorldRing(
    sim: GameSimulation,
    theme: ThemePalette,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    bossStaggerTimer = 0,
  ): void {
    const idx = sim.activeCoreIndex;
    const e = sim.enemies;
    if (idx < 0 || idx >= e.count) return;
    const bx = e.x[idx];
    const by = e.y[idx];
    const sz = e.size[idx];
    if (bx + sz * 3 < minX || bx - sz * 3 > maxX || by + sz * 3 < minY || by - sz * 3 > maxY) return;

    const bossCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : theme.coreOuter;
    const hpRatio = Math.max(0, Math.min(1, e.hp[idx] / Math.max(1, e.maxHp[idx])));
    const hpDia = sz * 2.66;

    // Low-opacity world-space Boss HP progress ring
    this.pushInstance(bx, by, hpDia, hpDia, 0, SHAPE_PROGRESS_ARC, hpRatio, e.hitFlash[idx] * 0.5, bossCol[0], bossCol[1], bossCol[2], 0.54);

    // Phase threshold tick pips along the world-space HP ring (clockwise from 12 o'clock)
    const thresholds = sim.activeBossDef?.phaseThresholds;
    if (thresholds && thresholds.length > 0) {
      const tickR = hpDia * 0.47;
      for (let t = 0; t < thresholds.length; t++) {
        const th = thresholds[t];
        const a = th * Math.PI * 2 - Math.PI * 0.5;
        const active = hpRatio > th;
        this.pushInstance(
          bx + Math.cos(a) * tickR,
          by + Math.sin(a) * tickR,
          10,
          3.4,
          a,
          2.0,
          0,
          0,
          1.0,
          0.98,
          0.92,
          active ? 0.72 : 0.24,
        );
      }
    }

    // L4 Boss Core Exposed Stagger Weak-Point Halo (bossStaggerTimer > 0): high-speed flashing blazing gold/amber crosshair reticle!
    if (bossStaggerTimer > 0.004) {
      const stFade = Math.min(1.0, bossStaggerTimer * 2.5);
      const stBlink = 0.62 + 0.38 * Math.sin(sim.simTime * 28.0);
      const ringDia = sz * 2.46 + stBlink * 10;
      // Flashing blazing gold weak-point outer ring
      this.pushInstance(bx, by, ringDia, ringDia, sim.simTime * 2.6, 3.0, 0.055, stBlink * 0.5, 1.0, 0.82, 0.18, 0.96 * stFade * stBlink);
      // Counter-rotating amber targeting halo
      this.pushInstance(bx, by, sz * 1.94, sz * 1.94, -sim.simTime * 4.2, 13.0, 0, stBlink * 0.35, 1.0, 0.58, 0.12, 0.88 * stFade);
      // Diagonal amber lock-on corner brackets
      this.pushInstance(bx, by, sz * 1.66, sz * 1.66, sim.simTime * 2.4, SHAPE_ELITE_FRAME, 0.5, stBlink * 0.4, 1.0, 0.74, 0.16, 0.92 * stFade);
      // 4 cardinal blazing gold crosshair reticle blades snapping inward toward the exposed Boss core
      const crossR = sz * (1.16 - 0.08 * stBlink);
      const bladeLen = sz * 0.64;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5;
        this.pushInstance(
          bx + Math.cos(a) * crossR,
          by + Math.sin(a) * crossR,
          bladeLen,
          5.8,
          a,
          2.0,
          0,
          stBlink * 0.45,
          1.0,
          0.88,
          0.28,
          0.96 * stFade * stBlink,
        );
      }
      // Exposed core flashing amber-gold starburst
      const coreDia = sz * (0.94 + 0.24 * stBlink);
      this.pushInstance(bx, by, coreDia, coreDia, -sim.simTime * 5.0, VFX_SHAPE_STARBURST, 1.25, stBlink * 0.5, 1.0, 0.86, 0.26, 0.82 * stFade * stBlink);
    }

    // Segmented shield ring when Boss phase shields or shieldHp are active
    const segs = sim.bossShieldSegments;
    const shieldHp = e.shieldHp[idx];
    if (segs > 0) {
      this.pushInstance(
        bx,
        by,
        sz * 2.94,
        sz * 2.94,
        -sim.simTime * 0.45,
        SHAPE_PROGRESS_ARC,
        -segs,
        e.hitFlash[idx] * 0.6,
        0.52,
        0.96,
        1.0,
        0.64,
      );
    } else if (shieldHp > 0) {
      this.pushInstance(
        bx,
        by,
        sz * 2.92,
        sz * 2.92,
        sim.simTime * 0.85,
        SHAPE_HEX_SHIELD,
        Math.max(0.25, Math.min(1, shieldHp / Math.max(1, e.maxHp[idx] * 0.25))),
        e.hitFlash[idx],
        0.48,
        0.96,
        1.0,
        0.72,
      );
    }
  }

  private pushEnemyBulletSolids(
    sim: GameSimulation,
    extras: RenderExtras | undefined,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    forEmissiveCutout: boolean,
  ): void {
    const simCombat = sim as SimulationWithRenderExtras;
    const enemyBullets = extras?.enemyBullets ?? simCombat.enemyBullets ?? null;
    if (enemyBullets && enemyBullets.count > 0) {
      const ebCount = enemyBullets.count;
      const ebx = enemyBullets.x;
      const eby = enemyBullets.y;
      const ebAng = enemyBullets.angle;
      const ebRad = enemyBullets.radius;
      const ebSize = enemyBullets.size;
      const ebKind = enemyBullets.kind;
      const ebReflected = enemyBullets.reflected;
      const ebPolarity = enemyBullets.polarity;
      const ebR = enemyBullets.r;
      const ebG = enemyBullets.g;
      const ebB = enemyBullets.b;

      for (let i = 0; i < ebCount; i++) {
        const x = ebx[i];
        const y = eby[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;

        const isReflected = ebReflected ? ebReflected[i] !== 0 : false;
        const bPol = !isReflected && ebPolarity ? ebPolarity[i] : POLARITY_NONE;
        const bKind = ebKind ? ebKind[i] : 0;
        const baseDia = ebRad ? ebRad[i] * 2.75 : ebSize ? ebSize[i] * 1.45 : 20;
        const dia = bPol !== POLARITY_NONE ? baseDia * 1.14 : baseDia;

        let r = 1.0;
        let g = 0.24;
        let b = 0.16;
        let shapeMode = isReflected ? 3.0 : bKind === 1 ? 1.0 : bKind === 2 ? 2.0 : 0.0;
        if (isReflected) {
          r = 0.36;
          g = 0.94;
          b = 1.0;
        } else if (bPol === POLARITY_SOLAR) {
          // POLARITY_SOLAR (Fire Phase): Black razor contour + molten-gold/crimson twin-prism ring!
          shapeMode = 4.0;
          r = 1.0;
          g = 0.56;
          b = 0.14;
        } else if (bPol === POLARITY_ASTRAL) {
          // POLARITY_ASTRAL (Ice Phase): Black razor contour + star-blue/ice-cyan crystal ring!
          shapeMode = 5.0;
          r = 0.18;
          g = 0.84;
          b = 1.0;
        } else if (ebR && ebG && ebB) {
          r = ebR[i];
          g = ebG[i];
          b = ebB[i];
        } else if (bKind === 0) {
          // Sniper diamond bolt: blazing solar amber-crimson
          r = 1.0;
          g = 0.56;
          b = 0.14;
        } else if (bKind === 1) {
          // Boss prism orb: hyper-contrast crimson-magenta
          r = 1.0;
          g = 0.18;
          b = 0.48;
        } else {
          // Boss lance shard: molten solar gold-orange
          r = 1.0;
          g = 0.78;
          b = 0.18;
        }

        const baseAng = ebAng ? ebAng[i] : 0;
        const rot =
          bPol !== POLARITY_NONE
            ? baseAng + sim.simTime * (bPol === POLARITY_SOLAR ? 5.2 : -4.4) + i * 0.7
            : bKind === 2
              ? baseAng
              : baseAng + sim.simTime * 7.5 + i * 1.17;
        const alpha = forEmissiveCutout ? 0.96 : 1.0;
        this.pushInstance(x, y, dia, dia, rot, SHAPE_ENEMY_BOLT, shapeMode, (i * 0.37) % 1.0, r, g, b, alpha);
      }
    }

    // Crisp dark-outlined cores for Stationary Prism Mines
    const mines = sim.prismMines;
    for (let i = 0; i < mines.count; i++) {
      const mx = mines.x[i];
      const my = mines.y[i];
      if (mx < minX || mx > maxX || my < minY || my > maxY) continue;
      const rad = mines.radius[i];
      this.pushInstance(mx, my, rad * 1.24, rad * 1.24, sim.simTime * 4.0 + i, SHAPE_ENEMY_BOLT, 0.0, (i * 0.25) % 1.0, 1.0, 0.28, 0.68, 1.0);
    }
  }

  private pushEnemyCombatInstances(
    sim: GameSimulation,
    extras: RenderExtras | undefined,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    const simCombat = sim as SimulationWithRenderExtras;
    const telegraphs = extras?.enemyTelegraphs ?? simCombat.enemyTelegraphs ?? null;
    if (telegraphs && telegraphs.count > 0) {
      const tCount = telegraphs.count;
      const tx1 = telegraphs.x1;
      const ty1 = telegraphs.y1;
      const tx2 = telegraphs.x2;
      const ty2 = telegraphs.y2;
      const tWidth = telegraphs.width;
      const tTimer = telegraphs.timer;
      const tMaxTimer = telegraphs.maxTimer;
      const tLife = telegraphs.life;
      const tMaxLife = telegraphs.maxLife;
      const tProgress = telegraphs.progress;
      const tPhase = telegraphs.phase;
      const tFiring = telegraphs.firing;
      const tKind = telegraphs.kind;
      const trArr = telegraphs.r;
      const tgArr = telegraphs.g;
      const tbArr = telegraphs.b;

      for (let i = 0; i < tCount; i++) {
        const x1 = tx1[i];
        const y1 = ty1[i];
        const x2 = tx2[i];
        const y2 = ty2[i];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) continue;

        let charge = 0.5;
        if (tProgress) {
          charge = tProgress[i];
        } else if (tTimer && tMaxTimer) {
          const mt = tMaxTimer[i];
          charge = mt > 0.0001 ? 1 - tTimer[i] / mt : 1;
        } else if (tLife && tMaxLife) {
          const ml = tMaxLife[i];
          charge = ml > 0.0001 ? 1 - tLife[i] / ml : 1;
        }
        if (charge < 0) charge = 0;
        else if (charge > 1) charge = 1;

        const isFiring = (tPhase ? tPhase[i] === 1 : false) || (tFiring ? tFiring[i] !== 0 : false);
        const kind = tKind ? tKind[i] : 0;
        const baseW = tWidth ? tWidth[i] : 22;
        const ang = Math.atan2(dy, dx);
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        let cr = 1.0;
        let cg = 0.16;
        let cb = 0.44;
        if (trArr && tgArr && tbArr) {
          cr = trArr[i];
          cg = tgArr[i];
          cb = tbArr[i];
        } else if (kind === 1) {
          cr = 0.88 + 0.12 * charge;
          cg = 0.42 + 0.32 * charge;
          cb = 1.0 - 0.72 * charge;
        } else if (kind === 2) {
          cr = 1.0;
          cg = 0.62 - 0.32 * charge;
          cb = 0.18 + 0.24 * charge;
        }

        if (isFiring) {
          // Real live Boss / Sniper high-energy laser beam: 3-layer blazing solid beam + muzzle/impact starbursts!
          const beamFade = tLife && tMaxLife && tMaxLife[i] > 0.001
            ? Math.min(1, (tLife[i] / tMaxLife[i]) * 3.2)
            : 1.0;
          const liveW = baseW * (0.92 + 0.14 * Math.sin(sim.simTime * 54.0 + i)) * (0.55 + 0.45 * beamFade);
          // Layer 1: Wide dangerous outer atmospheric energy corridor
          this.pushInstance(mx, my, dist + 28, liveW * 3.1, ang, SHAPE_ENEMY_LASER, 2.0, 0, cr * 1.05, cg * 1.05, cb * 1.12, 0.56 * beamFade);
          // Layer 2: Intense saturated high-energy plasma column
          this.pushInstance(mx, my, dist + 18, liveW * 1.68, ang, SHAPE_ENEMY_LASER, 2.0, 0, cr * 1.24, cg * 1.2, cb * 1.24, 0.96 * beamFade);
          // Layer 3: Luminous tinted incandescent core spine (preserves crimson/gold/violet identity!)
          this.pushInstance(
            mx,
            my,
            dist + 8,
            liveW * 0.56,
            ang,
            2.0,
            0,
            0,
            Math.min(1.38, cr * 0.55 + 0.72),
            Math.min(1.38, cg * 0.55 + 0.64),
            Math.min(1.38, cb * 0.55 + 0.68),
            0.96 * beamFade,
          );
          // Muzzle discharge starburst + concentric shock ring
          this.pushInstance(x1, y1, liveW * 3.0, liveW * 3.0, sim.simTime * 10 + i, VFX_SHAPE_STARBURST, 1.2, 0.5, cr * 1.4, cg * 1.35, cb * 1.4, 0.96 * beamFade);
          this.pushInstance(x1, y1, liveW * 2.4, liveW * 2.4, 0, 3.0, 0.11, 0, 1.0, 0.92, 0.88, 0.82 * beamFade);
          // Endpoint scorch flare
          this.pushInstance(x2, y2, liveW * 2.5, liveW * 2.5, -sim.simTime * 12 + i, VFX_SHAPE_STARBURST, 1.15, 0.4, 1.0, 0.82, 0.9, 0.9 * beamFade);
        } else {
          const beamW = baseW * (2.25 - 1.15 * charge);
          this.pushInstance(
            mx,
            my,
            dist + 8,
            Math.max(10, beamW),
            ang,
            SHAPE_ENEMY_LASER,
            charge,
            0,
            cr,
            cg,
            cb,
            0.6 + charge * 0.4,
          );
          const ringSz = (32 - 14 * charge) * (0.9 + 0.1 * Math.sin(sim.simTime * 28));
          this.pushInstance(x1, y1, ringSz, ringSz, 0, 3.0, 0.14, 0, cr, cg, cb, 0.6 + charge * 0.4);
          if (charge > 0.65) {
            const flareSz = 16 + (charge - 0.65) * 44;
            this.pushInstance(x1, y1, flareSz, flareSz, sim.simTime * 8 + i, VFX_SHAPE_STARBURST, 1.3, 0, 1.0, 0.78, 0.92, charge);
          }
        }
      }
    }

    // Additive motion tails & restrained outer threat aura for Enemy Bullets (solid dark-outlined cores render in Pass 4!)
    const enemyBullets = extras?.enemyBullets ?? simCombat.enemyBullets ?? null;
    if (enemyBullets && enemyBullets.count > 0) {
      const ebCount = enemyBullets.count;
      const ebx = enemyBullets.x;
      const eby = enemyBullets.y;
      const ebvx = enemyBullets.vx;
      const ebvy = enemyBullets.vy;
      const ebRad = enemyBullets.radius;
      const ebSize = enemyBullets.size;
      const ebKind = enemyBullets.kind;
      const ebGrazed = enemyBullets.grazed;
      const ebReflected = enemyBullets.reflected;
      const ebPolarity = enemyBullets.polarity;
      const ebR = enemyBullets.r;
      const ebG = enemyBullets.g;
      const ebB = enemyBullets.b;

      for (let i = 0; i < ebCount; i++) {
        const x = ebx[i];
        const y = eby[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;

        const isReflected = ebReflected ? ebReflected[i] !== 0 : false;
        const bPol = !isReflected && ebPolarity ? ebPolarity[i] : POLARITY_NONE;
        const isGrazed = ebGrazed ? ebGrazed[i] !== 0 : false;
        const dia = ebRad ? ebRad[i] * 2.55 : ebSize ? ebSize[i] * 1.35 : 18;
        const bKind = ebKind ? ebKind[i] : 0;
        let r = 1.0;
        let g = 0.24;
        let b = 0.16;
        if (isReflected) {
          r = 0.36;
          g = 0.94;
          b = 1.0;
        } else if (bPol === POLARITY_SOLAR) {
          r = 1.0;
          g = 0.62;
          b = 0.14;
        } else if (bPol === POLARITY_ASTRAL) {
          r = 0.18;
          g = 0.84;
          b = 1.0;
        } else if (ebR && ebG && ebB) {
          r = ebR[i];
          g = ebG[i];
          b = ebB[i];
        } else if (bKind === 0) {
          r = 1.0;
          g = 0.56;
          b = 0.14;
        } else if (bKind === 1) {
          r = 1.0;
          g = 0.18;
          b = 0.48;
        } else {
          r = 1.0;
          g = 0.78;
          b = 0.18;
        }

        if (ebvx && ebvy) {
          const vx = ebvx[i];
          const vy = ebvy[i];
          const spdSq = vx * vx + vy * vy;
          if (spdSq > 25) {
            const spd = Math.sqrt(spdSq);
            const moveAng = Math.atan2(vy, vx);
            const tailLen = Math.min(46, dia * 1.45 + spd * 0.044);
            const invSpd = 1 / spd;
            this.pushInstance(
              x - vx * invSpd * (tailLen * 0.42),
              y - vy * invSpd * (tailLen * 0.42),
              tailLen,
              dia * 0.46,
              moveAng,
              SHAPE_LIGHT_NEEDLE,
              0.85,
              0,
              r,
              g,
              b,
              0.72,
            );
          }
        }

        // Restrained outer glow + crisp polarity halo ring so dark bullet contour in Pass 4 stays razor sharp
        this.pushInstance(x, y, dia * 1.72, dia * 1.72, 0, 6.0, 0, 0, r, g * 0.85, b, isGrazed ? 0.46 : 0.3);
        if (bPol === POLARITY_SOLAR) {
          this.pushInstance(x, y, dia * 1.48, dia * 1.48, sim.simTime * 4.2 + i, 3.0, 0.08, 0, 1.0, 0.72, 0.16, 0.68);
        } else if (bPol === POLARITY_ASTRAL) {
          this.pushInstance(x, y, dia * 1.5, dia * 1.5, -sim.simTime * 3.8 + i, VFX_SHAPE_HEX_RING, 0.14, 0, 0.18, 0.88, 1.0, 0.66);
        }
      }
    }

    // Pulsing Stationary Prism Mines countdown & danger rings (solid dark-outlined core renders in Pass 4)
    const mines = sim.prismMines;
    for (let i = 0; i < mines.count; i++) {
      const mx = mines.x[i];
      const my = mines.y[i];
      if (mx < minX || mx > maxX || my < minY || my > maxY) continue;
      const frac = Math.max(0, Math.min(1, mines.fuse[i] / mines.maxFuse[i]));
      const rad = mines.radius[i];
      const warnPulse = 0.72 + 0.28 * Math.sin(sim.simTime * (12 + (1 - frac) * 28));
      this.pushInstance(mx, my, rad * 2.1, rad * 2.1, 0, 3.0, 0.06, 0, 1.0, 0.28 + frac * 0.4, 0.56, 0.62 * warnPulse);
      this.pushInstance(mx, my, rad * (0.55 + 1.55 * frac), rad * (0.55 + 1.55 * frac), sim.simTime * 3.5, 13.0, 0, 0, 1.0, 0.86, 0.34, 0.82);
    }
  }

  dispose(): void {
    if (this.ownsDamageOverlay && this.damageOverlay) {
      this.damageOverlay.dispose();
    }
    this.damageOverlay = null;
    this.post.dispose();
    const gl = this.gl;
    gl.deleteBuffer(this.quadVbo);
    gl.deleteBuffer(this.instVbo);
    gl.deleteVertexArray(this.instVao);
    gl.deleteVertexArray(this.bgVao);
    gl.deleteProgram(this.instProgram);
    gl.deleteProgram(this.bgProgram);
  }
}
